/* Resolve the portfolio's system option before Eclipse restores its explicit preference. */
(() => {
  const system = matchMedia('(prefers-color-scheme: dark)');
  const palette = () => system.matches ? 'dark' : 'light';
  const key = 'ec.theme';
  let mode = 'system';
  try {
    const saved = localStorage.getItem(key) || localStorage.getItem('pc-portfolio-theme');
    if (saved === 'dark' || saved === 'light') {
      mode = saved;
      localStorage.setItem(key, mode);
    }
    localStorage.removeItem('pc-portfolio-theme');
  } catch {}
  document.documentElement.dataset.ecTheme = mode === 'system' ? palette() : mode;

  function syncChoice() {
    const choice = document.querySelector('#themeSeg input[value="' + mode + '"]');
    if (choice) choice.checked = true;
  }
  document.addEventListener('ec-theme', ({ detail }) => {
    // A direct gesture on the glass switch selects an explicit palette.
    if (detail.theme !== (mode === 'system' ? palette() : mode)) mode = detail.theme;
    syncChoice();
  });
  document.addEventListener('change', ({ target }) => {
    if (target.name !== 'theme' || !target.checked) return;
    mode = target.value;
    if (mode === 'system') {
      try { localStorage.removeItem(key); } catch {}
    }
    EclipseUI.setTheme(mode === 'system' ? palette() : mode, mode !== 'system', target.parentElement);
  });
  system.addEventListener('change', () => {
    if (mode === 'system') EclipseUI.setTheme(palette(), false);
  });
  window.addEventListener('storage', (event) => {
    if (event.key !== key && event.key !== null) return;
    mode = ['light', 'dark'].includes(event.newValue) ? event.newValue : 'system';
    EclipseUI.setTheme(mode === 'system' ? palette() : mode, false);
    syncChoice();
  });
  document.addEventListener('DOMContentLoaded', syncChoice);
})();
