

var CS_NS = "http://ns.scctlm.vn/vector/1.0/";
var CS_PROP = "rgbSnapshot";
var CS_EPS = 0.6;

function csErr(e) { return e && e.message ? e.message : String(e); }
function csDocKey(doc) { try { return doc.fullName.fsName; } catch (e) { return "unsaved:" + doc.name; } }
function csSpace(doc) {
  return (typeof DocumentColorSpace !== "undefined" && doc.documentColorSpace === DocumentColorSpace.CMYK) ? "CMYK" : "RGB";
}
function csR(n) { return Math.round(n * 100) / 100; }

function csEnc(c) {
  if (!c) return ["N"];
  var t = c.typename;
  if (t === "RGBColor") return ["R", csR(c.red), csR(c.green), csR(c.blue)];
  if (t === "CMYKColor") return ["C", csR(c.cyan), csR(c.magenta), csR(c.yellow), csR(c.black)];
  if (t === "GrayColor") return ["G", csR(c.gray)];
  if (t === "NoColor") return ["N"];
  if (t === "SpotColor") { var nm = ""; try { nm = c.spot.name; } catch (e) {} return ["S", nm, csR(c.tint)]; }
  return ["X", t];
}
function csDec(a) {
  var c;
  if (a[0] === "R") { c = new RGBColor(); c.red = a[1]; c.green = a[2]; c.blue = a[3]; return c; }
  if (a[0] === "C") { c = new CMYKColor(); c.cyan = a[1]; c.magenta = a[2]; c.yellow = a[3]; c.black = a[4]; return c; }
  if (a[0] === "G") { c = new GrayColor(); c.gray = a[1]; return c; }
  return null;
}
function csSame(a, b) {
  if (!a || !b || a[0] !== b[0] || a.length !== b.length) return false;
  for (var i = 1; i < a.length; i++) {
    if (typeof a[i] === "number") { if (Math.abs(a[i] - b[i]) > CS_EPS) return false; }
    else if (a[i] !== b[i]) return false;
  }
  return true;
}

function csPlain(a) { return a && (a[0] === "R" || a[0] === "C" || a[0] === "G"); }

function csKey(item, i, prefix) {
  try { var u = item.uuid; if (u) return "u" + u; } catch (e) {}
  return prefix + i;
}
function csBounds(item) { try { var b = item.geometricBounds; return [csR(b[0]), csR(b[1]), csR(b[2]), csR(b[3])]; } catch (e) { return null; } }
function csSameBounds(a, b) {
  if (!a || !b) return true;
  for (var i = 0; i < 4; i++) if (Math.abs(a[i] - b[i]) > 0.5) return false;
  return true;
}

function csRead(doc) {
  var out = { items: {}, text: {}, spots: {}, grads: {}, swatches: {} }, i, j;
  var paths = doc.pathItems;
  for (i = 0; i < paths.length; i++) {
    var p = paths[i], k = csKey(p, i, "p");
    var f = ["N"], s = ["N"];
    try { f = p.filled ? csEnc(p.fillColor) : ["N"]; } catch (e) {}
    try { s = p.stroked ? csEnc(p.strokeColor) : ["N"]; } catch (e) {}
    out.items[k] = { f: f, s: s, b: csBounds(p) };
  }
  var tfs = doc.textFrames;
  for (i = 0; i < tfs.length; i++) {
    var tf = tfs[i], runs = [];
    try {
      var tr = tf.textRanges;
      for (j = 0; j < tr.length; j++) {
        var ca = tr[j].characterAttributes, fc = ["N"], sc = ["N"];
        try { fc = csEnc(ca.fillColor); } catch (e) {}
        try { sc = csEnc(ca.strokeColor); } catch (e) {}
        runs.push({ n: tr[j].length, f: fc, s: sc });
      }
    } catch (e) {}
    out.text[csKey(tf, i, "t")] = runs;
  }
  for (i = 0; i < doc.spots.length; i++) {
    try { var sp = doc.spots[i]; if (sp.name === "[Registration]") continue; out.spots["n" + sp.name] = csEnc(sp.color); } catch (e) {}
  }
  for (i = 0; i < doc.gradients.length; i++) {
    try {
      var g = doc.gradients[i], st = [];
      for (j = 0; j < g.gradientStops.length; j++) st.push(csEnc(g.gradientStops[j].color));
      out.grads["n" + g.name] = st;
    } catch (e) {}
  }
  for (i = 0; i < doc.swatches.length; i++) {
    try { var sw = doc.swatches[i], e2 = csEnc(sw.color); if (csPlain(e2)) out.swatches["n" + sw.name] = e2; } catch (e) {}
  }
  return out;
}

