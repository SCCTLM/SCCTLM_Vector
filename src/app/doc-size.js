// Artboard size and orientation block. Reads the artboards the shared list reports, shows the size of
// the ticked ones in a single pill input (e.g. "70cm x 30cm") and orientation icon buttons (Portrait,
// Landscape, Square). Writes a new size or orientation through the engine.
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var list = [];

  var UNIT_KEY = 'scctlm.docsize.unit';
  var unit = 'cm';
  try { var u0 = localStorage.getItem(UNIT_KEY); if (u0 === 'm' || u0 === 'cm' || u0 === 'mm') unit = u0; } catch (e) {   }
  var found = [];
  var busy = false;
  var docName = '';
  var docPath = '';

  function status(text) {
    var el = $('status');
    if (el) el.textContent = text;
  }

  function selectedIndexes() {
    var box = $('artboards');
    if (!box) return [];
    return Array.prototype.map.call(box.querySelectorAll('input:checked'), function (i) {
      return Number(i.value);
    });
  }

  function sizeAt(index) {
    for (var i = 0; i < list.length; i++) if (list[i].index === index) return list[i];
    return null;
  }

  function dims(size) { return { width: size.widthPt, height: size.heightPt }; }

  function getScopeSizes() {
    var indexes = selectedIndexes();
    var scope = indexes.length ? indexes : list.map(function (a) { return a.index; });
    var sizes = [];
    var complete = scope.length > 0;
    for (var i = 0; i < scope.length; i++) {
      var size = sizeAt(scope[i]);
      if (!size) complete = false;
      else sizes.push(size);
    }
    return { scope: scope, sizes: sizes, complete: complete };
  }

  // Repaints the input and orientation icons from the reported sizes; never overwrites while user is typing.
  function render() {
    var data = getScopeSizes();
    var sizes = data.sizes;
    var complete = data.complete;
    var uniform = complete && sizes.length > 0;
    for (var k = 1; k < sizes.length; k++) {
      if (!artboardSizesEqual(dims(sizes[0]), dims(sizes[k]))) uniform = false;
    }
    var mixed = complete && !uniform;

    var input = $('doc-size-input');
    var btnPortrait = $('orient-portrait');
    var btnLandscape = $('orient-landscape');
    var btnSquare = $('orient-square');

    if (input) {
      var typing = document.activeElement === input;
      if (!typing) {
        if (uniform) {
          var wStr = artboardFormatSize(sizes[0].widthPt, unit).replace('.', ',');
          var hStr = artboardFormatSize(sizes[0].heightPt, unit).replace('.', ',');
          input.value = wStr + unit + ' x ' + hStr + unit;
        } else {
          input.value = '';
        }
      }
      input.placeholder = mixed ? 'Hỗn hợp' : (!complete ? 'Dán thông số…' : '70cm x 30cm');
    }
    var seg = $('ds-units');
    if (seg) Array.prototype.forEach.call(seg.querySelectorAll('[data-u]'), function (b) {
      var on = b.getAttribute('data-u') === unit;
      b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on));
    });

    if (btnPortrait && btnLandscape && btnSquare) {
      var commonOrient = null;
      if (complete && sizes.length > 0) {
        commonOrient = artboardOrientation(sizes[0].widthPt, sizes[0].heightPt);
        for (var m = 1; m < sizes.length; m++) {
          if (artboardOrientation(sizes[m].widthPt, sizes[m].heightPt) !== commonOrient) {
            commonOrient = null;
            break;
          }
        }
        if (commonOrient === 'portrait' || commonOrient === 'landscape') {
          var longS = Math.max(sizes[0].widthPt, sizes[0].heightPt);
          var shortS = Math.min(sizes[0].widthPt, sizes[0].heightPt);
          if (shortS > 0 && longS / shortS > 1.05) lastRatio = longS / shortS;
        }
      }
      applyOrientClasses(commonOrient);
    }

    syncButtons();
  }

  function syncButtons() {
    var disabled = busy || !Bridge.available || list.length === 0;
    ['orient-portrait', 'orient-landscape', 'orient-square'].forEach(function (id) {
      var btn = $(id);
      if (btn) btn.disabled = disabled;
    });
  }

  function setBusy(on) {
    busy = on;
    if (window.PanelReload) PanelReload.setBusy('docSize', on);
    syncButtons();
  }

  function run(job, verb) {
    var indexes = selectedIndexes();
    if (!indexes.length) indexes = list.map(function (a) { return a.index; });
    if (!indexes.length) { status('Hãy chọn ít nhất một artboard.'); return; }

    job.artboards = indexes;
    job.count = list.length;
    job.docName = docName;
    job.docPath = docPath;
    job.targets = indexes.map(function (index) {
      var row = sizeAt(index);
      return { index: index, name: row ? row.name : '' };
    });
    setBusy(true);
    Bridge.resizeArtboards(job).then(function (res) {
      if (!res.ok) { status(res.error || 'Không đổi được kích thước artboard.'); return; }
      document.dispatchEvent(new CustomEvent('refresh-artboards', {
        detail: { message: verb + indexes.length + ' artboard.' }
      }));
    }, function (e) {
      status(e.message);
    }).then(function () { setBusy(false); });
  }

  function setUnit(u) {
    if (u !== 'm' && u !== 'cm' && u !== 'mm') return;
    unit = u;
    try { localStorage.setItem(UNIT_KEY, u); } catch (e) {   }
    var input = $('doc-size-input');
    if (input && document.activeElement === input) input.blur();
    render();
    showFound();
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function scanText() {
    var input = $('doc-size-input');
    var val = input ? input.value.trim() : '';
    found = val && window.SizePaste ? SizePaste.parse(val, unit) : [];

    var simple = artboardParseCombinedSize(val, unit);
    if (found.length === 1 && simple && document.activeElement !== input) found = [];
    showFound();
  }
  function showFound() {
    var box = $('ds-paste');
    if (!box) return;
    var input = $('doc-size-input');
    if (!found.length) {
      var val = input ? input.value.trim() : '';
      var typing = input && document.activeElement === input;
      box.hidden = !(typing && val.length > 3 && !artboardParseCombinedSize(val, unit));
      box.innerHTML = box.hidden ? '' : '<span class="ds-hint">Chưa thấy kích thước. Ví dụ: 2m4 x 1m2, 60x90cm, rộng 2,5m cao 80cm</span>';
      return;
    }

    if (input && input.value.trim() && window.SizePaste) found = SizePaste.parse(input.value.trim(), unit);
    box.hidden = false;
    box.innerHTML = '<span class="ds-hint">' + (found.length > 1 ? 'Nhận ra ' + found.length + ' kích thước · bấm để áp:' : 'Hiểu là · Enter hoặc bấm để áp:') + '</span>' +
      found.map(function (c, i) {
        var big = SizePaste.tooBig(c);
        return '<button type="button" class="ds-chip' + (big ? ' is-big' : '') + '" data-i="' + i + '" title="Lấy từ: ' + esc(c.text) + '">' + esc(SizePaste.label(c)) + '</button>' +
          (big ? '<button type="button" class="ds-chip ds-scale" data-i="' + i + '" data-scale="10" title="Illustrator chỉ cho artboard tối đa 5,78 m mỗi cạnh. Vẽ nhỏ 10 lần, khi in phóng 1000%">Quá 5,78 m · vẽ 1:10</button>' : '');
      }).join('');
  }
  function applyFound(c, scale) {
    if (!c) return;
    var s = scale || 1;
    var wPt = artboardToPt(c.w / s, c.unit), hPt = artboardToPt(c.h / s, c.unit);
    if (c.unit === 'm' || c.unit === 'cm' || c.unit === 'mm') { unit = c.unit; try { localStorage.setItem(UNIT_KEY, unit); } catch (e) {   } }
    found = []; showFound();
    var input = $('doc-size-input');
    if (input) { skipChange = true; input.value = SizePaste.label(c); input.blur(); skipChange = false; }
    render();
    run({ widthPt: wPt, heightPt: hPt }, s > 1 ? 'Đã đổi (tỉ lệ 1:' + s + ', ' + SizePaste.label(c) + ' thật) ' : 'Đã đổi kích thước ');
  }

  var skipChange = false;
  function applyCustom() {
    var input = $('doc-size-input');
    if (!input || skipChange) return;
    var val = input.value.trim();
    if (!val) return;
    var parsed = artboardParseCombinedSize(val, unit);
    if (!parsed) {

      var list2 = window.SizePaste ? SizePaste.parse(val, unit) : [];
      if (list2.length === 1 && !SizePaste.tooBig(list2[0])) { applyFound(list2[0]); return; }
      if (list2.length) { found = list2; showFound(); status(list2.length > 1 ? 'Có ' + list2.length + ' kích thước, bấm chip để chọn.' : 'Quá khổ Illustrator (5,78 m): bấm "vẽ 1:10" hoặc nhập lại.'); return; }
      status('Chưa thấy kích thước. Ví dụ: 70cm x 30cm, 2m4 x 1m2, rộng 2,5m cao 80cm');
      return;
    }
    if (parsed.unit === 'm' || parsed.unit === 'cm' || parsed.unit === 'mm') unit = parsed.unit;
    var wPt = artboardToPt(parsed.width, parsed.unit);
    var hPt = artboardToPt(parsed.height, parsed.unit);
    if (wPt > SizePaste.MAX_PT || hPt > SizePaste.MAX_PT) { found = SizePaste.parse(val, unit); showFound(); status('Quá khổ Illustrator (5,78 m mỗi cạnh).'); return; }
    found = []; showFound();
    run({ widthPt: wPt, heightPt: hPt }, 'Đã đổi kích thước ');
  }

  var lastRatio = 4 / 3;

  function applyOrientClasses(orient) {
    var map = [['orient-portrait', 'portrait'], ['orient-landscape', 'landscape'], ['orient-square', 'square']];
    for (var i = 0; i < map.length; i++) {
      var btn = $(map[i][0]);
      if (!btn) continue;
      var on = orient === map[i][1];
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    }
  }

  function setOrientation(targetOrient) {
    var data = getScopeSizes();
    var sizes = data.sizes;
    if (!sizes.length) return;
    var allMatch = true;
    var allOpposite = true;
    for (var i = 0; i < sizes.length; i++) {
      var o = artboardOrientation(sizes[i].widthPt, sizes[i].heightPt);
      if (o !== targetOrient) allMatch = false;
      if ((targetOrient === 'portrait' && o !== 'landscape') ||
          (targetOrient === 'landscape' && o !== 'portrait') ||
          targetOrient === 'square') {
        allOpposite = false;
      }
    }
    if (allMatch) { applyOrientClasses(targetOrient); return; }
    if (!busy) applyOrientClasses(targetOrient);

    var s = sizes[0];
    var currentOrient = artboardOrientation(s.widthPt, s.heightPt);
    if (targetOrient === 'square') {
      var side = Math.max(s.widthPt, s.heightPt);
      run({ widthPt: side, heightPt: side }, 'Đã đổi khổ vuông ');
    } else if (targetOrient === 'portrait') {
      if (allOpposite) {
        run({ swap: true }, 'Đã đổi khổ dọc ');
      } else {
        var maxP = Math.max(s.widthPt, s.heightPt);
        var minP = currentOrient === 'square' ? maxP / lastRatio : Math.min(s.widthPt, s.heightPt);
        run({ widthPt: minP, heightPt: maxP }, 'Đã đổi khổ dọc ');
      }
    } else if (targetOrient === 'landscape') {
      if (allOpposite) {
        run({ swap: true }, 'Đã đổi khổ ngang ');
      } else {
        var maxL = Math.max(s.widthPt, s.heightPt);
        var minL = currentOrient === 'square' ? maxL / lastRatio : Math.min(s.widthPt, s.heightPt);
        run({ widthPt: maxL, heightPt: minL }, 'Đã đổi khổ ngang ');
      }
    }
  }

  function init() {
    var input = $('doc-size-input');
    if (input) {
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          applyCustom();
          skipChange = true; input.blur(); skipChange = false;
        }
      });
      input.addEventListener('change', applyCustom);
      input.addEventListener('input', scanText);
      input.addEventListener('focus', function () { input.select(); });

      input.addEventListener('paste', function (e) {
        var t = e.clipboardData && e.clipboardData.getData('text');
        if (!t) return;
        e.preventDefault();
        input.value = t.replace(/\s*[\r\n]+\s*/g, ' ').trim();
        scanText();
      });
    }
    var seg = $('ds-units');
    if (seg) seg.addEventListener('click', function (e) {
      var b = e.target.closest('[data-u]'); if (b) setUnit(b.getAttribute('data-u'));
    });
    var pasteBox = $('ds-paste');
    if (pasteBox) {

      pasteBox.addEventListener('mousedown', function (e) { if (e.target.closest('.ds-chip')) e.preventDefault(); });
      pasteBox.addEventListener('click', function (e) {
        var b = e.target.closest('.ds-chip'); if (!b) return;
        applyFound(found[Number(b.getAttribute('data-i'))], Number(b.getAttribute('data-scale')) || 1);
      });
    }

    var btnP = $('orient-portrait');
    var btnL = $('orient-landscape');
    var btnS = $('orient-square');
    if (btnP) btnP.onclick = function () { setOrientation('portrait'); };
    if (btnL) btnL.onclick = function () { setOrientation('landscape'); };
    if (btnS) btnS.onclick = function () { setOrientation('square'); };

    document.addEventListener('artboards-changed', function (e) {
      list = (e.detail && e.detail.artboards) || [];
      docName = (e.detail && e.detail.docName) || '';
      docPath = (e.detail && e.detail.docPath) || '';
      render();
    });

    var box = $('artboards');
    if (box) box.addEventListener('change', render);

    var abAll = $('ab-all');
    var abNone = $('ab-none');
    if (abAll) abAll.addEventListener('click', render);
    if (abNone) abNone.addEventListener('click', render);

    render();
  }

  init();
}());
