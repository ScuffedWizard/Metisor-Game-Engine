// Metisor — High-tier Engine:
// 1. FBO Ping-Pong SmokeFlow Fluid Advection + 5-World Section Shader
// 2. Coupled Spring-Damper Jiggle Physics on Glass Surfaces & Nav
// 3. Morphing Dynamic Top Bar per Active Effect/Section
// 4. Scroll-Velocity Kinetic Variable Typography + Magnetic Controls

(function () {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // =========================================================================
  // 1. Dynamic Top Bar Morphing per Section
  // =========================================================================
  const nav = document.getElementById('siteNav');
  const effectLabel = document.getElementById('navEffectLabel');
  const effectIndex = document.getElementById('navEffectIndex');
  const navLinks = document.querySelectorAll('.nav__link[href^="#"]');
  const sections = document.querySelectorAll('section[data-effect-mode]');

  let targetMode = 0;
  let currentMode = 0;
  let activeId = '';

  function syncActiveSection() {
    if (!sections.length) return;
    const probeY = window.innerHeight * 0.42;
    let active = sections[0];
    for (const s of sections) {
      const r = s.getBoundingClientRect();
      if (r.top <= probeY && r.bottom >= probeY) {
        active = s;
        break;
      }
      if (r.top <= probeY) active = s;
    }
    if (!active || active.id === activeId) return;
    activeId = active.id;
    targetMode = parseFloat(active.dataset.effectMode || '0');
    if (effectLabel) effectLabel.textContent = active.dataset.effectName || 'SmokeFlow';
    if (effectIndex) effectIndex.textContent = active.dataset.effectIndex || '01';
    if (nav) {
      nav.style.setProperty('--nav-accent', active.dataset.effectAccent || '#4A7FFF');
      nav.classList.toggle('nav--dark', active.dataset.theme === 'dark');
    }
    navLinks.forEach((a) => {
      a.classList.toggle('is-active', a.getAttribute('href') === '#' + active.id);
    });
  }
  syncActiveSection();

  // =========================================================================
  // 2. Precision Spring-Damper Glass Physics (Refined & Professional)
  // =========================================================================
  if (!prefersReducedMotion) {
    // Subtle precision cursor ring (desktop fine pointer only; native cursor remains visible)
    let ringEl = null;
    let ringX = -100, ringY = -100, ringTargetX = -100, ringTargetY = -100, ringScale = 1, ringTargetScale = 1;
    if (window.matchMedia('(pointer: fine)').matches) {
      ringEl = document.createElement('div');
      ringEl.style.cssText = 'position:fixed;top:0;left:0;width:26px;height:26px;border-radius:50%;border:1px solid rgba(74,127,255,0.45);pointer-events:none;z-index:110;transform:translate3d(-100px,-100px,0);opacity:0;transition:opacity 0.3s ease,border-color 0.25s ease;';
      document.body.appendChild(ringEl);
      window.addEventListener('pointermove', (e) => {
        ringTargetX = e.clientX;
        ringTargetY = e.clientY;
        ringEl.style.opacity = '1';
      }, { passive: true });
      document.addEventListener('pointerleave', () => { ringEl.style.opacity = '0'; });
      document.querySelectorAll('a, button, .glass-card, .tier').forEach((interactive) => {
        interactive.addEventListener('pointerenter', () => {
          ringTargetScale = 1.55;
          ringEl.style.borderColor = 'rgba(139,92,246,0.75)';
        });
        interactive.addEventListener('pointerleave', () => {
          ringTargetScale = 1;
          ringEl.style.borderColor = 'rgba(74,127,255,0.45)';
        });
      });
    }

    const jiggleNodes = Array.from(document.querySelectorAll('.jiggle-glass')).map((el) => ({
      el,
      sx: 1, sy: 1, ty: 0, rx: 0, ry: 0,
      vsx: 0, vsy: 0, vty: 0, vrx: 0, vry: 0,
      isNav: el.id === 'siteNav',
      isCard: el.classList.contains('glass-card') || el.classList.contains('tier') || el.classList.contains('builders__col')
    }));

    let lastY = window.scrollY;

    function addScrollImpulse() {
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      const clampedDy = Math.max(-18, Math.min(18, dy * 0.22));
      for (const j of jiggleNodes) {
        if (j.isNav) {
          // Subtle hydraulic suspension on nav — no wild skew or bounce
          j.vty += clampedDy * 0.035;
          j.vsy += Math.abs(clampedDy) * 0.00025;
        } else {
          j.vsy += Math.abs(clampedDy) * 0.0006;
          j.vsx -= Math.abs(clampedDy) * 0.0003;
          j.vty += clampedDy * 0.025;
        }
      }
    }
    window.addEventListener('scroll', addScrollImpulse, { passive: true });

    jiggleNodes.forEach((j) => {
      j.el.addEventListener('pointerenter', () => {
        if (j.isNav) {
          j.vsy += 0.003;
        } else {
          j.vsx += 0.012;
          j.vsy -= 0.009;
        }
      });
      j.el.addEventListener('pointerdown', () => {
        if (j.isNav) {
          j.vsy -= 0.004;
        } else {
          j.vsx -= 0.018;
          j.vsy -= 0.018;
        }
      });
      if (j.isCard) {
        j.el.addEventListener('pointermove', (e) => {
          const r = j.el.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5;
          const py = (e.clientY - r.top) / r.height - 0.5;
          j.vrx += (-py * 6 - j.rx) * 0.14;
          j.vry += (px * 6 - j.ry) * 0.14;
        });
        j.el.addEventListener('pointerleave', () => {
          j.vrx += (0 - j.rx) * 0.18;
          j.vry += (0 - j.ry) * 0.18;
        });
      }
    });

    const heroHead = document.querySelector('.hero__headline');
    let lastHeadY = window.scrollY;
    let velSmooth = 0;

    function stepPhysics() {
      for (const j of jiggleNodes) {
        const k = j.isNav ? 0.24 : 0.18;
        const damp = j.isNav ? 0.72 : 0.76;

        j.vsx = (j.vsx + (1 - j.sx) * k) * damp;
        j.vsy = (j.vsy + (1 - j.sy) * k) * damp;
        j.vty = (j.vty + (0 - j.ty) * k) * damp;
        j.vrx = (j.vrx + (0 - j.rx) * 0.12) * 0.78;
        j.vry = (j.vry + (0 - j.ry) * 0.12) * 0.78;

        const maxScaleDev = j.isNav ? 0.005 : 0.016;
        const maxTy = j.isNav ? 1.8 : 3.5;

        j.sx = Math.max(1 - maxScaleDev, Math.min(1 + maxScaleDev, j.sx + j.vsx));
        j.sy = Math.max(1 - maxScaleDev, Math.min(1 + maxScaleDev, j.sy + j.vsy));
        j.ty = Math.max(-maxTy, Math.min(maxTy, j.ty + j.vty));
        j.rx += j.vrx;
        j.ry += j.vry;

        const base = j.isNav ? `translate3d(-50%, ${j.ty.toFixed(2)}px, 0) ` : `translate3d(0, ${j.ty.toFixed(2)}px, 0) `;
        const tilt = j.isCard ? `perspective(950px) rotateX(${j.rx.toFixed(2)}deg) rotateY(${j.ry.toFixed(2)}deg) ` : '';
        j.el.style.transform = `${base}${tilt}scale(${j.sx.toFixed(4)}, ${j.sy.toFixed(4)})`;
      }

      // Precision cursor ring lerp
      if (ringEl) {
        ringX += (ringTargetX - ringX) * 0.18;
        ringY += (ringTargetY - ringY) * 0.18;
        ringScale += (ringTargetScale - ringScale) * 0.18;
        ringEl.style.transform = `translate3d(${(ringX - 13).toFixed(1)}px, ${(ringY - 13).toFixed(1)}px, 0) scale(${ringScale.toFixed(3)})`;
      }

      // Kinetic variable typography on hero
      const y = window.scrollY;
      velSmooth += ((y - lastHeadY) - velSmooth) * 0.15;
      lastHeadY = y;
      if (heroHead && y < window.innerHeight * 1.25) {
        const speed = Math.min(1, Math.abs(velSmooth) / 45);
        const wght = Math.round(750 - speed * 140);
        heroHead.style.fontVariationSettings = `"wght" ${wght}`;
      }

      requestAnimationFrame(stepPhysics);
    }
    requestAnimationFrame(stepPhysics);

    // Magnetic buttons
    document.querySelectorAll('.btn, .nav__link--cta').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.18;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.18;
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  }

  // =========================================================================
  // 3. Full-Viewport WebGL FBO SmokeFlow + 5-World Section Shader
  // =========================================================================
  const canvas = document.getElementById('highWorldCanvas');
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return;

  let mouseX = 0.5, mouseY = 0.5;
  let prevMouseX = 0.5, prevMouseY = 0.5;
  let velX = 0, velY = 0;

  window.addEventListener('pointermove', (e) => {
    mouseX = e.clientX / window.innerWidth;
    mouseY = 1.0 - (e.clientY / window.innerHeight);
  }, { passive: true });

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error('Shader error:', gl.getShaderInfoLog(s));
    }
    return s;
  }

  function makeProg(vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    return p;
  }

  const quadVS = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  // Pass 1: FBO Ping-Pong SmokeFlow Advection (cursor ploughs & swirls fluid vapor)
  const simFS = `
    precision highp float;
    varying vec2 v_uv;
    uniform sampler2D u_prev;
    uniform vec2 u_res;
    uniform vec2 u_mouse;
    uniform vec2 u_vel;
    uniform float u_time;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }

    void main() {
      vec2 aspect = vec2(u_res.x / max(1.0, u_res.y), 1.0);
      vec2 d = (v_uv - u_mouse) * aspect;
      float dist = length(d);

      // Curl-like ambient drift
      float n1 = noise(v_uv * 4.5 + vec2(u_time * 0.14, -u_time * 0.1));
      float n2 = noise(v_uv * 4.5 + vec2(-u_time * 0.11, u_time * 0.13) + 5.2);
      vec2 curl = vec2(n1 - 0.5, n2 - 0.5) * 0.0045;

      // Cursor plough push + velocity drag
      float reach = smoothstep(0.24, 0.0, dist);
      vec2 push = normalize(d + 0.0001) * reach * 0.006;
      vec2 sampleUV = clamp(v_uv - curl - u_vel * reach * 0.65 + push, 0.002, 0.998);

      vec4 prev = texture2D(u_prev, sampleUV);

      // Soft ambient cloud bed + mouse wake injection
      float wake = smoothstep(0.18, 0.0, dist) * clamp(length(u_vel) * 35.0, 0.0, 1.0);
      float baseCloud = noise(v_uv * 3.0 + vec2(u_time * 0.05, u_time * 0.03));
      float density = mix(prev.r * 0.975, baseCloud, 0.035) + wake * 0.28;
      float swirl = mix(prev.g * 0.96, wake, 0.25);

      gl_FragColor = vec4(clamp(density, 0.0, 1.0), clamp(swirl, 0.0, 1.0), 0.0, 1.0);
    }
  `;

  // Pass 2: 5-World Composite Shader (SmokeFlow -> Workload Field -> Liquid Prism -> Nebula -> Caustic Bloom)
  const worldFS = `
    precision highp float;
    varying vec2 v_uv;
    uniform sampler2D u_sim;
    uniform vec2 u_res;
    uniform vec2 u_mouse;
    uniform float u_time;
    uniform float u_mode;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = m * p * 2.02;
        a *= 0.5;
      }
      return v;
    }

    // World 0: Landing (Light #FAFAF9 + Volumetric SmokeFlow Cloud)
    vec3 worldSmokeFlow(vec2 uv, vec2 sim) {
      vec2 p = uv;
      float f = fbm(p * 3.2 + vec2(u_time * 0.06, -u_time * 0.04) + sim.r * 1.4);
      float cloud = smoothstep(0.28, 0.88, f * 0.65 + sim.r * 0.55);

      vec3 paper = vec3(0.980, 0.980, 0.976);
      vec3 cBlue = vec3(0.290, 0.498, 1.000);
      vec3 cViolet = vec3(0.545, 0.361, 0.965);
      vec3 cLavender = vec3(0.753, 0.518, 0.988);

      vec3 tint = mix(cBlue, cViolet, smoothstep(0.1, 0.9, p.x + sim.g * 0.35));
      tint = mix(tint, cLavender, sim.g * 0.65);

      // Subtle cursor clearing glow
      float d = length((uv - u_mouse) * vec2(u_res.x / max(1.0, u_res.y), 1.0));
      float halo = smoothstep(0.32, 0.0, d) * 0.14;

      vec3 col = mix(paper, mix(paper, tint, 0.24), cloud);
      col = mix(col, tint, halo);
      return col;
    }

    // World 1: The Core (Dark #0A0A0C + GPU Curl Field & Cursor Shockwave)
    vec3 worldCoreField(vec2 uv, vec2 sim) {
      vec2 p = (uv - 0.5) * vec2(u_res.x / max(1.0, u_res.y), 1.0);
      vec2 m = (u_mouse - 0.5) * vec2(u_res.x / max(1.0, u_res.y), 1.0);
      float d = length(p - m);

      float f = fbm(uv * 4.5 + u_time * 0.08 + sim.r);
      float ripple = sin(d * 26.0 - u_time * 3.5) * exp(-d * 4.2) * 0.5 + 0.5;
      float field = smoothstep(0.42, 0.85, f) * 0.32 + ripple * 0.12;

      vec3 base = vec3(0.039, 0.039, 0.047);
      vec3 glow = mix(vec3(0.29, 0.50, 1.0), vec3(0.54, 0.36, 0.96), uv.x);
      return base + glow * (field + sim.g * 0.18);
    }

    // World 2: Pipeline (Light #FAFAF9 + Liquid Caustic Ribbons)
    vec3 worldLiquidPrism(vec2 uv, vec2 sim) {
      vec3 paper = vec3(0.980, 0.980, 0.976);
      float wave = sin(uv.x * 6.0 + uv.y * 3.5 + u_time * 0.55 + sim.r * 2.5);
      float ribbon = smoothstep(0.6, 0.98, abs(wave));
      vec3 c1 = vec3(0.29, 0.50, 1.0);
      vec3 c2 = vec3(0.75, 0.52, 0.99);
      vec3 col = mix(paper, mix(c1, c2, uv.y), ribbon * 0.14 + sim.g * 0.08);
      return col;
    }

    // World 3: Builders (Dark #0A0A0C + Iridescent Aurora Ribbons)
    vec3 worldNebula(vec2 uv, vec2 sim) {
      vec3 base = vec3(0.039, 0.039, 0.047);
      float n = fbm(vec2(uv.x * 2.5 + u_time * 0.06, uv.y * 2.5 - u_time * 0.04) + sim.r * 0.8);
      float band = smoothstep(0.45, 0.82, sin(uv.y * 4.0 + n * 5.0 + u_time * 0.4) * 0.5 + 0.5);
      vec3 c1 = vec3(0.29, 0.50, 1.0);
      vec3 c2 = vec3(0.75, 0.52, 0.99);
      return base + mix(c1, c2, uv.x) * band * 0.24;
    }

    // World 4: Get Metisor (Light #FAFAF9 + Chromatic Caustic Bloom)
    vec3 worldCausticBloom(vec2 uv, vec2 sim) {
      vec3 paper = vec3(0.980, 0.980, 0.976);
      float d = length((uv - u_mouse) * vec2(u_res.x / max(1.0, u_res.y), 1.0));
      float f = fbm(uv * 3.5 - u_time * 0.05 + sim.r);
      vec3 prism = mix(vec3(0.29, 0.50, 1.0), vec3(0.75, 0.52, 0.99), f);
      float glow = smoothstep(0.65, 0.05, d) * 0.14 + smoothstep(0.35, 0.85, f) * 0.14;
      return mix(paper, prism, glow);
    }

    void main() {
      vec2 sim = texture2D(u_sim, v_uv).rg;

      vec3 w0 = worldSmokeFlow(v_uv, sim);
      vec3 w1 = worldCoreField(v_uv, sim);
      vec3 w2 = worldLiquidPrism(v_uv, sim);
      vec3 w3 = worldNebula(v_uv, sim);
      vec3 w4 = worldCausticBloom(v_uv, sim);

      vec3 col = w0;
      col = mix(col, w1, clamp(u_mode, 0.0, 1.0));
      col = mix(col, w2, clamp(u_mode - 1.0, 0.0, 1.0));
      col = mix(col, w3, clamp(u_mode - 2.0, 0.0, 1.0));
      col = mix(col, w4, clamp(u_mode - 3.0, 0.0, 1.0));

      // Subtle organic film grain (2.5% amplitude)
      float grain = (hash(gl_FragCoord.xy + fract(u_time) * 100.0) - 0.5) * 0.025;
      gl_FragColor = vec4(clamp(col + grain, 0.0, 1.0), 1.0);
    }
  `;

  const simProg = makeProg(quadVS, simFS);
  const worldProg = makeProg(quadVS, worldFS);

  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  // Create Ping-Pong FBOs (512x512)
  const SIM_SIZE = 512;
  function createSimTarget() {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SIM_SIZE, SIM_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo };
  }

  let ping = createSimTarget();
  let pong = createSimTarget();

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
  }
  window.addEventListener('resize', resize);
  resize();

  function bindQuad(prog) {
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  }

  let paused = false;
  document.addEventListener('visibilitychange', () => { paused = document.hidden; });

  function render(now) {
    requestAnimationFrame(render);
    if (paused) return;

    const t = now * 0.001;
    syncActiveSection();
    velX += ((mouseX - prevMouseX) - velX) * 0.25;
    velY += ((mouseY - prevMouseY) - velY) * 0.25;
    prevMouseX = mouseX;
    prevMouseY = mouseY;

    currentMode += (targetMode - currentMode) * 0.14;

    // 1. Advect SmokeFlow into pong FBO
    gl.bindFramebuffer(gl.FRAMEBUFFER, pong.fbo);
    gl.viewport(0, 0, SIM_SIZE, SIM_SIZE);
    gl.useProgram(simProg);
    bindQuad(simProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, ping.tex);
    gl.uniform1i(gl.getUniformLocation(simProg, 'u_prev'), 0);
    gl.uniform2f(gl.getUniformLocation(simProg, 'u_res'), canvas.width, canvas.height);
    gl.uniform2f(gl.getUniformLocation(simProg, 'u_mouse'), mouseX, mouseY);
    gl.uniform2f(gl.getUniformLocation(simProg, 'u_vel'), velX, velY);
    gl.uniform1f(gl.getUniformLocation(simProg, 'u_time'), t);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Swap ping-pong
    const tmp = ping;
    ping = pong;
    pong = tmp;

    // 2. Render 5-World Composite to screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(worldProg);
    bindQuad(worldProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, ping.tex);
    gl.uniform1i(gl.getUniformLocation(worldProg, 'u_sim'), 0);
    gl.uniform2f(gl.getUniformLocation(worldProg, 'u_res'), canvas.width, canvas.height);
    gl.uniform2f(gl.getUniformLocation(worldProg, 'u_mouse'), mouseX, mouseY);
    gl.uniform1f(gl.getUniformLocation(worldProg, 'u_time'), t);
    gl.uniform1f(gl.getUniformLocation(worldProg, 'u_mode'), currentMode);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  requestAnimationFrame(render);
})();
