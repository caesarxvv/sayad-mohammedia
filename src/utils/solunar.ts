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

/** Exact Africa/Casablanca UTC offset in minutes for `dateStr` (0 during WET/UTC, +60 during WEST/UTC+1). */
export function moroccoUtcOffsetMin(dateStr: string): number {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const utcNoon = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Casablanca',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(utcNoon);
    const hh = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
    const mm = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    let diff = (hh - 12) * 60 + mm;
    if (diff > 720) diff -= 1440;
    if (diff < -720) diff += 1440;
    return diff;
  } catch {
    return 0;
  }
}

/** Compute sunrise, sunset, solar transit, and daylight length for any date & lat/lon in real Morocco local time. */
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
  const tzOffsetMin = moroccoUtcOffsetMin(dateStr);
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
  const tzOffsetMin = moroccoUtcOffsetMin(dateStr);
  const utcMin = minLocal - tzOffsetMin;
  const d = julianDays2000(dateStr, 0) + utcMin / 1440;
  const { ra, dec } = moonCoords(d);
  const gmst = (280.46061837 + 360.98564736629 * d) * DEG;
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
  const springness = Math.abs(moon.illumination - 0.5) * 2;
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

/** Hours since J2000.0 (2000-01-01 12:00 UTC) for Morocco local dateStr + hourLocal. */
function j2000HoursLocal(dateStr: string, hourLocal: number): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcMs = Date.UTC(y, m - 1, d, 0, 0, 0);
  const j2000Ms = Date.UTC(2000, 0, 1, 12, 0, 0);
  const tzOffsetHours = moroccoUtcOffsetMin(dateStr) / 60;
  return (utcMs - j2000Ms) / 3600000 + (hourLocal - tzOffsetHours);
}

/**
 * 6-constituent harmonic tide predictor (M2, S2, N2, K2, K1, O1) calibrated directly
 * against official Casablanca SHOM / MareesPeche tables (BMI chart datum, Z0 = 2.21 m)
 * with coastal phase progression and Mediterranean micro-tidal amplitude scaling.
 */
export function predictHarmonicTideHeight(dateStr: string, hourLocal: number, lon = -7.62): number {
  // Small coastal phase adjustment along Morocco's Atlantic shelf relative to Casablanca (-7.62°)
  const lonOffsetHours = ((lon + 7.62) / 15) * 0.65;
  const tUtc = j2000HoursLocal(dateStr, hourLocal) + lonOffsetHours;
  const s = 218.3164 + 0.54901653 * tUtc;
  const h = 280.4661 + 0.04106864 * tUtc;
  const p = 83.3532 + 0.00464183 * tUtc;
  const T = (tUtc + 12) * 15;

  const argM2 = 2 * T - 2 * s + 2 * h;
  const argS2 = 2 * T;
  const argN2 = 2 * T - 3 * s + 2 * h + p;
  const argK2 = 2 * T + 2 * h;
  const argK1 = T + h + 90;
  const argO1 = T - 2 * s + h - 90;

  // Mediterranean ports (east of Ceuta / Strait) have micro-tidal range (~0.45 m vs ~2.8 m Atlantic)
  const isMed = lon > -5.35;
  const scale = isMed ? 0.18 : 1.0;
  const z0 = isMed ? 0.55 : 2.206;

  let val = z0;
  val += 0.996 * scale * Math.cos((argM2 - 53.7) * DEG);
  val += 0.420 * scale * Math.cos((argS2 - 85.2) * DEG);
  val += 0.192 * scale * Math.cos((argN2 - 49.8) * DEG);
  val += 0.156 * scale * Math.cos((argK2 - 90.9) * DEG);
  val += 0.110 * scale * Math.cos((argK1 - 35.3) * DEG);
  val += 0.076 * scale * Math.cos((argO1 - 314.9) * DEG);
  return Math.max(0.05, val);
}

