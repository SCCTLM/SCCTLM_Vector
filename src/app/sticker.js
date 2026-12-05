

(function () {
  'use strict';

  function clipHalfPlane(ring, nx, ny, c, keepGreater) {
    var out = [], n = ring.length;
    if (n < 3) return [];
    function val(p) { var v = p[0] * nx + p[1] * ny - c; return keepGreater ? -v : v; }
    for (var i = 0; i < n; i++) {
      var a = ring[i], b = ring[(i + 1) % n], va = val(a), vb = val(b);
      if (va <= 0) out.push(a);
      if ((va <= 0) !== (vb <= 0)) {
        var t = va / (va - vb);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return out.length < 3 ? [] : out;
  }

  function reflect(ring, nx, ny, c) {
    return ring.map(function (p) {
      var d = p[0] * nx + p[1] * ny - c;
      return [p[0] - 2 * d * nx, p[1] - 2 * d * ny];
    });
  }

  function curlMap(d, r) {
    if (r <= 0) return { d: -d, z: 0 };
    var a = Math.PI * r;
    if (d <= a) return { d: r * Math.sin(d / r), z: r * (1 - Math.cos(d / r)) };
    return { d: -(d - a), z: 2 * r };
  }

  function foldFor(g, p, r) {
    if (r <= 0) return (g + p) / 2;
    var a = Math.PI * r;
    if (g - p >= a) return (g + p - a) / 2;
    var lo = g - a, hi = g;
    for (var i = 0; i < 50; i++) {
      var mid = (lo + hi) / 2;
      if (mid + r * Math.sin((g - mid) / r) < p) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function ringArea(ring) {
    var s = 0;
    for (var i = 0, n = ring.length; i < n; i++) {
      var a = ring[i], b = ring[(i + 1) % n];
      s += a[0] * b[1] - b[0] * a[1];
    }
    return s / 2;
  }

  function pointInRing(x, y, ring) {
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var a = ring[i], b = ring[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  }

  function closedRings(polys) {
    var out = [];
    for (var i = 0; i < polys.length; i++) {
      var pl = polys[i];
      if (!pl || !pl.closed) continue;
      var p = pl.p.slice(), f = p[0], l = p[p.length - 1];
      if (p.length > 1 && f[0] === l[0] && f[1] === l[1]) p.pop();
      if (p.length >= 3) out.push(p);
    }
    return out;
  }

  var BIG = 1e20;
  function dt1(f, n, d, v, z) {
    var k = 0, q, s;
    v[0] = 0; z[0] = -BIG; z[1] = BIG;
    for (q = 1; q < n; q++) {
      do { s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); } while (s <= z[k] && --k >= 0);
      k++; v[k] = q; z[k] = s; z[k + 1] = BIG;
    }
    for (k = 0, q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
  }

  function edt(feat, W, H) {
    var g = new Float64Array(W * H), N = Math.max(W, H), f = new Float64Array(N), d = new Float64Array(N);
    var v = new Int32Array(N), z = new Float64Array(N + 1), x, y;
    for (var i = 0; i < W * H; i++) g[i] = feat[i] ? 0 : BIG;
    for (x = 0; x < W; x++) {
      for (y = 0; y < H; y++) f[y] = g[y * W + x];
      dt1(f, H, d, v, z);
      for (y = 0; y < H; y++) g[y * W + x] = d[y];
    }
    var out = new Float32Array(W * H);
    for (y = 0; y < H; y++) {
      for (x = 0; x < W; x++) f[x] = g[y * W + x];
      dt1(f, W, d, v, z);
      for (x = 0; x < W; x++) out[y * W + x] = Math.sqrt(d[x]);
    }
    return out;
  }

  function dieCutField(inside, W, H, dilate, round) {
    round = Math.max(0, round || 0);
    var pad = Math.ceil(dilate + round) + 2, Wp = W + 2 * pad, Hp = H + 2 * pad, n = Wp * Hp, x, y, i;
    var ins = new Uint8Array(n);
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) ins[(y + pad) * Wp + x + pad] = inside[y * W + x] ? 1 : 0;
    var dOut = edt(ins, Wp, Hp), outside = new Uint8Array(n), lim = dilate + round;
    for (i = 0; i < n; i++) outside[i] = dOut[i] > lim ? 1 : 0;
    var g = edt(outside, Wp, Hp), f = new Float32Array(n);
    for (i = 0; i < n; i++) f[i] = g[i] - 0.5 - round;
    return { f: f, W: Wp, H: Hp, pad: pad };
  }

  function smoothRing(ring, sigma, step) {
    var n = ring.length, i, per = 0;
    if (n < 3 || !(sigma > 0)) return ring;
    for (i = 0; i < n; i++) { var a = ring[i], b = ring[(i + 1) % n]; per += Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])); }
    step = Math.max(step || 2, per / 4000);
    var m = Math.max(8, Math.round(per / step)), ds = per / m, pts = [], seg = 0, segPos = 0, segLen = 0, k;
    var A = ring[0], B = ring[1 % n];
    segLen = Math.sqrt((B[0] - A[0]) * (B[0] - A[0]) + (B[1] - A[1]) * (B[1] - A[1]));
    for (k = 0; k < m; k++) {
      var s = k * ds;
      while (segPos + segLen < s && seg < n - 1) {
        segPos += segLen; seg++; A = ring[seg]; B = ring[(seg + 1) % n];
        segLen = Math.sqrt((B[0] - A[0]) * (B[0] - A[0]) + (B[1] - A[1]) * (B[1] - A[1]));
      }
      var t = segLen ? (s - segPos) / segLen : 0;
      pts.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]);
    }
    var sg = sigma / ds, w = Math.min(Math.floor(m / 2) - 1, Math.ceil(sg * 3)), W = [], ws = 0;
    for (k = -w; k <= w; k++) { var g = Math.exp(-k * k / (2 * sg * sg)); W.push(g); ws += g; }
    var out = [];
    for (i = 0; i < m; i++) {
      var x = 0, y = 0;
      for (k = -w; k <= w; k++) { var p = pts[((i + k) % m + m) % m], g2 = W[k + w]; x += p[0] * g2; y += p[1] * g2; }
      out.push([x / ws, y / ws]);
    }
    return out;
  }

  function outerRings(polys) {
    var rings = closedRings(polys).sort(function (a, b) { return Math.abs(ringArea(b)) - Math.abs(ringArea(a)); });
    var kept = [];
    for (var i = 0; i < rings.length; i++) {
      var p = rings[i][0], inner = false;
      for (var k = 0; k < kept.length; k++) if (pointInRing(p[0], p[1], kept[k])) { inner = true; break; }
      if (!inner) kept.push(rings[i]);
    }
    return kept;
  }

  var STRIPS = 12;
  var INNER_LINE = 5;

  function clipAll(rings, nx, ny, c, keepGreater) {
    var out = [];
    for (var i = 0; i < rings.length; i++) {
      var r = clipHalfPlane(rings[i], nx, ny, c, keepGreater);
      if (r.length) out.push(r);
    }
    return out;
  }
  function mapAll(rings, fn) { return rings.map(function (r) { return r.map(fn); }); }
  function mix(hex, k) {
    var v = parseInt(hex.slice(1), 16), r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
    function h(x) { var s = Math.round(x * k).toString(16); return s.length < 2 ? '0' + s : s; }
    return '#' + h(r) + h(g) + h(b);
  }
  function solid(color) { return { type: 'solid', color: color }; }
  function layer(name, paths, fill, opacity, blur, clip) {
    var L = { name: name, paths: paths, fill: fill, opacity: opacity === undefined ? 1 : opacity, blur: blur || 0 };
    if (clip) L.clip = clip;
    return L;
  }
  function boundsOf(rings, b) {
    b = b || [Infinity, Infinity, -Infinity, -Infinity];
    for (var i = 0; i < rings.length; i++) for (var j = 0; j < rings[i].length; j++) {
      var p = rings[i][j];
      if (p[0] < b[0]) b[0] = p[0]; if (p[1] < b[1]) b[1] = p[1];
      if (p[0] > b[2]) b[2] = p[0]; if (p[1] > b[3]) b[3] = p[1];
    }
    return b;
  }

  function build(o) {
    var outline = o.outline || [];
    if (!outline.length) return { layers: [], bounds: null, outline: [] };
    var th = (o.angle || 0) * Math.PI / 180, nx = Math.sin(th), ny = Math.cos(th);
    var r = Math.max(0, o.curl || 0), amount = Math.max(0, Math.min(0.95, o.amount || 0));
    var s = -Infinity, mn = Infinity, i, j;
    for (i = 0; i < outline.length; i++) for (j = 0; j < outline[i].length; j++) {
      var dp = outline[i][j][0] * nx + outline[i][j][1] * ny;
      if (dp > s) s = dp; if (dp < mn) mn = dp;
    }
    var c = s - amount * (s - mn) * 0.6, peeling = amount > 0.001;

    var stuck = peeling ? clipAll(outline, nx, ny, c) : outline;
    var art = peeling ? clipAll(o.art || [], nx, ny, c) : (o.art || []);
    var inner = peeling ? clipAll(o.holoInner || [], nx, ny, c) : (o.holoInner || []);

    var peel = peeling ? clipAll(outline, nx, ny, c, true) : [];
    function mover(fn) {
      return function (p) {
        var d = p[0] * nx + p[1] * ny - c, m = fn(d);
        return [p[0] + (m - d) * nx, p[1] + (m - d) * ny];
      };
    }

    var layers = [], flapAll = [];
    if (o.shadow) layers.push(layer('shadow-floor', mapAll(stuck, function (p) { return [p[0], p[1] + 6]; }), solid('#000000'), 0.35, 10));
    layers.push(layer('base', stuck, solid('#ffffff')));
    var holoFill = null;
    if (o.holo === 'edge' || o.holo === 'full' || o.holo === 'inner') {

      var hb = boundsOf(outline), side = Math.max(hb[2] - hb[0], hb[3] - hb[1]), hcx = (hb[0] + hb[2]) / 2, hcy = (hb[1] + hb[3]) / 2;
      holoFill = {
        type: 'image', box: [hcx - side / 2, hcy - side / 2, hcx + side / 2, hcy + side / 2],
        tex: window.Holo.texture({ style: o.holoStyle, angle: o.holoAngle || 0, intensity: o.holoIntensity, grain: o.holoGrain,
          sparkle: o.holoSparkle, seed: o.holoSeed, size: o.holoSize })
      };
    }

    var swap = !!o.holoSwap && !!holoFill, region = o.holo === 'edge' ? stuck.concat(inner) : stuck;
    var tint = o.tint || o.color || '#111111', ink = o.color || '#111111';
    if (holoFill) {
      if (o.holo !== 'inner') layers.push(swap ? layer('tint', region, solid(tint)) : layer('holo', region, holoFill));
      else if (swap) layers.push(layer('holo', stuck, holoFill));
    }
    if (art.length) {
      if (o.holo === 'inner') {

        layers.push(layer('art', art, swap ? solid(tint) : holoFill));
        var line = layer('art-line', art, { type: 'none' });
        line.stroke = INNER_LINE; line.strokeColor = ink;
        layers.push(line);
      } else layers.push(layer('art', art, swap ? holoFill : solid(ink)));
    }

    var curls = [], flap = [];
    if (peel.length) {
      var back = o.silver ? '#e6e8eb' : '#f2f2f2';
      if (r > 0) {
        var span = Math.PI * r;
        for (i = 0; i < STRIPS; i++) {
          var d0 = span * i / STRIPS, d1 = span * (i + 1) / STRIPS;
          var strip = clipAll(clipAll(peel, nx, ny, c + d0, true), nx, ny, c + d1);
          if (!strip.length) continue;
          var tm = (d0 + d1) / 2 / r, shade = 0.45 + 0.55 * Math.abs(Math.cos(tm));
          var col = mix(tm < Math.PI / 2 ? '#ffffff' : back, shade);
          var moved = mapAll(strip, mover(function (d) { return curlMap(d, r).d; }));
          curls.push(layer('curl-' + i, moved, solid(col)));
          flapAll = flapAll.concat(moved);
        }
        flap = clipAll(peel, nx, ny, c + span, true);
        flap = flap.map(function (ring) { return reflect(ring, nx, ny, c + span / 2); });
      } else {
        flap = peel.map(function (ring) { return reflect(ring, nx, ny, c); });
      }
      flapAll = flapAll.concat(flap);
      if (o.shadow && flapAll.length) {
        layers.push(layer('shadow-flap', mapAll(flapAll, function (p) { return [p[0], p[1] + r * 0.4 + 4]; }),
          solid('#000000'), 0.3, 6 + r * 0.3, stuck));
      }
      layers = layers.concat(curls);
      if (flap.length) {
        layers.push(layer('flap', flap, o.silver
          ? { type: 'linear', angle: 90 - (o.angle || 0), stops: [[0, '#cfd3d8', 1], [1, '#f5f6f8', 1]] }
          : solid(back)));
      }
    }

    var A = o.artboard || 800, ob = boundsOf(outline);
    var m = r + 16 + 0.14 * Math.max(ob[2] - ob[0], ob[3] - ob[1]);
    var bw = ob[2] - ob[0] + 2 * m, bh = ob[3] - ob[1] + 2 * m, k = A * 0.88 / Math.max(bw, bh, 1);
    var tx = A / 2 - (ob[0] + ob[2]) / 2 * k, ty = A / 2 - (ob[1] + ob[3]) / 2 * k;
    function fit(p) { return [p[0] * k + tx, p[1] * k + ty]; }
    var bounds = null;
    layers.forEach(function (L) {
      L.paths = mapAll(L.paths, fit);
      if (L.clip) L.clip = mapAll(L.clip, fit);
      if (L.fill.box && !L.fill.fitted) {
        var b0 = fit([L.fill.box[0], L.fill.box[1]]), b1 = fit([L.fill.box[2], L.fill.box[3]]);
        L.fill.box = [b0[0], b0[1], b1[0], b1[1]]; L.fill.fitted = true;
      }
      if (L.stroke) L.stroke *= k;
      L.blur *= k;
      bounds = boundsOf(L.paths, bounds);
    });

    return { layers: layers, bounds: bounds, outline: mapAll(outline, fit), scale: k };
  }

  function gradLine(L, angle) {
    var b = L.fill.box || boundsOf(L.paths), a = angle * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a);
    var cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, h = (Math.abs(dx) * (b[2] - b[0]) + Math.abs(dy) * (b[3] - b[1])) / 2 || 1;
    return [cx - dx * h, cy - dy * h, cx + dx * h, cy + dy * h];
  }
  function rgba(hex, a) {
    var v = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((v >> 16) & 255) + ',' + ((v >> 8) & 255) + ',' + (v & 255) + ',' + a + ')';
  }
  function path2d(rings) {
    var P = new Path2D();
    for (var i = 0; i < rings.length; i++) {
      var r = rings[i];
      P.moveTo(r[0][0], r[0][1]);
      for (var j = 1; j < r.length; j++) P.lineTo(r[j][0], r[j][1]);
      P.closePath();
    }
    return P;
  }

  function drawCanvas(ctx, layers) {
    var k = ctx.getTransform ? ctx.getTransform().a : 1;
    for (var i = 0; i < layers.length; i++) {
      var L = layers[i];
      if (!L.paths.length) continue;
      ctx.save();
      ctx.globalAlpha = L.opacity;
      if (L.clip) ctx.clip(path2d(L.clip), 'evenodd');
      if (L.blur) ctx.filter = 'blur(' + (L.blur * k).toFixed(2) + 'px)';
      if (L.stroke) {
        ctx.strokeStyle = L.strokeColor; ctx.lineWidth = L.stroke; ctx.lineJoin = 'round';
        ctx.stroke(path2d(L.paths));
        ctx.restore();
        continue;
      }
      if (L.fill.type === 'image') {
        var B = L.fill.box;
        ctx.clip(path2d(L.paths), 'evenodd');
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(L.fill.tex, B[0], B[1], B[2] - B[0], B[3] - B[1]);
        ctx.restore();
        continue;
      }
      if (L.fill.type === 'linear') {
        var g = gradLine(L, L.fill.angle), G = ctx.createLinearGradient(g[0], g[1], g[2], g[3]);
        L.fill.stops.forEach(function (s) { G.addColorStop(s[0], rgba(s[1], s[2])); });
        ctx.fillStyle = G;
      } else ctx.fillStyle = L.fill.color;
      ctx.fill(path2d(L.paths), 'evenodd');
      ctx.restore();
    }
  }

  function svgD(rings) {
    return rings.map(function (r) {
      return 'M' + r.map(function (p) { return p[0].toFixed(2) + ' ' + p[1].toFixed(2); }).join('L') + 'Z';
    }).join('');
  }

  function embedUrl(tex) {
    if (tex.holoAlpha === undefined) return tex.toDataURL('image/png');
    var n = tex.width, c = document.createElement('canvas'); c.width = c.height = n;
    var d = tex.getContext('2d').getImageData(0, 0, n, n);
    for (var i = 3; i < d.data.length; i += 4) d.data[i] = 255;
    c.getContext('2d').putImageData(d, 0, 0);
    return c.toDataURL('image/jpeg', 0.92);
  }

  function toSvg(layers, size) {
    var A = 800, defs = [], body = [], pngs = [];
    layers.forEach(function (L) {
      if (!L.paths.length) return;
      var id = L.name;
      if (L.fill.type === 'image') {

        var B = L.fill.box, url = null, op = L.opacity * (L.fill.tex.holoAlpha === undefined ? 1 : L.fill.tex.holoAlpha);
        for (var q = 0; q < pngs.length; q++) if (pngs[q][0] === L.fill.tex) url = pngs[q][1];
        if (!url) { url = embedUrl(L.fill.tex); pngs.push([L.fill.tex, url]); }
        defs.push('<clipPath id="h-' + id + '"><path clip-rule="evenodd" d="' + svgD(L.paths) + '"/></clipPath>');
        body.push('<g id="' + id + '" clip-path="url(#h-' + id + ')"' + (op < 0.999 ? ' opacity="' + op.toFixed(3) + '"' : '') + '><image href="' + url +
          '" xlink:href="' + url + '" x="' + B[0].toFixed(2) + '" y="' + B[1].toFixed(2) + '" width="' + (B[2] - B[0]).toFixed(2) +
          '" height="' + (B[3] - B[1]).toFixed(2) + '" preserveAspectRatio="none"/></g>');
        return;
      }
      var attrs = 'id="' + id + '" fill-rule="evenodd" d="' + svgD(L.paths) + '"';
      if (L.stroke) {
        body.push('<path ' + attrs + ' fill="none" stroke="' + L.strokeColor + '" stroke-width="' + L.stroke.toFixed(2) + '" stroke-linejoin="round"/>');
        return;
      }
      if (L.fill.type === 'linear') {
        var g = gradLine(L, L.fill.angle);
        defs.push('<linearGradient id="g-' + id + '" gradientUnits="userSpaceOnUse" x1="' + g[0].toFixed(2) + '" y1="' + g[1].toFixed(2) +
          '" x2="' + g[2].toFixed(2) + '" y2="' + g[3].toFixed(2) + '">' + L.fill.stops.map(function (s) {
            return '<stop offset="' + s[0].toFixed(4) + '" stop-color="' + s[1] + '" stop-opacity="' + s[2] + '"/>';
          }).join('') + '</linearGradient>');
        attrs += ' fill="url(#g-' + id + ')"';
      } else attrs += ' fill="' + L.fill.color + '"';
      if (L.opacity < 1) attrs += ' opacity="' + L.opacity + '"';
      if (L.blur) {

        defs.push('<filter id="f-' + id + '" filterUnits="userSpaceOnUse" x="-100" y="-100" width="' + (A + 200) + '" height="' + (A + 200) +
          '"><feGaussianBlur stdDeviation="' + L.blur.toFixed(2) + '"/></filter>');
        attrs += ' filter="url(#f-' + id + ')"';
      }
      var el = '<path ' + attrs + '/>';
      if (L.clip) {
        defs.push('<clipPath id="c-' + id + '"><path clip-rule="evenodd" d="' + svgD(L.clip) + '"/></clipPath>');
        el = '<g clip-path="url(#c-' + id + ')">' + el + '</g>';
      }
      body.push(el);
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ' + A + ' ' + A + '" width="' + size + '" height="' + size + '">' +
      '<defs>' + defs.join('') + '</defs>' + body.join('') + '</svg>';
  }

  window.Sticker = {
    clipHalfPlane: clipHalfPlane, reflect: reflect, curlMap: curlMap, foldFor: foldFor,
    ringArea: ringArea, pointInRing: pointInRing, closedRings: closedRings, outerRings: outerRings, smoothRing: smoothRing, edt: edt, dieCutField: dieCutField,
    build: build, drawCanvas: drawCanvas, toSvg: toSvg
  };
})();
