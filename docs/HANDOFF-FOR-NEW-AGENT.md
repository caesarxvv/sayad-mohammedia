# Sayad Mohammedia — full handoff for the next agent

Last updated: 26 December 2026
Written by: Freebuff (Buffy), for the user "Youssef" (GitHub `caesarxvv`)
Status: the web app is live and working. The Google Play upload is prepared but not uploaded.

Read this file top to bottom before you change anything. Then read
`SERVICES-AND-ACCOUNTS.md` (credentials, accounts, costs) and `PLAYSTORE.md`
(the Android steps that are left).

---

## 1. What this project is

**Sayad Mohammedia** (صياد المحمدية) is a free, installable web app (PWA) for
shore, rock, jetty and surf fishermen on the Moroccan Atlantic coast. The user
is Moroccan, writes in Arabic and English, and is the product owner.

- Name in `package.json`: `morocco-sea-weather`
- 21 coastal cities mapped, 34 fishing spots with scoring, 60 fish species
- Languages: English, French, Arabic (full RTL)
- The app is one page. No accounts are needed to use it.

**The user's goal at this moment:** put the same app on Google Play as a normal
Android app, keep the site live, and not lose the UI work. A later agent will
finish the Play Console setup.

---

## 2. Where everything lives

| Thing | Value |
|---|---|
| Live site (production) | https://sayad-mohammedia-gd6870.freebuff.site |
| Policy pages | `/privacy`, `/terms`, `/safety` |
| GitHub repo | https://github.com/caesarxvv/sayad-mohammedia |
| Real branch | `main` (commit `8ce857b`) |
| Old dark UI branch | `port/popup-on-main` (kept on purpose, see §12) |
| Supabase project | `zqlavvnmaahalwdlntok`, region `eu-west-1`, Postgres 17, status ACTIVE_HEALTHY |
| Supabase dashboard | https://supabase.com/dashboard/project/zqlavvnmaahalwdlntok |
| Android package | `ma.sayad.mohammedia` |
| Signed bundle | `app-release.aab` in this folder (3.5 MB, versionCode 1, versionName 1.0.0) |
| Play Console | not created yet (the user has no account) |

The live site is hosted on **Freebuff Sites**, not on GitHub Pages. The
`.github/workflows/deploy-pages.yml` file came from an older line of `main` and
is **not** used.

Site ids (needed only if you deploy with the Freebuff sites tool):

- site id: `5e7f9c3a-1d24-4b8e-a7f6-9c2d4e1b3a58`
- production environment: `7b3fa05c-3e74-452a-9879-9ac871f4c70c`
- preview environment: `ac251c46-3923-4b6c-9d35-f580b81bb045`

---

## 3. Run, build, test

```bash
npm install          # only when node_modules is missing
npm run dev          # Vite, port 3000, host 0.0.0.0
npm run build        # tsc --noEmit && vite build  -> must pass
npm run preview      # serve dist on port 3000
npm test             # node --test tests/*.test.mjs
```

`npm run prebuild` runs automatically before `build`. It runs
`scripts/parseDb.cjs` and `scripts/genFishDb.cjs`, which read
`docs/db_part1.md`, `db_part2.md`, `db_part3.md` and write the generated fish
data into `src/data/`. **If those three markdown files are missing the build
fails.** They are committed now, so a fresh clone builds.

The app opens a spot with a query string: `/?spot=oued_mellah`. Use that when
you test the popup.

---

## 4. Architecture

Vite + React 18 + TypeScript. No backend server. The browser talks directly to
free APIs and to Supabase.

