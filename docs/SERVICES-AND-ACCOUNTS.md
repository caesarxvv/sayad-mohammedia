# Services, accounts and connections — Sayad Mohammedia

Last updated: 26 December 2026.
Read this with `HANDOFF-FOR-NEW-AGENT.md`. No secret value is written here.
This file says **what** is connected, **why** we chose it, **where** its
credentials live, and **what is still missing**.

Legend for status: LIVE = in use on the live site. PREPARED = set up, waiting
on the user. OFF = code exists but is not switched on.

---

## 1. Summary table

| Service | Used for | Status | Account / owner | Cost |
|---|---|---|---|---|
| GitHub | source code, history | LIVE | `caesarxvv` (repo owner) | free |
| Freebuff Sites | host the web app | LIVE | user's Freebuff account | free tier |
| Supabase | accounts, sync, catches, admin data | PREPARED / OFF on the live build | user's Supabase org `czszybhqduzzoelucafq` | free tier |
| Google Play Console | publish the Android app | NOT CREATED | must be the user | US$25 one time |
| Android build tools (JDK 17 + Android SDK 36) | build the `.aab` | toolchain was in the build VM, not on the user's machine | — | free |
| Open-Meteo | weather + marine forecast | LIVE | keyless | free |
| Esri World Imagery | satellite base map | LIVE | keyless | free |
| OpenSeaMap | seamarks | LIVE | keyless | free |
| EMODnet Bathymetry | depth WMS | LIVE | keyless | free |
| OpenWaters | contour tiles | LIVE | keyless | free |
| GEBCO | depth point values | LIVE | keyless | free |
| Supabase Auth email | magic-link sign-in | PREPARED | in Supabase | free, 2 mails/hour |
| Google Gemini / OpenRouter / NVIDIA NIM | optional AI answer in the popup settings | OFF, user brings own key | user's own | user pays / free tiers |
| Freebuff (Buffy, this agent) | coding, browser tests, deploys | used for the build | this chat | — |

Tools we did **not** use and do not need: Canva (feature graphic was made with
our own renderer), Figma, Vercel, Netlify, Cloudflare, Stripe, any analytics,
any ad SDK, any crash reporter.

---

## 2. GitHub

- Remote: `https://github.com/caesarxvv/sayad-mohammedia.git`
- Owner account: `caesarxvv`
- Branches now: `main` (the product), `port/popup-on-main` (dark variant + AI
  guide source), and one `freebuff/...` work branch from the agent session.
  Deleted as stale: `freebuff/popup-rework`, `masyad`.
- Why: version history, and the Play project lives next to the web code.
- Auth: a personal access token with Contents write. In the agent VM it came
  from the `GITHUB_TOKEN` project secret. Pushing needs:
  `git -c http.extraheader="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$GITHUB_TOKEN" | base64 -w0)" push`
- `.github/workflows/deploy-pages.yml` exists but is unused. Hosting is
  Freebuff Sites, not GitHub Pages. Delete or ignore it.
- Never commit: `.env`, `android/keystore.properties`, `android/*.jks`,
  `keys-backup/`, the handoff ZIP. `.gitignore` covers all of these.

## 3. Freebuff Sites (hosting)

- Live URL: `https://sayad-mohammedia-gd6870.freebuff.site`
- Production environment: `7b3fa05c-3e74-452a-9879-9ac871f4c70c`
- Preview environment: `ac251c46-3923-4b6c-9d35-f580b81bb045`
- Site id: `5e7f9c3a-1d24-4b8e-a7f6-9c2d4e1b3a58`
- Why: the user already had this site, so the app, the policy pages and the
  Android assetlinks file all live on one domain we control, with no new
  account and no cost.
- How a deploy works: `npm run build` → copy `dist/` to `site-dist/` (a normal
  folder, not hidden) → deploy `deploy.json` to the production environment →
  check the URLs return 200.
- `deploy.json` sets the worker (`site-worker.js`, ESM), the asset directory
  and `spa: true`.
- `site-worker.js` answers `/.well-known/assetlinks.json` itself, because the
  uploader rejects hidden folders.
- Site secret present: `SUPABASETOKEN` (added 17 Dec 2026). **Unused** by the
  current worker and not read at build time. Treat as a leftover; delete it if
  it holds a real token you do not want sitting there.
- Free tier limits: 200k requests a month, 20k a day. Current usage in the
  dashboard at handoff: about 23.7k requests this month.

## 4. Supabase (database + auth)

