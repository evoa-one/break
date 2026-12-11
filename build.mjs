// Zero-dependency static build for break.evoa.one. Env: SITE_URL, BREAK_PREVIEW, GA4_ID, CF_WEB_ANALYTICS_TOKEN, ADSENSE_SLOT_ID.
import { mkdirSync, writeFileSync, readFileSync, cpSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';

const OUT = process.env.OUT_DIR || 'dist';
const SITE = (process.env.SITE_URL || 'https://break.evoa.one').replace(/\/$/, '');
const PREVIEW = process.env.BREAK_PREVIEW === '1';
const GA4 = process.env.GA4_ID || '';
const CWA = process.env.CF_WEB_ANALYTICS_TOKEN || '';
const SLOT = /^\d{6,12}$/.test(process.env.ADSENSE_SLOT_ID || '') ? process.env.ADSENSE_SLOT_ID : '';
const LOCALE = { en: 'en_US', ja: 'ja_JP', de: 'de_DE', ko: 'ko_KR' };
const PUBLISHER = { '@type': 'Organization', name: 'A&B Network', url: 'https://anb-network.com' };
const LASTMOD = (() => { try { return execSync('git log -1 --format=%cs', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } })() || new Date().toISOString().slice(0, 10);
const CLIENT = 'ca-pub-2159344226108747';
const ORDER = ['en', 'ja', 'de', 'ko'];
const ACTS = ['lantern', 'tide', 'postcard'];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);

const locales = {};
for (const l of ORDER) if (existsSync(`src/i18n/${l}.mjs`)) locales[l] = (await import(`./src/i18n/${l}.mjs`)).default;
const base = (l) => (l === 'en' ? '' : `/${l}`);
const url = (l, p = '') => `${base(l)}/${p ? p + '/' : ''}`;

const ART = '/art/break/';
const thumb = (act) => `<img class="thumb" src="${ART}thumb-${{ lantern: 'lantern', tide: 'tide', postcard: 'postcard' }[act]}.svg" width="300" height="200" alt="" loading="lazy">`;
const SCENE = { lantern: 'lantern-scene', tide: 'tide-tray', postcard: 'postcard-dusk' };

// Auto ads loader (same as the hub): CMP-driven, no Accept gate; omitted on previews and on play pages.
const AUTO_ADS = `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}" crossorigin="anonymous"></script>`;
function head(l, t, { title, description, path, noindex, noAds }) {
  const alts = Object.keys(locales).length > 1 ? Object.keys(locales).map((x) => `<link rel="alternate" hreflang="${locales[x].hreflang}" href="${SITE}${url(x, path)}">`).join('') + `<link rel="alternate" hreflang="x-default" href="${SITE}${url('en', path)}">` : '';
  return `<!doctype html><html lang="${t.hreflang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}">${PREVIEW || noindex ? '<meta name="robots" content="noindex,nofollow">' : ''}<link rel="canonical" href="${SITE}${url(l, path)}">${alts}<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${SITE}${url(l, path)}"><meta name="theme-color" content="#f5f0e6"><meta property="og:site_name" content="${esc(t.site.title)}"><meta property="og:locale" content="${LOCALE[l]}">${Object.keys(locales).filter((x) => x !== l).map((x) => `<meta property="og:locale:alternate" content="${LOCALE[x]}">`).join('')}<meta property="og:image" content="${SITE}/og/break.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(title)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${SITE}/og/break.jpg"><meta name="twitter:image:alt" content="${esc(title)}"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="preload" href="/fonts/fraunces-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/instrument-sans-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/assets/style.css">${PREVIEW || noAds ? '' : AUTO_ADS}</head>`;
}

function shell(l, t, meta, body, { scripts = [], json = '' } = {}) {
  const nav = [['', t.site.home], ['about', t.site.about], ['privacy', t.site.privacy]];
  const langs = Object.keys(locales).length > 1 ? `<p class="langs">${t.site.language}: ${Object.keys(locales).map((x) => `<a href="${url(x, meta.path)}" hreflang="${locales[x].hreflang}" lang="${locales[x].hreflang}"${x === l ? ' aria-current="true"' : ''}>${esc(locales[x].name)}</a>`).join(' · ')}</p>` : '';
  const ks = Object.keys(locales);
  const langMenu = ks.length > 1 ? `<div class="lang" data-lang><button type="button" class="langbtn" aria-haspopup="true" aria-expanded="false" aria-controls="lang-menu" aria-label="${esc(t.site.language)}: ${esc(t.name)}"><svg class="ico" aria-hidden="true" width="20" height="20"><use href="/art/break/icons.svg#icon-globe"/></svg><span aria-hidden="true">${esc(t.name)}</span></button><ul id="lang-menu" hidden>${ks.map((x) => `<li><a href="${url(x, meta.path)}" hreflang="${locales[x].hreflang}" lang="${locales[x].hreflang}"${x === l ? ' aria-current="true"' : ''}>${esc(locales[x].name)}</a></li>`).join('')}</ul></div>` : '';
  const c = t.consent;
  return `${head(l, t, meta)}<body data-ga4="${esc(GA4)}" data-cwa="${esc(CWA)}"><a class="skip" href="#main">${t.site.skip}</a>
<header class="top"><a class="brand" href="${url(l)}">${t.site.title}</a><nav aria-label="${t.site.title}"><ul>${ACTS.map((a) => `<li><a href="${url(l, t[a].slug)}"${meta.path === t[a].slug ? ' aria-current="page"' : ''}>${esc(t[a].name)}</a></li>`).join('')}</ul></nav>${langMenu}</header>
<main id="main">${body}</main>
<footer><nav aria-label="${t.site.about}"><ul>${nav.map(([p, n]) => `<li><a href="${url(l, p)}"${meta.path === p ? ' aria-current="page"' : ''}>${esc(n)}</a></li>`).join('')}<li><button type="button" class="linkbtn" id="consent-change">${esc(c.change)}</button></li></ul></nav>${langs}
<p>${esc(t.footer.operator)} · ${esc(t.footer.partOf)}</p><p>${esc(t.footer.promo)}: <a href="https://anb-network.com" rel="noopener">${esc(t.footer.promoLink)}</a></p><p>${esc(t.footer.copyright)}</p></footer>
<script type="application/json" id="consent-i18n">${JSON.stringify({ text: c.text, accept: c.accept, decline: c.decline, privacyLink: c.privacyLink, change: c.change, privacyHref: url(l, 'privacy') })}</script>${json}
<script type="module" src="/assets/consent.js"></script><script type="module" src="/assets/lang.js"></script>${scripts.map((s) => `<script type="module" src="/assets/${s}.js"></script>`).join('')}</body></html>`;
}

const adBlock = () => (SLOT ? `<div class="ad" aria-hidden="false"><ins class="adsbygoogle" style="display:block" data-ad-client="${CLIENT}" data-ad-slot="${SLOT}" data-ad-format="auto" data-full-width-responsive="true"></ins></div><script type="module" src="/assets/ads.js"></script>` : '');
const list = (a) => `<ol>${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`;

function home(l, t) {
  const h = t.home;
  return shell(l, t, { title: h.title, description: h.description, path: '' }, `<section class="hero"><div class="herotxt"><h1>${esc(h.h1)}</h1><p class="lede">${esc(h.lede)}</p><ul class="principles">${h.principles.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div><img class="heroart" src="${ART}postcard-dusk.svg" width="1200" height="800" alt=""></section>
<ul class="tiles">${ACTS.map((a) => `<li class="tile">${thumb(a)}<div class="txt"><h2>${esc(t[a].name)}</h2><p>${esc(t[a].summary)}</p><a class="go" href="${url(l, t[a].slug)}">${esc(t.site.play)}<span class="sr">: ${esc(t[a].name)}</span></a></div></li>`).join('')}</ul>${adBlock()}`, { json: `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${SITE}${url(l)}#website`, name: t.site.title, url: `${SITE}${url(l)}`, description: h.description, inLanguage: t.hreflang, publisher: PUBLISHER }).replace(/</g, '\\u003c')}</script>` });
}

function stageFor(act, t) {
  const A = t[act], s = t.site;
  const sound = `<button type="button" id="sound" aria-pressed="false">${esc(s.soundOff)}</button>`;
  if (act === 'lantern') return `<div class="stage"><div id="tabs" role="group" aria-label="${esc(A.name)}"></div><p class="goal">${esc(A.goal)}</p><div id="game" class="lgame" role="group" aria-label="${esc(A.wallLabel)}"></div><div class="toolbar"><button type="button" id="again" class="primary">${esc(s.newBoard)}</button>${sound}</div><p class="status" id="status" role="status"></p></div>`;
  if (act === 'tide') return `<div class="stage"><div id="tabs" role="group" aria-label="${esc(A.name)}"></div><p class="goal">${esc(A.goal)}</p><div id="game"></div><div class="toolbar"><button type="button" id="go" class="primary">${esc(A.letIn)}</button><button type="button" id="undo">${esc(A.undo)}</button><button type="button" id="reset">${esc(A.reset)}</button>${sound}</div><p class="status" id="status" role="status"></p></div>`;
  return `<div class="stage"><div id="tabs" role="group" aria-label="${esc(A.name)}"></div><div id="game" class="g-pc"></div><div class="toolbar"><button type="button" id="again">${esc(A.newScene)}</button><button type="button" id="save" class="primary">${esc(A.save)}</button>${sound}</div><p class="status" id="status" role="status"></p></div>`;
}

// Prose already lives in the HTML; the client only needs labels and statuses.
const CLIENT_SKIP = new Set(['description', 'lede', 'how', 'about', 'summary', 'title', 'h1']);
function activity(l, t, act) {
  const A = t[act];
  const clientT = { ...Object.fromEntries(Object.entries(A).filter(([k]) => !CLIENT_SKIP.has(k))), sound: { on: t.site.soundOn, off: t.site.soundOff } };
  const ld = { '@context': 'https://schema.org', '@type': 'WebApplication', name: A.name, description: A.description, url: `${SITE}${url(l, A.slug)}`, inLanguage: t.hreflang, applicationCategory: 'GameApplication', operatingSystem: 'Any', isAccessibleForFree: true, publisher: PUBLISHER, isPartOf: { '@id': `${SITE}${url(l)}#website` } };
  const json = `<script type="application/json" id="i18n">${JSON.stringify(clientT).replace(/</g, '\\u003c')}</script><script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
  const others = ACTS.filter((a) => a !== act).map((a) => `<li><a href="${url(l, t[a].slug)}">${esc(t[a].name)}</a></li>`).join('');
  const body = `<a class="crumb" href="${url(l)}">&larr; ${esc(t.site.back)}</a><div class="intro"><div><h1>${esc(A.name)}</h1><p class="lede">${esc(A.lede)}</p></div><img class="introart" src="${ART}${SCENE[act]}.svg" width="1200" height="800" alt=""></div>${stageFor(act, t)}
<section class="copy" aria-labelledby="how"><h2 id="how">${esc(t.site.howTitle)}</h2>${list(A.how)}<h2>${esc(t.site.aboutTitle)}</h2><p>${esc(A.about)}</p><h2>${esc(t.site.moreTitle)}</h2><ul>${others}</ul></section>`;
  return shell(l, t, { title: A.title, description: A.description, path: A.slug, noAds: true }, body, { scripts: [act === 'lantern' ? 'lantern' : act === 'tide' ? 'tide' : 'postcard'], json });
}

// KST date shown on the Privacy page; LEGAL_DATE overrides it.
const LEGAL_DATE = process.env.LEGAL_DATE || new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const linkify = (x) => esc(x).replace(/https?:\/\/[^\s<)]+/g, (u) => `<a href="${u}" rel="noopener noreferrer" target="_blank">${u}</a>`).replace(/([\w.+-]+@[\w.-]+\.\w+)/g, '<a href="mailto:$1">$1</a>');
function textPage(l, t, key) {
  const P = t[key];
  // Locales without a Privacy body show the English one until it is translated.
  const fallback = key === 'privacy' && !P.body;
  const items = P.body || (key === 'privacy' ? locales.en.privacy.body : null) || [P.pending];
  const html = items.map((x) => (x.startsWith('## ') ? `<h2>${esc(x.slice(3))}</h2>` : `<p>${linkify(x.replaceAll('{date}', LEGAL_DATE))}</p>`)).join('');
  return shell(l, t, { title: P.title, description: P.description, path: key }, `<h1>${esc(P.h1)}</h1><div class="copy"${fallback ? ' lang="en"' : ''}>${html}</div>${key === 'about' ? adBlock() : ''}`);
}

rmSync(OUT, { recursive: true, force: true });
const put = (p, c) => { const f = join(OUT, p); mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, c); };
const urls = [];
for (const [l, t] of Object.entries(locales)) {
  const pages = [['', home(l, t)], ...ACTS.map((a) => [t[a].slug, activity(l, t, a)]), ['about', textPage(l, t, 'about')], ['privacy', textPage(l, t, 'privacy')]];
  for (const [p, html] of pages) { put(join(base(l).slice(1), p, 'index.html'), html); urls.push(`${SITE}${url(l, p)}`); }
}
const en = locales.en;
put('404.html', `${head('en', en, { title: en.notFound.title, description: en.notFound.body, path: '', noindex: true, noAds: true })}<body><main style="max-width:40rem;margin:4rem auto;padding:0 1rem"><h1>${esc(en.notFound.title)}</h1><p>${esc(en.notFound.body)}</p><p><a href="/">${esc(en.site.home)}</a></p></main></body></html>`);

cpSync('src/client', join(OUT, 'assets'), { recursive: true });
for (const f of readdirSync('public')) cpSync(join('public', f), join(OUT, f), { recursive: true });


// robots: previews block everything; production uses the EVOA policy (search and answer crawlers in, training crawlers out).
const robots = PREVIEW ? 'User-agent: *\nDisallow: /\n' : readFileSync('src/robots.production.txt', 'utf8').replace('{{SITE}}', SITE);
put('robots.txt', robots);
put('llms.txt', `# break.evoa.one\n\n> Quiet browser activities to unwind (A&B Network)\n\nBreak is a small set of calm activities that run in the browser: Lantern Match, Tide Tray and Postcard Layers. There are no timers, scores, accounts or sign-ups, and sound is off until you turn it on.\n\n## Pages\n\n${ACTS.map((a) => `- [${en[a].name}](${SITE}${url('en', en[a].slug)}): ${en[a].summary}`).join('\n')}\n- [About](${SITE}/about/): who runs the site and how it is paid for\n- [Privacy](${SITE}/privacy/): privacy information\n\n## Notes\n\n- Languages: ${Object.keys(locales).join(', ')}.\n- Free, supported by advertising that never appears on the play area.\n- Training and dataset crawlers are blocked in robots.txt.\n- Operator: A&B Network (https://anb-network.com)\n`);
put('_redirects', '/en / 301\n/en/ / 301\n/en/* /:splat 301\n');
put('ads.txt', 'google.com, pub-2159344226108747, DIRECT, f08c47fec0942fa0\n');
if (!PREVIEW) put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc><lastmod>${LASTMOD}</lastmod></url>`).join('\n')}\n</urlset>\n`);
const csp = ["default-src 'self'", "script-src 'self' https://www.googletagmanager.com https://static.cloudflareinsights.com https://pagead2.googlesyndication.com https://fundingchoicesmessages.google.com https://ep2.adtrafficquality.google https://googleads.g.doubleclick.net", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https://*.google-analytics.com https://*.googlesyndication.com https://*.adtrafficquality.google https://googleads.g.doubleclick.net", "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://cloudflareinsights.com https://fundingchoicesmessages.google.com https://*.adtrafficquality.google https://pagead2.googlesyndication.com", "frame-src https://googleads.g.doubleclick.net https://ep2.adtrafficquality.google https://*.googlesyndication.com https://fundingchoicesmessages.google.com https://www.google.com", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'"].join('; ');
put('_headers', `/*\n  Content-Security-Policy: ${csp}\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Cache-Control: no-transform, public, max-age=0, must-revalidate\n${PREVIEW ? '  X-Robots-Tag: noindex, nofollow\n' : ''}`);
// no-transform keeps Cloudflare from injecting its own beacon before consent.
if (!readFileSync(join(OUT, '_headers'), 'utf8').includes('Cache-Control: no-transform, public, max-age=0, must-revalidate')) throw new Error('_headers missing no-transform Cache-Control');
console.log(`built ${urls.length} pages, locales: ${Object.keys(locales).join(',')}, preview=${PREVIEW}, ads=${SLOT ? 'on' : 'off'}`);
