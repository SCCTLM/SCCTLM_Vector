

var SCCTLMLayout = (function () {
  var LAYER = "SCCTLM Layout";
  var PREFIX = "SCCTLM-LAYOUT-AB";
  var ART_LAYER = "SCCTLM Layout Art";
  var ART_PREFIX = "SCCTLM-ART-AB";

  function q(s) {
    return '"' + String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r|\n/g, " ") + '"';
  }
  function ok(body) { return '{"ok":true' + (body ? "," + body : "") + "}"; }
  function fail(reason, msg) { return '{"ok":false,"reason":' + q(reason) + (msg ? ',"msg":' + q(msg) : "") + "}"; }

  function findLayerByName(doc, name) {
    for (var i = 0; i < doc.layers.length; i++) if (doc.layers[i].name === name) return doc.layers[i];
    return null;
  }
  function findLayer(doc) { return findLayerByName(doc, LAYER); }
  function findGroupByName(layer, name) {
    if (!layer) return null;
    for (var i = 0; i < layer.groupItems.length; i++) if (layer.groupItems[i].name === name) return layer.groupItems[i];
    return null;
  }
  function findGroup(layer, idx) { return findGroupByName(layer, PREFIX + idx); }
  function parseColor(hex, isCmyk) {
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
  function withDocCoords(fn) {
    var prev = app.coordinateSystem;
    app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
    try { return fn(); } finally { app.coordinateSystem = prev; }
  }

  function info() {
    try {
      if (app.documents.length === 0) return fail("nodoc");
      var doc = app.activeDocument, layer = findLayer(doc), out = [], i, r, ab, g;
      for (i = 0; i < doc.artboards.length; i++) {
        ab = doc.artboards[i]; r = ab.artboardRect; g = findGroup(layer, i);
        out.push('{"i":' + i + ',"name":' + q(ab.name) + ',"w":' + (r[2] - r[0]) + ',"h":' + (r[1] - r[3]) +
          ',"hasGrid":' + (g ? "true" : "false") + ',"note":' + q(g ? g.note : "") + "}");
      }
      var rgb = doc.documentColorSpace === DocumentColorSpace.RGB;
      return ok('"doc":' + q(doc.name) + ',"rgb":' + (rgb ? "true" : "false") + ',"active":' + doc.artboards.getActiveArtboardIndex() + ',"artboards":[' + out.join(",") + "]");
    } catch (e) { return fail("error", e.message); }
  }

  function apply(jobsSrc) {
    try {
      if (app.documents.length === 0) return fail("nodoc");
      var jobs = eval("(" + jobsSrc + ")");
      var doc = app.activeDocument, count = 0;
      withDocCoords(function () {
        var layer = findLayer(doc);
        if (!layer) { layer = doc.layers.add(); layer.name = LAYER; }
        layer.locked = false; layer.visible = true;
        for (var j = 0; j < jobs.length; j++) {
          var job = jobs[j];
          if (job.i < 0 || job.i >= doc.artboards.length) continue;
          var r = doc.artboards[job.i].artboardRect, L = r[0], T = r[1];
          var old = findGroup(layer, job.i);
          if (old) { old.locked = false; old.remove(); }
          var grp = layer.groupItems.add();
          grp.name = PREFIX + job.i;
          grp.note = job.note || "";
          for (var k = 0; k < job.lines.length; k++) {
            var ln = job.lines[k], p = grp.pathItems.add();
            p.setEntirePath([[L + ln.x1, T - ln.y1], [L + ln.x2, T - ln.y2]]);
            p.guides = true; count++;
          }
          for (k = 0; k < job.rects.length; k++) {
            var rc = job.rects[k];
            var rp = grp.pathItems.rectangle(T - rc.y, L + rc.x, rc.w, rc.h);
            rp.guides = true; count++;
          }
        }
        layer.locked = true;
      });
      app.redraw();
      return ok('"guides":' + count + ',"artboards":' + jobs.length);
    } catch (e) { return fail("error", e.message); }
  }

  function clear(indicesSrc) {
    try {
      if (app.documents.length === 0) return fail("nodoc");
      var doc = app.activeDocument, layer = findLayer(doc), idx = eval("(" + indicesSrc + ")"), removed = 0, i, g;
      if (!layer) return ok('"removed":0');
      layer.locked = false;
      if (!idx.length) { for (i = 0; i < doc.artboards.length; i++) idx.push(i); }
      for (i = 0; i < idx.length; i++) { g = findGroup(layer, idx[i]); if (g) { g.locked = false; g.remove(); removed++; } }
      if (layer.pageItems.length === 0) layer.remove(); else layer.locked = true;
      app.redraw();
      return ok('"removed":' + removed);
    } catch (e) { return fail("error", e.message); }
  }

  function setGuidesVisible(on) {
    try {
      if (app.documents.length === 0) return fail("nodoc");
      var layer = findLayer(app.activeDocument);
      if (layer) layer.visible = !!on;
      return ok();
    } catch (e) { return fail("error", e.message); }
  }

  function applyLayout(jobSrc) {
    try {
      if (app.documents.length === 0) return fail("nodoc");
      var job = typeof jobSrc === "string" ? JSON.parse(jobSrc || "{}") : (jobSrc || {});
      if (!job || !job.items || !job.items.length) return fail("empty", "Không có khối nào để áp.");
      var doc = app.activeDocument;
      var isCmyk = doc.documentColorSpace === DocumentColorSpace.CMYK;
      var idx = typeof job.abIndex === "number" && job.abIndex >= 0 && job.abIndex < doc.artboards.length
        ? job.abIndex : doc.artboards.getActiveArtboardIndex();
      var count = 0;
      withDocCoords(function () {
        var layer = findLayerByName(doc, ART_LAYER);
        if (!layer) { layer = doc.layers.add(); layer.name = ART_LAYER; }
        layer.locked = false; layer.visible = true;
        var gName = ART_PREFIX + idx;
        var old = findGroupByName(layer, gName);
        if (old) { old.locked = false; old.remove(); }
        var grp = layer.groupItems.add();
        grp.name = gName;
        var r = doc.artboards[idx].artboardRect, L = r[0], T = r[1];
        for (var i = 0; i < job.items.length; i++) {
          var it = job.items[i];
          var x = L + it.x, y = T - it.y, w = it.w, h = it.h;
          if (w <= 0.1 || h <= 0.1) continue;
          if (it.kind === "rect" || it.kind === "ellipse") {
            var sh = it.kind === "ellipse"
              ? grp.pathItems.ellipse(y, x, w, h)
              : grp.pathItems.rectangle(y, x, w, h);
            if (it.name) sh.name = it.name;
            sh.stroked = false;
            if (it.fill) { sh.filled = true; sh.fillColor = parseColor(it.fill, isCmyk); }
            else sh.filled = false;
            if (typeof it.opacity === "number" && it.opacity < 100) sh.opacity = it.opacity;
            count++;
            if (it.cross && it.kind === "rect") {
              var c1 = grp.pathItems.add(), c2 = grp.pathItems.add();
              c1.setEntirePath([[x, y], [x + w, y - h]]);
              c2.setEntirePath([[x + w, y], [x, y - h]]);
              c1.filled = false; c1.stroked = true; c1.strokeColor = parseColor(it.cross, isCmyk); c1.strokeWidth = it.strokeW || 1;
              c2.filled = false; c2.stroked = true; c2.strokeColor = parseColor(it.cross, isCmyk); c2.strokeWidth = it.strokeW || 1;
            }
          } else if (it.kind === "text" && it.text) {
            var bx = x, by = y, bw = w, bh = h;
            if (it.rotate) {
              var cx = x + w / 2, cy = y - h / 2;
              bw = h; bh = w;
              bx = cx - bw / 2; by = cy + bh / 2;
            }
            var box = grp.pathItems.rectangle(by, bx, bw, bh);
            box.filled = false; box.stroked = false;
            var tf = grp.textFrames.areaText(box);
            if (it.name) tf.name = it.name;
            tf.contents = String(it.text);
            try {
              var ca = tf.textRange.characterAttributes;
              ca.size = Math.max(4, it.fontSize || 12);
              if (it.color) ca.fillColor = parseColor(it.color, isCmyk);
              if (it.center && typeof Justification !== "undefined") {
                tf.textRange.paragraphAttributes.justification = Justification.CENTER;
              }
            } catch (e) {}
            if (it.rotate) {
              try { tf.rotate(90); } catch (e) {}
            }
            count++;
          }
        }
        try { doc.selection = [grp]; } catch (e) {}
      });
      app.redraw();
      return ok('"items":' + count + ',"artboard":' + idx);
    } catch (e) { return fail("error", e.message); }
  }

  function trimStr(s) {
    return String(s || "").replace(/^\s+|\s+$/g, "");
  }

  function collectSelTexts(items, out) {
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!it) continue;
      try {
        if (it.typename === "TextFrame") out.push(it);
        else if (it.typename === "GroupItem" && it.pageItems) collectSelTexts(it.pageItems, out);
      } catch (e) {}
    }
  }

  function collectTextFramesInRect(doc, rect) {
    var L = rect[0] - 5, T = rect[1] + 5, R = rect[2] + 5, B = rect[3] - 5;
    var out = [], i, tf, gb, cx, cy, txt, sz, nm;
    var src = [];
    try {
      if (doc.selection && doc.selection.length && doc.selection.typename !== "TextRange") {
        collectSelTexts(doc.selection, src);
      }
    } catch (e) {}
    var fromSel = src.length > 0;
    if (!fromSel) {
      for (i = 0; i < doc.textFrames.length; i++) src.push(doc.textFrames[i]);
    }
    for (i = 0; i < src.length; i++) {
      tf = src[i];
      try {
        if (tf.hidden) continue;
        if (tf.layer && !tf.layer.visible) continue;
        txt = trimStr(String(tf.contents || "").replace(/\r\n?/g, "\n"));
        if (!txt) continue;
        gb = tf.geometricBounds;
        if (!fromSel && gb && gb.length >= 4) {
          cx = (gb[0] + gb[2]) / 2;
          cy = (gb[1] + gb[3]) / 2;
          if (cx < L || cx > R || cy > T || cy < B) continue;
        }
        sz = 12;
        try { sz = tf.textRange.characterAttributes.size || 12; } catch (e2) {}
        nm = "";
        try { nm = String(tf.name || "").toLowerCase(); } catch (e3) {}
        out.push({ text: txt, size: sz, name: nm, top: gb ? gb[1] : 0 });
      } catch (e) {}
    }
    return out;
  }

  function readArtboardText(jobSrc) {
    try {
      if (app.documents.length === 0) return fail("nodoc");
      var job = typeof jobSrc === "string" ? JSON.parse(jobSrc || "{}") : (jobSrc || {});
      var doc = app.activeDocument;
      var idx = typeof job.abIndex === "number" && job.abIndex >= 0 && job.abIndex < doc.artboards.length
        ? job.abIndex : doc.artboards.getActiveArtboardIndex();
      var frames = [];
      withDocCoords(function () {
        frames = collectTextFramesInRect(doc, doc.artboards[idx].artboardRect);
      });
      if (!frames.length) return fail("notext", "Không tìm thấy khung chữ nào trên artboard này.");

      var res = { title: "", sapo: "", caption: "", date: "", body: "" };
      var rest = [], i, f;
      for (i = 0; i < frames.length; i++) {
        f = frames[i];
        if (f.name === "title" && !res.title) res.title = f.text;
        else if (f.name === "sapo" && !res.sapo) res.sapo = f.text;
        else if (f.name === "date" && !res.date) res.date = f.text;
        else if ((f.name === "caption" || f.name === "chu thich") && !res.caption) res.caption = f.text;
        else if (f.name === "body") res.body = res.body ? (res.body + "\n\n" + f.text) : f.text;
        else rest.push(f);
      }

      // Classify unlabeled user TextFrames by pattern & font size
      var nonDate = [];
      for (i = 0; i < rest.length; i++) {
        f = rest[i];
        if (!res.date && f.text.length <= 36 && /\d{1,2}\s*[.\/-]\s*\d{1,2}/.test(f.text)) {
          res.date = f.text;
        } else {
          nonDate.push(f);
        }
      }
      nonDate.sort(function (a, b) {
        if (b.size !== a.size) return b.size - a.size;
        return b.top - a.top;
      });
      var bodyParts = res.body ? [res.body] : [];
      for (i = 0; i < nonDate.length; i++) {
        f = nonDate[i];
        if (!res.title) res.title = f.text;
        else if (!res.sapo && f.text.length <= 180) res.sapo = f.text;
        else if (!res.caption && f.text.length <= 70 && i === nonDate.length - 1) res.caption = f.text;
        else bodyParts.push(f.text);
      }
      res.body = bodyParts.join("\n\n");
      return ok('"count":' + frames.length + ',"artboard":' + idx + ',"text":' + JSON.stringify(res));
    } catch (e) { return fail("error", e.message); }
  }

  return { info: info, apply: apply, applyLayout: applyLayout, readArtboardText: readArtboardText, clear: clear, setGuidesVisible: setGuidesVisible };
})();

function layoutGridApplyLayout(jobJson) {
  return SCCTLMLayout.applyLayout(jobJson);
}

function layoutGridReadText(jobJson) {
  return SCCTLMLayout.readArtboardText(jobJson);
}
