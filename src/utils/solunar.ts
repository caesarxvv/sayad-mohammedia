import type { DailySeries, SpotForecast } from '../types';
import { applyImportedTide } from './conditions';
import { moonPhase } from './astro.js';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

export type ActivityLevel = 'low' | 'medium' | 'high' | 'very_high';
export type CoeffTier = 'low' | 'medium' | 'high' | 'very_high';

export interface SolunarWindow {
  startMin: number;
  endMin: number;
  startStr: string;
  endStr: string;
  peakStr: string;
  type: 'major' | 'minor';
}

export interface SunDay {
  sunriseStr: string;
  sunsetStr: string;
  transitStr: string;
  daylightStr: string;
  sunriseMin: number;
  sunsetMin: number;
}

export interface SolunarDay {
  dateStr: string;
  moonriseStr: string;
  moonsetStr: string;
  transitStr: string;
  underfootStr: string;
  majors: SolunarWindow[];
  minors: SolunarWindow[];
  moonName: string;
  illuminationPct: number;
  phaseDays: number;
  activity: ActivityLevel;
  activityScore: number;
}

export interface TideExtremeItem {
  timeStr: string;
  minutes: number;
  heightM: number;
  kind: 'high' | 'low';
}

export interface TideDaySummary {
  dateStr: string;
  extremes: TideExtremeItem[];
  coeffMorning: number;
  coeffMidday: number;
  coeffEvening: number;
  coeffTier: CoeffTier;
  maxHistoricalM: number;
  minHistoricalM: number;
  sun: SunDay;
  solunar: SolunarDay;
}

function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

