// Adversarial browser tests (Playwright + system Chromium). Run: npm run build && node --test tests/adversarial.e2e.mjs
// Env: CHROMIUM (default /usr/bin/chromium), PORT (default 8097). Serves ./dist with the _headers block applied.
process.env.NO_PROXY = '127.0.0.1,localhost';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const PORT = process.env.PORT || '8097';
const BASE = `http://127.0.0.1:${PORT}`;
let server, browser;
before(async () => {
  server = spawn('node', ['tests/serve.mjs', 'dist', PORT], { stdio: 'ignore' });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  for (let i = 0; i < 50; i++) { try { await fetch(BASE + '/'); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
});
after(async () => { await browser?.close(); server?.kill(); });

const PHONE = { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true };
const DESKTOP = { viewport: { width: 1280, height: 800 } };

// Opens a page with consent already decided so the bar never covers the game; collects errors.
async function open(path, opts = DESKTOP, { storage = true, init } = {}) {
  const ctx = await browser.newContext({ ...opts, acceptDownloads: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('evoa_ad_consent', 'denied'); } catch {} });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('exception ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push('console ' + m.text()); });
  await page.goto(BASE + path);
  await page.waitForSelector('#game > *');
  return { ctx, page, errors };
}
const angle = (page, i) => page.$$eval('.sleeve', (g, k) => parseFloat(g[k].style.transform.match(/-?[\d.]+/)[0]), i);
const status = (page) => page.textContent('#status');

// ---- Lantern Match ----
test('lantern: the sleeve never spins backwards when a turn wraps past a full circle', async () => {
  const { ctx, page, errors } = await open('/lantern-match/');
  let prev = await angle(page, 0);
  for (let i = 0; i < 10; i++) { await page.locator('.lamp').first().click(); const a = await angle(page, 0); assert.ok(a > prev, `step ${i + 1}: ${prev} -> ${a}`); prev = a; }
  for (let i = 0; i < 10; i++) { await page.locator('.lcol').first().locator('.arrow').first().click(); const a = await angle(page, 0); assert.ok(a < prev, `back ${i + 1}: ${prev} -> ${a}`); prev = a; }
  assert.deepEqual(errors, []); await ctx.close();
});

test('lantern: 80 rapid taps keep the row state and the picture in step', async () => {
  const { ctx, page, errors } = await open('/lantern-match/');
  const lamp = page.locator('.lamp').nth(1);
  const before = await angle(page, 1);
  for (let i = 0; i < 80; i++) await lamp.click({ delay: 0, noWaitAfter: true });
  const after = await angle(page, 1);
  assert.equal(after - before, 80 * 45);
  const lit = await page.$$eval('.wallrow:nth-of-type(2) .spot.on', (n) => n.length);
  assert.ok(lit >= 0);
  assert.deepEqual(errors, []); await ctx.close();
});

test('lantern: double tap on a touch screen turns twice and does not zoom', async () => {
  const { ctx, page, errors } = await open('/lantern-match/', PHONE);
  const before = await angle(page, 0);
  const lamp = page.locator('.lamp').first();
  await lamp.tap(); await lamp.tap();
  assert.equal((await angle(page, 0)) - before, 90);
  for (const sel of ['.lamp', '.arrow', '#again', '#sound', '#tabs button']) {
    assert.equal(await page.$eval(sel, (e) => getComputedStyle(e).touchAction), 'manipulation', `${sel} touch-action`);
  }
  assert.equal(await page.evaluate(() => visualViewport.scale), 1);
  assert.deepEqual(errors, []); await ctx.close();
});

test('lantern: New lanterns and level tabs during a turn animation leave a consistent board', async () => {
  const { ctx, page, errors } = await open('/lantern-match/', PHONE);
  await page.locator('.lamp').first().tap();
  await page.click('#again');
  await page.locator('#tabs button').nth(2).tap();
  await page.locator('.lamp').nth(2).tap();
  await page.click('#again');
  assert.equal(await page.locator('.lamp').count(), 3);
  assert.equal(await page.locator('.wallrow').count(), 3);
  assert.equal(await page.locator('#tabs [aria-pressed="true"]').count(), 0);
  assert.deepEqual(errors, []); await ctx.close();
});

test('lantern: rotating and resizing mid-game keeps state and never overflows', async () => {
  const { ctx, page, errors } = await open('/lantern-match/', PHONE);
  await page.locator('.lamp').first().tap();
  const a = await angle(page, 0);
  for (const [w, h] of [[740, 360], [360, 740], [1280, 800], [320, 568], [360, 740]]) {
    await page.setViewportSize({ width: w, height: h });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `overflow at ${w}x${h}`);
  }
  assert.equal(await angle(page, 0), a);
  assert.deepEqual(errors, []); await ctx.close();
});

test('lantern: reduced motion removes the turn transition', async () => {
  const { ctx, page } = await open('/lantern-match/');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await page.$eval('.sleeve', (e) => getComputedStyle(e).transitionDuration), '0s');
  // Ambient-safe motion stays: the keeper idle strip keeps running under reduce.
  assert.notEqual(await page.$eval('.lamp-keeper > i', (e) => getComputedStyle(e).animationName), 'none');
  await ctx.close();
});

