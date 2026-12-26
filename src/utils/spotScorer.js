// Deterministic, transparent spot scoring and safety engine.
// calculateSpotScore(spot, currentMarine, currentWeather, tideState) -> 0..100 score + safety + top fish.
// Spot rating now depends on fish presence/activity (season, weather, temperature, habits) and is intentionally harsh.

import { classifyTimeOfDay, timeScore } from "./astro.js";
import { FISH_SPECIES } from "../data/fishSpecies.js";

const FISH_INDEX = new Map(FISH_SPECIES.map((fish) => [fish.id, fish]));

const COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

const TOD_WORDS = {
  en: { dawn: "dawn", day: "daytime", dusk: "dusk", night: "night" },
  fr: { dawn: "l'aube", day: "la journée", dusk: "le crépuscule", night: "la nuit" },
  ar: { dawn: "الفجر", day: "النهار", dusk: "الغروب", night: "الليل" },
};

const TIDE_WORDS = {
  en: { rising: "rising", falling: "falling" },
  fr: { rising: "montante", falling: "descendante" },
  ar: { rising: "الطالع", falling: "الهابط" },
};

export function compass(deg) {
  const d = Number(deg);
  if (!Number.isFinite(d)) return "N";
  return COMPASS[Math.round((((d % 360) + 360) % 360) / 22.5) % 16];
}

function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
function num(value, fallback = 0) { return typeof value === "number" && Number.isFinite(value) ? value : fallback; }

export function rangeFit(value, min, max, tolerance = 0.8) {
  if (!Number.isFinite(value)) return 30;
  const center = (min + max) / 2;
  const half = Math.max(0.05, (max - min) / 2);
  const dist = Math.abs(value - center);
  if (dist <= half) return 100 - 18 * (dist / half);
  return Math.max(0, 82 - ((dist - half) / Math.max(0.1, tolerance)) * 68);
}

export function windScore(spot, windSpeed, windGusts, windDirection) {
  const max = spot.idealWindMax || 28;
  const speed = num(windSpeed);
  const gust = num(windGusts);
  let score;
  if (speed <= max) score = 94 - 14 * (speed / max);
  else score = Math.max(0, 80 - ((speed - max) / max) * 170);
  if (gust > max * 1.45) score -= Math.min(20, (gust - max * 1.45) * 1.2);
  const dir = compass(windDirection);
  if ((spot.shelteredBonusDirs || []).includes(dir) && speed >= 16) score += 12;
  if ((spot.preferredWindDirs || []).includes(dir)) score += 4;
  if (gust > 45) score = Math.min(score, 8);
  return clamp(score, 0, 100);
}

export function tideScore(bestTide, tideState) {
  const state = tideState?.state;
  const list = bestTide || [];
  if (!state) return 70;
  if (list.includes(state)) {
    if (list.includes("rising") && list.includes("falling")) return 93;
    if (list.includes("high") && state === "rising") {
      const nearHigh = tideState?.nextHigh && tideState.nextHigh.hoursAway <= 1.5;
      return nearHigh ? 100 : 96;
    }
    return 100;
  }
  if (state === "falling" && list.includes("high")) return 78;
  if (state === "rising" && list.includes("low")) return 82;
  if (state === "falling" && list.includes("low")) return 88;
  return 58;
}

