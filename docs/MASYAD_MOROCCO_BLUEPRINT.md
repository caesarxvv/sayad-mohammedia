# Masyad — Morocco-wide fishing intelligence blueprint

## Product promise

Help an angler decide where to fish, when to go, what species to target, and what is known about access and hazards — without pretending uncertain forecasts or unverified community reports are facts.

Masyad should combine the map quality and waypoint workflow of Navionics with the fishing-specific forecasts, catch history and local knowledge of FishAngler, while building a trustworthy Moroccan coastal dataset.

## Product pillars

### 1. Marine map and coastal structure

- Satellite basemap with a clean nautical overlay.
- Bathymetry and relief layers with explicit source, resolution, date and licensing metadata.
- Shoreline type, reefs, rocky ledges, beaches, estuaries, ports, jetties and known access points.
- Saved private waypoints, tracks, distance measurement and GPX import/export.
- Offline trip packs for selected regions, only where map-provider terms permit local caching.
- A persistent warning that Masyad is a fishing-planning aid, not a navigation chart or replacement for official notices.

### 2. Fishing spot intelligence

Every spot should be a structured record, not just a name and coordinate:

- Stable ID, display names (Arabic/Darija/French/English), coordinates and coastal region.
- Shore type, bottom/structure notes, exposure, likely fishing style and access notes.
- Target species with evidence and seasonality.
- Known hazards, access restrictions and seasonal closures where confirmed.
- Data source, contributor, verification state, confidence and last-reviewed date.
- User reports and catches linked to the spot without making exact private locations public.

Never infer that a spot is fishable, publicly accessible or productive solely from a satellite image.

### 3. Marine conditions and forecast confidence

Keep separate values for:

- Wind speed, direction and gusts.
- Significant wave height, swell height, swell period and direction.
- Currents and sea-surface temperature where available.
- Modelled sea-level trend/tide estimate, clearly labelled as model output.
- Forecast issue time, provider, valid time and stale/offline state.

For each location and hour, calculate a confidence indicator based on missing fields, forecast age, model coverage and distance from the requested point. Missing data must remain UNKNOWN, never be converted to calm conditions.

### 4. Fishing intelligence engine

Do not collapse everything into one opaque score. Show separate components:

1. **Conditions fit** — how well wind, waves, swell, current, time and modelled tide match the selected fishing style.
2. **Species fit** — whether the species is documented for that habitat/region and whether season and conditions are plausible.
3. **Recent catch evidence** — recent catch reports with time decay and verification weighting.
4. **Access and hazard status** — public access confidence, local hazards and closures.
5. **Data confidence** — how complete and current the underlying data is.

A final recommendation can summarise these components, but safety warnings must override a high fishing score. Community catches are evidence, not a guarantee.

### 5. Catch journal and private history

A catch entry should support:

- Photo, species (with optional AI suggestion and confidence), date/time and approximate/exact location.
- Length, weight and optional release/retention status.
- Bait, lure, rig, fishing style and notes.
- Automatically attached forecast conditions and tide estimate.
- Private-by-default storage, with explicit choices to share an approximate or exact location.

From this history, Masyad can show personal bests, seasonal patterns, effective baits and personal spot history.

### 6. Local community reports

- Short reports: sea state, access status, bait used, target species and whether fish were caught.
- Contributor reputation based on useful, consistent reports — not raw popularity.
- Moderation, duplicate detection, spam reporting and source history.
- Exact catch coordinates private by default; public heatmaps should be spatially blurred and delayed.
- Separate official notices from angler observations.

### 7. Trip planning and offline preparation

- Compare several spots over the next 72 hours and later forecast windows where data supports them.
- Save a trip with target species, chosen spot, preferred time, gear checklist and notes.
- Export/import GPX waypoints and tracks.
- Download selected spot data, fish guides, last forecast and permitted map tiles before leaving coverage.
- Show a visible timestamp on every cached value; never display stale data as live.

## National coastal rollout

Roll out coverage region by region rather than drawing thousands of unverified pins at once.

1. **Mohammedia pilot:** complete the existing eight mapped spots, verify access/terrain notes and compare forecast behaviour against local observations.
2. **Central Atlantic:** Casablanca, Bouznika, Rabat/Temara, Mehdia/Kenitra, El Jadida and Safi — only add individual locations after source review.
3. **Northern Atlantic and Strait:** Larache, Asilah, Tangier and nearby coast.
4. **Southern Atlantic:** Essaouira, Agadir, Tiznit, Sidi Ifni, Tan-Tan, Laayoune and Dakhla.
5. **Mediterranean:** M'diq, Tetouan coast, Al Hoceima, Nador and Saidia.

The list above is a coverage plan, not a claim that each named location is already mapped, accessible or verified for fishing.

## Data verification workflow

For each proposed fishing spot:

1. Identify the coordinate and feature from a traceable source.
2. Confirm it is a plausible shore-fishing location rather than a navigation-only point or private/closed access.
3. Cross-check terrain and shoreline against independent mapping sources.
4. Gather local fishing evidence for species and techniques; do not extrapolate from a distant coast.
5. Record hazards and access limitations with a source and review date.
6. Mark it as proposed, community-reported, reviewed or verified — with a confidence score.
7. Re-review records after user corrections, access changes or official notices.

A location without adequate evidence can still appear as a user-created private waypoint, but not as a recommended public fishing spot.

## Recommended implementation order

### Foundation (in progress)
- Correct missing-data handling and swell-vs-wave scoring.
- Automated tests and build checks.
- Isolated Masyad settings/backend configuration.
- PWA shell reliability, GPS map control, GPX waypoint export and transparent regional coverage labels.

### Next
- A regional spot data model with provenance and verification states.
- GPX import and waypoint editing.
- Forecast confidence and per-field freshness indicators.
- A local-only catch journal before any public social features.
- Field validation with anglers around Mohammedia.

### Later
- Regional community reports and moderation.
- Licensed offline chart packs and more detailed bathymetry.
- Native Android/iOS packaging and native camera/location/share integrations.
- Expand region by region as evidence is reviewed.

## Launch gates

Do not advertise Masyad as a national spot database until multiple regions have real verified spot records. Do not advertise offline charts until tile licensing and offline behaviour are tested. Do not describe a conditions score as catch probability or a SAFE label as a guarantee of personal safety.
