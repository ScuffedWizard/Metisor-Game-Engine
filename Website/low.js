// Metisor — Low tier scrollytelling engine. One passive scroll listener, rAF-throttled,
// writes a --p (0..1) progress var per scene. No libraries, no canvas, no per-frame layout reads beyond rects.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const root = document.documentElement, nav = $('#nav'), rail = $('#rail'), label = $('#navLabel');
  const scenes = $$('.scene'), dots = $$('a', rail);
  const lightScenes = new Set(['backends', 'builders']);

  // ---- build the two little visualisations ----
  const grid = $('#grid64'), crowd = $('#crowd');
  for (let i = 0; i < 64; i++) { const s = document.createElement('span'); s.style.setProperty('--d', (i * 37 % 64) * 9); grid.appendChild(s); }
  for (let i = 0; i < 48; i++) crowd.appendChild(document.createElement('span'));
  const cells = Array.from(grid.children), people = Array.from(crowd.children);
  const rank = cells.map((_, i) => (i * 29) % 64);           // spread-out lighting order
  const steps = $$('#tiers .step'), bars = $$('#tierbar b');
  const state = { tiers: -1, side: { backends: -1, builders: -1 }, crowd: -1, active: -1, hue: -999 };

  // per-scene reactions to progress
  const react = {
    tiers(p) {
      const k = p < .34 ? 0 : p < .67 ? 1 : 2;
      if (k === state.tiers) return; state.tiers = k;
      const n = [6, 22, 64][k];
      steps.forEach((e, i) => e.classList.toggle('on', i === k));
      bars.forEach((e, i) => e.classList.toggle('on', i <= k));
      cells.forEach((c, i) => c.classList.toggle('lit', rank[i] < n));
    },
    backends(p) {
      const s = p < .5 ? 0 : 1;
      if (s !== state.side.backends) { state.side.backends = s; $('#backends').dataset.side = s; }
    },
    builders(p) {
      const s = p < .5 ? 0 : 1, n = 1 + Math.floor(p * 47);
      if (s !== state.side.builders) { state.side.builders = s; $('#builders').dataset.side = s; }
      if (n !== state.crowd) { state.crowd = n; people.forEach((e, i) => e.classList.toggle('lit', i < n)); }
    }
  };

  function update() {
    const vh = innerHeight;
    let active = state.active;
    scenes.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      if (r.top <= vh * .5 && r.bottom > vh * .5) active = i;
      if (r.bottom < -vh * .2 || r.top > vh * 1.2) return;                 // off-screen: skip work
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)));
      s.style.setProperty('--p', p.toFixed(3));
      const f = react[s.id]; if (f) f(p);
    });

    // accent colour travels blue -> lime across the whole page
    const max = Math.max(1, root.scrollHeight - vh), t = Math.min(1, Math.max(0, scrollY / max));
    const hue = Math.round(224 - 150 * t);
    if (hue !== state.hue) { state.hue = hue; root.style.setProperty('--accent', 'hsl(' + hue + ' 88% 62%)'); }

    if (active !== state.active) {
      state.active = active;
      const s = scenes[active];
      label.textContent = '0' + (active + 1) + ' — ' + s.dataset.title;
      const light = lightScenes.has(s.id);
      nav.classList.toggle('nav--light', light); rail.classList.toggle('rail--light', light);
      dots.forEach((d, i) => d.classList.toggle('on', i === active));
    }
  }

  let queued = false;
  const tick = () => { queued = false; update(); };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(tick); } }, { passive: true });
  addEventListener('resize', () => { state.tiers = -1; state.crowd = -1; update(); });

  // text reveals (one shared observer)
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15 });
  $$('.rv').forEach((el) => io.observe(el));

  update();
})();
