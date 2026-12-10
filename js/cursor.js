/* ==========================================================================
   Magnetic Stretching Colour-Inverting Cursor
   - Preserves mix-blend-mode: difference visual signature
   - Frame-rate-independent spring movement & elastic velocity deformation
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
    let lastTime = 0;
    let mx = window.innerWidth * 0.5;
    let my = window.innerHeight * 0.5;
    let lastAngle = 0;
    let isPointerDown = false;
    let isSelectingText = false;
    let currentHoverEl = null;
    let activeMagEl = null;
    let hitDirty = true;
    let cachedCtx = { state: 'default', targetScale: 1, mag: null };

    const mags = [...document.querySelectorAll('[data-magnetic]')];
    const xSpring = new Motion.Spring(mx, { stiffness: 380, damping: 28, mass: 0.75 });
    const ySpring = new Motion.Spring(my, { stiffness: 380, damping: 28, mass: 0.75 });
    const sSpring = new Motion.Spring(1, { stiffness: 320, damping: 25, mass: 0.75 });

    function resetMags() {
      for (const m of mags) {
        m.classList.remove('mag-on');
        m.style.removeProperty('--mag-x');
        m.style.removeProperty('--mag-y');
      }
      activeMagEl = null;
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
      } else if (!rafId) {
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    }

    function resolveContext(target) {
      if (!target || !target.closest) return { state: 'default', targetScale: 1, mag: null };

      if (document.body.classList.contains('orbiting')) {
        return { state: 'dragging', targetScale: 1.75, mag: null };
      }

      if (document.body.classList.contains('seg-dragging')) {
        return { state: 'dragging', targetScale: 1.45, mag: null };
      }

      const mag = target.closest('[data-magnetic]');
      if (mag) {
        const r = mag.getBoundingClientRect();
        const ts = Math.min(2.6, Math.max(1.35, (Math.max(r.width, r.height) / 26) * 0.58));
        return { state: 'magnetic', targetScale: ts, mag };
      }

      const seg = target.closest('.seg');
      if (seg) {
        return { state: 'slide', targetScale: 1.45, mag: null };
      }

      const projLink = target.closest('.proj .project-links a, .proj h3 a');
      if (projLink) {
        return { state: 'link', targetScale: 1.75, mag: null };
      }

      const proj = target.closest('.proj');
      if (proj) {
        return { state: 'card', targetScale: 2.1, mag: null };
      }

      const interactive = target.closest('a, button, label, summary, .skills li, .rocker');
      if (interactive) {
        return { state: 'link', targetScale: 1.65, mag: null };
      }

      const textTarget = target.closest('p, h1, h2, h3, .eyebrow, .status, .sample');
      if (textTarget) {
        return { state: 'text', targetScale: 0.72, mag: null };
      }

      const hero = target.closest('#top');
      if (hero) {
        return { state: 'drag', targetScale: 1.55, mag: null };
      }

      return { state: 'default', targetScale: 1, mag: null };
    }

    function updateMagnetics(pointerX, pointerY) {
      let currentClosest = null;
      for (const m of mags) {
        const r = m.getBoundingClientRect();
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
          currentClosest = m;
        } else {
          m.style.removeProperty('--mag-x');
          m.style.removeProperty('--mag-y');
        }
      }
      activeMagEl = currentClosest;
    }

    function tick(now) {
      rafId = 0;
      if (!enabled) return;
      if (document.hidden || !shown) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = lastTime ? Math.min(0.033, (now - lastTime) / 1000) : 0.016;
      lastTime = now;

      if (hitDirty) {
        hitDirty = false;
        const elAtPoint = document.elementFromPoint(mx, my) || currentHoverEl;
        cachedCtx = resolveContext(elAtPoint);
      }
      const ctx = cachedCtx;

      // Hide gracefully if user is actively dragging to select prose text
      if (isPointerDown && ctx.state === 'text') {
        isSelectingText = true;
      }
      cur.style.opacity = isSelectingText ? '0.18' : '1';
      cur.dataset.state = ctx.state;

      let tx = mx;
      let ty = my;
      if (ctx.mag) {
        const r = ctx.mag.getBoundingClientRect();
        const hx = r.left + r.width * 0.5;
        const hy = r.top + r.height * 0.5;
        tx = hx + (mx - hx) * 0.34;
        ty = hy + (my - hy) * 0.34;
      }

      xSpring.target = tx;
      ySpring.target = ty;
      sSpring.target = ctx.targetScale;

      const cx = xSpring.step(dt);
      const cy = ySpring.step(dt);
      const sc = sSpring.step(dt);

      const dx = tx - cx;
      const dy = ty - cy;
      const dist = Math.hypot(dx, dy);

      let sx = sc;
      let sy = sc;
      if (ctx.state === 'text') {
        sx = sc * 0.34;
        sy = sc * 1.45;
        lastAngle = 0;
      } else if (!ctx.mag && ctx.state !== 'drag' && ctx.state !== 'dragging' && ctx.state !== 'card') {
        const stretch = Math.min(dist * 0.016, 0.58);
        if (dist > 1.2) {
          lastAngle = Math.atan2(dy, dx);
        }
        sx = sc * (1 + stretch);
        sy = sc * (1 - stretch * 0.42);
      } else {
        lastAngle = 0;
      }

      cur.style.transform = `translate3d(${Math.round(mx - 30)}px, ${Math.round(my - 30)}px, 0)`;

      rafId = requestAnimationFrame(tick);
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
      hitDirty = true;
      if (!shown) {
        shown = true;
        xSpring.snap(mx);
        ySpring.snap(my);
        cur.style.opacity = '1';
      }
      updateMagnetics(mx, my);
    }, { passive: true });

    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') {
        hideCursor();
        return;
      }
      isPointerDown = true;
      hitDirty = true;
      cur.classList.add('is-pressed');
    }, { passive: true });

    window.addEventListener('pointerup', () => {
      isPointerDown = false;
      isSelectingText = false;
      hitDirty = true;
      cur.classList.remove('is-pressed');
    }, { passive: true });

    window.addEventListener('scroll', () => {
      if (!enabled || !shown) return;
      hitDirty = true;
      if (activeMagEl) updateMagnetics(mx, my);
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
