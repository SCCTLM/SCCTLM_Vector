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
    if (n === 5) {
      var a = pts[0].anchor, z = pts[4].anchor;
      if (Math.abs(a[0] - z[0]) > 0.01 || Math.abs(a[1] - z[1]) > 0.01) return false;
      n = 4;
    }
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

function puIsClippingItem(it) {
  try {
    if (it.typename === "PathItem" && it.clipping) return true;
    if (it.typename === "CompoundPathItem" && it.pathItems.length && it.pathItems[0].clipping) return true;
  } catch (e) {}
  return false;
}

function puClipPath(g) {
  for (var i = 0; i < g.pageItems.length; i++) {
    if (puIsClippingItem(g.pageItems[i])) return g.pageItems[i];
  }
  return null;
}

function puClipPaths(g) {
  var out = [];
  for (var i = 0; i < g.pageItems.length; i++) {
    if (puIsClippingItem(g.pageItems[i])) out.push(g.pageItems[i]);
  }
  return out;
}

function puIsInvisibleFrame(it) {
  try {
    if (it.typename === "PathItem") {
      if (it.guides) return false;
      return !it.filled && !it.stroked;
    }
    if (it.typename === "CompoundPathItem") {
      if (!it.pathItems.length) return true;
      for (var i = 0; i < it.pathItems.length; i++) {
        var sub = it.pathItems[i];
        if (sub.guides || sub.filled || sub.stroked) return false;
      }
      return true;
    }
  } catch (e) {}
  return false;
}

function puEmpty(it) {
  try {
    if (it.typename === "PathItem") {
      if (it.clipping || it.guides) return false;
      if (it.parent && it.parent.typename === "CompoundPathItem") return false;
      return !it.filled && !it.stroked;
    }
    if (it.typename === "CompoundPathItem") {
      if (it.pathItems.length && it.pathItems[0].clipping) return false;
      return puIsInvisibleFrame(it);
    }
    if (it.typename === "TextFrame") return it.contents === "";
  } catch (e) {}
  return false;
}

function puContentBounds(g, clip) {
  var u = null;
  for (var i = 0; i < g.pageItems.length; i++) {
    var it = g.pageItems[i];
    if (it === clip || puSkip(it) || puEmpty(it)) continue;
    var b;
    try {
      // Illustrator's visibleBounds on a clipped GroupItem returns unclipped child overflow; use its clip path instead.
      if (it.typename === "GroupItem" && it.clipped) {
        var subClip = puClipPath(it);
        b = subClip ? subClip.geometricBounds : it.visibleBounds;
      } else {
        b = it.visibleBounds;
      }
    } catch (e) { continue; }
    if (!u) u = [b[0], b[1], b[2], b[3]];
    else {
      u[0] = Math.min(u[0], b[0]);
      u[1] = Math.max(u[1], b[1]);
      u[2] = Math.max(u[2], b[2]);
      u[3] = Math.min(u[3], b[3]);
    }
  }
  return u;
}

function puScanRaster(g, clip, info) {
  for (var i = 0; i < g.pageItems.length; i++) {
    var it = g.pageItems[i];
    if (it === clip || puSkip(it)) continue;
    var t; try { t = it.typename; } catch (e) { continue; }
    if (t === "RasterItem" || t === "PlacedItem") {
      info.hasRaster = true;
    } else if (t === "GroupItem") {
      if (!it.clipped) {
        puScanRaster(it, null, info);
      } else {
        var sub = { hasRaster: false, hasNonRaster: false };
        puScanRaster(it, puClipPath(it), sub);
        if (sub.hasRaster && !sub.hasNonRaster) info.hasRaster = true;
        else info.hasNonRaster = true;
      }
    } else if (!puEmpty(it)) {
      info.hasNonRaster = true;
    }
    if (info.hasNonRaster) return;
  }
}

