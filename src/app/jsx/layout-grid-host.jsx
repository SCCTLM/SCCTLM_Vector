

var SCCTLMLayout = (function () {
  var LAYER = "SCCTLM Layout";
  var PREFIX = "SCCTLM-LAYOUT-AB";

  function q(s) {
    return '"' + String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r|\n/g, " ") + '"';
  }
  function ok(body) { return '{"ok":true' + (body ? "," + body : "") + "}"; }
  function fail(reason, msg) { return '{"ok":false,"reason":' + q(reason) + (msg ? ',"msg":' + q(msg) : "") + "}"; }

  function findLayer(doc) {
    for (var i = 0; i < doc.layers.length; i++) if (doc.layers[i].name === LAYER) return doc.layers[i];
    return null;
  }
  function findGroup(layer, idx) {
    if (!layer) return null;
    var name = PREFIX + idx;
    for (var i = 0; i < layer.groupItems.length; i++) if (layer.groupItems[i].name === name) return layer.groupItems[i];
    return null;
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

  return { info: info, apply: apply, clear: clear, setGuidesVisible: setGuidesVisible };
})();
