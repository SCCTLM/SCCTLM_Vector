

// Always publish on the global too: CEP runs with Node enabled, so `module` exists in the panel as well.
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module && module.exports) module.exports = api;
  root.GridEngine = api;
})(typeof window !== "undefined" ? window : this, function () {
  var UNIT = { pt: 1, px: 1, mm: 72 / 25.4, cm: 72 / 2.54, "in": 72 };
  var PHI = 0.6180339887;
  var EPS = 0.001;
  var MAX_LINES = 2000;

  function toPt(v, unit) { return (+v || 0) * (UNIT[unit] || 1); }
  function fromPt(v, unit) { return v / (UNIT[unit] || 1); }
  function clampInt(v, lo, hi) { v = Math.round(+v || 0); return v < lo ? lo : v > hi ? hi : v; }
  function round(v) { return Math.round(v * 1000) / 1000; }

  function tracks(start, len, n, g) {
    var out = [], size = (len - g * (n - 1)) / n, i, a;
    for (i = 0; i < n; i++) { a = start + i * (size + g); out.push([a, a + size]); }
    return out;
  }

  function build(spec, ab) {
    var u = spec.unit || "mm";
    var W = ab.width, H = ab.height;
    var mg = spec.margin || {};
    var m = { top: toPt(mg.top, u), right: toPt(mg.right, u), bottom: toPt(mg.bottom, u), left: toPt(mg.left, u) };
    var inner = { x: m.left, y: m.top, w: W - m.left - m.right, h: H - m.top - m.bottom };
    var g = Math.max(0, toPt(spec.gutter, u));
    var cols = clampInt(spec.columns, 1, 48);
    var rows = clampInt(spec.rows, 1, 48);
    var type = spec.type || "columns";
    var res = { lines: [], rects: [], cells: [], inner: inner, errors: [], artboard: { width: W, height: H } };
    var seenV = {}, seenH = {};

    function v(x, kind) {
      var k = Math.round(x * 100);
      if (seenV[k] || x < -EPS || x > W + EPS) return;
      seenV[k] = 1; res.lines.push({ x1: round(x), y1: 0, x2: round(x), y2: round(H), kind: kind });
    }
    function h(y, kind) {
      var k = Math.round(y * 100);
      if (seenH[k] || y < -EPS || y > H + EPS) return;
      seenH[k] = 1; res.lines.push({ x1: 0, y1: round(y), x2: round(W), y2: round(y), kind: kind });
    }

    if (inner.w <= 0 || inner.h <= 0 || m.top < 0 || m.left < 0 || m.right < 0 || m.bottom < 0) {
      res.errors.push({ key: "errMargin" });
      return res;
    }
    var useCols = type === "columns" || type === "modular";
    var useRows = type === "rows" || type === "modular";
    if (useCols && inner.w - g * (cols - 1) <= cols * EPS) {
      res.errors.push({ key: "errGutter", axis: "x", max: Math.floor(fromPt(inner.w / Math.max(1, cols - 1), u) * 10) / 10 });
      return res;
    }
    if (useRows && inner.h - g * (rows - 1) <= rows * EPS) {
      res.errors.push({ key: "errGutter", axis: "y", max: Math.floor(fromPt(inner.h / Math.max(1, rows - 1), u) * 10) / 10 });
      return res;
    }

    v(inner.x, "margin"); v(inner.x + inner.w, "margin");
    h(inner.y, "margin"); h(inner.y + inner.h, "margin");

    var cx = [[inner.x, inner.x + inner.w]], cy = [[inner.y, inner.y + inner.h]], i, j, t;

    if (useCols) { cx = tracks(inner.x, inner.w, cols, g); for (i = 0; i < cx.length; i++) { v(cx[i][0], "col"); v(cx[i][1], "col"); } }
    if (useRows) { cy = tracks(inner.y, inner.h, rows, g); for (i = 0; i < cy.length; i++) { h(cy[i][0], "row"); h(cy[i][1], "row"); } }

    if (type === "baseline") {
      var lead = toPt(spec.baseline, spec.baselineUnit || "pt");
      if (lead < 1) { res.errors.push({ key: "errBaseline" }); res.lines = []; return res; }
      for (t = inner.y; t <= inner.y + inner.h + EPS && res.lines.length < MAX_LINES; t += lead) h(t, "base");
    }
    if (type === "thirds") {
      for (i = 1; i < 3; i++) { v(inner.x + inner.w * i / 3, "aux"); h(inner.y + inner.h * i / 3, "aux"); }
    }
    if (type === "phi") {
      v(inner.x + inner.w * (1 - PHI), "aux"); v(inner.x + inner.w * PHI, "aux");
      h(inner.y + inner.h * (1 - PHI), "aux"); h(inner.y + inner.h * PHI, "aux");
    }
    if (type === "center") { v(inner.x + inner.w / 2, "aux"); h(inner.y + inner.h / 2, "aux"); }

    for (i = 0; i < cx.length; i++) for (j = 0; j < cy.length; j++)
      res.cells.push({ x: round(cx[i][0]), y: round(cy[j][0]), w: round(cx[i][1] - cx[i][0]), h: round(cy[j][1] - cy[j][0]) });

    var b = toPt(spec.bleed, u);
    if (b > 0) res.rects.push({ x: round(-b), y: round(-b), w: round(W + 2 * b), h: round(H + 2 * b), kind: "bleed" });

    return res;
  }

  function lit(x) {
    var t = typeof x, out, k, i;
    if (x === null || t === "undefined") return "null";
    if (t === "number") return isFinite(x) ? String(x) : "0";
    if (t === "boolean") return x ? "true" : "false";
    if (t === "string") return '"' + x.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r/g, "\\r").replace(/\n/g, "\\n").replace(/[\u2028\u2029]/g, " ") + '"';
    if (x instanceof Array) { out = []; for (i = 0; i < x.length; i++) out.push(lit(x[i])); return "[" + out.join(",") + "]"; }
    out = []; for (k in x) if (Object.prototype.hasOwnProperty.call(x, k)) out.push(lit(k) + ":" + lit(x[k]));
    return "{" + out.join(",") + "}";
  }

  return { build: build, toPt: toPt, fromPt: fromPt, serialize: lit, UNITS: UNIT };
});

