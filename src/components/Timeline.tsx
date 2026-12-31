import type { FlowLayerMode, Lang } from '../types';
import { fmtDateTime, fmtTime } from '../i18n.js';
import { SWELL_COLORS, WIND_COLORS } from '../particles/FlowParticleLayer';
import { DEPTH_LEGEND_GRADIENT, DEPTH_LEGEND_TICKS } from '../utils/bathymetry';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  lang: Lang;
  t: TFunc;
  times: string[];
  offset: number;
  onChange: (offset: number) => void;
  layerMode: FlowLayerMode;
};

function dayDiff(iso: string, baseDate: string): number {
  const a = Date.parse(`${baseDate}T00:00:00Z`);
  const b = Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

/** Bottom timeline: Now → +72 h scrubber with a gradient legend for the active map layer. */
export default function Timeline({ lang, t, times, offset, onChange, layerMode }: Props) {
  const max = Math.max(1, Math.min(72, times.length - 1));
  const safeOffset = Math.max(0, Math.min(max, offset));
  const iso = times[safeOffset] ?? times[0] ?? '';
  const baseDate = (times[0] ?? '').slice(0, 10);
  const day = iso && baseDate ? dayDiff(iso, baseDate) : 0;
  const dayName = day <= 0 ? t('timeline.today') : day === 1 ? t('timeline.tomorrow') : t('timeline.dayAfter');
  const pct = (safeOffset / max) * 100;

  const isWind = layerMode === 'wind';
  const isDepth = layerMode === 'depth';
  const isFish = layerMode === 'fish';
  const colors = isWind ? WIND_COLORS : SWELL_COLORS;
  const legendTitle = isFish
    ? (lang === 'ar' ? 'حركة السمك الساحلي' : lang === 'fr' ? 'Mouvement côtier' : 'Coastal fish flow')
    : isDepth
      ? (lang === 'ar' ? 'عمق القاع (م)' : lang === 'fr' ? 'Profondeur du fond (m)' : 'Seabed depth (m)')
      : isWind
        ? t('legend.wind')
        : t('legend.swell');
  const ticks: Array<string | number> = isFish
    ? (lang === 'ar' ? ['صخور', 'شاطئ/مصب', 'أعماق'] : lang === 'fr' ? ['Récif', 'Surf/Oued', 'Pélag.'] : ['Reef', 'Surf/Oued', 'Pelagic'])
    : isDepth
      ? DEPTH_LEGEND_TICKS
      : isWind
        ? [0, 10, 20, 30, 50, 70]
        : [0, 0.5, 1, 1.5, 2, 3, 4];

  const barBg = isFish
    ? 'linear-gradient(90deg, #f59e0b 0%, #f59e0b 33%, #06b6d4 33%, #06b6d4 66%, #a855f7 66%, #a855f7 100%)'
    : isDepth
      ? DEPTH_LEGEND_GRADIENT.relief
      : `linear-gradient(90deg, ${colors
          .map((c, i) => `${c} ${(i / colors.length) * 100}% ${((i + 1) / colors.length) * 100}%`)
          .join(', ')})`;

  const marks = [
    { at: 0, label: t('timeline.now') },
    { at: Math.min(24, max), label: `+24h` },
    { at: Math.min(48, max), label: `+48h` },
    { at: max, label: `+${max}h` },
  ];

  return (
    <section className="timeline card glass" aria-label={t('timeline.title')}>
      <div className="timeline-head">
        <div className="timeline-when">
          <span className="timeline-kicker">{t('timeline.forecastFor')}</span>
          <strong>{iso ? fmtDateTime(iso, lang) : '—'}</strong>
          <span className="timeline-day">{dayName}</span>
          <span className={`timeline-rel${safeOffset === 0 ? ' now' : ''}`}>
            {safeOffset === 0 ? t('timeline.now') : t('timeline.inHours', { h: safeOffset })}
          </span>
        </div>

        {layerMode !== 'off' ? (
          <div className="flow-legend" aria-label={legendTitle}>
            <span className="flow-legend-title">{legendTitle}</span>
            <div className="flow-bar" style={{ background: barBg }} />
            <div className="flow-ticks" dir="ltr">
              {ticks.map((v) => (
                <span key={String(v)}>{v}</span>
              ))}
            </div>
          </div>
        ) : (
          <div className="flow-off-note">{t('layer.off')}</div>
        )}
      </div>

      <div className="timeline-controls" dir="ltr">
        <button type="button" className={`now-btn${safeOffset === 0 ? ' active' : ''}`} onClick={() => onChange(0)} disabled={!times.length}>
          {t('btn.now')}
        </button>
        <div className="slider-wrap">
          <input
            className="timeline-range"
            type="range"
            min={0}
            max={max}
            step={1}
            value={safeOffset}
            style={{ ['--pct' as string]: `${pct}%` }}
            onChange={(e) => onChange(Number(e.target.value))}
            disabled={!times.length}
            aria-label={t('timeline.slider')}
            aria-valuetext={iso ? fmtDateTime(iso, lang) : ''}
          />
          <div className="range-marks" aria-hidden="true">
            {marks.map((m, i) => (
              <span key={`${m.label}-${i}`} style={{ left: `${(m.at / max) * 100}%` }}>
                {m.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="timeline-foot">
        <span className="timeline-now-time">{fmtTime(iso, lang)} · {iso.slice(0, 10)}</span>
        <span className="timeline-attrib">Imagery © Google · Bathymetry © Open Waters · Forecast © Open-Meteo</span>
      </div>
    </section>
  );
}