export function minToHHMM(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${pad2(m / 60)}:${pad2(m % 60)}`;
}

function isoToMin(iso: string): number {
  const hh = Number(iso.slice(11, 13));
  const mm = Number(iso.slice(14, 16));
  if (!Number.isFinite(hh)) return 720;
  return hh * 60 + (Number.isFinite(mm) ? mm : 0);
}

/** Days since J2000.0 (2000-01-01 12:00 UTC). */
function julianDays2000(dateStr: string, hourUtc = 12): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcMs = Date.UTC(y, m - 1, d, hourUtc, 0, 0);
  const j2000Ms = Date.UTC(2000, 0, 1, 12, 0, 0);
  return (utcMs - j2000Ms) / 86400000;
}

/** Compute sunrise, sunset, solar transit, and daylight length for any date & lat/lon (UTC+1 Morocco). */
export function getSunData(dateStr: string, lat: number, lon: number, daily?: DailySeries): SunDay {
  if (daily?.time) {
    const idx = daily.time.indexOf(dateStr);
    if (idx >= 0 && daily.sunrise?.[idx] && daily.sunset?.[idx]) {
      const srMin = isoToMin(daily.sunrise[idx]);
      const ssMin = isoToMin(daily.sunset[idx]);
      const dur = Math.max(0, ssMin - srMin);
      const transitMin = Math.round((srMin + ssMin) / 2);
      return {
        sunriseStr: minToHHMM(srMin),
        sunsetStr: minToHHMM(ssMin),
        transitStr: minToHHMM(transitMin),
        daylightStr: `${Math.floor(dur / 60)}h ${pad2(dur % 60)}m`,
        sunriseMin: srMin,
        sunsetMin: ssMin,
      };
    }
  }

  const d = julianDays2000(dateStr, 12);
  const g = (357.529 + 0.98560028 * d) * DEG;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG;
  const e = 23.439 * DEG;
  const decl = Math.asin(Math.sin(e) * Math.sin(L));
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) * RAD;
  const eotMin = 4 * (((q - ra + 540) % 360) - 180);
  const tzOffsetMin = 60; // Africa/Casablanca UTC+1
  const transitMin = 720 - 4 * lon - eotMin + tzOffsetMin;

  const cosH = (Math.sin(-0.833 * DEG) - Math.sin(lat * DEG) * Math.sin(decl)) / (Math.cos(lat * DEG) * Math.cos(decl));
  const clamped = Math.max(-1, Math.min(1, cosH));
  const H = Math.acos(clamped) * RAD;
  const halfDayMin = 4 * H;
  const srMin = transitMin - halfDayMin;
  const ssMin = transitMin + halfDayMin;
  const dur = Math.max(0, ssMin - srMin);

  return {
    sunriseStr: minToHHMM(srMin),
    sunsetStr: minToHHMM(ssMin),
    transitStr: minToHHMM(transitMin),
    daylightStr: `${Math.floor(dur / 60)}h ${pad2(dur % 60)}m`,
    sunriseMin: srMin,
    sunsetMin: ssMin,
  };
}

/** Low-precision Meeus lunar position (RA, Dec) at J2000 day offset `d`. */
function moonCoords(d: number): { ra: number; dec: number; distKm: number } {
  const L = (218.316 + 13.176396 * d) * DEG;
  const M = (134.963 + 13.064993 * d) * DEG;
  const F = (93.272 + 13.229350 * d) * DEG;

  const lon = L + 6.289 * DEG * Math.sin(M);
  const lat = 5.128 * DEG * Math.sin(F);
  const distKm = 385001 - 20905 * Math.cos(M);
  const e = 23.4397 * DEG;

  const ra = Math.atan2(Math.sin(lon) * Math.cos(e) - Math.tan(lat) * Math.sin(e), Math.cos(lon));
  const dec = Math.asin(Math.sin(lat) * Math.cos(e) + Math.cos(lat) * Math.sin(e) * Math.sin(lon));
  return { ra, dec, distKm };
}

function moonAltitude(dateStr: string, minLocal: number, lat: number, lon: number): number {
  const tzOffsetMin = 60;
  const utcMin = minLocal - tzOffsetMin;
  const d = julianDays2000(dateStr, 0) + utcMin / 1440;
  const { ra, dec } = moonCoords(d);
  const gmst = (280.1600 + 360.9856235 * d) * DEG;
  const lst = gmst + lon * DEG;
  const H = lst - ra;
  return Math.asin(Math.sin(lat * DEG) * Math.sin(dec) + Math.cos(lat * DEG) * Math.cos(dec) * Math.cos(H));
}

function makeWindow(centerMin: number, halfSpanMin: number, type: 'major' | 'minor'): SolunarWindow {
  const startMin = centerMin - halfSpanMin;
  const endMin = centerMin + halfSpanMin;
  return {
    startMin,
    endMin,
    startStr: minToHHMM(startMin),
    endStr: minToHHMM(endMin),
    peakStr: minToHHMM(centerMin),
    type,
  };
}

/** Compute Moonrise, Moonset, Transits, Major/Minor Solunar periods, and Fish Activity for a day. */
export function getSolunarDay(dateStr: string, lat: number, lon: number): SolunarDay {
  let riseMin: number | null = null;
  let setMin: number | null = null;
  let bestAlt = -99;
  let worstAlt = 99;
  let transitMin = 720;
  let underfootMin = 0;

  let prevAlt = moonAltitude(dateStr, 0, lat, lon);
  for (let m = 5; m <= 1440; m += 5) {
    const alt = moonAltitude(dateStr, m, lat, lon);
    if (alt > bestAlt) { bestAlt = alt; transitMin = m; }
    if (alt < worstAlt) { worstAlt = alt; underfootMin = m; }
    if (prevAlt <= 0 && alt > 0 && riseMin === null) riseMin = m - 2;
    if (prevAlt >= 0 && alt < 0 && setMin === null) setMin = m - 2;
    prevAlt = alt;
  }

  const majors: SolunarWindow[] = [
    makeWindow(transitMin, 60, 'major'),
    makeWindow(underfootMin, 60, 'major'),
  ].sort((a, b) => a.startMin - b.startMin);

  const minors: SolunarWindow[] = [];
  if (riseMin !== null) minors.push(makeWindow(riseMin, 30, 'minor'));
  if (setMin !== null) minors.push(makeWindow(setMin, 30, 'minor'));

  const moon = moonPhase(`${dateStr}T12:00:00Z`);
  // Solunar theory: New & Full moon = highest activity; Quarters = lower; plus bonus if major overlaps dawn/dusk
  const springness = Math.abs(moon.illumination - 0.5) * 2; // 1 at New/Full, 0 at Quarter
  const baseScore = Math.round(45 + springness * 45);
  const sun = getSunData(dateStr, lat, lon);
  const hasDawnDuskOverlap = majors.some(
    (w) => Math.abs(w.startMin + 60 - sun.sunriseMin) < 75 || Math.abs(w.startMin + 60 - sun.sunsetMin) < 75,
  );
  const activityScore = Math.min(100, baseScore + (hasDawnDuskOverlap ? 12 : 0));
  const activity: ActivityLevel =
    activityScore >= 82 ? 'very_high' : activityScore >= 68 ? 'high' : activityScore >= 52 ? 'medium' : 'low';

  return {
    dateStr,
    moonriseStr: riseMin !== null ? minToHHMM(riseMin) : '—',
    moonsetStr: setMin !== null ? minToHHMM(setMin) : '—',
    transitStr: minToHHMM(transitMin),
    underfootStr: minToHHMM(underfootMin),
    majors,
    minors,
    moonName: moon.name,
    illuminationPct: Math.round(moon.illumination * 100),
    phaseDays: moon.phase,
    activity,
    activityScore,
  };
}

/** French/Moroccan Atlantic tide coefficient (20–120) from lunar phase & lunar distance. */
export function computeTideCoefficient(dateStr: string, hourLocal = 12): number {
  const d = julianDays2000(dateStr, hourLocal - 1);
  const moon = moonPhase(`${dateStr}T${pad2(hourLocal)}:00:00Z`);
  const { distKm } = moonCoords(d);
  // Spring/neap factor from illumination (0 at quarter, 1 at new/full)
  const springFactor = Math.abs(moon.illumination - 0.5) * 2;
  // Perigee/apogee modulation (~356k to 406k km)
  const distFactor = Math.max(-1, Math.min(1, (384400 - distKm) / 22000));
  // Casablanca / Atlantic lag: peak spring ~1.5 days after New/Full moon
  const coeff = 46 + springFactor * 48 + distFactor * 14;
  return Math.max(20, Math.min(118, Math.round(coeff)));
}

export function coeffTier(c: number): CoeffTier {
  if (c >= 90) return 'very_high';
  if (c >= 70) return 'high';
  if (c >= 50) return 'medium';
  return 'low';
}

/** Extract high/low tide extremes for `dateStr` from forecast or harmonic fallback calibrated to Casablanca (0.3m–4.1m). */
export function getTideDay(
  dateStr: string,
  lat: number,
  lon: number,
  forecast?: SpotForecast | null,
): TideDaySummary {
  const sun = getSunData(dateStr, lat, lon, forecast?.daily);
  const solunar = getSolunarDay(dateStr, lat, lon);
  const coeffMorning = computeTideCoefficient(dateStr, 0);
  const coeffMidday = computeTideCoefficient(dateStr, 12);
  const coeffEvening = computeTideCoefficient(dateStr, 23);

  const extremes: TideExtremeItem[] = [];
  if (forecast) {
    const ms = applyImportedTide(forecast.marineSeries);
    const times = ms.time;
    const levels = ms.seaLevelHeightMsl;
    // Shift MSL to Chart Datum (BMI ~ +2.2m for Casablanca/Mohammedia) if values are centered near 0
    const avg = levels.length ? levels.reduce((a, b) => a + b, 0) / levels.length : 0;
    const datumShift = Math.abs(avg) < 1.2 ? 2.2 : 0;

    for (let i = 1; i < levels.length - 1; i++) {
      if (!times[i]?.startsWith(dateStr)) continue;
      const prev = levels[i - 1];
      const cur = levels[i];
      const next = levels[i + 1];
      const isHigh = cur >= prev && cur > next;
      const isLow = cur <= prev && cur < next;
      if (isHigh || isLow) {
        const min = isoToMin(times[i]);
        extremes.push({
          timeStr: minToHHMM(min),
          minutes: min,
          heightM: Number(Math.max(0.2, cur + datumShift).toFixed(1)),
          kind: isHigh ? 'high' : 'low',
        });
      }
    }
  }

  // Fallback harmonic semidiurnal tide (12h 25m period) synced to Moon Transit if date is outside 3-day forecast
  if (extremes.length < 2) {
    extremes.length = 0;
    const range = 1.2 + (coeffMidday / 100) * 2.2; // 1.2m neap to 3.4m spring
    const mean = 2.2;
    const half = range / 2;
    // Casablanca high tide lags lunar transit by ~2h 15m (135 min)
    const transitMin = isoToMin(`${dateStr}T${solunar.transitStr}:00`);
    const firstHigh = (transitMin + 135) % 745;
    const events: TideExtremeItem[] = [];
    for (let k = -1; k <= 3; k++) {
      const hMin = firstHigh + k * 745;
      if (hMin >= 0 && hMin < 1440) {
        events.push({
          timeStr: minToHHMM(hMin),
          minutes: hMin,
          heightM: Number((mean + half).toFixed(1)),
          kind: 'high',
        });
      }
      const lMin = hMin + 372;
      if (lMin >= 0 && lMin < 1440) {
        events.push({
          timeStr: minToHHMM(lMin),
          minutes: lMin,
          heightM: Number(Math.max(0.3, mean - half).toFixed(1)),
          kind: 'low',
        });
      }
    }
    events.sort((a, b) => a.minutes - b.minutes);
    extremes.push(...events.slice(0, 4));
  }

  return {
    dateStr,
    extremes: extremes.slice(0, 4),
    coeffMorning,
    coeffMidday,
    coeffEvening,
    coeffTier: coeffTier(coeffMidday),
    maxHistoricalM: 4.1,
    minHistoricalM: 0.3,
    sun,
    solunar,
  };
}

export function buildMonthTideTable(
  year: number,
  monthZeroBased: number,
  lat: number,
  lon: number,
  forecast?: SpotForecast | null,
): TideDaySummary[] {
  const daysInMonth = new Date(Date.UTC(year, monthZeroBased + 1, 0)).getUTCDate();
  const out: TideDaySummary[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${pad2(monthZeroBased + 1)}-${pad2(d)}`;
    out.push(getTideDay(dateStr, lat, lon, forecast));
  }
  return out;
}

