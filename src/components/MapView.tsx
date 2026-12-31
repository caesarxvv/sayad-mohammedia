import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Map as MlMap, Marker as MlMarker, StyleSpecification } from 'maplibre-gl';
import { MOHAMMEDIA_CENTER } from '../data/mohammediaSpots';
import { MOROCCO_MAP_BOUNDS, COAST_CITIES } from '../data/moroccoZones';
import {
  SEASCAPE_GLYPHS_URL,
  SEASCAPE_RASTER_JSON,
  SEASCAPE_VECTOR_JSON,
  RELIEF_COLOR_EXPRESSION,
  DEPTH_LEGEND_GRADIENT,
  DEPTH_LEGEND_TICKS,
  colorExpressionForStyle,
  probeBathymetry,
  classifySeabedZone,
  type BathymetryProbe,
} from '../utils/bathymetry';
import { FlowParticleLayer, SWELL_COLORS, WIND_COLORS, sampleFlowAt } from '../particles/FlowParticleLayer';
import {
  FishMovementLayer,
  computeCoastalMovementSummary,
  type FishSpotVector,
} from '../particles/FishMovementLayer';
import { scanShorePoint, type ShoreScanResult } from '../utils/shoreScanner';
import { compass } from '../utils/spotScorer.js';
import type { DepthStyleMode, FishGuild, FlowGrid, FlowLayerMode, Lang, MarkerDatum } from '../types';
import { MinusIcon, PinIcon, PlusIcon, ResetIcon } from './Icons';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

export type MapHandle = {
  flyTo: (lat: number, lon: number, zoom?: number) => void;
  resetView: () => void;
};

type Props = {
  lang: Lang;
  markers: MarkerDatum[];
  markersKey: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onPickPoint: (lat: number, lon: number) => void;
  windGrid: FlowGrid | null;
  swellGrid: FlowGrid | null;
  fishVectors?: FishSpotVector[];
  forecastIso?: string;
  layerMode: FlowLayerMode;
  hourOffset: number;
  hudTop: number;
  t: TFunc;
};

type MarkerEntry = { marker: MlMarker; el: HTMLElement; label: HTMLElement; score: HTMLElement };

const SAT_TILES = [
  'https://mt0.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
  'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
  'https://mt2.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
  'https://mt3.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
];
const LABEL_TILES = [
  'https://mt0.google.com/vt/lyrs=h&x={x}&y={y}&z={z}',
  'https://mt1.google.com/vt/lyrs=h&x={x}&y={y}&z={z}',
  'https://mt2.google.com/vt/lyrs=h&x={x}&y={y}&z={z}',
  'https://mt3.google.com/vt/lyrs=h&x={x}&y={y}&z={z}',
];

const CITY_ZOOM_THRESHOLD = 8;
const LABELS_ZOOM_THRESHOLD = 13.2;

const MAJOR_DEPTHS = [2, 5, 10, 20, 50, 100, 200, 500, 1000];

const DEPTH_COPY: Record<
  Lang,
  {
    title: string;
    relief: string;
    sonar: string;
    contours: string;
    mode3d: string;
    hoverHint: string;
    land: string;
    slope: string;
  }
> = {
  en: {
    title: 'HD Seabed Relief',
    relief: 'Relief',
    sonar: 'Sonar',
    contours: 'Contours',
    mode3d: '3D',
    hoverHint: 'Move over water for exact depth',
    land: 'Shore / Land',
    slope: 'drop-off',
  },
  fr: {
    title: 'Relief Sous-Marin HD',
    relief: 'Relief',
    sonar: 'Sonar',
    contours: 'Courbes',
    mode3d: '3D',
    hoverHint: 'Survolez la mer pour la profondeur exacte',
    land: 'Côte / Terre',
    slope: 'pente',
  },
  ar: {
    title: 'خريطة أعماق القاع HD',
    relief: 'تضاريس',
    sonar: 'سونار',
    contours: 'خطوط',
    mode3d: '3D',
    hoverHint: 'مرّر فوق البحر لمعرفة العمق الدقيق',
    land: 'الشاطئ / اليابسة',
    slope: 'انحدار',
  },
};

