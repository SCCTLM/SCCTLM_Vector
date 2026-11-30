// Run: node --test tests/artboard-create.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const APP = path.join(__dirname, '../src/app');
const JSX = path.join(APP, 'jsx');

function loadLayout() {
  const window = {};
  const ctx = vm.createContext({ window });
  vm.runInContext(fs.readFileSync(path.join(APP, 'artboard-presets.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(APP, 'artboard-layout.js'), 'utf8'), ctx);
  return { ab: window.scctlmIlusArtboard, plain: (v) => JSON.parse(JSON.stringify(v)) };
}

function makeMockDoc(existingRects, colorSpace) {
  const artboards = (existingRects || [[0, 100, 100, 0]]).map((r, i) => ({
    name: 'Existing ' + (i + 1),
    artboardRect: r.slice()
  }));
  artboards.add = function (rect) {
    const ab = { name: 'Artboard ' + (artboards.length + 1), artboardRect: rect.slice() };
    artboards.push(ab);
    return ab;
  };
  artboards.setActiveArtboardIndex = function (idx) { artboards.activeIndex = idx; };

  const layers = [];
  layers.add = function () {
    const pathItems = [];
    pathItems.rectangle = function (top, left, width, height) {
      const item = { top, left, width, height, stroked: true, filled: false, fillColor: null, guides: false };
      pathItems.push(item);
      return item;
    };
    const layer = {
      name: 'Layer',
      locked: false,
      zOrderCalls: [],
      zOrder(method) { layer.zOrderCalls.push(method); },
      pathItems
    };
    layers.push(layer);
    return layer;
  };

  return {
    name: 'mock.ai',
    documentColorSpace: colorSpace || 'RGB',
    artboards,
    layers
  };
}

function loadEngine(opts) {
  const docs = (opts && opts.docs) || [];
  const createdPresets = [];
  const app = {
    documents: docs,
    get activeDocument() { return docs[0]; }
  };
  docs.add = function (space, w, h) {
    const doc = makeMockDoc([[0, h, w, 0]], space);
    docs.unshift(doc);
    return doc;
  };
  docs.addDocument = function (name, preset) {
    createdPresets.push({ name, title: preset.title, width: preset.width, height: preset.height });
    const doc = makeMockDoc([[0, preset.height, preset.width, 0]], preset.colorMode);
    docs.unshift(doc);
    return doc;
  };

  function DocumentPreset() {}
  function RGBColor() {}
  function CMYKColor() {}

  const ctx = vm.createContext({
    app,
    DocumentPreset,
    RGBColor,
    CMYKColor,
    DocumentColorSpace: { RGB: 'RGB', CMYK: 'CMYK' },
    RulerUnits: { Pixels: 'Pixels' },
    ZOrderMethod: { SENDTOBACK: 'SENDTOBACK' }
  });
  vm.runInContext(fs.readFileSync(path.join(JSX, 'json2.jsx'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(JSX, 'artboard-create.jsx'), 'utf8'), ctx);
  const run = (spec) => JSON.parse(vm.runInContext('engineCreateArtboards(' + JSON.stringify(JSON.stringify(spec)) + ')', ctx));
  return { app, docs, createdPresets, run };
}

test('artboard-layout: presets, unique ids, album count, stacking and validator', () => {
  const { ab, plain } = loadLayout();
  assert.deepEqual(plain(ab.layout(ab.pick(['square']), 40)), [{ name: 'Bài vuông', x: 0, y: 0, w: 1080, h: 1080 }]);
  assert.deepEqual(plain(ab.pick(['story', 'square']).map((t) => t.id)), ['square', 'story']);

  const ids = ab.SECTIONS.flatMap((s) => s.cards.map((c) => c.id));
  assert.equal(new Set(ids).size, ids.length);

  const albums = ab.SECTIONS.flatMap((s) => s.cards).filter((c) => c.boards);
  assert.equal(albums.length, 27);

  for (const template of albums) {
    const placed = ab.layout([template], 0);
    placed.forEach((p, i) => placed.slice(i + 1).forEach((q) => {
      const apart = p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y;
      assert.ok(apart, template.code + ' boards overlap');
    }));
    assert.ok(ab.layout([template, template], 0).every((b) => b.name.length <= ab.NAME_MAX), template.code);
  }

  const album08a = albums.find((t) => t.code === '08A');
  assert.equal(ab.layout([album08a], 40, { prefix: true })[5].name, '08A_06_Anh_1200x1200_Bo-sung');

  const stacked = ab.layout([albums.find((t) => t.code === '05A'), album08a], 40);
  assert.equal(stacked.length, 13);
  assert.equal(stacked[5].y, 3040);

  const valid = { mode: 'new', name: 'SCCTLM_Social', gap: 40, background: 'transparent', guides: false, boards: ab.layout([album08a], 40) };
  assert.equal(ab.spec.test(valid), true);
  assert.equal(ab.spec.test({ ...valid, mode: 'bad' }), false);
  assert.equal(ab.spec.test({ ...valid, boards: [] }), false);
});

test('engineCreateArtboards: new mode creates doc, converts Y-up coords, background and guides', () => {
  const { docs, createdPresets, run } = loadEngine();
  const res = run({
    mode: 'new',
    name: 'MHK_FB_02C',
    gap: 40,
    background: 'white',
    guides: true,
    boards: [
      { name: '01_Anh_1200x1200', x: 0, y: 0, w: 1200, h: 1200 },
      { name: '02_Anh_1200x1200', x: 1200, y: 0, w: 1200, h: 1200 }
    ]
  });

  assert.equal(res.ok, true, res.error);
  assert.equal(res.count, 2);
  assert.equal(createdPresets[0].title, 'MHK_FB_02C');

  const doc = docs[0];
  assert.equal(doc.artboards.length, 2);
  assert.deepEqual(Array.from(doc.artboards[0].artboardRect), [0, 0, 1200, -1200]);
  assert.equal(doc.artboards[0].name, '01_Anh_1200x1200');
  assert.deepEqual(Array.from(doc.artboards[1].artboardRect), [1200, 0, 2400, -1200]);
  assert.equal(doc.artboards[1].name, '02_Anh_1200x1200');

  const bgLayer = doc.layers.find((l) => l.name === 'NỀN TRẮNG');
  assert.ok(bgLayer);
  assert.equal(bgLayer.locked, true);
  assert.deepEqual(bgLayer.zOrderCalls, ['SENDTOBACK']);
  assert.equal(bgLayer.pathItems.length, 2);
  assert.equal(bgLayer.pathItems[0].fillColor.red, 255);

  const guideLayer = doc.layers.find((l) => l.name === 'Guides');
  assert.ok(guideLayer);
  assert.equal(guideLayer.pathItems.length, 2);
  assert.equal(guideLayer.pathItems[0].guides, true);
  assert.equal(guideLayer.pathItems[0].left, 60);
  assert.equal(guideLayer.pathItems[0].top, -60);
  assert.equal(guideLayer.pathItems[0].width, 1080);
  assert.equal(guideLayer.pathItems[0].height, 1080);
});

test('engineCreateArtboards: current mode appends to right of existing artboards and errors when no doc open', () => {
  const empty = loadEngine();
  const failRes = empty.run({ mode: 'current', name: 'X', gap: 40, background: 'transparent', guides: false, boards: [{ name: 'A', x: 0, y: 0, w: 100, h: 100 }] });
  assert.equal(failRes.ok, false);
  assert.match(failRes.error, /tài liệu/);

  const existingDoc = makeMockDoc([[0, 500, 300, 100], [400, 700, 900, 200]], 'CMYK');
  const { run } = loadEngine({ docs: [existingDoc] });
  const okRes = run({
    mode: 'current',
    name: 'Ignored',
    gap: 50,
    background: 'black',
    guides: false,
    boards: [{ name: 'NewOne', x: 0, y: 20, w: 200, h: 300 }]
  });

  assert.equal(okRes.ok, true, okRes.error);
  assert.equal(existingDoc.artboards.length, 3);
  // maxRight = 900, gap = 50 => left = 950; anchorTop = 700, y = 20 => top = 680, bottom = 380
  assert.deepEqual(Array.from(existingDoc.artboards[2].artboardRect), [950, 680, 1150, 380]);
  assert.equal(existingDoc.artboards[2].name, 'NewOne');

  const bgLayer = existingDoc.layers.find((l) => l.name === 'NỀN ĐEN');
  assert.ok(bgLayer);
  assert.equal(bgLayer.pathItems[0].fillColor.black, 100);
});
