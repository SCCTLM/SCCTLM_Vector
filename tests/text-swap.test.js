// Unit tests for text-swap.js: case changes that keep abbreviations, number and currency
// formatting, and legacy Vietnamese encodings (TCVN3, VNI) to Unicode.
const test = require('node:test');
const assert = require('node:assert');
const TextSwap = require('../src/app/text-swap.js');

function swap(op, text, opts) {
  return TextSwap.applyChanges(text, TextSwap.run(text, op, opts || {}));
}

const SAMPLE = 'giá 3000000 VNĐ  ,  xin chào TP.HCM 1.5tr';

test('case changes keep protected abbreviations such as VNĐ and TP.HCM', () => {
  assert.strictEqual(swap('upper', SAMPLE), 'GIÁ 3000000 VNĐ  ,  XIN CHÀO TP.HCM 1.5TR');
  assert.strictEqual(swap('title', SAMPLE), 'Giá 3000000 VNĐ  ,  Xin Chào TP.HCM 1.5tr');
  assert.strictEqual(swap('sentence', SAMPLE), 'Giá 3000000 VNĐ  ,  xin chào TP.HCM 1.5tr');
});

test('run reports each change as a range with the old and new text', () => {
  assert.deepStrictEqual(TextSwap.run('abc', 'upper'), [{ s: 0, e: 3, to: 'ABC', from: 'abc' }]);
  assert.deepStrictEqual(TextSwap.run('', 'upper'), []);
  assert.deepStrictEqual(TextSwap.run('abc', 'no-such-op'), []);
});

test('number formats switch between Vietnamese and English separators', () => {
  assert.strictEqual(swap('vn', SAMPLE), 'giá 3.000.000 VNĐ  ,  xin chào TP.HCM 1,5tr');
  assert.strictEqual(swap('en', SAMPLE), 'giá 3,000,000 VNĐ  ,  xin chào TP.HCM 1.5tr');
  assert.strictEqual(swap('group', SAMPLE), 'giá 3.000.000 VNĐ  ,  xin chào TP.HCM 1.5tr');
  assert.strictEqual(swap('ungroup', 'giá 3.000.000 VNĐ'), 'giá 3000000 VNĐ');
});

test('money unifies the currency suffix and kTr expands k / tr amounts', () => {
  assert.strictEqual(swap('money', 'Giá 3000.000 VNĐ · ưu đãi 25.000đ', { currency: 'VNĐ' }), 'Giá 3000.000 VNĐ · ưu đãi 25.000 VNĐ');
  assert.strictEqual(swap('kTr', 'Combo 1,5tr, ship 30k'), 'Combo 1.500.000đ, ship 30.000đ');
});

test('spaces collapses runs of spaces and tidies spaces around punctuation', () => {
  assert.strictEqual(swap('spaces', SAMPLE), 'giá 3000000 VNĐ, xin chào TP.HCM 1.5tr');
});

test('TCVN3 and VNI text converts to Unicode', () => {
  assert.strictEqual(swap('tcvn3', 'ViÖt Nam'), 'Việt Nam');
  assert.strictEqual(swap('vni', 'Vieät Nam'), 'Việt Nam');
});

test('nfc leaves already-composed text unchanged', () => {
  assert.strictEqual(swap('nfc', SAMPLE), SAMPLE);
});
