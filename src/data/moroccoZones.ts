// Moroccan Atlantic & Mediterranean coastal bounds and reference cities for zoomed-out map navigation.

export const MOROCCO_MAP_BOUNDS = {
  south: 33.63,
  west: -7.49,
  north: 33.77,
  east: -7.27,
};

export const MOROCCO_COUNTRY_BOUNDS = {
  south: 27.6,
  west: -13.2,
  north: 35.95,
  east: -2.0,
};

export interface CoastCity {
  name: string;
  nameAr: string;
  lat: number;
  lon: number;
}

export const COAST_CITIES: CoastCity[] = [
  { name: 'Mohammedia', nameAr: 'المحمدية', lat: 33.708, lon: -7.385 },
  { name: 'Casablanca', nameAr: 'الدار البيضاء', lat: 33.595, lon: -7.64 },
  { name: 'Bouznika', nameAr: 'بوزنيقة', lat: 33.79, lon: -7.16 },
  { name: 'Rabat', nameAr: 'الرباط', lat: 34.03, lon: -6.84 },
];
