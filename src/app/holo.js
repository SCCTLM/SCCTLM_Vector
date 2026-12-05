

(function () {
  'use strict';

  var STYLES = ['pearl', 'oil', 'streak', 'prism'];

  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeNoise(seed) {
    var R = rng(seed), perm = new Uint8Array(512), val = new Float32Array(256), i;
    for (i = 0; i < 256; i++) { perm[i] = i; val[i] = R(); }
    for (i = 255; i > 0; i--) { var j = Math.floor(R() * (i + 1)), t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    for (i = 0; i < 256; i++) perm[i + 256] = perm[i];
    function n2(x, y) {
      var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      xi &= 255; yi &= 255;
      var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      var a = val[perm[perm[xi] + yi]], b = val[perm[perm[xi + 1] + yi]];
      var c = val[perm[perm[xi] + yi + 1]], d = val[perm[perm[xi + 1] + yi + 1]];
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    }
    function fbm(x, y, oct) {
      var s = 0, amp = 0.5, norm = 0;
      for (var o = 0; o < oct; o++) { s += amp * n2(x, y); norm += amp; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; amp *= 0.5; }
      return s / norm;
    }
    return { n2: n2, fbm: fbm };
  }

  function hash2(x, y, s) {
    var h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function sstep(a, b, x) { x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); }
  function hexRgb(h) { var v = parseInt(h.slice(1), 16); return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; }
  function palette(stops) {
    var P = stops.map(hexRgb), n = P.length;
    return function (t, c) {
      t -= Math.floor(t);
      var x = t * n, i = Math.floor(x), f = x - i, a = P[i % n], b = P[(i + 1) % n];
      f = f * f * (3 - 2 * f);
      c[0] = a[0] + (b[0] - a[0]) * f; c[1] = a[1] + (b[1] - a[1]) * f; c[2] = a[2] + (b[2] - a[2]) * f;
    };
  }
  function mixTo(c, r, g, b, k) { c[0] += (r - c[0]) * k; c[1] += (g - c[1]) * k; c[2] += (b - c[2]) * k; }
  function saturate(c, s) {
    var y = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
    c[0] = y + (c[0] - y) * s; c[1] = y + (c[1] - y) * s; c[2] = y + (c[2] - y) * s;
  }
  var STYLE = {
    pearl: {
      liquid: true, scale: 0.95, div: 3,
      pal: palette(['#ff8fd8', '#c98bff', '#8fb8ff', '#6ff0ff', '#9dffd6', '#fff09a', '#ffb3c8']),
      light: { bump: 0.6, shade: 0.25, spec: 0.7, pow: 30 },
      color: function (F, I, c) {
        var t = (F.f - 0.3) * 2.0 + F.r * 0.6 + F.along * 0.55;
        this.pal(t, c);
        var milk = sstep(0.55, 0.95, 0.5 + 0.5 * Math.sin(t * Math.PI * 2 + 1.3)) * 0.55;
        mixTo(c, 0.97, 0.95, 1, milk * (1.1 - 0.5 * I));
        saturate(c, 0.85 + 0.6 * I);
        F.h = F.f + 0.35 * F.r;
      }
    },
    oil: {
      liquid: true, scale: 1.25, div: 3,
      pal: palette(['#1530ff', '#00b4ff', '#00f0c8', '#3dff6a', '#d4ff2e', '#ffd21a', '#ff8a12', '#ff3d5a', '#d02cff', '#5b2cff']),
      light: { bump: 1.1, shade: 0.4, spec: 0.55, pow: 18 },
      color: function (F, I, c) {
        var t = (F.f - 0.3) * 1.7 + F.q * 0.5 + F.along * 0.3;
        this.pal(t, c);
        var dark = sstep(0.45, 0.15, F.r2);
        mixTo(c, 0.02, 0.03, 0.12, dark * 0.85);
        saturate(c, 1 + 0.35 * I);
        F.h = F.f + 0.5 * F.r2;
      }
    },
    streak: {
      liquid: false, scale: 1.2, div: 2,
      pal: palette(['#ff5fa8', '#ffa04d', '#ffee55', '#7dff8a', '#4de1ff', '#6f8bff', '#b46bff']),
      light: { bump: 0.5, shade: 0.18, spec: 0.5, pow: 40 },
      color: function (F, I, c) {
        var t = F.along * 3.2 + (F.f - 0.5) * 0.7;
        var band = Math.pow(0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 1.4), 1.6);
        this.pal(t * 1.1, c);
        var silver = 1 - band * (0.55 + 0.4 * I);
        mixTo(c, 0.86, 0.88, 0.92, silver);
        var glare = sstep(0.58, 0.78, F.f2), line = Math.pow(Math.abs(Math.cos((F.along * 9 + F.f * 0.6) * Math.PI)), 140);
        mixTo(c, 1, 1, 1, Math.min(1, glare * 0.6 + line * 0.7));
        F.h = band * 0.25 + F.f * 0.4;
      }
    },
    prism: {
      liquid: false, scale: 1.05, div: 4,
      pal: palette(['#ff9fe0', '#ffd9a8', '#9effe6', '#8fd6ff', '#c7a6ff']),
      light: { bump: 0.5, shade: 0.15, spec: 0.35, pow: 24 },
      color: function (F, I, c) {
        var t = F.along * 1.2 + (F.f - 0.5) * 1.5;
        this.pal(t, c);
        saturate(c, 1.05 + 0.5 * I);
        F.h = F.f;
      }
    }
  };

  function field(st, N, angle, I, nz) {
    var out = new Uint8ClampedArray(N * N * 4), c = [0, 0, 0], F = {}, S = STYLE[st], k = S.scale;
    var a = angle * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    var col = new Float32Array(N * N * 3), H = new Float32Array(N * N), x, y;
    for (y = 0; y < N; y++) {
      for (x = 0; x < N; x++) {
        var u = x / N, v = y / N, pu = u * k, pv = v * k;
        var qx = nz.fbm(pu + 3.1, pv + 7.7, 4), qy = nz.fbm(pu + 11.3, pv + 1.9, 4), rx, ry;
        if (S.liquid) {
          rx = nz.fbm(pu + 4 * qx + 1.7, pv + 4 * qy + 9.2, 4); ry = nz.fbm(pu + 4 * qx + 8.3, pv + 4 * qy + 2.8, 4);
          F.f = nz.fbm(pu + 4 * rx, pv + 4 * ry, 4);
        } else {
          rx = qx; ry = qy;
          F.f = nz.fbm(pu + 0.8 * qx, pv + 0.8 * qy, 4);
        }
        F.q = Math.sqrt(qx * qx + qy * qy); F.r = Math.sqrt(rx * rx + ry * ry); F.r2 = ry;
        F.f2 = nz.fbm(pu * 1.7 + 5.5, pv * 1.7 + 2.2, 3);
        F.along = u * ca + v * sa;
        S.color(F, I, c);
        var j = y * N + x;
        col[j * 3] = c[0]; col[j * 3 + 1] = c[1]; col[j * 3 + 2] = c[2]; H[j] = F.h;
      }
    }

    var Lg = S.light, lx = ca * 0.62, ly = sa * 0.62, lz = 0.78, hx = lx, hy = ly, hz = lz + 1, hl = Math.sqrt(hx * hx + hy * hy + hz * hz);
    hx /= hl; hy /= hl; hz /= hl;
    var gk = Lg.bump * N * 0.5 / 6;
    for (y = 0; y < N; y++) {
      for (x = 0; x < N; x++) {
        var i0 = y * N + x;
        var gx = (H[y * N + Math.min(N - 1, x + 1)] - H[y * N + Math.max(0, x - 1)]) * gk;
        var gy = (H[Math.min(N - 1, y + 1) * N + x] - H[Math.max(0, y - 1) * N + x]) * gk;
        var nl = Math.sqrt(gx * gx + gy * gy + 1), nx = -gx / nl, ny = -gy / nl, nzz = 1 / nl;
        var ndl = nx * lx + ny * ly + nzz * lz, ndh = Math.max(0, nx * hx + ny * hy + nzz * hz);
        var sh = 1 - Lg.shade + Lg.shade * 1.25 * ndl, sp = Lg.spec * Math.pow(ndh, Lg.pow);
        var o = i0 * 4;
        out[o] = (col[i0 * 3] * sh + sp) * 255; out[o + 1] = (col[i0 * 3 + 1] * sh + sp) * 255; out[o + 2] = (col[i0 * 3 + 2] * sh + sp) * 255;
        out[o + 3] = 255;
      }
    }
    return out;
  }

  var cache = {}, order = [], stats = { gen: 0, ms: 0 };
  function canvasOf(n) { var c = document.createElement('canvas'); c.width = c.height = n; return c; }

  function texture(o) {
    var style = STYLE[o.style] ? o.style : 'pearl';
    var size = Math.max(16, Math.round(o.size || 512));
    var I = clamp01((o.intensity === undefined ? 75 : o.intensity) / 100);
    var G = clamp01((o.grain || 0) / 100), SP = clamp01((o.sparkle || 0) / 100);
    var angle = o.angle || 0, seed = (o.seed | 0) || 1;
    var key = [style, size, Math.round(I * 100), Math.round(G * 100), Math.round(SP * 100), Math.round(angle), seed].join('|');
    if (cache[key]) return cache[key];

    var t0 = Date.now(), nz = makeNoise(seed);

    var N = Math.max(8, Math.round(size / STYLE[style].div)), half = canvasOf(N);
    half.getContext('2d').putImageData(new ImageData(field(style, N, angle, I, nz), N, N), 0, 0);
    var cv = canvasOf(size), ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(half, 0, 0, size, size);

    var img = ctx.getImageData(0, 0, size, size), d = img.data, x, y, i;
    var alpha = I <= 0 ? 0 : Math.min(255, (0.22 + 0.85 * I) * 255);
    var cs = Math.max(4, size / 46);
    var gc = 1 + Math.round(G * 2);
    var gAmp = G * 80;
    for (y = 0; y < size; y++) {
      for (x = 0; x < size; x++) {
        i = (y * size + x) * 4;
        var add = 0;
        if (style === 'prism') {
          var pa = (x + y) / cs, pb = (x - y) / cs, ia = Math.floor(pa), ib = Math.floor(pb), fa = pa - ia, fb = pb - ib;

          var facet = (fa > fb ? 1 : 0) + (fa + fb > 1 ? 2 : 0);
          add += [30, 12, -10, -28][facet] + (hash2(ia, ib, seed) - 0.5) * 30;
        }
        if (gAmp > 0) {
          var gx = (x / gc) | 0, gy = (y / gc) | 0, h0 = hash2(gx, gy, seed + 3);
          var emb = h0 - hash2(gx + 1, gy + 1, seed + 3);
          add += ((h0 - 0.5) * 0.9 + emb * 0.8) * gAmp;
        }
        if (add) { d[i] += add; d[i + 1] += add; d[i + 2] += add; }
        d[i + 3] = alpha;
      }
    }
    ctx.putImageData(img, 0, 0);

    if (SP > 0 && alpha > 0) {
      var R = rng(seed * 7 + 11), count = Math.round(SP * size * size * 0.0016);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var k = 0; k < count; k++) {
        var sx = R() * size, sy = R() * size, big = R(), r = (0.6 + big * big * 2.6) * size / 512 * 2;
        var g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 2.2);
        g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(sx - r * 2.2, sy - r * 2.2, r * 4.4, r * 4.4);
        if (big > 0.6) {
          ctx.fillStyle = 'rgba(255,255,255,.8)';
          ctx.fillRect(sx - r * 3, sy - 0.5, r * 6, 1);
          ctx.fillRect(sx - 0.5, sy - r * 3, 1, r * 6);
        }
      }
      ctx.restore();
    }

    cv.holoAlpha = alpha / 255;
    stats.gen++; stats.ms = Date.now() - t0;
    cache[key] = cv; order.push(key);
    while (order.length > 8) delete cache[order.shift()];
    return cv;
  }

  function clearCache() { cache = {}; order = []; }

  window.Holo = { STYLES: STYLES, texture: texture, clearCache: clearCache, stats: stats };
})();