(function (root, factory) {
  var api = factory(root.GridEngine);
  if (typeof module === "object" && module && module.exports) module.exports.GridSuggest = api;
  root.GridSuggest = api;
})(typeof window !== "undefined" ? window : this, function (E) {
  function r05(v) { return Math.max(0.5, Math.round(v * 2) / 2); }
  function r1(v) { return Math.max(1, Math.round(v)); }

  function classify(ab, rgb) {
    var ratio = ab.height / ab.width;
    var shape = ratio > 1.15 ? "portrait" : ratio < 0.87 ? "landscape" : "square";
    return { kind: rgb ? "screen" : "print", shape: shape };
  }

  function S(id, type, extra, base) {
    var s = { type: type, unit: base.unit, columns: 4, rows: 6, gutter: base.gutter, margin: base.margin, bleed: 0, baseline: 12 };
    for (var k in extra) s[k] = extra[k];
    return { id: id, spec: s };
  }

  function suggest(ab, rgb) {
    var c = classify(ab, rgb), out, base;
    if (c.kind === "print") {
      var shortMm = E.fromPt(Math.min(ab.width, ab.height), "mm");
      base = { unit: "mm", margin: r05(shortMm * 0.0715), gutter: r05(shortMm * 0.024) };
      if (c.shape === "portrait") out = [
        S("p-catalog", "modular", { columns: 4, rows: 6 }, base),
        S("p-magazine", "columns", { columns: 12, gutter: r05(base.gutter * 0.8) }, base),
        S("p-cover", "phi", {}, base)];
      else if (c.shape === "landscape") out = [
        S("p-brochure", "modular", { columns: 6, rows: 4 }, base),
        S("p-spread", "columns", { columns: 3 }, base),
        S("p-poster", "thirds", {}, base)];
      else out = [
        S("p-square", "modular", { columns: 3, rows: 3 }, base),
        S("p-2col", "columns", { columns: 2 }, base),
        S("p-sym", "center", {}, base)];
    } else {
      var shortPx = Math.min(ab.width, ab.height);
      base = { unit: "px", margin: r1(shortPx * 0.0556), gutter: r1(ab.width * 0.0125) };
      if (c.shape === "landscape") out = [
        S("s-web", "columns", { columns: 12, margin: r1(ab.width * 0.05) }, base),
        S("s-slide", "thirds", {}, base),
        S("s-dash", "modular", { columns: 6, rows: 4 }, base)];
      else out = [
        S("s-social", "thirds", {}, base),
        S("s-carousel", "columns", { columns: 3 }, base),
        S("s-logo", "center", {}, base)];
    }
    return { kind: c.kind, shape: c.shape, items: out };
  }

  return { suggest: suggest, classify: classify };
});