```
index.html                 app shell, preloads Cairo, sets meta
src/main.tsx               entry; CSS import order matters (see below)
src/App.tsx                state, routing (?spot=, ?admin), i18n, layer switch
src/i18n.js                ~600 keys in EN / FR / AR
src/components/
  MapView.tsx              MapLibre GL map, pins, flow particles, depth layers
  SpotDetail.tsx           the spot popup: hero, KPIs, scrubber, 3 tabs, gear
  TopBar.tsx, SpotList.tsx, Timeline.tsx, Sparkline.tsx, Icons.tsx
  AuthModal.tsx            Supabase email sign-in link
  AdminPanel.tsx           back office (spots, fish, catches, pins, content, admins)
  InstallWidget.tsx        "install the app" prompt
  LegalPage.tsx            renders /privacy /terms /safety inside the app
  DebugPanel.tsx, ErrorBoundary.tsx
src/services/
  supabase.ts              client; null when the env vars are absent
  auth.ts                  signInWithOtp, signOut, isAdmin
  community.ts             spot_species_stats RPC (catch totals)
  openMeteo.ts             weather, marine, elevation
src/utils/                 depth bands, cell grid, astro, catchLog, debug
src/data/                  generated fish data, spots, zones, species rules
src/styles.css             base + desktop layout
src/redesign.css           mobile full-height sheet for the popup
src/premium.css            the popup design system (.dx-*), teal/mint
src/fonts.css              Manrope (Latin) + Cairo (Arabic), self-hosted
public/                    icons, fonts, images, sw.js, policy pages, store shots
public/tide-tackle.html    60-species fish guide page
supabase-schema.sql        full database schema, safe to run again
docs/                      fish database markdown (build input) + notes
android/                   TWA shell project (Gradle)
store/                     Play listing text, icon, feature graphic, screenshots
```

**CSS order is a rule, not a detail.** `src/main.tsx` imports
`fonts.css` → `styles.css` → `redesign.css` → `premium.css`. Premium must stay
last. The `@media (max-height: 700px)` block sits at the end of `premium.css`
so it wins the cascade.

---

## 5. Features that exist (do not break them)

- **Map**: Esri World Imagery + labels through MapLibre. City pins at country
  zoom, spot pins inside a city. Pin colour shows the bite score; a pin pulses
  red when a safety limit is broken.
- **Flow layers**: wind flow, swell flow, depth, off. Depth mode adds EMODnet
  bathymetry, OpenWaters contours, a depth legend and GEBCO depth readout.
- **Custom pin**: tap the sea or the coast, get live conditions for that point,
  name it, save it. Stored locally, or in Supabase when signed in.
- **Timeline**: now to +72 h, wind, swell, sea temperature, cloud shading, tide
  state from sea level height, plus tide-table import.
- **Two scores, never merged**: sea safety (hard cap: hazardous when swell,
  period, wind or access limits are passed) and fish activity.
- **Spot popup** (the piece of work this project is mostly about):
  - compact hero with a ring, a short safety word, ending in a clickable
    top-pick row
  - four KPI tiles: tide, wind, water, best time (tide tile shows only the
    short state word, so every tile is two lines)
  - one scrolling body `dx-body`; scrubber + tabs in a sticky `dx-dock`
  - scrubber axis uses `dir="ltr"` so hours run left to right (03 → 23)
  - three tabs: `fish` | `conditions` | `rig`
  - rig tab: rig card, 10-item gear checklist saved in
    `localStorage["sayad-gear-<spotId>"]` with a count badge, prep limits,
    local rules, a tip
  - desktop: `max-height: calc(100vh - 176px)`; mobile: full-height sheet
- **Fish ranking**: habitat + season model (month, dawn/dusk, tide, swell
  window, water temperature) plus community catch totals through
  `spot_species_stats()`. Real catches move a score slowly (Beta-Binomial
  shrinkage) and show an "N caught here" tag.
- **Fish guide**: `public/tide-tackle.html`, 60 species.
- **Share**: selected spot stays in the URL (`?spot=<id>`), so WhatsApp links
  open the same spot.
- **Offline**: `public/sw.js` caches the shell and the last forecast; banners
  for offline and for "new version ready".
- **Legal pages**: `/privacy`, `/terms`, `/safety` — static HTML, dark cards,
  EN + FR + AR sections. They are also inside the app through `LegalPage.tsx`.
- **Admin panel**: `/?admin`, needs Supabase + an admin row (see §6.3).

### Standing design rules from the user

1. Arabic text must **never** get `letter-spacing`. Latin codes, times and
   units keep theirs.
2. Keep the teal/mint palette and the small "special" details of the popup.
3. Do not add pages, auth, features or tests unless the user asks.
4. Keep the light map UI. In December 2026 the user rejected the dark UI
   variant and was angry when it reached the live site. See §12.

---

## 6. Data and databases

There are **two** data stores. Do not confuse them.

### 6.1 The fish database that builds the app (files, not Supabase)

- Source: `docs/Moroccan_Coastal_Fishing_Database.md`, split into
  `docs/db_part1.md`, `db_part2.md`, `db_part3.md` because of old GitHub file
  size limits. Part 1 holds the 60-species table (§1.1) that the parser reads.
