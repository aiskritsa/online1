/* ==========================================================================
   САЙТЫ — Гик · скрипты (v4)
   1) hero → 01: шторки смыкаются → ЭКГ мигает + короткий звук помех → след. блок
   2) 01 «зачем сайт»: из тумана в резкость; shimmer-пузырьки; «жидкость» стекает вниз
   3) 02: буквы заголовка проявляются по очереди
   4) прокрутка вверх: случайное касание возвращает на место; осознанный жест — блок выше
   5) «связаться» (док), финальное меню, появление блоков
   ========================================================================== */
(() => {
  'use strict';

  /* --- запрет масштабирования экрана: пинч, двойной тап, ctrl+колесо --- */
  const stopZoom = e => e.preventDefault();
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(t =>
    document.addEventListener(t, stopZoom, { passive: false })
  );
  document.addEventListener('dblclick', stopZoom, { passive: false });
  document.addEventListener('touchstart', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  let lastTap = 0;
  document.addEventListener('touchend', e => {
    const now = Date.now();
    if (now - lastTap < 320) e.preventDefault();
    lastTap = now;
  }, { passive: false });

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const lerp = (a, b, t) => a + (b - a) * t;

  const mqReduce  = matchMedia('(prefers-reduced-motion: reduce)');
  // «настольная» раскладка — только для широких экранов; портретные планшеты получают телефонную
  const mqDesktop = matchMedia('(min-width: 1101px) and (min-aspect-ratio: 11/10)');

  const hero    = document.getElementById('hero');
  const why     = document.getElementById('why');
  const work    = document.getElementById('work');
  const servicesEl = document.getElementById('services');
  const servicesPin = servicesEl ? servicesEl.querySelector('.services__pin') : null;
  const servicesBox = servicesEl ? servicesEl.querySelector('.wrap') : null;
  const whyBox  = why ? why.querySelector('.slide__box') : null;
  const workBox = work ? work.querySelector('.slide__box') : null;
  const whyPin  = why ? why.querySelector('.why__pin') : null;
  const workPin = work ? work.querySelector('.work__pin') : null;

  const heroStage = hero ? hero.querySelector('.hero__stage') : null;
  const heroCopy  = hero ? hero.querySelector('.hero__copy') : null;
  const heroBox   = hero ? hero.querySelector('.hero__box') : null;
  const heroImg   = hero ? hero.querySelector('.hero__img') : null;

  const sheetsEl = document.getElementById('sheets');
  const sheetCards = sheetsEl ? Array.from(sheetsEl.querySelectorAll('.sheet')) : [];
  const navPrev = document.querySelector('.sheet-nav--prev');
  const navNext = document.querySelector('.sheet-nav--next');

  // геометрия исходной картинки hero: где в ней енот (доли ширины/высоты)
  const HERO_NW = 2560, HERO_NH = 1440;
  const RAC_LEFT = 0.14, RAC_TOP = 0.25;

  /* ==========================================================================
     ЗВУК ПОМЕХ (короткий, тихий, только после действия пользователя)
     ========================================================================== */
  let ac = null;
  function unlockAudio() {
    if (ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ac = new AC(); } catch (e) { ac = null; }
  }
  ['pointerdown', 'wheel', 'keydown', 'touchstart'].forEach(ev =>
    window.addEventListener(ev, unlockAudio, { passive: true }));

  function playStatic() {
    if (!ac || mqReduce.matches) return;
    if (ac.state === 'suspended') ac.resume();
    const dur = 0.14, sr = ac.sampleRate;
    const buf = ac.createBuffer(1, Math.max(1, Math.floor(sr * dur)), sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      const k = 1 - i / d.length;
      d[i] = (Math.random() * 2 - 1) * k * k * (0.4 + 0.6 * Math.abs(Math.sin(i / sr * 2600)));
    }
    const src = ac.createBufferSource(); src.buffer = buf;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.8;
    const g = ac.createGain(); g.gain.value = 0.08;
    src.connect(bp); bp.connect(g); g.connect(ac.destination);
    src.start();
  }

  /* ==========================================================================
     1) HERO: шторки → мигание ЭКГ
     ========================================================================== */
  let flashIdx = -1;
  function heroUpdate() {
    if (!hero) return;
    if (mqReduce.matches) {
      ['--ct', '--cb', '--t', '--lo', '--eo', '--fl', '--ho', '--hh'].forEach(v => hero.style.removeProperty(v));
      return;
    }
    const vh = innerHeight;
    const span = hero.offsetHeight - vh;
    const p = span > 0 ? clamp(-hero.getBoundingClientRect().top / span) : 0;

    const k = easeInOut(clamp(p / 0.42));
    hero.style.setProperty('--t', k.toFixed(4));
    hero.style.setProperty('--ct', (k * 50).toFixed(3) + '%');
    hero.style.setProperty('--cb', (k * 50).toFixed(3) + '%');

    // линии видны только пока сходятся; после смыкания — прячем
    const lo = p < 0.43 ? clamp(p / 0.03) : Math.max(0, 1 - (p - 0.42) / 0.02);
    hero.style.setProperty('--lo', lo.toFixed(3));
    hero.style.setProperty('--ho', (1 - clamp(p / 0.06)).toFixed(3));
    // значок прокрутки в hero исчезает с первым же движением
    hero.style.setProperty('--hh', (1 - clamp(p / 0.012)).toFixed(3));

    // мигание ЭКГ: три вспышки
    const t = (p - 0.44) / (1 - 0.44);
    let eo = 0, idx = -1;
    const wins = [[0, 0.22], [0.33, 0.55], [0.66, 0.9]];
    if (t >= 0 && t <= 1) {
      for (let i = 0; i < wins.length; i++) {
        const a = wins[i][0], b = wins[i][1];
        if (t >= a && t <= b) {
          const u = (t - a) / (b - a);
          eo = Math.pow(Math.sin(Math.PI * u), 0.5);
          idx = i;
        }
      }
    }
    hero.style.setProperty('--eo', eo.toFixed(3));
    hero.style.setProperty('--fl', (eo * 0.2).toFixed(3));

    if (idx >= 0 && idx !== flashIdx) { flashIdx = idx; playStatic(); }
    if (t < 0.02) flashIdx = -1;
  }

  /* ==========================================================================
     ПОДГОНКА HERO ПОД ФОРМАТ ЭКРАНА:
     енот всегда выровнен по левому краю текста и не обрезан,
     текст никогда не наезжает на енота
     ========================================================================== */
  function heroSeam() {
    if (!hero || !heroStage || !heroBox) return;
    if (mqDesktop.matches) { hero.style.removeProperty('--seam'); return; }
    const st = heroStage.getBoundingClientRect();
    const bx = heroBox.getBoundingClientRect();
    const seam = clamp((bx.top - st.top) / Math.max(1, st.height)) * 100;
    hero.style.setProperty('--seam', seam.toFixed(2) + '%');
  }

  function heroFit() {
    if (!hero || !heroStage || !heroBox || !heroCopy || !heroImg) return;
    const box = heroBox.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const scale = Math.max(box.width / HERO_NW, box.height / HERO_NH);
    const rw = HERO_NW * scale, rh = HERO_NH * scale;
    const st = heroStage.getBoundingClientRect();

    // сброс прошлой подгонки
    hero.style.setProperty('--hc', '1');
    hero.style.removeProperty('--htop');

    if (mqDesktop.matches) {
      const copyRect = heroCopy.getBoundingClientRect();

      // горизонталь: енот на одной вертикали с текстом, не обрезан
      const padL = Math.max(0, copyRect.left - st.left);
      const cropX = rw - box.width;
      const px = cropX > 1 ? clamp((RAC_LEFT * rw - padL) / cropX, 0, 1) : 0.5;
      heroImg.style.objectPosition = (px * 100).toFixed(2) + '% 42%';

      // вертикаль: текст не наезжает на енота
      const offY = (rh - box.height) * 0.42;
      const racTop = RAC_TOP * rh - offY;                       // экранная Y верха енота (внутри кадра)
      const copyTop = copyRect.top - st.top;
      const natural = heroCopy.offsetHeight || 0;
      const avail = racTop - copyTop - 14;
      if (natural > 0 && avail > 0) {
        const hc = clamp(avail / natural, 0.58, 1);
        hero.style.setProperty('--hc', hc.toFixed(3));
        if (natural * hc > avail) hero.style.setProperty('--htop', Math.min(copyTop - 8, natural * hc - avail).toFixed(1) + 'px');
      }
    } else {
      // телефон: окно картинки сдвигаем так, чтобы левый край енота стоял на отступе текста
      const cropX = rw - box.width;
      const padL = parseFloat(getComputedStyle(heroCopy).paddingLeft) || 18;
      const px = cropX > 1 ? clamp((RAC_LEFT * rw - padL) / cropX, 0, 1) : 0.5;
      heroImg.style.objectPosition = (px * 100).toFixed(2) + '% 34%';
    }
  }

  /* ==========================================================================
     2) 01 «зачем сайт»: туман → резкость; кнопка «назад»
     ========================================================================== */
  // положение секции в документе (секция в потоке, поэтому top+scrollY всегда верно)
  function secTop(el) {
    return Math.round(el.getBoundingClientRect().top + scrollY);
  }

  // прогресс «прилипшего» блока: 0 — блок только встал, 1 — блок отпускает
  function pinProgress(el) {
    const vh = innerHeight;
    const docTop = secTop(el);
    const extra = Math.max(1, el.offsetHeight - vh);
    return { q: clamp((scrollY - docTop) / extra), extra: extra, docTop: docTop };
  }

  function whyUpdate() {
    if (!why || !whyBox) return;
    if (mqReduce.matches || !mqDesktop.matches) {
      whyBox.style.opacity = ''; whyBox.style.filter = ''; whyBox.style.transform = '';
      if (whyPin) whyPin.style.visibility = '';
    } else {
      // pin показываем только когда он «встал» — до этого он не должен накрывать hero
      if (whyPin) whyPin.style.visibility = (scrollY >= secTop(why) - 1) ? '' : 'hidden';
      const q = pinProgress(why).q;
      const rv = clamp(q / 0.5);            // 0..0.5 — проявление из тумана
      const fv = clamp((q - 0.78) / 0.22);  // 0.78..1 — растворение в темноте перед блоком 02
      const op = rv * (1 - fv);
      whyBox.style.opacity = op.toFixed(3);
      const blur = (1 - rv) * 14 + fv * 12;
      whyBox.style.filter = blur < 0.2 ? 'none' : 'blur(' + blur.toFixed(2) + 'px)';
      const sc = 1.04 - rv * 0.04 + fv * 0.02;
      whyBox.style.transform = (Math.abs(sc - 1) < 0.0015) ? 'none' : 'scale(' + sc.toFixed(4) + ')';
    }
    document.body.classList.toggle('is-deep', why.getBoundingClientRect().top < innerHeight * 0.6);
  }

  function workUpdate() {
    if (!work || !workBox) return;
    if (mqReduce.matches || !mqDesktop.matches) {
      workBox.style.opacity = ''; workBox.style.filter = ''; workBox.style.transform = '';
      if (workPin) workPin.style.visibility = '';
    } else {
      // pin показываем только когда он «встал» — до этого он не должен накрывать блок 01
      if (workPin) workPin.style.visibility = (scrollY >= secTop(work) - 1) ? '' : 'hidden';
      const q = pinProgress(work).q;        // 0..1
      const rv = clamp(q / 0.34);           // проявление поверх 01
      const fv = clamp((q - 0.62) / 0.38);  // растворение в темноте перед 03
      const op = rv * (1 - fv);
      workBox.style.opacity = op.toFixed(3);
      const blur = (1 - rv) * 14 + fv * 12;
      workBox.style.filter = blur < 0.2 ? 'none' : 'blur(' + blur.toFixed(2) + 'px)';
      const sc = 1.03 - rv * 0.03 + fv * 0.02;
      workBox.style.transform = Math.abs(sc - 1) < 0.0015 ? 'none' : 'scale(' + sc.toFixed(4) + ')';
    }
    document.body.classList.toggle('is-deep', why.getBoundingClientRect().top < innerHeight * 0.6);
  }

  function servicesUpdate() {
    if (!servicesEl || !servicesBox) return;
    if (mqReduce.matches || !mqDesktop.matches) {
      servicesBox.style.opacity = ''; servicesBox.style.filter = ''; servicesBox.style.transform = '';
      if (servicesPin) { servicesPin.style.visibility = ''; servicesPin.style.opacity = ''; }
      return;
    }
    if (servicesPin) servicesPin.style.visibility = (scrollY >= secTop(servicesEl) - 1) ? '' : 'hidden';
    const q = pinProgress(servicesEl).q;    // 0..1 — проявление поверх 02
    const rv = clamp(q);
    servicesBox.style.opacity = rv.toFixed(3);
    const blur = (1 - rv) * 14;
    servicesBox.style.filter = blur < 0.2 ? 'none' : 'blur(' + blur.toFixed(2) + 'px)';
    servicesBox.style.transform = rv > 0.995 ? 'none' : 'scale(' + (1.03 - rv * 0.03).toFixed(4) + ')';
  }

  /* ==========================================================================
     3) 02: буквы заголовка по очереди
     ========================================================================== */
  let ltrs = [];
  function splitLetters() {
    if (!work || mqReduce.matches) return;
    const root = work.querySelector('[data-letters]');
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const text = node.nodeValue;
      if (!text || !text.trim()) return;
      const frag = document.createDocumentFragment();
      for (const ch of Array.from(text)) {
        if (ch === ' ' || ch === '\u00A0') { frag.appendChild(document.createTextNode(' ')); continue; }
        const s = document.createElement('span');
        s.className = 'ltr';
        s.textContent = ch;
        frag.appendChild(s);
        ltrs.push(s);
      }
      node.replaceWith(frag);
    });
  }

  function lettersUpdate() {
    if (!ltrs.length || !work) return;
    const vh = innerHeight;
    const r = work.getBoundingClientRect();
    if (r.top > vh || r.bottom < 0) return;
    const k = clamp((vh - r.top) / (vh * 0.8));
    const N = ltrs.length;
    for (let i = 0; i < N; i++) {
      const o = clamp((k - i / (N * 1.12)) / 0.12);
      const s = ltrs[i];
      const nv = o.toFixed(2);
      if (s._o === nv) continue;
      s._o = nv;
      s.style.opacity = nv;
      s.style.transform = o < 1 ? 'translateY(' + ((1 - o) * 0.32).toFixed(2) + 'em)' : 'none';
    }
  }

  /* ==========================================================================
     ЦИКЛ ОБНОВЛЕНИЯ
     ========================================================================== */
  let ticking = false;
  function frameUpdate() { heroUpdate(); whyUpdate(); workUpdate(); servicesUpdate(); lettersUpdate(); }
  function onScroll() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(() => { ticking = false; frameUpdate(); });
    }
  }

  /* ==========================================================================
     SHIMMER: пузырьки и искры на весь экран 01
     ========================================================================== */
  function buildShimmer() {
    const layer = document.querySelector('.shimmer');
    if (!layer) return;
    const box = layer.parentElement;
    const W = box.getBoundingClientRect().width || 1200;
    const H = box.getBoundingClientRect().height || 800;
    // пузырьки и искры — одно и то же число, равномерно по всей ширине (без «кучков» слева/справа)
    const n = Math.max(10, Math.min(18, Math.round(W / 100)));
    const cols = n;
    const jit = (span) => (Math.random() * 2 - 1) * span;
    let html = '';
    for (let i = 0; i < n; i++) {
      const left = (i + 0.5 + jit(0.28)) / cols * 100;
      const s = (W * (0.008 + Math.random() * 0.012)).toFixed(1);
      const dur = (14 + Math.random() * 14).toFixed(1);
      html += '<b style="left:' + Math.max(1, Math.min(99, left)).toFixed(2) + '%;--s:' + s + 'px;--dur:' + dur +
        's;--dl:' + (-Math.random() * dur).toFixed(1) + 's;--dx:' + (jit(40)).toFixed(0) +
        'px;--dy:' + (H * 1.18).toFixed(0) + 'px"></b>';
    }
    const rows = 3;
    for (let i = 0; i < n; i++) {
      const left = (i + 0.5 + jit(0.3)) / cols * 100;
      const top = (((i * 7) % rows) + 0.5 + jit(0.3)) / rows * 100;
      const s = (W * (0.0022 + Math.random() * 0.0032)).toFixed(1);
      html += '<s style="left:' + Math.max(1, Math.min(99, left)).toFixed(2) + '%;top:' + Math.max(2, Math.min(98, top)).toFixed(2) +
        '%;--s:' + s + 'px;--dur:' + (2.6 + Math.random() * 3.6).toFixed(1) + 's;--dl:' + (-Math.random() * 6).toFixed(1) + 's"></s>';
    }
    layer.innerHTML = html;
  }

  /* ==========================================================================
     ЗВЁЗДОЧКИ НА ФИНАЛЬНОМ ЭКРАНЕ (ненавязчивое мерцание)
     ========================================================================== */
  function buildStars() {
    document.querySelectorAll('.stars').forEach(layer => {
      const r = layer.getBoundingClientRect();
      const W = r.width || 1200;
      const H = r.height || 800;
      const n = Math.max(18, Math.min(34, Math.round(W / 46)));
      let html = '';
      for (let i = 0; i < n; i++) {
        const left = (i + 0.5 + (Math.random() * 2 - 1) * 0.3) / n * 100;
        const top = 4 + Math.random() * 86;
        const s = (1.6 + Math.random() * 2.6).toFixed(1);
        const dur = (3.2 + Math.random() * 4.8).toFixed(1);
        html += '<s style="left:' + Math.max(1, Math.min(99, left)).toFixed(2) + '%;top:' + top.toFixed(1) +
          '%;--s:' + s + 'px;--dur:' + dur + 's;--dl:' + (-Math.random() * 8).toFixed(1) + 's"></s>';
      }
      layer.innerHTML = html;
    });
  }

  /* ==========================================================================
     КАРУСЕЛЬ ФОРМУЛ (телефон): стрелки ← → листают по одному тарифу
     ========================================================================== */
  function sheetIndex() {
    if (!sheetsEl || !sheetCards.length) return 0;
    const c = sheetsEl.scrollLeft + sheetsEl.clientWidth / 2;
    let best = 0, bd = Infinity;
    sheetCards.forEach((el, i) => {
      const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - c);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }
  function sheetGo(i, smooth) {
    if (!sheetsEl || !sheetCards.length) return;
    i = Math.max(0, Math.min(sheetCards.length - 1, i));
    const el = sheetCards[i];
    const r = el.getBoundingClientRect(), sr = sheetsEl.getBoundingClientRect();
    const left = r.left - sr.left + sheetsEl.scrollLeft - (sheetsEl.clientWidth - r.width) / 2;
    if (smooth && sheetsEl.scrollTo) sheetsEl.scrollTo({ left: left, behavior: 'smooth' });
    else sheetsEl.scrollLeft = left;
  }
  function sheetNavUpdate() {
    if (!sheetsEl) return;
    const i = sheetIndex();
    if (navPrev) navPrev.disabled = mqDesktop.matches || i <= 0;
    if (navNext) navNext.disabled = mqDesktop.matches || i >= sheetCards.length - 1;
  }
  function sheetInit() {
    if (!sheetsEl) return;
    if (mqDesktop.matches) { sheetNavUpdate(); return; }
    sheetGo(1, false);           // по умолчанию в кадре — «формула номер 2»
    sheetNavUpdate();
  }
  if (sheetsEl) {
    if (navPrev) navPrev.addEventListener('click', () => sheetGo(sheetIndex() - 1, true));
    if (navNext) navNext.addEventListener('click', () => sheetGo(sheetIndex() + 1, true));
    sheetsEl.addEventListener('scroll', sheetNavUpdate, { passive: true });
  }

  /* кнопка «Связаться» не нужна в финальном блоке */
  const contactSec = document.getElementById('contact');
  if (contactSec && 'IntersectionObserver' in window) {
    const cio = new IntersectionObserver(entries => {
      entries.forEach(e => document.body.classList.toggle('is-contact', e.isIntersecting && e.intersectionRatio > 0.3));
    }, { threshold: [0, 0.3, 0.6] });
    cio.observe(contactSec);
  }

  /* ==========================================================================
     ПОЯВЛЕНИЕ БЛОКОВ + ФИНАЛ
     ========================================================================== */
  const revealEls = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && !mqReduce.matches) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach(el => io.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('in'));
  }

  const finalEl = document.getElementById('contact');
  if (finalEl && 'IntersectionObserver' in window) {
    const fio = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) { finalEl.classList.add('in'); fio.unobserve(finalEl); } });
    }, { threshold: 0.25 });
    fio.observe(finalEl);
  } else if (finalEl) finalEl.classList.add('in');

  /* ---------- финальное меню «куда написать» ---------- */
  const ctaBtn = document.querySelector('.final__btn');
  const ctaMenu = document.getElementById('cta-menu');
  if (ctaBtn && ctaMenu) {
    const closeMenu = () => { ctaMenu.hidden = true; ctaBtn.setAttribute('aria-expanded', 'false'); };
    ctaBtn.addEventListener('click', e => {
      e.stopPropagation();
      const open = ctaMenu.hidden;
      ctaMenu.hidden = !open;
      ctaBtn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', e => { if (!ctaMenu.hidden && !e.target.closest('.cta')) closeMenu(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ctaMenu.hidden) { closeMenu(); ctaBtn.focus(); } });
  }

  /* ---------- док «Связаться» (десктоп) ---------- */
  const dock = document.getElementById('dock');
  const dockBtn = document.getElementById('dockBtn');
  if (dock && dockBtn) {
    const setDock = open => {
      dock.classList.toggle('is-open', open);
      dockBtn.setAttribute('aria-expanded', String(open));
    };
    dockBtn.addEventListener('click', e => { e.stopPropagation(); setDock(!dock.classList.contains('is-open')); });
    document.addEventListener('click', e => { if (dock.classList.contains('is-open') && !e.target.closest('#dock')) setDock(false); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && dock.classList.contains('is-open')) { setDock(false); dockBtn.focus(); }
    });
  }

  /* ==========================================================================
     ЕДИНАЯ ПОДСКАЗКА ПРОКРЫТКИ (прикреплена к низу экрана)
     ========================================================================== */
  const scrollCue = document.getElementById('scrollCue');
  if (scrollCue) {
    const cueUpd = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      scrollCue.classList.toggle('is-hide', max <= 0 || (max - y) < 140);
    };
    window.addEventListener('scroll', cueUpd, { passive: true });
    window.addEventListener('resize', cueUpd);
    cueUpd();
  }

  /* ==========================================================================
     ЗАГЛУШКИ: кнопки «Пример», «В наличии», ВК и почта — «Будет позже»
     ========================================================================== */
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

  /* ==========================================================================
     СТАРТ
     ========================================================================== */
  let resizeTimer = 0;
  function relayout() {
    heroSeam();
    heroFit();
    frameUpdate();
    sheetNavUpdate();
  }
  splitLetters();
  buildShimmer();
  heroSeam();
  heroFit();
  buildStars();
  sheetInit();
  frameUpdate();

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => {
    relayout();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { heroSeam(); heroFit(); buildStars(); sheetInit(); frameUpdate(); }, 220);
  }, { passive: true });
  if ('addEventListener' in mqReduce) mqReduce.addEventListener('change', relayout);
  if ('addEventListener' in mqDesktop) mqDesktop.addEventListener('change', () => { relayout(); buildStars(); sheetInit(); });
})();
