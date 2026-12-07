const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(path.join(__dirname, '../src/app/jsx/pdf-unpack-engine.jsx'), 'utf8');

function rectPts(l, t, r, b, withCollinearHandles) {
  const mk = (x, y, lx, ly, rx, ry) => ({
    anchor: [x, y],
    leftDirection: [lx, ly],
    rightDirection: [rx, ry]
  });
  if (!withCollinearHandles) {
    return [mk(l, t, l, t, l, t), mk(r, t, r, t, r, t), mk(r, b, r, b, r, b), mk(l, b, l, b, l, b)];
  }
  const mx = (l + r) / 2;
  return [
    mk(l, t, l, t, mx, t),
    mk(r, t, mx, t, r, t),
    mk(r, b, r, b, mx, b),
    mk(l, b, mx, b, l, b)
  ];
}

function makePath({ l = 0, t = 100, r = 100, b = 0, filled = true, stroked = false, clipping = false, guides = false, opacity = 100, collinear = false, visibleBounds = null, locked = false, hidden = false, immovable = false } = {}) {
  const item = {
    typename: 'PathItem',
    geometricBounds: [l, t, r, b],
    visibleBounds: visibleBounds || [l, t, r, b],
    pathPoints: rectPts(l, t, r, b, collinear),
    filled,
    stroked,
    fillColor: filled ? { typename: 'RGBColor' } : { typename: 'NoColor' },
    strokeColor: stroked ? { typename: 'RGBColor' } : { typename: 'NoColor' },
    clipping,
    guides,
    opacity,
    locked,
    hidden,
    parent: null,
    remove() {
      if (item.parent && item.parent.pageItems) {
        const idx = item.parent.pageItems.indexOf(item);
        if (idx >= 0) item.parent.pageItems.splice(idx, 1);
      }
      item.parent = null;
    },
    move(target) {
      if (immovable) throw new Error('Cannot move locked item');
      if (item.parent && item.parent.pageItems) {
        const idx = item.parent.pageItems.indexOf(item);
        if (idx >= 0) item.parent.pageItems.splice(idx, 1);
      }
      const dst = target.parent;
      if (dst && dst.pageItems) {
        dst.pageItems.push(item);
        item.parent = dst;
      }
    }
  };
  return item;
}

function makeCompound(subpaths, opts = {}) {
  const cp = {
    typename: 'CompoundPathItem',
    pathItems: subpaths,
    opacity: opts.opacity !== undefined ? opts.opacity : 100,
    locked: !!opts.locked,
    hidden: !!opts.hidden,
    geometricBounds: subpaths[0] ? subpaths[0].geometricBounds : [0, 0, 0, 0],
    visibleBounds: subpaths[0] ? subpaths[0].visibleBounds : [0, 0, 0, 0],
    parent: null,
    remove() {
      if (cp.parent && cp.parent.pageItems) {
        const idx = cp.parent.pageItems.indexOf(cp);
        if (idx >= 0) cp.parent.pageItems.splice(idx, 1);
      }
      cp.parent = null;
    },
    move(target) {
      if (cp.parent && cp.parent.pageItems) {
        const idx = cp.parent.pageItems.indexOf(cp);
        if (idx >= 0) cp.parent.pageItems.splice(idx, 1);
      }
      const dst = target.parent;
      if (dst && dst.pageItems) {
        dst.pageItems.push(cp);
        cp.parent = dst;
      }
    }
  };
  subpaths.forEach((s) => { s.parent = cp; });
  return cp;
}

function makeText(contents, bounds = [10, 90, 50, 70]) {
  const tf = {
    typename: 'TextFrame',
    contents,
    geometricBounds: bounds,
    visibleBounds: bounds,
    locked: false,
    hidden: false,
    parent: null,
    remove() {
      if (tf.parent && tf.parent.pageItems) {
        const idx = tf.parent.pageItems.indexOf(tf);
        if (idx >= 0) tf.parent.pageItems.splice(idx, 1);
      }
      tf.parent = null;
    },
    move(target) {
      if (tf.parent && tf.parent.pageItems) {
        const idx = tf.parent.pageItems.indexOf(tf);
        if (idx >= 0) tf.parent.pageItems.splice(idx, 1);
      }
      const dst = target.parent;
      if (dst && dst.pageItems) {
        dst.pageItems.push(tf);
        tf.parent = dst;
      }
    }
  };
  return tf;
}

function makeGroup(children, { clipped = false, visibleBounds = null, locked = false, hidden = false } = {}) {
  const g = {
    typename: 'GroupItem',
    clipped,
    locked,
    hidden,
    pageItems: [...children],
    visibleBounds: visibleBounds || [0, 100, 100, 0],
    geometricBounds: visibleBounds || [0, 100, 100, 0],
    parent: null,
    remove() {
      if (g.parent && g.parent.pageItems) {
        const idx = g.parent.pageItems.indexOf(g);
        if (idx >= 0) g.parent.pageItems.splice(idx, 1);
      }
      g.parent = null;
    },
    move(target) {
      if (g.parent && g.parent.pageItems) {
        const idx = g.parent.pageItems.indexOf(g);
        if (idx >= 0) g.parent.pageItems.splice(idx, 1);
      }
      const dst = target.parent;
      if (dst && dst.pageItems) {
        dst.pageItems.push(g);
        g.parent = dst;
      }
    }
  };
  children.forEach((c) => { c.parent = g; });
  return g;
}

