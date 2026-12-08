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
    var t = it.typename;
    if (t === "PathItem" && it.clipping) return true;
    if (t === "CompoundPathItem") {
      var pi = it.pathItems;
      if (pi.length && pi[0].clipping) return true;
    }
  } catch (e) {}
  return false;
}

function puClipPath(g) {
  var pi = g.pageItems, len = pi.length;
  for (var i = 0; i < len; i++) {
    if (puIsClippingItem(pi[i])) return pi[i];
  }
  return null;
}

function puClipPaths(g) {
  var out = [], pi = g.pageItems, len = pi.length;
  for (var i = 0; i < len; i++) {
    if (puIsClippingItem(pi[i])) out.push(pi[i]);
  }
  return out;
}

function puIsInvisibleFrame(it) {
  try {
    var t = it.typename;
    if (t === "PathItem") {
      if (it.guides) return false;
      return !it.filled && !it.stroked;
    }
    if (t === "CompoundPathItem") {
      var pi = it.pathItems, len = pi.length;
      if (!len) return true;
      for (var i = 0; i < len; i++) {
        var sub = pi[i];
        if (sub.guides || sub.filled || sub.stroked) return false;
      }
      return true;
    }
  } catch (e) {}
  return false;
}

function puEmpty(it) {
  try {
    var t = it.typename;
    if (t === "PathItem") {
      if (it.clipping || it.guides) return false;
      if (it.parent && it.parent.typename === "CompoundPathItem") return false;
      return !it.filled && !it.stroked;
    }
    if (t === "CompoundPathItem") {
      var pi = it.pathItems;
      if (pi.length && pi[0].clipping) return false;
      return puIsInvisibleFrame(it);
    }
    if (t === "TextFrame") return it.contents === "";
  } catch (e) {}
  return false;
}

function puContentBounds(g, clip) {
  var u = null, pi = g.pageItems, len = pi.length;
  for (var i = 0; i < len; i++) {
    var it = pi[i];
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
      if (b[0] < u[0]) u[0] = b[0];
      if (b[1] > u[1]) u[1] = b[1];
      if (b[2] > u[2]) u[2] = b[2];
      if (b[3] < u[3]) u[3] = b[3];
    }
  }
  return u;
}

// mask bits: 1 = hasRaster, 2 = hasNonRaster
function puIsPhotoCrop(g, contentMask) {
  if (contentMask !== 1) return false;
  var clip = puClipPath(g);
  if (!clip) return false;
  if (!puIsRect(clip)) return true;
  var cb;
  try { cb = clip.geometricBounds; } catch (e) { return false; }
  var nb = puContentBounds(g, clip);
  if (!nb) return false;
  return nb[0] < cb[0] - PU_EPS || nb[1] > cb[1] + PU_EPS || nb[2] > cb[2] + PU_EPS || nb[3] < cb[3] - PU_EPS;
}

function puClearClipFlag(cp) {
  try {
    var t = cp.typename;
    if (t === "PathItem") cp.clipping = false;
    else if (t === "CompoundPathItem") {
      var pi = cp.pathItems, len = pi.length;
      for (var i = 0; i < len; i++) pi[i].clipping = false;
    }
  } catch (e) {}
}

