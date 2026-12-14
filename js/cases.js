/* Both dialogs use the article templates. History owns the open/closed state. */
window.PortfolioCasesInit = function initCases(grid, cards) {
  const dialog = document.getElementById('caseDialog');
  const paths = new Map(cards.map(card => ['/work/' + card.dataset.slug, card]));
  const canonical = document.querySelector('link[rel=canonical]');
  const origin = new URL(canonical.href).origin;
  const homeTitle = document.querySelector('meta[name="application-name"]').content;
  let current = null;
  let opener = null;

  function element(tag, name, text) {
    const node = document.createElement(tag);
    node.className = name;
    if (text) node.textContent = text;
    return node;
  }

  function share(path) {
    const button = document.getElementById('shareTemplate').content.firstElementChild.cloneNode(true);
    const label = button.querySelector('span');
    const url = origin + path;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(url);
        label.textContent = 'Copied';
        setTimeout(() => { label.textContent = 'Copy link'; }, 2400);
      } catch {
        window.prompt('Copy case study link', url);
      }
    });
    return button;
  }

  function renderNative(card, template, path) {
    const data = template.dataset;
    dialog.dataset.cat = card.dataset.cat;
    const body = dialog.querySelector('.case-body');
    const art = element('div', 'case-art');
    art.append(card.querySelector('.thumb').cloneNode(true));
    const title = element('h2', 'case-title', data.title);
    title.id = 'caseTitle';
    body.replaceChildren(art, element('p', 'case-kind', data.kind), title);
    for (const node of template.content.children) {
      const section = element('section', 'case-sec');
      section.append(element('h3', '', node.dataset.h), node.cloneNode(true));
      body.append(section);
    }
    const result = element('section', 'case-sec case-result');
    result.append(element('h3', '', 'Result'), element('p', '', data.outcome));
    body.append(result, share(path));
    if (data.link) {
      const link = card.querySelector('.project-links a').cloneNode(true);
      link.className = 'btn solid';
      body.append(link);
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  function finish(state) {
    if (!state || state !== current) return;
    state.observer?.disconnect();
    if (location.pathname === state.path && history.state?.fromPortfolio) {
      state.closing = true;
      history.back();
      return;
    }
    current = null;
    delete document.documentElement.dataset.caseOpen;
    document.title = homeTitle;
    canonical.href = origin + '/';
    // If the browser already moved Back, don't consume a second entry.
    if (location.pathname === state.path) {
      history.replaceState(null, '', '/#work');
    }
    if (paths.has(location.pathname)) return sync();
    // A native fragment jump can run just after popstate. Restore the
    // original row once browser history and the modal focus trap have settled.
    requestAnimationFrame(() => {
      if (current) return;
      const direct = state.y == null;
      const target = direct ? document.getElementById('work') : opener;
      if (direct) target.scrollIntoView({behavior: 'instant'});
      else scrollTo({top: state.y, behavior: 'instant'});
      target?.focus({preventScroll: true});
    });
  }

  function show(card, path) {
    const template = card.querySelector('.case-tpl');
    const data = template.dataset;
    const state = current = {path, y: history.state?.returnY};
    document.documentElement.dataset.caseOpen = '';
    document.title = data.title + ' — Pandari Chundru';
    canonical.href = origin + path;
    if (!window.PortfolioGlass?.ready || !document.getElementById('gl-overlays')?.firstChild) {
      renderNative(card, template, path);
      return;
    }
    // The bundled dialog exposes openCase but no close callback. Watch its
    // portal only for this visit, including dismissal via Escape or backdrop.
    const observer = state.observer = new MutationObserver(() => {
      if (state.panel) {
        if (!state.panel.isConnected || !state.panel.hasAttribute('data-open')) finish(state);
        return;
      }
      const panel = document.querySelector('[data-slot="dialog-content"][data-open]');
      if (!panel || panel.querySelector('[data-slot="dialog-title"]')?.textContent !== data.title) return;
      observer.disconnect();
      const close = panel.querySelector('[data-slot="dialog-close"]');
      state.panel = panel;
      panel.querySelector('.case-copy')?.remove();
      close.after(share(path));
      state.close = () => close.click();
      observer.observe(panel.parentElement, {childList:true});
      observer.observe(panel, {attributes:true, attributeFilter:['data-open']});
      if (location.pathname !== path) state.close();
    });
    // Forward can reuse a closing portal without inserting a new node.
    observer.observe(document.body, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['data-open'],
    });
    window.PortfolioGlass.openCase({
      ...data, cat: card.dataset.cat,
      sections: Array.from(template.content.children, node => ({h:node.dataset.h, html:node.outerHTML})),
    });
  }

  function sync() {
    const path = location.pathname;
    if (current) {
      if (current.closing) return finish(current);
      if (path === current.path) return;
      if (dialog.open) dialog.close();
      else current.close?.();
    } else if (paths.has(path)) {
      show(paths.get(path), path);
    }
  }

  grid.addEventListener('click', event => {
    const button = event.target.closest('.case-btn');
    if (!button || current) return;
    opener = document.activeElement.id === 'find' ? document.activeElement : button;
    const path = '/work/' + button.closest('article').dataset.slug;
    history.pushState({fromPortfolio:true, returnY:scrollY}, '', path);
    sync();
  });
  dialog.addEventListener('click', e => {
    if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
  });
  dialog.addEventListener('close', () => finish(current));
  window.addEventListener('popstate', sync);
  // A refreshed URL is a direct visit even if session history survived.
  if (paths.has(location.pathname)) {
    history.replaceState(null, '', location.href);
    window.addEventListener('portfolio-ready', sync, {once:true});
  }
};