function runEngine(doc, job) {
  const app = {
    coordinateSystem: 'ARTBOARD',
    documents: [doc],
    activeDocument: doc,
    redraw() {}
  };
  const ctx = vm.createContext({
    app,
    CoordinateSystem: { DOCUMENTCOORDINATESYSTEM: 'DOCUMENT', ARTBOARDCOORDINATESYSTEM: 'ARTBOARD' },
    ElementPlacement: { PLACEBEFORE: 'PLACEBEFORE' }
  });
  vm.runInContext(src, ctx);
  const raw = ctx.pdfUnpackClean(JSON.stringify(job));
  return { res: JSON.parse(raw), app };
}

test('pdf-unpack: detects useless CompoundPath clip, nested clipped group bounds, empty frames, and matches dry vs real', () => {
  const buildTree = () => {
    // Inner real clip: clips an overflowing artwork (-50..150) down to (20..80)
    const innerClip = makePath({ l: 20, t: 80, r: 80, b: 20, clipping: true, filled: false });
    const innerArt = makePath({ l: -50, t: 150, r: 150, b: -50, filled: true });
    // Illustrator bug: visibleBounds of clipped group reports unclipped child bounds!
    const innerGroup = makeGroup([innerClip, innerArt], { clipped: true, visibleBounds: [-50, 150, 150, -50] });

    // Empty items inside outer group: unpainted path, whitespace text, empty compound path
    const emptyPath = makePath({ l: -100, t: 200, r: 200, b: -100, filled: false, stroked: false });
    const emptyText = makeText('   \n  ');
    const emptyCompound = makeCompound([makePath({ filled: false, stroked: false })]);

    // Redundant wrapper group with 1 real item + 1 empty item (should be counted in BOTH dry & real!)
    const wrapper = makeGroup([innerGroup, emptyPath], { clipped: false });

    // Outer useless page clip as 1-subpath CompoundPathItem with collinear bezier handles
    const outerClip = makeCompound([makePath({ l: 0, t: 100, r: 100, b: 0, clipping: true, filled: false, collinear: true })]);
    const pageGroup = makeGroup([outerClip, wrapper, emptyText, emptyCompound], { clipped: true });

    const layer = { locked: false, visible: true, pageItems: [pageGroup], layers: [] };
    pageGroup.parent = layer;
    return { layers: [layer], selection: [pageGroup] };
  };

  const dryDoc = buildTree();
  const { res: dryRes, app } = runEngine(dryDoc, { scope: 'sel', dry: true, steps: { clip: true, empty: true, groups: true, outer: true } });
  assert.strictEqual(app.coordinateSystem, 'ARTBOARD', 'restores coordinateSystem');
  assert.strictEqual(dryRes.ok, true);
  assert.strictEqual(dryRes.done.empty, 3, 'finds all 3 empty frames');
  assert.strictEqual(dryRes.done.groups, 1, 'wrapper group becomes 1-child after empty removed');
  assert.strictEqual(dryRes.done.clip, 1, 'outer CompoundPath page clip is useless once nested clip bounds & empty frames are respected');

  const realDoc = buildTree();
  const { res: realRes } = runEngine(realDoc, { scope: 'sel', dry: false, steps: { clip: true, empty: true, groups: true, outer: true } });
  assert.strictEqual(realRes.ok, true);
  assert.deepStrictEqual(realRes.done, dryRes.done, 'dry preview counts match real clean counts exactly');
  // Real inner clip group survives as the only item on the layer
  assert.strictEqual(realDoc.layers[0].pageItems.length, 1);
  assert.strictEqual(realDoc.layers[0].pageItems[0].clipped, true);
});

test('pdf-unpack: doc scope traverses nested sublayers and puUngroup does not loop on immovable child', () => {
  const immovable = makePath({ filled: true, immovable: true });
  const stuckGroup = makeGroup([immovable], { clipped: false });
  const subEmpty = makePath({ filled: false, stroked: false });
  const subLayer = { locked: false, visible: true, pageItems: [subEmpty, stuckGroup], layers: [] };
  subEmpty.parent = subLayer;
  stuckGroup.parent = subLayer;
  const topLayer = { locked: false, visible: true, pageItems: [], layers: [subLayer] };
  const doc = { layers: [topLayer], selection: [] };

  const { res } = runEngine(doc, { scope: 'doc', dry: false, steps: { clip: true, empty: true, groups: true, outer: false } });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.done.empty, 1, 'removed empty path inside sublayer');
  assert.strictEqual(res.done.groups, 1, 'attempted ungroup safely without infinite loop');
});
