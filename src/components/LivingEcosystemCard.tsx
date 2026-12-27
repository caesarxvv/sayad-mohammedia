import { useMemo, useState } from 'react';
import type { Lang, Spot } from '../types';
import { computeLivingSnapshot, logLocalBlankReport } from '../utils/livingSystem';

const COPY: Record<Lang, {
  title: string;
  energy: string;
  depth: string;
  baitsTitle: string;
  blankBtn: string;
  blankDone: string;
  confLabel: Record<'verified' | 'high' | 'moderate' | 'low', string>;
}> = {
  en: {
    title: 'Living Spot Intelligence',
    energy: 'Swell Energy',
    depth: 'Depth',
    baitsTitle: 'Best Moroccan Baits Here',
    blankBtn: 'Log No Bite (calibrates accuracy)',
    blankDone: 'No-bite logged — thanks for sharpening this spot',
    confLabel: {
      verified: 'Verified data',
      high: 'High confidence',
      moderate: 'Model + Biology',
      low: 'Estimated',
    },
  },
  fr: {
    title: 'Intelligence vivante du spot',
    energy: 'Énergie houle',
    depth: 'Profondeur',
    baitsTitle: 'Meilleurs appâts marocains ici',
    blankBtn: 'Signaler aucune touche (améliore la précision)',
    blankDone: 'Signalement enregistré — merci',
    confLabel: {
      verified: 'Données vérifiées',
      high: 'Haute confiance',
      moderate: 'Modèle + Biologie',
      low: 'Estimé',
    },
  },
  ar: {
    title: 'الذكاء الحي للموقع',
    energy: 'طاقة الموج',
    depth: 'العمق',
    baitsTitle: 'أفضل الطعوم المغربية هنا',
    blankBtn: 'تسجيل عدم وجود أكل (يرفع دقة التوقع)',
    blankDone: 'تم تسجيل الملاحظة — شكراً لتحسين الدقة',
    confLabel: {
      verified: 'بيانات موثقة',
      high: 'ثقة عالية',
      moderate: 'نموذج + بيولوجيا',
      low: 'تقديري',
    },
  },
};

export default function LivingEcosystemCard({
  spot,
  topSpecies,
  swellM,
  periodS,
  windKmh,
  tideState,
  depthM,
  catchReports,
  lang,
}: {
  spot: Spot;
  topSpecies?: Record<string, any> | null;
  swellM: number;
  periodS: number;
  windKmh: number;
  tideState: string;
  depthM: number | null;
  catchReports: number;
  lang: Lang;
}) {
  const c = COPY[lang] ?? COPY.en;
  const [blankLogged, setBlankLogged] = useState(false);

  const snapshot = useMemo(
    () =>
      computeLivingSnapshot({
        spot,
        topSpecies,
        swellM,
        periodS,
        windKmh,
        tideState,
        depthM,
        catchReports,
      }),
    [spot, topSpecies, swellM, periodS, windKmh, tideState, depthM, catchReports, blankLogged]
  );

  const confColor =
    snapshot.confidence === 'verified'
      ? { bg: '#dcfce7', fg: '#166534' }
      : snapshot.confidence === 'high'
        ? { bg: '#e0f2fe', fg: '#075985' }
        : snapshot.confidence === 'moderate'
          ? { bg: '#fef3c7', fg: '#92400e' }
          : { bg: '#f1f5f9', fg: '#475569' };

  return (
    <section
      style={{
        marginTop: 14,
        background: '#ffffff',
        border: '1px solid rgba(15, 28, 46, 0.08)',
        borderRadius: 16,
        padding: 14,
        display: 'grid',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div>
          <div style={{ fontSize: '0.94rem', fontWeight: 700, color: '#14212e' }}>{c.title}</div>
          <div style={{ fontSize: '0.78rem', color: '#5c6f82' }}>
            {snapshot.terrain.label[lang]} · {c.energy}: {snapshot.terrain.waveEnergy}
            {depthM != null ? ` · ${c.depth}: ${depthM.toFixed(1)} m` : ''}
          </div>
        </div>
        <span
          style={{
            fontSize: '0.72rem',
            fontWeight: 700,
            padding: '4px 10px',
            borderRadius: 999,
            background: confColor.bg,
            color: confColor.fg,
          }}
        >
          {c.confLabel[snapshot.confidence]}
        </span>
      </div>

      {snapshot.pulses.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {snapshot.pulses.map((p) => (
            <span
              key={p.id}
              style={{
                fontSize: '0.76rem',
                fontWeight: 600,
                padding: '5px 10px',
                borderRadius: 999,
                background: p.tone === 'good' ? '#ecfdf5' : p.tone === 'warn' ? '#fef2f2' : '#f0f9ff',
                color: p.tone === 'good' ? '#047857' : p.tone === 'warn' ? '#b91c1c' : '#0369a1',
                border: '1px solid rgba(15, 28, 46, 0.06)',
              }}
            >
              {p.label[lang]}
            </span>
          ))}
        </div>
      )}

      <div>
        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: 8 }}>{c.baitsTitle}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
          {snapshot.recommendedBaits.map((b) => (
            <div
              key={b.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 10px',
                borderRadius: 12,
                background: '#f8fafc',
                border: '1px solid rgba(15, 28, 46, 0.06)',
              }}
            >
              <img
                src={b.image}
                alt={b.name[lang]}
                style={{ width: 42, height: 42, objectFit: 'contain', flexShrink: 0 }}
                loading="lazy"
              />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#14212e', lineHeight: 1.2 }}>
                  {b.name[lang]}
                </div>
                <div style={{ fontSize: '0.68rem', color: '#5c6f82' }}>
                  {b.codes} · {b.score}%
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        disabled={blankLogged}
        onClick={() => {
          logLocalBlankReport(spot.id);
          setBlankLogged(true);
        }}
        style={{
          justifySelf: 'start',
          fontSize: '0.76rem',
          fontWeight: 600,
          padding: '6px 12px',
          borderRadius: 10,
          border: '1px solid rgba(15, 28, 46, 0.14)',
          background: blankLogged ? '#f0fdf4' : '#ffffff',
          color: blankLogged ? '#166534' : '#334155',
          cursor: blankLogged ? 'default' : 'pointer',
        }}
      >
        {blankLogged ? `✓ ${c.blankDone}` : c.blankBtn}
      </button>
    </section>
  );
}
