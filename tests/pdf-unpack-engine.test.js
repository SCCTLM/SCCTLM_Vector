// Run: node --test tests/pdf-unpack-engine.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const JSX = path.join(__dirname, '../src/app/jsx');

function attach(parent, item) {
  item.parent = parent;
  parent.pageItems.push(item);
  return item;
}

function makeBase(typename, extra) {
  const item = Object.assign({
    typename,
    locked: false,
    hidden: false,
    selected: false,
    parent: null,
    move(target, placement) {
      if (this.locked || this.hidden) throw new Error('Cannot move locked or hidden item');
      if (this.parent && this.parent.pageItems) {
        const idx = this.parent.pageItems.indexOf(this);
        if (idx >= 0) this.parent.pageItems.splice(idx, 1);
      } else if (this.parent && this.parent.pathItems) {
        const idx = this.parent.pathItems.indexOf(this);
        if (idx >= 0) this.parent.pathItems.splice(idx, 1);
      }
      if (placement === 3 || placement === 4) {
        const list = target.pathItems || target.pageItems;
        list.push(this);
        this.parent = target;
        return;
      }
      const dest = target.parent;
      const tIdx = dest.pageItems.indexOf(target);
      if (placement === 2) dest.pageItems.splice(Math.max(0, tIdx), 0, this);
      else dest.pageItems.push(this);
      this.parent = dest;
    },
    remove() {
      if (this.locked || this.hidden) throw new Error('Cannot remove locked or hidden item');
      if (this.parent && this.parent.pageItems) {
        const idx = this.parent.pageItems.indexOf(this);
        if (idx >= 0) this.parent.pageItems.splice(idx, 1);
      }
      this.parent = null;
    }
  }, extra || {});
  return item;
}

function makeRectPoints(b) {
  const pts = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]];
  return pts.map((p) => ({ anchor: p, leftDirection: p, rightDirection: p }));
}

function makeRoundedPoints(b) {
  const pts = makeRectPoints(b);
  pts[0].rightDirection = [b[0] + 10, b[1]];
  return pts;
}

function makePath({ clipping = false, filled = false, stroked = false, guides = false, bounds = [0, 100, 100, 0], rounded = false, name = '' } = {}) {
  return makeBase('PathItem', {
    name,
    clipping,
    filled,
    stroked,
    guides,
    geometricBounds: bounds,
    visibleBounds: bounds,
    pathPoints: rounded ? makeRoundedPoints(bounds) : makeRectPoints(bounds)
  });
}

function makeCompoundPath(subPaths, { bounds = [0, 100, 100, 0], name = '' } = {}) {
  const cp = makeBase('CompoundPathItem', {
    name,
    pathItems: [],
    geometricBounds: bounds,
    visibleBounds: bounds
  });
  for (const sp of subPaths) {
    sp.parent = cp;
    cp.pathItems.push(sp);
  }
  return cp;
}

function makeRaster(bounds = [0, 100, 100, 0], name = 'photo') {
  return makeBase('RasterItem', { name, geometricBounds: bounds, visibleBounds: bounds });
}

function makeText(contents = 'Hello', bounds = [10, 90, 80, 70]) {
  return makeBase('TextFrame', { contents, geometricBounds: bounds, visibleBounds: bounds });
}

function makeGroup({ clipped = false, name = '' } = {}, children = []) {
  const g = makeBase('GroupItem', { name, clipped, pageItems: [] });
  g.groupItems = { add() { const sub = makeGroup(); attach(g, sub); return sub; } };
  g.compoundPathItems = { add() { const cp = makeCompoundPath([]); attach(g, cp); return cp; } };
  for (const ch of children) attach(g, ch);
  Object.defineProperty(g, 'visibleBounds', {
    get() {
      let u = null;
      for (const it of g.pageItems) {
        const b = it.visibleBounds;
        if (!b) continue;
        if (!u) u = [b[0], b[1], b[2], b[3]];
        else { u[0] = Math.min(u[0], b[0]); u[1] = Math.max(u[1], b[1]); u[2] = Math.max(u[2], b[2]); u[3] = Math.min(u[3], b[3]); }
      }
      return u || [0, 0, 0, 0];
    }
  });
  return g;
}

