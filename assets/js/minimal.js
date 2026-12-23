// Upgrades the four stacked demo figures to ARIA tabs; without JS they all stay visible.
function demoTabs() {
  const demo = document.querySelector('.demo');
  if (!demo) return;
  const panels = [...demo.querySelectorAll('.step')];
  const list = document.createElement('div');
  list.className = 'tabs';
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-label', 'ChessProbe walkthrough');

  const tabs = panels.map((panel, i) => {
    const name = panel.querySelector('.step-name');
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = 'tab-' + panel.id;
    tab.textContent = name.textContent;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    tab.addEventListener('click', () => select(i));
    name.hidden = true;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    return list.appendChild(tab);
  });

  function select(index) {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', i === index);
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
  }

  list.addEventListener('keydown', (event) => {
    const last = tabs.length - 1;
    const at = tabs.indexOf(event.target);
    const next = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(next);
    tabs[next].focus();
  });

  // Fetch the hidden screens once someone reaches for the tabs, so switching does not blank.
  const preload = () => demo.querySelectorAll('img').forEach((img) => { img.loading = 'eager'; });
  list.addEventListener('pointerenter', preload, { once: true });
  list.addEventListener('focusin', preload, { once: true });

  demo.prepend(list);
  select(0);
}

demoTabs();
