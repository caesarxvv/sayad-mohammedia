import { useEffect, useRef, useState } from 'react';
import type { FishSpecies, Lang } from '../types';
import { fishById, fishName, loc, locList } from '../i18n.js';
import { formatSpeciesReason } from '../utils/spotScorer.js';

type Candidate = {
  speciesId: string;
  score: number;
  factors?: Record<string, any>;
  evidence?: { adjusted?: boolean; reports?: number };
};

const COPY: Record<Lang, Record<string, string>> = {
  en: {
    rank: 'Rank',
    habitat: 'Habitat',
    depth: 'Depth',
    baits: 'Top Baits',
    rig: 'Best Rig',
    prob: 'Bite Probability',
    whyOpen: 'View Details',
    whyHide: 'Hide Details',
    guide: 'Open Species Guide',
    swipeHint: 'Swipe or use arrows to browse fish',
    prev: 'Previous fish',
    next: 'Next fish',
  },
  fr: {
    rank: 'Rang',
    habitat: 'Habitat',
    depth: 'Profondeur',
    baits: 'Meilleurs appâts',
    rig: 'Montage conseillé',
    prob: 'Probabilité de touche',
    whyOpen: 'Voir les détails',
    whyHide: 'Masquer',
    guide: 'Ouvrir la fiche complète',
    swipeHint: 'Glissez ou utilisez les flèches pour voir les poissons',
    prev: 'Poisson précédent',
    next: 'Poisson suivant',
  },
  ar: {
    rank: 'الترتيب',
    habitat: 'الموئل',
    depth: 'العمق',
    baits: 'أفضل الطعوم',
    rig: 'العدة المناسبة',
    prob: 'احتمالية الصيد',
    whyOpen: 'عرض التفاصيل والأسباب',
    whyHide: 'إخفاء التفاصيل',
    guide: 'فتح دليل السمكة الكامل',
    swipeHint: 'اسحب يميناً أو يساراً لتصفح الأسماك',
    prev: 'السمكة السابقة',
    next: 'السمكة التالية',
  },
};

