# Sayad Mohammedia · صياد المحمدية

A mobile-first PWA for shore, rock, jetty and surf fishermen on the Mohammedia coast (Ain Harrouda → El Mansouria, Morocco). It shows a satellite map with animated wind and swell flow particles, live Open-Meteo marine and weather data for 72 hours, tide state derived from sea level, a local fish knowledge base, spot scoring with safety levels, and an AI Copilot that can read live data through tools.

Free data only: Esri World Imagery satellite tiles via MapLibre GL JS (no Google/Mapbox token) and keyless Open-Meteo APIs. The AI key is optional and stays in your browser.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (port 3000). To make a production build:

```bash
npm run build
npm run preview
```

## Optional: AI Copilot API key (free)

The app works without an AI key — the quick-question chips answer from live data with a local data guide. For open questions in Darija, Arabic, French or English, add a free key:

1. Go to [Google AI Studio](https://aistudio.google.com/apikey) and create a free Gemini API key.
2. In the app: tap **API key settings** (top bar, key icon), choose **Google Gemini**, paste the key, and save. The default model is `gemini-2.5-flash`.
3. Or choose **OpenRouter** in the same modal, paste an OpenRouter key, and keep the default model `openai/gpt-4o-mini` (base URL `https://openrouter.ai/api/v1`).
4. Or choose **NVIDIA NIM** for the Nemotron model (`nvidia/nemotron-3-ultra-550b-a55b`, base URL `https://integrate.api.nvidia.com/v1`). Paste your NVIDIA API key (nvapi-…). This model reads terrain elevation and the fishing database for detailed spot analysis.

The key is saved only in `localStorage` on your device and sent only to the provider you chose. Never commit a key to source code.

## What it does

- Satellite map of lat 33.64–33.76, lon −7.48…−7.28. Toggle **Wind flow / Swell flow / Off**; an animated canvas layer draws particles that follow a 4×4 Open-Meteo vector grid and stay synced when you pan, zoom or resize.
- The 8 pre-loaded Mohammedia spots (Port Jetty, Oued Mellah, Yasmina/Monica, La Siesta & Mannesmann, Les Sablettes, Pont Blondin/Oued N'Fifikh, Ain Harrouda/Paloma, El Mansouria) with exact coordinates, type, best conditions, target species and safety notes.
- Click anywhere on the sea or coast to drop a custom pin. It fetches live weather/swell for that exact coordinate, scores it, shows the top species, and can be named and saved locally.
- Bottom timeline: now → +72 h, with wind, swell, sea temperature and cloud shading. Tide state (Rising/Descendante/البحر طالع vs Falling/البحر نازل) is derived from `sea_level_height_msl`, with the next high and low.
- Deterministic scoring `calculateSpotScore(spot, currentMarine, currentWeather, tideState)` returns 0–100, a green/amber/red tier, safety `SAFE | CAUTION | DANGEROUS` (dangerous above 2.3 m waves, above 1.8 m with swell period over 14 s on rocky/jetty spots, or gusts over 45 km/h), and the top 3 active species with reasons.
- Fish guide with Darija/French/Arabic and scientific names, swell/temperature/wind thresholds, bait and lure setups, rigs, behaviour and feeding windows for Loubine (Dicentrarchus labrax), Sargue, Dorade Royale, Courbine, Marbré, Liche, Calamar and more.
- AI Copilot with 5 real tools — `get_spot_live_report`, `scan_all_mohammedia_spots`, `get_fish_guide`, `control_map`, `set_forecast_hour`. It never guesses sea conditions: it calls the live tools first, flies the map to any spot it recommends, and always answers with Best spot & why / Target fish & tide window / Bait or lure / Safety check.
- Languages: English, French and Moroccan Arabic (Darija in Arabic script) with RTL layout.
- Offline: the last successful Open-Meteo fetch is cached in `localStorage` with its timestamp, and a service worker caches the app shell. Live weather and AI calls always go to the network.

## Data sources

- Weather and marine: Open-Meteo forecast + marine APIs, `timezone=Africa/Casablanca`, current and hourly for 72 hours.
- Map: MapLibre GL JS with Esri World Imagery tiles and an OpenSeaMap seamark overlay.
- AI: Google Gemini (`gemini-2.5-flash`) via `generateContent` function calling, OpenRouter/OpenAI-compatible endpoints, or NVIDIA NIM (`nvidia/nemotron-3-ultra-550b-a55b`).
- Fishing knowledge: `docs/Moroccan_Coastal_Fishing_Database.md` — 60 Moroccan Atlantic species with habitats, hotspots, rigs, baits and seasons (EN + AR).
- Persistence: optional Supabase database (custom spots, catches, chat, fish species reference). Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env`; without them the app keeps working with `localStorage`.

Check the sea yourself before you go out. A forecast is not a guarantee — watch the waves, keep an escape route clear, and never fish rocky spots in dangerous conditions.
