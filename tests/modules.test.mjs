import test from 'node:test';
import assert from 'node:assert/strict';
import { getCellFromLatLon, getCellIdFromLatLon, cellRing } from '../src/utils/cellGrid.js';
import { calculateSpotScore, evaluateSeaSafety, evaluateBite, spotSafetyDefaults } from '../src/utils/spotScorer.js';
import { MOHAMMEDIA_SPOTS } from '../src/data/mohammediaSpots.js';

const marine = (over = {}) => ({
  waveHeight: 0.9,
  waveDirection: 310,
  wavePeriod: 9,
  swellWaveHeight: 0.8,
  swellWavePeriod: 9,
  swellWaveDirection: 310,
  seaSurfaceTemperature: 19,
  seaLevelHeightMsl: 1,
  oceanCurrentVelocity: 0,
  oceanCurrentDirection: 0,
  ...over,
});
const weather = (over = {}) => ({
  timeIso: '2026-06-01T06:00',
  timeOfDay: 'dawn',
  sunriseIso: '2026-06-01T06:20',
  sunsetIso: '2026-06-01T19:30',
  temperature: 20,
  windSpeed: 8,
  windDirection: 320,
  windGusts: 12,
  pressure: 1012,
  cloudCover: 20,
  precipitation: 0,
  weatherCode: 0,
  pressureTrendHpa: -1.2,
  recentRainMm: 1.2,
  ...over,
});
const tide = { state: 'rising', level: 1.2, nextHigh: { timeIso: '2026-06-01T08:00', height: 2, hoursAway: 2 }, nextLow: null };
const spot = (id) => MOHAMMEDIA_SPOTS.find((s) => s.id === id);

test('10 km grid keyer snaps deterministically and matches the canonical example', () => {
  assert.equal(getCellIdFromLatLon(33.68, -7.38), 'MA_10KM_3368N_00738W');
  const cell = getCellFromLatLon(33.68, -7.38);
  assert.deepEqual(cell.bbox, [-7.38, 33.68, -7.27, 33.77]);
  assert.equal(cell.centerLat, 33.725);
  assert.equal(cell.centerLon, -7.325);
  assert.equal(getCellIdFromLatLon(cell.centerLat, cell.centerLon), cell.cell_id);
  assert.equal(cellRing(cell).length, 5);
  assert.deepEqual(cellRing(cell)[0], cellRing(cell)[4]);
  // Two nearby points inside one cell share the same key.
  assert.equal(getCellIdFromLatLon(33.7115, -7.3675), getCellIdFromLatLon(33.72, -7.365));
});

test('all seed spots carry sector and safety fields derived from seed data', () => {
  const sectors = new Set(['MED_NORTH', 'STRAIT', 'ATL_NW', 'ATL_CENTRAL', 'ATL_SOUTH']);
  const bottoms = new Set(['SAND', 'FLAT_ROCK', 'REEF', 'BREAKWATER', 'ESTUARY_MOUTH', 'MIXED']);
  for (const s of MOHAMMEDIA_SPOTS) {
    assert.ok(sectors.has(s.sector_id), `${s.id} sector`);
    assert.ok(bottoms.has(s.bottom_type), `${s.id} bottom`);
    assert.ok(['LOW', 'MODERATE', 'HIGH_SURGE_RISK'].includes(s.access_risk), `${s.id} access`);
    assert.ok(Number.isFinite(s.shore_face_deg) && s.shore_face_deg >= 0 && s.shore_face_deg <= 360, `${s.id} shore face`);
    assert.equal(s.cell_id, getCellIdFromLatLon(s.lat, s.lon));
    assert.ok(s.hazard_thresholds.max_safe_swell_m > 0);
    assert.ok(s.hazard_thresholds.max_safe_period_s > 0);
    // Cell ids are stable and independent of the cell call order.
    assert.equal(getCellIdFromLatLon(s.lat, s.lon), s.cell_id);
  }
});

test('safety factors add up to safety_score and calm weather is SAFE', () => {
  const y = spot('yasmina');
  const r = evaluateSeaSafety(y, marine(), weather());
  assert.equal(r.safety_band, 'SAFE');
  assert.equal(r.hard_caps.length, 0);
  const sum = r.factors.reduce((a, f) => a + f.contribution, 0);
  assert.equal(100 + sum, r.safety_score);
});

