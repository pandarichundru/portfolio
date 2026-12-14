/* ==========================================================================
   Gooey Gravity Navigation & Fullscreen Mobile Menu Sheet
   - Elastic spring-interpolated capsule + stretch deformation on travel
   - Ballistic particle bursts with gravity & pooled DOM nodes (glitch-free on rapid clicks)
   - Synchronized with scroll spy, resize, fonts, and browser history (pushState / popstate)
   - Dynamic circular clip-path mobile sheet centered on the burger trigger
   ========================================================================== */
(() => {
  'use strict';

  const Motion = window.PortfolioMotion;
  const SECTION_IDS = ['top', 'work', 'about', 'contact'];

  function init() {
    const nav = document.getElementById('nav');
    const fx = nav ? nav.querySelector('.fx') : null;
    const pill = nav ? nav.querySelector('.pill') : null;
    const links = nav ? [...nav.querySelectorAll('a[data-t]')] : [];
    const burger = document.getElementById('burger');
    const sheet = document.getElementById('sheet');
    const sheetLinks = sheet ? [...sheet.querySelectorAll('a[data-t]')] : [];

    if (!nav || !fx || !pill || !links.length) return;

    let currentId = null;
    let lockUntil = 0;
    let navSeq = 0;

    // Spring state for the gooey capsule so rapid clicks smoothly redirect mid-flight
    const leftSpring = new Motion.Spring(0, { stiffness: 270, damping: 23, mass: 1 });
    const widthSpring = new Motion.Spring(0, { stiffness: 270, damping: 24, mass: 1 });
    let initializedGeometry = false;
    let pillRaf = 0;
    let lastTime = 0;

    function syncPillDom() {
      const w = Math.max(0, widthSpring.value);
      const x = leftSpring.value;
      const vx = leftSpring.velocity;
      const speedNorm = Math.min(0.75, Math.abs(vx) / 1400);
      const sx = 1 + speedNorm * 0.55;
      const sy = 1 - speedNorm * 0.14;

      pill.style.width = `${w.toFixed(2)}px`;
      pill.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
    }

    function stepPill(now) {
      pillRaf = 0;
      const dt = lastTime ? (now - lastTime) / 1000 : 0.016;
      lastTime = now;

      leftSpring.step(dt);
      widthSpring.step(dt);
      syncPillDom();

      if (!leftSpring.settled(0.08) || !widthSpring.settled(0.08)) {
        pillRaf = requestAnimationFrame(stepPill);
      } else {
        leftSpring.snap(leftSpring.target);
        widthSpring.snap(widthSpring.target);
        syncPillDom();
        lastTime = 0;
      }
    }

    function measureLink(linkEl) {
      const navRect = nav.getBoundingClientRect();
      const linkRect = linkEl.getBoundingClientRect();
      return {
        left: linkRect.left - navRect.left,
        width: linkRect.width,
        centerX: linkRect.left - navRect.left + linkRect.width * 0.5,
        centerY: navRect.height * 0.5,
      };
    }

    function spawnGravityBurst(cx, cy, jumpDelta) {
      if (getComputedStyle(nav).display === 'none') return;
      Motion.gravityBurst(fx, cx, cy, jumpDelta);
    }

    function activate(id, { particles = true, instant = false } = {}) {
      const targetLink = links.find((l) => l.dataset.t === id);
      if (!targetLink) return;

      const changed = currentId !== id;
      currentId = id;

      links.forEach((l) => {
        const isCurrent = l === targetLink;
        l.classList.toggle('on', isCurrent);
        if (isCurrent) l.setAttribute('aria-current', 'location');
        else l.removeAttribute('aria-current');
      });

      sheetLinks.forEach((l) => {
        const isCurrent = l.dataset.t === id;
        l.classList.toggle('on', isCurrent);
        if (isCurrent) l.setAttribute('aria-current', 'location');
        else l.removeAttribute('aria-current');
      });

      const geom = measureLink(targetLink);
      if (geom.width <= 0) return;

      const prevCenter = leftSpring.value + widthSpring.value * 0.5;

      if (!initializedGeometry || instant || Motion.reduce) {
        leftSpring.snap(geom.left);
        widthSpring.snap(geom.width);
        initializedGeometry = true;
        syncPillDom();
        if (pillRaf) {
          cancelAnimationFrame(pillRaf);
          pillRaf = 0;
        }
        return;
      }

      if (!changed && Math.abs(leftSpring.target - geom.left) < 0.5 && Math.abs(widthSpring.target - geom.width) < 0.5) {
        return;
      }

      leftSpring.target = geom.left;
      widthSpring.target = geom.width;
      if (!pillRaf) {
        lastTime = 0;
        pillRaf = requestAnimationFrame(stepPill);
      }

      if (particles && changed) {
        spawnGravityBurst(geom.centerX, geom.centerY, geom.centerX - prevCenter);
      }
    }

    function place(instant = true) {
      if (!currentId) return;
      const targetLink = links.find((l) => l.dataset.t === currentId);
      if (!targetLink) return;
      const geom = measureLink(targetLink);
      if (geom.width <= 0) return;
      if (instant) {
        leftSpring.snap(geom.left);
        widthSpring.snap(geom.width);
        syncPillDom();
      } else {
        leftSpring.target = geom.left;
        widthSpring.target = geom.width;
        if (!pillRaf) {
          lastTime = 0;
          pillRaf = requestAnimationFrame(stepPill);
        }
      }
    }

    /* ---------- Burger origin + Mobile Menu Sheet ---------- */
    function updateSheetOrigin() {
      if (!burger || !sheet) return;
      const r = burger.getBoundingClientRect();
      if (r.width > 0) {
        sheet.style.setProperty('--bx', `${(r.left + r.width * 0.5).toFixed(1)}px`);
        sheet.style.setProperty('--by', `${(r.top + r.height * 0.5).toFixed(1)}px`);
      }
    }

    const pageContainers = [
      nav,
      document.querySelector('.brand'),
      document.getElementById('main-content'),
      document.querySelector('footer'),
    ].filter(Boolean);

    function toggleSheet(open, restoreFocus = false) {
      if (!burger || !sheet) return;
      updateSheetOrigin();
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Menu');
      sheet.classList.toggle('open', open);
      document.body.classList.toggle('menu-open', open);
      if (open) sheet.removeAttribute('inert');
      else sheet.setAttribute('inert', '');

      pageContainers.forEach((el) => { el.inert = open; });

      if (open) {
        if (sheet.hasAttribute('tabindex') === false) sheet.setAttribute('tabindex', '-1');
        sheet.focus({ preventScroll: true });
      } else if (restoreFocus || sheet.contains(document.activeElement)) {
        burger.focus();
      }
    }

    if (burger && sheet) {
      updateSheetOrigin();
      burger.addEventListener('click', (e) => {
        const isOpen = burger.getAttribute('aria-expanded') === 'true';
        const nextOpen = !isOpen;
        toggleSheet(nextOpen, isOpen);
        // On keyboard activation (detail === 0), focus first navigation item directly
        if (nextOpen && e.detail === 0) {
          const activeSheetLink = sheet.querySelector('a.on') || sheet.querySelector('a');
          if (activeSheetLink) requestAnimationFrame(() => activeSheetLink.focus());
        }
      });

      window.addEventListener('keydown', (e) => {
        if (burger.getAttribute('aria-expanded') !== 'true') return;
        if (e.key === 'Escape') {
          e.preventDefault();
          toggleSheet(false, true);
          return;
        }
        if (e.key === 'Tab') {
          const focusables = [burger, ...sheetLinks];
          const idx = focusables.indexOf(document.activeElement);
          e.preventDefault();
          const next = (idx + (e.shiftKey ? -1 : 1) + focusables.length) % focusables.length;
          focusables[next].focus();
        }
      });
    }

    /* ---------- Scroll & History Synchronization ---------- */
    function resolveSectionFromScroll() {
      if (window.scrollY <= 12) return 'top';
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 8) {
        return 'contact';
      }
      let active = 'top';
      const threshold = window.innerHeight * 0.42;
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= threshold) {
          active = id;
        }
      }
      return active;
    }

    function syncFromScroll(force = false) {
      const heroBar = document.querySelector('.hero-bar');
      if (heroBar && (scrollY <= 110 || heroBar.style.getPropertyValue('--hero-bar-opacity') !== '0.000')) {
        const fade = Motion.clamp(1 - window.scrollY / 110, 0, 1);
        heroBar.style.setProperty('--hero-bar-opacity', fade.toFixed(3));
      }
      if (!force && performance.now() < lockUntil) return;
      const target = resolveSectionFromScroll();
      if (target !== currentId) activate(target, { particles: false });
    }

    let scrollPending = false;
    window.addEventListener('scroll', () => {
      if (!scrollPending) {
        scrollPending = true;
        requestAnimationFrame(() => {
          scrollPending = false;
          syncFromScroll(false);
        });
      }
    }, { passive: true });

    // Cancel smooth scroll lock if user explicitly interrupts with wheel/touch
    // Resume scroll-spy exactly when smooth scrolling ends (timeout below stays as a fallback).
    window.addEventListener('scrollend', () => {
      if (performance.now() < lockUntil + 400) { lockUntil = 0; syncFromScroll(true); }
    });
    Motion.onChange(() => place(true));
    window.addEventListener('wheel', () => { lockUntil = 0; }, { passive: true });
    window.addEventListener('touchmove', () => { lockUntil = 0; }, { passive: true });

    document.addEventListener('click', (e) => {
      const anchor = e.target.closest('a[data-t]');
      if (!anchor) return;
      const id = anchor.dataset.t;
      if (!SECTION_IDS.includes(id)) return;

      e.preventDefault();
      const seq = ++navSeq;
      lockUntil = performance.now() + 920;

      if (location.hash !== `#${id}`) {
        try { history.pushState(null, '', `#${id}`); } catch (_) {}
      }

      const wasSheetOpen = burger && burger.getAttribute('aria-expanded') === 'true';
      activate(id, { particles: true });
      if (wasSheetOpen) toggleSheet(false, false);

      const targetEl = document.getElementById(id);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: Motion.reduce ? 'auto' : 'smooth', block: 'start' });
        if (wasSheetOpen) {
          targetEl.focus({ preventScroll: true });
        }
      }

      setTimeout(() => {
        if (seq === navSeq) {
          lockUntil = 0;
          syncFromScroll(true);
        }
      }, 950);
    });

    window.addEventListener('popstate', () => {
      if (document.documentElement.hasAttribute('data-case-open') || location.pathname.startsWith('/work/')) return;
      const hashId = location.hash.slice(1);
      const targetId = SECTION_IDS.includes(hashId) ? hashId : 'top';
      lockUntil = performance.now() + 700;
      activate(targetId, { particles: true });
      const el = document.getElementById(targetId);
      if (el) el.scrollIntoView({ behavior: Motion.reduce ? 'auto' : 'smooth', block: 'start' });
    });

    window.addEventListener('resize', () => {
      updateSheetOrigin();
      place(true);
    }, { passive: true });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => place(true));
    }

    const initialHash = location.hash.slice(1);
    const initialId = SECTION_IDS.includes(initialHash) ? initialHash : resolveSectionFromScroll();
    activate(initialId, { particles: false, instant: true });
    requestAnimationFrame(() => place(true));

    // Expose tiny helper for debugging/testing
    window.PortfolioNav = {
      activate,
      get current() { return currentId; },
    };
  }

  window.PortfolioNavInit = init;
})();
