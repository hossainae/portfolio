/* =========================================================================
   MH Portfolio — live "Liquid Glass Aurora" background.
   One full-screen WebGL2 fragment shader (no library, no extra downloads):
   electric-blue silk ribbons drifting diagonally behind a frosted liquid-glass
   layer with chromatic edge dispersion, plus sparse light dust.
   - Hero: energy sits on the right, the left stays calm for the headline.
   - Scroll: the camera "travels" along the aurora: angle, height and hue
     (electric → azure → indigo) shift slowly; intensity drops behind content.
   - Pointer: gentle parallax. Theme: midnight (additive) or pearl (ink).
   Purely decorative: the canvas is aria-hidden and pointer-events:none. If
   WebGL2 is missing, data saving is on or memory is low, the CSS fallback
   (.bg-fallback) simply stays visible. Reduced motion / the pause button
   render one still frame.
   ========================================================================= */
const root = document.documentElement;
const canvas = document.getElementById('bg-canvas');
const reducedMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
const conn = navigator.connection || {};
const lowMemory = navigator.deviceMemory && navigator.deviceMemory <= 2;

const gl = canvas && !conn.saveData && !lowMemory
  ? canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false })
  : null;

if (!gl) root.classList.add('no-webgl');
else boot();

async function boot() {
  // Never compete with the hero/LCP: wait for load, then an idle slot.
  if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r, { once: true }));
  await new Promise(r => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 1200 }) : setTimeout(r, 250)));
  try { init(); } catch (e) { console.warn('[scene] disabled:', e); root.classList.add('no-webgl'); }
}

