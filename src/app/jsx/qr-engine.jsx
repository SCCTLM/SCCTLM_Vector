

var QR_KAPPA = 0.5522847498;
var QR_MAX_SHAPES = 20000;

function qrErr(e) { return e && e.message ? e.message : String(e); }

function qrWithDocCoords(fn) {
  var prev = app.coordinateSystem;
  app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
  try { return fn(); } finally { app.coordinateSystem = prev; }
}

function qrHex(hex) {
  var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || ""));
  if (!m) return { r: 0, g: 0, b: 0 };
  return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
}
function qrColor(doc, hex) {
  var c = qrHex(hex), cmyk = false;
  try { cmyk = doc.documentColorSpace === DocumentColorSpace.CMYK; } catch (ignore) {}
  if (!cmyk) {
    var rgb = new RGBColor(); rgb.red = c.r; rgb.green = c.g; rgb.blue = c.b; return rgb;
  }
  var col = new CMYKColor();
  if (c.r < 48 && c.g < 48 && c.b < 48) {
    col.cyan = 0; col.magenta = 0; col.yellow = 0; col.black = 100; return col;
  }
  var r = c.r / 255, g = c.g / 255, b = c.b / 255, k = 1 - Math.max(r, g, b);
  if (k >= 1) { col.cyan = 0; col.magenta = 0; col.yellow = 0; col.black = 100; return col; }
  col.cyan = Math.round((1 - r - k) / (1 - k) * 100);
  col.magenta = Math.round((1 - g - k) / (1 - k) * 100);
  col.yellow = Math.round((1 - b - k) / (1 - k) * 100);
  col.black = Math.round(k * 100);
  return col;
}
function qrWhite(doc) { return qrColor(doc, "#ffffff"); }

function qrRRAnchors(o) {
  var x = o.x, y = o.y, w = o.w, h = o.h, rr = o.r || [0, 0, 0, 0], lim = Math.min(w, h) / 2, i;
  function R(v) { v = Number(v) || 0; return v < 0 ? 0 : (v > lim ? lim : v); }
  var a = R(rr[0]), b = R(rr[1]), c = R(rr[2]), d = R(rr[3]);
  var corners = [
    { C: [x, y], r: a, s: [x, y + a], e: [x + a, y] },
    { C: [x + w, y], r: b, s: [x + w - b, y], e: [x + w, y + b] },
    { C: [x + w, y + h], r: c, s: [x + w, y + h - c], e: [x + w - c, y + h] },
    { C: [x, y + h], r: d, s: [x + d, y + h], e: [x, y + h - d] }
  ];
  var pts = [];
  for (i = 0; i < 4; i++) {
    var k = corners[i];
    if (k.r > 0) {
      pts.push({ a: k.s, l: k.s, r: [k.s[0] + QR_KAPPA * (k.C[0] - k.s[0]), k.s[1] + QR_KAPPA * (k.C[1] - k.s[1])] });
      pts.push({ a: k.e, l: [k.e[0] + QR_KAPPA * (k.C[0] - k.e[0]), k.e[1] + QR_KAPPA * (k.C[1] - k.e[1])], r: k.e });
    } else {
      pts.push({ a: k.C, l: k.C, r: k.C });
    }
  }

  var out = [];
  for (i = 0; i < pts.length; i++) {
    var p = pts[i], q = out.length ? out[out.length - 1] : null;
    if (q && Math.abs(q.a[0] - p.a[0]) < 1e-6 && Math.abs(q.a[1] - p.a[1]) < 1e-6) q.r = p.r;
    else out.push({ a: p.a, l: p.l, r: p.r });
  }
  if (out.length > 1) {
    var f = out[0], z = out[out.length - 1];
    if (Math.abs(f.a[0] - z.a[0]) < 1e-6 && Math.abs(f.a[1] - z.a[1]) < 1e-6) { f.l = z.l; out.pop(); }
  }
  return out;
}
function qrPolyAnchors(p) {
  var out = [];
  for (var i = 0; i < p.length; i++) out.push({ a: p[i], l: p[i], r: p[i] });
  return out;
}

function qrMapper(L, T, unit, margin) {
  return function (pt) { return [L + (pt[0] + margin) * unit, T - (pt[1] + margin) * unit]; };
}

function qrSetPath(item, anchors, map) {
  var pos = [], i;
  for (i = 0; i < anchors.length; i++) pos.push(map(anchors[i].a));
  item.setEntirePath(pos);
  item.closed = true;
  var pp = item.pathPoints;
  for (i = 0; i < anchors.length && i < pp.length; i++) {
    pp[i].pointType = PointType.CORNER;
    pp[i].leftDirection = map(anchors[i].l);
    pp[i].rightDirection = map(anchors[i].r);
  }
}

function qrStyle(item, color) {
  item.filled = true; item.fillColor = color; item.stroked = false;
}

function qrCompound(parent, name, shapes, map, color) {
  if (!shapes.length) return null;
  var cp = parent.compoundPathItems.add(), n = 0, i;
  cp.name = name;
  for (i = 0; i < shapes.length; i++) {
    var sh = shapes[i], list = sh.t === "ring" ? [qrRRAnchors(sh.o), qrRRAnchors(sh.i)] :
      sh.t === "poly" ? [qrPolyAnchors(sh.p)] : [qrRRAnchors(sh)];
    for (var j = 0; j < list.length; j++) {
      var it = cp.pathItems.add();
      qrSetPath(it, list[j], map);
      try { it.evenodd = true; } catch (ignore) {}
      qrStyle(it, color);
      n++;
    }
  }
  return { item: cp, paths: n };
}