test('hard swell cap makes fishability HAZARDOUS even when bite activity is high', () => {
  const y = spot('yasmina');
  assert.equal(y.hazard_thresholds.max_safe_swell_m, 1.6);
  const calm = calculateSpotScore(y, marine(), weather(), tide);
  const storm = calculateSpotScore(y, marine({ swellWaveHeight: 1.9, waveHeight: 2.0, swellWavePeriod: 8 }), weather(), tide);
  assert.ok(calm.bite_score >= 90, `calm bite ${calm.bite_score}`);
  assert.equal(storm.bite_score, calm.bite_score, 'bite layer must not use swell height');
  assert.ok(storm.safety_score < calm.safety_score);
  assert.equal(storm.fishability_status, 'HAZARDOUS');
  assert.equal(storm.safety_band, 'HAZARDOUS');
  assert.equal(storm.safetyLevel, 'DANGEROUS');
  assert.ok(storm.hard_caps.includes('hazardSwell'));
  assert.equal(storm.overallScore, storm.bite_score, 'legacy overallScore is only the bite layer');
});

test('hard period cap and onshore surge wind cap apply to the spot thresholds', () => {
  const y = spot('yasmina');
  const longPeriod = calculateSpotScore(y, marine({ swellWavePeriod: 12.5 }), weather(), tide);
  assert.equal(longPeriod.fishability_status, 'HAZARDOUS');
  assert.ok(longPeriod.hard_caps.includes('hazardPeriod'));

  const onshore = calculateSpotScore(y, marine(), weather({ windSpeed: 33, windGusts: 38, windDirection: 320 }), tide);
  assert.equal(onshore.fishability_status, 'HAZARDOUS');
  assert.ok(onshore.hard_caps.includes('hazardOnshoreWind'));

  const offshore = calculateSpotScore(y, marine(), weather({ windSpeed: 33, windGusts: 38, windDirection: 140 }), tide);
  assert.notEqual(offshore.fishability_status, 'HAZARDOUS', 'offshore wind of the same speed is not a hard cap');
  assert.ok(!offshore.hard_caps.includes('hazardOnshoreWind'));
});

test('gusts above 45 km/h always hard-cap fishability', () => {
  const safeSpot = spot('sablettes');
  const r = calculateSpotScore(safeSpot, marine(), weather({ windSpeed: 20, windGusts: 48 }), tide);
  assert.equal(r.fishability_status, 'HAZARDOUS');
  assert.ok(r.hard_caps.includes('hazardGusts'));
});

test('bite layer is a weighted sum of five independent factors', () => {
  const y = spot('yasmina');
  const b = evaluateBite(y, marine(), weather(), tide);
  assert.deepEqual(b.factors.map((f) => f.key).sort(), ['pressure_trend', 'sea_temperature', 'solar_window', 'tide_stage', 'turbidity_rain']);
  const weightSum = Object.values(b.weights).reduce((a, w) => a + w, 0);
  assert.ok(Math.abs(weightSum - 1) < 1e-9);
  const sum = b.factors.reduce((a, f) => a + f.contribution, 0);
  assert.equal(Math.round(sum), b.bite_score);
  // Rising pressure lowers the bite compared with falling pressure; tide stage matters.
  const rising = evaluateBite(y, marine(), weather({ pressureTrendHpa: 1.5 }), tide);
  const falling = evaluateBite(y, marine(), weather({ pressureTrendHpa: -1.5 }), tide);
  assert.ok(falling.bite_score > rising.bite_score);
  const wrongTide = evaluateBite(y, marine(), weather(), { ...tide, state: 'falling' });
  assert.ok(b.bite_score > wrongTide.bite_score);
});

test('species match list has bilingual names, scientific name and bait/rig tags', () => {
  const r = calculateSpotScore(spot('port_jetty'), marine(), weather(), tide);
  assert.ok(r.species_match.length >= 1 && r.species_match.length <= 5);
  const s = r.species_match[0];
  assert.ok(s.nameAr && s.nameAr.length > 0);
  assert.ok(s.scientific && s.scientific.length > 0);
  assert.ok(Array.isArray(s.baitTags) && s.baitTags.length >= 1);
  assert.ok(Array.isArray(s.rigTags));
  assert.ok(r.activeSpecies.length <= 3);
  assert.ok(r.inputs.max_safe_swell_m > 0 && r.inputs['forecast_hour']);
  assert.equal(r.bite_factors.length, 5);
  assert.ok(r.safety_factors.length >= 5);
});

test('custom spot without seed safety fields gets conservative defaults', () => {
  const custom = { id: 'pin-x', lat: 34.0, lon: -6.9, terrain: '', rocky: false, bestTide: ['rising'], bestTimes: ['dawn'], idealSwell: { min: 0.5, max: 1.8 }, species: [] };
  const d = spotSafetyDefaults(custom);
  assert.equal(d.bottom, 'SAND');
  assert.equal(d.access, 'LOW');
  assert.ok(d.maxSwell <= 2.3);
  const r = calculateSpotScore(custom, marine(), weather(), tide);
  assert.equal(r.fishability_status, 'SAFE');
  assert.ok(r.bite_score >= 0 && r.bite_score <= 100);
  assert.equal(r.species_match.length, 0);
});
