/*
 * Tab Artboard (Tạo artboard): chọn khổ, tìm kiếm, lọc theo chip, thiết lập rồi tạo artboard trong Illustrator.
 * Dữ liệu mẫu và cách xếp nằm ở artboard-layout.js; phần tạo thật ở jsx/artboard-create.jsx (qua Bridge.createArtboards).
 */
(function () {
  'use strict';

  var CUSTOM_ID = 'custom';
  var DEFAULT_NAME = 'SCCTLM_Social';
  var ICON_BOX = { w: 54, h: 40 };
  var STATUS_MS = 3000;
  var STARS_KEY = 'scctlmIlusArtboardFavorites';
  var STAR_PATH = 'M8 1.8l1.9 4 4.3.5-3.2 3 .9 4.3L8 11.4l-3.9 2.2.9-4.3-3.2-3 4.3-.5z';

  var data = window.scctlmIlusArtboard;
  var state = { selected: ['square'], starred: loadStars(), filter: 'all', query: '', mode: 'new', customW: 1080, customH: 1080, nameEdited: false, busy: false };
  var el = {};

  function loadStars() {
    try {
      var list = JSON.parse(window.localStorage.getItem(STARS_KEY));
      return Array.isArray(list) ? list.filter(function (id) { return typeof id === 'string'; }) : [];
    } catch (e) { return []; }
  }

  function saveStars() {
    try { window.localStorage.setItem(STARS_KEY, JSON.stringify(state.starred)); } catch (e) { /* ignore storage quota */ }
  }

  function pinnedIds() {
    return data.SECTIONS[0].cards.map(function (template) { return template.id; });
  }

  function toggleStar(id) {
    var at = state.starred.indexOf(id);
    if (at === -1) state.starred.push(id); else state.starred.splice(at, 1);
    saveStars();
    renderSections();
  }

  function plain(text) {
    return String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  }

  function customTemplate() {
    var ok = data.isSize(state.customW) && data.isSize(state.customH);
    return ok ? { id: CUSTOM_ID, name: 'Tùy chỉnh', rows: [[{ w: state.customW, h: state.customH }]] } : null;
  }

  function chosenTemplates() {
    var chosen = data.pick(state.selected);
    var custom = state.selected.indexOf(CUSTOM_ID) !== -1 ? customTemplate() : null;
    return custom ? chosen.concat([custom]) : chosen;
  }

  function sizeLabel(template) {
    var count = data.countBoards(template), size = data.extentOf(template);
    if (template.boards) return count > 1 ? count + ' ảnh · ' + size.w + ' × ' + size.h : size.w + ' × ' + size.h;
    return count > 1 ? count + ' artboard' : size.w + ' × ' + size.h;
  }

  var NAMED = [[1, 1, '1:1'], [4, 5, '4:5'], [5, 4, '5:4'], [9, 16, '9:16'], [16, 9, '16:9'], [2, 3, '2:3'], [3, 2, '3:2'],
    [3, 4, '3:4'], [4, 3, '4:3'], [1, Math.SQRT2, 'A dọc'], [Math.SQRT2, 1, 'A ngang'], [1.91, 1, '1,91:1']];
  function ratioLabel(w, h) {
    function gcd(a, b) { return b ? gcd(b, a % b) : a; }
    for (var i = 0; i < NAMED.length; i++) if (Math.abs((w / h) / (NAMED[i][0] / NAMED[i][1]) - 1) < 0.006) return NAMED[i][2];
    var g = gcd(w, h), a = w / g, b = h / g;
    if (a <= 21 && b <= 21) return a + ':' + b;
    return w >= h ? (Math.round(w / h * 100) / 100).toString().replace('.', ',') + ':1' : '1:' + (Math.round(h / w * 100) / 100).toString().replace('.', ',');
  }

  function groupScale(cards) {
    var mw = 0, mh = 0;
    cards.forEach(function (t) {
      if (t.id === CUSTOM_ID) return;
      var boards = data.layout([t], 100);
      boards.forEach(function (b) { mw = Math.max(mw, b.x + b.w); mh = Math.max(mh, b.y + b.h); });
    });
    return mw && mh ? Math.min(ICON_BOX.w / mw, ICON_BOX.h / mh) : 0;
  }

  function shapeIcon(template, fixedScale) {
    var boards = data.layout([template], 100), width = 0, height = 0;
    boards.forEach(function (b) { width = Math.max(width, b.x + b.w); height = Math.max(height, b.y + b.h); });
    var scale = fixedScale || Math.min(ICON_BOX.w / width, ICON_BOX.h / height);
    var icon = document.createElement('span');
    icon.className = 'ab-shape';
    boards.forEach(function (b) {
      var rect = document.createElement('i');
      rect.style.cssText = 'left:' + Math.round(b.x * scale) + 'px;top:' + Math.round(b.y * scale) + 'px;width:' +
        Math.max(2, Math.round(b.w * scale)) + 'px;height:' + Math.max(2, Math.round(b.h * scale)) + 'px';
      if (b.extra) rect.className = 'is-extra';
      icon.appendChild(rect);
    });
    icon.style.width = Math.round(width * scale) + 'px';
    icon.style.height = Math.round(height * scale) + 'px';
    return icon;
  }

  function cardLines(template, isCustom) {
    if (isCustom) return ['Nhập kích thước'];
    if (!template.boards) return [sizeLabel(template)];
    var size = data.extentOf(template), extras = template.boards.filter(function (b) { return b.extra; }).length;
    var lines = [size.w + ' × ' + size.h + ' px'];
    if (extras) lines.unshift(template.boards.length - extras + ' ô đầu + ' + extras + ' bổ sung');
    else if (template.boards.length > 1) lines.unshift(template.boards.length + ' ảnh');
    return lines;
  }

  function starFor(template) {
    var on = state.starred.indexOf(template.id) !== -1;
    var star = document.createElement('span');
    star.className = 'ab-fav' + (on ? ' is-on' : '');
    star.setAttribute('role', 'button');
    star.tabIndex = 0;
    star.setAttribute('aria-pressed', on ? 'true' : 'false');
    star.setAttribute('aria-label', (on ? 'Bỏ khỏi Hay dùng: ' : 'Thêm vào Hay dùng: ') + template.name);
    star.title = on ? 'Bỏ khỏi Hay dùng' : 'Thêm vào Hay dùng';
    star.innerHTML = '<svg aria-hidden="true" class="lu" viewBox="0 0 24 24" stroke="currentColor" data-lucide="star"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z" /></svg>';
    return star;
  }

  function cardFor(template, scale) {
    var card = document.createElement('button');
    card.type = 'button';
    var isCustom = template.id === CUSTOM_ID;
    card.className = 'ab-card' + (isCustom ? ' is-custom' : '');
    card.setAttribute('data-id', template.id);
    card.title = template.name + ' · Shift/Ctrl + bấm: chọn nhiều';
    var frame = document.createElement('span');
    frame.className = 'ab-card-art';
    if (isCustom) { frame.className += ' is-dashed'; frame.textContent = '+'; } else frame.appendChild(shapeIcon(template, scale));
    if (!isCustom && data.countBoards(template) === 1) {
      var ext = data.extentOf(template), tag = document.createElement('span');
      tag.className = 'ab-ratio';
      tag.textContent = ratioLabel(ext.w, ext.h);
      frame.appendChild(tag);
    }
    var name = document.createElement('strong');
    if (template.code) {
      var code = document.createElement('span');
      code.className = 'ab-code';
      code.textContent = template.code;
      name.appendChild(code);
      name.appendChild(document.createTextNode(' ' + template.name));
      card.title = template.code + ' · ' + template.name + ' · ' + sizeLabel(template);
    } else name.textContent = template.name;
    if (!isCustom && pinnedIds().indexOf(template.id) === -1) card.appendChild(starFor(template));
    card.appendChild(frame);
    card.appendChild(name);
    cardLines(template, isCustom).forEach(function (line) {
      var size = document.createElement('em');
      size.textContent = line;
      card.appendChild(size);
    });
    return card;
  }

  function matches(template) {
    if (!state.query) return true;
    var size = data.extentOf(template);
    var haystack = plain((template.code || '') + ' ' + template.name + ' ' + size.w + 'x' + size.h + ' ' + data.countBoards(template) + ' anh');
    return haystack.indexOf(plain(state.query)) !== -1;
  }

  function visibleSections() {
    var customCard = { id: CUSTOM_ID, name: 'Tùy chỉnh', rows: [[{ w: 1, h: 1 }]] };
    var list = [];
    data.SECTIONS.forEach(function (section) {
      var show = state.filter === 'all' ? true : section.tags.indexOf(state.filter) !== -1;
      if (!show) return;
      var cards = section.cards.slice();
      if (section.id === 'favorites') {
        data.pick(state.starred).forEach(function (template) {
          if (pinnedIds().indexOf(template.id) === -1) cards.push(template);
        });
      }
      list.push({ id: section.id, title: section.title, cards: cards });
    });
    if (state.filter === 'all' || state.filter === 'custom') list.push({ id: 'custom', title: 'Tùy chỉnh', cards: [customCard] });
    return list;
  }

  function sectionNode(section, cards) {
    var group = document.createElement('div');
    group.className = 'ab-group';
    var title = document.createElement('div');
    title.className = 'ab-section-title';
    title.setAttribute('role', 'button');
    title.tabIndex = 0;
    var collapsed = section.id !== 'favorites' && state.filter === 'all' && !state.query;
    group.classList.toggle('is-collapsed', collapsed);
    title.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    title.innerHTML = '<svg class="ab-chevron lu" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" data-lucide="chevron-down"><path d="m6 9 6 6 6-6" /></svg>' +
      (section.id === 'favorites' ? '<svg class="ab-star lu" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" data-lucide="star"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z" /></svg>' : '');
    title.appendChild(document.createTextNode(section.title));
    var grid = document.createElement('div');
    grid.className = 'ab-grid ab-cols-' + (section.id === 'favorites' && !cards.some(function (template) { return template.code; }) ? 3 : 2);
    var scale = groupScale(cards);
    cards.forEach(function (template) { grid.appendChild(cardFor(template, scale)); });
    group.appendChild(title);
    group.appendChild(grid);
    return group;
  }

  function renderSections() {
    el.sections.textContent = '';
    var any = false;
    visibleSections().forEach(function (section) {
      var cards = section.cards.filter(matches);
      if (!cards.length) return;
      any = true;
      el.sections.appendChild(sectionNode(section, cards));
    });
    el.empty.hidden = any;
    refreshSelection();
  }

  function refreshSelection() {
    Array.prototype.forEach.call(el.sections.querySelectorAll('.ab-card'), function (card) {
      var on = state.selected.indexOf(card.getAttribute('data-id')) !== -1;
      card.classList.toggle('is-selected', on);
      card.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var customOn = state.selected.indexOf(CUSTOM_ID) !== -1;
    el.customGroup.hidden = !customOn;
    var chosen = chosenTemplates();
    var boards = chosen.reduce(function (sum, template) { return sum + data.countBoards(template); }, 0);
    var tooMany = boards > data.MAX_BOARDS;
    el.summary.textContent = tooMany ? 'Tối đa ' + data.MAX_BOARDS + ' artboard mỗi lần (đang chọn ' + boards + ')' :
      chosen.length ? 'Đã chọn ' + chosen.length + ' mẫu · ' + boards + ' artboard' : 'Chưa chọn mẫu nào';
    el.create.textContent = boards ? 'Tạo ' + boards + ' artboard' : 'Tạo artboard';
    el.create.disabled = state.busy || !boards || tooMany || (typeof Bridge !== 'undefined' && !Bridge.available);
    el.summaryIcon.classList.toggle('is-empty', !boards || tooMany);
    if (!state.nameEdited) el.name.value = chosen.length === 1 && chosen[0].code ? 'MHK_FB_' + chosen[0].code : DEFAULT_NAME;
    drawPlan(chosen, tooMany);
    drawCustomBox();
  }

  function drawPlan(chosen, tooMany) {
    if (!el.plan) return;
    var NS = 'http://www.w3.org/2000/svg';
    el.plan.textContent = '';
    if (!chosen.length || tooMany) { el.plan.hidden = true; return; }
    var gap = readNumber(el.gap, 40, 0, data.MAX_GAP);
    var boards = data.layout(chosen, gap), W = 0, H = 0;
    boards.forEach(function (b) { W = Math.max(W, b.x + b.w); H = Math.max(H, b.y + b.h); });
    if (!W || !H) { el.plan.hidden = true; return; }
    el.plan.hidden = false;
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', [-W * 0.02, -H * 0.04, W * 1.04, H * 1.08].join(' '));
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    var sw = Math.max(W, H) / 160;
    boards.forEach(function (b) {
      var r = document.createElementNS(NS, 'rect');
      r.setAttribute('x', b.x); r.setAttribute('y', b.y); r.setAttribute('width', b.w); r.setAttribute('height', b.h);
      r.setAttribute('rx', sw); r.setAttribute('stroke-width', sw);
      r.setAttribute('class', b.extra ? 'is-extra' : '');
      var tip = document.createElementNS(NS, 'title'); tip.textContent = (b.name || '') + ' · ' + b.w + ' × ' + b.h; r.appendChild(tip);
      svg.appendChild(r);
    });
    el.plan.appendChild(svg);
    el.plan.title = boards.length + ' artboard · khoảng cách ' + gap + ' px · rộng tổng ' + Math.round(W) + ' px';
  }

  function toggle(id, add) {
    if (add) {
      var at = state.selected.indexOf(id);
      if (at === -1) state.selected.push(id); else state.selected.splice(at, 1);
    } else state.selected = state.selected.length === 1 && state.selected[0] === id ? [] : [id];
    refreshSelection();
  }

  var SNAPS = NAMED;
  var drag = null;

  function setCustom(w, h) {
    w = Math.max(1, Math.min(data.MAX_SIZE, Math.round(w)));
    h = Math.max(1, Math.min(data.MAX_SIZE, Math.round(h)));
    state.customW = w; state.customH = h;
    el.customW.value = w; el.customH.value = h;
    if (state.selected.indexOf(CUSTOM_ID) === -1) state.selected = [CUSTOM_ID];
    refreshSelection();
  }

  function drawCustomBox() {
    if (!el.drag || el.customGroup.hidden) return;
    var box = el.drag, bw = box.clientWidth || 200, bh = box.clientHeight || 110, pad = 8;
    var w = data.isSize(state.customW) ? state.customW : 1080, h = data.isSize(state.customH) ? state.customH : 1080;
    var ref = drag ? drag.ref : Math.max(w, h) * 1.25;
    var k = Math.min((bw - 2 * pad) / ref, (bh - 2 * pad) / ref);
    var rw = Math.max(4, w * k), rh = Math.max(4, h * k);
    el.dragRect.style.width = rw + 'px'; el.dragRect.style.height = rh + 'px';
    el.dragRect.style.left = pad + 'px'; el.dragRect.style.top = pad + 'px';
    el.dragLabel.textContent = w + ' × ' + h + ' · ' + ratioLabel(w, h);
    el.dragBox = { k: k, pad: pad };
    Array.prototype.forEach.call(el.ratioChips, function (c) {
      var p = c.getAttribute('data-r').split(':'), on = Math.abs(w / h - p[0] / p[1]) < 0.004;
      c.classList.toggle('is-active', on);
    });
  }

  function snapRatio(w, h) {
    var r = w / h, best = null;
    SNAPS.forEach(function (s) { var d = Math.abs(r / (s[0] / s[1]) - 1); if (d < 0.035 && (!best || d < best.d)) best = { d: d, r: s[0] / s[1] }; });
    return best ? best.r : 0;
  }

  function dragMove(event) {
    if (!drag) return;
    var rect = el.drag.getBoundingClientRect(), k = drag.k, pad = el.dragBox.pad;
    var w = Math.max(10, (event.clientX - rect.left - pad) / k), h = Math.max(10, (event.clientY - rect.top - pad) / k);
    var step = event.shiftKey ? 1 : 10, ratio = el.lock.checked ? drag.ratio : (event.altKey ? 0 : snapRatio(w, h));
    w = Math.round(w / step) * step;

    setCustom(w, ratio ? w / ratio : Math.round(h / step) * step);
  }

  function initCustomBox(root) {
    el.drag = root.querySelector('.ab-drag');
    if (!el.drag) return;
    el.dragRect = root.querySelector('.ab-drag-rect');
    el.dragLabel = root.querySelector('.ab-drag-label');
    el.ratioChips = root.querySelectorAll('.ab-ratio-chip');
    el.lock = root.querySelector('.ab-lock-in');
    el.dragRect.addEventListener('pointerdown', function (event) {
      if (event.target.className.indexOf('ab-drag-handle') === -1 && event.target !== el.dragRect) return;
      event.preventDefault();
      el.dragRect.setPointerCapture(event.pointerId);
      drag = { k: el.dragBox.k, ref: Math.max(state.customW, state.customH) * 1.25, ratio: state.customW / state.customH };
      el.drag.classList.add('is-dragging');
    });
    el.dragRect.addEventListener('pointermove', dragMove);
    function end() { if (!drag) return; drag = null; el.drag.classList.remove('is-dragging'); drawCustomBox(); }
    el.dragRect.addEventListener('pointerup', end);
    el.dragRect.addEventListener('pointercancel', end);
    root.querySelector('.ab-ratios').addEventListener('click', function (event) {
      var c = event.target.closest ? event.target.closest('.ab-ratio-chip') : null;
      if (!c) return;
      var p = c.getAttribute('data-r').split(':').map(Number), base = Math.max(state.customW, state.customH) || 1080;

      if (p[0] >= p[1]) setCustom(base, base * p[1] / p[0]); else setCustom(base * p[0] / p[1], base);
    });
    root.querySelector('.ab-swap').addEventListener('click', function () { setCustom(state.customH, state.customW); });
    var fit = root.querySelector('.ab-fit-sel');
    fit.addEventListener('click', function () {
      var host = typeof Bridge !== 'undefined' && Bridge.available && Bridge.selectionSize ? Bridge.selectionSize() : null;
      if (!host) { setStatus('Lấy khổ vùng chọn chỉ chạy trong Illustrator.'); return; }
      fit.disabled = true;
      host.then(function (res) {
        if (!res || !res.ok) {
          setStatus(res && res.error === 'nosel' ? 'Chưa chọn hình nào trên artboard.' : res && res.error === 'nodoc' ? 'Chưa mở tài liệu nào.' : 'Không đọc được vùng chọn.');
          return;
        }
        setStatus('');
        setCustom(res.w, res.h);
      }, function (err) { setStatus((err && err.message) || String(err)); }).then(function () { fit.disabled = false; });
    });
    window.addEventListener('resize', drawCustomBox);
  }

  function readNumber(input, fallback, min, max) {
    var value = parseInt(input.value, 10);
    return isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
  }

  function setStatus(text) {
    var box = document.getElementById('status');
    if (box) box.textContent = text || '';
  }

  function setBusy(on) {
    state.busy = on;
    if (window.PanelReload) PanelReload.setBusy('artboardCreate', on);
    refreshSelection();
  }

  function create() {
    var templates = chosenTemplates();
    if (!templates.length || state.busy) return;
    if (typeof Bridge === 'undefined' || !Bridge.available) {
      setStatus('Không có kết nối CEP (hãy mở panel trong Illustrator).');
      return;
    }
    var gap = readNumber(el.gap, 40, 0, data.MAX_GAP);
    el.gap.value = gap;
    var spec = {
      mode: state.mode,
      name: (el.name.value.trim() || DEFAULT_NAME).slice(0, data.NAME_MAX).replace(/[\x00-\x1f]/g, ' '),
      gap: gap,
      background: el.background.value,
      guides: el.guides.checked,
      boards: data.layout(templates, gap, { prefix: templates.length > 1 || state.mode === 'current' })
    };
    setBusy(true);
    Bridge.createArtboards(spec).then(function (res) {
      if (!res || !res.ok) {
        setStatus((res && res.error) || 'Không tạo được artboard.');
        return;
      }
      var msg = '✓ Đã tạo ' + (res.count || spec.boards.length) + ' artboard';
      document.dispatchEvent(new CustomEvent('refresh-artboards', { detail: { message: msg } }));
      setTimeout(function () {
        var box = document.getElementById('status');
        if (box && box.textContent === msg) box.textContent = '';
      }, STATUS_MS);
    }, function (err) {
      setStatus((err && err.message) || String(err));
    }).then(function () {
      setBusy(false);
    });
  }

  function setMode(mode) {
    state.mode = mode;
    Array.prototype.forEach.call(el.modes, function (button) {
      var on = button.getAttribute('data-mode') === mode;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    el.name.disabled = mode === 'current';
  }

  function toggleGroup(titleEl) {
    var group = titleEl.parentNode;
    if (!group) return;
    var collapsed = group.classList.toggle('is-collapsed');
    titleEl.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  }

  function init() {
    var root = document.querySelector('.artboard');
    if (!root || !data) return;
    ['sections', 'empty', 'customGroup', 'summary', 'summaryIcon', 'create', 'name', 'gap', 'background', 'guides', 'search'].forEach(function (key) {
      el[key] = root.querySelector('.ab-' + key.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); }));
    });
    el.modes = root.querySelectorAll('.ab-mode');
    el.plan = root.querySelector('.ab-plan');
    var customW = root.querySelector('.ab-custom-w'), customH = root.querySelector('.ab-custom-h');
    el.customW = customW; el.customH = customH;
    initCustomBox(root);
    el.gap.addEventListener('input', function () { refreshSelection(); });

    root.querySelector('.ab-chips').addEventListener('click', function (event) {
      var chip = event.target.closest ? event.target.closest('.ab-chip') : null;
      if (!chip) return;
      state.filter = chip.getAttribute('data-filter');
      Array.prototype.forEach.call(root.querySelectorAll('.ab-chip'), function (item) { item.classList.toggle('is-active', item === chip); });
      renderSections();
    });
    el.search.addEventListener('input', function () { state.query = el.search.value.trim(); renderSections(); });

    root.addEventListener('click', function (event) {
      var title = event.target.closest ? event.target.closest('.ab-section-title') : null;
      if (title) { toggleGroup(title); return; }
    });
    root.addEventListener('keydown', function (event) {
      if (event.code !== 'Enter' && event.code !== 'Space') return;
      var title = event.target.closest ? event.target.closest('.ab-section-title') : null;
      if (title) { event.preventDefault(); toggleGroup(title); }
    });

    el.sections.addEventListener('click', function (event) {
      var star = event.target.closest ? event.target.closest('.ab-fav') : null;
      if (star) {
        event.stopPropagation();
        toggleStar(star.parentNode.getAttribute('data-id'));
        return;
      }
      var card = event.target.closest ? event.target.closest('.ab-card') : null;
      if (card) toggle(card.getAttribute('data-id'), event.shiftKey || event.ctrlKey || event.metaKey);
    });
    el.sections.addEventListener('keydown', function (event) {
      if (event.code !== 'Enter' && event.code !== 'Space') return;
      var star = event.target.closest ? event.target.closest('.ab-fav') : null;
      if (!star) return;
      event.preventDefault();
      event.stopPropagation();
      toggleStar(star.parentNode.getAttribute('data-id'));
    });

    [[customW, 'customW'], [customH, 'customH']].forEach(function (pair) {
      pair[0].addEventListener('input', function () { state[pair[1]] = parseInt(pair[0].value, 10); refreshSelection(); });
      pair[0].addEventListener('change', function () {
        state[pair[1]] = readNumber(pair[0], 1080, 1, data.MAX_SIZE);
        pair[0].value = state[pair[1]];
        refreshSelection();
      });
    });
    Array.prototype.forEach.call(el.modes, function (button) {
      button.addEventListener('click', function () { setMode(button.getAttribute('data-mode')); });
    });
    el.name.addEventListener('input', function () { state.nameEdited = true; });
    el.create.addEventListener('click', create);
    setMode('new');
    renderSections();
  }

  init();
}());
