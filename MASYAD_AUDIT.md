# Masyad — initial product and code audit

**Audit date:** 2026-12-22  
**Source snapshot:** `main` at the time the `masyad` branch was created  
**Scope:** static repository review; no production files changed and no end-to-end device or database test performed.

## 1. What the product is

Sayad Mohammedia is a mobile-first, location-specific shore-fishing assistant for the Moroccan Atlantic coast between Ain Harrouda and El Mansouria. The proposed Masyad direction is to retain this local fishing focus while improving reliability, usability, data quality and eventually native mobile capabilities.

It is not currently a full fishing social network or a complete catch-journal app.

## 2. Current architecture

- **Frontend:** React 18 + TypeScript, built and served with Vite 5.
- **Map:** MapLibre GL JS; Esri satellite imagery, OpenSeaMap seamark overlay and a GEBCO depth layer.
- **Marine/weather data:** Open-Meteo forecast and marine APIs, requested in Africa/Casablanca time. The app fetches wind, gusts, pressure, cloud, precipitation, waves, swell, sea temperature, sea-level height and current data.
- **Local data:** eight hard-coded Mohammedia-area fishing zones and a generated 60-species Moroccan shore-fishing reference.
- **Scoring:** deterministic JavaScript rules rank spot conditions and target species, with SAFE / CAUTION / DANGEROUS labels.
- **AI:** optional Gemini or OpenAI-compatible provider (OpenRouter / NVIDIA NIM) using tool calls into the app. A local no-key guide also exists.
- **Persistence:** localStorage for settings, saved pins and the last forecast. Optional Supabase client for custom spots and fish reference upserts.
- **Languages:** English, French and Moroccan Darija/Arabic script, including RTL handling.
- **PWA:** web manifest and a service worker are present.

## 3. Main user-facing functionality found in source

1. Satellite map centred on Mohammedia, with eight preloaded shore-fishing areas.
2. Wind-flow and swell-flow particle overlays, plus a depth-layer toggle.
3. Tap the map to inspect a custom coordinate; fetch conditions and score that location.
4. Save and delete named custom fishing pins.
5. View a rolling approximately 73-hour forecast timeline.
6. View wind, swell, wave period, sea temperature, pressure and modelled sea-level/tide information.
7. Rank predefined spots using a 0–100 conditions score and show safety flags.
8. Show up to three target species with local names and suggested bait/lures/rigs.
9. Browse the fish encyclopedia.
10. Ask the Copilot for a live spot report, a scan of the eight zones, fish guidance, or map/timeline changes.
11. Switch between English, French and Darija/Arabic.

## 4. High-priority defects and risks

### P0 — Fix before relying on the app

- **Missing PWA PNG icons:** the manifest and service worker both reference `/icon-192.png` and `/icon-512.png`, but those files are absent from the repository tree. The service worker uses `cache.addAll(CORE)`; one missing resource rejects the install promise, so the service worker may fail to install and the intended app-shell cache may never activate. Generate the required icons or remove the references consistently.
- **Safety can silently treat missing marine data as calm:** data arrays are converted with zero fallbacks, and the safety evaluator can return SAFE when wave/gust values are zero. Missing/null marine data must be represented as unknown, not as zero. Add explicit data-validity checks and an UNKNOWN / DATA UNAVAILABLE state; never recommend a spot as safe without valid inputs.
- **Scoring compares total wave height to fields named ideal swell:** both the spot score and species score use `waveHeight` while the knowledge fields are `idealSwell`. Use `swellWaveHeight` for swell suitability (or rename/recalibrate the ranges if total wave height is intended), and keep total wave height as a separate safety input.
- **Fresh-clone development command is likely broken:** `src/data/fishSpecies.js` imports generated `src/data/fishDatabase.js`; that generated file is gitignored and absent from the repository tree. It is created by the `prebuild` script, but the README's `npm run dev` path does not generate it. Add a `predev` generation hook or commit a safe generated artifact.

### P1 — Fix before public launch

