import test from 'node:test';
import assert from 'node:assert/strict';
import { swellEnergy, computeOceanState } from '../src/engine/oceanState.js';
import { computeForageIndices, speciesForageScore } from '../src/engine/trophic.js';
import { scoreSpeciesForSpot } from '../src/utils/spotScorer.js';
import { FISH_SPECIES } from '../src/data/fishSpecies.js';

test('swellEnergy separates wind chop from groundswell', () => {
  const chop = swellEnergy(1.0, 6);
  const groundswell = swellEnergy(1.0, 16);
  assert.equal(chop, 6);
  assert.equal(groundswell, 16);
  assert.ok(groundswell > chop * 2);
});

test('computeOceanState detects post-storm feeding pulse and upwelling', () => {
  const st = computeOceanState(
    { swellWaveHeight: 1.2, swellWavePeriod: 10, seaSurfaceTemperature: 16.5 },
    { windSpeed: 12, cloudCover: 60, uvIndex: 2 },
    { type: 'rocky', rocky: true, name: 'Test Point' },
    { maxPriorEnergy48h: 35, rain48hMm: 8, sstDelta48h: -2.4, pressureDelta6h: -3.1 }
  );
  assert.equal(st.postStormPulse, true);
  assert.equal(st.upwellingActive, true);
  assert.equal(st.foamZone, 'oxygenated');
  assert.ok(st.turbidityScore > 24);
});

test('trophic forage indices boost shellfish and crustaceans on oxygenated rocky points', () => {
  const ocean = computeOceanState(
    { swellWaveHeight: 1.2, swellWavePeriod: 11 },
    { windSpeed: 12 },
    { type: 'rocky', rocky: true },
    { maxPriorEnergy48h: 32 }
  );
  const forage = computeForageIndices({ type: 'rocky', rocky: true }, ocean, { state: 'rising' }, 'dawn');
  assert.ok(forage.shellfishDislodge >= 80);
  assert.ok(forage.crustaceanUrchin >= 80);
  const sargo = FISH_SPECIES.find((f) => f.id === 'SP-01');
  assert.ok(sargo);
  const score = speciesForageScore(sargo, forage);
  assert.ok(score >= 70);
});

test('scoreSpeciesForSpot exposes living ecosystem factors and conservation metadata', () => {
  const sargo = FISH_SPECIES.find((f) => f.id === 'SP-01');
  assert.ok(sargo);
  const cand = scoreSpeciesForSpot(
    { id: 'test-rock', name: 'Test Rock', type: 'rocky', rocky: true, species: ['SP-01'] },
    sargo,
    { waveHeight: 1.1, swellWaveHeight: 1.1, swellWavePeriod: 11, seaSurfaceTemperature: 18 },
    { windSpeed: 12, windGusts: 16, windDirection: 315, pressure: 1010, timeIso: '2026-05-15T06:30:00Z' },
    { state: 'rising' }
  );
  assert.equal(typeof cand.forageScore, 'number');
  assert.ok(cand.factors.swellEnergy > 0);
  assert.ok(['calm', 'oxygenated', 'heavy', 'storm'].includes(cand.factors.foamZone));
  assert.ok(['clear', 'mixed', 'murky'].includes(cand.factors.clarity));
});