/* ---------------------------------------------------------------- GLSL -- */
const VS = `#version 300 es
in vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FS = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform vec2 uRes;
uniform float uTime, uScroll, uHero, uLight, uVel, uMobile;
uniform vec2 uPointer;

const vec3 NAVY_LO = vec3(0.012, 0.024, 0.059);   // #03060f
const vec3 NAVY_HI = vec3(0.020, 0.044, 0.118);
const vec3 ELEC    = vec3(0.184, 0.482, 1.000);   // #2f7bff
const vec3 ICE     = vec3(0.561, 0.816, 1.000);   // #8fd0ff
const vec3 INDIGO  = vec3(0.420, 0.360, 1.000);
const vec3 PEARL_LO = vec3(0.905, 0.928, 0.965);
const vec3 PEARL_HI = vec3(0.949, 0.961, 0.984);  // #f2f5fb

float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + 1.0), f.x), f.y);
}
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

// Scroll-driven key hue: electric → azure → indigo.
vec3 keyHue(float s){
  return mix(mix(ELEC, vec3(0.26, 0.64, 1.0), smoothstep(0.0, 0.55, s)), INDIGO, smoothstep(0.55, 1.0, s));
}

// Silk ribbons. q is in "flow space" (x along the flow, y across it).
// All ribbons share one spine so they read as a single flowing aurora; each
// twists, and where it turns edge-on it narrows, brightens and shows a fold.
vec3 ribbons(vec2 q, float t, float warp, vec3 key){
  vec3 col = vec3(0.0);
  float x = q.x;
  float spine = 0.21 * sin(x * 1.9 + t * 0.12) + 0.07 * sin(x * 3.8 - t * 0.19) + warp * 0.08;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float ph = fi * 1.9;
    float yc = spine + (fi - 1.5) * 0.075 + 0.05 * sin(x * 2.1 + t * 0.23 + ph);
    float tw = sin(x * 1.3 + t * 0.15 + ph);
    float w = 0.035 + 0.13 * abs(tw);              // apparent half-width
    float d = q.y - yc;
    float u = d / w;
    float body = exp(-u * u * 1.2);                // broad translucent sheet
    float e = abs(u) - 0.85;
    float edge = exp(-e * e * 18.0);               // soft luminous edges
    float ft = 1.0 - abs(tw); ft *= ft; ft *= ft;
    float fold = exp(-d * d * 6000.0) * ft;        // bright fold where it turns edge-on
    float threads = 0.8 + 0.2 * sin(u * 6.0 + x * 4.0 + t * 0.3);
    float m = sqrt(0.06 / w);                       // narrower → brighter
    float sheen = 0.6 + 0.4 * sin(x * 2.2 - t * 0.45 + ph);
    vec3 c = mix(ELEC, ICE, 0.25 + 0.35 * sin(x * 1.3 + ph + t * 0.12));
    c = mix(c, key, 0.35);
    c = mix(c, INDIGO, smoothstep(0.3, 1.0, sin(x * 0.9 - ph * 0.7 + t * 0.09)) * 0.45);
    col += c * (body * 0.34 * threads + edge * 0.34) * m * sheen
         + mix(c, ICE, 0.6) * fold * 0.75;
  }
  return col;
}

void main(){
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = frag / uRes;
  vec2 p = (frag - 0.5 * uRes) / uRes.y;           // aspect-correct, centred
  float t = uTime;
  float aspect = uRes.x / uRes.y;

  // ---- backdrop
  vec3 bg = mix(NAVY_LO, NAVY_HI, smoothstep(0.0, 1.0, uv.y));
  vec3 bgL = mix(PEARL_LO, PEARL_HI, uv.y);
  vec3 key = keyHue(uScroll);

  // ---- camera travelling along the aurora with scroll
  float ang = mix(0.30 + 0.18 * sin(uScroll * 7.0), 0.62, uHero) - uMobile * 0.20;
  float lift = mix(0.20 * sin(uScroll * 9.4 + 1.2), -0.17, uHero);
  lift += uMobile * 0.35 * uHero;                   // phones: portrait sits above the text, so the band flows behind it
  vec2 par = uPointer * vec2(0.035, 0.025);
  vec2 q = rot(ang) * (p - vec2(0.16 * aspect * uHero * (1.0 - uMobile), lift) - par);
  q.x *= 0.92;
  q.x += uScroll * 2.4;                             // drift along the flow as you scroll

  // one shared domain warp (liquid motion)
  float warp = vnoise(q * 1.7 + vec2(t * 0.06, -t * 0.04)) - 0.5;
  warp += 0.5 * (vnoise(q * 3.9 - vec2(t * 0.09, 0.0)) - 0.5);

  // ---- frosted glass dispersion: one ribbon evaluation; the red/blue fringe is
  // taken from the screen-space gradient across the flow (cheap chromatic split).
  vec3 a = ribbons(q, t, warp, key);
  vec2 nrm = rot(-ang) * vec2(0.0, 1.0);
  float lum = a.g;
  float grad = dot(vec2(dFdx(lum), dFdy(lum)), nrm);
  float disp = (2.2 + 2.0 * uVel) * (uRes.y / 900.0);
  a.r = max(a.r + grad * disp, 0.0);
  a.b = max(a.b - grad * disp, 0.0);
  a *= (1.0 + uVel * 0.35) * mix(1.0, 1.25, uHero);

  // ---- composition masks
  float calmLeft = mix(0.16, 1.0, smoothstep(-0.55, 0.12, p.x + p.y * 0.40)); // hero: headline side stays calm
  float heroMask = mix(1.0, mix(calmLeft, 0.6, uMobile), uHero);
  float ends = smoothstep(-0.5 * aspect - 0.25, -0.5 * aspect + 0.35, p.x) ;  // enters softly from the left edge
  float behindContent = mix(0.5, 1.0, uHero);                         // dimmer behind body content
  a *= heroMask * mix(0.65, 1.0, ends) * behindContent * mix(1.0, 0.8, uMobile);

  // soft volumetric glow that follows the band
  float py = q.y - warp * 0.05;                     // (pow() is undefined for negative bases)
  float pool = exp(-py * py * 9.0) * (0.55 + 0.45 * heroMask);
  vec3 glow = key * pool * 0.10 * behindContent;

  // ---- light dust
  vec2 g = p * 64.0 + vec2(0.0, -t * 0.35);
  vec2 gi = floor(g);
  float star = step(0.991, h21(gi)) * smoothstep(0.32, 0.0, length(fract(g) - 0.5));
  star *= 0.5 + 0.5 * sin(t * 1.4 + h21(gi + 7.0) * 40.0);
  vec3 dust = ICE * star * 0.45 * mix(0.6, 1.0, heroMask);

  // ---- frosted grain of the glass layer
  float grain = (h21(frag + fract(t) * 91.0) - 0.5) * 0.012;

  // dark (additive light)
  vec3 cd = bg + glow + a + dust;
  float vig = smoothstep(1.35, 0.25, length(p * vec2(0.85, 1.15)));
  cd *= mix(0.62, 1.0, vig);
  cd = 1.0 - exp(-cd * 1.35);                        // filmic-ish tonemap
  cd += grain;

  // light (ink on pearl)
  float ink = clamp(dot(a, vec3(0.30, 0.45, 0.25)) * 0.85, 0.0, 0.5);
  vec3 inkCol = mix(vec3(0.07, 0.29, 0.88), vec3(0.24, 0.22, 0.86), smoothstep(0.5, 1.0, uScroll));
  vec3 cl = mix(bgL, inkCol, ink) + vec3(1.0) * clamp(a.b - 0.9, 0.0, 0.25) * 0.4;
  cl = mix(cl, cl * vec3(0.93, 0.95, 1.0), pool * 0.25);
  cl += grain * 0.5;

  fragColor = vec4(mix(cd, cl, uLight), 1.0);
}`;

