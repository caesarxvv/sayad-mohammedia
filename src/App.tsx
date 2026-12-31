import { lazy, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import type { MapHandle } from './components/MapView';
import TopBar from './components/TopBar';
import Timeline from './components/Timeline';
import InstallWidget from './components/InstallWidget';
import LegalPage, { legalPageFromPath } from './components/LegalPage';
import AppNav, { type NavTab } from './components/AppNav';
import MapSearch from './components/MapSearch';
import { checkIsAdmin } from './services/auth';
import type { User } from '@supabase/supabase-js';

const MapView = lazy(() => import('./components/MapView'));
const SpotDetail = lazy(() => import('./components/SpotDetail'));
const DebugPanel = lazy(() => import('./components/DebugPanel'));
const Encyclopedia = lazy(() => import('./components/encyclopedia/Encyclopedia'));
const MareesPecheView = lazy(() => import('./components/MareesPecheView'));
const AdminPanel = lazy(() => import('./components/AdminPanel'));
const AuthModal = lazy(() => import('./components/AuthModal'));
const CommunityView = lazy(() => import('./components/CommunityView'));
import { debugLog, isDebugMode } from './utils/debug';
import { MOHAMMEDIA_SPOTS } from './data/mohammediaSpots';
import { FISH_SPECIES } from './data/fishSpecies';
import { fetchFlowGrid, fetchMarineBundle, fetchSpotsForecast, loadCache, saveCache } from './services/openMeteo';
import { supabase } from './services/supabase';
import {
  fetchCommunityStats,
  fetchRecentCatchCounts,
  flushOfflineCatchQueue,
  loadCommunityCache,
  loadFavoriteSpots,
  toggleFavoriteSpot,
  type CommunityMap,
} from './services/community';
import { mergeFishRows, type FishRow } from './utils/fishOverrides';
import { getConditionsAt } from './utils/conditions';
import { calculateSpotScore } from './utils/spotScorer.js';
import { makeCustomSpot, pinIdFor } from './utils/lookup.js';
import { fetchDepth, bandForDepth } from './utils/depth';
import { scanShorePoint, fallbackShoreFacingDeg } from './utils/shoreScanner';
import type { FishSpotVector } from './particles/FishMovementLayer';
import { spotShort, translate } from './i18n.js';
import type { BottomType, FlowLayerMode, Lang, MarineBundle, SavedPin, ScoredSpot, Spot, SpotForecast } from './types';

const FISH = FISH_SPECIES as any[];
const DEFAULT_BASE_SPOTS = MOHAMMEDIA_SPOTS as Spot[];

function loadJSON<T>(key: string, fallback: T): T { try { const r = localStorage.getItem(key); return r ? JSON.parse(r) as T : fallback; } catch { return fallback; } }
function saveJSON(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ } }
function scoreForecast(forecast: SpotForecast, offset: number, community?: CommunityMap | null): ScoredSpot {
  const conditions = getConditionsAt(forecast, offset);
  const score = calculateSpotScore(forecast.spot, conditions.marine, conditions.weather, conditions.tide, community ?? null);
  return { spot: forecast.spot, forecast, conditions, score: score as any, offset };
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => loadJSON<Lang>('sayad.lang.v2', 'ar'));
  const [bundle, setBundle] = useState<MarineBundle | null>(null);
  const [offset, setOffset] = useState(0);
  const deferredOffset = useDeferredValue(offset);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailExpanded, setDetailExpanded] = useState(false);
  const [layerMode, setLayerMode] = useState<FlowLayerMode>('wind');
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState('');
  const [routePath, setRoutePath] = useState<string>(() => (typeof window !== 'undefined' ? window.location.pathname : '/'));
  const [routeSearch, setRouteSearch] = useState<string>(() => (typeof window !== 'undefined' ? window.location.search : ''));
  const [sheetSnap, setSheetSnap] = useState<'peek' | 'half' | 'full'>('full');
  const [isAdmin, setIsAdmin] = useState(false);
  const pathname = routePath.replace(/\/+$/, '');
  const isAdminRoute = pathname === '/admin' || new URLSearchParams(routeSearch).has('admin');
  const isFishRoute = pathname === '/fish' || pathname.startsWith('/fish/');
  const isTidesRoute = pathname === '/tides';
  const isSpotsRoute = pathname === '/spots';
  const isCommunityRoute = pathname === '/community';
  const fishSpeciesId = pathname.startsWith('/fish/') ? decodeURIComponent(pathname.slice('/fish/'.length)) : null;
  const pathSpotId = pathname.startsWith('/spot/') ? decodeURIComponent(pathname.slice('/spot/'.length)) : null;
  const [savedPins, setSavedPins] = useState<SavedPin[]>(() => loadJSON('sayad.pins.v1', []));
  const [baseSpots, setBaseSpots] = useState<Spot[]>(DEFAULT_BASE_SPOTS);
  const [fishRows, setFishRows] = useState<FishRow[]>([]);
  const [community, setCommunity] = useState<CommunityMap>(() => loadCommunityCache());
  const [recentCatchCounts, setRecentCatchCounts] = useState<Record<string, number>>({});
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadFavoriteSpots());
  const [favOnly, setFavOnly] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsPromptDismissed, setGpsPromptDismissed] = useState<boolean>(() => {
    try { return localStorage.getItem('masyad_gps_prompt_dismissed_v1') === '1'; } catch { return true; }
  });
  const dismissGpsPrompt = useCallback(() => {
    setGpsPromptDismissed(true);
    try { localStorage.setItem('masyad_gps_prompt_dismissed_v1', '1'); } catch { /* ignore */ }
  }, []);
  const fishList = useMemo(() => mergeFishRows(FISH, fishRows), [fishRows]);
  const [depthBySpot, setDepthBySpot] = useState<Record<string, number>>(() => loadJSON('sayad.depthBySpot.v2', {}));
  const [customName, setCustomName] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [pendingPin, setPendingPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [hudTop, setHudTop] = useState(76);
  const [user, setUser] = useState<User | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [installPrompt, setInstallPrompt] = useState<{ prompt?: () => Promise<void> } | null>(null);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [standalone, setStandalone] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true),
  );
  const initialSpotRef = useRef<string | null>(pathSpotId || new URLSearchParams(routeSearch).get('spot'));
  const prevUserRef = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    const syncCommunity = () => {
      void flushOfflineCatchQueue().then(() => fetchRecentCatchCounts(48)).then((counts) => {
        if (alive) setRecentCatchCounts(counts);
      });
    };
    syncCommunity();
    window.addEventListener('online', syncCommunity);
    return () => {
      alive = false;
      window.removeEventListener('online', syncCommunity);
    };
  }, []);

  const handleToggleFavorite = useCallback((spotId: string) => {
    setFavoriteIds(toggleFavoriteSpot(spotId));
  }, []);
  const legalPage = legalPageFromPath();

  const navigate = useCallback((to: string) => {
    const url = new URL(to, window.location.origin);
    const apply = () => {
      window.history.pushState(null, '', url.pathname + url.search + url.hash);
      setRoutePath(url.pathname);
      setRouteSearch(url.search);
    };
    const doc = document as Document & { startViewTransition?: (cb: () => void) => void };
    if (typeof doc.startViewTransition === 'function') {
      try {
        doc.startViewTransition(apply);
      } catch {
        apply();
      }
    } else {
      apply();
    }
  }, []);

  useEffect(() => {
    const onPop = () => {
      setRoutePath(window.location.pathname);
      setRouteSearch(window.location.search);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (!user) { setIsAdmin(false); return; }
    let active = true;
    void checkIsAdmin().then((ok) => { if (active) setIsAdmin(ok); });
    return () => { active = false; };
  }, [user]);
  const mapRef = useRef<MapHandle>(null);
  const topRef = useRef<HTMLElement>(null);
  const extraForecasts = useRef(new Map<string, SpotForecast>());
  const [extraTick, setExtraTick] = useState(0);
  const bundleRef = useRef<MarineBundle | null>(null); bundleRef.current = bundle;
  const selectedRef = useRef(selectedId); selectedRef.current = selectedId;
  const wantSwellRef = useRef(layerMode === 'swell'); wantSwellRef.current = layerMode === 'swell';
  const autoRetryRef = useRef(0);

  const t = useCallback((key: string, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);
  useEffect(() => {
    debugLog('app', 'App started', { lang, baseSpots: DEFAULT_BASE_SPOTS.length, supabase: !!supabase, debugPanel: isDebugMode() });
    const onErr = (e: ErrorEvent) => debugLog('window', 'Uncaught error', e.message, 'error');
    const onRej = (e: PromiseRejectionEvent) => debugLog('window', 'Unhandled rejection', e.reason instanceof Error ? e.reason.message : String(e.reason), 'error');
    const onOffline = () => debugLog('net', 'Browser went offline', undefined, 'warn');
    const onOnline = () => debugLog('net', 'Browser is back online');
    window.addEventListener('error', onErr);
    window.addEventListener('unhandledrejection', onRej);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('error', onErr);
      window.removeEventListener('unhandledrejection', onRej);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.documentElement.lang = lang === 'ar' ? 'ar' : lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; saveJSON('sayad.lang.v2', lang); }, [lang]);
  useEffect(() => { saveJSON('sayad.pins.v1', savedPins); }, [savedPins]);
  useEffect(() => { saveJSON('sayad.depthBySpot.v2', depthBySpot); }, [depthBySpot]);
  // Keep the Supabase session in state.
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => { if (alive) setUser(data.session?.user ?? null); });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => { setUser(session?.user ?? null); });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  // Online/offline state and the install prompt.
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    const onInstall = (e: Event) => { e.preventDefault(); setInstallPrompt(e as unknown as { prompt?: () => Promise<void> }); };
    const onInstalled = () => { setInstallPrompt(null); setStandalone(true); setInstallHelpOpen(false); };
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    window.addEventListener('beforeinstallprompt', onInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
      window.removeEventListener('beforeinstallprompt', onInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  // Saved pins follow the signed-in account. Local pins stay on this device when signed out.
  useEffect(() => {
    const uid = user?.id ?? null;
    if (prevUserRef.current && !uid) {
      // Signing out: remove synced data from this device.
      setSavedPins([]);
      saveJSON('sayad.pins.v1', []);
      try { localStorage.removeItem('sayad.catches.v1'); } catch { /* ignore */ }
    }
    prevUserRef.current = uid;
    if (!supabase || !uid) return;
    let cancelled = false;
    (async () => {
      try {
        // Upload pins created on this device before sign-in.
        const local = loadJSON<SavedPin[]>('sayad.pins.v1', []);
        if (local.length) {
          const rows = local.map((p) => ({ id: p.id, name: p.name, lat: p.lat, lon: p.lon, notes: p.notes ?? null, created_at: p.savedAt, user_id: uid }));
          await supabase.from('custom_spots').upsert(rows, { onConflict: 'user_id,id' });
        }
        const { data, error } = await supabase.from('custom_spots').select('*').eq('user_id', uid).order('created_at', { ascending: true });
        if (cancelled || error || !data) return;
        const pins: SavedPin[] = data.map((r: any) => ({ id: r.id, name: r.name, lat: r.lat, lon: r.lon, savedAt: r.created_at ?? new Date().toISOString(), notes: r.notes ?? undefined }));
        setSavedPins(pins);
        saveJSON('sayad.pins.v1', pins);
      } catch { /* keep localStorage */ }
    })();
    return () => { cancelled = true; };
  }, [user?.id]);
  // Pooled community catch stats give the fish ranking a real-world signal.
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    const pull = () => { void fetchCommunityStats().then((m) => { if (alive && m) setCommunity(m); }); };
    pull();
    const id = window.setInterval(pull, 5 * 60 * 1000);
    return () => { alive = false; window.clearInterval(id); };
  }, []);

  // Admin-edited fish species from Supabase override the built-in database.
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    (async () => {
      try {
        const { data, error } = await supabase.from('fish_species').select('*').order('id');
        if (alive && !error && data) setFishRows(data as FishRow[]);
      } catch { /* keep built-in list */ }
    })();
    return () => { alive = false; };
  }, []);

  // Load base spots from Supabase (editable), fallback to code list
  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase.from('spots').select('*').order('ord', { ascending: true });
        if (cancelled || error || !data) return;
        const mapped: Spot[] = (data as any[]).map((r) => {
          const seed = DEFAULT_BASE_SPOTS.find((s) => s.id === r.id);
          const swellMax = r.max_safe_swell_m ?? seed?.hazard_thresholds?.max_safe_swell_m;
          const periodMax = r.max_safe_period_s ?? seed?.hazard_thresholds?.max_safe_period_s;
          return {
          id: r.id,
          order: r.ord ?? 0,
          name: r.name,
          nameFr: r.name_fr ?? r.name,
          nameAr: r.name_ar ?? r.name,
          shortName: r.short_name ?? r.name,
          shortFr: r.short_fr ?? r.name,
          shortAr: r.short_ar ?? r.name,
          lat: r.lat,
          lon: r.lon,
          type: r.type ?? '',
          typeFr: r.type_fr ?? r.type ?? '',
          typeAr: r.type_ar ?? r.type ?? '',
          terrain: r.terrain ?? seed?.terrain ?? '',
          rocky: r.rocky != null ? !!r.rocky : !!seed?.rocky,
          maxWave: r.max_wave ?? 2,
          idealSwell: { min: r.ideal_swell_min ?? 0.5, max: r.ideal_swell_max ?? 1.5 },
          swellTolerance: r.swell_tolerance ?? 0.9,
          bestTide: r.best_tide ? r.best_tide.split(',') : [],
          bestTimes: r.best_times ? r.best_times.split(',') : [],
          idealWindMax: r.ideal_wind_max ?? 30,
          preferredWindDirs: r.preferred_wind_dirs ? r.preferred_wind_dirs.split(',') : [],
          species: r.species ? r.species.split(',') : (seed?.species ?? []),
          description: { en: r.description_en ?? seed?.description?.en ?? '', fr: r.description_fr ?? seed?.description?.fr ?? '', ar: r.description_ar ?? seed?.description?.ar ?? '' },
          safetyNote: { en: r.safety_note_en ?? seed?.safetyNote?.en ?? '', fr: r.safety_note_fr ?? seed?.safetyNote?.fr ?? '', ar: r.safety_note_ar ?? seed?.safetyNote?.ar ?? '' },
          tip: { en: r.tip_en ?? seed?.tip?.en ?? '', fr: r.tip_fr ?? seed?.tip?.fr ?? '', ar: r.tip_ar ?? seed?.tip?.ar ?? '' },
          sector_id: r.sector_id ?? seed?.sector_id,
          cell_id: r.cell_id ?? seed?.cell_id,
          shore_face_deg: r.shore_face_deg ?? seed?.shore_face_deg,
          bottom_type: r.bottom_type ?? seed?.bottom_type,
          access_risk: r.access_risk ?? seed?.access_risk,
          best_tide_stage: r.best_tide_stage ?? seed?.best_tide_stage,
          hazard_thresholds: (swellMax != null || periodMax != null)
            ? { max_safe_swell_m: swellMax ?? seed?.hazard_thresholds?.max_safe_swell_m, max_safe_period_s: periodMax ?? seed?.hazard_thresholds?.max_safe_period_s }
            : seed?.hazard_thresholds,
          coastFacingDeg: r.shore_face_deg ?? seed?.coastFacingDeg,
        };
        });
        // Merge code spots with DB spots so new code spots show even when the DB is stale.
        const byId = new Map<string, Spot>();
        for (const s of DEFAULT_BASE_SPOTS) byId.set(s.id, s);
        for (const s of mapped) byId.set(s.id, s);
        const merged = Array.from(byId.values()).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        setBaseSpots(merged);
      } catch { /* keep code list */ }
    })();
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    const el = topRef.current; if (!el) return;
    const measure = () => setHudTop(Math.ceil(el.getBoundingClientRect().bottom));
    measure(); const ro = new ResizeObserver(measure); ro.observe(el); window.addEventListener('resize', measure);
    return () => { ro.disconnect(); window.removeEventListener('resize', measure); };
  }, []);

  const nearestSpecies = useCallback((lat: number, lon: number) => {
    let best: Spot | null = null; let bestD = Infinity;
    for (const s of baseSpots) { const d = (s.lat - lat) ** 2 + (s.lon - lon) ** 2; if (d < bestD) { bestD = d; best = s; } }
    return best?.species;
  }, [baseSpots]);
  const savedSpots = useMemo(() => savedPins.map((p) => makeCustomSpot(p.lat, p.lon, { id: p.id, name: p.name, savedAt: p.savedAt, species: nearestSpecies(p.lat, p.lon) }) as Spot), [savedPins, nearestSpecies]);
  const allSpots = useMemo(() => [...baseSpots, ...savedSpots], [baseSpots, savedSpots]);

  // Fetch water depth for spots lazily only when depth mode is opened (avoids startup WMS request storm).
  useEffect(() => {
    if (layerMode !== 'depth') return;
    let cancelled = false;
    const missing = [...baseSpots, ...savedSpots].filter((sp) => depthBySpot[sp.id] == null);
    if (!missing.length) return;
    (async () => {
      const results = await Promise.all(missing.map(async (sp) => {
        try { return { id: sp.id, d: await fetchDepth(sp.lat, sp.lon) }; }
        catch { return { id: sp.id, d: 0 }; }
      }));
      if (cancelled) return;
      setDepthBySpot((prev) => {
        const next = { ...prev };
        for (const r of results) if (next[r.id] == null) next[r.id] = r.d;
        return next;
      });
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layerMode, baseSpots, savedPins]);

  const load = useCallback(async (keepOffset: boolean) => {
    setLoading(true);
    const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    debugLog('app', keepOffset ? 'Refresh started' : 'Initial load started');
    try {
      const spots = [...baseSpots, ...savedSpots];
      const fresh = await fetchMarineBundle(spots, bundleRef.current?.startIso, { swell: wantSwellRef.current });
      // Keep a swell grid that was already fetched for the same start hour.
      if (!fresh.swellGrid && bundleRef.current?.swellGrid && bundleRef.current.startIso === fresh.startIso) {
        fresh.swellGrid = bundleRef.current.swellGrid;
      }
      setBundle(fresh); window.setTimeout(() => saveCache(fresh), 0); setErrorText(''); extraForecasts.current.clear();
      autoRetryRef.current = 0;
      if (!keepOffset) setOffset(0);
      const elapsed = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt);
      debugLog('app', `Load ok in ${elapsed} ms`, `${fresh.forecasts.length} forecasts`);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not load live data';
      const cached = loadCache();
      if (cached?.forecasts?.length) {
        setBundle(cached); setErrorText(message);
        debugLog('app', 'Load failed — showing cached data', message, 'error');
      } else {
        setErrorText(message);
        debugLog('app', 'Load failed — no cached data', message, 'error');
      }
    } finally { setLoading(false); }
  }, [baseSpots, savedSpots]);

  // Retry automatically twice when the first load fails and no cache exists.
  useEffect(() => {
    if (bundle || loading || !errorText || autoRetryRef.current >= 2) return;
    const id = window.setTimeout(() => {
      autoRetryRef.current += 1;
      debugLog('app', `Auto-retry ${autoRetryRef.current}/2`);
      void load(false);
    }, 4000);
    return () => window.clearTimeout(id);
  }, [bundle, loading, errorText, load]);

  useEffect(() => {
    const cached = loadCache();
    if ((cached?.forecasts?.length ?? 0) >= 8) setBundle(cached);
    void load(false);
    const id = window.setInterval(() => void load(true), 15 * 60 * 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real-time refresh when the user comes back to the tab and data is older than 15 min.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      const at = bundleRef.current?.fetchedAt ? new Date(bundleRef.current.fetchedAt).getTime() : 0;
      if (!at || Date.now() - at > 15 * 60 * 1000) void load(true);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  // Load windGrid on demand if a previous cache or burst left it empty.
  useEffect(() => {
    const b = bundleRef.current;
    if (!b || b.windGrid || layerMode !== 'wind') return;
    let cancelled = false;
    fetchFlowGrid('wind', b.startIso)
      .then((grid) => {
        if (cancelled) return;
        setBundle((prev) => (prev && prev.startIso === b.startIso ? { ...prev, windGrid: grid } : prev));
      })
      .catch(() => { /* keep fallback */ });
    return () => { cancelled = true; };
  }, [layerMode, bundle]);

  // Load the swell/tide grid on demand OR prefetch quietly during browser idle so switching layers is instant.
  useEffect(() => {
    const b = bundleRef.current;
    if (!b || b.swellGrid) return;
    let cancelled = false;
    const run = () => {
      if (cancelled || bundleRef.current?.swellGrid) return;
      fetchFlowGrid('swell', b.startIso)
        .then((grid) => {
          if (cancelled) return;
          setBundle((prev) => (prev && prev.startIso === b.startIso ? { ...prev, swellGrid: grid } : prev));
        })
        .catch(() => { /* the particle layer just stays off for swell */ });
    };
    if (layerMode === 'swell') {
      run();
      return () => { cancelled = true; };
    }
    const timer = window.setTimeout(() => {
      const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      if (ric) ric(run, { timeout: 4000 });
      else run();
    }, 2200);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [layerMode, bundle]);

  const forecasts = useMemo(() => {
    const list: SpotForecast[] = [...(bundle?.forecasts ?? []), ...extraForecasts.current.values()];
    const seen = new Set<string>(); return list.filter((f) => !seen.has(f.spot.id) && seen.add(f.spot.id));
  }, [bundle, extraTick]);

  const forecastById = useMemo(() => new Map(forecasts.map((f) => [f.spot.id, f])), [forecasts]);
  const scored = useMemo(() => forecasts.map((f) => scoreForecast(f, deferredOffset, community)), [forecasts, deferredOffset, community]);
  const scoredById = useMemo(() => new Map(scored.map((s) => [s.spot.id, s])), [scored]);
  const spotById = useMemo(() => new Map(allSpots.map((s) => [s.id, s])), [allSpots]);
  const ranked = useMemo(() => scored.filter((s) => !s.spot.custom).slice().sort((a, b) => {
    const ah = (a.score.fishability_status ?? a.score.safetyLevel) === 'HAZARDOUS' || a.score.safetyLevel === 'DANGEROUS';
    const bh = (b.score.fishability_status ?? b.score.safetyLevel) === 'HAZARDOUS' || b.score.safetyLevel === 'DANGEROUS';
    if (ah !== bh) return ah ? 1 : -1;
    return (b.score.bite_score ?? b.score.overallScore) - (a.score.bite_score ?? a.score.overallScore);
  }), [scored]);
  const selectedEntry = selectedId ? (scoredById.get(selectedId) ?? null) : null;
  const selectedSpotObj = selectedEntry?.spot ?? (selectedId ? (spotById.get(selectedId) ?? null) : null);
  const times = bundle?.forecasts[0]?.weatherSeries.time ?? [];
  const isStale = !!(bundle && Date.now() - new Date(bundle.fetchedAt).getTime() > 30 * 60 * 1000);

  useEffect(() => {
    const sp = scored.find((s) => s.spot.id === selectedId);
    if (sp?.spot.custom) {
      const saved = savedPins.find((p) => p.id === sp.spot.id);
      setCustomName(saved?.name ?? sp.spot.name);
      setCustomNotes(saved?.notes ?? '');
    }
    setPinError(null);
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleInstall = useCallback(() => {
    if (installPrompt) {
      const p = installPrompt;
      setInstallPrompt(null);
      void p.prompt?.();
    } else {
      setInstallHelpOpen(true);
    }
  }, [installPrompt]);

  const selectSpot = useCallback((spot: Spot, fly = true) => {
    setSelectedId(spot.id);
    setSheetSnap('full');
    if (fly) mapRef.current?.flyTo(spot.lat, spot.lon, 12.6);
  }, []);

  const ensureCustomForecast = useCallback(async (spot: Spot): Promise<SpotForecast | null> => {
    const existing = extraForecasts.current.get(spot.id) ?? bundleRef.current?.forecasts.find((f) => f.spot.id === spot.id);
    if (existing) return existing;
    const { forecasts: fs } = await fetchSpotsForecast([spot], bundleRef.current?.startIso);
    if (fs[0]) { extraForecasts.current.set(spot.id, fs[0]); setExtraTick((n) => n + 1); return fs[0]; }
    return null;
  }, []);

  const handlePickPoint = useCallback(async (lat: number, lon: number) => {
    const saved = savedPins.find((p) => p.id === pinIdFor(lat, lon));
    const initialSpot = saved
      ? makeCustomSpot(saved.lat, saved.lon, { id: saved.id, name: saved.name, savedAt: saved.savedAt, species: nearestSpecies(saved.lat, saved.lon) }) as Spot
      : makeCustomSpot(lat, lon, { species: nearestSpecies(lat, lon) }) as Spot;
    setSelectedId(initialSpot.id); setCustomName(saved?.name ?? ''); setCustomNotes(saved?.notes ?? '');
    setPendingPin(true); setPinError(null);
    try {
      const scanPromise = scanShorePoint(lat, lon, { mapZoom: 13, includeOsm: true }).catch(() => null);
      const [fc, scan] = await Promise.all([ensureCustomForecast(initialSpot), scanPromise]);
      if (scan) {
        const terrainMap: Record<BottomType, string> = {
          REEF: 'point',
          FLAT_ROCK: 'rocks',
          BREAKWATER: 'breakwater',
          ESTUARY_MOUTH: 'estuary',
          SAND: 'surf',
          MIXED: 'cove',
        };
        const enriched = makeCustomSpot(lat, lon, {
          id: initialSpot.id,
          name: saved?.name,
          savedAt: saved?.savedAt,
          species: nearestSpecies(lat, lon),
          bottomType: scan.substrate.bottomType,
          isRocky: scan.substrate.isRocky,
          shoreFacingDeg: scan.shoreFacingDeg,
          terrain: terrainMap[scan.substrate.bottomType] || 'custom',
          type: `${scan.substrate.icon} ${scan.substrate.label.en} (${scan.substrate.confidence}%)`,
          typeFr: `${scan.substrate.icon} ${scan.substrate.label.fr} (${scan.substrate.confidence}%)`,
          typeAr: `${scan.substrate.icon} ${scan.substrate.label.ar} (${scan.substrate.confidence}%)`,
        }) as Spot;
        if (fc) {
          extraForecasts.current.set(initialSpot.id, { ...fc, spot: enriched });
          setExtraTick((n) => n + 1);
        }
        if (scan.liveDepthM > 0) {
          setDepthBySpot((prev) => ({ ...prev, [initialSpot.id]: scan.liveDepthM }));
        } else {
          void fetchDepth(lat, lon).then((d) => setDepthBySpot((prev) => ({ ...prev, [initialSpot.id]: d }))).catch(() => {});
        }
      } else {
        void fetchDepth(lat, lon).then((d) => setDepthBySpot((prev) => ({ ...prev, [initialSpot.id]: d }))).catch(() => {});
      }
    }
    catch { setPinError('load'); }
    finally { setPendingPin(false); }
  }, [savedPins, ensureCustomForecast]);

  const savePin = useCallback(() => {
    const sp = scored.find((s) => s.spot.id === selectedId)?.spot ?? allSpots.find((s) => s.id === selectedId);
    if (!sp?.custom || !customName.trim()) return;
    const pin: SavedPin = { id: sp.id, name: customName.trim(), notes: customNotes.trim() || undefined, lat: sp.lat, lon: sp.lon, savedAt: new Date().toISOString() };
    setSavedPins((prev) => { const rest = prev.filter((p) => p.id !== pin.id); return [...rest, pin]; });
    if (supabase && user) void supabase.from('custom_spots').upsert({ id: pin.id, user_id: user.id, name: pin.name, lat: pin.lat, lon: pin.lon, notes: pin.notes ?? null, created_at: pin.savedAt }, { onConflict: 'user_id,id' });
    extraForecasts.current.set(sp.id, {
      ...(extraForecasts.current.get(sp.id) as SpotForecast),
      spot: makeCustomSpot(sp.lat, sp.lon, {
        id: sp.id,
        name: pin.name,
        bottomType: sp.bottom_type,
        isRocky: sp.rocky,
        shoreFacingDeg: sp.shore_face_deg,
        terrain: sp.terrain,
        type: sp.type,
        typeFr: sp.typeFr,
        typeAr: sp.typeAr,
      }) as Spot,
    } as SpotForecast);
    setExtraTick((n) => n + 1);
    void load(true);
  }, [selectedId, customName, customNotes, scored, allSpots, load, user]);

  const deletePin = useCallback(() => {
    if (!selectedId) return;
    setSavedPins((prev) => prev.filter((p) => p.id !== selectedId));
    if (supabase && user) void supabase.from('custom_spots').delete().eq('id', selectedId).eq('user_id', user.id);
    extraForecasts.current.delete(selectedId); setExtraTick((n) => n + 1);
    setSelectedId(baseSpots[0]?.id ?? '');
  }, [selectedId, baseSpots, user]);

  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const markers = useMemo(() => {
    const src = favOnly && favSet.size > 0 ? scored.filter((e) => favSet.has(e.spot.id)) : scored;
    return src.map((e) => ({
      id: e.spot.id,
      label: spotShort(e.spot, lang),
      lat: e.spot.lat,
      lon: e.spot.lon,
      score: e.score.bite_score ?? e.score.overallScore,
      tier: e.score.tier,
      safetyLevel: e.score.safetyLevel,
      selected: e.spot.id === selectedId,
      custom: !!e.spot.custom,
      depthBand: bandForDepth(depthBySpot[e.spot.id]),
      hot: (recentCatchCounts[e.spot.id] ?? 0) > 0,
      favorite: favSet.has(e.spot.id),
    }));
  }, [scored, lang, selectedId, depthBySpot, recentCatchCounts, favSet, favOnly]);

  const fishVectors = useMemo<FishSpotVector[]>(() => {
    return scored.map((e) => {
      const baseScore = Math.round(e.score.bite_score ?? e.score.overallScore ?? 50);
      const b: BottomType = e.spot.bottom_type || (e.spot.rocky ? 'REEF' : 'MIXED');
      const tideState = e.conditions.tide?.state || 'rising';
      const swellM = e.conditions.marine.swellWaveHeight ?? 1.0;
      const curSpeed = e.conditions.marine.oceanCurrentVelocity ?? 0.2;
      const curDir = e.conditions.marine.oceanCurrentDirection ?? 200;
      const sst = e.conditions.marine.seaSurfaceTemperature ?? 18;
      const reefBoost = b === 'REEF' || b === 'FLAT_ROCK' ? 14 : b === 'BREAKWATER' || b === 'MIXED' ? 6 : -14;
      const surfBoost = b === 'SAND' || b === 'ESTUARY_MOUTH' ? 14 : b === 'MIXED' ? 8 : -10;
      const pelagicBoost =
        (b === 'BREAKWATER' || b === 'REEF' ? 10 : -8) +
        (curSpeed >= 0.25 ? 8 : 0) +
        (swellM <= 1.8 ? 5 : -6);
      const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
      const topItem = e.score.activeSpecies?.[0] as any;
      const topFish = topItem?.fish ?? topItem;
      const topName = topFish
        ? (lang === 'ar' ? topFish.nameAr || topFish.nameEn || '' : lang === 'fr' ? topFish.nameFr || topFish.nameEn || '' : topFish.nameEn || '')
        : '';
      return {
        id: e.spot.id,
        lat: e.spot.lat,
        lon: e.spot.lon,
        score: baseScore,
        bottomType: b,
        shoreFacingDeg: e.spot.shore_face_deg ?? fallbackShoreFacingDeg(e.spot.lat, e.spot.lon),
        tideState,
        currentSpeed: curSpeed,
        currentDir: curDir,
        swellM,
        sst,
        topSpecies: topName,
        guildScores: {
          all: baseScore,
          reef: clamp(baseScore + reefBoost + (tideState === 'rising' ? 6 : 0)),
          surf: clamp(baseScore + surfBoost + (tideState === 'rising' || tideState === 'falling' ? 6 : 0)),
          pelagic: clamp(baseScore + pelagicBoost),
        },
      };
    });
  }, [scored, lang]);
  const markersKey = useMemo(
    () =>
      markers
        .map((m) => `${m.id}:${m.score}:${m.tier}:${m.selected ? 1 : 0}:${m.depthBand ?? 'x'}:${m.hot ? 1 : 0}:${m.favorite ? 1 : 0}`)
        .join('|') + `|${lang}|${favOnly ? 1 : 0}`,
    [markers, lang, favOnly],
  );

  const handleNearMe = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        const { latitude, longitude } = pos.coords;
        const candidates = scored.length > 0 ? scored : allSpots.map((sp) => ({ spot: sp, score: null as any }));
        if (!candidates.length) return;
        const dist2 = (lat: number, lon: number) => {
          const dLat = lat - latitude;
          const dLon = (lon - longitude) * Math.cos((latitude * Math.PI) / 180);
          return dLat * dLat + dLon * dLon;
        };
        const safe = candidates.filter((c) => !c.score || ((c.score.fishability_status ?? c.score.safetyLevel) !== 'HAZARDOUS' && c.score.safetyLevel !== 'DANGEROUS'));
        const pool = safe.length > 0 ? safe : candidates;
        pool.sort((a, b) => dist2(a.spot.lat, a.spot.lon) - dist2(b.spot.lat, b.spot.lon));
        const best = pool[0]?.spot;
        if (best) selectSpot(best, true);
      },
      () => setLocatingGps(false),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  }, [scored, allSpots, selectSpot]);
  const savedSel = savedPins.find((p) => p.id === selectedId);
  const isSavedPin = !!savedSel;
  const customDirty = !!selectedEntry?.spot.custom && (!savedSel || savedSel.name !== customName.trim() || (savedSel.notes ?? '') !== customNotes.trim());

  // Open a shared spot from the link (?spot=id), then keep the link in sync.
  useEffect(() => {
    if (!initialSpotRef.current) return;
    const id = initialSpotRef.current;
    const found = scored.some((s) => s.spot.id === id) || allSpots.some((s) => s.id === id);
    if (!found) return;
    initialSpotRef.current = null;
    setSelectedId(id);
  }, [scored, allSpots]);

  // Highlight a spot where ?species=<id> bites when returning from the encyclopedia.
  useEffect(() => {
    const spId = new URLSearchParams(routeSearch).get('species');
    if (!spId || scored.length === 0) return;
    const match = ranked.find((r) =>
      Array.isArray(r.score?.activeSpecies) &&
      r.score.activeSpecies.some((a: any) => a?.fish?.id === spId || a?.id === spId),
    ) || ranked[0];
    if (match) setSelectedId(match.spot.id);
  }, [routeSearch, scored.length, ranked]);

  // Desktop OS keyboard shortcuts: Esc closes inspector, ArrowUp/ArrowDown cycles spots.
  useEffect(() => {
    if (legalPage || isAdminRoute || isFishRoute || isCommunityRoute || isTidesRoute) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        if (authOpen) setAuthOpen(false);
        else if (selectedId) setSelectedId(null);
      } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && ranked.length > 0) {
        e.preventDefault();
        const curIdx = ranked.findIndex((r) => r.spot.id === selectedId);
        const nextIdx = e.key === 'ArrowDown'
          ? (curIdx < 0 ? 0 : (curIdx + 1) % ranked.length)
          : (curIdx <= 0 ? ranked.length - 1 : curIdx - 1);
        selectSpot(ranked[nextIdx].spot);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [legalPage, isAdminRoute, isFishRoute, isCommunityRoute, isTidesRoute, authOpen, selectedId, ranked, selectSpot]);

  useEffect(() => {
    if (legalPage || isAdminRoute || isFishRoute || isCommunityRoute || isTidesRoute) return;
    const url = new URL(window.location.href);
    if (selectedId) url.searchParams.set('spot', selectedId); else url.searchParams.delete('spot');
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  }, [selectedId, legalPage, isAdminRoute, isFishRoute, isCommunityRoute, isTidesRoute]);

  const handleMapSelect = useCallback((id: string) => {
    const s = scoredById.get(id)?.spot ?? spotById.get(id);
    if (s) selectSpot(s, false);
    else setSelectedId(id);
  }, [scoredById, spotById, selectSpot]);

  const activeNavTab: NavTab = isFishRoute ? 'fish' : isTidesRoute ? 'tides' : isCommunityRoute ? 'community' : authOpen ? 'account' : (isSpotsRoute || !!selectedSpotObj) ? 'spots' : 'map';
  const handleNavTab = useCallback((tab: NavTab) => {
    if (tab === 'account') {
      setAuthOpen(true);
      return;
    }
    setAuthOpen(false);
    if (tab === 'fish') {
      navigate('/fish');
      return;
    }
    if (tab === 'tides') {
      navigate('/tides');
      return;
    }
    if (tab === 'community') {
      navigate('/community');
      return;
    }
    if (tab === 'spots') {
      const target = selectedId || ranked[0]?.spot.id || allSpots[0]?.id;
      if (target) setSelectedId(target);
      setSheetSnap('full');
      if (isFishRoute || isTidesRoute || isSpotsRoute || isCommunityRoute) navigate('/');
      return;
    }
    setSelectedId(null);
    if (isFishRoute || isTidesRoute || isSpotsRoute || isCommunityRoute) navigate('/');
  }, [isFishRoute, isTidesRoute, isSpotsRoute, isCommunityRoute, navigate, selectedId, ranked, allSpots]);

  useEffect(() => {
    if (!isSpotsRoute) return;
    const target = selectedId || ranked[0]?.spot.id || allSpots[0]?.id;
    if (target && !selectedId) setSelectedId(target);
    setSheetSnap('full');
    navigate('/');
  }, [isSpotsRoute, selectedId, ranked, allSpots, navigate]);

  if (legalPage) {
    return <LegalPage page={legalPage} lang={lang} onLang={setLang} />;
  }
  if (isAdminRoute) {
    return (
      <Suspense fallback={<div className="map-loading glass" role="status">{t('status.loading')}</div>}>
        <AdminPanel />
      </Suspense>
    );
  }
  if (isTidesRoute) {
    const tidesEntry = selectedEntry ?? ranked[0] ?? null;
    const tidesSpot = tidesEntry?.spot ?? selectedSpotObj ?? allSpots[0];
    const tidesForecast = tidesEntry?.forecast ?? (tidesSpot ? forecastById.get(tidesSpot.id) : undefined) ?? forecasts[0] ?? null;
    return (
      <div className="app-shell-tides" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <Suspense fallback={<div className="map-loading glass" role="status">{t('status.loading')}</div>}>
          {tidesSpot && (
            <MareesPecheView
              lang={lang}
              spot={tidesSpot}
              spots={allSpots}
              onSelectSpot={(s) => setSelectedId(s.id)}
              forecast={tidesForecast}
              conditions={tidesEntry?.conditions ?? null}
              onBack={() => navigate('/')}
            />
          )}
        </Suspense>
        <AppNav lang={lang} activeTab="tides" isAdmin={isAdmin} onSelectTab={handleNavTab} onNavigate={navigate} />
        {authOpen && (
          <Suspense fallback={null}>
            <AuthModal open={authOpen} lang={lang} t={t} email={user?.email ?? null} onClose={() => setAuthOpen(false)} />
          </Suspense>
        )}
      </div>
    );
  }
  if (isCommunityRoute) {
    return (
      <div className="app-shell-tides" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <Suspense fallback={<div className="map-loading glass" role="status">{t('status.loading')}</div>}>
          <CommunityView
            spots={allSpots}
            lang={lang}
            userId={user?.id ?? null}
            userName={user?.email?.split('@')[0] ?? null}
            onRequireAuth={() => setAuthOpen(true)}
            onOpenSpot={(sid) => {
              setSelectedId(sid);
              setSheetSnap('full');
              navigate('/');
            }}
          />
        </Suspense>
        <AppNav lang={lang} activeTab="community" isAdmin={isAdmin} onSelectTab={handleNavTab} onNavigate={navigate} />
        {authOpen && (
          <Suspense fallback={null}>
            <AuthModal open={authOpen} lang={lang} t={t} email={user?.email ?? null} onClose={() => setAuthOpen(false)} />
          </Suspense>
        )}
      </div>
    );
  }
  if (isFishRoute) {
    return (
      <div className="app-shell-enc" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <Suspense fallback={<div className="map-loading glass" role="status">{t('status.loading')}</div>}>
          <Encyclopedia
            lang={lang}
            t={t}
            onLang={setLang}
            speciesId={fishSpeciesId}
            onNavigate={navigate}
            onBack={() => navigate('/')}
          />
        </Suspense>
        <AppNav lang={lang} activeTab="fish" isAdmin={isAdmin} onSelectTab={handleNavTab} onNavigate={navigate} />
        {authOpen && (
          <Suspense fallback={null}>
            <AuthModal open={authOpen} lang={lang} t={t} email={user?.email ?? null} onClose={() => setAuthOpen(false)} />
          </Suspense>
        )}
      </div>
    );
  }

  return (
    <div className="app" style={{ ['--hud-top' as any]: `${hudTop}px` }}>
      <Suspense fallback={<div className="map-loading glass" role="status">{t('status.loading')}</div>}>
        <MapView ref={mapRef} lang={lang} markers={markers} markersKey={markersKey} selectedId={selectedId} onSelect={handleMapSelect} onPickPoint={handlePickPoint} windGrid={bundle?.windGrid ?? null} swellGrid={bundle?.swellGrid ?? null} fishVectors={fishVectors} forecastIso={times[offset] ?? times[0]} layerMode={layerMode} hourOffset={offset} hudTop={hudTop} t={t} />
      </Suspense>
      <TopBar ref={topRef} lang={lang} ticker={selectedEntry?.conditions ?? ranked[0]?.conditions ?? null} spotLabel={selectedEntry ? spotShort(selectedEntry.spot, lang) : ''} layerMode={layerMode} onLayerMode={setLayerMode} onLang={setLang} onRefresh={() => void load(true)} loading={loading} hasData={!!bundle} isStale={isStale} lastUpdatedIso={bundle?.fetchedAt ?? null} errorText={errorText} />
      {!selectedSpotObj && (
        <div className="map-quick-pills" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
          <MapSearch
            lang={lang}
            spots={allSpots}
            ranked={ranked}
            onSelectSpot={(s) => selectSpot(s, true)}
            onFlyCity={(lat, lon, z) => mapRef.current?.flyTo(lat, lon, z)}
          />
          {favoriteIds.length > 0 && (
            <button
              type="button"
              className={`map-qpill glass${favOnly ? ' active' : ''}`}
              aria-pressed={favOnly}
              onClick={() => setFavOnly((v) => !v)}
            >
              <span>★</span>
              <span>{lang === 'ar' ? `المفضلة (${favoriteIds.length})` : lang === 'fr' ? `Favoris (${favoriteIds.length})` : `Favorites (${favoriteIds.length})`}</span>
            </button>
          )}
        </div>
      )}
      {!selectedSpotObj && !gpsPromptDismissed && typeof navigator !== 'undefined' && 'geolocation' in navigator && (
        <div className="gps-prompt-toast glass" role="status" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
          <span>{lang === 'ar' ? 'العثور على أقرب مصيد لك؟' : lang === 'fr' ? 'Trouver le spot le plus proche ?' : 'Find nearest fishing spot?'}</span>
          <button
            type="button"
            className="gps-prompt-btn"
            disabled={locatingGps}
            onClick={() => {
              dismissGpsPrompt();
              handleNearMe();
            }}
          >
            {locatingGps ? '…' : lang === 'ar' ? 'تحديد' : lang === 'fr' ? 'Localiser' : 'Locate'}
          </button>
          <button
            type="button"
            className="gps-prompt-close"
            aria-label={lang === 'ar' ? 'إغلاق' : lang === 'fr' ? 'Fermer' : 'Dismiss'}
            onClick={dismissGpsPrompt}
          >
            ✕
          </button>
        </div>
      )}
      {!online && <div className="offline-banner glass" role="status">{t('status.offlineBanner')}</div>}
      {selectedSpotObj && (
        <Suspense fallback={<aside className="detail-panel"><div className="card detail-card"><span className="spinner" aria-hidden="true" /></div></aside>}>
          <aside className="detail-panel" data-snap={sheetSnap} data-expanded={detailExpanded ? 'true' : undefined}>
            <button
              type="button"
              className="sheet-grab-bar"
              aria-label={lang === 'ar' ? 'تغيير حجم نافذة المصيد' : lang === 'fr' ? 'Redimensionner la fiche du spot' : 'Resize spot details'}
              onPointerDown={(e) => {
                (e.currentTarget as any)._dragY = e.clientY;
              }}
              onPointerUp={(e) => {
                const startY = (e.currentTarget as any)._dragY;
                if (typeof startY !== 'number') return;
                const dy = e.clientY - startY;
                if (Math.abs(dy) < 12) {
                  setSheetSnap((s) => (s === 'peek' ? 'half' : s === 'half' ? 'full' : 'peek'));
                } else if (dy < -24) {
                  setSheetSnap((s) => (s === 'peek' ? 'half' : 'full'));
                } else if (dy > 24) {
                  if (sheetSnap === 'full') setSheetSnap('half');
                  else if (sheetSnap === 'half') setSheetSnap('peek');
                  else setSelectedId(null);
                }
              }}
            >
              <span className="sheet-grab-pill" />
            </button>
            <SpotDetail
              lang={lang}
              t={t}
              fishList={fishList}
              community={community}
              spot={selectedSpotObj}
              allSpots={allSpots}
              rankedSpots={ranked}
              onSelectSpot={(s) => selectSpot(s, true)}
              expanded={detailExpanded}
              onToggleExpand={() => setDetailExpanded((v) => !v)}
              forecast={forecastById.get(selectedSpotObj.id) ?? null}
              entry={selectedEntry}
              offset={offset}
              pendingPin={pendingPin}
              pinError={pinError}
              onRetryPin={() => { if (selectedEntry?.spot.custom) void ensureCustomForecast(selectedEntry.spot).catch(() => setPinError('load')); }}
              onClose={() => setSelectedId(null)}
              onOffset={setOffset}
              customName={customName}
              onCustomName={setCustomName}
              customNotes={customNotes}
              onCustomNotes={setCustomNotes}
              onSavePin={savePin}
              onDeletePin={deletePin}
              isSavedPin={isSavedPin}
              customDirty={customDirty}
              onOpenSpecies={(id) => navigate(`/fish/${encodeURIComponent(id)}`)}
              onOpenTides={() => navigate('/tides')}
              userId={user?.id ?? null}
              userName={user?.email?.split('@')[0] ?? null}
              onRequireAuth={() => setAuthOpen(true)}
              onOpenCommunity={(sid) => navigate(sid ? `/community?spot=${encodeURIComponent(sid)}` : '/community')}
              isFavorite={favSet.has(selectedSpotObj.id)}
              onToggleFavorite={handleToggleFavorite}
            />
          </aside>
        </Suspense>
      )}
      {!bundle && !loading && (
        <div className="no-data-banner glass" role="alert">
          <span>{t('status.noData')}</span>
          {errorText && <code title={errorText}>{errorText}</code>}
          <button type="button" className="ghost-btn accent" onClick={() => { autoRetryRef.current = 0; void load(false); }}>{t('status.retry')}</button>
        </div>
      )}
      <div className="timeline-wrap"><Timeline lang={lang} t={t} times={times} offset={offset} onChange={setOffset} layerMode={layerMode} /></div>
      <AppNav lang={lang} activeTab={activeNavTab} isAdmin={isAdmin} onSelectTab={handleNavTab} onNavigate={navigate} onNearMe={handleNearMe} locatingGps={locatingGps} />
      {authOpen && (
        <Suspense fallback={null}>
          <AuthModal open={authOpen} lang={lang} t={t} email={user?.email ?? null} onClose={() => setAuthOpen(false)} />
        </Suspense>
      )}
      <InstallWidget
        t={t}
        canPrompt={!!installPrompt}
        helpOpen={installHelpOpen}
        onOpenHelp={() => setInstallHelpOpen(true)}
        onCloseHelp={() => setInstallHelpOpen(false)}
        onPrompt={handleInstall}
        hidden={standalone}
      />
      {import.meta.env.DEV && isDebugMode() && <Suspense fallback={null}><DebugPanel t={t} /></Suspense>}
    </div>
  );
}
