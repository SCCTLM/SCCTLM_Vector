

(function (global) {
  'use strict';
  var B = global.Bridge;
  function ok() { return !!(B && B.available && B.colorSafeConvert); }
  function nowText() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function fmt(n) { return Number(n || 0).toLocaleString('vi-VN'); }

  function info() { return ok() ? B.colorSafeInfo() : Promise.resolve({ ok: false, offline: true }); }
  function convert(target) { return ok() ? B.colorSafeConvert({ target: target, now: nowText() }) : Promise.resolve({ ok: false, offline: true }); }

  function note(i) {
    if (!i || i.offline) return 'Mở panel trong Illustrator để đổi hệ màu.';
    if (!i.ok) return i.code === 'nodoc' ? 'Chưa mở tài liệu.' : '';
    var emb = i.embedded ? ' · ' + i.embedded + ' ảnh nhúng sẽ bị đổi màu luôn (không trả được)' : '';
    if (i.space === 'RGB') return 'Sang CMYK: tự lưu màu RGB gốc vào file, về RGB sẽ trả lại màu tươi.' + emb;
    if (i.snapshot) return '✓ Có màu RGB gốc (' + fmt(i.snapshot.count) + ' màu' + (i.snapshot.savedAt ? ', lưu ' + i.snapshot.savedAt : '') + ')' +
      (i.store === 'memory' ? ' · chỉ trong phiên này' : '') + ' · về RGB sẽ trả lại.';
    return 'Không có màu RGB gốc (file đổi sang CMYK ngoài panel): về RGB sẽ đổi thường, màu có thể nhạt.';
  }
  function report(r, target) {
    if (!r || r.offline) return 'Cần Illustrator.';
    if (!r.ok) return r.code === 'nodoc' ? 'Chưa mở tài liệu.' : (r.error || 'Không đổi được hệ màu.');
    var emb = r.embedded ? ' ' + r.embedded + ' ảnh nhúng đã bị đổi theo.' : '';
    if (target === 'CMYK') return 'Đã sang CMYK, lưu ' + fmt(r.saved) + ' màu RGB gốc' + (r.store === 'memory' ? ' (tạm trong phiên, chưa ghi được vào file)' : ' vào file — nhớ Save') + '.' + emb;
    if (r.noSnapshot) return 'Đã về RGB (đổi thường, không có màu gốc để trả).';
    return 'Đã về RGB: trả lại ' + fmt(r.restored) + ' màu gốc' + (r.edited ? ', giữ ' + fmt(r.edited) + ' màu bạn đã sửa lúc ở CMYK' : '') +
      (r.missing ? ', ' + fmt(r.missing) + ' đối tượng mới vẽ đổi thường' : '') + '.';
  }

  function bind(o) {
    var busy = false, space = '';
    function set(i) {
      if (i && i.ok && i.space) space = i.space;
      if (o.rgb) { o.rgb.classList.toggle('on', space === 'RGB'); o.rgb.setAttribute('aria-checked', String(space === 'RGB')); o.rgb.disabled = busy || !ok(); }
      if (o.cmyk) { o.cmyk.classList.toggle('on', space === 'CMYK'); o.cmyk.setAttribute('aria-checked', String(space === 'CMYK')); o.cmyk.disabled = busy || !ok(); }
      if (typeof o.note === 'function') o.note(note(i), i); else if (o.note) o.note.textContent = note(i);
    }
    function refresh() { return info().then(set, function () { set(null); }); }
    function go(target) {
      if (busy || target === space || !ok()) return;
      busy = true; set(null);
      if (o.status) o.status('Đang đổi sang ' + target + '…');
      convert(target).then(function (r) {
        busy = false;
        if (o.status) o.status(report(r, target), r && r.ok ? 'ok' : 'err');
        refresh();

        try { document.dispatchEvent(new CustomEvent('color-space-changed', { detail: r })); } catch (e) {   }
        if (o.onDone) o.onDone(r);
      }, function (e) { busy = false; if (o.status) o.status('Lỗi: ' + (e && e.message || e), 'err'); refresh(); });
    }
    if (o.rgb) o.rgb.addEventListener('click', function () { go('RGB'); });
    if (o.cmyk) o.cmyk.addEventListener('click', function () { go('CMYK'); });
    document.addEventListener('color-space-changed', function () { if (!busy) refresh(); });
    refresh();
    return { refresh: refresh, go: go };
  }

  global.ColorSafe = { info: info, convert: convert, note: note, report: report, bind: bind };
}(window));