function makePlaced(buildEmbedded, { fail = false, name = 'linked.pdf' } = {}) {
  return makeBase('PlacedItem', {
    name,
    embed() {
      if (fail) throw new Error('Missing linked file');
      const parent = this.parent;
      const idx = parent.pageItems.indexOf(this);
      const replacement = buildEmbedded();
      replacement.parent = parent;
      parent.pageItems.splice(idx, 1, replacement);
      this.parent = null;
    }
  });
}

function makeLayer(items = [], { locked = false, visible = true, layers = [] } = {}) {
  const layer = { typename: 'Layer', locked, visible, pageItems: [], layers };
  layer.groupItems = { add() { const sub = makeGroup(); attach(layer, sub); return sub; } };
  layer.compoundPathItems = { add() { const cp = makeCompoundPath([]); attach(layer, cp); return cp; } };
  for (const it of items) attach(layer, it);
  return layer;
}

function loadEngine(doc) {
  const ctx = {
    app: {
      documents: doc ? [doc] : [],
      activeDocument: doc || null,
      userInteractionLevel: 'DISPLAYALERTS',
      redraw() {}
    },
    UserInteractionLevel: { DISPLAYALERTS: 'DISPLAYALERTS', DONTDISPLAYALERTS: 'DONTDISPLAYALERTS' },
    PolarityValues: { POSITIVE: 'POSITIVE', NEGATIVE: 'NEGATIVE' },
    ElementPlacement: { PLACEAFTER: 1, PLACEBEFORE: 2, INSIDE: 3, PLACEATEND: 4 }
  };
  vm.createContext(ctx);
  for (const f of ['json2.jsx', 'pdf-unpack-engine.jsx']) {
    vm.runInContext(fs.readFileSync(path.join(JSX, f), 'utf8'), ctx);
  }
  const run = (job) => JSON.parse(vm.runInContext('pdfUnpackClean(' + JSON.stringify(JSON.stringify(job || {})) + ')', ctx));
  return { ctx, run };
}

test('returns nodoc / nosel codes cleanly', () => {
  assert.deepStrictEqual(loadEngine(null).run({}), { ok: false, code: 'nodoc' });
  const doc = { selection: [], layers: [] };
  assert.deepStrictEqual(loadEngine(doc).run({ scope: 'sel' }), { ok: false, code: 'nosel' });
});

