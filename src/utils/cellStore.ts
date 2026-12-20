import type { CellMeta, ConfidenceTier, GeoJsonCollection, LoadedCell } from '../types';

// IndexedDB cache and static fetcher for pre-baked 10 km seabed relief cells.
// Artifacts live at /cells/{cell_id}/ and are produced by scripts/generate_10km_cell.py.

export const CELL_BUDGET_BYTES = 450 * 1024;
export const CELL_RELIEF_MAX_BYTES = 250 * 1024;
export const CELL_CONTOURS_MAX_BYTES = 150 * 1024;

const DB_NAME = 'sayad-cells';
const DB_VERSION = 1;
const STORE = 'cells';
const TIERS: ConfidenceTier[] = ['VERIFIED_CURATED', 'SDB_OPTICAL_10M', 'WAVE_INVERSION_10_40M', 'LOW_CONFIDENCE_SURF'];

export class CellUnavailableError extends Error {
  code: 'missing' | 'budget' | 'bad_meta' | 'network';
  constructor(code: CellUnavailableError['code'], message: string) {
    super(message);
    this.name = 'CellUnavailableError';
    this.code = code;
  }
}

type StoredCell = {
  cell_id: string;
  meta: CellMeta;
  imageBlob: Blob;
  contours: GeoJsonCollection;
  structures: GeoJsonCollection;
  cachedAt: number;
};

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'cell_id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

async function idbGet(cellId: string): Promise<StoredCell | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(cellId);
      req.onsuccess = () => resolve((req.result as StoredCell | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(record: StoredCell): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteCachedCell(cellId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(cellId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function cellBaseUrl(cellId: string): string {
  const base = (import.meta as any).env?.BASE_URL || '/';
  const clean = base.endsWith('/') ? base.slice(0, -1) : base;
  return `${clean}/cells/${encodeURIComponent(cellId)}`;
}

function validateMeta(raw: any, cellId: string): CellMeta {
  if (!raw || raw.cell_id !== cellId) throw new CellUnavailableError('bad_meta', 'Cell metadata has a wrong or missing cell_id.');
  if (!Array.isArray(raw.bbox) || raw.bbox.length !== 4 || !raw.bbox.every((n: unknown) => typeof n === 'number' && Number.isFinite(n))) {
    throw new CellUnavailableError('bad_meta', 'Cell metadata has an invalid bbox.');
  }
  if (!TIERS.includes(raw.confidence_tier)) throw new CellUnavailableError('bad_meta', 'Cell metadata has an unknown confidence tier.');
  if (typeof raw.source_method !== 'string' || !raw.source_method) throw new CellUnavailableError('bad_meta', 'Cell metadata has no source method.');
  if (typeof raw.generated_at !== 'string' || !raw.generated_at) throw new CellUnavailableError('bad_meta', 'Cell metadata has no generation date.');
  if (typeof raw.tidal_datum_note !== 'string') throw new CellUnavailableError('bad_meta', 'Cell metadata has no tidal datum note.');
  return raw as CellMeta;
}

function makeLoaded(record: StoredCell, cached: boolean): LoadedCell {
  const imageUrl = URL.createObjectURL(record.imageBlob);
  return {
    meta: record.meta,
    imageUrl,
    contours: record.contours,
    structures: record.structures,
    cached,
    revoke: () => URL.revokeObjectURL(imageUrl),
  };
}

async function fetchJson(url: string, signal?: AbortSignal): Promise<any> {
  let res: Response;
  try {
    res = await fetch(url, { signal, cache: 'no-cache' });
  } catch (err) {
    if ((err as any)?.name === 'AbortError') throw err;
    throw new CellUnavailableError('network', 'Network error while loading the cell.');
  }
  if (!res.ok) throw new CellUnavailableError('missing', `No pre-baked cell at ${url} (HTTP ${res.status}).`);
  try {
    return await res.json();
  } catch {
    throw new CellUnavailableError('bad_meta', 'Cell file is not valid JSON.');
  }
}

/**
 * Load a cell from IndexedDB, or fetch and cache it from /cells/{cell_id}/.
 * Enforces the mobile bandwidth budget before the cell is accepted.
 */
export async function loadCell(cellId: string, signal?: AbortSignal): Promise<LoadedCell> {
  const hit = await idbGet(cellId);
  if (hit && hit.imageBlob instanceof Blob && hit.meta && hit.contours) return makeLoaded(hit, true);

  const base = cellBaseUrl(cellId);
  const meta = validateMeta(await fetchJson(`${base}/cell_meta.json`, signal), cellId);

  let imageRes: Response;
  try {
    imageRes = await fetch(`${base}/cell_relief.webp`, { signal });
  } catch (err) {
    if ((err as any)?.name === 'AbortError') throw err;
    throw new CellUnavailableError('network', 'Network error while loading the relief image.');
  }
  if (!imageRes.ok) throw new CellUnavailableError('missing', `Missing cell_relief.webp (HTTP ${imageRes.status}).`);
  const imageBlob = await imageRes.blob();
  if (imageBlob.size > CELL_RELIEF_MAX_BYTES) {
    throw new CellUnavailableError('budget', `Relief image is too large (${Math.round(imageBlob.size / 1024)} KB > 250 KB).`);
  }

  const [contoursRaw, structuresRaw] = await Promise.all([
    fetchJson(`${base}/cell_contours.geojson`, signal).catch((err) => {
      if ((err as any)?.code === 'missing') return { type: 'FeatureCollection', features: [] };
      throw err;
    }),
    fetchJson(`${base}/structures.geojson`, signal).catch((err) => {
      if ((err as any)?.code === 'missing') return { type: 'FeatureCollection', features: [] };
      throw err;
    }),
  ]);
  const contours = contoursRaw as GeoJsonCollection;
  if (!contours || contours.type !== 'FeatureCollection' || !Array.isArray(contours.features)) {
    throw new CellUnavailableError('bad_meta', 'Contour file is not a GeoJSON FeatureCollection.');
  }
  const contoursBytes = new TextEncoder().encode(JSON.stringify(contours)).length;
  if (contoursBytes > CELL_CONTOURS_MAX_BYTES) {
    throw new CellUnavailableError('budget', `Contours are too large (${Math.round(contoursBytes / 1024)} KB > 150 KB).`);
  }
  if (imageBlob.size + contoursBytes > CELL_BUDGET_BYTES) {
    throw new CellUnavailableError('budget', 'Cell exceeds the 450 KB mobile budget.');
  }
  const structures: GeoJsonCollection =
    structuresRaw && structuresRaw.type === 'FeatureCollection' && Array.isArray(structuresRaw.features)
      ? (structuresRaw as GeoJsonCollection)
      : { type: 'FeatureCollection', features: [] };

  const record: StoredCell = { cell_id: cellId, meta, imageBlob, contours, structures, cachedAt: Date.now() };
  await idbPut(record);
  return makeLoaded(record, false);
}

/** Human label for a confidence tier (kept here so UI and docs use the same words). */
export function tierLabel(tier: ConfidenceTier): string {
  switch (tier) {
    case 'VERIFIED_CURATED':
      return 'Verified curated';
    case 'SDB_OPTICAL_10M':
      return 'Satellite depth · 10 m';
    case 'WAVE_INVERSION_10_40M':
      return 'Wave inversion · 10–40 m';
    case 'LOW_CONFIDENCE_SURF':
      return 'Low confidence surf';
    default:
      return tier;
  }
}
