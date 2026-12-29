import type { Lang, ScoredSpot } from '../types';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  lang: Lang;
  t: TFunc;
  entry: ScoredSpot;
  fetchedAt?: string | null;
  defaultOpen?: boolean;
};

const L = {
  en: {
    title: 'Score breakdown',
    hint: 'What drives safety & fishing right now',
    safetyLayer: 'Sea safety',
    biteLayer: 'Fishing activity',
    hardCap: 'Safety warning',
    safe: 'Safe',
    caution: 'Caution',
    unsafe: 'Unsafe',
    great: 'Great',
    fair: 'Fair',
    slow: 'Slow',
    okTag: 'OK',
    disclaimer: 'Always check the sea with your own eyes before heading out.',
    labels: {
      swell_margin: 'Swell height',
      period_margin: 'Wave period',
      wind_margin: 'Wind & gusts',
      shore_alignment: 'Wind vs coast',
      access_risk: 'Spot access',
      tide_stage: 'Tide timing',
      solar_window: 'Light & sun',
      sea_temperature: 'Water temp',
      turbidity_rain: 'Water clarity',
      pressure_trend: 'Barometer',
    } as Record<string, string>,
  },
  fr: {
    title: 'Détail de la note',
    hint: 'Ce qui influence la sécurité et la pêche',
    safetyLayer: 'Sécurité en mer',
    biteLayer: 'Activité de pêche',
    hardCap: 'Alerte sécurité',
    safe: 'Sûr',
    caution: 'Prudence',
    unsafe: 'Dangereux',
    great: 'Excellent',
    fair: 'Moyen',
    slow: 'Faible',
    okTag: 'OK',
    disclaimer: 'Vérifiez toujours la mer de vos propres yeux avant de sortir.',
    labels: {
      swell_margin: 'Hauteur de houle',
      period_margin: 'Période des vagues',
      wind_margin: 'Vent & rafales',
      shore_alignment: 'Vent vs côte',
      access_risk: 'Accès au spot',
      tide_stage: 'Phase de marée',
      solar_window: 'Lumière & soleil',
      sea_temperature: 'Temp. de l’eau',
      turbidity_rain: 'Clarté de l’eau',
      pressure_trend: 'Baromètre',
    } as Record<string, string>,
  },
  ar: {
    title: 'تفاصيل التقييم',
    hint: 'أسباب تقييم الأمان ونشاط الصيد الآن',
    safetyLayer: 'أمان البحر',
    biteLayer: 'نشاط الصيد',
    hardCap: 'تحذير أمان',
    safe: 'آمن',
    caution: 'حذر',
    unsafe: 'خطر',
    great: 'ممتاز',
    fair: 'متوسط',
    slow: 'ضعيف',
    okTag: 'جيد',
    disclaimer: 'راقب حالة البحر بعينيك دائماً قبل النزول للصيد.',
    labels: {
      swell_margin: 'ارتفاع الموج',
      period_margin: 'قوة الدوران',
      wind_margin: 'الريح والهبات',
      shore_alignment: 'اتجاه الريح',
      access_risk: 'سهولة الوصول',
      tide_stage: 'توقيت المد',
      solar_window: 'الضوء والشمس',
      sea_temperature: 'حرارة الماء',
      turbidity_rain: 'صفاء الماء',
      pressure_trend: 'الضغط الجوي',
    } as Record<string, string>,
  },
} as const;

/** Clean, human-friendly score breakdown showing Sea Safety checks and Fishing Activity bars. */
export default function WhyScore({ lang, t, entry, defaultOpen = false }: Props) {
  const copy = L[lang] ?? L.en;
  const score = entry.score;
  const band = score.safety_band ?? (score.fishability_status === 'HAZARDOUS' ? 'HAZARDOUS' : score.safetyLevel === 'CAUTION' ? 'CAUTION' : 'SAFE');
  const safetyScore = Math.round(score.safety_score ?? 0);
  const biteScore = Math.round(score.bite_score ?? score.overallScore);
  const safetyFactors = score.safety_factors ?? [];
  const biteFactors = score.bite_factors ?? [];
  const bandClass = band === 'HAZARDOUS' ? 'hazardous' : band === 'CAUTION' ? 'caution' : 'safe';
  const bandLabel = band === 'HAZARDOUS' ? copy.unsafe : band === 'CAUTION' ? copy.caution : copy.safe;
  const biteLabel = biteScore >= 75 ? copy.great : biteScore >= 45 ? copy.fair : copy.slow;

  const content = (
    <div className="why-clean-body">
      {score.hard_caps?.length ? (
        <div className="why-clean-alert" role="alert">
          <strong>⚠ {copy.hardCap}:</strong> {score.hard_caps.map((k) => copy.labels[k] || k).join(' · ')}
        </div>
      ) : null}

      <div className="why-clean-group">
        <div className="why-clean-head">
          <span>{copy.safetyLayer}</span>
          <span className={`why-clean-pill ${bandClass}`}>{bandLabel} · {safetyScore}/100</span>
        </div>
        <div className="why-clean-checks">
          {safetyFactors.map((f) => {
            const penalty = Math.round(f.contribution);
            const tone = penalty <= -15 ? 'bad' : penalty < 0 ? 'warn' : 'ok';
            return (
              <div className={`why-clean-check ${tone}`} key={f.key}>
                <span className="why-clean-dot" aria-hidden="true" />
                <span className="why-clean-name">{copy.labels[f.key] || f.label}</span>
                <span className="why-clean-val">{String(f.value ?? '–')}</span>
                <span className="why-clean-impact" dir="ltr">{penalty < 0 ? `${penalty}` : copy.okTag}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="why-clean-group">
        <div className="why-clean-head">
          <span>{copy.biteLayer}</span>
          <span className={`why-clean-pill ${biteScore >= 75 ? 'safe' : biteScore >= 45 ? 'caution' : 'hazardous'}`}>
            {biteLabel} · {biteScore}/100
          </span>
        </div>
        <div className="why-clean-bars">
          {biteFactors.map((f) => {
            const maxPts = Math.max(1, (f.weight || 0.2) * 100);
            const pct = Math.max(8, Math.min(100, Math.round((f.contribution / maxPts) * 100)));
            const tone = pct >= 72 ? 'ok' : pct >= 45 ? 'warn' : 'bad';
            return (
              <div className="why-clean-bar-row" key={f.key}>
                <div className="why-clean-bar-top">
                  <span>{copy.labels[f.key] || f.label}</span>
                  <small>{String(f.value ?? '–')}</small>
                </div>
                <div className="why-clean-track" aria-hidden="true">
                  <i className={tone} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="why-clean-note">{copy.disclaimer}</p>
    </div>
  );

  if (defaultOpen) {
    return <div className="why-clean-inline">{content}</div>;
  }

  return (
    <details className="why-score">
      <summary>
        <span className="why-summary-main">
          <strong>{copy.title}</strong>
          <small>{copy.hint}</small>
        </span>
        <span className="why-summary-chips" aria-hidden="true">
          <span className={`why-chip safety ${bandClass}`}>{t('score.safety')} {safetyScore}</span>
          <span className="why-chip bite">{t('score.bite')} {biteScore}</span>
        </span>
      </summary>
      {content}
    </details>
  );
}
