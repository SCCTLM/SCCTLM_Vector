

(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var card = $('pu-card');
  if (!card) return;
  var B = window.Bridge, real = !!(B && B.available && B.pdfUnpackClean);
  var host = real ? function (job) { return B.pdfUnpackClean(job); } : function () {
    return Promise.resolve({ ok: false, error: 'Chưa kết nối được Illustrator. Mở panel trong Illustrator rồi thử lại.' });
  };

  var STORE = 'scctlm.pdfunpack.v1';
  var prefs = { scope: 'sel', clip: true, empty: true, groups: true, outer: true };
  try { var sv = JSON.parse(localStorage.getItem(STORE) || 'null'); if (sv) for (var k in sv) prefs[k] = sv[k]; } catch (e) {   }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(prefs)); } catch (e) {   } }

  var preview = null, busy = false;
  var CODES = { nodoc: 'Chưa mở tài liệu.', nosel: 'Chưa chọn gì. Chọn trang PDF vừa embed, hoặc đổi sang Cả file.' };
  function note(t, kind) { var el = $('pu-note'); el.textContent = t || ''; el.className = 'color-safe-note' + (kind ? ' is-' + kind : ''); }
  function steps() { return { clip: prefs.clip, empty: prefs.empty, groups: prefs.groups, outer: prefs.outer }; }
  function total(d) { return (d.clip || 0) + (d.empty || 0) + (d.groups || 0) + (d.outer || 0); }
  function parts(d) {
    var p = [];
    if (d.clip) p.push('bỏ ' + d.clip + ' clip thừa');
    if (d.empty) p.push('xoá ' + d.empty + ' khung rỗng');
    if (d.groups) p.push('bung ' + d.groups + ' nhóm thừa');
    if (d.outer) p.push('bung ' + d.outer + ' nhóm ngoài');
    return p;
  }

  function reset() {
    preview = null; $('pu-sum').hidden = true;
    $('pu-run').textContent = 'Xem trước'; $('pu-run').classList.remove('is-go');
  }
  function render() {
    Array.prototype.forEach.call($('pu-scope').querySelectorAll('[data-scope]'), function (b) {
      var on = b.getAttribute('data-scope') === prefs.scope; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on));
    });
    ['clip', 'empty', 'groups', 'outer'].forEach(function (s) {
      var el = $('pu-' + s); el.checked = !!prefs[s]; el.parentNode.classList.toggle('on', el.checked);
    });
    $('pu-outer').parentNode.hidden = prefs.scope !== 'sel';
  }

  function run() {
    if (busy) return;
    var go = !!preview;
    busy = true; $('pu-run').disabled = true;
    note(go ? 'Đang dọn…' : 'Đang đếm…');
    host({ scope: prefs.scope, dry: !go, steps: steps() }).then(function (r) {
      busy = false; $('pu-run').disabled = false;
      if (!r || !r.ok) { reset(); note(r && (CODES[r.code] || r.error) || 'Không dọn được.', 'err'); return; }
      if (!go) {
        var n = total(r.done);
        if (!n) { reset(); note('Không có gì để dọn' + (r.done.skipped ? ' (bỏ qua ' + r.done.skipped + ' đối tượng khoá / ẩn)' : '') + '.'); return; }
        preview = r;
        $('pu-sum').innerHTML = '<b>Sẽ ' + parts(r.done).join(' · ') + '</b>' +
          '<span>Đang có ' + r.before.clips + ' clip group · ' + r.before.empty + ' khung rỗng · ' + r.before.groups + ' nhóm. Clip cắt thật được giữ.</span>';
        $('pu-sum').hidden = false;
        $('pu-run').textContent = 'Dọn (' + n + ')'; $('pu-run').classList.add('is-go');
        note('Bấm Dọn để làm, đổi tuỳ chọn để xem lại.');
      } else {
        reset();
        note('Xong: ' + parts(r.done).join(', ') + '.' + (r.after ? ' Còn ' + r.after.clips + ' clip group (cắt thật), ' + r.after.empty + ' khung rỗng.' : '') +
          (r.done.skipped ? ' Bỏ qua ' + r.done.skipped + ' đối tượng khoá / ẩn.' : '') + ' Ctrl+Z để hoàn tác.', 'ok');
      }
    }, function (e) { busy = false; $('pu-run').disabled = false; reset(); note('Lỗi: ' + (e && e.message || e), 'err'); });
  }

  $('pu-scope').addEventListener('click', function (e) {
    var b = e.target.closest('[data-scope]'); if (!b) return;
    prefs.scope = b.getAttribute('data-scope'); save(); render(); reset(); note('');
  });
  ['clip', 'empty', 'groups', 'outer'].forEach(function (s) {
    $('pu-' + s).addEventListener('change', function () { prefs[s] = this.checked; save(); render(); reset(); });
  });
  $('pu-run').onclick = run;
  document.addEventListener('tab-changed', reset);
  render();
}());
