import { useState } from 'react';
import type { Lang } from '../../types';
import { ENC_I18N, MONTHS_SHORT, trBait, trBioTag, trCategory, trTech, trTides, trTimes } from './i18n';
import MoroccoMap from './MoroccoMap';

type SpeciesLike = Record<string, any>;

function locText(val: unknown, lang: Lang): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null) {
    const obj = val as Record<string, unknown>;
    return String(obj[lang] || obj.en || obj.fr || '');
  }
  return String(val);
}

function locList(val: unknown, lang: Lang): string[] {
  if (!val) return [];
  if (Array.isArray(val)) return val.map(String);
  if (typeof val === 'object' && val !== null) {
    const obj = val as Record<string, unknown>;
    const arr = obj[lang] || obj.en || obj.fr;
    return Array.isArray(arr) ? arr.map(String) : [];
  }
  return [String(val)];
}

function cleanCopy(text: string): string {
  return text
    .replace(/\bw\/\s*[A-Z]{2,4}-\d+\b/gi, 'other local species')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export default function SpeciesPage({
  species,
  lang,
  onNavigate,
  prevId,
  nextId,
  isFav,
  inCmp,
  onToggleFav,
  onToggleCmp,
}: {
  species: SpeciesLike;
  lang: Lang;
  onNavigate: (path: string) => void;
  prevId: string | null;
  nextId: string | null;
  isFav: boolean;
  inCmp: boolean;
  onToggleFav: () => void;
  onToggleCmp: () => void;
}) {
  const copy = ENC_I18N[lang];
  const months = MONTHS_SHORT[lang];
  const currentMonth = new Date().getMonth() + 1;
  const isOffshore = species.availability === 'offshore';

  const primaryTitle =
    lang === 'ar'
      ? species.nameAr || species.nameEn
      : lang === 'fr'
        ? species.nameFr || species.nameEn
        : species.nameEn;

  const [imgSrc, setImgSrc] = useState<string>(species.image || `/img/fish/${species.id}.webp`);
  const [imgFailed, setImgFailed] = useState(false);

  const rawDesc = locText(species.description, lang) || locText(species.behaviorLoc, lang);
  const desc = cleanCopy(rawDesc);
  const rigText = isOffshore ? species.method || '—' : locText(species.rigLoc || species.rig, lang) || '—';
  const baitsList = isOffshore ? [] : locList(species.baitsLoc || species.baits, lang).map((b) => trBait(b, lang));
  const techList = Array.isArray(species.techniques) ? species.techniques.map((t: string) => trTech(t, lang)) : [];
  const safetyText = isOffshore
    ? species.legalNotes || copy.offshoreBadge
    : species.safety || locText(species.tipLoc, lang) || '—';

  const hotspots: string[] = Array.isArray(species.hotspots)
    ? species.hotspots
    : Array.isArray(species.zones)
      ? species.zones
      : [];

  const peakMonths: number[] = Array.isArray(species.peakMonths) ? species.peakMonths : [];

  const factPairs: Array<[string, string, string, string]> = isOffshore
    ? [
        [copy.depth, species.depth || '—', copy.method, species.method || '—'],
        [copy.coast, hotspots.slice(0, 2).join(', ') || '—', copy.safetyHeading, species.legalNotes || '—'],
      ]
    : [
        [
          copy.depth,
          species.depth || '—',
          copy.minSize,
          species.minLegalSize || '—',
        ],
        [
          copy.waterTemp,
          Array.isArray(species.waterTemp) ? `${species.waterTemp[0]}–${species.waterTemp[1]} °C` : '—',
          copy.idealSwell,
          Array.isArray(species.idealSwell) ? `${species.idealSwell[0]}–${species.idealSwell[1]} m` : '—',
        ],
        [
          copy.bestTide,
          Array.isArray(species.preferredTide) ? trTides(species.preferredTide, lang) : '—',
          copy.bestTime,
          Array.isArray(species.bestTimes) ? trTimes(species.bestTimes, lang) : '—',
        ],
      ];

  return (
    <article className="enc-sheet">
      <div className="enc-hero-grid">
        <div className="enc-info-col">
          <div className="enc-badge-row">
            {isOffshore && <span className="enc-badge offshore">{copy.offshoreBadge}</span>}
            {species.category && <span className="enc-badge cat">{trCategory(species.category, lang)}</span>}
          </div>

          <h1 id="enc-detail-heading" tabIndex={-1} className="enc-species-title">
            {primaryTitle}
          </h1>

          <div className="enc-names-row">
            {species.nameDarija && <span>{species.nameDarija}</span>}
            {species.nameFr && <span>· {species.nameFr}</span>}
            {species.nameAr && <span>· {species.nameAr}</span>}
            {species.scientific && <em>· {species.scientific}</em>}
          </div>

          {desc && <p className="enc-desc">{desc}</p>}

          <div className="enc-facts-table">
            {factPairs.map(([k1, v1, k2, v2]) => (
              <div className="enc-fact-pair" key={k1}>
                <div className="enc-fact-cell enc-fact-left">
                  <span className="enc-fact-k">{k1}</span>
                  <span className="enc-fact-v">{v1}</span>
                </div>
                <div className="enc-fact-cell enc-fact-right">
                  <span className="enc-fact-k">{k2}</span>
                  <span className="enc-fact-v">{v2}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="enc-visual-col">
          <MoroccoMap hotspots={hotspots} hotspotLabel={copy.hotspot} />
          {!imgFailed ? (
            <img
              src={imgSrc}
              alt={primaryTitle}
              className="enc-hero-fish"
              onError={() => {
                if (imgSrc.endsWith('.webp')) {
                  setImgSrc(`/img/fish/${species.id}.jpg`);
                } else {
                  setImgFailed(true);
                }
              }}
            />
          ) : (
            <div className="enc-hero-fish" style={{ fontSize: 72, textAlign: 'center' }} aria-hidden="true">
              {species.emoji || '🐟'}
            </div>
          )}
        </div>
      </div>

      <div className="enc-features">
        <div className="enc-feat-card">
          <svg className="enc-feat-icon" viewBox="0 0 36 36" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 30 28 7" stroke="#23303d" />
            <path d="M21 7h7v7" stroke="#0b8778" />
            <path d="M28 14c0 7-3 11-6 14" stroke="#e86f3a" />
            <circle cx="22" cy="29" r="2" fill="#e86f3a" stroke="none" />
          </svg>
          <h2 className="enc-feat-title">{copy.techniqueHeading}</h2>
          <p className="enc-feat-body">
            {techList.length > 0 ? `${techList.join(' · ')} — ${rigText}` : rigText}
          </p>
        </div>

        <div className="enc-feat-card">
          <svg className="enc-feat-icon" viewBox="0 0 36 36" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 19c4-5 10-7 16-5 4 1.2 6 3.5 8 5-2 1.5-4 3.8-8 5-6 2-12 0-16-5Z" stroke="#23303d" fill="#f9eae4" />
            <path d="M30 19l4-3v6l-4-3Z" stroke="#e86f3a" fill="#e86f3a" />
            <circle cx="11" cy="18" r="1.3" fill="#23303d" stroke="none" />
            <circle cx="28" cy="8" r="4.5" stroke="#0b8778" fill="#ffffff" />
            <path d="M26.5 8h3M28 6.5v3" stroke="#0b8778" />
          </svg>
          <h2 className="enc-feat-title">{copy.baitsHeading}</h2>
          <p className="enc-feat-body">
            {baitsList.length > 0 ? baitsList.join(' · ') : hotspots.join(' · ') || '—'}
          </p>
        </div>

        <div className="enc-feat-card">
          <svg className="enc-feat-icon" viewBox="0 0 36 36" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 5 7 10v7c0 7 4.7 11.8 11 14 6.3-2.2 11-7 11-14v-7L18 5Z" stroke="#23303d" fill="#e8f5f2" />
            <path d="m13.5 18 3 3 6-6" stroke="#0b8778" strokeWidth="1.8" />
          </svg>
          <h2 className="enc-feat-title">{copy.safetyHeading}</h2>
          <p className="enc-feat-body">{safetyText}</p>
        </div>
      </div>

      {!isOffshore && (
        <div className="enc-season-box">
          <div className="enc-season-label">{copy.seasonTitle} {species.peak ? `· ${species.peak}` : ''}</div>
          <div className="enc-months">
            {months.map((m, idx) => {
              const monthNum = idx + 1;
              const isPeak = peakMonths.includes(monthNum);
              const isNow = monthNum === currentMonth;
              return (
                <div key={m} className={`enc-month${isPeak ? ' peak' : ''}${isNow ? ' now' : ''}`}>
                  {m}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(species.iucnLabel || species.dietType || species.activityCycle || species.socialBehavior || species.maxLengthCm || species.maxWeightKg || (species.preyItems && species.preyItems.length > 0) || species.appCard?.howToSpot || species.appCard?.howItEatsBait) && (
        <div
          className="enc-season-box"
          style={{ display: 'grid', gap: 12, marginTop: 14 }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div className="enc-season-label" style={{ margin: 0 }}>
              {lang === 'ar' ? 'السلوك والبيولوجيا والحماية' : lang === 'fr' ? 'Biologie, comportement & statut' : 'Behavior, Biology & Conservation'}
              {species.family ? ` · ${species.family}` : ''}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {species.iucnCode && (
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: species.iucnCode === 'CR' || species.iucnCode === 'EN' ? '#fee2e2' : species.iucnCode === 'VU' || species.iucnCode === 'NT' ? '#fef3c7' : '#dcfce7',
                    color: species.iucnCode === 'CR' || species.iucnCode === 'EN' ? '#b91c1c' : species.iucnCode === 'VU' || species.iucnCode === 'NT' ? '#92400e' : '#166534',
                  }}
                >
                  IUCN: {trBioTag(species.iucnLabel || species.iucnCode, lang)}
                </span>
              )}
              {species.hasHazardNote && (
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: '#ffedd5',
                    color: '#c2410c',
                  }}
                >
                  ⚠ {lang === 'ar' ? 'حذر عند التعامل' : lang === 'fr' ? 'Attention manipulation' : 'Handling hazard'}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {species.dietType && <span className="enc-nav-btn" style={{ padding: '4px 10px', fontSize: '0.78rem', cursor: 'default' }}>🍽 {trBioTag(species.dietType, lang)}</span>}
            {species.activityCycle && <span className="enc-nav-btn" style={{ padding: '4px 10px', fontSize: '0.78rem', cursor: 'default' }}>🕒 {trBioTag(species.activityCycle, lang)}</span>}
            {species.socialBehavior && <span className="enc-nav-btn" style={{ padding: '4px 10px', fontSize: '0.78rem', cursor: 'default' }}>🐟 {trBioTag(species.socialBehavior, lang)}</span>}
            {species.maxLengthCm != null && <span className="enc-nav-btn" style={{ padding: '4px 10px', fontSize: '0.78rem', cursor: 'default' }}>📏 {species.maxLengthCm} cm max</span>}
            {species.maxWeightKg != null && <span className="enc-nav-btn" style={{ padding: '4px 10px', fontSize: '0.78rem', cursor: 'default' }}>⚖ {species.maxWeightKg} kg max</span>}
            {species.depthMinM != null && species.depthMaxM != null && (
              <span className="enc-nav-btn" style={{ padding: '4px 10px', fontSize: '0.78rem', cursor: 'default' }}>🌊 {species.depthMinM}–{species.depthMaxM} m</span>
            )}
          </div>

          {Array.isArray(species.preyItems) && species.preyItems.length > 0 && (
            <div style={{ fontSize: '0.86rem', color: '#23303d', lineHeight: 1.45 }}>
              <strong>{lang === 'ar' ? 'الغذاء الطبيعي: ' : lang === 'fr' ? 'Proies naturelles : ' : 'Natural prey: '}</strong>
              {species.preyItems.join(' · ')}
            </div>
          )}
          {species.appCard?.howToSpot && (
            <div style={{ fontSize: '0.85rem', color: '#334155', lineHeight: 1.45 }}>
              <strong>{lang === 'ar' ? 'كيف تتعرف عليه: ' : lang === 'fr' ? 'Comment l’identifier : ' : 'How to spot: '}</strong>
              {species.appCard.howToSpot}
            </div>
          )}
          {species.appCard?.howItEatsBait && (
            <div style={{ fontSize: '0.85rem', color: '#334155', lineHeight: 1.45 }}>
              <strong>{lang === 'ar' ? 'سلوك التغذية: ' : lang === 'fr' ? 'Alimentation : ' : 'Feeding mechanics: '}</strong>
              {species.appCard.howItEatsBait}
            </div>
          )}
          {species.appCard?.safetyNote && (
            <div style={{ fontSize: '0.84rem', color: '#b45309', lineHeight: 1.4, background: '#fffbeb', padding: '8px 10px', borderRadius: 10 }}>
              ⚠ {species.appCard.safetyNote}
            </div>
          )}
        </div>
      )}

      <div className="enc-footer-actions">
        {!isOffshore && (
          <button
            type="button"
            className="enc-cta-btn"
            onClick={() => onNavigate(`/?species=${encodeURIComponent(species.id)}`)}
          >
            {copy.spotsAction} →
          </button>
        )}
        <button type="button" className={`enc-nav-btn${isFav ? ' active' : ''}`} onClick={onToggleFav} aria-pressed={isFav}>
          {isFav ? `★ ${copy.favRemove}` : `☆ ${copy.favAdd}`}
        </button>
        <button type="button" className={`enc-nav-btn${inCmp ? ' active' : ''}`} onClick={onToggleCmp} aria-pressed={inCmp}>
          ⚖ {inCmp ? copy.cmpAdded : copy.cmpAdd}
        </button>
        {(species.wikipediaUrl || species.wiki) && (
          <a href={species.wikipediaUrl || species.wiki} target="_blank" rel="noreferrer" className="enc-nav-btn" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>
            {copy.wiki} ↗
          </a>
        )}
        <div className="enc-nav-pair">
          {prevId && (
            <button type="button" className="enc-nav-btn" onClick={() => onNavigate(`/fish/${encodeURIComponent(prevId)}`)}>
              ← {copy.prev}
            </button>
          )}
          {nextId && (
            <button type="button" className="enc-nav-btn" onClick={() => onNavigate(`/fish/${encodeURIComponent(nextId)}`)}>
              {copy.next} →
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
