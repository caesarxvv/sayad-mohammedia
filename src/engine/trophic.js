// Layer 3: Trophic Cascade (Food Web) Engine
// Computes 5 live forage indices and matches them against each species' enriched preyItems & dietType.

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

/**
 * Computes live forage availability (0-100) for the 5 coastal Moroccan food-web guilds.
 */
export function computeForageIndices(spot, oceanState, tideState, tod) {
  const spotText = `${spot?.type || ''} ${spot?.name || ''} ${spot?.bottom_type || ''}`.toLowerCase();
  const isRocky = Boolean(spot?.rocky) || /rock|reef|cliff|point|cap|roche|port|jetty|digue/.test(spotText);
  const isEstuary = /estuar|lagoon|oued|river|embouchure/.test(spotText);
  const isSandy = !isRocky && /sand|beach|plage|surf/.test(spotText);

  const state = String(tideState?.state || tideState || 'rising').toLowerCase();
  const movingTide = state === 'rising' || state === 'falling';
  const lowLight = tod === 'dawn' || tod === 'dusk' || tod === 'night';
  const e = oceanState?.swellEnergy ?? 10;

  // 1. Crustaceans & sea urchins (crabs, shrimp, amphipods)
  const crustaceanUrchin = clamp(
    (isRocky ? 72 : isEstuary ? 68 : 48) +
      (oceanState?.foamZone === 'oxygenated' ? 16 : 0) +
      (oceanState?.postStormPulse ? 14 : 0) +
      (movingTide ? 8 : -4) +
      (lowLight ? 8 : 0),
    10,
    100
  );

  // 2. Benthic worms & sand clams (bibi, lugworm, ragworm)
  const wormBenthic = clamp(
    (isSandy || isEstuary ? 74 : 46) +
      (oceanState?.postStormPulse ? 18 : 0) +
      (oceanState?.clarity === 'murky' ? 10 : 0) +
      (movingTide ? 8 : 0),
    10,
    100
  );

  // 3. Dislodged shellfish (mussels/bouzroug, snails, limpets)
  const shellfishDislodge = clamp(
    (isRocky ? 66 : 38) +
      (e >= 14 ? 22 : e >= 8 ? 10 : -8) +
      (oceanState?.postStormPulse ? 16 : 0) +
      (state === 'rising' ? 8 : 0),
    10,
    100
  );

  // 4. Baitfish schools (sardines, anchovies, mullet)
  const baitfishSchool = clamp(
    56 +
      (oceanState?.upwellingActive ? 22 : 0) +
      (oceanState?.currentVelocity > 0.18 ? 12 : 0) +
      (movingTide ? 10 : -5) +
      (tod === 'dawn' || tod === 'dusk' ? 14 : 0),
    10,
    100
  );

  // 5. Algae / seagrass grazing
  const algaeGraze = clamp(
    (isRocky ? 64 : 40) +
      (tod === 'day' ? 18 : -10) +
      (oceanState?.clarity === 'clear' ? 14 : -10) +
      (oceanState?.foamZone === 'calm' ? 8 : 0),
    10,
    100
  );

  return {
    crustaceanUrchin: Math.round(crustaceanUrchin),
    wormBenthic: Math.round(wormBenthic),
    shellfishDislodge: Math.round(shellfishDislodge),
    baitfishSchool: Math.round(baitfishSchool),
    algaeGraze: Math.round(algaeGraze),
  };
}

/**
 * Computes a species-specific live food availability score (0-100) from its enriched
 * preyItems & dietType against the spot's active forage indices.
 */
export function speciesForageScore(fish, forage) {
  if (!forage) return 70;
  const prey = Array.isArray(fish?.preyItems) ? fish.preyItems.join(' ').toLowerCase() : '';
  const diet = String(fish?.dietType || '').toLowerCase();
  const matched = [];

  if (/crab|shrimp|prawn|crustace|amphipod|isopod|decapod/.test(prey)) matched.push(forage.crustaceanUrchin);
  if (/worm|polychaete|annelid|nematode/.test(prey)) matched.push(forage.wormBenthic);
  if (/mussel|clam|bivalve|snail|gastropod|urchin|mollusc|barnacle|limpet/.test(prey)) matched.push(forage.shellfishDislodge);
  if (/fish|sardine|anchov|mullet|mackerel|herring/.test(prey) || /pisciv|predator/.test(diet)) matched.push(forage.baitfishSchool);
  if (/algae|seaweed|plant/.test(prey) || /herbiv|omniv/.test(diet)) matched.push(forage.algaeGraze);

  if (matched.length === 0) {
    return Math.round((forage.crustaceanUrchin + forage.baitfishSchool) / 2);
  }
  const avg = matched.reduce((a, b) => a + b, 0) / matched.length;
  return Math.round(clamp(avg, 0, 100));
}