export function getBarometerSignal(trendHpa: number): {
  trend: 'rising' | 'stable' | 'falling';
  rating: 'very_good' | 'good' | 'poor';
} {
  if (trendHpa >= 0.8) return { trend: 'rising', rating: 'very_good' };
  if (trendHpa <= -0.8) return { trend: 'falling', rating: 'poor' };
  return { trend: 'stable', rating: 'good' };
}

export function getWaveStats(significantM: number): {
  mostFrequentM: number;
  significantM: number;
  max24hM: number;
} {
  const hs = Math.max(0, significantM);
  return {
    mostFrequentM: Number((hs * 0.5).toFixed(1)),
    significantM: Number(hs.toFixed(1)),
    max24hM: Number((hs * 2.0).toFixed(1)),
  };
}

export function getUvLevel(uv: number): 'low' | 'moderate' | 'high' | 'very_high' | 'extreme' {
  if (uv >= 11) return 'extreme';
  if (uv >= 8) return 'very_high';
  if (uv >= 6) return 'high';
  if (uv >= 3) return 'moderate';
  return 'low';
}

export interface UpcomingMoonPhase {
  kind: 'new' | 'first_quarter' | 'full' | 'last_quarter';
  dateStr: string;
}

/** Find the next 4 principal lunar phases starting from `dateStr`. */
export function getUpcomingMoonPhases(dateStr: string): UpcomingMoonPhase[] {
  const synodic = 29.53058867;
  const targets: { kind: UpcomingMoonPhase['kind']; targetAge: number }[] = [
    { kind: 'new', targetAge: 0 },
    { kind: 'first_quarter', targetAge: synodic * 0.25 },
    { kind: 'full', targetAge: synodic * 0.5 },
    { kind: 'last_quarter', targetAge: synodic * 0.75 },
  ];
  const baseMs = Date.UTC(
    Number(dateStr.slice(0, 4)),
    Number(dateStr.slice(5, 7)) - 1,
    Number(dateStr.slice(8, 10)),
    12,
    0,
    0,
  );
  const curAge = moonPhase(`${dateStr}T12:00:00Z`).phase;
  return targets
    .map(({ kind, targetAge }) => {
      let delta = targetAge - curAge;
      if (delta <= 0.5) delta += synodic;
      const dt = new Date(baseMs + delta * 86400000);
      return { kind, dateStr: dt.toISOString().slice(0, 10), delta };
    })
    .sort((a, b) => a.delta - b.delta)
    .map(({ kind, dateStr: ds }) => ({ kind, dateStr: ds }));
}

/** Compute Earth-Moon and Earth-Sun distances in km for `dateStr`. */
export function getAstroDistances(dateStr: string): { moonKm: number; sunKm: number } {
  const d = julianDays2000(dateStr, 12);
  const { distKm } = moonCoords(d);
  const g = (357.529 + 0.98560028 * d) * DEG;
  const auKm = 149597870.7;
  const sunAu = 1.00014 - 0.01671 * Math.cos(g) - 0.00014 * Math.cos(2 * g);
  return {
    moonKm: Math.round(distKm),
    sunKm: Math.round(sunAu * auKm),
  };
}

