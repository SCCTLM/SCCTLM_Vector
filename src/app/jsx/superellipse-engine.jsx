

var SUPERELLIPSE_MAX_ITEMS = 500;

function superellipseUnit(doc) {
  try {
    var u = doc.rulerUnits;
    if (u === RulerUnits.Millimeters) return "mm";
    if (u === RulerUnits.Centimeters) return "cm";
    if (u === RulerUnits.Inches) return "in";
    if (u === RulerUnits.Picas) return "pc";
    if (u === RulerUnits.Pixels) return "px";
  } catch (ignore) {   }
  return "pt";
}

function superellipseCollect(list, out, stat) {
  for (var i = 0; i < list.length; i++) {
    var it = list[i], t = it.typename;
    if (t === "GroupItem") { superellipseCollect(it.pageItems, out, stat); continue; }
    if (t !== "PathItem" || it.locked || it.hidden || it.guides || it.clipping ||
        (it.parent && it.parent.typename === "CompoundPathItem")) { stat.skipped++; continue; }
    if (out.length >= SUPERELLIPSE_MAX_ITEMS) { stat.skipped++; continue; }
    out.push(it);
  }
}

function superellipseSelection(doc) {
  var sel = doc.selection, out = [], stat = { skipped: 0 };
  if (!sel || sel.typename) return { items: out, skipped: 0, textSelected: !!(sel && sel.typename) };
  superellipseCollect(sel, out, stat);
  return { items: out, skipped: stat.skipped, textSelected: false };
}

function superellipseBounds(item) {
  var g = item.geometricBounds;
  return { L: g[0], T: g[1], R: g[2], B: g[3], w: g[2] - g[0], h: g[1] - g[3] };
}

function superellipseWithDocCoords(fn) {
  var prev = app.coordinateSystem;
  app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
  try { return fn(); } finally { app.coordinateSystem = prev; }
}

function superellipseCapture(item, b) {
  var pp = item.pathPoints;
  if (pp.length > Superellipse.MAX_ORIG_POINTS) return null;
  var pts = [];
  for (var i = 0; i < pp.length; i++) {
    var p = pp[i], a = p.anchor, l = p.leftDirection, r = p.rightDirection;
    pts.push([a[0], a[1], l[0], l[1], r[0], r[1], p.pointType === PointType.SMOOTH ? 1 : 0]);
  }
  var norm = Superellipse.normalisePoints(pts, b.L, b.T, b.R, b.B);
  return norm ? { c: item.closed ? 1 : 0, p: norm } : null;
}

function superellipseSetPoints(item, pts, closed) {
  var anchors = [], i;
  for (i = 0; i < pts.length; i++) anchors.push([pts[i][0], pts[i][1]]);
  item.setEntirePath(anchors);
  item.closed = !!closed;
  var pp = item.pathPoints;
  for (i = 0; i < pts.length && i < pp.length; i++) {
    pp[i].pointType = pts[i][6] ? PointType.SMOOTH : PointType.CORNER;
    pp[i].leftDirection = [pts[i][2], pts[i][3]];
    pp[i].rightDirection = [pts[i][4], pts[i][5]];
  }
}

function superellipseNodesToPoints(nodes, cx, cy) {
  var out = [];
  for (var i = 0; i < nodes.length; i++) {
    var nd = nodes[i];
    out.push([cx + nd.a[0], cy + nd.a[1], cx + nd.l[0], cy + nd.l[1], cx + nd.r[0], cy + nd.r[1], nd.k === "s" ? 1 : 0]);
  }
  return out;
}

function superellipseDefaultStyle(doc, item) {
  try {
    item.filled = doc.defaultFilled;
    if (doc.defaultFilled) item.fillColor = doc.defaultFillColor;
    item.stroked = doc.defaultStroked;
    if (doc.defaultStroked) {
      item.strokeColor = doc.defaultStrokeColor;
      item.strokeWidth = doc.defaultStrokeWidth;
    }
  } catch (ignore) {   }
}

function superellipseInspect() {
  try {
    if (app.documents.length === 0) return JSON.stringify({ ok: true, hasDoc: false, count: 0 });
    var doc = app.activeDocument;
    var s = superellipseSelection(doc), res = {
      ok: true, hasDoc: true, unit: superellipseUnit(doc), count: s.items.length,
      skipped: s.skipped, textSelected: s.textSelected, tagged: 0, canRestore: 0
    };
    for (var i = 0; i < s.items.length; i++) {
      var m = Superellipse.decodeTag(s.items[i].note);
      if (m) { res.tagged++; if (m.orig) res.canRestore++; }
      if (i === 0) {
        var b = superellipseBounds(s.items[0]);
        res.w = b.w; res.h = b.h;
        res.params = m ? { mode: m.mode, n: m.n, r: m.r, prec: m.prec } : null;

        res.sig = s.items.length + "|" + Math.round(b.L * 10) + "|" + Math.round(b.T * 10) + "|" +
                  Math.round(b.w * 10) + "|" + Math.round(b.h * 10);
      }
    }
    return JSON.stringify(res);
  } catch (e) {
    return JSON.stringify({ ok: false, error: e && e.message ? e.message : String(e) });
  }
}

