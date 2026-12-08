(function () {
  'use strict';
  var btn = document.getElementById('support-btn');
  var modal = document.getElementById('support-modal');
  var closeBtn = document.getElementById('support-close');
  if (!btn || !modal) return;

  function setOpen(on) {
    modal.hidden = !on;
    btn.setAttribute('aria-expanded', String(on));
    btn.classList.toggle('is-active', on);
  }

  btn.addEventListener('click', function () { setOpen(modal.hidden); });
  if (closeBtn) closeBtn.addEventListener('click', function () { setOpen(false); });
  modal.addEventListener('click', function (e) { if (e.target === modal) setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) setOpen(false); });
}());
