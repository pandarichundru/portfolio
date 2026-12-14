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
      card.inert = false;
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

    const byId = (id) => document.getElementById(id);
    const tools = document.querySelector('.work-tools');
    const search = byId('find');
    const sort = byId('sort');
    const publicOnly = byId('publicOnly');
    const toggle = byId('toolsToggle');
    const reset = byId('resetTools');
    const summary = byId('activeTools');
    const results = byId('matches');
    const titles = new Map(cards.map(c => [c, c.querySelector('.case-tpl').dataset.title]));
    const searchable = new Map(cards.map(c => [c, c.textContent.toLowerCase().replace(/\s+/g, ' ')]));
    const categories = ['data', 'ai', 'support'];
    let visible = cards;

    function applyFilter(category) {
      const query = search.value.trim().toLowerCase();
      const matches = c => (category === 'all' || c.dataset.cat === category)
        && (!publicOnly.checked || c.classList.contains('proj--feature'))
        && searchable.get(c).includes(query);
      const ordered = [...cards];
      if (sort.value === 'az') ordered.sort((a, b) => titles.get(a).localeCompare(titles.get(b)));
      if (sort.value === 'area') ordered.sort((a, b) => categories.indexOf(a.dataset.cat) - categories.indexOf(b.dataset.cat));
      visible = ordered.filter(matches);
      const active = [
        category !== 'all' && filterSeg.querySelector(':checked + span').textContent,
        query && '“' + search.value.trim() + '”',
        sort.value !== 'featured' && sort.selectedOptions[0].textContent,
        publicOnly.checked && 'Public work only',
      ].filter(Boolean);
      summary.textContent = active.join(' · ');
      summary.hidden = reset.hidden = !active.length;
      const seq = ++filterSeq;
      const gridRectBefore = grid.getBoundingClientRect();
      const beforeRects = new Map();

      cards.forEach(clearInlineCardMotion);
      for (const c of cards) {
        if (!c.hidden) {
          beforeRects.set(c, c.getBoundingClientRect());
        }
      }

      const exiting = [];
      const staying = [];
      const entering = [];
      // Keep keyboard traversal in the same order as the cards.
      if (ordered.some((c, i) => grid.children[i] !== c)) grid.append(...ordered);
      grid.getAnimations().forEach(a => a.cancel());
      grid.style.minHeight = '';

      for (const c of cards) {
        const shouldShow = visible.includes(c);
        const wasVisible = beforeRects.has(c);

        if (wasVisible && shouldShow) staying.push(c);
        else if (!wasVisible && shouldShow) entering.push(c);
        else if (wasVisible && !shouldShow) exiting.push(c);
      }

      if (Motion.reduce) {
        for (const c of cards) {
          c.hidden = !visible.includes(c);
        }
      } else {
        // Lock grid height from before -> after so page below never jumps abruptly
        const beforeH = gridRectBefore.height;

        // Set final hidden states for layout calculation
        for (const c of exiting) c.hidden = true;
        for (const c of entering) c.hidden = false;
        for (const c of staying) c.hidden = false;

        // Read all final bounds before moving any of the departing cards.
        const gridRectAfter = grid.getBoundingClientRect();
        const targetH = gridRectAfter.height;
        const finalRects = new Map(staying.map(c => [c, c.getBoundingClientRect()]));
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
        for (const c of exiting) {
          const oldR = beforeRects.get(c);
          c.hidden = false;
          c.classList.add('is-exiting');
          c.inert = true;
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
          const nextR = finalRects.get(c);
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
              delay: idx * 70,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'backwards',
            }
          );
        });
      }

      const count = visible.length;
      countEl.textContent = count
        ? [count + (count === 1 ? ' entry' : ' entries'), ...active].join(' · ')
        : 'No projects match. Reset the filters or try another search.';
      setDock(visible[0]);
    }

    /* ---------- Flashcard dock: a sticky preview column that never covers any text ---------- */
    const work = document.getElementById('work');
    const dockMQ = window.matchMedia('(hover: hover) and (min-width: 1100px)');
    let dock = null;
    let dockCard = null;
    let dockTimer = 0;
    let activeFilter = 'all';
    const defaultCard = () => visible[0];
    function setDock(card) {
      if (!dock) return;
      dock.hidden = !card;
      if (!card || dockCard === card) return;
      dockCard = card;
      dock.dataset.cat = card.dataset.cat;
      const stage = dock.querySelector('.dock-stage');
      const previous = stage.lastElementChild;
      const next = card.querySelector('.thumb').cloneNode(true);
      // At most two layers, even while moving quickly through the list.
      if (previous && !Motion.reduce) {
        stage.replaceChildren(previous, next);
        previous.getAnimations().forEach(animation => animation.cancel());
        previous.animate([{opacity: 1}, {opacity: 0}], {duration: 155}).onfinish = () => previous.remove();
        next.animate([{opacity: 0}, {opacity: 1}], {duration: 180});
      } else stage.replaceChildren(next);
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
      dockTimer = setTimeout(() => setDock(grid.querySelector('.proj:focus-within') || defaultCard()), 350);
    });

    function refresh() {
      applyFilter(activeFilter);
      results.hidden = true;
    }
    initSegmentedControl(filterSeg, (value) => {
      activeFilter = value;
      refresh();
    });
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(open));
      tools.classList.toggle('expanded', open);
      tools.dispatchEvent(new Event('glass-measure'));
    });
    sort.addEventListener('change', refresh);
    publicOnly.addEventListener('change', refresh);
    reset.addEventListener('click', () => {
      sort.value = 'featured';
      publicOnly.checked = false;
      search.value = '';
      const all = filterSeg.querySelector('[value=all]');
      all.checked = true;
      all.dispatchEvent(new Event('change', {bubbles: true}));
      (toggle.offsetWidth ? toggle : search).focus({preventScroll: true});
    });

    // The same search, sorting and filters work on both rendering paths.
    const skills = [...document.querySelectorAll('.skill-group li, .credentials li')];
    const pages = [...document.querySelectorAll('#nav a')];
    function suggest() {
      const term = search.value.trim().toLowerCase();
      results.replaceChildren();
      const add = (kind, label, action) => {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = kind + ' · ' + label;
        button.addEventListener('click', () => {
          search.focus({preventScroll: true});
          results.hidden = true;
          action();
        });
        item.append(button);
        results.append(item);
      };
      if (term) {
        visible.forEach(card => add('Work', titles.get(card), () => card.querySelector('.case-btn').click()));
        for (const skill of skills) {
          if (!skill.textContent.toLowerCase().includes(term)) continue;
          add('Toolkit', skill.textContent, () => {
            const name = skill.closest('.skill-group')?.querySelector('h4').textContent;
            if (name) window.dispatchEvent(new CustomEvent('pc-open-skill', {detail: name.toLowerCase()}));
            const target = name ? byId('toolkit') : skill;
            byId('toolkit').focus({preventScroll:true});
            target.scrollIntoView({block: 'center', behavior: Motion.reduce ? 'instant' : 'smooth'});
          });
        }
        pages.filter(a => a.textContent.toLowerCase().includes(term))
          .forEach(a => add('Page', a.textContent, () => a.click()));
      }
      results.hidden = !results.childElementCount;
    }
    const finder = search.closest('.finder');
    search.addEventListener('input', () => { refresh(); suggest(); });
    search.addEventListener('focus', suggest);
    finder.addEventListener('focusout', e => {
      if (!finder.contains(e.relatedTarget)) results.hidden = true;
    });
    results.addEventListener('mousedown', e => e.preventDefault());
    finder.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !results.hidden) {
        e.preventDefault();
        search.focus({preventScroll:true});
        results.hidden = true;
      } else if (e.key === 'Enter' && e.target === search && !results.hidden) {
        e.preventDefault();
        results.querySelector('button').click();
      } else if (['ArrowDown','ArrowUp'].includes(e.key)) {
        if (results.hidden) suggest();
        const options = [search, ...results.querySelectorAll('button')];
        const step = e.key === 'ArrowDown' ? 1 : -1;
        e.preventDefault();
        const next = options[(options.indexOf(e.target) + step + options.length) % options.length];
        next.focus();
      }
    });

    window.PortfolioCasesInit(grid, cards);

    /* ---------- Pointer-following light on each panel (no tilt, no movement) ---------- */
    if (Motion.fine && !Motion.reduce) {
      for (const card of cards) {
        let pending = false;
        let lastX = 0;
        card.addEventListener('pointermove', (e) => {
          if (e.pointerType === 'touch' || card.hasAttribute('data-glass-ready')) return;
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
