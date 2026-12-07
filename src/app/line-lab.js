

(function () {
  'use strict';

  var ARTBOARD = 800;
  var MASK = 320;
  var BASE_COLOR = 'rgba(221,221,221,.55)';

  var SAMPLE_PATH = 'M 46 5 L 33 38 L 34 39 L 45 33 L 56 34 L 59 36 L 62 41 L 62 48 L 63 49 L 73 44 L 75 49 L 80 54 L 84 55 L 84 59 L 79 60 L 61 104 L 55 110 L 50 113 L 35 114 L 31 112 L 33 105 L 37 106 L 47 105 L 53 99 L 58 88 L 57 87 L 47 87 L 46 82 L 42 75 L 35 69 L 30 68 L 33 62 L 43 60 L 51 54 L 52 46 L 50 44 L 40 43 L 34 46 L 26 55 L 13 87 L 3 87 L 3 86 L 35 6 L 36 5 L 45 5 Z M 62 50 L 57 58 L 53 61 L 43 65 L 53 76 L 58 86 L 68 61 L 78 59 L 69 55 L 63 49 Z';
  var SAMPLE_BOX = { x: 3, y: 5, w: 81, h: 109 };

  var state = {
    mode: 'lines', dir: 'h', angle: 0, gradW: 95,
    weight: 5, wThin: 5, lines: 30, lift: -30, smooth: 3, sens: 128,
    dGlyphs: { dot: true, bar: false, plus: false, ring: false, square: false },
    base: true, highlight: true, invert: true,
    dyn: false, dynInv: false, mask: false,

    wMin: 0.5, wMax: 21, gap: 1, flip: false,
    gSize: 80, rand: 25, iconFreq: 21,
    gStyle: 'flat',
    glyphs: { dot: true, bar: true, plus: true, ring: true, square: true },
    cSpace: 22, cOut: 6,
    thin: 4, maze: 'arc',
    seed: 1, glow: true, grad: true,
    sCells: 14, sShiftX: -51, sShiftY: -9, sSqueeze: -53, sRot: 14, sRand: 0, sGap: 3,
    pKind: 'vector', pLayout: 'fill', pScale: 124, pGap: 7, pMax: 68, pMin: 6.5, pVar: 30,
    pScatter: 0, pShadow: true, pGhost: false,
    tPitch: 20, tGrout: 12, tRad: 0, tShade: 20, tEdge: true, tFrame: false,
    tCorner: 15, tJitter: 38, tRings: 2, tKeep: true,
    tc: { ink: '#D9B47A', edge: '#4A4540', field: '#2A2826', grout: '#121212' },
    skBorder: 24, skCurl: 18, skHolo: 'edge', skHoloAngle: 30, skShadow: true, skSilver: true,
    skHoloStyle: 'pearl', skHoloInt: 75, skGrain: 20, skSparkle: 10, skHoloSeed: 1, skHoloSwap: false,
    src: 'sel', text: '', fontFamily: 'Segoe UI', fontStyle: 'Bold', sync: false,
    color: '#FFFFFF'
  };

  var TILE_PRESETS = [
    { name: 'Đá đêm', ink: '#ECE6D6', edge: '#B5452F', field: '#3A3F4B', grout: '#1D2027' },
    { name: 'Lam hoàng gia', ink: '#F3F2EC', edge: '#1F3E9C', field: '#1F3E9C', grout: '#7B8BA3' },
    { name: 'Vàng hoàng gia', ink: '#F2B33A', edge: '#1F3E9C', field: '#1F3E9C', grout: '#7B8BA3' },
    { name: 'Kem mực', ink: '#1E1E1B', edge: '#E6E1D0', field: '#E3DECD', grout: '#B5AF9C' },
    { name: 'Gạch biển', ink: '#8A3B42', edge: '#A9C6D4', field: '#A9C6D4', grout: '#E3EDF1' },
    { name: 'Đồng đêm', ink: '#D9B47A', edge: '#4A4540', field: '#2A2826', grout: '#121212' },
    { name: 'Cẩm thạch', ink: '#1C1C1C', edge: '#F1F0EC', field: '#D9D6D0', grout: '#9A958F' },
    { name: 'Đất son', ink: '#ECE4D4', edge: '#2A2622', field: '#D2A456', grout: '#9C7A3C' },
    { name: 'Gạch đỏ', ink: '#A8321F', edge: '#F2EEE6', field: '#D9D6CF', grout: '#8E8A84' },
    { name: 'Lam cát', ink: '#0E3A5E', edge: '#C9A66B', field: '#E8E0CF', grout: '#C4BAA3' },
    { name: 'Xô thơm hồng', ink: '#6F8F78', edge: '#E9C9C0', field: '#EFE6DA', grout: '#B9AFA3' },
    { name: 'Đỏ ngà', ink: '#7A1E1E', edge: '#C9A66B', field: '#EDE4D0', grout: '#B8AC92' },
    { name: 'Gốm nửa đêm', ink: '#E8E3D6', edge: '#6E8FA8', field: '#1B2433', grout: '#0E131C' },
    { name: 'Xanh chai', ink: '#1F4A35', edge: '#B4433A', field: '#E8E0CF', grout: '#B8AE98' },
    { name: 'Than kem', ink: '#2B2B2B', edge: '#E9E2D0', field: '#E9E2D0', grout: '#B7AF9C' },
    { name: 'Lam đồng', ink: '#1D3A8A', edge: '#D4A84B', field: '#ECE5D3', grout: '#BDB29A' },
    { name: 'Đá son', ink: '#C98B2E', edge: '#3A332B', field: '#E3D9C3', grout: '#A89C83' },
    { name: 'Đá hồng', ink: '#C98E8E', edge: '#4E5560', field: '#DCD8D2', grout: '#9E9890' },
    { name: 'Gỉ đồng', ink: '#3F8A7A', edge: '#B8743A', field: '#E7E1D2', grout: '#A99F8C' },
    { name: 'Đất nung', ink: '#B5563A', edge: '#F0E6D6', field: '#E2C9A8', grout: '#A88C6D' },
    { name: 'Gạch đêm', ink: '#E9E6DE', edge: '#3A3A3A', field: '#1B1B1C', grout: '#0B0B0B' },
    { name: 'Rêu ngà', ink: '#2F4A3A', edge: '#E9E3D3', field: '#CFC6AF', grout: '#8F8774' }
  ];

  var beadImg = new Image();
  beadImg.onload = function () { if (state.mode === 'pearl') schedule(); };
  beadImg.src = 'assets/pearl.svg';
  var GLYPH_ORDER = ['dot', 'bar', 'plus', 'ring', 'square'];
  var iconImg = null, iconTint = {};

  var $ = function (id) { return document.getElementById(id); };
  var card = $('line-lab');
  var canvas = $('lnl-canvas');
  var ctx = canvas.getContext('2d');
  window.__lnlCtx = ctx;

  var srcImage = null;
  var srcReq = 0;
  var manualSrc = false;
  var switchingToManual = false;
  var sel = null;
  var maskCanvas = document.createElement('canvas');
  maskCanvas.width = maskCanvas.height = MASK;
  var maskCtx = maskCanvas.getContext('2d');
  var overlayCanvas = document.createElement('canvas');
  overlayCanvas.width = overlayCanvas.height = MASK;

  var PREVIEW_CHARS = 60;
  function previewText() {
    var t = state.text.replace(/\s+/g, ' ');
    return t.length > PREVIEW_CHARS ? t.slice(0, PREVIEW_CHARS) + '…' : t;
  }

  function styleWeight(style) {
    var st = style.toLowerCase();
    if (/thin|hairline/.test(st)) return 100; if (/extra ?light|ultra ?light/.test(st)) return 200;
    if (/light/.test(st)) return 300; if (/medium/.test(st)) return 500;
    if (/semi ?bold|demi/.test(st)) return 600; if (/extra ?bold|ultra ?bold/.test(st)) return 800;
    if (/black|heavy/.test(st)) return 900; if (/bold/.test(st)) return 700;
    return 400;
  }
  function styleItalic(style) { return /italic|oblique/i.test(style); }
  function fontCss(px) {
    return (styleItalic(state.fontStyle) ? 'italic ' : '') + styleWeight(state.fontStyle) + ' ' + px + 'px "' + state.fontFamily.replace(/"/g, '') + '", sans-serif';
  }

  var silCache = {};
  function silhouette(img, S, x, y, w, h) {
    var key = S + '|' + img.src.length + '|' + img.src.slice(-40);
    if (silCache[key]) return silCache[key];
    var cv = document.createElement('canvas');
    cv.width = cv.height = S;
    var t = cv.getContext('2d');
    t.drawImage(img, x, y, w, h);
    var d = t.getImageData(0, 0, S, S).data, clear = 0, dark = 0, light = 0;
    for (var i = 0; i < d.length; i += 16) {
      if (d[i + 3] < 128) { clear++; continue; }
      if (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] < 128) dark++; else light++;
    }
    var opaque = dark + light;

    var twoTone = dark > opaque * 0.08 && light > opaque * 0.08;
    if (clear > d.length / 4 * 0.02 && !twoTone) {
      t.globalCompositeOperation = 'source-in';
      t.fillStyle = '#000';
      t.fillRect(0, 0, S, S);
    }
    if (Object.keys(silCache).length > 3) silCache = {};
    silCache[key] = cv;
    return cv;
  }

  function drawSource(c, S) {
    var pad = S * 0.08, box = S - pad * 2, s, w, h;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#fff';
    c.fillRect(0, 0, S, S);
    if (state.src === 'type' && state.text) {
      var txt = previewText();
      c.font = fontCss(100);
      var mw = c.measureText(txt).width || 1;
      var size = Math.min(box * 100 / mw, box * 1.05);
      c.font = fontCss(size);
      c.fillStyle = '#000';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(txt, S / 2, S / 2 + size * 0.04);
    } else if (srcImage) {
      s = Math.min(box / srcImage.width, box / srcImage.height);
      w = srcImage.width * s; h = srcImage.height * s;
      c.drawImage(silhouette(srcImage, S, (S - w) / 2, (S - h) / 2, w, h), 0, 0);
    } else {
      s = Math.min(box / SAMPLE_BOX.w, box / SAMPLE_BOX.h);
      c.translate((S - SAMPLE_BOX.w * s) / 2 - SAMPLE_BOX.x * s, (S - SAMPLE_BOX.h * s) / 2 - SAMPLE_BOX.y * s);
      c.scale(s, s);
      c.fillStyle = '#000';
      c.fill(new Path2D(SAMPLE_PATH), 'evenodd');
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
  }

  var inkMask = document.createElement('canvas'), inkTint = document.createElement('canvas'), inkTintKey = '';
  inkMask.width = inkMask.height = inkTint.width = inkTint.height = ARTBOARD;
  function buildInk() {
    var c = inkMask.getContext('2d');
    drawSource(c, ARTBOARD);
    var img = c.getImageData(0, 0, ARTBOARD, ARTBOARD), d = img.data, inv = state.invert;
    for (var j = 0; j < d.length; j += 4) {
      var on = (0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2] < state.sens) !== inv;
      d[j] = d[j + 1] = d[j + 2] = 255; d[j + 3] = on ? 255 : 0;
    }
    c.putImageData(img, 0, 0);
    inkTintKey = '';
    pearlField = null; hiF = null; hiLines = {};
  }

  function buildMask() {
    drawSource(maskCtx, MASK);
    var px = maskCtx.getImageData(0, 0, MASK, MASK).data;
    sel = new Uint8Array(MASK * MASK);
    for (var i = 0, j = 0; i < sel.length; i++, j += 4) {
      var luma = 0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2];
      sel[i] = luma < state.sens ? 1 : 0;
    }
    distSel = chamfer(1); distOut = chamfer(0);
    maxSel = maxOf(distSel); maxOut = maxOf(distOut);
    contourCache = null; fieldCache = null;
    buildOverlay();
    buildInk();
  }

  var distSel = null, distOut = null, maxSel = 1, maxOut = 1;
  function chamfer(val) {
    var d = new Float32Array(MASK * MASK), x, y, i, D = 1.4142;
    for (i = 0; i < d.length; i++) d[i] = sel[i] === val ? 1e9 : 0;
    for (y = 0; y < MASK; y++) for (x = 0; x < MASK; x++) {
      i = y * MASK + x; if (!d[i]) continue;
      var m = d[i];
      if (x > 0) m = Math.min(m, d[i - 1] + 1);
      if (y > 0) {
        m = Math.min(m, d[i - MASK] + 1);
        if (x > 0) m = Math.min(m, d[i - MASK - 1] + D);
        if (x < MASK - 1) m = Math.min(m, d[i - MASK + 1] + D);
      }
      d[i] = m;
    }
    for (y = MASK - 1; y >= 0; y--) for (x = MASK - 1; x >= 0; x--) {
      i = y * MASK + x; if (!d[i]) continue;
      var n = d[i];
      if (x < MASK - 1) n = Math.min(n, d[i + 1] + 1);
      if (y < MASK - 1) {
        n = Math.min(n, d[i + MASK] + 1);
        if (x < MASK - 1) n = Math.min(n, d[i + MASK + 1] + D);
        if (x > 0) n = Math.min(n, d[i + MASK - 1] + D);
      }
      d[i] = n;
    }
    return d;
  }
  function maxOf(a) { var m = 1; for (var i = 0; i < a.length; i++) if (a[i] > m && a[i] < 1e8) m = a[i]; return m; }

  function effInside(x, y) {
    var mx = Math.floor(x / ARTBOARD * MASK), my = Math.floor(y / ARTBOARD * MASK);
    if (mx < 0 || my < 0 || mx >= MASK || my >= MASK) return state.invert;
    return (sel[my * MASK + mx] === 1) !== state.invert;
  }

  function depth01(x, y) {
    var mx = Math.min(MASK - 1, Math.max(0, Math.floor(x / ARTBOARD * MASK)));
    var my = Math.min(MASK - 1, Math.max(0, Math.floor(y / ARTBOARD * MASK)));
    var f = state.invert ? distOut : distSel, m = state.invert ? maxOut : maxSel;
    return Math.min(1, f[my * MASK + mx] / m);
  }
  function rnd(i, j, salt) {
    var x = Math.sin(i * 127.1 + j * 311.7 + salt * 74.7 + state.seed * 17.3) * 43758.5453;
    return x - Math.floor(x);
  }

  function buildOverlay() {
    var o = overlayCanvas.getContext('2d');
    var img = o.createImageData(MASK, MASK), d = img.data, inv = state.invert ? 1 : 0;
    for (var i = 0, j = 0; i < sel.length; i++, j += 4) {
      if (sel[i] ^ inv) { d[j] = d[j + 1] = d[j + 2] = 0; d[j + 3] = 170; }
    }
    o.putImageData(img, 0, 0);
  }

  var AX = { dx: 1, dy: 0, nx: 0, ny: 1, ext: ARTBOARD / 2 };
  function setAxes() {
    var th = (state.angle || 0) * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
    AX = { dx: c, dy: -s, nx: s, ny: c, ext: ARTBOARD / 2 * (Math.abs(c) + Math.abs(s)) };
  }

  function gradT(x, y) {
    var v = (x - ARTBOARD / 2) * AX.nx + (y - ARTBOARD / 2) * AX.ny;
    return Math.max(0, Math.min(1, (v + AX.ext) / (2 * AX.ext)));
  }

  function gradF(x, y) { return 1 - state.gradW / 100 * (1 - gradT(x, y)); }

  function inside(u, v) {
    var p = pt(u, v);
    return effInside(p[0], p[1]);
  }

  function render() {
    var dpr = window.devicePixelRatio || 1;
    var size = Math.round(canvas.clientWidth * dpr);
    if (!size) return;
    if (canvas.width !== size) { canvas.width = canvas.height = size; }
    var k = size / ARTBOARD;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);

    if (state.mask) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(overlayCanvas, 0, 0, size, size);
    }

    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    var m = state.mode;
    curK = k;
    setAxes();
    if (m === 'sticker') { drawSticker(); return; }
    if (m === 'glyph' || m === 'contour' || m === 'maze' || m === 'slice' || m === 'pearl' || m === 'mosaic') {
      ctx.save();
      var glowOk = m !== 'mosaic' && !(m === 'pearl' && state.pKind !== 'flat');
      if (state.glow && glowOk) { ctx.shadowColor = state.color; ctx.shadowBlur = size * 0.018; }
      if (m === 'glyph') drawGlyphGrid();
      else if (m === 'contour') drawContours();
      else if (m === 'maze') drawMaze();
      else if (m === 'slice') drawSlice();
      else if (m === 'pearl') drawPearls();
      else drawMosaic();
      ctx.restore();
      return;
    }

    var gap = ARTBOARD / Math.max(1, Math.round(state.lines));
    var count = Math.max(1, Math.ceil(2 * AX.ext / gap));
    for (var i = 0; i < count; i++) {
      var v = -AX.ext + (i + 0.5) * gap;
      var t = Math.max(0, Math.min(1, (v + AX.ext) / (2 * AX.ext)));
      var w = state.mode === 'lines' ? magicWeight(t) : lineWeight(t);
      if (state.mode === 'dots') drawDots(v, w * (1 - state.gradW / 100 * (1 - t)), gap);
      else if (state.mode === 'duo') drawDuo(v, t);
      else drawLine(v, w);
    }
  }

  function drawDuo(v, t) {
    if (state.flip) t = 1 - t;
    t = 0.5 + (t - 0.5) * tilt();
    var lo = Math.min(state.wMin, state.wMax), hi = Math.max(state.wMin, state.wMax);
    var wOut = lo + (hi - lo) * t, wIn = hi - (hi - lo) * t;
    var runs = runsFor(v), half = state.gap / 2;
    for (var r = 0; r < runs.length; r++) {
      var run = runs[r], w = run.inside ? wIn : wOut;
      if (run.inside ? !state.highlight : !state.base) continue;

      var a = run.start > -AX.ext ? run.start + half + w / 2 : run.start;
      var b = run.end < AX.ext ? run.end - half - w / 2 : run.end;
      if (b < a) {
        if (run.end - run.start < w) continue;
        a = b = (run.start + run.end) / 2;
      }
      seg([[a, v], [b, v]], state.color, w);
    }
  }

  var gradC2 = [0, 0, 0];
  function hexRgb(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }

  function updateGrad() {
    var c = hexRgb(state.color), r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h /= 6;
    }
    h = (h + 75 / 360) % 1;
    function f(p, q, t) { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    gradC2 = s ? [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255] : [r * 255, g * 255, b * 255];
  }

  function colorAt(t, w) {
    var a = hexRgb(state.color), c = state.grad ? gradC2 : a, k, out = [];
    for (k = 0; k < 3; k++) {
      var v = a[k] + (c[k] - a[k]) * t;
      out.push(Math.round(v + (255 - v) * (w || 0)));
    }

    return 'rgb(' + (out[0] & ~3) + ',' + (out[1] & ~3) + ',' + (out[2] & ~3) + ')';
  }

  function hiStyle() {
    if (!state.grad) return state.color;
    var g = ctx.createLinearGradient(0, 0, ARTBOARD, 0);
    g.addColorStop(0, colorAt(0)); g.addColorStop(1, colorAt(1));
    return g;
  }

  function drawGlyphGrid() {
    var n = Math.max(2, Math.round(state.lines)), cell = ARTBOARD / n, s = cell * state.gSize / 100;
    var list = [];
    for (var g = 0; g < GLYPH_ORDER.length; g++) if (state.glyphs[GLYPH_ORDER[g]]) list.push(GLYPH_ORDER[g]);
    var freq = iconImg ? state.iconFreq / 100 : 0;
    if (!list.length && !freq) return;
    if (n > 70) ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1.5, s * 0.14);
    var st = state.gStyle;
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var cx = (i + 0.5) * cell, cy = (j + 0.5) * cell, inn = effInside(cx, cy);

      if (st === 'flat' || st === 'duo') {
        if (inn ? !state.highlight : (st === 'flat' || !state.base)) {

          if (st === 'flat' && !inn && state.base && rnd(i, j, 3) < 0.22) {
            ctx.globalAlpha = 0.35;
            drawGlyph(rnd(i, j, 4) < 0.5 ? 'dot' : 'bar', cx, cy, s * 0.7, BASE_COLOR);
          }
          continue;
        }

        var gl = freq && (freq >= 1 || rnd(i, j, 6) < freq) ? 'icon'
          : !list.length ? null
          : st === 'duo' ? list[list.length - 1]
          : list[Math.floor(rnd(i, j, 2) * list.length)];
        if (!gl) continue;
        var size = gl === 'icon' ? s * 1.1 : s;
        if (st === 'duo') {

          var t = gradT(cx, cy);
          if (state.flip) t = 1 - t;
          t = 0.5 + (t - 0.5) * tilt();
          size *= inn ? 1 - 0.85 * t : 0.15 + 0.85 * t;
        } else {
          size *= gradF(cx, cy);
        }
        ctx.globalAlpha = 1;
        drawGlyph(gl, cx, cy, size, colorAt(cx / ARTBOARD));
        continue;
      }

      if (inn) {
        if (!state.highlight) continue;
        var d = depth01(cx, cy), glyph;

        if (freq && (freq >= 1 || rnd(i, j, 6) < freq * (0.35 + 1.3 * d))) glyph = 'icon';
        else if (list.length) {
          var idx = Math.min(list.length - 1, Math.floor(Math.pow(d, 0.7) * list.length));
          if (rnd(i, j, 1) < state.rand / 100) idx = Math.floor(rnd(i, j, 2) * list.length);
          glyph = list[idx];
        } else continue;
        var col = colorAt(cx / ARTBOARD, d > 0.45 ? (d - 0.45) * 1.1 : 0);
        ctx.globalAlpha = 0.75 + 0.25 * d;
        drawGlyph(glyph, cx, cy, (glyph === 'icon' ? s * 1.1 : s) * gradF(cx, cy), col);
      } else if (state.base && rnd(i, j, 3) < 0.22) {
        ctx.globalAlpha = 0.35;
        drawGlyph(rnd(i, j, 4) < 0.5 ? 'dot' : 'bar', cx, cy, s * 0.7, BASE_COLOR);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawGlyph(g, cx, cy, s, col) {
    var h = s / 2;
    ctx.lineWidth = Math.max(1.2, s * 0.14);
    ctx.strokeStyle = col; ctx.fillStyle = col;
    if (state.glow) ctx.shadowColor = col;
    ctx.beginPath();
    if (g === 'dot') { ctx.arc(cx, cy, s * 0.12, 0, Math.PI * 2); ctx.fill(); return; }
    if (g === 'bar') { ctx.moveTo(cx, cy - h * 0.8); ctx.lineTo(cx, cy + h * 0.8); }
    else if (g === 'plus') { ctx.moveTo(cx, cy - h * 0.75); ctx.lineTo(cx, cy + h * 0.75); ctx.moveTo(cx - h * 0.75, cy); ctx.lineTo(cx + h * 0.75, cy); }
    else if (g === 'ring') { ctx.arc(cx, cy, h * 0.72, 0, Math.PI * 2); }
    else if (g === 'square') { roundRect(cx - h * 0.75, cy - h * 0.75, h * 1.5, h * 1.5, h * 0.22); }
    else if (g === 'icon') { ctx.drawImage(tintedIcon(col), cx - h, cy - h, s, s); return; }
    ctx.stroke();
  }

  function roundRect(x, y, w, h, r) {
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function tintedIcon(col) {
    if (iconTint[col]) return iconTint[col];
    var c = document.createElement('canvas'), S = 96, sc = Math.min(S / iconImg.width, S / iconImg.height);
    c.width = c.height = S;
    var x = c.getContext('2d');
    x.drawImage(iconImg, (S - iconImg.width * sc) / 2, (S - iconImg.height * sc) / 2, iconImg.width * sc, iconImg.height * sc);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = col; x.fillRect(0, 0, S, S);
    iconTint[col] = c;
    return c;
  }

  var contourCache = null;
  var MS = [[], [[3, 2]], [[2, 1]], [[3, 1]], [[0, 1]], [[3, 0], [2, 1]], [[0, 2]], [[3, 0]],
            [[3, 0]], [[0, 2]], [[0, 1], [3, 2]], [[0, 1]], [[3, 1]], [[2, 1]], [[3, 2]], []];

  function buildContours() {
    var G = MASK / 2, f = new Float32Array(G * G), x, y, i, inv = state.invert;
    var fin = inv ? distOut : distSel, fout = inv ? distSel : distOut, mIn = inv ? maxOut : maxSel;
    for (y = 0; y < G; y++) for (x = 0; x < G; x++) {
      i = (y * 2) * MASK + x * 2;
      f[y * G + x] = fin[i] > 0 ? fin[i] - 0.5 : -(fout[i] - 0.5);
    }
    var sp = Math.max(1, state.cSpace * MASK / ARTBOARD), levels = [], k;
    for (k = 0; k * sp < mIn; k++) levels.push({ v: k * sp, inside: true, k: k });
    for (k = 1; k <= state.cOut; k++) levels.push({ v: -k * sp, inside: false, k: k });
    var px = ARTBOARD / G;
    for (var l = 0; l < levels.length; l++) {
      var L = levels[l].v, segs = [];
      for (y = 0; y < G - 1; y++) for (x = 0; x < G - 1; x++) {
        var a = f[y * G + x] - L, b = f[y * G + x + 1] - L, c = f[(y + 1) * G + x + 1] - L, d = f[(y + 1) * G + x] - L;
        var idx = (a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c > 0 ? 2 : 0) | (d > 0 ? 1 : 0);
        var cs = MS[idx];
        for (var q = 0; q < cs.length; q++) {
          var p1 = edgePt(cs[q][0], x, y, a, b, c, d), p2 = edgePt(cs[q][1], x, y, a, b, c, d);
          segs.push((p1[0] + 0.5) * px, (p1[1] + 0.5) * px, (p2[0] + 0.5) * px, (p2[1] + 0.5) * px);
        }
      }
      levels[l].segs = segs;
    }
    return levels;
  }
  function edgePt(e, x, y, a, b, c, d) {
    if (e === 0) return [x + a / (a - b), y];
    if (e === 1) return [x + 1, y + b / (b - c)];
    if (e === 2) return [x + d / (d - c), y + 1];
    return [x, y + a / (a - d)];
  }

  function drawContours() {
    var key = [state.cSpace, state.cOut, state.invert].join('|');
    if (!contourCache || contourCache.key !== key) contourCache = { key: key, levels: buildContours() };
    var lv = contourCache.levels, style = hiStyle(), NB = GRAD_BANDS;
    for (var l = 0; l < lv.length; l++) {
      var it = lv[l];
      if (it.inside ? !state.highlight : !state.base) continue;

      var bands = [];
      for (var b = 0; b < NB; b++) bands.push(new Path2D());
      for (var s = 0; s < it.segs.length; s += 4) {
        var bi = Math.min(NB - 1, Math.floor(gradT((it.segs[s] + it.segs[s + 2]) / 2, (it.segs[s + 1] + it.segs[s + 3]) / 2) * NB));
        bands[bi].moveTo(it.segs[s], it.segs[s + 1]); bands[bi].lineTo(it.segs[s + 2], it.segs[s + 3]);
      }
      if (it.inside) { ctx.strokeStyle = style; ctx.globalAlpha = 1; }
      else { ctx.strokeStyle = BASE_COLOR; ctx.globalAlpha = 1 - 0.75 * it.k / (state.cOut + 1); ctx.shadowBlur = 0; }
      for (b = 0; b < NB; b++) {
        ctx.lineWidth = state.thin * (it.inside ? 1 : 0.6) * bandF(b, NB);
        ctx.stroke(bands[b]);
      }
    }
    ctx.globalAlpha = 1;
  }

  var GRAD_BANDS = 10;
  function bandF(b, nb) { return 1 - state.gradW / 100 * (1 - (b + 0.5) / nb); }

  var fieldCache = null;
  function field() {
    if (fieldCache && fieldCache.inv === state.invert) return fieldCache;
    var inv = state.invert, fin = inv ? distOut : distSel, fout = inv ? distSel : distOut;
    var f = new Float32Array(MASK * MASK);
    for (var i = 0; i < f.length; i++) f[i] = fin[i] > 0 ? fin[i] - 0.5 : -(fout[i] - 0.5);
    fieldCache = { inv: inv, f: f, max: (inv ? maxOut : maxSel) - 0.5, lines: {} };
    return fieldCache;
  }
  var A2M = MASK / ARTBOARD, M2A = ARTBOARD / MASK;

  function isoLines(Lart, pad) {
    var F = field(), key = Lart.toFixed(2) + (pad ? 'p' : '');
    if (F.lines[key]) return F.lines[key];
    var f = F.f, L = Lart * A2M, G = MASK, segs = [], x, y, o = pad ? -1 : 0;
    function fv(px, py) { return px < 0 || py < 0 || px >= G || py >= G ? -1e9 : f[py * G + px]; }
    for (y = o; y < G - 1 - o; y++) for (x = o; x < G - 1 - o; x++) {
      var a = fv(x, y) - L, b = fv(x + 1, y) - L, c = fv(x + 1, y + 1) - L, d = fv(x, y + 1) - L;
      var idx = (a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c > 0 ? 2 : 0) | (d > 0 ? 1 : 0), cs = MS[idx];
      for (var q = 0; q < cs.length; q++) {
        var p1 = edgePt(cs[q][0], x, y, a, b, c, d), p2 = edgePt(cs[q][1], x, y, a, b, c, d);
        segs.push([p1[0], p1[1], p2[0], p2[1]]);
      }
    }
    F.lines[key] = chain(segs);
    return F.lines[key];
  }

  function dieCutLines(borderPt) {
    var F = field(), key = 'dc' + borderPt.toFixed(2);
    if (F.lines[key]) return F.lines[key];
    var inside = new Uint8Array(MASK * MASK), i, x, y;
    for (i = 0; i < inside.length; i++) inside[i] = F.f[i] > 0 ? 1 : 0;
    var D = Sticker.dieCutField(inside, MASK, MASK, borderPt * A2M, Math.max(6, borderPt) * A2M);
    var f = D.f, W = D.W, segs = [];
    for (y = 0; y < D.H - 1; y++) for (x = 0; x < W - 1; x++) {
      var a = f[y * W + x], b = f[y * W + x + 1], c = f[(y + 1) * W + x + 1], d = f[(y + 1) * W + x];
      var cs = MS[(a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c > 0 ? 2 : 0) | (d > 0 ? 1 : 0)];
      for (var q = 0; q < cs.length; q++) {
        var p1 = edgePt(cs[q][0], x, y, a, b, c, d), p2 = edgePt(cs[q][1], x, y, a, b, c, d);
        segs.push([p1[0] - D.pad, p1[1] - D.pad, p2[0] - D.pad, p2[1] - D.pad]);
      }
    }
    F.lines[key] = chain(segs);
    return F.lines[key];
  }

  function chain(segs, finish) {
    finish = finish || function (pts, closed) { return polyline(smooth(pts, closed, 3), closed); };
    var map = {}, used = new Uint8Array(segs.length), out = [], i;
    function k(x, y) { return Math.round(x * 1000) + ',' + Math.round(y * 1000); }
    for (i = 0; i < segs.length; i++) {
      var s = segs[i], k1 = k(s[0], s[1]), k2 = k(s[2], s[3]);
      (map[k1] = map[k1] || []).push(i); (map[k2] = map[k2] || []).push(i);
    }
    function next(px, py) {
      var list = map[k(px, py)] || [];
      for (var n = 0; n < list.length; n++) if (!used[list[n]]) return list[n];
      return -1;
    }
    for (i = 0; i < segs.length; i++) {
      if (used[i]) continue;
      used[i] = 1;
      var pts = [[segs[i][0], segs[i][1]], [segs[i][2], segs[i][3]]], j, t;

      while ((j = next(pts[pts.length - 1][0], pts[pts.length - 1][1])) >= 0) {
        used[j] = 1; t = segs[j];
        var tail = pts[pts.length - 1];
        pts.push(k(t[0], t[1]) === k(tail[0], tail[1]) ? [t[2], t[3]] : [t[0], t[1]]);
      }

      while ((j = next(pts[0][0], pts[0][1])) >= 0) {
        used[j] = 1; t = segs[j];
        pts.unshift(k(t[0], t[1]) === k(pts[0][0], pts[0][1]) ? [t[2], t[3]] : [t[0], t[1]]);
      }
      var closed = pts.length > 3 && k(pts[0][0], pts[0][1]) === k(pts[pts.length - 1][0], pts[pts.length - 1][1]);
      if (closed) pts.pop();
      if (pts.length < 3) continue;
      out.push(finish(pts, closed));
    }
    return out;
  }

  function smooth(pts, closed, passes) {
    for (var p = 0; p < passes; p++) {
      var n = pts.length, res = [];
      for (var i = 0; i < n; i++) {
        var a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[i], c = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
        res.push([(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4]);
      }
      pts = res;
    }
    return pts;
  }

  function polyline(pts, closed) {
    var P = [], cum = [0], i, len = 0;
    for (i = 0; i < pts.length; i++) P.push([(pts[i][0] + 0.5) * M2A, (pts[i][1] + 0.5) * M2A]);
    if (closed) P.push(P[0]);
    for (i = 1; i < P.length; i++) { len += Math.sqrt(Math.pow(P[i][0] - P[i - 1][0], 2) + Math.pow(P[i][1] - P[i - 1][1], 2)); cum.push(len); }
    return { p: P, cum: cum, len: len, closed: closed };
  }

  function at(pl, s) {
    var P = pl.p, cum = pl.cum, lo = 0, hi = cum.length - 1;
    if (pl.closed) s = ((s % pl.len) + pl.len) % pl.len; else s = Math.max(0, Math.min(pl.len, s));
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (cum[mid] <= s) lo = mid; else hi = mid; }
    var a = P[lo], b = P[hi], seg = cum[hi] - cum[lo] || 1, t = (s - cum[lo]) / seg;
    var tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.sqrt(tx * tx + ty * ty) || 1;
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, tx: tx / tl, ty: ty / tl };
  }

  var lastSticker = null;

  function stickerOptions(forExport) {
    var border = state.skBorder;
    return {

      outline: Sticker.outerRings(dieCutLines(border)).map(function (r) { return Sticker.smoothRing(r, 3 + border * 0.05, 2); }),
      art: Sticker.closedRings(isoLines(0, true)),
      holoInner: Sticker.closedRings(isoLines(-border * 0.35, true)).map(function (r) { return Sticker.smoothRing(r, 3, 2); }),
      angle: state.angle, amount: state.gradW / 100, curl: state.skCurl,
      holo: state.skHolo, holoAngle: state.skHoloAngle, shadow: state.skShadow, silver: state.skSilver,
      color: stickerInk(state.color), artboard: ARTBOARD,
      holoStyle: state.skHoloStyle, holoIntensity: state.skHoloInt, holoGrain: state.skGrain, holoSparkle: state.skSparkle,
      holoSeed: state.skHoloSeed, holoSwap: state.skHoloSwap,
      tint: state.color,
      holoSize: forExport || canvas.width > 600 ? 1024 : 512
    };
  }

  function stickerInk(c) {
    var v = hexRgb(c);
    return (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) / 255 > 0.85 ? '#1D1D1F' : c;
  }
  function drawSticker() {
    lastSticker = Sticker.build(stickerOptions());
    Sticker.drawCanvas(ctx, lastSticker.layers);
    if (!lastSticker.outline.length) drawStickerEmpty();
  }

  function drawStickerEmpty() {
    var c = ARTBOARD / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.font = '600 ' + Math.round(ARTBOARD * 0.04) + 'px sans-serif';
    ctx.fillText('Không dò được hình nào từ nguồn', c, c - ARTBOARD * 0.03);
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.font = Math.round(ARTBOARD * 0.03) + 'px sans-serif';
    ctx.fillText('Thử logo / ảnh khác hoặc đổi nguồn', c, c + ARTBOARD * 0.035);
    ctx.restore();
  }

  function drawSlice() {

    var key = state.color + state.grad + state.invert;
    if (inkTintKey !== key) {
      var t = inkTint.getContext('2d');
      t.globalCompositeOperation = 'source-over';
      t.clearRect(0, 0, ARTBOARD, ARTBOARD);
      t.drawImage(inkMask, 0, 0);
      t.globalCompositeOperation = 'source-in';
      if (state.grad) {
        var g = t.createLinearGradient(0, 0, ARTBOARD, 0);
        g.addColorStop(0, colorAt(0)); g.addColorStop(1, colorAt(1));
        t.fillStyle = g;
      } else t.fillStyle = state.color;
      t.fillRect(0, 0, ARTBOARD, ARTBOARD);
      inkTintKey = key;
    }
    var n = Math.max(2, Math.round(state.sCells)), cell = ARTBOARD / n, C = ARTBOARD / 2, gap = state.sGap / 2;
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var x0 = i * cell, y0 = j * cell, cx = x0 + cell / 2, cy = y0 + cell / 2;
      var rx = (cx - C) / C, ry = (cy - C) / C, dist = Math.min(1, Math.sqrt(rx * rx + ry * ry));

      var zx = Math.max(0.1, 1 + state.sShiftX / 100), zy = Math.max(0.1, 1 + state.sShiftY / 100);
      var ox = (rnd(i, j, 7) - 0.5) * cell * state.sRand / 50, oy = (rnd(i, j, 8) - 0.5) * cell * state.sRand / 50;
      var sq = 1 + state.sSqueeze / 100 * Math.abs(rx);
      var rot = state.sRot * Math.PI / 180 * dist * (rx * ry >= 0 ? 1 : -1);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0 + gap, y0 + gap, cell - gap * 2, cell - gap * 2);
      ctx.clip();
      ctx.translate(cx + ox, cy + oy);
      ctx.rotate(rot);
      ctx.scale(zx * sq, zy);
      ctx.translate(-cx, -cy);
      ctx.drawImage(inkTint, 0, 0, ARTBOARD, ARTBOARD);
      ctx.restore();
    }
  }

  var pearlField = null, pearlCands = {}, pearlPack = null, hiF = null, hiMax = 1, hiLines = {};
  function chamfer800(inside, want) {
    var W = ARTBOARD, D = new Float32Array(W * W), x, y, i, R2 = 1.4142;
    for (i = 0; i < D.length; i++) D[i] = inside[i] === want ? 1e9 : 0;
    for (y = 0; y < W; y++) for (x = 0; x < W; x++) {
      i = y * W + x; if (!D[i]) continue;
      var m = D[i];
      if (x > 0) m = Math.min(m, D[i - 1] + 1);
      if (y > 0) { m = Math.min(m, D[i - W] + 1); if (x > 0) m = Math.min(m, D[i - W - 1] + R2); if (x < W - 1) m = Math.min(m, D[i - W + 1] + R2); }
      D[i] = m;
    }
    for (y = W - 1; y >= 0; y--) for (x = W - 1; x >= 0; x--) {
      i = y * W + x; if (!D[i]) continue;
      var n = D[i];
      if (x < W - 1) n = Math.min(n, D[i + 1] + 1);
      if (y < W - 1) { n = Math.min(n, D[i + W] + 1); if (x < W - 1) n = Math.min(n, D[i + W + 1] + R2); if (x > 0) n = Math.min(n, D[i + W - 1] + R2); }
      D[i] = n;
    }
    return D;
  }

  function buildPearlField() {
    var W = ARTBOARD, a = inkMask.getContext('2d').getImageData(0, 0, W, W).data, inside = new Uint8Array(W * W), i;
    for (i = 0; i < inside.length; i++) inside[i] = a[i * 4 + 3] > 127 ? 1 : 0;
    var Din = chamfer800(inside, 1), Dout = chamfer800(inside, 0);
    hiF = new Float32Array(W * W); hiMax = 1;
    for (i = 0; i < hiF.length; i++) {
      hiF[i] = inside[i] ? Din[i] - 0.5 : -(Dout[i] - 0.5);
      if (hiF[i] > hiMax) hiMax = hiF[i];
    }
    pearlField = Din; pearlCands = {}; pearlPack = null; hiLines = {};
  }

  function candidates(layout) {
    if (pearlCands[layout]) return pearlCands[layout];
    var W = ARTBOARD, D = pearlField, list = [], x, y, i, step = layout === 'fill' ? 2 : 1;
    for (y = 1; y < W - 1; y += step) for (x = 1; x < W - 1; x += step) {
      i = y * W + x;
      var d = D[i];
      if (d < 0.8) continue;
      if (layout === 'chain') {
        var ridge = (d >= D[i - 1] && d >= D[i + 1]) || (d >= D[i - W] && d >= D[i + W]) ||
                    (d >= D[i - W - 1] && d >= D[i + W + 1]) || (d >= D[i - W + 1] && d >= D[i + W - 1]);
        if (!ridge) continue;
      }
      list.push(i);
    }
    list.sort(function (p, q) { return D[q] - D[p]; });
    pearlCands[layout] = list;
    return list;
  }

  function packPearls() {
    var key = [state.pLayout, state.pScale, state.pGap, state.pMax, state.pMin, state.pVar, state.pScatter, state.seed, state.angle, state.gradW].join('|');
    if (pearlPack && pearlPack.key === key && pearlPack.field === pearlField) return pearlPack.beads;
    var W = ARTBOARD, D = pearlField, list, beads = [];
    var occ = new Uint8Array(W * W), G = 24, cols = Math.ceil(W / G), buckets = {}, maxR = 0;
    var scale = state.pScale / 100, gap = state.pGap, rMax = state.pMax / 2, rMin = state.pMin / 2;

    function fits(x, y, r) {
      var reach = Math.ceil((r + maxR + Math.max(0, gap)) / G), bx = Math.floor(x / G), by = Math.floor(y / G);
      for (var yy = by - reach; yy <= by + reach; yy++) for (var xx = bx - reach; xx <= bx + reach; xx++) {
        var b = buckets[yy * cols + xx]; if (!b) continue;
        for (var t = 0; t < b.length; t++) {
          var o = b[t], dx = o.x - x, dy = o.y - y, lim = Math.sqrt(dx * dx + dy * dy) - o.r - gap;
          if (lim < r) r = lim;
          if (r < rMin) return 0;
        }
      }
      return r;
    }
    function place(x, y, r) {
      var o = { x: x, y: y, r: r };
      beads.push(o); if (r > maxR) maxR = r;
      var k = Math.floor(y / G) * cols + Math.floor(x / G);
      (buckets[k] = buckets[k] || []).push(o);
      var rr = Math.max(1, r + gap * 0.5), x0 = Math.max(0, Math.floor(x - rr)), x1 = Math.min(W - 1, Math.ceil(x + rr));
      for (var py = Math.max(0, Math.floor(y - rr)); py <= Math.min(W - 1, Math.ceil(y + rr)); py++)
        for (var px = x0; px <= x1; px++) if ((px - x) * (px - x) + (py - y) * (py - y) <= rr * rr) occ[py * W + px] = 1;
    }

    var phases = state.pLayout === 'fill' ? ['chain', 'fill'] : ['chain'];
    for (var ph = 0; ph < phases.length; ph++) {
      list = candidates(phases[ph]);
      for (var c = 0; c < list.length; c++) {
        var i = list[c];
        if (occ[i]) continue;
        var x = i % W, y = (i - x) / W;
        var want = Math.min(D[i] * scale, rMax) * gradF(x, y);
        if (want < rMin) { if (D[i] * scale < rMin) break; continue; }
        var r = fits(x, y, want);

        if (!r || r < want * (phases[ph] === 'chain' ? 0.75 : 0.5)) continue;
        r *= 1 - state.pVar / 100 * rnd(x, y, 13);
        place(x, y, Math.max(rMin, r));
      }
    }

    var edge = candidates('fill'), drops = Math.round(state.pScatter);
    for (var s = 0, tries = 0; s < drops && tries < drops * 30 && edge.length; tries++) {
      var e = edge[edge.length - 1 - Math.floor(rnd(tries, 3, 17) * Math.min(edge.length, 4000))];
      var ang = rnd(tries, 5, 19) * Math.PI * 2, dist = 6 + rnd(tries, 7, 23) * 26;
      var ex = e % W + Math.cos(ang) * dist, ey = (e - e % W) / W + Math.sin(ang) * dist;
      if (ex < 2 || ey < 2 || ex > W - 3 || ey > W - 3 || occ[Math.round(ey) * W + Math.round(ex)]) continue;
      var dr = fits(ex, ey, rMin * (0.7 + rnd(tries, 9, 29) * 0.8));
      if (!dr) continue;
      place(ex, ey, dr); s++;
    }
    pearlPack = { key: key, beads: beads, field: pearlField };
    return beads;
  }

  var curK = 1;
  function drawPearls() {
    if (!pearlField) buildPearlField();
    var beads = packPearls(), big = 0;
    if (state.pGhost) { ctx.save(); ctx.globalAlpha = 0.18; ctx.drawImage(inkMask, 0, 0, ARTBOARD, ARTBOARD); ctx.restore(); }
    for (var b = 0; b < beads.length; b++) { bead(beads[b], beads[b].r); if (beads[b].r > big) big = beads[b].r; }
    ctx.shadowColor = 'transparent';
    $('lnl-pearl-stat').textContent = beads.length + ' hạt · lớn nhất ' + (big * 2).toFixed(1) + ' pt';
  }

  function bead(p, r) {
    if (state.pShadow && state.pKind !== 'flat') {
      ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = r * curK * 0.7; ctx.shadowOffsetY = r * curK * 0.3; ctx.shadowOffsetX = 0;
    }
    if (state.pKind === 'image' && beadImg.complete && beadImg.naturalWidth) {
      ctx.drawImage(beadImg, p.x - r, p.y - r, r * 2, r * 2);
      return;
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    if (state.pKind === 'flat') { ctx.fillStyle = colorAt(p.x / ARTBOARD); ctx.fill(); return; }

    var g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.05, p.x, p.y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#f1efea'); g.addColorStop(0.75, '#bdbab4'); g.addColorStop(1, '#85827c');
    ctx.fillStyle = g;
    ctx.fill();
  }

  function hiIso(L) {
    var key = L.toFixed(2) + '|' + state.tCorner;
    if (hiLines[key]) return hiLines[key];
    var W = ARTBOARD, f = hiF, segs = [], x, y;
    for (y = 0; y < W - 1; y++) for (x = 0; x < W - 1; x++) {
      var a = f[y * W + x] - L, b = f[y * W + x + 1] - L, c = f[(y + 1) * W + x + 1] - L, d = f[(y + 1) * W + x] - L;
      var idx = (a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c > 0 ? 2 : 0) | (d > 0 ? 1 : 0);
      if (idx === 0 || idx === 15) continue;
      var cs = MS[idx];
      for (var q = 0; q < cs.length; q++) {
        var p1 = edgePt(cs[q][0], x, y, a, b, c, d), p2 = edgePt(cs[q][1], x, y, a, b, c, d);
        segs.push([p1[0], p1[1], p2[0], p2[1]]);
      }
    }
    hiLines[key] = chain(segs, hiFinish);
    return hiLines[key];
  }

  function hiFinish(pts, closed) {
    var n = pts.length, w = 5, thr = state.tCorner * Math.PI / 180, turn = new Float32Array(n), isC = new Uint8Array(n), i;
    function P(j) { return pts[closed ? ((j % n) + n) % n : Math.max(0, Math.min(n - 1, j))]; }
    if (n < w * 3) w = Math.max(1, Math.floor(n / 3));
    for (i = 0; i < n; i++) {
      if (!closed && (i < w || i >= n - w)) continue;
      var a = P(i - w), b = pts[i], c = P(i + w);
      var ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
      var lu = Math.sqrt(ux * ux + uy * uy), lv = Math.sqrt(vx * vx + vy * vy);
      if (lu && lv) turn[i] = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (lu * lv))));
    }

    for (i = 0; i < n; i++) {
      if (turn[i] < thr) continue;
      var best = true;
      for (var j = -w; j <= w && best; j++) {
        var k = closed ? (i + j + n) % n : i + j;
        if (k >= 0 && k < n && k !== i && (turn[k] > turn[i] || (turn[k] === turn[i] && k < i))) best = false;
      }
      if (best) isC[i] = 1;
    }

    for (var pass = 0; pass < 2; pass++) {
      var res = [];
      for (i = 0; i < n; i++) {
        if (isC[i] || (!closed && (i === 0 || i === n - 1))) { res.push(pts[i]); continue; }
        var p0 = P(i - 1), p1 = pts[i], p2 = P(i + 1);
        res.push([(p0[0] + 2 * p1[0] + p2[0]) / 4, (p0[1] + 2 * p1[1] + p2[1]) / 4]);
      }
      pts = res;
    }
    var Pp = [], cum = [0], len = 0, corners = [];
    for (i = 0; i < n; i++) Pp.push([pts[i][0] + 0.5, pts[i][1] + 0.5]);
    if (closed) Pp.push(Pp[0]);
    for (i = 1; i < Pp.length; i++) { len += Math.sqrt(Math.pow(Pp[i][0] - Pp[i - 1][0], 2) + Math.pow(Pp[i][1] - Pp[i - 1][1], 2)); cum.push(len); }
    for (i = 0; i < n; i++) if (isC[i]) corners.push(cum[i]);
    return { p: Pp, cum: cum, len: len, closed: closed, corners: corners };
  }

  function fillHi(L, c) {
    var lines = hiIso(L);
    c.beginPath();
    for (var l = 0; l < lines.length; l++) {
      var P = lines[l].p;
      c.moveTo(P[0][0], P[0][1]);
      for (var i = 1; i < P.length; i++) c.lineTo(P[i][0], P[i][1]);
      c.closePath();
    }
    c.fill('evenodd');
  }

  function layRow(c, L, P, color, salt) {
    var lines = hiIso(L), g = P * state.tGrout / 100, rad = (P - g) * state.tRad / 100, keep = 1 - g / P;
    var jit = state.tJitter / 100, h = P / 2;
    for (var l = 0; l < lines.length; l++) {
      var pl = lines[l], cs = pl.corners, spans = [];
      if (!cs.length) spans.push([0, pl.len]);
      else if (pl.closed) for (var s = 0; s < cs.length; s++) spans.push([cs[s], s + 1 < cs.length ? cs[s + 1] : cs[0] + pl.len]);
      else { var prev = 0; for (s = 0; s < cs.length; s++) { spans.push([prev, cs[s]]); prev = cs[s]; } spans.push([prev, pl.len]); }
      for (var sp = 0; sp < spans.length; sp++) {
        var s0 = spans[sp][0], s1 = spans[sp][1], sl = s1 - s0;
        if (sl < P * 0.3) continue;
        var n = Math.max(1, Math.round(sl / P)), cuts = [s0];
        for (var i = 1; i < n; i++) cuts.push(s0 + i * sl / n + (rnd(l * 31 + sp, i, salt) - 0.5) * sl / n * jit * 0.7);
        cuts.push(s1);
        for (i = 0; i < n; i++) {
          var e = Math.min(0.6, (cuts[i + 1] - cuts[i]) / 4);
          var a = at(pl, cuts[i] + e), b = at(pl, cuts[i + 1] - e);
          a.x -= a.tx * e; a.y -= a.ty * e; b.x += b.tx * e; b.y += b.ty * e;
          var q = [[a.x - a.ty * h, a.y + a.tx * h], [b.x - b.ty * h, b.y + b.tx * h], [b.x + b.ty * h, b.y - b.tx * h], [a.x + a.ty * h, a.y - a.tx * h]];
          var cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
          var rot = (rnd(l * 17 + sp, i, salt + 3) - 0.5) * jit * 0.25, co = Math.cos(rot), si = Math.sin(rot);
          for (var k = 0; k < 4; k++) {
            var dx = (q[k][0] - cx) * keep, dy = (q[k][1] - cy) * keep;
            q[k][0] = cx + dx * co - dy * si; q[k][1] = cy + dx * si + dy * co;
          }
          tilePath(q, rad, c);
          c.fillStyle = shade(color, (rnd(l * 7 + sp, i, salt) - 0.5) * 2 * state.tShade / 100);
          c.fill();
        }
      }
    }
  }

  var layers = {};
  function layer(name) {
    var cv = layers[name] || (layers[name] = document.createElement('canvas'));
    if (cv.width !== canvas.width) { cv.width = canvas.width; cv.height = canvas.height; }
    var c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, cv.width, cv.height);
    c.setTransform(curK, 0, 0, curK, 0, 0);
    c.lineJoin = 'round';
    return { cv: cv, c: c };
  }

  function maskWithInk(L, op) {
    L.c.setTransform(1, 0, 0, 1, 0, 0);
    L.c.globalCompositeOperation = op;
    L.c.drawImage(inkMask, 0, 0, L.cv.width, L.cv.height);
    L.c.globalCompositeOperation = 'source-over';
    L.c.setTransform(curK, 0, 0, curK, 0, 0);
  }
  function blit(L) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(L.cv, 0, 0); ctx.restore(); }

  function shade(hex, amt) {
    var c = hexRgb(hex), t = amt < 0 ? 0 : 255, k = Math.abs(amt);
    return 'rgb(' + Math.round(c[0] + (t - c[0]) * k) + ',' + Math.round(c[1] + (t - c[1]) * k) + ',' + Math.round(c[2] + (t - c[2]) * k) + ')';
  }
  function tilePath(pts, r, c) {
    var ctx = c || window.__lnlCtx, n = pts.length;
    ctx.beginPath();
    for (var i = 0; i < n; i++) {
      var a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
      var ux = a[0] - b[0], uy = a[1] - b[1], vx = c[0] - b[0], vy = c[1] - b[1];
      var lu = Math.sqrt(ux * ux + uy * uy), lv = Math.sqrt(vx * vx + vy * vy);
      if (!i) ctx.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);

      var cos = lu && lv ? (ux * vx + uy * vy) / (lu * lv) : 1, th = Math.acos(Math.max(-1, Math.min(1, cos)));
      if (th < 0.05 || th > Math.PI - 0.05) { ctx.lineTo(b[0], b[1]); continue; }

      var rr = Math.min(r, Math.tan(th / 2) * Math.min(lu, lv) / 2);
      ctx.arcTo(b[0], b[1], (b[0] + c[0]) / 2, (b[1] + c[1]) / 2, Math.max(0, rr));
    }
    ctx.closePath();
  }
  function fillIso(L) {
    var lines = isoLines(L);
    ctx.beginPath();
    for (var l = 0; l < lines.length; l++) {
      var P = lines[l].p;
      ctx.moveTo(P[0][0], P[0][1]);
      for (var i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]);
      ctx.closePath();
    }
    ctx.fill('evenodd');
  }

  function tileRow(L, P, color, salt) {
    var lines = isoLines(L), g = P * state.tGrout / 100, rad = (P - g) * state.tRad / 100, keep = 1 - g / P;
    for (var l = 0; l < lines.length; l++) {
      var pl = lines[l];
      if (pl.len < P * 0.5) continue;
      var n = pl.closed ? Math.max(1, Math.round(pl.len / P)) : Math.max(1, Math.round(pl.len / P)), Ls = pl.len / n;
      for (var i = 0; i < n; i++) {
        var a = at(pl, i * Ls), b = at(pl, (i + 1) * Ls - 0.001), h = P / 2;
        var q = [[a.x - a.ty * h, a.y + a.tx * h], [b.x - b.ty * h, b.y + b.tx * h], [b.x + b.ty * h, b.y - b.tx * h], [a.x + a.ty * h, a.y - a.tx * h]];
        var cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
        for (var k = 0; k < 4; k++) { q[k][0] = cx + (q[k][0] - cx) * keep; q[k][1] = cy + (q[k][1] - cy) * keep; }
        tilePath(q, rad);
        ctx.fillStyle = shade(color, (rnd(l, i, salt) - 0.5) * 2 * state.tShade / 100);
        ctx.fill();
      }
    }
  }

  function drawMosaic() {
    if (!hiF) buildPearlField();
    var P = state.tPitch, g = P * state.tGrout / 100, rad = (P - g) * state.tRad / 100, tc = state.tc;
    var band = state.tEdge ? P : 0, rings = Math.round(state.tRings), keepEdge = state.tKeep;
    ctx.fillStyle = tc.grout;
    ctx.fillRect(0, 0, ARTBOARD, ARTBOARD);

    if (state.base) {
      var n = Math.ceil(ARTBOARD / P);
      for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
        var x = i * P + g / 2, y = j * P + g / 2, w = P - g, col = tc.field;
        if (state.tFrame && (i < 2 || j < 2 || i >= n - 2 || j >= n - 2)) col = (i + j) % 2 ? tc.ink : shade(tc.grout, -0.3);
        tilePath([[x, y], [x + w, y], [x + w, y + w], [x, y + w]], rad);
        ctx.fillStyle = shade(col, (rnd(i, j, 21) - 0.5) * 2 * state.tShade / 100);
        ctx.fill();
      }
      ctx.fillStyle = tc.grout;
      fillHi(-(band + rings * P + g / 2), ctx);

      for (var r = 0; r < rings; r++) layRow(ctx, -(band + (r + 0.5) * P), P, tc.field, 61 + r);
    }

    if (state.tEdge) {
      if (ctx._isVectorRecorder) {
        layRow(ctx, -P / 2, P, tc.edge, 31);
      } else {
        var E = layer('edge');
        layRow(E.c, -P / 2, P, tc.edge, 31);
        maskWithInk(E, 'destination-out');
        blit(E);
      }
    }

    if (!state.highlight) return;
    if (ctx._isVectorRecorder) {
      for (var kv = 0; (kv + 0.5) * P < hiMax + P * 0.25; kv++) layRow(ctx, (kv + 0.5) * P, P, tc.ink, 41 + kv);
      return;
    }
    var A = layer('ink');
    for (var k = 0; (k + 0.5) * P < hiMax + P * 0.25; k++) layRow(A.c, (k + 0.5) * P, P, tc.ink, 41 + k);

    var B = layer('fill'), dpx = A.cv.width, cov = A.c.getImageData(0, 0, dpx, dpx).data;
    var q = P * 0.8, qn = Math.ceil(ARTBOARD / q), W = ARTBOARD;
    function covered(ax, ay) {
      var px = Math.min(dpx - 1, Math.max(0, Math.round(ax * curK))), py = Math.min(dpx - 1, Math.max(0, Math.round(ay * curK)));
      return cov[(py * dpx + px) * 4 + 3] > 40;
    }
    function insideAt(ax, ay) {
      var ix = Math.min(W - 1, Math.max(0, Math.round(ax))), iy = Math.min(W - 1, Math.max(0, Math.round(ay)));
      return hiF[iy * W + ix] > 0;
    }
    for (j = 0; j < qn; j++) for (i = 0; i < qn; i++) {
      var cx = (i + 0.5) * q, cy = (j + 0.5) * q, h4 = q * 0.3;
      var pts = [[cx, cy], [cx - h4, cy - h4], [cx + h4, cy - h4], [cx + h4, cy + h4], [cx - h4, cy + h4]], any = false, free = 0;
      for (var t = 0; t < pts.length; t++) {
        if (insideAt(pts[t][0], pts[t][1])) { any = true; if (!covered(pts[t][0], pts[t][1])) free++; }
      }
      if (!any || free < 3) continue;
      var x0 = i * q + g / 2, y0 = j * q + g / 2, wq = q - g;
      tilePath([[x0, y0], [x0 + wq, y0], [x0 + wq, y0 + wq], [x0, y0 + wq]], rad * 0.8, B.c);
      B.c.fillStyle = shade(tc.ink, (rnd(i, j, 51) - 0.5) * 2 * state.tShade / 100);
      B.c.fill();
    }

    B.c.setTransform(1, 0, 0, 1, 0, 0); B.c.drawImage(A.cv, 0, 0); B.c.setTransform(curK, 0, 0, curK, 0, 0);

    if (keepEdge) maskWithInk(B, 'destination-in');
    blit(B);
  }

  window.TypeLabDebug = { isoLines: isoLines, field: field, hiIso: hiIso, buildPearlField: buildPearlField,
    resetHi: function () { hiLines = {}; }, sticker: function () { return lastSticker; } };

  function drawMaze() {
    var n = Math.max(2, Math.round(state.lines)), c = ARTBOARD / n, r = c / 2, H = Math.PI / 2, NB = GRAD_BANDS, b;
    var pins = [], pouts = [];
    for (b = 0; b < NB; b++) { pins.push(new Path2D()); pouts.push(new Path2D()); }
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var x0 = i * c, y0 = j * c, x1 = x0 + c, y1 = y0 + c;
      var inn = effInside(x0 + r, y0 + r);
      if (inn ? !state.highlight : !state.base) continue;
      var bi = Math.min(NB - 1, Math.floor(gradT(x0 + r, y0 + r) * NB));
      var p = inn ? pins[bi] : pouts[bi], flip = rnd(i, j, 5) < 0.5;
      if (state.maze === 'diag') {
        if (flip) { p.moveTo(x0, y0); p.lineTo(x1, y1); } else { p.moveTo(x1, y0); p.lineTo(x0, y1); }
      } else if (flip) {
        p.moveTo(x0 + r, y0); p.arc(x0, y0, r, 0, H);
        p.moveTo(x1 - r, y1); p.arc(x1, y1, r, Math.PI, Math.PI + H);
      } else {
        p.moveTo(x1, y0 + r); p.arc(x1, y0, r, H, Math.PI);
        p.moveTo(x0, y1 - r); p.arc(x0, y1, r, 3 * H, 4 * H);
      }
    }
    ctx.save();
    ctx.shadowBlur = 0; ctx.strokeStyle = BASE_COLOR; ctx.globalAlpha = 0.6;
    for (b = 0; b < NB; b++) { ctx.lineWidth = state.thin * 0.6 * bandF(b, NB); ctx.stroke(pouts[b]); }
    ctx.restore();
    ctx.strokeStyle = hiStyle();
    for (b = 0; b < NB; b++) { ctx.lineWidth = state.thin * bandF(b, NB); ctx.stroke(pins[b]); }
  }

  function tilt() { return state.gradW / 95; }
  function magicWeight(t) {
    if (state.flip) t = 1 - t;

    return state.weight - (state.weight - state.wThin) * (1 - t) * tilt();
  }

  function lineWeight(t) {
    var w = state.weight;
    if (!state.dyn) return w;
    if (state.dynInv) t = 1 - t;
    return w * (0.12 + 0.88 * t);
  }

  function pt(u, v) { return [ARTBOARD / 2 + u * AX.dx + v * AX.nx, ARTBOARD / 2 + u * AX.dy + v * AX.ny]; }

  function runsFor(v) {
    var step = 2, runs = [], cur = null;
    for (var u = -AX.ext; u <= AX.ext; u += step) {
      var inn = inside(u, v);
      if (!cur || cur.inside !== inn) {
        if (cur) cur.end = u;
        cur = { start: u, end: u, inside: inn };
        runs.push(cur);
      }
    }
    cur.end = AX.ext;
    return runs;
  }

  function seg(points, color, width) {
    if (width <= 0) return;
    ctx.beginPath();
    for (var p = 0; p < points.length; p++) {
      var xy = pt(points[p][0], points[p][1]);
      if (p) ctx.lineTo(xy[0], xy[1]); else ctx.moveTo(xy[0], xy[1]);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function drawLine(v, w) {
    var runs = runsFor(v), r, a, b, ramp, L = state.lift;
    var wb = w;
    if (state.base) {
      for (r = 0; r < runs.length; r++) {
        if (!runs[r].inside) seg([[runs[r].start, v], [runs[r].end, v]], BASE_COLOR, wb);
      }
    }
    if (state.highlight) {
      for (r = 0; r < runs.length; r++) {
        if (!runs[r].inside) continue;
        a = runs[r].start; b = runs[r].end;

        var openA = a <= -AX.ext + 0.01, openB = b >= AX.ext - 0.01;
        ramp = Math.min(state.smooth * 5 + Math.abs(L) * 0.12, (b - a) / 2);
        var pts = [];
        if (!openA) pts.push([a, v]);
        pts.push([openA ? a : a + ramp, v + L]);
        pts.push([openB ? b : b - ramp, v + L]);
        if (!openB) pts.push([b, v]);
        seg(pts, state.color, w);
      }
    }
  }

  function drawDots(v, w, gap) {
    var r = Math.min(w, gap * 0.95) / 2, list = [], freq = iconImg ? state.iconFreq / 100 : 0;
    for (var gi = 0; gi < GLYPH_ORDER.length; gi++) if (state.dGlyphs[GLYPH_ORDER[gi]]) list.push(GLYPH_ORDER[gi]);
    for (var u = -AX.ext + gap / 2; u < AX.ext; u += gap) {
      var inn = inside(u, v);
      if (inn ? !state.highlight : !state.base) continue;
      var xy = pt(u, inn ? v + state.lift : v), col = inn ? state.color : BASE_COLOR;
      var iu = Math.round(u), iv = Math.round(v);
      var g = freq && (freq >= 1 || rnd(iu, iv, 6) < freq) ? 'icon' : list.length ? list[Math.floor(rnd(iu, iv, 2) * list.length)] : 'dot';
      if (g === 'dot') {
        ctx.beginPath();
        ctx.arc(xy[0], xy[1], r, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
      } else drawGlyph(g, xy[0], xy[1], r * 2.2, col);
    }
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(function () { queued = false; render(); });
  }

  function numberKey(key, value) {
    var n = parseFloat(value);
    if (isNaN(n)) return;
    var rng = card.querySelector('input[type=range][data-key="' + key + '"]');
    if (rng) n = Math.max(parseFloat(rng.min), Math.min(parseFloat(rng.max), n));
    state[key] = n;
    var inputs = card.querySelectorAll('[data-key="' + key + '"]');
    for (var i = 0; i < inputs.length; i++) {
      if (String(inputs[i].value) !== String(n) && document.activeElement !== inputs[i]) inputs[i].value = n;
    }
    if (key === 'sens') buildMask();
    if (key === 'gradW') updateKnob();
    schedule();
  }

  var ranges = card.querySelectorAll('input[type=range][data-key], input[type=number][data-key]');
  for (var i = 0; i < ranges.length; i++) {
    ranges[i].addEventListener('input', function (e) { numberKey(e.target.getAttribute('data-key'), e.target.value); });
    ranges[i].addEventListener('change', function (e) { numberKey(e.target.getAttribute('data-key'), e.target.value); e.target.value = state[e.target.getAttribute('data-key')]; });
  }

  var checks = card.querySelectorAll('input[type=checkbox][data-key]');
  for (i = 0; i < checks.length; i++) {
    checks[i].addEventListener('change', function (e) {
      var key = e.target.getAttribute('data-key');
      state[key] = e.target.checked;
      if (key === 'invert') { buildOverlay(); buildInk(); }
      schedule();
    });
  }

  var SHARED = ['weight', 'wThin', 'lines', 'lift', 'smooth', 'base', 'highlight', 'invert', 'angle', 'thin', 'gradW'];
  var MODE_DEFAULTS = {
    lines:   { weight: 9, wThin: 1, lines: 30, lift: -30, smooth: 3, base: true, highlight: true, invert: true, angle: 0, gradW: 95 },
    dots:    { weight: 47, lines: 40, lift: 0, smooth: 2, base: false, highlight: true, invert: false, angle: 0 },
    duo:     { lines: 47, base: false, highlight: true, invert: false, angle: 0, gradW: 95 },
    glyph:   { lines: 32, base: true, highlight: true, invert: false },
    contour: { thin: 4, base: true, highlight: true, invert: false },
    maze:    { lines: 32, thin: 7, base: false, highlight: true, invert: false },
    slice:   { base: true, highlight: true, invert: false },
    pearl:   { base: true, highlight: true, invert: false },
    mosaic:  { base: true, highlight: true, invert: false },
    sticker: { angle: 135, gradW: 35, base: true, highlight: true, invert: false }
  };
  var modeMem = {};
  function switchMode(from, to) {
    if (from === to) return;
    var save = {}, k;
    for (k = 0; k < SHARED.length; k++) save[SHARED[k]] = state[SHARED[k]];
    modeMem[from] = save;
    var load = modeMem[to] || MODE_DEFAULTS[to] || {};
    if (load.angle === undefined) state.angle = 0;
    if (load.gradW === undefined) state.gradW = 0;
    var invBefore = state.invert;
    for (k in load) state[k] = load[k];
    syncInputs();
    if (state.invert !== invBefore) { buildOverlay(); buildInk(); }
  }

  function syncInputs() {
    var els = card.querySelectorAll('[data-key]');
    for (var e = 0; e < els.length; e++) {
      var key = els[e].getAttribute('data-key');
      if (!(key in state)) continue;
      if (els[e].type === 'checkbox') els[e].checked = !!state[key];
      else els[e].value = state[key];
    }
    updateKnob();
  }

  var GRAD_MAX = 95, JOY_C = 28, JOY_R = 15;
  function setAngle(a) {
    state.angle = Math.round(((a % 360) + 360) % 360);
    updateKnob(); schedule();
  }
  function setGrad(g) {
    numberKey('gradW', Math.max(0, Math.min(GRAD_MAX, Math.round(g))));
    updateKnob();
  }
  function updateKnob() {
    var puck = $('lnl-joy-puck'), k = $('lnl-knob');
    if (!puck) return;
    var s = state.gradW / GRAD_MAX, th = state.angle * Math.PI / 180;
    var ox = Math.sin(th) * s * JOY_R, oy = Math.cos(th) * s * JOY_R;
    puck.setAttribute('transform', 'translate(' + ox.toFixed(2) + ' ' + oy.toFixed(2) + ')');
    var tilted = state.gradW > 0;
    k.classList.toggle('tilted', tilted);
    $('lnl-angle-flat').hidden = tilted;
    $('lnl-angle-tilt').hidden = !tilted;
    $('lnl-angle-pct').textContent = Math.round(s * 100);
    var inp = $('lnl-angle-val');
    if (document.activeElement !== inp) inp.value = state.angle;
    k.setAttribute('aria-valuetext', tilted ? state.angle + '°, ' + Math.round(s * 100) + '%' : 'Đồng nhất');
  }
  (function joystick() {
    var knob = $('lnl-knob'), inp = $('lnl-angle-val'), ticks = $('lnl-joy-ticks'), dragging = false, NS = 'http://www.w3.org/2000/svg';
    for (var t = 0; t < 24; t++) {
      var a = t * 15 * Math.PI / 180, major = t % 6 === 0, r0 = major ? 21 : 22.6, r1 = 25;
      var ln = document.createElementNS(NS, 'line');
      ln.setAttribute('x1', JOY_C + Math.sin(a) * r0); ln.setAttribute('y1', JOY_C - Math.cos(a) * r0);
      ln.setAttribute('x2', JOY_C + Math.sin(a) * r1); ln.setAttribute('y2', JOY_C - Math.cos(a) * r1);
      if (major) ln.setAttribute('class', 'major');
      ticks.appendChild(ln);
    }
    function fromPointer(e) {
      var r = knob.getBoundingClientRect(), sc = 56 / r.width;
      var ox = (e.clientX - r.left) * sc - JOY_C, oy = (e.clientY - r.top) * sc - JOY_C, d = Math.sqrt(ox * ox + oy * oy);
      if (d < 3) { setGrad(0); return; }
      var ang = Math.atan2(ox, oy) * 180 / Math.PI;
      if (!e.shiftKey) ang = Math.round(ang / 15) * 15;
      state.angle = Math.round(((ang % 360) + 360) % 360);
      setGrad(Math.min(1, d / JOY_R) * GRAD_MAX);
    }
    knob.addEventListener('pointerdown', function (e) {
      dragging = true; knob.classList.add('dragging'); knob.setPointerCapture(e.pointerId); fromPointer(e); e.preventDefault();
    });
    knob.addEventListener('pointermove', function (e) { if (dragging) fromPointer(e); });
    knob.addEventListener('pointerup', function (e) {
      dragging = false; knob.classList.remove('dragging');
      try { knob.releasePointerCapture(e.pointerId); } catch (x) {}
      if (state.gradW > 0 && state.gradW < GRAD_MAX * 0.12) setGrad(0);
    });
    knob.addEventListener('dblclick', function () { setGrad(0); });
    knob.addEventListener('wheel', function (e) {
      e.preventDefault();
      setGrad(state.gradW + (e.deltaY < 0 ? 1 : -1) * (e.shiftKey ? 1 : 5));
    });
    knob.addEventListener('keydown', function (e) {
      var st = e.shiftKey ? 1 : 15;
      if (e.key === 'ArrowLeft') { setAngle(state.angle + st); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { setAngle(state.angle - st); e.preventDefault(); }
      else if (e.key === '+' || e.key === '=' || e.key === 'ArrowUp') { setGrad(state.gradW + 5); e.preventDefault(); }
      else if (e.key === '-' || e.key === 'ArrowDown') { setGrad(state.gradW - 5); e.preventDefault(); }
      else if (e.key === 'Home' || e.key === '0') setGrad(0);
    });
    inp.addEventListener('change', function () { var v = parseFloat(inp.value); setAngle(isNaN(v) ? 0 : v); inp.value = state.angle; });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') inp.blur(); });
  })();

  (function stickerDrag() {
    var grab = null;
    function toArt(e) {
      var r = canvas.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width * ARTBOARD, (e.clientY - r.top) / r.height * ARTBOARD];
    }

    function nearest(e) {
      if (state.mode !== 'sticker' || !lastSticker || !lastSticker.outline.length) return null;
      var p = toArt(e), best = null, bd = 40 * 40;
      lastSticker.outline.forEach(function (ring) {
        ring.forEach(function (q) {
          var d = (q[0] - p[0]) * (q[0] - p[0]) + (q[1] - p[1]) * (q[1] - p[1]);
          if (d < bd) { bd = d; best = q; }
        });
      });
      return best;
    }

    function hover(e) {
      if (grab) return;
      $('lnl-drop').classList.toggle('can-grab', !!nearest(e));
    }
    canvas.addEventListener('pointermove', hover);
    canvas.addEventListener('pointerleave', function () { if (!grab) $('lnl-drop').classList.remove('can-grab'); });
    canvas.addEventListener('pointerdown', function (e) {
      var best = nearest(e);
      if (!best) return;
      grab = best;
      canvas.setPointerCapture(e.pointerId);
      $('lnl-drop').classList.add('grabbing');
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!grab) return;
      var P = toArt(e), dx = grab[0] - P[0], dy = grab[1] - P[1], len = Math.sqrt(dx * dx + dy * dy);
      if (len < 2) return;
      var nx = dx / len, ny = dy / len, s = -Infinity, mn = Infinity, cx = 0, cy = 0, cn = 0;
      lastSticker.outline.forEach(function (ring) {
        ring.forEach(function (q) { var v = q[0] * nx + q[1] * ny; if (v > s) s = v; if (v < mn) mn = v; cx += q[0]; cy += q[1]; cn++; });
      });
      var outward = dx * (grab[0] - cx / cn) + dy * (grab[1] - cy / cn) < 0;

      var c = Sticker.foldFor(grab[0] * nx + grab[1] * ny, P[0] * nx + P[1] * ny, state.skCurl * (lastSticker.scale || 1));

      var amount = (c <= mn || outward) ? 0 : Math.max(0, Math.min(0.95, (s - c) / ((s - mn) * 0.6 || 1)));
      state.angle = Math.round(((Math.atan2(nx, ny) * 180 / Math.PI) % 360 + 360) % 360);
      setGrad(amount * 100);
    });
    function release(e) {
      if (!grab) return;
      grab = null;
      $('lnl-drop').classList.remove('grabbing');
      try { canvas.releasePointerCapture(e.pointerId); } catch (x) {}
      hover(e);
    }
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  })();

  function segmented(groupId, key) {
    var group = $(groupId), btns = group.querySelectorAll('button');
    group.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('button') : e.target;
      if (!btn || !btn.getAttribute('data-v')) return;
      for (var b = 0; b < btns.length; b++) {
        var on = btns[b] === btn;
        btns[b].classList.toggle('on', on);
        btns[b].setAttribute('aria-checked', on ? 'true' : 'false');
      }
      if (key === 'mode') switchMode(state.mode, btn.getAttribute('data-v'));
      state[key] = btn.getAttribute('data-v');
      if (key === 'mode' || key === 'gStyle' || key === 'pKind' || key === 'src' || key === 'skHolo') applyModeRows();
      if (key === 'src') { buildMask(); }
      schedule();
    });
  }

  function applyModeRows() {
    var srcEls = card.querySelectorAll('[data-srcs]');
    for (var q = 0; q < srcEls.length; q++) srcEls[q].classList.toggle('lnl-off', srcEls[q].getAttribute('data-srcs') !== state.src);
    var rows = card.querySelectorAll('[data-modes]');
    for (var r = 0; r < rows.length; r++) {
      var modes = ' ' + rows[r].getAttribute('data-modes') + ' ';
      var gs = rows[r].getAttribute('data-gstyles');
      var pk = rows[r].getAttribute('data-pkinds');
      var off = modes.indexOf(' ' + state.mode + ' ') < 0 ||
        (rows[r].hasAttribute('data-skholo') && state.skHolo === 'off') ||
        (state.mode === 'glyph' && gs && (' ' + gs + ' ').indexOf(' ' + state.gStyle + ' ') < 0) ||
        (state.mode === 'pearl' && pk && (' ' + pk + ' ').indexOf(' ' + state.pKind + ' ') < 0);
      rows[r].classList.toggle('lnl-off', off);
    }
    $('lnl-lines-label').textContent = /^(glyph|maze)$/.test(state.mode) ? 'Số ô' : 'Số đường';
    $('lnl-weight-label').textContent = state.mode === 'lines' ? 'Nét đậm' : 'Độ dày';
    $('lnl-grad-label').textContent = state.mode === 'sticker' ? 'Mức bóc' : 'Chuyển dày';
    $('lnl-drop').classList.toggle('sticker', state.mode === 'sticker');
    if (glyphBtns) syncGlyphChips();
  }
  segmented('lnl-mode', 'mode');
  segmented('lnl-dir', 'dir');
  segmented('lnl-maze', 'maze');
  segmented('lnl-gstyle', 'gStyle');
  segmented('lnl-pkind', 'pKind');
  segmented('lnl-playout', 'pLayout');
  segmented('lnl-skholo', 'skHolo');
  segmented('lnl-skstyle', 'skHoloStyle');
  card.querySelector('[data-holo-shuffle]').addEventListener('click', function () {
    state.skHoloSeed = 1 + Math.floor(Math.random() * 99999);
    schedule();
  });

  var beadFile = $('lnl-bead-file'), beadRow = $('lnl-bead-row');
  function readBead(file) {
    if (!file || !/^image\/(png|svg\+xml)$/.test(file.type)) { notice('Lỗi: file hạt cần là SVG hoặc PNG', 'error'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      beadImg.src = reader.result;
      $('lnl-bead-thumb').src = reader.result;
      $('lnl-bead-sub').textContent = file.name;
      notice('Đã nạp hạt ' + file.name);
    };
    reader.readAsDataURL(file);
  }
  $('lnl-bead-well').addEventListener('click', function () { beadFile.click(); });
  $('lnl-bead-pick').addEventListener('click', function () { beadFile.click(); });
  beadFile.addEventListener('change', function () { readBead(beadFile.files[0]); beadFile.value = ''; });
  beadRow.addEventListener('dragover', function (e) { e.preventDefault(); beadRow.classList.add('drag'); });
  beadRow.addEventListener('dragleave', function () { beadRow.classList.remove('drag'); });
  beadRow.addEventListener('drop', function (e) { e.preventDefault(); beadRow.classList.remove('drag'); readBead(e.dataTransfer.files[0]); });

  segmented('lnl-src', 'src');
  var textIn = $('lnl-text'), textTimer = null, typeNote = $('lnl-type-note');
  function updateTypeNote() {
    var n = state.text.length;
    typeNote.textContent = state.sync
      ? 'Theo Illustrator: lấy font + chữ của text frame đang chọn (ký tự đầu + 120 ký tự)'
      : n > PREVIEW_CHARS
        ? 'Xem trước ' + PREVIEW_CHARS + '/' + n.toLocaleString('vi') + ' ký tự'
        : 'Xem trước tối đa ' + PREVIEW_CHARS + ' ký tự';
  }
  function sourceChanged() { buildMask(); schedule(); }
  textIn.addEventListener('input', function () {
    clearTimeout(textTimer);
    textTimer = setTimeout(function () { state.text = textIn.value.trim(); updateTypeNote(); sourceChanged(); }, 150);
  });

  var syncBtn = $('lnl-sync');
  // Reading the selected text frame into "Gõ chữ" requires a dedicated text-sync engine.
  var canSync = !!(window.Bridge && window.Bridge.available && window.Bridge.typeLabTextSync);
  syncBtn.hidden = !canSync;
  syncBtn.addEventListener('click', function () {
    if (!canSync) return;
    state.sync = !state.sync;
    syncBtn.setAttribute('aria-pressed', state.sync ? 'true' : 'false');
    textIn.disabled = state.sync;
    updateTypeNote();
    notice(state.sync ? 'Đã bật Theo Illustrator' : 'Đã tắt Theo Illustrator');
  });

  var FONT_CACHE = 'scctlm.typeLab.fonts', FONT_RECENT = 'scctlm.typeLab.recentFonts', ROW = 26;
  var FALLBACK_FONTS = [
    ['Segoe UI', 'Bold'], ['Segoe UI', 'Black'], ['Arial', 'Regular'], ['Arial', 'Bold'], ['Arial Black', 'Regular'],
    ['Georgia', 'Bold'], ['Georgia', 'Bold Italic'], ['Times New Roman', 'Bold'], ['Segoe Script', 'Bold'],
    ['Consolas', 'Bold'], ['Impact', 'Regular'], ['Trebuchet MS', 'Bold']
  ];
  var allFonts = FALLBACK_FONTS.map(function (f) { return { family: f[0], style: f[1] }; });
  try { var cached = JSON.parse(localStorage.getItem(FONT_CACHE) || 'null'); if (cached && cached.length) allFonts = cached; } catch (e) {}
  var recent = [];
  try { recent = JSON.parse(localStorage.getItem(FONT_RECENT) || '[]'); } catch (e) {}

  var fontBtn = $('lnl-font-btn'), fontPop = $('lnl-font-pop'), fontList = $('lnl-font-list'), fontSpacer = $('lnl-font-spacer');
  var fontSearch = $('lnl-font-search'), rows = [], rowEls = {};

  function fontKey(f) { return f.family + '|' + f.style; }
  function buildRows() {
    var q = fontSearch.value.trim().toLowerCase(), i;
    rows = [];
    if (!q && recent.length) {
      rows.push({ head: 'Gần đây' });
      for (i = 0; i < recent.length; i++) rows.push({ font: recent[i] });
      rows.push({ head: 'Tất cả' });
    }
    for (i = 0; i < allFonts.length; i++) {
      var f = allFonts[i];
      if (!q || (f.family + ' ' + f.style).toLowerCase().indexOf(q) >= 0) rows.push({ font: f });
    }
    fontSpacer.style.height = rows.length * ROW + 'px';
    $('lnl-font-count').textContent = allFonts.length.toLocaleString('vi') + ' font' + (q ? ' · khớp ' + rows.length : '');
    for (var k in rowEls) { rowEls[k].remove(); }
    rowEls = {};
    drawRows();
  }

  function drawRows() {
    var top = fontList.scrollTop, first = Math.max(0, Math.floor(top / ROW) - 5), last = Math.min(rows.length, Math.ceil((top + fontList.clientHeight) / ROW) + 5);
    var keep = {}, i;
    for (i = first; i < last; i++) {
      keep[i] = 1;
      if (rowEls[i]) continue;
      var r = rows[i], el = document.createElement('div');
      el.style.top = i * ROW + 'px';
      if (r.head) { el.className = 'lnl-font-head'; el.textContent = r.head; }
      else {
        var on = r.font.family === state.fontFamily && r.font.style === state.fontStyle;
        el.className = 'lnl-font-row' + (on ? ' on' : '');
        el.setAttribute('role', 'option');
        el.style.fontFamily = '"' + r.font.family + '", sans-serif';
        el.style.fontWeight = styleWeight(r.font.style);
        el.style.fontStyle = styleItalic(r.font.style) ? 'italic' : 'normal';
        el.textContent = r.font.family;
        var sm = document.createElement('small'); sm.textContent = r.font.style; el.appendChild(sm);
        el.setAttribute('data-i', i);
      }
      fontList.appendChild(el);
      rowEls[i] = el;
    }
    for (var k in rowEls) if (!keep[k]) { rowEls[k].remove(); delete rowEls[k]; }
  }
  function pickFont(f) {
    state.fontFamily = f.family; state.fontStyle = f.style;
    $('lnl-font-name').textContent = f.family; $('lnl-font-style').textContent = f.style;
    $('lnl-font-name').style.fontFamily = '"' + f.family + '", sans-serif';
    recent = [f].concat(recent.filter(function (x) { return fontKey(x) !== fontKey(f); })).slice(0, 6);
    try { localStorage.setItem(FONT_RECENT, JSON.stringify(recent)); } catch (e) {}
    closeFonts();
    sourceChanged();
  }
  function openFonts() {
    fontPop.removeAttribute('hidden'); fontBtn.setAttribute('aria-expanded', 'true');
    fontSearch.value = ''; buildRows(); fontSearch.focus();
  }
  function closeFonts() { fontPop.setAttribute('hidden', ''); fontBtn.setAttribute('aria-expanded', 'false'); }
  fontBtn.addEventListener('click', function () { if (fontPop.hasAttribute('hidden')) openFonts(); else closeFonts(); });
  fontList.addEventListener('scroll', drawRows);
  fontSearch.addEventListener('input', function () { fontList.scrollTop = 0; buildRows(); });
  fontList.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('.lnl-font-row') : null;
    if (el) pickFont(rows[+el.getAttribute('data-i')].font);
  });
  document.addEventListener('mousedown', function (e) {
    if (!fontPop.hasAttribute('hidden') && !e.target.closest('.lnl-font-wrap')) closeFonts();
  });
  fontSearch.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeFonts();
    if (e.key === 'Enter') { for (var i = 0; i < rows.length; i++) if (rows[i].font) { pickFont(rows[i].font); break; } }
  });

  $('lnl-font-load').addEventListener('click', function () {
    if (!window.queryLocalFonts) { notice('Panel này chưa đọc được danh sách font máy · chọn font trong danh sách có sẵn', 'warning'); return; }
    var btn = this; btn.disabled = true; btn.textContent = 'Đang đọc…';
    window.queryLocalFonts().then(function (list) {
      var seen = {}, out = [];
      for (var i = 0; i < list.length; i++) {
        var f = { family: list[i].family, style: list[i].style }, k = fontKey(f);
        if (!seen[k]) { seen[k] = 1; out.push(f); }
      }
      out.sort(function (a, b) { return a.family.localeCompare(b.family) || a.style.localeCompare(b.style); });
      allFonts = out;
      try { localStorage.setItem(FONT_CACHE, JSON.stringify(out)); } catch (e) {}
      buildRows();
      notice('Đã đọc ' + out.length.toLocaleString('vi') + ' kiểu chữ trong máy');
    }, function () { notice('Lỗi: chưa được cấp quyền đọc font', 'error'); })
      .then(function () { btn.disabled = false; btn.textContent = 'Đọc lại'; });
  });
  updateTypeNote();
  window.TypeLabDebug.setFonts = function (a) { allFonts = a; buildRows(); };

  var tcInputs = card.querySelectorAll('[data-tc]'), presetBox = $('lnl-presets');
  function syncTileInputs() {
    for (var t = 0; t < tcInputs.length; t++) tcInputs[t].value = state.tc[tcInputs[t].getAttribute('data-tc')].toLowerCase();
    var btns = presetBox.querySelectorAll('.lnl-preset');
    for (var b = 0; b < btns.length; b++) {
      var p = TILE_PRESETS[b], on = p.ink === state.tc.ink && p.edge === state.tc.edge && p.field === state.tc.field && p.grout === state.tc.grout;
      btns[b].classList.toggle('on', on);
    }
  }
  for (i = 0; i < tcInputs.length; i++) {
    tcInputs[i].addEventListener('input', function (e) {
      state.tc[e.target.getAttribute('data-tc')] = e.target.value.toUpperCase();
      syncTileInputs(); schedule();
    });
  }
  TILE_PRESETS.forEach(function (p) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'lnl-preset'; b.title = 'Chữ · Viền · Nền · Mạch';
    b.innerHTML = '<span class="lnl-preset-dots"><i style="background:' + p.ink + '"></i><i style="background:' + p.field + '"></i><i style="background:' + p.edge + '"></i></span>' + p.name;
    b.addEventListener('click', function () {
      state.tc = { ink: p.ink, edge: p.edge, field: p.field, grout: p.grout };
      syncTileInputs(); schedule();
    });
    presetBox.appendChild(b);
  });
  syncTileInputs();

  var glyphBtns = card.querySelectorAll('.lnl-glyph');
  function glyphSet() { return state.mode === 'dots' ? state.dGlyphs : state.glyphs; }
  function syncGlyphChips() {
    var set = glyphSet();
    for (var b = 0; b < glyphBtns.length; b++) {
      var on = !!set[glyphBtns[b].getAttribute('data-g')];
      glyphBtns[b].classList.toggle('on', on);
      glyphBtns[b].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  for (i = 0; i < glyphBtns.length; i++) {
    glyphBtns[i].addEventListener('click', function (e) {
      var set = glyphSet(), g = e.currentTarget.getAttribute('data-g');
      set[g] = !set[g];
      syncGlyphChips();
      schedule();
    });
  }

  var ICON_KEY = 'scctlm.lineLab.icon';
  var iconFile = $('lnl-icon-file'), iconThumb = $('lnl-icon-thumb'), iconRow = $('lnl-icon-row');
  var iconSub = $('lnl-icon-sub'), iconRemove = $('lnl-icon-remove'), iconFreqRow = $('lnl-icon-freq');

  function setIcon(dataUrl, name, quiet) {
    var img = new Image();
    img.onload = function () {
      iconImg = img; iconTint = {};
      iconThumb.src = dataUrl; iconThumb.removeAttribute('hidden');
      iconRow.querySelector('.lnl-icon-plus').style.display = 'none';
      iconRow.classList.add('has-icon');
      iconSub.textContent = name || 'Icon đã lưu';
      iconRemove.removeAttribute('hidden');
      iconFreqRow.removeAttribute('hidden');
      $('lnl-icon-pick').textContent = 'Đổi';
      try { localStorage.setItem(ICON_KEY, JSON.stringify({ src: dataUrl, name: name })); } catch (e) {   }
      schedule();
      if (!quiet) notice('Đã nạp icon ' + (name || ''));
    };
    img.onerror = function () { notice('Lỗi: không đọc được icon', 'error'); };
    img.src = dataUrl;
  }
  function clearIcon() {
    iconImg = null; iconTint = {};
    iconThumb.setAttribute('hidden', ''); iconThumb.removeAttribute('src');
    iconRow.querySelector('.lnl-icon-plus').style.display = '';
    iconRow.classList.remove('has-icon');
    iconSub.textContent = 'Thả logo của bạn vào đây';
    iconRemove.setAttribute('hidden', '');
    iconFreqRow.setAttribute('hidden', '');
    $('lnl-icon-pick').textContent = 'Chọn';
    try { localStorage.removeItem(ICON_KEY); } catch (e) {}
    schedule();
  }
  function readIcon(file) {
    if (!file || !/^image\/(png|svg\+xml)$/.test(file.type)) { notice('Lỗi: icon cần là PNG hoặc SVG', 'error'); return; }
    var reader = new FileReader();
    reader.onload = function () { setIcon(reader.result, file.name); };
    reader.readAsDataURL(file);
  }
  $('lnl-icon-well').addEventListener('click', function () { iconFile.click(); });
  $('lnl-icon-pick').addEventListener('click', function () { iconFile.click(); });
  iconRemove.addEventListener('click', clearIcon);
  iconFile.addEventListener('change', function () { readIcon(iconFile.files[0]); iconFile.value = ''; });
  iconRow.addEventListener('dragover', function (e) { e.preventDefault(); iconRow.classList.add('drag'); });
  iconRow.addEventListener('dragleave', function () { iconRow.classList.remove('drag'); });
  iconRow.addEventListener('drop', function (e) {
    e.preventDefault(); iconRow.classList.remove('drag');
    readIcon(e.dataTransfer.files[0]);
  });
  try {
    var saved = JSON.parse(localStorage.getItem(ICON_KEY) || 'null');
    if (saved && saved.src) setIcon(saved.src, saved.name, true);
  } catch (e) {}

  var EMOJIS = [
    ['Tim', 'M12 21s-7.5-4.6-9.6-9.2C.8 8.2 3 4.5 6.6 4.5c2.2 0 3.9 1.3 5.4 3.2 1.5-1.9 3.2-3.2 5.4-3.2 3.6 0 5.8 3.7 4.2 7.3C19.5 16.4 12 21 12 21z'],
    ['Sao', 'M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.6l-6 3.3 1.3-6.7-5-4.7 6.8-.8z'],
    ['Lấp lánh', 'M12 1.5c.9 5.4 3.1 7.6 8.5 8.5-5.4.9-7.6 3.1-8.5 8.5-.9-5.4-3.1-7.6-8.5-8.5 5.4-.9 7.6-3.1 8.5-8.5zM19.5 15c.4 2.3 1.2 3.1 3.5 3.5-2.3.4-3.1 1.2-3.5 3.5-.4-2.3-1.2-3.1-3.5-3.5 2.3-.4 3.1-1.2 3.5-3.5z'],
    ['Mặt cười', 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM8.5 7.8a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2zm7 0a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2zM6.8 13.5h10.4c-.6 2.9-2.9 4.8-5.2 4.8s-4.6-1.9-5.2-4.8z'],
    ['Sét', 'M13.5 1.5L4 13.5h6.5L9 22.5l10-12.5h-6.6z'],
    ['Hoa', 'M12 2.2c1.7 0 3 1.4 3 3.1 0 .3 0 .6-.1.9.3-.1.6-.1.9-.1 1.7 0 3.1 1.3 3.1 3s-1.2 2.7-2.6 3c1.4.3 2.6 1.4 2.6 3s-1.4 3-3.1 3c-.3 0-.6 0-.9-.1.1.3.1.6.1.9 0 1.7-1.3 3.1-3 3.1s-3-1.4-3-3.1c0-.3 0-.6.1-.9-.3.1-.6.1-.9.1-1.7 0-3.1-1.3-3.1-3s1.2-2.7 2.6-3C4.2 11.8 3 10.7 3 9.1s1.4-3 3.1-3c.3 0 .6 0 .9.1C6.9 5.9 6.9 5.6 6.9 5.3 9 3.6 10.3 2.2 12 2.2zM12 9.5a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z'],
    ['Nốt nhạc', 'M20 2v13.2a3.3 3.3 0 1 1-2-3V6.6L10 8.3v9.4a3.3 3.3 0 1 1-2-3V4.6z'],
    ['Lửa', 'M12 22c-4.4 0-7.5-3-7.5-7.1 0-3.4 2.1-5.7 4-7.6.4 1.6 1.3 2.8 2.6 3.4-.4-3.6 1.1-6.6 3.9-9.2.2 3.1 1.6 4.9 3 6.6 1.3 1.6 2.5 3.3 2.5 6.3C20.5 19 16.7 22 12 22z'],
    ['Trăng', 'M14.5 2.5A9.5 9.5 0 1 0 21.5 17 7.8 7.8 0 0 1 14.5 2.5z'],
    ['Vương miện', 'M2.5 7l5 4.5L12 4l4.5 7.5 5-4.5-2 12h-15zM4.5 20.5h15V22h-15z'],
    ['Kim cương', 'M6.5 3h11l4 5.5L12 21.5 2.5 8.5zM8 4.5L5.4 8h4zM16 4.5L14.6 8h4zM11 4.5l-1.2 3.5h4.4L13 4.5z'],
    ['Cỏ 4 lá', 'M12 11.2c-1.9-1.9-5.6-2.3-6.2-5S8.1 1.6 10.2 3c1.2.8 1.8 2.3 1.8 3.4 0-1.1.6-2.6 1.8-3.4 2.1-1.4 5 .5 4.4 3.2s-4.3 3.1-6.2 5zm.8.8c1.9-1.9 2.3-5.6 5-6.2s4.6 2.3 3.2 4.4c-.8 1.2-2.3 1.8-3.4 1.8 1.1 0 2.6.6 3.4 1.8 1.4 2.1-.5 5-3.2 4.4s-3.1-4.3-5-6.2zm-1.6 0c-1.9 1.9-2.3 5.6-5 6.2S1.6 15.9 3 13.8c.8-1.2 2.3-1.8 3.4-1.8-1.1 0-2.6-.6-3.4-1.8C1.6 8.1 3.5 5.2 6.2 5.8s3.1 4.3 5 6.2zM12 12.8c1.9 1.9 5.6 2.3 6.2 5s-2.3 4.6-4.4 3.2c-1.2-.8-1.8-2.3-1.8-3.4 0 1.1-.6 2.6-1.8 3.4-2.1 1.4-5-.5-4.4-3.2s4.3-3.1 6.2-5z']
  ];
  var emojiBox = $('lnl-emojis');
  EMOJIS.forEach(function (e) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'lnl-emoji'; b.title = e[0] + ' · dùng làm icon';
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="' + e[1] + '"/></svg>';
    b.addEventListener('click', function () {
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96"><path fill="#000" fill-rule="evenodd" d="' + e[1] + '"/></svg>';
      setIcon('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), 'Emoji ' + e[0]);
    });
    emojiBox.appendChild(b);
  });

  if (!iconImg) {
    var hasSaved = false;
    try { hasSaved = !!localStorage.getItem(ICON_KEY); } catch (e) {}
    if (!hasSaved) {
      var heart = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96"><path fill="#000" fill-rule="evenodd" d="' + EMOJIS[0][1] + '"/></svg>';
      setIcon('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(heart), 'Emoji Tim', true);
    }
  }

  $('lnl-shuffle').addEventListener('click', function () {
    state.seed = Math.floor(Math.random() * 100000);
    schedule();
  });

  var colorBtn = $('lnl-color-btn'), colorNative = $('lnl-color-native'), hex = $('lnl-hex');
  var swatches = $('lnl-swatches').querySelectorAll('.lnl-swatch');

  function setColor(c) {
    if (!/^#[0-9a-fA-F]{6}$/.test(c)) return false;
    c = c.toUpperCase();
    state.color = c;
    hex.value = c;
    colorNative.value = c.toLowerCase();
    colorBtn.style.background = c;
    var r = parseInt(c.substr(1, 2), 16), g = parseInt(c.substr(3, 2), 16), b = parseInt(c.substr(5, 2), 16);
    colorBtn.style.color = (0.299 * r + 0.587 * g + 0.114 * b) > 160 ? '#1b1b1b' : '#ffffff';
    for (var s = 0; s < swatches.length; s++) swatches[s].classList.toggle('active', swatches[s].getAttribute('data-color').toUpperCase() === c);
    updateGrad(); iconTint = {};
    schedule();
    return true;
  }

  colorBtn.addEventListener('click', function () { colorNative.click(); });
  colorNative.addEventListener('input', function () { setColor(colorNative.value); });
  hex.addEventListener('change', function () {
    var v = hex.value.trim();
    if (v.charAt(0) !== '#') v = '#' + v;
    if (!setColor(v)) { hex.value = state.color; notice('Lỗi: mã HEX không hợp lệ', 'error'); }
  });
  for (i = 0; i < swatches.length; i++) {
    swatches[i].addEventListener('click', function (e) { setColor(e.currentTarget.getAttribute('data-color')); });
  }
  $('lnl-eyedropper').addEventListener('click', function () {
    if (window.EyeDropper) {
      new window.EyeDropper().open().then(function (r) { setColor(r.sRGBHex); }, function () {});
    } else {
      notice('Panel này chưa hỗ trợ hút màu · chọn màu ở ô màu', 'warning');
    }
  });

  var expand = $('lnl-expand'), more = $('lnl-more');
  expand.addEventListener('click', function () {
    var open = more.hasAttribute('hidden');
    if (open) more.removeAttribute('hidden'); else more.setAttribute('hidden', '');
    expand.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  var fileInput = $('lnl-file'), drop = $('lnl-drop');
  $('lnl-upload-btn').addEventListener('click', function () { fileInput.click(); });
  fileInput.addEventListener('change', function () { if (fileInput.files[0]) loadFile(fileInput.files[0]); fileInput.value = ''; });
  drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('drag'); });
  drop.addEventListener('dragleave', function () { drop.classList.remove('drag'); });
  drop.addEventListener('drop', function (e) {
    e.preventDefault(); drop.classList.remove('drag');
    if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
  });

  function loadFile(file) {
    if (!/^image\//.test(file.type)) { notice('Lỗi: chỉ nhận PNG, JPG hoặc SVG', 'error'); return; }
    var reader = new FileReader(), my = ++srcReq;
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        if (my !== srcReq) return;
        manualSrc = true;
        srcImage = img;
        $('lnl-src-note').textContent = 'Đang dùng: ' + file.name;
        var sb = $('lnl-samples').querySelectorAll('.lnl-sample');
        for (var q = 0; q < sb.length; q++) { sb[q].classList.remove('on'); sb[q].setAttribute('aria-checked', 'false'); }
        if (state.src !== 'sel') {
          switchingToManual = true;
          $('lnl-src').querySelector('[data-v="sel"]').click();
          switchingToManual = false;
        }
        buildMask();
        schedule();
        notice('Đã tải ' + file.name);
      };
      img.onerror = function () { notice('Lỗi: không đọc được ảnh', 'error'); };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  var SAVE_DIR_KEY = 'scctlm.typelab.saveDir';
  function cepApi() {
    try { var c = window.cep || (window.parent && window.parent.cep); return c && c.fs && c.fs.showSaveDialogEx ? c : null; } catch (e) { return null; }
  }
  function saveOut(name, ext, data, isBase64, mime) {
    var c = cepApi();
    if (c) {
      var dir = ''; try { dir = localStorage.getItem(SAVE_DIR_KEY) || ''; } catch (e) {   }
      var res = c.fs.showSaveDialogEx('Lưu ' + ext.toUpperCase(), dir, [ext], name);
      var path = res && !res.err ? res.data : '';
      if (!path) return false;
      if (!new RegExp('\\.' + ext + '$', 'i').test(path)) path += '.' + ext;
      var w = c.fs.writeFile(path, data, isBase64 ? c.encoding.Base64 : c.encoding.UTF8);
      if (w && w.err) throw new Error('không ghi được file (mã ' + w.err + ')');
      try { localStorage.setItem(SAVE_DIR_KEY, path.replace(/[\\\/][^\\\/]*$/, '')); } catch (e) {   }
      notice('Đã lưu ' + path.split(/[\\\/]/).pop());
      return true;
    }
    var url = isBase64 ? 'data:' + mime + ';base64,' + data : URL.createObjectURL(new Blob([data], { type: mime }));
    var link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    try { link.click(); } finally {
      document.body.removeChild(link);
      if (!isBase64) setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }
    notice('Đã yêu cầu tải ' + name);
    return true;
  }

  function buildVectorJob() {
    var V = window.TypeLabVector;
    if (!V) throw new Error('Thiếu bộ xuất vector.');
    var m = state.mode;
    if (m === 'sticker') {
      lastSticker = Sticker.build(stickerOptions(true));
      if (!lastSticker || !lastSticker.layers.length) throw new Error('Chưa có hình nguồn.');
      return V.fromSticker(lastSticker.layers, ARTBOARD);
    }
    var opts = {};
    if (m === 'slice') {
      opts.inkPolygons = V.traceMaskPolygons(function (x, y) { return effInside(x, y); }, ARTBOARD, 8);
      opts.inkColor = state.color;
    }
    var rec = V.createRecorder(ARTBOARD, opts);
    rec._isVectorRecorder = true;
    var savedCtx = ctx, savedK = curK, savedWinCtx = window.__lnlCtx, savedPath2D = window.Path2D;
    ctx = rec;
    window.__lnlCtx = rec;
    window.Path2D = V.Path2D;
    curK = 1;
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      setAxes();
      if (m === 'glyph') drawGlyphGrid();
      else if (m === 'contour') drawContours();
      else if (m === 'maze') drawMaze();
      else if (m === 'slice') drawSlice();
      else if (m === 'pearl') drawPearls();
      else if (m === 'mosaic') drawMosaic();
      else {
        var gap = ARTBOARD / Math.max(1, Math.round(state.lines));
        var count = Math.max(1, Math.ceil(2 * AX.ext / gap));
        for (var ii = 0; ii < count; ii++) {
          var v = -AX.ext + (ii + 0.5) * gap;
          var t = Math.max(0, Math.min(1, (v + AX.ext) / (2 * AX.ext)));
          var w = m === 'lines' ? magicWeight(t) : lineWeight(t);
          if (m === 'dots') drawDots(v, w * (1 - state.gradW / 100 * (1 - t)), gap);
          else if (m === 'duo') drawDuo(v, t);
          else drawLine(v, w);
        }
      }
    } finally {
      ctx = savedCtx;
      window.__lnlCtx = savedWinCtx;
      window.Path2D = savedPath2D;
      curK = savedK;
    }
    return rec.result(m);
  }

  var insertBtn = $('lnl-insert');
  if (insertBtn) {
    insertBtn.addEventListener('click', function () {
      var B = window.Bridge;
      if (!B || !B.available || !B.typeLabInsert) {
        notice('Chưa kết nối Illustrator để chèn vector.', 'error');
        return;
      }
      insertBtn.disabled = true;
      try {
        var job = buildVectorJob();
        if (!job.shapes || !job.shapes.length) {
          insertBtn.disabled = false;
          notice('Không có hình vector nào để chèn.', 'error');
          return;
        }
        B.typeLabInsert(job).then(function (r) {
          insertBtn.disabled = false;
          if (r && r.ok) notice('Đã chèn ' + r.count + ' đường vector vào artboard.');
          else notice('Không thể chèn vector: ' + ((r && r.error) || 'lỗi không rõ'), 'error');
        }, function (err) {
          insertBtn.disabled = false;
          notice('Không thể chèn vector: ' + (err && err.message || err), 'error');
        });
      } catch (err) {
        insertBtn.disabled = false;
        notice('Không thể xuất vector: ' + (err && err.message || err), 'error');
      }
    });
  }

  var apply = $('lnl-apply');
  apply.addEventListener('click', function () {
    try {
      render();
      var image = canvas.toDataURL('image/png');
      if (image === 'data:,') throw new Error('Khung xem trước chưa sẵn sàng.');
      saveOut('line-lab-' + state.mode + '.png', 'png', image.substring(image.indexOf(',') + 1), true, 'image/png');
    } catch (err) {
      notice('Không thể lưu PNG: ' + err.message, 'error');
    }
  });

  $('lnl-svg').addEventListener('click', function () {
    try {
      lastSticker = Sticker.build(stickerOptions(true));
      if (!lastSticker || !lastSticker.layers.length) throw new Error('chưa có hình nguồn.');
      saveOut('type-lab-sticker.svg', 'svg', Sticker.toSvg(lastSticker.layers, ARTBOARD), false, 'image/svg+xml');
    } catch (err) {
      notice('Không thể lưu SVG: ' + err.message, 'error');
    }
  });

  function notice(text, kind) {
    if (window.Notice) window.Notice.show(text, { kind: kind || 'info', duration: kind === 'error' ? 0 : 3000 });
  }

  window.addEventListener('resize', schedule);

  document.addEventListener('tab-changed', function () { var c = document.getElementById('line-lab'); if (c && c.offsetParent !== null) schedule(); });

  var advEls = card.querySelectorAll('[data-adv]'), moreBox = $('lnl-more');
  for (i = 0; i < advEls.length; i++) moreBox.appendChild(advEls[i]);

  var minis = card.querySelectorAll('[data-shuffle]');
  for (i = 0; i < minis.length; i++) minis[i].addEventListener('click', function () { $('lnl-shuffle').click(); });

  var first = MODE_DEFAULTS[state.mode];
  for (var fk in first) state[fk] = first[fk];
  syncInputs();
  syncTileInputs();
  setColor(state.color);
  applyModeRows();
  buildMask();
  render();

  var sampleBtns = $('lnl-samples').querySelectorAll('.lnl-sample'), lastSample = sampleBtns[0];
  function loadSample(btn, note) {
    lastSample = btn;
    for (var b = 0; b < sampleBtns.length; b++) {
      var on = sampleBtns[b] === btn;
      sampleBtns[b].classList.toggle('on', on);
      sampleBtns[b].setAttribute('aria-checked', on ? 'true' : 'false');
    }
    var img = new Image(), my = ++srcReq;
    img.onload = function () {
      if (my !== srcReq) return;
      srcImage = img;
      $('lnl-src-note').textContent = note || ('Đang dùng: mẫu ' + btn.getAttribute('data-name') + ' · tải logo PNG / SVG để thay');
      buildMask(); schedule();
    };
    img.src = btn.getAttribute('data-src');
  }
  for (i = 0; i < sampleBtns.length; i++) sampleBtns[i].addEventListener('click', function (e) { loadSample(e.currentTarget); });
  loadSample(sampleBtns[0]);

  var selHost = null;
  try {
    var BR = window.Bridge;
    if (BR && BR.available && BR.typeLabPeek && BR.typeLabGet) selHost = { peek: BR.typeLabPeek, get: BR.typeLabGet };
  } catch (e) { selHost = null; }
  if (selHost) {
    var selKey = null, selBusy = false, srcNote = $('lnl-src-note');
    srcNote.hidden = false;
    var selState = function (r) { return !r || r.hasDoc === false ? 'nodoc' : (r.count ? 'sel:' + r.key : 'empty'); };
    var useSelection = function (res, key) {
      if (state.src !== 'sel') return;
      if (key !== 'nodoc' && key !== 'empty' && res && res.ok && res.svg) {
        manualSrc = false;
        var img = new Image(), my = ++srcReq;
        img.onload = function () {
          if (selKey !== key || my !== srcReq || state.src !== 'sel') return;
          srcImage = img;
          for (var b = 0; b < sampleBtns.length; b++) { sampleBtns[b].classList.remove('on'); sampleBtns[b].setAttribute('aria-checked', 'false'); }
          srcNote.textContent = 'Đang dùng: vùng chọn · ' + (res.name || (res.count + ' hình'));
          buildMask(); schedule();
        };
        img.onerror = function () { srcNote.textContent = 'Không đọc được hình đang chọn'; };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(res.svg);
        return;
      }
      if (manualSrc && (key === 'nodoc' || key === 'empty')) return;
      var fallbackMsg;
      if (key === 'nodoc') fallbackMsg = 'Chưa mở tài liệu';
      else if (key === 'empty') fallbackMsg = 'Chưa chọn hình trên artboard';
      else if (res && res.tooMany) fallbackMsg = 'Đang chọn quá nhiều đối tượng (>50)';
      else fallbackMsg = 'Đối tượng đang chọn chưa hỗ trợ xem trước';
      loadSample(lastSample, fallbackMsg + ' · đang dùng mẫu ' + lastSample.getAttribute('data-name'));
    };
    var WATCH_MS = 500, watchTimer = null;
    var canWatch = function () { return !document.hidden && card.offsetParent !== null && state.src === 'sel'; };
    var stopWatch = function () {
      if (watchTimer !== null) { clearTimeout(watchTimer); watchTimer = null; }
    };
    var scheduleWatch = function () {
      stopWatch();
      if (canWatch()) watchTimer = setTimeout(pollSelection, WATCH_MS);
    };
    var pollSelection = function () {
      stopWatch();
      if (selBusy || !canWatch()) return;
      selBusy = true;
      var done = function () { selBusy = false; scheduleWatch(); };
      selHost.peek().then(function (p) {
        if (!canWatch()) { done(); return; }
        var key = selState(p);
        if (!p || !p.ok || key === selKey) { done(); return; }
        if (key === 'nodoc' || key === 'empty') {
          selKey = key;
          useSelection(p, key);
          done();
          return;
        }
        return selHost.get().then(function (g) {
          if (canWatch()) {
            selKey = key;
            useSelection(g, key);
          }
          done();
        });
      }).then(null, function () { done(); });
    };
    // Chained O(1) peek only while visible in Vùng chọn mode; heavy SVG fetch runs only when the selection key changes.
    card.addEventListener('mouseenter', pollSelection);
    window.addEventListener('focus', pollSelection);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopWatch(); else pollSelection();
    });
    document.addEventListener('tab-changed', function () {
      stopWatch();
      setTimeout(pollSelection, 0);
    });
    var srcGroup = $('lnl-src');
    if (srcGroup) {
      srcGroup.addEventListener('click', function () {
        if (switchingToManual) { scheduleWatch(); return; }
        if (state.src === 'sel') pollSelection(); else stopWatch();
      });
    }
    pollSelection();
  }
})();
