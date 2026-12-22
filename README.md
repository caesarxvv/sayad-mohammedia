# Masyad — Morocco Fishing Guide

Masyad is a mobile-first fishing-spot discovery and planning app. The current verified built-in spot catalogue focuses on shore, rock, jetty and surf fishing along the Mohammedia coast (Ain Harrouda to El Mansouria). The architecture is being improved toward broader Moroccan coastal coverage; unverified locations must not be presented as established fishing spots.

## Current capabilities

- Satellite map powered by MapLibre GL JS with Esri World Imagery, GPS locate-me and browsing across the Moroccan coastline.
- Eight built-in Mohammedia fishing zones with coordinates, terrain type, conditions preferences and species affinities. Ranked spots and wind/swell flow coverage are currently Mohammedia-only.
- Tap-to-inspect custom map pins with weather and marine forecasts for those coordinates. Outside the Mohammedia knowledge area, forecasts are available but local species affinities are deliberately not inferred.
- Wind and swell flow visualisations.
- Approximate GEBCO global bathymetry overlay. This is not a navigation chart and is not detailed enough to identify every fishing structure.
- Approximately 73-hour hourly forecast timeline.
- Open-Meteo weather and marine data: wind, gusts, pressure, waves, swell, sea temperature, sea-level height and currents.
- Heuristic spot and species suitability scores, with SAFE / CAUTION / DANGEROUS / UNKNOWN safety states.
- A generated 60-species Moroccan coastal fish reference with local names, habitat, seasons, baits, lures and rigs.
- AI fishing guide with app tools for spot reports, spot scans, species guides, map control and forecast-time selection.
- English, French and Moroccan Arabic/Darija interface.
- Local saved pins, GPX export for saved waypoints, and cached forecast data; app-shell PWA support.

## Important trust and safety rules

- UNKNOWN means one or more required live wave, swell or wind measurements are missing. It is not SAFE and it is excluded from the ranked recommendations.
- The score is a heuristic for conditions fit, not a probability of catching fish, a navigation system or a safety guarantee.
- Safety thresholds are screening rules and have not yet been validated as a substitute for local maritime advice. Always assess the actual sea state and access conditions.
- The GEBCO overlay is a coarse global bathymetry model, not a detailed nautical chart.
- Tide phase/extrema are estimated from modelled sea-level values; they are not a verified local tide-gauge observation.
- The built-in ranked catalogue currently covers Mohammedia, not the entire Moroccan coastline. Custom pins can request conditions at other coordinates, but that does not mean the app has verified local fishing knowledge there.

## Run locally

    npm install
    npm run dev

Open the URL Vite prints (port 3000). To make a production build:

    npm run build
    npm run preview

The development and build hooks generate the structured fish database from the source Markdown parts before Vite starts.

## Tests and quality checks

    npm test
    npm run build

GitHub Actions runs the regression tests and production build on pushes and pull requests to the masyad branch.

## Optional AI provider keys

The app can run without an AI key using the local fishing guide and deterministic forecast tools. For open-ended AI chat, users can enter their own Gemini, OpenRouter or NVIDIA NIM key in the app settings. Keys are stored in the browser's local storage.

**Never put a shared/private provider key in a VITE_* environment variable or frontend source.** Vite exposes those values to browser bundles. A production shared-key service must use a secured server-side proxy with authentication, quotas and abuse protection.

## Data sources

- Marine and weather forecasts: Open-Meteo forecast and marine APIs, with timezone=Africa/Casablanca.
- Satellite basemap: Esri World Imagery.
- Seamark overlay: OpenSeaMap.
- Approximate bathymetry: GEBCO global grid service.
- AI: optional user-supplied provider keys (Gemini, OpenRouter or NVIDIA NIM).
- Fishing knowledge: source Markdown parts under docs/db_part*.md, parsed and generated into src/data/fishDatabase.js during development/build.
- Optional Masyad-only persistence: set VITE_MASYAD_SUPABASE_URL and VITE_MASYAD_SUPABASE_ANON_KEY. Masyad deliberately does not inherit the original Sayad Supabase environment. Production deployment must have correctly configured Row Level Security (RLS); database policies have not been audited in this repository.

## Planned product direction

1. Reliability, source freshness, data-quality states and automated safety/scoring tests.
2. Better marine map layers, GPS, saved waypoints and trip planning.
3. Private catch journal and local fishing reports.
4. Verified regional fishing knowledge and broader Moroccan coast coverage.
5. Offline-first trip packs, then native Android/iOS packaging with Capacitor.

Do not add invented spot coordinates, access claims, regulations or species presence. New regional data should carry a source, verification status and last-reviewed date. See docs/MASYAD_MOROCCO_BLUEPRINT.md for the national rollout and data-verification plan.
