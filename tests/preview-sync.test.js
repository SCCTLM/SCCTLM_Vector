// Tests for live selection preview sync in Type Lab and Offset Lab:
// - typeLabPeek() O(1) read-only fingerprinting (no doc, empty, vector, TextFrame, >50 items)
// - typeLabGet() SVG generation for vector paths, compound paths, and read-only TextFrame fallback
// - Offset Lab two-stage peek-then-fetch watcher (updates on canvas selection change, pauses off-tab/hidden)
// - Type Lab live selection sync wiring & hidden #lnl-sync guard
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const JSX = path.join(root, 'src/app/jsx');

function loadOffsetEngine(doc) {
  const ctx = {
    app: { documents: doc ? [doc] : [], activeDocument: doc || null },
    DocumentColorSpace: { RGB: 1, CMYK: 2 }
  };
  ctx.app.documents.length = doc ? 1 : 0;
  vm.createContext(ctx);
  for (const f of ['json2.jsx', 'naming.jsx', 'color-engine.jsx', 'offset-engine.jsx']) {
    vm.runInContext(fs.readFileSync(path.join(JSX, f), 'utf8'), ctx);
  }
  return (code) => JSON.parse(vm.runInContext(code, ctx));
}

function makeRectPath(x, y, w, h, name) {
  const pts = [
    [x, y], [x + w, y], [x + w, y - h], [x, y - h]
  ].map(([px, py]) => ({ anchor: [px, py], leftDirection: [px, py], rightDirection: [px, py] }));
  return {
    typename: 'PathItem',
    name: name || '',
    left: x,
    top: y,
    width: w,
    height: h,
    closed: true,
    guides: false,
    clipping: false,
    pathPoints: pts
  };
}

test('typeLabPeek returns O(1) fingerprints for no-doc, empty, vector, TextFrame, and huge selections', () => {
  const runNoDoc = loadOffsetEngine(null);
  assert.deepStrictEqual(runNoDoc('typeLabPeek()'), { ok: true, hasDoc: false, count: 0, key: '' });

  const runEmpty = loadOffsetEngine({ name: 'a.ai', selection: [] });
  assert.deepStrictEqual(runEmpty('typeLabPeek()'), { ok: true, hasDoc: true, count: 0, key: '' });

  const p1 = makeRectPath(10, 100, 50, 80, 'letter-a');
  const p2 = makeRectPath(200, 100, 50, 80, 'letter-b');
  const doc = { name: 'doc.ai', selection: [p1] };
  const runVec = loadOffsetEngine(doc);
  const k1 = runVec('typeLabPeek()');
  assert.strictEqual(k1.ok, true);
  assert.strictEqual(k1.hasDoc, true);
  assert.strictEqual(k1.count, 1);
  assert.ok(k1.key.includes('PathItem:letter-a:'));

  // Changing selection changes fingerprint immediately
  doc.selection = [p2];
  const k2 = runVec('typeLabPeek()');
  assert.notStrictEqual(k2.key, k1.key, 'different selected object must produce different peek key');

  // Huge selection (>50 items) only inspects at most 6 items
  let reads = 0;
  const huge = new Array(200).fill(null).map((_, idx) => ({
    get typename() { reads++; return 'PathItem'; },
    name: 'p' + idx,
    left: idx,
    top: 0,
    width: 10,
    height: 10,
    pathPoints: []
  }));
  const runHuge = loadOffsetEngine({ name: 'big.ai', selection: huge });
  const kh = runHuge('typeLabPeek()');
  assert.strictEqual(kh.ok, true);
  assert.strictEqual(kh.count, 200);
  assert.ok(reads <= 6, 'typeLabPeek must cap item inspection to O(1) (<=6 items), got ' + reads);
});