- **Offline claim is too broad:** forecast JSON is cached in localStorage, but live forecasts and AI still require network, map tiles are external, and there is no offline map download flow. After fixing the service worker, define precisely what works offline and offer a pre-download workflow for selected map tiles/spot data if licensing and provider terms allow it.
- **No implemented catch journal found:** the README mentions catches/chat among possible Supabase persistence, but the inspected UI and app logic expose saved custom spots and fish reference upserts—not a catch-entry workflow. Add a proper catch log if it is part of the product promise.
- **AI database prompt imports a nearly empty file:** `src/ai/fishingAgent.js` imports `docs/Moroccan_Coastal_Fishing_Database.md?raw`, which is only an 11-byte placeholder in this repository. The real database is split across `docs/db_part1.md`, `db_part2.md`, and `db_part3.md`. The AI prompt excerpt is therefore effectively empty; build its context from the actual split files or the generated structured species database.
- **Forecast and tide labels need uncertainty:** tide phase/extrema are inferred from hourly model sea-level values, not read from a named local tide-gauge station. Label them as model estimates and validate against authoritative local tide information before presenting precise times as authoritative.
- **Supabase security is unverified:** the frontend uses a public anon key and performs client-side reads/upserts/deletes. This is acceptable only with correctly configured Row Level Security and narrow table policies. The repository does not contain the live Supabase policy configuration, so database security cannot be certified from this review.
- **A `VITE_NVIDIA_API_KEY` value is not secret:** Vite exposes `VITE_*` values to browser bundles. Do not place a private/shared provider key there. Keep user-provided keys on-device only if that is the intended BYO-key model, or proxy requests through a secured backend with quotas.
- **No test/lint scripts or lockfile were visible in the repository root:** add repeatable tests for scoring/safety, data parsing, tide estimation, and app startup; commit the package-manager lockfile.

## 5. Established-app comparison

| App | Strengths worth learning from | Masyad opportunity |
|---|---|---|
| Fishbrain | Crowd-sourced catch map, species/time filters, catch journal, bait/gear/condition history, privacy choices for exact catch locations | Build a genuinely local Mohammedia catch community, but make catch coordinates private by default and sharing opt-in |
| FishAngler | All-in-one map, forecast, catch log and angler community; newer AI guidance | Keep Masyad simpler and more locally accurate rather than copying a broad global social feed |
| Fishing Points | Tides, weather, nautical maps, saved spots/catches/routes, regulations and offline-oriented workflows | Add a clear trip planner, reliable tide view, saved trips and offline preparation |
| Navionics Boating | High-quality nautical charts, downloadable charts, waypoints, routes and offline access | Treat navigation/depth data as a separate, carefully sourced layer; never imply a coarse bathymetric layer is safe for navigation |

## 6. Recommended Masyad roadmap

### Phase 1 — Reliability and trust
1. Fix generated database startup and missing PWA icons.
2. Make all data fields validity-aware; show last update and source for each forecast.
3. Correct swell-vs-wave scoring and write automated safety/scoring tests.
4. Recalibrate safety thresholds with local maritime expertise; make UNKNOWN distinct from SAFE.
5. Correct the AI database context and prevent AI from overriding deterministic safety states.
6. Audit Supabase RLS, remove any build-time shared secrets, add error reporting and a privacy notice.

### Phase 2 — Make it useful on the coast
1. Add GPS locate-me with permission handling and a clear accuracy indicator.
2. Add a catch journal: photo, species, length/weight, bait/lure, time, conditions and optional spot.
3. Add privacy controls: private by default, approximate location sharing, or exact location sharing.
4. Add search and filters for species, terrain, access type and target fishing style.
5. Add trip planning: choose a spot and time, compare conditions, save a plan and share it.
6. Add local regulations/closed-season notices only after verification against current official Moroccan sources.

### Phase 3 — Native and offline
1. Package the existing React app with Capacitor rather than rebuilding it from scratch.
2. Add native GPS, share sheet, camera/photo upload and push notifications only where they add clear value.
3. Support pre-downloaded spot data, forecasts and permitted map assets; show when cached information is stale.
4. Test on real low- and mid-range Android devices and iPhones, including weak signal, low battery and background/resume behaviour.

## 7. Important validation limits

This is a source-code review, not a full QA pass. It does not verify live Open-Meteo accuracy at each named spot, map-provider licensing/availability, real Supabase RLS policies, actual fishing access rights, current Moroccan regulations, or performance on physical devices. The existing score is a heuristic suitability indicator—not a measured probability of catching fish.

## 8. Reference apps and documentation