function puUngroupTo(g, anchor) {
  var pi = g.pageItems, len = pi.length, kids = [], moved = [];
  for (var i = 0; i < len; i++) kids.push(pi[i]);
  var target = anchor || g;
  for (var j = 0; j < len; j++) {
    var child = kids[j];
    if (puSkip(child)) continue;
    try {
      child.move(target, ElementPlacement.PLACEBEFORE);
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
  for (var i = 0, len = arr.length; i < len; i++) {
    try { if (arr[i] === target) return true; } catch (e) {}
  }
  return false;
}

function puEmbedOne(it) {
  var parent = it.parent;
  var before = [], idx = -1, beforeLen = 0;
  if (parent && parent.pageItems) {
    var pi = parent.pageItems;
    beforeLen = pi.length;
    for (var i = 0; i < beforeLen; i++) {
      var prev = pi[i];
      if (prev === it) idx = i;
      else before.push(prev);
    }
  }
  it.embed();
  var added = [];
  if (parent && parent.pageItems) {
    var afterPi = parent.pageItems, afterLen = afterPi.length;
    // Fast path: Illustrator usually replaces the PlacedItem in-place at idx with 1 GroupItem/RasterItem.
    if (idx >= 0 && afterLen === beforeLen && idx < afterLen) {
      var candidate = afterPi[idx];
      if (!puHasRef(before, candidate)) return [candidate];
    }
    for (var j = 0; j < afterLen; j++) {
      var cur = afterPi[j];
      if (!puHasRef(before, cur)) added.push(cur);
    }
  }
  return added;
}

function puEmbedTree(items, done) {
  var out = [], len = items.length;
  for (var i = 0; i < len; i++) {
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
      var pi = it.pageItems, kLen = pi.length, kids = [];
      for (var k = 0; k < kLen; k++) kids.push(pi[k]);
      puEmbedTree(kids, done);
      out.push(it);
    } else {
      out.push(it);
    }
  }
  return out;
}

// Returns 2-bit content mask of surviving items: 1 = hasRaster, 2 = hasNonRaster
function puClean(items, st, done, kept, destAnchor, compounds) {
  var mask = 0, len = items.length;
  for (var i = 0; i < len; i++) {
    var it = items[i];
    if (puSkip(it)) { done.skipped++; continue; }
    var t; try { t = it.typename; } catch (e) { continue; }

    if (t === "GroupItem") {
      var pi = it.pageItems, kLen = pi.length, kids = [];
      for (var k = 0; k < kLen; k++) kids.push(pi[k]);

      if (it.clipped) {
        var childMask = puClean(kids, st, done, null, null, null);
        if (st.keepPhotoClip && puIsPhotoCrop(it, childMask)) {
          if (destAnchor) {
            try { it.move(destAnchor, ElementPlacement.PLACEBEFORE); } catch (e) {}
          }
          if (kept) kept.push(it);
          mask |= 1;
          continue;
        }
        var cps = puClipPaths(it);
        try {
          it.clipped = false;
        } catch (e) {
          done.skipped++;
          if (destAnchor) try { it.move(destAnchor, ElementPlacement.PLACEBEFORE); } catch (e2) {}
          if (kept) kept.push(it);
          mask |= childMask || 2;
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
          var resC = puUngroupTo(it, destAnchor);
          for (var u = 0; u < resC.moved.length; u++) {
            var mvC = resC.moved[u];
            if (kept) kept.push(mvC);
            if (compounds) {
              try {
                if (mvC.typename === "CompoundPathItem" && mvC.pathItems.length > 1) compounds.push(mvC);
              } catch (ignore) {}
            }
          }
          if (!resC.removed) {
            if (destAnchor) try { it.move(destAnchor, ElementPlacement.PLACEBEFORE); } catch (e) {}
            if (kept) kept.push(it);
          }
        }
        mask |= childMask;
        continue;
      }

      // Unclipped GroupItem: when st.ungroup is on, flatten children straight to outermost anchor in 1 move.
      var flattenAnchor = st.ungroup ? (destAnchor || it) : null;
      var subMask = puClean(kids, st, done, flattenAnchor ? kept : null, flattenAnchor, flattenAnchor ? compounds : null);
      mask |= subMask;

      var n = it.pageItems.length;
      if (n === 0) {
        try { it.remove(); done.groups++; } catch (e) { done.skipped++; }
        continue;
      }
      if (st.ungroup || n === 1) {
        var resG = puUngroupTo(it, destAnchor);
        if (resG.removed || resG.moved.length || n < kLen) done.groups++;
        if (!flattenAnchor) {
          for (var m = 0; m < resG.moved.length; m++) {
            var mvG = resG.moved[m];
            if (kept) kept.push(mvG);
            if (compounds) {
              try {
                if (mvG.typename === "CompoundPathItem" && mvG.pathItems.length > 1) compounds.push(mvG);
              } catch (ignore) {}
            }
          }
        }
        if (!resG.removed) {
          if (destAnchor) try { it.move(destAnchor, ElementPlacement.PLACEBEFORE); } catch (e) {}
          if (kept) kept.push(it);
        }
        continue;
      }
      if (destAnchor) try { it.move(destAnchor, ElementPlacement.PLACEBEFORE); } catch (e) {}
      if (kept) kept.push(it);
    } else if (st.frames && puEmpty(it)) {
      try {
        it.remove();
        done.frames++;
      } catch (e) {
        done.skipped++;
      }
    } else {
      if (t === "RasterItem" || t === "PlacedItem") mask |= 1;
      else if (!puIsClippingItem(it)) mask |= 2;
      if (destAnchor) {
        try { it.move(destAnchor, ElementPlacement.PLACEBEFORE); } catch (e) {}
      }
      if (kept) kept.push(it);
      if (compounds && t === "CompoundPathItem") {
        try {
          if (it.pathItems.length > 1 && !it.pathItems[0].clipping) compounds.push(it);
        } catch (ignore) {}
      }
    }
  }
  return mask;
}

function puCollectLayer(L, out) {
  try { if (L.locked || !L.visible) return; } catch (e) { return; }
  var pi = L.pageItems, len = pi.length;
  for (var j = 0; j < len; j++) out.push(pi[j]);
  if (L.layers) {
    var ls = L.layers, sLen = ls.length;
    for (var s = 0; s < sLen; s++) puCollectLayer(ls[s], out);
  }
}

function puScopeItems(doc, scope) {
  var out = [], i;
  if (scope === "sel") {
    var sel = doc.selection;
    if (!sel || !sel.length || sel.typename === "TextRange") return null;
    for (i = 0; i < sel.length; i++) out.push(sel[i]);
  } else {
    var ls = doc.layers, lLen = ls.length;
    for (i = 0; i < lLen; i++) puCollectLayer(ls[i], out);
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

function puSampleCubic(p0, c1, c2, p3, out) {
  for (var s = 1; s <= 4; s++) {
    var t = s / 4, mt = 1 - t;
    var mt2 = mt * mt, t2 = t * t;
    var a = mt2 * mt, b = 3 * mt2 * t, c = 3 * mt * t2, d = t2 * t;
    out.push([
      a * p0[0] + b * c1[0] + c * c2[0] + d * p3[0],
      a * p0[1] + b * c1[1] + c * c2[1] + d * p3[1]
    ]);
  }
}

function puPathPoly(p) {
  var pts = p.pathPoints, n = pts.length, poly = [];
  if (n < 3) return poly;
  for (var i = 0; i < n; i++) {
    var a = pts[i], b = pts[(i + 1) % n];
    var an = a.anchor, bn = b.anchor, r = a.rightDirection, l = b.leftDirection;
    var curved = Math.abs(r[0] - an[0]) > 0.01 || Math.abs(r[1] - an[1]) > 0.01 ||
                 Math.abs(l[0] - bn[0]) > 0.01 || Math.abs(l[1] - bn[1]) > 0.01;
    if (curved) puSampleCubic(an, r, l, bn, poly);
    else poly.push([bn[0], bn[1]]);
  }
  return poly;
}

function puPointInPoly(pt, poly) {
  var n = poly.length;
  if (n < 3) return false;
  var x = pt[0], y = pt[1], inside = false;
  for (var i = 0, j = n - 1; i < n; j = i++) {
    var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}

function puMoveInto(item, container) {
  try { item.move(container, ElementPlacement.PLACEATEND); }
  catch (e) { item.move(container, ElementPlacement.INSIDE); }
}

function puSplitOneCompound(cp) {
  var paths = [], n, i, j;
  try {
    var pi = cp.pathItems;
    n = pi.length;
    if (n <= 1) return null;
    for (i = 0; i < n; i++) {
      var sp = pi[i];
      if (puSkip(sp)) return null;
      paths.push(sp);
    }
  } catch (e) { return null; }

  var parent = cp.parent;
  if (!parent || !parent.groupItems) return null;

  // Read only geometricBounds upfront (1 DOM call/path); lazily read pathPoints only on bbox hits.
  var boxes = [], areas = [], order = [];
  for (i = 0; i < n; i++) {
    var b;
    try { b = paths[i].geometricBounds; } catch (e) { return null; }
    boxes.push(b);
    areas.push(Math.max(0, b[2] - b[0]) * Math.max(0, b[1] - b[3]));
    order.push(i);
  }
  order.sort(function (a, b) { return areas[a] - areas[b]; });

  var polys = [], samples = [], parentOf = [];
  for (i = 0; i < n; i++) parentOf.push(-1);

  for (var oi = 0; oi < n; oi++) {
    var idxI = order[oi], bi = boxes[idxI], ai = areas[idxI];
    // Because order is sorted by area ascending, the first containing oj is guaranteed smallest-area.
    for (var oj = oi + 1; oj < n; oj++) {
      var idxJ = order[oj];
      if (areas[idxJ] <= ai + 0.01) continue;
      var bj = boxes[idxJ];
      if (bi[0] < bj[0] - PU_EPS || bi[1] > bj[1] + PU_EPS || bi[2] > bj[2] + PU_EPS || bi[3] < bj[3] - PU_EPS) continue;

      if (!samples[idxI]) {
        var pt = null;
        try {
          var ptsI = paths[idxI].pathPoints;
          if (ptsI.length) pt = ptsI[0].anchor;
        } catch (e) {}
        samples[idxI] = pt || [(bi[0] + bi[2]) / 2, (bi[1] + bi[3]) / 2];
      }
      if (!polys[idxJ]) {
        try { polys[idxJ] = puPathPoly(paths[idxJ]); } catch (e) { polys[idxJ] = []; }
      }
      if (polys[idxJ].length >= 3 && puPointInPoly(samples[idxI], polys[idxJ])) {
        parentOf[idxI] = idxJ;
        break;
      }
    }
  }

  var rootIds = [], groups = {};
  for (i = 0; i < n; i++) {
    var r = i, depth = 0;
    while (parentOf[r] !== -1 && depth < n) { r = parentOf[r]; depth++; }
    if (!groups[r]) { groups[r] = []; rootIds.push(r); }
    groups[r].push({ path: paths[i], depth: depth });
  }
  if (rootIds.length <= 1) return null;

  var outGroup = parent.groupItems.add();
  outGroup.move(cp, ElementPlacement.PLACEBEFORE);
  try { if (cp.name) outGroup.name = cp.name; } catch (ignore) {}
  try { if (cp.opacity < 100) outGroup.opacity = cp.opacity; } catch (ignore) {}
  try { if (cp.blendingMode) outGroup.blendingMode = cp.blendingMode; } catch (ignore) {}

  var hasPolarity = typeof PolarityValues !== "undefined";
  for (i = 0; i < rootIds.length; i++) {
    var grp = groups[rootIds[i]];
    if (grp.length === 1) {
      try { puMoveInto(grp[0].path, outGroup); } catch (e) {}
    } else {
      try {
        var newCp = outGroup.compoundPathItems.add();
        for (j = 0; j < grp.length; j++) {
          var p = grp[j].path, d = grp[j].depth;
          puMoveInto(p, newCp);
          try { p.evenodd = true; } catch (ignore) {}
          if (hasPolarity) {
            try { p.polarity = (d % 2 === 1) ? PolarityValues.NEGATIVE : PolarityValues.POSITIVE; } catch (ignore) {}
          }
        }
      } catch (e) {}
    }
  }
  try { if (cp.pathItems.length === 0) cp.remove(); } catch (ignore) {}
  return { group: outGroup, shapes: rootIds.length };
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
    var done = { embed: 0, clip: 0, groups: 0, split: 0, frames: 0, skipped: 0 };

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

    // Clear selection before DOM mutations so Illustrator skips per-item selection box updates.
    try { doc.selection = null; } catch (ignore) {}

    var kept = scope === "sel" ? [] : null;
    var compounds = st.ungroup ? [] : null;
    puClean(items, st, done, kept, null, compounds);

    if (compounds && compounds.length) {
      if (kept) {
        for (var ki = 0; ki < kept.length; ki++) {
          var kItem = kept[ki];
          try {
            if (kItem.typename === "CompoundPathItem" && kItem.pathItems.length > 1 && !kItem.pathItems[0].clipping) {
              var sRes = puSplitOneCompound(kItem);
              if (sRes) { done.split++; kept[ki] = sRes.group; }
            }
          } catch (ignore) {}
        }
      } else {
        for (var ci = 0; ci < compounds.length; ci++) {
          if (puSplitOneCompound(compounds[ci])) done.split++;
        }
      }
    }

    if (kept) puSelectItems(doc, kept);

    try { app.redraw(); } catch (ignore) {}
    return JSON.stringify({ ok: true, done: done });
  } catch (e) {
    return JSON.stringify({ ok: false, error: puErr(e) });
  }
}
