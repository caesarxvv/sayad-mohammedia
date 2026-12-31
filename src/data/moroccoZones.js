// Moroccan coastal oceanographic zones (from Gemini dataset).

export const MOROCCO_ZONES = [
  { zone_id: 'mediterranean', name: 'Mediterranean Coast', bounds: { lat_min: 35.0, lat_max: 35.95, lon_min: -5.35, lon_max: -2.2 }, dominant_swell_dir_deg: 65, tidal_range_m: 0.45, weights: { structure: 0.35, swell_energy: 0.15, wind_angle: 0.25, tide_movement: 0.05, sst_and_pressure: 0.20 } },
  { zone_id: 'atlantic_north', name: 'Northern Atlantic & Strait', bounds: { lat_min: 34.2, lat_max: 35.85, lon_min: -6.8, lon_max: -5.35 }, dominant_swell_dir_deg: 305, tidal_range_m: 2.6, weights: { structure: 0.30, swell_energy: 0.25, wind_angle: 0.15, tide_movement: 0.20, sst_and_pressure: 0.10 } },
  { zone_id: 'atlantic_central', name: 'Central Atlantic', bounds: { lat_min: 31.5, lat_max: 34.2, lon_min: -9.8, lon_max: -6.8 }, dominant_swell_dir_deg: 320, tidal_range_m: 3.2, weights: { structure: 0.30, swell_energy: 0.25, wind_angle: 0.15, tide_movement: 0.20, sst_and_pressure: 0.10 } },
  { zone_id: 'atlantic_south', name: 'Southern Atlantic Upwelling', bounds: { lat_min: 21.0, lat_max: 31.5, lon_min: -17.1, lon_max: -9.5 }, dominant_swell_dir_deg: 330, tidal_range_m: 2.9, weights: { structure: 0.25, swell_energy: 0.20, wind_angle: 0.15, tide_movement: 0.20, sst_and_pressure: 0.20 } },
];

export const MOROCCO_MAP_BOUNDS = { south: 20.5, west: -17.5, north: 36.2, east: -1.5 };

