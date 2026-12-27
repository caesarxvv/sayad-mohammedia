import { useEffect, useMemo, useState } from 'react';
import type { Lang } from '../../types';
import { matchMoroccanBaits } from '../../utils/livingSystem';
import { trBioTag, trPrey } from './i18n';

interface DeepSpeciesData {
  id: string;
  slug?: string;
  wikipedia_url?: string;
  wikidata_id?: string;
  revision_date?: string;
  taxonomy?: { family?: string | null; genus?: string | null };
  conservation?: { iucn_code?: string | null; iucn_label?: string | null };
  metrics?: {
    max_length_cm?: number | null;
    typical_length_cm?: number | null;
    max_weight_kg?: number | null;
    depth_min_m?: number | null;
    depth_max_m?: number | null;
    word_count?: number | null;
  };
  tags?: {
    diet_type?: string | null;
    activity_cycle?: string | null;
    social_behavior?: string | null;
    water_zones?: string[];
    has_hazard_note?: boolean;
  };
  prey_items?: string[];
  app_card?: {
    quick_summary?: string | null;
    how_to_spot?: string | null;
    where_it_lives?: string | null;
    depth_range?: string | null;
    max_size?: string | null;
    how_it_lives?: string | null;
    what_it_eats?: string | null;
    how_it_eats_bait?: string | null;
    safety_note?: string | null;
    fishing_food_value?: string | null;
  };
  wiki_sections?: Record<string, string>;
}

const SECTION_LABELS: Record<string, Record<Lang, string>> = {
  lead: { en: 'Overview', fr: 'Aperçu', ar: 'نظرة عامة' },
  description: { en: 'Physical Description', fr: 'Description physique', ar: 'الوصف الجسدي' },
  distribution: { en: 'Distribution & Range', fr: 'Distribution géographique', ar: 'الانتشار الجغرافي' },
  habitat: { en: 'Habitat & Seabed', fr: 'Habitat & fonds marins', ar: 'الموئل والقاع البحري' },
  ecology_behavior: { en: 'Ecology & Behavior', fr: 'Écologie & comportement', ar: 'السلوك والبيئة' },
  diet_feeding: { en: 'Diet & Feeding Habits', fr: 'Alimentation & chasse', ar: 'الغذاء وطريقة الأكل' },
  reproduction: { en: 'Reproduction & Spawning', fr: 'Reproduction & ponte', ar: 'التكاثر وموسم التفريخ' },
  predators_parasites: { en: 'Predators & Parasites', fr: 'Prédateurs & parasites', ar: 'المفترسات والطفيليات' },
  fisheries: { en: 'Fisheries & Food Value', fr: 'Pêche & valeur culinaire', ar: 'الصيد والقيمة الغذائية' },
  conservation_notes: { en: 'Conservation Notes', fr: 'Statut de conservation', ar: 'ملاحظات الحماية' },
  etymology_taxonomy: { en: 'Taxonomy & Naming', fr: 'Taxonomie & nom', ar: 'التصنيف وأصل الاسم' },
};

const COPY: Record<Lang, {
  title: string;
  zones: string;
  baitsTitle: string;
  prey: string;
  spot: string;
  habitat: string;
  lives: string;
  eats: string;
  value: string;
  hazard: string;
  deepTitle: string;
  sourceNote: string;
}> = {
  en: {
    title: 'Angler Intelligence & Biology',
    zones: 'Water Zones',
    baitsTitle: 'Best Moroccan Baits (Prey Match)',
    prey: 'Natural Prey',
    spot: 'How to Identify',
    habitat: 'Where It Lives',
    lives: 'Behavior & Movement',
    eats: 'How It Eats Bait',
    value: 'Fishing & Table Value',
    hazard: 'Handling Hazard',
    deepTitle: 'Full Field Notes & Reference',
    sourceNote: 'Reference data enriched from Wikipedia',
  },
  fr: {
    title: 'Guide pêcheur & biologie',
    zones: 'Zones de vie',
    baitsTitle: 'Meilleurs appâts marocains (proies naturelles)',
    prey: 'Proies naturelles',
    spot: 'Comment l’identifier',
    habitat: 'Où le trouver',
    lives: 'Comportement & déplacements',
    eats: 'Comportement sur l’appât',
    value: 'Pêche & valeur culinaire',
    hazard: 'Attention manipulation',
    deepTitle: 'Notes complètes & références',
    sourceNote: 'Données enrichies depuis Wikipédia',
  },
  ar: {
    title: 'دليل الصياد والبيولوجيا الكامل',
    zones: 'مناطق التواجد',
    baitsTitle: 'أفضل الطعوم المغربية (مطابقة الغذاء الطبيعي)',
    prey: 'الغذاء الطبيعي',
    spot: 'كيف تتعرف عليه',
    habitat: 'أين يعيش',
    lives: 'السلوك والحركة',
    eats: 'كيف يهاجم الطعم',
    value: 'قيمة الصيد والأكل',
    hazard: 'حذر عند التعامل',
    deepTitle: 'المعلومات الميدانية الكاملة والمرجع',
    sourceNote: 'بيانات معرفية مستخلصة من ويكيبيديا',
  },
};

