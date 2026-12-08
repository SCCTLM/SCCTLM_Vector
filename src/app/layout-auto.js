

(function () {
  'use strict';
  var ROOT = document.getElementById('lg-auto');
  if (!ROOT || !window.ChuMau) return;
  var NS = 'http://www.w3.org/2000/svg';
  var $ = function (id) { return document.getElementById('lg-auto-' + id); };
  function el(tag, at, parent) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); if (parent) parent.appendChild(e); return e; }
  var W = 595, PH = 842, LEAD = 14;

  function H(R, f) { return Math.max(0, Math.min(R - 1, Math.round(f * R))); }
  var ARCH = [

    { id: 'fourc', g: 'comp', name: 'Four Corners', img: 0.4, tip: '四角: chữ neo 4 góc, hình giữa', b: function (C, R) {
      var cw = Math.max(1, Math.floor(C / 3)), iw = Math.max(1, C - 2 * cw);
      return [T(0, 0, cw, 2), D(C - cw, 0, cw, 1), I(cw, 1, iw, R - 2), S(0, R - 2, cw, 2), B(C - cw, R - 3, cw, 3)]; } },
    { id: 'diag', g: 'comp', name: 'Diagonal', img: 0.5, tip: '对角: hai khối chính theo đường chéo', b: function (C, R) {
      var hw = Math.ceil(C / 2), rh = Math.ceil(R / 2);
      return [I(C - hw, 0, hw, rh), I(0, R - rh, hw, rh), T(0, 0, C - hw, 2), S(0, 2, C - hw, 1), B(hw, rh, C - hw, R - rh - 1), D(hw, R - 1, C - hw, 1)]; } },
    { id: 'topbot', g: 'comp', name: 'Top–Bottom Split', img: 0.45, tip: '上下: hình một nửa, chữ nửa kia', b: function (C, R) {
      var rh = Math.max(1, Math.round(R * 0.48)), hw = Math.ceil(C / 2);
      return [I(0, 0, C, rh), T(0, rh, C, 2), S(0, rh + 2, hw, 1), B(hw, rh + 2, C - hw, R - rh - 2), D(0, R - 1, hw, 1)]; } },
    { id: 'leftright', g: 'comp', name: 'Left–Right Split', img: 0.5, tip: '左右: chia đôi dọc, đối thoại / so sánh', b: function (C, R) {
      var lw = Math.max(1, Math.floor(C / 2));
      return [I(lw, 0, C - lw, R), T(0, 0, lw, 2), S(0, 2, lw, 1), B(0, 3, lw, Math.max(1, R - 4)), D(0, R - 1, lw, 1)]; } },
    { id: 'centered', g: 'comp', name: 'Centered', img: 0.4, tip: '居中: chủ thể giữa, đối xứng, trang trọng', b: function (C, R) {
      var m = C >= 4 ? 1 : 0;
      return [T(0, 0, C, 2, { center: true }), I(m, 2, C - 2 * m, R - 4), S(m, R - 2, C - 2 * m, 1, { center: true }), D(0, R - 1, C, 1, { center: true })]; } },
    { id: 'scatter', g: 'comp', name: 'Scattered', img: 0.3, fill: true, rand: true, tip: '散点: rải tự do, vui mắt (dễ loạn)', b: function (C, R, rnd, n) {
      var out = [T(rnd() < 0.5 ? 0 : Math.floor(C / 3), H(R, rnd() * 0.3), Math.ceil(C / 2), 2), S(Math.floor(rnd() * (C - 2)), H(R, 0.3 + rnd() * 0.2), 2, 1)];
      for (var i = 0; i < n; i++) { var w = rnd() < 0.5 ? 1 : 2; out.push(I(Math.floor(rnd() * (C - w + 1)), Math.floor(rnd() * (R - w + 1)), w, w, { round: rnd() < 0.5 })); }
      out.push(D(0, R - 1, Math.ceil(C / 2), 1)); return out; } },
    { id: 'enclosed', g: 'comp', name: 'Enclosed', img: 0.45, tip: '包围式: chữ bao quanh một hình', b: function (C, R) {
      return [T(0, 0, C, 1, { center: true }), I(1, 1, Math.max(1, C - 2), Math.max(1, R - 2), { round: true }), B(0, 1, 1, R - 2), B(C - 1, 1, 1, R - 2), D(0, R - 1, C, 1, { center: true })]; } },
    { id: 'curve', g: 'comp', name: 'Curve (S-path)', img: 0.4, curve: true, tip: '曲线: khối nối theo đường S, dẫn mắt', b: function (C, R) {
      var cw = Math.max(1, Math.ceil(C / 3));
      return [I(0, 0, cw, H(R, 0.3) || 1), T(cw, H(R, 0.12), C - cw, 1), I(C - 2 * cw > 0 ? C - 2 * cw : 0, H(R, 0.3), 2 * cw > C ? C : 2 * cw, H(R, 0.25) || 1),
        S(0, H(R, 0.6), 2 * cw > C ? C : 2 * cw, 1), I(0, H(R, 0.7), Math.min(C, 2 * cw), H(R, 0.2) || 1), B(Math.min(C - 1, 2 * cw), H(R, 0.7), Math.max(1, C - 2 * cw), H(R, 0.25) || 1)]; } },
    { id: 'composite', g: 'comp', name: 'Composite', img: 0.45, tip: '复合: kết hợp nhiều kiểu trong một trang', b: function (C, R) {
      var tw = Math.max(1, Math.ceil(C * 2 / 3)), r6 = H(R, 0.62);
      return [T(0, 0, tw, 2), S(0, 2, tw, 1), I(tw, 0, Math.max(1, C - tw), r6), I(0, r6, C, Math.max(1, R - r6 - 1)), B(0, 3, tw, Math.max(1, r6 - 3)), D(0, R - 1, C, 1)]; } },

    { id: 'masthead', g: 'poster', name: 'Masthead', img: 0.3, fill: true, rand: true, tip: 'Tiêu đề rộng hết khổ trên cùng, ảnh nhỏ rải theo module (Eros)', b: function (C, R, rnd, n) {
      var out = [T(0, 0, C, 2, { bleed: false })];
      for (var i = 0; i < n; i++) out.push(I(Math.floor(rnd() * C), 2 + Math.floor(rnd() * Math.max(1, R - 4)), 1, rnd() < 0.5 ? 1 : 2));
      out.push(D(0, R - 1, C, 1)); return out; } },
    { id: 'typebottom', g: 'poster', name: 'Type Bottom', img: 0, tip: 'Chữ nhỏ chia cột ở trên, tiêu đề cực lớn ở dưới (Ethics + Aesthetics)', b: function (C, R) {
      var hw = Math.ceil(C / 2);
      return [S(0, 0, hw, 2), B(hw, 0, C - hw, 2), T(0, R - 4, C, 3), D(0, R - 1, C, 1)]; } },
    { id: 'fullbleed', g: 'poster', name: 'Full Bleed + Columns', img: 1, tip: 'Ảnh tràn trang, chữ nhỏ vài cột ở góc trên và dưới (AU)', b: function (C, R) {
      var tw = Math.max(1, Math.ceil(C / 3));
      return [BG(), T(0, H(R, 0.42), C, 2), B(0, 0, tw, 2), B(C - tw, R - 3, tw, 2), D(0, R - 1, Math.ceil(C / 2), 1)]; } },
    { id: 'edgetitle', g: 'poster', name: 'Edge Title', img: 0.45, tip: 'Tiêu đề xoay dọc theo mép, ảnh nửa trên (Around the Outside)', b: function (C, R) {
      var r5 = H(R, 0.5) || 1;
      return [T(C - 1, 0, 1, R, { rotate: true }), I(0, 0, C - 1, r5), S(0, r5, C - 1, 1), B(0, r5 + 1, C - 1, Math.max(1, R - r5 - 2)), D(0, R - 1, C - 1, 1)]; } },
    { id: 'splithalf', g: 'poster', name: 'Split Half', img: 0.5, tip: 'Ảnh nửa trên, nửa dưới gần trống, ngày ở chân (Museum Kranenburgh)', b: function (C, R) {
      var r5 = H(R, 0.5) || 1;
      return [I(0, 0, C, r5), T(0, 0, Math.ceil(C * 2 / 3), 1, { box: false }), D(0, r5, Math.ceil(C / 3), 1), S(0, R - 2, Math.ceil(C * 2 / 3), 2)]; } },
    { id: 'stagger', g: 'poster', name: 'Staggered Stack', img: 0, tip: 'Các dòng tiêu đề so le theo cột (Nya Slakthusområdet)', b: function (C, R) {
      var y = H(R, 0.22);
      return [S(0, 0, Math.ceil(C / 2), 1), T(0, y, C, Math.min(4, R - y - 2), { stagger: true }), B(C - Math.ceil(C / 3), Math.min(R - 2, y + 4), Math.ceil(C / 3), 1), D(0, R - 2, Math.ceil(C / 3), 2)]; } },
    { id: 'bleedtype', g: 'poster', name: 'Oversized Bleed Type', img: 0, tip: 'Chữ khổng lồ tràn mép, một cột chữ nhỏ (Misfits, Graphic Trial)', b: function (C, R) {
      var hw = Math.ceil(C / 2);
      return [S(hw, 0, C - hw, 2), D(hw, 2, C - hw, 1), T(0, R - 4, C, 4, { bleed: true })]; } },
    { id: 'staircase', g: 'poster', name: 'Staircase Boxes', img: 1, tip: 'Hộp chữ to dần xếp bậc thang trên ảnh (Het Leven Is Droom)', b: function (C, R) {
      var x = Math.max(0, C - 3);
      return [BG(), D(C - 1, H(R, 0.45), 1, 1, { box: true }), S(Math.max(0, C - 2), H(R, 0.55), Math.min(2, C), 1, { box: true }), T(x, H(R, 0.68), Math.min(3, C), 2, { box: true })]; } },
    { id: 'vstrips', g: 'poster', name: 'Vertical Strips', img: 1, tip: 'Các dải chữ dọc so le trên ảnh tràn (Wirklich Wahr!)', b: function (C, R) {
      var out = [BG()];
      for (var i = 0; i < Math.min(4, C); i++) { var y = i % 2 ? H(R, 0.2) : 0, h = Math.max(2, H(R, 0.8)); out.push(i === 1 ? T(i, y, 1, h, { rotate: true }) : (i === 0 ? D(i, y, 1, h, { rotate: true }) : S(i, y, 1, h, { rotate: true }))); }
      return out; } },
    { id: 'spine', g: 'poster', name: 'Spine Bar', img: 1, tip: 'Dải màu dọc mép gáy, logo khổng lồ đè ảnh (032c)', b: function (C, R) {
      return [BG(), BAR(), T(0, H(R, 0.42), C, 2), S(0, H(R, 0.42) + 2, Math.ceil(C / 2), 1), I(0, R - 2, 1, 2)]; } },

    { id: 'threeband', g: 'book', name: 'Three-band', img: 0, tip: 'Penguin 1935: dải màu trên + dưới, tên sách ở dải trắng giữa', b: function (C, R) {
      var b = Math.max(1, H(R, 0.3));
      return [BAND(0, b), S(0, 0, C, 1, { center: true }), T(0, b, C, Math.max(1, R - 2 * b), { center: true }), BAND(R - b, b), D(0, R - 1, C, 1, { center: true })]; } },
    { id: 'marber', g: 'book', name: 'Marber Grid', img: 0.75, tip: 'Penguin Crime (Romek Marber): dải chữ trên cùng + vùng hình lớn', b: function (C, R) {
      return [S(0, 0, C, 1), T(0, 1, C, 1), I(0, 2, C, R - 2)]; } },
    { id: 'icon', g: 'book', name: 'Central Icon', img: 0.15, tip: 'Một biểu tượng giữa nền trơn (Jurassic Park)', b: function (C, R) {
      var w = Math.max(1, Math.round(C / 3)), h = Math.max(1, Math.round(R / 4));
      return [T(0, H(R, 0.08), C, 2, { center: true }), I(Math.floor((C - w) / 2), H(R, 0.4), w, h, { round: true }), D(0, R - 1, C, 1, { center: true })]; } }
  ];
  function blk(type, x, y, w, h, f) { var o = { type: type, x: x, y: y, w: Math.max(1, w), h: Math.max(1, h) }; for (var k in f) o[k] = f[k]; return o; }
  function T(x, y, w, h, f) { return blk('title', x, y, w, h, f); }
  function S(x, y, w, h, f) { return blk('sapo', x, y, w, h, f); }
  function D(x, y, w, h, f) { return blk('date', x, y, w, h, f); }
  function B(x, y, w, h, f) { return blk('body', x, y, w, h, f); }
  function I(x, y, w, h, f) { return blk('image', x, y, w, h, f); }
  function BG() { return { type: 'bg', x: 0, y: 0, w: 1, h: 1, free: true }; }
  function BAR() { return { type: 'bar', x: 0, y: 0, w: 1, h: 1, free: true }; }
  function BAND(y, h) { return { type: 'band', x: 0, y: y, w: 1, h: Math.max(1, h), free: true }; }

  var KEY = 'scctlm.layoutauto.v1';
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
  var A = { open: saved.open !== false, style: saved.style || 'free', imgs: saved.imgs === undefined ? 3 : saved.imgs, ws: 15, block: !!saved.block,
    keepText: saved.keepText !== false, customText: saved.customText || null,
    seed: (Date.now() % 100000) + 1, sets: [], setIdx: -1, pick: 0, locked: [], on: {} };
  ARCH.forEach(function (a) { A.on[a.id] = true; });
  var STYLE = { free: { img: null, name: 'Tự do' }, image: { img: 0.6, name: 'Ảnh chủ đạo' }, balance: { img: 0.4, name: 'Cân bằng' }, text: { img: 0.05, name: 'Chữ chủ đạo' } };
  function persist() { try { localStorage.setItem(KEY, JSON.stringify({ open: A.open, style: A.style, imgs: A.imgs, block: A.block, keepText: A.keepText, customText: A.customText })); } catch (e) {   } }
  function activeText() {
    if (A.keepText && A.customText) return A.customText;
    return (A.sets[A.setIdx] && A.sets[A.setIdx].text) || TEXT;
  }
  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function sameRect(a, b) { return a.type === b.type && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h; }

  function generate(g, arch, seed) {
    var rnd = rng(seed), C = g.cx.length, Rw = g.cy.length, occ = [], i, j;
    for (i = 0; i < C; i++) { occ.push([]); for (j = 0; j < Rw; j++) occ[i].push(false); }
    function fits(b) { if (b.x < 0 || b.y < 0 || b.x + b.w > C || b.y + b.h > Rw) return false; for (var a = b.x; a < b.x + b.w; a++) for (var c = b.y; c < b.y + b.h; c++) if (occ[a][c]) return false; return true; }
    function take(b) { for (var a = b.x; a < b.x + b.w; a++) for (var c = b.y; c < b.y + b.h; c++) occ[a][c] = true; }
    var out = [];
    A.locked.forEach(function (b) { var c = Object.assign({}, b, { locked: true }); if (fits(c)) { take(c); out.push(c); } });
    var mirror = !arch.noMirror && rnd() < 0.4;
    arch.b(C, Rw, rnd, A.imgs).forEach(function (b0) {
      var b = Object.assign({}, b0);
      if (b.free) { out.push(b); return; }
      b.w = Math.min(b.w, C); b.h = Math.min(b.h, Rw);
      b.x = Math.max(0, Math.min(C - b.w, b.x)); b.y = Math.max(0, Math.min(Rw - b.h, b.y));
      if (mirror) b.x = C - b.x - b.w;
      if (out.some(function (o) { return o.locked && o.type === b.type && (b.type === 'title' || b.type === 'sapo' || b.type === 'date'); })) return;
      if (fits(b)) { take(b); out.push(b); }
    });
    if (mirror) out.forEach(function (b) { if (b.type === 'bar') b.right = true; });
    var total = C * Rw, freeCells = 0;
    if (arch.fill) {
      for (i = 0; i < C; i++) for (j = 0; j < Rw; j++) if (!occ[i][j]) freeCells++;
      var need = Math.max(0, freeCells - Math.round(total * A.ws / 100)), cols = [];
      for (i = 0; i < C; i++) cols.push(i);
      cols.sort(function () { return rnd() - 0.5; });
      for (var k = 0; k < cols.length && need > 0; k++) for (j = 0; j < Rw && need > 0; j++) {
        if (occ[cols[k]][j]) continue;
        var e = j; while (e + 1 < Rw && !occ[cols[k]][e + 1] && e + 1 - j + 1 <= need) e++;
        var bb = B(cols[k], j, 1, e - j + 1); take(bb); out.push(bb); need -= e - j + 1; j = e;
      }
    }
    var img = 0, used = 0;
    out.forEach(function (b) { if (b.type === 'bg') img = total; else if (!b.free) { used += b.w * b.h; if (b.type === 'image') img += b.w * b.h; } });
    var hasBg = out.some(function (b) { return b.type === 'bg'; });
    return { arch: arch, blocks: out, imgPct: Math.round(Math.min(1, img / total) * 100), wsPct: hasBg ? 0 : Math.round((1 - used / total) * 100), mirror: mirror };
  }

  function pickArchs(n) {
    var list = ARCH.filter(function (a) { return A.on[a.id]; });
    if (!list.length) list = ARCH.slice();
    var t = STYLE[A.style].img, rnd = rng(A.seed * 977), out = [];
    var w = list.map(function (a) { return t === null ? 1 : 1 / (0.12 + Math.abs(a.img - t)); });
    while (out.length < n && list.length) {
      var sum = w.reduce(function (s, v) { return s + v; }, 0), r = rnd() * sum, i = 0;
      for (; i < w.length - 1; i++) { r -= w[i]; if (r < 0) break; }
      out.push(list[i]); list.splice(i, 1); w.splice(i, 1);
    }
    return out;
  }

  var TEXT = { title: '', sapo: '', caption: '' };
  var DATE = '12.12 — 31.12.2026';

  var PAL = { lime: '#B8EE8A', ink: '#1F1E1D', purple: '#D984F7', cyan: '#64D5F0', salmon: '#EB947F' };
  var ROLE = { title: PAL.salmon, date: PAL.salmon, sapo: PAL.cyan, body: PAL.lime, image: PAL.purple };
  var NEUTRAL = { bg: PAL.ink, bgCross: '#3d3b39', band: '#e9e6e3', bar: PAL.ink, blockBg: 'rgba(31,30,29,.18)', blockCross: '#b05fd6', blockBand: '#e9e6e3' };
  var IMG = { fill: '#ecc4fb', cross: '#c47ae6', cap: '#7d6a86' };
  function wrap(grp, str, x, y, w, h, fs, weight, fill, lhMul, opt) {
    opt = opt || {};
    var words = str.split(' '), line = '', lines = [], maxCh = Math.max(3, Math.floor(w / (fs * 0.5)));
    words.forEach(function (wd) { if ((line + ' ' + wd).trim().length > maxCh) { lines.push(line.trim()); line = wd; } else line += ' ' + wd; });
    lines.push(line.trim());
    var lh = fs * (lhMul || 1.2), max = Math.max(1, Math.floor(h / lh));
    lines.slice(0, max).forEach(function (ln, k) {
      if (k === max - 1 && lines.length > max) ln = ln.replace(/\s*\S*$/, '') + '…';
      var tx = opt.center ? x + w / 2 : x + (opt.indent ? Math.min(w * 0.5, k * opt.indent) : 0);
      el('text', { x: tx, y: y + fs * 0.95 + k * lh, 'font-size': fs, 'font-weight': weight, fill: fill, 'font-family': 'Segoe UI', 'text-anchor': opt.center ? 'middle' : 'start' }, grp).textContent = ln;
    });
  }
  function rectOf(g, b) {
    var x0 = Math.max(0, Math.min(g.cx.length - 1, b.x));
    var x1 = Math.max(x0, Math.min(g.cx.length - 1, b.x + b.w - 1));
    var y0 = Math.max(0, Math.min(g.cy.length - 1, b.y));
    var y1 = Math.max(y0, Math.min(g.cy.length - 1, b.y + b.h - 1));
    var x = g.cx[x0], y = g.cy[y0];
    return { x: x, y: y, w: g.cxEnd[x1] - x, h: g.cyEnd[y1] - y };
  }
  function cross(grp, r, color, sw) {
    el('path', { d: 'M' + r.x + ' ' + r.y + 'L' + (r.x + r.w) + ' ' + (r.y + r.h) + 'M' + (r.x + r.w) + ' ' + r.y + 'L' + r.x + ' ' + (r.y + r.h), stroke: color, 'stroke-width': sw, fill: 'none' }, grp);
  }

  function drawLayout(svg, g, lay, big, mode) {
    var order = { bg: 0, band: 1, bar: 2, image: 3, body: 4, sapo: 5, date: 6, title: 7 };
    var blocks = lay.blocks.slice().sort(function (a, b) { return order[a.type] - order[b.type]; });
    var block = mode === 'block', hasBg = blocks.some(function (b) { return b.type === 'bg'; });
    var ink = hasBg && !block ? '#fff' : '#111';
    blocks.forEach(function (b) {
      var grp = el('g', {}, svg), r;
      if (b.type === 'bg') {
        r = { x: 0, y: 0, w: W, h: PH };
        el('rect', { x: 0, y: 0, width: W, height: PH, fill: block ? NEUTRAL.blockBg : NEUTRAL.bg }, grp);
        cross(grp, r, block ? NEUTRAL.blockCross : NEUTRAL.bgCross, big ? 1 : 2);
        return;
      }
      if (b.type === 'band') {
        var by0 = Math.max(0, Math.min(g.cy.length - 1, b.y));
        var by1 = Math.max(by0, Math.min(g.cy.length - 1, b.y + b.h - 1));
        var by = g.cy[by0], bh = g.cyEnd[by1] - by;
        el('rect', { x: 0, y: by, width: W, height: bh, fill: block ? NEUTRAL.blockBand : NEUTRAL.band }, grp);
        return;
      }
      if (b.type === 'bar') {
        el('rect', { x: b.right ? W - W * 0.035 : 0, y: 0, width: W * 0.035, height: PH, fill: block ? NEUTRAL.blockBand : NEUTRAL.bar }, grp);
        return;
      }
      r = rectOf(g, b);
      if (b.bleed) { r.x = 0; r.w = W; r.h += g.rowH * 0.4; }
      if (block) {
        el(b.round && b.type === 'image' ? 'ellipse' : 'rect', b.round && b.type === 'image' ? { cx: r.x + r.w / 2, cy: r.y + r.h / 2, rx: r.w / 2, ry: r.h / 2, fill: ROLE[b.type] } : { x: r.x, y: r.y, width: r.w, height: r.h, fill: ROLE[b.type], opacity: 0.92 }, grp);
        if (b.type === 'image') cross(grp, r, NEUTRAL.blockCross, big ? 0.8 : 1.6);
      } else if (b.type === 'image') {
        var capH = big ? 16 : 0, ir = { x: r.x, y: r.y, w: r.w, h: r.h - capH };
        if (b.round) el('ellipse', { cx: ir.x + ir.w / 2, cy: ir.y + ir.h / 2, rx: ir.w / 2, ry: ir.h / 2, fill: IMG.fill }, grp);
        else { el('rect', { x: ir.x, y: ir.y, width: ir.w, height: ir.h, fill: IMG.fill }, grp); cross(grp, ir, IMG.cross, big ? 1 : 2); }
        if (big) el('text', { x: r.x, y: r.y + r.h - 4, 'font-size': 7.5, fill: IMG.cap, 'font-family': 'Segoe UI' }, grp).textContent = TEXT.caption;
      } else if (!big) {

        var c = b.type === 'title' || b.type === 'date' ? PAL.salmon : (b.type === 'sapo' ? PAL.cyan : '#b9b6b2');
        if (b.box) el('rect', { x: r.x, y: r.y, width: r.w, height: r.h, fill: '#fff' }, grp);
        if (b.rotate) el('rect', { x: r.x + r.w * 0.2, y: r.y, width: r.w * (b.type === 'title' ? 0.6 : 0.3), height: r.h, fill: c }, grp);
        else for (var yy = r.y + 6; yy < r.y + r.h - 4; yy += (b.type === 'title' ? 34 : 14)) el('rect', { x: r.x, y: yy, width: r.w * 0.9, height: b.type === 'title' ? 26 : 7, fill: c }, grp);
      } else {
        if (b.box) el('rect', { x: r.x - 3, y: r.y - 3, width: r.w + 6, height: r.h + 6, fill: '#fff' }, grp);
        var col = b.box ? '#111' : ink;
        var isCustom = !!(TEXT && TEXT.isCustom);
        var txt = b.type === 'title' ? (TEXT.title || '') : (b.type === 'sapo' ? (TEXT.sapo || '') : (b.type === 'date' ? (TEXT.date || (isCustom ? '' : DATE)) : ''));
        if (b.rotate) {
          var rg = el('g', { transform: 'translate(' + r.x + ' ' + (r.y + r.h) + ') rotate(-90)' }, grp);
          var fsr = b.type === 'title' ? Math.min(r.w * 0.62, (r.h * 1.1) / Math.max(6, (txt || '').length * 0.52)) : Math.min(r.w * 0.4, 13);
          wrap(rg, txt || TEXT.sapo, 0, 0, r.h, r.w, fsr, b.type === 'title' ? 800 : 600, col, 1.05);
        } else if (b.type === 'title') {

          var fs = b.bleed ? Math.min(r.h * 0.42, (2 * W * 1.1) / Math.max(6, (txt || '').length * 0.55)) : (b.stagger ? Math.min(r.h / 4.2, r.w / 8) : Math.min(r.h * 0.36, r.w / 8.5));
          wrap(grp, txt, r.x, r.y, r.w * (b.bleed ? 1.15 : 1), r.h, fs, 800, col, 1.02, { center: b.center, indent: b.stagger ? r.w * 0.17 : 0 });
        } else if (b.type === 'sapo' || b.type === 'date') {
          wrap(grp, txt, r.x, r.y + 2, r.w, r.h - 2, b.type === 'date' ? Math.max(9, Math.min(15, r.w / 10)) : Math.max(8, Math.min(12, r.w / 16)), b.type === 'date' ? 800 : 600, b.box ? '#111' : (hasBg ? '#fff' : (b.type === 'date' ? '#111' : '#333')), 1.3, { center: b.center });
        } else if (TEXT.body) {
          wrap(grp, TEXT.body, r.x, r.y + 2, r.w, r.h - 2, Math.max(7, Math.min(10, r.w / 18)), 400, hasBg ? 'rgba(255,255,255,.85)' : '#444', 1.35);
        } else {
          for (var y2 = r.y + LEAD * 0.8; y2 < r.y + r.h - 2; y2 += LEAD) {
            var lw = (y2 + LEAD >= r.y + r.h - 2) ? r.w * 0.55 : r.w * (0.9 + 0.1 * ((Math.round(y2) % 3) / 2));
            el('rect', { x: r.x, y: y2 - 3, width: Math.min(r.w, lw), height: 3, fill: hasBg ? 'rgba(255,255,255,.75)' : '#9a9a9a', rx: 0.5 }, grp);
          }
        }
      }
      if (b.locked) el('rect', { x: r.x - 2, y: r.y - 2, width: r.w + 4, height: r.h + 4, fill: 'none', stroke: PAL.ink, 'stroke-width': big ? 2 : 4, 'stroke-dasharray': big ? '5 3' : '' }, grp);
    });
    if (lay.arch.curve && big) {
      var pts = blocks.filter(function (b) { return !b.free; }).map(function (b) { var r2 = rectOf(g, b); return [r2.x + r2.w / 2, r2.y + r2.h / 2]; });
      if (pts.length > 1) el('polyline', { points: pts.map(function (p) { return p.join(','); }).join(' '), fill: 'none', stroke: '#111', 'stroke-width': 1, 'stroke-dasharray': '4 3', opacity: 0.5 }, svg);
    }
  }

  var last = null, gridKey = '';
  function hasCols(t) { return t === 'columns' || t === 'modular'; }
  function hasRows(t) { return t === 'rows' || t === 'modular'; }

  function moduleGrid(d) {
    var ab = d.ab, s = d.spec, k = ab.w / 595, inner = d.res.inner;
    var gut = Math.max(0, window.GridEngine.toPt(+s.gutter || 0, s.unit)) / k;
    var ix = inner.x / k, iy = inner.y / k, iw = inner.w / k, ih = inner.h / k;
    var cx = [], cxEnd = [], cy = [], cyEnd = [], i, C, R, colW, rowH;
    var PHI = 0.61803398875;

    if (s.type === 'thirds') {
      for (i = 0; i < 3; i++) {
        cx.push(ix + iw * i / 3); cxEnd.push(ix + iw * (i + 1) / 3);
        cy.push(iy + ih * i / 3); cyEnd.push(iy + ih * (i + 1) / 3);
      }
      colW = iw / 3; rowH = ih / 3;
    } else if (s.type === 'phi') {
      var px = [ix, ix + iw * (1 - PHI), ix + iw * PHI, ix + iw];
      var py = [iy, iy + ih * (1 - PHI), iy + ih * PHI, iy + ih];
      for (i = 0; i < 3; i++) {
        cx.push(px[i]); cxEnd.push(px[i + 1]);
        cy.push(py[i]); cyEnd.push(py[i + 1]);
      }
      colW = iw / 3; rowH = ih / 3;
    } else if (s.type === 'center') {
      for (i = 0; i < 2; i++) {
        cx.push(ix + iw * i / 2); cxEnd.push(ix + iw * (i + 1) / 2);
        cy.push(iy + ih * i / 2); cyEnd.push(iy + ih * (i + 1) / 2);
      }
      colW = iw / 2; rowH = ih / 2;
    } else {
      C = hasCols(s.type) ? s.columns : 4;
      C = Math.max(2, Math.min(12, C));
      colW = (iw - gut * (C - 1)) / C;
      var gx = gut;
      if (colW <= 4) { gx = 0; colW = iw / C; }
      for (i = 0; i < C; i++) {
        var sx = ix + i * (colW + gx);
        cx.push(sx); cxEnd.push(sx + colW);
      }
      if (hasRows(s.type)) R = s.rows;
      else R = Math.round((ih + gut) / (colW + gut));
      R = Math.max(2, Math.min(12, R));
      rowH = (ih - gut * (R - 1)) / R;
      var gy = gut;
      if (rowH <= 4) { gy = 0; rowH = ih / R; }
      for (i = 0; i < R; i++) {
        var sy = iy + i * (rowH + gy);
        cy.push(sy); cyEnd.push(sy + rowH);
      }
    }
    return { cx: cx, cxEnd: cxEnd, cy: cy, cyEnd: cyEnd, colW: colW, rowH: rowH, inner: { x: ix, y: iy, w: iw, h: ih }, k: k, H: ab.h / k };
  }

  function newSet(g, opts) {
    opts = opts || {};
    var archs = pickArchs(3), out = [];
    archs.forEach(function (a, i) { out.push(generate(g, a, A.seed * 7919 + i * 131)); });
    A.seed++;
    var curText = (A.sets[A.setIdx] && A.sets[A.setIdx].text) || (TEXT && TEXT.title ? TEXT : null);
    if (A.customText) {
      out.text = A.customText;
    } else if (opts.preserve && curText && curText.title) {
      out.text = curText;
    } else {
      out.text = window.ChuMau.pick(Math.random);
    }
    A.sets = A.sets.slice(0, A.setIdx + 1); A.sets.push(out); A.setIdx = A.sets.length - 1; A.pick = 0;
    if (A.sets.length > 30) { A.sets.shift(); A.setIdx--; }
  }

  function drawInto(parent, g, lay, big, mode) {
    W = 595; PH = g.H; LEAD = Math.max(8, Math.min(16, g.rowH / 3));
    TEXT = activeText();
    var grp = el('g', { transform: 'scale(' + g.k + ')', 'class': 'lg-auto-layer' }, parent);
    drawLayout(grp, g, lay, big, mode);
    return grp;
  }

  function overlay() {
    if (!last || !A.open || !A.sets.length) return;
    var old = last.layer.querySelector('.lg-auto-layer'); if (old) old.parentNode.removeChild(old);
    var g = moduleGrid(last);
    drawInto(last.layer, g, A.sets[A.setIdx][A.pick], true, A.block ? 'block' : 'text');
  }

  function thumbs() {
    var box = $('cands'); box.innerHTML = '';
    if (!last || !A.sets.length) return;
    var g = moduleGrid(last), set = A.sets[A.setIdx], ab = last.ab;
    set.forEach(function (lay, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'lg-auto-cand' + (i === A.pick ? ' on' : '');
      b.title = lay.arch.name + ' — ' + lay.arch.tip + ' · ảnh ' + lay.imgPct + '% · trắng ' + lay.wsPct + '%' + (lay.mirror ? ' · lật' : '');
      var s = el('svg', { viewBox: '0 0 ' + ab.w + ' ' + ab.h, preserveAspectRatio: 'xMidYMid meet' });
      el('rect', { x: 0, y: 0, width: ab.w, height: ab.h, fill: '#fff' }, s);
      drawInto(s, g, lay, false, 'block');
      b.appendChild(s);
      var sm = document.createElement('small'); sm.textContent = lay.arch.name; b.appendChild(sm);
      b.onclick = function () { A.pick = i; render(); };
      box.appendChild(b);
    });
  }

  function render() {
    ROOT.classList.toggle('closed', !A.open);
    $('head').setAttribute('aria-expanded', A.open ? 'true' : 'false');
    Array.prototype.forEach.call($('style').querySelectorAll('button'), function (b) { b.classList.toggle('on', b.getAttribute('data-s') === A.style); });
    $('imgN').textContent = A.imgs; $('block').checked = A.block;
    var set = A.sets[A.setIdx];
    $('sum').textContent = set ? set[A.pick].arch.name : '';
    $('cnt').textContent = A.sets.length ? (A.setIdx + 1) + '/' + A.sets.length : '';
    $('prev').disabled = A.setIdx <= 0; $('next').disabled = A.setIdx >= A.sets.length - 1;
    var locked = !!(A.keepText && A.customText);
    var activeTx = locked ? A.customText : (set && set.text);
    var tb = $('textbar'), badge = $('tbBadge'), pullBtn = $('pullText'), refBtn = $('refreshText'), clrBtn = $('clearText');
    if (tb) tb.classList.toggle('is-locked', locked);
    if (badge) badge.textContent = locked ? ('Giữ chữ · ' + (activeTx.groupName || 'Artboard')) : ('Chữ mẫu' + (activeTx && activeTx.groupName ? ' · ' + activeTx.groupName : ''));
    $('tag').textContent = activeTx ? ('“' + (activeTx.title || activeTx.sapo || activeTx.body || '').slice(0, 52) + '”') : 'Chưa có nội dung';
    if (pullBtn) pullBtn.hidden = locked;
    if (refBtn) refBtn.hidden = !locked;
    if (clrBtn) clrBtn.hidden = !locked;
    if (A.open) thumbs();

    if (last) {
      var old = last.layer.querySelector('.lg-auto-layer'); if (old) old.parentNode.removeChild(old);
      overlay();
    }
  }

  function rollDice() {
    var btn = document.getElementById('lg-auto-dice');
    if (!btn) return;
    btn.classList.remove('rolling'); void btn.offsetWidth; btn.classList.add('rolling');
  }
  function regen() { if (!last) return; newSet(moduleGrid(last)); persist(); render(); }

  var lastAbIdx = null;
  document.addEventListener('layoutgrid-drawn', function (e) {
    var prevAb = lastAbIdx;
    last = e.detail;
    var curAb = (last && last.ab && typeof last.ab.i === 'number') ? last.ab.i : null;
    lastAbIdx = curAb;
    // Auto-capture real text from the artboard we just switched away from when Keep Text is ON
    if (A.keepText && !A.customText && prevAb !== null && curAb !== null && prevAb !== curAb) {
      var B = window.Bridge;
      if (B && B.available && B.layoutGridReadText) {
        B.layoutGridReadText({ abIndex: prevAb }).then(function (r) {
          if (r && r.ok && r.text && !A.customText && A.keepText) {
            setCustomText(r.text, r.artboard);
            render();
          }
        }, function () {});
      }
    }
    var g = moduleGrid(last), key = (last.spec && last.spec.type || '') + ':' + g.cx.length + 'x' + g.cy.length;
    if (key !== gridKey || !A.sets.length) {
      var prevText = activeText();
      if (prevText) TEXT = prevText;
      gridKey = key; A.sets = []; A.setIdx = -1;
      newSet(g, { preserve: true });
      render();
      return;
    }
    overlay();
    if (A.open && !$('cands').firstChild) thumbs();
  });

  function buildArtboardJob(d, lay, textObj, blockMode) {
    var g = moduleGrid(d);
    var k = g.k;
    var vW = 595, vH = g.H, lead = Math.max(8, Math.min(16, g.rowH / 3));
    var tx = textObj || TEXT;
    var order = { bg: 0, band: 1, bar: 2, image: 3, body: 4, sapo: 5, date: 6, title: 7 };
    var blocks = lay.blocks.slice().sort(function (a, b) { return order[a.type] - order[b.type]; });
    var block = !!blockMode, hasBg = blocks.some(function (b) { return b.type === 'bg'; });
    var ink = hasBg && !block ? '#FFFFFF' : '#111111';
    var items = [];
    var s = function (v) { return Math.round(v * k * 100) / 100; };

    blocks.forEach(function (b) {
      if (b.type === 'bg') {
        items.push({ kind: 'rect', name: 'Nen', x: 0, y: 0, w: s(vW), h: s(vH), fill: block ? NEUTRAL.blockBg : NEUTRAL.bg, cross: block ? NEUTRAL.blockCross : NEUTRAL.bgCross, strokeW: Math.max(0.5, s(1)) });
        return;
      }
      if (b.type === 'band') {
        var by0 = Math.max(0, Math.min(g.cy.length - 1, b.y));
        var by1 = Math.max(by0, Math.min(g.cy.length - 1, b.y + b.h - 1));
        var by = g.cy[by0], bh = g.cyEnd[by1] - by;
        items.push({ kind: 'rect', name: 'Dai mau', x: 0, y: s(by), w: s(vW), h: s(bh), fill: block ? NEUTRAL.blockBand : NEUTRAL.band });
        return;
      }
      if (b.type === 'bar') {
        var bx = b.right ? vW - vW * 0.035 : 0;
        items.push({ kind: 'rect', name: 'Thanh mau', x: s(bx), y: 0, w: s(vW * 0.035), h: s(vH), fill: block ? NEUTRAL.blockBand : NEUTRAL.bar });
        return;
      }
      var r = rectOf(g, b);
      if (b.bleed) { r.x = 0; r.w = vW; r.h += g.rowH * 0.4; }
      if (block) {
        items.push({
          kind: b.round && b.type === 'image' ? 'ellipse' : 'rect',
          name: 'Khoi ' + b.type,
          x: s(r.x), y: s(r.y), w: s(r.w), h: s(r.h),
          fill: ROLE[b.type],
          opacity: b.round && b.type === 'image' ? 100 : 92,
          cross: b.type === 'image' && !b.round ? NEUTRAL.blockCross : '',
          strokeW: Math.max(0.5, s(0.8))
        });
        return;
      }
      if (b.type === 'image') {
        var capH = r.h > 24 ? 16 : 0;
        var ih = Math.max(4, r.h - capH);
        items.push({
          kind: b.round ? 'ellipse' : 'rect',
          name: 'Khung anh',
          x: s(r.x), y: s(r.y), w: s(r.w), h: s(ih),
          fill: IMG.fill,
          cross: b.round ? '' : IMG.cross,
          strokeW: Math.max(0.5, s(1))
        });
        if (capH > 0) {
          items.push({
            kind: 'text', name: 'Chu thich',
            x: s(r.x), y: s(r.y + ih + 2), w: s(r.w), h: s(capH),
            text: tx.caption || '', fontSize: Math.max(6, s(7.5)), color: IMG.cap, bold: false, center: false, rotate: false
          });
        }
        return;
      }
      if (b.box) {
        items.push({ kind: 'rect', name: 'Nen chu', x: s(r.x - 3), y: s(r.y - 3), w: s(r.w + 6), h: s(r.h + 6), fill: '#FFFFFF' });
      }
      var col = b.box ? '#111111' : ink;
      var isCustom = !!(tx && tx.isCustom);
      var txt = b.type === 'title' ? (tx.title || '') : (b.type === 'sapo' ? (tx.sapo || '') : (b.type === 'date' ? (tx.date || (isCustom ? '' : DATE)) : ''));
      if (b.type === 'title' || b.type === 'sapo' || b.type === 'date') {
        if (!txt) return;
        var fs;
        if (b.rotate) {
          fs = b.type === 'title' ? Math.min(r.w * 0.62, (r.h * 1.1) / Math.max(6, txt.length * 0.52)) : Math.min(r.w * 0.4, 13);
        } else if (b.type === 'title') {
          fs = b.bleed ? Math.min(r.h * 0.42, (2 * vW * 1.1) / Math.max(6, txt.length * 0.55)) : (b.stagger ? Math.min(r.h / 4.2, r.w / 8) : Math.min(r.h * 0.36, r.w / 8.5));
        } else {
          fs = b.type === 'date' ? Math.max(9, Math.min(15, r.w / 10)) : Math.max(8, Math.min(12, r.w / 16));
        }
        items.push({
          kind: 'text', name: b.type,
          x: s(r.x), y: s(r.y), w: s(r.w), h: s(r.h),
          text: txt,
          fontSize: Math.max(6, s(fs)),
          color: b.type === 'sapo' && !b.box && !hasBg ? '#333333' : col,
          bold: b.type === 'title' || b.type === 'date',
          center: !!b.center,
          rotate: !!b.rotate
        });
      } else if (tx.body) {
        items.push({
          kind: 'text', name: 'body',
          x: s(r.x), y: s(r.y), w: s(r.w), h: s(r.h),
          text: tx.body,
          fontSize: Math.max(6, s(Math.max(7, Math.min(10, r.w / 18)))),
          color: hasBg ? '#FFFFFF' : '#333333',
          bold: false, center: false, rotate: false
        });
      } else {
        for (var y2 = r.y + lead * 0.8; y2 < r.y + r.h - 2; y2 += lead) {
          var lw = (y2 + lead >= r.y + r.h - 2) ? r.w * 0.55 : r.w * (0.9 + 0.1 * ((Math.round(y2) % 3) / 2));
          items.push({
            kind: 'rect', name: 'Dong chu',
            x: s(r.x), y: s(y2 - 3), w: s(Math.min(r.w, lw)), h: Math.max(1.5, s(3)),
            fill: hasBg ? '#FFFFFF' : '#9A9A9A',
            opacity: hasBg ? 75 : 100
          });
        }
      }
    });

    return {
      abIndex: (d.ab && typeof d.ab.i === 'number') ? d.ab.i : -1,
      archName: lay.arch ? lay.arch.name : 'Layout',
      items: items
    };
  }

  window.LayoutAuto = { buildArtboardJob: buildArtboardJob, moduleGrid: moduleGrid, rectOf: rectOf };

  function sameCustomText(a, b) {
    if (!a || !b) return false;
    return a.title === b.title && a.sapo === b.sapo && a.caption === b.caption && a.date === b.date && a.body === b.body;
  }

  function setCustomText(t, abIdx) {
    var next = {
      isCustom: true,
      abIndex: typeof abIdx === 'number' ? abIdx : -1,
      groupName: 'Artboard ' + ((abIdx || 0) + 1),
      title: t.title || '',
      sapo: t.sapo || '',
      caption: t.caption || '',
      date: t.date || '',
      body: t.body || ''
    };
    var changed = !sameCustomText(A.customText, next);
    A.customText = next;
    A.keepText = true;
    TEXT = A.customText;
    if (A.sets[A.setIdx]) A.sets[A.setIdx].text = A.customText;
    persist();
    return changed;
  }

  var syncingText = false;
  function syncActiveArtboardText() {
    if (!A.keepText || syncingText || !last || !last.ab) return;
    var B = window.Bridge;
    if (!B || !B.available || !B.layoutGridReadText) return;
    var curAb = typeof last.ab.i === 'number' ? last.ab.i : -1;
    // Sync from active artboard if it has text (updates edited copy like "Hà Nội 1" in preview;
    // if active artboard is empty, keeps previously captured text from another artboard)
    syncingText = true;
    B.layoutGridReadText({ abIndex: curAb }).then(function (rt) {
      syncingText = false;
      if (rt && rt.ok && rt.text && A.keepText) {
        if (setCustomText(rt.text, rt.artboard)) render();
      }
    }, function () { syncingText = false; });
  }

  function applyToArtboard() {
    var statusEl = document.getElementById('lg-status');
    var setNote = function (msg) { if (statusEl) statusEl.textContent = msg; };
    if (!last || !A.sets.length) { setNote('Chưa có bố cục để áp.'); return; }
    var B = window.Bridge;
    if (!B || !B.available || !B.layoutGridApplyLayout) { setNote('Chưa kết nối Illustrator.'); return; }
    var set = A.sets[A.setIdx];
    var lay = set[A.pick];
    var btn = $('apply');
    if (btn) btn.disabled = true;
    setNote('Đang dựng bố cục lên artboard…');

    var curAb = (last.ab && typeof last.ab.i === 'number') ? last.ab.i : -1;
    var shouldRead = A.keepText && B.layoutGridReadText && (!A.customText || A.customText.abIndex === curAb);
    var ensureText = shouldRead
      ? B.layoutGridReadText({ abIndex: curAb }).then(function (rt) {
          if (rt && rt.ok && rt.text) {
            setCustomText(rt.text, rt.artboard);
            render();
          }
        }, function () {})
      : Promise.resolve();

    ensureText.then(function () {
      var job = buildArtboardJob(last, lay, activeText(), A.block);
      return B.layoutGridApplyLayout(job).then(function (r) {
        if (btn) btn.disabled = false;
        if (r && r.ok) setNote('Đã áp bố cục “' + job.archName + '” (' + (r.items || job.items.length) + ' đối tượng). Ctrl+Z để hoàn tác.');
        else setNote((r && (r.msg || r.reason)) || 'Không áp được bố cục lên artboard.');
      });
    }).then(null, function (e) {
      if (btn) btn.disabled = false;
      setNote('Lỗi: ' + (e && e.message || e));
    });
  }

  function pullTextFromArtboard() {
    var statusEl = document.getElementById('lg-status');
    var setNote = function (msg) { if (statusEl) statusEl.textContent = msg; };
    var B = window.Bridge;
    if (!B || !B.available || !B.layoutGridReadText) { setNote('Chưa kết nối Illustrator.'); return; }
    var btn = $('pullText');
    if (btn) btn.disabled = true;
    setNote('Đang lấy chữ từ artboard…');
    var abIndex = (last && last.ab && typeof last.ab.i === 'number') ? last.ab.i : -1;
    B.layoutGridReadText({ abIndex: abIndex }).then(function (r) {
      if (btn) btn.disabled = false;
      if (!r || !r.ok || !r.text) {
        setNote((r && (r.msg || r.reason)) || 'Không tìm thấy khung chữ nào trên artboard này.');
        return;
      }
      setCustomText(r.text, r.artboard);
      render();
      setNote('Đã giữ ' + r.count + ' khung chữ từ Artboard ' + ((r.artboard || 0) + 1) + '. Chuyển sang artboard khác rồi bấm Áp vào artboard.');
    }, function (e) {
      if (btn) btn.disabled = false;
      setNote('Lỗi: ' + (e && e.message || e));
    });
  }

  function toggleOpen() { A.open = !A.open; persist(); render(); }
  $('head').addEventListener('click', toggleOpen);
  $('head').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleOpen(); } });
  $('style').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button[data-s]') : null;
    if (b) { A.style = b.getAttribute('data-s'); regen(); }
  });
  $('imgMinus').onclick = function () { A.imgs = Math.max(0, A.imgs - 1); regen(); };
  $('imgPlus').onclick = function () { A.imgs = Math.min(8, A.imgs + 1); regen(); };
  $('block').onchange = function () { A.block = this.checked; persist(); render(); };
  if ($('keepText')) $('keepText').onchange = function () {
    A.keepText = this.checked;
    if (!A.keepText) A.customText = null;
    persist(); render();
  };
  $('dice').onclick = function () { rollDice(); regen(); };
  $('prev').onclick = function () { if (A.setIdx > 0) { A.setIdx--; A.pick = 0; render(); } };
  $('next').onclick = function () { if (A.setIdx < A.sets.length - 1) { A.setIdx++; A.pick = 0; render(); } };
  if ($('pullText')) $('pullText').onclick = pullTextFromArtboard;
  if ($('refreshText')) $('refreshText').onclick = pullTextFromArtboard;
  if ($('clearText')) $('clearText').onclick = function () {
    A.customText = null;
    persist();
    render();
    var statusEl = document.getElementById('lg-status');
    if (statusEl) statusEl.textContent = 'Đã thả chữ — đang dùng lại chữ mẫu.';
  };
  if ($('apply')) $('apply').onclick = applyToArtboard;
  var lgCard = document.getElementById('lg-card');
  if (lgCard) lgCard.addEventListener('mouseenter', syncActiveArtboardText);
  window.addEventListener('focus', syncActiveArtboardText);
  render();
}());
