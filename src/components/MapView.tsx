import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import type { Map as MlMap, Marker as MlMarker, StyleSpecification } from 'maplibre-gl';
import { MOHAMMEDIA_BOUNDS, MOHAMMEDIA_CENTER } from '../data/mohammediaSpots';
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
  aiOpen: boolean;
  hudTop: number;
  t: TFunc;
};

const ESRI_IMAGERY = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_LABELS = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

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
      tiles: ['https://www.gebco.net/data_and_products/gebco_web_services/web_map_service/mapserv?request=GetMap&service=WMS&version=1.3.0&layers=GEBCO_LATEST&styles=&crs=EPSG:3857&bbox={bbox-epsg-3857}&width=256&height=256&format=image/png&transparent=true'],
      tileSize: 256,
      maxzoom: 14,
    },
  },
  layers: [
    { id: 'ocean-bg', type: 'background', paint: { 'background-color': '#06121f' } },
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
  { markers, markersKey, selectedId, onSelect, onPickPoint, windGrid, swellGrid, layerMode, hourOffset, aiOpen, hudTop, t },
  ref,
) {
  const holder = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [mapError, setMapError] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const selectRef = useRef(onSelect);
  const pickRef = useRef(onPickPoint);
  const gridRef = useRef<FlowGrid | null>(null);
  const layerRef = useRef<FlowLayerMode>(layerMode);
  const hourRef = useRef(hourOffset);
  const aiOpenRef = useRef(aiOpen);
  const hudTopRef = useRef(hudTop);
  const markersRef = useRef(markers);
  const selectedRef = useRef(selectedId);

  selectRef.current = onSelect;
  pickRef.current = onPickPoint;
  aiOpenRef.current = aiOpen;
  hudTopRef.current = hudTop;
  markersRef.current = markers;
  selectedRef.current = selectedId;
  layerRef.current = layerMode;
  hourRef.current = hourOffset;
  gridRef.current = layerMode === 'swell' ? swellGrid : layerMode === 'wind' ? windGrid : null;

  const cameraPadding = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (isMobileView()) {
      return { top: Math.min(170, Math.max(92, hudTopRef.current + 10)), bottom: Math.round(h * 0.42), left: 14, right: 16 };
    }
    const left = w <= 1120 ? 350 : 392;
    const right = aiOpenRef.current ? (w <= 1120 ? 386 : 414) : 26;
    return { top: Math.max(86, hudTopRef.current + 12), bottom: 128, left, right };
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
        zoom: 12.1,
        minZoom: 10.4,
        maxZoom: 15.5,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        renderWorldCopies: false,
        maxBounds: [
          [-7.57, 33.57],
          [-7.19, 33.84],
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
      pickRef.current(ev.lngLat.lat, ev.lngLat.lng);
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
      el.className = `spot-marker tier-${m.tier}${m.selected ? ' selected' : ''}${m.custom ? ' custom' : ''}${m.safetyLevel === 'DANGEROUS' ? ' danger' : ''}`;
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

  // Toggle depth layer visibility based on the selected layer mode.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      if (map.getLayer('depth')) map.setPaintProperty('depth', 'raster-opacity', layerMode === 'depth' ? 0.7 : 0);
      if (map.getLayer('seamark')) map.setPaintProperty('seamark', 'raster-opacity', layerMode === 'depth' ? 0.5 : 0.85);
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

  return (
    <div className="map-root">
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
