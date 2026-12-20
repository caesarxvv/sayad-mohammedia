import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import type { Map as MlMap, Marker as MlMarker, StyleSpecification } from 'maplibre-gl';
import { MOHAMMEDIA_BOUNDS, MOHAMMEDIA_CENTER } from '../data/mohammediaSpots';
import { DEPTH_SHALLOW_MAX, DEPTH_MEDIUM_MAX } from '../utils/depth';
import { getCellFromLatLon, cellRing } from '../utils/cellGrid';
import type { GridCell } from '../utils/cellGrid';
import { loadCell, CellUnavailableError, tierLabel } from '../utils/cellStore';
import { FlowParticleLayer } from '../particles/FlowParticleLayer';
import type { CellMeta, FlowGrid, FlowLayerMode, LoadedCell, MarkerDatum, StructurePin, StructureType } from '../types';
import { MinusIcon, PinIcon, PlusIcon, ResetIcon } from './Icons';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

export type MapHandle = {
  flyTo: (lat: number, lon: number, zoom?: number) => void;
  resetView: () => void;
};

type Props = {
  markers: MarkerDatum[];
  markersKey: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onPickPoint: (lat: number, lon: number) => void;
  windGrid: FlowGrid | null;
  swellGrid: FlowGrid | null;
  layerMode: FlowLayerMode;
  onLayerMode?: (mode: FlowLayerMode) => void;
  hourOffset: number;
  hudTop: number;
  t: TFunc;
};

const ESRI_IMAGERY = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_LABELS = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

type ReliefState = 'RELIEF_OFF' | 'BOX_SELECTING' | 'CELL_LOADING' | 'CELL_ACTIVE' | 'CELL_UNAVAILABLE';
const STRUCTURE_PINS_KEY = 'sayad.structurePins.v1';
const STRUCTURE_TYPES: StructureType[] = ['ROCK_LEDGE', 'DROP_OFF', 'SAND_CHANNEL', 'SNAG', 'BREAKWATER'];
const RELIEF_LAYERS = ['relief-raster-layer', 'relief-contours-line', 'relief-contours-label', 'relief-structures-fill', 'relief-structures-line', 'relief-structures-point'];

function loadStructurePins(): StructurePin[] {
  try {
    const raw = localStorage.getItem(STRUCTURE_PINS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : parsed?.features;
    if (!Array.isArray(list)) return [];
    return list.map((p: any): StructurePin => {
      const c = p.properties || p;
      const coords = p.geometry?.coordinates || [c.lon, c.lat];
      return { id: String(c.id || `pin-${Math.random()}`), type: c.type, lat: Number(coords[1]), lon: Number(coords[0]), cell_id: c.cell_id || getCellFromLatLon(Number(coords[1]), Number(coords[0])).cell_id, depth_m: c.depth_m ?? null, note: c.note || '', created_at: c.created_at || new Date().toISOString() };
    }).filter((p: StructurePin) => STRUCTURE_TYPES.includes(p.type) && Number.isFinite(p.lat) && Number.isFinite(p.lon));
  } catch {
    return [];
  }
}

function saveStructurePins(pins: StructurePin[]): void {
  try {
    localStorage.setItem(STRUCTURE_PINS_KEY, JSON.stringify({
      type: 'FeatureCollection',
      features: pins.map((p) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
        properties: { ...p },
      })),
    }));
  } catch { /* storage can be full or blocked */ }
}

const MICRO_CACHE_KEY = 'sayad.osm.microspots.v1';
const MICRO_BACKOFF_KEY = 'sayad.osm.microspots.backoff.v1';
const MICRO_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MICRO_BACKOFF_MS = 6 * 60 * 60 * 1000;

type MicroSpot = { id: string; lat: number; lon: number; name: string; type: string };

function loadMicroCache(): { savedAt: number; spots: MicroSpot[] } | null {
  try {
    const raw = localStorage.getItem(MICRO_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: number; spots?: MicroSpot[] };
    if (!Array.isArray(parsed.spots)) return null;
    return { savedAt: Number(parsed.savedAt) || 0, spots: parsed.spots };
  } catch {
    return null;
  }
}

function saveMicroCache(spots: MicroSpot[]): void {
  try {
    localStorage.setItem(MICRO_CACHE_KEY, JSON.stringify({ savedAt: Date.now(), spots }));
  } catch {
    /* ignore storage errors */
  }
}

