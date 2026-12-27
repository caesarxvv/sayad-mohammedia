// Layer 2: 72-Hour Ocean & Atmosphere Memory Engine
// Computes rolling ecological triggers from the existing Open-Meteo series (zero extra API calls).

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function numAt(arr, idx, fallback = 0) {
  if (!Array.isArray(arr) || idx < 0 || idx >= arr.length) return fallback;
  const v = arr[idx];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

/**
 * Computes swell energy proxy E = H^2 * T (m^2 * s).
 * @param {number} heightM
 * @param {number} periodS
 */
export function swellEnergy(heightM, periodS) {
  const h = Math.max(0, Number.isFinite(heightM) ? heightM : 0);
  const p = Math.max(4, Number.isFinite(periodS) ? periodS : 8);
  return Number((h * h * p).toFixed(1));
}

/**
 * Derives a rolling OceanState snapshot at `offset` from a SpotForecast or raw series.
 * Safely degrades to sensible defaults when historical slices are unavailable (e.g. unit tests).
 */
export function computeOceanState(marine, weather, spot, history) {
  const h = Number.isFinite(marine?.swellWaveHeight)
    ? marine.swellWaveHeight
    : Number.isFinite(marine?.waveHeight)
      ? marine.waveHeight
      : 0.8;
  const p = Number.isFinite(marine?.swellWavePeriod)
    ? marine.swellWavePeriod
    : Number.isFinite(marine?.wavePeriod)
      ? marine.wavePeriod
      : 9;
  const currentE = swellEnergy(h, p);
  const wind = Number.isFinite(weather?.windSpeed) ? weather.windSpeed : 12;
  const cloud = Number.isFinite(weather?.cloudCover) ? weather.cloudCover : 35;
  const uv = Number.isFinite(weather?.uvIndex) ? weather.uvIndex : 3;
  const sst = Number.isFinite(marine?.seaSurfaceTemperature) ? marine.seaSurfaceTemperature : 18;
  const currentVel = Number.isFinite(marine?.oceanCurrentVelocity) ? marine.oceanCurrentVelocity : 0.15;

  const pressureDelta6h = Number.isFinite(history?.pressureDelta6h)
    ? history.pressureDelta6h
    : Number.isFinite(weather?.pressureTrendHpa)
      ? weather.pressureTrendHpa
      : 0;
  const rain48hMm = Number.isFinite(history?.rain48hMm)
    ? history.rain48hMm
    : Number.isFinite(weather?.recentRainMm)
      ? weather.recentRainMm
      : 0;
  const maxPriorEnergy48h = Number.isFinite(history?.maxPriorEnergy48h)
    ? history.maxPriorEnergy48h
    : currentE;
  const sstDelta48h = Number.isFinite(history?.sstDelta48h) ? history.sstDelta48h : 0;

  const spotText = `${spot?.type || ''} ${spot?.name || ''} ${spot?.bottom_type || ''}`.toLowerCase();
  const isEstuary = /estuar|lagoon|oued|river|embouchure/.test(spotText);
  const isSandy = !spot?.rocky && /sand|beach|plage|surf/.test(spotText);

  const foamZone =
    currentE >= 42 ? 'storm' : currentE >= 22 ? 'heavy' : currentE >= 7 ? 'oxygenated' : 'calm';

  // Post-storm feeding frenzy: heavy sea within past 48h now settling into fishable foam
  const postStormPulse = maxPriorEnergy48h >= 28 && currentE >= 6 && currentE <= 22;

  // Atlantic upwelling: sharp SST cooling over 48h floods coast with nutrients & baitfish
  const upwellingActive = sstDelta48h <= -1.5;

  // Turbidity / clarity proxy
  const turbidityScore = clamp(
    (isEstuary ? 28 : 0) +
      (isSandy ? currentE * 1.4 : currentE * 0.6) +
      rain48hMm * 5.5 +
      Math.max(0, wind - 15) * 0.9,
    0,
    100
  );
  const clarity = turbidityScore >= 52 ? 'murky' : turbidityScore >= 24 ? 'mixed' : 'clear';

  // Underwater light penetration (lower during overcast/turbid water -> extends dawn/dusk window)
  const lightPenetration = clamp(100 - cloud * 0.55 - turbidityScore * 0.45 + Math.min(uv, 8) * 3, 5, 100);

  return {
    swellEnergy: currentE,
    maxPriorEnergy48h,
    postStormPulse,
    pressureDelta6h: Number(pressureDelta6h.toFixed(1)),
    rain48hMm: Number(rain48hMm.toFixed(1)),
    sst,
    sstDelta48h: Number(sstDelta48h.toFixed(1)),
    upwellingActive,
    currentVelocity: currentVel,
    foamZone,
    turbidityScore: Math.round(turbidityScore),
    clarity,
    lightPenetration: Math.round(lightPenetration),
  };
}

/**
 * Extracts rolling 48h history windows from a SpotForecast's hourly arrays at `offset`.
 */
export function extractHistoryWindow(forecast, offset) {
  if (!forecast?.weatherSeries || !forecast?.marineSeries) return {};
  const ws = forecast.weatherSeries;
  const ms = forecast.marineSeries;
  const pNow = numAt(ws.pressure, offset, 1013);
  const p6 = numAt(ws.pressure, Math.max(0, offset - 6), pNow);
  const pressureDelta6h = pNow - p6;

  let rain48hMm = 0;
  let maxPriorEnergy48h = 0;
  const start = Math.max(0, offset - 48);
  for (let i = start; i <= offset; i++) {
    rain48hMm += numAt(ws.precipitation, i, 0);
    const e = swellEnergy(
      numAt(ms.swellWaveHeight, i, numAt(ms.waveHeight, i, 0.8)),
      numAt(ms.swellWavePeriod, i, numAt(ms.wavePeriod, i, 9))
    );
    if (e > maxPriorEnergy48h) maxPriorEnergy48h = e;
  }

  const sstNow = numAt(ms.seaSurfaceTemperature, offset, 18);
  const sst48 = numAt(ms.seaSurfaceTemperature, start, sstNow);
  const sstDelta48h = sstNow - sst48;

  return { pressureDelta6h, rain48hMm, maxPriorEnergy48h, sstDelta48h };
}
