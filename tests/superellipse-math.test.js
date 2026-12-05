// Unit tests for jsx/superellipse-math.jsx (Super Icon): the Bezier outline lies on the
// superellipse |x/a|^n + |y/b|^n = 1, exponents are clamped, and the note tag round-trips.
const test = require('node:test');
const assert = require('node:assert');
const SE = require('../src/app/jsx/superellipse-math.jsx');

function onCurve(p, a, b, n) {
  return Math.pow(Math.abs(p[0] / a), n) + Math.pow(Math.abs(p[1] / b), n);
}

test('clampN keeps the exponent between N_MIN and N_MAX, falls back to an ellipse; parseN accepts a comma decimal', () => {
  assert.strictEqual(SE.clampN(0.01), SE.N_MIN);
  assert.strictEqual(SE.clampN(0), 2);
  assert.strictEqual(SE.clampN('x'), 2);
  assert.strictEqual(SE.clampN(100), SE.N_MAX);
  assert.strictEqual(SE.clampN(4), 4);
  assert.strictEqual(SE.parseN('3,5'), 3.5);
  assert.ok(Number.isNaN(SE.parseN('abc')));
});

test('whole-shape anchors lie on the superellipse for several exponents', () => {
  for (const n of [2, 2.5, 4, 8]) {
    const segs = SE.build({ w: 200, h: 100, n, mode: 'whole' });
    assert.ok(segs.length >= 8, 'n=' + n);
    for (const s of segs) assert.ok(Math.abs(onCurve(s.a, 100, 50, n) - 1) < 1e-3, `n=${n} anchor ${s.a}`);
  }
});

test('the outline is symmetric and closes around the centre', () => {
  const segs = SE.build({ w: 120, h: 120, n: 4, mode: 'whole' });
  const xs = segs.map((s) => s.a[0]);
  const ys = segs.map((s) => s.a[1]);
  assert.ok(Math.abs(Math.max(...xs) - 60) < 1e-6 && Math.abs(Math.min(...xs) + 60) < 1e-6);
  assert.ok(Math.abs(Math.max(...ys) - 60) < 1e-6 && Math.abs(Math.min(...ys) + 60) < 1e-6);
});

test('corner mode keeps straight edges and stays inside the box', () => {
  const segs = SE.build({ w: 200, h: 100, n: 4, mode: 'corner', r: 20 });
  assert.ok(segs.length > 0);
  for (const s of segs) {
    assert.ok(Math.abs(s.a[0]) <= 100 + 1e-6 && Math.abs(s.a[1]) <= 50 + 1e-6, 'anchor ' + s.a);
  }
});

test('build rejects an empty box', () => {
  assert.deepStrictEqual(SE.build({ w: 0, h: 10, n: 4 }), []);
  assert.deepStrictEqual(SE.build({ w: 10, h: -1, n: 4 }), []);
});

test('the note tag round-trips and ignores foreign notes', () => {
  const note = SE.encodeTag({ v: 1, mode: 'whole', n: 4, r: 20, prec: 'std', orig: null, pn: '' });
  assert.ok(note.startsWith(SE.TAG));
  const back = SE.decodeTag(note);
  assert.strictEqual(back.mode, 'whole');
  assert.strictEqual(back.n, 4);
  assert.strictEqual(SE.decodeTag('some other note'), null);
  assert.strictEqual(SE.decodeTag(SE.TAG + '{broken'), null);
});

test('original points survive normalise / denormalise against the same bounds', () => {
  const pts = [[10, 20, 10, 20, 10, 20, true], [50, 80, 45, 80, 55, 80, false]];
  const norm = SE.normalisePoints(pts, 0, 100, 100, 0);
  const back = SE.denormalisePoints(norm, 0, 100, 100, 0);
  for (let i = 0; i < pts.length; i++) {
    for (let k = 0; k < 6; k++) assert.ok(Math.abs(back[i][k] - pts[i][k]) < 1e-4);
  }
  assert.strictEqual(SE.normalisePoints(pts, 0, 0, 0, 0), null);
});
