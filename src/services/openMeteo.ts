import { MOHAMMEDIA_BOUNDS } from '../data/mohammediaSpots';
import { debugLog } from '../utils/debug';
import { predictHarmonicTideAtIso } from '../utils/solunar';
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
  'temperature_2m,apparent_temperature,relative_humidity_2m,dew_point_2m,visibility,uv_index,wind_speed_10m,wind_direction_10m,wind_gusts_10m,surface_pressure,cloud_cover,precipitation,weather_code';
const MARINE_VARS =
  'wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_period,swell_wave_direction,sea_surface_temperature,sea_level_height_msl,ocean_current_velocity,ocean_current_direction';

type NumArray = Array<number | null>;
type RawHourly = Record<string, NumArray | string[] | undefined>;
type RawLocation = {
  hourly?: RawHourly;
  daily?: { time?: string[]; sunrise?: string[]; sunset?: string[] };
};

/** Spatial grid covering all of Morocco: Atlantic (Lagouira/Dakhla to Tangier), Strait of Gibraltar, and Mediterranean (Saidia). */
export const FLOW_GRID_LATS = [20.5, 22.5, 24.5, 26.5, 28.5, 30.5, 32.5, 34.5, 36.5];
export const FLOW_GRID_LONS = [-18, -16, -14, -12, -10, -8, -6, -4, -2, -1];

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
      apparentTemperature: wIdx.map((idx) => numAt(fh, 'apparent_temperature', idx, numAt(fh, 'temperature_2m', idx, 0))),
      humidity: wIdx.map((idx) => numAt(fh, 'relative_humidity_2m', idx, 70)),
      dewPoint: wIdx.map((idx) => numAt(fh, 'dew_point_2m', idx, 12)),
      visibility: wIdx.map((idx) => Math.round((numAt(fh, 'visibility', idx, 10000) / 1000) * 10) / 10),
      uvIndex: wIdx.map((idx) => numAt(fh, 'uv_index', idx, 0)),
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
      seaLevelHeightMsl: time.map((t) => predictHarmonicTideAtIso(t, spot.lon)),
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

