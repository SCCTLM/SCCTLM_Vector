

(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  function status(text) {
    var el = $('status');
    if (el) el.textContent = text;
  }

  function init() {
    if (!window.ColorSafe) return;
    var handle = ColorSafe.bind({
      rgb: $('color-mode-rgb'),
      cmyk: $('color-mode-cmyk'),
      note: $('color-safe-note'),
      status: status,
      onDone: function (res) {
        if (!res || !res.ok) return;
        document.dispatchEvent(new CustomEvent('refresh-artboards', {
          detail: { message: ColorSafe.report(res, res.space) }
        }));
      }
    });

    document.addEventListener('artboards-changed', function () { handle.refresh(); });
  }

  init();
}());
