// usage: node tests/e2e.mjs <baseUrl> [shotDir]. Real Chromium over CDP: layout, console, CSP, third parties, and each activity solved by clicking.
process.env.NO_PROXY = '127.0.0.1,localhost';
import { spawn } from 'node:child_process'; import fs from 'node:fs';
const base = process.argv[2], out = process.argv[3] || '/tmp/break-shots'; fs.mkdirSync(out, { recursive: true });
const PORT = 9377;
const chrome = spawn('/usr/bin/chromium', ['--headless=new', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/chr-break', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws; for (let i = 0; i < 50; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' }); ws = new WebSocket((await r.json()).webSocketDebuggerUrl); break; } catch { await sleep(200); } }
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(); const problems = []; const hosts = new Set();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
  if (d.method === 'Runtime.exceptionThrown') problems.push('exception ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
  if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error' && !/\/nope|favicon\.ico/.test(d.params.entry.url || '')) problems.push('log ' + d.params.entry.text + ' ' + (d.params.entry.url || ''));
  if (d.method === 'Network.requestWillBeSent') { try { hosts.add(new URL(d.params.request.url).host); } catch {} } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'eval'); return r.result.value; };
for (const d of ['Page', 'Runtime', 'Network', 'Log']) await send(d + '.enable');
const go = async (p) => { await send('Page.navigate', { url: base + p }); await sleep(900); };
const shot = async (n) => fs.writeFileSync(`${out}/${n}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
const fail = []; const check = (c, m) => { if (!c) fail.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
const click = (sel) => ev(`document.querySelector(${JSON.stringify(sel)}).click()`);

for (const w of [360, 1280]) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: w < 640 ? 740 : 800, deviceScaleFactor: 1, mobile: w < 640 });
  for (const p of ['/', '/lantern-match/', '/tide-tray/', '/postcard-layers/', '/about/', '/privacy/', '/nope', ...['ja','de','ko'].flatMap((l) => ['/', '/lantern-match/', '/tide-tray/', '/postcard-layers/', '/about/', '/privacy/'].map((p) => '/' + l + p))]) {
    await send('Network.clearBrowserCache'); await ev("try{localStorage.clear()}catch{}");
    await go(p); await ev('try{localStorage.clear()}catch{}'); await go(p);
    check(await ev('document.documentElement.scrollWidth <= innerWidth'), `${w} ${p} no horizontal overflow`);
    for (let i = 0; i < 10 && !(await ev("!!document.getElementById('consent-bar')")); i++) await sleep(150);
    check(await ev("!!document.getElementById('consent-bar')") || p === '/nope', `${w} ${p} consent bar shown`);
    await shot(`${w}${p.replace(/\W/g, '_')}`);
  }
}
check([...hosts].every((h) => h.startsWith('127.0.0.1')), 'no third-party request before consent: ' + [...hosts].join(','));

await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 1, mobile: true });
// Lantern: every fixed level solvable by turning, then New board resets.
await go('/lantern-match/');
const nL = await ev("document.querySelectorAll('#tabs button').length"); check(nL >= 8, 'lantern has >= 8 level tabs: ' + nL);
for (let L = 0; L < Math.min(nL, 8); L++) {
  await ev(`document.querySelectorAll('#tabs button')[${L}].click()`);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 8 && !(await ev(`document.querySelectorAll('.lcol')[${r}].classList.contains('fits')`)); k++) await ev(`document.querySelectorAll('.lcol .arrow')[${r * 2 + 1}].click()`);
  await sleep(300);
  check((await ev("document.getElementById('status').textContent")).includes('All three'), `lantern level ${L + 1} solvable by turning`);
}
await shot('lantern-solved');
await click('#again'); check(!(await ev("document.getElementById('status').textContent")).includes('All three'), 'new lanterns resets');
// Tide: for each board turn fins until the simulation reports home.
await go('/tide-tray/');
const nB = await ev("document.querySelectorAll('#tabs button').length"); check(nB >= 8, 'tide has >= 8 boards: ' + nB);
for (let b = 0; b < nB; b++) {
  await ev(`document.querySelectorAll('#tabs button')[${b}].click()`);
  const clicks = await ev(`(async()=>{const m=await import('/assets/logic/tide.mjs');const B=m.BOARDS[${b}];const order=[];for(let y=0;y<B.h;y++)for(let x=0;x<B.w;x++){const i=B.fins.findIndex(f=>f.x===x&&f.y===y);if(i>=0)order.push((B.fins[i].sol-B.fins[i].start+4)%4)}return order})()`);
  for (let i = 0; i < clicks.length; i++) for (let k = 0; k < clicks[i]; k++) await ev(`document.querySelectorAll('.fin')[${i}].click()`);
  await click('#go'); for (let i = 0; i < 30 && !(await ev("document.getElementById('status').textContent")).includes('home'); i++) await sleep(300);
  check((await ev("document.getElementById('status').textContent")).includes('home'), `tide board ${b + 1} reaches home after turning fins`);
}
await click('#undo'); check(await ev("document.getElementById('status').textContent").then((s) => s.includes('Turn')), 'tide undo takes a turn back');
await shot('tide');
// Postcard: every fixed scene matchable by flipping layers.
await go('/postcard-layers/');
const nS = await ev("document.querySelectorAll('#tabs button').length"); check(nS >= 8, 'postcard has >= 8 scene tabs: ' + nS);
for (let S = 0; S < Math.min(nS, 8); S++) {
  await ev(`document.querySelectorAll('#tabs button')[${S}].click()`);
  const n = await ev("document.querySelectorAll('.layers li').length");
  for (let i = 0; i < n; i++) for (let k = 0; k < 6 && !(await ev(`document.querySelectorAll('.layers li')[${i}].classList.contains('ok')`)); k++) await ev(`document.querySelectorAll('.layers li')[${i}].querySelectorAll('.arrow')[1].click()`);
  check((await ev("document.getElementById('status').textContent")).includes('matches the scene'), `postcard scene ${S + 1} matchable`);
}
await shot('postcard');
// Language switcher: opens, keyboard, keeps the page, no overflow at 360.
await go('/lantern-match/'); await ev("document.querySelector('.langbtn').click()");
check(await ev("!document.getElementById('lang-menu').hidden && document.querySelector('.langbtn').getAttribute('aria-expanded')==='true'"), 'lang menu opens');
check(await ev("document.documentElement.scrollWidth <= innerWidth"), 'lang menu open no overflow at 360');
await shot('lang-open');
await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
check(await ev("document.getElementById('lang-menu').hidden && document.activeElement.classList.contains('langbtn')"), 'Escape closes and returns focus');
check(await ev("[...document.querySelectorAll('#lang-menu a')].some(a=>a.getAttribute('href')==='/ko/lantern-match/')"), 'lang links keep the page');
check(fs.readFileSync(new URL('../dist/_redirects', import.meta.url), 'utf8').includes('/en/* /:splat 301'), '/en redirect rules present');
// Consent: Accept loads nothing without env IDs but stores the choice and hides the bar.
await go('/'); await ev("document.querySelectorAll('#consent-bar button')[1].click()");
check(await ev("localStorage.getItem('evoa_ad_consent')") === 'granted' && await ev("!document.getElementById('consent-bar')"), 'consent stores choice');
check(problems.length === 0, 'no console errors or CSP violations ' + JSON.stringify(problems.slice(0, 5)));
ws.close(); chrome.kill();
if (fail.length) { console.log('FAILED', fail); process.exit(1); }