test('typeLabGet builds crisp SVG for vector/compound selections and read-only SVG text for TextFrame', () => {
  const outer = makeRectPath(0, 100, 80, 100);
  const hole = makeRectPath(20, 80, 40, 40);
  const compound = {
    typename: 'CompoundPathItem',
    name: 'Glyph A',
    left: 0,
    top: 100,
    width: 80,
    height: 100,
    pathItems: [outer, hole]
  };
  const runCompound = loadOffsetEngine({ name: 'doc.ai', selection: [compound] });
  const res = runCompound('typeLabGet()');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.count, 1);
  assert.strictEqual(res.name, 'Glyph A');
  assert.ok(res.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'), 'returns standalone SVG');
  assert.ok(res.svg.includes('fill-rule="evenodd"'), 'preserves counters with evenodd fill-rule');
  assert.ok(res.svg.includes('width="640" height="800"'), 'scales SVG pixel size crisply to max 800px');

  // Read-only TextFrame fallback: must never duplicate or createOutline, must strip \x03/control chars and XML-escape
  let mutated = 0;
  const tf = {
    typename: 'TextFrame',
    name: '',
    contents: 'A\x03& <B>\x07',
    textRange: { characterAttributes: { textFont: { family: 'Arial', style: 'Bold Italic' } } },
    duplicate() { mutated++; throw new Error('must not duplicate'); },
    createOutline() { mutated++; throw new Error('must not outline'); }
  };
  const runText = loadOffsetEngine({ name: 'doc.ai', selection: [tf] });
  const tres = runText('typeLabGet()');
  assert.strictEqual(mutated, 0, 'typeLabGet must never mutate TextFrame');
  assert.strictEqual(tres.ok, true);
  assert.ok(tres.svg.includes('A &amp; &lt;B&gt;'), 'replaces \\x03, strips control chars, and XML-escapes TextFrame contents');
  assert.ok(!/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(tres.svg), 'SVG contains no XML-illegal control characters');
  assert.ok(tres.svg.includes('font-style="italic"'), 'preserves italic style');
  assert.ok(tres.svg.includes('font-family="Arial, sans-serif"'), 'preserves font family');

  // TextRange selection (length === 1, sel[0] === undefined) must not throw
  const runRange = loadOffsetEngine({ name: 'doc.ai', selection: { length: 1 } });
  const rres = runRange('typeLabGet()');
  assert.strictEqual(rres.ok, false);
});

