/* =========================================================================
   MH Portfolio — interface controllers
   ThemeController · FloatingNavbar · MotionPreferenceController · reveal ·
   counters · tilt/specular · magnetic buttons · timeline progress ·
   portrait parallax · intro · ContactForm (original mailto behaviour).
   All content is static HTML; nothing here is required to read the page.
   ========================================================================= */
(function () {
  'use strict';
  const root = document.documentElement;
  const body = document.body;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reducedMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const store = {
    get(k, s = localStorage) { try { return s.getItem(k); } catch (e) { return null; } },
    set(k, v, s = localStorage) { try { s.setItem(k, v); } catch (e) { /* private mode */ } },
  };
  const motionOn = () => !reducedMQ.matches && !root.classList.contains('motion-paused');
  const emit = (name, detail) => dispatchEvent(new CustomEvent(name, { detail }));
  // Icons are inline SVG <use> references to the sprite at the top of <body>.
  const iconSVG = name => { const s = document.getElementById('i-' + name); return '<svg viewBox="' + (s ? s.getAttribute('viewBox') : '0 0 512 512') + '"><use href="#i-' + name + '"/></svg>'; };
  const setIcon = (el, name) => { if (el) el.innerHTML = iconSVG(name); };

  /* ── ThemeController (same storage key + labels as the original site) ── */
  const themeToggle = $('#themeToggle'), themeIcon = $('#themeIcon'), themeLabel = $('#themeLabel');
  const metaTheme = $('meta[name="theme-color"]');
  function setTheme(theme, persist = true) {
    body.classList.remove('dark-theme', 'light-theme');
    body.classList.add(theme);
    const isDark = theme === 'dark-theme';
    setIcon(themeIcon, isDark ? 'moon' : 'sun');
    themeLabel.textContent = isDark ? 'Dark Mode' : 'Light Mode';
    themeToggle.setAttribute('aria-label', isDark ? 'Dark Mode, switch to light theme' : 'Light Mode, switch to dark theme');
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#03060f' : '#f2f5fb');
    if (persist) store.set('portfolio-theme', theme);
    emit('mh:themechange', { theme });
  }
  setTheme(store.get('portfolio-theme') === 'light-theme' ? 'light-theme' : 'dark-theme');
  themeToggle.addEventListener('click', () => setTheme(body.classList.contains('dark-theme') ? 'light-theme' : 'dark-theme'));

  /* ── MotionPreferenceController: visible pause for continuous motion ── */
  const motionToggle = $('#motionToggle'), motionIcon = $('#motionIcon');
  function renderMotionToggle() {
    const paused = root.classList.contains('motion-paused');
    motionToggle.setAttribute('aria-pressed', String(paused));
    const label = paused ? 'Play background motion' : 'Pause background motion';
    motionToggle.setAttribute('aria-label', label); motionToggle.title = label;
    setIcon(motionIcon, paused ? 'play' : 'pause');
  }
  motionToggle.addEventListener('click', () => {
    const paused = root.classList.toggle('motion-paused');
    store.set('mh-motion', paused ? 'paused' : 'playing');
    renderMotionToggle(); emit('mh:motionchange', { paused });
  });
  renderMotionToggle();

  /* ── In-page navigation: off-screen sections skip rendering (content-visibility) until
     needed; before a jump, render them for real so the browser scrolls to the exact spot. ── */
  const renderAllSections = () => root.classList.add('cv-off');
  // Safety net: if something still settles while the jump is under way (late fonts or images,
  // an early click during load), correct the landing once when the scroll has finished.
  function settleOn(target) {
    let done = false;
    const check = () => {
      if (done) return; done = true;
      const pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
      const off = target.getBoundingClientRect().top - pad;
      const atBottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
      if (Math.abs(off) > 24 && !(off > 0 && atBottom)) target.scrollIntoView({ behavior: motionOn() ? 'smooth' : 'auto', block: 'start' });
    };
    if ('onscrollend' in window) addEventListener('scrollend', check, { once: true });
    setTimeout(check, 2500);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    const id = a && a.getAttribute('href').slice(1);
    if (!id) return;
    renderAllSections();
    const target = document.getElementById(id);
    if (target && target !== document.body) settleOn(target);
  }, true);
  addEventListener('hashchange', renderAllSections);
  addEventListener('beforeprint', renderAllSections);

  /* ── Footer copyright: always ends with the current year (the HTML holds a fallback) ── */
  const yearEl = $('#copyrightYear');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ── Intro: MH mark travels into the navigation logo (non-blocking) ── */
  if (root.classList.contains('has-intro')) {
    store.set('mh-intro', '1', sessionStorage);
    const mark = $('.intro-mark'), target = $('.brand-mark');
    setTimeout(() => {
      if (!mark || !target) return;
      const a = mark.getBoundingClientRect(), b = target.getBoundingClientRect();
      mark.style.transform = `translate(${b.left + b.width / 2 - (a.left + a.width / 2)}px, ${b.top + b.height / 2 - (a.top + a.height / 2)}px) scale(${b.width / a.width})`;
    }, 780);
    setTimeout(() => root.classList.remove('has-intro'), 1800);
  }

  /* ── FloatingNavbar: mobile drawer with focus management ── */
  const menuToggle = $('#menuToggle'), navLinks = $('#navLinks');
  const isDrawer = () => getComputedStyle(menuToggle).display !== 'none';
  function openMenu() {
    navLinks.classList.add('open'); menuToggle.setAttribute('aria-expanded', 'true'); menuToggle.setAttribute('aria-label', 'Close menu');
    menuToggle.innerHTML = '<i class="ic" aria-hidden="true">' + iconSVG('xmark') + '</i>';
    const first = $('a', navLinks); first && first.focus({ preventScroll: true });
  }
  function closeMenu(returnFocus) {
    if (!navLinks.classList.contains('open')) return;
    navLinks.classList.remove('open'); menuToggle.setAttribute('aria-expanded', 'false'); menuToggle.setAttribute('aria-label', 'Open menu');
    menuToggle.innerHTML = '<i class="ic" aria-hidden="true">' + iconSVG('bars') + '</i>';
    if (returnFocus) menuToggle.focus();
  }
  menuToggle.addEventListener('click', () => (navLinks.classList.contains('open') ? closeMenu() : openMenu()));
  $$('a', navLinks).forEach(a => a.addEventListener('click', () => closeMenu()));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && navLinks.classList.contains('open')) closeMenu(true); });
  document.addEventListener('click', e => { const path = e.composedPath(); if (navLinks.classList.contains('open') && !path.includes(navLinks) && !path.includes(menuToggle)) closeMenu(); });
  navLinks.addEventListener('focusout', e => { if (isDrawer() && navLinks.classList.contains('open') && !navLinks.contains(e.relatedTarget) && e.relatedTarget !== menuToggle) closeMenu(); });

  /* ── Active-section indication (IntersectionObserver) ── */
  const links = $$('a', navLinks);
  const sectionIO = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      links.forEach(l => {
        const on = l.getAttribute('href') === '#' + en.target.id;
        l.classList.toggle('active', on);
        on ? l.setAttribute('aria-current', 'location') : l.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach(s => sectionIO.observe(s));

  /* ── Scroll state: compact nav, back-to-top, timeline progress ── */
  const navbar = $('.navbar'), backTop = $('#backTop'), heroSec = $('#home');
  const tlWrap = $('.timeline-wrap'), tlProgress = $('#tlProgress'), tlItems = $$('.tl-item');
  const workSec = tlWrap ? tlWrap.closest('section') || tlWrap : null;
  let ticking = false;
  function onScroll() {
    ticking = false;
    // Read every geometry value first, then write: interleaving the two forces a
    // fresh layout per timeline item (layout thrashing).
    const y = scrollY;
    const maxY = document.documentElement.scrollHeight - innerHeight;
    const pastHero = !heroSec || heroSec.getBoundingClientRect().bottom < innerHeight * 0.55;
    let tlP = 0, lit = null;
    if (tlWrap) {
      // The work section skips rendering while off screen (content-visibility); only measure
      // its items when it is near the viewport, so scrolling never forces that layout.
      const mid = innerHeight * 0.55, sec = workSec.getBoundingClientRect();
      if (sec.bottom < -innerHeight) { tlP = 1; lit = tlItems.map(() => true); }
      else if (sec.top > innerHeight * 2) { tlP = 0; lit = tlItems.map(() => false); }
      else {
        const r = tlWrap.getBoundingClientRect();
        tlP = Math.min(1, Math.max(0, (mid - r.top) / r.height));
        lit = tlItems.map(it => it.getBoundingClientRect().top < mid);
      }
    }
    navbar.classList.toggle('scrolled', y > 24);
    root.classList.toggle('scrolled', y > 80);
    backTop.classList.toggle('show', y > 500);
    // floating WhatsApp/email appear once the hero's own contact buttons have scrolled away
    root.classList.toggle('past-hero', pastHero);
    root.style.setProperty('--scroll', (maxY > 0 ? Math.min(1, y / maxY) : 0).toFixed(4)); // drives the environment light
    if (tlWrap) {
      tlProgress.style.setProperty('--p', tlP.toFixed(4));
      tlItems.forEach((it, i) => it.classList.toggle('lit', lit[i]));
    }
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  requestAnimationFrame(onScroll); // first pass in the next frame, not as a forced layout while the page is still loading
  backTop.addEventListener('click', () => {
    scrollTo({ top: 0, behavior: motionOn() ? 'smooth' : 'auto' });
    $('.brand').focus({ preventScroll: true });
  });

  /* ── Reveal + counters (content is visible by default without JS) ── */
  const counters = new WeakSet();
  function countUp(el) {
    if (counters.has(el)) return; counters.add(el);
    const end = +el.dataset.count, suffix = el.dataset.suffix || '', final = el.textContent;
    if (!motionOn()) return;
    const t0 = performance.now(), dur = 1400;
    el.setAttribute('aria-label', final);
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      el.textContent = Math.round(end * e) + suffix;
      if (k < 1) requestAnimationFrame(step); else { el.textContent = final; el.removeAttribute('aria-label'); }
    };
    requestAnimationFrame(step);
  }
  const groups = new Map();
  $$('.reveal').forEach(el => { const p = el.parentElement; const i = groups.get(p) || 0; groups.set(p, i + 1); el.style.setProperty('--d', Math.min(i, 6) * 0.07 + 's'); });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      en.target.classList.add('visible');
      $$('[data-count]', en.target).forEach(countUp);
      io.unobserve(en.target);
    }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    $$('.reveal').forEach(el => io.observe(el));
  } else {
    $$('.reveal').forEach(el => el.classList.add('visible'));
  }
  // Safety net: never leave content hidden (e.g. print, unusual viewports).
  addEventListener('beforeprint', () => $$('.reveal').forEach(el => el.classList.add('visible')));

  /* ── Liquid-glass specular follows the pointer; gentle 3D tilt ── */
  if (finePointer) {
    let lastGlass = null;
    document.addEventListener('pointermove', e => {
      const g = e.target.closest && e.target.closest('.lg');
      if (lastGlass && lastGlass !== g) { lastGlass.style.removeProperty('--mx'); lastGlass.style.removeProperty('--my'); resetTilt(lastGlass); }
      lastGlass = g;
      if (!g) return;
      const r = g.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      g.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      g.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      if (g.classList.contains('tilt') && motionOn()) {
        g.style.setProperty('--rx', ((0.5 - y) * 7).toFixed(2) + 'deg');
        g.style.setProperty('--ry', ((x - 0.5) * 9).toFixed(2) + 'deg');
      }
    }, { passive: true });
    function resetTilt(el) { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); }

    /* acrylic buttons: the light spot follows the pointer */
    $$('.btn, .float-btn, .theme-toggle, .menu-toggle, .icon-btn').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
        b.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      }, { passive: true });
    });

    /* magnetic buttons */
    $$('.magnetic').forEach(btn => {
      btn.addEventListener('pointermove', e => {
        if (!motionOn()) return;
        const r = btn.getBoundingClientRect();
        btn.style.setProperty('--tx', ((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1) + 'px');
        btn.style.setProperty('--ty', ((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1) + 'px');
      });
      btn.addEventListener('pointerleave', () => { btn.style.setProperty('--tx', '0px'); btn.style.setProperty('--ty', '0px'); });
    });

    /* portrait parallax */
    const portrait = $('#portrait');
    if (portrait) {
      addEventListener('pointermove', e => {
        if (!motionOn()) return;
        portrait.style.setProperty('--px', ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
        portrait.style.setProperty('--py', ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
      }, { passive: true });
    }
  }

  /* SVG refraction on the nav capsule — Chromium renders url() backdrop filters correctly. */
  if (window.chrome && /Chrome\//.test(navigator.userAgent) && finePointer) root.classList.add('svg-backdrop');

  /* ── ContactForm: original fields, validation and mailto submission ── */
  const form = $('#contactForm'), msg = $('#formMessage');
  const fields = ['name', 'email', 'subject', 'message'].map(id => $('#' + id));
  fields.forEach(f => f.addEventListener('input', () => f.removeAttribute('aria-invalid')));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const [name, email, subject, message] = fields.map(f => f.value.trim());
    msg.classList.remove('is-error');
    const empty = fields.filter(f => !f.value.trim());
    if (empty.length) {
      empty.forEach(f => f.setAttribute('aria-invalid', 'true'));
      msg.textContent = 'Please complete all fields before sending.'; msg.classList.add('is-error'); empty[0].focus(); return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      fields[1].setAttribute('aria-invalid', 'true');
      msg.textContent = 'Please enter a valid email address.'; msg.classList.add('is-error'); fields[1].focus(); return;
    }
    const encodedSubject = encodeURIComponent('Portfolio Contact: ' + subject);
    const encodedBody = encodeURIComponent('Name: ' + name + '\nEmail: ' + email + '\nMessage: ' + message);
    msg.textContent = 'Opening your email app...';
    window.location.href = 'mailto:hossainae3@gmail.com?subject=' + encodedSubject + '&body=' + encodedBody;
  });
})();
