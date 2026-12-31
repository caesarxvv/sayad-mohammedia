import type { DepthStyleMode, Lang } from '../types';

export const SEASCAPE_RASTER_JSON = 'https://tiles.openwaters.io/seascape/raster.json';
export const SEASCAPE_VECTOR_JSON = 'https://tiles.openwaters.io/seascape/vector.json';
export const SEASCAPE_GLYPHS_URL = 'https://tiles.openwaters.io/fonts/{fontstack}/{range}.pbf';
export const SEASCAPE_TILE_BASE = 'https://tiles.openwaters.io/seascape';

/**
 * OnX Fish / Salt Strong style hypsometric bathymetry ramp.
 * OpenWaters Seascape Terrarium DEM semantics:
 *   v < 0  => water depth below datum (negative meters)
 *   v = 0  => unknown depth water
 *   v = 1  => drying foreshore / intertidal shoal
 *   v = 2  => land (kept 100% transparent so HD Google Satellite beaches/cliffs/jetties stay razor sharp)
 */
export const RELIEF_COLOR_EXPRESSION: any = [
  'interpolate',
  ['linear'],
  ['elevation'],
  -3000, '#071133',
  -1200, '#0d1c54',
  -500, '#142b78',
  -200, '#1b419e',
  -100, '#1c5dc0',
  -50, '#1482d4',
  -25, '#0ca9d9',
  -12, '#1ad1de',
  -6, '#5de5cc',
  -3, '#b8efad',
  -1.2, '#f5c76e',
  -0.01, '#ee9456',
  0, 'rgba(20, 130, 212, 0.35)',
  0.01, '#f09d5e',
  1.2, '#f09d5e',
  1.5, 'rgba(0, 0, 0, 0)',
  2, 'rgba(0, 0, 0, 0)',
];

/**
 * High-contrast Sonar seabed texture ramp (inspired by Salt Strong sonar relief).
 * Emphasizes shallow structure, sand waves, channels, and drop-off edges.
 */
export const SONAR_COLOR_EXPRESSION: any = [
  'interpolate',
  ['linear'],
  ['elevation'],
  -3000, '#05232e',
  -1000, '#083847',
  -350, '#0c5264',
  -120, '#0d7485',
  -50, '#12989e',
  -25, '#22bc9c',
  -12, '#4ad689',
  -6, '#84e56d',
  -2.5, '#c2f060',
  -0.01, '#e6f56c',
  0, 'rgba(18, 152, 158, 0.32)',
  0.01, '#f2e86d',
  1.2, '#f2e86d',
  1.5, 'rgba(0, 0, 0, 0)',
  2, 'rgba(0, 0, 0, 0)',
];

export function colorExpressionForStyle(style: DepthStyleMode): any {
  return style === 'sonar' ? SONAR_COLOR_EXPRESSION : RELIEF_COLOR_EXPRESSION;
}

export const DEPTH_LEGEND_GRADIENT: Record<DepthStyleMode, string> = {
  relief: 'linear-gradient(90deg, #ee9456 0%, #f5c76e 14%, #5de5cc 30%, #1ad1de 46%, #1482d4 66%, #1b419e 84%, #071133 100%)',
  sonar: 'linear-gradient(90deg, #e6f56c 0%, #c2f060 16%, #84e56d 32%, #22bc9c 50%, #0d7485 72%, #05232e 100%)',
  contours: 'linear-gradient(90deg, #f59e0b 0%, #14b8a6 35%, #0284c7 70%, #1e3a8a 100%)',
};

export const DEPTH_LEGEND_TICKS = ['0m', '3m', '10m', '25m', '60m', '200m+'];

export type NearshoreCastProfile = {
  d30: number | null;
  d70: number | null;
  d130: number | null;
  shoreFacingDeg: number | null;
};

export type BathymetryProbe = {
  depthM: number;
  slopePct: number;
  rugosity: number;
  drying: boolean;
  isLand: boolean;
  lat: number;
  lon: number;
  castProfile?: NearshoreCastProfile;
};

type CachedTile = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};

const tileCache = new Map<string, CachedTile>();
const tileInflight = new Map<string, Promise<CachedTile | null>>();
const MAX_CACHED_TILES = 28;

function touchCache(key: string, val: CachedTile): void {
  if (tileCache.has(key)) tileCache.delete(key);
  tileCache.set(key, val);
  if (tileCache.size > MAX_CACHED_TILES) {
    const oldest = tileCache.keys().next().value;
    if (oldest) tileCache.delete(oldest);
  }
}

