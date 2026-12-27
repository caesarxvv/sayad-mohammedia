# Masyad (`sayad-mohammedia`) — Handoff for New Chat

**Live Production URL:** https://masyad.site  
**GitHub Repo:** https://github.com/caesarxvv/sayad-mohammedia (`main` branch)  
**Stack:** Vite + React + TypeScript, MapLibre GL, Supabase, Open-Meteo API, Service Worker  
**Languages:** English, French, Arabic (full RTL; **never** add `letter-spacing` to Arabic text)  
**Brand / Theme:** Light UI (`#eef1f7` / teal-mint palette). Do **not** deploy any dark variant over production.

---

## Recent Changes (Current State)

1. **Species Micro-Habitat / Weather Accuracy & Bathymetry (`a7e272b`)**
   - `src/utils/spotScorer.js`: Added micro-habitat substrate matching (`FLAT_ROCK`/`REEF`/`BREAKWATER` vs `SAND`/`ESTUARY_MOUTH`), 3h pressure trend & post-rain turbidity predator boost in `scoreSpeciesForSpot`. Expanded `species_match` from top 5 to top 6 species.
   - `src/components/MapView.tsx`: Boosted `seascape-shading` `color-relief-opacity` in `depth` mode (`z >= 12 ? 0.45 : 0.62`) for clearer seabed/bathymetry detail.
   - `tests/modules.test.mjs`: Updated `species_match` length assertion to `<= 6`. All 16 tests pass.

2. **HUD Deduplication, Tides Scroll Fix & Morocco Flow Animations (`5a8fe2a`)**
   - `src/components/TopBar.tsx`: Removed duplicate **Spots** (hamburger), **Fish**, **Tide**, and **Account** buttons (all primary navigation lives in `src/components/AppNav.tsx`). Moved the compact `Live · HH:MM` refresh pill inline inside `TopBar`.
   - `src/i18n.js`: Added missing `detail.notesPlaceholder` translation key in EN, FR, and AR.
   - `src/app-shell.css`: Fixed Tides page scrolling by changing `.app-shell-tides` to `position: fixed; inset: 0; overflow-y: auto; -webkit-overflow-scrolling: touch; touch-action: pan-y`.
   - `src/services/openMeteo.ts`: Expanded `FLOW_GRID_LATS` / `FLOW_GRID_LONS` to cover all of Morocco (`20.5°–36.5°N`, `-18°–-1°W`, 9×10 = 90 cells: Lagouira/Dakhla → Tangier → Strait of Gibraltar → Saidia).
   - `src/particles/FlowParticleLayer.ts`: Added smooth temporal interpolation between hours, replaced per-particle `map.project()` calls with fast affine viewport projection (~60fps), dynamic speed-weighted stroke width, softer trails, and `prefers-reduced-motion` support.

3. **Spots Tab Behavior (Latest)**
   - Removed both the old overlapping `SpotList` drawer **and** the temporary standalone `/spots` page (`app-shell-spots`).
   - Tapping **Spots** in `AppNav` (or visiting `/spots`) now stays on the **map** and opens the exact same spot popup menu (`aside.detail-panel` / `SpotDetail`) that appears when clicking a spot pin on the map (auto-selecting the top-ranked spot if none is selected).

---

## Key Files
- `src/App.tsx` — Routing, map state, `handleNavTab`, `aside.detail-panel` (`SpotDetail` popup menu)
- `src/components/TopBar.tsx` — Clean top HUD (brand, ticker, layer switcher, language toggle, inline live pill)
- `src/components/AppNav.tsx` — Primary bottom/side nav (`Map | Spots | Tides | Fish | Account`)
- `src/components/SpotDetail.tsx` — Spot popup sheet / detail UI
- `src/components/MareesPecheView.tsx` — Tides, solunar, barometer, and swell hub
- `src/components/MapView.tsx` — MapLibre map + HD seabed bathymetry shading + particle overlay host
- `src/particles/FlowParticleLayer.ts` — Smooth wind & swell canvas streamlines
- `src/services/openMeteo.ts` — Open-Meteo weather/marine forecasts & all-Morocco flow grid
- `src/utils/spotScorer.js` — Bite/safety scoring + top-6 species ranking
- `src/app-shell.css` — App shell layout, Tides scroll container, TopBar live pill, mobile rules

---

## Security & Deployment Rules
- Never commit or print: `android/keystore.properties`, `android/*.jks`, `.env`, tokens, or passwords.
- Confirm the build is the light app before deploying.
- Verify with: `npm run build && npm test` (16/16 tests pass).
- Production deploy command uses Vercel CLI (`npx vercel --prod --yes` with the project's Vercel token env var).

---

## Suggested Next Steps for New Chat
1. **Verify visually on mobile & desktop** (`https://masyad.site`): check the Spot popup menu opening from the **Spots** tab, Tides page vertical scroll, and all-Morocco wind/swell particle animations.
2. **Tides page polish (`src/components/MareesPecheView.tsx`)**: further refine visual hierarchy, tide chart interactivity, and station switching across Morocco.
3. **Google Play submission** (when owner is ready): create Play Console account ($25), ID check, 12-tester / 14-day test, upload `app-release.aab` (`ma.sayad.mohammedia`, targetSdk 36), retake 1080×1920 screenshots from the live light app, and add Play App Signing SHA-256 to `ASSETLINKS`.
4. **Optional cleanup**: `src/components/SpotList.tsx` is no longer rendered by `App.tsx` and can be removed if confirmed unnecessary.
