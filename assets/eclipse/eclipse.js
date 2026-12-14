/* Eclipse UI · load in the head to restore the saved theme before first paint. */
(() => {
  'use strict';
  if (window.EclipseUI) return;
  const root = document.documentElement;
  const key = 'ec.theme';
  let serial = 0;
  let current = root.dataset.ecTheme || 'dark';
  try { current = localStorage.getItem(key) || current; } catch {}
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let transition, fadeTimer;
  const motion = new WeakMap();
  function animate(element, frames, options = {}) {
    motion.get(element)?.cancel();
    if (reduced.matches || !element.animate) return;
    const effect = element.animate(frames, {
      duration: 300, easing: 'cubic-bezier(.2,.72,.24,1)', ...options
    });
    motion.set(element, effect);
    return effect;
  }
  function enter(element, index = 0) {
    if (reduced.matches) return;
    const delay = Math.min(index,5)*32;
    animate(element, [{opacity:0, translate:'0 10px'}, {opacity:1, translate:'0 0'}],
      {duration:340, delay, fill:'backwards'});
    element.querySelectorAll('.ec-progress').forEach(bar => {
      animate(bar, [{clipPath:'inset(0 100% 0 0 round 1rem)'},{clipPath:'inset(0 0 0 0 round 1rem)'}],
        {duration:680, delay, fill:'backwards'});
    });
  }
  function setTheme(theme, save = true, trigger) {
    if (!['light', 'dark'].includes(theme)) return;
    const changed = current !== theme;
    current = theme;
    if (save) {
      try { localStorage.setItem(key, theme); } catch {}
    }
    function commit() {
      if (current !== theme) return;
      root.dataset.ecTheme = theme;
      const meta = document.querySelector('meta[name=theme-color]');
      if (meta) meta.content = getComputedStyle(root).getPropertyValue('--ec-bg').trim();
      document.dispatchEvent(new CustomEvent('ec-theme', {detail:{theme}}));
      if (!changed || reduced.matches) return;
      for (const icon of document.querySelectorAll('[data-ec-theme-toggle] ec-icon')) {
        if (icon.getClientRects().length) animate(icon,
          [{rotate:'-80deg',scale:.45,opacity:0},{rotate:'12deg',scale:1.12,opacity:1,offset:.7},{rotate:'0deg',scale:1}],
          {duration:480});
      }
    }
    if (!changed && transition) return;
    transition?.skipTransition();
    if (!changed || !document.body || reduced.matches || document.hidden) return commit();
    if (!document.startViewTransition) {
      clearTimeout(fadeTimer);
      root.dataset.ecFade = '';
      fadeTimer = setTimeout(() => delete root.dataset.ecFade, 460);
      return commit();
    }
    // Keep the initiating control live over the two page snapshots.
    const box = trigger?.getBoundingClientRect();
    const x = box ? box.left + box.width/2 : innerWidth/2;
    const y = box ? box.top + box.height/2 : innerHeight/2;
    const radius = Math.hypot(Math.max(x, innerWidth-x), Math.max(y, innerHeight-y));
    root.style.setProperty('--ec-origin', x+'px '+y+'px');
    root.style.setProperty('--ec-reach', Math.ceil(radius)+'px');
    root.dataset.ecShifting = trigger?.matches('ec-theme-switch') ? 'glass' : 'quick';
    const previous = document.querySelector('[data-ec-origin]');
    previous?.removeAttribute('data-ec-origin');
    trigger?.setAttribute('data-ec-origin','');
    const active = transition = document.startViewTransition(() => {
      if (transition === active) commit();
    });
    active.ready.catch(() => {}); // A second click can cancel the first capture.
    active.finished.finally(() => {
      if (transition !== active) return;
      transition = null;
      trigger?.removeAttribute('data-ec-origin');
      delete root.dataset.ecShifting;
      root.style.removeProperty('--ec-origin');
      root.style.removeProperty('--ec-reach');
    });
  }
  reduced.addEventListener('change', () => { if (reduced.matches) transition?.skipTransition(); });

  function toast(message) {
    const host = [...document.querySelectorAll('dialog[open]')].at(-1) || document.body;
    let notices = host.querySelector(':scope > .ec-notices');
    if (!notices) {
      notices = document.createElement('div');
      notices.className = 'ec-notices';
      notices.setAttribute('role','status');
      host.append(notices);
    }
    const item = document.createElement('div');
    item.className = 'ec-toast';
    const icon = document.createElement('ec-icon');
    icon.setAttribute('name','circle-check');
    item.append(icon, document.createTextNode(message));
    requestAnimationFrame(() => notices.append(item));
    setTimeout(() => dismiss(item, () => item.remove()), 3000);
  }

  function dismiss(element, done) {
    const effect = animate(element, [{}, {opacity:0, translate:'0 6px',scale:.97}], {duration:160});
    if (effect) effect.finished.then(done, done);
    else done();
  }

  function updateMeter(input) {
    const min = Number(input.min || 0), max = Number(input.max || 100);
    input.style.setProperty('--ec-value', 100 * (input.valueAsNumber - min) / (max - min || 1) + '%');
    const output = input.closest('.ec-meter')?.querySelector('output');
    if (output) output.value = input.value + (output.dataset.unit || '');
  }

  function step(input, direction = 0) {
    if (direction > 0) input.stepUp();
    if (direction < 0) input.stepDown();
    const parent = input.closest('.ec-stepper');
    parent.querySelector('[data-ec-minus]').disabled = input.min !== '' && input.valueAsNumber <= Number(input.min);
    parent.querySelector('[data-ec-plus]').disabled = input.max !== '' && input.valueAsNumber >= Number(input.max);
    if (direction) {
      animate(input, [{translate:'0 '+direction*8+'px',opacity:.25},{translate:'0 0',opacity:1}], {duration:210});
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.dispatchEvent(new Event('change',{bubbles:true}));
    }
  }

  // Only the metal under the label travels. The label and focus ring stay still.
  const selections = new WeakMap();
  function slide(track, next) {
    const last = selections.get(track);
    selections.set(track, next);
    if (!last || !next || !last.isConnected || last === next || reduced.matches) return;
    const a = last.getBoundingClientRect(), b = next.getBoundingClientRect();
    if (!a.width || !b.width || Math.abs(a.top-b.top)>2) return;
    track.querySelector(':scope > .ec-glider')?.remove();
    const glider = document.createElement('span');
    glider.className = 'ec-glider';
    glider.setAttribute('aria-hidden','true');
    const base = track.getBoundingClientRect();
    Object.assign(glider.style, {
      left:b.left-base.left-track.clientLeft+track.scrollLeft+'px',
      top:b.top-base.top-track.clientTop+track.scrollTop+'px',
      width:b.width+'px', height:b.height+'px'
    });
    track.prepend(glider);
    const effect = animate(glider, [
      {transform:'translateX('+(a.left-b.left)+'px) scaleX('+a.width/b.width+')'},
      {transform:'none'}
    ], {duration:270});
    if (effect) effect.finished.then(() => glider.remove(), () => glider.remove());
    else glider.remove();
  }
  function activate(tab) {
    const group = tab.closest('.ec-tabs');
    const panels = group.querySelectorAll(':scope > [role=tabpanel]');
    group.querySelectorAll(':scope > [role=tablist] > [role=tab]').forEach((item,i) => {
      const active = item === tab;
      if (active && panels[i].hidden) enter(panels[i]);
      item.setAttribute('aria-selected',active);
      item.tabIndex = active ? 0 : -1;
      panels[i].hidden = !active;
    });
    slide(tab.parentElement,tab);
  }

  // Enhance only opted-in controls. The original form element owns the value,
  // validation and reset semantics. Without popovers the label and field stay native.
  const pickers = new WeakMap();
  function initPicker(field) {
    if (pickers.has(field)) return pickers.get(field)();
    const label = field.querySelector('label');
    const control = label?.querySelector('select:not([multiple]),input[type=date]');
    if (!control || !field.showPopover || (control.tagName === 'SELECT' && control.size > 1)) return;
    const date = control.type === 'date';
    const id = 'ec-picker-' + ++serial;
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'ec-input ec-picker-trigger';
    trigger.id = id;
    trigger.innerHTML = '<span></span><ec-icon name="'+(date?'calendar-days':'chevron-down')+'"></ec-icon>';
    const value = trigger.firstElementChild;
    const popup = document.createElement('div');
    popup.id = id+'-popup';
    popup.className = 'ec-popup ' + (date ? 'ec-calendar' : 'ec-options');
    popup.popover = 'auto';
    popup.role = date ? 'dialog' : 'listbox';
    label.id ||= id+'-label';
    label.htmlFor = id;
    value.id = id+'-value';
    popup.setAttribute('aria-labelledby', label.id);
    trigger.setAttribute('aria-labelledby', label.id + (date ? ' '+value.id : ''));
    trigger.setAttribute('aria-controls', popup.id);
    trigger.setAttribute('aria-expanded','false');
    trigger.setAttribute('aria-haspopup', popup.role);
    trigger.popoverTargetElement = popup;
    control.classList.add('ec-sr');
    control.tabIndex = -1;
    control.setAttribute('aria-hidden','true');
    field.append(control,trigger,popup);

    function close() {
      if (popup.matches(':popover-open')) popup.hidePopover();
      trigger.focus({preventScroll:true});
    }
    function commit(next) {
      const key = date ? 'value' : 'selectedIndex';
      const changed = control[key] !== next;
      control[key] = next;
      close();
      if (changed) {
        control.dispatchEvent(new Event('input',{bubbles:true}));
        control.dispatchEvent(new Event('change',{bubbles:true}));
        enter(value);
      }
    }
    const picker = date ? calendar(control, trigger, popup, commit) : optionList(control, trigger, popup, commit, close);
    function sync() {
      trigger.disabled = control.disabled || !!control.readOnly;
      if (!date) trigger.setAttribute('aria-required',String(control.required));
      trigger.setAttribute('aria-invalid', String(control.matches(':user-invalid,[aria-invalid=true]')));
      value.textContent = picker.text();
      value.classList.toggle('ec-muted',!control.value);
    }
    pickers.set(field,sync);
    control.addEventListener('input',sync);
    control.addEventListener('change',sync);
    control.addEventListener('focus',() => trigger.focus());
    control.addEventListener('invalid',() => trigger.setAttribute('aria-invalid','true'));
    new MutationObserver(sync).observe(control,{attributes:true,childList:true,subtree:true,characterData:true});
    popup.addEventListener('beforetoggle',e => {
      const open = e.newState === 'open';
      trigger.setAttribute('aria-expanded',String(open));
      if (!open) {
        trigger.removeAttribute('aria-activedescendant');
        return;
      }
      sync();
      picker.open();
    });
    popup.addEventListener('toggle',e => {
      if (e.newState !== 'open') return;
      positionMenu(popup);
      picker.focus();
    });
    field.addEventListener('focusout',e => {
      if (e.relatedTarget && !field.contains(e.relatedTarget) && popup.matches(':popover-open')) popup.hidePopover();
    });
    field.addEventListener('keydown',e => {
      if (e.key === 'Escape' && popup.matches(':popover-open')) {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    });
    sync();
  }

  function optionList(select, trigger, list, commit, close) {
    trigger.setAttribute('role','combobox');
    let active, prefix = '', lastKey = 0;
    const options = () => [...select.options].filter(o => !o.hidden && !o.parentElement.hidden);
    const enabled = () => options().filter(o => !o.matches(':disabled'));
    function focus(option = active) {
      if (!option) return;
      active = option;
      if (!list.matches(':popover-open')) return;
      list.querySelector('[data-active]')?.removeAttribute('data-active');
      const row = list.querySelector('[data-index="'+option.index+'"]');
      if (!row) return;
      row.dataset.active = '';
      trigger.setAttribute('aria-activedescendant',row.id);
      if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
      else if (row.offsetTop+row.offsetHeight > list.scrollTop+list.clientHeight) {
        list.scrollTop = row.offsetTop+row.offsetHeight-list.clientHeight;
      }
    }
    function open() {
      list.replaceChildren();
      active = enabled().find(o => o.selected) || enabled()[0];
      let group;
      for (const option of options()) {
        if (option.parentElement !== group) {
          group = option.parentElement;
          if (group !== select) {
            const heading = document.createElement('div');
            heading.className = 'ec-caption';
            heading.role = 'presentation';
            heading.textContent = group.label;
            list.append(heading);
          }
        }
        const row = document.createElement('div');
        row.role = 'option';
        row.id = list.id+'-'+option.index;
        row.dataset.index = option.index;
        row.textContent = option.label;
        row.setAttribute('aria-selected',String(option.selected));
        row.setAttribute('aria-disabled',String(option.matches(':disabled')));
        if (option.selected) row.insertAdjacentHTML('beforeend','<ec-icon name="check"></ec-icon>');
        list.append(row);
      }
    }
    list.addEventListener('mousedown',e => e.preventDefault());
    list.addEventListener('click',e => {
      const row = e.target.closest('[role=option]');
      if (row?.getAttribute('aria-disabled') === 'false') commit(Number(row.dataset.index));
    });
    trigger.addEventListener('keydown',e => {
      const expanded = list.matches(':popover-open');
      if (e.key === 'Tab') {
        if (expanded) list.hidePopover();
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        if (!expanded) return;
        e.preventDefault();
        if (active) commit(active.index);
        else close();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const arrow = e.key === 'ArrowDown' || e.key === 'ArrowUp';
      if (!arrow && !['Home','End'].includes(e.key) && e.key.length !== 1) return;
      e.preventDefault();
      if (!expanded) list.showPopover({source:trigger});
      const items = enabled();
      if (arrow) {
        const next = items.indexOf(active)+(e.key === 'ArrowDown' ? 1 : -1);
        if (expanded) focus(items[next] || active);
      } else if (e.key === 'Home') focus(items[0]);
      else if (e.key === 'End') focus(items.at(-1));
      else {
        const now = performance.now();
        prefix = (now-lastKey < 600 ? prefix : '') + e.key.toLowerCase();
        lastKey = now;
        const start = items.indexOf(active) + 1;
        const fromNext = [...items.slice(start),...items.slice(0,start)];
        let match = fromNext.find(option => option.label.toLowerCase().startsWith(prefix));
        if (!match && prefix.length > 1) {
          prefix = e.key.toLowerCase();
          match = fromNext.find(option => option.label.toLowerCase().startsWith(prefix));
        }
        if (match) focus(match);
      }
    });
    return {open,focus,text:() => select.selectedOptions[0]?.label || 'Select an option'};
  }

  // Date-only arithmetic is always UTC. Only "today" uses the visitor's local date.
  const day = 86400000;
  function dateAt(year, month, date = 1) {
    return new Date(0).setUTCFullYear(year,month,date);
  }
  function calendar(input, trigger, popup, commit) {
    const format = options => new Intl.DateTimeFormat('en', {timeZone:'UTC',...options}).format;
    const full = format({dateStyle:'full'}), short = format({dateStyle:'medium'});
    const heading = format({month:'long',year:'numeric'}), monthName = format({month:'short'});
    let cursor, today, minimum, maximum, months;
    const probe = input.cloneNode();
    popup.innerHTML = `
      <div class="ec-cal-head">
        <button type="button" class="ec-cal-title"><span aria-live="polite"></span><ec-icon name="chevron-down"></ec-icon></button>
        <button type="button" class="ec-btn ec-icon-btn ec-sm" data-move="-1"><ec-icon name="chevron-left"></ec-icon></button>
        <button type="button" class="ec-btn ec-icon-btn ec-sm" data-move="1"><ec-icon name="chevron-right"></ec-icon></button>
      </div>
      <div class="ec-cal-grid" role="grid"></div>
      <div class="ec-cal-footer">
        <button type="button" class="ec-btn ec-ghost ec-sm" data-clear>Clear</button>
        <button type="button" class="ec-btn ec-sm" data-today>Today</button>
      </div>`;
    const title = popup.querySelector('.ec-cal-title');
    const grid = popup.querySelector('.ec-cal-grid');
    const prev = popup.querySelector('[data-move="-1"]'), next = popup.querySelector('[data-move="1"]');
    const clamp = time => Math.max(minimum,Math.min(time,maximum));
    function valid(time) {
      if (time < minimum || time > maximum) return false;
      probe.valueAsNumber = time;
      return !probe.validity.stepMismatch;
    }
    const parts = () => {
      const current = new Date(cursor);
      return [current.getUTCFullYear(),current.getUTCMonth(),current.getUTCDate()];
    };
    function shift(amount) {
      const [y,m,d] = parts();
      return clamp(Math.min(dateAt(y,m+amount,d),dateAt(y,m+amount+1,0)));
    }
    function focus() {
      grid.querySelector('[tabindex="0"]')?.focus({preventScroll:true});
    }
    function draw(direction = 0) {
      const [y,m] = parts();
      const label = months ? String(y) : heading(cursor);
      title.firstElementChild.textContent = label;
      title.setAttribute('aria-label',label + (months ? ', show days' : ', choose month'));
      title.dataset.months = months;
      grid.setAttribute('aria-label',label);
      grid.classList.toggle('ec-months',months);
      prev.setAttribute('aria-label',months ? 'Previous year':'Previous month');
      next.setAttribute('aria-label',months ? 'Next year':'Next month');
      prev.disabled = (months ? dateAt(y,0) : dateAt(y,m)) <= minimum;
      next.disabled = (months ? dateAt(y+1,0) : dateAt(y,m+1)) > maximum;
      const first = dateAt(y,m);
      const start = first - (new Date(first).getUTCDay()+6)%7 * day;
      let html = months ? '' : '<div role="row" class="ec-weekdays">'+
        ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(name =>
          '<span role="columnheader" aria-label="'+name+'">'+name.slice(0,2)+'</span>').join('')+'</div>';
      const columns = months ? 3 : 7;
      for (let i=0; i<(months?12:42); i++) {
        const time = months ? dateAt(y,i) : start+i*day;
        const date = new Date(time);
        const selected = months ? i===m : time===input.valueAsNumber;
        const disabled = months ? dateAt(y,i+1)<=minimum || time>maximum : !valid(time);
        const current = months ? i===m : time===cursor;
        const text = months ? monthName(time) : date.getUTCDate();
        if (i%columns===0) html += '<div role="row">';
        html += '<div role="gridcell" aria-selected="'+selected+'"><button type="button" data-time="'+time+
          '" tabindex="'+(current?0:-1)+'" aria-label="'+(months ? heading(time) : full(time))+'"'+
          (disabled ? ' aria-disabled="true"':'') + (!months && time===today?' aria-current="date"':'')+
          (!months && date.getUTCMonth()!==m ? ' class="ec-adjacent"':'')+'>'+text+'</button></div>';
        if (i%columns===columns-1) html += '</div>';
      }
      grid.innerHTML = html;
      if (direction) animate(grid, [
        {opacity:.25,translate:Math.sign(direction)*12+'px 0'},{opacity:1,translate:'0 0'}
      ],{duration:225});
    }
    function open() {
      const now = new Date();
      today = dateAt(now.getFullYear(),now.getMonth(),now.getDate());
      minimum = Date.parse(input.min);
      if (!Number.isFinite(minimum)) minimum = dateAt(1,0);
      maximum = Date.parse(input.max);
      if (!Number.isFinite(maximum)) maximum = dateAt(9999,11,31);
      probe.min = input.min;
      probe.step = input.step;
      probe.defaultValue = input.defaultValue;
      cursor = clamp(input.value ? input.valueAsNumber : today);
      months = false;
      popup.querySelector('[data-today]').disabled = !valid(today);
      popup.querySelector('[data-clear]').disabled = !input.value;
      draw();
    }
    trigger.addEventListener('keydown',e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!popup.matches(':popover-open')) popup.showPopover({source:trigger});
        else focus();
      }
    });
    popup.addEventListener('click',e => {
      const button = e.target.closest('button');
      if (!button || button.matches('[aria-disabled=true],:disabled')) return;
      if (button.hasAttribute('data-today')) return commit(new Date(today).toISOString().slice(0,10));
      if (button.hasAttribute('data-clear')) return commit('');
      if (button === title) {
        months = !months;
        draw(months ? 1 : -1);
        focus();
      } else if (button.dataset.move) {
        const delta = Number(button.dataset.move);
        cursor = shift(delta*(months ? 12 : 1));
        draw(delta);
        if (button.disabled) focus();
      } else if (button.dataset.time) {
        const time = Number(button.dataset.time);
        if (!months) return commit(new Date(time).toISOString().slice(0,10));
        cursor = shift(new Date(time).getUTCMonth()-parts()[1]);
        months = false;
        draw(-1);
        focus();
      }
    });
    grid.addEventListener('keydown',e => {
      const keys = {ArrowLeft:-1,ArrowRight:1,ArrowUp:months?-3:-7,ArrowDown:months?3:7};
      const before = cursor;
      if (Object.hasOwn(keys,e.key)) cursor = months ? shift(keys[e.key]) : clamp(cursor+keys[e.key]*day);
      else if (e.key === 'PageDown' || e.key === 'PageUp') cursor = shift((e.key==='PageUp'?-1:1)*(months || e.shiftKey ? 12:1));
      else if (e.key === 'Home' || e.key === 'End') {
        const index = months ? parts()[1]%3 : (new Date(cursor).getUTCDay()+6)%7;
        const delta = (e.key==='Home'?0:months?2:6) - index;
        cursor = months ? shift(delta) : clamp(cursor+delta*day);
      } else return;
      e.preventDefault();
      if (cursor === before) return;
      const samePage = months ? new Date(before).getUTCFullYear()===parts()[0] : heading(before)===heading(cursor);
      if (samePage && !months) {
        grid.querySelector('[tabindex="0"]').tabIndex = -1;
        grid.querySelector('[data-time="'+cursor+'"]').tabIndex = 0;
      } else draw(samePage ? 0 : cursor-before);
      focus();
    });
    return {open,focus,text:() => input.value ? short(input.valueAsNumber) : 'Choose a date'};
  }


  // Local references make repeated snippets independent, including their accessible names.
  function init(scope = document) {
    scope.querySelectorAll('[data-ec-picker]').forEach(initPicker);
    scope.querySelectorAll('[data-ec-enter]:not([data-ec-entered])').forEach(group => {
      group.setAttribute('data-ec-entered','');
      [...group.children].forEach((item,index) => enter(item,index));
    });
    scope.querySelectorAll('.ec-segments').forEach(group => selections.set(group,group.querySelector('input:checked + span')));
    scope.querySelectorAll('.ec-range').forEach(updateMeter);
    scope.querySelectorAll('.ec-stepper input').forEach(el => step(el));
    scope.querySelectorAll('.ec-tabs:not([data-ec-ready])').forEach(group => {
      const tabs = group.querySelectorAll(':scope > [role=tablist] > [role=tab]');
      const panels = group.querySelectorAll(':scope > [role=tabpanel]');
      if (!tabs.length || tabs.length !== panels.length) return;
      tabs.forEach((tab,i) => {
        tab.id ||= 'ec-tab-' + ++serial;
        panels[i].id ||= 'ec-panel-' + ++serial;
        tab.setAttribute('aria-controls',panels[i].id);
        panels[i].setAttribute('aria-labelledby',tab.id);
      });
      activate([...tabs].find(t => t.getAttribute('aria-selected') === 'true') || tabs[0]);
      group.setAttribute('data-ec-ready','');
    });
    scope.querySelectorAll('.ec-tip [role=tooltip]').forEach(tip => {
      tip.id ||= 'ec-tip-' + ++serial;
      tip.previousElementSibling.setAttribute('aria-describedby',tip.id);
    });
    scope.querySelectorAll('.ec-menu[popover]').forEach(menu => {
      menu.id ||= 'ec-menu-' + ++serial;
      menu.previousElementSibling.setAttribute('popovertarget',menu.id);
    });
    scope.querySelectorAll('.ec-dialog').forEach(dialog => {
      const title = dialog.querySelector('h1,h2,h3');
      if (title && !dialog.hasAttribute('aria-label') && !dialog.hasAttribute('aria-labelledby')) {
        title.id ||= 'ec-dialog-title-' + ++serial;
        dialog.setAttribute('aria-labelledby',title.id);
      }
    });
  }

  function positionMenu(menu) {
    const rect = menu.previousElementSibling.getBoundingClientRect();
    const calendar = menu.classList.contains('ec-calendar');
    const space = Math.max(rect.top,innerHeight-rect.bottom)-14;
    if (menu.classList.contains('ec-options')) {
      menu.style.width = rect.width+'px';
      menu.style.maxHeight = Math.min(384,Math.max(112,space))+'px';
    }
    if (calendar) {
      menu.toggleAttribute('data-compact',space < 426 && space >= 336);
      menu.toggleAttribute('data-centered',space < menu.offsetHeight);
    }
    if (menu.hasAttribute('data-centered')) {
      menu.style.transformOrigin = 'center';
      menu.style.left = (innerWidth-menu.offsetWidth)/2+'px';
      menu.style.top = (innerHeight-menu.offsetHeight)/2+'px';
      return;
    }
    const below = innerHeight-rect.bottom-8;
    const up = below < menu.offsetHeight+6 && rect.top > below;
    const top = up ? rect.top - menu.offsetHeight - 6 : rect.bottom+6;
    menu.style.transformOrigin = up ? 'center bottom' : 'center top';
    menu.style.top = Math.max(8, Math.min(top,innerHeight-menu.offsetHeight-8)) + 'px';
    const left = rect.left + menu.offsetWidth > innerWidth-8 ? rect.right-menu.offsetWidth : rect.left;
    menu.style.left = Math.max(8, Math.min(left, innerWidth - menu.offsetWidth - 8)) + 'px';
  }
  document.addEventListener('toggle', e => {
    if (e.target.matches('.ec-menu') && e.newState === 'open') positionMenu(e.target);
  }, true);
  function reposition() { document.querySelectorAll(':is(.ec-menu,.ec-popup):popover-open').forEach(positionMenu); }
  window.addEventListener('resize',reposition);
  document.addEventListener('scroll',reposition,{capture:true, passive:true});

  document.addEventListener('input', ({target}) => {
    if (target.matches('.ec-range')) updateMeter(target);
    if (target.matches('.ec-stepper input')) step(target);
  });
  document.addEventListener('change', ({target}) => {
    if (target.matches('.ec-choice input:checked')) slide(target.closest('.ec-segments'),target.nextElementSibling);
    if (target.matches('.ec-check input')) animate(target,[{scale:.68},{scale:1.17,offset:.65},{scale:1}],{duration:245});
  });
  document.addEventListener('reset', e => requestAnimationFrame(() => init(e.target)));

  document.addEventListener('click', e => {
    const button = e.target.closest('button,a');
    if (!button) return;
    if (button.hasAttribute('data-ec-theme-toggle')) setTheme(current === 'dark' ? 'light' : 'dark',true,button);
    if (button.matches('[data-ec-toggle], [data-ec-reveal]')) {
      animate(button.querySelector('ec-icon') || button, [{scale:.6},{scale:1.22,offset:.6},{scale:1}]);
    }
    if (button.hasAttribute('data-ec-toggle')) button.setAttribute('aria-pressed',button.getAttribute('aria-pressed') !== 'true');
    if (button.hasAttribute('data-ec-toast')) toast(button.dataset.ecToast);
    if (button.hasAttribute('data-ec-dismiss')) {
      const alert = button.closest('.ec-alert');
      dismiss(alert, () => { alert.hidden = true; });
    }
    if (button.hasAttribute('data-ec-open')) button.nextElementSibling.showModal();
    if (button.hasAttribute('data-ec-close')) button.closest('dialog').close();
    if (button.matches('.ec-tabs [role=tab]')) activate(button);
    if (button.matches('[data-ec-minus],[data-ec-plus]')) {
      step(button.closest('.ec-stepper').querySelector('input'),button.hasAttribute('data-ec-plus') ? 1 : -1);
    }
    if (button.hasAttribute('data-ec-reveal')) {
      const input = button.closest('.ec-inset').querySelector('input');
      input.type = input.type === 'password' ? 'text' : 'password';
      button.setAttribute('aria-pressed',input.type === 'text');
      button.querySelector('ec-icon').setAttribute('name',input.type === 'password' ? 'eye' : 'eye-off');
    }
    if (button.hasAttribute('data-ec-busy')) {
      const spinner = document.createElement('span');
      spinner.className = 'ec-spinner';
      button.setAttribute('aria-busy','true');
      button.disabled = true;
      button.prepend(spinner);
      setTimeout(() => {
        spinner.remove();
        button.disabled = false;
        button.removeAttribute('aria-busy');
        if (button.isConnected) toast(button.dataset.ecBusy);
      },1200);
    }
    button.closest('.ec-menu:popover-open')?.hidePopover();
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.ec-tip:is(:hover,:focus-within)').forEach(el => el.setAttribute('data-dismissed',''));
    }
    if (!e.target.matches('.ec-tabs [role=tab]')) return;
    const tabs = [...e.target.parentElement.querySelectorAll('[role=tab]:not(:disabled)')];
    const index = tabs.indexOf(e.target);
    const next = {Home:0, End:tabs.length - 1, ArrowLeft:(index-1+tabs.length)%tabs.length, ArrowRight:(index+1)%tabs.length}[e.key];
    if (next === undefined) return;
    e.preventDefault();
    activate(tabs[next]);
    tabs[next].focus();
  });
  for (const event of ['pointerover','focusin']) {
    document.addEventListener(event,e => e.target.closest('.ec-tip')?.removeAttribute('data-dismissed'));
  }
  window.EclipseUI = Object.freeze({setTheme, toast, init, enter, get theme() { return current; }});
  setTheme(current === 'light' ? 'light' : 'dark',false);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',() => init());
  else init();
})();
