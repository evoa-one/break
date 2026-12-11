# Break (break.evoa.one)

Calm, client-side brain-break activities: Lantern Match, Tide Tray, Postcard Layers. No timers, fail states, scores, accounts or server code. Free, AdSense-only. Sound is off until the visitor turns it on.

## Commands

```sh
npm test                 # logic tests (node:test, no dependencies)
npm run build            # static site into dist/
BREAK_PREVIEW=1 npm run build   # preview: Disallow-all robots, noindex meta and X-Robots-Tag
node tests/serve.mjs dist 8765  # local server that applies dist/_headers (CSP)
node tests/e2e.mjs http://127.0.0.1:8765   # Chromium acceptance: layout at 360 and 1280, console/CSP, third parties before consent, each activity solved by clicking
node tests/footer.mjs http://127.0.0.1:8765   # footer: no language list, 44px hit areas, one link style, nothing under the consent bar, 360/1280 x 4 locales x light/dark
```

Cloudflare Pages: build command `npm run build`, output `dist`, Node 22. No dependencies to install.

## Build env (all optional; public IDs, never committed)

- `SITE_URL` (default https://break.evoa.one), `BREAK_PREVIEW=1` for non-production hosts.
- `GA4_ID` (G-...): loaded only after Accept.
- `CF_WEB_ANALYTICS_TOKEN`: beacon loaded only after Accept. Cloudflare's automatic Web Analytics setup must be OFF for this Pages project, otherwise it injects the beacon before consent.
- `ADSENSE_SLOT_ID`: ad unit slot (publisher ca-pub-2159344226108747 is fixed in build.mjs). Without it no ad markup and no AdSense script is emitted. Ads render only on the home, activity-page footer area and About, never inside the play stage or beside its controls. Consent for ads is Google's CMP (Funding Choices).

## Layout

- `src/i18n/<locale>.mjs`: all copy. Launch order en, ja, de, ko; a locale is built when its file exists (English at `/`, others under `/<locale>/`). Strings marked `LEGAL` are placeholders for Ledger wording.
- `src/client/logic/*.mjs`: pure game logic and original scene art, covered by `tests/logic.test.mjs`.
- `src/client/*.js`: DOM and CSP-safe module scripts (no inline scripts).
- `src/robots.production.txt` follows the EVOA robots reference; `llms.txt`, `ads.txt`, `sitemap.xml` (production only) are generated.
- No `<select>`; activity pickers are buttons.

## Activity rules

- Lantern Match: three 8-window sleeves; turning is free in both directions; every set is solvable.
- Tide Tray: three boards; a shell that misses simply rests; undo and reset per board; solvability is asserted in tests.
- Postcard Layers: five layers, four overlays each; PNG is built on-device from code-drawn SVG.

## Notes
- Japanese and German Privacy pages fall back to the English body (`lang="en"`) until Herald supplies translations.
- Fraunces and Instrument Sans are self-hosted (OFL, `public/fonts/`); CJK text uses system Noto/Hiragino/Malgun fallbacks.
- `_headers` sends `Cache-Control: no-transform` on every response; the build fails without it.