/* ---------------------------------------------------------------- init -- */
function init() {
  const compile = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  let prog, U = {};
  function build() {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    ['uRes', 'uTime', 'uScroll', 'uHero', 'uLight', 'uVel', 'uMobile', 'uPointer'].forEach(n => (U[n] = gl.getUniformLocation(prog, n)));
  }
  build();

  /* PerformanceController: the aurora is soft, so it can render below native
     resolution without visible loss. Start conservative, adapt from frame times. */
  const coarse = matchMedia('(pointer: coarse)').matches;
  const isMobile = () => innerWidth < 760;
  const MIN_SCALE = 0.55;
  // Soft imagery: sub-native resolution is invisible. Re-evaluated on resize.
  const maxScale = () => Math.min(devicePixelRatio || 1, coarse || isMobile() ? 0.65 : 0.85);
  let scale = maxScale();

  const S = {
    time: 8.0, scroll: 0, scrollTarget: 0, hero: 1, heroTarget: 1,
    light: document.body.classList.contains('light-theme') ? 1 : 0, lightTarget: 0,
    vel: 0, px: 0, py: 0, tx: 0, ty: 0, mobile: isMobile() ? 1 : 0,
  };
  S.lightTarget = S.light;

  function resize() {
    scale = Math.min(scale, maxScale());
    const cssW = canvas.clientWidth || innerWidth, cssH = canvas.clientHeight || innerHeight;
    const w = Math.max(1, Math.round(cssW * scale)), h = Math.max(1, Math.round(cssH * scale));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    S.mobile = isMobile() ? 1 : 0;
    readScroll();
  }

  const hero = document.getElementById('home');
  function readScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    S.scrollTarget = max > 0 ? Math.min(1, scrollY / max) : 0;
    const hb = hero ? hero.getBoundingClientRect().bottom : innerHeight;
    S.heroTarget = Math.max(0, Math.min(1, (hb - innerHeight * 0.25) / (innerHeight * 0.6)));
  }

  let lastY = scrollY;
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;          // a finger dragging to scroll is not a pointer to follow
    S.tx = (e.clientX / innerWidth) * 2 - 1; S.ty = -((e.clientY / innerHeight) * 2 - 1);
  }, { passive: true });
  addEventListener('scroll', () => {
    if (!running) return;                           // paused / reduced motion: the still frame stays put
    readScroll(); S.vel = Math.min(1, S.vel + Math.abs(scrollY - lastY) * 0.0015); lastY = scrollY;
  }, { passive: true });
  const onResize = () => { resize(); if (!running) renderOnce(); };
  if ('ResizeObserver' in window) new ResizeObserver(onResize).observe(canvas);
  addEventListener('resize', onResize);
  addEventListener('mh:themechange', e => { S.lightTarget = e.detail.theme === 'light-theme' ? 1 : 0; if (!running) { S.light = S.lightTarget; renderOnce(); } });

  /* render loop */
  let running = false, raf = 0, last = performance.now(), frames = 0, acc = 0;
  const motionAllowed = () => !reducedMQ.matches && !root.classList.contains('motion-paused');

  function frame(dt, animate) {
    const k = animate ? 1 - Math.pow(0.02, dt) : 1;
    if (animate) S.time += dt;
    S.scroll += (S.scrollTarget - S.scroll) * (animate ? Math.min(1, dt * 2.2) : 1);
    S.hero += (S.heroTarget - S.hero) * k;
    S.light += (S.lightTarget - S.light) * (animate ? Math.min(1, dt * 3) : 1);
    S.vel *= animate ? Math.pow(0.08, dt) : 0;
    S.px += (S.tx - S.px) * k * 0.5; S.py += (S.ty - S.py) * k * 0.5;

    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, S.time);
    gl.uniform1f(U.uScroll, S.scroll);
    gl.uniform1f(U.uHero, S.hero);
    gl.uniform1f(U.uLight, S.light);
    gl.uniform1f(U.uVel, S.vel);
    gl.uniform1f(U.uMobile, S.mobile);
    gl.uniform2f(U.uPointer, S.px, S.py);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop() {
    raf = requestAnimationFrame(loop);
    const now = performance.now(); const dt = Math.min((now - last) / 1000, 0.05); last = now;
    frame(dt, true);
    monitor(dt);
  }
  function renderOnce() { frame(0, false); }
  function start() { if (running || document.hidden) return; running = true; last = performance.now(); loop(); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function sync() { if (motionAllowed() && !document.hidden) { readScroll(); lastY = scrollY; start(); } else { stop(); renderOnce(); } }

  function monitor(dt) {
    acc += dt; frames++;
    if (frames < 90) return;
    const avg = acc / frames; frames = 0; acc = 0;
    if (avg > 0.022 && scale > MIN_SCALE) { scale = Math.max(MIN_SCALE, scale - 0.1); resize(); }
    else if (avg < 0.0135 && scale < maxScale()) { scale = Math.min(maxScale(), scale + 0.1); resize(); }
  }

  document.addEventListener('visibilitychange', sync);
  reducedMQ.addEventListener?.('change', sync);
  addEventListener('mh:motionchange', sync);

  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); root.classList.remove('webgl-ready'); }, false);
  canvas.addEventListener('webglcontextrestored', () => { build(); resize(); root.classList.add('webgl-ready'); sync(); }, false);

  resize();
  S.scroll = S.scrollTarget; S.hero = S.heroTarget;
  renderOnce();
  root.classList.add('webgl-ready');
  sync();
  window.__mhScene = { get scale() { return scale; }, state: S };
}