export function evaluateSafety(spot, marine, weather) {
  const wave = num(marine?.waveHeight);
  const period = num(marine?.swellWavePeriod, num(marine?.wavePeriod));
  const gust = num(weather?.windGusts);
  const wind = num(weather?.windSpeed);
  const flags = [];
  const reasons = [];

  if (wave > 2.3) {
    flags.push({ key: "waveTooHigh", values: { wave: wave.toFixed(1) } });
    reasons.push(`Wave height ${wave.toFixed(1)} m is above 2.3 m. Stay off the rocks and jetty.`);
  } else if (spot.rocky && wave > 1.8 && period > 14) {
    flags.push({ key: "longPeriodRocks", values: { wave: wave.toFixed(1), period: Math.round(period) } });
    reasons.push(`Long-period swell (${Math.round(period)} s) with ${wave.toFixed(1)} m waves can send rogue sets over the rocks.`);
  }
  if (gust > 45) {
    flags.push({ key: "gustsTooStrong", values: { gusts: Math.round(gust) } });
    reasons.push(`Wind gusts reach ${Math.round(gust)} km/h. Do not go out on the rocks or jetty.`);
  }
  if (spot.maxWave != null && wave > spot.maxWave && wave <= 2.3) {
    flags.push({ key: "spotOvertopping", values: { wave: wave.toFixed(1), maxWave: spot.maxWave.toFixed(1), spot: spot.shortName } });
    reasons.push(`Waves above ${spot.maxWave.toFixed(1)} m can wash over ${spot.shortName}.`);
  }

  if (flags.length > 0) return { safetyLevel: "DANGEROUS", flags, reasons };

  if (spot.rocky && wave > 1.45) {
    flags.push({ key: "cautionRocks", values: {} });
    reasons.push("Slippery rocks and breaking sets. Watch the sea from a high, safe place.");
  }
  if (wave > 1.7) {
    flags.push({ key: "cautionSwell", values: { wave: wave.toFixed(1) } });
    reasons.push(`Swell is building (${wave.toFixed(1)} m). Fish a safe mark and keep a way out.`);
  }
  if (gust > 32) {
    flags.push({ key: "cautionGusts", values: { gusts: Math.round(gust) } });
    reasons.push(`Gusts up to ${Math.round(gust)} km/h. Secure your gear and stay back from the edge.`);
  }
  if (spot.rocky && period > 14 && wave > 1.2) {
    flags.push({ key: "cautionLongPeriod", values: { period: Math.round(period) } });
    reasons.push(`Long-period swell (${Math.round(period)} s). Watch for larger sets.`);
  }
  if (wind > 28) {
    flags.push({ key: "cautionWind", values: { wind: Math.round(wind) } });
    reasons.push(`Strong wind (${Math.round(wind)} km/h). Avoid exposed marks.`);
  }

  return { safetyLevel: flags.length > 0 ? "CAUTION" : "SAFE", flags, reasons };
}

function monthOf(weather) {
  try {
    const iso = weather?.timeIso;
    if (iso) { const d = new Date(iso); if (!Number.isNaN(d.getTime())) return d.getMonth() + 1; }
  } catch {}
  return new Date().getMonth() + 1;
}

export function scoreSpeciesForSpot(spot, fish, marine, weather, tideState) {
  const wave = num(marine?.waveHeight);
  const tod = classifyTimeOfDay(weather);
  const state = tideState?.state || "rising";
  const [min, max] = fish.idealSwell || [0.5, 1.8];
  const swellFit = rangeFit(wave, min, max, fish.tolerance || 0.8);
  const timeFit = timeScore(fish.bestTimes, tod);
  const tideFit = tideScore(fish.preferredTide, tideState);
  const water = num(marine?.seaSurfaceTemperature);
  const [tmin, tmax] = fish.waterTemp || [12, 26];
  let waterFit = 75;
  if (water > 0) {
    if (water >= tmin && water <= tmax) waterFit = 100;
    else waterFit = clamp(100 - Math.min(Math.abs(water - tmin), Math.abs(water - tmax)) * 12, 25, 90);
  }
  const wf = windScore(spot, weather?.windSpeed, weather?.windGusts, weather?.windDirection);
  const isLocal = (spot.species || []).includes(fish.id);
  const affinity = isLocal ? 1.0 : 0.55;
  const m = monthOf(weather);
  const peakMonths = Array.isArray(fish.peakMonths) ? fish.peakMonths : [];
  let monthFit = 70;
  if (peakMonths.length) {
    if (peakMonths.includes(m)) monthFit = 100;
    else if (peakMonths.length >= 12) monthFit = 90;
    else monthFit = 35;
  }
  const wSpeed = num(weather?.windSpeed);
  let windSpeciesFit = 100;
  if (wSpeed > (fish.windMax || 28)) windSpeciesFit = clamp(100 - (wSpeed - (fish.windMax||28)) * 4, 0, 60);

  const raw = affinity * (
    swellFit * 0.30 +
    timeFit * 0.20 +
    tideFit * 0.15 +
    waterFit * 0.12 +
    wf * 0.08 +
    monthFit * 0.08 +
    windSpeciesFit * 0.07
  );

  let score = raw;
  const coreFails = [swellFit < 50, timeFit < 50, tideFit < 60, monthFit < 50, waterFit < 50].filter(Boolean).length;
  if (coreFails >= 2) score *= 0.75;
  if (coreFails >= 3) score *= 0.6;
  if (coreFails >= 4) score = Math.min(score, 25);

  const factors = {
    swellFit: swellFit >= 65,
    swellValue: Number(wave.toFixed(2)),
    swellMin: min,
    swellMax: max,
    timeFit: timeFit >= 90,
    tod,
    tideFit: tideFit >= 90,
    tideState: state,
    waterFit: waterFit >= 85,
    waterValue: water > 0 ? Number(water.toFixed(1)) : 0,
    monthFit: monthFit >= 85,
    monthValue: m,
  };

  const candidate = {
    speciesId: fish.id,
    name: fish.nameEn,
    localName: `${fish.nameDarija} · ${fish.nameFr}`,
    emoji: fish.emoji || "🐟",
    score: Math.round(clamp(score, 0, 100)),
    reason: "",
    factors,
  };
  candidate.reason = formatSpeciesReason(candidate, "en");
  return candidate;
}

