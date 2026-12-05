// Unit tests for the grid engine and suggestions in layout-grid.js (Layout Grid card).
// The file runs in the panel as a plain script, so it is loaded in a sandbox with a window global.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load() {
  const sandbox = { document: { getElementById: () => null } };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/app/layout-grid.js'), 'utf8'), sandbox);
  return sandbox;
}

const MARGIN = { top: 20, right: 20, bottom: 20, left: 20 };

test('the script publishes GridEngine and GridSuggest on window', () => {
  const w = load();
  assert.strictEqual(typeof w.GridEngine.build, 'function');
  assert.strictEqual(typeof w.GridSuggest.suggest, 'function');
});

test('columns split the inner area into equal tracks separated by the gutter', () => {
  const E = load().GridEngine;
  const r = E.build({ type: 'columns', unit: 'pt', columns: 3, rows: 1, gutter: 10, margin: MARGIN, bleed: 0, baseline: 12 }, { width: 200, height: 100 });
  assert.strictEqual(r.cells.length, 3);
  const widths = r.cells.map((c) => c.w);
  for (const w of widths) assert.ok(Math.abs(w - 140 / 3) < 1e-3);
  assert.ok(Math.abs(r.cells[1].x - r.cells[0].x - r.cells[0].w - 10) < 1e-3, 'gutter between columns');
  assert.strictEqual(r.lines.filter((l) => l.kind === 'margin').length, 4);
});

test('unit conversion round-trips mm and pt', () => {
  const E = load().GridEngine;
  assert.ok(Math.abs(E.toPt(25.4, 'mm') - 72) < 1e-9);
  assert.ok(Math.abs(E.fromPt(72, 'mm') - 25.4) < 1e-9);
});

test('classify tells print from screen and portrait from landscape', () => {
  const G = load().GridSuggest;
  assert.deepStrictEqual({ ...G.classify({ width: 595, height: 842 }, false) }, { kind: 'print', shape: 'portrait' });
  assert.deepStrictEqual({ ...G.classify({ width: 1920, height: 1080 }, true) }, { kind: 'screen', shape: 'landscape' });
  assert.deepStrictEqual({ ...G.classify({ width: 1080, height: 1080 }, true) }, { kind: 'screen', shape: 'square' });
});