function qrSelectionInfo(doc) {
  var sel = doc.selection, info = { items: [], vector: 0, raster: 0, text: false };
  if (!sel) return info;
  if (sel.typename) { info.text = true; return info; }
  for (var i = 0; i < sel.length; i++) {
    var it = sel[i], t = it.typename;
    if (t === "RasterItem" || t === "PlacedItem") info.raster++; else info.vector++;
    info.items.push(it);
  }
  return info;
}

function qrInspect() {
  try {
    if (app.documents.length === 0) return JSON.stringify({ ok: true, hasDoc: false, count: 0 });
    var s = qrSelectionInfo(app.activeDocument);
    return JSON.stringify({ ok: true, hasDoc: true, count: s.items.length, vector: s.vector, raster: s.raster, text: s.text });
  } catch (e) {
    return JSON.stringify({ ok: false, error: qrErr(e) });
  }
}

function qrViewCenter(doc) {
  try { var c = doc.views[0].centerPoint; if (c && c.length === 2) return c; } catch (ignore) {}
  var ab = doc.artboards[doc.artboards.getActiveArtboardIndex()].artboardRect;
  return [(ab[0] + ab[2]) / 2, (ab[1] + ab[3]) / 2];
}

function qrCreate(jobJson) {
  try {
    if (app.documents.length === 0) return JSON.stringify({ ok: false, code: "nodoc" });
    var job = typeof jobJson === "string" ? JSON.parse(jobJson || "{}") : (jobJson || {});
    var doc = app.activeDocument, layer = doc.activeLayer;
    if (layer.locked || !layer.visible) return JSON.stringify({ ok: false, code: "layer" });
    var shapes = job.shapes || [];
    if (!shapes.length || shapes.length > QR_MAX_SHAPES || !(job.size > 0)) return JSON.stringify({ ok: false, code: "noshape" });

    var logoSel = job.logo && job.logo.use ? qrSelectionInfo(doc) : null;
    var margin = Number(job.margin) || 0, total = job.size + margin * 2;
    var mm = Number(job.mm) > 0 ? Number(job.mm) : 20;
    var side = mm * 72 / 25.4, unit = side / total;
    var col = job.colors || {}, res = { ok: true, paths: 0, logo: "none", mm: mm };

    qrWithDocCoords(function () {
      var c = qrViewCenter(doc), L = c[0] - side / 2, T = c[1] + side / 2, map = qrMapper(L, T, unit, margin);
      var grp = layer.groupItems.add();
      grp.name = "SCCTLM QR";
      if (job.bg) {
        var bg = grp.pathItems.rectangle(T, L, side, side);
        bg.name = "QR Background"; qrStyle(bg, qrWhite(doc));
        res.paths++;
      }
      var byKind = { mod: [], eye: [], ball: [] }, i;
      for (i = 0; i < shapes.length; i++) { var k = shapes[i].k; (byKind[k] || byKind.mod).push(shapes[i]); }
      var parts = [
        qrCompound(grp, "QR Body", byKind.mod, map, qrColor(doc, col.mod || "#000000")),
        qrCompound(grp, "QR Eyes", byKind.eye, map, qrColor(doc, col.eye || col.mod || "#000000")),
        qrCompound(grp, "QR Balls", byKind.ball, map, qrColor(doc, col.ball || col.eye || col.mod || "#000000"))
      ];
      for (i = 0; i < parts.length; i++) if (parts[i]) res.paths += parts[i].paths;

      if (logoSel && logoSel.items.length && job.logo.box) {
        var lg = grp.groupItems.add();
        lg.name = "QR Logo";
        for (i = 0; i < logoSel.items.length; i++) {
          try { logoSel.items[i].duplicate(lg, ElementPlacement.PLACEATEND); } catch (ignore) {}
        }
        if (lg.pageItems.length) {
          var bx = job.logo.box, tl = map([bx.x, bx.y]), br = map([bx.x + bx.w, bx.y + bx.h]);
          var boxW = br[0] - tl[0], boxH = tl[1] - br[1];
          if (job.logo.shape === "circle") { boxW *= 0.7071; boxH *= 0.7071; }
          var gb = lg.geometricBounds, gw = gb[2] - gb[0], gh = gb[1] - gb[3];
          if (gw > 0 && gh > 0) {
            var s = Math.min(boxW / gw, boxH / gh) * 100;
            lg.resize(s, s, true, true, true, true, s);
            gb = lg.geometricBounds;
            var cx = (tl[0] + br[0]) / 2, cy = (tl[1] + br[1]) / 2;
            lg.translate(cx - (gb[0] + gb[2]) / 2, cy - (gb[1] + gb[3]) / 2);
          }
          res.logo = logoSel.raster && !logoSel.vector ? "raster" : "vector";
        } else {
          lg.remove();
        }
      }
      var meta = job.meta || {};
      meta.mm = mm;
      grp.note = "SCCTLM-QR " + JSON.stringify(meta);
      doc.selection = null;
      grp.selected = true;
    });
    try { app.redraw(); } catch (ignore) {}
    return JSON.stringify(res);
  } catch (e) {
    return JSON.stringify({ ok: false, code: "error", error: qrErr(e) });
  }
}
