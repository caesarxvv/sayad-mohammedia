import { matchHotspots, projectMorocco } from './places';

// Simplified Atlantic + Mediterranean coastline of Morocco (down to Lagouira)
const COAST_COORDS: Array<[number, number]> = [
  [35.08, -2.23], [35.17, -2.93], [35.25, -3.93], [35.62, -5.27],
  [35.85, -5.55], [35.78, -5.81], [35.47, -6.04], [35.19, -6.15],
  [34.88, -6.29], [34.26, -6.67], [34.02, -6.84], [33.85, -7.04],
  [33.70, -7.39], [33.59, -7.62], [33.25, -8.50], [32.73, -9.03],
  [32.30, -9.24], [31.51, -9.77], [30.42, -9.60], [29.58, -10.04],
  [29.38, -10.17], [28.44, -11.10], [27.94, -12.92], [27.15, -13.20],
  [26.12, -14.48], [23.71, -15.93], [20.85, -17.09],
  // Inland eastern border back to Saidia for soft silhouette fill
  [21.30, -13.00], [26.00, -8.67], [27.67, -8.67], [29.70, -5.50],
  [32.00, -1.20], [34.80, -1.70], [35.08, -2.23],
];

const SILHOUETTE_PATH = COAST_COORDS
  .map(([lat, lon], i) => {
    const { x, y } = projectMorocco(lat, lon);
    return `${i === 0 ? 'M' : 'L'}${x},${y}`;
  })
  .join(' ') + ' Z';

export default function MoroccoMap({ hotspots, hotspotLabel }: { hotspots: string[]; hotspotLabel: string }) {
  const points = matchHotspots(hotspots);
  const featured = points[0];

  return (
    <div className="enc-map-wrap" aria-hidden="true">
      {featured && (
        <div className="enc-map-caption">
          <span>{hotspotLabel} — <strong>{featured.label}</strong></span>
          <span className="enc-map-dot-legend" />
        </div>
      )}
      <svg viewBox="0 0 360 440" className="enc-map-svg" role="img" aria-label="Morocco coastline">
        <path d={SILHOUETTE_PATH} className="enc-map-land" />
        {points.map((pt, idx) => (
          <g key={pt.key} transform={`translate(${pt.x}, ${pt.y})`}>
            {idx === 0 && <circle r="8" className="enc-map-ring" />}
            <circle r={idx === 0 ? 4 : 3} className="enc-map-dot" />
          </g>
        ))}
      </svg>
    </div>
  );
}
