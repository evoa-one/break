import { newScene, SCENES, matches, done, step } from './logic/postcard.mjs';
import { renderScene, layerUrls } from './logic/scene.mjs';
import { tone, bindSoundButton } from './sound.js';

const T = JSON.parse(document.getElementById('i18n').textContent);
const root = document.getElementById('game');
const status = document.getElementById('status');
const fmt = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);
let target, mine, ui, cur = -1;
const tabs = document.getElementById('tabs');
const finished = SCENES.map(() => false);
const describe = (s) => s.map((v, i) => T.variants[i][v]).join(', ');

function build(level = -1) {
  cur = level;
  ({ target, start: mine } = level >= 0 ? { target: [...SCENES[level].target], start: [...SCENES[level].start] } : newScene());
  tabs.querySelectorAll('button').forEach((t, i) => { t.setAttribute('aria-pressed', String(i === level)); t.classList.toggle('home', finished[i]); });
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
  // The reference shows the same actors, frozen, so the pair compares like for like.
  ui.tBox.firstChild.insertAdjacentHTML('beforeend', actors(target, false, true));
  paint(); status.textContent = T.status.start;
}
// Ambient actors over the live scene (percent of the 1200x800 box): sun/moon face, reeds, smoke, bird.
const SKY = [{ f: 'sun', x: 60.6, y: 12.1, w: 22.2 }, { f: 'sun', x: 53.8, y: 38.4, w: 20.9 }, { f: 'moon', x: 64.3, y: 14, w: 18 }];
function actors(m, solved, still) {
  const a = (cls, st, inner = '') => `<div class="${cls}" aria-hidden="true" style="${st}">${inner}</div>`;
  const img = (n) => `<img src="/art/break/props/${n}.svg" alt="" decoding="async">`;
  let h = '';
  const sk = SKY[m[1]];
  if (sk) h += a('pc-sunmoon', `left:${sk.x}%;top:${sk.y}%;width:${sk.w}%`, img('pc-' + sk.f));
  if (m[4] === 1) h += a('pc-reeds', 'left:19.5%;top:76%;width:10%', img('pc-reeds')) + a('pc-reeds r2', 'left:74%;top:76%;width:10%', img('pc-reeds'));
  if (m[4] === 3) h += a('pc-smoke sprite', 'left:46.5%;top:62%;width:5%', '<i></i>');
  h += a('pc-bird sprite', 'left:8%;top:10%;width:5%', '<i></i>');
  return `<div class="actors${solved ? ' warm' : ''}${still ? ' still' : ''}">${h}</div>`;
}
function label(box, s) { const svg = box.firstChild; svg.setAttribute('aria-label', fmt(T.cardAlt, { state: describe(s) })); }
function paint() {
  status.classList.remove('err');
  ui.mBox.innerHTML = renderScene(mine, 'm'); label(ui.mBox, mine);
  const won = done(mine, target);
  ui.mBox.firstChild.insertAdjacentHTML('beforeend', actors(mine, won));
  const m = matches(mine, target);
  ui.rows.forEach((r, i) => { r.val.textContent = T.variants[i][mine[i]]; r.li.classList.toggle('ok', m[i]); r.tick.textContent = m[i] ? '✓ ' + T.matches : ''; });
  if (done(mine, target)) {
    status.textContent = T.status.done; tone(587, 0.9, 0.04);
    if (cur >= 0) { finished[cur] = true; tabs.children[cur].classList.add('home'); }
  } else status.textContent = T.status.start;
}
function fail() {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'retry';
  b.innerHTML = '<svg class="ico" aria-hidden="true" width="18" height="18"><use href="/art/break/icons.svg#icon-retry"/></svg>';
  b.append(T.retry); b.addEventListener('click', save);
  status.classList.add('err'); status.replaceChildren(T.status.saveFail + ' ', b); b.focus();
}
let saving = false;
function save() {
  if (saving) return;
  saving = true; status.classList.remove('err');
  const load = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
  Promise.all(layerUrls(mine).map(load)).then((imgs) => {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 800;
    const g = c.getContext('2d'); imgs.forEach((im) => g.drawImage(im, 0, 0, 1200, 800));
    c.toBlob((blob) => { saving = false; if (!blob) return fail(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'postcard.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
  }, () => { saving = false; fail(); });
}
SCENES.forEach((_, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = fmt(T.sceneN, { n: i + 1 });
  b.addEventListener('click', () => build(i));
  tabs.appendChild(b);
});
document.getElementById('again').addEventListener('click', () => build(-1));
document.getElementById('save').addEventListener('click', save);
bindSoundButton(document.getElementById('sound'), T.sound);
build(0);