test('offset-panel live watcher updates preview on canvas selection change and pauses when hidden or off-tab', async () => {
  const timers = [];
  let timerId = 0;
  const docListeners = {};
  let peekCalls = 0;
  let inspectCalls = 0;
  let currentPeek = { ok: true, hasDoc: true, count: 0, key: '' };
  let currentInspect = { ok: true, hasSelection: false };
  const pathAttrs = {};

  const makeEl = (id) => ({
    id,
    offsetParent: {},
    setAttribute(k, v) { pathAttrs[id + ':' + k] = v; },
    getAttribute(k) { return pathAttrs[id + ':' + k] || (k === 'd' ? 'M0 0L10 10Z' : null); },
    removeAttribute(k) { delete pathAttrs[id + ':' + k]; }
  });

  const els = {
    'offset-preview-svg': makeEl('offset-preview-svg'),
    'offset-preview-outline': makeEl('offset-preview-outline'),
    'offset-preview-fg': makeEl('offset-preview-fg'),
    'offset-preview-outline-path': makeEl('offset-preview-outline-path'),
    'offset-preview-fg-path': makeEl('offset-preview-fg-path'),
    'offset-preview-clip-path': makeEl('offset-preview-clip-path')
  };

  const sandbox = {
    Date,
    setTimeout(fn, ms) { const id = ++timerId; timers.push({ id, fn, ms, cleared: false }); return id; },
    clearTimeout(id) { const t = timers.find(x => x.id === id); if (t) t.cleared = true; },
    setInterval() { throw new Error('must not use setInterval'); },
    clearInterval() {},
    addEventListener() {},
    document: {
      readyState: 'complete',
      hidden: false,
      body: { dataset: { tab: 'daily' } },
      getElementById(id) { return els[id] || null; },
      querySelector(sel) {
        if (sel === '[data-card="offset-lab"]') return offsetCard;
        return null;
      },
      querySelectorAll() { return []; },
      addEventListener(evt, fn) { (docListeners[evt] = docListeners[evt] || []).push(fn); }
    },
    Bridge: {
      typeLabPeek() { peekCalls++; return Promise.resolve(currentPeek); },
      offsetInspect() { inspectCalls++; return Promise.resolve(currentInspect); }
    }
  };
  const offsetCard = {
    get offsetParent() { return sandbox.document.body.dataset.tab === 'daily' ? {} : null; }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, 'src/app/offset-panel.js'), 'utf8'), sandbox);
  await new Promise(r => setImmediate(r));

  assert.strictEqual(inspectCalls, 1, 'initial inspectSelection runs on daily tab');
  const activeTimers = () => timers.filter(t => !t.cleared);
  assert.strictEqual(activeTimers().length, 1, 'schedules a single chained setTimeout watcher');

  // Tick 1: empty selection baselines lastPeekKey without redundant second offsetInspect
  activeTimers().pop().fn();
  await new Promise(r => setImmediate(r));
  assert.strictEqual(peekCalls, 1);
  assert.strictEqual(inspectCalls, 1, 'first baseline tick must not trigger duplicate offsetInspect');

  // Tick 2: same empty selection -> must NOT call heavy offsetInspect again
  activeTimers().pop().fn();
  await new Promise(r => setImmediate(r));
  assert.strictEqual(peekCalls, 2);
  assert.strictEqual(inspectCalls, 1, 'unchanged selection skips heavy offsetInspect');

  // Tick 3: user selects letter "a" on Illustrator canvas (no hover/focus!) -> triggers offsetInspect & updates SVG path
  currentPeek = { ok: true, hasDoc: true, count: 1, key: 'doc.ai|1|CompoundPathItem::0,100,80,100:c2' };
  currentInspect = {
    ok: true,
    hasSelection: true,
    offsetInfo: { ok: true, found: false },
    shape: { ok: true, d: 'M10 10L90 10L90 90Z', x: 10, y: 10, w: 80, h: 80 }
  };
  activeTimers().pop().fn();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.strictEqual(inspectCalls, 2, 'canvas selection change triggers offsetInspect automatically');
  assert.strictEqual(pathAttrs['offset-preview-outline-path:d'], 'M10 10L90 10L90 90Z', 'preview SVG path updated to selected object');

  // Switch away to artboard tab -> watcher stops completely
  sandbox.document.body.dataset.tab = 'artboard';
  (docListeners['tab-changed'] || []).forEach(fn => fn({ detail: 'artboard' }));
  assert.strictEqual(activeTimers().length, 0, 'watcher clears timer when leaving daily tab');
});

test('Bridge exposes deduplicated typeLabPeek/typeLabGet and line-lab keeps #lnl-sync hidden', () => {
  const bridgeSrc = fs.readFileSync(path.join(root, 'src/app/bridge.js'), 'utf8');
  assert.match(bridgeSrc, /typeLabPeek:\s*function\s*\(\)\s*\{\s*return dedupeRead\('typeLabPeek',\s*'typeLabPeek\(\)'\)/);
  assert.match(bridgeSrc, /typeLabGet:\s*function\s*\(\)\s*\{\s*return dedupeRead\('typeLabGet',\s*'typeLabGet\(\)'\)/);

  const lineLabSrc = fs.readFileSync(path.join(root, 'src/app/line-lab.js'), 'utf8');
  assert.doesNotMatch(lineLabSrc, /canSync\s*=\s*!!\(.*typeLabPeek/, '#lnl-sync must not be enabled by typeLabPeek');
  assert.match(lineLabSrc, /document\.addEventListener\('visibilitychange'/, 'line-lab pauses/resumes watcher on visibilitychange');
});