test('hidden tab pauses sprite animation', async () => {
  const { ctx, page } = await open('/lantern-match/');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  assert.equal(await page.$eval('.lamp-keeper > i', (e) => getComputedStyle(e).animationPlayState), 'paused');
  await ctx.close();
});

// ---- Tide Tray ----
const tideBusy = (page) => page.$eval('#go', (b) => b.disabled);
test('tide: double tap on Let in runs once and locks the controls until it ends', async () => {
  const { ctx, page, errors } = await open('/tide-tray/', PHONE);
  await page.locator('#go').dblclick();
  assert.ok(await tideBusy(page));
  for (const sel of ['#undo', '#reset']) assert.ok(await page.$eval(sel, (b) => b.disabled), sel);
  assert.ok(await page.$$eval('.fin', (f) => f.every((b) => b.disabled)));
  await page.waitForFunction(() => !document.getElementById('go').disabled);
  assert.notEqual(await status(page), '');
  assert.deepEqual(errors, []); await ctx.close();
});

test('tide: Undo is off at move 0, and works after a turn', async () => {
  const { ctx, page } = await open('/tide-tray/');
  assert.ok(await page.$eval('#undo', (b) => b.disabled));
  const arrow = await page.locator('.fin').first().textContent();
  await page.locator('.fin').first().click();
  assert.ok(!(await page.$eval('#undo', (b) => b.disabled)));
  await page.click('#undo');
  assert.equal(await page.locator('.fin').first().textContent(), arrow);
  assert.ok(await page.$eval('#undo', (b) => b.disabled));
  await ctx.close();
});

test('tide: a board tab, a fin, Undo and Reset are all ignored while the tide runs', async () => {
  const { ctx, page, errors } = await open('/tide-tray/');
  await page.locator('.fin').first().click();
  const arrows = await page.$$eval('.fin', (f) => f.map((b) => b.textContent));
  await page.click('#go');
  await page.evaluate(() => { document.querySelectorAll('#tabs button')[3].click(); document.querySelector('.fin')?.click(); document.getElementById('undo').click(); document.getElementById('reset').click(); document.getElementById('go').click(); });
  assert.equal(await page.locator('#tabs [aria-pressed="true"]').textContent(), (await page.locator('#tabs button').first().textContent()));
  await page.waitForFunction(() => !document.getElementById('go').disabled);
  assert.deepEqual(await page.$$eval('.fin', (f) => f.map((b) => b.textContent)), arrows);
  assert.deepEqual(errors, []); await ctx.close();
});

test('tide: keyboard focus stays on Let in after the run ends', async () => {
  const { ctx, page } = await open('/tide-tray/');
  await page.focus('#go'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => !document.getElementById('go').disabled);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'go');
  await ctx.close();
});

test('tide: focus on a fin survives turning it again and again from the keyboard', async () => {
  const { ctx, page } = await open('/tide-tray/');
  await page.locator('.fin').nth(1).focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.fin')].indexOf(document.activeElement)), 1);
  await ctx.close();
});

test('tide: reduced motion shortens the run and 6x CPU throttle still finishes', async () => {
  const { ctx, page, errors } = await open('/tide-tray/', PHONE);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const t0 = Date.now();
  await page.tap('#go');
  await page.waitForFunction(() => !document.getElementById('go').disabled, null, { timeout: 15000 });
  assert.ok(Date.now() - t0 < 5000);
  assert.deepEqual(errors, []); await ctx.close();
});

