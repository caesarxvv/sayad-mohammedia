import { useEffect, useRef, useState } from 'react';
import type { FishSpecies, Lang } from '../types';
import { fishAlt, fishById, fishName, loc, locList } from '../i18n.js';
import { formatSpeciesReason } from '../utils/spotScorer.js';

type Candidate = {
  speciesId: string;
  score: number;
  factors?: Record<string, any>;
  evidence?: { adjusted?: boolean; reports?: number };
};

const COPY: Record<Lang, Record<string, string>> = {
  en: {
    habitat: 'Habitat',
    depth: 'Depth',
    baits: 'Top Baits',
    rig: 'Best Rig',
    prob: 'Match chance',
    whyOpen: 'Why here?',
    whyHide: 'Hide',
    guide: 'Fish guide',
    swipeHint: 'Tap a fish or swipe to browse ranking',
    prev: 'Previous fish',
    next: 'Next fish',
  },
  fr: {
    habitat: 'Habitat',
    depth: 'Profondeur',
    baits: 'Meilleurs appâts',
    rig: 'Montage',
    prob: 'Probabilité',
    whyOpen: 'Pourquoi ?',
    whyHide: 'Masquer',
    guide: 'Fiche poisson',
    swipeHint: 'Touchez un poisson ou glissez pour parcourir',
    prev: 'Poisson précédent',
    next: 'Poisson suivant',
  },
  ar: {
    habitat: 'الموئل',
    depth: 'العمق',
    baits: 'أفضل الطعوم',
    rig: 'التركيبة',
    prob: 'الاحتمالية',
    whyOpen: 'لماذا هنا؟',
    whyHide: 'إخفاء',
    guide: 'دليل السمكة',
    swipeHint: 'اختر سمكة أو اسحب للتصفح',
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
  const stripRef = useRef<HTMLDivElement>(null);
  const scrollRafRef = useRef<number>(0);

  const leadKey = top6.map((c) => c.speciesId).join('|');
  useEffect(() => {
    setSelectedIdx(0);
    setWhyOpenId(null);
    if (trackRef.current) {
      trackRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
    if (stripRef.current) {
      stripRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [leadKey]);

  // Keep the top rank pill strip scrolled so the active fish is always visible
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const pill = strip.children[selectedIdx] as HTMLElement | undefined;
    if (!pill) return;
    pill.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [selectedIdx]);

  if (top6.length === 0) return null;
  const safeIdx = selectedIdx < top6.length ? selectedIdx : 0;
  const c = COPY[lang];

  const scrollToIdx = (idx: number) => {
    const clamped = Math.max(0, Math.min(top6.length - 1, idx));
    setSelectedIdx(clamped);
    const el = trackRef.current;
    if (!el) return;
    const child = el.children[clamped] as HTMLElement | undefined;
    if (!child) return;
    const elRect = el.getBoundingClientRect();
    const chRect = child.getBoundingClientRect();
    const centerOffset = (elRect.width - chRect.width) / 2;
    const delta = chRect.left - elRect.left - centerOffset;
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
    <section className="rank-showcase rank-v2" aria-label={c.prob}>
      {/* Interactive Top Ranking Strip — see all top fish & tap to jump instantly */}
      <div className="rank-strip" ref={stripRef} role="tablist" aria-label={c.swipeHint}>
        {top6.map((cand, idx) => {
          const fish = fishById(fishList, cand.speciesId);
          if (!fish) return null;
          const active = idx === safeIdx;
          const pct = Math.max(0, Math.min(100, Math.round(cand.score)));
          return (
            <button
              key={cand.speciesId}
              type="button"
              role="tab"
              aria-selected={active}
              className={`rank-strip-pill${active ? ' active' : ''}${idx === 0 ? ' first' : ''}`}
              onClick={() => scrollToIdx(idx)}
            >
              <span className="rank-strip-no" dir="ltr">#{idx + 1}</span>
              <img
                src={`/img/fish/${encodeURIComponent(fish.id)}.webp`}
                alt=""
                className="rank-strip-ico"
                loading="lazy"
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
              />
              <span className="rank-strip-name">{fishName(fish, lang)}</span>
              <span className="rank-strip-pct" dir="ltr">{pct}%</span>
            </button>
          );
        })}
      </div>

      {/* Peek-Card Horizontal Carousel */}
      <div
        ref={trackRef}
        className="rank-carousel rank-carousel-v2"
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
          const alt = fishAlt(fish, lang);
          const baits = locList(fish.baits, lang).slice(0, 3).join(' · ') || '—';
          const rig = loc(fish.rig, lang) || '—';
          const score = Math.max(0, Math.min(100, Math.round(cand.score)));
          const tier = score >= 75 ? 'high' : score >= 52 ? 'mid' : 'low';
          const whyOpen = whyOpenId === cand.speciesId;

          return (
            <div key={cand.speciesId} className="rank-hero rank-slide rank-slide-v2" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
              <div className="rank-card-head">
                <div className="rank-card-id">
                  <span className={`rank-num-pill${idx === 0 ? ' gold' : ''}`} dir="ltr">
                    #{idx + 1}
                  </span>
                  <div className="rank-card-titles">
                    <h4 className="rank-fish-title">{name}</h4>
                    {alt && <span className="rank-fish-alt">{alt}</span>}
                  </div>
                </div>
                <div className={`rank-prob-badge tier-${tier}`} dir="ltr">
                  <strong>{score}%</strong>
                  <small>{c.prob}</small>
                </div>
              </div>

              {(((fish as any).iucnCode === 'CR' || (fish as any).iucnCode === 'EN') || (fish as any).hasHazardNote) && (
                <div className="rank-card-alerts">
                  {(((fish as any).iucnCode === 'CR' || (fish as any).iucnCode === 'EN')) && (
                    <span className="rank-tag-protect">
                      🛡 {lang === 'ar' ? 'نوع محمي' : lang === 'fr' ? 'Protégé' : 'Protected'} ({(fish as any).iucnCode})
                    </span>
                  )}
                  {(fish as any).hasHazardNote && (
                    <span className="rank-tag-hazard">
                      ⚠ {lang === 'ar' ? 'حذر' : lang === 'fr' ? 'Prudence' : 'Hazard'}
                    </span>
                  )}
                </div>
              )}

              <div className="rank-fish-stage rank-fish-stage-v2" dir="ltr">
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

              <div className="rank-prob-bar" aria-hidden="true">
                <i className={`tier-${tier}`} style={{ width: `${Math.max(8, score)}%` }} />
              </div>

              <div className="rank-grid rank-grid-v2">
                <div className="rank-stat">
                  <span>{c.baits}</span>
                  <strong>{baits}</strong>
                </div>
                <div className="rank-stat">
                  <span>{c.rig}</span>
                  <strong>{rig}</strong>
                </div>
                <div className="rank-stat">
                  <span>{c.habitat}</span>
                  <strong>{fish.habitat || '—'}</strong>
                </div>
                <div className="rank-stat">
                  <span>{c.depth}</span>
                  <strong>{fish.depth || '—'}</strong>
                </div>
              </div>

              <div className="rank-actions">
                <button
                  type="button"
                  className="rank-why-btn"
                  aria-expanded={whyOpen}
                  onClick={() => setWhyOpenId(whyOpen ? null : cand.speciesId)}
                >
                  {whyOpen ? c.whyHide : c.whyOpen} {whyOpen ? '▴' : '▾'}
                </button>
                <a
                  className="rank-guide-btn"
                  href={`/fish/${encodeURIComponent(fish.id)}`}
                  onClick={(e) => {
                    if (onOpenSpecies) {
                      e.preventDefault();
                      onOpenSpecies(fish.id);
                    }
                  }}
                >
                  {c.guide} {lang === 'ar' ? '←' : '→'}
                </a>
              </div>

              {whyOpen && (
                <div className="rank-why-body rank-why-v2">
                  <p>{formatSpeciesReason(cand, lang)}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