- Fishbrain map: https://support.fishbrain.com/hc/en-us/articles/22539020213788-The-Fishbrain-map-what-it-is-and-how-to-use-it
- Fishbrain logbook and catch privacy: https://fishbrain.com/features/logbook
- Fishing Points feature overview: https://support.fishingpoints.app/hc/en-us/articles/26646581779090-What-is-Fishing-Points
- Fishing Points offline behaviour: https://support.fishingpoints.app/hc/en-us/articles/26704186405394-Can-I-use-the-app-offline
- Navionics offline features: https://support.garmin.com/en-US/navionics/faq/0R0SeVAcWW8mwCVovSxG7A/
- Navionics app features: https://support.garmin.com/en-US/?faq=E4Seu3gusY9iS3YktWkfyA


---

## 9. First Masyad engineering pass (2026-12-22)

Changes committed to the masyad branch only:

- Repaired the PWA shell cache list by removing references to absent PNG icons; added the existing SVG icon and app shell to the precache.
- Scoped service-worker caching to same-origin app assets so third-party weather, AI and map tile responses are not indiscriminately cached. Added cache-version cleanup.
- Added predev and pretest generation hooks so a fresh checkout generates the ignored fish database before Vite or tests run.
- Changed missing required wave, swell and wind values from zero fallbacks to explicit non-finite values.
- Added an UNKNOWN safety state. Unknown data is not labelled SAFE, does not receive a numeric fishing score, and is excluded from the ranked recommendations and AI scan leaderboard.
- Updated detail panels, spot rows, map markers and sparkline charts to display unavailable values instead of fake zeroes.
- Corrected species and spot suitability to compare ideal-swell ranges with swell-wave height rather than total wave height. Total wave height remains part of the safety screening.
- Replaced the AI's import of the 11-byte placeholder Markdown file with compact context generated from the structured 60-species database.
- Removed the build-time VITE_NVIDIA_API_KEY fallback from the frontend. Provider keys must be user supplied or handled by a secured backend; VITE variables are public in browser bundles.
- Rebranded app metadata and local browser storage to Masyad.
- Renamed the tide display as modelled tide and qualified the GEBCO layer as approximate and unsuitable for navigation.
- Added regression tests for unknown data, high-wave danger and swell-vs-total-wave scoring, plus a GitHub Actions test/build workflow.
- Rewrote README to document current Mohammedia coverage and limitations honestly.

### Validation status

The GitHub Actions workflow was created and triggered. At the time of this audit update, its latest run was still queued/in progress; build and test success must not be claimed until the run completes. No live Supabase RLS, provider licensing, device, GPS, app-store or on-water validation has been performed.


## 10. Follow-on Masyad improvements

- Added a MapLibre GPS locate-me control and expanded map browsing bounds to cover Morocco's Atlantic and Mediterranean coast, including the southern Atlantic.
- Kept the verified ranked spot catalogue and animated flow-grid coverage explicitly limited to Mohammedia. The flow particle layer now clears when the viewport does not intersect its data grid.
- Limited automatic Mohammedia species-affinity assignment to custom pins within 20 km of an existing mapped spot. More distant custom coordinates can still request marine conditions, but are not given unsupported local species matches.
- Added GPX export for saved waypoints so anglers can move their saved points into compatible charting/navigation tools.
- Isolated the Masyad Supabase client behind VITE_MASYAD_SUPABASE_URL and VITE_MASYAD_SUPABASE_ANON_KEY. It no longer inherits the original Sayad project's backend environment by default.
- Added OpenSeaMap attribution, clarified GEBCO's coarse/global nature, and made the score and clear-screen labels explicit that no warning flags are not a guarantee of safety.
- Preserved missing wind/wave direction values and stopped interpreting missing direction as North.
- Added a national product/data blueprint at docs/MASYAD_MOROCCO_BLUEPRINT.md, including regional rollout, data provenance, verification workflow, private catch logs and separate conditions/species/catch-confidence scores.

### CI validation update

GitHub Actions run 50957626408 completed successfully on code commit 0b5678daf0a4259fdb6cc6a11a68692444b5a4c4, including npm test and npm run build. This commit includes the GPS, GPX, missing-data, safety, map-browsing and direction-handling changes. The only later changes on the branch were documentation files and this audit update.

### Remaining blockers before broader rollout

- The live Supabase RLS policies remain unverified. Masyad is isolated from the original backend unless its Masyad-specific environment variables are deliberately configured.
- No national fishing-spot dataset has been added yet. Broader map browsing and GPS are not equivalent to verified regional fishing recommendations.
- GPX export is implemented; GPX import is still planned.
- Offline map tile downloads are not implemented and must wait for provider/licensing review.
- Real device GPS, weak-network behaviour, battery use, map-layer accuracy and on-water safety thresholds still need field validation.