export default function SpeciesDeepGuide({
  species,
  lang,
}: {
  species: Record<string, any>;
  lang: Lang;
}) {
  const c = COPY[lang] ?? COPY.en;
  const [deep, setDeep] = useState<DeepSpeciesData | null>(null);

  useEffect(() => {
    let active = true;
    setDeep(null);
    fetch(`/data/species/${encodeURIComponent(species.id)}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) setDeep(data as DeepSpeciesData);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [species.id]);

  const family = deep?.taxonomy?.family || species.family;
  const genus = deep?.taxonomy?.genus || species.genus;
  const iucnCode = deep?.conservation?.iucn_code || species.iucnCode;
  const iucnLabel = deep?.conservation?.iucn_label || species.iucnLabel;
  const hasHazard = Boolean(deep?.tags?.has_hazard_note ?? species.hasHazardNote);
  const dietType = (deep?.tags?.diet_type && deep.tags.diet_type !== 'Unspecified' ? deep.tags.diet_type : species.dietType) || null;
  const activityCycle = (deep?.tags?.activity_cycle && deep.tags.activity_cycle !== 'Unspecified' ? deep.tags.activity_cycle : species.activityCycle) || null;
  const socialBehavior = (deep?.tags?.social_behavior && deep.tags.social_behavior !== 'Unspecified' ? deep.tags.social_behavior : species.socialBehavior) || null;
  const maxLengthCm = deep?.metrics?.max_length_cm ?? species.maxLengthCm ?? null;
  const maxWeightKg = deep?.metrics?.max_weight_kg ?? species.maxWeightKg ?? null;
  const depthMinM = deep?.metrics?.depth_min_m ?? species.depthMinM ?? null;
  const depthMaxM = deep?.metrics?.depth_max_m ?? species.depthMaxM ?? null;
  const waterZones: string[] = (deep?.tags?.water_zones?.length ? deep.tags.water_zones : species.waterZones) || [];
  const preyItems: string[] = (deep?.prey_items?.length ? deep.prey_items : species.preyItems) || [];
  const card = deep?.app_card || {};

  const matchedBaits = useMemo(() => {
    const hab = `${species.habitat || ''} ${waterZones.join(' ')}`.toLowerCase();
    const kind = /rock|reef/.test(hab) ? 'rocky' : /estuar|lagoon/.test(hab) ? 'estuary' : /sand|surf/.test(hab) ? 'sandy' : 'mixed';
    return matchMoroccanBaits(
      { preyItems, dietType, appCard: card, habitat: species.habitat },
      kind
    );
  }, [preyItems, dietType, card, species.habitat, waterZones]);

  const sections = Object.entries(deep?.wiki_sections || {}).filter(
    ([k, v]) => k !== 'lead' && typeof v === 'string' && v.trim().length > 0
  );

  const infoCards: Array<{ label: string; text: string }> = [];
  if (card.how_to_spot) infoCards.push({ label: c.spot, text: card.how_to_spot });
  if (card.where_it_lives) infoCards.push({ label: c.habitat, text: card.where_it_lives });
  if (card.how_it_lives) infoCards.push({ label: c.lives, text: card.how_it_lives });
  if (card.how_it_eats_bait) infoCards.push({ label: c.eats, text: card.how_it_eats_bait });
  if (card.fishing_food_value) infoCards.push({ label: c.value, text: card.fishing_food_value });

  if (!iucnCode && !dietType && !waterZones.length && !preyItems.length && !infoCards.length && !sections.length) {
    return null;
  }

  return (
    <section className="enc-season-box" style={{ display: 'grid', gap: 14, marginTop: 14 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div>
          <div className="enc-season-label" style={{ margin: 0 }}>
            {c.title}
            {family ? ` · ${family}` : ''}
            {genus ? ` (${genus})` : ''}
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {iucnCode && (
            <span
              style={{
                fontSize: '0.74rem',
                fontWeight: 700,
                padding: '3px 9px',
                borderRadius: 999,
                background: iucnCode === 'CR' || iucnCode === 'EN' ? '#fee2e2' : iucnCode === 'VU' || iucnCode === 'NT' ? '#fef3c7' : '#dcfce7',
                color: iucnCode === 'CR' || iucnCode === 'EN' ? '#b91c1c' : iucnCode === 'VU' || iucnCode === 'NT' ? '#92400e' : '#166534',
              }}
            >
              {lang === 'ar' ? 'الحماية:' : 'IUCN:'} {trBioTag(iucnLabel || iucnCode, lang)}
            </span>
          )}
          {hasHazard && (
            <span
              style={{
                fontSize: '0.74rem',
                fontWeight: 700,
                padding: '3px 9px',
                borderRadius: 999,
                background: '#ffedd5',
                color: '#c2410c',
              }}
            >
              ⚠ {c.hazard}
            </span>
          )}
        </div>
      </div>

      {/* Key metrics pills */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {dietType && <span className="enc-nav-btn" style={{ padding: '4px 10px', fontSize: '0.78rem', cursor: 'default' }}>🍽 {trBioTag(dietType, lang)}</span>}
        {activityCycle && <span className="enc-nav-btn" style={{ padding: '4px 10px', fontSize: '0.78rem', cursor: 'default' }}>🕒 {trBioTag(activityCycle, lang)}</span>}
        {socialBehavior && <span className="enc-nav-btn" style={{ padding: '4px 10px', fontSize: '0.78rem', cursor: 'default' }}>🐟 {trBioTag(socialBehavior, lang)}</span>}
        {maxLengthCm != null && (
          <span className="enc-nav-btn" style={{ padding: '4px 10px', fontSize: '0.78rem', cursor: 'default' }}>
            📏 {lang === 'ar' ? `حتى ${maxLengthCm} سم` : lang === 'fr' ? `${maxLengthCm} cm max` : `${maxLengthCm} cm max`}
          </span>
        )}
        {maxWeightKg != null && (
          <span className="enc-nav-btn" style={{ padding: '4px 10px', fontSize: '0.78rem', cursor: 'default' }}>
            ⚖ {lang === 'ar' ? `حتى ${maxWeightKg} كلغ` : lang === 'fr' ? `${maxWeightKg} kg max` : `${maxWeightKg} kg max`}
          </span>
        )}
        {depthMinM != null && depthMaxM != null && (
          <span className="enc-nav-btn" style={{ padding: '4px 10px', fontSize: '0.78rem', cursor: 'default' }}>
            🌊 {depthMinM}–{depthMaxM} {lang === 'ar' ? 'م' : 'm'}
          </span>
        )}
      </div>

      {/* Water zones */}
      {waterZones.length > 0 && (
        <div style={{ display: 'grid', gap: 6 }}>
          <strong style={{ fontSize: '0.8rem', color: '#334155' }}>{c.zones}</strong>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {waterZones.map((z) => (
              <span
                key={z}
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  padding: '4px 10px',
                  borderRadius: 999,
                  background: '#e0f2fe',
                  color: '#0369a1',
                }}
              >
                {trBioTag(z, lang)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Prey pills */}
      {preyItems.length > 0 && (
        <div style={{ fontSize: '0.86rem', color: '#1e293b', lineHeight: 1.45 }}>
          <strong>{c.prey}: </strong>
          {preyItems.map((p) => trPrey(p, lang)).join(' · ')}
        </div>
      )}

      {/* Matched Moroccan Baits */}
      {matchedBaits.length > 0 && (
        <div style={{ display: 'grid', gap: 8 }}>
          <strong style={{ fontSize: '0.8rem', color: '#334155' }}>{c.baitsTitle}</strong>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 8 }}>
            {matchedBaits.map((b) => (
              <div
                key={b.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 10px',
                  borderRadius: 12,
                  background: '#f8fafc',
                  border: '1px solid rgba(15, 28, 46, 0.08)',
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
      )}

      {/* Safety warning (localized) */}
      {hasHazard && (
        <div style={{ fontSize: '0.84rem', color: '#b45309', lineHeight: 1.45, background: '#fffbeb', padding: '10px 12px', borderRadius: 10, border: '1px solid #fde68a' }}>
          ⚠ {lang === 'ar'
            ? 'هذا النوع قد يسبب إصابة أو يحتوي على أشواك سامة / أسنان حادة. استعمل قفازات وملقطاً عند فك السنارة.'
            : lang === 'fr'
              ? 'Cette espèce peut présenter un risque (épines venimeuses ou dents tranchantes). Utilisez des gants et une pince.'
              : card.safety_note || 'Handle with care — potential spines, venom, or sharp teeth. Use gloves and pliers.'}
        </div>
      )}

      {/* Localized Tactical Angler Summary for AR / FR */}
      {lang !== 'en' && (
        <div
          style={{
            background: '#f8fafc',
            border: '1px solid rgba(15, 28, 46, 0.07)',
            borderRadius: 12,
            padding: '12px 14px',
            fontSize: '0.86rem',
            color: '#1e293b',
            lineHeight: 1.6,
          }}
        >
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0f766e', marginBottom: 4 }}>
            {lang === 'ar' ? 'خلاصة سريعة للصياد' : 'Résumé rapide du pêcheur'}
          </div>
          {lang === 'ar' ? (
            <>
              {dietType ? `نظام الغذاء: ${trBioTag(dietType, 'ar')}` : 'نوع بحري مميز'}
              {activityCycle ? ` · ينشط بشكل خاص: ${trBioTag(activityCycle, 'ar')}` : ''}
              {socialBehavior ? ` · السلوك: ${trBioTag(socialBehavior, 'ar')}` : ''}
              {waterZones.length > 0 ? ` · يتواجد في: ${waterZones.map((z) => trBioTag(z, 'ar')).join('، ')}` : ''}
              {depthMinM != null && depthMaxM != null ? ` · نطاق العمق: ${depthMinM}–${depthMaxM} م` : ''}
              {iucnCode === 'CR' || iucnCode === 'EN' ? ' · تنبيه: نوع مهدد بالانقراض، يُنصح بإطلاقه حياً لحماية الثروة السمكية.' : '.'}
            </>
          ) : (
            <>
              {dietType ? `Régime : ${trBioTag(dietType, 'fr')}` : 'Espèce marine notable'}
              {activityCycle ? ` · Rythme : ${trBioTag(activityCycle, 'fr')}` : ''}
              {socialBehavior ? ` · Comportement : ${trBioTag(socialBehavior, 'fr')}` : ''}
              {waterZones.length > 0 ? ` · Zones : ${waterZones.map((z) => trBioTag(z, 'fr')).join(', ')}` : ''}
              {depthMinM != null && depthMaxM != null ? ` · Profondeur : ${depthMinM}–${depthMaxM} m` : ''}
              {iucnCode === 'CR' || iucnCode === 'EN' ? ' · Attention : espèce menacée, remise à l’eau recommandée.' : '.'}
            </>
          )}
        </div>
      )}

      {/* Fisherman info cards (cleaned English source — only shown in English mode to keep AR/FR strictly localized) */}
      {lang === 'en' && infoCards.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10 }}>
          {infoCards.map((ic) => (
            <div
              key={ic.label}
              style={{
                background: '#f8fafc',
                border: '1px solid rgba(15, 28, 46, 0.07)',
                borderRadius: 12,
                padding: '10px 12px',
              }}
            >
              <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#0f766e', marginBottom: 4 }}>{ic.label}</div>
              <div style={{ fontSize: '0.84rem', color: '#334155', lineHeight: 1.45 }}>{ic.text}</div>
            </div>
          ))}
        </div>
      )}

      {/* Clean angler-relevant Field Notes Accordion (English only) */}
      {lang === 'en' && sections.length > 0 && (
        <div style={{ display: 'grid', gap: 6, marginTop: 2 }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155' }}>
            {c.deepTitle}
          </div>
          {sections.map(([key, text]) => (
            <details
              key={key}
              style={{
                background: '#f8fafc',
                border: '1px solid rgba(15, 28, 46, 0.08)',
                borderRadius: 10,
                padding: '8px 12px',
              }}
            >
              <summary style={{ cursor: 'pointer', fontSize: '0.83rem', fontWeight: 600, color: '#14212e' }}>
                {SECTION_LABELS[key]?.[lang] || key.replace(/_/g, ' ')}
              </summary>
              <p dir="ltr" style={{ margin: '8px 0 2px', fontSize: '0.83rem', color: '#334155', lineHeight: 1.55, whiteSpace: 'pre-line', textAlign: 'start' }}>
                {text}
              </p>
            </details>
          ))}
          <small style={{ fontSize: '0.72rem', color: '#64748b' }}>
            {c.sourceNote}
            {deep?.revision_date ? ` · ${deep.revision_date}` : ''}
          </small>
        </div>
      )}
    </section>
  );
}
