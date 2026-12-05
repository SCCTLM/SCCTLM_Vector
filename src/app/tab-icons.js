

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
    // The tabs resize with a CSS transition while the pill moves, so a CSS transition on the pill would
    // aim at a box that is still changing and drift from the tab edges. Instead the pill rides on the
    // active tab's live box plus an offset (where the pill was minus where the tab started) that eases
    // to zero on the same 300 ms ease-out cubic curve as the tabs, so it glides straight to the end.
    var DUR = 300, cur = null, lastOn = null, anim = 0, from = null, start = null, t0 = 0;
    var still = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    function boxOf(el) { return { x: el.offsetLeft, w: el.offsetWidth }; }
    function paint(r) {
      cur = r;
      p.style.width = r.w + 'px';
      p.style.transform = 'translateX(' + r.x + 'px)';
    }
    function step() {
      // Time each frame with performance.now(): the rAF timestamp is the frame start and can sit on a
      // different tick than t0, which made the first frame read as finished.
      var k = Math.max(0, Math.min(1, (performance.now() - t0) / DUR)), left = Math.pow(1 - k, 3), live = boxOf(lastOn);
      paint({ x: live.x + (from.x - start.x) * left, w: live.w + (from.w - start.w) * left });
      anim = k < 1 ? requestAnimationFrame(step) : 0;
    }
    function place() {
      var on = bar.querySelector('.tab.on');
      if (!on) return;
      p.style.backgroundColor = on.getAttribute('data-color') || TAB_COLOR[on.getAttribute('data-tab')] || '#4cc479';
      var moved = lastOn && on !== lastOn;
      lastOn = on;
      if (moved && cur && !still.matches) {
        if (anim) cancelAnimationFrame(anim);
        from = cur; start = boxOf(on); t0 = performance.now();
        anim = requestAnimationFrame(step);
      } else if (!anim) {
        paint(boxOf(on));
      }
    }
    place();
    requestAnimationFrame(function () { p.classList.remove('no-anim'); });
    new MutationObserver(place).observe(bar, { attributes: true, childList: true, subtree: true, attributeFilter: ['class', 'data-color', 'hidden'] });
    // Settle on the exact box once the tab width transition ends, in case it ran a frame behind.
    bar.addEventListener('transitionend', function (e) { if (!anim && lastOn && e.propertyName === 'flex-grow') paint(boxOf(lastOn)); });
    // A tab switch can toggle the scrollbar and fire resize mid-slide; a running slide already reads
    // the live tab box every frame, so only snap when idle.
    window.addEventListener('resize', function () { if (!anim && lastOn) paint(boxOf(lastOn)); });
  }

  var INVERT = true;

  root.TabIcons = { icons: TAB_ICONS, colors: TAB_COLOR, svg: svg, mount: mount };
  if (typeof document !== 'undefined' && document.getElementById('tabs')) {
    mount(); pill();
    document.getElementById('tabs').classList.toggle('ti-invert', INVERT);
  }
}(typeof window !== 'undefined' ? window : this));
