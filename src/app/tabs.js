// Tab switching: sets body[data-tab] (CSS shows the matching panes) and fires "tab-changed" with the tab name.

(function () {
  'use strict';

  var tabs = document.getElementById('tabs');
  var pending = 0;
  tabs.onclick = function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('.tab') : e.target;
    var tab = btn && btn.dataset && btn.dataset.tab;
    if (!tab || tab === document.body.dataset.tab) return;
    document.body.dataset.tab = tab;
    Array.prototype.forEach.call(tabs.querySelectorAll('.tab'), function (b) {
      b.classList.toggle('on', b.dataset.tab === tab);
    });
    var id = ++pending, fired = false;
    var fire = function () {
      if (fired || id !== pending) return;
      fired = true;
      document.dispatchEvent(new CustomEvent('tab-changed', { detail: tab }));
    };
    // The pane is already shown; the refresh work listeners run on "tab-changed" waits until the tab
    // slide (300 ms in layout-tweaks.css / tab-icons.js) is done so it does not steal its frames.
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(fire, still ? 0 : 320);
  };
}());