const MAP_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    satellite: {
      type: 'raster',
      tiles: [ESRI_IMAGERY],
      tileSize: 256,
      maxzoom: 19,
      attribution: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics',
    },
    coastalLabels: {
      type: 'raster',
      tiles: [ESRI_LABELS],
      tileSize: 256,
      maxzoom: 19,
    },
    seamark: {
      type: 'raster',
      tiles: ['https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 18,
    },
    depth: {
      type: 'raster',
      tiles: ['https://wms.gebco.net/mapserv?request=GetMap&service=WMS&version=1.3.0&layers=GEBCO_LATEST_2&styles=&crs=EPSG:3857&bbox={bbox-epsg-3857}&width=256&height=256&format=image/png&transparent=true'],
      tileSize: 256,
      maxzoom: 14,
    },
    emodnet: {
      type: 'raster',
      tiles: ['https://ows.emodnet-bathymetry.eu/wms?service=WMS&request=GetMap&version=1.3.0&layers=emodnet:mean&styles=&crs=EPSG:3857&bbox={bbox-epsg-3857}&width=256&height=256&format=image/png&transparent=true'],
      tileSize: 256,
      maxzoom: 16,
    },
    seascapeDem: {
      type: 'raster-dem',
      url: 'https://tiles.openwaters.io/seascape/raster.json',
      tileSize: 256,
      encoding: 'terrarium',
      maxzoom: 18,
    },
    seascapeVector: {
      type: 'vector',
      url: 'https://tiles.openwaters.io/seascape/vector.json',
    },
    'draw-box': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    'bathy-grid': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    'relief-box': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    'crowd-pins': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
  },
  layers: [
    { id: 'ocean-bg', type: 'background', paint: { 'background-color': '#dfe5f0' } },
    {
      id: 'satellite',
      type: 'raster',
      source: 'satellite',
      paint: { 'raster-opacity': 1, 'raster-brightness-max': 0.9, 'raster-saturation': -0.08, 'raster-contrast': 0.06 },
    },
    {
      id: 'coastal-labels',
      type: 'raster',
      source: 'coastalLabels',
      paint: { 'raster-opacity': 0.52, 'raster-brightness-max': 0.95 },
    },
    {
      id: 'seamark',
      type: 'raster',
      source: 'seamark',
      paint: { 'raster-opacity': 0.85 },
    },
    {
      id: 'depth',
      type: 'raster',
      source: 'depth',
      paint: { 'raster-opacity': 0 },
    },
    {
      id: 'emodnet-depth',
      type: 'raster',
      source: 'emodnet',
      paint: { 'raster-opacity': 0 },
    },
    {
      id: 'seascape-shading',
      type: 'color-relief',
      source: 'seascapeDem',
      paint: {
        'color-relief-color': [
          'interpolate', ['linear'], ['elevation'],
          -10000, '#e9f7ff', -50, '#e9f7ff', -49.9, '#c9e9fd', -20, '#c9e9fd',
          -19.9, '#a5d9fb', -10, '#a5d9fb', -9.9, '#7fc7f8', -5, '#7fc7f8',
          -4.9, '#5db5f0', -2, 'rgb(93,181,240)', -1.99, '#1f86cb',
          -0.00390625, '#1f86cb', 0, '#1f86cb', 0.00390625, '#58af9c', 1, '#58af9c',
          1.99609375, '#58af9c', 2, 'rgba(247,240,221,0.66)',
        ],
        'color-relief-opacity': 0,
      },
      layout: { visibility: 'none' },
    },
    {
      id: 'seascape-contours',
      type: 'line',
      source: 'seascapeVector',
      'source-layer': 'contours',
      filter: ['!=', ['get', 'sys'], 'ft'],
      minzoom: 4,
      paint: {
        'line-color': [
          'case', ['==', ['get', 'depth_abs_m'], 10], '#4C5B63', '#768c97',
        ],
        'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.5, 11, 1.2],
        'line-opacity': 0,
      },
      layout: { visibility: 'none' },
    },
    {
      id: 'seascape-contour-labels',
      type: 'symbol',
      source: 'seascapeVector',
      'source-layer': 'contours',
      filter: ['!=', ['get', 'sys'], 'ft'],
      minzoom: 9,
      layout: {
        visibility: 'none',
        'text-field': ['concat', ['to-string', ['round', ['get', 'depth_m']]], ' m'],
        'text-size': 10,
        'symbol-placement': 'line',
        'text-rotation-alignment': 'map',
      },
      paint: {
        'text-color': '#2c3e50',
        'text-halo-color': '#ffffff',
        'text-halo-width': 1.2,
        'text-opacity': 0,
      },
    },
    {
      id: 'bathy-grid-fill',
      type: 'fill',
      source: 'bathy-grid',
      paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.55, 'fill-outline-color': 'rgba(0,0,0,0.15)' },
    },
    {
      id: 'bathy-grid-labels',
      type: 'symbol',
      source: 'bathy-grid',
      layout: {
        'text-field': ['concat', ['to-string', ['round', ['get', 'depth']]], ' m'],
        'text-size': 9,
        'text-allow-overlap': false,
        'text-ignore-placement': false,
      },
      paint: { 'text-color': '#0f172a', 'text-halo-color': '#ffffff', 'text-halo-width': 1.2, 'text-opacity': 0.9 },
    },
    {
      id: 'relief-box-fill',
      type: 'fill',
      source: 'relief-box',
      paint: { 'fill-color': 'rgba(45,212,191,0.10)', 'fill-outline-color': 'rgba(13,148,136,0.9)' },
    },
    {
      id: 'relief-box-line',
      type: 'line',
      source: 'relief-box',
      paint: { 'line-color': '#0d9488', 'line-width': 2.5, 'line-dasharray': [1.5, 1.5] },
    },
    {
      id: 'draw-box-fill',
      type: 'fill',
      source: 'draw-box',
      paint: { 'fill-color': 'rgba(59,130,246,0.12)', 'fill-outline-color': 'rgba(59,130,246,0.9)' },
    },
    {
      id: 'draw-box-line',
      type: 'line',
      source: 'draw-box',
      paint: { 'line-color': '#2563eb', 'line-width': 2, 'line-dasharray': [2, 2] },
    },
    {
      id: 'crowd-pins-circle',
      type: 'circle',
      source: 'crowd-pins',
      layout: { visibility: 'none' },
      paint: {
        'circle-radius': 7,
        'circle-color': ['match', ['get', 'type'], 'SNAG', '#f97316', 'DROP_OFF', '#7c3aed', 'ROCK_LEDGE', '#dc2626', 'SAND_CHANNEL', '#0ea5e9', '#0f766e'],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 2,
      },
    },
    {
      id: 'crowd-pins-label',
      type: 'symbol',
      source: 'crowd-pins',
      layout: { visibility: 'none', 'text-field': ['get', 'type'], 'text-size': 10, 'text-offset': [0, 1.2], 'text-anchor': 'top' },
      paint: { 'text-color': '#0f172a', 'text-halo-color': '#ffffff', 'text-halo-width': 1.4 },
    },
  ],
};

function isMobileView(): boolean {
  return typeof window !== 'undefined' && window.innerWidth <= 900;
}

function coastBounds(): [[number, number], [number, number]] {
  return [
    [MOHAMMEDIA_BOUNDS.west, MOHAMMEDIA_BOUNDS.south],
    [MOHAMMEDIA_BOUNDS.east, MOHAMMEDIA_BOUNDS.north],
  ];
}