test('embeds linked PDF, ungroups nested groups, releases nested vector clips, deletes leftover frames, and keeps real photo crops', () => {
  // Mirrors a real placed PDF layout:
  // PlacedItem -> embeds into:
  //   rootGroup
  //     └─ pageClip (clipped, whole page [0, 500, 400, 0])
  //          ├─ pageClipPath (no fill/stroke, clipping)
  //          ├─ logoWrapGroup
  //          │    └─ logoClip (clipped, tight vector clip around KOWIL logo)
  //          │         ├─ logoClipPath (no fill/stroke, clipping)
  //          │         ├─ logoCompound (CompoundPathItem: filled vector letter O)
  //          │         └─ logoPath (filled vector path)
  //          ├─ photoCropGroup (clipped, rect [0, 300, 150, 100], photo overflows to [ -20, 320, 180, 80 ])
  //          │    ├─ photoClipPath (clipping)
  //          │    └─ photoRaster (RasterItem)
  //          ├─ roundedPhotoGroup (clipped, rounded rect, photo fits inside)
  //          │    ├─ roundedClipPath (clipping, rounded)
  //          │    └─ fabricRaster (RasterItem)
  //          ├─ uselessRasterClip (clipped, rect [0, 50, 50, 0], QR raster fits inside [5, 45, 45, 5])
  //          │    ├─ qrClipPath (clipping)
  //          │    └─ qrRaster (RasterItem)
  //          ├─ strayEmptyPath (no fill/stroke)
  //          └─ emptyText (TextFrame "")
  const logoCompound = makeCompoundPath([
    makePath({ filled: true, bounds: [10, 480, 50, 440], name: 'O-outer' }),
    makePath({ filled: true, bounds: [20, 470, 40, 450], name: 'O-hole' })
  ], { bounds: [10, 480, 50, 440], name: 'logo-O' });
  const logoPath = makePath({ filled: true, name: 'logo-K' });
  const photoRaster = makeRaster([-20, 320, 180, 80], 'suit-man');
  const fabricRaster = makeRaster([10, 90, 90, 10], 'fabric');
  const qrRaster = makeRaster([5, 45, 45, 5], 'qr');

  const photoCropGroup = makeGroup({ clipped: true, name: 'photoCrop' }, [
    makePath({ clipping: true, bounds: [0, 300, 150, 100], name: 'photoClip' }),
    photoRaster
  ]);
  const roundedPhotoGroup = makeGroup({ clipped: true, name: 'roundedPhoto' }, [
    makePath({ clipping: true, bounds: [0, 100, 100, 0], rounded: true, name: 'roundedClip' }),
    fabricRaster
  ]);

  const placed = makePlaced(() => makeGroup({ name: 'embeddedRoot' }, [
    makeGroup({ clipped: true, name: 'pageClip' }, [
      makePath({ clipping: true, bounds: [0, 500, 400, 0], name: 'pageClipPath' }),
      makeGroup({ name: 'logoWrap' }, [
        makeGroup({ clipped: true, name: 'logoClip' }, [
          makePath({ clipping: true, bounds: [10, 480, 120, 440], name: 'logoClipPath' }),
          logoCompound,
          logoPath
        ])
      ]),
      photoCropGroup,
      roundedPhotoGroup,
      makeGroup({ clipped: true, name: 'qrClip' }, [
        makePath({ clipping: true, bounds: [0, 50, 50, 0], name: 'qrClipPath' }),
        qrRaster
      ]),
      makePath({ filled: false, stroked: false, name: 'strayEmpty' }),
      makeText('')
    ])
  ]));

  const layer = makeLayer([placed]);
  const doc = { selection: [placed], layers: [layer] };
  const res = loadEngine(doc).run({ scope: 'sel' });

  assert.strictEqual(res.ok, true, res.error);
  assert.strictEqual(res.done.embed, 1);
  assert.strictEqual(res.done.clip, 3); // pageClip, logoClip, qrClip released; 2 photo crops kept
  assert.strictEqual(res.done.groups, 2); // embeddedRoot, logoWrap
  assert.strictEqual(res.done.frames, 5); // 3 clip frames + strayEmpty + emptyText

  // Top-level layer now directly contains unlocked editable items + 2 kept photo crop groups
  const names = layer.pageItems.map((it) => it.name);
  assert.ok(names.includes('logo-O'), 'CompoundPathItem preserved at root');
  assert.ok(names.includes('logo-K'), 'vector PathItem preserved at root');
  assert.ok(names.includes('qr'), 'non-cropping raster clip released');
  assert.ok(names.includes('photoCrop'), 'real rect photo crop kept');
  assert.ok(names.includes('roundedPhoto'), 'rounded photo mask kept');
  assert.strictEqual(layer.pageItems.length, 5);
  assert.strictEqual(logoCompound.pathItems.length, 2, 'CompoundPathItem never ungrouped');
  assert.ok(Array.isArray(doc.selection), 'selection updated in bulk');
  assert.ok(doc.selection.includes(logoPath), 'unpacked vector selected to show anchor points');
  assert.ok(doc.selection.includes(logoCompound));
});

test('keepPhotoClip: false releases 100% of clipping masks including photo crops', () => {
  const photo = makeRaster([-20, 320, 180, 80], 'suit-man');
  const crop = makeGroup({ clipped: true, name: 'photoCrop' }, [
    makePath({ clipping: true, bounds: [0, 300, 150, 100], name: 'photoClip' }),
    photo
  ]);
  const layer = makeLayer([crop]);
  const doc = { selection: [crop], layers: [layer] };

  const res = loadEngine(doc).run({ scope: 'sel', steps: { keepPhotoClip: false } });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.done.clip, 1);
  assert.strictEqual(res.done.frames, 1);
  assert.deepStrictEqual(layer.pageItems.map((i) => i.name), ['suit-man']);
});

test('styled clipping path (with fill or stroke) is preserved when releasing clip', () => {
  const styledClip = makePath({ clipping: true, filled: true, stroked: true, name: 'cardBg' });
  const content = makePath({ filled: true, name: 'icon' });
  const g = makeGroup({ clipped: true }, [styledClip, content]);
  const layer = makeLayer([g]);
  const doc = { selection: [g], layers: [layer] };

  const res = loadEngine(doc).run({ scope: 'sel' });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.done.clip, 1);
  assert.strictEqual(res.done.frames, 0);
  assert.strictEqual(styledClip.clipping, false);
  assert.deepStrictEqual(layer.pageItems.map((i) => i.name).sort(), ['cardBg', 'icon']);
});

