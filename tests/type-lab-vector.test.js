const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const TypeLabVector = require('../src/app/type-lab-vector.js');
const jsxSrc = fs.readFileSync(path.join(__dirname, '../src/app/jsx/type-lab-engine.jsx'), 'utf8');

test('TypeLabVector.createRecorder captures polylines, circles, arcs, transforms, and clipped slice contours', () => {
  const rec = TypeLabVector.createRecorder(800, {
    inkPolygons: [[[100, 100], [300, 100], [300, 300], [100, 300]]],
    inkColor: '#FF5500'
  });

  // Stroked polyline
  rec.strokeStyle = '#112233';
  rec.lineWidth = 4;
  rec.beginPath();
  rec.moveTo(10, 20);
  rec.lineTo(110, 20);
  rec.stroke();

  // Translated circle
  rec.save();
  rec.translate(200, 300);
  rec.fillStyle = 'rgba(255, 0, 128, 0.5)';
  rec.beginPath();
  rec.arc(0, 0, 25, 0, Math.PI * 2);
  rec.fill();
  rec.restore();

  // Clipped slice drawImage
  rec.save();
  rec.beginPath();
  rec.rect(0, 0, 400, 400);
  rec.clip();
  rec.translate(10, 5);
  rec.drawImage({}, 0, 0, 800, 800);
  rec.restore();

  const out = rec.result('mixed');
  assert.strictEqual(out.w, 800);
  assert.strictEqual(out.shapes.length, 3);
  assert.strictEqual(out.shapes[0].t, 'p');
  assert.deepStrictEqual(out.shapes[0].pts, [[10, 20], [110, 20]]);
  assert.strictEqual(out.shapes[0].s, '#112233');

  assert.strictEqual(out.shapes[1].t, 'c');
  assert.strictEqual(out.shapes[1].x, 200);
  assert.strictEqual(out.shapes[1].y, 300);
  assert.strictEqual(out.shapes[1].r, 25);
  assert.strictEqual(out.shapes[1].f, '#FF0080');
  assert.strictEqual(out.shapes[1].o, 50);

  assert.strictEqual(out.shapes[2].t, 'cg');
  assert.strictEqual(out.shapes[2].f, '#FF5500');
  assert.strictEqual(out.shapes[2].rings.length, 1);
  assert.deepStrictEqual(out.shapes[2].rings[0][0], [110, 105]);
});

test('TypeLabVector.fromSticker handles real Sticker.build() schema, Path2D, arcTo, and traceMaskPolygons', () => {
  const sticker = TypeLabVector.fromSticker([
    { fill: { type: 'solid', color: '#FFFFFF' }, paths: [[[0, 0], [100, 0], [100, 100], [0, 100]]] },
    { fill: { type: 'linear', stops: [[0, '#cfd3d8', 1], [1, '#f5f6f8', 1]] }, paths: [[[0, 0], [50, 0], [50, 50]]] },
    { fill: { type: 'none' }, stroke: 1.5, strokeColor: '#FF0000', paths: [
      [[10, 10], [90, 10], [90, 90], [10, 90]],
      [[30, 30], [70, 30], [70, 70], [30, 70]]
    ] }
  ], 800);
  assert.strictEqual(sticker.shapes.length, 3);
  assert.strictEqual(sticker.shapes[0].t, 'p');
  assert.strictEqual(sticker.shapes[0].f, '#FFFFFF');
  assert.strictEqual(sticker.shapes[1].f, '#F5F6F8');
  assert.strictEqual(sticker.shapes[2].t, 'cp');
  assert.strictEqual(sticker.shapes[2].s, '#FF0000');
  assert.strictEqual(sticker.shapes[2].sw, 1.5);

  // Path2D & arcTo regression (contour, maze, glyph square, mosaic)
  const rec = TypeLabVector.createRecorder(800);
  const p2d = new TypeLabVector.Path2D();
  p2d.moveTo(0, 0);
  p2d.lineTo(100, 0);
  p2d.arc(100, 50, 50, -Math.PI / 2, Math.PI / 2);
  rec.strokeStyle = '#22AAEE';
  rec.lineWidth = 3;
  rec.stroke(p2d);

  rec.beginPath();
  rec.moveTo(10, 0);
  rec.arcTo(50, 0, 50, 40, 10);
  rec.lineTo(50, 40);
  rec.fillStyle = '#334455';
  rec.fill();
  assert.strictEqual(rec.result('maze').shapes.length, 2);

  const loops = TypeLabVector.traceMaskPolygons((x, y) => x >= 200 && x <= 400 && y >= 200 && y <= 400, 600, 20);
  assert.ok(loops.length >= 1, 'extracts at least one closed contour');
  assert.ok(loops[0].length >= 4);
});

