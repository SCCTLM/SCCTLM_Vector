

(function (global) {
  'use strict';
  var doc = document, data = global.scctlmIlusArtboard, card = doc.getElementById('ab2-card');
  if (!card || !data) return;
  var NS = 'http://www.w3.org/2000/svg';
  var KEY = 'scctlm.ab2.v1';
  function $(id) { return doc.getElementById(id); }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function single(id, name, w, h) { return { id: id, name: name, rows: [[{ w: w, h: h }]] }; }
  function sectionCards(id) { var s = data.SECTIONS.filter(function (x) { return x.id === id; })[0]; return s ? s.cards : []; }
  var ALBUMS = global.scctlmIlusArtboardAlbums || [];

  var CATS = {
    fav: sectionCards('favorites'),
    ig: [single('ig-square', 'Vuông', 1080, 1080), single('ig-portrait', 'Dọc 4:5', 1080, 1350),
      single('ig-story', 'Story / Reels', 1080, 1920), single('ig-land', 'Ngang', 1080, 566)],
    fb: [single('fb-post', 'Bài vuông', 1200, 1200), single('fb-portrait', 'Bài dọc 4:5', 1080, 1350),
      single('fb-cover', 'Ảnh bìa', 1640, 624), single('fb-event', 'Ảnh sự kiện', 1920, 1005),
      single('fb-link', 'Ảnh link', 1200, 630), single('fb-story', 'Story', 1080, 1920)],
    tt: [single('tt-video', 'Video', 1080, 1920), single('tt-cover', 'Ảnh bìa 3:4', 1080, 1440),
      single('tt-square', 'Vuông', 1080, 1080), single('tt-avatar', 'Avatar', 200, 200)],
    yt: sectionCards('youtube').concat([single('yt-video', 'Video 16:9', 1920, 1080), single('yt-4k', 'Video 4K', 3840, 2160),
      single('yt-post', 'Bài cộng đồng', 1080, 1080)]),
    print: [single('pr-a3', 'A3', 842, 1191), single('pr-a4', 'A4', 595, 842), single('pr-a5', 'A5', 420, 595),
      single('pr-a6', 'A6', 298, 420), single('pr-letter', 'Letter', 612, 792), single('pr-card', 'Danh thiếp 90×55', 255, 156),
      single('pr-poster', 'Poster 50×70', 1417, 1984), single('pr-sticker', 'Sticker 5×5', 142, 142)],
    screen: [single('sc-fhd', 'Full HD', 1920, 1080), single('sc-qhd', 'QHD', 2560, 1440), single('sc-web', 'Web 1440', 1440, 1024),
      single('sc-mac', 'MacBook', 1440, 900), single('sc-iphone', 'iPhone', 393, 852), single('sc-ipad', 'iPad', 820, 1180)]
  };
  var ALL = {};
  Object.keys(CATS).forEach(function (k) { CATS[k].forEach(function (t) { ALL[t.id] = t; }); });
  ALBUMS.forEach(function (g) { g.cards.forEach(function (t) { ALL[t.id] = t; }); });
  data.SECTIONS.forEach(function (s) { s.cards.forEach(function (t) { if (!ALL[t.id]) ALL[t.id] = t; }); });

  var state = { tab: 'preset', cat: 'fav', ag: 0, selected: ['square'], stars: [], n: 1, gap: 40, bg: 'white', guides: false,
    docMode: 'new', name: 'SCCTLM_Social', cw: 1080, ch: 1080, lock: false, flip: false, q: '' };
  try {
    var s0 = JSON.parse(global.localStorage.getItem(KEY) || 'null');
    if (s0) Object.keys(state).forEach(function (k) { if (s0[k] !== undefined && k !== 'q') state[k] = s0[k]; });
  } catch (e) {   }
  state.selected = state.selected.filter(function (id) { return ALL[id]; });
  if (!state.selected.length) state.selected = ['square'];
  function save() { try { global.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {   } }

  function catList() {
    if (state.q) {
      var q = plain(state.q).replace(/\s*[x×]\s*/g, 'x');
      return Object.keys(ALL).map(function (id) { return ALL[id]; }).filter(function (t) {
        var e = data.extentOf(t);
        return plain((t.code || '') + ' ' + t.name + ' ' + e.w + 'x' + e.h).indexOf(q) !== -1;
      }).slice(0, 12);
    }
    if (state.cat === 'album') return (ALBUMS[state.ag] || ALBUMS[0] || { cards: [] }).cards;
    if (state.cat === 'fav') {
      var list = CATS.fav.slice();
      state.stars.forEach(function (id) { if (ALL[id] && list.indexOf(ALL[id]) === -1) list.push(ALL[id]); });
      return list;
    }
    return CATS[state.cat] || [];
  }
  function plain(t) { return String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd'); }

  function flipT(t) {
    if (!state.flip || !t.rows || data.countBoards(t) !== 1) return t;
    var b = t.rows[0][0];
    return { id: t.id, name: t.name, rows: [[{ w: b.h, h: b.w }]] };
  }
  function expand(t, n) {
    if (n <= 1) return [t];
    if (t.rows && data.countBoards(t) === 1) {
      var b = t.rows[0][0], rows = [], perRow = Math.min(5, Math.ceil(Math.sqrt(n * (b.h / b.w))) || 1);
      perRow = Math.max(1, Math.min(n, perRow));
      for (var i = 0; i < n; i += perRow) {
        var row = []; for (var j = i; j < Math.min(n, i + perRow); j++) row.push({ w: b.w, h: b.h }); rows.push(row);
      }
      return [{ id: t.id, name: t.name, rows: rows }];
    }
    var out = []; for (var k = 0; k < n; k++) out.push(t); return out;
  }
  function customT() {
    var w = Math.round(state.cw), h = Math.round(state.ch);
    if (!data.isSize(w) || !data.isSize(h)) return null;
    return single('custom', 'Tùy chỉnh', w, h);
  }
  function templates() {
    var base = state.tab === 'custom' ? [customT()].filter(Boolean)
      : state.selected.map(function (id) { return ALL[id]; }).filter(Boolean).map(flipT);
    var out = [];
    base.forEach(function (t) { out = out.concat(expand(t, state.n)); });
    return out;
  }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  var NAMED = [[1, 1], [4, 5], [5, 4], [9, 16], [16, 9], [2, 3], [3, 2], [3, 4], [4, 3], [1, Math.SQRT2], [Math.SQRT2, 1], [1.91, 1]];
  function ratio(w, h) {
    for (var i = 0; i < NAMED.length; i++) {
      if (Math.abs(w / h - NAMED[i][0] / NAMED[i][1]) / (w / h) < 0.006) {
        var a = NAMED[i][0], b = NAMED[i][1];
        return a === Math.SQRT2 || b === Math.SQRT2 ? (a > b ? '√2:1' : '1:√2') : a + ':' + b;
      }
    }
    var g = gcd(w, h); return (w / g <= 32 && h / g <= 32) ? (w / g) + ':' + (h / g) : (w / h).toFixed(2).replace('.', ',') + ':1';
  }

  var view = null;
  function drawStage() {
    var stage = $('ab2-stage'), svg = $('ab2-svg');
    var W = stage.clientWidth || 240, H = stage.clientHeight || 210;
    var list = templates(), boards = list.length ? data.layout(list, state.gap) : [];
    var bw = 0, bh = 0;
    boards.forEach(function (b) { bw = Math.max(bw, b.x + b.w); bh = Math.max(bh, b.y + b.h); });
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    var padT = 30, padB = 30, padX = 14;
    var ref = state.tab === 'custom' && drag ? drag.ref : null;
    var k = boards.length ? Math.min((W - 2 * padX) / (ref || bw), (H - padT - padB) / (ref || bh)) : 1;
    var ox = (W - bw * k) / 2, oy = padT + (H - padT - padB - bh * k) / 2;
    if (ref) { ox = padX; oy = padT; }
    view = { k: k, ox: ox, oy: oy };
    var fill = state.bg === 'black' ? '#050505' : state.bg === 'transparent' ? 'url(#ab2-check)' : '#f3f3f3';
    if (state.bg === 'transparent') {
      var defs = el('defs'), pat = el('pattern', { id: 'ab2-check', width: 8, height: 8, patternUnits: 'userSpaceOnUse' });
      pat.appendChild(el('rect', { width: 8, height: 8, fill: '#3a3a3a' }));
      pat.appendChild(el('rect', { width: 4, height: 4, fill: '#4a4a4a' }));
      pat.appendChild(el('rect', { x: 4, y: 4, width: 4, height: 4, fill: '#4a4a4a' }));
      defs.appendChild(pat); svg.appendChild(defs);
    }
    var many = boards.length > 1;
    boards.forEach(function (b, i) {
      var x = ox + b.x * k, y = oy + b.y * k, w = Math.max(1.5, b.w * k), h = Math.max(1.5, b.h * k);
      var r = el('rect', { x: x, y: y, width: w, height: h, fill: fill, 'class': 'ab2-svg-board', 'stroke-width': many ? 1 : 1.5 });
      var tip = el('title'); tip.textContent = b.name + ' · ' + b.w + ' × ' + b.h; r.appendChild(tip);
      svg.appendChild(r);
      if (state.guides && w > 24 && h > 24) {
        var m = Math.min(w, h) * 0.06;
        svg.appendChild(el('rect', { x: x + m, y: y + m, width: w - 2 * m, height: h - 2 * m, fill: 'none', stroke: '#ff4fd8',
          'stroke-width': 0.8, 'stroke-dasharray': '3 2', opacity: 0.8 }));
      }
      if (many && w > 16 && h > 14 && boards.length <= 40) {
        var t = el('text', { x: x + w / 2, y: y + h / 2 + 3.5, 'text-anchor': 'middle', 'class': 'ab2-svg-num' });
        t.textContent = String(i + 1); svg.appendChild(t);
      }
    });

    var cap = $('ab2-cap');
    if (!boards.length) cap.textContent = state.tab === 'custom' ? 'Khổ không hợp lệ (1–16383 px)' : 'Chọn một khổ bên dưới';
    else if (boards.length === 1) cap.innerHTML = '<b>' + ratio(boards[0].w, boards[0].h) + '</b> · ' + boards[0].w + ' × ' + boards[0].h + ' px';
    else cap.innerHTML = '<b>' + boards.length + ' artboard</b> · khối ' + Math.round(bw) + ' × ' + Math.round(bh);
    var cnt = $('ab2-count'), too = boards.length > data.MAX_BOARDS;
    cnt.textContent = too ? 'Tối đa ' + data.MAX_BOARDS : (state.n > 1 ? '× ' + state.n : '');
    cnt.classList.toggle('warn', too);

    var hd = $('ab2-handle');
    hd.hidden = !(state.tab === 'custom' && boards.length >= 1);
    if (!hd.hidden) { hd.style.left = (ox + boards[0].w * k) + 'px'; hd.style.top = (oy + boards[0].h * k) + 'px'; }
    $('ab2-rot').classList.toggle('on', state.flip);
    $('ab2-rot').hidden = state.tab === 'custom';

    var btn = $('ab2-create');
    btn.textContent = boards.length ? 'Tạo ' + boards.length + ' artboard' : 'Tạo artboard';
    btn.disabled = !boards.length || too || busy;
  }
  function el(tag, attrs) {
    var n = doc.createElementNS(NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (a) { n.setAttribute(a, attrs[a]); });
    return n;
  }

  function chip(t) {
    var e = data.extentOf(t), b = doc.createElement('button');
    b.type = 'button'; b.className = 'ab2-chip'; b.setAttribute('data-id', t.id);
    var one = data.countBoards(t) === 1, label = t.code ? t.code + ' · ' + t.name : t.name;
    var sc = 16 / Math.max(e.w, e.h);
    b.innerHTML = '<span class="ab2-shape"><i style="width:' + Math.max(4, Math.round(e.w * sc)) + 'px;height:' +
      Math.max(4, Math.round(e.h * sc)) + 'px"></i></span><span class="ab2-txt"><b></b><small></small></span>';
    b.querySelector('b').textContent = label;
    b.querySelector('small').textContent = one ? e.w + '×' + e.h + ' · ' + ratio(e.w, e.h) : data.countBoards(t) + ' ảnh · ' + e.w + '×' + e.h;
    b.title = label + ' · ' + e.w + ' × ' + e.h + ' px\nShift / Ctrl: chọn thêm · chuột phải: gắn / bỏ sao';
    return b;
  }
  function renderChips() {
    var box = $('ab2-chips'); box.textContent = '';
    var list = catList();
    if (!list.length) { var p = doc.createElement('div'); p.className = 'ab2-empty'; p.textContent = state.q ? 'Không tìm thấy khổ nào.' : 'Chưa có mẫu.'; box.appendChild(p); }
    list.forEach(function (t) { box.appendChild(chip(t)); });
    syncChips();
  }
  function syncChips() {
    each($('ab2-chips').querySelectorAll('.ab2-chip'), function (b) {
      var id = b.getAttribute('data-id');
      b.classList.toggle('on', state.selected.indexOf(id) !== -1);
      b.classList.toggle('star', state.stars.indexOf(id) !== -1);
      b.setAttribute('aria-pressed', state.selected.indexOf(id) !== -1 ? 'true' : 'false');
    });
  }

  function paint(slider) {
    var pct = (Number(slider.value) - Number(slider.min)) / (Number(slider.max) - Number(slider.min)) * 100;
    slider.style.background = 'linear-gradient(to right, var(--commit, #4cc479) 0%, var(--commit, #4cc479) ' + pct +
      '%, var(--control-hover, #555) ' + pct + '%, var(--control-hover, #555) 100%)';
  }
  function sync() {
    each($('ab2-tabs').querySelectorAll('[data-tab2]'), function (b) {
      var on = b.getAttribute('data-tab2') === state.tab; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    $('ab2-preset').hidden = state.tab !== 'preset';
    $('ab2-custom').hidden = state.tab !== 'custom';
    each($('ab2-cats').querySelectorAll('.ab2-cat'), function (b) { b.classList.toggle('on', !state.q && b.getAttribute('data-cat') === state.cat); });
    $('ab2-album-seg').hidden = state.cat !== 'album' || !!state.q;
    each($('ab2-album-seg').querySelectorAll('[data-ag]'), function (b) { b.classList.toggle('on', Number(b.getAttribute('data-ag')) === state.ag); });
    $('ab2-n').value = state.n; $('ab2-n-slider').value = state.n; paint($('ab2-n-slider'));
    $('ab2-gap').value = state.gap; $('ab2-gap-slider').value = Math.min(400, state.gap); paint($('ab2-gap-slider'));
    each($('ab2-bgs').querySelectorAll('.ab2-bg'), function (b) { b.classList.toggle('on', b.getAttribute('data-bg') === state.bg); });
    $('ab2-guides').setAttribute('aria-pressed', state.guides ? 'true' : 'false');
    each($('ab2-doc').querySelectorAll('[data-doc]'), function (b) { b.classList.toggle('on', b.getAttribute('data-doc') === state.docMode); });
    $('ab2-name-row').hidden = state.docMode !== 'new';
    if (doc.activeElement !== $('ab2-name')) $('ab2-name').value = state.name;
    if (doc.activeElement !== $('ab2-w')) $('ab2-w').value = Math.round(state.cw);
    if (doc.activeElement !== $('ab2-h')) $('ab2-h').value = Math.round(state.ch);
    $('ab2-lock').setAttribute('aria-pressed', state.lock ? 'true' : 'false');
    each($('ab2-ratios').querySelectorAll('[data-r]'), function (b) {
      var p = b.getAttribute('data-r').split(':'); b.classList.toggle('on', Math.abs(state.cw / state.ch - p[0] / p[1]) < 0.004);
    });
    drawStage();
  }
  function changed() { save(); sync(); }
  function status(text, tone) { var s = $('ab2-status'); s.textContent = text || ''; s.className = 'ab2-status' + (tone ? ' ' + tone : ''); }

  var drag = null;
  function snap(w, h) {
    var r = w / h, best = null;
    NAMED.forEach(function (p) { var d = Math.abs(r - p[0] / p[1]) / r; if (d < 0.035 && (!best || d < best.d)) best = { d: d, r: p[0] / p[1] }; });
    return best ? best.r : 0;
  }
  $('ab2-handle').addEventListener('mousedown', function (e) {
    e.preventDefault();
    drag = { ref: Math.max(state.cw, state.ch) * 1.25, ratio: state.cw / state.ch };
    $('ab2-stage').classList.add('dragging'); drawStage();
  });
  doc.addEventListener('mousemove', function (e) {
    if (!drag || !view) return;
    var rect = $('ab2-stage').getBoundingClientRect();
    var w = Math.max(10, (e.clientX - rect.left - view.ox) / view.k), h = Math.max(10, (e.clientY - rect.top - view.oy) / view.k);
    var step = e.shiftKey ? 1 : 10, r = state.lock ? drag.ratio : (e.altKey ? 0 : snap(w, h));
    w = Math.min(16383, Math.max(step, Math.round(w / step) * step));
    h = r ? Math.round(w / r) : Math.min(16383, Math.max(step, Math.round(h / step) * step));
    state.cw = w; state.ch = Math.min(16383, Math.max(1, h)); sync();
  });
  doc.addEventListener('mouseup', function () {
    if (!drag) return; drag = null; $('ab2-stage').classList.remove('dragging'); changed();
  });

  var busy = false;
  function create() {
    var list = templates();
    if (!list.length || busy) return;
    var spec = {
      mode: state.docMode,
      name: (String(state.name || '').trim() || 'SCCTLM_Social').slice(0, data.NAME_MAX).replace(/[\x00-\x1f]/g, ' '),
      gap: Math.max(0, Math.min(data.MAX_GAP, Math.round(state.gap))),
      background: state.bg, guides: !!state.guides,
      boards: data.layout(list, Math.round(state.gap), { prefix: list.length > 1 || state.docMode === 'current' })
    };
    if (spec.boards.length > data.MAX_BOARDS) return status('Tối đa ' + data.MAX_BOARDS + ' artboard mỗi lần.', 'warn');
    if (!data.spec.test(spec)) return status('Thông số chưa hợp lệ.', 'warn');
    if (typeof Bridge === 'undefined' || !Bridge.available || !Bridge.createArtboards) {
      return status('Chưa kết nối được Illustrator. Mở panel trong Illustrator rồi thử lại.', 'warn');
    }
    busy = true; drawStage(); status('Đang tạo…');
    Bridge.createArtboards(spec).then(function (res) {
      if (!res || !res.ok) return status((res && res.error) || 'Không tạo được artboard.', 'warn');
      var msg = '✓ Đã tạo ' + (res.count || spec.boards.length) + ' artboard';
      status(msg, 'ok');
      doc.dispatchEvent(new CustomEvent('refresh-artboards', { detail: { message: msg } }));
    }, function (err) { status((err && err.message) || String(err), 'warn'); }).then(function () { busy = false; drawStage(); });
  }

  $('ab2-tabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tab2]'); if (!b) return; state.tab = b.getAttribute('data-tab2'); changed();
  });
  $('ab2-find-btn').onclick = function () {
    var box = $('ab2-find'), open = box.hidden;
    box.hidden = !open; this.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { state.tab = 'preset'; sync(); $('ab2-q').focus(); } else { state.q = ''; $('ab2-q').value = ''; renderChips(); sync(); }
  };
  $('ab2-q').addEventListener('input', function () { state.q = this.value.trim(); renderChips(); sync(); });
  $('ab2-q').addEventListener('keydown', function (e) { if (e.key === 'Escape') { $('ab2-find-btn').click(); e.preventDefault(); } });
  $('ab2-cats').addEventListener('click', function (e) {
    var b = e.target.closest('.ab2-cat'); if (!b) return;
    state.cat = b.getAttribute('data-cat');
    if (state.q) { state.q = ''; $('ab2-q').value = ''; $('ab2-find').hidden = true; $('ab2-find-btn').setAttribute('aria-expanded', 'false'); }
    renderChips(); changed();
  });
  $('ab2-album-seg').addEventListener('click', function (e) {
    var b = e.target.closest('[data-ag]'); if (!b) return; state.ag = Number(b.getAttribute('data-ag')); renderChips(); changed();
  });
  $('ab2-chips').addEventListener('click', function (e) {
    var b = e.target.closest('.ab2-chip'); if (!b) return;
    var id = b.getAttribute('data-id'), at = state.selected.indexOf(id);
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      if (at === -1) state.selected.push(id); else if (state.selected.length > 1) state.selected.splice(at, 1);
    } else state.selected = [id];
    syncChips(); changed();
  });
  $('ab2-chips').addEventListener('contextmenu', function (e) {
    var b = e.target.closest('.ab2-chip'); if (!b) return; e.preventDefault();
    var id = b.getAttribute('data-id'), at = state.stars.indexOf(id);
    if (at === -1) state.stars.push(id); else state.stars.splice(at, 1);
    if (state.cat === 'fav' && !state.q) renderChips(); else syncChips();
    status(at === -1 ? 'Đã gắn sao: hiện trong "Hay dùng".' : 'Đã bỏ sao.'); save();
  });
  $('ab2-rot').onclick = function () { state.flip = !state.flip; changed(); };
  $('ab2-stage').addEventListener('wheel', function (e) {
    e.preventDefault();
    var d = e.deltaY < 0 ? 1 : -1;
    if (e.shiftKey) state.gap = Math.max(0, Math.min(data.MAX_GAP, state.gap + d * 10));
    else state.n = Math.max(1, Math.min(20, state.n + d));
    changed();
  }, { passive: false });
  function bindPair(slider, input, keyName, min, max) {
    $(slider).addEventListener('input', function () { state[keyName] = Number(this.value); changed(); });
    $(input).addEventListener('change', function () {
      var v = Math.round(Number(String(this.value).replace(',', '.'))); if (!isFinite(v)) v = state[keyName];
      state[keyName] = Math.max(min, Math.min(max, v)); changed();
    });
    $(input).addEventListener('input', function () {
      var v = Number(this.value); if (isFinite(v) && v >= min && v <= max) { state[keyName] = Math.round(v); save(); $(slider).value = v; paint($(slider)); drawStage(); }
    });
  }
  bindPair('ab2-n-slider', 'ab2-n', 'n', 1, 20);
  bindPair('ab2-gap-slider', 'ab2-gap', 'gap', 0, data.MAX_GAP);
  $('ab2-bgs').addEventListener('click', function (e) { var b = e.target.closest('.ab2-bg'); if (!b) return; state.bg = b.getAttribute('data-bg'); changed(); });
  $('ab2-guides').onclick = function () { state.guides = !state.guides; changed(); };
  $('ab2-doc').addEventListener('click', function (e) { var b = e.target.closest('[data-doc]'); if (!b) return; state.docMode = b.getAttribute('data-doc'); changed(); });
  $('ab2-name').addEventListener('input', function () { state.name = this.value; save(); });
  function sizeInput(id, keyName, other) {
    $(id).addEventListener('change', function () {
      var v = Math.round(Number(this.value)); if (!isFinite(v) || v < 1) v = state[keyName];
      v = Math.min(16383, v);
      if (state.lock) { var r = state[other] / state[keyName]; state[other] = Math.max(1, Math.min(16383, Math.round(v * r))); }
      state[keyName] = v; changed();
    });
  }
  sizeInput('ab2-w', 'cw', 'ch'); sizeInput('ab2-h', 'ch', 'cw');
  $('ab2-swap').onclick = function () { var t = state.cw; state.cw = state.ch; state.ch = t; changed(); };
  $('ab2-lock').onclick = function () { state.lock = !state.lock; changed(); };
  $('ab2-ratios').addEventListener('click', function (e) {
    var b = e.target.closest('[data-r]'); if (!b) return;
    var p = b.getAttribute('data-r').split(':').map(Number), long = Math.max(state.cw, state.ch) || 1080;
    if (p[0] >= p[1]) { state.cw = long; state.ch = Math.round(long * p[1] / p[0]); } else { state.ch = long; state.cw = Math.round(long * p[0] / p[1]); }
    changed();
  });
  $('ab2-fit').onclick = function () {
    var host = typeof Bridge !== 'undefined' && Bridge.available && Bridge.selectionSize ? Bridge.selectionSize() : null;
    if (!host) return status('Cần mở panel trong Illustrator.', 'warn');
    Promise.resolve(host).then(function (res) {
      if (!res || !res.ok) return status(res && res.error === 'nodoc' ? 'Chưa mở tài liệu nào.' : 'Chưa chọn hình nào trên artboard.', 'warn');
      state.cw = Math.max(1, Math.min(16383, Math.round(res.w))); state.ch = Math.max(1, Math.min(16383, Math.round(res.h)));
      state.tab = 'custom'; changed(); status('Đã lấy khổ vùng chọn: ' + state.cw + ' × ' + state.ch + ' px', 'ok');
    });
  };
  $('ab2-create').onclick = create;
  global.addEventListener('resize', drawStage);
  doc.addEventListener('tab-changed', function () { if (card.offsetParent) drawStage(); });

  renderChips();
  sync();
}(window));
