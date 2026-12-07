(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var card = $('pu-card');
  if (!card) return;
  var B = window.Bridge, real = !!(B && B.available && B.pdfUnpackClean);
  var host = real ? function (job) { return B.pdfUnpackClean(job); } : function () {
    return Promise.resolve({ ok: false, error: 'Chưa kết nối được Illustrator. Mở panel trong Illustrator rồi thử lại.' });
  };
  var hostSplit = (real && B.pdfUnpackSplitCompound) ? function () { return B.pdfUnpackSplitCompound(); } : function () {
    return Promise.resolve({ ok: false, error: 'Chưa kết nối được Illustrator. Mở panel trong Illustrator rồi thử lại.' });
  };

  var STORE = 'scctlm.pdfunpack.v2';
  var KEYS = ['embed', 'ungroup', 'keepPhotoClip', 'frames'];
  var IDS = { embed: 'pu-embed', ungroup: 'pu-ungroup', keepPhotoClip: 'pu-keep-photo', frames: 'pu-frames' };
  var prefs = { scope: 'sel', embed: true, ungroup: true, keepPhotoClip: true, frames: true };
  try {
    var sv = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (sv) {
      if (sv.scope === 'sel' || sv.scope === 'doc') prefs.scope = sv.scope;
      KEYS.forEach(function (k) { if (typeof sv[k] === 'boolean') prefs[k] = sv[k]; });
    }
  } catch (e) {}
  function save() { try { localStorage.setItem(STORE, JSON.stringify(prefs)); } catch (e) {} }

  var busy = false;
  var CODES = { nodoc: 'Chưa mở tài liệu.', nosel: 'Chưa chọn gì. Chọn trang PDF (hoặc link PDF), hay đổi sang Cả file.' };
  function note(t, kind) { var el = $('pu-note'); el.textContent = t || ''; el.className = 'color-safe-note' + (kind ? ' is-' + kind : ''); }
  function steps() { return { embed: prefs.embed, ungroup: prefs.ungroup, keepPhotoClip: prefs.keepPhotoClip, frames: prefs.frames }; }
  function total(d) { return (d.embed || 0) + (d.clip || 0) + (d.groups || 0) + (d.frames || 0); }
  function parts(d) {
    var p = [];
    if (d.embed) p.push('embed ' + d.embed + ' link');
    if (d.groups) p.push('bung ' + d.groups + ' nhóm');
    if (d.clip) p.push('bỏ ' + d.clip + ' clip');
    if (d.frames) p.push('xoá ' + d.frames + ' khung thừa');
    return p;
  }

  function render() {
    Array.prototype.forEach.call($('pu-scope').querySelectorAll('[data-scope]'), function (b) {
      var on = b.getAttribute('data-scope') === prefs.scope;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    });
    KEYS.forEach(function (k) {
      var el = $(IDS[k]);
      el.checked = !!prefs[k];
      el.parentNode.classList.toggle('on', el.checked);
    });
  }

  function setBusy(on) {
    busy = on;
    $('pu-run').disabled = on;
    if ($('pu-split')) $('pu-split').disabled = on;
  }

  function run() {
    if (busy) return;
    setBusy(true);
    note('Đang unpack…');
    host({ scope: prefs.scope, steps: steps() }).then(function (r) {
      setBusy(false);
      if (!r || !r.ok) { note(r && (CODES[r.code] || r.error) || 'Không unpack được.', 'err'); return; }
      var d = r.done || {};
      if (!total(d)) {
        note('Không có gì để unpack' + (d.skipped ? ' (bỏ qua ' + d.skipped + ' đối tượng khoá / ẩn / lỗi link)' : '') + '.');
        return;
      }
      note('Xong: ' + parts(d).join(', ') + '.' +
        (d.skipped ? ' Bỏ qua ' + d.skipped + ' đối tượng khoá / ẩn / lỗi link.' : '') +
        ' Ctrl+Z để hoàn tác.', 'ok');
    }, function (e) {
      setBusy(false);
      note('Lỗi: ' + (e && e.message || e), 'err');
    });
  }

  function runSplit() {
    if (busy) return;
    setBusy(true);
    note('Đang tách Compound Path…');
    hostSplit().then(function (r) {
      setBusy(false);
      if (!r || !r.ok) { note(r && (CODES[r.code] || r.error) || 'Không tách được Compound Path.', 'err'); return; }
      var d = r.done || {};
      if (!d.compounds) {
        note('Không có Compound Path nhiều hình nào trong vùng chọn để tách' +
          (d.skipped ? ' (bỏ qua ' + d.skipped + ' đối tượng khoá / ẩn)' : '') + '.');
        return;
      }
      note('Xong: tách ' + d.compounds + ' compound thành ' + d.shapes + ' hình riêng (đã gom Group, giữ nguyên lỗ). Ctrl+Z để hoàn tác.', 'ok');
    }, function (e) {
      setBusy(false);
      note('Lỗi: ' + (e && e.message || e), 'err');
    });
  }

  $('pu-scope').addEventListener('click', function (e) {
    var b = e.target.closest('[data-scope]');
    if (!b) return;
    prefs.scope = b.getAttribute('data-scope');
    save(); render(); note('');
  });
  KEYS.forEach(function (k) {
    $(IDS[k]).addEventListener('change', function () { prefs[k] = this.checked; save(); render(); });
  });
  $('pu-run').onclick = run;
  if ($('pu-split')) $('pu-split').onclick = runSplit;
  render();
}());
