import { newScene, matches, done, step } from './logic/postcard.mjs';
import { renderScene } from './logic/scene.mjs';
import { tone, bindSoundButton } from './sound.js';

const T = JSON.parse(document.getElementById('i18n').textContent);
const root = document.getElementById('game');
const status = document.getElementById('status');
const fmt = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);
let target, mine, ui;
const describe = (s) => s.map((v, i) => T.variants[i][v]).join(', ');

function build() {
  ({ target, start: mine } = newScene());
  root.replaceChildren();
  const cards = document.createElement('div'); cards.className = 'cards';
  const mkCard = (cls, label) => { const f = document.createElement('figure'); f.className = cls; const c = document.createElement('figcaption'); c.textContent = label; const box = document.createElement('div'); box.className = 'art'; f.append(box, c); cards.appendChild(f); return box; };
  const tBox = mkCard('card small', T.target), mBox = mkCard('card big', T.yours);
  const list = document.createElement('ul'); list.className = 'layers';
  const rows = T.layers.map((name, i) => {
    const li = document.createElement('li');
    const lab = document.createElement('span'); lab.className = 'lname'; lab.textContent = name;
    const mk = (txt, label, d) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'arrow'; b.textContent = txt; b.setAttribute('aria-label', fmt(label, { layer: name })); b.addEventListener('click', () => { mine = step(mine, i, d); tone(380 + i * 40, 0.25); paint(); }); return b; };
    const val = document.createElement('span'); val.className = 'lval'; val.setAttribute('aria-live', 'polite');
    const tick = document.createElement('span'); tick.className = 'tick';
    li.append(lab, mk('‹', T.prev, -1), val, mk('›', T.next, 1), tick);
    list.appendChild(li);
    return { li, val, tick };
  });
  root.append(cards, list);
  ui = { tBox, mBox, rows };
  ui.tBox.innerHTML = renderScene(target, 't'); label(ui.tBox, target);
  paint(); status.textContent = T.status.start;
}
function label(box, s) { const svg = box.firstChild; svg.setAttribute('aria-label', fmt(T.cardAlt, { state: describe(s) })); }
function paint() {
  ui.mBox.innerHTML = renderScene(mine, 'm'); label(ui.mBox, mine);
  const m = matches(mine, target);
  ui.rows.forEach((r, i) => { r.val.textContent = T.variants[i][mine[i]]; r.li.classList.toggle('ok', m[i]); r.tick.textContent = m[i] ? '✓ ' + T.matches : ''; });
  if (done(mine, target)) { status.textContent = T.status.done; tone(587, 0.9, 0.04); } else status.textContent = T.status.start;
}
function save() {
  const svg = renderScene(mine, 'x'), img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 800;
    c.getContext('2d').drawImage(img, 0, 0, 1200, 800);
    c.toBlob((blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'postcard.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
document.getElementById('again').addEventListener('click', build);
document.getElementById('save').addEventListener('click', save);
bindSoundButton(document.getElementById('sound'), T.sound);
build();
