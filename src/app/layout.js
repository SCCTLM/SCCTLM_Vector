

(function (global) {
  'use strict';
  var doc = document, KEY = 'scctlm.layout.v1', GKEY = 'scctlm.layout.grp.v1';
  var bar = doc.getElementById('tabs');
  if (!bar) return;

  var NAMES = {
    'logo-lab': 'Logo Lab', 'offset-lab': 'Offset Lab', 'align': 'Căn chỉnh', 'type-lab': 'Type Lab', 'super-icon': 'Super Icon',
    'ab-create': 'Tạo artboard', 'layout-grid': 'Lưới bố cục', 'doc': 'Tài liệu', 'pdf': 'Xuất PDF', 'relink': 'Relink',
    'text-swap': 'Text Swap', 'qr': 'QR Code', 'explore': 'Khám phá'
  };
  var COLORS = ['#4cc479', '#d88bf0', '#5cd2ef', '#ee8b78', '#b8ee8a', '#f2c94c', '#9aa8ff', '#e4e4e2'];
  var BASE_COLOR = { daily: '#4cc479', typelab: '#d88bf0', artboard: '#5cd2ef', pdf: '#ee8b78', explore: '#b8ee8a' };

  var A = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  var F = 'fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"';
  function rects(attr) { return [[4, 4], [13, 4], [4, 13], [13, 13]].map(function (p) { return '<rect class="ti-shape" x="' + p[0] + '" y="' + p[1] + '" width="7" height="7" rx="2" ' + attr + '/>'; }).join(''); }
  var ICONS = {
    grid: { o: rects(A), f: rects(F) },
    star: { o: '<path class="ti-shape" d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" ' + A + '/>', f: '<path class="ti-shape" d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" ' + F + '/>' },
    bolt: { o: '<path class="ti-shape" d="M13 3 5 13.5h6L10 21l8-10.5h-6z" ' + A + '/>', f: '<path class="ti-shape" d="M13 3 5 13.5h6L10 21l8-10.5h-6z" ' + F + '/>' },
    heart: { o: '<path class="ti-shape" d="M12 19.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.5c0 5.4-7.5 10-7.5 10z" ' + A + '/>', f: '<path class="ti-shape" d="M12 19.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.5c0 5.4-7.5 10-7.5 10z" ' + F + '/>' },
    layers: { o: '<path class="ti-shape" d="M12 4 3.5 8.5 12 13l8.5-4.5z" ' + A + '/><path class="ti-detail" d="M3.5 12.5 12 17l8.5-4.5M3.5 16 12 20.5l8.5-4.5" ' + A + '/>',
      f: '<path class="ti-shape" d="M12 4 3.5 8.5 12 13l8.5-4.5z" ' + F + '/><path class="ti-detail" d="M3.5 12.5 12 17l8.5-4.5M3.5 16 12 20.5l8.5-4.5" ' + A + '/>' }
  };
  function iconSvg(key) {
    var d = ICONS[key] || ICONS.grid;
    return '<svg class="tab-ic ti" viewBox="0 0 24 24" aria-hidden="true" data-ti="' + (ICONS[key] ? key : 'grid') + '"><g class="ti-o">' + d.o + '</g><g class="ti-f">' + d.f + '</g></svg>';
  }

  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function cardEl(id) { return doc.querySelector('section[data-card="' + id + '"], div[data-card="' + id + '"]'); }
  function allCardIds() { var r = []; each(doc.querySelectorAll('section[data-card], div[data-card]'), function (c) { r.push(c.getAttribute('data-card')); }); return r; }
  function tabBtn(id) { return bar.querySelector('.tab[data-tab="' + id + '"]'); }

  function readDefault() {
    var tabs = [];
    each(bar.querySelectorAll('.tab[data-tab]'), function (b) {
      var id = b.getAttribute('data-tab'), lab = b.querySelector('.tab-label');
      var t = { id: id, label: (lab ? lab.textContent : b.title || id).trim(), color: BASE_COLOR[id] || COLORS[tabs.length % COLORS.length], icon: id, groups: [] };
      var sb = doc.querySelector('.subtabs[data-pane="' + id + '"]');
      if (sb) {
        each(sb.querySelectorAll('button[data-sub]'), function (btn) {
          var g = { sub: btn.getAttribute('data-sub'), label: btn.textContent.trim(), title: btn.title || '', cards: [] };
          each(doc.querySelectorAll(btn.getAttribute('data-show')), function (el) {
            var c = el.getAttribute('data-card'); if (c) g.cards.push(c);
          });
          t.groups.push(g);
        });
      } else {
        var g0 = { sub: 'all', label: 'Tất cả', title: '', cards: [] };
        each(doc.querySelectorAll('section[data-card][data-pane="' + id + '"], div[data-card][data-pane="' + id + '"]'), function (el) { g0.cards.push(el.getAttribute('data-card')); });
        t.groups.push(g0);
      }
      tabs.push(t);
    });

    var seen = {}; tabs.forEach(function (t) { t.groups.forEach(function (g) { g.cards.forEach(function (c) { seen[c] = 1; }); }); });
    allCardIds().forEach(function (c) {
      if (seen[c]) return;
      var pane = cardEl(c).getAttribute('data-pane'), t = null;
      tabs.forEach(function (x) { if (x.id === pane) t = x; });
      (t || tabs[0]).groups[0].cards.push(c);
    });
    return { v: 1, tabs: tabs, hidden: [] };
  }
  var DEF = readDefault();
  var DEF_TITLES = {}; DEF.tabs.forEach(function (t) { t.groups.forEach(function (g) { DEF_TITLES[t.id + '/' + g.sub] = g.title; }); });

  function tabById(L, id) { for (var i = 0; i < L.tabs.length; i++) if (L.tabs[i].id === id) return L.tabs[i]; return null; }
  function locate(L, id) {
    for (var t = 0; t < L.tabs.length; t++) for (var g = 0; g < L.tabs[t].groups.length; g++) {
      var i = L.tabs[t].groups[g].cards.indexOf(id);
      if (i !== -1) return { t: t, g: g, i: i };
    }
    var h = L.hidden.indexOf(id);
    return h !== -1 ? { hidden: h } : null;
  }
  function defPlace(id) { var p = locate(DEF, id); return p && p.t !== undefined ? { tab: DEF.tabs[p.t].id, sub: DEF.tabs[p.t].groups[p.g].sub } : null; }
  function normalize(L) {
    if (!L || L.v !== 1 || !L.tabs || !L.tabs.length) return clone(DEF);
    var known = {}, seen = {}, tabSeen = {};
    allCardIds().forEach(function (c) { known[c] = 1; });
    L.tabs = L.tabs.filter(function (t) { if (!t || !t.id || tabSeen[t.id]) return false; tabSeen[t.id] = 1; return true; });
    if (!L.tabs.length) return clone(DEF);
    L.tabs.forEach(function (t, i) {
      t.label = String(t.label || 'Tab').slice(0, 18);
      if (!t.color) t.color = COLORS[i % COLORS.length];
      if (!t.icon) t.icon = BASE_COLOR[t.id] ? t.id : 'grid';
      if (!t.groups || !t.groups.length) t.groups = [{ sub: 'all', label: 'Tất cả', cards: [] }];
      t.groups.forEach(function (g, gi) {
        if (!g.sub) g.sub = 'g' + gi;
        g.cards = (g.cards || []).filter(function (c) { if (!known[c] || seen[c]) return false; seen[c] = 1; return true; });
      });
    });
    L.hidden = (L.hidden || []).filter(function (c) { if (!known[c] || seen[c]) return false; seen[c] = 1; return true; });

    Object.keys(known).forEach(function (c) {
      if (seen[c]) return;
      var dp = defPlace(c), t = dp ? tabById(L, dp.tab) : null, g = null;
      if (t) t.groups.forEach(function (x) { if (x.sub === dp.sub) g = x; });
      ((g || (t || L.tabs[0]).groups[0]).cards).push(c);
    });
    return L;
  }
  function detach(L, id) {
    var p = locate(L, id); if (!p) return;
    if (p.hidden !== undefined) { L.hidden.splice(p.hidden, 1); return; }
    var tab = L.tabs[p.t]; tab.groups[p.g].cards.splice(p.i, 1);
    if (!tab.groups[p.g].cards.length && tab.groups.length > 1) tab.groups.splice(p.g, 1);
  }

  function place(L, id, ti, gi, idx) {
    var p = locate(L, id), tab = L.tabs[ti]; if (!tab) return false;
    var grp = tab.groups[Math.min(gi, tab.groups.length - 1)];
    if (p && p.t === ti && tab.groups[p.g] === grp && grp.cards.length === 1) return false;
    detach(L, id);
    var g2 = tab.groups.indexOf(grp); if (g2 === -1) return false;
    var arr = tab.groups[g2].cards;
    arr.splice(Math.max(0, Math.min(idx, arr.length)), 0, id);
    return true;
  }
  function hide(L, id) { detach(L, id); L.hidden.push(id); }
  function toDefault(L, id) {
    var dp = defPlace(id); detach(L, id);
    var t = dp ? tabById(L, dp.tab) : null, g = null;
    if (!t && dp) { var d = clone(tabById(DEF, dp.tab)); d.groups = [{ sub: dp.sub, label: 'Tất cả', cards: [] }]; L.tabs.push(d); t = d; }
    t = t || L.tabs[0];
    t.groups.forEach(function (x) { if (dp && x.sub === dp.sub) g = x; });
    (g || t.groups[0]).cards.push(id);
  }
  function addTab(L, label, icon) {
    var used = L.tabs.map(function (t) { return t.color; });
    var c = COLORS.filter(function (x) { return used.indexOf(x) === -1; })[0] || COLORS[L.tabs.length % COLORS.length];
    L.tabs.push({ id: 'u' + Date.now().toString(36), label: label || 'Tab mới', color: c, icon: icon || 'grid', groups: [{ sub: 'all', label: 'Tất cả', cards: [] }] });
    return L.tabs.length - 1;
  }
  function removeTab(L, ti) {
    if (L.tabs.length < 2) return false;
    L.tabs[ti].groups.forEach(function (g) { g.cards.forEach(function (c) { L.hidden.push(c); }); });
    L.tabs.splice(ti, 1);
    return true;
  }
  function addGroup(L, ti, id) {
    var t = L.tabs[ti], n = t.groups.length + 1;
    if (t.groups.length === 1 && t.groups[0].label === 'Tất cả') t.groups[0].label = 'Mục 1';
    detach(L, id); t = L.tabs[ti];
    t.groups.push({ sub: 'g' + Date.now().toString(36), label: 'Mục ' + n, cards: [id] });
    return t.groups.length - 1;
  }

  var L = null;
  try { L = JSON.parse(global.localStorage.getItem(KEY)); } catch (e) { L = null; }
  L = normalize(L);
  var grp = {};
  try { grp = JSON.parse(global.localStorage.getItem(GKEY) || 'null'); } catch (e) { grp = null; }
  if (!grp) {
    grp = {};
    try {
      var old = JSON.parse(global.localStorage.getItem('scctlm.subtabs.v1') || '{}') || {};
      Object.keys(old).forEach(function (tid) { grp[tid] = old[tid]; });
    } catch (e2) {   }
  }
  function save() { try { global.localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) {   } }
  function saveGrp() { try { global.localStorage.setItem(GKEY, JSON.stringify(grp)); } catch (e) {   } }

  var status = doc.getElementById('status');
  function curTab() { return tabById(L, doc.body.dataset.tab) || L.tabs[0]; }
  function activeGi(t) {
    var s = grp[t.id], gi = 0;
    t.groups.forEach(function (g, i) { if (g.sub === s) gi = i; });
    return gi;
  }

  function buildTabs() {
    var keep = {};
    L.tabs.forEach(function (t) {
      keep[t.id] = 1;
      var b = tabBtn(t.id);
      if (!b) {
        b = doc.createElement('button'); b.type = 'button'; b.className = 'tab'; b.setAttribute('data-tab', t.id);
        b.innerHTML = iconSvg(t.icon) + '<span class="tab-label"></span>';
        b.setAttribute('data-custom', '1');
      } else if (b.getAttribute('data-custom')) {
        var ic = b.querySelector('svg.tab-ic');
        if (ic && ic.getAttribute('data-ti') !== t.icon) { var tmp = doc.createElement('span'); tmp.innerHTML = iconSvg(t.icon); b.replaceChild(tmp.firstChild, ic); }
      }
      b.hidden = false;
      b.title = t.label; b.setAttribute('aria-label', t.label);
      var lab = b.querySelector('.tab-label'); if (lab && lab.textContent !== t.label) lab.textContent = t.label;
      b.setAttribute('data-color', t.color); b.style.setProperty('--tc', t.color);
      bar.appendChild(b);
    });
    each(bar.querySelectorAll('.tab[data-tab]'), function (b) {
      if (keep[b.getAttribute('data-tab')]) return;
      if (b.getAttribute('data-custom')) b.parentNode.removeChild(b); else b.hidden = true;
    });
    var add = bar.querySelector('.lay-addtab'); if (add) bar.appendChild(add);
  }

  function buildBars() {
    each(doc.querySelectorAll('.subtabs[data-group]'), function (sb) { sb.parentNode.removeChild(sb); });
    var anchor = bar.nextSibling;
    L.tabs.forEach(function (t) {
      if (t.groups.length < 2) return;
      var sb = doc.createElement('div');
      sb.className = 'subtabs offset-joins-toggle'; sb.setAttribute('data-group', t.id); sb.setAttribute('data-pane', t.id);
      sb.setAttribute('role', 'tablist'); sb.setAttribute('aria-label', 'Mục trong tab ' + t.label);
      var gi = activeGi(t);
      t.groups.forEach(function (g, i) {
        var b = doc.createElement('button');
        b.type = 'button'; b.className = 'lnl-join-btn' + (i === gi ? ' on' : ''); b.setAttribute('data-sub', g.sub);
        b.setAttribute('data-show', g.cards.map(function (c) { return '[data-card="' + c + '"]'; }).join(',') || '#none');
        b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', i === gi ? 'true' : 'false');
        var title = g.title || DEF_TITLES[t.id + '/' + g.sub]; if (title) b.title = title;
        b.textContent = g.label;
        sb.appendChild(b);
      });
      bar.parentNode.insertBefore(sb, anchor);
    });
  }

  function placeCards() {
    if (!status) return;
    function put(id, pane) {
      var el = cardEl(id); if (!el) return;
      if (pane) el.setAttribute('data-pane', pane); else el.removeAttribute('data-pane');
      el.setAttribute('data-lay-name', NAMES[id] || id);
      el.classList.toggle('lay-hidden', !pane);
      status.parentNode.insertBefore(el, status);
    }
    L.tabs.forEach(function (t) { t.groups.forEach(function (g) { g.cards.forEach(function (c) { put(c, t.id); }); }); });
    L.hidden.forEach(function (c) { put(c, null); });
  }

  var lastSig = '';
  function refresh(notify) {
    var cur = doc.body.dataset.tab, t = tabById(L, cur);
    if (!t) return;
    var gi = activeGi(t), on = {};
    t.groups[gi].cards.forEach(function (c) { on[c] = 1; });
    each(doc.querySelectorAll('section[data-card], div[data-card]'), function (el) {
      el.classList.toggle('lay-off', !on[el.getAttribute('data-card')]);
    });
    each(doc.querySelectorAll('.subtabs[data-group]'), function (sb) {
      var mine = sb.getAttribute('data-group') === cur;
      sb.classList.toggle('lay-off', !mine);
      if (mine) each(sb.querySelectorAll('button[data-sub]'), function (b, i) {
        b.classList.toggle('on', i === gi); b.setAttribute('aria-selected', i === gi ? 'true' : 'false');
      });
    });
    if (global.CardHost) global.CardHost.sync();
    var sig = cur + '/' + gi + '/' + t.groups[gi].cards.join(',');
    if (notify && sig !== lastSig) doc.dispatchEvent(new CustomEvent('tab-changed', { detail: cur }));
    lastSig = sig;
  }

  function apply(notify) {
    buildTabs(); buildBars(); placeCards();
    if (!tabById(L, doc.body.dataset.tab)) {
      var b = tabBtn(L.tabs[0].id); if (b) b.click(); else doc.body.dataset.tab = L.tabs[0].id;
    }
    refresh(notify);
    doc.dispatchEvent(new CustomEvent('layout-changed', { detail: clone(L) }));
  }

  doc.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.subtabs[data-group] button[data-sub]') : null;
    if (!b || b.classList.contains('on') || doc.body.classList.contains('lay-dragging')) return;
    grp[b.parentNode.getAttribute('data-group')] = b.getAttribute('data-sub'); saveGrp();
    refresh(true);
  });
  if (global.MutationObserver) new MutationObserver(function () { refresh(false); }).observe(doc.body, { attributes: true, attributeFilter: ['data-tab'] });

  var undo = [];
  function commit(fn) {
    var before = JSON.stringify(L), M = clone(L);
    if (fn(M) === false) return false;
    M = normalize(M);
    if (JSON.stringify(M) === before) return false;
    undo.push(before); if (undo.length > 30) undo.shift();
    L = M; save(); apply(true);
    return true;
  }
  function doUndo() { if (!undo.length) return false; L = normalize(JSON.parse(undo.pop())); save(); apply(true); return true; }
  function setGroup(tabId, gi) { var t = tabById(L, tabId); if (!t || !t.groups[gi]) return; grp[tabId] = t.groups[gi].sub; saveGrp(); refresh(true); }

  global.Layout = {
    get: function () { return clone(L); },
    defaults: function () { return clone(DEF); },
    commit: commit, undo: doUndo, canUndo: function () { return undo.length > 0; },
    reset: function () { return commit(function (M) { var d = clone(DEF); M.tabs = d.tabs; M.hidden = d.hidden; }); },
    isDefault: function () { return JSON.stringify(L) === JSON.stringify(normalize(clone(DEF))); },
    load: function (data) { return commit(function (M) { var n = normalize(clone(data)); M.tabs = n.tabs; M.hidden = n.hidden; }); },
    setGroup: setGroup, activeGroup: function (tabId) { var t = tabById(L, tabId); return t ? activeGi(t) : 0; },
    refresh: refresh, name: function (id) { return NAMES[id] || id; },
    colors: COLORS, icons: Object.keys(ICONS), iconSvg: iconSvg,
    ops: { locate: locate, place: place, hide: hide, toDefault: toDefault, addTab: addTab, removeTab: removeTab, addGroup: addGroup, detach: detach, tabById: tabById }
  };

  apply(false);
}(window));