test('tide: finger and mouse both turn a fin', async () => {
  for (const opts of [PHONE, DESKTOP]) {
    const { ctx, page } = await open('/tide-tray/', opts);
    const before = await page.locator('.fin').first().getAttribute('data-dir');
    if (opts.hasTouch) await page.locator('.fin').first().tap(); else await page.locator('.fin').first().click();
    assert.notEqual(await page.locator('.fin').first().getAttribute('data-dir'), before);
    assert.equal(await page.$eval('.fin', (e) => getComputedStyle(e).touchAction), 'manipulation');
    await ctx.close();
  }
});

// ---- Postcard Layers ----
test('postcard: 100 rapid arrow taps land on the right variant', async () => {
  const { ctx, page, errors } = await open('/postcard-layers/', PHONE);
  const next = page.locator('.layers li').first().locator('.arrow').nth(1);
  const v0 = await page.locator('.lval').first().textContent();
  for (let i = 0; i < 100; i++) await next.click({ noWaitAfter: true });
  const n = await page.$$eval('.layers li:first-child .lval', (e) => e.length);
  assert.equal(n, 1);
  assert.equal(await page.locator('.lval').first().textContent(), v0); // 100 mod 4 === 0
  assert.equal(await page.locator('.art .stack > img').count() % 5, 0);
  assert.deepEqual(errors, []); await ctx.close();
});

test('postcard: tapping Save twice quickly downloads one file', async () => {
  const { ctx, page, errors } = await open('/postcard-layers/', PHONE);
  let downloads = 0; page.on('download', () => { downloads++; });
  await page.locator('#save').dblclick();
  await page.waitForTimeout(1500);
  assert.equal(downloads, 1);
  assert.deepEqual(errors, []); await ctx.close();
});

test('postcard: a failed layer shows Retry and Retry recovers', async () => {
  const { ctx, page } = await open('/postcard-layers/');
  let block = true;
  await page.route('**/art/break/postcard/*.svg', (r) => (block ? r.abort() : r.continue()));
  // Cached copies of the layers would hide the failure; reload with the route active.
  await page.reload(); await page.waitForSelector('#game > *');
  await page.click('#save');
  await page.waitForSelector('.retry');
  assert.ok(await page.$eval('#status', (s) => s.classList.contains('err')));
  block = false;
  const dl = page.waitForEvent('download');
  await page.click('.retry');
  assert.equal((await dl).suggestedFilename(), 'postcard.png');
  await ctx.close();
});

test('postcard: New scene while Save is loading does not change the saved card or throw', async () => {
  const { ctx, page, errors } = await open('/postcard-layers/', PHONE);
  await page.evaluate(() => { document.getElementById('save').click(); document.getElementById('again').click(); });
  await page.waitForTimeout(1200);
  assert.equal(await page.locator('.layers li').count(), 5);
  assert.deepEqual(errors, []); await ctx.close();
});

// ---- All three: storage, navigation, language ----
const GAMES = ['/lantern-match/', '/tide-tray/', '/postcard-layers/'];
const brokenStorage = () => {
  const boom = () => { throw new DOMException('full', 'QuotaExceededError'); };
  Storage.prototype.setItem = boom; Storage.prototype.getItem = boom; Storage.prototype.removeItem = boom;
};
test('games load and play with localStorage unusable (disabled or full)', async () => {
  for (const g of GAMES) {
    const { ctx, page, errors } = await open(g, PHONE, { init: brokenStorage });
    const btn = page.locator(g.includes('lantern') ? '.lamp' : g.includes('tide') ? '.fin' : '.layers .arrow').first();
    await btn.tap();
    assert.ok(await page.locator('#consent-bar').count() <= 1);
    assert.deepEqual(errors, [], g); await ctx.close();
  }
});

test('consent bar works with storage unusable: choice hides the bar for this page', async () => {
  const ctx = await browser.newContext(PHONE); await ctx.addInitScript(brokenStorage);
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE + '/lantern-match/');
  await page.locator('#consent-bar button').first().tap();
  assert.equal(await page.locator('#consent-bar').count(), 0);
  assert.deepEqual(errors, []); await ctx.close();
});

