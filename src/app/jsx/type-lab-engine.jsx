
var TL_MAX_SHAPES = 15000;

function tlErr(e) { return e && e.message ? e.message : String(e); }

function tlColor(hex, isCmyk) {
  if (typeof gridColor === "function") return gridColor(hex, isCmyk);
  var s = String(hex || "#000000").replace("#", "");
  if (s.length === 3) s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
  var n = parseInt(s, 16); if (isNaN(n)) n = 0;
  var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (isCmyk) {
    var rf = r / 255, gf = g / 255, bf = b / 255;
    var k = 1 - Math.max(rf, gf, bf);
    var c = new CMYKColor();
    if (k >= 1) { c.cyan = 0; c.magenta = 0; c.yellow = 0; c.black = 100; }
    else {
      c.cyan = Math.round(((1 - rf - k) / (1 - k)) * 100);
      c.magenta = Math.round(((1 - gf - k) / (1 - k)) * 100);
      c.yellow = Math.round(((1 - bf - k) / (1 - k)) * 100);
      c.black = Math.round(k * 100);
    }
    return c;
  }
  var rc = new RGBColor(); rc.red = r; rc.green = g; rc.blue = b; return rc;
}

function tlStyle(item, sh, scale, isCmyk) {
  if (sh.f) {
    item.filled = true;
    item.fillColor = tlColor(sh.f, isCmyk);
  } else {
    item.filled = false;
  }
  if (sh.s && sh.sw > 0) {
    item.stroked = true;
    item.strokeColor = tlColor(sh.s, isCmyk);
    item.strokeWidth = Math.max(0.1, sh.sw * scale);
    try {
      if (typeof StrokeCap !== "undefined") {
        item.strokeCap = sh.cap === "butt" ? StrokeCap.BUTTENDCAP : StrokeCap.ROUNDENDCAP;
      }
      if (typeof StrokeJoin !== "undefined") {
        item.strokeJoin = StrokeJoin.ROUNDENDJOIN;
      }
    } catch (e) {}
  } else {
    item.stroked = false;
  }
  if (typeof sh.o === "number" && sh.o < 100) {
    try { item.opacity = sh.o; } catch (e) {}
  }
}

function tlMapPts(pts, ox, oy, scale) {
  var out = [];
  for (var i = 0; i < pts.length; i++) {
    out.push([ox + pts[i][0] * scale, oy - pts[i][1] * scale]);
  }
  return out;
}

function typeLabInsert(jobJson) {
  var prevCoords = null;
  var hasCoords = false;
  try {
    if (typeof CoordinateSystem !== "undefined" && app.coordinateSystem !== undefined) {
      prevCoords = app.coordinateSystem;
      app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
      hasCoords = true;
    }
  } catch (e) {}
  try {
    if (app.documents.length === 0) return JSON.stringify({ ok: false, code: "nodoc", error: "Chưa mở tài liệu Illustrator." });
    var job = typeof jobJson === "string" ? JSON.parse(jobJson || "{}") : (jobJson || {});
    var shapes = job.shapes || [];
    if (!shapes.length) return JSON.stringify({ ok: false, code: "empty", error: "Không có đường vector nào để chèn." });
    if (shapes.length > TL_MAX_SHAPES) shapes = shapes.slice(0, TL_MAX_SHAPES);

    var doc = app.activeDocument;
    var isCmyk = doc.documentColorSpace === DocumentColorSpace.CMYK;
    var abIdx = doc.artboards.getActiveArtboardIndex();
    var r = doc.artboards[abIdx].artboardRect;
    var abW = Math.abs(r[2] - r[0]), abH = Math.abs(r[1] - r[3]);
    var srcW = job.w || 800, srcH = job.h || 800;
    var targetSize = Math.min(abW, abH) * 0.72;
    var scale = targetSize / Math.max(srcW, srcH);
    var ox = (r[0] + r[2]) / 2 - (srcW * scale) / 2;
    var oy = (r[1] + r[3]) / 2 + (srcH * scale) / 2;

    var layer = doc.activeLayer;
    if (layer.locked || !layer.visible) {
      layer = doc.layers.add();
      layer.name = "Type Lab Vector";
    }
    var grp = layer.groupItems.add();
    grp.name = "Type Lab · " + (job.mode || "vector");

    var count = 0;
    for (var i = 0; i < shapes.length; i++) {
      var sh = shapes[i];
      if (!sh) continue;
      if (sh.t === "c") {
        var d = sh.r * 2 * scale;
        if (d < 0.05) continue;
        var cx = ox + sh.x * scale - d / 2;
        var cy = oy - sh.y * scale + d / 2;
        var el = grp.pathItems.ellipse(cy, cx, d, d);
        tlStyle(el, sh, scale, isCmyk);
        count++;
      } else if (sh.t === "p" && sh.pts && sh.pts.length >= 2) {
        var p = grp.pathItems.add();
        p.setEntirePath(tlMapPts(sh.pts, ox, oy, scale));
        p.closed = !!sh.cl;
        tlStyle(p, sh, scale, isCmyk);
        count++;
      } else if (sh.t === "cp" && sh.rings && sh.rings.length) {
        var cp = grp.compoundPathItems.add();
        for (var k = 0; k < sh.rings.length; k++) {
          if (!sh.rings[k] || sh.rings[k].length < 2) continue;
          var sp = cp.pathItems.add();
          sp.setEntirePath(tlMapPts(sh.rings[k], ox, oy, scale));
          sp.closed = true;
          tlStyle(sp, sh, scale, isCmyk);
        }
        count++;
      } else if (sh.t === "cg" && sh.clip && sh.rings && sh.rings.length) {
        var cg = grp.groupItems.add();
        if (sh.rings.length > 1) {
          var cpi = cg.compoundPathItems.add();
          for (var m = 0; m < sh.rings.length; m++) {
            if (!sh.rings[m] || sh.rings[m].length < 3) continue;
            var rp = cpi.pathItems.add();
            rp.setEntirePath(tlMapPts(sh.rings[m], ox, oy, scale));
            rp.closed = true;
            tlStyle(rp, sh, scale, isCmyk);
          }
        } else if (sh.rings[0] && sh.rings[0].length >= 3) {
          var sp0 = cg.pathItems.add();
          sp0.setEntirePath(tlMapPts(sh.rings[0], ox, oy, scale));
          sp0.closed = true;
          tlStyle(sp0, sh, scale, isCmyk);
        }
        var mask = cg.pathItems.add();
        mask.setEntirePath(tlMapPts(sh.clip, ox, oy, scale));
        mask.closed = true;
        mask.filled = false;
        mask.stroked = false;
        mask.clipping = true;
        cg.clipped = true;
        count++;
      }
    }
    try { doc.selection = [grp]; } catch (e) {}
    try { app.redraw(); } catch (e) {}
    return JSON.stringify({ ok: true, count: count, mode: job.mode || "vector" });
  } catch (e) {
    return JSON.stringify({ ok: false, error: tlErr(e) });
  } finally {
    if (hasCoords) {
      try { app.coordinateSystem = prevCoords; } catch (ignore) {}
    }
  }
}
