// usage: node tests/footer.mjs <baseUrl> [shotDir]. Footer: no language list, 44px hit areas, no overflow, nothing under the consent bar, 360/1280 x 4 locales x light/dark.
process.env.NO_PROXY = '127.0.0.1,localhost';
import { spawn } from 'node:child_process'; import fs from 'node:fs';
const base = process.argv[2], out = process.argv[3] || '/tmp/break-foot-shots'; fs.mkdirSync(out, { recursive: true });
const PORT = 9378, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn('/usr/bin/chromium', ['--headless=new', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/chr-break-foot', 'about:blank'], { stdio: 'ignore' });
let ws; for (let i = 0; i < 50; i++) { try { ws = new WebSocket((await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json()).webSocketDebuggerUrl); break; } catch { await sleep(200); } }
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
await send('Page.enable');
const fail = []; const check = (c, m) => { if (!c) fail.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
for (const scheme of ['light', 'dark']) for (const w of [360, 1280]) for (const l of ['', 'ja/', 'de/', 'ko/']) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: 800, deviceScaleFactor: 1, mobile: w < 640 });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
  await send('Page.navigate', { url: `${base}/${l}about/` }); await sleep(900);
  const r = await ev(`(async()=>{const f=document.querySelector('footer');const hits=[...f.querySelectorAll('.foot-links a,.foot-links button,.foot-meta a')].map(e=>e.getBoundingClientRect().height);
    const cs=getComputedStyle(document.querySelector('.foot-links a'));const bt=getComputedStyle(document.getElementById('consent-change'));
    const bar=document.getElementById('consent-bar');window.scrollTo(0,document.body.scrollHeight);await new Promise(r=>setTimeout(r,200));
    const last=f.querySelector('.foot-meta p:last-child').getBoundingClientRect(),barTop=bar?bar.getBoundingClientRect().top:1e9;
    return {langs:!!f.querySelector('.langs')||/Language|言語|Sprache|언어/.test(f.textContent),minHit:Math.min(...hits),sameStyle:cs.color===bt.color&&cs.fontSize===bt.fontSize&&cs.textDecorationLine===bt.textDecorationLine&&bt.textDecorationLine==='none',
    overflow:document.documentElement.scrollWidth>innerWidth,clear:last.bottom<=barTop+0.5,count:f.querySelectorAll('.foot-links li').length}})()`);
  const tag = `${scheme} ${w} /${l}`;
  check(!r.langs, `${tag} no visible language list`); check(r.minHit >= 43.5, `${tag} hit area >= 44 (${r.minHit})`); check(r.sameStyle, `${tag} links and consent button share one style`);
  check(!r.overflow, `${tag} no horizontal overflow`); check(r.clear, `${tag} legal lines clear of consent bar`); check(r.count === 4, `${tag} four footer links`);
  fs.writeFileSync(`${out}/foot-${scheme}-${w}-${l.replace('/', '') || 'en'}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
}
chrome.kill(); console.log(fail.length ? `${fail.length} FAILED` : 'footer ok'); process.exit(fail.length ? 1 : 0);