test('ungroup: false keeps multi-item non-clipped groups while still releasing nested clips', () => {
  const p1 = makePath({ filled: true, name: 'p1' });
  const p2 = makePath({ filled: true, name: 'p2' });
  const innerClip = makeGroup({ clipped: true }, [makePath({ clipping: true }), p1]);
  const multi = makeGroup({ name: 'multi' }, [innerClip, p2]);
  const layer = makeLayer([multi]);
  const doc = { selection: [multi], layers: [layer] };

  const res = loadEngine(doc).run({ scope: 'sel', steps: { ungroup: false } });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.done.clip, 1);
  assert.strictEqual(res.done.groups, 0);
  assert.strictEqual(layer.pageItems.length, 1);
  assert.strictEqual(layer.pageItems[0].name, 'multi');
  assert.deepStrictEqual(layer.pageItems[0].pageItems.map((i) => i.name).sort(), ['p1', 'p2']);
});

test('broken PlacedItem and locked/hidden items are skipped safely without double counting', () => {
  const broken = makePlaced(() => null, { fail: true, name: 'missing.pdf' });
  const locked = makeGroup({ clipped: true, name: 'lockedGroup' }, [makePath({ clipping: true }), makePath({ filled: true })]);
  locked.locked = true;
  const layer = makeLayer([broken, locked]);
  const doc = { selection: [broken, locked], layers: [layer] };

  const res = loadEngine(doc).run({ scope: 'sel' });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.done.embed, 0);
  assert.strictEqual(res.done.skipped, 2);
});

test('doc scope unpacks across unlocked visible layers and sublayers, skipping locked/hidden layers', () => {
  const vec = makePath({ filled: true, name: 'v1' });
  const subVec = makePath({ filled: true, name: 'v-sub' });
  const subLayer = makeLayer([makeGroup({ clipped: true }, [makePath({ clipping: true }), subVec])]);
  const visibleLayer = makeLayer([makeGroup({ clipped: true }, [makePath({ clipping: true }), vec])], { layers: [subLayer] });
  const lockedLayer = makeLayer([makeGroup({ clipped: true }, [makePath({ clipping: true }), makePath({ filled: true })])], { locked: true });
  const doc = { selection: [], layers: [visibleLayer, lockedLayer] };

  const res = loadEngine(doc).run({ scope: 'doc' });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.done.clip, 2);
  assert.deepStrictEqual(visibleLayer.pageItems.map((i) => i.name), ['v1']);
  assert.deepStrictEqual(subLayer.pageItems.map((i) => i.name), ['v-sub']);
  assert.strictEqual(lockedLayer.pageItems[0].clipped, true);
});

test('locked child inside unlocked group does not crash or infinite-loop puUngroup', () => {
  const unlocked = makePath({ filled: true, name: 'free' });
  const lockedChild = makePath({ filled: true, name: 'lockedChild' });
  lockedChild.locked = true;
  const g = makeGroup({ name: 'mixed' }, [unlocked, lockedChild]);
  const layer = makeLayer([g]);
  const doc = { selection: [g], layers: [layer] };

  const res = loadEngine(doc).run({ scope: 'sel' });
  assert.strictEqual(res.ok, true, res.error);
  assert.strictEqual(res.done.groups, 1);
  assert.strictEqual(res.done.skipped, 1);
  assert.deepStrictEqual(layer.pageItems.map((i) => i.name), ['free', 'mixed']);
  assert.deepStrictEqual(g.pageItems.map((i) => i.name), ['lockedChild']);
});

test('locked clipping path inside unlocked clip group is skipped safely', () => {
  const lockedClip = makePath({ clipping: true, name: 'lockedClip' });
  lockedClip.locked = true;
  const content = makePath({ filled: true, name: 'vec' });
  const g = makeGroup({ clipped: true, name: 'clipG' }, [lockedClip, content]);
  const layer = makeLayer([g]);
  const doc = { selection: [g], layers: [layer] };

  const res = loadEngine(doc).run({ scope: 'sel' });
  assert.strictEqual(res.ok, true, res.error);
  assert.strictEqual(res.done.clip, 1);
  assert.strictEqual(res.done.frames, 0);
  assert.ok(res.done.skipped >= 1);
  assert.ok(layer.pageItems.some((i) => i.name === 'vec'));
});

