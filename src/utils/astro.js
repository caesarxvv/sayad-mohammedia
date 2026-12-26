// Small time-of-day helpers shared by the scoring engine and the data layer.
// All ISO strings from Open-Meteo are already in Africa/Casablanca local time.

export const TOD_LABELS = {
  en: { dawn: "Dawn", day: "Daytime", dusk: "Dusk", night: "Night" },
  fr: { dawn: "Aube", day: "Journée", dusk: "Crépuscule", night: "Nuit" },
  ar: { dawn: "الفجر", day: "النهار", dusk: "الغروب", night: "الليل" },
};

const TOD_DISTANCE = {
  dawn: { dawn: 0, day: 1, dusk: 2, night: 2 },
  day: { dawn: 1, day: 0, dusk: 1, night: 2 },
  dusk: { dawn: 2, day: 1, dusk: 0, night: 1 },
  night: { dawn: 2, day: 2, dusk: 1, night: 0 },
};

export function addDays(dateStr, days = 1) {
  const [y, m, d] = String(dateStr).slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function minutesFromIso(iso) {
  const text = String(iso || "");
  const hh = Number(text.slice(11, 13));
  const mm = Number(text.slice(14, 16));
  if (!Number.isFinite(hh)) return 12 * 60;
  return hh * 60 + (Number.isFinite(mm) ? mm : 0);
}

export function findSunTimes(daily, iso) {
  const date = String(iso || "").slice(0, 10);
  const dates = daily?.time || [];
  const i = dates.indexOf(date);
  return {
    sunriseIso: i >= 0 && daily.sunrise?.[i] ? daily.sunrise[i] : `${date}T07:00`,
    sunsetIso: i >= 0 && daily.sunset?.[i] ? daily.sunset[i] : `${date}T17:30`,
  };
}

export function classifyTimeOfDay(weather) {
  const iso = weather?.timeIso || weather?.time || "";
  const sun = weather?.sunriseIso
    ? { sunriseIso: weather.sunriseIso, sunsetIso: weather.sunsetIso }
    : findSunTimes(weather?.daily, iso);
  const t = minutesFromIso(iso);
  const sr = minutesFromIso(sun.sunriseIso);
  const ss = minutesFromIso(sun.sunsetIso);
  if (t >= sr - 45 && t <= sr + 90) return "dawn";
  if (t >= ss - 90 && t <= ss + 45) return "dusk";
  if (t < sr - 45 || t > ss + 45) return "night";
  return "day";
}

export function timeScore(bestTimes, tod) {
  if (!Array.isArray(bestTimes) || bestTimes.length === 0) return 75;
  const dist = Math.min(...bestTimes.map((t) => TOD_DISTANCE[t]?.[tod] ?? 2));
  if (dist === 0) return 100;
  if (dist === 1) return 74;
  return 48;
}

const SYNODIC_MONTH_DAYS = 29.53058867;
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

export function moonPhase(iso) {
  const parsed = iso ? Date.parse(iso) : Date.now();
  const ms = Number.isFinite(parsed) ? parsed : Date.now();
  const days = (ms - KNOWN_NEW_MOON_MS) / 86400000;
  const age = ((days % SYNODIC_MONTH_DAYS) + SYNODIC_MONTH_DAYS) % SYNODIC_MONTH_DAYS;
  const phase = age / SYNODIC_MONTH_DAYS;
  const illumination = (1 - Math.cos(phase * 2 * Math.PI)) / 2;
  let name = "new_moon";
  if (phase >= 0.0625 && phase < 0.1875) name = "waxing_crescent";
  else if (phase >= 0.1875 && phase < 0.3125) name = "first_quarter";
  else if (phase >= 0.3125 && phase < 0.4375) name = "waxing_gibbous";
  else if (phase >= 0.4375 && phase < 0.5625) name = "full_moon";
  else if (phase >= 0.5625 && phase < 0.6875) name = "waning_gibbous";
  else if (phase >= 0.6875 && phase < 0.8125) name = "last_quarter";
  else if (phase >= 0.8125 && phase < 0.9375) name = "waning_crescent";
  const springTide = phase < 0.08 || phase > 0.92 || (phase > 0.42 && phase < 0.58);
  return { phase, age: Number(age.toFixed(1)), name, illumination, springTide };
}