export default function FishRankShowcase({
  candidates,
  fishList,
  lang,
  onOpenSpecies,
}: {
  candidates: Candidate[];
  fishList: FishSpecies[];
  lang: Lang;
  onOpenSpecies?: (id: string) => void;
}) {
  const top6 = candidates.slice(0, 6);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [whyOpenId, setWhyOpenId] = useState<string | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const scrollRafRef = useRef<number>(0);

  const leadKey = top6.map((c) => c.speciesId).join('|');
  useEffect(() => {
    setSelectedIdx(0);
    setWhyOpenId(null);
    if (trackRef.current) {
      trackRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [leadKey]);

  if (top6.length === 0) return null;
  const safeIdx = selectedIdx < top6.length ? selectedIdx : 0;
  const c = COPY[lang];
  const arcLen = Math.PI * 82;

  const scrollToIdx = (idx: number) => {
    const clamped = Math.max(0, Math.min(top6.length - 1, idx));
    setSelectedIdx(clamped);
    const el = trackRef.current;
    if (!el) return;
    const child = el.children[clamped] as HTMLElement | undefined;
    if (!child) return;
    const elRect = el.getBoundingClientRect();
    const chRect = child.getBoundingClientRect();
    const delta = chRect.left - elRect.left;
    el.scrollTo({ left: el.scrollLeft + delta, behavior: 'smooth' });
  };

  const handleTrackScroll = () => {
    if (scrollRafRef.current) cancelAnimationFrame(scrollRafRef.current);
    scrollRafRef.current = requestAnimationFrame(() => {
      const el = trackRef.current;
      if (!el || !el.clientWidth) return;
      const elRect = el.getBoundingClientRect();
      const centerX = elRect.left + elRect.width / 2;
      const children = Array.from(el.children) as HTMLElement[];
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < children.length; i++) {
        const chRect = children[i].getBoundingClientRect();
        const chCenter = chRect.left + chRect.width / 2;
        const d = Math.abs(chCenter - centerX);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      setSelectedIdx(bestIdx);
    });
  };

  return (
    <section className="rank-showcase" aria-label={c.prob}>
      {/* Horizontal swipeable / scrollable fish cards */}
      <div
        ref={trackRef}
        className="rank-carousel"
        dir="ltr"
        onScroll={handleTrackScroll}
        role="region"
        aria-roledescription="carousel"
        aria-label={c.swipeHint}
      >
        {top6.map((cand, idx) => {
          const fish = fishById(fishList, cand.speciesId);
          if (!fish) return null;
          const name = fishName(fish, lang);
          const baits = locList(fish.baits, lang).slice(0, 4).join(' · ') || '—';
          const rig = loc(fish.rig, lang) || '—';
          const score = Math.max(0, Math.min(100, Math.round(cand.score)));
          const dash = (score / 100) * arcLen;
          const whyOpen = whyOpenId === cand.speciesId;

          return (
            <div key={cand.speciesId} className="rank-hero rank-slide" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
              <div className="rank-hero-top">
                <div className="rank-hero-title-wrap">
                  <h4 className="rank-fish-title">{name}</h4>
                  <span className="rank-badge">
                    {c.rank} #{idx + 1} · {idx + 1}/{top6.length}
                  </span>
                  {(((fish as any).iucnCode === 'CR' || (fish as any).iucnCode === 'EN')) && (
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: 999,
                        background: '#fee2e2',
                        color: '#b91c1c',
                      }}
                    >
                      🛡 {lang === 'ar' ? 'نوع محمي' : lang === 'fr' ? 'Protégé' : 'Protected'} ({(fish as any).iucnCode})
                    </span>
                  )}
                  {(fish as any).hasHazardNote && (
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: 999,
                        background: '#ffedd5',
                        color: '#c2410c',
                      }}
                    >
                      ⚠ {lang === 'ar' ? 'حذر' : lang === 'fr' ? 'Prudence' : 'Hazard'}
                    </span>
                  )}
                </div>
              </div>

              <div className="rank-fish-stage" dir="ltr">
                {top6.length > 1 && (
                  <button
                    type="button"
                    className="rank-stage-arrow prev"
                    onClick={() => scrollToIdx(idx - 1)}
                    disabled={idx <= 0}
                    aria-label={c.prev}
                  >
                    ‹
                  </button>
                )}
                <img
                  src={`/img/fish/${encodeURIComponent(fish.id)}.webp`}
                  alt={name}
                  className="rank-fish-img"
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                />
                {top6.length > 1 && (
                  <button
                    type="button"
                    className="rank-stage-arrow next"
                    onClick={() => scrollToIdx(idx + 1)}
                    disabled={idx >= top6.length - 1}
                    aria-label={c.next}
                  >
                    ›
                  </button>
                )}
              </div>

              {/* 2x2 Frosted White Metric Cards — full wrap, zero clipped text */}
              <div className="rank-grid">
                <div className="rank-stat">
                  <span>{c.habitat}</span>
                  <strong>{fish.habitat || '—'}</strong>
                </div>
                <div className="rank-stat">
                  <span>{c.depth}</span>
                  <strong>{fish.depth || '—'}</strong>
                </div>
                <div className="rank-stat">
                  <span>{c.baits}</span>
                  <strong>{baits}</strong>
                </div>
                <div className="rank-stat">
                  <span>{c.rig}</span>
                  <strong>{rig}</strong>
                </div>
              </div>

              {/* Semi-Circular Arc Probability Gauge + Interactive Why Toggle */}
              <div className="rank-gauge-card">
                <div className="rank-gauge-label">{c.prob}</div>
                <div className="rank-gauge-wrap">
                  <svg viewBox="0 0 200 108" className="rank-gauge-svg" aria-hidden="true">
                    <path
                      d="M 18 96 A 82 82 0 0 1 182 96"
                      fill="none"
                      stroke="#dce6ea"
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 18 96 A 82 82 0 0 1 182 96"
                      fill="none"
                      stroke="#0b8778"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={`${dash} ${arcLen}`}
                      className="rank-gauge-arc"
                    />
                  </svg>
                  <div className="rank-gauge-val" dir="ltr">
                    <strong>{score}</strong>
                    <span>/100</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="rank-why-btn"
                  aria-expanded={whyOpen}
                  onClick={() => setWhyOpenId(whyOpen ? null : cand.speciesId)}
                >
                  {whyOpen ? c.whyHide : c.whyOpen} {whyOpen ? '▴' : '▾'}
                </button>

                {whyOpen && (
                  <div className="rank-why-body">
                    <p>{formatSpeciesReason(cand, lang)}</p>
                    <a
                      className="rank-guide-link"
                      href={`/fish/${encodeURIComponent(fish.id)}`}
                      onClick={(e) => {
                        if (onOpenSpecies) {
                          e.preventDefault();
                          onOpenSpecies(fish.id);
                        }
                      }}
                    >
                      {c.guide} →
                    </a>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {top6.length > 1 && (
        <div className="rank-dots" role="tablist" aria-label={c.swipeHint}>
          {top6.map((item, idx) => (
            <button
              key={item.speciesId}
              type="button"
              role="tab"
              aria-selected={idx === safeIdx}
              aria-label={`#${idx + 1}`}
              className={`rank-dot${idx === safeIdx ? ' active' : ''}`}
              onClick={() => scrollToIdx(idx)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
