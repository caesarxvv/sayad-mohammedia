// Species environmental preference matrix (Gemini). Keyed by scientific name.
// Used to override/enrich the base fish database ranges.

export const SPECIES_RULES = [
  {
    scientific_name: "Diplodus sargus",
    preferred_osm_tags: ["bare_rock", "reef", "breakwater", "pier", "cliff"],
    swell_height_m: { min: 0.8, optimal: 1.5, max: 2.4 },
    swell_period_s: { min: 8, optimal: 12, max: 16 },
    sst_c: { min: 14.0, optimal: 18.0, max: 22.5 },
    preferred_tide: ["rising_mid", "high_slack", "falling_early"],
    best_light: ["dawn", "day_overcast", "dusk"],
  },
  {
    scientific_name: "Dicentrarchus labrax",
    preferred_osm_tags: ["river", "stream", "bare_rock", "breakwater", "beach"],
    swell_height_m: { min: 1.0, optimal: 1.8, max: 2.8 },
    swell_period_s: { min: 8, optimal: 13, max: 17 },
    sst_c: { min: 13.5, optimal: 17.5, max: 21.0 },
    preferred_tide: ["rising_early", "rising_mid", "falling_mid"],
    best_light: ["dawn", "dusk", "night"],
  },
  {
    scientific_name: "Dicentrarchus punctatus",
    preferred_osm_tags: ["beach", "shoal", "river", "bare_rock"],
    swell_height_m: { min: 0.6, optimal: 1.3, max: 2.2 },
    swell_period_s: { min: 7, optimal: 11, max: 15 },
    sst_c: { min: 15.0, optimal: 19.0, max: 23.0 },
    preferred_tide: ["rising_mid", "falling_mid"],
    best_light: ["dawn", "dusk"],
  },
  {
    scientific_name: "Lithognathus mormyrus",
    preferred_osm_tags: ["beach", "sand", "shoal"],
    swell_height_m: { min: 0.3, optimal: 0.8, max: 1.4 },
    swell_period_s: { min: 6, optimal: 9, max: 13 },
    sst_c: { min: 16.5, optimal: 20.5, max: 24.5 },
    preferred_tide: ["rising_late", "high_slack", "falling_early"],
    best_light: ["dusk", "night", "dawn"],
  },
  {
    scientific_name: "Sparus aurata",
    preferred_osm_tags: ["river", "pier", "breakwater", "sand", "reef"],
    swell_height_m: { min: 0.2, optimal: 0.7, max: 1.3 },
    swell_period_s: { min: 5, optimal: 9, max: 12 },
    sst_c: { min: 15.5, optimal: 20.0, max: 24.0 },
    preferred_tide: ["rising_mid", "falling_early"],
    best_light: ["dawn", "day_clear", "dusk"],
  },
  {
    scientific_name: "Argyrosomus regius",
    preferred_osm_tags: ["beach", "river", "shoal"],
    swell_height_m: { min: 0.9, optimal: 1.6, max: 2.5 },
    swell_period_s: { min: 9, optimal: 13, max: 17 },
    sst_c: { min: 15.5, optimal: 19.0, max: 22.5 },
    preferred_tide: ["rising_mid", "high_slack"],
    best_light: ["dusk", "night", "dawn"],
  },
  {
    scientific_name: "Pomatomus saltatrix",
    preferred_osm_tags: ["beach", "breakwater", "river", "bare_rock"],
    swell_height_m: { min: 0.7, optimal: 1.4, max: 2.2 },
    swell_period_s: { min: 7, optimal: 11, max: 15 },
    sst_c: { min: 17.0, optimal: 21.0, max: 25.0 },
    preferred_tide: ["rising_mid", "falling_mid"],
    best_light: ["dawn", "dusk"],
  },
  {
    scientific_name: "Conger conger",
    preferred_osm_tags: ["breakwater", "pier", "cliff", "bare_rock"],
    swell_height_m: { min: 0.5, optimal: 1.3, max: 2.5 },
    swell_period_s: { min: 7, optimal: 11, max: 16 },
    sst_c: { min: 13.0, optimal: 17.5, max: 22.0 },
    preferred_tide: ["high_slack", "falling_early"],
    best_light: ["night"],
  },
];

export function ruleForScientific(name) {
  if (!name) return null;
  const n = String(name).toLowerCase();
  return SPECIES_RULES.find((r) => r.scientific_name.toLowerCase() === n) || null;
}

export function tideStateFromRule(ruleState) {
  const s = String(ruleState).toLowerCase();
  if (s.includes('rising')) return 'rising';
  if (s.includes('falling')) return 'falling';
  if (s.includes('high') || s.includes('slack')) return 'high';
  if (s.includes('low')) return 'low';
  return null;
}

export function lightToTime(light) {
  const l = String(light).toLowerCase();
  if (l.includes('dawn')) return 'dawn';
  if (l.includes('dusk')) return 'dusk';
  if (l.includes('night')) return 'night';
  return 'day';
}