- `scripts/parseDb.cjs` reads that table and writes a JSON of species.
- `scripts/genFishDb.cjs` turns it into `src/data/` module(s) used by the app.
- Both run in `prebuild`; output files are gitignored
  (`src/data/fishDatabase.js`, `scripts/species.json`).
- If you edit species text, edit **the markdown**, then rebuild.

### 6.2 Supabase (accounts, sync, community catches, admin data)

- Project `zqlavvnmaahalwdlntok`, region `eu-west-1`, Postgres 17, created
  15 Dec 2026, status ACTIVE_HEALTHY, free tier.
- Client: `src/services/supabase.ts` creates the client **only** when
  `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` exist at build time.
  Otherwise `supabase = null` and the app silently runs in local-only mode.
- Auth: email sign-in link (`signInWithOtp`). No passwords.
- Row Level Security is on for every table. Users read and change only their
  own pins and catches. Public data (spots, fish, rules text) is read-only for
  users.

Tables and functions, all in `public` (`supabase-schema.sql`, 345 lines, safe
to run again):

| Table | Rows now | What it holds |
|---|---|---|
| `spots` | 34 | spot names, limits, scoring values, species list, 3-language text |
| `fish_species` | 60 | names, seasons, tide, swell, water temp, baits, rigs |
| `app_content` | 1 | rules text shown in the safety tab |
| `admins` | **0** | who may use the admin panel |
| `custom_spots` | 0 | users' saved pins |
| `catches` | 1 | catch log (one test row, 0 auth users) |
| `chat_messages` | 0 | created for a chat experiment, unused |

Functions: `is_admin()`, `spot_species_stats()` (pooled counts only, never raw
catches or user ids), `admin_list()`, `admin_add(email)`,
`admin_remove(user_id)`. Each admin function checks `is_admin()`.

**Real current state (checked 26 Dec 2026):** `auth.users` = 0. So the live
site has no real users, no admin, and one orphan test catch. The admin panel
cannot work until an admin row exists.

### 6.3 Turn the database on for the live site (open task)

The deployed bundle contains **no** Supabase URL or key. I checked the built
JS: zero matches for `supabase.co`. So sign-in, sync, community catches and the
admin panel are all off on the live site, even though the code supports them.

To turn them on:

1. Get the project URL and the anon (publishable) key from the Supabase
   dashboard → Project Settings → API keys.
2. Build with them set, e.g.
   `VITE_SUPABASE_URL=https://zqlavvnmaahalwdlntok.supabase.co VITE_SUPABASE_ANON_KEY=<anon> npm run build`
   or save them as build variables in the Freebuff site settings.
3. Add the first admin with SQL in the Supabase editor:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'owner@example.com'
   on conflict (user_id) do nothing;
   ```
4. In Supabase → Authentication → URL configuration, set Site URL to the live
   URL and add redirect URLs for production, preview and
   `http://localhost:3000/**`.
5. The built-in email sender allows 2 emails per hour. Connect custom SMTP
   before you invite real users.

Note: the production site already has a site secret named `SUPABASETOKEN`
(added 17 Dec 2026). Nothing in the current code reads it. Do not assume it is
a working integration; treat it as a leftover.

### 6.4 Free APIs (no keys, no accounts)

Open-Meteo weather + marine (72 h, `timezone=Africa/Casablanca`), Esri World
Imagery tiles, OpenSeaMap seamarks, EMODnet bathymetry WMS, OpenWaters contour
tiles, GEBCO depth point service. All are free and keyless, and all are rate
limited by the provider. Do not add a paid map key unless the user asks.

---

## 7. The Android app (Trusted Web Activity)

`android/` is a Gradle project that wraps the live site. It is not a rewrite.

- Gradle 8.11.1 wrapper, AGP 8.9.2, `compileSdk`/`targetSdk` 36, `minSdk` 23
- `applicationId ma.sayad.mohammedia`, versionCode 1, versionName 1.0.0
- Library: `com.google.androidbrowserhelper:androidbrowserhelper:2.6.2`
- `android/gradle.properties` holds the only two values you normally change:
  `sayad.host=sayad-mohammedia-gd6870.freebuff.site`, `sayad.startPath=/`
