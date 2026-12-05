// Wiring checks across the panel: every file the page and the engine load exists, every host
// function the Bridge calls is defined in an engine file, shared modules still publish their globals
// when CEP exposes `module` (Node enabled), panels never poll Illustrator on a timer, and no panel
// reports invented results when Illustrator is not connected.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = path.join(__dirname, '../src/app');
const read = (rel) => fs.readFileSync(path.join(app, rel), 'utf8');
const appScripts = fs.readdirSync(app).filter((f) => f.endsWith('.js'));
const jsxFiles = fs.readdirSync(path.join(app, 'jsx')).filter((f) => f.endsWith('.jsx'));

test('every script and stylesheet referenced by index.html exists', () => {
  const html = read('index.html');
  const refs = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"#:]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length > 40);
  for (const ref of refs) assert.ok(fs.existsSync(path.join(app, ref)), 'missing ' + ref);
});

test('every #include in engine.jsx exists', () => {
  const includes = [...read('jsx/engine.jsx').matchAll(/#include "([^"]+)"/g)].map((m) => m[1]);
  assert.ok(includes.includes('qr-engine.jsx') && includes.includes('relink-engine.jsx'));
  for (const inc of includes) assert.ok(fs.existsSync(path.join(app, 'jsx', inc)), 'missing ' + inc);
});

test('every engine file parses as script code', () => {
  for (const f of jsxFiles) {
    const src = read('jsx/' + f).replace(/^\s*#(include|target|targetengine)\b.*$/gm, '');
    assert.doesNotThrow(() => new vm.Script(src, { filename: f }), f);
  }
});

test('every host function the Bridge calls is defined in an engine file', () => {
  const bridge = read('bridge.js');
  const called = new Set([
    ...[...bridge.matchAll(/evalScript\('([A-Za-z]+)\(/g)].map((m) => m[1]),
    ...[...bridge.matchAll(/dedupeRead\('[A-Za-z]+', '([A-Za-z]+)\(/g)].map((m) => m[1])
  ]);
  const engines = jsxFiles.map((f) => read('jsx/' + f)).join('\n');
  for (const fn of called) {
    assert.match(engines, new RegExp('function ' + fn + '\\s*\\('), 'no engine function ' + fn);
  }
  assert.match(engines, /var SCCTLMLayout = /, 'layout grid host object');
});

test('shared modules publish their globals even when CEP exposes module', () => {
  const cases = [
    ['qr-encode.js', 'QREncode'], ['qr-style.js', 'QRStyle'], ['size-paste.js', 'SizePaste'],
    ['text-swap.js', 'TextSwap'], ['jsx/superellipse-math.jsx', 'Superellipse'], ['layout-grid.js', 'GridEngine'],
    ['layout-grid.js', 'GridSuggest']
  ];
  for (const [file, name] of cases) {
    const sandbox = { module: { exports: {} }, document: { getElementById: () => null } };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(read(file), sandbox);
    assert.ok(sandbox[name], `${file} must set window.${name}`);
  }
});

test('no panel script polls Illustrator with setInterval', () => {
  for (const f of appScripts) {
    assert.doesNotMatch(read(f), /\bsetInterval\s*\(/, f + ' uses setInterval');
  }
});

test('no panel reports invented results outside Illustrator', () => {
  for (const f of appScripts) {
    const src = read(f);
    assert.doesNotMatch(src, /'Demo:|DemoHost|demo: true|Số giả/, f + ' still has a demo fallback');
  }
});