const MAP_STYLE: StyleSpecification = {
  version: 8,
  glyphs: SEASCAPE_GLYPHS_URL,
  sources: {
    satellite: {
      type: 'raster',
      tiles: SAT_TILES,
      tileSize: 256,
      maxzoom: 21,
      attribution: 'Imagery © Google / CNES / Airbus / Maxar',
    },
    coastalLabels: {
      type: 'raster',
      tiles: LABEL_TILES,
      tileSize: 256,
      maxzoom: 21,
    },
    seamark: {
      type: 'raster',
      tiles: ['https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 18,
    },
    seascapeDem: {
      type: 'raster-dem',
      url: SEASCAPE_RASTER_JSON,
      tileSize: 512,
      encoding: 'terrarium',
      maxzoom: 18,
    },
    seascapeVector: {
      type: 'vector',
      url: SEASCAPE_VECTOR_JSON,
    },
    emodnetCoastal: {
      type: 'raster',
      tiles: [
        'https://ows.emodnet-bathymetry.eu/wms?service=WMS&request=GetMap&version=1.3.0&layers=emodnet:mean_multicolour&styles=&crs=EPSG:3857&bbox={bbox-epsg-3857}&width=256&height=256&format=image/png&transparent=true',
      ],
      tileSize: 256,
      maxzoom: 16,
    },
  },
  layers: [
    { id: 'ocean-bg', type: 'background', paint: { 'background-color': '#dfe5f0' } },
    {
      id: 'satellite',
      type: 'raster',
      source: 'satellite',
      paint: {
        'raster-opacity': 1,
        'raster-brightness-max': 0.92,
        'raster-saturation': -0.06,
        'raster-contrast': 0.06,
      },
    },
    {
      id: 'emodnet-coastal',
      type: 'raster',
      source: 'emodnetCoastal',
      minzoom: 8,
      layout: { visibility: 'none' },
      paint: {
        'raster-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.25, 11, 0.52, 15, 0.42],
      },
    },
    {
      id: 'seascape-depare',
      type: 'fill',
      source: 'seascapeVector',
      'source-layer': 'depare',
      filter: ['!', ['has', 'sys']],
      minzoom: 4,
      layout: { visibility: 'none', 'fill-sort-key': ['get', 'rank'] },
      paint: {
        'fill-color': [
          'case',
          ['!', ['has', 'drval1']],
          '#1482d4',
          ['<', ['get', 'drval1'], 0],
          '#f09d5e',
          [
            'step',
            ['get', 'drval1'],
            '#f5c76e',
            1.99,
            '#5de5cc',
            4.99,
            '#1ad1de',
            9.99,
            '#0ca9d9',
            19.99,
            '#1482d4',
            49.99,
            '#1b419e',
          ],
        ],
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.45, 11, 0.55, 15, 0.4],
      },
    },
    {
      id: 'seascape-shading',
      type: 'color-relief',
      source: 'seascapeDem',
      layout: { visibility: 'none' },
      paint: {
        'color-relief-color': RELIEF_COLOR_EXPRESSION,
        'color-relief-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.86, 12, 0.82, 16, 0.68],
      },
    },
    {
      id: 'seascape-hillshade',
      type: 'hillshade',
      source: 'seascapeDem',
      layout: { visibility: 'none' },
      paint: {
        'hillshade-method': 'multidirectional',
        'hillshade-exaggeration': 0.72,
        'hillshade-shadow-color': '#061a33',
        'hillshade-highlight-color': '#e6fbff',
        'hillshade-accent-color': '#0b3a53',
      },
    },
    {
      id: 'seascape-contours-minor',
      type: 'line',
      source: 'seascapeVector',
      'source-layer': 'contours',
      filter: ['all', ['!=', ['get', 'sys'], 'ft'], ['!', ['in', ['get', 'depth_abs_m'], ['literal', MAJOR_DEPTHS]]]],
      minzoom: 6,
      layout: { visibility: 'none', 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': 'rgba(7, 38, 54, 0.62)',
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.45, 10, 0.85, 14, 1.3],
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 6, 0.45, 10, 0.78, 13, 0.92],
      },
    },
    {
      id: 'seascape-contours-major',
      type: 'line',
      source: 'seascapeVector',
      'source-layer': 'contours',
      filter: ['all', ['!=', ['get', 'sys'], 'ft'], ['in', ['get', 'depth_abs_m'], ['literal', MAJOR_DEPTHS]]],
      minzoom: 4,
      layout: { visibility: 'none', 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': [
          'case',
          ['<=', ['get', 'depth_abs_m'], 5],
          '#7c2d12',
          ['<=', ['get', 'depth_abs_m'], 20],
          '#083344',
          '#051c2c',
        ],
        'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.65, 9, 1.25, 13, 1.95],
        'line-opacity': 0.92,
      },
    },
    {
      id: 'seascape-contour-labels',
      type: 'symbol',
      source: 'seascapeVector',
      'source-layer': 'contours',
      filter: ['!=', ['get', 'sys'], 'ft'],
      minzoom: 8,
      layout: {
        visibility: 'none',
        'symbol-placement': 'line',
        'text-field': ['concat', ['to-string', ['get', 'depth_abs_m']], 'm'],
        'text-font': ['Noto Sans Medium'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 8, 10, 11, 11.5, 14, 13],
        'text-max-angle': 28,
        'text-padding': 42,
      },
      paint: {
        'text-color': '#062030',
        'text-halo-color': 'rgba(244, 252, 255, 0.92)',
        'text-halo-width': 1.6,
        'text-halo-blur': 0.4,
      },
    },
    {
      id: 'seascape-soundings',
      type: 'symbol',
      source: 'seascapeVector',
      'source-layer': 'soundings',
      minzoom: 8,
      layout: {
        visibility: 'none',
        'text-field': [
          'concat',
          ['to-string', ['floor', ['get', 'depth_m']]],
          [
            'match',
            ['round', ['*', 10, ['%', ['get', 'depth_m'], 1]]],
            1, '₁',
            2, '₂',
            3, '₃',
            4, '₄',
            5, '₅',
            6, '₆',
            7, '₇',
            8, '₈',
            9, '₉',
            '',
          ],
        ],
        'text-font': ['Noto Sans Medium Italic'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 8, 10, 12, 12.5, 15, 14],
        'text-padding': 10,
        'symbol-sort-key': ['case', ['==', ['get', 'prime'], 1], -1000000, ['get', 'depth_m']],
      },
      paint: {
        'text-color': '#041b29',
        'text-halo-color': 'rgba(255, 255, 255, 0.9)',
        'text-halo-width': 1.5,
      },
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
      paint: {
        'raster-opacity': ['interpolate', ['linear'], ['zoom'], 6, 0.45, 11, 0.85, 14, 0.95],
      },
    },
  ],
};

