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
// Lantern: turn every row until it fits.
await go('/lantern-match/');
for (let r = 0; r < 3; r++) for (let k = 0; k < 8 && !(await ev(`document.querySelectorAll('.lcol')[${r}].classList.contains('fits')`)); k++) await ev(`document.querySelectorAll('.lcol .arrow')[${r * 2 + 1}].click()`);
await sleep(700); await shot('lantern-solved');
check((await ev("document.getElementById('status').textContent")).includes('All three'), 'lantern solvable by turning');
await click('#again'); check(!(await ev("document.getElementById('status').textContent")).includes('All three'), 'new lanterns resets');
// Tide: for each board turn fins until the simulation reports home.
await go('/tide-tray/');
for (let b = 0; b < 3; b++) {
  await ev(`document.querySelectorAll('#tabs button')[${b}].click()`);
  const clicks = await ev(`(async()=>{const m=await import('/assets/logic/tide.mjs');const B=m.BOARDS[${b}];const order=[];for(let y=0;y<B.h;y++)for(let x=0;x<B.w;x++){const i=B.fins.findIndex(f=>f.x===x&&f.y===y);if(i>=0)order.push((B.fins[i].sol-B.fins[i].start+4)%4)}return order})()`);
  for (let i = 0; i < clicks.length; i++) for (let k = 0; k < clicks[i]; k++) await ev(`document.querySelectorAll('.fin')[${i}].click()`);
  await click('#go'); await sleep(4500);
  check((await ev("document.getElementById('status').textContent")).includes('home'), `tide board ${b + 1} reaches home after turning fins`);
}
await click('#undo'); check(await ev("document.getElementById('status').textContent").then((s) => s.includes('Turn')), 'tide undo takes a turn back');
await shot('tide');
// Postcard: flip each layer until it ticks.
await go('/postcard-layers/');
for (let i = 0; i < 5; i++) for (let k = 0; k < 4 && !(await ev(`document.querySelectorAll('.layers li')[${i}].classList.contains('ok')`)); k++) await ev(`document.querySelectorAll('.layers li')[${i}].querySelectorAll('.arrow')[1].click()`);
check((await ev("document.getElementById('status').textContent")).includes('matches the scene'), 'postcard matchable');
await shot('postcard');
// Consent: Accept loads nothing without env IDs but stores the choice and hides the bar.
await go('/'); await ev("document.querySelectorAll('#consent-bar button')[1].click()");
check(await ev("localStorage.getItem('evoa_ad_consent')") === 'granted' && await ev("!document.getElementById('consent-bar')"), 'consent stores choice');
check(problems.length === 0, 'no console errors or CSP violations ' + JSON.stringify(problems.slice(0, 5)));
ws.close(); chrome.kill();
if (fail.length) { console.log('FAILED', fail); process.exit(1); }