/** Predict harmonic tide height for an ISO local timestamp (YYYY-MM-DDTHH:MM). */
export function predictHarmonicTideAtIso(iso: string, lon = -7.62): number {
  const dateStr = iso.slice(0, 10);
  const hh = Number(iso.slice(11, 13)) || 0;
  const mm = Number(iso.slice(14, 16)) || 0;
  return Number(predictHarmonicTideHeight(dateStr, hh + mm / 60, lon).toFixed(2));
}

export interface HourlyTidePoint {
  hour: number;
  timeStr: string;
  heightM: number;
  state: 'rising' | 'falling';
}

/** Predict all 24 hourly tide heights & flood/ebb direction for any date and longitude. */
export function predictHourlyTidesForDay(dateStr: string, lon = -7.62): HourlyTidePoint[] {
  const out: HourlyTidePoint[] = [];
  for (let h = 0; h < 24; h++) {
    const cur = predictHarmonicTideHeight(dateStr, h, lon);
    const next = predictHarmonicTideHeight(dateStr, h + 0.5, lon);
    out.push({
      hour: h,
      timeStr: `${pad2(h)}:00`,
      heightM: Number(cur.toFixed(2)),
      state: next >= cur ? 'rising' : 'falling',
    });
  }
  return out;
}

/**
 * Compute hourly fish activity level (0..3 fish icons — identical to mareespeche.com graph floor):
 *   3 fish = Very high activity (Major Solunar + Dawn/Dusk or High/Low tide turn)
 *   2 fish = High activity (Major Solunar period, or Minor + Dawn/Dusk/Tide turn)
 *   1 fish = Medium activity (Minor Solunar period, or Dawn/Dusk/Tide turn window)
 *   0 fish = Low activity
 */
export function getHourlyFishActivity(day: TideDaySummary): number[] {
  const levels: number[] = [];
  for (let h = 0; h < 24; h++) {
    const min = h * 60 + 30;
    const inMajor = day.solunar.majors.some((w) => min >= w.startMin && min <= w.endMin);
    const inMinor = day.solunar.minors.some((w) => min >= w.startMin && min <= w.endMin);
    const nearSun = Math.abs(min - day.sun.sunriseMin) <= 55 || Math.abs(min - day.sun.sunsetMin) <= 55;
    const nearHigh = day.extremes.some((ex) => ex.kind === 'high' && Math.abs(min - ex.minutes) <= 65);
    const nearLow = day.extremes.some((ex) => ex.kind === 'low' && Math.abs(min - ex.minutes) <= 45);

    let pts = 0;
    if (inMajor) pts += 2.2;
    else if (inMinor) pts += 1.2;
    if (nearSun) pts += 1.0;
    if (nearHigh) pts += 0.9;
    else if (nearLow) pts += 0.4;
    if (day.solunar.activityScore >= 80 && pts > 0) pts += 0.4;

    const fish = pts >= 2.8 ? 3 : pts >= 1.8 ? 2 : pts >= 0.9 ? 1 : 0;
    levels.push(fish);
  }
  return levels;
}

/** Compute live countdown (hours & minutes) to the next tide extreme relative to `nowMin` (0..1439). */
export function getNextTideCountdown(
  extremes: TideExtremeItem[],
  nowMin: number,
): { next: TideExtremeItem; minsLeft: number; state: 'rising' | 'falling' } | null {
  if (!extremes.length) return null;
  const upcoming = extremes.find((e) => e.minutes > nowMin);
  if (upcoming) {
    return {
      next: upcoming,
      minsLeft: Math.max(1, Math.round(upcoming.minutes - nowMin)),
      state: upcoming.kind === 'high' ? 'rising' : 'falling',
    };
  }
  const firstNext = extremes[0];
  return {
    next: firstNext,
    minsLeft: Math.max(1, Math.round(1440 - nowMin + firstNext.minutes)),
    state: firstNext.kind === 'high' ? 'rising' : 'falling',
  };
}

