/* ==========================================================================
   Magnetic glass cursor
   - Read target bounds once per input frame. CSS handles magnetic springs.
   - Context-aware morphing: default, link, magnetic, card, drag, dragging, text
   - Strictly disabled on touch/coarse pointers and reduced-motion preferences
   - Scroll-safe & focus-safe (never traps magnetic elements or stays stuck)
   ========================================================================== */
(() => {
  'use strict';

  const Motion = window.PortfolioMotion;

  function init() {
    const cur = document.getElementById('cursor');
    if (!cur) return;

    let enabled = Motion.fine && !Motion.reduce;
    let rafId = 0;
    let shown = false;

    let mx = window.innerWidth * 0.5;
    let my = window.innerHeight * 0.5;

    let isPointerDown = false;
    let isSelectingText = false;
    let currentHoverEl = null;

    const mags = document.querySelectorAll('[data-magnetic]');
    function resetMags() {
      for (const m of mags) {
        m.classList.remove('mag-on');
        m.style.removeProperty('--mag-x');
        m.style.removeProperty('--mag-y');
      }
    }

    function hideCursor() {
      cur.style.opacity = '0';
      shown = false;
      currentHoverEl = null;
      isSelectingText = false;
      cur.dataset.state = 'default';
      resetMags();
    }

    function applyEnabledState() {
      enabled = Motion.fine && !Motion.reduce;
      document.body.classList.toggle('cc', enabled);
      if (!enabled) {
        hideCursor();
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      }
    }

    function requestTick() {
      if (!rafId && enabled && shown && !document.hidden) rafId = requestAnimationFrame(tick);
    }

    function resolveContext(target) {
      if (!target || !target.closest) return { state: 'default' };

      if (document.body.classList.contains('orbiting')) {
        return { state: 'dragging' };
      }

      if (document.body.classList.contains('seg-dragging')) {
        return { state: 'dragging' };
      }

      if (target.closest('[data-magnetic]')) return {state: 'magnetic'};

      const seg = target.closest('.seg');
      if (seg) {
        return { state: 'slide' };
      }

      const projLink = target.closest('.proj .project-links a, .proj h3 a');
      if (projLink) {
        return { state: 'link' };
      }

      const proj = target.closest('.proj');
      if (proj) {
        return { state: 'card' };
      }

      const interactive = target.closest('a, button, label, summary, .skills li, .rocker');
      if (interactive) {
        return { state: 'link' };
      }

      const textTarget = target.closest('p, h1, h2, h3, .eyebrow, .status, .sample');
      if (textTarget) {
        return { state: 'text' };
      }

      const hero = target.closest('#top');
      if (hero) {
        return { state: 'drag' };
      }

      return { state: 'default' };
    }

    function updateMagnetics(pointerX, pointerY) {
      const boxes = Array.from(mags, m => [m, m.getBoundingClientRect()]);
      for (const [m, r] of boxes) {
        if (r.width === 0 || r.height === 0) continue;
        const cx = r.left + r.width * 0.5;
        const cy = r.top + r.height * 0.5;
        const pad = 34;
        const inside = Math.abs(pointerX - cx) < r.width * 0.5 + pad && Math.abs(pointerY - cy) < r.height * 0.5 + pad;
        m.classList.toggle('mag-on', inside);
        if (inside) {
          const tx = Motion.clamp((pointerX - cx) * 0.28, -14, 14);
          const ty = Motion.clamp((pointerY - cy) * 0.28, -12, 12);
          m.style.setProperty('--mag-x', `${tx.toFixed(1)}px`);
          m.style.setProperty('--mag-y', `${ty.toFixed(1)}px`);
        } else {
          m.style.removeProperty('--mag-x');
          m.style.removeProperty('--mag-y');
        }
      }
    }

    function tick() {
      rafId = 0;
      if (!enabled) return;
      if (document.hidden || !shown) return;
      const ctx = resolveContext(document.elementFromPoint(mx, my) || currentHoverEl);
      updateMagnetics(mx, my);

      // Hide gracefully if user is actively dragging to select prose text
      if (isPointerDown && ctx.state === 'text') {
        isSelectingText = true;
      }
      cur.style.opacity = isSelectingText ? '0.18' : '1';
      cur.dataset.state = ctx.state;

      cur.style.transform = `translate3d(${Math.round(mx - 30)}px, ${Math.round(my - 30)}px, 0)`;

    }

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') {
        if (enabled) hideCursor();
        return;
      }
      if (!enabled) return;
      mx = e.clientX;
      my = e.clientY;
      currentHoverEl = e.target;
      if (!shown) {
        shown = true;
        cur.style.opacity = '1';
      }
      requestTick();
    }, { passive: true });

    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') {
        hideCursor();
        return;
      }
      isPointerDown = true;
      requestTick();
      cur.classList.add('is-pressed');
    }, { passive: true });

    window.addEventListener('pointerup', () => {
      isPointerDown = false;
      isSelectingText = false;
      requestTick();
      cur.classList.remove('is-pressed');
    }, { passive: true });

    window.addEventListener('scroll', () => {
      if (!enabled || !shown) return;
      requestTick();
    }, { passive: true });

    document.documentElement.addEventListener('pointerleave', hideCursor);
    window.addEventListener('blur', hideCursor);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) hideCursor();
    });

    Motion.onChange(applyEnabledState);
    applyEnabledState();
  }

  window.PortfolioCursorInit = init;
})();
