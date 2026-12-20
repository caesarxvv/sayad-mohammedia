import type { DepthBand } from '../types';
export type { DepthBand } from '../types';

export const DEPTH_SHALLOW_MAX = 8;
export const DEPTH_MEDIUM_MAX = 20;

export function bandForDepth(m: number | null | undefined): DepthBand {
  if (m == null || !Number.isFinite(m)) return 'unknown';
  const d = Math.max(0, m);
  if (d < DEPTH_SHALLOW_MAX) return 'shallow';
  if (d <= DEPTH_MEDIUM_MAX) return 'medium';
  return 'deep';
}

const DEPTH_CACHE_KEY = 'sayad.depthByCoord.v2';
const DEPTH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

type DepthCache = { savedAt: number; values: Record<string, number> };

function loadCache(): DepthCache | null {
  try {
    const raw = localStorage.getItem(DEPTH_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DepthCache;
    if (!parsed || typeof parsed.values !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveCache(c: DepthCache): void {
  try {
    localStorage.setItem(DEPTH_CACHE_KEY, JSON.stringify(c));
  } catch {
    /* ignore */
  }
}

function coordKey(lat: number, lon: number): string {
  return `${lat.toFixed(4)},${lon.toFixed(4)}`;
}

async function queryRaw(lat: number, lon: number, signal?: AbortSignal): Promise<number | null> {
  const hs = 0.05;
  const url = `https://wms.gebco.net/mapserv?service=WMS&version=1.3.0&request=GetFeatureInfo&layers=GEBCO_LATEST_2&query_layers=GEBCO_LATEST_2&info_format=text/plain&crs=EPSG:4326&bbox=${lat - hs},${lon - hs},${lat + hs},${lon + hs}&width=128&height=128&i=64&j=64`;
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const text = await res.text();
    const m = text.match(/value_list = '(-?[\d.]+)'/);
    if (!m) return null;
    const v = parseFloat(m[1]);
    return Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

export async function fetchDepth(lat: number, lon: number, signal?: AbortSignal): Promise<number> {
  const ck = coordKey(lat, lon);
  const cached = loadCache();
  if (cached && Date.now() - cached.savedAt < DEPTH_TTL_MS && cached.values[ck] != null) {
    return cached.values[ck];
  }
  // Sample the spot itself first for an accurate depth; only move slightly
  // seaward (west) if the point falls on land in the GEBCO grid.
  let depth = 0;
  for (const off of [0, -0.005, -0.01, -0.015, -0.02]) {
    const raw = await queryRaw(lat, lon + off, signal);
    const d = raw != null && raw < 0 ? -raw : 0;
    if (d > 0) { depth = d; break; }
  }
  const c = loadCache() || { savedAt: Date.now(), values: {} };
  c.values[ck] = depth;
  c.savedAt = Date.now();
  saveCache(c);
  return depth;
}