var LayoutGridI18N = {
  vi: {
    print: "In ấn", screen: "Màn hình", portrait: "dọc", landscape: "ngang", square: "vuông",
    sugFor: "Gợi ý cho {what}", current: "Lưới hiện tại", mine: "Của tôi",
    use: "Dùng", inUse: "Đang dùng", edit: "Chỉnh",
    thisAb: "Artboard này", allAb: "Tất cả ({n})",
    custom: "Tự chỉnh thông số", back: "Gợi ý",
    apply: "Áp dụng", update: "Cập nhật", clear: "Xóa lưới", clearConfirm: "Bấm lần nữa để xóa", save: "Lưu",
    cols: "cột", rows: "hàng", gutter: "Gutter", margin: "Lề", bleed: "Bleed", lead: "Dòng",
    t_columns: "Columns · lưới cột", t_rows: "Rows · lưới hàng", t_modular: "Modular · cột × hàng", t_baseline: "Baseline · lưới dòng chữ", t_thirds: "Rule of Thirds · chia 3", t_phi: "Golden Ratio · tỉ lệ vàng", t_center: "Center · trục giữa",
    "p-catalog": "Modular 4 × 6|Catalog, trang nhiều ảnh",
    "p-magazine": "12 cột|Tạp chí, bố cục linh hoạt",
    "p-cover": "Golden Ratio|Bìa sách, poster",
    "p-brochure": "Modular 6 × 4|Brochure ngang, profile",
    "p-spread": "3 cột|Trang ngang, nhiều chữ",
    "p-poster": "Rule of Thirds|Poster ngang có ảnh lớn",
    "p-square": "Modular 3 × 3|Catalog vuông, lookbook",
    "p-2col": "2 cột|Trang vuông có chữ",
    "p-sym": "Center|Bìa đối xứng, logo",
    "s-web": "12 cột|Web, slide 16:9",
    "s-slide": "Rule of Thirds|Slide có ảnh lớn",
    "s-dash": "Modular 6 × 4|Dashboard, bảng biểu",
    "s-social": "Rule of Thirds + lề an toàn|Post có chữ và ảnh",
    "s-carousel": "3 cột|Carousel, infographic",
    "s-logo": "Center|Logo, bố cục đối xứng",
    noDoc: "Chưa mở tài liệu nào. Mở hoặc tạo một file để bắt đầu.",
    applied: "Đã tạo {n} guide trên {a} artboard.", undo: "Hoàn tác", undone: "Đã hoàn tác.",
    cleared: "Đã xóa lưới trên {n} artboard.", nothingToClear: "Không có lưới bố cục nào để xóa.",
    saved: "Đã lưu vào \"Của tôi\".",
    errMargin: "Lề lớn hơn artboard. Giảm lề để còn vùng trống bên trong.",
    errGutter: "Gutter quá lớn. Đặt nhỏ hơn {max} {u} hoặc bớt số {axis}.",
    errBaseline: "Khoảng dòng phải từ 1 pt trở lên.", axisX: "cột", axisY: "hàng",
    errHost: "Illustrator báo lỗi: {msg}",
    dragHint: "Kéo tay nắm hồng để đổi lề, xanh để đổi gutter. Chọn tay nắm rồi dùng phím ← →.",
    guides: "{n} guide",
    hMargin: "Lề", hGutter: "Gutter"
  },
  en: {
    print: "Print", screen: "Screen", portrait: "portrait", landscape: "landscape", square: "square",
    sugFor: "Suggested for {what}", current: "Current grid", mine: "Mine",
    use: "Use", inUse: "In use", edit: "Edit",
    thisAb: "This artboard", allAb: "All ({n})",
    custom: "Customize", back: "Suggestions",
    apply: "Apply", update: "Update", clear: "Remove grid", clearConfirm: "Click again to remove", save: "Save",
    cols: "columns", rows: "rows", gutter: "Gutter", margin: "Margin", bleed: "Bleed", lead: "Leading",
    t_columns: "Columns", t_rows: "Rows", t_modular: "Modular", t_baseline: "Baseline", t_thirds: "Thirds", t_phi: "Phi", t_center: "Center",
    "p-catalog": "Modular 4 × 6|Catalogs, image-heavy pages",
    "p-magazine": "12 columns|Magazines, flexible layouts",
    "p-cover": "Golden section|Book covers, posters",
    "p-brochure": "Modular 6 × 4|Landscape brochures, profiles",
    "p-spread": "3 columns|Wide pages with text",
    "p-poster": "Thirds|Landscape posters with a hero image",
    "p-square": "Modular 3 × 3|Square catalogs, lookbooks",
    "p-2col": "2 columns|Square pages with text",
    "p-sym": "Center axes|Symmetric covers, logos",
    "s-web": "12 columns|Web, 16:9 slides",
    "s-slide": "Thirds|Slides with a large image",
    "s-dash": "Modular 6 × 4|Dashboards, tables",
    "s-social": "Thirds + safe zone|Posts with text and image",
    "s-carousel": "3 columns|Carousels, infographics",
    "s-logo": "Center axes|Logos, symmetric layouts",
    noDoc: "No document open. Open or create a file to start.",
    applied: "Created {n} guides on {a} artboard(s).", undo: "Undo", undone: "Undone.",
    cleared: "Removed the grid from {n} artboard(s).", nothingToClear: "There is no SCCTLM grid to remove.",
    saved: "Saved to \"Mine\".",
    errMargin: "Margins are larger than the artboard. Reduce them to leave space inside.",
    errGutter: "Gutter is too wide. Use less than {max} {u} or fewer {axis}.",
    errBaseline: "Leading must be at least 1 pt.", axisX: "columns", axisY: "rows",
    errHost: "Illustrator reported an error: {msg}",
    dragHint: "Drag the pink handle for margins, the blue one for gutter. Select a handle and use ← →.",
    guides: "{n} guides",
    hMargin: "Margin", hGutter: "Gutter"
  }
};

