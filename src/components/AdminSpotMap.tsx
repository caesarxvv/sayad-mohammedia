import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

export default function AdminSpotMap({
  lat,
  lon,
  onPick,
}: {
  lat: number;
  lon: number;
  onPick: (lat: number, lon: number) => void;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;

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
      zoom: 11,
    });
    mapRef.current = map;

    const marker = new maplibregl.Marker({ color: '#0b8778', draggable: true })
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
      marker.remove();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!markerRef.current || !Number.isFinite(lat) || !Number.isFinite(lon)) return;
    markerRef.current.setLngLat([lon, lat]);
  }, [lat, lon]);

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', marginBottom: 6 }}>
        Click anywhere on the map (or drag the pin) to set spot coordinates automatically:
      </div>
      <div
        ref={holder}
        style={{ width: '100%', height: 240, borderRadius: 12, overflow: 'hidden', border: '1px solid #334155' }}
      />
    </div>
  );
}
