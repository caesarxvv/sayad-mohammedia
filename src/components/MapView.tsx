import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import type { Map as MlMap, Marker as MlMarker, StyleSpecification } from 'maplibre-gl';
import { MOHAMMEDIA_CENTER } from '../data/mohammediaSpots';
import { MOROCCO_MAP_BOUNDS, COAST_CITIES } from '../data/moroccoZones';
import { DEPTH_SHALLOW_MAX, DEPTH_MEDIUM_MAX } from '../utils/depth';
import { FlowParticleLayer } from '../particles/FlowParticleLayer';
import type { FlowGrid, FlowLayerMode, MarkerDatum } from '../types';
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

const MAP_STYLE: StyleSpecification = {
  version: 8,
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
      layout: { visibility: 'none' },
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
      minzoom: 8,
      layout: {
        visibility: 'none',
        'text-field': ['concat', ['to-string', ['round', ['get', 'depth_m']]], ' m'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 8, 9, 11, 10.5, 14, 13],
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
  ],
};

function isMobileView(): boolean {
  return typeof window !== 'undefined' && window.innerWidth <= 900;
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

/** MapLibre satellite map with animated wind/swell particles, score pins and click-to-drop custom pins. */
const MapView = forwardRef<MapHandle, Props>(function MapView(
  { markers, markersKey, selectedId, onSelect, onPickPoint, windGrid, swellGrid, layerMode, hourOffset, hudTop, t },
  ref,
) {
  const holder = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [mapError, setMapError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [citiesMode, setCitiesMode] = useState(true);

  const selectRef = useRef(onSelect);
  const pickRef = useRef(onPickPoint);
  const gridRef = useRef<FlowGrid | null>(null);
  const layerRef = useRef<FlowLayerMode>(layerMode);
  const hourRef = useRef(hourOffset);
  const hudTopRef = useRef(hudTop);
  const markersRef = useRef(markers);
  const particlesRef = useRef<FlowParticleLayer | null>(null);
  const cityMarkersRef = useRef<Map<string, MarkerEntry>>(new Map());
  const spotMarkersRef = useRef<Map<string, MarkerEntry>>(new Map());
  const zoomToCityRef = useRef<(name: string) => void>(() => {});
  const applyZoomVisibilityRef = useRef<(zoom: number) => void>(() => {});

  selectRef.current = onSelect;
  pickRef.current = onPickPoint;
  hudTopRef.current = hudTop;
  markersRef.current = markers;
  layerRef.current = layerMode;
  hourRef.current = hourOffset;
  gridRef.current = layerMode === 'swell' ? swellGrid : layerMode === 'wind' ? windGrid : null;

  const cameraPadding = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (isMobileView()) {
      // Leave the real top bar (plus the pin label height) and timeline space so all of Morocco fits.
      const bottom = Math.min(190, Math.max(140, Math.round(h * 0.24)));
      return { top: Math.min(Math.round(h * 0.45), Math.max(92, hudTopRef.current + 38)), bottom, left: 14, right: 16 };
    }
    const left = w <= 1180 ? 372 : 418;
    const right = 28;
    return { top: Math.max(96, hudTopRef.current + 38), bottom: 150, left, right };
  };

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
      // Fallback for custom data: use spots near the city center.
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

  const applyZoomVisibility = (zoom: number) => {
    const showCities = zoom < CITY_ZOOM_THRESHOLD;
    for (const { el } of cityMarkersRef.current.values()) el.style.display = showCities ? '' : 'none';
    for (const { el } of spotMarkersRef.current.values()) el.style.display = showCities ? 'none' : '';
    // Near the coast the pins are close together: keep labels for the selected pin only until zoomed in.
    holder.current?.parentElement?.classList.toggle('spot-labels-off', zoom < 13.2);
    setCitiesMode((prev) => (prev === showCities ? prev : showCities));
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
        duration: 1250,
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
        minZoom: 3.0,
        maxZoom: 20.5,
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

    // City pins show when zoomed out; spot pins show when zoomed in.
    map.on('zoom', () => applyZoomVisibilityRef.current(map.getZoom()));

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
      pickRef.current(ev.lngLat.lat, ev.lngLat.lng);
    });

    map.fitBounds(coastBounds(), { padding: cameraPadding(), duration: 0 });

    return () => {
      particles.destroy();
      particlesRef.current = null;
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

  // The particle loop sleeps when idle; wake it when the layer or its data changes.
  useEffect(() => {
    particlesRef.current?.kick();
  }, [layerMode, windGrid, swellGrid, loaded]);

  // City pins: created once, then their rank and color are updated in place.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded || cityMarkersRef.current.size) return;
    const created = new Map<string, MarkerEntry>();
    for (const city of COAST_CITIES) {
      const el = document.createElement('div');
      el.className = 'spot-marker city-spot tier-amber';
      el.style.cursor = 'pointer';
      const label = document.createElement('span');
      label.className = 'marker-label';
      label.textContent = city.name;
      const pin = document.createElement('span');
      pin.className = 'marker-pin';
      const score = document.createElement('span');
      score.className = 'marker-score';
      score.textContent = '–';
      pin.appendChild(score);
      el.appendChild(label);
      el.appendChild(pin);
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        zoomToCityRef.current(city.name);
      });
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([city.lon, city.lat]).addTo(map);
      created.set(city.name, { marker, el, label, score });
    }
    cityMarkersRef.current = created;
    applyZoomVisibilityRef.current(map.getZoom());
  }, [loaded]);

  // Update city pins: each city uses only its nearest spot, and the same spot set opens on click.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const byCity = new Map<string, MarkerDatum[]>();
    for (const c of COAST_CITIES) byCity.set(c.name, []);
    for (const m of markers) byCity.get(nearestCityName(m.lat, m.lon))?.push(m);

    const ratings = COAST_CITIES.map((city) => {
      const nearest = (byCity.get(city.name) || [])
        .slice()
        .sort((a, b) => ((a.lat - city.lat) ** 2 + (a.lon - city.lon) ** 2) - ((b.lat - city.lat) ** 2 + (b.lon - city.lon) ** 2))[0];
      return { city, avg: nearest ? nearest.score : 0, danger: nearest ? isDanger(nearest.safetyLevel) : false };
    });
    const ranked = [...ratings].sort((a, b) => b.avg - a.avg);
    const rankOf = new Map(ranked.map((r, i) => [r.city.name, i + 1]));

    for (const { city, avg, danger } of ratings) {
      const entry = cityMarkersRef.current.get(city.name);
      if (!entry) continue;
      const rank = rankOf.get(city.name) || 0;
      const tier = danger || avg === 0 || avg < 45 ? 'red' : avg >= 75 ? 'green' : 'amber';
      // Keep the MapLibre marker classes: they hold the absolute positioning.
      entry.el.className = `maplibregl-marker maplibregl-marker-anchor-bottom spot-marker city-spot tier-${tier}${danger ? ' danger' : ''}`;
      entry.el.title = `${city.name} · ${avg}/100 (rank ${rank})`;
      entry.el.setAttribute('aria-label', `${city.name}: rank ${rank}, ${avg} out of 100`);
      entry.score.textContent = String(rank);
    }
    applyZoomVisibilityRef.current(map.getZoom());
  }, [loaded, markersKey, markers]);

  // Spot score pins: reuse the same DOM nodes and update them in place on each forecast hour.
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
      // Keep the MapLibre marker classes: they hold the absolute positioning.
      entry.el.className = `maplibregl-marker maplibregl-marker-anchor-bottom spot-marker tier-${m.tier}${m.selected ? ' selected' : ''}${m.custom ? ' custom' : ''}${isDanger(m.safetyLevel) ? ' danger' : ''} depth-${m.depthBand ?? 'unknown'}`;
      entry.el.title = `${m.label} · ${m.score}/100 · ${m.safetyLevel}`;
      entry.el.setAttribute('aria-label', `${m.label}: ${m.score} out of 100, ${m.safetyLevel}`);
      switch (entry.label.textContent) {
        case m.label:
          break;
        default:
          entry.label.textContent = m.label;
      }
      entry.score.textContent = String(m.score);
      const pos = entry.marker.getLngLat();
      if (Math.abs(pos.lng - m.lon) > 1e-6 || Math.abs(pos.lat - m.lat) > 1e-6) {
        entry.marker.setLngLat([m.lon, m.lat]);
      }
    }
    applyZoomVisibility(map.getZoom());
  }, [markersKey]);

  // Toggle the depth layer on top of the satellite base. Zoom-aware: the closer the
  // camera gets, the more the high-res bathymetry, seamark and contours show so
  // small shore details (reefs, shoals, breakwaters) become readable.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      const isDepth = layerMode === 'depth';
      const z = map.getZoom();
      if (map.getLayer('depth')) map.setPaintProperty('depth', 'raster-opacity', isDepth ? 0.55 : 0);
      if (map.getLayer('emodnet-depth')) {
        // Hidden means MapLibre does not download the bathymetry tiles at all.
        map.setLayoutProperty('emodnet-depth', 'visibility', isDepth ? 'visible' : 'none');
        map.setPaintProperty('emodnet-depth', 'raster-opacity', isDepth ? (z >= 11 ? 0.62 : 0.3) : 0);
      }
      if (map.getLayer('seamark')) map.setPaintProperty('seamark', 'raster-opacity', isDepth ? (z >= 11 ? 0.95 : 0.55) : 0.85);
      if (map.getLayer('seascape-shading')) {
        map.setLayoutProperty('seascape-shading', 'visibility', isDepth ? 'visible' : 'none');
        map.setPaintProperty('seascape-shading', 'color-relief-opacity', isDepth ? (z >= 12 ? 0.45 : 0.62) : 0);
      }
      if (map.getLayer('seascape-contours')) {
        map.setLayoutProperty('seascape-contours', 'visibility', isDepth ? 'visible' : 'none');
        map.setPaintProperty('seascape-contours', 'line-opacity', isDepth ? (z >= 11 ? 0.95 : 0.75) : 0);
        map.setPaintProperty('seascape-contours', 'line-width', ['interpolate', ['linear'], ['zoom'], 8, 0.6, 11, 1.2, 14, 2.2]);
      }
      if (map.getLayer('seascape-contour-labels')) {
        map.setLayoutProperty('seascape-contour-labels', 'visibility', isDepth ? 'visible' : 'none');
        map.setPaintProperty('seascape-contour-labels', 'text-opacity', isDepth ? 1 : 0);
      }
    };
    const onZoom = () => { if (map.isStyleLoaded()) apply(); };
    if (map.isStyleLoaded()) apply();
    else map.on('load', apply);
    map.on('zoom', onZoom);
    return () => { map.off('zoom', onZoom); };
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

  // Re-fit Morocco once the top bar height is measured, and when it changes (resize, rotation, language).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    if (map.getZoom() < CITY_ZOOM_THRESHOLD) map.fitBounds(coastBounds(), { padding: cameraPadding(), duration: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hudTop, loaded]);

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
            <div className="depth-legend glass" aria-label={t('depth.filter')}>
              <span className="depth-legend-title">{t('depth.filter')}</span>
              <div className="depth-legend-row"><span className="depth-swatch shallow" /> {t('depth.shallow')} &lt;{DEPTH_SHALLOW_MAX}m</div>
              <div className="depth-legend-row"><span className="depth-swatch medium" /> {t('depth.medium')} {DEPTH_SHALLOW_MAX}–{DEPTH_MEDIUM_MAX}m</div>
              <div className="depth-legend-row"><span className="depth-swatch deep" /> {t('depth.deep')} &gt;{DEPTH_MEDIUM_MAX}m</div>
              {markers.some((m) => (m.depthBand ?? 'unknown') === 'unknown') && (
                <div className="depth-legend-row"><span className="depth-swatch unknown" /> {t('depth.unknown')}</div>
              )}
              <div className="depth-legend-row depth-legend-hint">{t('depth.zoomHint')}</div>
            </div>
          )}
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
          </div>
          <div className="map-selected-pill glass" aria-live="polite">
            {markers.find((m) => m.id === selectedId)?.label ?? ''}
          </div>
        </>
      )}
    </div>
  );
});

export default MapView;
