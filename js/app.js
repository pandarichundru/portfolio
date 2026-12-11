/* ==========================================================================
   Main Application Coordinator
   - Initializes Theme Switcher, Liquid Glass Engine, Navigation, Cursor,
     Letterfall Engine, Project Filtering, Contact Actions & Scroll Reveals
   ========================================================================== */
(() => {
  'use strict';

  const Motion = window.PortfolioMotion;
  const THEME_STORAGE_KEY = 'pc-portfolio-theme';

  function initTheme() {
    const root = document.documentElement;
    const themeSeg = document.getElementById('themeSeg');
    if (!themeSeg) return;

    const metas = [...document.querySelectorAll('meta[name="theme-color"]')];
    const metaDefaults = metas.map((m) => [m.content, m.media]);

    function setThemeAttr(mode) {
      if (mode === 'system') root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', mode);
      // Keep the browser chrome colour in step with a manual theme choice.
      metas.forEach((m, i) => {
        if (mode === 'light' || mode === 'dark') {
          m.media = 'all';
          m.content = mode === 'dark' ? '#0c0c10' : '#f3f1ec';
        } else {
          m.content = metaDefaults[i][0];
          m.media = metaDefaults[i][1];
        }
      });
    }

    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved && ['system', 'light', 'dark'].includes(saved)) {
        const radio = themeSeg.querySelector(`input[value="${saved}"]`);
        if (radio) radio.checked = true;
        setThemeAttr(saved);
      }
    } catch (_) {}

    function applyTheme(mode) {
      const commit = () => setThemeAttr(mode);
      const G = window.PortfolioGlass;
      if (G && G.ready && !Motion.reduce && G.turnTheme(mode, commit)) {
        /* the kit's sweep turns the page and calls commit behind the band */
      } else if (!Motion.reduce && document.startViewTransition) {
        document.startViewTransition(commit);
      } else {
        commit();
      }
      try { localStorage.setItem(THEME_STORAGE_KEY, mode); } catch (_) {}
    }

    if (window.PortfolioSegmentedInit) {
      window.PortfolioSegmentedInit(themeSeg, (mode) => applyTheme(mode));
    }
  }

  /* ---------- Glass toast ---------- */
  let toastTimer = 0;
  function toast(msg) {
    if (window.PortfolioGlass && window.PortfolioGlass.ready) { window.PortfolioGlass.toast(msg); return; }
    const t = document.getElementById('toast');
    if (!t) return;
    clearTimeout(toastTimer);
    t.textContent = msg;
    t.classList.add('show');
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  function cycleSeg(segId, label) {
    const seg = document.getElementById(segId);
    if (!seg) return;
    const radios = [...seg.querySelectorAll('input[type="radio"]')];
    const idx = Math.max(0, radios.findIndex((r) => r.checked));
    const next = radios[(idx + 1) % radios.length];
    next.checked = true;
    next.dispatchEvent(new Event('change', { bubbles: true }));
    toast(`${label}: ${next.nextElementSibling ? next.nextElementSibling.textContent : next.value}`);
  }

  function initShortcuts() {
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || e.repeat) return;
      if (e.target.closest && e.target.closest('textarea, select, [contenteditable], input:not([type="radio"]):not([type="checkbox"])')) return;
      if (document.body.classList.contains('menu-open') || document.querySelector('dialog[open]')) return;
      const k = e.key.toLowerCase();
      if (k === 't') cycleSeg('themeSeg', 'Theme');
      else if (k === 'f') cycleSeg('filterSeg', 'Filter');
      else if (e.key === '?') toast('Shortcuts: T changes theme, F cycles the project filter');
    });
  }

  /* ---------- Contact options live in data-* attributes on #contact ---------- */
  function initContact() {
    const sec = document.getElementById('contact');
    if (!sec) return;
    const { email, linkedin, resume } = sec.dataset;
    const wire = (id, href, ext) => {
      const a = document.getElementById(id);
      if (!a || !href) return;
      a.href = href;
      if (ext) { a.target = '_blank'; a.rel = 'noopener'; }
      a.hidden = false;
    };
    wire('mailBtn', email ? `mailto:${email}` : '', false);
    wire('linkedinBtn', linkedin, true);
    wire('resumeBtn', resume, true);
  }

  function initCopyLink() {
    const copyBtn = document.getElementById('copyBtn');
    const copyStatus = document.getElementById('copyStatus');
    const labelSpan = copyBtn ? copyBtn.querySelector('.btn-label') : null;
    if (!copyBtn || !copyStatus) return;

    let timer = 0;
    copyBtn.addEventListener('click', async () => {
      let ok = false;
      try {
        await navigator.clipboard.writeText(copyBtn.dataset.copy || 'https://github.com/pandarichundru');
        ok = true;
      } catch (_) {}

      clearTimeout(timer);
      copyBtn.classList.toggle('is-copied', ok);
      if (labelSpan) labelSpan.textContent = ok ? 'Copied ✓' : 'Copy link';
      copyStatus.textContent = ok
        ? 'GitHub profile link copied to clipboard.'
        : 'Copy blocked here. Select github.com/pandarichundru above instead.';

      timer = setTimeout(() => {
        copyBtn.classList.remove('is-copied');
        if (labelSpan) labelSpan.textContent = 'Copy link';
        copyStatus.textContent = '';
      }, 2500);
    });
  }

  function initScrollReveals() {
    const targets = [
      ...document.querySelectorAll('.sec-h > div, .about .cols > div, .stats > div, .skills li, .contact h2, .contact p, .contact .copy-row'),
    ];
    if (!targets.length) return;

    if (Motion.reduce || !('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('revealed'));
      return;
    }

    // Browsers with scroll-driven animations reveal in pure CSS; the observer below is the fallback.
    if (window.CSS && CSS.supports('animation-timeline: view()')) {
      targets.forEach((el) => el.classList.add('sd-reveal'));
      return;
    }

    const obs = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          obs.unobserve(entry.target);
        }
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });

    targets.forEach((el, idx) => {
      el.classList.add('reveal-ready');
      if (el.matches('.skills li')) {
        el.style.setProperty('--reveal-delay', `${Math.min((idx % 12) * 35, 350)}ms`);
      } else if (el.matches('.stats > div')) {
        el.style.setProperty('--reveal-delay', `${(idx % 3) * 70}ms`);
      }
      obs.observe(el);
    });
  }

  function boot() {
    document.documentElement.dataset.tier = Motion.getDeviceTier();
    initTheme();
    if (window.LiquidGlass) window.LiquidGlass.init();
    if (window.PortfolioNavInit) window.PortfolioNavInit();
    if (window.PortfolioProjectsInit) window.PortfolioProjectsInit();
    if (window.PortfolioTerrainInit) window.PortfolioTerrainInit();
    if (window.PortfolioCursorInit) window.PortfolioCursorInit();
    initCopyLink();
    initContact();
    initShortcuts();
    initScrollReveals();
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}), { once: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
