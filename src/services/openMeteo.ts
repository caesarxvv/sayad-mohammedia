import { MOHAMMEDIA_BOUNDS } from '../data/mohammediaSpots';
import { debugLog } from '../utils/debug';
import type {
  DailySeries,
  FlowCell,
  FlowGrid,
  FlowMode,
  MarineBundle,
  MarineSeries,
  Spot,
  SpotForecast,
  WeatherSeries,
} from '../types';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const MARINE_URL = 'https://marine-api.open-meteo.com/v1/marine';
const TZ = 'Africa/Casablanca';
const FORECAST_DAYS = 4;
export const WINDOW_HOURS = 73;
const CACHE_KEY = 'sayad.marine.cache.v1';
const REQUEST_TIMEOUT_MS = 25000;

const WEATHER_VARS =
  'temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,surface_pressure,cloud_cover,precipitation';
const MARINE_VARS =
  'wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_period,swell_wave_direction,sea_surface_temperature,sea_level_height_msl,ocean_current_velocity,ocean_current_direction';

type NumArray = Array<number | null>;
type RawHourly = Record<string, NumArray | string[] | undefined>;
type RawLocation = {
  hourly?: RawHourly;
  daily?: { time?: string[]; sunrise?: string[]; sunset?: string[] };
};

/** Spatial grid covering the whole Moroccan coast for the particle flow layer. */
export const FLOW_GRID_LATS = [21, 23, 25, 27, 29, 31, 33, 35];
export const FLOW_GRID_LONS = [-17, -15, -13, -11, -9, -7, -5, -3, -1];