test('nested PlacedItem inside a GroupItem is embedded and unpacked', () => {
  const vec = makePath({ filled: true, name: 'innerVec' });
  const placed = makePlaced(() => makeGroup({ clipped: true }, [makePath({ clipping: true }), vec]));
  const outer = makeGroup({ name: 'wrapper' }, [placed]);
  const layer = makeLayer([outer]);
  const doc = { selection: [outer], layers: [layer] };

  const res = loadEngine(doc).run({ scope: 'sel' });
  assert.strictEqual(res.ok, true, res.error);
  assert.strictEqual(res.done.embed, 1);
  assert.strictEqual(res.done.clip, 1);
  assert.strictEqual(res.done.groups, 1);
  assert.deepStrictEqual(layer.pageItems.map((i) => i.name), ['innerVec']);
});

test('outer page clip wrapping only a kept photo crop is released using inner clip bounds', () => {
  // Inner photoCrop clips [0, 200, 150, 50], but its RasterItem overflows to [-50, 300, 250, -50].
  // Outer pageClip is [0, 500, 400, 0] — does NOT crop the inner photoCrop's visible clip box!
  const photo = makeRaster([-50, 300, 250, -50], 'bigPhoto');
  const innerCrop = makeGroup({ clipped: true, name: 'photoCrop' }, [
    makePath({ clipping: true, bounds: [0, 200, 150, 50], name: 'innerClip' }),
    photo
  ]);
  const outerPageClip = makeGroup({ clipped: true, name: 'outerPageClip' }, [
    makePath({ clipping: true, bounds: [0, 500, 400, 0], name: 'outerClip' }),
    innerCrop
  ]);
  const layer = makeLayer([outerPageClip]);
  const doc = { selection: [outerPageClip], layers: [layer] };

  const res = loadEngine(doc).run({ scope: 'sel', steps: { keepPhotoClip: true } });
  assert.strictEqual(res.ok, true, res.error);
  assert.strictEqual(res.done.clip, 1); // outerPageClip released; innerCrop kept!
  assert.strictEqual(res.done.frames, 1);
  assert.deepStrictEqual(layer.pageItems.map((i) => i.name), ['photoCrop']);
});

test('suppresses Illustrator modal alerts during PlacedItem.embed() and restores userInteractionLevel', () => {
  const observed = [];
  const vec = makePath({ filled: true, name: 'v1' });
  const placed = makeBase('PlacedItem', {
    name: 'reinterpreted.pdf',
    embed() {
      observed.push(eng.ctx.app.userInteractionLevel);
      const parent = this.parent;
      const idx = parent.pageItems.indexOf(this);
      const g = makeGroup({ name: 'embedded' }, [vec]);
      g.parent = parent;
      parent.pageItems.splice(idx, 1, g);
      this.parent = null;
    }
  });
  const layer = makeLayer([placed]);
  const doc = { selection: [placed], layers: [layer] };
  const eng = loadEngine(doc);

  const res = eng.run({ scope: 'sel' });
  assert.strictEqual(res.ok, true, res.error);
  assert.deepStrictEqual(observed, ['DONTDISPLAYALERTS']);
  assert.strictEqual(eng.ctx.app.userInteractionLevel, 'DISPLAYALERTS');
});

