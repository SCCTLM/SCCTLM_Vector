
var PU_EPS = 0.5;
var PU_EDGE_EPS = 0.25;

function puErr(e) { return e && e.message ? e.message : String(e); }

function puSkip(it) {
  try { if (it.locked || it.hidden) return true; } catch (e) { return true; }
  return false;
}

function puIn(arr, obj) {
  for (var i = 0; i < arr.length; i++) {
    if (arr[i] === obj) return true;
  }
  return false;
}

function puHandleOnEdge(h, a, b) {
  var dx = h[0] - a[0], dy = h[1] - a[1];
  if (Math.abs(dx) <= 0.05 && Math.abs(dy) <= 0.05) return true;
  // Allow collinear bezier handles lying along the rectangle edges
  var onH = (Math.abs(a[1] - b[1]) <= PU_EDGE_EPS || Math.abs(a[1] - b[3]) <= PU_EDGE_EPS) && Math.abs(dy) <= PU_EDGE_EPS && h[0] >= b[0] - PU_EDGE_EPS && h[0] <= b[2] + PU_EDGE_EPS;
  var onV = (Math.abs(a[0] - b[0]) <= PU_EDGE_EPS || Math.abs(a[0] - b[2]) <= PU_EDGE_EPS) && Math.abs(dx) <= PU_EDGE_EPS && h[1] <= b[1] + PU_EDGE_EPS && h[1] >= b[3] - PU_EDGE_EPS;
  return onH || onV;
}

