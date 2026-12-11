import { newSet, shadow, fits, solved, SLOTS, LEVELS, fromLevel } from './logic/lantern.mjs';
import { tone, bindSoundButton } from './sound.js';

const T = JSON.parse(document.getElementById('i18n').textContent);
const root = document.getElementById('game');
const status = document.getElementById('status');
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent?.appendChild(e); return e; };
const fmt = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);
const tabs = document.getElementById('tabs');
const done = LEVELS.map(() => false);
let cur = 0;
const ang = (i) => (i / SLOTS) * Math.PI * 2 - Math.PI / 2;

function shapePath(kind, x, y, r) {
  if (kind === 'square') return `M${x - r + 2} ${y - r}H${x + r - 2}Q${x + r} ${y - r} ${x + r} ${y - r + 2}V${y + r - 2}Q${x + r} ${y + r} ${x + r - 2} ${y + r}H${x - r + 2}Q${x - r} ${y + r} ${x - r} ${y + r - 2}V${y - r + 2}Q${x - r} ${y - r} ${x - r + 2} ${y - r}Z`;
  if (kind === 'diamond') return `M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`;
  if (kind === 'leaf') return `M${x - r} ${y + r}Q${x - r} ${y - r} ${x + r} ${y - r}Q${x + r} ${y + r} ${x - r} ${y + r}Z`;
  return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
}

const IDX = { circle: 0, diamond: 1, leaf: 2, square: 3 };
// Crop one 200x200 cell from Designer's 4-cell sprite sheet.
function piece(sheet, kind, x, cls, parent) {
  const n = el('svg', { x: x - 10, y: 10, width: 20, height: 20, viewBox: `${IDX[kind] * 200} 0 200 200`, class: cls }, parent);
  el('image', { href: `/art/break/${sheet}.svg`, width: 800, height: 200 }, n);
  return n;
}

const LAN = { true: '/art/break/props/lantern-lit.svg', false: '/art/break/props/lantern-unlit.svg' };
let set, rows, keeper, touched;
// Restart a one-shot acting strip even when the same state repeats.
function act(state) { keeper.dataset.state = 'idle'; void keeper.offsetWidth; keeper.dataset.state = state; }
// Cumulative sleeve angle per row, so a wrap from the last step to the first never spins back.
let spin;
function build(level = -1) {
  cur = level;
  set = level >= 0 ? fromLevel(level) : newSet();
  tabs.querySelectorAll('button').forEach((t, i) => { t.setAttribute('aria-pressed', String(i === level)); t.classList.toggle('home', done[i]); });
  root.replaceChildren();
  const wallBox = document.createElement('div'); wallBox.className = 'wall';
  const lamps = document.createElement('div'); lamps.className = 'lamps';
  keeper = document.createElement('div'); touched = false; keeper.className = 'lamp-keeper sprite'; keeper.dataset.state = 'idle'; keeper.setAttribute('aria-hidden', 'true');
  keeper.append(document.createElement('i'));
  keeper.addEventListener('animationend', (e) => { if (e.target === keeper.firstChild && keeper.dataset.state !== 'smile') keeper.dataset.state = 'idle'; });
  root.append(keeper, wallBox, lamps);
  spin = set.turns.map((t) => t * 45);
  rows = set.masks.map((mask, i) => {
    // Wall row: faint outline of the target, lit spots for the current windows.
    const wall = el('svg', { viewBox: '0 0 190 40', class: 'wallrow', 'aria-hidden': 'true' });
    const num = el('text', { x: 6, y: 25, class: 'num' }, wall); num.textContent = i + 1;
    const tgt = shadow(mask, set.target[i]);
    const lit = [];
    for (let s = 0; s < SLOTS; s++) {
      const x = 28 + s * 20;
      if (tgt[s]) piece('lantern-sockets', set.shapes[i], x, 'outline', wall);
      lit.push(piece('lantern-pieces', set.shapes[i], x, 'spot', wall));
    }
    wallBox.appendChild(wall);
    // Lantern sleeve seen from above; the whole button turns it one step.
    const col = document.createElement('div'); col.className = 'lcol';
    const mk = (label, txt, d) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'arrow'; b.setAttribute('aria-label', fmt(label, { n: i + 1 })); b.textContent = txt; b.addEventListener('click', () => turn(i, d)); return b; };
    const lamp = document.createElement('button'); lamp.type = 'button'; lamp.className = 'lamp'; lamp.setAttribute('aria-label', fmt(T.turnRight, { n: i + 1 }));
    lamp.addEventListener('click', () => turn(i, 1));
    const svg = el('svg', { viewBox: '-50 -50 100 100', 'aria-hidden': 'true' });
    el('circle', { r: 46, class: 'glow' }, svg);
    const g = el('g', { class: 'sleeve vest' }, svg);
    el('circle', { r: 40, class: 'sleeve-body' }, g);
    mask.forEach((open, s) => { if (open) el('image', { href: `/art/break/props/token-${set.shapes[i]}.svg`, x: 30 * Math.cos(ang(s)) - 7.5, y: 30 * Math.sin(ang(s)) - 7.5, width: 15, height: 15, class: 'win' }, g); });
    el('circle', { r: 9, class: 'flame' }, svg);
    lamp.appendChild(svg);
    const pair = document.createElement('div'); pair.className = 'pair'; pair.append(mk(T.turnLeft, '\u2039', -1), mk(T.turnRight, '\u203a', 1));
    const live = document.createElement('span'); live.className = 'sr'; live.setAttribute('role', 'status');
    // Number badge ties each dial to its wall row.
    const nb = document.createElement('span'); nb.className = 'lnum'; nb.setAttribute('aria-hidden', 'true'); nb.textContent = i + 1;
    const lan = document.createElement('img'); lan.className = 'lantern'; lan.alt = ''; lan.width = 120; lan.height = 170; lan.dataset.lit = 'false'; lan.src = LAN.false;
    col.append(nb, lan, lamp, pair, live);
    lamps.appendChild(col);
    return { row: col, wall, g, lit, live, lan };
  });
  rows.forEach((_, i) => paint(i, false));
  status.textContent = T.status.start;
}
function paint(i, announce) {
  const r = rows[i], sh = shadow(set.masks[i], set.turns[i]);
  r.g.style.transform = `rotate(${spin[i]}deg)`;
  r.lit.forEach((p, s) => p.classList.toggle('on', !!sh[s]));
  const ok = fits(set, i);
  r.lan.dataset.lit = String(ok); r.lan.src = LAN[ok];
  r.row.classList.toggle('fits', ok); r.wall.classList.toggle('fits', ok);
  if (announce) r.live.textContent = fmt(ok ? T.rowFits : T.rowOpen, { n: i + 1 });
}
function turn(i, d) {
  spin[i] += d * 45;
  set.turns[i] = (set.turns[i] + d + SLOTS) % SLOTS;
  paint(i, true);
  const fit = fits(set, i);
  tone(fit ? 523 : 330, 0.35);
  if (solved(set)) act('smile');
  else if (fit) act('nod');
  else act(touched ? 'shake' : 'stir');
  touched = true;
  if (solved(set)) {
    status.textContent = T.status.done; tone(659, 0.8, 0.04);
    if (cur >= 0) { done[cur] = true; tabs.children[cur].classList.add('home'); }
  }
  else status.textContent = T.status.start;
}
LEVELS.forEach((_, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = fmt(T.levelN, { n: i + 1 });
  b.addEventListener('click', () => build(i));
  tabs.appendChild(b);
});
document.getElementById('again').addEventListener('click', () => build(-1));
bindSoundButton(document.getElementById('sound'), T.sound);
build(0);
