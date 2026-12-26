import { addDays, classifyTimeOfDay, findSunTimes } from './astro.js';
import type {
  Conditions,
  CurrentMarine,
  CurrentWeather,
  MarineSeries,
  SpotForecast,
  TideExtreme,
  TideState,
  WeatherSeries,
} from '../types';

function clampIndex(value: number, length: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(length - 1, Math.round(value)));
}

function val(arr: number[] | undefined, i: number, fallback = 0): number {
  const v = arr?.[i];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function findExtreme(levels: number[], from: number, type: 'high' | 'low'): number {
  for (let i = Math.max(1, from + 1); i < levels.length - 1; i++) {
    const prev = levels[i - 1];
    const cur = levels[i];
    const next = levels[i + 1];
    if (type === 'high' ? cur >= prev && cur > next : cur <= prev && cur < next) return i;
  }
  return -1;
}

/** Derive rising/falling tide and the next high/low peaks from hourly sea_level_height_msl. */
export function buildTideState(series: MarineSeries, offset: number): TideState {
  const levels = series.seaLevelHeightMsl;
  const n = levels.length;
  if (n === 0) {
    return { state: 'rising', level: 0, nextHigh: null, nextLow: null };
  }
  const i = clampIndex(offset, n);
  const cur = levels[i];
  const next = i < n - 1 ? levels[i + 1] : cur;
  const prev = i > 0 ? levels[i - 1] : cur;

  let rising: boolean;
  if (i < n - 1) {
    rising = next > cur + 1e-6;
    if (Math.abs(next - cur) <= 1e-6) {
      for (let j = i + 1; j < Math.min(n, i + 4); j++) {
        if (Math.abs(levels[j] - cur) > 1e-4) {
          rising = levels[j] > cur;
          break;
        }
      }
    }
  } else {
    rising = cur >= prev;
  }

  const highIdx = findExtreme(levels, i, 'high');
  const lowIdx = findExtreme(levels, i, 'low');
  const toExtreme = (idx: number): TideExtreme | null =>
    idx >= 0
      ? {
          timeIso: series.time[idx],
          height: Number(levels[idx].toFixed(2)),
          hoursAway: Math.max(0, idx - i),
        }
      : null;

  return {
    state: rising ? 'rising' : 'falling',
    level: Number(cur.toFixed(2)),
    nextHigh: toExtreme(highIdx),
    nextLow: toExtreme(lowIdx),
  };
}

// Parsed tide tables and merged series are cached so scoring every spot does not
// re-parse localStorage on each pass.
let cachedTideRaw: string | null = null;
let cachedTideLevels: number[] | null = null;
const tideSeriesCache = new WeakMap<MarineSeries, { raw: string; out: MarineSeries }>();

function parseTideLevels(raw: string): number[] | null {
  if (raw === cachedTideRaw) return cachedTideLevels;
  cachedTideRaw = raw;
  cachedTideLevels = null;
  if (raw) {
    try {
      const levels = JSON.parse(raw) as number[];
      if (Array.isArray(levels) && levels.length >= 12) cachedTideLevels = levels;
    } catch { /* ignore */ }
  }
  return cachedTideLevels;
}

/** Apply a user-imported tide table (localStorage) to a marine series, if present. */
export function applyImportedTide(series: MarineSeries): MarineSeries {
  try {
    const raw = localStorage.getItem('sayad.tideTable') ?? '';
    const hit = tideSeriesCache.get(series);
    if (hit && hit.raw === raw) return hit.out;
    let out = series;
    const levels = parseTideLevels(raw);
    if (levels) {
      const values = series.seaLevelHeightMsl.slice();
      if (values.length >= 12) {
        const n = Math.min(levels.length, values.length);
        for (let i = 0; i < n; i++) {
          if (Number.isFinite(levels[i])) values[i] = levels[i];
        }
        out = { ...series, seaLevelHeightMsl: values };
      }
    }
    tideSeriesCache.set(series, { raw, out });
    return out;
  } catch {
    return series;
  }
}

/** Current weather + marine + tide snapshot for one forecast hour of one spot. */
export function getConditionsAt(forecast: SpotForecast, offset: number): Conditions {
  const ws: WeatherSeries = forecast.weatherSeries;
  const ms: MarineSeries = applyImportedTide(forecast.marineSeries);
  const n = ws.time.length;
  const o = clampIndex(offset, n);
  const iso = ws.time[o] ?? '';
  const sun = findSunTimes(forecast.daily, iso);

  // 3-hour pressure trend and recent rain (sum of this hour and the 2 hours before it).
  const pressureNow = val(ws.pressure, o);
  const pressurePrev = val(ws.pressure, Math.max(0, o - 3), pressureNow);
  let recentRain = 0;
  for (let k = Math.max(0, o - 2); k <= o; k++) recentRain += Math.max(0, val(ws.precipitation, k));

  const weather: CurrentWeather = {
    timeIso: iso,
    timeOfDay: 'day',
    sunriseIso: sun.sunriseIso,
    sunsetIso: sun.sunsetIso,
    temperature: val(ws.temperature, o),
    apparentTemperature: ws.apparentTemperature ? val(ws.apparentTemperature, o, val(ws.temperature, o)) : undefined,
    humidity: ws.humidity ? val(ws.humidity, o) : undefined,
    dewPoint: ws.dewPoint ? val(ws.dewPoint, o) : undefined,
    visibility: ws.visibility ? val(ws.visibility, o) : undefined,
    uvIndex: ws.uvIndex ? val(ws.uvIndex, o) : undefined,
    windSpeed: val(ws.windSpeed, o),
    windDirection: val(ws.windDirection, o),
    windGusts: val(ws.windGusts, o),
    pressure: pressureNow,
    cloudCover: val(ws.cloudCover, o),
    precipitation: val(ws.precipitation, o),
    weatherCode: val(ws.weatherCode, o),
    pressureTrendHpa: Math.round((pressureNow - pressurePrev) * 10) / 10,
    recentRainMm: Math.round(recentRain * 10) / 10,
  };
  weather.timeOfDay = classifyTimeOfDay(weather);

  const marine: CurrentMarine = {
    waveHeight: val(ms.waveHeight, o),
    waveDirection: val(ms.waveDirection, o),
    wavePeriod: val(ms.wavePeriod, o),
    swellWaveHeight: val(ms.swellWaveHeight, o),
    swellWavePeriod: val(ms.swellWavePeriod, o, val(ms.wavePeriod, o)),
    swellWaveDirection: val(ms.swellWaveDirection, o, val(ms.waveDirection, o)),
    seaSurfaceTemperature: val(ms.seaSurfaceTemperature, o),
    seaLevelHeightMsl: val(ms.seaLevelHeightMsl, o),
    oceanCurrentVelocity: val(ms.oceanCurrentVelocity, o),
    oceanCurrentDirection: val(ms.oceanCurrentDirection, o),
  };

  return {
    weather,
    marine,
    tide: buildTideState(ms, o),
    iso,
    offset: o,
  };
}

/** First hour on a given day offset (1 = tomorrow) closest to a target hour, as a timeline offset. */
export function offsetForDayHour(times: string[], dayOffset: number, hour = 6): number {
  if (!times.length) return 0;
  const targetDate = addDays(times[0].slice(0, 10), dayOffset);
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < times.length; i++) {
    if (!times[i].startsWith(targetDate)) continue;
    const hh = Number(times[i].slice(11, 13));
    const dist = Math.abs(hh - hour);
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best >= 0 ? best : Math.min(24 * dayOffset, times.length - 1);
}
