// Run: node --test tests/pdf-unpack-panel.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const APP = path.join(__dirname, '../src/app');

function makeEl(id, attrs = {}) {
  const listeners = {};
  const classes = new Set();
  return {
    id,
    attrs: Object.assign({}, attrs),
    checked: false,
    disabled: false,
    textContent: '',
    className: '',
    onclick: null,
    parentNode: { classList: { toggle() {} } },
    classList: {
      toggle(c, on) { if (on) classes.add(c); else classes.delete(c); },
      contains(c) { return classes.has(c); }
    },
    getAttribute(k) { return this.attrs[k] || null; },
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    dispatch(ev, e = {}) { (listeners[ev] || []).forEach((fn) => fn.call(this, e)); }
  };
}

test('pdf-unpack-panel runs 1-click unpack with persisted steps and renders summary', async () => {
  const els = {
    'pu-card': makeEl('pu-card'),
    'pu-scope': makeEl('pu-scope'),
    'pu-embed': makeEl('pu-embed'),
    'pu-ungroup': makeEl('pu-ungroup'),
    'pu-keep-photo': makeEl('pu-keep-photo'),
    'pu-frames': makeEl('pu-frames'),
    'pu-run': makeEl('pu-run'),
    'pu-split': makeEl('pu-split'),
    'pu-note': makeEl('pu-note')
  };
  const scopeBtns = [makeEl('s-sel', { 'data-scope': 'sel' }), makeEl('s-doc', { 'data-scope': 'doc' })];
  els['pu-scope'].querySelectorAll = () => scopeBtns;

  const calls = [];
  const store = {};
  const sandbox = {
    window: null,
    document: { getElementById: (id) => els[id] || null },
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); }
    },
    Bridge: {
      available: true,
      pdfUnpackClean(job) {
        calls.push(job);
        return Promise.resolve({ ok: true, done: { embed: 1, groups: 3, clip: 2, frames: 4, skipped: 0 } });
      },
      pdfUnpackSplitCompound() {
        calls.push({ split: true });
        return Promise.resolve({ ok: true, done: { compounds: 1, shapes: 12, skipped: 0 } });
      }
    }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(APP, 'pdf-unpack-panel.js'), 'utf8'), sandbox);

  // Defaults all enabled
  assert.strictEqual(els['pu-embed'].checked, true);
  assert.strictEqual(els['pu-ungroup'].checked, true);
  assert.strictEqual(els['pu-keep-photo'].checked, true);
  assert.strictEqual(els['pu-frames'].checked, true);

  // Toggle keepPhotoClip off and run in 1 click
  els['pu-keep-photo'].checked = false;
  els['pu-keep-photo'].dispatch('change');
  els['pu-run'].onclick();
  await new Promise((r) => setImmediate(r));

  assert.strictEqual(calls.length, 1);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(calls[0])), {
    scope: 'sel',
    steps: { embed: true, ungroup: true, keepPhotoClip: false, frames: true }
  });
  assert.match(els['pu-note'].textContent, /embed 1 link, bung 3 nhóm, bỏ 2 clip, xoá 4 khung thừa/);
  assert.match(els['pu-note'].className, /is-ok/);

  // Click dedicated Split Compound button
  els['pu-split'].onclick();
  await new Promise((r) => setImmediate(r));
  assert.strictEqual(calls.length, 2);
  assert.match(els['pu-note'].textContent, /tách 1 compound thành 12 hình riêng/);
});