function csCount(snap) {
  var n = 0, k;
  for (k in snap.items) if (snap.items.hasOwnProperty(k)) { if (csPlain(snap.items[k].f)) n++; if (csPlain(snap.items[k].s)) n++; }
  for (k in snap.text) if (snap.text.hasOwnProperty(k)) n += snap.text[k].length;
  for (k in snap.spots) if (snap.spots.hasOwnProperty(k)) n++;
  for (k in snap.grads) if (snap.grads.hasOwnProperty(k)) n += snap.grads[k].length;
  return n;
}

function csEmbedded(doc) { try { return doc.rasterItems.length; } catch (e) { return 0; } }

function csXmpReady() {
  try {
    if (typeof XMPMeta === "undefined") {
      if (typeof ExternalObject === "undefined") return false;
      if (!ExternalObject.AdobeXMPScript) ExternalObject.AdobeXMPScript = new ExternalObject("lib:AdobeXMPScript");
    }
    XMPMeta.registerNamespace(CS_NS, "scctlm");
    return true;
  } catch (e) { return false; }
}
function csLoad(doc) {
  if (csXmpReady()) {
    try {
      var x = new XMPMeta(doc.XMPString), p = x.getProperty(CS_NS, CS_PROP);
      if (p && String(p.value)) return { snap: JSON.parse(String(p.value)), store: "xmp" };
    } catch (e) {}
  }
  var mem = $.global.__scctlmColorSnap;
  if (mem && mem[csDocKey(doc)]) return { snap: mem[csDocKey(doc)], store: "memory" };
  return { snap: null, store: "" };
}
function csSave(doc, snap) {
  if (csXmpReady()) {
    try {
      var x = new XMPMeta(doc.XMPString);
      if (snap) x.setProperty(CS_NS, CS_PROP, JSON.stringify(snap)); else x.deleteProperty(CS_NS, CS_PROP);
      doc.XMPString = x.serialize(typeof XMPConst !== "undefined" ? XMPConst.SERIALIZE_USE_COMPACT_FORMAT : 0);
      if ($.global.__scctlmColorSnap) delete $.global.__scctlmColorSnap[csDocKey(doc)];
      return "xmp";
    } catch (e) {}
  }
  var mem = $.global.__scctlmColorSnap || ($.global.__scctlmColorSnap = {});
  if (snap) mem[csDocKey(doc)] = snap; else delete mem[csDocKey(doc)];
  return "memory";
}

function csSetPath(p, which, color) {
  if (!color) return false;
  if (which === "f") p.fillColor = color; else p.strokeColor = color;
  return true;
}