export const COAST_CITIES = [
  { name: 'Casablanca', nameFr: 'Casablanca', nameAr: 'الدار البيضاء', region: { en: 'Casablanca-Settat · Atlantic', fr: 'Casablanca-Settat · Atlantique', ar: 'الدار البيضاء-سطات · الأطلسي' }, lat: 33.59, lon: -7.64, priority: 1 },
  { name: 'Tangier', nameFr: 'Tanger', nameAr: 'طنجة', region: { en: 'Tangier-Tétouan · Strait', fr: 'Tanger-Tétouan · Détroit', ar: 'طنجة-تطوان · المضيق' }, lat: 35.77, lon: -5.81, priority: 1 },
  { name: 'Agadir', nameFr: 'Agadir', nameAr: 'أكادير', region: { en: 'Souss-Massa · South Atlantic', fr: 'Souss-Massa · Atlantique Sud', ar: 'سوس ماسة · الأطلسي الجنوبي' }, lat: 30.42, lon: -9.62, priority: 1 },
  { name: 'Dakhla', nameFr: 'Dakhla', nameAr: 'الداخلة', region: { en: 'Dakhla-Oued Ed-Dahab · Atlantic', fr: 'Dakhla-Oued Ed-Dahab · Atlantique', ar: 'الداخلة-وادي الذهب · الأطلسي' }, lat: 23.71, lon: -15.95, priority: 1 },
  { name: 'Rabat', nameFr: 'Rabat', nameAr: 'الرباط', region: { en: 'Rabat-Salé-Kénitra · Atlantic', fr: 'Rabat-Salé-Kénitra · Atlantique', ar: 'الرباط-سلا-القنيطرة · الأطلسي' }, lat: 34.02, lon: -6.83, priority: 1 },
  { name: 'Essaouira', nameFr: 'Essaouira', nameAr: 'الصويرة', region: { en: 'Marrakech-Safi · Central Atlantic', fr: 'Marrakech-Safi · Atlantique Central', ar: 'مراكش-آسفي · الأطلسي الأوسط' }, lat: 31.51, lon: -9.77, priority: 1 },
  { name: 'Al Hoceima', nameFr: 'Al Hoceïma', nameAr: 'الحسيمة', region: { en: 'Rif · Mediterranean Coast', fr: 'Rif · Côte Méditerranéenne', ar: 'الريف · ساحل المتوسط' }, lat: 35.25, lon: -3.94, priority: 1 },
  { name: 'Laayoune', nameFr: 'Laâyoune', nameAr: 'العيون', region: { en: 'Laâyoune-Sakia El Hamra · Atlantic', fr: 'Laâyoune-Sakia El Hamra · Atlantique', ar: 'العيون-الساقية الحمراء · الأطلسي' }, lat: 27.15, lon: -13.20, priority: 1 },
  { name: 'Nador', nameFr: 'Nador', nameAr: 'الناظور', region: { en: 'Oriental · Mediterranean Coast', fr: 'Oriental · Côte Méditerranéenne', ar: 'الشرق · ساحل المتوسط' }, lat: 35.18, lon: -2.93, priority: 1 },
  { name: 'Safi', nameFr: 'Safi', nameAr: 'آسفي', region: { en: 'Marrakech-Safi · Central Atlantic', fr: 'Marrakech-Safi · Atlantique Central', ar: 'مراكش-آسفي · الأطلسي الأوسط' }, lat: 32.30, lon: -9.24, priority: 1 },
  { name: 'El Jadida', nameFr: 'El Jadida', nameAr: 'الجديدة', region: { en: 'Casablanca-Settat · Central Atlantic', fr: 'Casablanca-Settat · Atlantique Central', ar: 'الدار البيضاء-سطات · الأطلسي الأوسط' }, lat: 33.26, lon: -8.51, priority: 2 },
  { name: 'Mohammedia', nameFr: 'Mohammedia', nameAr: 'المحمدية', region: { en: 'Casablanca-Settat · Atlantic', fr: 'Casablanca-Settat · Atlantique', ar: 'الدار البيضاء-سطات · الأطلسي' }, lat: 33.71, lon: -7.39, priority: 2 },
  { name: 'Sidi Ifni', nameFr: 'Sidi Ifni', nameAr: 'سيدي إفني', region: { en: 'Guelmim-Oued Noun · South Atlantic', fr: 'Guelmim-Oued Noun · Atlantique Sud', ar: 'كلميم-واد نون · الأطلسي الجنوبي' }, lat: 29.38, lon: -10.17, priority: 2 },
  { name: 'Tétouan', nameFr: 'Tétouan', nameAr: 'تطوان', region: { en: 'Tangier-Tétouan · Mediterranean', fr: 'Tanger-Tétouan · Méditerranée', ar: 'طنجة-تطوان · المتوسط' }, lat: 35.57, lon: -5.36, priority: 2 },
  { name: 'Larache', nameFr: 'Larache', nameAr: 'العرائش', region: { en: 'Tangier-Tétouan · North Atlantic', fr: 'Tanger-Tétouan · Atlantique Nord', ar: 'طنجة-تطوان · الأطلسي الشمالي' }, lat: 35.18, lon: -6.15, priority: 2 },
  { name: 'Saidia', nameFr: 'Saïdia', nameAr: 'السعيدية', region: { en: 'Oriental · Mediterranean Coast', fr: 'Oriental · Côte Méditerranéenne', ar: 'الشرق · ساحل المتوسط' }, lat: 35.09, lon: -2.23, priority: 2 },
  { name: 'Asilah', nameFr: 'Asilah', nameAr: 'أصيلة', region: { en: 'Tangier-Tétouan · North Atlantic', fr: 'Tanger-Tétouan · Atlantique Nord', ar: 'طنجة-تطوان · الأطلسي الشمالي' }, lat: 35.47, lon: -6.04, priority: 3 },
  { name: 'Temara', nameFr: 'Témara', nameAr: 'تمارة', region: { en: 'Rabat-Salé-Kénitra · Atlantic', fr: 'Rabat-Salé-Kénitra · Atlantique', ar: 'الرباط-سلا-القنيطرة · الأطلسي' }, lat: 33.93, lon: -6.95, priority: 3 },
  { name: 'Dar Bouazza', nameFr: 'Dar Bouazza', nameAr: 'دار بوعزة', region: { en: 'Casablanca-Settat · Atlantic', fr: 'Casablanca-Settat · Atlantique', ar: 'الدار البيضاء-سطات · الأطلسي' }, lat: 33.53, lon: -7.82, priority: 3 },
  { name: 'Taghazout', nameFr: 'Taghazout', nameAr: 'تغازوت', region: { en: 'Souss-Massa · South Atlantic', fr: 'Souss-Massa · Atlantique Sud', ar: 'سوس ماسة · الأطلسي الجنوبي' }, lat: 30.55, lon: -9.71, priority: 3 },
  { name: 'Kenitra', nameFr: 'Kénitra / Mehdia', nameAr: 'القنيطرة / المهدية', region: { en: 'Rabat-Salé-Kénitra · Atlantic', fr: 'Rabat-Salé-Kénitra · Atlantique', ar: 'الرباط-سلا-القنيطرة · الأطلسي' }, lat: 34.26, lon: -6.68, priority: 2 },
  { name: 'Oualidia', nameFr: 'Oualidia', nameAr: 'الواليدية', region: { en: 'Casablanca-Settat · Lagoon', fr: 'Casablanca-Settat · Lagune', ar: 'الدار البيضاء-سطات · البحيرة' }, lat: 32.74, lon: -9.04, priority: 2 },
  { name: 'Tan-Tan', nameFr: 'Tan-Tan / El Ouatia', nameAr: 'طانطان / الوطية', region: { en: 'Guelmim-Oued Noun · South Atlantic', fr: 'Guelmim-Oued Noun · Atlantique Sud', ar: 'كلميم-واد نون · الأطلسي الجنوبي' }, lat: 28.50, lon: -11.34, priority: 2 },
];

export function classifyZone(lat, lon) {
  for (const z of MOROCCO_ZONES) {
    const b = z.bounds;
    if (lat >= b.lat_min && lat <= b.lat_max && lon >= b.lon_min && lon <= b.lon_max) return z;
  }
  // default to central Atlantic if near Morocco
  return MOROCCO_ZONES[2];
}
