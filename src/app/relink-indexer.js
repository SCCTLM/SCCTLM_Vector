(function (root) {
  'use strict';

  var isNode = typeof require === 'function' && typeof process === 'object';
  var fs = isNode ? require('fs') : null;
  var path = isNode ? require('path') : null;
  var os = isNode ? require('os') : null;
  var cp = isNode ? require('child_process') : null;

  var SKIP_DIRS = Object.create(null);
  [
    '$recycle.bin', 'system volume information', 'windows', 'program files',
    'program files (x86)', 'programdata', 'recovery', 'perflogs', 'msocache',
    'node_modules', '.git', '.hg', '.svn', '__pycache__', '.cache', '.npm',
    '.venv', 'venv', 'dist-ssr', '.next', '.nuxt', 'caches', 'temp', 'tmp'
  ].forEach(function (d) { SKIP_DIRS[d] = true; });

  function normSep(p) {
    return String(p || '').replace(/\\/g, '/');
  }

  function splitParts(p) {
    return normSep(p).split('/').filter(Boolean);
  }

  function baseOf(p) {
    var s = normSep(p);
    var i = s.lastIndexOf('/');
    return i >= 0 ? s.slice(i + 1) : s;
  }

  function dirOf(p) {
    var s = String(p || '');
    var i = Math.max(s.lastIndexOf('\\'), s.lastIndexOf('/'));
    return i > 0 ? s.slice(0, i) : (i === 0 ? s.slice(0, 1) : '');
  }

  function stemOf(name) {
    var s = String(name || '');
    var i = s.lastIndexOf('.');
    return i > 0 ? s.slice(0, i) : s;
  }

  function extOf(name) {
    var s = String(name || '');
    var i = s.lastIndexOf('.');
    return i > 0 ? s.slice(i + 1).toLowerCase() : '';
  }

  function samePath(a, b) {
    return normSep(a).toLowerCase() === normSep(b).toLowerCase();
  }

  function createIndex() {
    var byName = new Map();
    var byStem = new Map();
    var seen = new Set();
    var entries = [];
    var meta = { ts: 0, roots: [], indexing: false, externalTool: null };

    function addPath(fullPath) {
      if (!fullPath) return false;
      var key = normSep(fullPath).toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      var name = baseOf(fullPath);
      if (!name) return false;
      var nl = name.toLowerCase();
      var sl = stemOf(nl);
      var dl = normSep(dirOf(fullPath)).toLowerCase();
      entries.push({ p: fullPath, pl: key, nl: nl, dl: dl });

      var arrN = byName.get(nl);
      if (arrN) arrN.push(fullPath); else byName.set(nl, [fullPath]);

      var arrS = byStem.get(sl);
      if (arrS) arrS.push(fullPath); else byStem.set(sl, [fullPath]);
      return true;
    }

    function clear() {
      byName.clear();
      byStem.clear();
      seen.clear();
      entries = [];
      meta.ts = 0;
      meta.roots = [];
    }

    function size() { return entries.length; }

    function findExact(name, anyExt) {
      if (!name) return [];
      var nl = String(name).toLowerCase();
      var exact = byName.get(nl);
      if (exact && exact.length) return exact.slice();
      if (anyExt) {
        var sl = stemOf(nl);
        var byS = byStem.get(sl);
        if (byS && byS.length) return byS.slice();
      }
      return [];
    }

    function searchLive(query, mode, limit) {
      limit = limit || 40;
      var raw = String(query || '').trim().toLowerCase();
      if (!raw) return [];
      var tokens = raw.split(/\s+/).filter(Boolean);
      var field = mode === 'folder' ? 'dl' : (mode === 'name' ? 'nl' : 'pl');
      var out = [];
      for (var i = 0; i < entries.length; i++) {
        var e = entries[i];
        var hay = e[field];
        var ok = true;
        for (var t = 0; t < tokens.length; t++) {
          if (hay.indexOf(tokens[t]) < 0) { ok = false; break; }
        }
        if (ok) {
          out.push({ path: e.p, name: baseOf(e.p), dir: dirOf(e.p) });
          if (out.length >= limit) break;
        }
      }
      return out;
    }

    function filterUnderDir(paths, dir, recursive) {
      var dNorm = normSep(dir).replace(/\/+$/, '').toLowerCase();
      if (!dNorm) return [];
      var prefix = dNorm + '/';
      var out = [];
      for (var i = 0; i < paths.length; i++) {
        var pn = normSep(paths[i]).toLowerCase();
        if (pn.indexOf(prefix) !== 0) continue;
        if (!recursive) {
          var rest = pn.slice(prefix.length);
          if (rest.indexOf('/') >= 0) continue;
        }
        out.push(paths[i]);
      }
      return out;
    }

    function findInDir(dir, name, anyExt, recursive) {
      var hits = findExact(name, anyExt);
      return filterUnderDir(hits, dir, recursive !== false);
    }

    function indexDirectory(rootDir, opts) {
      if (!isNode || !fs || !fs.promises) return Promise.resolve(0);
      opts = opts || {};
      var recursive = opts.recursive !== false;
      var maxFiles = opts.maxFiles || 350000;
      var concurrency = opts.concurrency || 48;
      var respectSkip = opts.respectSkip !== false;
      var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;
      var added = 0;
      var dirsDone = 0;
      var queue = [rootDir];
      var active = 0;

      return new Promise(function (resolve) {
        function pump() {
          if (opts.signal && opts.signal.aborted) {
            if (active === 0) resolve(added);
            return;
          }
          while (active < concurrency && queue.length > 0 && added < maxFiles) {
            var curDir = queue.shift();
            active++;
            (function (dir) {
              fs.promises.readdir(dir, { withFileTypes: true }).then(function (list) {
                dirsDone++;
                for (var i = 0; i < list.length; i++) {
                  var ent = list[i];
                  var n = ent.name;
                  if (!n) continue;
                  var full = path.join(dir, n);
                  if (ent.isDirectory()) {
                    if (!recursive) continue;
                    var nl = n.toLowerCase();
                    if (respectSkip && SKIP_DIRS[nl]) continue;
                    if (respectSkip && nl === 'appdata' && dir.toLowerCase().indexOf('users') >= 0) continue;
                    if (added < maxFiles) queue.push(full);
                  } else if (ent.isFile()) {
                    if (addPath(full)) added++;
                    if (added >= maxFiles) { queue.length = 0; break; }
                  }
                }
                if (onProgress && (dirsDone % 120 === 0)) onProgress({ files: size(), dirs: dirsDone, done: false });
              }, function () {
                // Permission denied or unreadable dir — skip cleanly
              }).then(function () {
                active--;
                if (added >= maxFiles) queue.length = 0;
                if ((queue.length === 0 || added >= maxFiles) && active === 0) {
                  if (onProgress) onProgress({ files: size(), dirs: dirsDone, done: true });
                  resolve(added);
                } else {
                  pump();
                }
              });
            }(curDir));
          }
          if ((queue.length === 0 || added >= maxFiles) && active === 0) {
            if (onProgress) onProgress({ files: size(), dirs: dirsDone, done: true });
            resolve(added);
          }
        }
        pump();
      });
    }

    function discoverFixedDrives() {
      if (!isNode) return Promise.resolve([]);
      if (process.platform !== 'win32') {
        return Promise.resolve([os.homedir()]);
      }
      return new Promise(function (resolve) {
        if (!cp) { resolve(['C:\\']); return; }
        cp.execFile(
          'powershell.exe',
          ['-NoProfile', '-NonInteractive', '-Command', '[System.IO.DriveInfo]::GetDrives() | Where-Object { $_.DriveType -eq "Fixed" -and $_.IsReady } | ForEach-Object { $_.Name }'],
          { windowsHide: true, timeout: 5000 },
          function (err, out) {
            var drives = String(out || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(function (s) { return /^[A-Z]:\\$/i.test(s); });
            if (drives.length) { resolve(drives); return; }
            resolve(['C:\\']);
          }
        );
      });
    }

    function detectEverythingCli() {
      if (!isNode || process.platform !== 'win32' || !fs) return null;
      var cands = [
        'C:\\Program Files\\Everything\\es.exe',
        'C:\\Program Files (x86)\\Everything\\es.exe',
        path.join(os.homedir(), 'AppData\\Local\\Programs\\Everything\\es.exe')
      ];
      for (var i = 0; i < cands.length; i++) {
        try { if (fs.existsSync(cands[i])) return cands[i]; } catch (e) {}
      }
      return null;
    }

    function queryExternalSearch(name, limit) {
      if (!isNode || !cp || !name) return Promise.resolve([]);
      // Guard against CLI flag injection (filenames starting with '-')
      if (String(name).charAt(0) === '-') return Promise.resolve([]);
      limit = limit || 20;
      if (process.platform === 'win32') {
        var es = meta.externalTool === undefined || meta.externalTool === null ? detectEverythingCli() : meta.externalTool;
        meta.externalTool = es || false;
        if (!es) return Promise.resolve([]);
        return new Promise(function (resolve) {
          cp.execFile(es, ['-n', String(limit), name], { windowsHide: true, timeout: 3000, maxBuffer: 2 * 1024 * 1024 }, function (err, out) {
            if (err || !out) { resolve([]); return; }
            var hits = String(out).split(/\r?\n/).map(function (s) { return s.trim(); }).filter(function (p) {
              return p && !/\\\$Recycle\.Bin\\/i.test(p);
            });
            hits.forEach(addPath);
            resolve(hits);
          });
        });
      }
      if (process.platform === 'darwin') {
        return new Promise(function (resolve) {
          cp.execFile('mdfind', ['-name', name], { timeout: 3000, maxBuffer: 2 * 1024 * 1024 }, function (err, out) {
            if (err || !out) { resolve([]); return; }
            var hits = String(out).split(/\r?\n/).filter(Boolean).slice(0, limit);
            hits.forEach(addPath);
            resolve(hits);
          });
        });
      }
      return Promise.resolve([]);
    }

    function defaultCachePath() {
      if (!isNode || !os || !path) return '';
      return path.join(os.tmpdir(), 'scctlm-relink-index-v1.txt');
    }

    function saveCache(cachePath) {
      if (!isNode || !fs || !fs.promises) return Promise.resolve(false);
      var dst = cachePath || defaultCachePath();
      if (!dst) return Promise.resolve(false);
      var header = JSON.stringify({ v: 1, ts: meta.ts || Date.now(), roots: meta.roots });
      var lines = [header];
      for (var i = 0; i < entries.length; i++) lines.push(entries[i].p);
      return fs.promises.writeFile(dst, lines.join('\n'), 'utf8').then(function () { return true; }, function () { return false; });
    }

    function loadCache(cachePath) {
      if (!isNode || !fs || !fs.promises) return Promise.resolve(false);
      var src = cachePath || defaultCachePath();
      if (!src) return Promise.resolve(false);
      return fs.promises.readFile(src, 'utf8').then(function (raw) {
        if (!raw) return false;
        var lines = raw.split('\n');
        var hdr;
        try { hdr = JSON.parse(lines[0]); } catch (e) { return false; }
        if (!hdr || hdr.v !== 1) return false;
        clear();
        meta.ts = hdr.ts || 0;
        meta.roots = hdr.roots || [];
        for (var i = 1; i < lines.length; i++) {
          if (lines[i]) addPath(lines[i]);
        }
        return entries.length > 0;
      }, function () { return false; });
    }

    function buildWholeIndex(opts) {
      opts = opts || {};
      if (meta.indexing) return Promise.resolve(size());
      meta.indexing = true;
      var globalMax = opts.maxFiles || 350000;
      var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;
      var rootsP = opts.roots ? Promise.resolve(opts.roots) : discoverFixedDrives();
      return rootsP.then(function (roots) {
        if (opts.fresh) clear();
        meta.roots = roots.slice();
        var chain = Promise.resolve();
        roots.forEach(function (r) {
          chain = chain.then(function () {
            var remaining = Math.max(0, globalMax - size());
            if (remaining <= 0) return 0;
            return indexDirectory(r, {
              recursive: true,
              respectSkip: opts.respectSkip !== false,
              maxFiles: remaining,
              concurrency: opts.concurrency || 48,
              onProgress: onProgress ? function (p) { onProgress({ files: p.files, dirs: p.dirs, done: false }); } : null,
              signal: opts.signal
            });
          });
        });
        return chain.then(function () {
          meta.ts = Date.now();
          meta.indexing = false;
          if (onProgress) onProgress({ files: size(), dirs: 0, done: true });
          if (opts.cachePath !== false) return saveCache(opts.cachePath).then(function () { return size(); });
          return size();
        });
      }, function () {
        meta.indexing = false;
        if (onProgress) onProgress({ files: size(), dirs: 0, done: true });
        return size();
      });
    }

    function inferPrefixMap(oldPath, newPath) {
      var oNorm = normSep(oldPath), nNorm = normSep(newPath);
      var leadO = oNorm.charAt(0) === '/' ? '/' : '';
      var leadN = nNorm.charAt(0) === '/' ? '/' : '';
      var oParts = splitParts(oldPath);
      var nParts = splitParts(newPath);
      if (oParts.length < 2 || nParts.length < 2) return null;
      // Strip filename, compare directory segments from the right
      oParts.pop();
      nParts.pop();
      var common = 0;
      while (
        common < oParts.length &&
        common < nParts.length &&
        oParts[oParts.length - 1 - common].toLowerCase() === nParts[nParts.length - 1 - common].toLowerCase()
      ) {
        common++;
      }
      var oRoot = leadO + oParts.slice(0, oParts.length - common).join('/');
      var nRoot = leadN + nParts.slice(0, nParts.length - common).join('/');
      if (!oRoot || !nRoot || oRoot === '/' || nRoot === '/' || oRoot.toLowerCase() === nRoot.toLowerCase()) return null;
      return { oldRoot: oRoot, newRoot: nRoot };
    }

    function fileExists(p) {
      if (!isNode || !fs || !p) return false;
      try { return fs.existsSync(p); } catch (e) { return false; }
    }

    function readDirFilesSync(dir) {
      if (!isNode || !fs || !dir) return [];
      try {
        var list = fs.readdirSync(dir, { withFileTypes: true });
        var out = [];
        for (var i = 0; i < list.length; i++) {
          if (list[i].isFile()) {
            var full = path.join(dir, list[i].name);
            addPath(full);
            out.push(full);
          }
        }
        return out;
      } catch (e) { return []; }
    }

    function cascadeMatch(linkedOldPath, linkedNewPath, unresolvedItems, opts) {
      opts = opts || {};
      var anyExt = !!opts.anyExt;
      var recursive = opts.recursive !== false;
      var newDir = dirOf(linkedNewPath);
      if (!newDir || !unresolvedItems || !unresolvedItems.length) return { matched: [], count: 0 };

      // Ensure target folder files are indexed right now (fast single-dir read)
      readDirFilesSync(newDir);
      var prefixMap = linkedOldPath ? inferPrefixMap(linkedOldPath, linkedNewPath) : null;
      var sep = (linkedNewPath.indexOf('\\') >= 0) ? '\\' : '/';
      var matched = [];

      for (var i = 0; i < unresolvedItems.length; i++) {
        var it = unresolvedItems[i];
        if (!it || !it.name) continue;
        var found = '';
        var via = '';
        var extDiff = false;

        // 1. Direct sibling in same target folder
        var sibHits = findInDir(newDir, it.name, anyExt, false).filter(function (p) { return !samePath(p, it.oldPath); });
        if (sibHits.length) {
          found = sibHits[0];
          via = 'sibling';
          extDiff = extOf(found) !== extOf(it.name);
        }

        // 2. Relative path prefix mapping (Premiere Pro style across subfolders)
        if (!found && prefixMap && it.oldPath) {
          var oNorm = normSep(it.oldPath);
          var oPrefix = prefixMap.oldRoot + '/';
          if (oNorm.toLowerCase().indexOf(oPrefix.toLowerCase()) === 0) {
            var rel = oNorm.slice(oPrefix.length);
            var cand = (prefixMap.newRoot + '/' + rel).replace(/\//g, sep);
            if (!samePath(cand, it.oldPath) && fileExists(cand)) {
              addPath(cand);
              found = cand;
              via = 'relpath';
              extDiff = extOf(cand) !== extOf(it.name);
            }
          }
        }

        // 3. Subfolders of newDir already in index
        if (!found && recursive) {
          var subHits = findInDir(newDir, it.name, anyExt, true).filter(function (p) { return !samePath(p, it.oldPath); });
          if (subHits.length) {
            found = subHits[0];
            via = 'sibling';
            extDiff = extOf(found) !== extOf(it.name);
          }
        }

        if (found) matched.push({ item: it, target: found, via: via, extDiff: extDiff });
      }
      return { matched: matched, count: matched.length };
    }

    function matchMissing(items, opts) {
      opts = opts || {};
      var folder = opts.folder || '';
      var docFolder = opts.docFolder || '';
      var recent = opts.recent || [];
      var recursive = opts.recursive !== false;
      var anyExt = !!opts.anyExt;
      var results = [];

      for (var i = 0; i < (items || []).length; i++) {
        var it = items[i];
        if (!it || !it.name) { results.push({ target: '', hits: [], via: '', extDiff: false }); continue; }
        var hits = [];
        var via = '';

        // 1. User-selected folder
        if (folder) {
          hits = findInDir(folder, it.name, anyExt, recursive).filter(function (p) { return !samePath(p, it.oldPath); });
          if (hits.length) via = 'folder';
        }
        // 2. Document folder & parent folder
        if (!hits.length && docFolder) {
          hits = findInDir(docFolder, it.name, anyExt, true).filter(function (p) { return !samePath(p, it.oldPath); });
          if (hits.length) via = 'doc';
          if (!hits.length) {
            var parentDir = dirOf(docFolder);
            if (parentDir && parentDir !== docFolder) {
              hits = findInDir(parentDir, it.name, anyExt, true).filter(function (p) { return !samePath(p, it.oldPath); });
              if (hits.length) via = 'parent';
            }
          }
        }
        // 3. Recent folders
        if (!hits.length && recent.length) {
          for (var r = 0; r < recent.length; r++) {
            hits = findInDir(recent[r], it.name, anyExt, true).filter(function (p) { return !samePath(p, it.oldPath); });
            if (hits.length) { via = 'recent'; break; }
          }
        }
        // 4. Whole-drive O(1) index
        if (!hits.length) {
          hits = findExact(it.name, anyExt).filter(function (p) { return !samePath(p, it.oldPath); });
          if (hits.length) via = 'index';
        }

        // Prefer exact extension match first when anyExt is enabled
        if (hits.length > 1) {
          var wantExt = extOf(it.name);
          hits.sort(function (a, b) {
            var ea = extOf(a) === wantExt ? 0 : 1;
            var eb = extOf(b) === wantExt ? 0 : 1;
            return ea - eb;
          });
        }
        var target = hits[0] || '';
        results.push({
          target: target,
          hits: hits.slice(0, 15),
          via: via,
          extDiff: target ? extOf(target) !== extOf(it.name) : false
        });
      }
      return results;
    }

    return {
      meta: meta,
      addPath: addPath,
      clear: clear,
      size: size,
      findExact: findExact,
      findInDir: findInDir,
      searchLive: searchLive,
      indexDirectory: indexDirectory,
      discoverFixedDrives: discoverFixedDrives,
      queryExternalSearch: queryExternalSearch,
      saveCache: saveCache,
      loadCache: loadCache,
      buildWholeIndex: buildWholeIndex,
      inferPrefixMap: inferPrefixMap,
      cascadeMatch: cascadeMatch,
      matchMissing: matchMissing
    };
  }

  var api = {
    createIndex: createIndex,
    baseOf: baseOf,
    dirOf: dirOf,
    stemOf: stemOf,
    extOf: extOf
  };

  if (typeof root !== 'undefined') root.RelinkIndexer = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}(typeof window !== 'undefined' ? window : globalThis));
