// Lat/Lon coordinates for Moroccan coastal fishing hotspots & zones
export const MOROCCO_PLACES: Record<string, { lat: number; lon: number; label: string }> = {
  saidia: { lat: 35.08, lon: -2.23, label: 'Saïdia' },
  nador: { lat: 35.17, lon: -2.93, label: 'Nador' },
  'al hoceima': { lat: 35.25, lon: -3.93, label: 'Al Hoceïma' },
  martil: { lat: 35.62, lon: -5.27, label: 'Martil' },
  tetouan: { lat: 35.58, lon: -5.36, label: 'Tétouan' },
  tangier: { lat: 35.78, lon: -5.81, label: 'Tangier' },
  tanger: { lat: 35.78, lon: -5.81, label: 'Tanger' },
  strait: { lat: 35.85, lon: -5.55, label: 'Strait' },
  asilah: { lat: 35.47, lon: -6.04, label: 'Asilah' },
  larache: { lat: 35.19, lon: -6.15, label: 'Larache' },
  'moulay bousselham': { lat: 34.88, lon: -6.29, label: 'Moulay Bousselham' },
  kenitra: { lat: 34.26, lon: -6.58, label: 'Kénitra' },
  mehdia: { lat: 34.26, lon: -6.67, label: 'Mehdia' },
  rabat: { lat: 34.02, lon: -6.84, label: 'Rabat' },
  skhirat: { lat: 33.85, lon: -7.04, label: 'Skhirat' },
  bouznika: { lat: 33.79, lon: -7.16, label: 'Bouznika' },
  mohammedia: { lat: 33.70, lon: -7.39, label: 'Mohammedia' },
  casablanca: { lat: 33.59, lon: -7.62, label: 'Casablanca' },
  'el jadida': { lat: 33.25, lon: -8.50, label: 'El Jadida' },
  oualidia: { lat: 32.73, lon: -9.03, label: 'Oualidia' },
  safi: { lat: 32.30, lon: -9.24, label: 'Safi' },
  essaouira: { lat: 31.51, lon: -9.77, label: 'Essaouira' },
  'sidi kaouki': { lat: 31.35, lon: -9.80, label: 'Sidi Kaouki' },
  agadir: { lat: 30.42, lon: -9.60, label: 'Agadir' },
  mirleft: { lat: 29.58, lon: -10.04, label: 'Mirleft' },
  'sidi ifni': { lat: 29.38, lon: -10.17, label: 'Sidi Ifni' },
  'tan-tan': { lat: 28.44, lon: -11.10, label: 'Tan-Tan' },
  tarfaya: { lat: 27.94, lon: -12.92, label: 'Tarfaya' },
  laayoune: { lat: 27.15, lon: -13.20, label: 'Laâyoune' },
  boujdour: { lat: 26.12, lon: -14.48, label: 'Boujdour' },
  dakhla: { lat: 23.71, lon: -15.93, label: 'Dakhla' },
  lagouira: { lat: 20.85, lon: -17.09, label: 'Lagouira' },
};

// Map bounds covering Tangier/Saidia (lat ~36, lon ~-1.5) down to Lagouira (lat ~20.5, lon ~-17.5)
const MIN_LAT = 20.5;
const MAX_LAT = 36.4;
const MIN_LON = -17.6;
const MAX_LON = -1.2;

export function projectMorocco(lat: number, lon: number, width = 360, height = 440): { x: number; y: number } {
  const padX = 24;
  const padY = 20;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;
  const x = padX + ((lon - MIN_LON) / (MAX_LON - MIN_LON)) * usableW;
  const y = padY + ((MAX_LAT - lat) / (MAX_LAT - MIN_LAT)) * usableH;
  return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
}

export function matchHotspots(names: string[]): Array<{ key: string; label: string; x: number; y: number }> {
  const seen = new Set<string>();
  const pts: Array<{ key: string; label: string; x: number; y: number }> = [];
  for (const raw of names) {
    const low = raw.toLowerCase();
    for (const [k, v] of Object.entries(MOROCCO_PLACES)) {
      if (low.includes(k) && !seen.has(k)) {
        seen.add(k);
        const { x, y } = projectMorocco(v.lat, v.lon);
        pts.push({ key: k, label: v.label, x, y });
      }
    }
  }
  return pts;
}