- Icons 48–192 + `drawable/splash.png` are generated from `public/icon.svg`
- Build: install JDK 17 + Android SDK (platform 36, build-tools 36.0.0), then
  `cd android && ./gradlew bundleRelease`
- Signing: `android/keystore.properties` + `android/sayad-upload.jks`
  (alias `sayad`, password in that properties file). Both are gitignored and
  shipped in this folder under `android-keys/`. Copy them into
  `android/` before building.
- Upload key SHA-256:
  `B4:21:D9:DE:A3:A4:09:EB:CE:1B:E1:7E:FE:37:EB:71:0A:08:AB:DE:76:6E:42:38:29:54:05:BE:2D:C5:EB:C7`
- Verified: `aapt2 dump badging` shows package, versionCode 1, targetSdk 36,
  launcher activity; `jarsigner -verify` says "jar verified".
- Digital Asset Links: `/.well-known/assetlinks.json` is served by
  `site-worker.js`, because the Sites uploader rejects hidden folders. It
  currently lists **only the upload key**. After the first Play upload, Play
  Console shows the *Play App Signing* SHA-256: add it there and redeploy, or
  the app opens with a browser address bar.

**Domain lock:** the Android app opens one domain. If the user wants a custom
domain later, change `sayad.host`, rebuild and re-sign the bundle, deploy the
site there, and regenerate the assetlinks file.

---

## 8. Hosting and deploy (Freebuff Sites)

- Static output `dist/` is uploaded as `site-dist/` (never hidden folders).
- `deploy.json` is the site manifest: entrypoint `site-worker.js`, type `esm`,
  `assetsDirectory: site-dist`, `spa: true`.
- `site-worker.js` serves the assets and answers
  `/.well-known/assetlinks.json` from an inlined constant.
- Deploy = build, copy `dist` to `site-dist`, deploy the production
  environment, then check `/`, `/privacy`, `/terms`, `/safety`,
  `/manifest.webmanifest` and `/.well-known/assetlinks.json` all return 200.
- The site is published (`published: true`). Free tier limits: 200k requests a
  month, 20k a day.

`site-worker.js` and `deploy.json` are in the repo so this is reproducible.

---

## 9. What was done, in order

Dates are 2026.

1. **16–23 Dec** — earlier agent work on this project: map, depth layers,
   scoring engine, fish guide page, admin back office, install widget, catch
   log, Supabase schema, policy pages, many deploys. `main` reached `6e61fc5`
   on a dark UI line.
2. **23–24 Dec** — the popup rework on the branch that later became this
   chat's branch: template layout, Cairo Arabic font, sticky scrubber, rig tab
   with gear checklist. Commit `ebfdbcc`. Measured at 375×667 and 360×640 so
   the dock leaves roughly 330–345 px for content.
3. **24 Dec** — the same popup ported onto the dark app: branch
   `port/popup-on-main`, `src/popup.css`, plus the missing modules `main`
   needed to build (`utils/depth`, `cellGrid`, `services/community`,
   `components/WhyScore`, …). Checked in the browser, EN and AR.
4. **25 Dec** — Play preparation: TWA project, icons and splash, upload key,
   signed `.aab`, store assets (`store/`), listing text in three languages,
   policy pages, `PLAYSTORE.md`, `HANDOFF.md`.
5. **25 Dec** — site deployed twice. The first deploy put the **dark** app on
   the live domain by mistake (see §12). The user complained, so the light app
   was rebuilt and redeployed, and the live site was checked in the browser:
   light map home, teal popup, Arabic RTL.
6. **26 Dec** — repo tidy-up: policy pages, store files, the three database
   markdown parts, `deploy.json`, `site-worker.js` committed; `.gitignore`
   extended; two stale branches deleted; `main` now holds the live light app
   plus `android/` and `store/` (commit `8ce857b`, with both old histories as
   parents). Project re-deployed from `main`.

Key commits: `ebfdbcc` (popup), `a86a347` (store + db source), `7c4b21e`
(android + store + plan on main), `8ce857b` (merge), `47cae02` (dark port
points at the published site).

---

## 10. Open work — in priority order

