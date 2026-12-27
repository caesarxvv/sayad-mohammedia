// Deterministic, transparent spot scoring and safety engine.
// calculateSpotScore(spot, currentMarine, currentWeather, tideState) -> 0..100 score + safety + top fish.
// Spot rating now depends on fish presence/activity (season, weather, temperature, habits) and is intentionally harsh.

import { classifyTimeOfDay, timeScore, moonPhase } from "./astro.js";
import { FISH_SPECIES } from "../data/fishSpecies.js";
import { classifyZone } from "../data/moroccoZones.js";
import { ruleForScientific, tideStateFromRule, lightToTime } from "../data/speciesRules.js";
import { computeOceanState } from "../engine/oceanState.js";
import { computeForageIndices, speciesForageScore } from "../engine/trophic.js";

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
  ar: { rising: "البحر طالع", falling: "البحر نازل" },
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
  const swellHeight = num(marine?.swellWaveHeight, wave);
  const tod = classifyTimeOfDay(weather);
  const state = tideState?.state || "rising";
  const rule = ruleForScientific(fish.scientific);
  const swellRange = rule ? [rule.swell_height_m.min, rule.swell_height_m.max] : (fish.idealSwell || [0.5, 1.8]);
  const [min, max] = swellRange;
  const tol = fish.tolerance || 0.8;
  const heightFit = rangeFit(swellHeight, min, max, tol);
  const period = num(marine?.swellWavePeriod, num(marine?.wavePeriod));
  let periodFit = 100;
  if (rule) { periodFit = rangeFit(period, rule.swell_period_s.min, rule.swell_period_s.max, 0.8); }
  const swellFit = heightFit * 0.7 + periodFit * 0.3;
  const timeList = rule ? [...new Set(rule.best_light.map(lightToTime))] : (fish.bestTimes || []);
  const timeFit = timeScore(timeList, tod);
  const tideList = rule ? rule.preferred_tide.map(tideStateFromRule).filter(Boolean) : (fish.preferredTide || []);
  const tideFit = tideScore(tideList, tideState);
  const water = num(marine?.seaSurfaceTemperature);
  const waterRange = rule ? [rule.sst_c.min, rule.sst_c.max] : (fish.waterTemp || [12, 26]);
  const [tmin, tmax] = waterRange;
  let waterFit = 75;
  if (water > 0) {
    if (water >= tmin && water <= tmax) waterFit = 100;
    else waterFit = clamp(100 - Math.min(Math.abs(water - tmin), Math.abs(water - tmax)) * 12, 25, 90);
  }
  const wf = windScore(spot, weather?.windSpeed, weather?.windGusts, weather?.windDirection);
  const moon = moonPhase(weather?.timeIso);
  // moon fit: spring tides (new/full) boost feeding for most shore species
  const moonFit = moon.springTide ? 100 : moon.name.includes('quarter') ? 70 : 82;
  // pressure fit: falling/low pressure often triggers feeding; use absolute level as proxy
  const pressureVal = num(weather?.pressure, 1013);
  const pressureFit = pressureVal < 1008 ? 95 : pressureVal < 1015 ? 85 : 70;
  const idx = (spot.species || []).indexOf(fish.id);
  let affinity = idx < 0 ? 0.55 : Math.max(0.70, 1 - idx * 0.05);

  // season (peak months)
  const m = monthOf(weather);
  const peakMonths = Array.isArray(fish.peakMonths) ? fish.peakMonths : [];
  let monthFit = 70;
  if (peakMonths.length) {
    if (peakMonths.includes(m)) monthFit = 100;
    else if (peakMonths.length >= 12) monthFit = 90;
    else monthFit = 35;
  }
  // wind max for species
  const wSpeed = num(weather?.windSpeed);
  let windSpeciesFit = 100;
  if (wSpeed > (fish.windMax || 28)) windSpeciesFit = clamp(100 - (wSpeed - (fish.windMax||28)) * 4, 0, 60);

  // Micro-habitat substrate matching (rocky/reef/breakwater vs sandy/estuary)
  const d = spotSafetyDefaults(spot);
  const fid = String(fish.id || "");
  const isRockySpecies = /^(sargue|vieille|congre|dorade|sar_tambour|poulpe|RK-|SP-01|SP-04|SP-06)/.test(fid);
  const isSandySpecies = /^(marbre|sole|FL-|DR-|SD-|SP-07)/.test(fid);
  let substrateBonus = 0;
  if (d.bottom === "FLAT_ROCK" || d.bottom === "REEF" || d.bottom === "BREAKWATER") {
    if (isRockySpecies) substrateBonus += 6;
    if (isSandySpecies && d.bottom === "REEF") substrateBonus -= 6;
  } else if (d.bottom === "SAND" || d.bottom === "ESTUARY_MOUTH") {
    if (isSandySpecies) substrateBonus += 6;
    if (isRockySpecies && d.bottom === "SAND") substrateBonus -= 7;
  }

  // 3h pressure trend & post-rain turbidity boost for ambush/surf predators
  const pTrend = num(weather?.pressureTrendHpa, 0);
  const rain3h = num(weather?.recentRainMm, 0);
  const isPredator = /^(loubine|courbine|tassergal|liche|PR-|DR-)/.test(fid);
  let weatherBonus = 0;
  if (isPredator && (pTrend <= -0.8 || rain3h >= 0.4)) weatherBonus += 5;

  // Enriched water zone & activity cycle alignment (uses all 148 enriched species)
  const zones = Array.isArray(fish.waterZones) ? fish.waterZones : [];
  if (zones.length > 0) {
    if ((d.bottom === "FLAT_ROCK" || d.bottom === "REEF" || d.bottom === "BREAKWATER") && zones.includes("Reef / Rocky")) {
      substrateBonus += 3;
    } else if (d.bottom === "SAND" && (zones.includes("Sandy / Soft") || zones.includes("Surf Zone"))) {
      substrateBonus += 3;
    } else if (d.bottom === "ESTUARY_MOUTH" && zones.includes("Estuary / Lagoon")) {
      substrateBonus += 4;
    }
  }
  if (fish.activityCycle === "Nocturnal" && tod === "night") weatherBonus += 4;
  if (fish.activityCycle === "Crepuscular" && (tod === "dawn" || tod === "dusk")) weatherBonus += 4;
  if (fish.activityCycle === "Diurnal" && tod === "day") weatherBonus += 3;

  // Living Ecosystem: 72h ocean state & trophic prey activation
  const oceanState = computeOceanState(marine, weather, spot);
  const forage = computeForageIndices(spot, oceanState, tideState, tod);
  const forageScore = speciesForageScore(fish, forage);

  // Depth envelope gate (penalize deep-only species at shallow shore spots)
  const spotDepth = typeof spot.depthM === "number" ? spot.depthM : null;
  let depthPenalty = 0;
  if (spotDepth != null && typeof fish.depthMinM === "number" && fish.depthMinM > spotDepth + 20) {
    depthPenalty = -18;
  }

  // Post-storm & upwelling living bonuses
  if (oceanState.postStormPulse && /sargus|aurata|labrax|regius|cervinus/i.test(String(fish.scientific || ""))) {
    weatherBonus += 5;
  }
  if (oceanState.upwellingActive && String(fish.dietType || "").toLowerCase().includes("pisciv")) {
    weatherBonus += 5;
  }

  // Weights blend evidence-based physics with live trophic food availability
  const baseRaw = affinity * (
    swellFit * 0.22 +
    timeFit * 0.18 +
    tideFit * 0.14 +
    waterFit * 0.13 +
    forageScore * 0.10 +
    wf * 0.05 +
    monthFit * 0.09 +
    windSpeciesFit * 0.03 +
    moonFit * 0.03 +
    pressureFit * 0.03
  ) + substrateBonus + weatherBonus + depthPenalty;
  const raw = baseRaw;

  // harsh: if several core factors fail, penalise further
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
    swellEnergy: oceanState.swellEnergy,
    forageScore,
    clarity: oceanState.clarity,
    foamZone: oceanState.foamZone,
    timeFit: timeFit >= 90,
    tod,
    tideFit: tideFit >= 90,
    tideState: state,
    waterFit: waterFit >= 85,
    waterValue: water > 0 ? Number(water.toFixed(1)) : 0,
    monthFit: monthFit >= 85,
    monthValue: m,
    moonFit: moonFit >= 85,
    moonPhase: moon.name,
    moonIllumination: moon.illumination,
    pressureFit: pressureFit >= 80,
    pressureValue: Number(pressureVal.toFixed(1)),
  };

  const baitTags = [...(fish.baits?.en || []), ...(fish.lures?.en || [])].slice(0, 3);
  const rigTag = String(fish.rig?.en || "").split(/[;.]/)[0].trim().slice(0, 90);
  const candidate = {
    speciesId: fish.id,
    name: fish.nameEn,
    nameAr: fish.nameAr || "",
    nameDarija: fish.nameDarija || "",
    scientific: fish.scientific || "",
    localName: `${fish.nameDarija} · ${fish.nameFr}`,
    emoji: fish.emoji || "🐟",
    score: Math.round(clamp(score, 0, 100)),
    reason: "",
    factors,
    baitTags,
    rigTags: rigTag ? [rigTag] : [],
    iucnCode: fish.iucnCode || null,
    hasHazardNote: Boolean(fish.hasHazardNote),
    forageScore,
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

// ---------------------------------------------------------------------------
// Module 1: decoupled safety / bite / species scoring.
// Sea safety and fish bite activity are computed on separate layers and are
// NEVER blended into one composite number. overallScore is a legacy alias of
// bite_score. A hard safety cap always sets fishability_status = HAZARDOUS.
// ---------------------------------------------------------------------------

function angularDiff(a, b) {
  return Math.abs(((((a - b) % 360) + 540) % 360) - 180);
}

/** Fill the new per-spot safety fields with conservative defaults when a seed or custom pin omits them. */
export function spotSafetyDefaults(spot) {
  const terrain = String(spot?.terrain || spot?.shoreType || "").toLowerCase();
  let bottom = spot?.bottom_type;
  if (!bottom) {
    if (/breakwater|jetty|pier|digue/.test(terrain)) bottom = "BREAKWATER";
    else if (/estuary|river|embouchure/.test(terrain)) bottom = "ESTUARY_MOUTH";
    else if (/reef/.test(terrain)) bottom = "REEF";
    else if (/rock|flat/.test(terrain)) bottom = "FLAT_ROCK";
    else if (/surf|beach|sand/.test(terrain)) bottom = "SAND";
    else bottom = spot?.rocky ? "MIXED" : "SAND";
  }
  const rocky = Boolean(spot?.rocky) || /rock|reef|breakwater/.test(String(bottom).toLowerCase());
  const access = spot?.access_risk || (bottom === "BREAKWATER" || bottom === "REEF" ? "HIGH_SURGE_RISK" : rocky ? "MODERATE" : "LOW");
  const shoreFace = Number.isFinite(spot?.shore_face_deg) ? spot.shore_face_deg : Number.isFinite(spot?.coastFacingDeg) ? spot.coastFacingDeg : 320;
  const maxSwell = spot?.hazard_thresholds?.max_safe_swell_m ?? Math.min(2.3, spot?.maxWave ?? (access === "HIGH_SURGE_RISK" ? 1.6 : rocky ? 2.0 : 2.3));
  const maxPeriod = spot?.hazard_thresholds?.max_safe_period_s ?? (access === "HIGH_SURGE_RISK" ? 13 : rocky ? 14 : 16);
  return { bottom, access, rocky, shoreFace, maxSwell, maxPeriod };
}

/** Layer 1: sea safety only. Hard caps on swell, period, gusts and onshore wind return HAZARDOUS. */
export function evaluateSeaSafety(spot, marine, weather) {
  const d = spotSafetyDefaults(spot);
  const waveH = Math.max(num(marine?.waveHeight), num(marine?.swellWaveHeight));
  const swellH = num(marine?.swellWaveHeight, waveH);
  const period = num(marine?.swellWavePeriod, num(marine?.wavePeriod));
  const wind = num(weather?.windSpeed);
  const gust = num(weather?.windGusts);
  const windDir = num(weather?.windDirection, d.shoreFace);
  const shoreDiff = angularDiff(windDir, d.shoreFace);
  const onshore = shoreDiff <= 60;
  const windLimit = d.access === "HIGH_SURGE_RISK" ? 30 : d.access === "MODERATE" ? 38 : 45;

  const flags = [];
  const hardCaps = [];
  const reasons = [];
  const addHard = (key, values, text) => {
    flags.push({ key, values });
    hardCaps.push(key);
    reasons.push(text);
  };

  const swellLimit = Math.min(d.maxSwell, 2.3);
  if (swellH > d.maxSwell + 1e-9) {
    addHard("hazardSwell", { swell: swellH.toFixed(1), limit: d.maxSwell.toFixed(1), spot: spot.shortName || spot.name || "this spot" },
      `Swell ${swellH.toFixed(1)} m is above the safe limit of ${d.maxSwell.toFixed(1)} m for this spot.`);
  } else if (waveH > swellLimit + 1e-9) {
    addHard("hazardSwell", { swell: waveH.toFixed(1), limit: swellLimit.toFixed(1), spot: spot.shortName || spot.name || "this spot" },
      `Total wave height ${waveH.toFixed(1)} m is above the safe limit of ${swellLimit.toFixed(1)} m for this spot.`);
  }
  if (period > d.maxPeriod + 1e-9) {
    addHard("hazardPeriod", { period: Math.round(period), limit: d.maxPeriod, swell: swellH.toFixed(1) },
      `Swell period ${Math.round(period)} s is above the safe limit of ${d.maxPeriod} s. Long-period sets can be much larger.`);
  }
  if (gust > 45) {
    addHard("hazardGusts", { gusts: Math.round(gust), limit: 45 }, `Wind gusts reach ${Math.round(gust)} km/h (limit 45 km/h). Stay off exposed marks.`);
  }
  if (onshore && wind > windLimit && wind >= 25) {
    addHard("hazardOnshoreWind", { wind: Math.round(wind), limit: windLimit, dir: compass(windDir) },
      `Onshore wind ${Math.round(wind)} km/h from ${compass(windDir)} is above the ${windLimit} km/h limit for this shore.`);
  }

  // Caution flags only apply when no hard cap fired.
  const cautions = [];
  if (!hardCaps.length) {
    const swellRatio = d.maxSwell > 0 ? swellH / d.maxSwell : 0;
    const periodRatio = d.maxPeriod > 0 ? period / d.maxPeriod : 0;
    const gustRatio = gust / 45;
    if (swellRatio > 0.8) {
      cautions.push({ key: "cautionSwellMargin", values: { swell: swellH.toFixed(1), limit: d.maxSwell.toFixed(1) } });
      reasons.push(`Swell ${swellH.toFixed(1)} m is near the ${d.maxSwell.toFixed(1)} m safe limit.`);
    }
    if (periodRatio > 0.8) {
      cautions.push({ key: "cautionPeriodMargin", values: { period: Math.round(period), limit: d.maxPeriod } });
      reasons.push(`Swell period ${Math.round(period)} s is near the ${d.maxPeriod} s safe limit.`);
    }
    if (gustRatio > 0.65 || wind > windLimit * 0.8) {
      cautions.push({ key: gustRatio > 0.8 ? "cautionGusts" : "cautionWind", values: { gusts: Math.round(gust), wind: Math.round(wind), limit: windLimit } });
      reasons.push(`Wind is strong for this shore (${Math.round(wind)} km/h, gusts ${Math.round(gust)} km/h).`);
    }
    if (onshore && wind >= 18 && d.access !== "LOW") {
      cautions.push({ key: "cautionOnshoreSurge", values: { wind: Math.round(wind), dir: compass(windDir) } });
      reasons.push(`Wind from ${compass(windDir)} blows onshore toward this shore. Watch for surge and spray.`);
    }
    if (d.access === "HIGH_SURGE_RISK" && swellRatio > 0.6) {
      cautions.push({ key: "cautionSurgeAccess", values: { swell: swellH.toFixed(1) } });
      reasons.push("This mark has a high surge risk. High swell can cut off the exit.");
    }
  }
  flags.push(...cautions);

  // Transparent penalties from a 100-point base. The contributions add up to safety_score.
  const swellRatio = d.maxSwell > 0 ? swellH / d.maxSwell : 0;
  const periodRatio = d.maxPeriod > 0 ? period / d.maxPeriod : 0;
  const windRatio = Math.max(windLimit > 0 ? wind / windLimit : 0, gust / 45);
  const swellPenalty = swellRatio > 0.75 ? Math.round(Math.min(60, Math.pow((swellRatio - 0.75) / 0.25, 1.25) * 40)) : 0;
  const periodPenalty = periodRatio > 0.75 ? Math.round(Math.min(40, Math.pow((periodRatio - 0.75) / 0.25, 1.25) * 26)) : 0;
  const windPenalty = windRatio > 0.6 ? Math.round(Math.min(50, Math.pow((windRatio - 0.6) / 0.4, 1.2) * 32)) : 0;
  const onshorePenalty = Math.round((shoreDiff <= 35 ? 12 : 6) * Math.min(1, wind / 25) * (d.access === "HIGH_SURGE_RISK" ? 1.5 : 1));
  const accessPenalty = d.access === "HIGH_SURGE_RISK" ? 14 : d.access === "MODERATE" ? 5 : 0;
  const score = Math.round(clamp(100 - swellPenalty - periodPenalty - windPenalty - onshorePenalty - accessPenalty, 0, 100));

  const factors = [
    { key: "swell_margin", label: "Swell vs safe limit", value: `${swellH.toFixed(1)} m / ${d.maxSwell.toFixed(1)} m`, weight: 1, contribution: -swellPenalty },
    { key: "period_margin", label: "Period vs safe limit", value: `${Math.round(period)} s / ${d.maxPeriod} s`, weight: 1, contribution: -periodPenalty },
    { key: "wind_margin", label: "Wind and gusts", value: `${Math.round(wind)} km/h · ${Math.round(gust)} km/h`, weight: 1, contribution: -windPenalty },
    { key: "shore_alignment", label: "Wind vs shore face", value: `${compass(windDir)} → ${compass(d.shoreFace)} (${onshore ? "onshore" : "offshore / cross"})`, weight: 1, contribution: -onshorePenalty },
    { key: "access_risk", label: "Access risk", value: d.access, weight: 1, contribution: -accessPenalty },
  ];

  const level = hardCaps.length ? "HAZARDOUS" : cautions.length || score < 75 ? "CAUTION" : "SAFE";
  return { safety_score: score, safety_band: level, level, flags, reasons, hard_caps: hardCaps, factors, shoreDiff, onshore, limits: { maxSwell: d.maxSwell, maxPeriod: d.maxPeriod, windLimit }, bottom_type: d.bottom, access_risk: d.access, shore_face_deg: d.shoreFace };
}

/** Layer 2: fish bite activity only (no sea-safety input). */
export function evaluateBite(spot, marine, weather, tideState) {
  const tod = classifyTimeOfDay(weather);
  const d = spotSafetyDefaults(spot);
  const tide = tideScore(spot.bestTide, tideState);
  const sst = num(marine?.seaSurfaceTemperature);
  let sstFit = 75;
  if (sst > 0) {
    if (sst >= 15 && sst <= 22) sstFit = 100;
    else sstFit = clamp(100 - Math.min(Math.abs(sst - 15), Math.abs(sst - 22)) * 9, 25, 90);
  }
  const lightFit = tod === "dawn" || tod === "dusk" ? 100 : tod === "night" ? 78 : 55;
  const rain = Math.max(0, num(weather?.recentRainMm));
  const turbidSpecies = d.bottom === "ESTUARY_MOUTH" || /surf|beach|sand/i.test(String(spot.terrain || ""));
  let turbidityFit = turbidSpecies ? 70 : 60;
  if (rain >= 0.5) turbidityFit = turbidSpecies ? 100 : 75;
  else if (rain >= 0.1) turbidityFit = turbidSpecies ? 85 : 65;
  const hasTrend = typeof weather?.pressureTrendHpa === "number" && Number.isFinite(weather.pressureTrendHpa);
  const trend = hasTrend ? weather.pressureTrendHpa : 0;
  const pressure = num(weather?.pressure, 1013);
  let pressureFit;
  let pressureNote;
  if (hasTrend) {
    pressureFit = trend <= -1 ? 100 : trend <= -0.3 ? 88 : trend <= 0.3 ? 72 : trend <= 1 ? 55 : 40;
    pressureNote = trend < -0.3 ? "Falling pressure often starts a feeding window." : trend > 0.3 ? "Rising pressure often slows the bite." : "Stable pressure: neutral.";
  } else {
    pressureFit = pressure < 1008 ? 95 : pressure < 1015 ? 85 : 70;
    pressureNote = "3-hour trend unavailable; using the pressure level as a fallback.";
  }
  // Evidence review: solar window 26%, sea temperature 30%, tide 20%, rain/turbidity 16%,
  // pressure trend 8% (the weakest signal in field studies, kept as a small adjustment).
  const weights = { tide: 0.20, light: 0.26, sst: 0.30, turbidity: 0.16, pressure: 0.08 };
  const raw = [
    { key: "tide_stage", label: "Tide stage alignment", value: tideState?.state ? `${tideState.state}${tideState.nextHigh?.hoursAway >= 0 ? ` · next high in ${tideState.nextHigh.hoursAway} h` : ""}` : "unknown", weight: weights.tide, contribution: tide * weights.tide, note: tide >= 90 ? "The tide stage is in this spot's best window." : "The tide stage is not ideal for this spot." },
    { key: "solar_window", label: "Dawn / dusk solar window", value: tod, weight: weights.light, contribution: lightFit * weights.light, note: tod === "dawn" || tod === "dusk" ? "Low light is a prime feeding window." : tod === "night" ? "Night feeding windows depend on lights and moon." : "Daylight is usually a weaker window." },
    { key: "sea_temperature", label: "Sea surface temperature", value: sst > 0 ? `${sst.toFixed(1)} °C` : "unknown", weight: weights.sst, contribution: sstFit * weights.sst, note: sst > 0 ? "Generic shore-fish comfort range is 15–22 °C." : "No sea temperature value." },
    { key: "turbidity_rain", label: "Turbidity / post-rain", value: `${rain.toFixed(1)} mm recent rain`, weight: weights.turbidity, contribution: turbidityFit * weights.turbidity, note: turbidSpecies ? "Estuary or surf bottom: rain and murky water help." : "Open shore: rain has a smaller effect." },
    { key: "pressure_trend", label: "Pressure trend (3 h)", value: hasTrend ? `${trend > 0 ? "+" : ""}${trend.toFixed(1)} hPa` : `${Math.round(pressure)} hPa (level)`, weight: weights.pressure, contribution: pressureFit * weights.pressure, note: pressureNote },
  ];
  const score = Math.round(clamp(raw.reduce((a, f) => a + f.contribution, 0), 0, 100));
  return { bite_score: score, factors: raw, weights };
}

/**
 * Community catch signal: pooled catch logs from the database (spot + species).
 * Uses Beta-Binomial shrinkage: the model score is the prior with m pseudo-reports,
 * real catch reports move it slowly. Without reports the score is unchanged.
 */
export function communitySignal(candidate, stat) {
  const reports = Math.max(0, Math.floor(num(stat?.reports)));
  const catches = Math.max(0, Math.floor(num(stat?.catches)));
  if (!reports) {
    return { ...candidate, modelScore: candidate.score, evidence: { reports: 0, catches: 0, lastCaught: null, adjusted: false, strength: "none" } };
  }
  const prior = clamp(candidate.score, 0, 100) / 100;
  const m = 6; // pseudo-reports: 6 model reports weigh as much as 1 real report at first
  const n = Math.min(24, reports); // cap so old data cannot freeze the score
  const k = Math.min(n, catches > 0 ? Math.max(1, reports) : 0);
  const posterior = (prior * m + k) / (m + n);
  const score = Math.round(clamp(posterior * 100, 0, 100));
  const strength = reports >= 8 ? "strong" : reports >= 3 ? "fair" : "early";
  return {
    ...candidate,
    score,
    modelScore: candidate.score,
    evidence: {
      reports,
      catches,
      lastCaught: stat?.lastCaught ?? null,
      adjusted: true,
      strength,
      delta: score - candidate.score,
    },
  };
}

export function calculateSpotScore(spot, currentMarine, currentWeather, tideState, community) {
  const tod = classifyTimeOfDay(currentWeather);
  const wave = num(currentMarine?.waveHeight);
  const period = num(currentMarine?.swellWavePeriod, num(currentMarine?.wavePeriod));
  const periods = spot.idealSwell || { min: 0.5, max: 1.8 };

  let swell = rangeFit(wave, periods.min, periods.max, spot.swellTolerance || 0.8);
  if (period >= 9 && period <= 15) swell += 4;
  if (spot.id === "oued_mellah" && period > 11) swell += 3;
  if (Number.isFinite(spot?.coastFacingDeg) && Number.isFinite(currentMarine?.swellWaveDirection)) {
    const diff = Math.abs((((currentMarine.swellWaveDirection - spot.coastFacingDeg + 180) % 360) + 360) % 360 - 180);
    if (diff > 60) swell = Math.max(0, swell - 8);
  }
  swell = clamp(swell, 0, 100);

  // Zone classification (Morocco)
  const zone = classifyZone(spot.lat, spot.lon);
  spot.zoneId = zone.zone_id;
  spot.zoneName = zone.name;

  const wind = windScore(spot, currentWeather?.windSpeed, currentWeather?.windGusts, currentWeather?.windDirection);
  const tide = tideScore(spot.bestTide, tideState);
  const time = timeScore(spot.bestTimes, tod);
  const parts = { swell: Math.round(swell), wind: Math.round(wind), tide: Math.round(tide), time: Math.round(time) };

  const safety = evaluateSeaSafety(spot, currentMarine, currentWeather);
  const bite = evaluateBite(spot, currentMarine, currentWeather, tideState);

  const stats = community && spot?.id ? community : null;
  const rankedSpecies = (spot.species || [])
    .map((id) => FISH_INDEX.get(id))
    .filter(Boolean)
    .map((fish) => communitySignal(scoreSpeciesForSpot(spot, fish, currentMarine, currentWeather, tideState), stats ? stats[`${spot.id}|${fish.id}`] : null))
    .sort((a, b) => b.score - a.score || String(a.speciesId).localeCompare(String(b.speciesId)));
  const activeSpecies = rankedSpecies.slice(0, 3);
  const species_match = rankedSpecies.slice(0, 6);

  const biteScore = bite.bite_score;
  const hazard = safety.safety_band === "HAZARDOUS";
  const fishability_status = hazard ? "HAZARDOUS" : safety.safety_band === "CAUTION" ? "CAUTION" : "SAFE";
  const tier = hazard || biteScore < 45 ? "red" : biteScore >= 75 ? "green" : "amber";
  const d = spotSafetyDefaults(spot);
  const inputs = {
    forecast_hour: currentWeather?.timeIso ?? null,
    time_of_day: tod,
    swell_m: Number(num(currentMarine?.swellWaveHeight, wave).toFixed(2)),
    wave_height_m: Number(wave.toFixed(2)),
    swell_period_s: Number(period.toFixed(1)),
    swell_direction_deg: currentMarine?.swellWaveDirection ?? null,
    wind_kmh: Number(num(currentWeather?.windSpeed).toFixed(1)),
    gust_kmh: Number(num(currentWeather?.windGusts).toFixed(1)),
    wind_direction_deg: currentWeather?.windDirection ?? null,
    shore_face_deg: d.shoreFace,
    pressure_hpa: currentWeather?.pressure ?? null,
    pressure_trend_3h_hpa: typeof currentWeather?.pressureTrendHpa === "number" ? currentWeather.pressureTrendHpa : null,
    recent_rain_mm: Number(Math.max(0, num(currentWeather?.recentRainMm)).toFixed(2)),
    sea_temp_c: currentMarine?.seaSurfaceTemperature ?? null,
    tide_state: tideState?.state ?? null,
    tide_level_m: tideState?.level ?? null,
    bottom_type: d.bottom,
    access_risk: d.access,
    max_safe_swell_m: d.maxSwell,
    max_safe_period_s: d.maxPeriod,
  };

  return {
    overallScore: biteScore,
    safetyLevel: hazard ? "DANGEROUS" : safety.safety_band,
    safety_score: safety.safety_score,
    bite_score: biteScore,
    safety_band: safety.safety_band,
    fishability_status,
    hard_caps: safety.hard_caps,
    safety_factors: safety.factors,
    bite_factors: bite.factors,
    inputs,
    species_match,
    tier,
    parts,
    safetyFlags: safety.flags,
    safetyReasons: safety.reasons,
    activeSpecies,
  };
}