function isMobileView(): boolean {
  return typeof window !== 'undefined' && window.innerWidth < 1024;
}

function coastBounds(): [[number, number], [number, number]] {
  return [
    [MOROCCO_MAP_BOUNDS.west, MOROCCO_MAP_BOUNDS.south],
    [MOROCCO_MAP_BOUNDS.east, MOROCCO_MAP_BOUNDS.north],
  ];
}

/** Each spot belongs to its nearest coastal city. City pins and city zoom use the same rule. */
function nearestCityName(lat: number, lon: number): string {
  let best = COAST_CITIES[0];
  let bestD = Infinity;
  for (const c of COAST_CITIES) {
    const d = (c.lat - lat) ** 2 + (c.lon - lon) ** 2;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best.name;
}

function isDanger(level: string | undefined): boolean {
  return level === 'DANGEROUS' || level === 'HAZARDOUS';
}

/** MapLibre HD satellite + precision bathymetry relief map with 60fps wind/swell particles and score pins. */
const MapView = forwardRef<MapHandle, Props>(function MapView(
  {
    lang,
    markers,
    markersKey,
    selectedId,
    onSelect,
    onPickPoint,
    windGrid,
    swellGrid,
    fishVectors = [],
    forecastIso,
    layerMode,
    hourOffset,
    hudTop,
    t,
  },
  ref,
) {
  const holder = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [mapError, setMapError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [citiesMode, setCitiesMode] = useState(true);
  const [depthStyle, setDepthStyle] = useState<DepthStyleMode>('relief');
  const [tilt3D, setTilt3D] = useState(false);
  const [probe, setProbe] = useState<BathymetryProbe | null>(null);
  const [shoreScan, setShoreScan] = useState<ShoreScanResult | null>(null);
  const [fishGuild, setFishGuild] = useState<FishGuild>('all');
  const [flowProbe, setFlowProbe] = useState<{ mag: number; fromDeg: number } | null>(null);

  const selectRef = useRef(onSelect);
  const pickRef = useRef(onPickPoint);
  const gridRef = useRef<FlowGrid | null>(null);
  const layerRef = useRef<FlowLayerMode>(layerMode);
  const hourRef = useRef(hourOffset);
  const isoRef = useRef(forecastIso);
  const hudTopRef = useRef(hudTop);
  const selectedIdRef = useRef(selectedId);
  const markersRef = useRef(markers);
  const fishVectorsRef = useRef<FishSpotVector[]>(fishVectors);
  const fishGuildRef = useRef<FishGuild>(fishGuild);
  const particlesRef = useRef<FlowParticleLayer | null>(null);
  const fishLayerRef = useRef<FishMovementLayer | null>(null);
  const cityMarkersRef = useRef<Map<string, MarkerEntry>>(new Map());
  const spotMarkersRef = useRef<Map<string, MarkerEntry>>(new Map());
  const zoomToCityRef = useRef<(name: string) => void>(() => {});
  const applyZoomVisibilityRef = useRef<(zoom: number, force?: boolean) => void>(() => {});
  const lastShowCitiesRef = useRef<boolean | null>(null);
  const lastLabelsOffRef = useRef<boolean | null>(null);
  const probeTimerRef = useRef<number | null>(null);
  const probeSeqRef = useRef(0);

  selectRef.current = onSelect;
  pickRef.current = onPickPoint;
  hudTopRef.current = hudTop;
  selectedIdRef.current = selectedId;
  markersRef.current = markers;
  fishVectorsRef.current = fishVectors;
  fishGuildRef.current = fishGuild;
  layerRef.current = layerMode;
  hourRef.current = hourOffset;
  isoRef.current = forecastIso;
  gridRef.current = layerMode === 'swell' ? swellGrid : layerMode === 'wind' ? windGrid : null;

  const cameraPadding = useCallback(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (isMobileView()) {
      const bottom = Math.min(190, Math.max(140, Math.round(h * 0.24)));
      return { top: Math.min(Math.round(h * 0.45), Math.max(92, hudTopRef.current + 32)), bottom, left: 14, right: 16 };
    }
    const isRtl = document.documentElement.dir === 'rtl';
    const hasDetail = !!selectedIdRef.current;
    const navRail = 88;
    const panelReserve = hasDetail ? Math.min(540, Math.round(w * 0.38)) : 28;
    return {
      top: Math.max(92, hudTopRef.current + 30),
      bottom: 138,
      left: isRtl ? panelReserve : navRail,
      right: isRtl ? navRail : panelReserve,
    };
  }, []);

  const zoomToCity = (cityName: string) => {
    const map = mapRef.current;
    if (!map) return;
    if (!cityName) {
      map.fitBounds(coastBounds(), { padding: cameraPadding(), duration: 900 });
      return;
    }
    const city = COAST_CITIES.find((c) => c.name === cityName);
    if (!city) return;
    const all = markersRef.current;
    let spots = all.filter((m) => nearestCityName(m.lat, m.lon) === cityName);
    if (spots.length === 0) {
      spots = all.filter((m) => Math.abs(m.lat - city.lat) < 0.9 && Math.abs(m.lon - city.lon) < 0.9);
    }
    if (spots.length === 0) {
      map.flyTo({ center: [city.lon, city.lat], zoom: 11, padding: cameraPadding(), duration: 900 });
      return;
    }
    const lats = spots.map((s) => s.lat);
    const lons = spots.map((s) => s.lon);
    map.fitBounds(
      [
        [Math.min(...lons) - 0.05, Math.min(...lats) - 0.05],
        [Math.max(...lons) + 0.05, Math.max(...lats) + 0.05],
      ],
      { padding: cameraPadding(), duration: 900, maxZoom: 14.5 },
    );
  };
  zoomToCityRef.current = zoomToCity;

  // Screen-space collision declutter for coastal region pills: biggest cities first, zero overlap!
  const declutterCities = (map: MlMap) => {
    const placed: Array<{ x: number; y: number; hw: number; hh: number }> = [];
    const ordered = [...COAST_CITIES].sort((a, b) => (a.priority ?? 2) - (b.priority ?? 2));
    for (const city of ordered) {
      const entry = cityMarkersRef.current.get(city.name);
      if (!entry) continue;
      const pt = map.project([city.lon, city.lat]);
      // Estimate pill width from city name length + score chip + generous gap
      const hw = Math.max(54, Math.min(84, 34 + city.name.length * 3.8));
      const hh = 19;
      let collides = false;
      for (const box of placed) {
        if (Math.abs(pt.x - box.x) < hw + box.hw && Math.abs(pt.y - box.y) < hh + box.hh) {
          collides = true;
          break;
        }
      }
      if (collides) {
        entry.el.style.display = 'none';
      } else {
        entry.el.style.display = '';
        placed.push({ x: pt.x, y: pt.y, hw, hh });
      }
    }
  };

  // Threshold-gated visibility updater: declutters cities cleanly without overlaps.
  const applyZoomVisibility = (zoom: number, force = false) => {
    const map = mapRef.current;
    const showCities = zoom < CITY_ZOOM_THRESHOLD;
    const labelsOff = zoom < LABELS_ZOOM_THRESHOLD;
    if (force || lastShowCitiesRef.current !== showCities) {
      lastShowCitiesRef.current = showCities;
      if (showCities && map) {
        declutterCities(map);
      } else {
        for (const { el } of cityMarkersRef.current.values()) el.style.display = 'none';
      }
      for (const { el } of spotMarkersRef.current.values()) el.style.display = showCities ? 'none' : '';
      setCitiesMode((prev) => (prev === showCities ? prev : showCities));
    } else if (showCities && map) {
      declutterCities(map);
    }
    if (force || lastLabelsOffRef.current !== labelsOff) {
      lastLabelsOffRef.current = labelsOff;
      holder.current?.parentElement?.classList.toggle('spot-labels-off', labelsOff);
    }
  };
  applyZoomVisibilityRef.current = applyZoomVisibility;

  useImperativeHandle(ref, () => ({
    flyTo(lat: number, lon: number, zoom?: number) {
      const map = mapRef.current;
      if (!map) return;
      const targetZoom = zoom != null && Number.isFinite(zoom) ? zoom : Math.max(map.getZoom(), 14.2);
      map.flyTo({
        center: [lon, lat],
        zoom: Math.max(10.8, Math.min(19.5, targetZoom)),
        padding: cameraPadding(),
        duration: 1100,
      });
    },
    resetView() {
      const map = mapRef.current;
      if (!map) return;
      map.fitBounds(coastBounds(), { padding: cameraPadding(), duration: 850 });
    },
  }));

  // Create the map and particle layer once.
  useEffect(() => {
    if (!holder.current) return;
    let map: MlMap;
    try {
      map = new maplibregl.Map({
        container: holder.current,
        style: MAP_STYLE,
        center: [MOHAMMEDIA_CENTER.lon, MOHAMMEDIA_CENTER.lat],
        zoom: 10.8,
        minZoom: 3.0,
        maxZoom: 20.5,
        maxPitch: 60,
        keyboard: true,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        renderWorldCopies: false,
      });
    } catch {
      setMapError(true);
      return;
    }
    mapRef.current = map;

    map.on('zoom', () => applyZoomVisibilityRef.current(map.getZoom()));
    map.on('moveend', () => applyZoomVisibilityRef.current(map.getZoom()));
    map.on('resize', () => applyZoomVisibilityRef.current(map.getZoom(), true));

    const canvas = document.createElement('canvas');
    canvas.className = 'flow-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    map.getCanvasContainer().appendChild(canvas);
    const particles = new FlowParticleLayer(map, canvas, {
      getGrid: () => gridRef.current,
      getMode: () => layerRef.current,
      getHour: () => hourRef.current,
    });
    particlesRef.current = particles;
    particles.start();

    const fishCanvas = document.createElement('canvas');
    fishCanvas.className = 'flow-canvas fish-canvas';
    fishCanvas.setAttribute('aria-hidden', 'true');
    map.getCanvasContainer().appendChild(fishCanvas);
    const fishLayer = new FishMovementLayer(map, fishCanvas, {
      getActive: () => layerRef.current === 'fish',
      getAnchors: () => fishVectorsRef.current,
      getGuild: () => fishGuildRef.current,
    });
    fishLayerRef.current = fishLayer;
    fishLayer.start();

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
      if (import.meta.env.DEV && ev?.error) console.warn('MapLibre:', ev.error.message || ev.error);
    });

    map.on('click', (ev) => {
      if (layerRef.current === 'depth' || layerRef.current === 'fish') {
        const seq = ++probeSeqRef.current;
        const z = map.getZoom();
        void Promise.all([
          probeBathymetry(ev.lngLat.lat, ev.lngLat.lng, z),
          scanShorePoint(ev.lngLat.lat, ev.lngLat.lng, { mapZoom: z, isoTime: isoRef.current, includeOsm: true }),
        ]).then(([bRes, sRes]) => {
          if (seq === probeSeqRef.current) {
            setProbe(bRes);
            setShoreScan(sRes);
          }
        });
      }
      pickRef.current(ev.lngLat.lat, ev.lngLat.lng);
    });

    // Live desktop depth / rocky shore / wind / swell meter on hover (throttled ~80ms, zero Overpass calls on hover).
    map.on('mousemove', (ev) => {
      const modeNow = layerRef.current;
      if (modeNow === 'wind' || modeNow === 'swell') {
        if (probeTimerRef.current !== null) return;
        const lat = ev.lngLat.lat;
        const lon = ev.lngLat.lng;
        probeTimerRef.current = window.setTimeout(() => {
          probeTimerRef.current = null;
          if (layerRef.current === 'wind' || layerRef.current === 'swell') {
            setFlowProbe(sampleFlowAt(gridRef.current, hourRef.current, lat, lon));
          }
        }, 75);
        return;
      }
      if (modeNow !== 'depth' && modeNow !== 'fish') return;
      if (probeTimerRef.current !== null) return;
      const lat = ev.lngLat.lat;
      const lon = ev.lngLat.lng;
      const z = map.getZoom();
      probeTimerRef.current = window.setTimeout(() => {
        probeTimerRef.current = null;
        const seq = ++probeSeqRef.current;
        void Promise.all([
          probeBathymetry(lat, lon, z),
          scanShorePoint(lat, lon, { mapZoom: z, isoTime: isoRef.current, includeOsm: false }),
        ]).then(([bRes, sRes]) => {
          if (seq === probeSeqRef.current && (layerRef.current === 'depth' || layerRef.current === 'fish')) {
            setProbe(bRes);
            setShoreScan(sRes);
          }
        });
      }, 85);
    });

    map.fitBounds(coastBounds(), { padding: cameraPadding(), duration: 0 });

    return () => {
      if (probeTimerRef.current !== null) {
        window.clearTimeout(probeTimerRef.current);
        probeTimerRef.current = null;
      }
      particles.destroy();
      particlesRef.current = null;
      fishLayer.destroy();
      fishLayerRef.current = null;
      for (const { marker } of cityMarkersRef.current.values()) marker.remove();
      cityMarkersRef.current.clear();
      for (const { marker } of spotMarkersRef.current.values()) marker.remove();
      spotMarkersRef.current.clear();
      map.remove();
      mapRef.current = null;
      setLoaded(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Wake particle & fish-movement loops when layer, data, guild, or forecast hour changes.
  useEffect(() => {
    particlesRef.current?.kick();
    fishLayerRef.current?.wake();
  }, [layerMode, windGrid, swellGrid, fishVectors, fishGuild, hourOffset, loaded]);

  // City area pills: created once, then updated in place.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded || cityMarkersRef.current.size) return;
    const created = new Map<string, MarkerEntry>();
    for (const city of COAST_CITIES) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'spot-marker city-spot tier-amber';
      const pin = document.createElement('span');
      pin.className = 'city-score-pill';
      const score = document.createElement('span');
      score.className = 'marker-score';
      score.textContent = '–';
      pin.appendChild(score);
      const label = document.createElement('span');
      label.className = 'city-name-label';
      label.textContent = city.name;
      el.appendChild(pin);
      el.appendChild(label);
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        zoomToCityRef.current(city.name);
      });
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([city.lon, city.lat]).addTo(map);
      created.set(city.name, { marker, el, label, score });
    }
    cityMarkersRef.current = created;
    applyZoomVisibilityRef.current(map.getZoom(), true);
  }, [loaded]);

  // Update city area pills with real 0–100 area ratings (no confusing rank numbers).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const byCity = new Map<string, MarkerDatum[]>();
    for (const c of COAST_CITIES) byCity.set(c.name, []);
    for (const m of markers) byCity.get(nearestCityName(m.lat, m.lon))?.push(m);

    for (const city of COAST_CITIES) {
      const entry = cityMarkersRef.current.get(city.name);
      if (!entry) continue;
      const list = byCity.get(city.name) || [];
      const safeList = list.filter((s) => !isDanger(s.safetyLevel));
      const danger = list.length > 0 && safeList.length === 0;
      const pool = (safeList.length > 0 ? safeList : list).slice().sort((a, b) => b.score - a.score);
      const topSlice = pool.slice(0, Math.min(3, pool.length));
      const areaScore = topSlice.length > 0
        ? Math.round(topSlice.reduce((sum, s) => sum + s.score, 0) / topSlice.length)
        : 0;
      const tier = danger || areaScore === 0 || areaScore < 45 ? 'red' : areaScore >= 75 ? 'green' : 'amber';
      entry.el.className = `maplibregl-marker maplibregl-marker-anchor-center spot-marker city-spot tier-${tier}${danger ? ' danger' : ''}`;
      entry.el.title = danger
        ? `${city.name} · ${areaScore}/100 (Storm alert)`
        : `${city.name} · ${areaScore}/100 (${list.length} spots)`;
      entry.el.setAttribute('aria-label', `${city.name}: ${areaScore} out of 100${danger ? ', storm alert' : ''}`);
      entry.score.textContent = danger ? '⛈' : areaScore > 0 ? String(areaScore) : '–';
    }
    applyZoomVisibilityRef.current(map.getZoom(), true);
  }, [loaded, markersKey, markers]);

  // Spot score pins: reuse DOM nodes and update in place.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const pool = spotMarkersRef.current;
    const wanted = new Set(markersRef.current.map((m) => m.id));
    for (const [id, entry] of pool) {
      if (!wanted.has(id)) {
        entry.marker.remove();
        pool.delete(id);
      }
    }
    for (const m of markersRef.current) {
      let entry = pool.get(m.id);
      if (!entry) {
        const el = document.createElement('button');
        el.type = 'button';
        const label = document.createElement('span');
        label.className = 'marker-label';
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
        pin.appendChild(score);
        el.appendChild(label);
        el.appendChild(pin);
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          selectRef.current(m.id);
        });
        const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([m.lon, m.lat]).addTo(map);
        entry = { marker, el, label, score };
        pool.set(m.id, entry);
      }
      const danger = isDanger(m.safetyLevel);
      entry.el.className = `maplibregl-marker maplibregl-marker-anchor-bottom spot-marker tier-${m.tier}${m.selected ? ' selected' : ''}${m.custom ? ' custom' : ''}${m.hot ? ' hot-spot' : ''}${m.favorite ? ' fav-spot' : ''}${danger ? ' danger' : ''} depth-${m.depthBand ?? 'unknown'}`;
      entry.el.title = `${m.label} · ${m.score}/100`;
      entry.el.setAttribute('aria-label', `${m.label}: ${m.score} out of 100`);
      if (entry.label.textContent !== m.label) entry.label.textContent = m.label;
      entry.score.textContent = danger ? '⛈' : String(m.score);
      const pos = entry.marker.getLngLat();
      if (Math.abs(pos.lng - m.lon) > 1e-6 || Math.abs(pos.lat - m.lat) > 1e-6) {
        entry.marker.setLngLat([m.lon, m.lat]);
      }
    }
    applyZoomVisibilityRef.current(map.getZoom(), true);
  }, [markersKey]);

  // Apply Precision HD Bathymetry layer visibility & preset (ZERO per-zoom JS callbacks — GPU zoom expressions do all scaling!).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const isDepth = layerMode === 'depth';
    const apply = () => {
      const showShading = isDepth && depthStyle !== 'contours';
      const showHillshade = isDepth && depthStyle !== 'contours';

      if (map.getLayer('emodnet-coastal')) {
        map.setLayoutProperty('emodnet-coastal', 'visibility', showShading ? 'visible' : 'none');
      }
      if (map.getLayer('seascape-depare')) {
        map.setLayoutProperty('seascape-depare', 'visibility', showShading ? 'visible' : 'none');
      }
      if (map.getLayer('seascape-shading')) {
        map.setLayoutProperty('seascape-shading', 'visibility', showShading ? 'visible' : 'none');
        if (showShading) {
          map.setPaintProperty('seascape-shading', 'color-relief-color', colorExpressionForStyle(depthStyle));
        }
      }
      if (map.getLayer('seascape-hillshade')) {
        map.setLayoutProperty('seascape-hillshade', 'visibility', showHillshade ? 'visible' : 'none');
        if (showHillshade) {
          map.setPaintProperty('seascape-hillshade', 'hillshade-exaggeration', depthStyle === 'sonar' ? 0.86 : 0.72);
          map.setPaintProperty(
            'seascape-hillshade',
            'hillshade-shadow-color',
            depthStyle === 'sonar' ? '#04221d' : '#061a33',
          );
          map.setPaintProperty(
            'seascape-hillshade',
            'hillshade-highlight-color',
            depthStyle === 'sonar' ? '#f7fee7' : '#e6fbff',
          );
        }
      }
      if (map.getLayer('seascape-contours-minor')) {
        map.setLayoutProperty('seascape-contours-minor', 'visibility', isDepth ? 'visible' : 'none');
        map.setPaintProperty(
          'seascape-contours-minor',
          'line-color',
          depthStyle === 'contours' ? 'rgba(224, 247, 255, 0.72)' : 'rgba(7, 38, 54, 0.62)',
        );
      }
      if (map.getLayer('seascape-contours-major')) {
        map.setLayoutProperty('seascape-contours-major', 'visibility', isDepth ? 'visible' : 'none');
        map.setPaintProperty(
          'seascape-contours-major',
          'line-color',
          depthStyle === 'contours'
            ? ['case', ['<=', ['get', 'depth_abs_m'], 5], '#fbbf24', ['<=', ['get', 'depth_abs_m'], 20], '#38bdf8', '#93c5fd']
            : ['case', ['<=', ['get', 'depth_abs_m'], 5], '#7c2d12', ['<=', ['get', 'depth_abs_m'], 20], '#083344', '#051c2c'],
        );
      }
      if (map.getLayer('seascape-contour-labels')) {
        map.setLayoutProperty('seascape-contour-labels', 'visibility', isDepth ? 'visible' : 'none');
      }
      if (map.getLayer('seascape-soundings')) {
        map.setLayoutProperty('seascape-soundings', 'visibility', isDepth ? 'visible' : 'none');
      }
      if (map.getLayer('fishing-heat')) {
        map.setLayoutProperty('fishing-heat', 'visibility', isDepth ? 'none' : 'visible');
      }
      if (map.getLayer('coastal-labels')) {
        map.setPaintProperty('coastal-labels', 'raster-opacity', isDepth ? 0.34 : 0.52);
      }
    };

    if (map.isStyleLoaded()) apply();
    else map.once('load', apply);

    if (!isDepth) {
      setProbe(null);
      if (tilt3D) setTilt3D(false);
    }
  }, [layerMode, depthStyle, loaded, tilt3D]);

  // 3D perspective relief toggle (OnX Fish style) when in Depth mode.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    if (tilt3D && layerMode === 'depth') {
      map.dragRotate.enable();
      map.touchZoomRotate.enableRotation();
      map.easeTo({ pitch: 48, bearing: -14, duration: 650 });
    } else {
      map.dragRotate.disable();
      if (map.getPitch() > 0 || map.getBearing() !== 0) {
        map.easeTo({ pitch: 0, bearing: 0, duration: 500 });
      }
    }
  }, [tilt3D, layerMode, loaded]);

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
    else map.once('load', update);
  }, [markersKey]);

  // Re-fit Morocco once the top bar height is measured.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    if (map.getZoom() < CITY_ZOOM_THRESHOLD) map.fitBounds(coastBounds(), { padding: cameraPadding(), duration: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hudTop, loaded]);

  const dc = DEPTH_COPY[lang] ?? DEPTH_COPY.en;
  const selectedLabel = markers.find((m) => m.id === selectedId)?.label ?? '';

  return (
    <div className={`map-root${layerMode === 'depth' ? ' depth-mode' : ''}`}>
      <div
        ref={holder}
        className="map"
        role="region"
        aria-label="Interactive coastal fishing map of Morocco"
      />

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
            <span>{citiesMode ? t('map.hintCities') : t('map.hint')}</span>
          </div>

          {layerMode === 'depth' && (
            <div className="depth-hud glass" role="region" aria-label={dc.title}>
              <div className="depth-hud-top">
                <span className="depth-hud-title">{dc.title}</span>
                <button
                  type="button"
                  className={`depth-3d-btn${tilt3D ? ' active' : ''}`}
                  aria-pressed={tilt3D}
                  onClick={() => setTilt3D((v) => !v)}
                  title="3D Relief Perspective"
                >
                  {dc.mode3d}
                </button>
              </div>

              <div className="depth-style-seg" role="group" aria-label={dc.title}>
                {(['relief', 'sonar', 'contours'] as DepthStyleMode[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={depthStyle === s ? 'active' : ''}
                    aria-pressed={depthStyle === s}
                    onClick={() => setDepthStyle(s)}
                  >
                    {dc[s]}
                  </button>
                ))}
              </div>

              <div className="depth-ramp-wrap">
                <div className="depth-ramp-bar" style={{ background: DEPTH_LEGEND_GRADIENT[depthStyle] }} />
                <div className="depth-ramp-ticks" dir="ltr">
                  {DEPTH_LEGEND_TICKS.map((tk) => (
                    <span key={tk}>{tk}</span>
                  ))}
                </div>
              </div>

              <div className="depth-probe" aria-live="polite">
                {shoreScan ? (
                  shoreScan.isLand && shoreScan.castProfile.at30m == null && shoreScan.castProfile.at70m == null ? (
                    <span className="depth-probe-muted">{dc.land}</span>
                  ) : (
                    <div className="shore-scan-readout">
                      <div className="shore-scan-row">
                        <strong dir="ltr">
                          {shoreScan.isLand
                            ? (lang === 'ar' ? 'على الشاطئ' : lang === 'fr' ? 'Bord de côte' : 'Shoreline')
                            : `${shoreScan.liveDepthM < 10 ? shoreScan.liveDepthM.toFixed(1) : Math.round(shoreScan.liveDepthM)} m`}
                        </strong>
                        {!shoreScan.isLand && (
                          <span className="shore-tide-tag" dir="ltr">
                            {lang === 'ar' ? `المد +${shoreScan.tideHeightM.toFixed(1)}م` : lang === 'fr' ? `Marée +${shoreScan.tideHeightM.toFixed(1)}m` : `Tide +${shoreScan.tideHeightM.toFixed(1)}m`}
                          </span>
                        )}
                      </div>
                      <div className={`shore-sub-badge ${shoreScan.substrate.isRocky ? 'rocky' : 'sandy'}`}>
                        <span>{shoreScan.substrate.icon} {shoreScan.substrate.label[lang]}</span>
                        <small dir="ltr">{shoreScan.substrate.confidence}%</small>
                      </div>
                      {(shoreScan.castProfile.at30m != null || shoreScan.castProfile.at70m != null || shoreScan.castProfile.at130m != null) && (
                        <div className="shore-cast-strip" dir="ltr">
                          <span>30m: <b>{shoreScan.castProfile.at30m != null ? `${shoreScan.castProfile.at30m}m` : '—'}</b></span>
                          <span>70m: <b>{shoreScan.castProfile.at70m != null ? `${shoreScan.castProfile.at70m}m` : '—'}</b></span>
                          <span>130m: <b>{shoreScan.castProfile.at130m != null ? `${shoreScan.castProfile.at130m}m` : '—'}</b></span>
                        </div>
                      )}
                      {probe && !probe.isLand && (
                        <span className="depth-probe-zone">{classifySeabedZone(probe, lang)}</span>
                      )}
                    </div>
                  )
                ) : (
                  <span className="depth-probe-muted">{dc.hoverHint}</span>
                )}
              </div>
            </div>
          )}

          {layerMode === 'fish' && (() => {
            const summary = computeCoastalMovementSummary(fishVectors, fishGuild, lang);
            const guilds: Array<{ id: FishGuild; label: string }> = [
              { id: 'all', label: lang === 'ar' ? 'الكل' : lang === 'fr' ? 'Tous' : 'All' },
              { id: 'reef', label: lang === 'ar' ? '🪨 صخور' : lang === 'fr' ? '🪨 Récif' : '🪨 Reef' },
              { id: 'surf', label: lang === 'ar' ? '🌊 شاطئ' : lang === 'fr' ? '🌊 Surf' : '🌊 Surf' },
              { id: 'pelagic', label: lang === 'ar' ? '⚡ سطحي' : lang === 'fr' ? '⚡ Pélag.' : '⚡ Pelagic' },
            ];
            return (
              <div className="fish-hud glass" role="region" dir={lang === 'ar' ? 'rtl' : 'ltr'} aria-label={t('layer.fish')}>
                <div className="fish-hud-head">
                  <span className="fish-hud-title">{summary.title}</span>
                  <span className="fish-hud-badge" dir="ltr">{summary.badge}</span>
                </div>
                <p className="fish-hud-detail">{summary.detail}</p>
                <div className="fish-guild-seg" role="tablist">
                  {guilds.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      role="tab"
                      aria-selected={fishGuild === g.id}
                      className={fishGuild === g.id ? 'active' : ''}
                      onClick={() => setFishGuild(g.id)}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                {shoreScan && !shoreScan.isLand && (
                  <div className="fish-shore-probe">
                    <span className={`shore-sub-pill ${shoreScan.substrate.isRocky ? 'rocky' : 'sandy'}`}>
                      {shoreScan.substrate.icon} {shoreScan.substrate.label[lang]} · <b dir="ltr">{shoreScan.liveDepthM}m</b>
                    </span>
                    <small>{shoreScan.substrate.dominantFish[lang]}</small>
                  </div>
                )}
              </div>
            );
          })()}

          {(layerMode === 'wind' || layerMode === 'swell') && (
            <div className="flow-hud glass" role="region" aria-label={layerMode === 'wind' ? t('layer.wind') : t('layer.swell')}>
              <div className="flow-hud-head">
                <span className="flow-hud-title">
                  {layerMode === 'wind'
                    ? (lang === 'ar' ? 'الرياح (كم/س)' : lang === 'fr' ? 'Vent (km/h)' : 'Wind (km/h)')
                    : (lang === 'ar' ? 'الموج والتيار (م)' : lang === 'fr' ? 'Houle & courant (m)' : 'Swell & current (m)')}
                </span>
                {flowProbe && (
                  <span className="flow-hud-read" dir="ltr">
                    <strong>
                      {layerMode === 'wind' ? `${Math.round(flowProbe.mag)} km/h` : `${flowProbe.mag.toFixed(1)} m`}
                    </strong>
                    <span>{compass(flowProbe.fromDeg)}</span>
                    <span
                      className="flow-hud-arrow"
                      style={{ transform: `rotate(${Math.round(flowProbe.fromDeg + 180)}deg)` }}
                      aria-hidden="true"
                    >
                      ↑
                    </span>
                  </span>
                )}
              </div>
              <div
                className="flow-ramp-bar"
                style={{
                  background: `linear-gradient(90deg, ${(layerMode === 'wind' ? WIND_COLORS : SWELL_COLORS).join(', ')})`,
                }}
              />
              <div className="flow-ramp-ticks" dir="ltr">
                {(layerMode === 'wind' ? ['0', '12', '28', '50', '65+'] : ['0', '0.8', '1.6', '2.5', '3.5+']).map((tk) => (
                  <span key={tk}>{tk}</span>
                ))}
              </div>
            </div>
          )}

          <div className="map-zoom glass" role="group" aria-label="Map controls">
            <button type="button" onClick={() => mapRef.current?.zoomIn({ duration: 280 })} aria-label={t('map.zoomIn')} title={t('map.zoomIn')}>
              <PlusIcon size={17} />
            </button>
            <button type="button" onClick={() => mapRef.current?.zoomOut({ duration: 280 })} aria-label={t('map.zoomOut')} title={t('map.zoomOut')}>
              <MinusIcon size={17} />
            </button>
            <button
              type="button"
              onClick={() => {
                const map = mapRef.current;
                if (map) {
                  if (tilt3D) setTilt3D(false);
                  map.fitBounds(coastBounds(), { padding: cameraPadding(), duration: 850 });
                }
              }}
              aria-label={t('map.reset')}
              title={t('map.reset')}
            >
              <ResetIcon size={16} />
            </button>
          </div>
          {selectedLabel && (
            <div className="map-selected-pill glass" aria-live="polite">
              {selectedLabel}
            </div>
          )}
        </>
      )}
    </div>
  );
});

export default MapView;
