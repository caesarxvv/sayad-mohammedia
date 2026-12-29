import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTideState, applyImportedTide } from '../src/utils/conditions.ts';
import { rangeFit, tideScore, windScore, calculateSpotScore, evaluateSafety } from '../src/utils/spotScorer.js';
import { MOHAMMEDIA_SPOTS } from '../src/data/mohammediaSpots.js';

const series = (levels) => ({
  time: levels.map((_, i) => `2026-01-01T${String(i).padStart(2, '0')}:00`),
  waveHeight: levels.map(() => 1),
  waveDirection: levels.map(() => 300),
  wavePeriod: levels.map(() => 10),
  swellWaveHeight: levels.map(() => 0.8),
  swellWavePeriod: levels.map(() => 10),
  swellWaveDirection: levels.map(() => 300),
  seaSurfaceTemperature: levels.map(() => 18),
  seaLevelHeightMsl: levels,
  oceanCurrentVelocity: levels.map(() => 0),
  oceanCurrentDirection: levels.map(() => 0),
});

test('tide state detects falling water and next low/high', () => {
  const state = buildTideState(series([2, 1, 0, 1, 2, 1, 0]), 0);
  assert.equal(state.state, 'falling');
  assert.equal(state.nextLow?.hoursAway, 2);
  assert.equal(state.nextHigh?.hoursAway, 4);
});

test('imported tide levels replace forecast levels', () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
  };
  localStorage.setItem('sayad.tideTable', JSON.stringify([9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9]));
  const out = applyImportedTide(series(new Array(12).fill(1)));
  assert.equal(out.seaLevelHeightMsl[0], 9);
  assert.equal(out.seaLevelHeightMsl[11], 9);
});

test('rangeFit rewards the centre of the range and drops outside it', () => {
  assert.equal(rangeFit(1.5, 1, 2, 0.8), 100);
  assert.ok(rangeFit(3.5, 1, 2, 0.8) < 50);
});

test('tideScore prefers the best tide state', () => {
  assert.equal(tideScore(['rising'], { state: 'rising' }), 100);
  assert.ok(tideScore(['rising'], { state: 'falling' }) < 70);
});

test('windScore caps storm-force gusts', () => {
  const spot = { idealWindMax: 20 };
  assert.equal(windScore(spot, 5, 80, 300), 8);
});

test('spot score stays in range and active species are limited', () => {
  const spot = MOHAMMEDIA_SPOTS[0];
  const marine = { waveHeight: 1, swellWaveHeight: 0.7, swellWavePeriod: 10, swellWaveDirection: 300, seaSurfaceTemperature: 18 };
  const weather = { timeIso: '2026-01-01T06:00', sunriseIso: '2026-01-01T07:00', sunsetIso: '2026-01-01T17:30', windSpeed: 10, windGusts: 15, windDirection: 300, pressure: 1015 };
  const tide = { state: 'rising', nextHigh: { hoursAway: 1 } };
  const score = calculateSpotScore(spot, marine, weather, tide);
  assert.ok(score.overallScore >= 0 && score.overallScore <= 100);
  assert.ok(score.activeSpecies.length <= 3);
});

test('safety flags critical storm waves (4.2m+) and keeps normal/calm conditions non-dangerous', () => {
  const spot = { rocky: true, maxWave: 2.0, shortName: 'Test' };
  const choppy = evaluateSafety(spot, { waveHeight: 2.5, wavePeriod: 12, swellWavePeriod: 12 }, { windSpeed: 10, windGusts: 15 });
  assert.equal(choppy.safetyLevel, 'CAUTION');

  const storm = evaluateSafety(spot, { waveHeight: 4.5, wavePeriod: 14, swellWavePeriod: 14 }, { windSpeed: 10, windGusts: 15 });
  assert.equal(storm.safetyLevel, 'DANGEROUS');
  assert.ok(storm.flags.some((f) => f.key === 'waveTooHigh'));

  const safe = evaluateSafety(spot, { waveHeight: 0.5, wavePeriod: 8, swellWavePeriod: 8 }, { windSpeed: 5, windGusts: 10 });
  assert.equal(safe.safetyLevel, 'SAFE');
});
