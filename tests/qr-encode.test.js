// Unit tests for qr-encode.js and qr-style.js. The encoder is checked against the published
// "HELLO WORLD" 1-M worked example (data and Reed-Solomon codewords), and the finished matrix is
// read back with an independent zigzag reader and the ISO 18004 mask formulas.
const test = require('node:test');
const assert = require('node:assert');
const QREncode = require('../src/app/qr-encode.js');
const QRStyle = require('../src/app/qr-style.js');

const HELLO_DATA = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
const HELLO_ECC = [196, 35, 39, 119, 235, 215, 231, 226, 93, 23];

const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
];

// Read the codewords back out of the matrix in the standard placement order.
function readCodewords(qr) {
  const s = qr.size;
  const bits = [];
  for (let right = s - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const up = ((right + 1) & 2) === 0;
    for (let v = 0; v < s; v++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const y = up ? s - 1 - v : v;
        if (qr.fn[y][x]) continue;
        bits.push(qr.modules[y][x] !== MASKS[qr.mask](x, y));
      }
    }
  }
  const out = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    let b = 0;
    for (let k = 0; k < 8; k++) b = (b << 1) | (bits[i + k] ? 1 : 0);
    out.push(b);
  }
  return out;
}

test('Reed-Solomon remainder matches the published HELLO WORLD 1-M example', () => {
  const T = QREncode._test;
  assert.deepStrictEqual(T.rsRemainder(HELLO_DATA, T.rsDivisor(10)), HELLO_ECC);
});

test('format bits match the ISO 18004 table for mask 0', () => {
  const T = QREncode._test;
  assert.strictEqual(T.formatBits(0, 0), 0b111011111000100); // L
  assert.strictEqual(T.formatBits(1, 0), 0b101010000010010); // M
  assert.strictEqual(T.formatBits(2, 0), 0b011010101011111); // Q
  assert.strictEqual(T.formatBits(3, 0), 0b001011010001001); // H
});

test('encode places the HELLO WORLD 1-M data and ECC codewords, readable after unmasking', () => {
  const qr = QREncode.encode('HELLO WORLD', { minEcl: 'M', boost: false });
  assert.strictEqual(qr.version, 1);
  assert.strictEqual(qr.size, 21);
  assert.strictEqual(qr.ecl, 'M');
  assert.strictEqual(qr.mode, 'alnum');
  assert.deepStrictEqual(readCodewords(qr).slice(0, 26), HELLO_DATA.concat(HELLO_ECC));
});

test('every mask choice still reads back the same codewords', () => {
  for (let mask = 0; mask < 8; mask++) {
    const qr = QREncode.encode('HELLO WORLD', { minEcl: 'M', boost: false, mask });
    assert.strictEqual(qr.mask, mask);
    assert.deepStrictEqual(readCodewords(qr).slice(0, 26), HELLO_DATA.concat(HELLO_ECC), 'mask ' + mask);
  }
});

test('finder patterns sit in three corners with a light separator', () => {
  const qr = QREncode.encode('https://scctlm.vn');
  const s = qr.size;
  for (const [cx, cy] of [[3, 3], [s - 4, 3], [3, s - 4]]) {
    assert.strictEqual(qr.modules[cy][cx], true, 'centre dark');
    assert.strictEqual(qr.modules[cy - 2][cx], false, 'inner ring light');
    assert.strictEqual(qr.modules[cy - 3][cx], true, 'outer ring dark');
  }
});

test('longer text picks a larger version and ECL boost never lowers the requested level', () => {
  const small = QREncode.encode('HI');
  const big = QREncode.encode('x'.repeat(300), { minEcl: 'M' });
  assert.strictEqual(small.size, 17 + 4 * small.version);
  assert.ok(big.version > small.version);
  assert.ok(['M', 'Q', 'H'].includes(big.ecl));
  assert.throws(() => QREncode.encode('x'.repeat(5000)), /quá dài/);
});

test('pickMode chooses the densest mode and compactHint upper-cases bare URLs', () => {
  assert.strictEqual(QREncode.pickMode('0123456789'), 'numeric');
  assert.strictEqual(QREncode.pickMode('HELLO WORLD'), 'alnum');
  assert.strictEqual(QREncode.pickMode('hello'), 'byte');
  assert.strictEqual(QREncode.compactHint('https://scctlm.vn'), 'HTTPS://SCCTLM.VN');
  assert.strictEqual(QREncode.compactHint('https://scctlm.vn/a?b=1'), null);
});

test('qr-style offers 8 body, 4 eye and 4 ball styles, each producing all three shape kinds', () => {
  assert.deepStrictEqual([QRStyle.BODY.length, QRStyle.EYE.length, QRStyle.BALL.length], [8, 4, 4]);
  const qr = QREncode.encode('https://scctlm.vn', { minEcl: 'H' });
  const kinds = (res) => [...new Set(res.shapes.map((sh) => sh.k))].sort();
  for (const body of QRStyle.BODY) {
    const res = QRStyle.build(qr, { body: body.id, eye: 'square', ball: 'square' });
    assert.deepStrictEqual(kinds(res), ['ball', 'eye', 'mod'], `body ${body.id}`);
  }
  for (const eye of QRStyle.EYE) {
    for (const ball of QRStyle.BALL) {
      const res = QRStyle.build(qr, { body: 'square', eye: eye.id, ball: ball.id });
      assert.deepStrictEqual(kinds(res), ['ball', 'eye', 'mod'], `eye ${eye.id} ball ${ball.id}`);
    }
  }
  const svg = QRStyle.toSVG(QRStyle.build(qr, {}), { fg: '#000' });
  assert.match(svg, /^<svg [^>]*viewBox="0 0 \d+ \d+">/);
  assert.match(svg, /<path fill="#000"/);
});
