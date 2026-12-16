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

/** Current weather + marine + tide snapshot for one forecast hour of one spot. */
export function getConditionsAt(forecast: SpotForecast, offset: number): Conditions {
  const ws: WeatherSeries = forecast.weatherSeries;
  const ms: MarineSeries = forecast.marineSeries;
  const n = ws.time.length;
  const o = clampIndex(offset, n);
  const iso = ws.time[o] ?? '';
  const sun = findSunTimes(forecast.daily, iso);

  const weather: CurrentWeather = {
    timeIso: iso,
    timeOfDay: 'day',
    sunriseIso: sun.sunriseIso,
    sunsetIso: sun.sunsetIso,
    temperature: val(ws.temperature, o),
    windSpeed: val(ws.windSpeed, o),
    windDirection: val(ws.windDirection, o),
    windGusts: val(ws.windGusts, o),
    pressure: val(ws.pressure, o),
    cloudCover: val(ws.cloudCover, o),
    precipitation: val(ws.precipitation, o),
    weatherCode: val(ws.weatherCode, o),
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
