(() => {
  const byId = id => document.getElementById(id);
  const search = byId('searchDialog');
  const box = byId('searchBox');
  const results = byId('searchResults');
  const planner = byId('planDialog');

  function showSearch() {
    if (search.open) return;
    box.value = '';
    renderResults();
    search.showModal();
    box.focus();
  }
  const entries = [];
  for (const card of document.querySelectorAll('#projects .proj')) {
    entries.push({ group: 'Work', label: card.querySelector('template').dataset.title,
      words: card.querySelector('.meta').textContent, open: () => card.querySelector('.case-btn').click() });
  }
  for (const details of document.querySelectorAll('.skill-group')) {
    const group = details.querySelector('summary').textContent;
    for (const skill of details.querySelectorAll('li')) {
      entries.push({group: 'Toolkit', label: skill.textContent, words: group, open: () => {
        details.open = true;
        location.hash = 'about';
        details.scrollIntoView({block: 'center'});
        details.querySelector('summary').focus({preventScroll: true});
      }});
    }
  }
  for (const link of document.querySelectorAll('#nav a')) {
    entries.push({group: 'Pages', label: link.textContent, words: '', open: () => {
      link.click();
      document.getElementById(link.dataset.t).focus({preventScroll: true});
    }});
  }
  function renderResults() {
    results.replaceChildren();
    const query = box.value.trim().toLowerCase();
    let group;
    for (const entry of entries) {
      if (!(entry.label + ' ' + entry.words).toLowerCase().includes(query)) continue;
      if (group !== entry.group) {
        group = entry.group;
        const heading = document.createElement('h3');
        heading.textContent = group;
        results.append(heading);
      }
      const result = document.createElement('button');
      result.type = 'button';
      result.textContent = entry.label;
      result.addEventListener('click', () => { search.close(); entry.open(); });
      results.append(result);
    }
    if (!results.children.length) results.textContent = 'No matching projects, skills or pages.';
    results.scrollTop = 0;
  }
  byId('openSearch').addEventListener('click', showSearch);
  box.addEventListener('input', renderResults);
  search.addEventListener('keydown', event => {
    const buttons = [...results.querySelectorAll('button')];
    if (!buttons.length) return;
    if (event.key === 'Enter' && event.target === box) {
      event.preventDefault();
      buttons[0].click();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const i = buttons.indexOf(document.activeElement);
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      buttons[(i < 0 && delta < 0) ? buttons.length - 1 : (i + delta + buttons.length) % buttons.length].focus();
    }
  });

  byId('planBtn').addEventListener('click', () => planner.showModal());
  const draft = byId('draftText');
  const planForm = byId('planForm');
  planForm.addEventListener('input', () => { byId('draftResult').hidden = true; });
  planForm.addEventListener('submit', event => {
    event.preventDefault();
    const fields = new FormData(planForm);
    const topic = fields.get('topic').trim();
    const time = fields.get('time');
    const when = time && new Date(time).toLocaleString(undefined, {dateStyle: 'long', timeStyle: 'long'});
    draft.value = 'Hi Pandari, I’m ' + fields.get('sender').trim() + '. ' +
      (topic ? 'I’d like to talk about ' + topic + '.' : 'I’d like to connect.') +
      (when ? ' Would ' + when + ' work for a conversation?' : '');
    byId('emailDraft').href = byId('mailBtn').href + '?subject=Conversation&body=' + encodeURIComponent(draft.value);
    byId('draftResult').hidden = false;
    draft.focus();
  });

  async function copy(value, success, fallback) {
    try {
      await navigator.clipboard.writeText(value);
      EclipseUI.toast(success);
    } catch { EclipseUI.toast(fallback); }
  }
  byId('copyDraft').addEventListener('click', () => {
    draft.select();
    copy(draft.value, 'Draft copied.', 'Select and copy the draft above.');
  });
  byId('copyBtn').addEventListener('click', () => {
    copy(byId('githubLink').href, 'GitHub link copied.', 'Select and copy the GitHub link beside the button.');
  });

  document.addEventListener('keydown', event => {
    if (event.repeat || event.altKey || event.defaultPrevented || document.querySelector('dialog[open]') ||
        document.body.classList.contains('menu-open')) return;
    const key = event.key.toLowerCase();
    const command = event.ctrlKey || event.metaKey;
    const editing = event.target.closest('textarea,select,[contenteditable=true],input:not([type=radio]):not([type=checkbox])');
    if ((command && key === 'k') || (!command && !editing && key === '/')) {
      event.preventDefault();
      showSearch();
      return;
    }
    if (command || editing) return;
    const group = key === 't' ? byId('themeSeg') : key === 'f' ? byId('filterSeg') : null;
    if (group) {
      const radios = [...group.querySelectorAll('input')];
      radios[(radios.findIndex(radio => radio.checked) + 1) % radios.length].click();
      EclipseUI.toast(group.getAttribute('aria-label') + ' · ' + group.querySelector(':checked + span').textContent);
    } else if (key === '?') {
      EclipseUI.toast('T changes theme, F cycles the work filter, / opens search.');
    }
  });
  window.PortfolioNavInit();
  window.PortfolioTerrainInit();
  window.PortfolioCursorInit();
})();
