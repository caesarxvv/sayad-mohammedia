import type { Lang, ScoredSpot } from '../types';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  lang: Lang;
  t: TFunc;
  entry: ScoredSpot;
  fetchedAt?: string | null;
};

const L = {
  en: {
    title: 'Why this score?',
    hint: 'Exact inputs, weights and forecast hour',
    safetyLayer: 'Sea safety',
    biteLayer: 'Fish bite activity',
    factor: 'Factor',
    input: 'Input',
    weight: 'Weight',
    points: 'Points',
    base: 'Start',
    total: 'Result',
    hardCap: 'Hard safety cap',
    noCap: 'No hard cap fired. Weights below apply.',
    scrape: 'Safety starts at 100 and loses points for each risk. It never uses bite activity.',
    biteNote: 'Bite is a weighted sum of five factors. It never uses sea safety.',
    inputs: 'Exact inputs',
    species: 'Species match',
    speciesNote: 'Ranked from month, water temperature, bottom type, tide stage and time of day.',
    offshore: 'Marine values come from an offshore model with about 5–8 km grid resolution. Near-shore waves can differ.',
    generated: 'Generated',
    disclaimer: 'Not for navigation. Check the sea with your own eyes before you go out.',
    safetyLabels: {
      swell_margin: 'Swell vs safe limit',
      period_margin: 'Period vs safe limit',
      wind_margin: 'Wind and gusts',
      shore_alignment: 'Wind vs shore face',
      access_risk: 'Access risk',
      tide_stage: 'Tide stage alignment',
      solar_window: 'Dawn / dusk solar window',
      sea_temperature: 'Sea surface temperature',
      turbidity_rain: 'Turbidity / post-rain',
      pressure_trend: 'Pressure trend (3 h)',
    } as Record<string, string>,
  },
  fr: {
    title: 'Pourquoi ce score ?',
    hint: 'Entrées exactes, poids et heure de prévision',
    safetyLayer: 'Sécurité en mer',
    biteLayer: 'Activité de morsure',
    factor: 'Facteur',
    input: 'Entrée',
    weight: 'Poids',
    points: 'Points',
    base: 'Départ',
    total: 'Résultat',
    hardCap: 'Plafond de sécurité',
    noCap: "Aucun plafond dur déclenché. Les poids ci-dessous s'appliquent.",
    scrape: "La sécurité part de 100 et perd des points par risque. Elle n'utilise jamais l'activité de morsure.",
    biteNote: "La morsure est une somme pondérée de cinq facteurs. Elle n'utilise jamais la sécurité en mer.",
    inputs: 'Entrées exactes',
    species: 'Correspondance des espèces',
    speciesNote: 'Classées selon le mois, la température, le fond, la marée et l’heure.',
    offshore: 'Les valeurs marines viennent d’un modèle au large avec une résolution de 5–8 km environ. Les vagues près du bord peuvent différer.',
    generated: 'Généré',
    disclaimer: 'Pas pour la navigation. Vérifiez la mer vous-même avant de sortir.',
    safetyLabels: {
      swell_margin: 'Houle vs limite sûre',
      period_margin: 'Période vs limite sûre',
      wind_margin: 'Vent et rafales',
      shore_alignment: 'Vent vs orientation du bord',
      access_risk: "Risque d'accès",
      tide_stage: 'Marée vs meilleur moment',
      solar_window: 'Fenêtre aube / crépuscule',
      sea_temperature: 'Température de la mer',
      turbidity_rain: 'Turbidité / pluie récente',
      pressure_trend: 'Tendance de pression (3 h)',
    } as Record<string, string>,
  },
  ar: {
    title: 'لماذا هذه النتيجة؟',
    hint: 'المدخلات والأوزان وساعة التوقع',
    safetyLayer: 'أمان البحر',
    biteLayer: 'نشاط عض السمك',
    factor: 'العامل',
    input: 'المدخل',
    weight: 'الوزن',
    points: 'النقاط',
    base: 'البداية',
    total: 'النتيجة',
    hardCap: 'حد أمان إجباري',
    noCap: 'لم يعمل أي حد إجباري. الأوزان تحت تنطبق.',
    scrape: 'الأمان يبدأ من 100 ويفقد نقاطا لكل خطر. لا يستعمل نشاط العض أبدا.',
    biteNote: 'نشاط العض مجموع موزون لخمسة عوامل. لا يستعمل أمان البحر أبدا.',
    inputs: 'المدخلات الدقيقة',
    species: 'مطابقة الأنواع',
    speciesNote: 'مرتبة حسب الشهر وحرارة الماء ونوع القاع وحالة المد ووقت اليوم.',
    offshore: 'قيم البحر من نموذج بعيد المدى بدقة شبكة 5–8 كم تقريبا. الأمواج قرب الشاطئ قد تختلف.',
    generated: 'وقت التوليد',
    disclaimer: 'ليس للملاحة. راقب البحر بعينيك قبل الخروج.',
    safetyLabels: {
      swell_margin: 'المد مقابل الحد الآمن',
      period_margin: 'الدوران مقابل الحد الآمن',
      wind_margin: 'الريح والهبات',
      shore_alignment: 'الريح مقابل اتجاه الساحل',
      access_risk: 'خطر الوصول',
      tide_stage: 'ملاءمة مرحلة المد',
      solar_window: 'وقت الفجر / الغروب',
      sea_temperature: 'حرارة سطح البحر',
      turbidity_rain: 'العكارة / المطر الأخير',
      pressure_trend: 'اتجاه الضغط (3 ساعات)',
    } as Record<string, string>,
  },
} as const;

