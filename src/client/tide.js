import { BOARDS, startOrient, simulate } from './logic/tide.mjs';
import { tone, bindSoundButton } from './sound.js';

const T = JSON.parse(document.getElementById('i18n').textContent);
const root = document.getElementById('game');
const status = document.getElementById('status');
const tabs = document.getElementById('tabs');
const fmt = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);
const KIND = ['scallop', 'spiral', 'clam'];
const state = BOARDS.map((b) => ({ orient: startOrient(b), undo: [], home: false }));
let cur = 0, busy = false;
// Previous shell cells (for the slide) and when each shell first sat in its pocket (to keep the settle phase across redraws).
let final = false, prevPos = null, settledAt = new Map();
const DUR = { idle: 1, walk: 0.75, settle: 0.714 };

function tile(cls, text) { const d = document.createElement('div'); d.className = cls; if (text) d.textContent = text; return d; }

function draw(frame) {
  const b = BOARDS[cur], st = state[cur];
  const fi0 = [...root.querySelectorAll('.fin')].indexOf(document.activeElement);
  root.replaceChildren();
  const grid = document.createElement('div'); grid.className = 'tgrid'; grid.style.setProperty('--w', b.w); grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', fmt(T.boardLabel, { n: cur + 1, total: BOARDS.length }));
  const at = (x, y) => b.fins.findIndex((f) => f.x === x && f.y === y);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const cell = tile('tcell');
    if (b.rocks.some(([rx, ry]) => rx === x && ry === y)) cell.classList.add('rock');
    const p = b.pockets.find(([px, py]) => px === x && py === y);
    if (p) { const e = tile(`pocket c${p[2]}`); e.dataset.kind = KIND[p[2]]; if (frame.some(([sx, sy], k) => sx === x && sy === y && b.shells[k][2] === p[2])) e.dataset.filled = ''; e.setAttribute('role', 'img'); e.setAttribute('aria-label', fmt(T.pocketLabel, { color: T.colors[p[2]] })); cell.appendChild(e); }
    const fi = at(x, y);
    if (fi >= 0) {
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'fin'; btn.disabled = busy;
      const fa = document.createElement('span'); fa.className = 'fa'; fa.setAttribute('aria-hidden', 'true'); fa.style.transform = `rotate(${(st.orient[fi] - 1) * 90}deg)`; btn.append(fa); btn.dataset.dir = ['up', 'right', 'down', 'left'][st.orient[fi]];
      btn.setAttribute('aria-label', fmt(T.finLabel, { dir: T.dirs[st.orient[fi]] }));
      btn.addEventListener('click', () => turnFin(fi));
      cell.appendChild(btn);
    }
    const sh = frame.findIndex(([sx, sy]) => sx === x && sy === y);
    if (sh >= 0) { const c = b.shells[sh][2]; const e = tile(`shell sprite c${c}`); e.dataset.kind = KIND[c]; e.append(document.createElement('i'));
      const home = b.pockets.some(([px, py, pc]) => px === x && py === y && pc === c);
      const now = performance.now() / 1000;
      let state = 'idle', phase = (now + sh * 0.37) % DUR.idle;
      if ((busy || final) && home) { if (!settledAt.has(sh)) settledAt.set(sh, final ? now - DUR.settle : now); state = 'settle'; phase = Math.min(now - settledAt.get(sh), DUR.settle); }
      else if (busy) { state = 'walk'; phase = now % DUR.walk; }
      e.dataset.state = state; e.style.setProperty('--d', `${-phase.toFixed(3)}s`);
      const pv = busy && prevPos && prevPos[sh];
      if (pv && (pv[0] !== x || pv[1] !== y)) { e.classList.add('slide'); e.style.setProperty('--fx', `${(pv[0] - x) * 100}%`); e.style.setProperty('--fy', `${(pv[1] - y) * 100}%`); } e.setAttribute('role', 'img'); e.setAttribute('aria-label', fmt(T.shellLabel, { color: T.colors[c] })); cell.appendChild(e); }
    grid.appendChild(cell);
  }
  root.appendChild(grid);
  prevPos = frame;
  if (fi0 >= 0) grid.querySelectorAll('.fin')[fi0]?.focus({ preventScroll: true });
  tabs.querySelectorAll('button').forEach((t, i) => { t.setAttribute('aria-pressed', String(i === cur)); t.classList.toggle('home', state[i].home); });
  document.getElementById('undo').disabled = busy || !st.undo.length;
  document.getElementById('go').disabled = busy;
  document.getElementById('reset').disabled = busy;
}
const rest = () => { final = false; return BOARDS[cur].shells.map(([x, y]) => [x, y]); };

function turnFin(i) {
  const st = state[cur];
  st.undo.push([...st.orient]); st.orient[i] = (st.orient[i] + 1) % 4; st.home = false;
  tone(440, 0.15, 0.03); status.textContent = T.status.start; draw(rest());
}
async function go() {
  const st = state[cur], r = simulate(BOARDS[cur], st.orient);
  const goBtn = document.getElementById('go'), refocus = document.activeElement === goBtn;
  busy = true; settledAt = new Map(); prevPos = rest(); status.textContent = T.status.running;
  for (const f of r.frames) { draw(f); tone(262 + Math.random() * 40, 0.2, 0.02); await new Promise((ok) => setTimeout(ok, 380)); }
  busy = false; st.home = r.allHome;
  status.textContent = r.allHome ? T.status.home : T.status.resting;
  if (r.allHome) tone(523, 0.9, 0.04);
  final = true;
  draw(r.frames[r.frames.length - 1]);
  if (refocus) goBtn.focus({ preventScroll: true });
}
document.getElementById('go').addEventListener('click', go);
document.getElementById('undo').addEventListener('click', () => { const st = state[cur]; if (st.undo.length) { st.orient = st.undo.pop(); st.home = false; status.textContent = T.status.start; draw(rest()); } });
document.getElementById('reset').addEventListener('click', () => { state[cur] = { orient: startOrient(BOARDS[cur]), undo: [], home: false }; status.textContent = T.status.start; draw(rest()); });
BOARDS.forEach((_, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = fmt(T.boardN, { n: i + 1 });
  b.addEventListener('click', () => { if (busy) return; cur = i; status.textContent = T.status.start; draw(rest()); });
  tabs.appendChild(b);
});
bindSoundButton(document.getElementById('sound'), T.sound);
status.textContent = T.status.start;
draw(rest());
