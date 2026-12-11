// Consent bar. GA4 and Cloudflare Web Analytics load only after Accept; nothing loads before.
const KEY = 'evoa_ad_consent';
const body = document.body;
const ga4 = (body.dataset.ga4 || '').trim();
const cwa = (body.dataset.cwa || '').trim();
const T = JSON.parse(document.getElementById('consent-i18n').textContent);
const read = () => { try { const v = localStorage.getItem(KEY); return v === 'granted' || v === 'denied' ? v : null; } catch { return null; } };
const write = (v) => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch { /* choice lasts for this page */ } };
const privacySignal = () => navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true;
let loaded = false;

function clearGoogleCookies() {
  const names = document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => /^(_ga|_ga_[A-Z0-9]+|_gid|_gat.*)$/.test(n));
  const parts = location.hostname.split('.');
  for (const n of names) for (let i = 0; i <= parts.length - 2; i++) document.cookie = `${n}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=${parts.slice(i).join('.')}`;
}
function load() {
  if (loaded) return; loaded = true;
  if (/^G-[A-Z0-9]{4,16}$/.test(ga4)) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
    gtag('js', new Date());
    gtag('config', ga4, { allow_google_signals: false, allow_ad_personalization_signals: false, cookie_domain: location.hostname });
    const s = document.createElement('script'); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`; document.head.appendChild(s);
  }
  if (/^[a-f0-9]{32}$/.test(cwa)) {
    const s = document.createElement('script'); s.defer = true; s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    s.setAttribute('data-cf-beacon', JSON.stringify({ token: cwa })); document.head.appendChild(s);
  }
}
function bar() {
  const old = document.getElementById('consent-bar'); old?.remove(); document.body.style.removeProperty('--bar-h');
  const d = document.createElement('div'); d.id = 'consent-bar'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', T.change);
  const p = document.createElement('p'); p.textContent = T.text + ' ';
  const a = document.createElement('a'); a.href = T.privacyHref; a.textContent = T.privacyLink; p.appendChild(a);
  const mk = (txt, v) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.addEventListener('click', () => { write(v); d.remove(); document.body.style.removeProperty('--bar-h'); if (v === 'granted') load(); else clearGoogleCookies(); }); return b; };
  // Equal prominence: same class on both buttons.
  d.append(p, mk(T.decline, 'denied'), mk(T.accept, 'granted'));
  document.body.appendChild(d); document.body.style.setProperty('--bar-h', d.offsetHeight + 'px'); d.querySelector('button').focus({ preventScroll: true });
}
document.getElementById('consent-change')?.addEventListener('click', () => { write(null); clearGoogleCookies(); bar(); });
if (!privacySignal()) { const c = read(); if (c === 'granted') load(); else if (c === null) bar(); }
