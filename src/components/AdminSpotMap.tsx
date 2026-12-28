import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

export interface AdminMapSpot {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

export default function AdminSpotMap({
  lat,
  lon,
  spots = [],
  onPick,
  onSelectSpot,
}: {
  lat: number;
  lon: number;
  spots?: AdminMapSpot[];
  onPick: (lat: number, lon: number) => void;
  onSelectSpot?: (id: string) => void;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const spotMarkersRef = useRef<maplibregl.Marker[]>([]);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const onSelectRef = useRef(onSelectSpot);
  onSelectRef.current = onSelectSpot;

  useEffect(() => {
    if (!holder.current) return;
    const map = new maplibregl.Map({
      container: holder.current,
      style: {
        version: 8,
        sources: {
          sat: {
            type: 'raster',
            tiles: [
              'https://mt0.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
              'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
            ],
            tileSize: 256,
            maxzoom: 20,
          },
        },
        layers: [{ id: 'sat', type: 'raster', source: 'sat' }],
      },
      center: [Number.isFinite(lon) ? lon : -7.38, Number.isFinite(lat) ? lat : 33.7],
      zoom: 10,
    });
    mapRef.current = map;

    const marker = new maplibregl.Marker({ color: '#f59e0b', draggable: true })
      .setLngLat([Number.isFinite(lon) ? lon : -7.38, Number.isFinite(lat) ? lat : 33.7])
      .addTo(map);
    markerRef.current = marker;

    marker.on('dragend', () => {
      const pos = marker.getLngLat();
      onPickRef.current(Number(pos.lat.toFixed(5)), Number(pos.lng.toFixed(5)));
    });

    map.on('click', (ev) => {
      const la = Number(ev.lngLat.lat.toFixed(5));
      const lo = Number(ev.lngLat.lng.toFixed(5));
      marker.setLngLat([lo, la]);
      onPickRef.current(la, lo);
    });

    return () => {
      spotMarkersRef.current.forEach((m) => m.remove());
      spotMarkersRef.current = [];
      marker.remove();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    spotMarkersRef.current.forEach((m) => m.remove());
    spotMarkersRef.current = [];

    for (const s of spots) {
      if (!Number.isFinite(s.lat) || !Number.isFinite(s.lon)) continue;
      const el = document.createElement('button');
      el.type = 'button';
      el.title = `${s.name} (click to edit)`;
      el.style.width = '14px';
      el.style.height = '14px';
      el.style.borderRadius = '999px';
      el.style.background = '#0f9d8a';
      el.style.border = '2px solid #ffffff';
      el.style.boxShadow = '0 2px 6px rgba(0,0,0,0.45)';
      el.style.cursor = 'pointer';
      el.style.padding = '0';
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onSelectRef.current?.(s.id);
      });
      const mk = new maplibregl.Marker({ element: el }).setLngLat([s.lon, s.lat]).addTo(map);
      spotMarkersRef.current.push(mk);
    }
  }, [spots]);

  useEffect(() => {
    if (!markerRef.current || !Number.isFinite(lat) || !Number.isFinite(lon)) return;
    markerRef.current.setLngLat([lon, lat]);
  }, [lat, lon]);

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', marginBottom: 6 }}>
        Click open coastline to create a new spot, or click any green dot ({spots.length} existing spots) to edit:
      </div>
      <div
        ref={holder}
        style={{ width: '100%', height: 270, borderRadius: 12, overflow: 'hidden', border: '1px solid #334155' }}
      />
    </div>
  );
}
