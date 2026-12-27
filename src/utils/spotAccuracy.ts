import type { Spot } from '../types';

export interface SpeciesBehaviorProfile {
  speciesId: string;
  /** Preferred bottom/substrate types */
  substrates: Array<'rocky' | 'sandy' | 'mixed' | 'port' | 'reef' | 'estuary'>;
  /** Real water zones from Wikipedia enrichment */
  waterZones: string[];
  /** Ideal swell height range in meters [min, max] */
  idealSwellM: [number, number];
  /** Maximum wind speed in km/h before feeding drops */
  maxWindKmh: number;
  /** Preferred tide states */
  preferredTides: Array<'rising' | 'falling' | 'high' | 'low'>;
  /** Peak months (1-12) */
  peakMonths: number[];
  /** Preferred water temperature range in Celsius [min, max] */
  waterTempC: [number, number];
  /** Preferred feeding periods */
  feedingTimes: Array<'dawn' | 'day' | 'dusk' | 'night'>;
  /** Activity cycle from enrichment */
  activityCycle?: 'Diurnal' | 'Nocturnal' | 'Crepuscular' | null;
  /** Social behavior from enrichment */
  socialBehavior?: string | null;
  /** Diet classification from enrichment */
  dietType?: string | null;
  /** Depth bounds in meters */
  depthMinM?: number | null;
  depthMaxM?: number | null;
  /** Conservation status (LC, NT, VU, EN, CR, DD) */
  iucnCode?: string | null;
  /** True if venomous/hazardous to handle */
  hasHazardNote?: boolean;
}

export interface SpotAccuracyBreakdown {
  speciesId: string;
  overall: number; // 0 - 100
  habitatFit: number; // 0 - 100
  weatherFit: number; // 0 - 100
  tideFit: number; // 0 - 100
  timeFit: number; // 0 - 100
  seasonFit: number; // 0 - 100
  communityBoost: number; // 0 - 15
  protectedWarning: boolean;
  hazardWarning: boolean;
}

export interface AccuracyConditions {
  swellM?: number | null;
  windKmh?: number | null;
  waterTempC?: number | null;
  tideState?: 'rising' | 'falling' | 'high' | 'low' | string;
  hour?: number; // 0 - 23 local Morocco hour
  month?: number; // 1 - 12
}

/**
 * Builds a SpeciesBehaviorProfile directly from any enriched species object
 * in FISH_DATABASE / ALL_SPECIES (including Wikipedia enrichment fields).
 */
export function profileFromSpecies(s: Record<string, any>): SpeciesBehaviorProfile {
  const zones: string[] = Array.isArray(s.waterZones) ? s.waterZones : [];
  const hab = `${s.habitat || ''} ${zones.join(' ')}`.toLowerCase();
  const substrates: SpeciesBehaviorProfile['substrates'] = [];
  if (/rock|reef|kelp|cliff|cave/.test(hab)) substrates.push('rocky', 'reef');
  if (/sand|soft|beach|surf|benthic/.test(hab)) substrates.push('sandy');
  if (/port|harbor|jetty|marina|pier/.test(hab)) substrates.push('port');
  if (/estuar|lagoon|river|mouth|brackish/.test(hab)) substrates.push('estuary');
  if (substrates.length === 0) substrates.push('mixed');

  const cycle = s.activityCycle as SpeciesBehaviorProfile['activityCycle'];
  const rawTimes: string[] = Array.isArray(s.bestTimes) ? s.bestTimes : [];
  const feedingTimes = new Set<'dawn' | 'day' | 'dusk' | 'night'>(
    rawTimes.filter((t): t is 'dawn' | 'day' | 'dusk' | 'night' =>
      t === 'dawn' || t === 'day' || t === 'dusk' || t === 'night'
    )
  );
  if (cycle === 'Nocturnal') {
    feedingTimes.add('night');
    feedingTimes.add('dusk');
  } else if (cycle === 'Diurnal') {
    feedingTimes.add('day');
    feedingTimes.add('dawn');
  } else if (cycle === 'Crepuscular') {
    feedingTimes.add('dawn');
    feedingTimes.add('dusk');
  }
  if (feedingTimes.size === 0) {
    feedingTimes.add('dawn');
    feedingTimes.add('dusk');
  }

  return {
    speciesId: String(s.id),
    substrates,
    waterZones: zones,
    idealSwellM:
      Array.isArray(s.idealSwell) && s.idealSwell.length >= 2
        ? [Number(s.idealSwell[0]), Number(s.idealSwell[1])]
        : [0.4, 1.8],
    maxWindKmh: typeof s.windMax === 'number' ? s.windMax : 28,
    preferredTides: Array.isArray(s.preferredTide) && s.preferredTide.length
      ? (s.preferredTide as Array<'rising' | 'falling' | 'high' | 'low'>)
      : ['rising', 'falling'],
    peakMonths: Array.isArray(s.peakMonths) && s.peakMonths.length
      ? (s.peakMonths as number[])
      : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    waterTempC:
      Array.isArray(s.waterTemp) && s.waterTemp.length >= 2
        ? [Number(s.waterTemp[0]), Number(s.waterTemp[1])]
        : [14, 24],
    feedingTimes: [...feedingTimes],
    activityCycle: cycle ?? null,
    socialBehavior: s.socialBehavior ?? null,
    dietType: s.dietType ?? null,
    depthMinM: typeof s.depthMinM === 'number' ? s.depthMinM : null,
    depthMaxM: typeof s.depthMaxM === 'number' ? s.depthMaxM : null,
    iucnCode: s.iucnCode ?? null,
    hasHazardNote: Boolean(s.hasHazardNote),
  };
}

