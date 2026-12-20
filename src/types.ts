export type Lang = 'en' | 'fr' | 'ar';
export type Tier = 'green' | 'amber' | 'red';
export type SafetyLevel = 'SAFE' | 'CAUTION' | 'DANGEROUS';
export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';
export type FlowLayerMode = 'wind' | 'swell' | 'depth' | 'off';
export type DepthBand = 'shallow' | 'medium' | 'deep' | 'unknown';
export type FlowMode = 'wind' | 'swell';
export type SafetyBand = 'SAFE' | 'CAUTION' | 'HAZARDOUS';
export type FishabilityStatus = 'SAFE' | 'CAUTION' | 'HAZARDOUS';
export type SectorId = 'MED_NORTH' | 'STRAIT' | 'ATL_NW' | 'ATL_CENTRAL' | 'ATL_SOUTH';
export type BottomType = 'SAND' | 'FLAT_ROCK' | 'REEF' | 'BREAKWATER' | 'ESTUARY_MOUTH' | 'MIXED';
export type AccessRisk = 'LOW' | 'MODERATE' | 'HIGH_SURGE_RISK';
export type ConfidenceTier = 'VERIFIED_CURATED' | 'SDB_OPTICAL_10M' | 'WAVE_INVERSION_10_40M' | 'LOW_CONFIDENCE_SURF';
export type StructureType = 'ROCK_LEDGE' | 'DROP_OFF' | 'SAND_CHANNEL' | 'SNAG' | 'BREAKWATER';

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
  shoreType?: string;
  coastFacingDeg?: number;
  depthSlope?: number;
  sector_id?: SectorId;
  cell_id?: string;
  shore_face_deg?: number;
  bottom_type?: BottomType;
  access_risk?: AccessRisk;
  best_tide_stage?: 'RISING' | 'HIGH_SLACK' | 'FALLING' | 'LOW_SLACK' | 'ANY';
  hazard_thresholds?: { max_safe_swell_m?: number; max_safe_period_s?: number };
  zoneId?: string;
  zoneName?: string;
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
  /** Pressure change over the last 3 hours in hPa (negative = falling). */
  pressureTrendHpa?: number;
  /** Rain sum over the last 3 hours in mm. */
  recentRainMm?: number;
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

export interface ScoreFactor {
  key: string;
  label: string;
  value: string | number | null;
  weight: number;
  /** Points added to the base (safety: penalty, negative) or weighted points (bite). */
  contribution: number;
  note?: string;
}

export interface SpeciesMatch extends SpeciesCandidate {
  nameAr?: string;
  nameDarija?: string;
  scientific?: string;
  baitTags?: string[];
  rigTags?: string[];
}

export interface SpotScore {
  /** Legacy alias of bite_score. Never includes a safety blend. */
  overallScore: number;
  /** Legacy alias: HAZARDOUS is mapped to DANGEROUS. Use fishability_status for new code. */
  safetyLevel: SafetyLevel;
  safety_score: number;
  bite_score: number;
  safety_band: SafetyBand;
  fishability_status: FishabilityStatus;
  hard_caps: string[];
  safety_factors: ScoreFactor[];
  bite_factors: ScoreFactor[];
  inputs: Record<string, string | number | null>;
  species_match: SpeciesMatch[];
  tier: Tier;
  parts: ScoreParts;
  safetyFlags: SafetyFlag[];
  safetyReasons: string[];
  activeSpecies: SpeciesCandidate[];
}

export interface CellMeta {
  cell_id: string;
  bbox: [number, number, number, number];
  min_depth_m: number;
  max_depth_m: number;
  native_resolution_m: number;
  display_resolution_m: number;
  confidence_tier: ConfidenceTier;
  source_method: string;
  generated_at: string;
  tidal_datum_note: string;
  disclaimer?: string;
  files?: Record<string, string>;
  sizes_bytes?: Record<string, number>;
}

export interface GeoJsonCollection {
  type: 'FeatureCollection';
  features: any[];
  [key: string]: unknown;
}

export interface LoadedCell {
  meta: CellMeta;
  imageUrl: string;
  contours: GeoJsonCollection;
  structures: GeoJsonCollection;
  cached: boolean;
  revoke: () => void;
}

export interface StructurePin {
  id: string;
  type: StructureType;
  lat: number;
  lon: number;
  cell_id: string;
  depth_m?: number | null;
  note?: string;
  created_at: string;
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
  depthBand?: DepthBand;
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
  lat: number;
  lon: number;
  savedAt: string;
  notes?: string;
}
