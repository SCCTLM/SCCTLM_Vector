

function tsErr(e) { return e && e.message ? e.message : String(e); }
function tsDocKey(doc) { try { return doc.fullName.fsName; } catch (e) { return "unsaved:" + doc.name; } }

function tsEditable(tf) {
  try {
    if (tf.locked || tf.hidden) return false;
    var p = tf.layer;
    while (p) {
      if (p.locked || !p.visible) return false;
      p = p.parent && p.parent.typename === "Layer" ? p.parent : null;
    }
  } catch (e) { return false; }
  return true;
}

function tsCollect(items, out) {
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    try {
      if (it.typename === "TextFrame") out.push(it);
      else if (it.typename === "GroupItem") tsCollect(it.pageItems, out);
    } catch (e) {}
  }
}

function tsOverlap(b, r) {
  return !(b[2] < r[0] || b[0] > r[2] || b[1] < r[3] || b[3] > r[1]);
}

function textSwapRead(jobJson) {
  try {
    var job = typeof jobJson === "string" ? JSON.parse(jobJson || "{}") : (jobJson || {});
    if (app.documents.length === 0) return JSON.stringify({ ok: false, code: "nodoc" });
    var doc = app.activeDocument, scope = job.scope || "sel";
    var items = [], kind = "frames", skipped = 0, i;
    if (scope === "sel") {
      var sel = doc.selection;
      if (sel && sel.typename === "TextRange") {
        if (sel.length > 0) { items.push(sel); kind = "range"; }
        else { try { items.push(sel.story.textRange); kind = "range"; } catch (e) {} }
      } else if (sel && sel.length) {
        var frames = []; tsCollect(sel, frames);
        for (i = 0; i < frames.length; i++) { if (tsEditable(frames[i])) items.push(frames[i]); else skipped++; }
      }
      if (!items.length) return JSON.stringify({ ok: false, code: "nosel", skipped: skipped });
    } else {
      var all = doc.textFrames, rect = null;
      if (scope === "artboard") {
        var ab = doc.artboards[doc.artboards.getActiveArtboardIndex()];
        rect = ab.artboardRect;
      }
      for (i = 0; i < all.length; i++) {
        var tf = all[i];
        if (rect) { var gb; try { gb = tf.geometricBounds; } catch (e) { continue; } if (!tsOverlap(gb, rect)) continue; }
        if (tsEditable(tf)) items.push(tf); else skipped++;
      }
    }
    var out = [];
    for (i = 0; i < items.length; i++) {
      var t = "";
      try { t = items[i].contents; } catch (e) { t = ""; }
      out.push({ i: i, text: t });
    }
    var stamp = String(new Date().getTime());
    $.global.__scctlmTS = { docKey: tsDocKey(doc), stamp: stamp, kind: kind, items: items };
    return JSON.stringify({ ok: true, docKey: tsDocKey(doc), stamp: stamp, kind: kind, frames: out, skipped: skipped });
  } catch (e) {
    return JSON.stringify({ ok: false, error: tsErr(e) });
  }
}

function tsReplace(rng, s, e, to) {
  var k, n = e - s;
  if (to.length === n) {
    for (k = 0; k < n; k++) {
      var c = rng.characters[s + k];
      if (c.contents !== to.charAt(k)) c.contents = to.charAt(k);
    }
    return;
  }
  if (to === "") {
    for (k = e - 1; k >= s; k--) rng.characters[k].remove();
    return;
  }

  rng.characters[s].contents = to;
  for (k = 0; k < n - 1; k++) rng.characters[s + to.length].remove();
}

function textSwapApply(jobJson) {
  try {
    var job = typeof jobJson === "string" ? JSON.parse(jobJson || "{}") : (jobJson || {});
    if (app.documents.length === 0) return JSON.stringify({ ok: false, code: "nodoc" });
    var doc = app.activeDocument, cache = $.global.__scctlmTS;
    if (!cache || cache.stamp !== job.stamp) return JSON.stringify({ ok: false, code: "stale" });
    if (cache.docKey !== tsDocKey(doc) || job.docKey !== cache.docKey) return JSON.stringify({ ok: false, code: "doc-changed" });
    var done = 0, chars = 0, failed = [], frames = job.frames || [];
    for (var f = 0; f < frames.length; f++) {
      var fr = frames[f], item = cache.items[fr.i];
      if (!item) { failed.push({ i: fr.i, code: "stale" }); continue; }
      var rng, now;
      try { rng = cache.kind === "range" ? item : item.textRange; now = item.contents; } catch (e) { failed.push({ i: fr.i, code: "stale" }); continue; }
      if (now !== fr.text) { failed.push({ i: fr.i, code: "text-changed" }); continue; }
      if (rng.characters.length !== now.length) { failed.push({ i: fr.i, code: "len" }); continue; }
      var ch = fr.changes || [];
      try {
        for (var c = ch.length - 1; c >= 0; c--) { tsReplace(rng, ch[c].s, ch[c].e, ch[c].to); chars += ch[c].e - ch[c].s; }
        done++;
      } catch (e) {
        failed.push({ i: fr.i, code: "failed", error: tsErr(e) });
      }
    }
    $.global.__scctlmTS = null;
    try { app.redraw(); } catch (ignore) {}
    return JSON.stringify({ ok: true, done: done, chars: chars, failed: failed });
  } catch (e) {
    return JSON.stringify({ ok: false, error: tsErr(e) });
  }
}
