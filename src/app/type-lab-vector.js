(function (root) {
  'use strict';

  var MAX_SHAPES = 15000;

  function round2(n) { return Math.round(n * 100) / 100; }

  function toHex(r, g, b) {
    var h = function (v) {
      var s = Math.max(0, Math.min(255, Math.round(v))).toString(16);
      return s.length < 2 ? '0' + s : s;
    };
    return '#' + h(r) + h(g) + h(b);
  }

  function parseColor(style) {
    if (!style || style === 'none' || style === 'transparent') return null;
    if (typeof style === 'object' && style._stops && style._stops.length) {
      return parseColor(style._stops[Math.floor(style._stops.length / 2)] || style._stops[0]);
    }
    var s = String(style).trim();
    if (s.charAt(0) === '#') {
      if (s.length === 4) {
        s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
      }
      if (s.length >= 7) return { hex: s.slice(0, 7).toUpperCase(), a: 1 };
      return null;
    }
    var m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(s);
    if (m) {
      var a = m[4] !== undefined ? parseFloat(m[4]) : 1;
      if (a <= 0.001) return null;
      return { hex: toHex(+m[1], +m[2], +m[3]).toUpperCase(), a: Math.max(0, Math.min(1, a)) };
    }
    return null;
  }

  function mulMat(m, a, b, c, d, e, f) {
    return [
      m[0] * a + m[2] * b,
      m[1] * a + m[3] * b,
      m[0] * c + m[2] * d,
      m[1] * c + m[3] * d,
      m[0] * e + m[2] * f + m[4],
      m[1] * e + m[3] * f + m[5]
    ];
  }

  function applyMat(m, x, y) {
    return [round2(m[0] * x + m[2] * y + m[4]), round2(m[1] * x + m[3] * y + m[5])];
  }

  function matScale(m) {
    var sx = Math.sqrt(m[0] * m[0] + m[1] * m[1]);
    var sy = Math.sqrt(m[2] * m[2] + m[3] * m[3]);
    return (sx + sy) / 2;
  }

  function isUniformMat(m) {
    var sx = Math.sqrt(m[0] * m[0] + m[1] * m[1]);
    var sy = Math.sqrt(m[2] * m[2] + m[3] * m[3]);
    var dot = m[0] * m[2] + m[1] * m[3];
    return Math.abs(sx - sy) < 1e-3 && Math.abs(dot) < 1e-3;
  }

  function traceMaskPolygons(insideFn, size, step) {
    step = step || 8;
    var cols = Math.floor(size / step);
    var rows = Math.floor(size / step);
    var segs = [];
    var sample = function (ix, iy) {
      if (ix < 0 || iy < 0 || ix > cols || iy > rows) return 0;
      return insideFn(ix * step, iy * step) ? 1 : 0;
    };
    var grid = new Uint8Array((cols + 1) * (rows + 1));
    for (var y = 0; y <= rows; y++) {
      for (var x = 0; x <= cols; x++) {
        grid[y * (cols + 1) + x] = sample(x, y);
      }
    }
    var g = function (x, y) { return grid[y * (cols + 1) + x]; };
    var push = function (ax, ay, bx, by) { segs.push([[ax, ay], [bx, by]]); };
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        var tl = g(i, j), tr = g(i + 1, j), br = g(i + 1, j + 1), bl = g(i, j + 1);
        var code = (tl << 3) | (tr << 2) | (br << 1) | bl;
        if (code === 0 || code === 15) continue;
        var x0 = i * step, y0 = j * step, xm = x0 + step / 2, ym = y0 + step / 2, x1 = x0 + step, y1 = y0 + step;
        var T = [xm, y0], R = [x1, ym], B = [xm, y1], L = [x0, ym];
        switch (code) {
          case 1: case 14: push(L[0], L[1], B[0], B[1]); break;
          case 2: case 13: push(B[0], B[1], R[0], R[1]); break;
          case 3: case 12: push(L[0], L[1], R[0], R[1]); break;
          case 4: case 11: push(T[0], T[1], R[0], R[1]); break;
          case 5: push(L[0], L[1], T[0], T[1]); push(B[0], B[1], R[0], R[1]); break;
          case 6: case 9: push(T[0], T[1], B[0], B[1]); break;
          case 7: case 8: push(L[0], L[1], T[0], T[1]); break;
          case 10: push(T[0], T[1], R[0], R[1]); push(L[0], L[1], B[0], B[1]); break;
        }
      }
    }
    // Chain segments into closed loops
    var map = Object.create(null);
    var keyOf = function (p) { return Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2); };
    for (var s = 0; s < segs.length; s++) {
      var k1 = keyOf(segs[s][0]), k2 = keyOf(segs[s][1]);
      (map[k1] || (map[k1] = [])).push({ idx: s, end: 1 });
      (map[k2] || (map[k2] = [])).push({ idx: s, end: 0 });
    }
    var used = new Uint8Array(segs.length);
    var loops = [];
    for (var s0 = 0; s0 < segs.length; s0++) {
      if (used[s0]) continue;
      used[s0] = 1;
      var poly = [segs[s0][0], segs[s0][1]];
      var guard = segs.length + 2;
      while (guard-- > 0) {
        var tail = poly[poly.length - 1];
        var list = map[keyOf(tail)];
        var next = null;
        if (list) {
          for (var q = 0; q < list.length; q++) {
            if (!used[list[q].idx]) { next = list[q]; break; }
          }
        }
        if (!next) break;
        used[next.idx] = 1;
        poly.push(segs[next.idx][next.end]);
      }
      if (poly.length >= 4) loops.push(poly);
    }
    return loops;
  }

  function RecordPath2D() {
    this._ops = [];
  }
  RecordPath2D.prototype.moveTo = function (x, y) { this._ops.push(['M', x, y]); };
  RecordPath2D.prototype.lineTo = function (x, y) { this._ops.push(['L', x, y]); };
  RecordPath2D.prototype.arc = function (cx, cy, r, s, e, ccw) { this._ops.push(['A', cx, cy, r, s, e, !!ccw]); };
  RecordPath2D.prototype.arcTo = function (x1, y1, x2, y2, r) { this._ops.push(['AT', x1, y1, x2, y2, r]); };
  RecordPath2D.prototype.rect = function (x, y, w, h) { this._ops.push(['R', x, y, w, h]); };
  RecordPath2D.prototype.closePath = function () { this._ops.push(['Z']); };

  function replayPath(rec, p2d) {
    if (!p2d || !p2d._ops) return false;
    rec.beginPath();
    for (var i = 0; i < p2d._ops.length; i++) {
      var op = p2d._ops[i];
      if (op[0] === 'M') rec.moveTo(op[1], op[2]);
      else if (op[0] === 'L') rec.lineTo(op[1], op[2]);
      else if (op[0] === 'A') rec.arc(op[1], op[2], op[3], op[4], op[5], op[6]);
      else if (op[0] === 'AT') rec.arcTo(op[1], op[2], op[3], op[4], op[5]);
      else if (op[0] === 'R') rec.rect(op[1], op[2], op[3], op[4]);
      else if (op[0] === 'Z') rec.closePath();
    }
    return true;
  }

  function createRecorder(size, opts) {
    opts = opts || {};
    var shapes = [];
    var stack = [];
    var st = {
      mat: [1, 0, 0, 1, 0, 0],
      fillStyle: '#000000',
      strokeStyle: '#000000',
      lineWidth: 1,
      lineCap: 'round',
      lineJoin: 'round',
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      clip: null
    };
    var subpaths = [];
    var cur = null;

    function cloneState(s) {
      return {
        mat: s.mat.slice(),
        fillStyle: s.fillStyle,
        strokeStyle: s.strokeStyle,
        lineWidth: s.lineWidth,
        lineCap: s.lineCap,
        lineJoin: s.lineJoin,
        globalAlpha: s.globalAlpha,
        globalCompositeOperation: s.globalCompositeOperation,
        clip: s.clip
      };
    }

    function pushShape(sh) {
      if (shapes.length >= MAX_SHAPES) return;
      if (st.globalCompositeOperation === 'destination-out' || st.globalCompositeOperation === 'destination-in') return;
      shapes.push(sh);
    }

    function ensureSub(x, y) {
      if (!cur) {
        cur = { pts: [applyMat(st.mat, x, y)], closed: false, circle: null };
        subpaths.push(cur);
      }
    }

    function flushPath(doFill, doStroke) {
      if (!subpaths.length) return;
      var fc = doFill ? parseColor(st.fillStyle) : null;
      var sc = doStroke ? parseColor(st.strokeStyle) : null;
      if (!fc && !sc) return;
      var alpha = st.globalAlpha;
      var fOp = fc ? round2(alpha * fc.a * 100) : 100;
      var sOp = sc ? round2(alpha * sc.a * 100) : 100;
      var op = fc ? fOp : sOp;
      if (op <= 0.5) return;
      var sw = sc ? round2(Math.max(0.2, st.lineWidth * matScale(st.mat))) : 0;

      for (var i = 0; i < subpaths.length; i++) {
        var sp = subpaths[i];
        if (sp.circle) {
          pushShape({
            t: 'c', x: sp.circle.x, y: sp.circle.y, r: sp.circle.r,
            f: fc ? fc.hex : '', s: sc ? sc.hex : '', sw: sw, o: op
          });
        } else if (sp.pts.length >= 2) {
          pushShape({
            t: 'p', pts: sp.pts, cl: sp.closed ? 1 : 0,
            f: fc ? fc.hex : '', s: sc ? sc.hex : '', sw: sw, o: op,
            cap: st.lineCap === 'butt' ? 'butt' : 'round'
          });
        }
      }
    }

    var rec = {
      get fillStyle() { return st.fillStyle; },
      set fillStyle(v) { st.fillStyle = v; },
      get strokeStyle() { return st.strokeStyle; },
      set strokeStyle(v) { st.strokeStyle = v; },
      get lineWidth() { return st.lineWidth; },
      set lineWidth(v) { st.lineWidth = +v || 1; },
      get lineCap() { return st.lineCap; },
      set lineCap(v) { st.lineCap = v; },
      get lineJoin() { return st.lineJoin; },
      set lineJoin(v) { st.lineJoin = v; },
      get globalAlpha() { return st.globalAlpha; },
      set globalAlpha(v) { st.globalAlpha = +v; },
      get globalCompositeOperation() { return st.globalCompositeOperation; },
      set globalCompositeOperation(v) { st.globalCompositeOperation = v; },
      shadowColor: 'transparent',
      shadowBlur: 0,
      imageSmoothingEnabled: true,
      font: '12px sans-serif',
      textAlign: 'left',
      textBaseline: 'alphabetic',

      save: function () { stack.push(cloneState(st)); },
      restore: function () { if (stack.length) st = stack.pop(); },
      setTransform: function (a, b, c, d, e, f) { st.mat = [a, b, c, d, e, f]; },
      translate: function (x, y) { st.mat = mulMat(st.mat, 1, 0, 0, 1, x, y); },
      rotate: function (rad) {
        var cs = Math.cos(rad), sn = Math.sin(rad);
        st.mat = mulMat(st.mat, cs, sn, -sn, cs, 0, 0);
      },
      scale: function (sx, sy) { st.mat = mulMat(st.mat, sx, 0, 0, sy, 0, 0); },

      beginPath: function () { subpaths = []; cur = null; },
      moveTo: function (x, y) {
        cur = { pts: [applyMat(st.mat, x, y)], closed: false, circle: null };
        subpaths.push(cur);
      },
      lineTo: function (x, y) {
        if (!cur) { rec.moveTo(x, y); return; }
        cur.circle = null;
        cur.pts.push(applyMat(st.mat, x, y));
      },
      quadraticCurveTo: function (cpx, cpy, x, y) {
        ensureSub(cpx, cpy);
        cur.circle = null;
        var p0 = cur.pts[cur.pts.length - 1];
        var p1 = applyMat(st.mat, cpx, cpy);
        var p2 = applyMat(st.mat, x, y);
        var steps = 6;
        for (var i = 1; i <= steps; i++) {
          var t = i / steps, mt = 1 - t;
          cur.pts.push([
            round2(mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0]),
            round2(mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1])
          ]);
        }
      },
      bezierCurveTo: function (cp1x, cp1y, cp2x, cp2y, x, y) {
        ensureSub(cp1x, cp1y);
        cur.circle = null;
        var p0 = cur.pts[cur.pts.length - 1];
        var p1 = applyMat(st.mat, cp1x, cp1y);
        var p2 = applyMat(st.mat, cp2x, cp2y);
        var p3 = applyMat(st.mat, x, y);
        var steps = 8;
        for (var i = 1; i <= steps; i++) {
          var t = i / steps, mt = 1 - t;
          cur.pts.push([
            round2(mt * mt * mt * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t * t * t * p3[0]),
            round2(mt * mt * mt * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t * t * t * p3[1])
          ]);
        }
      },
      arc: function (cx, cy, r, startAngle, endAngle, ccw) {
        if (r <= 0) return;
        var span = endAngle - startAngle;
        if (ccw) {
          while (span > 0) span -= Math.PI * 2;
          if (span === 0 && endAngle !== startAngle) span = -Math.PI * 2;
        } else {
          while (span < 0) span += Math.PI * 2;
          if (span === 0 && endAngle !== startAngle) span = Math.PI * 2;
        }
        var isFull = Math.abs(span) >= Math.PI * 2 - 1e-4;
        if (isFull && (!cur || cur.pts.length === 0) && isUniformMat(st.mat)) {
          var c = applyMat(st.mat, cx, cy);
          var sr = round2(r * matScale(st.mat));
          cur = { pts: [], closed: true, circle: { x: c[0], y: c[1], r: sr } };
          subpaths.push(cur);
          return;
        }
        var steps = Math.max(4, Math.min(36, Math.ceil(Math.abs(span) / (Math.PI / 10))));
        for (var i = 0; i <= steps; i++) {
          var a = startAngle + span * (i / steps);
          var px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
          if (i === 0 && !cur) rec.moveTo(px, py);
          else rec.lineTo(px, py);
        }
        if (isFull && cur) cur.closed = true;
      },
      arcTo: function (x1, y1, x2, y2, radius) {
        radius = Math.max(0, +radius || 0);
        if (!cur || !cur.pts.length) { rec.moveTo(x1, y1); return; }
        var p0 = cur.pts[cur.pts.length - 1];
        // Compute in local space by inverting isn't needed if we approximate in transformed space
        var p1 = applyMat(st.mat, x1, y1);
        var p2 = applyMat(st.mat, x2, y2);
        var r = radius * matScale(st.mat);
        var v1x = p0[0] - p1[0], v1y = p0[1] - p1[1];
        var v2x = p2[0] - p1[0], v2y = p2[1] - p1[1];
        var l1 = Math.sqrt(v1x * v1x + v1y * v1y), l2 = Math.sqrt(v2x * v2x + v2y * v2y);
        if (l1 < 1e-4 || l2 < 1e-4 || r < 0.2) { cur.pts.push(p1); return; }
        v1x /= l1; v1y /= l1; v2x /= l2; v2y /= l2;
        var dot = Math.max(-1, Math.min(1, v1x * v2x + v1y * v2y));
        var ang = Math.acos(dot);
        if (ang < 0.02 || ang > Math.PI - 0.02) { cur.pts.push(p1); return; }
        var dist = Math.min(l1, l2, r / Math.tan(ang / 2));
        var t1x = p1[0] + v1x * dist, t1y = p1[1] + v1y * dist;
        var t2x = p1[0] + v2x * dist, t2y = p1[1] + v2y * dist;
        cur.pts.push([round2(t1x), round2(t1y)]);
        var steps = 4;
        for (var i = 1; i <= steps; i++) {
          var t = i / steps, mt = 1 - t;
          cur.pts.push([
            round2(mt * mt * t1x + 2 * mt * t * p1[0] + t * t * t2x),
            round2(mt * mt * t1y + 2 * mt * t * p1[1] + t * t * t2y)
          ]);
        }
      },
      rect: function (x, y, w, h) {
        cur = {
          pts: [
            applyMat(st.mat, x, y),
            applyMat(st.mat, x + w, y),
            applyMat(st.mat, x + w, y + h),
            applyMat(st.mat, x, y + h)
          ],
          closed: true,
          circle: null
        };
        subpaths.push(cur);
      },
      roundRect: function (x, y, w, h, rad) {
        var r = Math.min(Math.abs(w) / 2, Math.abs(h) / 2, Math.max(0, +rad || 0));
        if (r < 0.2) { rec.rect(x, y, w, h); return; }
        rec.moveTo(x + r, y);
        rec.lineTo(x + w - r, y);
        rec.arc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
        rec.lineTo(x + w, y + h - r);
        rec.arc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
        rec.lineTo(x + r, y + h);
        rec.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
        rec.lineTo(x, y + r);
        rec.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
        rec.closePath();
      },
      closePath: function () { if (cur) cur.closed = true; },
      clip: function () {
        if (subpaths.length && subpaths[0].pts.length >= 3) {
          st.clip = subpaths[0].pts.slice();
        }
      },
      fill: function (arg) {
        if (arg && arg._ops) replayPath(rec, arg);
        flushPath(true, false);
      },
      stroke: function (arg) {
        if (arg && arg._ops) replayPath(rec, arg);
        flushPath(false, true);
      },
      fillRect: function (x, y, w, h) { rec.beginPath(); rec.rect(x, y, w, h); rec.fill(); },
      strokeRect: function (x, y, w, h) { rec.beginPath(); rec.rect(x, y, w, h); rec.stroke(); },
      clearRect: function () {},
      fillText: function () {},
      drawImage: function () {
        if (!opts.inkPolygons || !opts.inkPolygons.length) return;
        var rings = [];
        for (var i = 0; i < opts.inkPolygons.length; i++) {
          var poly = opts.inkPolygons[i];
          var out = [];
          for (var j = 0; j < poly.length; j++) out.push(applyMat(st.mat, poly[j][0], poly[j][1]));
          if (out.length >= 3) rings.push(out);
        }
        if (!rings.length) return;
        var col = parseColor(opts.inkColor || '#FFFFFF') || { hex: '#FFFFFF', a: 1 };
        if (st.clip) {
          pushShape({ t: 'cg', clip: st.clip, rings: rings, f: col.hex, o: round2(st.globalAlpha * 100) });
        } else {
          pushShape({ t: 'cp', rings: rings, f: col.hex, s: '', sw: 0, o: round2(st.globalAlpha * 100) });
        }
      },
      createLinearGradient: function () {
        var g = { _stops: [], addColorStop: function (_, c) { g._stops.push(c); } };
        return g;
      },
      createRadialGradient: function () {
        var g = { _stops: [], addColorStop: function (_, c) { g._stops.push(c); } };
        return g;
      },
      result: function (mode) {
        return { w: size, h: size, mode: mode || 'vector', shapes: shapes };
      }
    };
    return rec;
  }

  function parseStickerFill(fill) {
    if (!fill) return null;
    if (typeof fill === 'string') return parseColor(fill);
    if (typeof fill === 'object') {
      if (fill.type === 'none') return null;
      if (fill.type === 'solid') return parseColor(fill.color);
      if (fill.type === 'linear' && fill.stops && fill.stops.length) {
        var mid = fill.stops[Math.floor(fill.stops.length / 2)] || fill.stops[0];
        return parseColor(Array.isArray(mid) ? mid[1] : mid);
      }
      if (fill.type === 'holo') return parseColor(fill.tint || '#D984F7');
    }
    return null;
  }

  function fromSticker(layers, size) {
    var shapes = [];
    for (var i = 0; i < (layers || []).length; i++) {
      var L = layers[i];
      if (!L || !L.paths || !L.paths.length) continue;
      var fc = parseStickerFill(L.fill);
      var sc = null, sw = 0;
      if (typeof L.stroke === 'number' && L.stroke > 0 && L.strokeColor) {
        sc = parseColor(L.strokeColor);
        sw = round2(L.stroke);
      } else if (typeof L.stroke === 'string') {
        sc = parseColor(L.stroke);
        sw = round2(L.strokeWidth || 1);
      }
      if (!fc && !sc) continue;
      var rings = [];
      for (var p = 0; p < L.paths.length; p++) {
        var ring = L.paths[p];
        if (!ring || ring.length < 3) continue;
        var pts = [];
        for (var k = 0; k < ring.length; k++) pts.push([round2(ring[k][0]), round2(ring[k][1])]);
        rings.push(pts);
      }
      if (!rings.length) continue;
      var op = typeof L.opacity === 'number' ? round2(L.opacity * 100) : 100;
      if (rings.length === 1) {
        shapes.push({ t: 'p', pts: rings[0], cl: 1, f: fc ? fc.hex : '', s: sc ? sc.hex : '', sw: sc ? sw : 0, o: op, cap: 'round' });
      } else {
        shapes.push({ t: 'cp', rings: rings, f: fc ? fc.hex : '', s: sc ? sc.hex : '', sw: sc ? sw : 0, o: op });
      }
      if (shapes.length >= MAX_SHAPES) break;
    }
    return { w: size, h: size, mode: 'sticker', shapes: shapes };
  }

  var api = {
    MAX_SHAPES: MAX_SHAPES,
    Path2D: RecordPath2D,
    parseColor: parseColor,
    createRecorder: createRecorder,
    fromSticker: fromSticker,
    traceMaskPolygons: traceMaskPolygons
  };

  if (typeof root !== 'undefined') root.TypeLabVector = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}(typeof window !== 'undefined' ? window : globalThis));