function puIsPhotoCrop(g) {
  var clip = puClipPath(g);
  if (!clip) return false;
  var info = { hasRaster: false, hasNonRaster: false };
  puScanRaster(g, clip, info);
  if (!info.hasRaster || info.hasNonRaster) return false;
  if (!puIsRect(clip)) return true;
  var cb;
  try { cb = clip.geometricBounds; } catch (e) { return false; }
  var nb = puContentBounds(g, clip);
  if (!nb) return false;
  return nb[0] < cb[0] - PU_EPS || nb[1] > cb[1] + PU_EPS || nb[2] > cb[2] + PU_EPS || nb[3] < cb[3] - PU_EPS;
}

function puClearClipFlag(cp) {
  try {
    if (cp.typename === "PathItem") cp.clipping = false;
    else if (cp.typename === "CompoundPathItem") {
      for (var i = 0; i < cp.pathItems.length; i++) cp.pathItems[i].clipping = false;
    }
  } catch (e) {}
}

function puUngroup(g) {
  var kids = [], moved = [];
  for (var i = 0; i < g.pageItems.length; i++) kids.push(g.pageItems[i]);
  for (var j = 0; j < kids.length; j++) {
    var child = kids[j];
    if (puSkip(child)) continue;
    try {
      child.move(g, ElementPlacement.PLACEBEFORE);
      moved.push(child);
    } catch (e) {}
  }
  var removed = false;
  if (g.pageItems.length === 0) {
    try { g.remove(); removed = true; } catch (e) {}
  }
  return { moved: moved, removed: removed };
}

function puHasRef(arr, target) {
  for (var i = 0; i < arr.length; i++) {
    try { if (arr[i] === target) return true; } catch (e) {}
  }
  return false;
}

function puEmbedOne(it) {
  var parent = it.parent;
  var before = [];
  if (parent && parent.pageItems) {
    for (var i = 0; i < parent.pageItems.length; i++) {
      var prev = parent.pageItems[i];
      if (prev !== it) before.push(prev);
    }
  }
  it.embed();
  var added = [];
  if (parent && parent.pageItems) {
    for (var j = 0; j < parent.pageItems.length; j++) {
      var cur = parent.pageItems[j];
      if (!puHasRef(before, cur)) added.push(cur);
    }
  }
  return added;
}

function puEmbedTree(items, done) {
  var out = [];
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    if (puSkip(it)) { out.push(it); continue; }
    var t; try { t = it.typename; } catch (e) { continue; }
    if (t === "PlacedItem") {
      try {
        var added = puEmbedOne(it);
        done.embed++;
        for (var a = 0; a < added.length; a++) out.push(added[a]);
      } catch (e) {
        done.skipped++;
      }
    } else if (t === "GroupItem") {
      var kids = [];
      for (var k = 0; k < it.pageItems.length; k++) kids.push(it.pageItems[k]);
      puEmbedTree(kids, done);
      out.push(it);
    } else {
      out.push(it);
    }
  }
  return out;
}