function csRestore(doc, snap, before) {

  var res = { restored: 0, edited: 0, missing: 0 }, i, j, k;
  var paths = doc.pathItems;
  for (i = 0; i < paths.length; i++) {
    var p = paths[i], key = csKey(p, i, "p"), rec = snap.items[key], now = before.items[key];
    if (!rec || !now) { res.missing++; continue; }
    if (key.charAt(0) === "p" && !csSameBounds(rec.b, now.b)) { res.missing++; continue; }
    var parts = ["f", "s"];
    for (k = 0; k < 2; k++) {
      var w = parts[k], orig = rec[w], post = rec[w + "p"], cur = now[w];
      if (!csPlain(orig) || orig[0] !== "R") continue;
      if (post && csSame(post, cur)) { if (csSetPath(p, w, csDec(orig))) res.restored++; }
      else if (csPlain(cur)) res.edited++;
    }
  }
  var tfs = doc.textFrames;
  for (i = 0; i < tfs.length; i++) {
    var tf = tfs[i], tkey = csKey(tf, i, "t"), truns = snap.text[tkey], nruns = before.text[tkey];
    if (!truns || !nruns) continue;
    var tr = tf.textRanges;
    if (tr.length !== truns.length || nruns.length !== truns.length) { res.edited += nruns.length; continue; }
    for (j = 0; j < truns.length; j++) {
      if (tr[j].length !== truns[j].n) { res.edited++; continue; }
      var ca = tr[j].characterAttributes;
      if (truns[j].f[0] === "R" && truns[j].fp && csSame(truns[j].fp, nruns[j].f)) { ca.fillColor = csDec(truns[j].f); res.restored++; }
      else if (truns[j].f[0] === "R") res.edited++;
      if (truns[j].s[0] === "R" && truns[j].sp && csSame(truns[j].sp, nruns[j].s)) { ca.strokeColor = csDec(truns[j].s); }
    }
  }
  for (i = 0; i < doc.spots.length; i++) {
    var sp = doc.spots[i], sk = "n" + sp.name, so = snap.spots[sk], spp = snap.spotsPost && snap.spotsPost[sk], sn = before.spots[sk];
    if (!so || so[0] !== "R") continue;
    if (spp && csSame(spp, sn)) { try { sp.color = csDec(so); res.restored++; } catch (e) {} } else res.edited++;
  }
  for (i = 0; i < doc.gradients.length; i++) {
    var g = doc.gradients[i], gk = "n" + g.name, go = snap.grads[gk], gp = snap.gradsPost && snap.gradsPost[gk], gn = before.grads[gk];
    if (!go || !gp || !gn || go.length !== g.gradientStops.length) continue;
    for (j = 0; j < go.length; j++) {
      if (go[j][0] === "R" && csSame(gp[j], gn[j])) { try { g.gradientStops[j].color = csDec(go[j]); res.restored++; } catch (e) {} }
    }
  }
  for (i = 0; i < doc.swatches.length; i++) {
    try {
      var sw = doc.swatches[i], wk = "n" + sw.name, wo = snap.swatches[wk], wp = snap.swatchesPost && snap.swatchesPost[wk], wn = before.swatches[wk];
      if (wo && wo[0] === "R" && wp && csSame(wp, wn)) sw.color = csDec(wo);
    } catch (e) {}
  }
  return res;
}

function csAttachPost(snap, post) {
  var k, j;
  for (k in snap.items) if (snap.items.hasOwnProperty(k) && post.items[k]) { snap.items[k].fp = post.items[k].f; snap.items[k].sp = post.items[k].s; }
  for (k in snap.text) if (snap.text.hasOwnProperty(k) && post.text[k] && post.text[k].length === snap.text[k].length) {
    for (j = 0; j < snap.text[k].length; j++) { snap.text[k][j].fp = post.text[k][j].f; snap.text[k][j].sp = post.text[k][j].s; }
  }
  snap.spotsPost = post.spots; snap.gradsPost = post.grads; snap.swatchesPost = post.swatches;
}

function csVividRGB(r, g, b, amt) {
  r /= 255; g /= 255; b /= 255;
  var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, h = 0, s = 0;
  if (d === 0) return null;
  s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (mx === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  var s2 = Math.min(1, s + (1 - s) * amt * s * 2);
  function hue(p, q, t) { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; }
  var q = l < 0.5 ? l * (1 + s2) : l + s2 - l * s2, p = 2 * l - q;
  return [Math.round(hue(p, q, h + 1 / 3) * 255), Math.round(hue(p, q, h) * 255), Math.round(hue(p, q, h - 1 / 3) * 255)];
}
function csVividColor(c, amt) {
  if (!c || c.typename !== "RGBColor") return null;
  var v = csVividRGB(c.red, c.green, c.blue, amt);
  if (!v || (v[0] === Math.round(c.red) && v[1] === Math.round(c.green) && v[2] === Math.round(c.blue))) return null;
  var o = new RGBColor(); o.red = v[0]; o.green = v[1]; o.blue = v[2];
  return o;
}
function csCollectPaths(items, out) {
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    try {
      if (it.typename === "PathItem") out.paths.push(it);
      else if (it.typename === "CompoundPathItem") csCollectPaths(it.pathItems, out);
      else if (it.typename === "GroupItem") csCollectPaths(it.pageItems, out);
      else if (it.typename === "TextFrame") out.texts.push(it);
    } catch (e) {}
  }
}

