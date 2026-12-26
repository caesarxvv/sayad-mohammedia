export type Lang = 'en' | 'fr' | 'ar';
export type Tier = 'green' | 'amber' | 'red';
export type SafetyLevel = 'SAFE' | 'CAUTION' | 'DANGEROUS';
export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';
export type FlowLayerMode = 'wind' | 'swell' | 'depth' | 'off';
export type FlowMode = 'wind' | 'swell';

export interface Localized {
  en: string;
  fr: string;
  ar: string;
}

export interface LocalizedList {
  en: string[];
  fr: string[];
  ar: string[];
}

export interface Spot {
  id: string;
  order: number;
  custom?: boolean;
  name: string;
  nameFr: string;
  nameAr: string;
  shortName: string;
  shortFr: string;
  shortAr: string;
  lat: number;
  lon: number;
  type: string;
  typeFr: string;
  typeAr: string;
  terrain: string;
  rocky: boolean;
  maxWave?: number;
  idealSwell: { min: number; max: number };
  swellTolerance?: number;
  bestTide: string[];
  bestTimes: TimeOfDay[];
  idealWindMax: number;
  preferredWindDirs?: string[];
  shelteredBonusDirs?: string[];
  species: string[];
  description: Localized;
  safetyNote: Localized;
  tip: Localized;
  savedAt?: string;
  zoneName?: string;
  access_risk?: 'LOW' | 'MODERATE' | 'HIGH_SURGE_RISK';
  bottom_type?: 'SAND' | 'FLAT_ROCK' | 'REEF' | 'BREAKWATER' | 'ESTUARY_MOUTH' | 'MIXED';
  depthBand?: 'shallow' | 'medium' | 'deep' | 'unknown';
  hazard_thresholds?: { max_safe_swell_m?: number; max_safe_period_s?: number };
}

export interface FishSpecies {
  id: string;
  nameEn: string;
  nameFr: string;
  nameDarija: string;
  nameAr: string;
  scientific: string;
  emoji: string;
  idealSwell: [number, number];
  tolerance?: number;
  waterTemp: [number, number];
  windMax: number;
  bestTimes: TimeOfDay[];
  preferredTide: string[];
  behavior: Localized;
  baits: LocalizedList;
  lures: LocalizedList;
  rig: Localized;
  tip: Localized;
  spots: string[];
}

export interface WeatherSeries {
  time: string[];
  temperature: number[];
  windSpeed: number[];
  windDirection: number[];
  windGusts: number[];
  pressure: number[];
  cloudCover: number[];
  precipitation: number[];
  weatherCode: number[];
}

export interface MarineSeries {
  time: string[];
  waveHeight: number[];
  waveDirection: number[];
  wavePeriod: number[];
  swellWaveHeight: number[];
  swellWavePeriod: number[];
  swellWaveDirection: number[];
  seaSurfaceTemperature: number[];
  seaLevelHeightMsl: number[];
  oceanCurrentVelocity: number[];
  oceanCurrentDirection: number[];
}

export interface DailySeries {
  time: string[];
  sunrise: string[];
  sunset: string[];
}

export interface SpotForecast {
  spot: Spot;
  weatherSeries: WeatherSeries;
  marineSeries: MarineSeries;
  daily: DailySeries;
}

export interface FlowCell {
  u: number[];
  v: number[];
  mag: number[];
}

export interface FlowGrid {
  mode: FlowMode;
  lats: number[];
  lons: number[];
  times: string[];
  cells: FlowCell[];
}

export interface MarineBundle {
  forecasts: SpotForecast[];
  windGrid: FlowGrid | null;
  swellGrid: FlowGrid | null;
  startIso: string;
  fetchedAt: string;
}

export interface CurrentWeather {
  timeIso: string;
  timeOfDay: TimeOfDay;
  sunriseIso: string;
  sunsetIso: string;
  temperature: number;
  windSpeed: number;
  windDirection: number;
  windGusts: number;
  pressure: number;
  cloudCover: number;
  precipitation: number;
  weatherCode: number;
}

export interface CurrentMarine {
  waveHeight: number;
  waveDirection: number;
  wavePeriod: number;
  swellWaveHeight: number;
  swellWavePeriod: number;
  swellWaveDirection: number;
  seaSurfaceTemperature: number;
  seaLevelHeightMsl: number;
  oceanCurrentVelocity: number;
  oceanCurrentDirection: number;
}

export interface TideExtreme {
  timeIso: string;
  height: number;
  hoursAway: number;
}

export interface TideState {
  state: 'rising' | 'falling';
  level: number;
  nextHigh: TideExtreme | null;
  nextLow: TideExtreme | null;
}

export interface Conditions {
  weather: CurrentWeather;
  marine: CurrentMarine;
  tide: TideState;
  iso: string;
  offset: number;
}

export interface SpeciesFactors {
  swellFit: boolean;
  swellValue: number;
  swellMin: number;
  swellMax: number;
  timeFit: boolean;
  tod: TimeOfDay;
  tideFit: boolean;
  tideState: 'rising' | 'falling';
  waterFit: boolean;
  waterValue: number;
}

export interface SpeciesCandidate {
  speciesId: string;
  name: string;
  localName: string;
  emoji: string;
  score: number;
  reason: string;
  factors: SpeciesFactors;
}

export interface SafetyFlag {
  key: string;
  values: Record<string, string | number>;
}

export interface ScoreParts {
  swell: number;
  wind: number;
  tide: number;
  time: number;
}

export interface SpotScore {
  overallScore: number;
  safetyLevel: SafetyLevel;
  tier: Tier;
  parts: ScoreParts;
  safetyFlags: SafetyFlag[];
  safetyReasons: string[];
  activeSpecies: SpeciesCandidate[];
  verdict: string;
  safety_score?: number;
  safety_band?: 'SAFE' | 'CAUTION' | 'HAZARDOUS';
  fishability_status?: 'GO' | 'CAUTION' | 'NO_GO' | 'HAZARDOUS';
  bite_score?: number;
  species_match?: SpeciesCandidate[];
  inputs?: {
    max_safe_swell_m?: number;
    max_safe_period_s?: number;
    access_risk?: string;
    bottom_type?: string;
  };
}

export interface ScoredSpot {
  spot: Spot;
  forecast: SpotForecast;
  conditions: Conditions;
  score: SpotScore;
  offset: number;
}

export interface MarkerDatum {
  id: string;
  label: string;
  lat: number;
  lon: number;
  score: number;
  tier: Tier;
  safetyLevel: SafetyLevel;
  selected: boolean;
  custom: boolean;
  depthBand?: 'shallow' | 'medium' | 'deep' | 'unknown';
}

export interface AiSettings {
  provider: 'gemini' | 'openrouter' | 'nvidia';
  geminiKey: string;
  geminiModel: string;
  openrouterKey: string;
  openrouterModel: string;
  openrouterBaseUrl: string;
  nvidiaKey: string;
  nvidiaModel: string;
  nvidiaBaseUrl: string;
}

export interface ToolTrace {
  name: string;
  ok: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  trace?: ToolTrace[];
  local?: boolean;
  error?: boolean;
}

export interface SavedPin {
  id: string;
  name: string;
  notes?: string;
  lat: number;
  lon: number;
  savedAt: string;
}
