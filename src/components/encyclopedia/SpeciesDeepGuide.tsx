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
  overview: string;
  spot: string;
  habitat: string;
  lives: string;
  diet: string;
  eats: string;
  value: string;
  hazard: string;
  deepTitle: string;
  sourceNote: string;
  wikiLink: string;
  enNoteTag: string;
}> = {
  en: {
    title: 'Angler Intelligence & Biology',
    zones: 'Water Zones',
    baitsTitle: 'Best Moroccan Baits (Prey Match)',
    prey: 'Natural Prey',
    overview: 'Quick Overview',
    spot: 'How to Identify',
    habitat: 'Where It Lives',
    lives: 'Behavior & Movement',
    diet: 'Diet & Natural Food',
    eats: 'How It Takes Bait',
    value: 'Fishing & Table Value',
    hazard: 'Handling Hazard',
    deepTitle: 'Full Field Notes & Reference',
    sourceNote: 'Reference data enriched from Wikipedia',
    wikiLink: 'Wikipedia',
    enNoteTag: '',
  },
  fr: {
    title: 'Guide pêcheur & biologie',
    zones: 'Zones de vie',
    baitsTitle: 'Meilleurs appâts marocains (proies naturelles)',
    prey: 'Proies naturelles',
    overview: 'Aperçu rapide',
    spot: 'Comment l’identifier',
    habitat: 'Où le trouver',
    lives: 'Comportement & déplacements',
    diet: 'Alimentation naturelle',
    eats: 'Comment il prend l’appât',
    value: 'Pêche & valeur culinaire',
    hazard: 'Attention manipulation',
    deepTitle: 'Notes complètes & références',
    sourceNote: 'Données enrichies depuis Wikipédia',
    wikiLink: 'Wikipédia',
    enNoteTag: 'EN',
  },
  ar: {
    title: 'دليل الصياد والبيولوجيا الكامل',
    zones: 'مناطق التواجد',
    baitsTitle: 'أفضل الطعوم المغربية (مطابقة الغذاء الطبيعي)',
    prey: 'الغذاء الطبيعي',
    overview: 'نظرة سريعة على السمكة',
    spot: 'كيف تتعرف عليه',
    habitat: 'أين يعيش ويتجمع',
    lives: 'السلوك والحركة',
    diet: 'ماذا يأكل في الطبيعة',
    eats: 'كيف يهاجم الطعم',
    value: 'قيمة الصيد والأكل',
    hazard: 'حذر عند التعامل',
    deepTitle: 'المعلومات الميدانية الكاملة والمرجع',
    sourceNote: 'بيانات معرفية مستخلصة من ملف الإثراء وويكيبيديا',
    wikiLink: 'ويكيبيديا',
    enNoteTag: 'مرجع EN',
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
  const typicalLengthCm = deep?.metrics?.typical_length_cm ?? species.typicalLengthCm ?? null;
  const maxWeightKg = deep?.metrics?.max_weight_kg ?? species.maxWeightKg ?? null;
  const depthMinM = deep?.metrics?.depth_min_m ?? species.depthMinM ?? null;
  const depthMaxM = deep?.metrics?.depth_max_m ?? species.depthMaxM ?? null;
  const waterZones: string[] = (deep?.tags?.water_zones?.length ? deep.tags.water_zones : species.waterZones) || [];
  const preyItems: string[] = (deep?.prey_items?.length ? deep.prey_items : species.preyItems) || [];
  const wikipediaUrl: string | null = deep?.wikipedia_url || species.wikipediaUrl || null;

  // Merge bundled enrichment.json appCard with async deep species JSON so zero fields are dropped
  const baseCard = (species.appCard && typeof species.appCard === 'object' ? species.appCard : {}) as Record<string, any>;
  const deepCard = (deep?.app_card && typeof deep.app_card === 'object' ? deep.app_card : {}) as Record<string, any>;
  const card = useMemo(() => ({
    quick_summary: deepCard.quick_summary || baseCard.quick_summary || null,
    how_to_spot: deepCard.how_to_spot || baseCard.how_to_spot || null,
    where_it_lives: deepCard.where_it_lives || baseCard.where_it_lives || null,
    depth_range: deepCard.depth_range || baseCard.depth_range || null,
    max_size: deepCard.max_size || baseCard.max_size || null,
    how_it_lives: deepCard.how_it_lives || baseCard.how_it_lives || null,
    what_it_eats: deepCard.what_it_eats || baseCard.what_it_eats || null,
    how_it_eats_bait: deepCard.how_it_eats_bait || baseCard.how_it_eats_bait || null,
    safety_note: deepCard.safety_note || baseCard.safety_note || null,
    fishing_food_value: deepCard.fishing_food_value || baseCard.fishing_food_value || null,
  }), [baseCard, deepCard]);

  const matchedBaits = useMemo(() => {
    const hab = `${species.habitat || ''} ${waterZones.join(' ')}`.toLowerCase();
    const kind = /rock|reef/.test(hab) ? 'rocky' : /estuar|lagoon/.test(hab) ? 'estuary' : /sand|surf/.test(hab) ? 'sandy' : 'mixed';
    return matchMoroccanBaits(
      { preyItems, dietType, appCard: card, habitat: species.habitat },
      kind
    );
  }, [preyItems, dietType, card, species.habitat, waterZones]);

  const sections = Object.entries(deep?.wiki_sections || {}).filter(
    ([k, v]) => (k !== 'lead' || !card.quick_summary) && typeof v === 'string' && v.trim().length > 0
  );

  const infoCards: Array<{ icon: string; label: string; text: string }> = [];
  if (card.quick_summary) infoCards.push({ icon: '📘', label: c.overview, text: card.quick_summary });
  if (card.how_to_spot) infoCards.push({ icon: '🔍', label: c.spot, text: card.how_to_spot });
  if (card.where_it_lives) infoCards.push({ icon: '📍', label: c.habitat, text: card.where_it_lives });
  if (card.how_it_lives) infoCards.push({ icon: '🌊', label: c.lives, text: card.how_it_lives });
  if (card.what_it_eats) infoCards.push({ icon: '🦐', label: c.diet, text: card.what_it_eats });
  if (card.how_it_eats_bait) infoCards.push({ icon: '🎣', label: c.eats, text: card.how_it_eats_bait });
  if (card.fishing_food_value) infoCards.push({ icon: '🍽', label: c.value, text: card.fishing_food_value });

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
          {(hasHazard || card.safety_note) && (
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
        {typicalLengthCm != null && (
          <span className="enc-nav-btn" style={{ padding: '4px 10px', fontSize: '0.78rem', cursor: 'default' }}>
            📐 {lang === 'ar' ? `الطول المعتاد ${typicalLengthCm} سم` : lang === 'fr' ? `~${typicalLengthCm} cm courant` : `~${typicalLengthCm} cm typical`}
          </span>
        )}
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
        {depthMinM != null && depthMaxM != null ? (
          <span className="enc-nav-btn" style={{ padding: '4px 10px', fontSize: '0.78rem', cursor: 'default' }}>
            🌊 {depthMinM}–{depthMaxM} {lang === 'ar' ? 'م' : 'm'}
          </span>
        ) : card.depth_range ? (
          <span className="enc-nav-btn" style={{ padding: '4px 10px', fontSize: '0.78rem', cursor: 'default' }}>
            🌊 {card.depth_range}
          </span>
        ) : null}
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

      {/* Safety warning (localized + exact enrichment safety note when present) */}
      {(hasHazard || card.safety_note) && (
        <div style={{ fontSize: '0.84rem', color: '#b45309', lineHeight: 1.5, background: '#fffbeb', padding: '10px 12px', borderRadius: 10, border: '1px solid #fde68a', display: 'grid', gap: 4 }}>
          <div>
            ⚠ {lang === 'ar'
              ? 'هذا النوع قد يسبب إصابة أو يحتوي على أشواك سامة / أسنان حادة. استعمل قفازات وملقطاً عند فك السنارة.'
              : lang === 'fr'
                ? 'Cette espèce peut présenter un risque (épines venimeuses ou dents tranchantes). Utilisez des gants et une pince.'
                : card.safety_note || 'Handle with care — potential spines, venom, or sharp teeth. Use gloves and pliers.'}
          </div>
          {lang !== 'en' && card.safety_note && (
            <div dir="ltr" style={{ fontSize: '0.78rem', color: '#92400e', opacity: 0.9, textAlign: 'start' }}>
              {card.safety_note}
            </div>
          )}
        </div>
      )}

      {/* Localized Tactical Angler Summary for AR / FR */}
      {lang !== 'en' && (
        <div
          style={{
            background: '#f0fdfa',
            border: '1px solid rgba(15, 118, 110, 0.16)',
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

      {/* Rich Enrichment Info Cards (Overview, Identification, Habitat, Behavior, Diet, Bait Attack, Food Value) */}
      {infoCards.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
          {infoCards.map((ic) => (
            <div
              key={ic.label}
              style={{
                background: '#f8fafc',
                border: '1px solid rgba(15, 28, 46, 0.08)',
                borderRadius: 12,
                padding: '11px 13px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 5 }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0f766e' }}>
                  {ic.icon} {ic.label}
                </span>
                {c.enNoteTag && (
                  <span style={{ fontSize: '0.64rem', fontWeight: 700, color: '#64748b', background: '#e2e8f0', padding: '1px 6px', borderRadius: 999 }}>
                    {c.enNoteTag}
                  </span>
                )}
              </div>
              <div dir="ltr" style={{ fontSize: '0.84rem', color: '#334155', lineHeight: 1.5, textAlign: 'start' }}>
                {ic.text}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Expandable Deep Field Notes Accordion (Habitat, Behavior, Diet, Spawning, Fisheries, Conservation) */}
      {sections.length > 0 && (
        <div style={{ display: 'grid', gap: 6, marginTop: 2 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
              {c.deepTitle}
            </span>
            {wikipediaUrl && (
              <a
                href={wikipediaUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ fontSize: '0.74rem', fontWeight: 700, color: '#0f766e', textDecoration: 'none' }}
              >
                {c.wikiLink} ↗
              </a>
            )}
          </div>
          {sections.map(([key, text]) => (
            <details
              key={key}
              style={{
                background: '#f8fafc',
                border: '1px solid rgba(15, 28, 46, 0.08)',
                borderRadius: 10,
                padding: '9px 12px',
              }}
            >
              <summary style={{ cursor: 'pointer', fontSize: '0.84rem', fontWeight: 600, color: '#14212e' }}>
                {SECTION_LABELS[key]?.[lang] || key.replace(/_/g, ' ')}
              </summary>
              <p dir="ltr" style={{ margin: '8px 0 2px', fontSize: '0.83rem', color: '#334155', lineHeight: 1.58, whiteSpace: 'pre-line', textAlign: 'start' }}>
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