function query(params: Record<string, string | number>): string {
  return Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&');
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function getJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const host = (() => {
    try {
      return new URL(url).hostname;
    } catch {
      return 'open-meteo';
    }
  })();
  try {
    let res: Response;
    try {
      res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error('Open-Meteo did not answer in time.');
      }
      throw new Error('Open-Meteo is unreachable. Check your internet connection.');
    }
    if (!res.ok) {
      let detail = '';
      try {
        const body = (await res.json()) as { reason?: string; error?: boolean };
        detail = body?.reason ? ` (${body.reason})` : '';
      } catch {
        // Ignore a non-JSON error body.
      }
      if (res.status === 429) {
        throw new Error('Open-Meteo is busy (429). Please try again in a minute.');
      }
      throw new Error(`Open-Meteo error ${res.status}${detail}.`);
    }
    return (await res.json()) as T;
  } catch (err) {
    debugLog('http', `${host} request failed`, err instanceof Error ? err.message : String(err), 'warn');
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

/** Run a request function with retries and debug timing. */
async function withRetry<T>(label: string, fn: () => Promise<T>, attempts = 2): Promise<T> {
  let lastErr: unknown;
  for (let i = 1; i <= attempts; i++) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    try {
      const out = await fn();
      const ms = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
      debugLog('open-meteo', `${label} ok in ${ms} ms`, `attempt ${i}/${attempts}`);
      return out;
    } catch (err) {
      lastErr = err;
      const ms = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
      debugLog('open-meteo', `${label} failed after ${ms} ms`, err instanceof Error ? err.message : String(err), 'error');
      // Wait longer when Open-Meteo rate-limits us.
      const rateLimited = err instanceof Error && err.message.includes('(429)');
      if (i < attempts) await wait(rateLimited ? 3000 : 700 * i);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(`${label} failed.`);
}

function buildSpotUrls(spots: Spot[]): { forecastUrl: string; marineUrl: string } {
  const latList = spots.map((s) => s.lat).join(',');
  const lonList = spots.map((s) => s.lon).join(',');
  return {
    forecastUrl: `${FORECAST_URL}?${query({
      latitude: latList,
      longitude: lonList,
      hourly: WEATHER_VARS,
      daily: 'sunrise,sunset',
      wind_speed_unit: 'kmh',
      timezone: TZ,
      forecast_days: FORECAST_DAYS,
    })}`,
    marineUrl: `${MARINE_URL}?${query({
      latitude: latList,
      longitude: lonList,
      hourly: MARINE_VARS,
      timezone: TZ,
      forecast_days: FORECAST_DAYS,
    })}`,
  };
}

function parseSpotsForecast(
  spots: Spot[],
  forecastRaw: RawLocation | RawLocation[],
  marineRaw: RawLocation | RawLocation[],
  startIso?: string,
): { forecasts: SpotForecast[]; startIso: string } {
  const fList = asList(forecastRaw);
  const mList = asList(marineRaw);
  if (fList.length !== spots.length) throw new Error('Open-Meteo returned an unexpected number of locations.');

  const firstTimes = strArr(fList[0]?.hourly, 'time');
  if (!firstTimes.length) throw new Error('Open-Meteo returned no hourly forecast.');
  const startIdx = startIso ? Math.max(0, firstTimes.findIndex((t) => t.startsWith(startIso))) : findStartIndex(firstTimes);
  const actualStart = startIso && firstTimes[startIdx]?.startsWith(startIso) ? startIso : '';
  const start = actualStart ? startIdx : startIso ? findStartIndex(firstTimes) : startIdx;
  const count = Math.max(1, Math.min(WINDOW_HOURS, firstTimes.length - start));
  const time = firstTimes.slice(start, start + count);

  const forecasts: SpotForecast[] = spots.map((spot, i) => {
    const fh = fList[i]?.hourly;
    const mh = mList[i]?.hourly;
    const wTimes = strArr(fh, 'time');
    const mTimes = strArr(mh, 'time');
    const mIndex = new Map(mTimes.map((t, idx) => [t, idx]));
    const wIdx = time.map((t) => wTimes.indexOf(t));
    const mIdx = time.map((t, k) => {
      const exact = mIndex.get(t);
      if (exact !== undefined) return exact;
      const wi = wIdx[k];
      return mTimes.length ? clampHour(wi >= 0 ? wi : start + k, mTimes.length) : 0;
    });

    const weatherSeries: WeatherSeries = {
      time,
      temperature: wIdx.map((idx) => numAt(fh, 'temperature_2m', idx, 0)),
      windSpeed: wIdx.map((idx) => numAt(fh, 'wind_speed_10m', idx, 0)),
      windDirection: wIdx.map((idx) => numAt(fh, 'wind_direction_10m', idx, 0)),
      windGusts: wIdx.map((idx) => numAt(fh, 'wind_gusts_10m', idx, 0)),
      pressure: wIdx.map((idx) => numAt(fh, 'surface_pressure', idx, 0)),
      cloudCover: wIdx.map((idx) => numAt(fh, 'cloud_cover', idx, 0)),
      precipitation: wIdx.map((idx) => numAt(fh, 'precipitation', idx, 0)),
      weatherCode: wIdx.map((idx) => numAt(fh, 'weather_code', idx, 0)),
    };

    const wavePeriod = mIdx.map((idx) => numAt(mh, 'wave_period', idx, 0));
    const waveDirection = mIdx.map((idx) => numAt(mh, 'wave_direction', idx, 0));
    const marineSeries: MarineSeries = {
      time,
      waveHeight: mIdx.map((idx) => numAt(mh, 'wave_height', idx, 0)),
      waveDirection,
      wavePeriod,
      swellWaveHeight: mIdx.map((idx) => numAt(mh, 'swell_wave_height', idx, 0)),
      swellWavePeriod: mIdx.map((idx, k) => numAt(mh, 'swell_wave_period', idx, wavePeriod[k])),
      swellWaveDirection: mIdx.map((idx, k) => numAt(mh, 'swell_wave_direction', idx, waveDirection[k])),
      seaSurfaceTemperature: mIdx.map((idx) => numAt(mh, 'sea_surface_temperature', idx, 0)),
      seaLevelHeightMsl: mIdx.map((idx) => numAt(mh, 'sea_level_height_msl', idx, 0)),
      oceanCurrentVelocity: mIdx.map((idx) => numAt(mh, 'ocean_current_velocity', idx, 0)),
      oceanCurrentDirection: mIdx.map((idx) => numAt(mh, 'ocean_current_direction', idx, 0)),
    };

    const dailyRaw = fList[i]?.daily;
    const daily: DailySeries = {
      time: dailyRaw?.time ?? [],
      sunrise: dailyRaw?.sunrise ?? [],
      sunset: dailyRaw?.sunset ?? [],
    };

    return { spot, weatherSeries, marineSeries, daily };
  });

  return { forecasts, startIso: time[0] };
}

function asList<T>(data: T | T[]): T[] {
  return Array.isArray(data) ? data : [data];
}

function moroccoNowKey(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:00`;
}

function findStartIndex(times: string[], key?: string): number {
  if (!times.length) return 0;
  const wanted = key || moroccoNowKey();
  let idx = times.findIndex((t) => t.startsWith(wanted));
  if (idx < 0) idx = times.findIndex((t) => t >= wanted);
  if (idx < 0) idx = Math.max(0, times.length - WINDOW_HOURS);
  const maxStart = Math.max(0, times.length - WINDOW_HOURS);
  return Math.max(0, Math.min(idx, maxStart));
}

function numAt(hourly: RawHourly | undefined, key: string, index: number, fallback = 0): number {
  const arr = hourly?.[key] as NumArray | undefined;
  const v = arr?.[index];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function strArr(hourly: RawHourly | undefined, key: string): string[] {
  const arr = hourly?.[key] as string[] | undefined;
  return Array.isArray(arr) ? arr : [];
}

function clampHour(h: number, length: number): number {
  if (length <= 0) return 0;
  return Math.max(0, Math.min(length - 1, Math.round(h)));
}

/** Weather + marine forecast for one or more spots, sliced to a 73-hour window starting now (or startIso). */
export async function fetchSpotsForecast(spots: Spot[], startIso?: string): Promise<{ forecasts: SpotForecast[]; startIso: string }> {
  if (!spots.length) return { forecasts: [], startIso: startIso || moroccoNowKey() };
  const { forecastUrl, marineUrl } = buildSpotUrls(spots);

  try {
    const { forecastRaw, marineRaw } = await withRetry(`spots x${spots.length}`, async () => {
      const [f, m] = await Promise.all([
        getJson<RawLocation | RawLocation[]>(forecastUrl),
        getJson<RawLocation | RawLocation[]>(marineUrl),
      ]);
      return { forecastRaw: f, marineRaw: m };
    });
    return parseSpotsForecast(spots, forecastRaw, marineRaw, startIso);
  } catch (combinedErr) {
    debugLog('open-meteo', 'Batch request failed. Trying one request per spot.', combinedErr instanceof Error ? combinedErr.message : String(combinedErr), 'warn');
  }

  // Fallback: ask for each spot on its own so one bad coordinate cannot block all data.
  const results = await Promise.allSettled(
    spots.map(async (spot) => {
      const urls = buildSpotUrls([spot]);
      const { forecastRaw, marineRaw } = await withRetry(`spot ${spot.id}`, async () => {
        const [f, m] = await Promise.all([
          getJson<RawLocation | RawLocation[]>(urls.forecastUrl),
          getJson<RawLocation | RawLocation[]>(urls.marineUrl),
        ]);
        return { forecastRaw: f, marineRaw: m };
      }, 1);
      return parseSpotsForecast([spot], forecastRaw, marineRaw, startIso);
    }),
  );
  const ok = results.filter((r): r is PromiseFulfilledResult<{ forecasts: SpotForecast[]; startIso: string }> => r.status === 'fulfilled');
  if (!ok.length) {
    const first = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    throw first ? (first.reason instanceof Error ? first.reason : new Error(String(first.reason))) : new Error('Open-Meteo forecasts are unavailable.');
  }
  debugLog('open-meteo', `Per-spot fallback recovered ${ok.length}/${spots.length} spots.`);
  return { forecasts: ok.flatMap((r) => r.value.forecasts), startIso: ok[0].value.startIso };
}

/** Fetch a vector grid across the Moroccan coast for wind or swell, aligned to the same 73-hour window. */
export async function fetchFlowGrid(mode: FlowMode, startIso?: string): Promise<FlowGrid> {
  const lats: number[] = [];
  const lons: number[] = [];
  for (const lat of FLOW_GRID_LATS) {
    for (const lon of FLOW_GRID_LONS) {
      lats.push(lat);
      lons.push(lon);
    }
  }
  const base = {
    latitude: lats.join(','),
    longitude: lons.join(','),
    timezone: TZ,
    forecast_days: FORECAST_DAYS,
  };
  const url =
    mode === 'wind'
      ? `${FORECAST_URL}?${query({ ...base, hourly: 'wind_speed_10m,wind_direction_10m', wind_speed_unit: 'kmh' })}`
      : `${MARINE_URL}?${query({
          ...base,
          hourly: 'swell_wave_height,swell_wave_direction,swell_wave_period,wave_height,wave_direction,wave_period',
        })}`;

  const raw = await getJson<RawLocation | RawLocation[]>(url);
  const list = asList(raw);
  const times = strArr(list[0]?.hourly, 'time');
  if (!times.length) throw new Error('Open-Meteo returned no flow grid.');
  let start = startIso ? times.findIndex((t) => t.startsWith(startIso)) : -1;
  if (start < 0) start = findStartIndex(times, startIso);
  const count = Math.max(1, Math.min(WINDOW_HOURS, times.length - start));
  const windowTimes = times.slice(start, start + count);

  const cells: FlowCell[] = list.map((loc) => {
    const h = loc.hourly;
    const u: number[] = [];
    const v: number[] = [];
    const mag: number[] = [];
    for (let k = 0; k < count; k++) {
      const idx = start + k;
      let strength: number;
      let fromDir: number;
      if (mode === 'wind') {
        strength = numAt(h, 'wind_speed_10m', idx, 0);
        fromDir = numAt(h, 'wind_direction_10m', idx, 0);
      } else {
        strength = numAt(h, 'swell_wave_height', idx, numAt(h, 'wave_height', idx, 0));
        fromDir = numAt(h, 'swell_wave_direction', idx, numAt(h, 'wave_direction', idx, 0));
      }
      // Meteorological direction is where the flow comes FROM. Particles move towards fromDir + 180.
      const toRad = ((fromDir + 180) * Math.PI) / 180;
      u.push(strength * Math.sin(toRad));
      v.push(strength * Math.cos(toRad));
      mag.push(strength);
    }
    return { u, v, mag };
  });

  const expectedCells = FLOW_GRID_LATS.length * FLOW_GRID_LONS.length;
  if (cells.length !== expectedCells) throw new Error('Open-Meteo returned an incomplete flow grid.');
  return { mode, lats: [...FLOW_GRID_LATS], lons: [...FLOW_GRID_LONS], times: windowTimes, cells };
}

/** One call for everything the map needs: all spots and the wind grid. The swell grid is fetched only when the swell layer is used. */
export async function fetchMarineBundle(spots: Spot[], startIso?: string, opts?: { swell?: boolean }): Promise<MarineBundle> {
  debugLog('open-meteo', `Fetching ${spots.length} spots`, startIso ? `start ${startIso}` : 'start now');
  const { forecasts, startIso: start } = await fetchSpotsForecast(spots, startIso);
  const wantSwell = opts?.swell === true;
  const [wind, swell] = await Promise.allSettled([
    fetchFlowGrid('wind', start),
    wantSwell ? fetchFlowGrid('swell', start) : Promise.resolve(null),
  ]);
  if (wind.status === 'rejected') debugLog('open-meteo', 'Wind flow grid unavailable — map particles will skip wind.', wind.reason instanceof Error ? wind.reason.message : String(wind.reason), 'warn');
  if (swell.status === 'rejected') debugLog('open-meteo', 'Swell flow grid unavailable — map particles will skip swell.', swell.reason instanceof Error ? swell.reason.message : String(swell.reason), 'warn');
  debugLog('open-meteo', `Bundle ready: ${forecasts.length} spots`, {
    windGrid: wind.status === 'fulfilled',
    swellGrid: swell.status === 'fulfilled',
    startIso: start,
  });
  return {
    forecasts,
    windGrid: wind.status === 'fulfilled' ? wind.value : null,
    swellGrid: swell.status === 'fulfilled' ? swell.value : null,
    startIso: start,
    fetchedAt: new Date().toISOString(),
  };
}

// ---- Local cache: keeps the last good data so the app still works offline or if Open-Meteo rate-limits. ----

export function saveCache(bundle: MarineBundle): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(bundle));
  } catch {
    // Storage may be full or blocked (private mode). The app still works without the cache.
  }
}

export function loadCache(): MarineBundle | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MarineBundle;
    if (!parsed || !Array.isArray(parsed.forecasts) || !parsed.forecasts.length || !parsed.startIso) return null;
    return parsed;
  } catch {
    return null;
  }
}

export { MOHAMMEDIA_BOUNDS };


const ELEVATION_URL = 'https://api.open-meteo.com/v1/elevation';
const elevCache = new Map<string, number>();

/** Ground elevation at a point, used by the AI spot report (may be null offline). */
export async function fetchElevation(lat: number, lon: number): Promise<number | null> {
  const key = `${Number(lat).toFixed(5)},${Number(lon).toFixed(5)}`;
  if (elevCache.has(key)) return elevCache.get(key) ?? null;
  try {
    const res = await fetch(`${ELEVATION_URL}?latitude=${encodeURIComponent(String(lat))}&longitude=${encodeURIComponent(String(lon))}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { elevation?: number[] };
    const v = Array.isArray(data?.elevation) ? data.elevation[0] : null;
    if (typeof v === 'number' && Number.isFinite(v)) {
      elevCache.set(key, v);
      return v;
    }
    return null;
  } catch {
    return null;
  }
}
