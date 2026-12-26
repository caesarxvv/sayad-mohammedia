// Canonical 10 km coastal grid for Sayad.
// One cell is about 10 km on a side near 33.7 N: 0.09 deg latitude x 0.11 deg longitude.
// The grid is anchored at 33.68 N, 7.38 W so the first Mohammedia cell is MA_10KM_3368N_00738W.
// The Python offline pipeline (scripts/generate_10km_cell.py) uses the same anchor and steps.

export const CELL_GRID = {
  latStep: 0.09,
  lonStep: 0.11,
  anchorLat: 33.68,
  anchorLon: -7.38,
};

function round6(n) {
  return Math.round(n * 1e6) / 1e6;
}

function pad(n, width) {
  return String(n).padStart(width, '0');
}

/** Build the stable cell key from the south-west corner of a cell. */
export function formatCellId(south, west) {
  const latAbs = Math.round(Math.abs(south) * 100);
  const lonAbs = Math.round(Math.abs(west) * 100);
  const latPart = `${pad(latAbs, 4)}${south >= 0 ? 'N' : 'S'}`;
  const lonPart = `${pad(lonAbs, 5)}${west >= 0 ? 'E' : 'W'}`;
  return `MA_10KM_${latPart}_${lonPart}`;
}

/**
 * Snap a coordinate to the cell that contains it.
 * Returns the cell id, south-west and north-east corners, centre and bbox
 * (bbox order matches the pipeline CLI: min_lon, min_lat, max_lon, max_lat).
 */
export function getCellFromLatLon(lat, lon) {
  const { latStep, lonStep, anchorLat, anchorLon } = CELL_GRID;
  const eps = 1e-9;
  const i = Math.floor((Number(lat) - anchorLat) / latStep + eps);
  const j = Math.floor((Number(lon) - anchorLon) / lonStep + eps);
  const south = round6(anchorLat + i * latStep);
  const west = round6(anchorLon + j * lonStep);
  const north = round6(south + latStep);
  const east = round6(west + lonStep);
  const cell_id = formatCellId(south, west);
  return {
    cell_id,
    i,
    j,
    south,
    west,
    north,
    east,
    centerLat: round6((south + north) / 2),
    centerLon: round6((west + east) / 2),
    bbox: [west, south, east, north],
  };
}

/** Deterministic cell key for any WGS84 coordinate. */
export function getCellIdFromLatLon(lat, lon) {
  return getCellFromLatLon(lat, lon).cell_id;
}

/** GeoJSON polygon ring for a cell (closed ring, counter-clockwise). */
export function cellRing(cell) {
  return [
    [cell.west, cell.south],
    [cell.east, cell.south],
    [cell.east, cell.north],
    [cell.west, cell.north],
    [cell.west, cell.south],
  ];
}