/** Fetch one chunk (<=25 spots) from Open-Meteo with per-spot fallback. */
async function fetchSpotChunk(chunk: Spot[], startIso?: string): Promise<{ forecasts: SpotForecast[]; startIso: string }> {
  const { forecastUrl, marineUrl } = buildSpotUrls(chunk);
  try {
    const { forecastRaw, marineRaw } = await withRetry(`spots x${chunk.length}`, async () => {
      const [f, m] = await Promise.all([
        getJson<RawLocation | RawLocation[]>(forecastUrl),
        getJson<RawLocation | RawLocation[]>(marineUrl),
      ]);
      return { forecastRaw: f, marineRaw: m };
    });
    return parseSpotsForecast(chunk, forecastRaw, marineRaw, startIso);
  } catch (combinedErr) {
    debugLog('open-meteo', `Chunk x${chunk.length} failed. Trying per-spot fallback.`, combinedErr instanceof Error ? combinedErr.message : String(combinedErr), 'warn');
  }

  const results = await Promise.allSettled(
    chunk.map(async (spot) => {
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
  debugLog('open-meteo', `Per-spot fallback recovered ${ok.length}/${chunk.length} cells.`);
  return { forecasts: ok.flatMap((r) => r.value.forecasts), startIso: ok[0].value.startIso };
}

/** Weather + marine forecast for one or more spots, deduplicated by 10km cell and chunked cleanly for fast loads. */
export async function fetchSpotsForecast(spots: Spot[], startIso?: string): Promise<{ forecasts: SpotForecast[]; startIso: string }> {
  if (!spots.length) return { forecasts: [], startIso: startIso || moroccoNowKey() };

  // Deduplicate nearby sub-spots sharing the same 10 km grid cell so 80+ spots only query unique coastal cells.
  const cellGroups = new Map<string, Spot[]>();
  for (const s of spots) {
    const key = s.cell_id || `${s.lat.toFixed(1)}_${s.lon.toFixed(1)}`;
    const list = cellGroups.get(key);
    if (list) list.push(s);
    else cellGroups.set(key, [s]);
  }
  const representatives = Array.from(cellGroups.values()).map((g) => g[0]);
  const CHUNK_SIZE = 25;
  const chunks: Spot[][] = [];
  for (let i = 0; i < representatives.length; i += CHUNK_SIZE) {
    chunks.push(representatives.slice(i, i + CHUNK_SIZE));
  }

  const chunkResults = await Promise.allSettled(chunks.map((c) => fetchSpotChunk(c, startIso)));
  const okChunks = chunkResults.filter(
    (r): r is PromiseFulfilledResult<{ forecasts: SpotForecast[]; startIso: string }> => r.status === 'fulfilled',
  );
  if (!okChunks.length) {
    const first = chunkResults.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    throw first ? (first.reason instanceof Error ? first.reason : new Error(String(first.reason))) : new Error('Open-Meteo forecasts are unavailable.');
  }

  const resolvedStart = okChunks[0].value.startIso;
  const forecastByRepId = new Map<string, SpotForecast>();
  for (const chunk of okChunks) {
    for (const fc of chunk.value.forecasts) {
      forecastByRepId.set(fc.spot.id, fc);
    }
  }

  // Fan each cell's forecast back out to every sub-spot inside that cell in original spot order.
  const allForecasts: SpotForecast[] = [];
  for (const group of cellGroups.values()) {
    const repFc = forecastByRepId.get(group[0].id);
    if (!repFc) continue;
    for (const spot of group) {
      allForecasts.push(spot.id === repFc.spot.id ? repFc : { ...repFc, spot });
    }
  }

  return { forecasts: allForecasts, startIso: resolvedStart };
}

/** Check if an hourly series has any finite numeric value at index idx. */
function rawNumAt(hourly: RawHourly | undefined, key: string, index: number): number | null {
  const arr = hourly?.[key] as NumArray | undefined;
  const v = arr?.[index];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/**
 * Diffuse ocean swell/current vectors into adjacent land cells so bilinear interpolation
 * along the Moroccan coastline, Strait of Gibraltar, and bays never collapses to zero.
 * Returns a smooth per-cell seaMask (1 = ocean, 0.55 = 1-step coastal margin, 0 = deep inland).
 */
function diffuseCoastalMarineGrid(
  cells: FlowCell[],
  oceanFlags: Uint8Array,
  rows: number,
  cols: number,
  count: number,
): number[] {
  const known = new Uint8Array(oceanFlags);
  const seaMask = new Array<number>(rows * cols).fill(0);
  for (let i = 0; i < known.length; i++) {
    if (known[i]) seaMask[i] = 1;
  }

  // 4 passes cover the entire coastal shelf & bays cleanly without runtime cost.
  for (let pass = 0; pass < 4; pass++) {
    const nextKnown = new Uint8Array(known);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        if (known[idx]) continue;
        const neighbors: number[] = [];
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
            const nIdx = nr * cols + nc;
            if (known[nIdx]) neighbors.push(nIdx);
          }
        }
        if (!neighbors.length) continue;
        const cell = cells[idx];
        const inv = 1 / neighbors.length;
        for (let k = 0; k < count; k++) {
          let su = 0;
          let sv = 0;
          let sm = 0;
          for (let j = 0; j < neighbors.length; j++) {
            const nc = cells[neighbors[j]];
            su += nc.u[k];
            sv += nc.v[k];
            sm += nc.mag[k];
          }
          cell.u[k] = su * inv;
          cell.v[k] = sv * inv;
          cell.mag[k] = sm * inv;
        }
        nextKnown[idx] = 1;
        // Pass 0 is directly adjacent to ocean (harbors, straits, coastline) — keep it active for particles.
        if (pass === 0) seaMask[idx] = 0.55;
      }
    }
    known.set(nextKnown);
  }
  return seaMask;
}

