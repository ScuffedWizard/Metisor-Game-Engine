// Metisor — Mid-tier layer: scroll palette, CPU dither-smoke (no WebGL fluid), dither fields, marquee, decode text.
// (derived from the High layer; lighter by design)
// Drop-in: load AFTER high-fx.js. Self-contained; touches no existing file's logic.
// Adds: halftone/dither fluid cursor smoke (shaders.com-404 style, WebGL),
// GitHub-style animated dither dot fields, scroll-reactive marquees, text decode
// glitch, cursor spotlights, click ripples, aurora blobs, ambient CSS motion.
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const world = null;
  const nav = document.getElementById('siteNav');
  const fine = window.matchMedia('(pointer: fine)').matches;
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  /* ======================================================================
     PALETTE — one scroll-driven colour system for the whole page.
     Top of page = original blue/violet; bottom = lime green. Change END_SHIFT
     (degrees of hue travel) or BASE to retune. Drives CSS vars --grad-1..3 so
     everything in style.css that uses them follows; hard-coded colours (glass
     canvases, particles, load grid, world shader) follow via --mx-hue filter.
     ====================================================================== */
  const END_SHIFT = -150;
  const BASE = [[224, 100, 64], [258, 90, 66], [270, 96, 76]];       // h, s%, l%
  const hsl = (h, s, l) => { h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    return [f(0), f(8), f(4)]; };
  const hex = (c) => '#' + c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  const rgb = (c, lift) => 'rgb(' + c.map((v) => Math.round((v + (1 - v) * lift) * 255)).join(',') + ')';
  const lum = (c) => { const f = (v) => (v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4));
    return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const cr = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  const PAL = { shift: 1e9, c: [], ver: 0 };
  let palSmooth = 0;
  function updatePalette(force) {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const target = END_SHIFT * Math.min(1, Math.max(0, scrollY / max));
    palSmooth += (target - palSmooth) * .08;
    const sh = Math.round(palSmooth);
    if (!force && sh === PAL.shift) return;
    PAL.shift = sh; PAL.ver++;
    PAL.c = BASE.map(([h, sa, l]) => hsl(h + sh, sa, l));
    const st = document.documentElement.style;
    st.setProperty('--grad-1', hex(PAL.c[0]));
    st.setProperty('--grad-2', hex(PAL.c[1]));
    st.setProperty('--grad-3', hex(PAL.c[2]));
    st.setProperty('--mx-hue', sh + 'deg');
    // pick whichever of white / near-black text reads better on the button gradient
    const L0 = lum(PAL.c[0]), L1 = lum(PAL.c[1]);
    const white = Math.min(cr(1, L0), cr(1, L1)), dk = Math.min(cr(.005, L0), cr(.005, L1));
    st.setProperty('--mx-on', white < 3.4 && dk > white ? '#0B1400' : '#FFFFFF');
    window.MX_HUE = sh;                                             // glass.js adds this to each card's hue
  }
  document.documentElement.classList.toggle('mx-glass-native', !!window.MX_GLASS);   // patched glass.js present?
  updatePalette(true);
  (function palLoop() { requestAnimationFrame(palLoop); updatePalette(false); })();

  /* ======================================================================
     0. CSS — ambient motion that never stops (uses `translate`, so it does
        not fight high-fx.js, which owns `transform` on .jiggle-glass nodes)
     ====================================================================== */
  const css = document.createElement('style');
  css.textContent = `
  @property --mx-a { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
  @keyframes mxSpin  { to { --mx-a: 360deg; } }
  @keyframes mxFloat { 0%,100% { translate: 0 0; } 50% { translate: 0 -9px; } }
  @keyframes mxFloat2{ 0%,100% { translate: 0 -4px; } 50% { translate: 0 6px; } }
  @keyframes mxShine { 0% { background-position: 180% 0; } 60%,100% { background-position: -80% 0; } }
  @keyframes mxPing  { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--grad-2) 65%, transparent); } 70%,100% { box-shadow: 0 0 0 9px transparent; } }
  @keyframes mxDrift { 0% { translate: -6vw -4vh; scale: 1; } 100% { translate: 8vw 7vh; scale: 1.25; } }
  @keyframes mxRip   { from { transform: scale(1); opacity: .85; } to { transform: scale(16); opacity: 0; } }
  @keyframes mxTurn  { to { rotate: 360deg; } }
  @keyframes mxSweep { 0% { translate: -130% 0; } 55%,100% { translate: 130% 0; } }

  .landing-aura { background: radial-gradient(circle, color-mix(in srgb, var(--grad-1) 16%, transparent) 0%, color-mix(in srgb, var(--grad-2) 11%, transparent) 45%, transparent 72%) !important; }
  .mx-ht { position: fixed; inset: 0; width: 100vw; height: 100vh; z-index: 45; pointer-events: none; }
  .mx-dots { position: absolute; inset: 0; width: 100%; height: 100%; z-index: -1; pointer-events: none; }
  .get-metisor__dots { display: none; }

  /* everything floats, at different tempos */
  .glass-card, .get-metisor__visual { animation: mxFloat 7s ease-in-out infinite; }
  .tier, .builders__col, .roadmap-note, .strip__item { animation: mxFloat2 8s ease-in-out infinite; }
  .glass-grid > :nth-child(2), .tiers > :nth-child(2), .strip > :nth-child(2n) { animation-delay: -2.6s; animation-duration: 9s; }
  .glass-grid > :nth-child(3), .tiers > :nth-child(3), .strip > :nth-child(3n) { animation-delay: -5.1s; animation-duration: 6.5s; }
  .builders__col:nth-child(2) { animation-delay: -3.5s; }

  /* live status dot on every eyebrow */
  .hero__eyebrow::before, .core-hero__eyebrow::before, .pipeline__eyebrow::before,
  .builders__eyebrow::before, .get-metisor__eyebrow::before {
    content: ''; display: inline-block; width: 7px; height: 7px; margin-right: 9px; border-radius: 50%;
    vertical-align: middle; background: var(--grad-2); animation: mxPing 1.8s ease-out infinite; }

  /* primary buttons: spinning conic aura + periodic shine */
  .btn { position: relative; }
  .btn--primary { isolation: isolate; }
  .btn--primary::before { content: ''; position: absolute; inset: -3px; border-radius: inherit; z-index: -1;
    background: conic-gradient(from var(--mx-a), var(--grad-1), var(--grad-2), var(--grad-3), var(--grad-1));
    filter: blur(9px); opacity: .75; animation: mxSpin 3s linear infinite; }
  .btn--primary::after { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
    background: linear-gradient(110deg, transparent 30%, rgba(255,255,255,.6) 50%, transparent 70%);
    background-size: 250% 100%; mix-blend-mode: overlay; animation: mxShine 3.2s ease-in-out infinite; }
  .mx-ripple { position: absolute; width: 10px; height: 10px; margin: -5px 0 0 -5px; border-radius: 50%;
    border: 2px solid var(--grad-2); pointer-events: none; animation: mxRip .75s ease-out forwards; }

  /* cursor spotlight + sweeping sheen on cards */
  .mx-spot { position: relative; }
  .mx-spot::before { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; z-index: 3;
    background: radial-gradient(280px circle at var(--sx, 50%) var(--sy, 50%), color-mix(in srgb, var(--grad-2) 22%, transparent), transparent 62%);
    opacity: 0; transition: opacity .3s ease; }
  .theme-dark .mx-spot::before { background: radial-gradient(280px circle at var(--sx, 50%) var(--sy, 50%), color-mix(in srgb, var(--grad-1) 24%, transparent), transparent 62%); }
  .mx-spot:hover::before { opacity: 1; }
  /* reveal: add blur-in on top of the existing fade/translate */
  .reveal:not(.reveal--visible) { filter: blur(10px); }
  .reveal { transition-property: opacity, transform, filter; }

  /* palette overrides for colours hard-coded in style.css / other scripts */
  html:not(.mx-glass-native) .glass-card__canvas { filter: hue-rotate(var(--mx-hue, 0deg)) saturate(.85); }
  #buildersCanvas, #loadGrid { filter: hue-rotate(var(--mx-hue, 0deg)); }
  .ai-trigger { background: linear-gradient(135deg, var(--grad-1), var(--grad-2)) !important; }
  .m-scroll-progress { background: linear-gradient(90deg, var(--grad-1), var(--grad-2), var(--grad-3)) !important; }
  .m-tier-switch a.is-active { background: linear-gradient(120deg, var(--grad-1), var(--grad-2)) !important; }
  .btn--primary, .nav__link--cta, .nav--dark .nav__link--cta, .ai-trigger, .m-tier-switch a.is-active { color: var(--mx-on, #fff) !important; }
  #siteNav { --nav-accent: var(--grad-1) !important; }
  .btn--primary { box-shadow: 0 8px 24px -8px color-mix(in srgb, var(--grad-2) 60%, transparent); }
  .btn--primary:hover { box-shadow: 0 12px 28px -8px color-mix(in srgb, var(--grad-2) 70%, transparent); }
  .glass-card { box-shadow: 0 20px 50px -20px color-mix(in srgb, var(--grad-2) 30%, transparent); }
  .roadmap-note__badge { background: color-mix(in srgb, var(--grad-2) 12%, transparent); }
  .builders__tag { background: color-mix(in srgb, var(--grad-3) 12%, transparent); }
  .get-metisor__visual { box-shadow: 0 30px 70px -30px color-mix(in srgb, var(--grad-2) 40%, transparent); }
  .get-metisor__glow { background-image: linear-gradient(120deg, var(--grad-1), var(--grad-2), var(--grad-3), var(--grad-1)); }
  ::selection { background: color-mix(in srgb, var(--grad-1) 25%, transparent); }

  /* marquees */
  .mx-marquee { position: relative; overflow: hidden; padding: 26px 0; white-space: nowrap; user-select: none;
    -webkit-mask-image: linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent);
            mask-image: linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent); }
  .theme-dark .mx-marquee { color: #F4F4F3; } .theme-light .mx-marquee { color: #0E0E10; }
  .mx-marquee__track { display: flex; width: max-content; align-items: center; will-change: transform; }
  .mx-marquee b { font-size: clamp(34px, 5.4vw, 72px); font-weight: 700; letter-spacing: -0.03em; padding: 0 .35em;
    color: transparent; -webkit-text-stroke: 1.2px currentColor; }
  .mx-marquee b:nth-child(4n+1) { -webkit-text-stroke: 0; background: linear-gradient(100deg, var(--grad-1), var(--grad-3));
    -webkit-background-clip: text; background-clip: text; }
  .mx-marquee i { display: inline-block; font-style: normal; font-size: clamp(22px, 3vw, 40px); color: var(--grad-2);
    animation: mxTurn 6s linear infinite; }
  `;
  document.head.appendChild(css);

  /* shared pointer state */
  const P = { x: innerWidth / 2, y: innerHeight / 2, nx: 0.5, ny: 0.5, last: 0 };
  addEventListener('pointermove', (e) => {
    P.x = e.clientX; P.y = e.clientY;
    P.nx = e.clientX / innerWidth; P.ny = 1 - e.clientY / innerHeight;
    P.last = performance.now();
  }, { passive: true });

  /* ======================================================================
     2. Dither smoke on the CPU: 128x72 velocity/density grid, drawn as the same
        checkerboard dot lattice with ordered-dither thresholds. Sits above the
        page (Mid sections are opaque) at low alpha so text stays readable.
     ====================================================================== */
  (function smoke() {
    const cv = document.createElement('canvas');
    cv.className = 'mx-ht';
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d');
    const GW = 128, GH = 72, N = GW * GH;
    let d = new Float32Array(N), d2 = new Float32Array(N);
    let vx = new Float32Array(N), vy = new Float32Array(N), vx2 = new Float32Array(N), vy2 = new Float32Array(N);
    const B8 = (x, y) => { x &= 7; y &= 7; let r = 0;   // ordered-dither threshold 0..1
      for (let i = 0; i < 3; i++) r = (r << 2) | ((((x ^ y) >> i) & 1) << 1) | ((y >> i) & 1);
      return r / 64; };
    let W = 0, H = 0, cell = 0, last = null, dark = 0, wasIdle = true, ax = .5, ay = .5;
    function resize() {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cell = Math.max(8, Math.round(W / 160));        // dot pitch in CSS px
    }
    addEventListener('resize', resize); resize();
    const sample = (arr, x, y) => {                    // bilinear, clamped
      x = x < 0 ? 0 : x > GW - 1.001 ? GW - 1.001 : x; y = y < 0 ? 0 : y > GH - 1.001 ? GH - 1.001 : y;
      const i = x | 0, j = y | 0, fx = x - i, fy = y - j, k = j * GW + i;
      return (arr[k] * (1 - fx) + arr[k + 1] * fx) * (1 - fy) + (arr[k + GW] * (1 - fx) + arr[k + GW + 1] * fx) * fy; };
    function step(t, tx, ty, str) {
      // splat along cursor segment, drag velocity
      const gx0 = ax * GW, gy0 = (1 - ay) * GH, gx1 = tx * GW, gy1 = (1 - ty) * GH;
      const dx = gx1 - gx0, dy = gy1 - gy0, len = Math.max(1, Math.hypot(dx, dy)), n = Math.ceil(len);
      for (let s = 0; s <= n; s++) {
        const cx = gx0 + dx * s / n, cy = gy0 + dy * s / n, R = 4.2;
        for (let j = Math.max(0, (cy - R) | 0); j < Math.min(GH, cy + R); j++)
          for (let i = Math.max(0, (cx - R) | 0); i < Math.min(GW, cx + R); i++) {
            const w = 1 - Math.hypot(i - cx, j - cy) / R; if (w <= 0) continue;
            const k = j * GW + i;
            d[k] = Math.min(1, d[k] + w * .08 * str);
            vx[k] += dx * w * .012; vy[k] += dy * w * .012;
          }
      }
      ax = tx; ay = ty;
      // advect (semi-Lagrangian) + diffuse + buoyancy + friction
      for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) {
        const k = j * GW + i, sx = i - vx[k] * 1.6, sy = j - vy[k] * 1.6;
        const dn = (d[k - 1] + d[k + 1] + d[k - GW] + d[k + GW]) * .25;
        d2[k] = Math.max(0, (sample(d, sx, sy) * .7 + dn * .3) * .985 - .0035);
        const ang = Math.sin(i * .21 + t * .8) * Math.cos(j * .17 - t * .6) * 6.283;
        vx2[k] = (sample(vx, sx, sy) + Math.cos(ang) * .018 * d[k]) * .975;
        vy2[k] = (sample(vy, sx, sy) - .01 * d[k] + Math.sin(ang) * .018 * d[k]) * .975;   // y grows downward: negative = rises
      }
      let q = d; d = d2; d2 = q; q = vx; vx = vx2; vx2 = q; q = vy; vy = vy2; vy2 = q;
    }
    function frame(now) {
      requestAnimationFrame(frame);
      if (document.hidden) return;
      const t = now * .001, idle = !fine || now - P.last > 1400;
      let tx, ty, str;
      if (idle) { tx = .5 + .34 * Math.sin(t * .65) + .08 * Math.sin(t * 1.9); ty = .5 + .27 * Math.sin(t * .47 + 1.3); str = .55; }
      else { tx = P.nx; ty = P.ny; str = 1; }
      if (idle !== wasIdle) { ax = tx; ay = ty; wasIdle = idle; }
      step(t, tx, ty, str);
      dark += ((nav && nav.classList.contains('nav--dark') ? 1 : 0) - dark) * .08;
      ctx.clearRect(0, 0, W, H);
      const lift = .4 * dark, c1 = PAL.c[0], c2 = PAL.c[2];
      const col = (v) => 'rgb(' + [0, 1, 2].map((i) => { const m = c1[i] + (c2[i] - c1[i]) * v; return Math.round((m + (1 - m) * lift) * 255); }).join(',') + ')';
      ctx.fillStyle = col(.3);
      for (let y = 0, row = 0; y < H; y += cell, row++) {
        const gy = Math.min(GH - 1, (y / H) * GH | 0);
        for (let x = (row & 1) * cell, ci = 0; x < W; x += cell * 2, ci++) {      // offset rows -> X lattice
          const gx = Math.min(GW - 1, (x / W) * GW | 0), v = d[gy * GW + gx];
          if (v < .05 || v < B8(ci, row) * .9 + .04) continue;                    // ordered dither
          const r = (.2 + .2 * v) * cell;
          ctx.globalAlpha = Math.min(.5, .22 + .3 * v);
          ctx.beginPath(); ctx.arc(x + cell / 2, y + cell / 2, r, 0, 6.283); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
    requestAnimationFrame(frame);
  })();

  /* ======================================================================
     3. GitHub-style animated dither dot fields (2D canvas, pointer reactive)
     ====================================================================== */
  const waves = [];
  function grad(w) {
    if (!w.W) return;
    const g = w.ctx.createLinearGradient(0, 0, w.W, 0), lift = w.dark ? .3 : 0;
    g.addColorStop(0, rgb(PAL.c[0], lift)); g.addColorStop(.55, rgb(PAL.c[1], lift)); g.addColorStop(1, rgb(PAL.c[2], lift));
    w.grad = g; w.ver = PAL.ver;
  }
  function DotWave(host, focus) {
    if (!host) return;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.style.isolation = 'isolate';
    const c = document.createElement('canvas');
    c.className = 'mx-dots';
    host.prepend(c);
    const w = { host, c, ctx: c.getContext('2d'), focus, step: 9, vis: false, W: 0, H: 0, grad: null,
                dark: !!host.closest('.theme-dark') };
    const size = () => {
      const W = host.clientWidth, H = host.clientHeight;
      if (!W || !H) return;
      c.width = W; c.height = H; w.W = W; w.H = H;
      grad(w);
    };
    new ResizeObserver(size).observe(host);
    new IntersectionObserver((e) => { w.vis = e[0].isIntersecting; }).observe(host);
    size();
    waves.push(w);
  }
  DotWave(document.getElementById('landing'), 'r');       // full-width sections, not the narrow content boxes
  DotWave(document.getElementById('get-metisor'), 'b');

  let wf = 0;
  function drawWaves(now) {
    requestAnimationFrame(drawWaves);
    if ((wf++ & 1) || document.hidden) return;         // ~30fps is plenty for dither
    const t = now * 0.001;
    for (const w of waves) {
      if (!w.vis || !w.W) continue;
      if (w.ver !== PAL.ver) grad(w);
      const { ctx, W, H, step, focus } = w;
      const r = w.host.getBoundingClientRect();
      const ys = Math.max(0, Math.floor(-r.top / step) * step), ye = Math.min(H, innerHeight - r.top + step);
      if (ye <= ys) continue;                                  // only the part on screen is drawn
      ctx.clearRect(0, ys, W, ye - ys);
      ctx.fillStyle = w.grad;
      const mx = P.x - r.left, my = P.y - r.top;
      for (let y = ys + step / 2; y < ye; y += step) {
        const ny = y / H;
        for (let x = step / 2; x < W; x += step) {
          const nx = x / W;
          let base = focus === 'r' ? nx : focus === 'b' ? ny : focus === 'l' ? 1 - nx
                   : 1 - Math.min(1, Math.hypot(nx - .5, (ny - .5) * 1.2) * 1.7);
          base = Math.pow(base, 1.6) * 1.1;
          const wave = .5 + .5 * Math.sin(nx * 10 - t * 1.7 + Math.sin(ny * 7 + t * .9) * 1.5);
          const dx = x - mx, dy = y - my;
          const boost = Math.abs(dx) < 150 && Math.abs(dy) < 150 ? Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 150) : 0;
          const v = Math.min(1, base * (.25 + .75 * wave) + boost * .9);
          const s = Math.round(v * step * .8);
          if (s < 1) continue;
          ctx.globalAlpha = .15 + v * .55;
          ctx.fillRect((x - s / 2) | 0, (y - s / 2) | 0, s, s);
        }
      }
      ctx.globalAlpha = 1;
    }
  }
  requestAnimationFrame(drawWaves);

  /* ======================================================================
     4. Marquees — never stop; speed up with scroll velocity
     ====================================================================== */
  const WORDS = ['DirectX 12', 'Vulkan', 'Scales With Your Ideas', 'Windows 11', 'Experimental by design',
                 'Integrated → Workstation', 'Built from scratch', 'macOS · Linux soon'];
  const marquees = [];
  function addMarquee(after, reverse) {
    if (!after) return;
    const m = document.createElement('div');
    m.className = 'mx-marquee'; m.setAttribute('aria-hidden', 'true');
    const track = document.createElement('div');
    track.className = 'mx-marquee__track';
    const run = WORDS.map((w) => `<b>${w}</b><i>✦</i>`).join('');
    track.innerHTML = run + run;
    m.appendChild(track);
    after.after(m);
    const anim = track.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-50%)' }],
      { duration: 45000, iterations: Infinity, direction: reverse ? 'reverse' : 'normal' });
    marquees.push(anim);
  }
  addMarquee(document.querySelector('#landing .strip'), false);

  let lastY = scrollY, rate = 1;
  (function marqueeLoop() {
    requestAnimationFrame(marqueeLoop);
    const v = Math.abs(scrollY - lastY); lastY = scrollY;
    rate += ((1 + Math.min(7, v * .4)) - rate) * .1;
    marquees.forEach((a) => { a.playbackRate = rate; });
  })();

  /* ======================================================================
     5. Text decode / scramble — on reveal, on hover, and on a random timer
     ====================================================================== */
  const GL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/+*#';
  function scramble(el) {
    if (el._mx) return;
    const txt = el.dataset.mx || (el.dataset.mx = el.textContent);
    const n = txt.length; let f = 0;
    el._mx = setInterval(() => {
      f++;
      el.textContent = txt.split('').map((ch, i) =>
        ch === ' ' || i < (f * n) / 14 ? ch : GL[(Math.random() * GL.length) | 0]).join('');
      if (f >= 14) { clearInterval(el._mx); el._mx = 0; el.textContent = txt; }
    }, 34);
  }
  const decodeEls = $$('.hero__eyebrow,.core-hero__eyebrow,.pipeline__eyebrow,.builders__eyebrow,.get-metisor__eyebrow,' +
    '.tier__index,.glass-card__label,.strip__label,.strip__value,.roadmap-note__badge,.builders__tag')
    .filter((el) => el.children.length === 0 && el.textContent.trim());
  const decodeIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { scramble(e.target); decodeIO.unobserve(e.target); }
  }), { threshold: 0.6 });
  decodeEls.forEach((el) => {
    decodeIO.observe(el);
    const host = el.closest('.tier,.glass-card,.builders__col,.strip__item') || el;
    host.addEventListener('pointerenter', () => scramble(el));
  });
  setInterval(() => {
    const vis = decodeEls.filter((el) => { const r = el.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; });
    if (vis.length) scramble(vis[(Math.random() * vis.length) | 0]);
  }, 1800);

  /* ======================================================================
     6. Spotlights + click ripples
     ====================================================================== */
  $$('.tier,.builders__col,.roadmap-note,.glass-card,.strip__item').forEach((el) => {
    el.classList.add('mx-spot');
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--sx', (e.clientX - r.left) + 'px');
      el.style.setProperty('--sy', (e.clientY - r.top) + 'px');
    }, { passive: true });
  });
  $$('.btn,.nav__link--cta').forEach((b) => {
    b.addEventListener('pointerdown', (e) => {
      const r = b.getBoundingClientRect();
      const s = document.createElement('span');
      s.className = 'mx-ripple';
      s.style.left = (e.clientX - r.left) + 'px'; s.style.top = (e.clientY - r.top) + 'px';
      b.appendChild(s);
      setTimeout(() => s.remove(), 800);
    });
  });
})();
