(() => {
  'use strict';

  /* --- запрет масштабирования экрана: пинч, двойной тап, ctrl+колесо --- */
  const stop = e => e.preventDefault();
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(t =>
    document.addEventListener(t, stop, { passive: false })
  );
  document.addEventListener('dblclick', stop, { passive: false });
  document.addEventListener('touchstart', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  let lastTap = 0;
  document.addEventListener('touchend', e => {
    const now = Date.now();
    if (now - lastTap < 320) e.preventDefault();
    lastTap = now;
  }, { passive: false });

  /* --- тост «Будет позже» для заглушек --- */
  const toast = document.getElementById('toast');
  let toastTimer = 0;
  function showToast(text) {
    if (!toast) return;
    toast.textContent = text || 'Будет позже';
    toast.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-show'), 2200);
  }
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-soon]');
    if (!el) return;
    e.preventDefault();
    showToast(el.getAttribute('data-soon') || 'Будет позже');
  });

  /* --- «Связаться»: раскрывающаяся панель с вариантами --- */
  const dock  = document.getElementById('contactDock');
  const btn   = document.getElementById('contactBtn');
  const panel = document.getElementById('contactPanel');

  if (dock && btn && panel) {
    const setOpen = o => {
      dock.classList.toggle('is-open', o);
      btn.setAttribute('aria-expanded', String(o));
    };
    btn.addEventListener('click', e => {
      e.stopPropagation();
      setOpen(!dock.classList.contains('is-open'));
    });
    document.addEventListener('click', e => {
      if (!dock.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') setOpen(false);
    });
  }

  /* --- «Наверх» (зелёная стрелка) --- */
  const toTop = document.getElementById('toTop');
  if (toTop) {
    const upd = () => toTop.classList.toggle('is-show', scrollY > 160);
    addEventListener('scroll', upd, { passive: true });
    upd();
    toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
  }
})();
