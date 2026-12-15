/* =========================================================================
   MH Portfolio — interactive flocking birds (Vanta.js BIRDS, three.js r134).
   A transparent layer that sits between the Liquid Glass Aurora canvas and
   the page content. The aurora, the content and every existing behaviour are
   untouched; this only adds a flock that scatters away from the pointer
   (or finger) and drifts across the background.

   - Loaded last: after window load and an idle slot, so it never competes
     with the first render. Nothing is downloaded for reduced motion, data
     saver, low-memory devices, forced colours or no WebGL.
   - The pause button stops the flock; play resumes it. Hidden tabs stop it.
   - Theme switch rebuilds the flock in the matching colours. Vanta's own
     destroy() keeps the WebGL context alive, so the renderer is disposed and
     its context released here first (otherwise contexts pile up and the
     browser would eventually drop the aurora's context).
   - Purely decorative: aria-hidden, pointer-events: none.
   ========================================================================= */
(function () {
  'use strict';
  const root = document.documentElement;
  const layer = document.getElementById('birds-layer');
  if (!layer) return;

  const reducedMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const forcedMQ = matchMedia('(forced-colors: active)');
  const conn = navigator.connection || {};
  const slowNet = conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');
  const lowMemory = navigator.deviceMemory && navigator.deviceMemory <= 2;
  const hasWebGL = (() => { try { return !!document.createElement('canvas').getContext('webgl'); } catch (e) { return false; } })();
  if (slowNet || lowMemory || !hasWebGL) return;

  const VERSION = '14';
  const SCRIPTS = ['js/vendor/three.r134.min.js?v=' + VERSION, 'js/vendor/vanta.birds.min.js?v=' + VERSION];
  // Same rule Vanta uses to pick its CPU (phone) path, so the flock size matches the path.
  const isPhone = () => /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || innerWidth < 600;

  const PALETTE = {
    'dark-theme': { color1: 0x2f7bff, color2: 0x8fd0ff },   // electric blue → ice
    'light-theme': { color1: 0x1747b8, color2: 0x2f7bff },  // deep blue → electric, readable on pearl
  };

  let effect = null, loading = null, wanted = false, quantity = 0;

  const motionAllowed = () => !reducedMQ.matches && !forcedMQ.matches && !root.classList.contains('motion-paused');
  const shouldRun = () => motionAllowed() && !document.hidden;
  const theme = () => (document.body.classList.contains('light-theme') ? 'light-theme' : 'dark-theme');

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.async = false; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  function loadLibraries() {
    if (!loading) loading = SCRIPTS.reduce((p, src) => p.then(() => loadScript(src)), Promise.resolve());
    return loading;
  }

  function create() {
    if (!window.VANTA || !window.VANTA.BIRDS || !window.THREE) return;
    const phone = isPhone();
    if (!quantity) quantity = phone ? 3 : 4; // phone: 48 CPU birds · desktop: 16×16 = 256 GPU birds
    const colors = PALETTE[theme()];
    effect = window.VANTA.BIRDS({
      el: layer,
      THREE: window.THREE,
      mouseControls: true,
      touchControls: true,
      gyroControls: false,
      minHeight: 200,
      minWidth: 200,
      // Vanta renders at devicePixelRatio / scale. Desktop: 0.75x on standard screens, 1x CSS px on high-density ones.
      scale: (devicePixelRatio || 1) / Math.min(1, 0.75 * (devicePixelRatio || 1)),
      scaleMobile: Math.min(2, Math.max(1, (devicePixelRatio || 1) / 1.5)), // cap phone render resolution at ~1.5×
      backgroundColor: 0x03060f,
      backgroundAlpha: 0,                 // transparent: the aurora shows through
      color1: colors.color1,
      color2: colors.color2,
      colorMode: 'lerpGradient',
      quantity,
      birdSize: phone ? 1.3 : 1.15,
      wingSpan: 24,
      speedLimit: 4,
      separation: 34,
      alignment: 22,
      cohesion: 24,
    });
    if (!effect || !effect.renderer) { effect = null; return; }
    layer.classList.add('is-ready');
    watch();
  }

  // Vanta's destroy() leaves the WebGL context alive; release it properly.
  function teardown() {
    if (!effect) return;
    const r = effect.renderer;
    try { effect.destroy(); } catch (e) { /* already gone */ }
    if (r) { try { r.dispose(); r.forceContextLoss(); } catch (e) { /* ignore */ } }
    effect = null;
    cancelAnimationFrame(watchRaf); clearTimeout(probeTimer);
  }

  function pause() {
    if (!effect) return;
    cancelAnimationFrame(effect.req); effect.req = null;
    cancelAnimationFrame(watchRaf); clearTimeout(probeTimer);
  }
  function resume() {
    if (!effect) return create();
    if (effect.req) return;
    effect.last = performance.now();     // no jump after a pause
    effect.animationLoop();
  }

  /* PerformanceController: measure what the flock itself costs. After a warm-up,
     compare frame times with the birds running and briefly paused (the aurora and
     the glass blur keep running either way). If the birds add more than ~20% to
     the frame time, rebuild once with a quarter of the birds. A device that is
     simply slow overall (aurora + glass) is not the flock's fault and keeps it. */
  let watchRaf = 0, downgraded = false, probeTimer = 0;
  function sampleFrames(n) {
    return new Promise(resolve => {
      let count = 0, sum = 0, last = performance.now();
      watchRaf = requestAnimationFrame(function tick(now) {
        sum += Math.min(now - last, 100); last = now;
        if (++count >= n) resolve(sum / count); else watchRaf = requestAnimationFrame(tick);
      });
    });
  }
  function watch() {
    if (downgraded || quantity <= 2) return;
    clearTimeout(probeTimer);
    probeTimer = setTimeout(async () => {
      const e = effect;
      if (!e || !e.req || document.hidden) return;
      const withBirds = await sampleFrames(90);
      if (effect !== e || !e.req) return;
      cancelAnimationFrame(e.req); e.req = null;            // brief pause, invisible: birds hold still
      const without = await sampleFrames(30);
      if (effect !== e) return;
      if (motionAllowed() && !document.hidden) { e.last = performance.now(); e.animationLoop(); }
      if (withBirds > without * 1.2 && withBirds > 20) {
        downgraded = true; quantity -= 1;
        teardown(); create(); if (!shouldRun()) pause();
      }
    }, 4000);                                               // let shaders compile and the page settle first
  }

  function sync() {
    if (!shouldRun()) { pause(); return; }
    if (!wanted) return;
    if (effect) resume();
    else loadLibraries().then(() => { if (motionAllowed() && !effect) create(); }).catch(() => { /* stay without birds */ });
  }

  function start() {
    wanted = true;
    sync();
  }

  addEventListener('mh:motionchange', sync);
  document.addEventListener('visibilitychange', sync);
  reducedMQ.addEventListener?.('change', () => { if (reducedMQ.matches) { teardown(); layer.classList.remove('is-ready'); } else sync(); });
  forcedMQ.addEventListener?.('change', () => { if (forcedMQ.matches) { teardown(); layer.classList.remove('is-ready'); } else sync(); });
  addEventListener('mh:themechange', () => {
    if (!effect) return;
    teardown(); create();
    if (!shouldRun()) pause();
  });
  // Crossing the phone/desktop boundary changes Vanta's simulation path: rebuild.
  let phoneNow = isPhone();
  addEventListener('resize', () => {
    const p = isPhone();
    if (p === phoneNow) return;
    phoneNow = p; quantity = 0; downgraded = false;
    if (effect) { teardown(); create(); if (!shouldRun()) pause(); }
  });

  // Never compete with the first render: wait for load, then idle time.
  const later = () => (window.requestIdleCallback ? requestIdleCallback(start, { timeout: 3000 }) : setTimeout(start, 1500));
  if (document.readyState === 'complete') later(); else addEventListener('load', later, { once: true });

  window.__mhBirds = {
    get effect() { return effect; }, get quantity() { return quantity; },
    rebuild(q) { if (q) { quantity = q; downgraded = true; } teardown(); create(); if (!shouldRun()) pause(); },
  };
})();
