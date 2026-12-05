

var PU_EPS = 0.5;

function puErr(e) { return e && e.message ? e.message : String(e); }

function puSkip(it) {
  try { if (it.locked || it.hidden) return true; } catch (e) { return true; }
  return false;
}

function puIsRect(p) {
  try {
    if (p.typename !== "PathItem") return false;
    var pts = p.pathPoints, n = pts.length;
    if (n === 5) { var a = pts[0].anchor, z = pts[4].anchor; if (Math.abs(a[0] - z[0]) > 0.01 || Math.abs(a[1] - z[1]) > 0.01) return false; n = 4; }
    if (n !== 4) return false;
    var b = p.geometricBounds;
    for (var i = 0; i < 4; i++) {
      var q = pts[i], an = q.anchor;
      if (Math.abs(q.leftDirection[0] - an[0]) > 0.01 || Math.abs(q.leftDirection[1] - an[1]) > 0.01) return false;
      if (Math.abs(q.rightDirection[0] - an[0]) > 0.01 || Math.abs(q.rightDirection[1] - an[1]) > 0.01) return false;
      var onX = Math.abs(an[0] - b[0]) < 0.05 || Math.abs(an[0] - b[2]) < 0.05;
      var onY = Math.abs(an[1] - b[1]) < 0.05 || Math.abs(an[1] - b[3]) < 0.05;
      if (!onX || !onY) return false;
    }
    return true;
  } catch (e) { return false; }
}

function puContentBounds(g, clip) {
  var u = null;
  for (var i = 0; i < g.pageItems.length; i++) {
    var it = g.pageItems[i];
    if (it === clip) continue;
    var b; try { b = it.visibleBounds; } catch (e) { continue; }
    if (!u) u = [b[0], b[1], b[2], b[3]];
    else { u[0] = Math.min(u[0], b[0]); u[1] = Math.max(u[1], b[1]); u[2] = Math.max(u[2], b[2]); u[3] = Math.min(u[3], b[3]); }
  }
  return u;
}

function puClipPath(g) {
  for (var i = 0; i < g.pageItems.length; i++) {
    var it = g.pageItems[i];
    try {
      if (it.typename === "PathItem" && it.clipping) return it;
      if (it.typename === "CompoundPathItem" && it.pathItems.length && it.pathItems[0].clipping) return it;
    } catch (e) {}
  }
  return null;
}

function puClipUseless(g) {
  var clip = puClipPath(g);
  if (!clip) return false;
  if (!puIsRect(clip)) return false;
  var cb = clip.geometricBounds, nb = puContentBounds(g, clip);
  if (!nb) return true;
  return nb[0] >= cb[0] - PU_EPS && nb[1] <= cb[1] + PU_EPS && nb[2] <= cb[2] + PU_EPS && nb[3] >= cb[3] - PU_EPS;
}

function puUngroup(g) {
  while (g.pageItems.length) g.pageItems[0].move(g, ElementPlacement.PLACEBEFORE);
  g.remove();
}

function puEmpty(it) {
  try {
    if (it.typename === "PathItem") {
      if (it.clipping || it.guides) return false;
      if (it.parent && it.parent.typename === "CompoundPathItem") return false;
      return !it.filled && !it.stroked;
    }
    if (it.typename === "TextFrame") return it.contents === "";
  } catch (e) {}
  return false;
}

function puCount(items, c) {
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    if (puSkip(it)) continue;
    try {
      if (it.typename === "GroupItem") {
        if (it.clipped) c.clips++; else c.groups++;
        puCount(it.pageItems, c);
      } else if (puEmpty(it)) c.empty++;
    } catch (e) {}
  }
  return c;
}

function puClean(items, st, done, dry) {
  for (var i = items.length - 1; i >= 0; i--) {
    var it = items[i];
    if (puSkip(it)) { done.skipped++; continue; }
    var t; try { t = it.typename; } catch (e) { continue; }
    if (t === "GroupItem") {
      var kids = []; for (var k = 0; k < it.pageItems.length; k++) kids.push(it.pageItems[k]);
      puClean(kids, st, done, dry);
      if (it.clipped && st.clip && puClipUseless(it)) {
        done.clip++;
        if (!dry) {
          var cp = puClipPath(it);
          it.clipped = false;
          if (cp) cp.remove();
          puUngroup(it);
        }
        continue;
      }
      if (!it.clipped && st.groups) {
        var n = it.pageItems.length;
        if (n === 0) { done.groups++; if (!dry) it.remove(); continue; }
        if (n === 1) { done.groups++; if (!dry) puUngroup(it); continue; }
      }
    } else if (st.empty && puEmpty(it)) {
      done.empty++;
      if (!dry) it.remove();
    }
  }
}

function puScopeItems(doc, scope) {
  var out = [], i, j;
  if (scope === "sel") {
    var sel = doc.selection;
    if (!sel || !sel.length || sel.typename === "TextRange") return null;
    for (i = 0; i < sel.length; i++) out.push(sel[i]);
  } else {
    for (i = 0; i < doc.layers.length; i++) {
      var L = doc.layers[i];
      try { if (L.locked || !L.visible) continue; } catch (e) {}
      for (j = 0; j < L.pageItems.length; j++) out.push(L.pageItems[j]);
    }
  }
  return out;
}

function pdfUnpackClean(jobJson) {
  try {
    var job = typeof jobJson === "string" ? JSON.parse(jobJson || "{}") : (jobJson || {});
    if (app.documents.length === 0) return JSON.stringify({ ok: false, code: "nodoc" });
    var doc = app.activeDocument, scope = job.scope === "doc" ? "doc" : "sel", dry = !!job.dry;
    var st = job.steps || { clip: true, empty: true, groups: true, outer: true };
    var items = puScopeItems(doc, scope);
    if (!items) return JSON.stringify({ ok: false, code: "nosel" });
    var before = puCount(items, { clips: 0, empty: 0, groups: 0 });
    var done = { clip: 0, empty: 0, groups: 0, outer: 0, skipped: 0 };
    puClean(items, st, done, dry);

    if (scope === "sel" && st.outer) {
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        try {
          if (!it.parent) continue;
          if (it.typename === "GroupItem" && !it.clipped && !puSkip(it) && it.pageItems.length > 1) { done.outer++; if (!dry) puUngroup(it); }
        } catch (e) {}
      }
    }
    var res = { ok: true, dry: dry, before: before, done: done };
    if (!dry) {
      if (scope === "doc") res.after = puCount(puScopeItems(doc, "doc"), { clips: 0, empty: 0, groups: 0 });
      try { app.redraw(); } catch (ignore) {}
    }
    return JSON.stringify(res);
  } catch (e) {
    return JSON.stringify({ ok: false, error: puErr(e) });
  }
}
