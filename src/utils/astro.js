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

/** Classify a forecast hour into dawn / day / dusk / night using that day's sunrise and sunset. */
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

/** 100 when the time is in the list, 74 when it is next to it, 48 when it is opposite. */
export function moonPhase(iso) {
  const t = iso ? new Date(iso).getTime() : Date.now();
  const synodic = 29.53058867;
  const newMoon0 = Date.UTC(2000, 0, 6, 18, 14, 0);
  const days = (t - newMoon0) / 86400000;
  const phase = ((days % synodic) + synodic) % synodic;
  const illum = (1 - Math.cos((phase / synodic) * 2 * Math.PI)) / 2;
  let name = 'waning';
  if (phase < 1.85) name = 'new';
  else if (phase < 7.38) name = 'waxing_crescent';
  else if (phase < 9.23) name = 'first_quarter';
  else if (phase < 14.77) name = 'waxing_gibbous';
  else if (phase < 16.61) name = 'full';
  else if (phase < 22.15) name = 'waning_gibbous';
  else if (phase < 23.99) name = 'last_quarter';
  else name = 'waning_crescent';
  return { phase: Number(phase.toFixed(2)), name, illumination: Number(illum.toFixed(2)), springTide: name === 'new' || name === 'full' };
}

export function timeScore(bestTimes, tod) {
  if (!Array.isArray(bestTimes) || bestTimes.length === 0) return 75;
  const dist = Math.min(...bestTimes.map((t) => TOD_DISTANCE[t]?.[tod] ?? 2));
  if (dist === 0) return 100;
  if (dist === 1) return 74;
  return 48;
}
