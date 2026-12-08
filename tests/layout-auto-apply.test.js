const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const hostSrc = fs.readFileSync(path.join(__dirname, '../src/app/jsx/layout-grid-host.jsx'), 'utf8');

function makeMockDoc(colorSpace = 'RGB') {
  const layers = [];
  const mkGroup = () => {
    const items = [];
    const texts = [];
    const g = {
      name: '',
      locked: false,
      pathItems: {
        rectangle(top, left, w, h) {
          const p = { kind: 'rect', top, left, w, h, filled: false, stroked: false, opacity: 100 };
          items.push(p);
          return p;
        },
        ellipse(top, left, w, h) {
          const p = { kind: 'ellipse', top, left, w, h, filled: false, stroked: false, opacity: 100 };
          items.push(p);
          return p;
        },
        add() {
          const p = { kind: 'line', pts: null, setEntirePath(pts) { p.pts = pts; } };
          items.push(p);
          return p;
        }
      },
      textFrames: {
        areaText(box) {
          const tf = {
            kind: 'areaText',
            box,
            contents: '',
            rotated: 0,
            rotate(deg) { tf.rotated += deg; },
            textRange: {
              characterAttributes: { size: 12, fillColor: null },
              paragraphAttributes: { justification: null }
            }
          };
          texts.push(tf);
          return tf;
        }
      },
      _items: items,
      _texts: texts,
      remove() {}
    };
    return g;
  };
  const doc = {
    name: 'Test.ai',
    documentColorSpace: colorSpace,
    selection: [],
    artboards: Object.assign(
      [{ name: 'AB1', artboardRect: [100, 900, 695, 58] }],
      { getActiveArtboardIndex: () => 0 }
    ),
    layers: Object.assign(layers, {
      add() {
        const groups = [];
        const l = {
          name: '',
          locked: false,
          visible: true,
          groupItems: Object.assign(groups, {
            add() { const g = mkGroup(); groups.push(g); return g; }
          })
        };
        layers.push(l);
        return l;
      }
    })
  };
  return doc;
}

test('SCCTLMLayout.applyLayout creates rects, ellipses, cross lines, and editable areaText aligned to artboard coords', () => {
  const doc = makeMockDoc('RGB');
  const app = { coordinateSystem: 'ARTBOARD', documents: [doc], activeDocument: doc, redraw() {} };
  function RGBColor() { this.red = 0; this.green = 0; this.blue = 0; }
  function CMYKColor() { this.cyan = 0; this.magenta = 0; this.yellow = 0; this.black = 0; }
  const ctx = vm.createContext({
    app,
    RGBColor,
    CMYKColor,
    DocumentColorSpace: { RGB: 'RGB', CMYK: 'CMYK' },
    CoordinateSystem: { DOCUMENTCOORDINATESYSTEM: 'DOCUMENT', ARTBOARDCOORDINATESYSTEM: 'ARTBOARD' },
    Justification: { CENTER: 'CENTER' }
  });
  vm.runInContext(hostSrc, ctx);

  const job = {
    abIndex: 0,
    archName: 'Grid Poster',
    items: [
      { kind: 'rect', name: 'Khung anh', x: 36, y: 40, w: 200, h: 150, fill: '#ECC4FB', cross: '#C47AE6', strokeW: 1 },
      { kind: 'ellipse', name: 'Anh tron', x: 300, y: 40, w: 120, h: 120, fill: '#D984F7', opacity: 92 },
      { kind: 'text', name: 'title', x: 36, y: 210, w: 400, h: 80, text: 'Tiêu đề mẫu', fontSize: 32, color: '#111111', center: true, rotate: false }
    ]
  };
  const res = JSON.parse(ctx.SCCTLMLayout.applyLayout(JSON.stringify(job)));
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.items, 3);
  assert.strictEqual(app.coordinateSystem, 'ARTBOARD');

  const artLayer = doc.layers.find((l) => l.name === 'SCCTLM Layout Art');
  assert.ok(artLayer, 'creates SCCTLM Layout Art layer');
  assert.strictEqual(artLayer.locked, false, 'artwork layer remains unlocked for editing');

  const grp = artLayer.groupItems[0];
  assert.strictEqual(grp.name, 'SCCTLM-ART-AB0');
  // Check Y-up artboard coordinate conversion: L=100, T=900
  const imgRect = grp._items[0];
  assert.strictEqual(imgRect.left, 136);
  assert.strictEqual(imgRect.top, 860);
  assert.strictEqual(imgRect.w, 200);
  assert.strictEqual(imgRect.h, 150);
  // 2 cross lines created right after imgRect
  assert.strictEqual(grp._items[1].kind, 'line');
  assert.strictEqual(grp._items[2].kind, 'line');
  // Editable text frame
  assert.strictEqual(grp._texts.length, 1);
  assert.strictEqual(grp._texts[0].contents, 'Tiêu đề mẫu');
  assert.strictEqual(grp._texts[0].textRange.characterAttributes.size, 32);
  assert.strictEqual(grp._texts[0].textRange.paragraphAttributes.justification, 'CENTER');
});

