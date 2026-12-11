// Header language menu: a button that opens a list of links; arrows, Home/End, Escape and Tab behave as in a menu button.
const root = document.querySelector('[data-lang]');
if (root) {
  const btn = root.querySelector('button'), list = root.querySelector('ul');
  const links = [...list.querySelectorAll('a')];
  const open = (focusIdx) => {
    list.hidden = false; btn.setAttribute('aria-expanded', 'true');
    const i = focusIdx ?? Math.max(0, links.findIndex((a) => a.hasAttribute('aria-current')));
    links[i].focus();
  };
  const close = (back) => { list.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (back) btn.focus(); };
  btn.addEventListener('click', () => (list.hidden ? open() : close(false)));
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); open(0); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); open(links.length - 1); }
  });
  list.addEventListener('keydown', (e) => {
    const i = links.indexOf(document.activeElement);
    const go = (n) => { e.preventDefault(); links[(n + links.length) % links.length].focus(); };
    if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(links.length - 1);
    else if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'Tab') close(false);
  });
  document.addEventListener('click', (e) => { if (!root.contains(e.target)) close(false); });
}

// Freeze CSS animation while the tab is hidden.
document.addEventListener("visibilitychange", () => document.documentElement.classList.toggle("tab-hidden", document.hidden));
