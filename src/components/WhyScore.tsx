import type { Lang, ScoredSpot } from '../types';
import { fmtTime } from '../i18n.js';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  lang: Lang;
  t: TFunc;
  entry: ScoredSpot;
  fetchedAt?: string;
};

export default function WhyScore({ lang, t, entry, fetchedAt }: Props) {
  const { score } = entry;
  const parts = score.parts;
  const safetyScore = score.safety_score ?? (score.safetyLevel === 'DANGEROUS' ? 25 : score.safetyLevel === 'CAUTION' ? 68 : 92);
  const biteScore = score.bite_score ?? score.overallScore;
  const heading = lang === 'ar' ? 'تفصيل التقييم' : lang === 'fr' ? 'Détail du score' : 'Score breakdown';
  const rows = [
    { key: 'swell', label: t('detail.partSwell'), val: parts.swell, color: '#2dd4bf' },
    { key: 'wind', label: t('detail.partWind'), val: parts.wind, color: '#38bdf8' },
    { key: 'tide', label: t('detail.partTide'), val: parts.tide, color: '#fbbf24' },
    { key: 'time', label: t('detail.partTime'), val: parts.time, color: '#818cf8' },
  ];

  return (
    <details className="explain-box dx-why">
      <summary>
        <span>{heading}</span>
        <span className="dx-why-pills">
          {t('score.safety')} {safetyScore} · {t('score.bite')} {biteScore}
        </span>
      </summary>
      <div className="dx-why-body">
        <div className="dx-why-grid">
          {rows.map((r) => (
            <div className="dx-why-row" key={r.key}>
              <span className="dx-why-label">{r.label}</span>
              <span className="dx-why-track">
                <i style={{ width: `${Math.max(4, Math.min(100, r.val))}%`, background: r.color }} />
              </span>
              <strong>{r.val}</strong>
            </div>
          ))}
        </div>
        {fetchedAt && (
          <p className="dx-why-time">{t('detail.forecastAt', { time: fmtTime(fetchedAt, lang) })}</p>
        )}
      </div>
    </details>
  );
}