test('typeLabInsert builds native PathItems, ellipses, CompoundPathItems, and clipped groups on active artboard', () => {
  const created = { paths: 0, ellipses: 0, compounds: 0, clippedGroups: 0 };
  const makeGroup = () => {
    const g = {
      name: '',
      clipped: false,
      pathItems: {
        add() {
          created.paths++;
          return { pts: null, closed: false, filled: false, stroked: false, setEntirePath(p) { this.pts = p; } };
        },
        ellipse(top, left, w, h) {
          created.ellipses++;
          return { top, left, w, h, filled: false, stroked: false };
        }
      },
      compoundPathItems: {
        add() {
          created.compounds++;
          return { pathItems: { add() { return { pts: null, setEntirePath(p) { this.pts = p; } }; } } };
        }
      },
      groupItems: {
        add() {
          const child = makeGroup();
          Object.defineProperty(child, 'clipped', {
            get() { return this._c || false; },
            set(v) { this._c = v; if (v) created.clippedGroups++; }
          });
          return child;
        }
      }
    };
    return g;
  };

  const doc = {
    documentColorSpace: 'CMYK',
    selection: [],
    artboards: Object.assign([{ artboardRect: [0, 1000, 1000, 0] }], { getActiveArtboardIndex: () => 0 }),
    activeLayer: {
      locked: false,
      visible: true,
      groupItems: { add: makeGroup }
    }
  };
  const app = { coordinateSystem: 'ARTBOARD', documents: [doc], activeDocument: doc, redraw() {} };
  function RGBColor() {}
  function CMYKColor() {}
  const ctx = vm.createContext({
    app, RGBColor, CMYKColor,
    DocumentColorSpace: { RGB: 'RGB', CMYK: 'CMYK' },
    CoordinateSystem: { DOCUMENTCOORDINATESYSTEM: 'DOCUMENT', ARTBOARDCOORDINATESYSTEM: 'ARTBOARD' },
    StrokeCap: { ROUNDENDCAP: 'ROUND', BUTTENDCAP: 'BUTT' },
    StrokeJoin: { ROUNDENDJOIN: 'ROUND' }
  });
  vm.runInContext(jsxSrc, ctx);

  const job = {
    w: 800, h: 800, mode: 'lines',
    shapes: [
      { t: 'c', x: 400, y: 400, r: 50, f: '#FF0000', s: '', sw: 0, o: 100 },
      { t: 'p', pts: [[100, 100], [700, 100]], cl: 0, f: '', s: '#00FF00', sw: 6, o: 100, cap: 'round' },
      { t: 'cp', rings: [[[0, 0], [100, 0], [100, 100]], [[20, 20], [80, 20], [80, 80]]], f: '#0000FF', s: '', sw: 0, o: 100 },
      { t: 'cg', clip: [[0, 0], [400, 0], [400, 400], [0, 400]], rings: [[[50, 50], [200, 50], [200, 200]]], f: '#FFFFFF', o: 100 }
    ]
  };
  const res = JSON.parse(ctx.typeLabInsert(JSON.stringify(job)));
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.count, 4);
  assert.strictEqual(created.ellipses, 1);
  assert.strictEqual(created.compounds, 1);
  assert.strictEqual(created.clippedGroups, 1);
  assert.strictEqual(app.coordinateSystem, 'ARTBOARD');
});