function lonLatToTilePixel(lat: number, lon: number, z: number, tileSize = 512) {
  const n = 2 ** z;
  const xFloat = ((lon + 180) / 360) * n;
  const latRad = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
  const yFloat = ((1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2) * n;
  const tx = Math.floor(xFloat);
  const ty = Math.floor(yFloat);
  const px = Math.min(tileSize - 1, Math.max(0, Math.floor((xFloat - tx) * tileSize)));
  const py = Math.min(tileSize - 1, Math.max(0, Math.floor((yFloat - ty) * tileSize)));
  return { tx, ty, px, py };
}

function decodeTerrarium(data: Uint8ClampedArray, width: number, x: number, y: number): number {
  const idx = (y * width + x) * 4;
  return data[idx] * 256 + data[idx + 1] + data[idx + 2] / 256 - 32768;
}

async function loadDemTile(z: number, x: number, y: number): Promise<CachedTile | null> {
  const key = `${z}/${x}/${y}`;
  const hit = tileCache.get(key);
  if (hit) {
    touchCache(key, hit);
    return hit;
  }
  const running = tileInflight.get(key);
  if (running) return running;

  const job = (async (): Promise<CachedTile | null> => {
    try {
      const res = await fetch(`${SEASCAPE_TILE_BASE}/${z}/${x}/${y}.webp`, { mode: 'cors' });
      if (!res.ok) return null;
      const blob = await res.blob();
      const bmp = await createImageBitmap(blob);
      const w = bmp.width;
      const h = bmp.height;
      let data: Uint8ClampedArray;
      if (typeof OffscreenCanvas !== 'undefined') {
        const c = new OffscreenCanvas(w, h);
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          bmp.close();
          return null;
        }
        ctx.drawImage(bmp, 0, 0);
        data = ctx.getImageData(0, 0, w, h).data;
      } else {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          bmp.close();
          return null;
        }
        ctx.drawImage(bmp, 0, 0);
        data = ctx.getImageData(0, 0, w, h).data;
      }
      bmp.close();
      const entry = { width: w, height: h, data };
      touchCache(key, entry);
      return entry;
    } catch {
      return null;
    }
  })().finally(() => {
    tileInflight.delete(key);
  });

  tileInflight.set(key, job);
  return job;
}

/**
 * Sample precise depth (m), seabed slope %, 5x5 bathymetric rugosity (rock vs sand roughness),
 * seaward shore-facing bearing, and 30m/70m/130m nearshore casting profile directly from
 * OpenWaters Seascape 512px Terrarium tiles (<2ms when cached; zero WMS server roundtrips).
 */
