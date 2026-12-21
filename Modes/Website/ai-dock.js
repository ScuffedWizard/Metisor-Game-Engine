(function () {
  // Public Turnstile SITE key (safe to commit). Default is Cloudflare's always-pass TEST key — replace before launch.
  const TURNSTILE_SITEKEY = '0x4AAAAAAFWqI9BKxKbn3J52';
  const style = document.createElement('style');
  style.textContent = `
    .m-tier-switch {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px;
      border-radius: 100px;
      border: 1px solid rgba(128, 128, 140, 0.25);
      background: rgba(128, 128, 140, 0.08);
    }
    .m-tier-switch a {
      padding: 4px 12px;
      border-radius: 100px;
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.02em;
      color: inherit;
      opacity: 0.65;
      transition: opacity 0.2s ease, background 0.2s ease, color 0.2s ease;
    }
    .m-tier-switch a:hover { opacity: 1; }
    .m-tier-switch a.is-active {
      opacity: 1;
      color: #FFFFFF;
      background: linear-gradient(120deg, #4A7FFF, #8B5CF6);
    }

    .ai-dock {
      position: fixed;
      right: 24px;
      bottom: 24px;
      z-index: 9999;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 12px;
      font-family: "Google Sans Flex", sans-serif;
    }
    .ai-trigger {
      height: 44px;
      padding: 0 16px;
      border-radius: 100px;
      border: 1px solid rgba(255, 255, 255, 0.22);
      background: linear-gradient(135deg, #4A7FFF, #8B5CF6);
      color: #FFFFFF;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-family: inherit;
      font-size: 13.5px;
      font-weight: 600;
      box-shadow: 0 10px 28px -6px rgba(74, 127, 255, 0.55);
      transition: transform 0.28s cubic-bezier(.22,.61,.36,1), box-shadow 0.28s ease;
    }
    .ai-trigger:hover {
      transform: translateY(-2px) scale(1.03);
      box-shadow: 0 14px 34px -6px rgba(139, 92, 246, 0.65);
    }
    .ai-trigger:active {
      transform: scale(0.96);
    }
    .ai-panel {
      width: min(360px, calc(100vw - 48px));
      padding: 18px;
      border-radius: 20px;
      background: rgba(14, 14, 18, 0.88);
      backdrop-filter: blur(18px) saturate(150%);
      -webkit-backdrop-filter: blur(18px) saturate(150%);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #F4F4F3;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
      display: none;
    }
    .ai-panel.is-open {
      display: block;
      animation: aiPanelIn 0.26s cubic-bezier(.22,.61,.36,1);
    }
    @keyframes aiPanelIn {
      from { opacity: 0; transform: translateY(8px) scale(0.97); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }
    .ai-panel__head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 0.02em;
    }
    .ai-panel__limit {
      font-size: 11.5px;
      color: #9A9AA1;
      font-weight: 500;
    }
    .ai-panel__log {
      font-size: 13.5px;
      line-height: 1.55;
      color: #D4D4D8;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.07);
      border-radius: 12px;
      padding: 12px;
      margin-bottom: 10px;
      max-height: 220px;
      overflow-y: auto;
    }
    .ai-panel__turnstile {
      margin-bottom: 10px;
    }
    .ai-panel__input {
      width: 100%;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.05);
      color: #FFFFFF;
      font-family: inherit;
      font-size: 13.5px;
      outline: none;
      transition: border-color 0.2s ease;
    }
    .ai-panel__input:focus { border-color: #8B5CF6; }
    .m-scroll-progress {
      position: fixed;
      top: 0;
      left: 0;
      height: 2px;
      width: 0%;
      z-index: 120;
      pointer-events: none;
      background: linear-gradient(90deg, #4A7FFF, #8B5CF6, #C084FC);
      will-change: width;
    }
  `;
  document.head.appendChild(style);

  const dock = document.createElement('div');
  dock.className = 'ai-dock';
  dock.innerHTML = `
    <div class="ai-panel" id="aiPanel" role="dialog" aria-label="Metisor Assistant">
      <div class="ai-panel__head">
        <span>Metisor Assistant</span>
        <span class="ai-panel__limit" id="aiLimit">10 / 10 left today</span>
      </div>
      <div class="ai-panel__log" id="aiLog">
        Ask about Metisor, DirectX 12, Vulkan, or engine architecture.
      </div>
      <div class="ai-panel__turnstile" id="aiTurnstile"></div>
      <input class="ai-panel__input" id="aiInput" type="text" placeholder="Ask a question..." autocomplete="off">
    </div>
    <button class="ai-trigger" id="aiTrigger" aria-label="Open Metisor Assistant" aria-expanded="false">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 3l1.9 5.8L20 10.7l-5.8 1.9L12 18.5l-1.9-5.9L4.3 10.7l5.8-1.9L12 3z"/>
      </svg>
      <span>Ask AI</span>
    </button>
  `;
  document.body.appendChild(dock);

  const trigger = document.getElementById('aiTrigger');
  const panel = document.getElementById('aiPanel');
  const input = document.getElementById('aiInput');
  const log = document.getElementById('aiLog');
  const limitEl = document.getElementById('aiLimit');
  const turnstileBox = document.getElementById('aiTurnstile');

  let turnstileToken = '';
  let turnstileWidgetId = null;
  let turnstileLoaded = false;

  function loadTurnstile() {
    if (turnstileLoaded) return;
    const sitekey = window.METISOR_TURNSTILE_SITEKEY || document.querySelector('meta[name="turnstile-sitekey"]')?.content || TURNSTILE_SITEKEY;
    if (!sitekey) return;
    turnstileLoaded = true;
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => {
      if (window.turnstile && turnstileBox) {
        turnstileWidgetId = window.turnstile.render(turnstileBox, {
          sitekey,
          theme: 'dark',
          appearance: 'interaction-only',   // invisible unless Cloudflare needs a click
          callback: (token) => {
            turnstileToken = token;
            if (pending) { clearTimeout(pendingTimer); const q = pending; pending = null; send(q); }   // auto-send queued question
          },
          'expired-callback': () => { turnstileToken = ''; }
        });
      }
    };
    document.head.appendChild(s);
  }

  function togglePanel() {
    const open = panel.classList.toggle('is-open');
    trigger.setAttribute('aria-expanded', String(open));
    if (open) {
      loadTurnstile();
      input.focus();
    }
  }
  window.toggleMetisorAI = togglePanel;

  trigger.addEventListener('click', togglePanel);

  function escapeHtml(str) {
    return str.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  let pending = null, pendingTimer = 0;

  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !input.value.trim() || input.disabled) return;
    const q = input.value.trim();
    input.value = '';
    if (turnstileLoaded && !turnstileToken) {            // still verifying: queue it, send automatically
      pending = q;
      input.disabled = true;
      log.innerHTML = `<div style="margin-bottom:8px;color:#fff;"><strong>You:</strong> ${escapeHtml(q)}</div><div style="color:#9A9AA1;">Verifying you are human…</div>`;
      clearTimeout(pendingTimer);
      pendingTimer = setTimeout(() => {
        if (!pending) return;
        pending = null; input.disabled = false; input.focus();
        log.innerHTML = '<div style="color:#f87171;">Verification didn\'t finish. Check your connection or any content blocker, then try again.</div>';
      }, 15000);
      return;
    }
    send(q);
  });

  async function send(q) {
    input.disabled = true;
    log.innerHTML = `<div style="margin-bottom:8px;color:#fff;"><strong>You:</strong> ${escapeHtml(q)}</div><div style="color:#9A9AA1;">Thinking...</div>`;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: q, turnstileToken })
      });
      const data = await res.json();
      if (typeof data.remaining === 'number') {
        limitEl.textContent = `${data.remaining} / 10 left today`;
      }
      if (!res.ok) {
        log.innerHTML = `<div style="margin-bottom:8px;color:#fff;"><strong>You:</strong> ${escapeHtml(q)}</div><div style="color:#f87171;">${escapeHtml(data.error || 'Request failed.')}</div>`;
      } else {
        log.innerHTML = `<div style="margin-bottom:8px;color:#fff;"><strong>You:</strong> ${escapeHtml(q)}</div><div>${escapeHtml(data.reply || '')}</div>`;
      }
    } catch {
      log.innerHTML = `<div style="margin-bottom:8px;color:#fff;"><strong>You:</strong> ${escapeHtml(q)}</div><div style="color:#f87171;">Network error.</div>`;
    } finally {
      input.disabled = false;
      input.focus();
      if (window.turnstile && turnstileWidgetId !== null) {
        window.turnstile.reset(turnstileWidgetId);
        turnstileToken = '';
      }
    }
  }

  const progressBar = document.createElement('div');
  progressBar.className = 'm-scroll-progress';
  document.body.appendChild(progressBar);

  function updateProgress() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    progressBar.style.width = `${Math.min(100, (window.scrollY / maxScroll) * 100).toFixed(2)}%`;
  }
  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress, { passive: true });
  updateProgress();
})();