
(function (global) {
  'use strict';

  var card = document.getElementById('rl-card');
  if (!card) return;
  function $(id) { return document.getElementById(id); }

  var B = global.Bridge;
  var real = !!(B && B.available && B.relinkScan);

  function cepDialog(folder, title, start) {
    try {
      var api = global.cep || (global.parent && global.parent.cep);
      var res = api.fs.showOpenDialogEx(false, folder, title, start || '', [], '');
      return Promise.resolve(res && !res.err && res.data && res.data.length ? res.data[0] : '');
    } catch (e) { return Promise.resolve(''); }
  }

  var host = real ? {
    peek: function () { return B.relinkPeek(); },
    scan: function (job) { return B.relinkScan(job); },
    apply: function (job) { return B.relinkApply(job); },
    select: function (i) { return B.relinkSelect(i); },
    embed: function (job) { return B.relinkEmbed ? B.relinkEmbed(job) : Promise.resolve({ ok: false, error: 'Bridge thiếu relinkEmbed' }); },
    pickFolder: function (start) { return cepDialog(true, 'Chọn thư mục chứa ảnh', start); },
    pickFile: function (name, start) { return cepDialog(false, 'Chọn file thay cho ' + name, start); }
  } : {
    peek: function () { return Promise.resolve({ ok: false, offline: true }); },
    scan: function () { return Promise.resolve({ ok: false, offline: true }); },
    apply: function () { return Promise.resolve({ ok: false, offline: true }); },
    select: function () { return Promise.resolve({ ok: false }); },
    embed: function () { return Promise.resolve({ ok: false, offline: true }); },
    pickFolder: function () { return Promise.resolve(''); },
    pickFile: function () { return Promise.resolve(''); }
  };

  var STORE = 'scctlm.relink.v1';
  var prefs = { folder: '', recursive: true, anyExt: false, keepFrame: true, recent: [], autoSet: false, searchMode: 'name' };
  try { var saved = JSON.parse(global.localStorage.getItem(STORE) || 'null'); if (saved) for (var k in saved) prefs[k] = saved[k]; } catch (e) {}
  if (!prefs.autoSet) { if (prefs.folder) prefs.recent = [prefs.folder].concat(prefs.recent || []); prefs.folder = ''; prefs.autoSet = true; }
  if (!prefs.searchMode) prefs.searchMode = 'name';

  function savePrefs() { try { global.localStorage.setItem(STORE, JSON.stringify(prefs)); } catch (e) {} }
  function remember(dir) {
    dir = String(dir || '').replace(/[\\\/]+$/, '');
    if (!dir) return;
    prefs.recent = [dir].concat((prefs.recent || []).filter(function (d) { return d.toLowerCase() !== dir.toLowerCase(); })).slice(0, 10);
    savePrefs();
  }
  function dirOf(p) { return String(p || '').replace(/[\\\/][^\\\/]*$/, ''); }
  function baseOf(p) { return String(p || '').split(/[\\\/]/).pop() || ''; }

  var nodeOk = typeof require === 'function' && typeof process === 'object';
  var indexer = (nodeOk && global.RelinkIndexer) ? global.RelinkIndexer.createIndex() : null;
  var indexReady = Promise.resolve();

  function formatCount(n) {
    if (n >= 1000) return (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'k';
    return String(n);
  }

  function updateIndexInfo(text, busy) {
    var info = $('rl-index-info');
    var btn = $('rl-reindex');
    if (info) info.textContent = text;
    if (btn) btn.disabled = !!busy;
  }

  function triggerWholeIndex(fresh) {
    if (!indexer) return Promise.resolve(0);
    updateIndexInfo('Đang đánh chỉ mục ổ đĩa…', true);
    return indexer.buildWholeIndex({
      fresh: !!fresh,
      onProgress: function (p) {
        updateIndexInfo('Đang quét: ' + formatCount(p.files) + ' file…', !p.done);
      }
    }).then(function (count) {
      updateIndexInfo('Chỉ mục: ' + formatCount(count) + ' file (tức thì)', false);
      if (state.items.length) {
        applyIndexMatches();
        render();
        report();
      }
      if ($('rl-search') && $('rl-search').value.trim()) renderLiveSearch();
      return count;
    });
  }

  if (indexer) {
    indexReady = indexer.loadCache().then(function (loaded) {
      if (loaded) {
        updateIndexInfo('Chỉ mục: ' + formatCount(indexer.size()) + ' file (cache)', false);
        var age = Date.now() - (indexer.meta.ts || 0);
        if (age > 6 * 3600 * 1000) triggerWholeIndex(false);
      } else {
        triggerWholeIndex(false);
      }
    });
  } else {
    updateIndexInfo('Chỉ mục: chỉ hoạt động trong Illustrator', true);
  }

  if (!host.embed) host.embed = function () { return Promise.resolve({ ok: false, offline: true }); };
  var state = { linked: null, docKey: null, docName: '', docFolder: '', items: [], scanned: 0, truncated: false, busy: false, selected: -1, offline: false, hasDoc: true };
  var edits = {};
  function editOf(it) { var key = it.index + '|' + it.name; return edits[key] || (edits[key] = {}); }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function extOf(name) { var m = /\.([a-z0-9]{1,5})$/i.exec(name || ''); return m ? m[1].toUpperCase() : '?'; }
  function relPath(p) {
    if (!p) return '';
    var root = (prefs.folder || '').replace(/[\\\/]+$/, '');
    if (root && p.toLowerCase().indexOf(root.toLowerCase()) === 0) return '…' + p.substring(root.length);
    return p;
  }

  var CODES = {
    'nodoc': 'Chưa mở tài liệu nào.',
    'doc-changed': 'Tài liệu đã đổi, hãy quét lại.',
    'item-changed': 'ảnh đã thay đổi sau lần quét',
    'target-missing': 'file thay thế không còn',
    'locked': 'Ảnh bị khoá hoặc ẩn nên không chọn được trên artboard.',
    'relink-failed': 'Illustrator không link được',
    'bad-folder': 'Thư mục tìm không tồn tại.',
    'nosel': 'Chưa chọn ảnh nào trên artboard.',
    'embed-failed': 'Illustrator không nhúng được'
  };
  function msgOf(res, fallback) {
    if (!res) return fallback;
    if (res.code && CODES[res.code]) return CODES[res.code];
    return res.error || fallback;
  }
  function failText(f) {
    return (f.name ? f.name + ': ' : '') + (CODES[f.code] || f.error || 'lỗi') + ((f.code === 'relink-failed' || f.code === 'embed-failed') && f.error ? ' (' + f.error + ')' : '');
  }
  function status(msg, kind) { var el = $('rl-status'); el.textContent = msg || ''; el.className = 'rl-status' + (kind ? ' ' + kind : ''); }

  var VIA = {
    folder: 'Thư mục chọn', drive: 'Ổ khác', nearby: 'Cùng cấu trúc', doc: 'Cạnh file .ai',
    parent: 'Thư mục cha', recent: 'Thư mục cũ', index: 'Chỉ mục ổ đĩa', external: 'Everything',
    sibling: 'Cùng thư mục', relpath: 'Cùng cấu trúc', windows: 'Toàn máy'
  };
  var VIA_LONG = {
    folder: 'thư mục chọn', drive: 'ổ khác', nearby: 'cùng cấu trúc', doc: 'cạnh file .ai',
    parent: 'thư mục cha', recent: 'thư mục gần đây', index: 'chỉ mục toàn ổ', external: 'Everything',
    sibling: 'cùng thư mục (Premiere)', relpath: 'cùng cấu trúc (Premiere)', windows: 'Windows Search'
  };

  function view(it) {
    var e = editOf(it);
    var target = e.target || it.target || '';
    if (e.done) return { cls: 'done', chip: '✓ Đã link', target: target, row: 'is-done' };
    if (e.skipped) return { cls: '', chip: 'Bỏ qua', target: '', row: 'is-skipped' };
    if (!it.name) return { cls: 'warn', chip: 'Không rõ tên', target: target };
    if (e.target) return { cls: 'ok', chip: e.via ? (VIA[e.via] || 'Tự khớp') : 'Chọn tay', target: target };
    if (!target) return { cls: 'miss', chip: 'Không thấy', target: '' };
    if (it.guessed) return { cls: 'warn', chip: 'Cần kiểm tra', target: target };
    if (it.matches > 1) {
      var idx = (it._hitIdx || 0) + 1;
      return { cls: 'warn is-multi', chip: 'Trùng ' + idx + '/' + it.matches, target: target, multi: true };
    }
    if (it.extDiff) return { cls: 'ok', chip: 'Khác đuôi', target: target };
    if (it.via === 'index' || it.via === 'windows') return { cls: 'ok', chip: VIA[it.via], target: target };
    return { cls: 'ok', chip: VIA[it.via] || 'Tìm được', target: target };
  }

  function linkable() {
    return state.items.filter(function (it) { var e = editOf(it); return !e.done && !e.skipped && (e.target || it.target); });
  }

  function applyIndexMatches() {
    if (!indexer || !state.items.length) return;
    var matches = indexer.matchMissing(state.items, {
      folder: prefs.folder,
      docFolder: state.docFolder,
      recent: prefs.recent || [],
      recursive: prefs.recursive,
      anyExt: prefs.anyExt
    });
    for (var i = 0; i < state.items.length; i++) {
      var it = state.items[i], m = matches[i];
      if (!m || !m.target) continue;
      if (editOf(it).target) continue;
      it.target = m.target;
      it.hits = m.hits;
      it.matches = m.hits.length;
      it._hitIdx = 0;
      it.via = m.via;
      it.extDiff = m.extDiff;
    }
  }

  function cascadeFrom(linkedItem, targetPath) {
    if (!indexer || !targetPath) return 0;
    var unresolved = state.items.filter(function (other) {
      if (other === linkedItem) return false;
      var oe = editOf(other);
      return !oe.done && !oe.skipped && !oe.target && (!other.target || other.via === 'index' || other.via === 'windows');
    });
    if (!unresolved.length) return 0;
    var res = indexer.cascadeMatch(linkedItem ? linkedItem.oldPath : '', targetPath, unresolved, {
      anyExt: prefs.anyExt,
      recursive: prefs.recursive
    });
    for (var i = 0; i < res.matched.length; i++) {
      var m = res.matched[i];
      var oe = editOf(m.item);
      oe.target = m.target;
      oe.via = m.via;
      m.item.extDiff = m.extDiff;
      m.item.via = m.via;
    }
    return res.count;
  }

  var ICON_FOLDER = '<svg class="lu" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" data-lucide="folder"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /></svg>';
  var ICON_SKIP = '<svg class="lu" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" data-lucide="ban"><circle cx="12" cy="12" r="10" /> <path d="M4.929 4.929 19.07 19.071" /></svg>';
  var ICON_UNDO = '<svg viewBox="0 0 16 16"><path d="M4 6h6a3 3 0 0 1 0 6H7"/><path d="M6.5 3.5L4 6l2.5 2.5"/></svg>';

  var collapseOverride = null, lastNothing = null;
  function render() {
    var list = $('rl-list'), n = state.items.length;
    var pending = state.items.filter(function (it) { return !editOf(it).done; }).length;
    var ready = linkable().length;

    var idle = state.offline || !state.hasDoc;
    $('rl-count').textContent = idle || !pending ? '' : String(pending);
    $('rl-count-label').textContent = state.offline ? 'cần Illustrator' : !state.hasDoc ? 'chưa mở file' : pending ? 'mất link' : '✓ đủ link';
    $('rl-summary').classList.toggle('is-clean', !idle && pending === 0);
    $('rl-summary').classList.toggle('is-idle', idle);

    var nothing = idle || !n;
    if (nothing !== lastNothing) { lastNothing = nothing; }
    var collapsed = collapseOverride !== null ? collapseOverride : false;
    $('rl-card').classList.toggle('rl-collapsed', collapsed);
    $('rl-toggle').setAttribute('aria-expanded', String(!collapsed));
    $('rl-doc').textContent = state.docName || '';
    $('rl-doc').title = state.docName || '';
    $('rl-found').textContent = n ? ('tìm được ' + state.items.filter(function (it) { return view(it).target; }).length + '/' + n) : '';

    if (state.offline) {
      list.innerHTML = '<div class="rl-empty"><b>Không có kết nối Illustrator</b>Mở panel trong Illustrator để dùng.</div>';
    } else if (!state.hasDoc) {
      list.innerHTML = '<div class="rl-empty"><b>Chưa mở tài liệu</b>Mở file .ai cần sửa link.</div>';
    } else if (!n) {
      list.innerHTML = '<div class="rl-empty is-clean"><b>✓ Không có ảnh mất link</b>Mọi ảnh link trong file đều tìm thấy.</div>';
    } else {
      list.innerHTML = state.items.map(function (it, i) {
        var v = view(it), e = editOf(it);
        var path = v.target ? '<i>→</i><span class="rl-path-txt"><bdi>' + esc(relPath(v.target)) + '</bdi></span>'
          : (it.oldPath ? '<i>cũ</i><span class="rl-path-txt"><bdi>' + esc(it.oldPath) + '</bdi></span>' : '');
        var acts = e.done ? '' :
          '<button type="button" class="rl-act" data-act="pick" title="Chọn file thay thế (tự khớp luôn các file cùng thư mục)">' + ICON_FOLDER + '</button>' +
          (e.skipped
            ? '<button type="button" class="rl-act" data-act="unskip" title="Không bỏ qua nữa">' + ICON_UNDO + '</button>'
            : '<button type="button" class="rl-act" data-act="skip" title="Bỏ qua ảnh này">' + ICON_SKIP + '</button>');
        var chipAttr = v.multi ? ' data-act="cycle" title="Bấm để chuyển qua các file trùng tên khác"' : '';
        return '<div class="rl-row ' + (v.row || '') + (i === state.selected ? ' is-selected' : '') + '" role="option" data-i="' + i + '"' +
          ' title="' + esc(it.oldPath || it.name) + '">' +
          '<span class="rl-ext">' + esc(extOf(it.name)) + '</span>' +
          '<span class="rl-name">' + esc(it.name || '(không rõ tên)') + '</span>' +
          '<span class="rl-chip ' + v.cls + '"' + chipAttr + '>' + esc(v.chip) + '</span>' +
          '<span class="rl-path">' + path + '</span>' +
          '<span class="rl-actions">' + acts + '</span>' +
          '</div>';
      }).join('');
    }

    var btn = $('rl-apply');
    btn.textContent = state.busy === 'apply' ? 'Đang link…' : ready ? 'Link lại (' + ready + ')' : 'Link lại';
    btn.classList.toggle('rl-idle', !ready && state.busy !== 'apply');
    btn.disabled = state.busy === 'apply';
    $('rl-rescan').classList.toggle('is-loading', state.busy === 'scan');

    var live = !state.offline && state.hasDoc, embBusy = state.busy === 'embed';
    $('rl-linked').textContent = live && state.linked != null ? ' · ' + state.linked + ' ảnh link' : '';
    $('rl-embed-sel').disabled = !live || !!state.busy;
    $('rl-embed-all').disabled = !live || !!state.busy || state.linked === 0;
    $('rl-embed-all').textContent = embBusy ? 'Đang nhúng…' : armed ? 'Nhúng ' + (state.linked != null ? state.linked + ' ảnh' : 'tất cả') + '?' : 'Tất cả';
    $('rl-embed-all').classList.toggle('is-armed', armed && !embBusy);
  }

  function renderLiveSearch() {
    var box = $('rl-live-results');
    var input = $('rl-search');
    if (!box || !input || !indexer) return;
    var q = input.value.trim();
    if (!q) { box.hidden = true; box.innerHTML = ''; return; }
    var hits = indexer.searchLive(q, prefs.searchMode, 25);
    if (!hits.length) {
      box.hidden = false;
      box.innerHTML = '<div class="rl-live-item"><span>Không thấy file khớp “' + esc(q) + '”.</span></div>';
      return;
    }
    box.hidden = false;
    box.innerHTML = hits.map(function (h) {
      return '<button type="button" class="rl-live-item" data-path="' + esc(h.path) + '" title="Gán file này cho ảnh đang chọn và tự khớp ảnh cùng thư mục">' +
        '<b>' + esc(h.name) + '</b><span>' + esc(h.dir) + '</span></button>';
    }).join('');
  }

  function scan(quiet) {
    if (state.busy) return Promise.resolve();
    state.busy = 'scan'; render();
    if (!quiet) status('Đang quét…');
    return host.scan({
      collectOnly: !!indexer,
      folder: prefs.folder,
      recursive: prefs.recursive,
      anyExt: prefs.anyExt,
      fresh: !quiet,
      auto: !indexer,
      recent: prefs.recent || []
    }).then(function (res) {
      state.busy = false;
      if (!res || res.offline) { state.offline = true; state.items = []; render(); status(''); return; }
      state.offline = false;
      state.hasDoc = res.hasDoc !== false;
      if (!res.ok && state.hasDoc) { render(); status(msgOf(res, 'Quét không được.'), 'err'); return; }
      if (res.docKey !== state.docKey) { edits = {}; state.selected = -1; }
      state.docKey = res.docKey || null;
      state.docName = res.docName || '';
      state.docFolder = res.docFolder || '';
      state.items = res.items || [];
      if (res.linked != null) state.linked = res.linked;
      state.scanned = res.scanned || 0;
      state.truncated = !!res.truncated;
      render();
      if (!state.hasDoc || !state.items.length) { status(''); return; }

      if (!indexer) {
        if (res.code === 'bad-folder') status(CODES['bad-folder'] + ' Vẫn tự tìm ở nơi khác.', 'err');
        else report(res);
        return;
      }

      var key = state.docKey;
      var prep = indexReady.then(function () {
        var tasks = [];
        if (prefs.folder) tasks.push(indexer.indexDirectory(prefs.folder, { recursive: prefs.recursive, respectSkip: false, maxFiles: 80000 }));
        if (state.docFolder) tasks.push(indexer.indexDirectory(state.docFolder, { recursive: true, respectSkip: true, maxFiles: 30000 }));
        return Promise.all(tasks);
      });

      return prep.then(function () {
        if (state.docKey !== key) return;
        applyIndexMatches();
        render();
        report(res);

        // Tier 0 fallback (Everything es.exe / mdfind) for any remaining unmatched items
        var left = state.items.filter(function (it) { return !it.target && it.name && !editOf(it).target; });
        if (!left.length) return;
        return Promise.all(left.map(function (it) {
          return indexer.queryExternalSearch(it.name, 15).then(function (hits) {
            if (state.docKey !== key || !hits.length) return;
            var filtered = hits.filter(function (p) { return p.toLowerCase() !== String(it.oldPath || '').toLowerCase(); });
            if (filtered.length) {
              it.target = filtered[0];
              it.hits = filtered;
              it.matches = filtered.length;
              it._hitIdx = 0;
              it.via = 'external';
            }
          });
        })).then(function () {
          if (state.docKey !== key) return;
          render();
          report(res);
        });
      });
    }, function (err) {
      state.busy = false; render();
      status('Lỗi: ' + (err && err.message || err), 'err');
    });
  }
  function scanAgain() { state.busy = false; return scan(true); }

  var holdStatus = false;
  function report(res) {
    if (holdStatus) return;
    var n = state.items.length, by = {}, found = 0;
    state.items.forEach(function (it) {
      var e = editOf(it);
      var t = e.target || it.target;
      if (t) { found++; var v = e.via || it.via || 'folder'; by[v] = (by[v] || 0) + 1; }
    });
    var parts = Object.keys(by).map(function (v) { return by[v] + ' ' + (VIA_LONG[v] || v); });
    var msg = 'Tìm được ' + found + '/' + n + (parts.length ? ': ' + parts.join(', ') : '') + '.';
    if (found < n) msg += ' Chọn 1 file bằng icon thư mục hoặc ô tìm nhanh để tự khớp các file cùng thư mục.';
    if (state.truncated || (res && res.autoTruncated)) msg += ' (Có thư mục quá lớn.)';
    status(msg, found === n ? 'ok' : '');
  }

  function apply() {
    var todo = linkable();
    if (!todo.length || state.busy) return;
    state.busy = 'apply'; render(); status('Đang link lại ' + todo.length + ' ảnh…');
    host.apply({
      docKey: state.docKey, keepFrame: prefs.keepFrame,
      items: todo.map(function (it) { var e = editOf(it); return { index: it.index, name: it.name, target: e.target || it.target }; })
    }).then(function (res) {
      state.busy = false;
      if (!res || !res.ok) { render(); status(msgOf(res, 'Không link được.'), 'err'); if (res && res.code === 'doc-changed') scanAgain(); return; }
      var done = res.done || [], failed = res.failed || [];
      if (state.linked != null) state.linked += done.length;
      var cascaded = 0;
      state.items.forEach(function (it) {
        if (done.indexOf(it.index) < 0) return;
        var e = editOf(it); e.done = true;
        var chosen = e.target || it.target;
        if (chosen) {
          remember(dirOf(chosen));
          cascaded += cascadeFrom(it, chosen);
        }
      });
      render();
      var left = state.items.filter(function (it) { return !editOf(it).done; }).length;
      var extra = cascaded ? ' Tự khớp thêm ' + cascaded + ' ảnh cùng thư mục.' : '';
      status('Đã link lại ' + done.length + ' ảnh.' + extra + (failed.length ? ' Lỗi ' + failed.length + ': ' + failed.map(failText).join('; ') + '.' : '') +
        (left ? ' Còn ' + left + ' ảnh chưa link.' : ' Xong hết.'), failed.length ? 'err' : 'ok');
    }, function (err) {
      state.busy = false; render(); status('Lỗi: ' + (err && err.message || err), 'err');
    });
  }

  var armed = false, armT = 0;
  function disarm() { clearTimeout(armT); if (armed) { armed = false; render(); } }
  function embed(scope) {
    if (state.busy) return;
    if (scope === 'all' && !armed) { armed = true; render(); clearTimeout(armT); armT = setTimeout(disarm, 3000); return; }
    clearTimeout(armT); armed = false;
    state.busy = 'embed'; render(); status(scope === 'sel' ? 'Đang cắt link ảnh đang chọn…' : 'Đang cắt link mọi ảnh…');
    host.embed({ docKey: state.docKey, scope: scope }).then(function (res) {
      state.busy = false;
      if (!res || res.offline) { render(); status('Cắt link chỉ chạy trong Illustrator.', 'err'); return; }
      if (!res.ok) { render(); status(msgOf(res, 'Không cắt link được.'), 'err'); if (res.code === 'doc-changed') scanAgain(); return; }
      if (res.linked != null) state.linked = res.linked;
      render();
      if ((res.done || []).length && state.items.length) { holdStatus = true; scanAgain().then(function () { holdStatus = false; }, function () { holdStatus = false; }); }
      var done = res.done || [], failed = res.failed || [], miss = res.missing || 0;
      if (!done.length && !failed.length && !miss) {
        status(scope === 'sel' ? 'Vùng chọn không có ảnh link nào.' : 'File không còn ảnh link nào để nhúng.', ''); return;
      }
      var msg = done.length ? 'Đã cắt link ' + done.length + ' ảnh (nhúng vào file' + (done.length <= 3 ? ': ' + done.join(', ') : '') + ').' : 'Chưa nhúng được ảnh nào.';
      if (miss) msg += ' Bỏ qua ' + miss + ' ảnh mất link (link lại trước rồi mới nhúng).';
      if (failed.length) msg += ' Lỗi ' + failed.length + ': ' + failed.map(failText).join('; ') + '.';
      if (done.length) msg += ' Ctrl+Z trong Illustrator để hoàn tác.';
      status(msg, failed.length || !done.length ? 'err' : 'ok');
    }, function (err) {
      state.busy = false; render(); status('Lỗi: ' + (err && err.message || err), 'err');
    });
  }
  $('rl-embed-sel').onclick = function () { disarm(); embed('sel'); };
  $('rl-embed-all').onclick = function () { embed('all'); };

  function assignManualTarget(it, idx, chosenPath) {
    var e = editOf(it);
    e.target = chosenPath;
    e.via = '';
    e.skipped = false;
    remember(dirOf(chosenPath));
    var sibCount = cascadeFrom(it, chosenPath);
    render();
    status('Dòng ' + (idx + 1) + ': dùng ' + baseOf(chosenPath) + (sibCount ? ' · Tự khớp thêm ' + sibCount + ' ảnh cùng thư mục!' : ''), sibCount ? 'ok' : '');
  }

  $('rl-list').addEventListener('click', function (ev) {
    var row = ev.target.closest('.rl-row'); if (!row) return;
    var i = Number(row.getAttribute('data-i')), it = state.items[i]; if (!it) return;
    var act = ev.target.closest('[data-act]'), e = editOf(it);
    if (act) {
      var a = act.getAttribute('data-act');
      if (a === 'skip') { e.skipped = true; render(); }
      else if (a === 'unskip') { e.skipped = false; render(); }
      else if (a === 'cycle' && it.hits && it.hits.length > 1) {
        it._hitIdx = ((it._hitIdx || 0) + 1) % it.hits.length;
        it.target = it.hits[it._hitIdx];
        render();
        status('Dòng ' + (i + 1) + ': ứng viên ' + (it._hitIdx + 1) + '/' + it.hits.length + ' — ' + it.target);
      } else if (a === 'pick') {
        host.pickFile(it.name || 'ảnh này', prefs.folder || state.docFolder).then(function (p) {
          if (p) assignManualTarget(it, i, p);
        });
      }
      return;
    }
    state.selected = i; render();
    host.select(it.index).then(function (r) {
      if (r && r.ok === false) status(msgOf(r, 'Không chọn được ảnh.'), 'err');
    });
  });

  if ($('rl-search')) {
    $('rl-search').addEventListener('input', renderLiveSearch);
  }
  if ($('rl-smode')) {
    Array.prototype.forEach.call($('rl-smode').querySelectorAll('[data-sm]'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-sm') === prefs.searchMode);
    });
    $('rl-smode').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-sm]'); if (!b) return;
      prefs.searchMode = b.getAttribute('data-sm'); savePrefs();
      Array.prototype.forEach.call($('rl-smode').querySelectorAll('[data-sm]'), function (x) {
        x.classList.toggle('on', x === b);
      });
      renderLiveSearch();
    });
  }
  if ($('rl-live-results')) {
    $('rl-live-results').addEventListener('click', function (ev) {
      var btn = ev.target.closest('.rl-live-item[data-path]'); if (!btn) return;
      var p = btn.getAttribute('data-path');
      var idx = state.selected >= 0 && state.items[state.selected] && !editOf(state.items[state.selected]).done
        ? state.selected
        : state.items.findIndex(function (it) { return !editOf(it).done && !editOf(it).skipped; });
      if (idx < 0) { status('Không có ảnh mất link nào để gán.'); return; }
      assignManualTarget(state.items[idx], idx, p);
      $('rl-live-results').hidden = true;
      if ($('rl-search')) $('rl-search').value = '';
    });
  }
  if ($('rl-reindex')) {
    $('rl-reindex').onclick = function () { triggerWholeIndex(true); };
  }

  $('rl-browse').onclick = function () {
    host.pickFolder(prefs.folder || state.docFolder).then(function (p) {
      if (!p) return;
      prefs.folder = p; $('rl-dir').value = p; savePrefs(); remember(p); scan();
    });
  };
  $('rl-dir').addEventListener('change', function () { prefs.folder = this.value.trim(); savePrefs(); if (prefs.folder) remember(prefs.folder); scan(); });
  $('rl-dir').addEventListener('keydown', function (e) { if (e.key === 'Enter') this.blur(); });
  [['rl-opt-sub', 'recursive', true], ['rl-opt-ext', 'anyExt', true], ['rl-opt-keep', 'keepFrame', false]].forEach(function (o) {
    var el = $(o[0]); el.checked = !!prefs[o[1]];
    var lab = el.parentNode, sync = function () { lab.classList.toggle('on', el.checked); };
    sync();
    el.addEventListener('change', function () { prefs[o[1]] = el.checked; savePrefs(); sync(); if (o[2]) scan(); });
  });
  $('rl-toggle').onclick = function () { collapseOverride = !$('rl-card').classList.contains('rl-collapsed'); render(); };
  $('rl-rescan').onclick = function () { scan(); };
  $('rl-apply').onclick = apply;
  $('rl-help-btn').onclick = function () {
    var h = $('rl-help'), open = h.hidden; h.hidden = !open; this.setAttribute('aria-expanded', String(open));
  };
  $('rl-dir').value = prefs.folder;

  function visible() { var c = document.getElementById('rl-card'); return !document.hidden && !!c && c.offsetParent !== null; }
  document.addEventListener('tab-changed', function () { if (visible()) { collapseOverride = null; render(); scan(); } });
  var peeking = false;
  // Event-driven refresh only: a background timer would keep waking Illustrator while the user draws.
  function peek() {
    if (!visible() || state.busy || peeking) return;
    peeking = true;
    host.peek().then(function (r) {
      peeking = false;
      if (!r || r.offline) return;
      var pending = state.items.filter(function (it) { return !editOf(it).done; }).length;
      if (r.linked != null && r.linked !== state.linked) { state.linked = r.linked; render(); }
      if (r.docKey !== state.docKey || (r.hasDoc !== false) !== state.hasDoc || r.missing !== pending) scan(true);
    }, function () { peeking = false; });
  }
  card.addEventListener('mouseenter', peek);
  global.addEventListener('focus', peek);
  document.addEventListener('visibilitychange', peek);

  global.RelinkPanel = { scan: scan, state: state, indexer: indexer };
  render();
  if (visible()) scan();
}(window));
