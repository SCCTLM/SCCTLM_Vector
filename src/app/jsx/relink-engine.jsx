

var RELINK_MAX_FILES = 60000;
var RELINK_INDEX_TTL = 15000;

function relinkTrim(s) { return String(s).replace(/^\s+|\s+$/g, ""); }
function relinkBase(path) { var p = String(path).split(/[\\\/]/); return p[p.length - 1]; }
function relinkStem(name) { var i = name.lastIndexOf("."); return i > 0 ? name.substring(0, i) : name; }
function relinkKey(name) { return "k_" + String(name).toLowerCase(); }
function relinkSamePath(a, b) {
  return String(a).replace(/\\/g, "/").toLowerCase() === String(b).replace(/\\/g, "/").toLowerCase();
}
function relinkFileName(f) { try { return File.decode(f.name); } catch (e) { return f.name; } }
function relinkErr(e) { return e && e.message ? e.message : String(e); }

function relinkDecodeXml(s) {
  return String(s)
    .replace(/&#x([0-9a-fA-F]+);/g, function (m, h) { return String.fromCharCode(parseInt(h, 16)); })
    .replace(/&#(\d+);/g, function (m, d) { return String.fromCharCode(parseInt(d, 10)); })
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function relinkManifestPaths(doc) {
  var xmp = "";
  try { xmp = doc.XMPString; } catch (e) { return []; }
  var mm = /<xmpMM:Manifest[\s>]([\s\S]*?)<\/xmpMM:Manifest>/.exec(xmp);
  var src = mm ? mm[1] : xmp, out = [], re = /stRef:filePath(?:\s*=\s*"([^"]*)"|\s*>([^<]*)<)/g, m;
  while ((m = re.exec(src)) !== null) {
    var p = relinkDecodeXml(relinkTrim(m[1] ? m[1] : (m[2] || "")));
    if (p !== "") out.push(p);
  }
  return out;
}

function relinkDocKey(doc) {
  try { return doc.fullName.fsName; } catch (e) { return "unsaved:" + doc.name; }
}

function relinkDocFolder(doc) {
  try { return doc.fullName.parent.fsName; } catch (e) { return ""; }
}

function relinkCollect(doc) {
  var placed = doc.placedItems, n = placed.length;
  var missing = [], unnamed = [], good = [];
  for (var i = 0; i < n; i++) {
    var f = null, threw = false;
    try { f = placed[i].file; } catch (e) { threw = true; }
    if (!threw && f && f.exists) { good[i] = f.fsName; continue; }
    var rec = { index: i, name: "", oldPath: "", guessed: false };
    if (!threw && f) { rec.oldPath = f.fsName; rec.name = relinkFileName(f); }
    if (rec.name === "") unnamed.push(rec);
    missing.push(rec);
  }
  if (!unnamed.length) return missing;

  var paths = relinkManifestPaths(doc), aligned = paths.length === n, j;
  if (aligned) {
    for (j = 0; j < n; j++) {
      if (good[j] !== undefined && !relinkSamePath(good[j], paths[j])) { aligned = false; break; }
    }
  }
  if (aligned) {
    for (j = 0; j < unnamed.length; j++) {
      unnamed[j].oldPath = paths[unnamed[j].index];
      unnamed[j].name = relinkBase(unnamed[j].oldPath);
    }
    return missing;
  }

  var pool = [];
  for (j = 0; j < paths.length; j++) {
    var used = false;
    for (var k = 0; k < good.length; k++) if (good[k] !== undefined && relinkSamePath(good[k], paths[j])) { used = true; break; }
    if (!used && !new File(paths[j]).exists) pool.push(paths[j]);
  }
  for (j = 0; j < unnamed.length && j < pool.length; j++) {
    unnamed[j].oldPath = pool[j];
    unnamed[j].name = relinkBase(pool[j]);
    unnamed[j].guessed = true;
  }
  return missing;
}

function relinkCountMissing(doc) { return relinkCounts(doc).missing; }

function relinkCounts(doc) {
  var placed = doc.placedItems, c = { missing: 0, linked: 0 };
  for (var i = 0; i < placed.length; i++) {
    var ok = false;
    try { var f = placed[i].file; ok = !!(f && f.exists); } catch (e) { ok = false; }
    if (ok) c.linked++; else c.missing++;
  }
  return c;
}

function relinkIndex(folderPath, recursive, fresh, maxFiles) {
  var cacheKey = String(folderPath).toLowerCase() + "|" + (recursive ? 1 : 0);
  var cache = $.global.__scctlmRelinkIndex;
  if (!cache || !cache.keys) cache = $.global.__scctlmRelinkIndex = { keys: [], map: {} };
  var now = new Date().getTime(), hit = cache.map["c_" + cacheKey];
  if (!fresh && hit && now - hit.time < RELINK_INDEX_TTL) return hit.idx;
  var limit = maxFiles || RELINK_MAX_FILES;
  var idx = { byName: {}, byStem: {}, count: 0, truncated: false };
  var stack = [new Folder(folderPath)];
  while (stack.length) {
    var dir = stack.pop(), list;
    try { list = dir.getFiles(); } catch (e) { continue; }
    if (!list) continue;
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (f instanceof Folder) {
        if (recursive && f.name.charAt(0) !== ".") stack.push(f);
        continue;
      }
      var nm = relinkFileName(f), k = relinkKey(nm), ks = relinkKey(relinkStem(nm));
      (idx.byName[k] = idx.byName[k] || []).push(f.fsName);
      (idx.byStem[ks] = idx.byStem[ks] || []).push(f.fsName);
      if (++idx.count >= limit) { idx.truncated = true; stack = []; break; }
    }
  }
  if (!cache.map["c_" + cacheKey]) cache.keys.push(cacheKey);
  cache.map["c_" + cacheKey] = { time: now, idx: idx };
  while (cache.keys.length > 8) delete cache.map["c_" + cache.keys.shift()];
  return idx;
}

var RELINK_AUTO_MAX_FILES = 20000;

function relinkSplit(p) {
  var parts = String(p).split(/[\\\/]+/), out = [];
  for (var i = 0; i < parts.length; i++) if (parts[i] !== "") out.push(parts[i]);
  return out;
}
function relinkIsRoot(p) { return /^[A-Za-z]:[\\\/]?$/.test(String(p)) || relinkSplit(p).length <= 1; }
function relinkJoin(a, b) { return String(a).replace(/[\\\/]+$/, "") + "\\" + b; }

function relinkDrives() {
  var c = $.global.__scctlmRelinkDrives, now = new Date().getTime();
  if (c && now - c.time < 30000) return c.list;
  var list = [], letters = "CDEFGHIJKLMNOPQRSTUVWXYZ";
  for (var i = 0; i < letters.length; i++) {
    try { if (new Folder(letters.charAt(i) + ":\\").exists) list.push(letters.charAt(i)); } catch (e) {}
  }
  $.global.__scctlmRelinkDrives = { time: now, list: list };
  return list;
}

function relinkAncestors(folder, depth) {
  var out = [], segs = relinkSplit(folder);
  if (!segs.length) return out;
  var lead = /^[A-Za-z]:$/.test(segs[0]) ? segs[0] : "";
  for (var k = segs.length; k >= 1 && out.length < depth; k--) {
    var p = segs.slice(0, k).join("\\");
    if (!lead && String(folder).charAt(0) === "\\") p = "\\\\" + p;
    if (lead && k === 1) break;
    out.push(p);
  }
  return out;
}

function relinkRebase(oldPath, docFolder) {
  if (!oldPath) return null;
  var hits = [], seen = {}, via = "";
  function add(p, v) { var k = String(p).toLowerCase(); if (seen[k]) return; seen[k] = 1; if (new File(p).exists) { hits.push(p); if (!via) via = v; } }
  var m = /^([A-Za-z]):[\\\/](.*)$/.exec(String(oldPath));
  if (m) {
    var drives = relinkDrives();
    for (var i = 0; i < drives.length; i++) {
      if (drives[i].toUpperCase() === m[1].toUpperCase()) continue;
      add(drives[i] + ":\\" + m[2].replace(/\//g, "\\"), "drive");
    }
  }
  if (!hits.length && docFolder) {
    var segs = relinkSplit(oldPath), anc = relinkAncestors(docFolder, 5);
    for (var a = 0; a < anc.length && !hits.length; a++) {
      for (var n = 2; n <= Math.min(segs.length - 1, 6); n++) {
        add(relinkJoin(anc[a], segs.slice(segs.length - n).join("\\")), "nearby");
      }
    }
  }
  return hits.length ? { target: hits[0], matches: hits.length, via: via } : null;
}

function relinkMatchIndex(missing, idx, anyExt, via) {
  var left = 0;
  for (var i = 0; i < missing.length; i++) {
    var it = missing[i];
    if (it.target || !it.name) continue;
    var hits = idx.byName[relinkKey(it.name)], ext = false;
    if ((!hits || !hits.length) && anyExt) {
      hits = idx.byStem[relinkKey(relinkStem(it.name))];
      if (hits && hits.length) ext = true;
    }
    if (hits && hits.length) { it.target = hits[0]; it.matches = hits.length; it.extDiff = ext; it.via = via; }
    else left++;
  }
  return left;
}

function relinkAuto(missing, job, docFolder, res) {
  var i, left = 0, tried = {};
  if (job.folder) tried[String(job.folder).toLowerCase().replace(/[\\\/]+$/, "")] = 1;
  for (i = 0; i < missing.length; i++) {
    var it = missing[i];
    if (it.target) continue;
    var r = relinkRebase(it.oldPath, docFolder);
    if (r) { it.target = r.target; it.matches = r.matches; it.via = r.via; it.extDiff = false; }
    else left++;
  }
  var folders = [];
  if (docFolder) {
    folders.push([docFolder, "doc"]);
    var anc = relinkAncestors(docFolder, 2);
    if (anc.length > 1) folders.push([anc[1], "parent"]);
  }
  var recent = job.recent || [];
  for (i = 0; i < recent.length && i < 10; i++) folders.push([recent[i], "recent"]);
  for (i = 0; i < folders.length && left > 0; i++) {
    var f = String(folders[i][0]), key = f.toLowerCase().replace(/[\\\/]+$/, "");
    if (!f || tried[key] || relinkIsRoot(f)) continue;
    tried[key] = 1;
    if (!new Folder(f).exists) continue;
    var idx = relinkIndex(f, true, !!job.fresh, RELINK_AUTO_MAX_FILES);
    res.scanned += idx.count; if (idx.truncated) res.autoTruncated = true;
    left = relinkMatchIndex(missing, idx, !!job.anyExt, folders[i][1]);
  }
  res.autoLeft = left;
}

function relinkPeek() {
  try {
    if (app.documents.length === 0) return JSON.stringify({ ok: true, hasDoc: false, docKey: "" });
    var doc = app.activeDocument;
    var c = relinkCounts(doc);
    return JSON.stringify({ ok: true, hasDoc: true, docKey: relinkDocKey(doc), missing: c.missing, linked: c.linked });
  } catch (e) {
    return JSON.stringify({ ok: false, error: relinkErr(e) });
  }
}

function relinkScan(jobJson) {
  try {
    var job = typeof jobJson === "string" ? JSON.parse(jobJson || "{}") : (jobJson || {});
    if (app.documents.length === 0) return JSON.stringify({ ok: true, hasDoc: false, docKey: "", items: [] });
    var doc = app.activeDocument;
    var missing = relinkCollect(doc);
    var res = { ok: true, hasDoc: true, docKey: relinkDocKey(doc), docName: doc.name, docFolder: relinkDocFolder(doc),
      items: missing, scanned: 0, truncated: false };
    var folder = job.folder ? String(job.folder) : "";
    for (var i = 0; i < missing.length; i++) { missing[i].target = ""; missing[i].matches = 0; missing[i].extDiff = false; missing[i].via = ""; }
    if (job.collectOnly) {
      res.linked = relinkCounts(doc).linked;
      return JSON.stringify(res);
    }
    if (folder && missing.length) {
      if (!new Folder(folder).exists) res.code = "bad-folder";
      else {
        var idx = relinkIndex(folder, job.recursive !== false, !!job.fresh);
        res.scanned = idx.count; res.truncated = idx.truncated;
        relinkMatchIndex(missing, idx, !!job.anyExt, "folder");
      }
    }

    if (job.auto !== false && missing.length) relinkAuto(missing, job, res.docFolder, res);
    res.linked = relinkCounts(doc).linked;
    return JSON.stringify(res);
  } catch (e) {
    return JSON.stringify({ ok: false, error: relinkErr(e) });
  }
}

function relinkOne(item, file, keepFrame) {
  var gb0 = item.geometricBounds;
  var w0 = gb0[2] - gb0[0], h0 = gb0[1] - gb0[3];
  var cx0 = (gb0[0] + gb0[2]) / 2, cy0 = (gb0[1] + gb0[3]) / 2;
  item.relink(file);
  if (!keepFrame) return;
  var gb = item.geometricBounds, w = gb[2] - gb[0], h = gb[1] - gb[3];
  if (w > 0 && h > 0 && (Math.abs(w - w0) > 0.01 || Math.abs(h - h0) > 0.01)) {
    item.resize(w0 / w * 100, h0 / h * 100, true, true, true, true, 100, Transformation.CENTER);
  }
  gb = item.geometricBounds;
  var dx = cx0 - (gb[0] + gb[2]) / 2, dy = cy0 - (gb[1] + gb[3]) / 2;
  if (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001) item.translate(dx, dy);
}

function relinkApply(jobJson) {
  try {
    var job = typeof jobJson === "string" ? JSON.parse(jobJson || "{}") : (jobJson || {});
    if (app.documents.length === 0) return JSON.stringify({ ok: false, code: "nodoc" });
    var doc = app.activeDocument;
    if (job.docKey && job.docKey !== relinkDocKey(doc)) return JSON.stringify({ ok: false, code: "doc-changed" });

    var now = relinkCollect(doc), byIndex = {}, i;
    for (i = 0; i < now.length; i++) byIndex["i" + now[i].index] = now[i];
    var done = [], failed = [], items = job.items || [];
    for (i = 0; i < items.length; i++) {
      var j = items[i], cur = byIndex["i" + j.index];
      if (!cur || cur.name.toLowerCase() !== String(j.name || "").toLowerCase()) {
        failed.push({ index: j.index, code: "item-changed", name: j.name }); continue;
      }
      var f = new File(j.target);
      if (!f.exists) { failed.push({ index: j.index, code: "target-missing", name: relinkBase(j.target) }); continue; }
      try {
        relinkOne(doc.placedItems[j.index], f, job.keepFrame !== false);
        done.push(j.index);
      } catch (e) {
        failed.push({ index: j.index, code: "relink-failed", name: j.name, error: relinkErr(e) });
      }
    }
    try { app.redraw(); } catch (ignore) {}
    return JSON.stringify({ ok: true, done: done, failed: failed });
  } catch (e) {
    return JSON.stringify({ ok: false, error: relinkErr(e) });
  }
}

function relinkSelect(index) {
  try {
    if (app.documents.length === 0) return JSON.stringify({ ok: false, code: "nodoc" });
    var doc = app.activeDocument, item = doc.placedItems[Number(index)];
    if (!item) return JSON.stringify({ ok: false, code: "item-changed" });
    var gb = item.geometricBounds;
    try { doc.views[0].centerPoint = [(gb[0] + gb[2]) / 2, (gb[1] + gb[3]) / 2]; } catch (ignore) {}
    doc.selection = null;
    try { item.selected = true; } catch (e) { return JSON.stringify({ ok: false, code: "locked" }); }
    if (!item.selected) return JSON.stringify({ ok: false, code: "locked" });
    try { app.redraw(); } catch (ignore) {}
    return JSON.stringify({ ok: true });
  } catch (e) {
    return JSON.stringify({ ok: false, error: relinkErr(e) });
  }
}

function relinkWalk(items, out) {
  for (var i = 0; i < items.length; i++) {
    var it = items[i], t = "";
    try { t = it.typename; } catch (e) { t = ""; }
    if (t === "PlacedItem") out.push(it);
    else if (t === "GroupItem") { try { relinkWalk(it.pageItems, out); } catch (ignore) {} }
  }
  return out;
}

function relinkEmbed(jobJson) {
  try {
    var job = typeof jobJson === "string" ? JSON.parse(jobJson || "{}") : (jobJson || {});
    if (app.documents.length === 0) return JSON.stringify({ ok: false, code: "nodoc" });
    var doc = app.activeDocument;
    if (job.docKey && job.docKey !== relinkDocKey(doc)) return JSON.stringify({ ok: false, code: "doc-changed" });
    var scope = job.scope === "sel" ? "sel" : "all", list = [], i;
    if (scope === "sel") {
      var sel = doc.selection;
      if (!sel || typeof sel.length !== "number" || !sel.length) return JSON.stringify({ ok: false, code: "nosel" });
      relinkWalk(sel, list);
    } else {
      for (i = 0; i < doc.placedItems.length; i++) list.push(doc.placedItems[i]);
    }
    var lvl = null;
    try { lvl = app.userInteractionLevel; app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS; } catch (ignore) { lvl = null; }
    var done = [], missing = 0, failed = [];
    try {
      for (i = 0; i < list.length; i++) {
        var f = null;
        try { f = list[i].file; } catch (e1) { f = null; }
        if (!f || !f.exists) { missing++; continue; }
        var name = relinkFileName(f);
        try { list[i].embed(); done.push(name); }
        catch (e2) { failed.push({ code: "embed-failed", name: name, error: relinkErr(e2) }); }
      }
    } finally {
      if (lvl !== null) { try { app.userInteractionLevel = lvl; } catch (ignore2) {} }
    }
    try { app.redraw(); } catch (ignore3) {}
    return JSON.stringify({ ok: true, scope: scope, total: list.length, done: done, missing: missing, failed: failed,
      linked: relinkCounts(doc).linked });
  } catch (e) {
    return JSON.stringify({ ok: false, error: relinkErr(e) });
  }
}