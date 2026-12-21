// Metisor — High-tier "everything moves" layer.
// Drop-in: load AFTER high-fx.js. Self-contained; touches no existing file's logic.
// Adds: halftone/dither fluid cursor smoke (shaders.com-404 style, WebGL),
// GitHub-style animated dither dot fields, scroll-reactive marquees, text decode
// glitch, cursor spotlights, click ripples, aurora blobs, ambient CSS motion.
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const world = document.getElementById('highWorldCanvas');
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

  .mx-aurora { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }
  .mx-aurora i { position: absolute; width: 46vw; height: 46vw; border-radius: 50%; opacity: .26;
    background: var(--grad-1); filter: blur(80px);
    animation: mxDrift 13s ease-in-out infinite alternate; }
  .mx-aurora i:nth-child(1) { left: -8vw; top: -10vh; }
  .mx-aurora i:nth-child(2) { background: var(--grad-2); right: -10vw; top: 30vh; animation-duration: 17s; animation-delay: -5s; filter: blur(95px); }
  .mx-aurora i:nth-child(3) { background: var(--grad-3); left: 30vw; bottom: -22vh; animation-duration: 21s; animation-delay: -9s; opacity: .2; }
  .mx-ht { position: fixed; inset: 0; width: 100vw; height: 100vh; z-index: 0; pointer-events: none; }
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
  #buildersCanvas, #loadGrid, #highWorldCanvas { filter: hue-rotate(var(--mx-hue, 0deg)); }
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

  /* ======================================================================
     1. Aurora blobs (tinted by the active section's accent colour)
     ====================================================================== */
  const aurora = document.createElement('div');
  aurora.className = 'mx-aurora';
  aurora.innerHTML = '<i></i><i></i><i></i>';
  if (world) world.after(aurora); else document.body.prepend(aurora);
  /* shared pointer state */
  const P = { x: innerWidth / 2, y: innerHeight / 2, nx: 0.5, ny: 0.5, last: 0 };
  addEventListener('pointermove', (e) => {
    P.x = e.clientX; P.y = e.clientY;
    P.nx = e.clientX / innerWidth; P.ny = 1 - e.clientY / innerHeight;
    P.last = performance.now();
  }, { passive: true });

  /* ======================================================================
     2. Halftone / dither fluid smoke (WebGL) — cursor drags a smoky trail
        that is quantised into a rotated dot-grid + Bayer dither. When the
        cursor is idle a ghost pointer keeps painting, so it never freezes.
     ====================================================================== */
  const burst = { x: .5, y: .5, r: 0, a: 0 };
  addEventListener('pointerdown', (e) => {
    burst.x = e.clientX / innerWidth; burst.y = 1 - e.clientY / innerHeight; burst.r = 0; burst.a = .9;
  }, { passive: true });

  (function halftone() {
    const cv = document.createElement('canvas');
    cv.className = 'mx-ht';
    aurora.after(cv);
    const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;

    const VS = 'attribute vec2 a;varying vec2 v_uv;void main(){v_uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
    const COMMON = `
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}`;

    const SIM = `precision highp float;
      varying vec2 v_uv;
      uniform sampler2D u_prev;
      uniform vec2 u_a,u_b,u_bp;
      uniform float u_asp,u_t,u_str,u_br,u_ba;
      ${COMMON}
      const float VM=.012;                                // max velocity (uv/frame) -> r=density, g,b=velocity
      const float Z=127./255.;                            // exact encoded zero
      void main(){
        vec2 asp=vec2(u_asp,1.);
        vec2 vel=(texture2D(u_prev,v_uv).gb-Z)*VM*2.;
        vec2 s=v_uv-vel*2.2;                              // semi-Lagrangian advection = inertia
        float e=1./256.;
        vec4 a=texture2D(u_prev,s);
        vec4 nb=(texture2D(u_prev,s+vec2(e,0.))+texture2D(u_prev,s-vec2(e,0.))
                +texture2D(u_prev,s+vec2(0.,e))+texture2D(u_prev,s-vec2(0.,e)))*.25;
        vec4 m=mix(a,nb,.3);                              // diffusion
        float d=m.r;
        vec2 v=(m.gb-Z)*VM*2.;
        float ang=n(v_uv*4.+vec2(u_t*.1,-u_t*.07))*12.566;
        v+=(vec2(cos(ang),sin(ang))*.0005+vec2(0.,.00018))*d;   // turbulence + buoyancy (smoke rises)
        d=max(d*.988-.004,0.);
        vec2 p=v_uv*asp;
        vec2 pa=u_a*asp;
        vec2 ba=u_b*asp-pa;
        float k=clamp(dot(p-pa,ba)/max(dot(ba,ba),1e-6),0.,1.);
        float w=1.-smoothstep(0.,.09,length(p-pa-ba*k));
        v+=(u_b-u_a)*w*.55;                               // cursor drags the fluid along
        d+=w*u_str*.28;
        vec2 rd=(v_uv-u_bp)*asp;
        float ring=1.-smoothstep(0.,.03,abs(length(rd)-u_br));
        v+=normalize(rd+1e-5)/asp*ring*u_ba*.004;         // click shockwave pushes outward
        d+=ring*u_ba*.6;
        v=sign(v)*max(abs(v)-.00006,0.);                  // friction (subtractive so 8-bit can't stick)
        v=clamp(v*.985,-VM,VM);
        gl_FragColor=vec4(min(d,1.),v/(VM*2.)+Z,1.);
      }`;

    const REN = `precision highp float;
      varying vec2 v_uv;
      uniform sampler2D u_sim;
      uniform vec2 u_res;
      uniform float u_t,u_dark,u_cell;
      uniform vec3 u_c1,u_c2;
      uniform vec4 u_q[6];
      uniform float u_k[6];
      ${COMMON}
      float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
      float b2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}
      float b4(vec2 a){return b2(.5*a)*.25+b2(a);}
      float b8(vec2 a){return b4(.5*a)*.25+b2(a);}
      float quiet(vec2 uv){                              // calm the smoke where another dot/particle field lives
        float q=1.;
        for(int i=0;i<6;i++){
          vec4 r=u_q[i];
          vec2 e=smoothstep(r.xy-.03,r.xy+.03,uv)*(1.-smoothstep(r.zw-.03,r.zw+.03,uv));
          q*=1.-e.x*e.y*u_k[i];
        }
        return q;
      }
      float field(vec2 uv){
        float d=texture2D(u_sim,uv).r;
        vec2 q=uv*vec2(u_res.x/u_res.y,1.)*2.4;
        float f=fbm(q+vec2(u_t*.05,-u_t*.04)+d*.8);
        float fog=smoothstep(.38,.85,f)*.5*(.7+.3*sin(u_t*.7+uv.x*4.));
        return clamp(d+fog,0.,1.);
      }
      void main(){
        vec2 fc=gl_FragCoord.xy;
        vec2 g=fc/u_cell;                                  // square grid
        vec2 id=floor(g);
        float lat=1.-mod(id.x+id.y,2.);                    // checkerboard lattice: dot, gap, dot; next row offset -> X's
        vec2 gf=g-id-.5;
        float v=field(clamp((id+.5)*u_cell/u_res,0.,1.));
        float th=b8(vec2(id.x+id.y,id.x-id.y)*.5);         // ordered-dither threshold (GitHub-banner look)
        float on=step(th*.9+.04,v)*lat;
        float rad=.2+.2*v;
        float dotm=(1.-smoothstep(rad-.08,rad+.03,length(gf)))*on;
        vec2 uv=fc/u_res;
        float t=clamp(uv.x+v*.3,0.,1.);
        vec3 col=mix(u_c1,u_c2,t);
        col=mix(col,mix(col,vec3(1.),.4),u_dark);
        float a=clamp(dotm*(.35+.4*v)*quiet(uv),0.,.7);
        gl_FragColor=vec4(col*a,a);
      }`;

    function sh(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error('[mx] shader:', gl.getShaderInfoLog(s)); return null; }
      return s;
    }
    function prog(fs) {
      const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, fs);
      if (!v || !f) return null;
      const p = gl.createProgram();
      gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
      const u = {};
      ['u_prev','u_a','u_b','u_bp','u_asp','u_t','u_str','u_br','u_ba','u_sim','u_res','u_dark','u_cell','u_c1','u_c2','u_q','u_k']
        .forEach((k) => { u[k] = gl.getUniformLocation(p, k); });
      return { p, u, a: gl.getAttribLocation(p, 'a') };
    }
    const simP = prog(SIM), renP = prog(REN);
    if (!simP || !renP) { cv.remove(); return; }

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);

    const SZ = 256;
    const INIT = new Uint8Array(SZ * SZ * 4);
    for (let i = 0; i < INIT.length; i += 4) { INIT[i + 1] = 127; INIT[i + 2] = 127; INIT[i + 3] = 255; }
    function target() {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SZ, SZ, 0, gl.RGBA, gl.UNSIGNED_BYTE, INIT);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
       [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]
        .forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { tex, fbo };
    }
    let ping = target(), pong = target();

    let dpr = 1;
    function resize() {
      dpr = Math.min(devicePixelRatio || 1, 1.5);
      cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
    }
    addEventListener('resize', resize); resize();

    function use(o) {
      gl.useProgram(o.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(o.a);
      gl.vertexAttribPointer(o.a, 2, gl.FLOAT, false, 0, 0);
    }

    const zoneEls = [['#the-core .core-hero', .85], ['#builders', .8], ['#landing', .45], ['#get-metisor', .6]].map(([q, k]) => [document.querySelector(q), k]);
    const zq = new Float32Array(24), zk = new Float32Array(6);
    let ax = .5, ay = .5, dark = 0, wasIdle = true;
    function frame(now) {
      requestAnimationFrame(frame);
      if (document.hidden) return;
      const t = now * 0.001;
      const idle = !fine || now - P.last > 1400;
      let tx, ty, str;
      if (idle) {
        tx = .5 + .34 * Math.sin(t * .65) + .08 * Math.sin(t * 1.9);
        ty = .5 + .27 * Math.sin(t * .47 + 1.3) + .06 * Math.cos(t * 1.7);
        str = .55;
      } else { tx = P.nx; ty = P.ny; str = 1; }
      if (idle !== wasIdle) { ax = tx; ay = ty; wasIdle = idle; }
      burst.r += .018; burst.a *= .95;
      dark += ((nav && nav.classList.contains('nav--dark') ? 1 : 0) - dark) * .08;
      const asp = cv.width / cv.height;

      // pass 1: advect + splat into pong
      gl.bindFramebuffer(gl.FRAMEBUFFER, pong.fbo);
      gl.viewport(0, 0, SZ, SZ);
      use(simP);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ping.tex);
      const s = simP.u;
      gl.uniform1i(s.u_prev, 0);
      gl.uniform2f(s.u_a, ax, ay); gl.uniform2f(s.u_b, tx, ty); gl.uniform2f(s.u_bp, burst.x, burst.y);
      gl.uniform1f(s.u_asp, asp); gl.uniform1f(s.u_t, t); gl.uniform1f(s.u_str, str);
      gl.uniform1f(s.u_br, burst.r); gl.uniform1f(s.u_ba, burst.a);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      ax = tx; ay = ty;
      const tmp = ping; ping = pong; pong = tmp;

      // pass 2: halftone composite to screen
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      use(renP);
      gl.bindTexture(gl.TEXTURE_2D, ping.tex);
      const r = renP.u;
      gl.uniform1i(r.u_sim, 0);
      gl.uniform2f(r.u_res, cv.width, cv.height);
      gl.uniform1f(r.u_t, t); gl.uniform1f(r.u_dark, dark); gl.uniform1f(r.u_cell, 6 * dpr);
      gl.uniform3f(r.u_c1, PAL.c[0][0], PAL.c[0][1], PAL.c[0][2]);
      gl.uniform3f(r.u_c2, PAL.c[2][0], PAL.c[2][1], PAL.c[2][2]);
      zk.fill(0);
      zoneEls.forEach(([el, k], i) => {
        if (!el) return;
        const b = el.getBoundingClientRect();
        if (b.bottom < 0 || b.top > innerHeight) return;
        zq[i * 4] = b.left / innerWidth; zq[i * 4 + 1] = 1 - b.bottom / innerHeight;
        zq[i * 4 + 2] = b.right / innerWidth; zq[i * 4 + 3] = 1 - b.top / innerHeight;
        zk[i] = k;
      });
      gl.uniform4fv(r.u_q, zq); gl.uniform1fv(r.u_k, zk);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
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