1. **Google Play.** No Play Console account exists. Needed: US$25 one-time fee,
   ID verification, and for a new *personal* account 12 testers for 14 days
   before production. Then: upload `app-release.aab`, fill the listing from
   `store/listing.md`, privacy URL
   `https://sayad-mohammedia-gd6870.freebuff.site/privacy`, data-safety form
   (the app collects nothing itself; if Supabase is enabled it stores email,
   pins and catches), content rating, then add the Play signing SHA-256 to
   `site-worker.js` and redeploy.
2. **Turn Supabase on** for the live site (§6.3) and create the first admin.
3. **Store screenshots.** The three in `store/screenshots/` are 360×640 and
   were taken from the dark app. Play accepts 360×640 but asks for 16:9 or 9:16
   ≥1080 px. Retake from the light app at 1080×1920 to match the live product.
4. **Optional**: custom domain, then rebuild the bundle for it.
5. **Optional**: merge or delete `port/popup-on-main` once the user decides
   whether the dark app and AI guide will ever come back.

---

## 11. Traps and gotchas (all learned the hard way)

- **Arabic + letter-spacing** breaks the script. Check `letter-spacing: 0`
  for Arabic selectors after any CSS change.
- The popup is height-sensitive. Test 360×640, 375×667 and 390×844. The
  scrubber + tabs dock must not eat the fish list.
- `premium.css` must load last. Moving it breaks the small-screen rules.
- `prebuild` needs `docs/db_part1.md` … `part3.md`. Without them the build dies.
- The Sites uploader **rejects hidden folders** (`Assets must contain only
  public build output ... site-dist/.well-known`). That is why assetlinks is
  answered by the worker. Do not "fix" it by putting the folder back.
- A TWA is bound to the domain in `gradle.properties`. Changing the domain
  means rebuild + re-sign + new assetlinks.
- The app stores the gear checklist per spot in `localStorage`
  (`sayad-gear-<spotId>`); clearing it is a data loss for the user.
- The service worker caches the shell. After a deploy, users see "new version
  ready" once. Do not treat that banner as a bug.
- The preview browser sometimes ignores `setViewportSize`; the reported
  `innerHeight` snaps to ~693. Trust the numbers printed right after the
  resize, not the screenshot.
- Admin panel needs an `admins` row, and the table is currently empty.
- `docs/db_part*.json` and the `*_chunked` / `*_escaped` text files are working
  leftovers, not inputs. Only the three `.md` parts matter.

---

## 12. The mistake to not repeat

On 25 December the live site was replaced with the dark `main` app while the
user was told only that the site was deployed. The user lost the UI they liked
and was rightly angry. Nothing was deleted from git (the light app was safe on
its branch), and the light app was restored the same hour.

Rules that follow from it:

- The **light** app is the product. The dark app is an experiment kept on a
  branch.
- Never deploy a tree you have not confirmed is the right one. Check the
  manifest and the theme in the browser before you answer the user.
- Never push to `main` without confirming with the user first.
- When the user says "the interface changed", believe them and diff builds.

---

## 13. Access checklist for the next agent

You need these before you can finish:

- [ ] GitHub: write access to `caesarxvv/sayad-mohammedia` (the user's token,
      usually saved as `GITHUB_TOKEN`).
- [ ] Supabase: owner access to project `zqlavvnmaahalwdlntok` to run
      `supabase-schema.sql`, add the first admin and read API keys.
- [ ] Freebuff: the site `sayad-mohammedia-gd6870` and its production
      environment, to deploy.
- [ ] Android signing key + password: `android-keys/sayad-upload.jks` and
      `android-keys/keystore.properties` in this bundle. Back them up. Losing
      them means a new app listing later.
- [ ] Google Play Console: does not exist yet. The user must create it.

Values that are already public and safe to use: the live URL, the package name,
the upload key SHA-256, the Supabase project ref and URL. Values that are
secret: the anon key (semi-public but still keep it out of git), the signing
key password, any GitHub token. Never commit a `.env` file.

---

## 14. Fast verification after any change

```bash
npm run build && npm test
# then deploy, then:
curl -s -o /dev/null -w "%{http_code}\n" https://sayad-mohammedia-gd6870.freebuff.site/privacy
curl -s https://sayad-mohammedia-gd6870.freebuff.site/.well-known/assetlinks.json
```

In the browser at 390×844: open `/?spot=oued_mellah`, confirm the popup opens,
the four KPI tiles are two lines each, the scrubber sits at the bottom, the
three tabs work, and Arabic shows no letter-spacing.
