

(function (root) {
  'use strict';

  var UNIT_RE = '(mm|cm|m(?![a-zà-ỹ])|met|mét|px|pt|inch|in(?![a-zà-ỹ])|")?';
  var NUM_VN = '(\\d+\\s*m\\s*\\d{1,3}(?!\\d|[.,]\\d)(?!\\s*(?:mm|cm|m\\b)))';
  var NUM = '(\\d+(?:[.,]\\d+)?)';
  var VAL = '(?:' + NUM_VN + '|' + NUM + ')\\s*' + UNIT_RE;
  var PAIR = new RegExp(VAL + '\\s*(?:x|×|\\*)\\s*' + VAL, 'gi');
  var KW_W = '(?:chiều\\s*ngang|chiều\\s*rộng|chiều\\s*dài|ngang|rộng|dài|\\bw\\b|\\br\\b|\\bd\\b)';
  var KW_H = '(?:chiều\\s*cao|chiều\\s*dọc|cao|dọc|\\bh\\b|\\bc\\b)';
  var KW = new RegExp(KW_W + '\\s*[:=]?\\s*' + VAL + '[\\s\\S]{0,30}?' + KW_H + '\\s*[:=]?\\s*' + VAL, 'i');
  var MONEY_AFTER = /^\s*(?:đ|đồng|vnđ|vnd|k\b|tr\b|triệu|nghìn|ngàn|usd|\$)/i;

  function normUnit(u) {
    if (!u) return '';
    u = u.toLowerCase();
    if (u === 'met' || u === 'mét') return 'm';
    if (u === 'inch' || u === '"') return 'in';
    return u;
  }

  function numOf(vn, plain, unit) {
    if (vn) {
      var m = /^(\d+)\s*m\s*(\d+)$/i.exec(vn.replace(/\s+/g, ''));
      return { v: parseFloat(m[1] + '.' + m[2]), unit: 'm' };
    }
    var s = plain;
    if (/^\d{1,3}[.,]\d{3}$/.test(s) && (unit === '' || unit === 'mm' || unit === 'px')) return { v: parseFloat(s.replace(/[.,]/, '')), unit: unit };
    return { v: parseFloat(s.replace(',', '.')), unit: unit };
  }

  function make(g, at, defaultUnit) {

    var u1 = normUnit(g[2]), u2 = normUnit(g[5]);
    var a = numOf(g[0], g[1], u1), b = numOf(g[3], g[4], u2);
    var ua = a.unit || b.unit, ub = b.unit || a.unit;

    var w = a.v, h = b.v, unit = ua || defaultUnit || 'cm';
    if (ua && ub && ua !== ub) {

      var F = { mm: 1, cm: 10, m: 1000, 'in': 25.4, pt: 25.4 / 72, px: 25.4 / 72 };
      unit = F[ua] <= F[ub] ? ua : ub;
      w = a.v * F[ua] / F[unit]; h = b.v * F[ub] / F[unit];
    }
    if (!(w > 0) || !(h > 0) || !isFinite(w) || !isFinite(h)) return null;
    return { w: round(w), h: round(h), unit: unit, at: at };
  }
  function round(n) { return Math.round(n * 1000) / 1000; }

  function parse(text, defaultUnit) {
    var src = String(text == null ? '' : text).replace(/[   ]/g, ' ');
    var out = [], seen = {}, m;
    function push(c, raw) {
      if (!c) return;
      var k = c.w + '|' + c.h + '|' + c.unit;
      if (seen[k]) return;
      seen[k] = 1; c.text = raw.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
      out.push(c);
    }
    PAIR.lastIndex = 0;
    while ((m = PAIR.exec(src)) !== null) {
      var after = src.substring(m.index + m[0].length);
      if (MONEY_AFTER.test(after) && !m[6]) continue;
      var before = src.substring(Math.max(0, m.index - 1), m.index);
      if (/[\d.,]/.test(before)) continue;
      push(make([m[1], m[2], m[3], m[4], m[5], m[6]], m.index, defaultUnit), m[0]);
    }
    if (!out.length) {
      m = KW.exec(src);
      if (m) push(make([m[1], m[2], m[3], m[4], m[5], m[6]], m.index, defaultUnit), m[0]);
    }
    out.sort(function (a, b) { return a.at - b.at; });
    return out;
  }

  var MAX_PT = 16383;
  var PT = { mm: 72 / 25.4, cm: 72 / 2.54, m: 7200 / 2.54, 'in': 72, pt: 1, px: 1 };
  function tooBig(c) { return !!c && (c.w * PT[c.unit] > MAX_PT || c.h * PT[c.unit] > MAX_PT); }

  function fmt(n) { return String(Math.round(n * 100) / 100).replace('.', ','); }
  function label(c) { return fmt(c.w) + ' × ' + fmt(c.h) + ' ' + c.unit; }

  var api = { parse: parse, tooBig: tooBig, label: label, fmt: fmt, MAX_PT: MAX_PT, PT: PT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SizePaste = api;
}(typeof window !== 'undefined' ? window : this));
