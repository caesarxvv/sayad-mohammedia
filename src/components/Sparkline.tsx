import { useId } from 'react';

type Props = {
  values: number[];
  offset: number;
  color: string;
  label: string;
  valueText: string;
  onClickOffset?: (offset: number) => void;
  height?: number;
};

const W = 320;

/** Small responsive area chart. Clicking it moves the forecast timeline to that hour. */
export default function Sparkline({ values, offset, color, label, valueText, onClickOffset, height = 44 }: Props) {
  const gradId = useId().replace(/:/g, '');
  const clean = values.length ? values : [0, 0];
  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const span = max - min || 1;
  const padX = 3;
  const padY = 5;
  const innerW = W - padX * 2;
  const innerH = height - padY * 2;
  const xAt = (i: number) => padX + (clean.length <= 1 ? 0 : (i / (clean.length - 1)) * innerW);
  const yAt = (v: number) => padY + (1 - (v - min) / span) * innerH;

  const line = clean.map((v, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
  const area = `${line} L${xAt(clean.length - 1).toFixed(1)},${height - padY} L${padX},${height - padY} Z`;
  const i = Math.max(0, Math.min(clean.length - 1, Math.round(offset)));
  const cx = xAt(i);
  const cy = yAt(clean[i] ?? 0);

  const handleClick = (ev: React.MouseEvent<SVGSVGElement>) => {
    if (!onClickOffset) return;
    const rect = ev.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
    onClickOffset(Math.round(ratio * (clean.length - 1)));
  };

  return (
    <div className="spark-row">
      <div className="spark-head">
        <span className="spark-label">{label}</span>
        <span className="spark-value" style={{ color }}>
          {valueText}
        </span>
      </div>
      <svg
        className={`spark-svg${onClickOffset ? ' clickable' : ''}`}
        viewBox={`0 0 ${W} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${label}: ${valueText}`}
        onClick={handleClick}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.34" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#${gradId})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <line x1={cx} y1="0" x2={cx} y2={height} stroke="rgba(226,232,240,0.35)" strokeWidth="1" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
        <circle cx={cx} cy={cy} r="3.4" fill="#f8fafc" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}