export function formatSpeciesReason(candidate, lang = "en") {
  const f = candidate?.factors;
  if (!f) return candidate?.reason || "";
  const l = lang === "fr" || lang === "ar" ? lang : "en";
  const tod = TOD_WORDS[l][f.tod] || f.tod;
  const tide = TIDE_WORDS[l][f.tideState] || f.tideState;
  const a = `${f.swellMin.toFixed(1)}–${f.swellMax.toFixed(1)} m`;
  let parts;
  if (l === "fr") {
    parts = [
      f.swellFit ? `La houle correspond à sa plage ${a}` : `La houle sort de sa plage ${a}`,
      f.timeFit ? `${tod} est un moment fort d'activité` : `${tod} est moins propice`,
      f.tideFit ? `la marée ${tide} aide` : `la marée ${tide} ralentit la prise`,
    ];
    return `${parts.join(" ; ")}.`;
  }
  if (l === "ar") {
    parts = [
      f.swellFit ? `المد يناسب نطاق ${a}` : `المد خارج نطاق ${a}`,
      f.timeFit ? `${tod} وقت ممتاز للتغذية` : `${tod} ليس من أوقات الذروة`,
      f.tideFit ? `المد ${tide} يساعد` : `المد ${tide} يبطئ العض`,
    ];
    return `${parts.join("؛ ")}.`;
  }
  parts = [
    f.swellFit ? `Swell fits its ${a} window` : `Swell is outside its ${a} window`,
    f.timeFit ? `${tod} is a prime feeding time` : `${tod} is outside its peak feeding hours`,
    f.tideFit ? `the ${tide} tide helps` : `the ${tide} tide slows the bite`,
  ];
  return `${parts.join("; ")}.`;
}

/**
 * @param {any} spot
 * @param {any} currentMarine
 * @param {any} currentWeather
 * @param {any} tideState
 * @param {any} [_community]
 */