function periodForHour(hour: number): 'dawn' | 'day' | 'dusk' | 'night' {
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

/**
 * Computes a calibrated 0-100 accuracy score for a fish species at a specific spot
 * under given marine/weather/time conditions using enriched behavior profiles.
 */
export function computeFishSpotAccuracy(
  profile: SpeciesBehaviorProfile,
  spot: Spot,
  conditions: AccuracyConditions,
  communityReports = 0
): SpotAccuracyBreakdown {
  // 1. Habitat & water zone fit (25%)
  const spotType = (spot.type || '').toLowerCase();
  const isRocky = Boolean(spot.rocky) || /rock|reef|cliff/.test(spotType);
  const isPort = /port|jetty|harbor|pier/.test(spotType);
  const isEstuary = /estuar|lagoon|oued|river/.test(spotType);
  const isSurf = /beach|surf|plage|sand/.test(spotType);

  let habitatFit = 62;
  if (isRocky && (profile.substrates.includes('rocky') || profile.waterZones.includes('Reef / Rocky'))) {
    habitatFit = 95;
  } else if (isPort && profile.substrates.includes('port')) {
    habitatFit = 92;
  } else if (isEstuary && (profile.substrates.includes('estuary') || profile.waterZones.includes('Estuary / Lagoon'))) {
    habitatFit = 94;
  } else if (isSurf && (profile.substrates.includes('sandy') || profile.waterZones.includes('Surf Zone') || profile.waterZones.includes('Sandy / Soft'))) {
    habitatFit = 90;
  } else if (profile.substrates.includes('mixed')) {
    habitatFit = 78;
  }

  // 2. Weather & water temp fit (25%)
  let weatherFit = 78;
  if (typeof conditions.swellM === 'number') {
    const [minS, maxS] = profile.idealSwellM;
    if (conditions.swellM >= minS && conditions.swellM <= maxS) {
      weatherFit += 16;
    } else if (conditions.swellM > maxS * 1.5) {
      weatherFit -= 35;
    } else {
      weatherFit -= 14;
    }
  }
  if (typeof conditions.windKmh === 'number' && conditions.windKmh > profile.maxWindKmh) {
    weatherFit -= Math.min(35, Math.round((conditions.windKmh - profile.maxWindKmh) * 1.5));
  }
  if (typeof conditions.waterTempC === 'number') {
    const [tMin, tMax] = profile.waterTempC;
    if (conditions.waterTempC >= tMin && conditions.waterTempC <= tMax) {
      weatherFit += 6;
    } else {
      weatherFit -= 12;
    }
  }
  weatherFit = Math.max(0, Math.min(100, weatherFit));

  // 3. Tide fit (15%)
  const tide = (conditions.tideState || '').toLowerCase() as 'rising' | 'falling' | 'high' | 'low';
  const tideFit = profile.preferredTides.includes(tide) ? 95 : 62;

  // 4. Time-of-day & activity cycle fit (15%)
  const hour = typeof conditions.hour === 'number' ? conditions.hour : new Date().getHours();
  const period = periodForHour(hour);
  let timeFit = profile.feedingTimes.includes(period) ? 94 : 60;
  if (profile.activityCycle === 'Nocturnal' && period === 'night') timeFit = 98;
  if (profile.activityCycle === 'Diurnal' && period === 'day') timeFit = 96;
  if (profile.activityCycle === 'Crepuscular' && (period === 'dawn' || period === 'dusk')) timeFit = 98;

  // 5. Season fit (20%)
  const month = conditions.month ?? new Date().getMonth() + 1;
  const seasonFit = profile.peakMonths.includes(month) ? 95 : 58;

  // 6. Community catch boost (up to +15)
  const communityBoost = Math.min(15, communityReports * 3);

  const raw =
    habitatFit * 0.25 +
    weatherFit * 0.25 +
    tideFit * 0.15 +
    timeFit * 0.15 +
    seasonFit * 0.2 +
    communityBoost;

  return {
    speciesId: profile.speciesId,
    overall: Math.max(0, Math.min(100, Math.round(raw))),
    habitatFit,
    weatherFit,
    tideFit,
    timeFit,
    seasonFit,
    communityBoost,
    protectedWarning: profile.iucnCode === 'CR' || profile.iucnCode === 'EN',
    hazardWarning: Boolean(profile.hasHazardNote),
  };
}
