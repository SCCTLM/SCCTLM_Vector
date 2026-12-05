

(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var btn = $('open-picker'), pop = $('hc-pop');
  if (!btn || !pop || !window.ColorSafe) return;

  function status(t) { var el = $('status'); if (el) el.textContent = t; }
  function setOpen(on) {
    pop.hidden = !on;
    btn.setAttribute('aria-expanded', String(on));
    btn.classList.toggle('is-open', on);
    if (on) handle.refresh();
  }

  var handle = ColorSafe.bind({
    rgb: $('hc-rgb'),
    cmyk: $('hc-cmyk'),
    note: function (text, info) {
      $('hc-note').textContent = text;
      var mode = info && info.ok ? info.space : '';
      $('hc-mode').textContent = mode;
      btn.classList.toggle('has-mode', !!mode);
      $('hc-vivid').hidden = mode !== 'RGB';
      $('hc-mode').classList.toggle('has-snap', !!(info && info.ok && info.space === 'CMYK' && info.snapshot));
      $('hc-mode').title = mode === 'CMYK' && info.snapshot ? 'Có màu RGB gốc đã lưu' : '';
    },
    status: status,
    onDone: function (res) {
      if (res && res.ok) document.dispatchEvent(new CustomEvent('refresh-artboards', { detail: { message: ColorSafe.report(res, res.space) } }));
    }
  });

  btn.disabled = false;
  btn.onclick = function (e) { e.stopPropagation(); setOpen(pop.hidden); };
  var open = $('hc-open-picker');
  var can = !!(window.ColorPickerLauncher && ColorPickerLauncher.available());
  open.disabled = !can;
  if (!can) open.title = 'Chỉ mở được trong Illustrator';
  open.onclick = function () { setOpen(false); if (window.ColorPickerLauncher) ColorPickerLauncher.open(); };

  var VIVID_ERR = { nodoc: 'Chưa mở tài liệu.', nosel: 'Chưa chọn đối tượng nào.', 'not-rgb': 'Chỉ làm tươi khi tài liệu đang ở RGB.' };
  $('hc-vivid').addEventListener('click', function (e) {
    var b = e.target.closest('.hc-vivid-btn'); if (!b) return;
    if (!(window.Bridge && Bridge.available && Bridge.colorSafeVivid)) { status('Cần Illustrator.'); return; }
    var amt = Number($('hc-vivid-amt').value) || 0.3, scope = b.getAttribute('data-scope');
    b.disabled = true;
    Bridge.colorSafeVivid({ amount: amt, scope: scope }).then(function (r) {
      b.disabled = false;
      if (!r || !r.ok) { status(r && (VIVID_ERR[r.code] || r.error) || 'Không làm tươi được.'); return; }
      status(r.changed ? 'Đã làm tươi ' + r.changed + ' màu (' + $('hc-vivid-amt').selectedOptions[0].text.toLowerCase() + '). Ctrl+Z để bỏ.' : 'Không có màu nào cần làm tươi.');
    }, function (err) { b.disabled = false; status('Lỗi: ' + (err && err.message || err)); });
  });

  document.addEventListener('click', function (e) { if (!pop.hidden && !pop.contains(e.target) && e.target !== btn) setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) setOpen(false); });
  document.addEventListener('artboards-changed', function () { handle.refresh(); });
}());
