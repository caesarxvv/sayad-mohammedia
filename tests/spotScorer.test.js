import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateSpotScore, compass, evaluateSafety, scoreSpeciesForSpot } from '../src/utils/spotScorer.js';
import { MOHAMMEDIA_SPOTS } from '../src/data/mohammediaSpots.js';
import { FISH_SPECIES } from '../src/data/fishSpecies.js';

const spot = MOHAMMEDIA_SPOTS[0];
const fish = FISH_SPECIES[0];
const weather = { timeIso: '2026-12-22T06:00', timeOfDay: 'dawn', sunriseIso: '2026-12-22T07:00', sunsetIso: '2026-12-22T17:30', temperature: 18, windSpeed: 12, windDirection: 270, windGusts: 18, pressure: 1018, cloudCover: 20, precipitation: 0, weatherCode: 1 };
const marine = { waveHeight: 1.1, waveDirection: 270, wavePeriod: 11, swellWaveHeight: 0.9, swellWavePeriod: 12, swellWaveDirection: 270, seaSurfaceTemperature: 18, seaLevelHeightMsl: 0.2, oceanCurrentVelocity: 0.1, oceanCurrentDirection: 270 };
const tide = { state: 'rising', level: 0.2, nextHigh: null, nextLow: null };

test('missing core measurements produce UNKNOWN, never SAFE', () => {
  const result = evaluateSafety(spot, { ...marine, waveHeight: Number.NaN }, weather);
  assert.equal(result.safetyLevel, 'UNKNOWN');
  assert.equal(result.flags[0].key, 'dataUnavailable');
});

test('unknown measurements do not produce a fishing recommendation score', () => {
  const result = calculateSpotScore(spot, { ...marine, swellWaveHeight: Number.NaN }, weather, tide);
  assert.equal(result.safetyLevel, 'UNKNOWN');
  assert.equal(result.overallScore, 0);
  assert.equal(result.activeSpecies.length, 0);
});

test('high total waves trigger a dangerous safety state', () => {
  const result = evaluateSafety(spot, { ...marine, waveHeight: 2.6 }, weather);
  assert.equal(result.safetyLevel, 'DANGEROUS');
});

test('species suitability uses swell height, not total wave height', () => {
  const a = scoreSpeciesForSpot(spot, fish, { ...marine, waveHeight: 0.5, swellWaveHeight: 1.0 }, weather, tide);
  const b = scoreSpeciesForSpot(spot, fish, { ...marine, waveHeight: 2.0, swellWaveHeight: 1.0 }, weather, tide);
  assert.equal(a.score, b.score);
});

test('species suitability is unranked when required data is missing', () => {
  const result = scoreSpeciesForSpot(spot, fish, { ...marine, swellWaveHeight: Number.NaN }, weather, tide);
  assert.equal(result.score, 0);
  assert.match(result.reason, /cannot be assessed/i);
});

test('missing direction is not silently reported as north', () => {
  assert.equal(compass(Number.NaN), '—');
});
