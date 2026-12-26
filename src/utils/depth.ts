// Shared depth classification thresholds (metres) used by the map bathymetry legend and markers.

export const DEPTH_SHALLOW_MAX = 5;
export const DEPTH_MEDIUM_MAX = 15;

export type DepthBand = 'shallow' | 'medium' | 'deep' | 'unknown';

export function depthBandForSpot(terrain?: string, depthMeters?: number | null): DepthBand {
  if (typeof depthMeters === 'number' && Number.isFinite(depthMeters)) {
    if (depthMeters < DEPTH_SHALLOW_MAX) return 'shallow';
    if (depthMeters <= DEPTH_MEDIUM_MAX) return 'medium';
    return 'deep';
  }
  const t = String(terrain || '').toLowerCase();
  if (t === 'breakwater' || t === 'cliff') return 'deep';
  if (t === 'rocks' || t === 'point' || t === 'reef') return 'medium';
  if (t === 'beach' || t === 'estuary' || t === 'cove' || t === 'sand') return 'shallow';
  return 'unknown';
}