function puIsRect(p) {
  try {
    if (p.typename === "CompoundPathItem") {
      if (!p.pathItems || p.pathItems.length !== 1) return false;
      p = p.pathItems[0];
    }
    if (p.typename !== "PathItem") return false;
    var pts = p.pathPoints, n = pts.length;
    if (n < 4) return false;
    var b = p.geometricBounds;
    if (!b || b.length < 4) return false;
    var w = Math.abs(b[2] - b[0]), h = Math.abs(b[1] - b[3]);
    if (w < 0.01 || h < 0.01) return false;
    var c0 = false, c1 = false, c2 = false, c3 = false;
    for (var i = 0; i < n; i++) {
      var q = pts[i], an = q.anchor;
      var onL = Math.abs(an[0] - b[0]) <= PU_EDGE_EPS;
      var onR = Math.abs(an[0] - b[2]) <= PU_EDGE_EPS;
      var onT = Math.abs(an[1] - b[1]) <= PU_EDGE_EPS;
      var onB = Math.abs(an[1] - b[3]) <= PU_EDGE_EPS;
      if (!(onL || onR || onT || onB)) return false;
      if (an[0] < b[0] - PU_EDGE_EPS || an[0] > b[2] + PU_EDGE_EPS) return false;
      if (an[1] > b[1] + PU_EDGE_EPS || an[1] < b[3] - PU_EDGE_EPS) return false;
      if (!puHandleOnEdge(q.leftDirection, an, b) || !puHandleOnEdge(q.rightDirection, an, b)) return false;
      if (onL && onT) c0 = true;
      if (onR && onT) c1 = true;
      if (onR && onB) c2 = true;
      if (onL && onB) c3 = true;
    }
    return c0 && c1 && c2 && c3;
  } catch (e) { return false; }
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

function puUnion(u, b) {
  if (!b || b.length < 4) return u;
  if (!u) return [b[0], b[1], b[2], b[3]];
  return [
    Math.min(u[0], b[0]),
    Math.max(u[1], b[1]),
    Math.max(u[2], b[2]),
    Math.min(u[3], b[3])
  ];
}

function puItemBounds(it, dead, unwrapped) {
  if (!it || puIn(dead, it)) return null;
  var t; try { t = it.typename; } catch (e) { return null; }
  if (t === "GroupItem") {
    var isClipped = false;
    try { isClipped = !!it.clipped; } catch (e) {}
    if (isClipped && !puIn(unwrapped, it)) {
      var cp = puClipPath(it);
      if (cp) {
        try { return cp.geometricBounds; } catch (e) {}
      }
    }
    var u = null;
    for (var i = 0; i < it.pageItems.length; i++) {
      var ch = it.pageItems[i];
      if (puIn(dead, ch)) continue;
      u = puUnion(u, puItemBounds(ch, dead, unwrapped));
    }
    return u;
  }
  try { return it.visibleBounds; } catch (e) {}
  try { return it.geometricBounds; } catch (e) {}
  return null;
}

function puContentBounds(g, clip, dead, unwrapped) {
  var u = null;
  for (var i = 0; i < g.pageItems.length; i++) {
    var it = g.pageItems[i];
    if (it === clip || puIn(dead, it)) continue;
    u = puUnion(u, puItemBounds(it, dead, unwrapped));
  }
  return u;
}

function puClipUseless(g, dead, unwrapped) {
  var clip = puClipPath(g);
  if (!clip) return false;
  if (!puIsRect(clip)) return false;
  var cb; try { cb = clip.geometricBounds; } catch (e) { return false; }
  var nb = puContentBounds(g, clip, dead, unwrapped);
  if (!nb) return true;
  return nb[0] >= cb[0] - PU_EPS && nb[1] <= cb[1] + PU_EPS && nb[2] <= cb[2] + PU_EPS && nb[3] >= cb[3] - PU_EPS;
}

function puUngroup(g) {
  var guard = g.pageItems.length + 2;
  while (g.pageItems.length > 0 && guard-- > 0) {
    var prev = g.pageItems.length;
    try {
      g.pageItems[0].move(g, ElementPlacement.PLACEBEFORE);
    } catch (e) {
      break;
    }
    if (g.pageItems.length >= prev) break;
  }
  if (g.pageItems.length === 0) {
    try { g.remove(); } catch (e) {}
  }
}

function puNoColor(col) {
  try { return !col || col.typename === "NoColor"; } catch (e) { return true; }
}

function puPathUnpainted(p) {
  var hasFill = false, hasStroke = false;
  try { hasFill = !!p.filled && !puNoColor(p.fillColor); } catch (e) {}
  try { hasStroke = !!p.stroked && !puNoColor(p.strokeColor); } catch (e) {}
  try { if (typeof p.opacity === "number" && p.opacity <= 0) return true; } catch (e) {}
  return !hasFill && !hasStroke;
}

function puEmpty(it) {
  try {
    if (it.typename === "PathItem") {
      if (it.clipping || it.guides) return false;
      if (it.parent && it.parent.typename === "CompoundPathItem") return false;
      return puPathUnpainted(it);
    }
    if (it.typename === "CompoundPathItem") {
      if (typeof it.opacity === "number" && it.opacity <= 0) return true;
      var sub = it.pathItems;
      if (!sub || sub.length === 0) return true;
      for (var i = 0; i < sub.length; i++) {
        if (sub[i].clipping || sub[i].guides) return false;
        if (!puPathUnpainted(sub[i])) return false;
      }
      return true;
    }
    if (it.typename === "TextFrame") {
      return String(it.contents || "").replace(/^\s+|\s+$/g, "") === "";
    }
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

function puLiveCount(g, dead, unwrapped) {
  var n = 0;
  for (var i = 0; i < g.pageItems.length; i++) {
    var ch = g.pageItems[i];
    if (puIn(dead, ch)) continue;
    if (ch.typename === "GroupItem" && puIn(unwrapped, ch)) {
      n += puLiveCount(ch, dead, unwrapped);
    } else {
      n++;
    }
  }
  return n;
}

function puClean(items, st, done, dry, dead, unwrapped) {
  for (var i = items.length - 1; i >= 0; i--) {
    var it = items[i];
    if (puSkip(it)) { done.skipped++; continue; }
    var t; try { t = it.typename; } catch (e) { continue; }
    if (t === "GroupItem") {
      var kids = []; for (var k = 0; k < it.pageItems.length; k++) kids.push(it.pageItems[k]);
      puClean(kids, st, done, dry, dead, unwrapped);
      if (it.clipped && st.clip && puClipUseless(it, dead, unwrapped)) {
        done.clip++;
        var cp = puClipPath(it);
        if (!dry) {
          it.clipped = false;
          if (cp) { try { cp.remove(); } catch (e) {} }
          puUngroup(it);
        } else {
          if (cp) dead.push(cp);
          unwrapped.push(it);
        }
        continue;
      }
      if (!it.clipped && st.groups) {
        var n = dry ? puLiveCount(it, dead, unwrapped) : it.pageItems.length;
        if (n === 0) {
          done.groups++;
          if (!dry) { try { it.remove(); } catch (e) {} }
          else dead.push(it);
          continue;
        }
        if (n === 1) {
          done.groups++;
          if (!dry) puUngroup(it);
          else unwrapped.push(it);
          continue;
        }
      }
    } else if (st.empty && puEmpty(it)) {
      done.empty++;
      if (!dry) { try { it.remove(); } catch (e) {} }
      else dead.push(it);
    }
  }
}

function puCollectLayers(layers, out) {
  for (var i = 0; i < layers.length; i++) {
    var L = layers[i];
    try { if (L.locked || !L.visible) continue; } catch (e) {}
    for (var j = 0; j < L.pageItems.length; j++) out.push(L.pageItems[j]);
    if (L.layers && L.layers.length) puCollectLayers(L.layers, out);
  }
}

function puScopeItems(doc, scope) {
  var out = [], i;
  if (scope === "sel") {
    var sel = doc.selection;
    if (!sel || !sel.length || sel.typename === "TextRange") return null;
    for (i = 0; i < sel.length; i++) out.push(sel[i]);
  } else {
    puCollectLayers(doc.layers, out);
  }
  return out;
}

function pdfUnpackClean(jobJson) {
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
    var job = typeof jobJson === "string" ? JSON.parse(jobJson || "{}") : (jobJson || {});
    if (app.documents.length === 0) return JSON.stringify({ ok: false, code: "nodoc" });
    var doc = app.activeDocument, scope = job.scope === "doc" ? "doc" : "sel", dry = !!job.dry;
    var st = job.steps || { clip: true, empty: true, groups: true, outer: true };
    var items = puScopeItems(doc, scope);
    if (!items) return JSON.stringify({ ok: false, code: "nosel" });
    var before = puCount(items, { clips: 0, empty: 0, groups: 0 });
    var done = { clip: 0, empty: 0, groups: 0, outer: 0, skipped: 0 };
    var dead = [], unwrapped = [];
    puClean(items, st, done, dry, dead, unwrapped);

    if (scope === "sel" && st.outer) {
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        try {
          if (puIn(dead, it) || puIn(unwrapped, it)) continue;
          if (!it.parent) continue;
          var liveN = dry ? puLiveCount(it, dead, unwrapped) : it.pageItems.length;
          if (it.typename === "GroupItem" && !it.clipped && !puSkip(it) && liveN > 1) {
            done.outer++;
            if (!dry) puUngroup(it);
            else unwrapped.push(it);
          }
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
  } finally {
    if (hasCoords) {
      try { app.coordinateSystem = prevCoords; } catch (ignore) {}
    }
  }
}
