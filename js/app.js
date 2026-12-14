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

    const initial = root.dataset.theme || 'system';
    themeSeg.querySelector(`input[value="${initial}"]`).checked = true;
    setThemeAttr(initial);

    function save(mode) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, mode);
        localStorage.removeItem('ec.theme');
      } catch (_) {}
    }
    if (initial !== 'system') save(initial);

    let revision = 0;
    function applyTheme(mode) {
      const request = ++revision;
      save(mode);
      // The glass sweep also calls its callback if it can't start. Only the
      // latest selection may commit, once, even on rapid successive changes.
      let committed = false;
      const commit = () => {
        if (committed || request !== revision) return;
        committed = true;
        setThemeAttr(mode);
      };
      const glass = window.PortfolioGlass;
      if (!Motion.reduce && glass?.ready && (glass.turnTheme(mode, commit) || committed)) return;
      if (!Motion.reduce && document.startViewTransition) document.startViewTransition(commit);
      else commit();
    }

    window.PortfolioSegmentedInit(themeSeg, applyTheme);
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
      if (document.body.classList.contains('menu-open') || document.querySelector('dialog[open], [role=dialog][data-open]')) return;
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
    const slider = sec.querySelector('.slide-fallback input');
    function downloadResume() {
      if (!resume) return;
      const link = document.createElement('a');
      link.href = resume;
      link.download = '';
      link.click();
    }
    // Firefox can suppress a second change at the same endpoint after a drag.
    slider.addEventListener('keydown', event => {
      if (event.key !== 'End' || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      if (!event.repeat) downloadResume();
    });
    slider.addEventListener('change', () => {
      if (slider.valueAsNumber >= 95) downloadResume();
      slider.value = '0';
    });

    const plan = document.getElementById('planDialog');
    document.getElementById('planBtn').addEventListener('click', () => {
      plan.showModal();
      plan.scrollTop = 0;
    });
    plan.querySelector('[data-close]').addEventListener('click', () => plan.close());
    plan.querySelector('form').addEventListener('submit', async event => {
      event.preventDefault();
      const values = new FormData(event.currentTarget);
      const topic = values.get('topic').trim();
      const when = values.get('when');
      const time = when && new Date(when).toLocaleString(undefined, {
        weekday:'long', month:'long', day:'numeric', hour:'numeric', minute:'2-digit', timeZoneName:'short',
      });
      const note = `Hi Pandari, I'm ${values.get('name').trim()}. `
        + (topic ? `I'd like to talk about ${topic}.` : "I'd like to connect.")
        + (time ? ` Would ${time} work for a conversation?` : '');
      try {
        await navigator.clipboard.writeText(note);
        plan.close();
        toast('Note copied');
      } catch {
        const field = plan.querySelector('textarea');
        field.hidden = false;
        field.value = note;
        field.select();
        plan.querySelector('[role=status]').textContent = 'Copy blocked. Select and copy the draft.';
      }
    });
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
      if (labelSpan) labelSpan.textContent = ok ? 'Copied' : 'Copy link';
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
    if (Motion.reduce || !('IntersectionObserver' in window)) return;
    // A view timeline rewinds when scrolling back. Only animate the first
    // entrance from below, leaving content visible even if observation fails.
    const targets = document.querySelectorAll(
      '.sec-h > div:first-child, .projects > .proj, .about .cols > div, .timeline li, .stats > div, .skills li, .contact h2, .contact p, .contact-field'
    );
    const obs = new IntersectionObserver((entries) => {
      let project = 0;
      for (const entry of entries) {
        if (entry.isIntersecting) {
          if (entry.boundingClientRect.top > 0 && !Motion.reduce) {
            if (entry.target.matches('.proj')) {
              entry.target.style.setProperty('--reveal-delay', `${project++ * 70}ms`);
            }
            entry.target.classList.add('revealed');
          }
          obs.unobserve(entry.target);
        }
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });

    targets.forEach((el, idx) => {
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
    // The terrain already tested WebGL2. Avoid downloading the component
    // bundle on the Canvas path. Its own entry point mounts exactly once.
    const ready = () => {
      const motion = document.querySelector('.motion-control.gl-source');
      if (motion) motion.inert = true;
      // The glass accordion visually hides the selected trigger. Keep its
      // name available in the heading list when its panel is expanded.
      document.querySelectorAll('#gl-toolkit [data-glass-accordion-heading]').forEach(heading => {
        heading.setAttribute('aria-label', heading.textContent.trim());
      });
      window.dispatchEvent(new Event('portfolio-ready'));
    };
    if (document.getElementById('top').dataset.renderer === 'webgl2'
        && !matchMedia('(prefers-reduced-transparency: reduce)').matches) {
      const script = document.createElement('script');
      script.src = '/js/liquid-glass-ui.js';
      script.onerror = ready;
      script.onload = () => {
        // openCase becomes callable when the overlay root has committed.
        const overlays = document.getElementById('gl-overlays');
        if (!overlays || overlays.firstChild) return ready();
        const mounted = new MutationObserver(() => {
          mounted.disconnect();
          ready();
        });
        mounted.observe(overlays, {childList: true});
      };
      document.head.append(script);
    } else ready();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