function superellipseApply(jobJson) {
  try {
    if (app.documents.length === 0) return JSON.stringify({ ok: false, reason: "nodoc" });
    var job = JSON.parse(jobJson);
    var doc = app.activeDocument, s = superellipseSelection(doc);
    if (!s.items.length) return JSON.stringify({ ok: false, reason: "nosel", skipped: s.skipped });
    var done = 0, tiny = 0, created = 0, cache = {};
    superellipseWithDocCoords(function () {
      for (var i = 0; i < s.items.length; i++) {
        var item = s.items[i], b = superellipseBounds(item);
        if (b.w < 0.01 || b.h < 0.01) { tiny++; continue; }
        var meta = Superellipse.decodeTag(item.note);
        if (!meta) {

          meta = { v: 1, orig: superellipseCapture(item, b), pn: String(item.note || "") };
          if (job.keepOriginal) {
            var copy = item.duplicate(item, ElementPlacement.PLACEAFTER);
            try { copy.selected = false; } catch (ignore) {   }
          }
          if (job.inherit === false) superellipseDefaultStyle(doc, item);
          created++;
        }

        var key = Math.round(b.w * 1000) + "x" + Math.round(b.h * 1000);
        var nodes = cache[key] || (cache[key] = Superellipse.build({ mode: job.mode, w: b.w, h: b.h, n: job.n, r: job.r, prec: job.prec }));
        if (!nodes.length) { tiny++; continue; }
        superellipseSetPoints(item, superellipseNodesToPoints(nodes, (b.L + b.R) / 2, (b.T + b.B) / 2), true);
        meta.mode = job.mode === "corner" ? "corner" : "whole";
        meta.n = Superellipse.clampN(job.n);
        meta.r = Number(job.r) || 0;
        meta.prec = job.prec || "std";
        item.note = Superellipse.encodeTag(meta);
        done++;
      }
    });
    app.redraw();
    return JSON.stringify({ ok: true, done: done, created: created, skipped: s.skipped + tiny });
  } catch (e) {
    return JSON.stringify({ ok: false, reason: "error", error: e && e.message ? e.message : String(e) });
  }
}

function superellipseCreate(jobJson) {
  try {
    if (app.documents.length === 0) return JSON.stringify({ ok: false, reason: "nodoc" });
    var job = JSON.parse(jobJson), doc = app.activeDocument, layer = doc.activeLayer;
    if (layer.locked || !layer.visible) return JSON.stringify({ ok: false, reason: "layer" });
    var sizes = [], i;
    for (i = 0; i < job.sizes.length && i < 40; i++) { var z = Number(job.sizes[i]); if (z > 0 && z <= 16000) sizes.push(z); }
    if (!sizes.length) return JSON.stringify({ ok: false, reason: "error", error: "no size" });
    var made = [];
    superellipseWithDocCoords(function () {
      var ab = doc.artboards[doc.artboards.getActiveArtboardIndex()].artboardRect;
      var gap = 20, total = -gap, maxH = 0;
      for (i = 0; i < sizes.length; i++) { total += sizes[i] + gap; if (sizes[i] > maxH) maxH = sizes[i]; }
      var x = (ab[0] + ab[2]) / 2 - total / 2, cy = (ab[1] + ab[3]) / 2;
      for (i = 0; i < sizes.length; i++) {
        var w = sizes[i], cx = x + w / 2;
        var nodes = Superellipse.build({ mode: job.mode, w: w, h: w, n: job.n, r: job.r, prec: job.prec });
        if (!nodes.length) { x += w + gap; continue; }
        var item = layer.pathItems.add();
        superellipseSetPoints(item, superellipseNodesToPoints(nodes, cx, cy), true);
        superellipseDefaultStyle(doc, item);
        item.name = "Super Icon " + w;
        item.note = Superellipse.encodeTag({ v: 1, orig: null, pn: "", mode: job.mode === "corner" ? "corner" : "whole",
          n: Superellipse.clampN(job.n), r: Number(job.r) || 0, prec: job.prec || "std" });
        made.push(item);
        x += w + gap;
      }
    });
    doc.selection = null;
    for (i = 0; i < made.length; i++) made[i].selected = true;
    app.redraw();
    return JSON.stringify({ ok: true, done: made.length });
  } catch (e) {
    return JSON.stringify({ ok: false, reason: "error", error: e && e.message ? e.message : String(e) });
  }
}

function superellipseRestore() {
  try {
    if (app.documents.length === 0) return JSON.stringify({ ok: false, reason: "nodoc" });
    var doc = app.activeDocument, s = superellipseSelection(doc);
    if (!s.items.length) return JSON.stringify({ ok: false, reason: "nosel", skipped: s.skipped });
    var restored = 0, skipped = s.skipped;
    superellipseWithDocCoords(function () {
      for (var i = 0; i < s.items.length; i++) {
        var item = s.items[i], meta = Superellipse.decodeTag(item.note);
        if (!meta || !meta.orig) { skipped++; continue; }
        var b = superellipseBounds(item);
        superellipseSetPoints(item, Superellipse.denormalisePoints(meta.orig.p, b.L, b.T, b.R, b.B), meta.orig.c);
        item.note = meta.pn || "";
        restored++;
      }
    });
    app.redraw();
    return JSON.stringify({ ok: true, restored: restored, skipped: skipped });
  } catch (e) {
    return JSON.stringify({ ok: false, reason: "error", error: e && e.message ? e.message : String(e) });
  }
}
