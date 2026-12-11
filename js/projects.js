/* ==========================================================================
   Segmented Liquid Glass Sliders & FLIP Project Grid Filtering
   - Clickable & draggable Liquid Glass segmented controls (filterSeg & themeSeg)
   - Interruption-safe FLIP layout transitions with smooth exit/enter animations
   - Sticky flashcard dock on wide hover screens; pointer-following panel light
   ========================================================================== */
(() => {
  'use strict';

  const Motion = window.PortfolioMotion;

  /**
   * Initialize a clickable + draggable segmented control with spring indicator.
   */
  function initSegmentedControl(seg, onValueChange) {
    if (!seg) return null;
    const radios = [...seg.querySelectorAll('input[type="radio"]')];
    const ind = seg.querySelector('.ind');
    if (!radios.length || !ind) return null;

    // Same spring as the hero nav capsule, plus the same goo layer for the elastic merge.
    let fx = seg.querySelector('.fx');
    if (!fx) {
      fx = document.createElement('span');
      fx.className = 'fx';
      fx.setAttribute('aria-hidden', 'true');
      seg.insertBefore(fx, ind);
      fx.appendChild(ind);
    }
    const posSpring = new Motion.Spring(0, { stiffness: 270, damping: 23, mass: 1 });
    let rafId = 0;
    let lastTime = 0;
    let dragging = false;
    let activePointerId = null;
    let startX = 0;
    let startY = 0;
    let suppressClick = false;
    let lastPos = 0;

    function getCheckedIndex() {
      return Math.max(0, radios.findIndex((r) => r.checked));
    }

    function renderIndicator(indexFloat, velocity = 0) {
      seg.style.setProperty('--i', indexFloat.toFixed(4));
      const cell = (seg.clientWidth - 8) / radios.length;
      const speedNorm = Math.min(0.75, Math.abs(velocity * cell) / 1400);
      const sx = 1 + speedNorm * 0.55 + (dragging ? 0.04 : 0);
      const sy = 1 - speedNorm * 0.14 - (dragging ? 0.05 : 0);
      ind.style.transform = `translate3d(calc(${indexFloat.toFixed(4)} * 100%), 0, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
    }

    function step(now) {
      rafId = 0;
      const dt = lastTime ? (now - lastTime) / 1000 : 0.016;
      lastTime = now;

      posSpring.step(dt);
      renderIndicator(posSpring.value, posSpring.velocity);

      if (!posSpring.settled(0.002)) {
        rafId = requestAnimationFrame(step);
      } else {
        posSpring.snap(posSpring.target);
        renderIndicator(posSpring.value, 0);
        lastTime = 0;
      }
    }

    function setIndex(idx, instant = false) {
      if (instant || Motion.reduce) {
        posSpring.snap(idx);
        renderIndicator(idx, 0);
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        return;
      }
      posSpring.target = idx;
      if (!rafId) {
        lastTime = 0;
        rafId = requestAnimationFrame(step);
      }
    }

    setIndex(getCheckedIndex(), true);

    let prevIdx = getCheckedIndex();
    seg.addEventListener('change', (e) => {
      const idx = getCheckedIndex();
      setIndex(idx, false);
      if (idx !== prevIdx) {
        const cell = (seg.clientWidth - 8) / radios.length;
        Motion.gravityBurst(fx, 4 + (idx + 0.5) * cell, seg.clientHeight / 2, (idx - prevIdx) * cell, { scale: 0.7 });
        prevIdx = idx;
      }
      if (typeof onValueChange === 'function') {
        onValueChange(radios[idx].value, e);
      }
    });

    function pointerIndexFloat(clientX) {
      const r = seg.getBoundingClientRect();
      const n = radios.length;
      const raw = ((clientX - r.left) / Math.max(1, r.width)) * n - 0.5;
      return Motion.clamp(raw, 0, n - 1);
    }

    function pickNearestIndex(clientX) {
      const r = seg.getBoundingClientRect();
      const n = radios.length;
      return Motion.clamp(Math.floor(((clientX - r.left) / Math.max(1, r.width)) * n), 0, n - 1);
    }

    seg.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      activePointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      dragging = false;
      lastPos = posSpring.value;
    });

    seg.addEventListener('pointermove', (e) => {
      if (activePointerId !== e.pointerId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!dragging && Math.abs(dx) > 6 && Math.abs(dx) >= Math.abs(dy)) {
        dragging = true;
        seg.classList.add('is-dragging');
        document.body.classList.add('seg-dragging');
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        try { seg.setPointerCapture(e.pointerId); } catch (_) {}
      }
      if (dragging) {
        const nextPos = pointerIndexFloat(e.clientX);
        const vel = (nextPos - lastPos) * 45;
        lastPos = nextPos;
        posSpring.snap(nextPos);
        renderIndicator(nextPos, vel);
      }
    });

    function finishDrag(e, commit) {
      if (activePointerId !== e.pointerId) return;
      const wasDragging = dragging;
      dragging = false;
      activePointerId = null;
      seg.classList.remove('is-dragging');
      document.body.classList.remove('seg-dragging');

      if (wasDragging) {
        if (commit) {
          const targetIdx = pickNearestIndex(e.clientX);
          const targetRadio = radios[targetIdx];
          if (!targetRadio.checked) {
            targetRadio.checked = true;
            targetRadio.dispatchEvent(new Event('change', { bubbles: true }));
          } else {
            setIndex(targetIdx, false);
          }
          suppressClick = true;
          setTimeout(() => { suppressClick = false; }, 120);
        } else {
          setIndex(getCheckedIndex(), false);
        }
      }
    }

    seg.addEventListener('pointerup', (e) => finishDrag(e, true));
    seg.addEventListener('pointercancel', (e) => finishDrag(e, false));
    seg.addEventListener('lostpointercapture', (e) => finishDrag(e, false));
    seg.addEventListener('click', (e) => {
      if (suppressClick) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    return {
      sync(instant = true) {
        setIndex(getCheckedIndex(), instant);
      },
    };
  }

  function initProjects() {
    const grid = document.getElementById('projects');
    const filterSeg = document.getElementById('filterSeg');
    const countEl = document.getElementById('projectCount');
    if (!grid || !filterSeg) return;

    const cards = [...grid.querySelectorAll('.proj')];
    let filterSeq = 0;

    function clearInlineCardMotion(card) {
      card.getAnimations().forEach((a) => a.cancel());
      card.classList.remove('is-exiting');
      card.removeAttribute('data-glass-skip');
      card.style.position = '';
      card.style.left = '';
      card.style.top = '';
      card.style.width = '';
      card.style.height = '';
      card.style.margin = '';
      card.style.zIndex = '';
      card.style.pointerEvents = '';
    }

    function applyFilter(category) {
      const seq = ++filterSeq;
      const gridRectBefore = grid.getBoundingClientRect();
      const beforeRects = new Map();

      for (const c of cards) {
        clearInlineCardMotion(c);
        if (!c.hidden) {
          beforeRects.set(c, c.getBoundingClientRect());
        }
      }

      const exiting = [];
      const staying = [];
      const entering = [];
      let visibleCount = 0;

      for (const c of cards) {
        const shouldShow = category === 'all' || c.dataset.cat === category;
        const wasVisible = beforeRects.has(c);
        if (shouldShow) visibleCount++;

        if (wasVisible && shouldShow) staying.push(c);
        else if (!wasVisible && shouldShow) entering.push(c);
        else if (wasVisible && !shouldShow) exiting.push(c);
      }

      if (Motion.reduce) {
        for (const c of cards) {
          c.hidden = !(category === 'all' || c.dataset.cat === category);
        }
      } else {
        // Lock grid height from before -> after so page below never jumps abruptly
        const beforeH = gridRectBefore.height;
        grid.style.minHeight = `${beforeH}px`;

        // Set final hidden states for layout calculation
        for (const c of exiting) c.hidden = true;
        for (const c of entering) c.hidden = false;
        for (const c of staying) c.hidden = false;

        // Measure target height
        grid.style.minHeight = '';
        const targetH = grid.getBoundingClientRect().height;
        grid.style.minHeight = `${beforeH}px`;

        // Animate grid height smoothly
        const heightAnim = grid.animate(
          [{ minHeight: `${beforeH}px` }, { minHeight: `${targetH}px` }],
          { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
        heightAnim.onfinish = () => {
          if (seq === filterSeq) grid.style.minHeight = '';
        };

        // Temporarily re-show exiting cards as absolute overlays at their pre-filter coordinates
        const gridRectAfter = grid.getBoundingClientRect();
        for (const c of exiting) {
          const oldR = beforeRects.get(c);
          c.hidden = false;
          c.classList.add('is-exiting');
          c.setAttribute('data-glass-skip', '');
          c.style.position = 'absolute';
          c.style.left = `${oldR.left - gridRectAfter.left}px`;
          c.style.top = `${oldR.top - gridRectAfter.top}px`;
          c.style.width = `${oldR.width}px`;
          c.style.height = `${oldR.height}px`;
          c.style.zIndex = '0';
          c.style.pointerEvents = 'none';

          const anim = c.animate(
            [
              { opacity: 1, transform: 'scale(1)' },
              { opacity: 0, transform: 'scale(0.93) translateY(8px)' },
            ],
            { duration: 220, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' }
          );
          anim.onfinish = () => {
            if (seq !== filterSeq) return;
            clearInlineCardMotion(c);
            c.hidden = true;
          };
        }

        // FLIP staying cards smoothly into new positions
        for (const c of staying) {
          const oldR = beforeRects.get(c);
          const nextR = c.getBoundingClientRect();
          const dx = oldR.left - nextR.left;
          const dy = oldR.top - nextR.top;
          if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
            c.animate(
              [
                { translate: `${dx}px ${dy}px` },
                { translate: '0px 0px' },
              ],
              { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
            );
          }
        }

        // Refresh WebGL glass backdrop snapshots after FLIP settles
        setTimeout(() => {
          if (seq !== filterSeq) return;
          for (const c of cards) {
            if (!c.hidden) c.dispatchEvent(new Event('glass-measure'));
          }
        }, 500);

        // Staggered entrance for newly appearing cards
        entering.forEach((c, idx) => {
          c.animate(
            [
              { opacity: 0, translate: '0 18px', scale: '0.96' },
              { opacity: 1, translate: '0 0', scale: '1' },
            ],
            {
              duration: 440,
              delay: Math.min(idx * 45, 160),
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'backwards',
            }
          );
        });
      }

      if (countEl) {
        const label = category === 'all' ? '' : ` · Filtered by ${category}`;
        countEl.textContent = `${visibleCount} ${visibleCount === 1 ? 'entry' : 'entries'}${label} · Public work, experience, and technical projects.`;
      }
    }

    /* ---------- Flashcard dock: a sticky preview column that never covers any text ---------- */
    const work = document.getElementById('work');
    const dockMQ = window.matchMedia('(hover: hover) and (min-width: 1100px)');
    let dock = null;
    let dockCard = null;
    let dockTimer = 0;
    let activeFilter = 'all';
    const defaultCard = () => cards.find((c) => activeFilter === 'all' || c.dataset.cat === activeFilter);
    function setDock(card) {
      if (!dock || !card || dockCard === card) return;
      const src = card.querySelector('.thumb');
      if (!src) return;
      dockCard = card;
      dock.dataset.cat = card.dataset.cat || '';
      const stage = dock.querySelector('.dock-stage') || dock;
      stage.replaceChildren(src.cloneNode(true));
      dock.dispatchEvent(new Event('glass-measure'));
    }
    function syncDock() {
      if (dockMQ.matches && work && !dock) {
        dock = document.createElement('aside');
        dock.className = 'dock';
        dock.setAttribute('aria-hidden', 'true');
        const stage = document.createElement('div');
        stage.className = 'dock-stage';
        dock.append(stage);
        work.append(dock);
        setDock(defaultCard());
      }
    }
    syncDock();
    if (dockMQ.addEventListener) dockMQ.addEventListener('change', syncDock);
    const previewFrom = (e) => {
      const c = e.target.closest && e.target.closest('.proj');
      if (c && !c.hidden && !c.classList.contains('is-exiting')) { clearTimeout(dockTimer); setDock(c); }
    };
    grid.addEventListener('pointerover', previewFrom);
    grid.addEventListener('focusin', previewFrom);
    grid.addEventListener('pointerleave', () => {
      clearTimeout(dockTimer);
      dockTimer = setTimeout(() => setDock(defaultCard()), 350);
    });

    initSegmentedControl(filterSeg, (val) => {
      activeFilter = val;
      applyFilter(val);
      setDock(defaultCard());
    });

    /* ---------- Case-study dialog (native <dialog>: focus trap, Escape, top layer) ---------- */
    const dlg = document.getElementById('caseDialog');
    if (!dlg || typeof dlg.showModal !== 'function') {
      grid.querySelectorAll('.case-btn').forEach((b) => b.remove());
    } else {
      const body = dlg.querySelector('.case-body');
      let opener = null;
      const el = (tag, cls, text) => {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text) n.textContent = text;
        return n;
      };
      grid.addEventListener('click', (e) => {
        const btn = e.target.closest('.case-btn');
        if (!btn) return;
        const card = btn.closest('.proj');
        const tpl = card?.querySelector('template.case-tpl');
        if (!tpl) return;
        if (window.PortfolioGlass && window.PortfolioGlass.ready) {
          const t = tpl.dataset;
          window.PortfolioGlass.openCase({
            cat: card.dataset.cat || '', kind: t.kind, title: t.title,
            link: t.link, linkLabel: t.linkLabel, outcome: t.outcome,
            sections: [...tpl.content.children].map((n) => ({ h: n.dataset.h || '', html: n.outerHTML })),
          });
          return;
        }
        dlg.dataset.cat = card.dataset.cat || '';
        opener = btn;
        body.replaceChildren();
        const d = tpl.dataset;
        const art = card.querySelector('.thumb');
        if (art) {
          const wrap = el('div', 'case-art');
          wrap.append(art.cloneNode(true));
          body.append(wrap);
        }
        body.append(el('p', 'case-kind', d.kind), el('h2', 'case-title', d.title));
        body.lastChild.id = 'caseTitle';
        for (const node of tpl.content.children) {
          const sec = el('section', 'case-sec');
          sec.append(el('h3', '', node.dataset.h), node.cloneNode(true));
          body.append(sec);
        }
        if (d.outcome) {
          const sec = el('section', 'case-sec case-result');
          sec.append(el('h3', '', 'Result'), el('p', '', d.outcome));
          body.append(sec);
        }
        if (d.link) {
          const a = el('a', 'btn solid case-link');
          a.href = d.link;
          a.target = '_blank';
          a.rel = 'noopener';
          a.append(el('span', 'btn-label', d.linkLabel || 'Open project'), el('span', 'btn-arrow', '↗'));
          body.append(a);
        }
        dlg.showModal();
        dlg.scrollTop = 0;
      });
      dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
      dlg.addEventListener('close', () => { if (opener && opener.isConnected) opener.focus({ preventScroll: true }); });
    }

    /* ---------- Pointer-following light on each panel (no tilt, no movement) ---------- */
    if (Motion.fine && !Motion.reduce) {
      for (const card of cards) {
        let pending = false;
        let lastX = 0;
        card.addEventListener('pointermove', (e) => {
          if (e.pointerType === 'touch') return;
          lastX = e.clientX;
          if (pending) return;
          pending = true;
          requestAnimationFrame(() => {
            pending = false;
            const r = card.getBoundingClientRect();
            if (r.width > 0) card.style.setProperty('--lx', `${(((lastX - r.left) / r.width) * 100).toFixed(1)}%`);
          });
        }, { passive: true });
      }
    }
  }

  window.PortfolioSegmentedInit = initSegmentedControl;
  window.PortfolioProjectsInit = initProjects;
})();