/** French/Moroccan Atlantic tide coefficient (20–120) calibrated to SHOM / MareesPeche scale. */
export function computeTideCoefficient(dateStr: string, hourLocal = 12, lon = -7.62): number {
  let minH = 99;
  let maxH = -99;
  // Always reference Atlantic astronomical range so coefficient (20–120) stays a universal lunar-pull index
  const refLon = lon > -5.35 ? -7.62 : lon;
  for (let dh = -6.1; dh <= 6.1; dh += 0.25) {
    const v = predictHarmonicTideHeight(dateStr, hourLocal + dh, refLon);
    if (v < minH) minH = v;
    if (v > maxH) maxH = v;
  }
  const coeff = Math.round(((maxH - minH) / 3.45) * 100);
  return Math.max(20, Math.min(120, coeff));
}

export function coeffTier(c: number): CoeffTier {
  if (c >= 90) return 'very_high';
  if (c >= 70) return 'high';
  if (c >= 50) return 'medium';
  return 'low';
}

/** Extract high/low tide extremes for `dateStr` using the calibrated harmonic model (or user-imported tide table). */
export function getTideDay(
  dateStr: string,
  lat: number,
  lon: number,
  forecast?: SpotForecast | null,
): TideDaySummary {
  const sun = getSunData(dateStr, lat, lon, forecast?.daily);
  const solunar = getSolunarDay(dateStr, lat, lon);
  const coeffMorning = computeTideCoefficient(dateStr, 0, lon);
  const coeffMidday = computeTideCoefficient(dateStr, 12, lon);
  const coeffEvening = computeTideCoefficient(dateStr, 23, lon);

  const extremes: TideExtremeItem[] = [];
  // Check if user explicitly imported a custom tide table in localStorage
  let hasCustomImport = false;
  try {
    hasCustomImport = Boolean(localStorage.getItem('sayad.tideTable'));
  } catch { /* ignore */ }

  if (hasCustomImport && forecast) {
    const ms = applyImportedTide(forecast.marineSeries);
    const times = ms.time;
    const levels = ms.seaLevelHeightMsl;
    const avg = levels.length ? levels.reduce((a, b) => a + b, 0) / levels.length : 0;
    const datumShift = Math.abs(avg) < 1.2 ? 2.18 : 0;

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
          heightM: Number(Math.max(0.1, cur + datumShift).toFixed(2)),
          kind: isHigh ? 'high' : 'low',
        });
      }
    }
  }

  // Calibrated 6-constituent harmonic tide extremes (2-minute resolution)
  if (extremes.length < 2) {
    extremes.length = 0;
    const samples: number[] = [];
    for (let m = -2; m <= 1442; m += 2) {
      samples.push(predictHarmonicTideHeight(dateStr, m / 60, lon));
    }
    for (let i = 1; i < samples.length - 1; i++) {
      const m = (i - 1) * 2;
      if (m < 0 || m >= 1440) continue;
      const prev = samples[i - 1];
      const cur = samples[i];
      const next = samples[i + 1];
      if (cur >= prev && cur > next) {
        extremes.push({ timeStr: minToHHMM(m), minutes: m, heightM: Number(cur.toFixed(lon > -5.35 ? 2 : 1)), kind: 'high' });
      } else if (cur <= prev && cur < next) {
        extremes.push({ timeStr: minToHHMM(m), minutes: m, heightM: Number(cur.toFixed(lon > -5.35 ? 2 : 1)), kind: 'low' });
      }
    }
  }

  const isMed = lon > -5.35;
  return {
    dateStr,
    extremes: extremes.slice(0, 4),
    coeffMorning,
    coeffMidday,
    coeffEvening,
    coeffTier: coeffTier(coeffMidday),
    maxHistoricalM: isMed ? 0.9 : 4.1,
    minHistoricalM: isMed ? 0.1 : 0.3,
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

