// Metisor — Mid-tier modern micro-interactions (scroll-velocity kinetics, 3D tilt, magnetic buttons)
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // 1. Magnetic CTA buttons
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

  // 2. 3D perspective tilt + specular cursor sheen on glass cards & tiers
  document.querySelectorAll('.glass-card, .tier').forEach((card) => {
    card.style.transition = 'transform 0.28s cubic-bezier(.22,.61,.36,1), box-shadow 0.28s ease';
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const rx = (0.5 - py) * 7;
      const ry = (px - 0.5) * 7;
      card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
    });
    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
  });

  // 3. Kinetic variable-font weight & subtle parallax on hero headline
  const heroHead = document.querySelector('.hero__headline');
  let lastY = window.scrollY;
  let velSmooth = 0;

  function tick() {
    const y = window.scrollY;
    const rawVel = y - lastY;
    lastY = y;
    velSmooth += (rawVel - velSmooth) * 0.15;

    if (heroHead && y < window.innerHeight * 1.2) {
      const speed = Math.min(1, Math.abs(velSmooth) / 45);
      const wght = Math.round(750 - speed * 160);
      const skew = Math.max(-2.5, Math.min(2.5, velSmooth * -0.05));
      heroHead.style.fontVariationSettings = `"wght" ${wght}`;
      heroHead.style.transform = `translate3d(0, ${(y * 0.08).toFixed(1)}px, 0) skewY(${skew.toFixed(2)}deg)`;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