/** Synthesize a fallback Morocco wind flow grid via IDW interpolation from live spot forecasts so wind particles never go blank. */
function synthesizeWindGridFromForecasts(forecasts: SpotForecast[], _startIso: string): FlowGrid | null {
  if (!forecasts.length) return null;
  const times = forecasts[0].weatherSeries.time;
  const count = times.length;
  if (!count) return null;

  const spotPts = forecasts.map((fc) => {
    const ws = fc.weatherSeries;
    const u = new Array<number>(count);
    const v = new Array<number>(count);
    const mag = new Array<number>(count);
    for (let k = 0; k < count; k++) {
      const spd = ws.windSpeed[k] ?? 0;
      const fromDir = ws.windDirection[k] ?? 0;
      const toRad = ((fromDir + 180) * Math.PI) / 180;
      u[k] = spd * Math.sin(toRad);
      v[k] = spd * Math.cos(toRad);
      mag[k] = spd;
    }
    return { lat: fc.spot.lat, lon: fc.spot.lon, u, v, mag };
  });

  const cells: FlowCell[] = [];
  for (const lat of FLOW_GRID_LATS) {
    for (const lon of FLOW_GRID_LONS) {
      const u = new Array<number>(count).fill(0);
      const v = new Array<number>(count).fill(0);
      const mag = new Array<number>(count).fill(0);
      let wSum = 0;
      const weights = spotPts.map((pt) => {
        const d2 = (pt.lat - lat) ** 2 + (pt.lon - lon) ** 2;
        const w = 1 / (d2 + 0.35);
        wSum += w;
        return w;
      });
      const invW = wSum > 0 ? 1 / wSum : 1;
      for (let k = 0; k < count; k++) {
        let su = 0;
        let sv = 0;
        let sm = 0;
        for (let i = 0; i < spotPts.length; i++) {
          const w = weights[i] * invW;
          su += spotPts[i].u[k] * w;
          sv += spotPts[i].v[k] * w;
          sm += spotPts[i].mag[k] * w;
        }
        u[k] = su;
        v[k] = sv;
        mag[k] = Math.max(sm * 0.65, Math.hypot(su, sv));
      }
      cells.push({ u, v, mag });
    }
  }
  return {
    mode: 'wind',
    lats: [...FLOW_GRID_LATS],
    lons: [...FLOW_GRID_LONS],
    times: times.slice(0, count),
    cells,
  };
}

/** Fetch a vector grid across the Moroccan coast for wind or swell/tide currents, chunked & retried for high reliability. */
export async function fetchFlowGrid(mode: FlowMode, startIso?: string): Promise<FlowGrid> {
  const coords: Array<{ lat: number; lon: number }> = [];
  for (const lat of FLOW_GRID_LATS) {
    for (const lon of FLOW_GRID_LONS) {
      coords.push({ lat, lon });
    }
  }

  // Split 90-point grid into 2 lightweight 45-point requests so Open-Meteo never rejects or rate-limits a single giant query.
  const half = Math.ceil(coords.length / 2);
  const parts = [coords.slice(0, half), coords.slice(half)];
  const fetchPart = async (pts: Array<{ lat: number; lon: number }>, idx: number): Promise<RawLocation[]> => {
    const base = {
      latitude: pts.map((p) => p.lat).join(','),
      longitude: pts.map((p) => p.lon).join(','),
      timezone: TZ,
      forecast_days: FORECAST_DAYS,
    };
    const url =
      mode === 'wind'
        ? `${FORECAST_URL}?${query({ ...base, hourly: 'wind_speed_10m,wind_direction_10m', wind_speed_unit: 'kmh' })}`
        : `${MARINE_URL}?${query({
            ...base,
            hourly:
              'swell_wave_height,swell_wave_direction,wave_height,wave_direction,ocean_current_velocity,ocean_current_direction',
          })}`;
    const raw = await withRetry(`flow-${mode}-${idx + 1}`, () => getJson<RawLocation | RawLocation[]>(url), 2);
    return asList(raw);
  };

  const [listA, listB] = await Promise.all([fetchPart(parts[0], 0), fetchPart(parts[1], 1)]);
  const list = [...listA, ...listB];
  const times = strArr(list[0]?.hourly, 'time');
  if (!times.length) throw new Error('Open-Meteo returned no flow grid.');
  let start = startIso ? times.findIndex((t) => t.startsWith(startIso)) : -1;
  if (start < 0) start = findStartIndex(times, startIso);
  const count = Math.max(1, Math.min(WINDOW_HOURS, times.length - start));
  const windowTimes = times.slice(start, start + count);

  const expectedCells = FLOW_GRID_LATS.length * FLOW_GRID_LONS.length;
  const oceanFlags = new Uint8Array(list.length);

  const cells: FlowCell[] = list.map((loc, cellIdx) => {
    const h = loc.hourly;
    const u: number[] = new Array(count);
    const v: number[] = new Array(count);
    const mag: number[] = new Array(count);
    let hasMarine = mode === 'wind';

    for (let k = 0; k < count; k++) {
      const idx = start + k;
      if (mode === 'wind') {
        const strength = numAt(h, 'wind_speed_10m', idx, 0);
        const fromDir = numAt(h, 'wind_direction_10m', idx, 0);
        // Meteorological direction is where the flow comes FROM. Particles move towards fromDir + 180.
        const toRad = ((fromDir + 180) * Math.PI) / 180;
        u[k] = strength * Math.sin(toRad);
        v[k] = strength * Math.cos(toRad);
        mag[k] = strength;
      } else {
        const swH = rawNumAt(h, 'swell_wave_height', idx);
        const wvH = rawNumAt(h, 'wave_height', idx);
        const curV = rawNumAt(h, 'ocean_current_velocity', idx);
        const curD = rawNumAt(h, 'ocean_current_direction', idx);
        if (swH !== null || wvH !== null || curV !== null) hasMarine = true;

        const swellMag = swH ?? wvH ?? 0;
        const fromDir = rawNumAt(h, 'swell_wave_direction', idx) ?? rawNumAt(h, 'wave_direction', idx) ?? 0;
        const toRad = ((fromDir + 180) * Math.PI) / 180;
        let vx = swellMag * Math.sin(toRad);
        let vy = swellMag * Math.cos(toRad);

        // Blend ocean/tidal current momentum (ocean_current_direction is direction flowing TO).
        // Especially enriches sheltered Strait of Gibraltar, Mediterranean, and lagoon waters.
        if (curV !== null && curD !== null && curV > 0) {
          const curRad = (curD * Math.PI) / 180;
          const curWeight = swellMag < 0.35 ? 0.45 : 0.16;
          vx += curV * curWeight * Math.sin(curRad);
          vy += curV * curWeight * Math.cos(curRad);
        }

        u[k] = vx;
        v[k] = vy;
        mag[k] = Math.max(swellMag, Math.hypot(vx, vy));
      }
    }
    if (hasMarine) oceanFlags[cellIdx] = 1;
    return { u, v, mag };
  });

  if (cells.length !== expectedCells) throw new Error('Open-Meteo returned an incomplete flow grid.');

  const seaMask =
    mode === 'swell'
      ? diffuseCoastalMarineGrid(cells, oceanFlags, FLOW_GRID_LATS.length, FLOW_GRID_LONS.length, count)
      : undefined;

  return { mode, lats: [...FLOW_GRID_LATS], lons: [...FLOW_GRID_LONS], times: windowTimes, cells, seaMask };
}

