import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MapView, { type MapHandle } from './components/MapView';
import TopBar from './components/TopBar';
import SpotList from './components/SpotList';
import SpotDetail from './components/SpotDetail';
import FishDataPage from './components/FishDataPage';
import Timeline from './components/Timeline';
import CopilotDrawer from './components/CopilotDrawer';
import SettingsModal from './components/SettingsModal';
import FishFilterBar from './components/FishFilterBar';
import { MOHAMMEDIA_SPOTS } from './data/mohammediaSpots';
import { FISH_SPECIES } from './data/fishSpecies';
import { fetchMarineBundle, fetchSpotsForecast, fetchElevation, loadCache, saveCache } from './services/openMeteo';
import { supabase } from './services/supabase';
import { getConditionsAt, offsetForDayHour } from './utils/conditions';
import { calculateSpotScore, compass, scoreSpeciesForSpot } from './utils/spotScorer.js';
import { makeCustomSpot, parseCoords, pinIdFor, resolveFish, resolveSpot } from './utils/lookup.js';
import { runAgentTurn, runLocalGuide } from './ai/fishingAgent.js';
import { spotShort, translate } from './i18n.js';
import type { AiSettings, ChatMessage, FlowLayerMode, Lang, MarineBundle, SavedPin, ScoredSpot, Spot, SpotForecast } from './types';

const FISH = FISH_SPECIES as any[];
const BASE_SPOTS = MOHAMMEDIA_SPOTS as Spot[];
const ENV_NVIDIA_KEY = String((import.meta as any).env?.VITE_NVIDIA_API_KEY || '').trim();
const DEFAULT_SETTINGS: AiSettings = { provider: ENV_NVIDIA_KEY ? 'nvidia' : 'gemini', geminiKey: '', geminiModel: 'gemini-2.5-flash', openrouterKey: '', openrouterModel: 'openai/gpt-4o-mini', openrouterBaseUrl: 'https://openrouter.ai/api/v1', nvidiaKey: ENV_NVIDIA_KEY, nvidiaModel: 'nvidia/nemotron-3-ultra-550b-a55b', nvidiaBaseUrl: 'https://integrate.api.nvidia.com/v1' };

