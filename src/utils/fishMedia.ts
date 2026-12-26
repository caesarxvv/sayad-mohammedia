// Studio field-guide plates & coastal photography helpers (relative ./assets/* paths work on / and GitHub Pages).

export interface FishMedia {
  src: string;
  exact: boolean;
  watermark: string;
}

const EXACT_PLATES: Record<string, { file: string; watermark: string }> = {
  'PR-01': { file: 'fish-loubine.jpg', watermark: 'LOUBINE' },
  'SP-01': { file: 'fish-sargue.jpg', watermark: 'SARGUE' },
  'SP-02': { file: 'fish-dorade.jpg', watermark: 'DORADE' },
  'PR-03': { file: 'fish-courbine.jpg', watermark: 'COURBINE' },
  'SP-07': { file: 'fish-marbre.jpg', watermark: 'MARBRÉ' },
  'CE-01': { file: 'fish-calamar.jpg', watermark: 'CALAMAR' },
  'PR-04': { file: 'fish-tassergal.jpg', watermark: 'BLUEFISH' },
  'SD-01': { file: 'fish-rouget.jpg', watermark: 'ROUGET' },
};

export const FEATURED_FILTER_FISH = ['PR-01', 'SP-01', 'SP-02', 'SP-07', 'PR-03', 'CE-01', 'PR-04', 'SD-01'];

export function getFishMedia(fish: { id?: string; category?: string; nameEn?: string } | null | undefined): FishMedia {
  const id = String(fish?.id || '');
  const exact = EXACT_PLATES[id];
  if (exact) {
    return { src: `./assets/${exact.file}`, exact: true, watermark: exact.watermark };
  }
  const cat = String(fish?.category || '').toLowerCase();
  const wm = String(fish?.nameEn || 'SPECIES').split(' ')[0].toUpperCase();
  if (/cephalopod|squid|cuttle|octopus/.test(cat)) return { src: './assets/fish-calamar.jpg', exact: false, watermark: wm };
  if (/sparid|bream|porgy/.test(cat)) return { src: './assets/fish-sargue.jpg', exact: false, watermark: wm };
  if (/apex|predator|bass|tuna|jack|mackerel/.test(cat)) return { src: './assets/fish-tassergal.jpg', exact: false, watermark: wm };
  if (/sand|flat|mullet|drum|red/.test(cat)) return { src: './assets/fish-rouget.jpg', exact: false, watermark: wm };
  return { src: './assets/fish-loubine.jpg', exact: false, watermark: wm };
}

export function hasExactFishPlate(fishId: string): boolean {
  return Boolean(EXACT_PLATES[fishId]);
}

export function getSpotPhotos(terrain?: string): { src: string; alt: string }[] {
  const jetty = { src: './assets/spot-jetty.jpg', alt: 'Stone breakwater jetty in morning light' };
  const beach = { src: './assets/spot-beach.jpg', alt: 'Moroccan Atlantic sandy surf beach' };
  const rocks = { src: './assets/spot-rocks.jpg', alt: 'Flat rocky reef shelves and tide channels' };
  const t = String(terrain || '').toLowerCase();
  if (t === 'breakwater') return [jetty, rocks, beach];
  if (t === 'surf' || t === 'beach' || t === 'estuary') return [beach, rocks, jetty];
  if (t === 'cove') return [beach, jetty, rocks];
  return [rocks, jetty, beach];
}