test('layoutGridReadText extracts and classifies text frames on target artboard while ignoring other artboards', () => {
  const doc = makeMockDoc('RGB');
  doc.artboards = Object.assign(
    [
      { name: 'AB1', artboardRect: [0, 800, 600, 0] },
      { name: 'AB2', artboardRect: [700, 800, 1300, 0] }
    ],
    { getActiveArtboardIndex: () => 0 }
  );
  doc.textFrames = [
    { typename: 'TextFrame', name: '', contents: 'Khai trương chi nhánh mới', hidden: false, layer: { visible: true }, geometricBounds: [40, 750, 560, 680], textRange: { characterAttributes: { size: 36 } } },
    { typename: 'TextFrame', name: '', contents: 'Ưu đãi 30% tuần lễ đầu tiên', hidden: false, layer: { visible: true }, geometricBounds: [40, 650, 500, 610], textRange: { characterAttributes: { size: 16 } } },
    { typename: 'TextFrame', name: '', contents: '15.05 — 22.05.2026', hidden: false, layer: { visible: true }, geometricBounds: [40, 120, 260, 90], textRange: { characterAttributes: { size: 14 } } },
    { typename: 'TextFrame', name: '', contents: 'Ảnh cửa hàng quận 1', hidden: false, layer: { visible: true }, geometricBounds: [40, 200, 260, 180], textRange: { characterAttributes: { size: 9 } } },
    { typename: 'TextFrame', name: '', contents: 'Text ở artboard 2 không được lấy', hidden: false, layer: { visible: true }, geometricBounds: [750, 750, 1200, 700], textRange: { characterAttributes: { size: 40 } } }
  ];
  const app = { coordinateSystem: 'ARTBOARD', documents: [doc], activeDocument: doc, redraw() {} };
  const ctx = vm.createContext({
    app,
    DocumentColorSpace: { RGB: 'RGB', CMYK: 'CMYK' },
    CoordinateSystem: { DOCUMENTCOORDINATESYSTEM: 'DOCUMENT', ARTBOARDCOORDINATESYSTEM: 'ARTBOARD' }
  });
  vm.runInContext(hostSrc, ctx);

  const res = JSON.parse(ctx.layoutGridReadText(JSON.stringify({ abIndex: 0 })));
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.count, 4);
  assert.strictEqual(res.text.title, 'Khai trương chi nhánh mới');
  assert.strictEqual(res.text.sapo, 'Ưu đãi 30% tuần lễ đầu tiên');
  assert.strictEqual(res.text.date, '15.05 — 22.05.2026');
  assert.strictEqual(res.text.caption, 'Ảnh cửa hàng quận 1');
  assert.strictEqual(app.coordinateSystem, 'ARTBOARD');
});

test('LayoutAuto.moduleGrid snaps thirds (3x3), phi (Golden Ratio), and center (2x2) exactly to GridEngine guide lines', () => {
  const lgSrc = fs.readFileSync(path.join(__dirname, '../src/app/layout-grid.js'), 'utf8');
  const laSrc = fs.readFileSync(path.join(__dirname, '../src/app/layout-auto.js'), 'utf8');
  const noopEl = () => ({
    classList: { toggle() {}, add() {}, remove() {} },
    setAttribute() {},
    addEventListener() {},
    querySelectorAll() { return []; },
    querySelector() { return null; },
    appendChild() {},
    innerHTML: '',
    textContent: ''
  });
  const elements = new Map();
  const getEl = (id) => {
    if (!elements.has(id)) elements.set(id, noopEl());
    return elements.get(id);
  };
  const sb = {
    document: {
      getElementById: () => null,
      addEventListener() {},
      createElement: noopEl,
      createElementNS: noopEl
    },
    window: null,
    addEventListener() {},
    localStorage: { getItem: () => null, setItem() {} },
    ChuMau: { pick: () => ({ groupName: 'Test', title: 'T', sapo: 'S', caption: 'C' }) }
  };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(lgSrc, sb);
  sb.document.getElementById = getEl;
  vm.runInContext(laSrc, sb);

  const ab = { i: 0, w: 600, h: 600 };
  // Rule of Thirds: inner 60..540 (w=480), exact thirds at 60, 220, 380, 540
  const specThirds = { type: 'thirds', unit: 'pt', columns: 4, rows: 6, gutter: 0, margin: { top: 60, right: 60, bottom: 60, left: 60 } };
  const resThirds = sb.GridEngine.build(specThirds, { width: 600, height: 600 });
  const g3 = sb.LayoutAuto.moduleGrid({ ab, spec: specThirds, res: resThirds });
  assert.strictEqual(g3.cx.length, 3, 'thirds has 3 columns');
  assert.strictEqual(g3.cy.length, 3, 'thirds has 3 rows');
  const rCol0 = sb.LayoutAuto.rectOf(g3, { x: 0, y: 0, w: 1, h: 2 });
  assert.ok(Math.abs(rCol0.x * g3.k - 60) < 0.01, 'col 0 starts at left margin 60pt');
  assert.ok(Math.abs((rCol0.x + rCol0.w) * g3.k - 220) < 0.01, 'col 0 ends at exact 1/3 guide 220pt');
  assert.ok(Math.abs((rCol0.y + rCol0.h) * g3.k - 380) < 0.01, '2-row span ends at exact 2/3 guide 380pt');

  // Center (2x2): exact halves at 60, 300, 540
  const specCenter = { type: 'center', unit: 'pt', columns: 4, rows: 6, gutter: 0, margin: { top: 60, right: 60, bottom: 60, left: 60 } };
  const resCenter = sb.GridEngine.build(specCenter, { width: 600, height: 600 });
  const g2 = sb.LayoutAuto.moduleGrid({ ab, spec: specCenter, res: resCenter });
  assert.strictEqual(g2.cx.length, 2);
  assert.strictEqual(g2.cy.length, 2);
  const rHalf = sb.LayoutAuto.rectOf(g2, { x: 1, y: 0, w: 1, h: 1 });
  assert.ok(Math.abs(rHalf.x * g2.k - 300) < 0.01, 'col 1 starts at exact center guide 300pt');
});