function loadJSON<T>(key: string, fallback: T): T { try { const r = localStorage.getItem(key); return r ? JSON.parse(r) as T : fallback; } catch { return fallback; } }
function saveJSON(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ } }
function scoreForecast(forecast: SpotForecast, offset: number): ScoredSpot {
  const conditions = getConditionsAt(forecast, offset);
  const score = calculateSpotScore(forecast.spot, conditions.marine, conditions.weather, conditions.tide);
  return { spot: forecast.spot, forecast, conditions, score: score as any, offset };
}
function guidePayload(fish: any) {
  if (!fish) return { ok: false, error: 'Fish not found. Try Loubine, Sargue, Dorade, Courbine, Marbre, Liche or Calamar.' };
  return { ok: true, id: fish.id, name_en: fish.nameEn, name_fr: fish.nameFr, name_darija: fish.nameDarija, name_ar: fish.nameAr, scientific: fish.scientific, emoji: fish.emoji, ideal_swell_m: fish.idealSwell, best_times: fish.bestTimes, preferred_tide: fish.preferredTide, behavior_en: fish.behavior.en, behavior_fr: fish.behavior.fr, baits_en: fish.baits.en, lures_en: fish.lures.en, baits_fr: fish.baits.fr, lures_fr: fish.lures.fr, rig_en: fish.rig.en, rig_fr: fish.rig.fr, tip_en: fish.tip?.en, spots: fish.spots };
}
async function reportPayload(entry: ScoredSpot) {
  const c = entry.conditions; const fish = FISH.find((f) => f.id === entry.score.activeSpecies[0]?.speciesId);
  const elevation = await fetchElevation(entry.spot.lat, entry.spot.lon).catch(() => null);
  return { ok: true, spot: { id: entry.spot.id, name: entry.spot.name, short_name: entry.spot.shortName, lat: entry.spot.lat, lon: entry.spot.lon, type: entry.spot.type, description_en: entry.spot.description.en, safety_note: entry.spot.safetyNote.en, terrain_elevation_m: elevation },
    forecast: { iso: c.iso, offset_hours: entry.offset }, score: { overall: entry.score.overallScore, tier: entry.score.tier, safety_level: entry.score.safetyLevel, safety_flags: entry.score.safetyFlags, safety_reasons: entry.score.safetyReasons, parts: entry.score.parts },
    conditions: { wind_kmh: c.weather.windSpeed, wind_dir_compass: compass(c.weather.windDirection), wind_direction_deg: c.weather.windDirection, wind_gusts_kmh: c.weather.windGusts, swell_m: c.marine.swellWaveHeight, swell_period_s: c.marine.swellWavePeriod, swell_dir_compass: compass(c.marine.swellWaveDirection), wave_m: c.marine.waveHeight, wave_period_s: c.marine.wavePeriod, sea_temp_c: c.marine.seaSurfaceTemperature, air_temp_c: c.weather.temperature, pressure_hpa: c.weather.pressure, cloud_pct: c.weather.cloudCover, time_of_day: c.weather.timeOfDay },
    tide: { state: c.tide.state, level_m: c.tide.level, next_high: c.tide.nextHigh ? { iso: c.tide.nextHigh.timeIso, in_hours: c.tide.nextHigh.hoursAway, height_m: c.tide.nextHigh.height } : null, next_low: c.tide.nextLow ? { iso: c.tide.nextLow.timeIso, in_hours: c.tide.nextLow.hoursAway, height_m: c.tide.nextLow.height } : null },
    activeSpecies: entry.score.activeSpecies, recommended: fish ? guidePayload(fish) : null };
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => loadJSON<Lang>('sayad.lang', 'en'));
  const [bundle, setBundle] = useState<MarineBundle | null>(null);
  const [offset, setOffset] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>('port_jetty');
  const [layerMode, setLayerMode] = useState<FlowLayerMode>('wind');
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState('');
  const [aiOpen, setAiOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fishOpen, setFishOpen] = useState(false);
  const [spotsOpen, setSpotsOpen] = useState(() => typeof window === 'undefined' || window.innerWidth > 900);
  const [settings, setSettings] = useState<AiSettings>(() => loadJSON('sayad.aiSettings.v1', DEFAULT_SETTINGS));
  const [savedPins, setSavedPins] = useState<SavedPin[]>(() => loadJSON('sayad.pins.v1', []));
  const [customName, setCustomName] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [pendingPin, setPendingPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [focusFishId, setFocusFishId] = useState<string | null>(null);
  const [filterFishId, setFilterFishId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [aiPending, setAiPending] = useState(false);
  const [hudTop, setHudTop] = useState(76);
  const mapRef = useRef<MapHandle>(null);
  const topRef = useRef<HTMLElement>(null);
  const extraForecasts = useRef(new Map<string, SpotForecast>());
  const [extraTick, setExtraTick] = useState(0);
  const offsetRef = useRef(offset); offsetRef.current = offset;
  const bundleRef = useRef<MarineBundle | null>(null); bundleRef.current = bundle;
  const selectedRef = useRef(selectedId); selectedRef.current = selectedId;

  const t = useCallback((key: string, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);
  useEffect(() => { document.documentElement.lang = lang === 'ar' ? 'ar' : lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; saveJSON('sayad.lang', lang); }, [lang]);
  useEffect(() => { saveJSON('sayad.aiSettings.v1', settings); }, [settings]);
  useEffect(() => { saveJSON('sayad.pins.v1', savedPins); }, [savedPins]);
  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase.from('custom_spots').select('*').order('created_at', { ascending: true });
        if (cancelled || error || !data) return;
        const pins: SavedPin[] = data.map((r: any) => ({ id: r.id, name: r.name, notes: r.notes ?? '', lat: r.lat, lon: r.lon, savedAt: r.created_at ?? new Date().toISOString() }));
        setSavedPins(pins);
        saveJSON('sayad.pins.v1', pins);
      } catch { /* keep localStorage */ }
    })();
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    const el = topRef.current; if (!el) return;
    const measure = () => {
      const h = Math.round(el.getBoundingClientRect().height);
      setHudTop(h);
      document.documentElement.style.setProperty('--hud-top', `${h}px`);
    };
    measure(); const ro = new ResizeObserver(measure); ro.observe(el); window.addEventListener('resize', measure);
    return () => { ro.disconnect(); window.removeEventListener('resize', measure); };
  }, []);

  const nearestSpecies = useCallback((lat: number, lon: number) => {
    let best: Spot | null = null; let bestD = Infinity;
    for (const s of BASE_SPOTS) { const d = (s.lat - lat) ** 2 + (s.lon - lon) ** 2; if (d < bestD) { bestD = d; best = s; } }
    return best?.species;
  }, []);
  const savedSpots = useMemo(() => savedPins.map((p) => makeCustomSpot(p.lat, p.lon, { id: p.id, name: p.name, savedAt: p.savedAt, species: nearestSpecies(p.lat, p.lon) }) as Spot), [savedPins, nearestSpecies]);
  const allSpots = useMemo(() => [...BASE_SPOTS, ...savedSpots], [savedSpots]);

  const load = useCallback(async (keepOffset: boolean) => {
    setLoading(true);
    try {
      const spots = [...BASE_SPOTS, ...savedSpots];
      const fresh = await fetchMarineBundle(spots, bundleRef.current?.startIso);
      setBundle(fresh); saveCache(fresh); setErrorText(''); extraForecasts.current.clear();
      if (!keepOffset) setOffset(0);
    } catch (e) {
      const cached = loadCache();
      if (cached?.forecasts?.length) { setBundle(cached); setErrorText(e instanceof Error ? e.message : 'Offline'); }
      else setErrorText(e instanceof Error ? e.message : 'Could not load live data');
    } finally { setLoading(false); }
  }, [savedSpots]);

  useEffect(() => {
    const cached = loadCache();
    if ((cached?.forecasts?.length ?? 0) >= 8) setBundle(cached);
    void load(false);
    const id = window.setInterval(() => void load(true), 15 * 60 * 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const forecasts = useMemo(() => {
    const list: SpotForecast[] = [...(bundle?.forecasts ?? []), ...extraForecasts.current.values()];
    const seen = new Set<string>(); return list.filter((f) => !seen.has(f.spot.id) && seen.add(f.spot.id));
  }, [bundle, extraTick]);

  const scored = useMemo(() => forecasts.map((f) => scoreForecast(f, offset)), [forecasts, offset]);
  const filterFishObj = useMemo(() => (filterFishId ? FISH.find((f) => f.id === filterFishId) ?? null : null), [filterFishId]);
  const displayScored = useMemo(() => {
    if (!filterFishObj) return scored;
    return scored.map((e) => {
      const match = scoreSpeciesForSpot(e.spot, filterFishObj, e.conditions.marine, e.conditions.weather, e.conditions.tide) as any;
      const hazard = e.score.safetyLevel === 'DANGEROUS';
      const tier: 'green' | 'amber' | 'red' = hazard || match.score < 45 ? 'red' : match.score >= 75 ? 'green' : 'amber';
      return { ...e, score: { ...e.score, overallScore: match.score, tier, activeSpecies: [match, ...e.score.activeSpecies.filter((x) => x.speciesId !== match.speciesId)].slice(0, 3) } };
    });
  }, [scored, filterFishObj]);
  const ranked = useMemo(() => displayScored.filter((s) => !s.spot.custom).slice().sort((a, b) => b.score.overallScore - a.score.overallScore), [displayScored]);
  const savedScored = useMemo(() => displayScored.filter((s) => s.spot.custom && savedPins.some((p) => p.id === s.spot.id)), [displayScored, savedPins]);
  const selectedEntry = scored.find((s) => s.spot.id === selectedId) ?? null;
  const selectedSpotObj = selectedEntry?.spot ?? allSpots.find((s) => s.id === selectedId) ?? scored.find((s) => s.spot.id === selectedId)?.spot ?? null;
  const times = bundle?.forecasts[0]?.weatherSeries.time ?? [];
  const isStale = !!(bundle && Date.now() - new Date(bundle.fetchedAt).getTime() > 30 * 60 * 1000);
  const hasKey = !!(settings.provider === 'gemini' ? settings.geminiKey : settings.provider === 'nvidia' ? settings.nvidiaKey : settings.openrouterKey).trim();

  useEffect(() => {
    const sp = scored.find((s) => s.spot.id === selectedId);
    if (sp?.spot.custom) {
      const saved = savedPins.find((p) => p.id === sp.spot.id);
      setCustomName(saved?.name ?? sp.spot.name);
      setCustomNotes(saved?.notes ?? '');
    }
    setPinError(null);
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectSpot = useCallback((spot: Spot, fly = true) => {
    setSelectedId(spot.id);
    if (fly) mapRef.current?.flyTo(spot.lat, spot.lon, 12.6);
    if (typeof window !== 'undefined' && window.innerWidth <= 900) setSpotsOpen(false);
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
    const spot = saved ? makeCustomSpot(saved.lat, saved.lon, { id: saved.id, name: saved.name, savedAt: saved.savedAt, species: nearestSpecies(saved.lat, saved.lon) }) as Spot : makeCustomSpot(lat, lon, { species: nearestSpecies(lat, lon) }) as Spot;
    setSelectedId(spot.id); setCustomName(saved?.name ?? ''); setCustomNotes(saved?.notes ?? '');
    setPendingPin(true); setPinError(null);
    try { await ensureCustomForecast(spot); }
    catch { setPinError('load'); }
    finally { setPendingPin(false); }
  }, [savedPins, ensureCustomForecast, nearestSpecies]);

  const savePin = useCallback(() => {
    const sp = scored.find((s) => s.spot.id === selectedId)?.spot ?? allSpots.find((s) => s.id === selectedId);
    if (!sp?.custom || !customName.trim()) return;
    const pin: SavedPin = { id: sp.id, name: customName.trim(), notes: customNotes.trim(), lat: sp.lat, lon: sp.lon, savedAt: new Date().toISOString() };
    setSavedPins((prev) => { const rest = prev.filter((p) => p.id !== pin.id); return [...rest, pin]; });
    if (supabase) void supabase.from('custom_spots').upsert({ id: pin.id, name: pin.name, notes: pin.notes || null, lat: pin.lat, lon: pin.lon, created_at: pin.savedAt });
    const prevFc = extraForecasts.current.get(sp.id);
    if (prevFc) {
      extraForecasts.current.set(sp.id, { ...prevFc, spot: makeCustomSpot(sp.lat, sp.lon, { id: sp.id, name: pin.name }) as Spot });
      setExtraTick((n) => n + 1);
    }
    void load(true);
  }, [selectedId, customName, customNotes, scored, allSpots, load]);

  const deletePin = useCallback(() => {
    if (!selectedId) return;
    setSavedPins((prev) => prev.filter((p) => p.id !== selectedId));
    if (supabase) void supabase.from('custom_spots').delete().eq('id', selectedId);
    extraForecasts.current.delete(selectedId); setExtraTick((n) => n + 1);
    setSelectedId('port_jetty');
  }, [selectedId]);

  // ---- AI tools ----
  const executeTool = useCallback(async (name: string, args: any) => {
    if (name === 'set_forecast_hour') {
      const h = Math.max(0, Math.min(72, Math.round(Number(args?.hour_offset ?? 0) || 0)));
      setOffset(h); offsetRef.current = h;
      return { ok: true, hour_offset: h, iso: times[h] ?? null, message: `Timeline set to +${h}h` };
    }
    if (name === 'control_map') {
      const spotId = args?.select_spot_id ? String(args.select_spot_id) : null;
      const targetSpot = spotId ? (allSpots.find((s) => s.id === spotId) ?? resolveSpot(spotId, allSpots)) : null;
      const lat = Number(args?.lat ?? targetSpot?.lat); const lon = Number(args?.lon ?? targetSpot?.lon);
      if (args?.layer_mode === 'wind' || args?.layer_mode === 'swell' || args?.layer_mode === 'off') setLayerMode(args.layer_mode);
      if (targetSpot) setSelectedId(targetSpot.id);
      else if (Number.isFinite(lat) && Number.isFinite(lon)) setSelectedId(pinIdFor(lat, lon));
      if (Number.isFinite(lat) && Number.isFinite(lon)) mapRef.current?.flyTo(lat, lon, Number(args?.zoom) || 12.5);
      return { ok: true, moved: Number.isFinite(lat) && Number.isFinite(lon), lat: Number.isFinite(lat) ? lat : null, lon: Number.isFinite(lon) ? lon : null, zoom: Number(args?.zoom) || null, layer_mode: args?.layer_mode ?? layerMode, selected_spot_id: targetSpot?.id ?? spotId };
    }
    if (name === 'get_fish_guide') {
      const fish = resolveFish(String(args?.species_name ?? ''), FISH);
      return guidePayload(fish);
    }
    if (name === 'get_spot_live_report') {
      const raw = String(args?.spot_id_or_coords ?? '');
      const coords = parseCoords(raw);
      let spot: Spot | null = null;
      if (coords) {
        const id = pinIdFor(coords.lat, coords.lon);
        spot = (allSpots.find((s) => s.id === id) ?? makeCustomSpot(coords.lat, coords.lon, { id }) as Spot);
      } else {
        spot = allSpots.find((s) => s.id === raw) ?? resolveSpot(raw, allSpots);
      }
      if (!spot) return { ok: false, error: `Unknown spot "${raw}". Use a spot name or coordinates like "33.7135,-7.386".` };
      let fc: SpotForecast | null | undefined = forecasts.find((f) => f.spot.id === spot.id);
      if (!fc) { try { fc = await ensureCustomForecast(spot); } catch { fc = undefined; } }
      if (!fc) return { ok: false, error: `No live data for ${spot.name}. Check the connection and try again.` };
      return await reportPayload(scoreForecast(fc, offsetRef.current));
    }
    if (name === 'scan_all_mohammedia_spots') {
      const fish = args?.target_species ? resolveFish(String(args.target_species), FISH) : null;
      const style = args?.fishing_style ? String(args.fishing_style).toLowerCase() : '';
      const styleMatch = (s: Spot) => !style || s.terrain.includes(style) || s.type.toLowerCase().includes(style) || (style === 'rock' && s.rocky) || (style === 'breakwater' && s.terrain === 'breakwater');
      const rows = scored.filter((e) => !e.spot.custom && styleMatch(e.spot)).map((e) => {
        let speciesMatch: any = null;
        if (fish) { const cand = scoreSpeciesForSpot(e.spot, fish, e.conditions.marine, e.conditions.weather, e.conditions.tide); speciesMatch = { species_id: fish.id, species: fish.nameEn, score: cand.score, reason: cand.reason }; }
        return { spot_id: e.spot.id, name: e.spot.name, short_name: e.spot.shortName, coords: { lat: e.spot.lat, lon: e.spot.lon }, terrain: e.spot.terrain, overall_score: e.score.overallScore, tier: e.score.tier, safety_level: e.score.safetyLevel, species_match: speciesMatch, wind_kmh: Math.round(e.conditions.weather.windSpeed), swell_m: Number(e.conditions.marine.swellWaveHeight.toFixed(1)), tide: e.conditions.tide.state };
      });
      rows.sort((a, b) => (b.species_match?.score ?? b.overall_score) - (a.species_match?.score ?? a.overall_score));
      return { ok: true, ranked_for: fish ? fish.nameEn : null, style: style || null, iso: times[offsetRef.current] ?? null, leaderboard: rows };
    }
    return { ok: false, error: `Unknown tool ${name}` };
  }, [allSpots, forecasts, scored, times, ensureCustomForecast, layerMode]);

  const aiContext = useMemo(() => {
    const top = ranked.slice(0, 3).map((r) => `${r.spot.shortName}: ${r.score.overallScore}/100, ${r.score.safetyLevel}, wind ${Math.round(r.conditions.weather.windSpeed)} km/h, swell ${r.conditions.marine.swellWaveHeight.toFixed(1)} m/${Math.round(r.conditions.marine.swellWavePeriod)} s, tide ${r.conditions.tide.state}`).join('; ');
    return `Language: ${lang}. Timeline offset: +${offset}h (${times[offset] ?? 'no data'}). Selected spot: ${selectedEntry?.spot.name ?? 'none'}. Data updated: ${bundle?.fetchedAt ?? 'unknown'}. Top spots now: ${top || 'no data yet'}.`;
  }, [lang, offset, times, ranked, selectedEntry, bundle]);

  const sendChat = useCallback(async (text: string, intent?: string) => {
    const clean = text.trim(); if (!clean || aiPending) return;
    const userMsg: ChatMessage = { id: `${Date.now()}-u`, role: 'user', text: clean };
    const history = messages;
    setMessages((m) => [...m, userMsg]); setAiPending(true); setAiOpen(true);
    try {
      let result: any;
      if (hasKey) {
        try { result = await runAgentTurn({ settings, history, userMessage: clean, context: aiContext, executeTool }); }
        catch (e: any) { if (e?.message === 'NO_API_KEY') result = await (runLocalGuide as any)({ intent, userMessage: clean, executeTool, fishList: FISH, spotList: BASE_SPOTS, tomorrowDawnOffset: offsetForDayHour(times, 1, 6) }); else throw e; }
      } else {
        result = await (runLocalGuide as any)({ intent, userMessage: clean, executeTool, fishList: FISH, spotList: BASE_SPOTS, tomorrowDawnOffset: offsetForDayHour(times, 1, 6) });
      }
      setMessages((m) => [...m, { id: `${Date.now()}-a`, role: 'assistant', text: String(result?.text ?? ''), trace: result?.trace, local: !!result?.local }]);
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      setMessages((m) => [...m, { id: `${Date.now()}-e`, role: 'assistant', text: `${t('ai.errorPrefix')} ${detail}`, error: true }]);
    } finally { setAiPending(false); }
  }, [aiPending, messages, hasKey, settings, aiContext, executeTool, times, t]);

  const markers = useMemo(() => displayScored.map((e) => ({ id: e.spot.id, label: spotShort(e.spot, lang), lat: e.spot.lat, lon: e.spot.lon, score: e.score.overallScore, tier: e.score.tier, safetyLevel: e.score.safetyLevel, selected: e.spot.id === selectedId, custom: !!e.spot.custom, depthBand: e.spot.depthBand ?? 'unknown' })), [displayScored, lang, selectedId]);
  const markersKey = useMemo(() => markers.map((m) => `${m.id}:${m.score}:${m.tier}:${m.selected ? 1 : 0}`).join('|') + `|${lang}|${filterFishId || ''}`, [markers, lang, filterFishId]);
  const savedSel = savedPins.find((p) => p.id === selectedId);
  const isSavedPin = !!savedSel;
  const customDirty = !!selectedEntry?.spot.custom && (!savedSel || savedSel.name !== customName.trim() || (savedSel.notes ?? '') !== customNotes.trim());

  return (
    <div className={`app ${aiOpen ? 'ai-open' : ''} ${spotsOpen ? 'spots-open' : ''}`}>
      <MapView ref={mapRef} markers={markers} markersKey={markersKey} selectedId={selectedId} onSelect={(id) => { const s = scored.find((e) => e.spot.id === id)?.spot ?? allSpots.find((x) => x.id === id); if (s) selectSpot(s, false); else setSelectedId(id); }} onPickPoint={handlePickPoint} windGrid={bundle?.windGrid ?? null} swellGrid={bundle?.swellGrid ?? null} layerMode={layerMode} hourOffset={offset} aiOpen={aiOpen} hudTop={hudTop} t={t} />
      <TopBar ref={topRef} lang={lang} ticker={selectedEntry?.conditions ?? ranked[0]?.conditions ?? null} spotLabel={selectedEntry ? spotShort(selectedEntry.spot, lang) : ''} layerMode={layerMode} onLayerMode={setLayerMode} onLang={setLang} onOpenSettings={() => setSettingsOpen(true)} onToggleAi={() => setAiOpen((v) => !v)} onToggleSpots={() => setSpotsOpen((v) => !v)} onOpenFish={() => { setFocusFishId(null); setFishOpen(true); }} onRefresh={() => void load(true)} aiOpen={aiOpen} hasKey={hasKey} loading={loading} hasData={!!bundle} isStale={isStale} lastUpdatedIso={bundle?.fetchedAt ?? null} errorText={errorText} />
      <FishFilterBar lang={lang} fishList={FISH} activeFishId={filterFishId} onSelectFish={setFilterFishId} />
      {spotsOpen && <aside className="spots-panel"><SpotList lang={lang} t={t} ranked={ranked} saved={savedScored} fishList={FISH} selectedId={selectedId} onSelect={(spot) => selectSpot(spot)} onClose={() => setSpotsOpen(false)} /></aside>}
      {selectedSpotObj && (
        <aside className="detail-panel">
          <SpotDetail lang={lang} t={t} fishList={FISH} spot={selectedSpotObj} forecast={forecasts.find((f) => f.spot.id === selectedSpotObj.id) ?? null} entry={selectedEntry} offset={offset} pendingPin={pendingPin} pinError={pinError} onRetryPin={() => { if (selectedEntry?.spot.custom) void ensureCustomForecast(selectedEntry.spot).catch(() => setPinError('load')); }} onClose={() => setSelectedId('')} onOffset={setOffset} customName={customName} onCustomName={setCustomName} customNotes={customNotes} onCustomNotes={setCustomNotes} onSavePin={savePin} onDeletePin={deletePin} isSavedPin={isSavedPin} customDirty={customDirty} onOpenFish={(fishId) => { setFocusFishId(fishId ?? null); setFishOpen(true); }} />
        </aside>
      )}
      {!selectedSpotObj && !loading && <div className="no-data-banner glass">{t('status.noData')} <button type="button" className="ghost-btn" onClick={() => void load(false)}>{t('status.retry')}</button></div>}
      <div className="timeline-wrap"><Timeline lang={lang} t={t} times={times} offset={offset} onChange={setOffset} layerMode={layerMode} /></div>
      <CopilotDrawer open={aiOpen} lang={lang} t={t} messages={messages} pending={aiPending} onClose={() => setAiOpen(false)} onSend={sendChat} onClear={() => setMessages([])} />
      <SettingsModal open={settingsOpen} lang={lang} t={t} settings={settings} onClose={() => setSettingsOpen(false)} onSave={setSettings} />
      {fishOpen && <FishDataPage lang={lang} t={t} fishList={FISH} initialFishId={focusFishId} onFilterOnMap={(id) => { setFilterFishId(id); setSpotsOpen(true); }} onClose={() => { setFishOpen(false); setFocusFishId(null); }} />}
    </div>
  );
}