- Project: `sayad-mohammedia`, ref `zqlavvnmaahalwdlntok`
- URL: `https://zqlavvnmaahalwdlntok.supabase.co`
- Region: `eu-west-1`, Postgres 17, created 15 Dec 2026, ACTIVE_HEALTHY
- Organization: `czszybhqduzzoelucafq` (the user's own org). A second project,
  `career-intelligence-dashboard`, lives in the same org and is unrelated.
- Why Supabase: email magic-link sign-in, cross-device sync for pins and
  catches, community catch totals, and a data source for the admin panel — all
  with no server to run, on the free tier, and the schema is plain SQL.
- What is in it: 7 tables, 5 functions, RLS on everything. Full list and row
  counts are in `HANDOFF-FOR-NEW-AGENT.md` §6.2.
- Client env vars (build time): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
  They are **not** set for the live build, so sign-in and sync are off there.
- Keys: Supabase dashboard → Project Settings → API keys. Use the anon /
  publishable key in the browser. Never put the `service_role` key in the web
  app.
- First admin SQL:
  ```sql
  insert into public.admins (user_id)
  select id from auth.users where email = 'owner@example.com'
  on conflict (user_id) do nothing;
  ```
- Auth settings to set: Site URL = production URL; redirect URLs =
  production, preview and `http://localhost:3000/**`. Default email limit is
  2 per hour — connect custom SMTP before a public launch.
- Apply the schema with `supabase-schema.sql` (idempotent).

## 5. Google Play

- Status: **not started**. The user has no Play Console account.
- What exists: a signed bundle `app-release.aab`, package
  `ma.sayad.mohammedia`, versionCode 1, versionName 1.0.0, targetSdk 36,
  minSdk 23, a TWA shell pointing at the live site, a 512 icon, a
  1024×500 feature graphic, three screenshots, and listing text in three
  languages (`store/listing.md`).
- Signing: upload key `android/sayad-upload.jks`, alias `sayad`, password in
  `android/keystore.properties`. Both are in this bundle under `android-keys/`.
  Upload key SHA-256:
  `B4:21:D9:DE:A3:A4:09:EB:CE:1B:E1:7E:FE:37:EB:71:0A:08:AB:DE:76:6E:42:38:29:54:05:BE:2D:C5:EB:C7`
- After the first upload, Play signs with its own key. Copy that SHA-256 into
  `site-worker.js` `ASSETLINKS` and redeploy, otherwise the app shows a
  browser bar.
- Requirements to know: US$25 one-time fee, ID verification, target API 36 for
  new apps, and for a new **personal** account 12 testers for 14 days before
  production. Upload only the `.aab`, never an `.apk`.
- Privacy policy URL to paste in the console:
  `https://sayad-mohammedia-gd6870.freebuff.site/privacy`
  (Cloudflare-style redirect also serves `/privacy.html`).
- Data safety form: with Supabase off, the app collects nothing. With Supabase
  on, it stores email, saved pins and catches — declare that honestly.

## 6. Free data APIs (no account, no key)

| API | Used in | For |
|---|---|---|
| `api.open-meteo.com` | `src/services/openMeteo.ts` | wind, temperature, rain, pressure, cloud, elevation |
| `marine-api.open-meteo.com` | same | swell height, period, direction, sea temperature, sea level height (tide) |
| Esri World Imagery + labels | `MapView.tsx` | satellite base map and place labels |
| `tiles.openseamap.org` | `MapView.tsx` | seamarks and navigation marks |
| `ows.emodnet-bathymetry.eu` | `MapView.tsx` | depth raster for depth mode |
| `tiles.openwaters.io` | `MapView.tsx` | depth contour lines |
| `wms.gebco.net` | `src/utils/depth.ts` | depth value at a point |

All are used from the browser. No proxy, no server key. If one starts
throttling, cache the response or reduce the zoom range before you shop for a
paid provider.

## 7. Optional AI providers (user-owned keys, off by default)

- Code: `AiSettings` in `src/types.ts`, settings modal strings in `src/i18n.js`,
  and the AI guide in the dark branch (`src/ai/fishingAgent.js`,
  `CopilotDrawer.tsx`).
- Providers offered: Google Gemini (`gemini-2.5-flash` default), any
  OpenAI-compatible endpoint such as OpenRouter, and NVIDIA NIM.
- Design: no backend. The user pastes a key in the app; it is stored in
  `localStorage` and sent from the browser straight to the provider.
- Nothing is configured for the live app, and the light app has no AI button.
- If you ever add a server-side key instead, keep it in the site's environment,
  never in the bundle.

## 8. What is missing for a full handover

1. Play Console account + fee + ID check (user only).
2. Play App Signing SHA-256, available after the first upload.
3. `VITE_SUPABASE_*` build values, if the user wants accounts live.
4. First admin row in `public.admins`.
5. A Play-compliant screenshot set at 1080×1920 from the light app.
6. Decision on a custom domain (changes the bundle and the assetlinks file).
7. A decision on `port/popup-on-main`: keep as the dark/AI variant, or delete.

## 9. Where the credentials are in this bundle

| File | Holds | Keep out of git |
|---|---|---|
| `android-keys/sayad-upload.jks` | Android upload key | yes |
| `android-keys/keystore.properties` | key passwords | yes |
| `app-release.aab` | the signed bundle | optional, it is a build output |
| `history.bundle` | full git history | no (public code) |

Everything else in the bundle is source, docs, images or text and can be
committed safely. A `.env` file, if you make one, holds the Supabase URL and
anon key. Do not commit it.