export async function probeBathymetry(lat: number, lon: number, mapZoom: number): Promise<BathymetryProbe | null> {
  const z = Math.max(9, Math.min(14, Math.round(mapZoom)));
  const { tx, ty, px, py } = lonLatToTilePixel(lat, lon, z, 512);
  const tile = await loadDemTile(z, tx, ty);
  if (!tile) return null;

  const sx = Math.min(tile.width - 1, Math.max(0, Math.round((px / 512) * tile.width)));
  const sy = Math.min(tile.height - 1, Math.max(0, Math.round((py / 512) * tile.height)));
  const elev = decodeTerrarium(tile.data, tile.width, sx, sy);

  const metersPerPx = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / (2 ** z * (tile.width / 256));

  const sampleAtOffsetPx = (dxPx: number, dyPx: number): number | null => {
    const nx = Math.round(sx + dxPx);
    const ny = Math.round(sy + dyPx);
    if (nx < 0 || nx >= tile.width || ny < 0 || ny >= tile.height) return null;
    return decodeTerrarium(tile.data, tile.width, nx, ny);
  };

  // Detect seaward direction (bearing pointing from shore into deepest water across 8 compass rays).
  const ringPx = Math.max(2, Math.min(14, Math.round(120 / Math.max(2, metersPerPx))));
  let bestBearing: number | null = null;
  let deepestRingElev = 999;
  for (let b = 0; b < 360; b += 45) {
    const rad = (b * Math.PI) / 180;
    const e1 = sampleAtOffsetPx(Math.sin(rad) * ringPx, -Math.cos(rad) * ringPx);
    const e2 = sampleAtOffsetPx(Math.sin(rad) * ringPx * 2, -Math.cos(rad) * ringPx * 2);
    const scoreElev = e2 !== null && e2 < 0 ? e2 : e1 !== null && e1 < 0 ? e1 : 999;
    if (scoreElev < deepestRingElev) {
      deepestRingElev = scoreElev;
      bestBearing = b;
    }
  }

  // Sample nearshore casting profile (30m, 70m, 130m seaward from point)
  let castProfile: NearshoreCastProfile | undefined;
  if (bestBearing !== null) {
    const rad = (bestBearing * Math.PI) / 180;
    const depthAtMeters = (distM: number): number | null => {
      const pDist = Math.max(1, distM / Math.max(1.5, metersPerPx));
      const e = sampleAtOffsetPx(Math.sin(rad) * pDist, -Math.cos(rad) * pDist);
      if (e === null) return null;
      if (e < 0) return -e;
      if (e >= 0.5 && e < 1.5) return 0; // drying foreshore
      return null;
    };
    castProfile = {
      d30: depthAtMeters(30),
      d70: depthAtMeters(70),
      d130: depthAtMeters(130),
      shoreFacingDeg: bestBearing,
    };
  }

  if (elev >= 1.5) {
    // Even if cursor/tap is right on the dry beach/rocks, expose nearshore castProfile if water is within 130m!
    return { depthM: 0, slopePct: 0, rugosity: 0, drying: false, isLand: true, lat, lon, castProfile };
  }
  if (elev >= 0.5) {
    return { depthM: 0, slopePct: 1.5, rugosity: 24, drying: true, isLand: false, lat, lon, castProfile };
  }
  if (elev >= 0) {
    return null;
  }

  const depthM = -elev;

  // Estimate seabed gradient (drop-off steepness) from neighboring pixels (2px stride)
  const x0 = Math.max(0, sx - 2);
  const x1 = Math.min(tile.width - 1, sx + 2);
  const y0 = Math.max(0, sy - 2);
  const y1 = Math.min(tile.height - 1, sy + 2);
  const eL = decodeTerrarium(tile.data, tile.width, x0, sy);
  const eR = decodeTerrarium(tile.data, tile.width, x1, sy);
  const eT = decodeTerrarium(tile.data, tile.width, sx, y0);
  const eB = decodeTerrarium(tile.data, tile.width, sx, y1);
  const spanM = Math.max(1, (x1 - x0) * metersPerPx);
  const dzx = eL < 0 && eR < 0 ? Math.abs(eR - eL) : 0;
  const dzy = eT < 0 && eB < 0 ? Math.abs(eB - eT) : 0;
  const slopePct = Math.min(99, (Math.hypot(dzx, dzy) / spanM) * 100);

  // Compute 5x5 local bathymetric rugosity (curvature / residual roughness around linear trend)
  // Smooth sandy shelves have near-zero second-order curvature; fractured rocky reefs & ledges spike high.
  const samples: number[] = [];
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const e = sampleAtOffsetPx(dx, dy);
      if (e !== null && e < 0) samples.push(-e);
    }
  }
  let rugosity = 0;
  if (samples.length >= 6) {
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
    const variance = samples.reduce((a, b) => a + (b - mean) * (b - mean), 0) / samples.length;
    const std = Math.sqrt(variance);
    // Subtract expected linear slope std so steep smooth slopes aren't confused with jagged reef
    const expectedLinearStd = (slopePct / 100) * metersPerPx * 1.15;
    const residualRoughness = Math.max(0, std - expectedLinearStd * 0.65);
    rugosity = Math.min(100, Math.round((residualRoughness / Math.max(0.35, Math.sqrt(Math.max(1, depthM)))) * 42 + slopePct * 2.2));
  }

  return { depthM, slopePct, rugosity, drying: false, isLand: false, lat, lon, castProfile };
}

export function classifySeabedZone(probe: BathymetryProbe, lang: Lang): string {
  if (probe.drying) {
    return lang === 'ar' ? 'منطقة جزر ضحلة / رصيف صخري' : lang === 'fr' ? 'Estran / plateau découvrant' : 'Intertidal shelf / reef flat';
  }
  const d = probe.depthM;
  const isDropoff = probe.slopePct >= 4.5 && d >= 4;
  if (isDropoff) {
    return lang === 'ar' ? 'منحدر / حافة صخرية عميقة' : lang === 'fr' ? 'Tombant / cassure rocheuse' : 'Steep drop-off / reef ledge';
  }
  if (d < 3) return lang === 'ar' ? 'ضحل جداً · شعاب وموج قريب' : lang === 'fr' ? 'Très peu profond · bord & récifs' : 'Ultra-shallow · surf & reef';
  if (d < 10) return lang === 'ar' ? 'منطقة قريبة · صيد الشاطئ' : lang === 'fr' ? 'Zone côtière · pêche du bord' : 'Shallow shelf · prime shore zone';
  if (d < 25) return lang === 'ar' ? 'عمق متوسط · حواف الصيد' : lang === 'fr' ? 'Plateau côtier · bordures' : 'Mid-shelf · structure zone';
  if (d < 70) return lang === 'ar' ? 'منحدر قاري · أعماق متوسطة' : lang === 'fr' ? 'Plateau moyen · grands fonds' : 'Outer shelf · deep water';
  return lang === 'ar' ? 'أعماق سحيقة / واد بحري' : lang === 'fr' ? 'Canyon / grand large' : 'Deep canyon / offshore';
}