function signed(n: number): string {
  const v = Math.round(n * 10) / 10;
  return `${v > 0 ? '+' : ''}${v}`;
}

/** Expandable drawer that shows how sea safety, bite activity and species rank were computed. */
export default function WhyScore({ lang, t, entry, fetchedAt }: Props) {
  const copy = L[lang] ?? L.en;
  const score = entry.score;
  const band = score.safety_band ?? (score.fishability_status === 'HAZARDOUS' ? 'HAZARDOUS' : score.safetyLevel === 'CAUTION' ? 'CAUTION' : 'SAFE');
  const safetyFactors = score.safety_factors ?? [];
  const biteFactors = score.bite_factors ?? [];
  const inputs = score.inputs ?? {};
  const species = score.species_match ?? score.activeSpecies ?? [];
  const bandClass = band === 'HAZARDOUS' ? 'hazardous' : band === 'CAUTION' ? 'caution' : 'safe';
  const generated = fetchedAt || new Date().toISOString();

  return (
    <details className="why-score">
      <summary>
        <span className="why-summary-main">
          <strong>{t('score.why')}</strong>
          <small>{t('score.whyHint')}</small>
        </span>
        <span className="why-summary-chips" aria-hidden="true">
          <span className={`why-chip safety ${bandClass}`}>{t('score.safety')} {score.safety_score ?? '–'}</span>
          <span className="why-chip bite">{t('score.bite')} {score.bite_score ?? score.overallScore}</span>
        </span>
      </summary>

      <div className="why-body">
        <div className="why-layer">
          <div className="why-layer-head">
            <strong>{copy.safetyLayer} <span>{score.safety_score ?? '–'}/100</span></strong>
            <span className={`why-band ${bandClass}`}>{band}</span>
          </div>
          <p className="why-note">{copy.scrape}</p>
          {score.hard_caps?.length ? (
            <div className="why-cap" role="alert">
              <strong>{copy.hardCap}:</strong> {score.hard_caps.map((k) => copy.safetyLabels[k] || k).join(' · ')}
            </div>
          ) : (
            <p className="why-ok">{copy.noCap}</p>
          )}
          <div className="why-table" role="table" aria-label={copy.safetyLayer}>
            <div className="why-row why-row-head" role="row">
              <span>{copy.factor}</span><span>{copy.input}</span><span>{copy.points}</span>
            </div>
            <div className="why-row" role="row">
              <span>{copy.base}</span><span>100</span><span>100</span>
            </div>
            {safetyFactors.map((f) => (
              <div className="why-row" role="row" key={f.key}>
                <span title={f.key}>{copy.safetyLabels[f.key] || f.label}</span>
                <span>{String(f.value ?? '–')}</span>
                <span className={f.contribution < 0 ? 'neg' : f.contribution > 0 ? 'pos' : ''}>{signed(f.contribution)}</span>
              </div>
            ))}
            <div className="why-row why-row-total" role="row">
              <span>{copy.total}</span><span />
              <span>{score.safety_score ?? '–'}</span>
            </div>
          </div>
        </div>

        <div className="why-layer">
          <div className="why-layer-head">
            <strong>{copy.biteLayer} <span>{score.bite_score ?? score.overallScore}/100</span></strong>
          </div>
          <p className="why-note">{copy.biteNote}</p>
          <div className="why-table" role="table" aria-label={copy.biteLayer}>
            <div className="why-row why-row-head" role="row">
              <span>{copy.factor}</span><span>{copy.weight} · {copy.input}</span><span>{copy.points}</span>
            </div>
            {biteFactors.map((f) => (
              <div className="why-row" role="row" key={f.key} title={f.note}>
                <span>{copy.safetyLabels[f.key] || f.label}</span>
                <span>{Math.round(f.weight * 100)}% · {String(f.value ?? '–')}</span>
                <span className="pos">{signed(f.contribution)}</span>
              </div>
            ))}
            <div className="why-row why-row-total" role="row">
              <span>{copy.total}</span><span />
              <span>{score.bite_score ?? score.overallScore}</span>
            </div>
          </div>
        </div>

        <div className="why-layer">
          <div className="why-layer-head"><strong>{copy.species}</strong></div>
          <p className="why-note">{copy.speciesNote}</p>
          <ol className="why-species">
            {species.slice(0, 5).map((s: any) => (
              <li key={s.speciesId}>
                <div className="why-species-top">
                  <strong>{s.nameAr || s.name}</strong>
                  <span>{s.score}/100</span>
                </div>
                <small>
                  {[s.nameDarija, s.scientific].filter(Boolean).join(' · ')}
                </small>
                {(s.baitTags?.length || s.rigTags?.length) ? (
                  <div className="why-tags">
                    {(s.baitTags || []).map((b: string, i: number) => <span key={`b${i}`}>{b}</span>)}
                    {(s.rigTags || []).map((r: string, i: number) => <span className="rig" key={`r${i}`}>{r}</span>)}
                  </div>
                ) : null}
              </li>
            ))}
          </ol>
        </div>

        <div className="why-layer why-inputs">
          <div className="why-layer-head"><strong>{copy.inputs}</strong></div>
          <dl>
            {Object.entries(inputs).map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v == null ? '–' : String(v)}</dd></div>
            ))}
          </dl>
          <p className="why-meta">
            {copy.generated}: {new Date(generated).toISOString().replace('T', ' ').slice(0, 16)} UTC · {entry.spot.cell_id || '—'}
          </p>
        </div>

        <p className="why-disclaimer">{copy.offshore} {copy.disclaimer}</p>
      </div>
    </details>
  );
}
