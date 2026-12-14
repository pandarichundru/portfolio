(() => {
  const grid = document.getElementById('projects');
  const cards = [...grid.querySelectorAll('.proj')];
  const count = document.getElementById('projectCount');
  const filter = document.getElementById('filterSeg');
  const sort = document.getElementById('projectSort');
  const publicOnly = document.getElementById('publicOnly');
  const dialog = document.getElementById('caseDialog');
  const body = dialog.querySelector('.case-body');
  const titleOf = card => card.querySelector('template').dataset.title;

  function update() {
    const category = filter.querySelector(':checked').value;
    const ordered = [...cards];
    if (sort.value === 'az') ordered.sort((a, b) => titleOf(a).localeCompare(titleOf(b)));
    if (sort.value === 'area') {
      const areas = ['data', 'ai', 'support'];
      ordered.sort((a, b) => areas.indexOf(a.dataset.cat) - areas.indexOf(b.dataset.cat));
    }
    let shown = 0;
    for (const card of ordered) {
      const previous = card.hidden;
      card.hidden = (category !== 'all' && card.dataset.cat !== category) ||
        (publicOnly.checked && !card.classList.contains('proj--feature'));
      if (!card.hidden) {
        if (previous) EclipseUI.enter(card, shown);
        shown++;
      }
    }
    // Keep reading order, visual order and keyboard order together.
    if (!ordered.every((card, i) => grid.children[i] === card)) grid.append(...ordered);
    count.textContent = shown ? shown + (shown === 1 ? ' entry' : ' entries') :
      'No entries match these filters. Choose All or turn off Public work only.';
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }
  function showCase(card) {
    const template = card.querySelector('template.case-tpl');
    const data = template.dataset;
    const title = element('h2', 'case-title', data.title);
    title.id = 'caseTitle';
    const art = card.querySelector('.thumb').cloneNode(true);
    art.removeAttribute('aria-hidden');
    body.replaceChildren(element('p', 'case-kind', data.kind), title, art);
    for (const source of template.content.children) {
      const section = document.createElement('section');
      section.append(element('h3', '', source.dataset.h), source.cloneNode(true));
      body.append(section);
    }
    if (data.link) {
      const link = element('a', 'ec-btn ec-primary', data.linkLabel);
      Object.assign(link, {href: data.link, target: '_blank', rel: 'noopener'});
      body.append(link);
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  [filter, sort, publicOnly].forEach(control => control.addEventListener('change', update));
  grid.addEventListener('click', event => {
    const trigger = event.target.closest('.case-btn');
    if (trigger) showCase(trigger.closest('.proj'));
  });
  update();
})();
