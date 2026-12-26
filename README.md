# Sayad Mohammedia · صياد المحمدية

A free, installable web app (PWA) for shore, rock, jetty and surf fishermen on the Moroccan Atlantic coast. It shows a satellite map of Morocco with 21 coastal cities and 34 fishing spots, live wind and swell flow particles, a depth mode, a 72-hour forecast timeline, separate sea-safety and fish-activity scores, a fish guide and a catch log. The interface is in English, French and Moroccan Arabic (RTL).

Free data only: Esri World Imagery via MapLibre GL JS, keyless Open-Meteo weather and marine APIs, OpenSeaMap seamarks, EMODnet bathymetry, OpenWaters contours and GEBCO depth values.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (port 3000). Production build and preview:

```bash
npm run build
npm run preview
```

Tests: `npm test`.

## Environment

Create `.env` with the Supabase project values (optional for local use):

```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-key>
```

Without these values the app still works. Pins, catches and settings stay in the browser.

## Accounts, sync and admin

- Users can sign in with an email sign-in link (Supabase Auth). Signed-in users sync their saved pins and catch log across devices.
- Row Level Security is on for every table. Users can only read and change their own pins and catches. Public data (spots, fish species, rules text) is read-only for users.
- Admin panel: open `/?admin`, sign in, and your account must be listed in `public.admins`. Add the first admin in the Supabase SQL editor:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'you@example.com'
on conflict (user_id) do nothing;
```

- The admin panel edits spots (names, safety limits, scoring values, species list, text in 3 languages), fish species (names, seasons, tide, swell, water temperature, baits, rigs), rules text, catches and saved pins. It also has a dashboard, CSV export and admin management. Edit a row by clicking it; a side panel opens with Save and Delete. `Sync built-in spots` and `Sync all 60 built-in species` copy the code data into the database.
- Admin-only database functions: `admin_list()`, `admin_add(email)`, `admin_remove(user_id)`. Every function checks `public.is_admin()`.
- Apply the full schema with [supabase-schema.sql](supabase-schema.sql) (safe to run again).
- Email sign-in uses the Supabase built-in email service. Its default limit is 2 emails per hour. Connect a custom SMTP provider in Supabase before a public launch.
- Supabase Auth settings: Site URL is the production URL. Redirect URLs include production, preview and `http://localhost:3000/**`.

## What it does

- Map of the Moroccan coast. At country zoom, cities show as pins with ranks. Tap a city to zoom into its spots. Spot pins show the bite score and pulse red when a safety limit is exceeded.
- Flow layers: wind flow, swell flow, depth, off. Depth mode adds EMODnet bathymetry, OpenWaters contours and a depth-band legend. Depth band colours: shallow &lt; 8 m, medium 8–20 m, deep &gt; 20 m, unknown grey.
- Tap the sea or coast to drop a custom pin, get live conditions for that point, name it and save it.
- Timeline: now to +72 h with wind, swell, sea temperature and cloud shading. Tide state is derived from sea level height. You can import a tide table.
- Two separate scores per spot: sea safety (hard cap: hazardous when swell, period, wind or access limits are exceeded) and fish activity. They are never merged.
- Spot popup: one clear verdict (go / caution / no-go), separate bite and safety scores, and five tabs: Now (best 24 h window, live conditions, 72 h charts, "Why this score?"), Fish, Safety, Catch log, Details.
- Fish ranking per spot: habitat and season model (month, dawn/dusk, tide, swell window, water temperature) plus anonymous catch totals from the community. When real catches exist for a spot and species, they move the score slowly (Beta-Binomial shrinkage) and show a "N caught here" tag.
- Fish guide: 60 Moroccan coastal species with seasons, rigs, baits and rules (`tide-tackle.html`).
- Share a spot: the selected spot is kept in the link (`?spot=<id>`), so WhatsApp links open the same spot.
- First-run screen: choose language and city, and install the app.
- Offline: the last forecast is cached, and a service worker caches the app shell. A banner tells you when you are offline and when a new version is ready.
- Legal pages: `/privacy`, `/terms`, `/safety` (safety warning and data credits).

## Data sources

- Weather and marine forecast: Open-Meteo (`timezone=Africa/Casablanca`, 72 hours).
- Map: Esri World Imagery and labels, OpenSeaMap seamarks, EMODnet bathymetry, OpenWaters contours.
- Water depth: GEBCO.
- Fish database: `docs/Moroccan_Coastal_Fishing_Database.md` (60 species). Admin edits in `fish_species` override it in the app.
- Community catch stats: `spot_species_stats()` returns pooled counts only, never raw catches or user ids.
- Score weights: the bite score puts most weight on light (26%) and sea temperature (30%), then tide (20%), rain/turbidity (16%) and pressure trend (8%). Moon phase is a small species factor (3%).
- Accounts and sync: Supabase (optional).

### Next data upgrades (researched, not built yet)
- Copernicus Marine IBI wave product (about 3 km, hourly, free) as a nearshore physics feed, cached in Supabase.
- Tide harmonics (Neaps / TICON-4) or WorldTides for official tide extremes. Validate against SHOM Mohammedia tables.
- Log blank trips and effort hours so the community signal can become a true catch-per-hour model.
- Species priors from FishBase spawning seasons and SeaAroundUs Morocco EEZ catch share. GBIF and OBIS have too few local shore records to use directly.

## Safety

Check the sea yourself before you go out. A forecast is not a guarantee. Watch the waves, keep an escape route clear, and never fish rocky spots in dangerous conditions. Depth colours and contours are not for navigation.

## Live app and Android build

- Live app: https://sayad-mohammedia-gd6870.freebuff.site
- Android bundle (for Google Play): `android/` builds a Trusted Web Activity shell.
  Install JDK 17 and the Android SDK, then run `cd android && ./gradlew bundleRelease`.
  The signing key is not in the repo. Read `PLAYSTORE.md` before you build.
- Store text and images: `store/`
- Policy pages: `/privacy`, `/terms`, `/safety`