function colorSafeVivid(jobJson) {
  try {
    var job = typeof jobJson === "string" ? JSON.parse(jobJson || "{}") : (jobJson || {});
    if (app.documents.length === 0) return JSON.stringify({ ok: false, code: "nodoc" });
    var doc = app.activeDocument;
    if (csSpace(doc) !== "RGB") return JSON.stringify({ ok: false, code: "not-rgb" });
    var amt = Math.max(0, Math.min(1, Number(job.amount) || 0.2)), set = { paths: [], texts: [] }, n = 0, i, j, c;
    if (job.scope === "doc") {
      for (i = 0; i < doc.pathItems.length; i++) set.paths.push(doc.pathItems[i]);
      for (i = 0; i < doc.textFrames.length; i++) set.texts.push(doc.textFrames[i]);
    } else {
      var sel = doc.selection;
      if (!sel || !sel.length) return JSON.stringify({ ok: false, code: "nosel" });
      csCollectPaths(sel, set);
    }
    for (i = 0; i < set.paths.length; i++) {
      var p = set.paths[i];
      try { if (p.filled && (c = csVividColor(p.fillColor, amt))) { p.fillColor = c; n++; } } catch (e) {}
      try { if (p.stroked && (c = csVividColor(p.strokeColor, amt))) { p.strokeColor = c; n++; } } catch (e) {}
    }
    for (i = 0; i < set.texts.length; i++) {
      try {
        var tr = set.texts[i].textRanges;
        for (j = 0; j < tr.length; j++) {
          var ca = tr[j].characterAttributes;
          if ((c = csVividColor(ca.fillColor, amt))) { ca.fillColor = c; n++; }
        }
      } catch (e) {}
    }
    if (job.scope === "doc") {
      for (i = 0; i < doc.spots.length; i++) { try { if ((c = csVividColor(doc.spots[i].color, amt))) { doc.spots[i].color = c; n++; } } catch (e) {} }
      for (i = 0; i < doc.gradients.length; i++) {
        try { var st = doc.gradients[i].gradientStops; for (j = 0; j < st.length; j++) if ((c = csVividColor(st[j].color, amt))) { st[j].color = c; n++; } } catch (e) {}
      }
    }
    try { app.redraw(); } catch (ignore) {}
    return JSON.stringify({ ok: true, changed: n });
  } catch (e) {
    return JSON.stringify({ ok: false, error: csErr(e) });
  }
}

function colorSafeInfo() {
  try {
    if (app.documents.length === 0) return JSON.stringify({ ok: false, code: "nodoc" });
    var doc = app.activeDocument, ld = csLoad(doc);
    return JSON.stringify({ ok: true, space: csSpace(doc), embedded: csEmbedded(doc), store: ld.store,
      snapshot: ld.snap ? { count: ld.snap.count || 0, savedAt: ld.snap.savedAt || "" } : null });
  } catch (e) {
    return JSON.stringify({ ok: false, error: csErr(e) });
  }
}

function colorSafeConvert(jobJson) {
  try {
    var job = typeof jobJson === "string" ? JSON.parse(jobJson || "{}") : (jobJson || {});
    if (app.documents.length === 0) return JSON.stringify({ ok: false, code: "nodoc" });
    var doc = app.activeDocument, target = String(job.target || "").toUpperCase(), from = csSpace(doc);
    if (target !== "RGB" && target !== "CMYK") return JSON.stringify({ ok: false, code: "bad-target" });
    var res = { ok: true, space: from, embedded: csEmbedded(doc) };
    if (target === from) return JSON.stringify(res);

    if (target === "CMYK") {
      var snap = csRead(doc);
      app.executeMenuCommand("doc-color-cmyk");
      doc = app.activeDocument;
      csAttachPost(snap, csRead(doc));
      snap.v = 1; snap.savedAt = job.now || ""; snap.count = csCount(snap);
      res.store = csSave(doc, snap);
      res.saved = snap.count;
    } else {
      var ld = csLoad(doc), before = ld.snap ? csRead(doc) : null;
      app.executeMenuCommand("doc-color-rgb");
      doc = app.activeDocument;
      if (ld.snap) {
        var r = csRestore(doc, ld.snap, before);
        res.restored = r.restored; res.edited = r.edited; res.missing = r.missing;
        csSave(doc, null);
      } else res.noSnapshot = true;
      res.store = ld.store;
    }
    res.space = csSpace(doc);
    try { app.redraw(); } catch (ignore) {}
    return JSON.stringify(res);
  } catch (e) {
    return JSON.stringify({ ok: false, error: csErr(e) });
  }
}