export function calculateSpotScore(spot, currentMarine, currentWeather, tideState, _community = null) {
  const tod = classifyTimeOfDay(currentWeather);
  const wave = num(currentMarine?.waveHeight);
  const period = num(currentMarine?.swellWavePeriod, num(currentMarine?.wavePeriod));
  const windSpeed = num(currentWeather?.windSpeed);
  const gusts = num(currentWeather?.windGusts);
  const periods = spot.idealSwell || { min: 0.5, max: 1.8 };

  let swell = rangeFit(wave, periods.min, periods.max, spot.swellTolerance || 0.8);
  if (period >= 9 && period <= 15) swell += 4;
  if (spot.id === "oued_mellah" && period > 11) swell += 3;
  swell = clamp(swell, 0, 100);

  const wind = windScore(spot, windSpeed, gusts, currentWeather?.windDirection);
  const tide = tideScore(spot.bestTide, tideState);
  const time = timeScore(spot.bestTimes, tod);
  const parts = {
    swell: Math.round(swell),
    wind: Math.round(wind),
    tide: Math.round(tide),
    time: Math.round(time),
  };

  const safety = evaluateSafety(spot, currentMarine, currentWeather);
  const maxSafeSwell = spot.hazard_thresholds?.max_safe_swell_m ?? spot.maxWave ?? (spot.rocky ? 2.0 : 2.3);
  const maxSafePeriod = spot.hazard_thresholds?.max_safe_period_s ?? 14;
  const swellSafety = wave <= maxSafeSwell * 0.65
    ? 100
    : wave >= maxSafeSwell
      ? Math.max(0, 35 - (wave - maxSafeSwell) * 35)
      : 100 - ((wave - maxSafeSwell * 0.65) / Math.max(0.1, maxSafeSwell * 0.35)) * 50;
  const periodSafety = spot.rocky && period > maxSafePeriod && wave > 1.2
    ? Math.max(15, 70 - (period - maxSafePeriod) * 14)
    : 100;
  const windSafety = gusts > 45 ? 10 : gusts > 32 ? Math.max(40, 88 - (gusts - 32) * 3.5) : 100;
  const safety_score = Math.round(clamp(
    safety.safetyLevel === "DANGEROUS"
      ? Math.min(34, swellSafety * 0.5 + windSafety * 0.3 + periodSafety * 0.2)
      : swellSafety * 0.45 + windSafety * 0.35 + periodSafety * 0.20,
    0,
    100
  ));
  const safety_band = safety.safetyLevel === "DANGEROUS" ? "HAZARDOUS" : safety.safetyLevel;

  const rankedSpecies = (spot.species || [])
    .map((id) => FISH_INDEX.get(id))
    .filter(Boolean)
    .map((fish) => scoreSpeciesForSpot(spot, fish, currentMarine, currentWeather, tideState))
    .sort((a, b) => b.score - a.score);
  const activeSpecies = rankedSpecies.slice(0, 3);

  const bestFishScore = activeSpecies.length ? activeSpecies[0].score : 0;
  let fishMultiplier = 0.55 + 0.45 * (bestFishScore / 100);
  if (activeSpecies.length === 0) fishMultiplier = 0.5;
  if (bestFishScore < 30) fishMultiplier = Math.min(fishMultiplier, 0.6);

  const biteRaw = (swell * 0.40 + wind * 0.18 + tide * 0.18 + time * 0.14) * fishMultiplier + bestFishScore * 0.10;
  const bite_score = Math.round(clamp(biteRaw, 0, 100));

  // Keep overallScore aligned with bite activity while letting tier/verdict reflect hard safety gates.
  const overall = bite_score;
  const fishability_status =
    safety_band === "HAZARDOUS" ? "HAZARDOUS" : bite_score >= 75 ? "GO" : bite_score >= 45 ? "CAUTION" : "NO_GO";
  const tier = safety_band === "HAZARDOUS" || bite_score < 45 ? "red" : bite_score >= 75 ? "green" : "amber";
  const verdict = safety_band === "HAZARDOUS" ? "Dangerous" : bite_score >= 75 ? "Good" : bite_score >= 45 ? "Fair" : "Poor";

  return {
    overallScore: overall,
    safetyLevel: safety.safetyLevel,
    tier,
    parts,
    safetyFlags: safety.flags,
    safetyReasons: safety.reasons,
    activeSpecies,
    species_match: rankedSpecies.slice(0, 6),
    verdict,
    safety_score,
    safety_band,
    fishability_status,
    bite_score,
    inputs: {
      max_safe_swell_m: maxSafeSwell,
      max_safe_period_s: maxSafePeriod,
      access_risk: spot.access_risk || (spot.rocky ? "HIGH_SURGE_RISK" : "LOW"),
      bottom_type: spot.bottom_type || (spot.terrain === "breakwater" ? "BREAKWATER" : spot.terrain === "estuary" ? "ESTUARY_MOUTH" : spot.rocky ? "FLAT_ROCK" : "SAND"),
    },
  };
}