/** MapLibre satellite map with animated wind/swell particles, score pins and click-to-drop custom pins. */
const MapView = forwardRef<MapHandle, Props>(function MapView(
  { markers, markersKey, selectedId, onSelect, onPickPoint, windGrid, swellGrid, layerMode, onLayerMode, hourOffset, hudTop, t },
  ref,
) {
  const holder = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [mapError, setMapError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [microSpots, setMicroSpots] = useState<MicroSpot[]>(() => loadMicroCache()?.spots ?? []);
  const [showMicro, setShowMicro] = useState(false);
  const [drawMode, setDrawMode] = useState(false);
  const drawModeRef = useRef(false);

  // Seabed Relief state machine: RELIEF_OFF -> BOX_SELECTING -> CELL_LOADING -> CELL_ACTIVE | CELL_UNAVAILABLE.
  const [reliefState, setReliefState] = useState<ReliefState>('RELIEF_OFF');
  const [reliefCell, setReliefCell] = useState<GridCell | null>(null);
  const [reliefMeta, setReliefMeta] = useState<CellMeta | null>(null);
  const [reliefError, setReliefError] = useState<string>('');
  const [reliefCached, setReliefCached] = useState(false);
  const [showContours, setShowContours] = useState(true);
  const [showStructures, setShowStructures] = useState(true);
  const [crowdPins, setCrowdPins] = useState<StructurePin[]>(() => loadStructurePins());
  const [pinFormOpen, setPinFormOpen] = useState(false);
  const [pinForm, setPinForm] = useState({ type: 'ROCK_LEDGE' as StructureType, lat: '', lon: '', depth: '', note: '' });
  const [pinMessage, setPinMessage] = useState('');
  const reliefStateRef = useRef<ReliefState>('RELIEF_OFF');
  const reliefCellRef = useRef<GridCell | null>(null);
  const reliefLoadedRef = useRef<LoadedCell | null>(null);
  const reliefAbortRef = useRef<AbortController | null>(null);
  const reliefSnapRef = useRef<(cell: GridCell) => void>(() => {});
  const reliefLayerModeRef = useRef(onLayerMode);
  reliefLayerModeRef.current = onLayerMode;

  const selectRef = useRef(onSelect);
  const pickRef = useRef(onPickPoint);
  const gridRef = useRef<FlowGrid | null>(null);
  const layerRef = useRef<FlowLayerMode>(layerMode);
  const hourRef = useRef(hourOffset);
  const hudTopRef = useRef(hudTop);
  const markersRef = useRef(markers);
  const microMarkersRef = useRef<MlMarker[]>([]);
  const selectedRef = useRef(selectedId);

  selectRef.current = onSelect;
  pickRef.current = onPickPoint;
  hudTopRef.current = hudTop;
  markersRef.current = markers;
  selectedRef.current = selectedId;
  layerRef.current = layerMode;
  hourRef.current = hourOffset;
  drawModeRef.current = drawMode;
  gridRef.current = layerMode === 'swell' ? swellGrid : layerMode === 'wind' ? windGrid : null;
  reliefStateRef.current = reliefState;

  const updateReliefBox = (cell: GridCell | null) => {
    const src = mapRef.current?.getSource('relief-box') as any;
    if (!src) return;
    src.setData(cell
      ? { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [cellRing(cell)] }, properties: { cell_id: cell.cell_id } }] }
      : { type: 'FeatureCollection', features: [] });
  };
  reliefSnapRef.current = (cell: GridCell) => {
    reliefCellRef.current = cell;
    setReliefCell(cell);
    updateReliefBox(cell);
  };

  const cleanupReliefLayers = () => {
    const map = mapRef.current;
    if (!map) return;
    for (const id of RELIEF_LAYERS) {
      try { if (map.getLayer(id)) map.removeLayer(id); } catch { /* style may be reloading */ }
    }
    for (const id of ['relief-raster', 'relief-contours', 'relief-structures']) {
      try { if (map.getSource(id)) map.removeSource(id); } catch { /* ignore */ }
    }
  };

  const applyReliefLayers = (loaded: LoadedCell, cell: GridCell) => {
    const map = mapRef.current;
    if (!map) return;
    cleanupReliefLayers();
    const before = map.getLayer('draw-box-fill') ? 'draw-box-fill' : undefined;
    const add = (layer: any) => { if (before) map.addLayer(layer, before); else map.addLayer(layer); };
    map.addSource('relief-raster', {
      type: 'image',
      url: loaded.imageUrl,
      coordinates: [[cell.west, cell.north], [cell.east, cell.north], [cell.east, cell.south], [cell.west, cell.south]],
    });
    add({ id: 'relief-raster-layer', type: 'raster', source: 'relief-raster', paint: { 'raster-opacity': 0.9, 'raster-fade-duration': 200 } });

    map.addSource('relief-contours', { type: 'geojson', data: loaded.contours as any });
    add({
      id: 'relief-contours-line',
      type: 'line',
      source: 'relief-contours',
      layout: { visibility: showContours ? 'visible' : 'none' },
      paint: {
        'line-color': ['interpolate', ['linear'], ['coalesce', ['get', 'depth_m'], 1], 0.5, '#fff7d6', 2, '#9fe7ff', 5, '#3b82f6', 12, '#0b2a5b'],
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 14, 1.7],
        'line-opacity': 0.85,
      },
    });
    add({
      id: 'relief-contours-label',
      type: 'symbol',
      source: 'relief-contours',
      minzoom: 11,
      layout: {
        visibility: showContours ? 'visible' : 'none',
        'text-field': ['concat', ['to-string', ['get', 'depth_m']], ' m'],
        'text-size': 10,
        'symbol-placement': 'line',
        'text-rotation-alignment': 'map',
      },
      paint: { 'text-color': '#0f172a', 'text-halo-color': '#ffffff', 'text-halo-width': 1.4 },
    });

    map.addSource('relief-structures', { type: 'geojson', data: loaded.structures as any });
    const typeColor = ['match', ['get', 'type'], 'ROCK_LEDGE', '#dc2626', 'DROP_OFF', '#7c3aed', 'SAND_CHANNEL', '#0ea5e9', 'SNAG', '#f97316', 'BREAKWATER', '#0f766e', '#475569'];
    add({
      id: 'relief-structures-fill',
      type: 'fill',
      source: 'relief-structures',
      filter: ['match', ['geometry-type'], ['Polygon', 'MultiPolygon'], true, false],
      layout: { visibility: showStructures ? 'visible' : 'none' },
      paint: { 'fill-color': typeColor as any, 'fill-opacity': 0.32, 'fill-outline-color': typeColor as any },
    });
    add({
      id: 'relief-structures-line',
      type: 'line',
      source: 'relief-structures',
      filter: ['match', ['geometry-type'], ['Polygon', 'MultiPolygon', 'LineString', 'MultiLineString'], true, false],
      layout: { visibility: showStructures ? 'visible' : 'none' },
      paint: { 'line-color': typeColor as any, 'line-width': 2, 'line-opacity': 0.95, 'line-dasharray': [2, 1] },
    });
    add({
      id: 'relief-structures-point',
      type: 'circle',
      source: 'relief-structures',
      filter: ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false],
      layout: { visibility: showStructures ? 'visible' : 'none' },
      paint: { 'circle-radius': 6, 'circle-color': typeColor as any, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 },
    });
  };

  const closeRelief = () => {
    reliefAbortRef.current?.abort();
    reliefAbortRef.current = null;
    cleanupReliefLayers();
    reliefLoadedRef.current?.revoke();
    reliefLoadedRef.current = null;
    reliefCellRef.current = null;
    updateReliefBox(null);
    setReliefCell(null);
    setReliefMeta(null);
    setReliefError('');
    setReliefCached(false);
    setPinFormOpen(false);
    setPinMessage('');
    reliefStateRef.current = 'RELIEF_OFF';
    setReliefState('RELIEF_OFF');
  };

  const startReliefSelect = () => {
    const map = mapRef.current;
    if (!map) return;
    const center = map.getCenter();
    const cell = getCellFromLatLon(center.lat, center.lng);
    reliefLayerModeRef.current?.('off');
    setReliefError('');
    setReliefMeta(null);
    setReliefCached(false);
    reliefSnapRef.current(cell);
    reliefStateRef.current = 'BOX_SELECTING';
    setReliefState('BOX_SELECTING');
  };

  const loadReliefCell = async (cell: GridCell) => {
    reliefAbortRef.current?.abort();
    const ctrl = new AbortController();
    reliefAbortRef.current = ctrl;
    reliefCellRef.current = cell;
    setReliefCell(cell);
    setReliefError('');
    reliefStateRef.current = 'CELL_LOADING';
    setReliefState('CELL_LOADING');
    try {
      const loaded = await loadCell(cell.cell_id, ctrl.signal);
      if (ctrl.signal.aborted) { loaded.revoke(); return; }
      const map = mapRef.current;
      if (map && !map.isStyleLoaded()) {
        for (let i = 0; i < 100 && !map.isStyleLoaded(); i++) {
          await new Promise((res) => setTimeout(res, 50));
        }
      }
      if (ctrl.signal.aborted) { loaded.revoke(); return; }
      cleanupReliefLayers();
      reliefLoadedRef.current?.revoke();
      reliefLoadedRef.current = loaded;
      setReliefMeta(loaded.meta);
      setReliefCached(loaded.cached);
      applyReliefLayers(loaded, cell);
      reliefStateRef.current = 'CELL_ACTIVE';
      setReliefState('CELL_ACTIVE');
    } catch (err) {
      if ((err as any)?.name === 'AbortError') return;
      const message = err instanceof CellUnavailableError ? err.message : err instanceof Error ? err.message : 'Could not load this cell.';
      setReliefError(message);
      reliefStateRef.current = 'CELL_UNAVAILABLE';
      setReliefState('CELL_UNAVAILABLE');
    }
  };

  const openPinForm = () => {
    const map = mapRef.current;
    const cell = reliefCellRef.current;
    const lat = cell ? cell.centerLat : map?.getCenter().lat ?? 0;
    const lon = cell ? cell.centerLon : map?.getCenter().lng ?? 0;
    setPinForm({ type: 'ROCK_LEDGE', lat: lat.toFixed(6), lon: lon.toFixed(6), depth: '', note: '' });
    setPinMessage('');
    setPinFormOpen(true);
  };

  const submitStructurePin = () => {
    const lat = Number(pinForm.lat);
    const lon = Number(pinForm.lon);
    const depth = pinForm.depth.trim() === '' ? null : Number(pinForm.depth);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180 || !STRUCTURE_TYPES.includes(pinForm.type)) {
      setPinMessage(t('relief.pinError'));
      return;
    }
    const pin: StructurePin = {
      id: `pin-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type: pinForm.type,
      lat,
      lon,
      cell_id: getCellFromLatLon(lat, lon).cell_id,
      depth_m: depth != null && Number.isFinite(depth) && depth >= 0 ? depth : null,
      note: pinForm.note.trim().slice(0, 180),
      created_at: new Date().toISOString(),
    };
    const next = [...crowdPins, pin];
    setCrowdPins(next);
    saveStructurePins(next);
    setPinMessage(t('relief.pinSaved'));
  };

  const cameraPadding = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (isMobileView()) {
      return { top: Math.min(170, Math.max(92, hudTopRef.current + 10)), bottom: Math.round(h * 0.46), left: 14, right: 16 };
    }
    const left = w <= 1180 ? 372 : 418;
    const right = 28;
    return { top: Math.max(96, hudTopRef.current + 20), bottom: 150, left, right };
  };

  useImperativeHandle(ref, () => ({
    flyTo(lat: number, lon: number, zoom?: number) {
      const map = mapRef.current;
      if (!map) return;
      const targetZoom = zoom != null && Number.isFinite(zoom) ? zoom : Math.max(map.getZoom(), 12.2);
      map.flyTo({
        center: [lon, lat],
        zoom: Math.max(10.8, Math.min(15.2, targetZoom)),
        padding: cameraPadding(),
        duration: 1250,
        essential: true,
      });
    },
    resetView() {
      const map = mapRef.current;
      if (!map) return;
      map.fitBounds(coastBounds(), { padding: cameraPadding(), duration: 900 });
    },
  }));

  // Create the map and the particle layer once.
  useEffect(() => {
    if (!holder.current) return;
    let map: MlMap;
    try {
      map = new maplibregl.Map({
        container: holder.current,
        style: MAP_STYLE,
        center: [MOHAMMEDIA_CENTER.lon, MOHAMMEDIA_CENTER.lat],
        zoom: 10.8,
        minZoom: 9.0,
        maxZoom: 15.5,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        renderWorldCopies: false,
        maxBounds: [
          [-7.80, 33.45],
          [-6.60, 34.15],
        ],
      });
    } catch {
      setMapError(true);
      return;
    }
    mapRef.current = map;

    const canvas = document.createElement('canvas');
    canvas.className = 'flow-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    map.getCanvasContainer().appendChild(canvas);
    const particles = new FlowParticleLayer(map, canvas, {
      getGrid: () => gridRef.current,
      getMode: () => layerRef.current,
      getHour: () => hourRef.current,
    });
    particles.start();

    map.on('load', () => {
      if (!map.getSource('fishing-heat')) {
        map.addSource('fishing-heat', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
      }
      if (!map.getLayer('fishing-heat')) {
        map.addLayer({
          id: 'fishing-heat',
          type: 'heatmap',
          source: 'fishing-heat',
          maxzoom: 16,
          paint: {
            'heatmap-weight': ['interpolate', ['linear'], ['get', 'score'], 0, 0, 100, 1],
            'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 15, 1.4],
            'heatmap-color': [
              'interpolate',
              ['linear'],
              ['heatmap-density'],
              0,
              'rgba(0,0,0,0)',
              0.2,
              'rgba(34,197,94,0.4)',
              0.4,
              'rgba(234,179,8,0.6)',
              0.6,
              'rgba(249,115,22,0.7)',
              0.85,
              'rgba(239,68,68,0.85)',
            ],
            'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 10, 18, 15, 42],
            'heatmap-opacity': 0.55,
          },
        });
      }
      setLoaded(true);
    });
    map.on('error', (ev) => {
      // Tile or style errors are non-fatal: keep the base map and the HUD alive.
      if (import.meta.env.DEV && ev?.error) console.warn('MapLibre:', ev.error.message || ev.error);
    });
    map.on('click', (ev) => {
      if (drawModeRef.current) return;
      if (reliefStateRef.current === 'BOX_SELECTING') {
        // Tap the coast to move the 10 km frame. The frame snaps to the cell that holds the tap.
        reliefSnapRef.current(getCellFromLatLon(ev.lngLat.lat, ev.lngLat.lng));
        return;
      }
      pickRef.current(ev.lngLat.lat, ev.lngLat.lng);
    });
    map.on('moveend', () => {
      if (reliefStateRef.current !== 'BOX_SELECTING') return;
      const center = map.getCenter();
      reliefSnapRef.current(getCellFromLatLon(center.lat, center.lng));
    });

    map.fitBounds(coastBounds(), { padding: cameraPadding(), duration: 0 });

    return () => {
      particles.destroy();
      map.remove();
      mapRef.current = null;
      setLoaded(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Spot score markers, rebuilt when scores, selection or labels change.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const created: MlMarker[] = [];
    for (const m of markersRef.current) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `spot-marker tier-${m.tier}${m.selected ? ' selected' : ''}${m.custom ? ' custom' : ''}${m.safetyLevel === 'DANGEROUS' ? ' danger' : ''} depth-${m.depthBand ?? 'unknown'}`;
      el.title = `${m.label} · ${m.score}/100 · ${m.safetyLevel}`;
      el.setAttribute('aria-label', `${m.label}: ${m.score} out of 100, ${m.safetyLevel}`);

      const label = document.createElement('span');
      label.className = 'marker-label';
      label.textContent = m.label;

      const pin = document.createElement('span');
      pin.className = 'marker-pin';
      if (m.custom) {
        const dot = document.createElement('span');
        dot.className = 'marker-star';
        dot.textContent = '★';
        pin.appendChild(dot);
      }
      const score = document.createElement('span');
      score.className = 'marker-score';
      score.textContent = String(m.score);
      pin.appendChild(score);

      el.appendChild(label);
      el.appendChild(pin);
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        selectRef.current(m.id);
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([m.lon, m.lat]).addTo(map);
      created.push(marker);
    }
    return () => {
      for (const marker of created) marker.remove();
    };
  }, [markersKey]);

  // Fetch small coastal features (piers, breakwaters, reefs, rocks) from OpenStreetMap.
  // Use a cached copy when possible, and keep the last good result if the request fails.
  useEffect(() => {
    if (!loaded) return;
    const cached = loadMicroCache();
    if (cached?.spots.length) setMicroSpots(cached.spots);
    const now = Date.now();
    if (cached && now - cached.savedAt < MICRO_CACHE_TTL_MS) return;
    try {
      const lastFail = Number(localStorage.getItem(MICRO_BACKOFF_KEY) || 0);
      if (lastFail && now - lastFail < MICRO_BACKOFF_MS) return;
    } catch {
      /* ignore storage errors */
    }

    const { south, west, north, east } = MOHAMMEDIA_BOUNDS;
    const q = `[out:json][timeout:25];(node["man_made"~"pier|breakwater|groyne|jetty"](${south},${west},${north},${east});way["man_made"~"pier|breakwater|groyne|jetty"](${south},${west},${north},${east});node["natural"="reef"](${south},${west},${north},${east});node["natural"="rock"](${south},${west},${north},${east}););out center;`;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);
    let cancelled = false;
    fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'data=' + encodeURIComponent(q),
      signal: controller.signal,
    })
      .then((r) => {
        if (!r.ok) throw new Error(`Overpass ${r.status}`);
        return r.json();
      })
      .then((json) => {
        const out = (json.elements || [])
          .map((el: any) => {
            const lat = el.lat ?? el.center?.lat;
            const lon = el.lon ?? el.center?.lon;
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
            const type = el.tags?.man_made || el.tags?.natural || 'feature';
            const name = el.tags?.name || type;
            return { id: `osm-${el.type}-${el.id}`, lat, lon, name, type };
          })
          .filter(Boolean) as MicroSpot[];
        if (cancelled) return;
        setMicroSpots(out);
        saveMicroCache(out);
      })
      .catch(() => {
        if (cancelled) return;
        try {
          localStorage.setItem(MICRO_BACKOFF_KEY, String(Date.now()));
        } catch {
          /* ignore storage errors */
        }
      })
      .finally(() => window.clearTimeout(timer));
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loaded]);

  // Render micro-spot markers when toggled on.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const m of microMarkersRef.current) m.remove();
    microMarkersRef.current = [];
    if (!showMicro) return;
    const created: MlMarker[] = [];
    for (const m of microSpots) {
      const el = document.createElement('div');
      el.className = 'micro-spot';
      el.title = `${m.name} (${m.type})`;
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([m.lon, m.lat]).addTo(map);
      created.push(marker);
    }
    microMarkersRef.current = created;
    return () => {
      for (const m of created) m.remove();
    };
  }, [showMicro, microSpots]);

  // Draw-rectangle tool: sample GEBCO depths in a grid inside the box.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !drawMode) return;
    map.dragPan.disable();
    map.getCanvas().style.cursor = 'crosshair';
    const updateBox = (nw: { lng: number; lat: number }, se: { lng: number; lat: number }) => {
      const w = Math.min(nw.lng, se.lng);
      const e2 = Math.max(nw.lng, se.lng);
      const s = Math.min(nw.lat, se.lat);
      const n = Math.max(nw.lat, se.lat);
      const src = map.getSource('draw-box') as any;
      if (!src) return;
      src.setData({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[w, s], [e2, s], [e2, n], [w, n], [w, s]]] }, properties: {} }] });
      return { w, s, e: e2, n };
    };
    let start: { lng: number; lat: number } | null = null;
    let moved = false;
    const onDown = (e: any) => {
      start = { lng: e.lngLat.lng, lat: e.lngLat.lat };
      moved = false;
    };
    const onMove = (e: any) => {
      if (!start) return;
      moved = true;
      updateBox(start, { lng: e.lngLat.lng, lat: e.lngLat.lat });
    };
    const onUp = async (e: any) => {
      if (!start) return;
      const end = { lng: e.lngLat.lng, lat: e.lngLat.lat };
      const box = updateBox(start, end);
      start = null;
      if (!moved || !box) return;
      const { w, s, e: e2, n } = box;
      // area km2 (approx)
      const R = 6371;
      const dLon = (e2 - w) * Math.PI / 180;
      const area = Math.abs(R * R * dLon * (Math.sin(n * Math.PI / 180) - Math.sin(s * Math.PI / 180)));
      if (area > 10.0) {
        window.alert('Box too large. Max about 10 km² (10 km).');
        const src = map.getSource('draw-box') as any;
        if (src) src.setData({ type: 'FeatureCollection', features: [] });
        return;
      }
      // Clear the coarse rectangle grid so only the high-detail relief raster remains.
      const gridSrc = map.getSource('bathy-grid') as any;
      if (gridSrc) gridSrc.setData({ type: 'FeatureCollection', features: [] });
      const boxSrc = map.getSource('draw-box') as any;
      if (boxSrc) boxSrc.setData({ type: 'FeatureCollection', features: [] });
      // Snap to the matching 10 km cell and show the pre-baked relief, contour and
      // structure layers for that area (high-detail seabed view).
      const centreLat = (n + s) / 2;
      const centreLon = (w + e2) / 2;
      const cell = getCellFromLatLon(centreLat, centreLon);
      reliefSnapRef.current(cell);
      void loadReliefCell(cell);
    };
    map.on('mousedown', onDown);
    map.on('mousemove', onMove);
    map.on('mouseup', onUp);

    // Touch support for mobile box selection.
    const canvas = map.getCanvas();
    const touchPoint = (ev: TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      const t = ev.touches[0] || ev.changedTouches[0];
      if (!t) return null;
      return map.unproject({ x: t.clientX - rect.left, y: t.clientY - rect.top } as any);
    };
    const onTouchStart = (ev: TouchEvent) => {
      if (ev.touches.length !== 1) return;
      ev.preventDefault();
      const ll = touchPoint(ev);
      if (ll) onDown({ lngLat: ll });
    };
    const onTouchMove = (ev: TouchEvent) => {
      if (!start) return;
      ev.preventDefault();
      const ll = touchPoint(ev);
      if (ll) onMove({ lngLat: ll });
    };
    const onTouchEnd = (ev: TouchEvent) => {
      if (!start) return;
      ev.preventDefault();
      const ll = touchPoint(ev);
      if (ll) onUp({ lngLat: ll });
    };
    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });

    return () => {
      map.dragPan.enable();
      map.getCanvas().style.cursor = '';
      map.off('mousedown', onDown);
      map.off('mousemove', onMove);
      map.off('mouseup', onUp);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      map.off('mouseup', onUp);
    };
  }, [drawMode]);

  // Keep the 10 km relief frame centred on the map while the user pans in BOX_SELECTING,
  // so mobile users can position it with one finger.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || reliefState !== 'BOX_SELECTING') return;
    const update = () => {
      const c = map.getCenter();
      reliefSnapRef.current(getCellFromLatLon(c.lat, c.lng));
    };
    map.on('move', update);
    return () => { map.off('move', update); };
  }, [reliefState, loaded]);

  // Toggle depth layer visibility based on the selected layer mode.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      const isDepth = layerMode === 'depth';
      if (map.getLayer('depth')) map.setPaintProperty('depth', 'raster-opacity', isDepth ? 0.6 : 0);
      if (map.getLayer('emodnet-depth')) map.setPaintProperty('emodnet-depth', 'raster-opacity', isDepth ? 0.35 : 0);
      if (map.getLayer('seamark')) map.setPaintProperty('seamark', 'raster-opacity', isDepth ? 0.5 : 0.85);
      if (map.getLayer('seascape-shading')) {
        map.setLayoutProperty('seascape-shading', 'visibility', isDepth ? 'visible' : 'none');
        map.setPaintProperty('seascape-shading', 'color-relief-opacity', isDepth ? 0.5 : 0);
      }
      if (map.getLayer('seascape-contours')) {
        map.setLayoutProperty('seascape-contours', 'visibility', isDepth ? 'visible' : 'none');
        map.setPaintProperty('seascape-contours', 'line-opacity', isDepth ? 0.9 : 0);
      }
      if (map.getLayer('seascape-contour-labels')) {
        map.setLayoutProperty('seascape-contour-labels', 'visibility', isDepth ? 'visible' : 'none');
        map.setPaintProperty('seascape-contour-labels', 'text-opacity', isDepth ? 1 : 0);
      }
    };
    if (map.isStyleLoaded()) apply();
    else map.on('load', apply);
  }, [layerMode]);

  // Update the fishing-likelihood heatmap from current spot scores.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const update = () => {
      const src = map.getSource('fishing-heat') as any;
      if (!src) return;
      const features = (markersRef.current || []).map((m) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [m.lon, m.lat] },
        properties: { score: m.score },
      }));
      src.setData({ type: 'FeatureCollection', features });
    };
    if (map.isStyleLoaded()) update();
    else map.on('load', update);
  }, [markersKey]);

  // Toggle the contour and structure layers inside the active relief cell.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      for (const id of ['relief-contours-line', 'relief-contours-label']) {
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', showContours ? 'visible' : 'none');
      }
      for (const id of ['relief-structures-fill', 'relief-structures-line', 'relief-structures-point']) {
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', showStructures ? 'visible' : 'none');
      }
    };
    if (map.isStyleLoaded()) apply();
    else {
      map.once('load', apply);
      return () => { map.off('load', apply); };
    }
  }, [showContours, showStructures, reliefState]);

  // Crowd-sourced structure pins: keep the source data and show them only in relief mode.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      const src = map.getSource('crowd-pins') as any;
      if (src) {
        src.setData({
          type: 'FeatureCollection',
          features: crowdPins.map((p) => ({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
            properties: { id: p.id, type: p.type, depth_m: p.depth_m ?? null, note: p.note ?? '', note_text: p.note ?? '' },
          })),
        });
      }
      const visible = reliefState === 'BOX_SELECTING' || reliefState === 'CELL_ACTIVE' || reliefState === 'CELL_UNAVAILABLE';
      for (const id of ['crowd-pins-circle', 'crowd-pins-label']) {
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
      }
    };
    if (map.isStyleLoaded()) apply();
    else {
      map.once('load', apply);
      return () => { map.off('load', apply); };
    }
  }, [crowdPins, reliefState]);

  // Release blob URLs and abort an in-flight cell fetch when the map unmounts.
  useEffect(() => () => {
    reliefAbortRef.current?.abort();
    reliefLoadedRef.current?.revoke();
    reliefLoadedRef.current = null;
  }, []);

  return (
    <div className={`map-root${layerMode === 'depth' ? ' depth-mode' : ''}`}>
      <div ref={holder} className="map" />

      {mapError ? (
        <div className="map-fallback" role="alert">
          <PinIcon size={22} />
          <p>{t('map.webglError')}</p>
        </div>
      ) : (
        <>
          {!loaded && (
            <div className="map-loading glass">
              <span className="spinner small" aria-hidden="true" />
              {t('map.loading')}
            </div>
          )}
          <div className="map-hint glass">
            <PinIcon size={13} />
            <span>{t('map.hint')}</span>
          </div>
          {layerMode === 'depth' && (
            <div className="depth-legend glass" aria-label={t('depth.filter')}>
              <span className="depth-legend-title">{t('depth.filter')}</span>
              <div className="depth-legend-row"><span className="depth-swatch shallow" /> {t('depth.shallow')} &lt;{DEPTH_SHALLOW_MAX}m</div>
              <div className="depth-legend-row"><span className="depth-swatch medium" /> {t('depth.medium')} {DEPTH_SHALLOW_MAX}–{DEPTH_MEDIUM_MAX}m</div>
              <div className="depth-legend-row"><span className="depth-swatch deep" /> {t('depth.deep')} &gt;{DEPTH_MEDIUM_MAX}m</div>
            </div>
          )}
          <button
            type="button"
            className={`relief-toggle glass${reliefState !== 'RELIEF_OFF' ? ' active' : ''}`}
            aria-pressed={reliefState !== 'RELIEF_OFF'}
            aria-label={t('relief.toggle')}
            title={t('relief.toggle')}
            onClick={() => { if (reliefState === 'RELIEF_OFF') startReliefSelect(); else closeRelief(); }}
          >
            <span className="relief-ico" aria-hidden="true">◈</span>
            <span>{t('relief.toggle')}</span>
          </button>
          <div className="map-zoom glass" role="group" aria-label="Map controls">
            <button type="button" onClick={() => mapRef.current?.zoomIn({ duration: 300 })} aria-label={t('map.zoomIn')} title={t('map.zoomIn')}>
              <PlusIcon size={17} />
            </button>
            <button type="button" onClick={() => mapRef.current?.zoomOut({ duration: 300 })} aria-label={t('map.zoomOut')} title={t('map.zoomOut')}>
              <MinusIcon size={17} />
            </button>
            <button
              type="button"
              onClick={() => {
                const map = mapRef.current;
                if (map) map.fitBounds(coastBounds(), { padding: cameraPadding(), duration: 900 });
              }}
              aria-label={t('map.reset')}
              title={t('map.reset')}
            >
              <ResetIcon size={16} />
            </button>
            <button
              type="button"
              onClick={() => setShowMicro((v) => !v)}
              aria-pressed={showMicro}
              title="Small spots (OSM)"
              style={{ fontSize: 11, fontWeight: 700 }}
            >
              MS
            </button>
            <button
              type="button"
              onClick={() => setDrawMode((v) => !v)}
              aria-pressed={drawMode}
              title="Draw box to sample depths"
              style={{ fontSize: 11, fontWeight: 700 }}
            >
              BOX
            </button>
          </div>
          {drawMode && (
            <div className="map-hint glass" style={{ bottom: 170 }}>
              <span>Drag to draw a box (max ~10 km²)</span>
            </div>
          )}
          {reliefState === 'CELL_LOADING' && (
            <div className="map-loading glass relief-loading" role="status">
              <span className="spinner small" aria-hidden="true" />
              {t('relief.loading')}
            </div>
          )}

          {reliefState === 'BOX_SELECTING' && reliefCell && (
            <div className="relief-cta glass" role="dialog" aria-label={t('relief.selecting')}>
              <span className="relief-kicker">{t('relief.cell')}</span>
              <code>{reliefCell.cell_id}</code>
              <p>{t('relief.selecting')}</p>
              <div className="relief-cta-actions">
                <button type="button" className="relief-primary" onClick={() => void loadReliefCell(reliefCell)}>{t('relief.scan')}</button>
                <button type="button" className="relief-ghost" onClick={closeRelief}>{t('relief.cancel')}</button>
              </div>
            </div>
          )}

          {reliefState === 'CELL_ACTIVE' && reliefMeta && reliefCell && (
            <div className="relief-panel glass" role="region" aria-label={`${t('relief.toggle')} ${reliefCell.cell_id}`}>
              <div className="relief-panel-head">
                <div>
                  <span className="relief-kicker">{t('relief.cell')}</span>
                  <code>{reliefCell.cell_id}</code>
                </div>
                <button type="button" className="relief-x" onClick={closeRelief} aria-label={t('relief.close')} title={t('relief.close')}>×</button>
              </div>
              <div className={`relief-tier tier-${reliefMeta.confidence_tier}`}>
                <strong>{reliefMeta.confidence_tier}</strong>
                <span>{tierLabel(reliefMeta.confidence_tier)}</span>
              </div>
              <div className="relief-ramp" aria-label={t('relief.ramp')}>
                <span className="relief-kicker">{t('relief.ramp')}</span>
                <div className="relief-ramp-bar" />
                <div className="relief-ramp-ticks"><span>0m</span><span>1m</span><span>3m</span><span>6m</span><span>10m</span><span>12m+</span></div>
              </div>
              <dl className="relief-meta">
                <dt>{t('relief.source')}</dt><dd>{reliefMeta.source_method}</dd>
                <dt>{t('relief.generated')}</dt><dd>{String(reliefMeta.generated_at).slice(0, 10)}</dd>
              </dl>
              {reliefCached && <span className="relief-cache">IndexedDB · offline</span>}
              <div className="relief-toggles" role="group">
                <button type="button" aria-pressed={showContours} className={showContours ? 'active' : ''} onClick={() => setShowContours((v) => !v)}>{t('relief.contours')}</button>
                <button type="button" aria-pressed={showStructures} className={showStructures ? 'active' : ''} onClick={() => setShowStructures((v) => !v)}>{t('relief.structures')}</button>
              </div>
              <p className="relief-disclaimer">{t('relief.disclaimer')}</p>
              <button type="button" className="relief-pin-btn" onClick={openPinForm}>+ {t('relief.pinStructure')}</button>
            </div>
          )}

          {reliefState === 'CELL_UNAVAILABLE' && reliefCell && (
            <div className="relief-panel relief-unavailable glass" role="status">
              <div className="relief-panel-head">
                <div>
                  <span className="relief-kicker">{t('relief.cell')}</span>
                  <code>{reliefCell.cell_id}</code>
                </div>
                <button type="button" className="relief-x" onClick={closeRelief} aria-label={t('relief.close')} title={t('relief.close')}>×</button>
              </div>
              <strong>{t('relief.unavailable')}</strong>
              <p>{t('relief.unavailableHint')}</p>
              {reliefError && <small className="relief-error">{reliefError}</small>}
              <div className="relief-cta-actions">
                <button type="button" className="relief-primary" onClick={openPinForm}>+ {t('relief.pinStructure')}</button>
                <button type="button" className="relief-ghost" onClick={() => void loadReliefCell(reliefCell)}>{t('relief.retry')}</button>
                <button type="button" className="relief-ghost" onClick={() => {
                  const cmd = `python scripts/generate_10km_cell.py --cell_id ${reliefCell.cell_id} --bbox ${reliefCell.bbox.join(',')} --mode s2shores_wave --out_dir public/cells/${reliefCell.cell_id}`;
                  void navigator.clipboard?.writeText(cmd);
                  window.alert('Generation command copied. Run it in a Python environment with GDAL and CNES/S2Shores installed.');
                }}>Copy generation command</button>
              </div>
            </div>
          )}

          {pinFormOpen && (
            <div className="relief-modal-backdrop" role="presentation" onClick={() => setPinFormOpen(false)}>
              <form
                className="relief-modal"
                role="dialog"
                aria-modal="true"
                aria-label={t('relief.pinTitle')}
                onClick={(e) => e.stopPropagation()}
                onSubmit={(e) => { e.preventDefault(); submitStructurePin(); }}
              >
                <div className="relief-panel-head">
                  <strong>{t('relief.pinTitle')}</strong>
                  <button type="button" className="relief-x" onClick={() => setPinFormOpen(false)} aria-label={t('relief.close')} title={t('relief.close')}>×</button>
                </div>
                <label>
                  <span>{t('relief.pinType')}</span>
                  <select value={pinForm.type} onChange={(e) => setPinForm((f) => ({ ...f, type: e.target.value as StructureType }))}>
                    {STRUCTURE_TYPES.map((type) => <option key={type} value={type}>{t(`relief.type.${type}`)}</option>)}
                  </select>
                </label>
                <div className="relief-modal-row">
                  <label>
                    <span>{t('relief.pinLat')}</span>
                    <input type="number" step="0.000001" inputMode="decimal" value={pinForm.lat} onChange={(e) => setPinForm((f) => ({ ...f, lat: e.target.value }))} required />
                  </label>
                  <label>
                    <span>{t('relief.pinLon')}</span>
                    <input type="number" step="0.000001" inputMode="decimal" value={pinForm.lon} onChange={(e) => setPinForm((f) => ({ ...f, lon: e.target.value }))} required />
                  </label>
                </div>
                <label>
                  <span>{t('relief.pinDepth')}</span>
                  <input type="number" min="0" step="0.1" inputMode="decimal" value={pinForm.depth} onChange={(e) => setPinForm((f) => ({ ...f, depth: e.target.value }))} />
                </label>
                <label>
                  <span>{t('relief.pinNote')}</span>
                  <input type="text" maxLength={180} value={pinForm.note} onChange={(e) => setPinForm((f) => ({ ...f, note: e.target.value }))} />
                </label>
                {pinMessage && <p className={pinMessage === t('relief.pinSaved') ? 'relief-pin-saved' : 'relief-pin-error'} role="status">{pinMessage}</p>}
                <div className="relief-cta-actions">
                  <button type="submit" className="relief-primary">{t('relief.pinSave')}</button>
                  <button type="button" className="relief-ghost" onClick={() => setPinFormOpen(false)}>{t('relief.close')}</button>
                </div>
              </form>
            </div>
          )}

          <div className="map-selected-pill glass" aria-live="polite">
            {markers.find((m) => m.id === selectedId)?.label ?? ''}
          </div>
        </>
      )}
    </div>
  );
});

export default MapView;
