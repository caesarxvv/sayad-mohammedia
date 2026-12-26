export interface GridCell {
  cell_id: string;
  i: number;
  j: number;
  south: number;
  west: number;
  north: number;
  east: number;
  centerLat: number;
  centerLon: number;
  /** [min_lon, min_lat, max_lon, max_lat] */
  bbox: [number, number, number, number];
}

export const CELL_GRID: {
  latStep: number;
  lonStep: number;
  anchorLat: number;
  anchorLon: number;
};

export function formatCellId(south: number, west: number): string;
export function getCellFromLatLon(lat: number, lon: number): GridCell;
export function getCellIdFromLatLon(lat: number, lon: number): string;
export function cellRing(cell: GridCell): [number, number][];