/** One call for everything the map needs: all spots and the wind grid in parallel (with seamless IDW wind fallback). */
export async function fetchMarineBundle(spots: Spot[], startIso?: string, opts?: { swell?: boolean }): Promise<MarineBundle> {
  const targetStart = startIso || moroccoNowKey();
  debugLog('open-meteo', `Fetching ${spots.length} spots + flow grid in parallel`, `start ${targetStart}`);
  const wantSwell = opts?.swell === true;

  const [spotsRes, wind, swell] = await Promise.allSettled([
    fetchSpotsForecast(spots, startIso),
    fetchFlowGrid('wind', targetStart),
    wantSwell ? fetchFlowGrid('swell', targetStart) : Promise.resolve(null),
  ]);

  if (spotsRes.status === 'rejected') {
    throw spotsRes.reason instanceof Error ? spotsRes.reason : new Error(String(spotsRes.reason));
  }
  const { forecasts, startIso: start } = spotsRes.value;

  let windGrid: FlowGrid | null = wind.status === 'fulfilled' ? wind.value : null;
  if (!windGrid) {
    debugLog('open-meteo', 'Wind flow grid failed — synthesizing fallback grid from live spot wind data.', wind.status === 'rejected' ? (wind.reason instanceof Error ? wind.reason.message : String(wind.reason)) : undefined, 'warn');
    windGrid = synthesizeWindGridFromForecasts(forecasts, start);
  }
  if (swell.status === 'rejected') debugLog('open-meteo', 'Swell flow grid unavailable — map particles will skip swell.', swell.reason instanceof Error ? swell.reason.message : String(swell.reason), 'warn');
  debugLog('open-meteo', `Bundle ready: ${forecasts.length} spots`, {
    windGrid: !!windGrid,
    swellGrid: swell.status === 'fulfilled',
    startIso: start,
  });
  return {
    forecasts,
    windGrid,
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

