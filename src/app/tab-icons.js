

(function (root) {
  'use strict';
  var A = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  var F = 'fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"';
  var K = 'fill="none" stroke="var(--tc, #151515)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  var KF = 'fill="var(--tc, #151515)" stroke="var(--tc, #151515)" stroke-width="1" stroke-linejoin="round"';

  var HOUSE = 'M4 10.6c0-.95.42-1.85 1.15-2.46l5.4-4.5a2.25 2.25 0 0 1 2.9 0l5.4 4.5A3.2 3.2 0 0 1 20 10.6v6a3.4 3.4 0 0 1-3.4 3.4H7.4A3.4 3.4 0 0 1 4 16.6z';
  var SQ = 'M3.5 9.5a6 6 0 0 1 6-6h5a6 6 0 0 1 6 6v5a6 6 0 0 1-6 6h-5a6 6 0 0 1-6-6z';
  var FRONT = 'M8.5 13a4.5 4.5 0 0 1 4.5-4.5h3a4.5 4.5 0 0 1 4.5 4.5v3a4.5 4.5 0 0 1-4.5 4.5h-3A4.5 4.5 0 0 1 8.5 16z';
  var BACK = 'M15.5 5.6A3.6 3.6 0 0 0 12.2 3.5H7.6A4.1 4.1 0 0 0 3.5 7.6v4.6a3.6 3.6 0 0 0 2.1 3.3';
  var NEEDLE = 'M15.2 8.8l-1.7 4.7-4.7 1.7 1.7-4.7z';

  var TAB_ICONS = {
    daily: {
      o: '<path class="ti-shape" d="' + HOUSE + '" ' + A + '/><path class="ti-detail" d="M10 15.6h4" ' + A + '/>',
      f: '<path class="ti-shape" d="' + HOUSE + '" ' + F + '/><path class="ti-detail" d="M10 15.6h4" ' + K + '/>'
    },
    typelab: {
      o: '<path class="ti-shape" d="' + SQ + '" ' + A + '/><path class="ti-detail" d="M8.8 9h6.4M12 9v7" ' + A + '/>',
      f: '<path class="ti-shape" d="' + SQ + '" ' + F + '/><path class="ti-detail" d="M8.8 9h6.4M12 9v7" ' + K + '/>'
    },
    artboard: {
      o: '<path class="ti-back" d="' + BACK + '" ' + A + '/><path class="ti-shape" d="' + FRONT + '" ' + A + '/><path class="ti-detail" d="M12.8 14.5h3.4" ' + A + '/>',
      f: '<path class="ti-back" d="' + BACK + '" ' + A + '/><path class="ti-shape" d="' + FRONT + '" ' + F + '/><path class="ti-detail" d="M12.8 14.5h3.4" ' + K + '/>'
    },
    pdf: {
      o: '<path class="ti-shape" d="' + SQ + '" ' + A + '/><path class="ti-detail" d="M12 16V8.4M8.8 11.4 12 8.2l3.2 3.2" ' + A + '/>',
      f: '<path class="ti-shape" d="' + SQ + '" ' + F + '/><path class="ti-detail" d="M12 16V8.4M8.8 11.4 12 8.2l3.2 3.2" ' + K + '/>'
    },
    explore: {
      o: '<circle class="ti-shape" cx="12" cy="12" r="8.6" ' + A + '/><path class="ti-detail" d="' + NEEDLE + '" ' + A + '/>',
      f: '<circle class="ti-shape" cx="12" cy="12" r="8.6" ' + F + '/><path class="ti-detail" d="' + NEEDLE + '" ' + KF + '/>'
    }
  };
  var TAB_COLOR = { daily: '#4cc479', typelab: '#d88bf0', artboard: '#5cd2ef', pdf: '#ee8b78', explore: '#b8ee8a' };

  function svg(tab, extraClass) {
    var d = TAB_ICONS[tab];
    return '<svg class="tab-ic ti ' + (extraClass || '') + '" viewBox="0 0 24 24" aria-hidden="true" data-ti="' + tab + '">' +
      '<g class="ti-o">' + d.o + '</g><g class="ti-f">' + d.f + '</g></svg>';
  }

  function mount() {
    Array.prototype.forEach.call(document.querySelectorAll('#tabs .tab[data-tab]'), function (b) {
      var t = b.getAttribute('data-tab');
      if (!TAB_ICONS[t]) return;
      b.style.setProperty('--tc', b.getAttribute('data-color') || TAB_COLOR[t]);
      var old = b.querySelector('svg.tab-ic');
      var tmp = document.createElement('span'); tmp.innerHTML = svg(t);
      if (old) b.replaceChild(tmp.firstChild, old); else b.insertBefore(tmp.firstChild, b.firstChild);
    });
  }

  function pill() {
    var bar = document.getElementById('tabs');
    if (!bar || bar.querySelector('.tab-pill')) return;
    var p = document.createElement('span');
    p.className = 'tab-pill no-anim';
    bar.insertBefore(p, bar.firstChild);
    bar.classList.add('has-pill');
    function place() {
      var on = bar.querySelector('.tab.on');
      if (!on) return;
      p.style.width = on.offsetWidth + 'px';
      p.style.transform = 'translateX(' + on.offsetLeft + 'px)';
      p.style.backgroundColor = on.getAttribute('data-color') || TAB_COLOR[on.getAttribute('data-tab')] || '#4cc479';
    }
    place();
    requestAnimationFrame(function () { p.classList.remove('no-anim'); });
    new MutationObserver(place).observe(bar, { attributes: true, childList: true, subtree: true, attributeFilter: ['class', 'data-color', 'hidden'] });
    window.addEventListener('resize', function () { p.classList.add('no-anim'); place(); requestAnimationFrame(function () { p.classList.remove('no-anim'); }); });
  }

  var INVERT = true;

  root.TabIcons = { icons: TAB_ICONS, colors: TAB_COLOR, svg: svg, mount: mount };
  if (typeof document !== 'undefined' && document.getElementById('tabs')) {
    mount(); pill();
    document.getElementById('tabs').classList.toggle('ti-invert', INVERT);
  }
}(typeof window !== 'undefined' ? window : this));