test('pdfUnpackClean splits multi-letter CompoundPathItem into a Group of letters with preserved holes and polarity', () => {
  const kPath = makePath({ filled: true, bounds: [0, 100, 30, 0], name: 'K' });
  const oOuter = makePath({ filled: true, bounds: [40, 100, 90, 0], name: 'O-outer' });
  const oHole = makePath({ filled: true, bounds: [52, 85, 78, 15], name: 'O-hole' });
  const vOuter = makePath({ filled: true, bounds: [100, 100, 160, 0], name: 'OV-outer' });
  const vHole1 = makePath({ filled: true, bounds: [115, 75, 130, 35], name: 'OV-v1' });
  const vHole2 = makePath({ filled: true, bounds: [135, 75, 150, 35], name: 'OV-v2' });
  const lPts = [[170, 100], [185, 100], [185, 15], [220, 15], [220, 0], [170, 0]].map((p) => ({ anchor: p, leftDirection: p, rightDirection: p }));
  const lPath = makeBase('PathItem', {
    name: 'L', clipping: false, filled: true, stroked: false, guides: false,
    geometricBounds: [170, 100, 220, 0], visibleBounds: [170, 100, 220, 0], pathPoints: lPts
  });
  const dotPath = makePath({ filled: true, bounds: [200, 90, 215, 75], name: 'dot' });

  const logo = makeCompoundPath([kPath, oOuter, oHole, vOuter, vHole1, vHole2, lPath, dotPath], { name: 'KOWIL' });
  const layer = makeLayer([logo]);
  const doc = { selection: [logo], layers: [layer] };

  const res = loadEngine(doc).run({ scope: 'sel' });
  assert.strictEqual(res.ok, true, res.error);
  assert.strictEqual(res.done.split, 1);
  assert.strictEqual(layer.pageItems.length, 1, 'wrapped in 1 GroupItem');
  const grp = layer.pageItems[0];
  assert.strictEqual(grp.typename, 'GroupItem');
  assert.strictEqual(grp.name, 'KOWIL');
  assert.strictEqual(grp.pageItems.length, 5);
  assert.deepStrictEqual(grp.pageItems.filter((i) => i.typename === 'PathItem').map((i) => i.name).sort(), ['K', 'L', 'dot']);
  const compounds = grp.pageItems.filter((i) => i.typename === 'CompoundPathItem');
  assert.strictEqual(compounds.length, 2);
  assert.strictEqual(oOuter.polarity, 'POSITIVE');
  assert.strictEqual(oHole.polarity, 'NEGATIVE');
  assert.strictEqual(vOuter.polarity, 'POSITIVE');
  assert.strictEqual(vHole1.polarity, 'NEGATIVE');
  assert.strictEqual(vHole2.polarity, 'NEGATIVE');
  assert.strictEqual(oHole.evenodd, true);
  assert.strictEqual(doc.selection.length, 1);
  assert.strictEqual(doc.selection[0], grp);
});

test('performance: lazy pathPoints reading skips non-overlapping letters and deep ungroup moves each leaf once', () => {
  // 1. Lazy pathPoints on a 50-letter CompoundPathItem where only 1 letter has a hole
  let pointReads = 0;
  const subPaths = [];
  for (let i = 0; i < 50; i++) {
    const x = i * 40;
    const p = makePath({ filled: true, bounds: [x, 100, x + 25, 0], name: 'L' + i });
    const rawPts = p.pathPoints;
    Object.defineProperty(p, 'pathPoints', {
      get() { pointReads++; return rawPts; }
    });
    subPaths.push(p);
  }
  // Add 1 hole inside L0 [0, 100, 25, 0]
  const hole = makePath({ filled: true, bounds: [5, 90, 20, 10], name: 'L0-hole' });
  const rawHolePts = hole.pathPoints;
  Object.defineProperty(hole, 'pathPoints', {
    get() { pointReads++; return rawHolePts; }
  });
  subPaths.push(hole);

  const bigCp = makeCompoundPath(subPaths, { name: 'bigText' });
  const layer1 = makeLayer([bigCp]);
  const res1 = loadEngine({ selection: [bigCp], layers: [layer1] }).run({ scope: 'sel' });
  assert.strictEqual(res1.ok, true, res1.error);
  assert.strictEqual(res1.done.split, 1);
  assert.ok(pointReads <= 4, 'expected <= 4 pathPoints reads for 51 paths, got ' + pointReads);

  // 2. Single-move flattening across 4 nested unclipped groups
  let moves = 0;
  const leaf = makePath({ filled: true, name: 'deepLeaf' });
  const origMove = leaf.move.bind(leaf);
  leaf.move = (t, p) => { moves++; origMove(t, p); };
  const nested = makeGroup({}, [makeGroup({}, [makeGroup({}, [makeGroup({}, [leaf])])])]);
  const layer2 = makeLayer([nested]);
  const res2 = loadEngine({ selection: [nested], layers: [layer2] }).run({ scope: 'sel' });
  assert.strictEqual(res2.ok, true, res2.error);
  assert.strictEqual(moves, 1, 'leaf should be moved once directly to root, got ' + moves);
  assert.deepStrictEqual(layer2.pageItems.map((i) => i.name), ['deepLeaf']);
});