(function () {
  "use strict";
  var E = window.GridEngine, G = window.GridSuggest;
  var ROOT = document.getElementById("lg-card");
  if (!ROOT || !E || !G) return;
  var $ = function (id) { return document.getElementById("lg-" + id); };
  var NS = "http://www.w3.org/2000/svg";
  var CEP = window.__adobe_cep__ || null;

  var TYPES = ["columns", "rows", "modular", "baseline", "thirds", "phi", "center"];
  var STEP = { mm: 0.5, px: 1, pt: 1, "in": 0.05 };
  var DEFAULT_SPEC = { type: "columns", unit: "mm", columns: 4, rows: 6, gutter: 5, margin: 15, bleed: 0, baseline: 12 };

  var state = load("scctlm.layoutgrid.v1", null) || { lang: "vi", target: "active", screen: "home", spec: clone(DEFAULT_SPEC) };
  var mine = load("scctlm.layoutgrid.mine", []);
  var info = null, hover = null, lastUndo = null, clearArmed = 0, drag = null;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {   } }
  function persist() { save("scctlm.layoutgrid.v1", state); }
  function t(key, vars) {
    var s = (LayoutGridI18N[state.lang] && LayoutGridI18N[state.lang][key]) || LayoutGridI18N.vi[key] || key;
    if (vars) for (var k in vars) s = s.split("{" + k + "}").join(vars[k]);
    return s;
  }
  function fmt(v) { var s = String(Math.round(v * 100) / 100); return state.lang === "vi" ? s.replace(".", ",") : s; }
  function el(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function snap(v, unit) { var s = STEP[unit] || 1; return Math.round(Math.round(v / s) * s * 100) / 100; }
  function hasCols(type) { return type === "columns" || type === "modular"; }
  function hasRows(type) { return type === "rows" || type === "modular"; }

  function normalize(s) {
    var o = clone(DEFAULT_SPEC);
    for (var k in s) if (s[k] !== undefined && s[k] !== null) o[k] = s[k];
    if (typeof o.margin === "object") o.margin = +o.margin.top || 0;
    return o;
  }
  function engineSpec(s) {
    var m = +s.margin || 0;
    return { type: s.type, unit: s.unit, columns: s.columns, rows: s.rows, gutter: +s.gutter || 0, baseline: +s.baseline || 12, baselineUnit: "pt",
      bleed: +s.bleed || 0, margin: { top: m, right: m, bottom: m, left: m } };
  }
  function sameSpec(a, b) {
    if (!a || !b) return false;
    var ks = ["type", "unit", "gutter", "margin", "bleed"];
    if (hasCols(a.type)) ks.push("columns");
    if (hasRows(a.type)) ks.push("rows");
    if (a.type === "baseline") ks.push("baseline");
    for (var i = 0; i < ks.length; i++) if (String(a[ks[i]]) !== String(b[ks[i]])) return false;
    return true;
  }
  function summary(s) {
    var p = [];
    if (hasCols(s.type)) p.push(s.columns + " " + t("cols"));
    if (hasRows(s.type)) p.push(s.rows + " " + t("rows"));
    if (!hasCols(s.type) && !hasRows(s.type)) p.push(t("t_" + s.type));
    if (hasCols(s.type) || hasRows(s.type)) p.push(t("gutter").toLowerCase() + " " + fmt(s.gutter));
    p.push(t("margin").toLowerCase() + " " + fmt(s.margin) + " " + s.unit);
    return p.join(" · ");
  }

  var BR = window.Bridge && window.Bridge.available && window.Bridge.layoutGridCall ? window.Bridge : null;
  var host = BR ? {
    call: function (script, cb) {
      BR.layoutGridCall(script).then(cb, function (e) { cb({ ok: false, reason: "error", msg: (e && e.message) || String(e) }); });
    }
  } : CEP ? {
    call: function (script, cb) {
      CEP.evalScript(script, function (r) { var o; try { o = JSON.parse(r); } catch (e) { o = { ok: false, reason: "error", msg: String(r) }; } cb(o); });
    }
  } : (function () {
    // Outside Illustrator there is no document to read or write.
    return {
      call: function (script, cb) { setTimeout(function () { cb({ ok: false, reason: "offline", msg: "Chưa kết nối được Illustrator. Mở panel trong Illustrator rồi thử lại." }); }, 0); }
    };
  })();

  function applyTheme() {   }

  function activeAb() {
    if (info && info.ok && info.artboards.length) return info.artboards[Math.max(0, info.active)] || info.artboards[0];
    return { i: 0, name: "A4", w: 595.2756, h: 841.8898, hasGrid: false, note: "" };
  }
  function abSize(ab) { return { width: ab.w, height: ab.h }; }
  function currentSpec(ab) { if (!ab.hasGrid || !ab.note) return null; try { return normalize(JSON.parse(ab.note)); } catch (e) { return null; } }
  function targets() { if (!info || !info.ok) return []; return state.target === "all" ? info.artboards : [activeAb()]; }
  function targetHasGrid() { return targets().some(function (a) { return a.hasGrid; }); }

  function typeIcon(type, cls) {
    var s = el("svg", { viewBox: "0 0 24 30", "class": cls || "", "aria-hidden": "true" }), i;
    el("rect", { "class": "p", x: 1.5, y: 1.5, width: 21, height: 27, rx: 1.5, fill: "#1F1E1D", stroke: "#4a4846" }, s);
    function L(a, b, c, d) { el("line", { "class": "l", x1: a, y1: b, x2: c, y2: d, stroke: "#64D5F0" }, s); }
    if (type === "columns") for (i = 0; i < 4; i++) { L(4 + i * 4.5, 4, 4 + i * 4.5, 26); L(7 + i * 4.5, 4, 7 + i * 4.5, 26); }
    if (type === "rows") for (i = 0; i < 4; i++) { L(4, 4 + i * 6, 20, 4 + i * 6); L(4, 8 + i * 6, 20, 8 + i * 6); }
    if (type === "modular") { for (i = 0; i < 3; i++) { L(4 + i * 6, 4, 4 + i * 6, 26); L(8 + i * 6, 4, 8 + i * 6, 26); } for (i = 0; i < 4; i++) { L(4, 4 + i * 6, 20, 4 + i * 6); L(4, 8 + i * 6, 20, 8 + i * 6); } }
    if (type === "baseline") for (i = 0; i < 10; i++) L(4, 4 + i * 2.4, 20, 4 + i * 2.4);
    if (type === "thirds") { L(9, 1.5, 9, 28.5); L(15, 1.5, 15, 28.5); L(1.5, 11, 22.5, 11); L(1.5, 19, 22.5, 19); }
    if (type === "phi") { L(9.5, 1.5, 9.5, 28.5); L(14.5, 1.5, 14.5, 28.5); L(1.5, 12, 22.5, 12); L(1.5, 18, 22.5, 18); }
    if (type === "center") { L(12, 1.5, 12, 28.5); L(1.5, 15, 22.5, 15); }
    return s;
  }

  function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }

  function drawGrid(svg, layer, spec, ab) {
    while (layer.firstChild) layer.removeChild(layer.firstChild);
    var res = E.build(engineSpec(spec), abSize(ab));
    var bleedPt = res.rects.length ? -res.rects[0].x : 0, pad = Math.max(ab.w, ab.h) * 0.02 + bleedPt;
    svg.setAttribute("viewBox", [-pad, -pad, ab.w + 2 * pad, ab.h + 2 * pad].join(" "));
    if (bleedPt) el("rect", { x: -bleedPt, y: -bleedPt, width: ab.w + 2 * bleedPt, height: ab.h + 2 * bleedPt, fill: "none", stroke: "#D984F7", "stroke-dasharray": "4 3", "vector-effect": "non-scaling-stroke" }, layer);
    el("rect", { x: 0, y: 0, width: ab.w, height: ab.h, fill: cssVar("--paper") }, layer);
    if (res.errors.length) return res;
    if (hasCols(spec.type) || hasRows(spec.type))
      res.cells.forEach(function (c) { el("rect", { x: c.x, y: c.y, width: c.w, height: c.h, fill: cssVar("--g-cell") }, layer); });
    var guide = cssVar("--g-guide"), margin = cssVar("--g-margin");
    res.lines.forEach(function (l) {
      el("line", { x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2, stroke: l.kind === "margin" ? margin : guide, "stroke-width": l.kind === "base" ? 0.6 : 1,
        opacity: l.kind === "base" ? 0.7 : 1, "vector-effect": "non-scaling-stroke" }, layer);
    });
    document.dispatchEvent(new CustomEvent("layoutgrid-drawn", { detail: { svg: svg, layer: layer, spec: spec, ab: ab, res: res } }));
    return res;
  }

  function renderHeader() {
    var edit = state.screen === "edit";
    $("backBtn").hidden = !edit; $("brand").hidden = edit; $("unit").hidden = !edit;
    $("langBtn").textContent = state.lang === "vi" ? "EN" : "VI";
    var line = $("docLine"); line.innerHTML = "";
    if (!info) return;
    if (!info.ok) { line.textContent = info.reason === "nodoc" ? t("noDoc") : info.reason === "offline" ? info.msg : t("errHost", { msg: info.msg || "" }); return; }
    var ab = activeAb(), u = edit ? state.spec.unit : (info.rgb ? "px" : "mm");
    var sp = document.createElement("span");
    sp.textContent = ab.name + " · " + fmt(E.fromPt(ab.w, u)) + " × " + fmt(E.fromPt(ab.h, u)) + " " + u;
    line.appendChild(sp);
    var k = document.createElement("span"); k.className = "pill"; k.textContent = t(info.rgb ? "screen" : "print"); line.appendChild(k);
  }

  function status(msg, kind, undoFn) {
    var s = $("status"); s.innerHTML = ""; s.className = "status" + (kind ? " " + kind : "");
    var sp = document.createElement("span"); sp.textContent = msg; s.appendChild(sp);
    if (undoFn) { var b = document.createElement("button"); b.type = "button"; b.textContent = t("undo"); b.onclick = undoFn; s.appendChild(b); }
  }

  function sugRow(opts) {
    var row = document.createElement("div");
    row.className = "sug"; row.tabIndex = 0; row.setAttribute("role", "listitem");
    var ic = typeIcon(opts.spec.type, "ic"); row.appendChild(ic);
    var tx = document.createElement("div"); tx.className = "tx";
    var b = document.createElement("b"); b.textContent = opts.title; tx.appendChild(b);
    var sm = document.createElement("small"); sm.textContent = opts.sub; tx.appendChild(sm);
    row.appendChild(tx);
    var act = document.createElement("button"); act.type = "button";
    if (opts.inUse) { act.className = "act done"; act.textContent = "✓ " + t("inUse"); act.disabled = true; }
    else if (opts.editOnly) { act.className = "act sec"; act.textContent = t("edit"); }
    else { act.className = "act"; act.textContent = t("use"); }
    row.appendChild(act);
    if (opts.onDelete) {
      var x = document.createElement("button"); x.type = "button"; x.className = "x"; x.textContent = "×"; x.setAttribute("aria-label", "Delete");
      x.onclick = function (e) { e.stopPropagation(); opts.onDelete(); }; row.appendChild(x);
    }
    var go = function () { if (opts.editOnly) openEdit(opts.spec); else if (!opts.inUse) applySpec(opts.spec); };
    act.onclick = function (e) { e.stopPropagation(); go(); };
    row.onclick = go;
    row.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } };
    row.onmouseenter = row.onfocus = function () { hover = opts.spec; renderHomePreview(); };
    return row;
  }

  function renderHome() {
    var ab = activeAb(), cur = currentSpec(ab), sug = G.suggest(abSize(ab), !!(info && info.rgb));
    $("sugTitle").textContent = t("sugFor", { what: t(sug.kind) + " · " + t(sug.shape) });
    var list = $("sugList"); list.innerHTML = "";
    if (cur && !sug.items.some(function (s) { return sameSpec(s.spec, cur); }))
      list.appendChild(sugRow({ spec: cur, title: t("current"), sub: summary(cur), editOnly: true }));
    sug.items.forEach(function (s) {
      var parts = t(s.id).split("|");
      list.appendChild(sugRow({ spec: s.spec, title: parts[0], sub: parts[1], inUse: sameSpec(s.spec, cur) }));
    });
    var mineShown = mine.slice(0, 2);
    if (mineShown.length) {
      var lab = document.createElement("div"); lab.className = "sub-lab"; lab.textContent = t("mine"); list.appendChild(lab);
      mineShown.forEach(function (m) {
        list.appendChild(sugRow({ spec: m.spec, title: t("t_" + m.spec.type), sub: summary(m.spec), inUse: sameSpec(m.spec, cur),
          onDelete: function () { mine = mine.filter(function (x) { return x.id !== m.id; }); save("scctlm.layoutgrid.mine", mine); renderHome(); } }));
      });
    }
    list.onmouseleave = function () { hover = null; renderHomePreview(); };
    $("tActive").textContent = t("thisAb");
    $("tAll").textContent = t("allAb", { n: info && info.ok ? info.artboards.length : 1 });
    Array.prototype.forEach.call(ROOT.querySelectorAll("input[name=lg-target]"), function (r) { r.checked = r.value === state.target; });
    renderHomePreview();
  }

  function renderHomePreview() {
    var ab = activeAb(), cur = currentSpec(ab), sug = G.suggest(abSize(ab), !!(info && info.rgb));
    var spec = hover || cur || sug.items[0].spec, svg = $("homePv");
    var res = drawGrid(svg, svg, spec, ab);
    $("homeMeta").textContent = res.errors.length ? "" : t("guides", { n: res.lines.length + res.rects.length }) + " · " + summary(spec);
  }

  function openEdit(spec) {
    var ab = activeAb();
    state.spec = normalize(spec || currentSpec(ab) || G.suggest(abSize(ab), !!(info && info.rgb)).items[0].spec);
    state.screen = "edit"; status("");
    render();
  }

  function buildTypes() {
    var box = $("types"); box.innerHTML = "";
    TYPES.forEach(function (ty) {
      var lab = document.createElement("label"); lab.className = "type"; lab.title = t("t_" + ty); lab.dataset.t = ty;
      var inp = document.createElement("input"); inp.type = "radio"; inp.name = "lg-gtype"; inp.value = ty; inp.setAttribute("aria-label", t("t_" + ty));
      inp.onchange = function () { state.spec.type = ty; renderEdit(); };
      lab.appendChild(inp); lab.appendChild(typeIcon(ty)); box.appendChild(lab);
    });
  }

  function renderEdit(fromDrag) {
    var s = state.spec, ab = activeAb();
    Array.prototype.forEach.call(ROOT.querySelectorAll(".type"), function (n) {
      var on = n.dataset.t === s.type; n.classList.toggle("on", on); n.querySelector("input").checked = on;
    });
    $("colStep").hidden = !hasCols(s.type); $("rowStep").hidden = !hasRows(s.type);
    $("colStep").querySelector("output").textContent = s.columns + " " + t("cols");
    $("rowStep").querySelector("output").textContent = s.rows + " " + t("rows");
    $("vGutter").hidden = !(hasCols(s.type) || hasRows(s.type));
    $("vLead").hidden = s.type !== "baseline";
    $("unit").value = s.unit;
    ["gutter", "margin", "bleed", "baseline"].forEach(function (k) { if (document.activeElement !== $(k)) $(k).value = s[k]; });

    var svg = $("editPv"), res = drawGrid(svg, $("gridLayer"), s, ab);
    placeHandles(res, ab);

    var err = res.errors[0];
    Array.prototype.forEach.call(ROOT.querySelectorAll(".v"), function (v) { v.classList.remove("bad"); });
    if (err) {
      $("error").hidden = false;
      $("error").textContent = t(err.key, { max: fmt(err.max || 0), u: s.unit, axis: t(err.axis === "y" ? "axisY" : "axisX") });
      (err.key === "errGutter" ? ["gutter"] : err.key === "errMargin" ? ["margin"] : ["baseline"]).forEach(function (id) { $(id).parentNode.classList.add("bad"); });
    } else $("error").hidden = true;
    $("editMeta").textContent = err ? "" : t("guides", { n: res.lines.length + res.rects.length });
    $("applyBtn").textContent = targetHasGrid() ? t("update") : t("apply");
    $("applyBtn").disabled = !!err || !(info && info.ok);
    $("clearBtn").disabled = !(info && info.ok);
    if (!fromDrag) persist();
  }

  function placeHandles(res, ab) {
    var svg = $("editPv"), vb = svg.viewBox.baseVal, w = svg.clientWidth || 200, h = svg.clientHeight || 200;
    var k = Math.max(vb.width / w, vb.height / h), s = state.spec, err = res.errors.length > 0;
    var hm = $("hMargin"), hg = $("hGutter"), mPt = E.toPt(s.margin, s.unit), gPt = E.toPt(s.gutter, s.unit);
    hm.classList.toggle("hidden", err);
    hm.setAttribute("width", 9 * k); hm.setAttribute("height", 26 * k);
    hm.setAttribute("x", mPt - 4.5 * k); hm.setAttribute("y", ab.h / 2 - 13 * k);
    hm.setAttribute("aria-label", t("hMargin")); hm.setAttribute("aria-valuenow", s.margin);
    var showG = !err && hasCols(s.type) && s.columns >= 2;
    hg.classList.toggle("hidden", !showG);
    if (showG) {
      var inner = res.inner, colW = (inner.w - gPt * (s.columns - 1)) / s.columns;
      hg.setAttribute("width", 9 * k); hg.setAttribute("height", 26 * k);
      hg.setAttribute("x", inner.x + colW + gPt - 4.5 * k); hg.setAttribute("y", inner.y + 8 * k);
      hg.setAttribute("aria-label", t("hGutter")); hg.setAttribute("aria-valuenow", s.gutter);
    }
  }

  function toSvg(e) {
    var svg = $("editPv"), p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    return p.matrixTransform(svg.getScreenCTM().inverse());
  }

  function showTip(kind) {
    var s = state.spec, tip = $("dragTip");
    tip.hidden = false;
    tip.textContent = (kind === "margin" ? t("hMargin") : t("hGutter")) + " " + fmt(kind === "margin" ? s.margin : s.gutter) + " " + s.unit;
  }

  function wireHandle(id, kind) {
    var h = $(id);
    h.addEventListener("pointerdown", function (e) {
      e.preventDefault(); h.setPointerCapture(e.pointerId); h.focus();
      var p = toSvg(e);
      drag = { kind: kind, x0: p.x, g0: E.toPt(state.spec.gutter, state.spec.unit) };
      showTip(kind);
    });
    h.addEventListener("pointermove", function (e) {
      if (!drag || drag.kind !== kind) return;
      var p = toSvg(e), ab = activeAb(), s = state.spec;
      if (kind === "margin") s.margin = snap(E.fromPt(Math.max(0, Math.min(p.x, Math.min(ab.w, ab.h) * 0.45)), s.unit), s.unit);
      else s.gutter = snap(E.fromPt(Math.max(0, drag.g0 + (p.x - drag.x0)), s.unit), s.unit);
      showTip(kind); renderEdit(true);
    });
    var end = function () { if (!drag) return; drag = null; $("dragTip").hidden = true; persist(); };
    h.addEventListener("pointerup", end); h.addEventListener("pointercancel", end);
    h.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      var s = state.spec, st = (STEP[s.unit] || 1) * (e.shiftKey ? 10 : 1);
      s[kind] = Math.max(0, snap(s[kind] + d * st, s.unit));
      showTip(kind); renderEdit();
      clearTimeout(h._tipT); h._tipT = setTimeout(function () { $("dragTip").hidden = true; }, 900);
    });
  }

  function refresh(cb) {
    host.call("SCCTLMLayout.info()", function (r) {
      var changed = JSON.stringify(r) !== JSON.stringify(info);
      info = r; if (changed) render(); if (cb) cb();
    });
  }

  function applySpec(spec) {
    var tg = targets(); if (!tg.length) return;
    var note = JSON.stringify(spec), jobs = [], bad = null;
    var prev = tg.map(function (a) { return { i: a.i, note: a.hasGrid ? a.note : "" }; });
    tg.forEach(function (ab) {
      var r = E.build(engineSpec(spec), abSize(ab));
      if (r.errors.length) { bad = bad || ab.name; return; }
      jobs.push({ i: ab.i, lines: r.lines.map(function (l) { return { x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2 }; }), rects: r.rects, note: note });
    });
    if (bad) { status(bad + ": " + t("errMargin"), "err"); return; }
    host.call("SCCTLMLayout.apply(" + E.serialize(E.serialize(jobs)) + ")", function (r) {
      if (!r.ok) { status(t("errHost", { msg: r.msg || r.reason }), "err"); return; }
      lastUndo = prev;
      status(t("applied", { n: r.guides, a: r.artboards }), "ok", undoLast);
      hover = null; refresh(function () { render(); });
    });
  }

  function undoLast() {
    var prev = lastUndo; if (!prev) return; lastUndo = null;
    var restore = [], wipe = [];
    prev.forEach(function (p) {
      var ab = info.artboards[p.i]; if (!ab) return;
      if (p.note) {
        var s; try { s = normalize(JSON.parse(p.note)); } catch (e) { return; }
        var r = E.build(engineSpec(s), abSize(ab));
        restore.push({ i: p.i, lines: r.lines.map(function (l) { return { x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2 }; }), rects: r.rects, note: p.note });
      } else wipe.push(p.i);
    });
    var finish = function () { status(t("undone")); refresh(function () { render(); }); };
    var doWipe = function () { if (wipe.length) host.call("SCCTLMLayout.clear(" + E.serialize("[" + wipe.join(",") + "]") + ")", finish); else finish(); };
    if (restore.length) host.call("SCCTLMLayout.apply(" + E.serialize(E.serialize(restore)) + ")", doWipe); else doWipe();
  }

  function doClear() {
    var btn = $("clearBtn");
    if (!clearArmed) {
      clearArmed = setTimeout(function () { clearArmed = 0; btn.classList.remove("danger"); btn.innerHTML = btn._icon; }, 3000);
      btn._icon = btn.innerHTML; btn.classList.add("danger"); btn.textContent = t("clearConfirm"); return;
    }
    clearTimeout(clearArmed); clearArmed = 0; btn.classList.remove("danger"); btn.innerHTML = btn._icon;
    var idx = state.target === "all" ? "[]" : "[" + activeAb().i + "]";
    host.call("SCCTLMLayout.clear(" + E.serialize(idx) + ")", function (r) {
      if (!r.ok) status(t("errHost", { msg: r.msg || r.reason }), "err");
      else if (!r.removed) status(t("nothingToClear"));
      else status(t("cleared", { n: r.removed }), "ok");
      lastUndo = null; refresh(function () { render(); });
    });
  }

  function render() {
    Array.prototype.forEach.call(ROOT.querySelectorAll("[data-i18n]"), function (n) { n.textContent = t(n.getAttribute("data-i18n")); });
    $("saveBtn").title = t("save"); $("clearBtn").title = t("clear");
    var edit = state.screen === "edit";
    $("home").hidden = edit; $("edit").hidden = !edit;
    $("homeActions").hidden = edit; $("editActions").hidden = !edit;
    renderHeader();
    if (edit) { if (!$("types").firstChild) buildTypes(); renderEdit(); } else renderHome();
  }

  function wireStepper(id) {
    Array.prototype.forEach.call($(id).querySelectorAll("button"), function (b) {
      b.onclick = function () {
        var k = $(id).getAttribute("data-k"), s = state.spec;
        s[k] = Math.max(1, Math.min(48, s[k] + (+b.getAttribute("data-d"))));
        renderEdit();
      };
    });
  }

  function init() {
    applyTheme();
    if (CEP) try { CEP.addEventListener("com.adobe.csxs.events.ThemeColorChanged", function () { applyTheme(); render(); }); } catch (e) {   }
    state.spec = normalize(state.spec || DEFAULT_SPEC);

    $("langBtn").onclick = function () { state.lang = state.lang === "vi" ? "en" : "vi"; persist(); buildTypes(); status(""); render(); };
    $("backBtn").onclick = function () { state.screen = "home"; persist(); status(""); render(); };
    $("customBtn").onclick = function () { openEdit(hover || null); };
    $("applyBtn").onclick = function () { applySpec(normalize(state.spec)); };
    $("clearBtn").onclick = doClear;
    $("saveBtn").onclick = function () {
      mine.unshift({ id: "u" + Date.now(), spec: normalize(state.spec) }); mine = mine.slice(0, 6);
      save("scctlm.layoutgrid.mine", mine); status(t("saved"), "ok");
    };
    $("unit").onchange = function () {
      var s = state.spec, prev = s.unit, next = $("unit").value;
      ["gutter", "margin", "bleed"].forEach(function (k) { s[k] = snap(E.fromPt(E.toPt(s[k], prev), next), next); });
      s.unit = next; renderHeader(); renderEdit();
    };
    ["gutter", "margin", "bleed", "baseline"].forEach(function (k) {
      $(k).oninput = function () { var v = parseFloat($(k).value); state.spec[k] = isFinite(v) ? v : 0; renderEdit(); };
    });
    Array.prototype.forEach.call(ROOT.querySelectorAll("input[name=lg-target]"), function (r) {
      r.onchange = function () { state.target = r.value; persist(); render(); };
    });
    wireStepper("colStep"); wireStepper("rowStep");
    wireHandle("hMargin", "margin"); wireHandle("hGutter", "gutter");
    window.addEventListener("resize", function () { if (state.screen === "edit") renderEdit(true); });

    document.addEventListener("tab-changed", function () {
      if (ROOT.offsetParent === null) return;
      render(); refresh();
    });
    buildTypes(); render(); refresh();
    if (CEP) {
      // Event-driven refresh only: a background timer would keep waking Illustrator while the user draws.
      var wake = function () { if (!document.hidden && !drag && ROOT.offsetParent !== null) refresh(); };
      window.addEventListener("focus", wake);
      document.addEventListener("visibilitychange", wake);
      ROOT.addEventListener("mouseenter", wake);
    }
  }

  init();
})();
