// Layout-shift check at 360px, throttled. Run after `node build.mjs`: node tests/cls.mjs [maxCLS]
process.env.NO_PROXY = '127.0.0.1,localhost';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
const PORT = '8096', MAX = Number(process.argv[2] || 0.1);
const server = spawn('node', ['tests/serve.mjs', 'dist', PORT], { stdio: 'ignore' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${PORT}/`); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
let bad = 0;
for (const p of ['/', '/lantern-match/', '/tide-tray/', '/postcard-layers/', '/ko/postcard-layers/', '/ja/postcard-layers/', '/de/postcard-layers/', '/ko/', '/ko/tide-tray/']) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('evoa_ad_consent', 'denied'); } catch {} window.__s = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__s.push({ v: e.value, n: e.sources.map((s) => (s.node && (s.node.id || s.node.className || s.node.nodeName)) + '').join(',') }); }).observe({ type: 'layout-shift', buffered: true }); });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 100000 });
  await page.goto(`http://127.0.0.1:${PORT}${p}`, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  const s = await page.evaluate(() => window.__s);
  const total = s.reduce((a, b) => a + b.v, 0);
  if (total > MAX) bad++;
  console.log(total > MAX ? 'FAIL' : 'ok  ', p, total.toFixed(3), JSON.stringify(s.filter((x) => x.v > 0.005)));
  await ctx.close();
}
await browser.close(); server.kill(); process.exit(bad ? 1 : 0);
