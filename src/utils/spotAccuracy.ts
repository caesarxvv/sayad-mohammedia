import type { Spot } from '../types';

export interface SpeciesBehaviorProfile {
  speciesId: string;
  /** Preferred bottom/substrate types */
  substrates: Array<'rocky' | 'sandy' | 'mixed' | 'port' | 'reef'>;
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
}

export interface SpotAccuracyBreakdown {
  speciesId: string;
  overall: number; // 0 - 100
  habitatFit: number; // 0 - 100
  weatherFit: number; // 0 - 100
  tideFit: number; // 0 - 100
  seasonFit: number; // 0 - 100
  communityBoost: number; // 0 - 15
}

export interface AccuracyConditions {
  swellM?: number | null;
  windKmh?: number | null;
  waterTempC?: number | null;
  tideState?: 'rising' | 'falling' | 'high' | 'low' | string;
  month?: number; // 1 - 12
}

/**
 * Computes a calibrated 0-100 accuracy score for a fish species at a specific spot
 * under given marine/weather conditions, ready for bulk cyclopedia & behavior data.
 */
export function computeFishSpotAccuracy(
  profile: SpeciesBehaviorProfile,
  spot: Spot,
  conditions: AccuracyConditions,
  communityReports = 0
): SpotAccuracyBreakdown {
  // 1. Habitat fit
  const spotType = (spot.type || '').toLowerCase();
  const isRocky = Boolean(spot.rocky) || spotType.includes('rock') || spotType.includes('reef');
  const isPort = spotType.includes('port') || spotType.includes('jetty') || spotType.includes('harbor');
  let habitatFit = 65;
  if (isRocky && profile.substrates.includes('rocky')) habitatFit = 95;
  else if (isPort && profile.substrates.includes('port')) habitatFit = 92;
  else if (!isRocky && profile.substrates.includes('sandy')) habitatFit = 90;
  else if (profile.substrates.includes('mixed')) habitatFit = 82;

  // 2. Weather fit (swell + wind + water temp)
  let weatherFit = 80;
  if (typeof conditions.swellM === 'number') {
    const [minS, maxS] = profile.idealSwellM;
    if (conditions.swellM >= minS && conditions.swellM <= maxS) {
      weatherFit += 15;
    } else if (conditions.swellM > maxS * 1.5) {
      weatherFit -= 35;
    } else {
      weatherFit -= 15;
    }
  }
  if (typeof conditions.windKmh === 'number' && conditions.windKmh > profile.maxWindKmh) {
    weatherFit -= Math.min(35, Math.round((conditions.windKmh - profile.maxWindKmh) * 1.5));
  }
  weatherFit = Math.max(0, Math.min(100, weatherFit));

  // 3. Tide fit
  const tide = (conditions.tideState || '').toLowerCase() as 'rising' | 'falling' | 'high' | 'low';
  const tideFit = profile.preferredTides.includes(tide) ? 95 : 65;

  // 4. Season fit
  const month = conditions.month ?? new Date().getMonth() + 1;
  const seasonFit = profile.peakMonths.includes(month) ? 95 : 60;

  // 5. Community boost (up to +15)
  const communityBoost = Math.min(15, communityReports * 3);

  const raw =
    habitatFit * 0.3 +
    weatherFit * 0.3 +
    tideFit * 0.2 +
    seasonFit * 0.2 +
    communityBoost;

  return {
    speciesId: profile.speciesId,
    overall: Math.max(0, Math.min(100, Math.round(raw))),
    habitatFit,
    weatherFit,
    tideFit,
    seasonFit,
    communityBoost,
  };
}
