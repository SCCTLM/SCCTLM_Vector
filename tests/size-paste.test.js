// Unit tests for size-paste.js: finding artboard sizes in pasted order text
// ("70cm x 30cm", "2m4 x 1m2", "rộng 2,5m cao 80cm") and flagging sizes Illustrator cannot hold.
const test = require('node:test');
const assert = require('node:assert');
const SizePaste = require('../src/app/size-paste.js');

function sizes(text, unit) {
  return SizePaste.parse(text, unit || 'cm').map((c) => [c.w, c.h, c.unit]);
}

test('parse reads a plain W x H pair with its unit', () => {
  assert.deepStrictEqual(sizes('70cm x 30cm'), [[70, 30, 'cm']]);
  assert.deepStrictEqual(sizes('60x90cm'), [[60, 90, 'cm']]);
  assert.deepStrictEqual(sizes('1920x1080px'), [[1920, 1080, 'px']]);
});

test('parse reads the Vietnamese metre shorthand 2m4 = 2.4 m', () => {
  assert.deepStrictEqual(sizes('2m4 x 1m2'), [[2.4, 1.2, 'm']]);
});

test('parse reads width/height keywords and normalises mixed units', () => {
  assert.deepStrictEqual(sizes('rộng 2,5m cao 80cm'), [[250, 80, 'cm']]);
});

test('parse finds every size in a longer message, in order', () => {
  assert.deepStrictEqual(sizes('Bạt 3m x 2m và tờ rơi A5 148x210mm'), [[3, 2, 'm'], [148, 210, 'mm']]);
});

test('parse returns nothing for text without a size', () => {
  assert.deepStrictEqual(sizes('Xin chào, gửi file giúp mình'), []);
});

test('tooBig flags sides over the Illustrator limit of 16383 pt (about 5.78 m)', () => {
  const [big] = SizePaste.parse('10m x 8m', 'cm');
  const [fits] = SizePaste.parse('5m x 3m', 'cm');
  assert.strictEqual(SizePaste.tooBig(big), true);
  assert.strictEqual(SizePaste.tooBig(fits), false);
  assert.strictEqual(SizePaste.MAX_PT, 16383);
});

test('label uses a comma decimal and the unit', () => {
  assert.strictEqual(SizePaste.label({ w: 2.4, h: 1.2, unit: 'm' }), '2,4 × 1,2 m');
});
