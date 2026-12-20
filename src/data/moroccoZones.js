// Moroccan coastal oceanographic zones (from Gemini dataset).

export const MOROCCO_ZONES = [
  { zone_id: 'mediterranean', name: 'Mediterranean Coast', bounds: { lat_min: 35.0, lat_max: 35.95, lon_min: -5.35, lon_max: -2.2 }, dominant_swell_dir_deg: 65, tidal_range_m: 0.45, weights: { structure: 0.35, swell_energy: 0.15, wind_angle: 0.25, tide_movement: 0.05, sst_and_pressure: 0.20 } },
  { zone_id: 'atlantic_north', name: 'Northern Atlantic & Strait', bounds: { lat_min: 34.2, lat_max: 35.85, lon_min: -6.8, lon_max: -5.35 }, dominant_swell_dir_deg: 305, tidal_range_m: 2.6, weights: { structure: 0.30, swell_energy: 0.25, wind_angle: 0.15, tide_movement: 0.20, sst_and_pressure: 0.10 } },
  { zone_id: 'atlantic_central', name: 'Central Atlantic', bounds: { lat_min: 31.5, lat_max: 34.2, lon_min: -9.8, lon_max: -6.8 }, dominant_swell_dir_deg: 320, tidal_range_m: 3.2, weights: { structure: 0.30, swell_energy: 0.25, wind_angle: 0.15, tide_movement: 0.20, sst_and_pressure: 0.10 } },
  { zone_id: 'atlantic_south', name: 'Southern Atlantic Upwelling', bounds: { lat_min: 21.0, lat_max: 31.5, lon_min: -17.1, lon_max: -9.5 }, dominant_swell_dir_deg: 330, tidal_range_m: 2.9, weights: { structure: 0.25, swell_energy: 0.20, wind_angle: 0.15, tide_movement: 0.20, sst_and_pressure: 0.20 } },
];

export function classifyZone(lat, lon) {
  for (const z of MOROCCO_ZONES) {
    const b = z.bounds;
    if (lat >= b.lat_min && lat <= b.lat_max && lon >= b.lon_min && lon <= b.lon_max) return z;
  }
  // default to central Atlantic if near Morocco
  return MOROCCO_ZONES[2];
}