function puClean(items, st, done, kept) {
  for (var i = items.length - 1; i >= 0; i--) {
    var it = items[i];
    if (puSkip(it)) { done.skipped++; continue; }
    var t; try { t = it.typename; } catch (e) { continue; }
    if (t === "GroupItem") {
      var kids = [];
      for (var k = 0; k < it.pageItems.length; k++) kids.push(it.pageItems[k]);
      puClean(kids, st, done, null);

      if (it.clipped) {
        if (st.keepPhotoClip && puIsPhotoCrop(it)) {
          if (kept) kept.push(it);
          continue;
        }
        var cps = puClipPaths(it);
        try {
          it.clipped = false;
        } catch (e) {
          done.skipped++;
          if (kept) kept.push(it);
          continue;
        }
        done.clip++;
        for (var c = 0; c < cps.length; c++) {
          if (puSkip(cps[c])) { done.skipped++; continue; }
          puClearClipFlag(cps[c]);
          if (st.frames && puIsInvisibleFrame(cps[c])) {
            try {
              cps[c].remove();
              done.frames++;
            } catch (e) {
              done.skipped++;
            }
          }
        }
        if (it.pageItems.length === 0) {
          try { it.remove(); } catch (e) {}
        } else {
          var resC = puUngroup(it);
          if (kept) {
            for (var u = 0; u < resC.moved.length; u++) kept.push(resC.moved[u]);
            if (!resC.removed) kept.push(it);
          }
        }
        continue;
      }

      var n = it.pageItems.length;
      if (n === 0) {
        try { it.remove(); done.groups++; } catch (e) { done.skipped++; }
        continue;
      }
      if (st.ungroup || n === 1) {
        var resG = puUngroup(it);
        if (resG.removed || resG.moved.length) done.groups++;
        if (kept) {
          for (var m = 0; m < resG.moved.length; m++) kept.push(resG.moved[m]);
          if (!resG.removed) kept.push(it);
        }
        continue;
      }
      if (kept) kept.push(it);
    } else if (st.frames && puEmpty(it)) {
      try {
        it.remove();
        done.frames++;
      } catch (e) {
        done.skipped++;
      }
    } else if (kept) {
      kept.push(it);
    }
  }
}

function puCollectLayer(L, out) {
  try { if (L.locked || !L.visible) return; } catch (e) { return; }
  for (var j = 0; j < L.pageItems.length; j++) out.push(L.pageItems[j]);
  if (L.layers) {
    for (var s = 0; s < L.layers.length; s++) puCollectLayer(L.layers[s], out);
  }
}

function puScopeItems(doc, scope) {
  var out = [], i;
  if (scope === "sel") {
    var sel = doc.selection;
    if (!sel || !sel.length || sel.typename === "TextRange") return null;
    for (i = 0; i < sel.length; i++) out.push(sel[i]);
  } else {
    for (i = 0; i < doc.layers.length; i++) puCollectLayer(doc.layers[i], out);
  }
  return out;
}

function puSelectItems(doc, items) {
  if (!items || !items.length) return;
  try {
    doc.selection = items;
    return;
  } catch (ignore) {}
  // Fallback when bulk selection assignment is rejected; cap loop to avoid freezing Illustrator on huge files.
  if (items.length > 2000) return;
  try {
    doc.selection = null;
    for (var s = 0; s < items.length; s++) {
      try { items[s].selected = true; } catch (ignore) {}
    }
  } catch (ignore) {}
}

function pdfUnpackClean(jobJson) {
  try {
    var job = typeof jobJson === "string" ? JSON.parse(jobJson || "{}") : (jobJson || {});
    if (app.documents.length === 0) return JSON.stringify({ ok: false, code: "nodoc" });
    var doc = app.activeDocument, scope = job.scope === "doc" ? "doc" : "sel";
    var raw = job.steps || {};
    var st = {
      embed: raw.embed !== false,
      ungroup: raw.ungroup !== false,
      keepPhotoClip: raw.keepPhotoClip !== false,
      frames: raw.frames !== false
    };
    var items = puScopeItems(doc, scope);
    if (!items) return JSON.stringify({ ok: false, code: "nosel" });
    var done = { embed: 0, clip: 0, groups: 0, frames: 0, skipped: 0 };

    if (st.embed) {
      var prevUI = null;
      try {
        prevUI = app.userInteractionLevel;
        app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
      } catch (ignore) { prevUI = null; }
      try {
        items = puEmbedTree(items, done);
      } finally {
        if (prevUI !== null) {
          try { app.userInteractionLevel = prevUI; } catch (ignore) {}
        }
      }
    }

    var kept = scope === "sel" ? [] : null;
    puClean(items, st, done, kept);
    if (kept) puSelectItems(doc, kept);

    try { app.redraw(); } catch (ignore) {}
    return JSON.stringify({ ok: true, done: done });
  } catch (e) {
    return JSON.stringify({ ok: false, error: puErr(e) });
  }
}