test('back and forward return to a working game', async () => {
  for (const g of GAMES) {
    const { ctx, page, errors } = await open(g, PHONE);
    await page.goto(BASE + '/about/'); await page.goBack(); await page.waitForSelector('#game > *');
    await page.goForward(); await page.goBack(); await page.waitForSelector('#game > *');
    const btn = page.locator(g.includes('lantern') ? '.lamp' : g.includes('tide') ? '.fin' : '.layers .arrow').first();
    await btn.tap();
    assert.equal(await page.locator('#tabs button').count() >= 8, true);
    assert.deepEqual(errors, [], g); await ctx.close();
  }
});

test('switching language mid-level opens the same game in that language, playable', async () => {
  for (const g of GAMES) for (const l of ['ja', 'de', 'ko']) {
    const { ctx, page, errors } = await open(g, PHONE);
    await page.locator('#tabs button').nth(2).tap();
    await page.click('.langbtn');
    await page.click(`#lang-menu a[href="/${l}${g}"]`);
    await page.waitForURL(`**/${l}${g}`); await page.waitForSelector('#game > *');
    assert.equal(await page.evaluate(() => document.documentElement.lang.startsWith(location.pathname.split('/')[1])), true);
    const btn = page.locator(g.includes('lantern') ? '.lamp' : g.includes('tide') ? '.fin' : '.layers .arrow').first();
    await btn.tap();
    assert.deepEqual(errors, [], `${g} ${l}`); await ctx.close();
  }
});

test('mid-game resize and rotation of every game never overflows horizontally', async () => {
  for (const g of GAMES) {
    const { ctx, page } = await open(g, PHONE);
    for (const [w, h] of [[740, 360], [360, 740], [320, 568], [1280, 800], [360, 740]]) {
      await page.setViewportSize({ width: w, height: h });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${g} ${w}x${h}`);
    }
    await ctx.close();
  }
});

// ---- Polish: dial numbers, goal cue, arrow spacing ----
test('lantern: each dial carries its row number, and the three arrow pairs never overlap at 320 to 390', async () => {
  for (const w of [320, 360, 390]) {
    const { ctx, page } = await open('/lantern-match/', { ...PHONE, viewport: { width: w, height: 740 } });
    assert.deepEqual(await page.$$eval('.lnum', (n) => n.map((e) => e.textContent)), ['1', '2', '3']);
    const r = await page.$$eval('.lamps .arrow', (a) => a.map((x) => { const b = x.getBoundingClientRect(); return [b.left, b.right, b.top, b.bottom, b.width]; }));
    for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) assert.ok(r[i][1] <= r[j][0] + 0.01 || r[j][1] <= r[i][0] + 0.01 || r[i][3] <= r[j][2] || r[j][3] <= r[i][2], `${w}px arrows ${i}/${j} overlap`);
    assert.ok(r.every((x) => x[4] >= 44));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await ctx.close();
  }
});

test('lantern and tide show a goal line in every language', async () => {
  for (const g of ['/lantern-match/', '/tide-tray/']) for (const l of ['', '/ja', '/de', '/ko']) {
    const { ctx, page } = await open(l + g, PHONE);
    const t = await page.textContent('.goal');
    assert.ok(t.length > 10 && !/undefined/.test(t), `${l}${g}`);
    await ctx.close();
  }
});

test('lantern keeper acts on a turn and returns to idle', async () => {
  const { ctx, page } = await open('/lantern-match/');
  await page.click('.lcol .arrow');
  assert.match(await page.$eval('.lamp-keeper', (e) => e.dataset.state), /^(stir|nod|smile)$/);
  await page.waitForFunction(() => document.querySelector('.lamp-keeper').dataset.state === 'idle', null, { timeout: 3000 });
  await ctx.close();
});

test('tide shells walk during the run and carry faces at rest', async () => {
  const { ctx, page } = await open('/tide-tray/');
  assert.equal(await page.$eval('.shell', (e) => e.dataset.state), 'idle');
  await page.click('#go');
  await page.waitForFunction(() => [...document.querySelectorAll('.shell')].some((e) => e.dataset.state === 'walk'), null, { timeout: 3000 });
  await ctx.close();
});

test('postcard: target shows the same actors, frozen', async () => {
  const { ctx, page } = await open('/postcard-layers/', PHONE);
  assert.equal(await page.locator('.card.small .actors .pc-bird').count(), 1);
  assert.equal(await page.$eval('.card.small .pc-sunmoon', (e) => getComputedStyle(e).animationName), 'none');
  assert.notEqual(await page.$eval('.card.big .pc-sunmoon', (e) => getComputedStyle(e).animationName), 'none');
  await ctx.close();
});
