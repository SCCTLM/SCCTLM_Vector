

(function (global) {
  'use strict';
  var doc = document;

  function isShown(el) {
    if (typeof el === 'string') el = doc.getElementById(el) || doc.querySelector('[data-card="' + el + '"]');
    return !!el && !doc.hidden && el.offsetParent !== null;
  }
  function cards() { return Array.prototype.slice.call(doc.querySelectorAll('section[data-card], div[data-card]')); }
  function card(id) { return doc.querySelector('section[data-card="' + id + '"], div[data-card="' + id + '"]'); }

  function attach() {
    Array.prototype.forEach.call(doc.querySelectorAll('[data-attach]'), function (a) {
      var owner = card(a.getAttribute('data-attach'));
      if (!owner) return;
      if (owner.previousElementSibling !== a) owner.parentNode.insertBefore(a, owner);
      var pane = owner.getAttribute('data-pane');
      if (pane && a.getAttribute('data-pane') !== pane) a.setAttribute('data-pane', pane);
      if (!pane && a.hasAttribute('data-pane')) a.removeAttribute('data-pane');

      var mirror = /^(sub-off-|lay-off$|lay-hidden$)/;
      Array.prototype.slice.call(a.classList).forEach(function (c) { if (mirror.test(c) && !owner.classList.contains(c)) a.classList.remove(c); });
      Array.prototype.slice.call(owner.classList).forEach(function (c) { if (mirror.test(c)) a.classList.add(c); });
    });
  }

  function placeList() {
    var block = doc.getElementById('ab-block');
    if (!block) return;
    var pdfSlot = doc.querySelector('[data-slot="pdf"]'), docSlot = doc.querySelector('[data-slot="doc"]');
    var docCard = card('doc'), pdfCard = card('pdf');
    var want = (docSlot && docCard && docCard.offsetParent !== null && !(pdfCard && pdfCard.offsetParent !== null)) ? docSlot : pdfSlot;
    if (want && block.parentNode !== want) want.appendChild(block);

    if (docSlot) {
      var note = docSlot.querySelector('.slot-note'), need = want !== docSlot && docCard && docCard.offsetParent !== null;
      if (need && !note) { note = doc.createElement('p'); note.className = 'slot-note'; note.textContent = 'Chọn artboard ở card Xuất PDF'; docSlot.appendChild(note); }
      if (note) note.hidden = !need;
    }
  }

  var busy = false;
  function sync() {
    if (busy) return;
    busy = true;
    try { attach(); placeList(); } finally { busy = false; }
  }

  sync();
  if (global.MutationObserver) {
    var mo = new MutationObserver(function () { sync(); });
    mo.observe(doc.body, { attributes: true, attributeFilter: ['data-tab'] });
    cards().forEach(function (c) { mo.observe(c, { attributes: true, attributeFilter: ['class', 'data-pane'] }); });
  }
  doc.addEventListener('tab-changed', sync);

  global.CardHost = { isShown: isShown, cards: cards, card: card, sync: sync };
}(window));
