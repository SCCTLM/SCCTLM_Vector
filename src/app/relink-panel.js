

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

  var prefs = { folder: '', recursive: true, anyExt: false, keepFrame: true, recent: [], autoSet: false };
  try { var saved = JSON.parse(global.localStorage.getItem(STORE) || 'null'); if (saved) for (var k in saved) prefs[k] = saved[k]; } catch (e) {   }

  if (!prefs.autoSet) { if (prefs.folder) prefs.recent = [prefs.folder].concat(prefs.recent || []); prefs.folder = ''; prefs.autoSet = true; }
  function savePrefs() { try { global.localStorage.setItem(STORE, JSON.stringify(prefs)); } catch (e) {   } }
  function remember(dir) {
    dir = String(dir || '').replace(/[\\\/]+$/, '');
    if (!dir) return;
    prefs.recent = [dir].concat((prefs.recent || []).filter(function (d) { return d.toLowerCase() !== dir.toLowerCase(); })).slice(0, 10);
    savePrefs();
  }
  function dirOf(p) { return String(p || '').replace(/[\\\/][^\\\/]*$/, ''); }

  var nodeOk = typeof require === 'function' && typeof process === 'object';
  var winCache = {};
  function winSearch(names) {
    if (!nodeOk) return Promise.resolve({});
    var ask = names.filter(function (n) { return n && !winCache.hasOwnProperty(n.toLowerCase()); });
    if (!ask.length) return Promise.resolve(winCache);
    return new Promise(function (resolve) {
      var cp;
      try { cp = require('child_process'); } catch (e) { resolve(winCache); return; }

      var ps = [
        '[Console]::OutputEncoding=[Text.Encoding]::UTF8',
        '$n=ConvertFrom-Json $env:SCCTLM_RL_NAMES',
        '$c=New-Object -ComObject ADODB.Connection',
        '$c.Open("Provider=Search.CollatorDSO;Extended Properties=\'Application=Windows\';")',
        '$o=@{}',
        'foreach($x in $n){$q=$x.Replace("\'","\'\'");$rs=$c.Execute("SELECT TOP 20 System.ItemPathDisplay FROM SystemIndex WHERE System.FileName = \'$q\'");$l=@();while(-not $rs.EOF){$l+=[string]$rs.Fields.Item(0).Value;$rs.MoveNext()};$o[$x]=$l}',
        '$o|ConvertTo-Json -Compress -Depth 3'
      ].join(';');
      var env = {}; for (var k in process.env) env[k] = process.env[k];
      env.SCCTLM_RL_NAMES = JSON.stringify(ask);
      cp.execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', ps],
        { env: env, windowsHide: true, timeout: 20000, maxBuffer: 4 * 1024 * 1024 }, function (err, out) {
          var res = {};
          try { res = JSON.parse(String(out || '').replace(/^﻿/, '').trim() || '{}'); } catch (e) { res = {}; }
          ask.forEach(function (n) {
            var l = res[n]; if (typeof l === 'string') l = [l];
            winCache[n.toLowerCase()] = (l || []).filter(function (p) { return p && !/\\\$Recycle\.Bin\\/i.test(p); });
          });
          resolve(winCache);
        });
    });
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

  var VIA = { folder: 'Tìm được', drive: 'Ổ khác', nearby: 'Cùng cấu trúc', doc: 'Cạnh file .ai', parent: 'Thư mục cha', recent: 'Thư mục cũ', windows: 'Toàn máy' };
  var VIA_LONG = { folder: 'thư mục đã chọn', drive: 'đổi ổ đĩa', nearby: 'cùng cấu trúc thư mục', doc: 'cạnh file .ai', parent: 'thư mục cha', recent: 'thư mục dùng gần đây', windows: 'Windows Search' };

  function view(it) {
    var e = editOf(it);
    var target = e.target || it.target || '';
    if (e.done) return { cls: 'done', chip: '✓ Đã link', target: target, row: 'is-done' };
    if (e.skipped) return { cls: '', chip: 'Bỏ qua', target: '', row: 'is-skipped' };
    if (!it.name) return { cls: 'warn', chip: 'Không rõ tên', target: target };
    if (e.target) return { cls: 'ok', chip: 'Chọn tay', target: target };
    if (!target) return { cls: 'miss', chip: 'Không thấy', target: '' };
    if (it.guessed) return { cls: 'warn', chip: 'Cần kiểm tra', target: target };
    if (it.matches > 1) return { cls: 'warn', chip: 'Trùng ' + it.matches, target: target };
    if (it.extDiff) return { cls: 'ok', chip: 'Khác đuôi', target: target };
    if (it.via === 'windows') return { cls: 'warn', chip: 'Toàn máy', target: target };
    return { cls: 'ok', chip: VIA[it.via] || 'Tìm được', target: target };
  }

  function linkable() {
    return state.items.filter(function (it) { var e = editOf(it); return !e.done && !e.skipped && (e.target || it.target); });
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
          '<button type="button" class="rl-act" data-act="pick" title="Chọn file thay thế">' + ICON_FOLDER + '</button>' +
          (e.skipped
            ? '<button type="button" class="rl-act" data-act="unskip" title="Không bỏ qua nữa">' + ICON_UNDO + '</button>'
            : '<button type="button" class="rl-act" data-act="skip" title="Bỏ qua ảnh này">' + ICON_SKIP + '</button>');
        return '<div class="rl-row ' + (v.row || '') + (i === state.selected ? ' is-selected' : '') + '" role="option" data-i="' + i + '"' +
          ' title="' + esc(it.oldPath || it.name) + '">' +
          '<span class="rl-ext">' + esc(extOf(it.name)) + '</span>' +
          '<span class="rl-name">' + esc(it.name || '(không rõ tên)') + '</span>' +
          '<span class="rl-chip ' + v.cls + '">' + esc(v.chip) + '</span>' +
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

  function scan(quiet) {
    if (state.busy) return Promise.resolve();
    state.busy = 'scan'; render();
    if (!quiet) status('Đang quét…');
    return host.scan({ folder: prefs.folder, recursive: prefs.recursive, anyExt: prefs.anyExt, fresh: !quiet, auto: true, recent: prefs.recent || [] }).then(function (res) {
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
      if (!state.hasDoc) { status(''); return; }
      if (!state.items.length) { status(''); return; }
      if (res.code === 'bad-folder') { status(CODES['bad-folder'] + ' Vẫn tự tìm ở nơi khác.', 'err'); }
      else report(res);

      var left = state.items.filter(function (it) { return !it.target && it.name && !editOf(it).target; });
      if (left.length && nodeOk) {
        var key = state.docKey;
        return winSearch(left.map(function (it) { return it.name; })).then(function (cache) {
          if (state.docKey !== key) return;
          left.forEach(function (it) {
            var hits = (cache[it.name.toLowerCase()] || []).filter(function (p) { return p.toLowerCase() !== String(it.oldPath).toLowerCase(); });
            if (hits.length) { it.target = hits[0]; it.matches = hits.length; it.via = 'windows'; }
          });
          render(); report(res);
        });
      }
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
    state.items.forEach(function (it) { if (it.target) { found++; by[it.via || 'folder'] = (by[it.via || 'folder'] || 0) + 1; } });
    var parts = Object.keys(by).map(function (v) { return by[v] + ' ' + (VIA_LONG[v] || v); });
    var msg = 'Tự tìm được ' + found + '/' + n + (parts.length ? ': ' + parts.join(', ') : '') + '.';
    if (found < n) msg += ' Còn ' + (n - found) + ' ảnh: chọn thêm thư mục hoặc bấm icon thư mục ở từng dòng.';
    if (state.truncated || (res && res.autoTruncated)) msg += ' (Có thư mục quá lớn, chỉ đọc một phần.)';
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
      state.items.forEach(function (it) {
        if (done.indexOf(it.index) < 0) return;
        var e = editOf(it); e.done = true;
        if (e.target || it.target) remember(dirOf(e.target || it.target));
      });
      render();
      var left = state.items.filter(function (it) { return !editOf(it).done; }).length;
      status('Đã link lại ' + done.length + ' ảnh.' + (failed.length ? ' Lỗi ' + failed.length + ': ' + failed.map(failText).join('; ') + '.' : '') +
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

  $('rl-list').addEventListener('click', function (ev) {
    var row = ev.target.closest('.rl-row'); if (!row) return;
    var i = Number(row.getAttribute('data-i')), it = state.items[i]; if (!it) return;
    var act = ev.target.closest('.rl-act'), e = editOf(it);
    if (act) {
      var a = act.getAttribute('data-act');
      if (a === 'skip') { e.skipped = true; render(); }
      else if (a === 'unskip') { e.skipped = false; render(); }
      else if (a === 'pick') {
        host.pickFile(it.name || 'ảnh này', prefs.folder).then(function (p) {
          if (p) { e.target = p; e.skipped = false; remember(dirOf(p)); render(); status('Dòng ' + (i + 1) + ': dùng ' + p.split(/[\\\/]/).pop()); }
        });
      }
      return;
    }
    state.selected = i; render();
    host.select(it.index).then(function (r) {
      if (r && r.ok === false) status(msgOf(r, 'Không chọn được ảnh.'), 'err');
    });
  });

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

  global.RelinkPanel = { scan: scan, state: state };
  render();
  if (visible()) scan();
}(window));
