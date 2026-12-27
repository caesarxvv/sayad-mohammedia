import { useEffect, useState } from 'react';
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
  const [whyOpen, setWhyOpen] = useState(false);

  const leadKey = top6.map((c) => c.speciesId).join('|');
  useEffect(() => {
    setSelectedIdx(0);
    setWhyOpen(false);
  }, [leadKey]);

  if (top6.length === 0) return null;
  const safeIdx = selectedIdx < top6.length ? selectedIdx : 0;
  const cand = top6[safeIdx];
  const fish = fishById(fishList, cand.speciesId);
  if (!fish) return null;

  const c = COPY[lang];
  const name = fishName(fish, lang);
  const baits = locList(fish.baits, lang).slice(0, 3).join(' · ') || '—';
  const rig = loc(fish.rig, lang) || '—';
  const score = Math.max(0, Math.min(100, Math.round(cand.score)));

  // Semi-circle arc (r=82, circumference of half-circle = pi * 82 ≈ 257.6)
  const arcLen = Math.PI * 82;
  const dash = (score / 100) * arcLen;

  return (
    <section className="rank-showcase" aria-label={c.prob}>
      {/* Interactive Rank #1..#6 selector pills */}
      <div className="rank-pills" role="tablist" aria-label="Top species ranking">
        {top6.map((item, idx) => {
          const sp = fishById(fishList, item.speciesId);
          if (!sp) return null;
          const active = idx === safeIdx;
          return (
            <button
              key={item.speciesId}
              type="button"
              role="tab"
              aria-selected={active}
              className={`rank-pill${active ? ' active' : ''}`}
              onClick={() => { setSelectedIdx(idx); setWhyOpen(false); }}
            >
              <span className="rank-num">#{idx + 1}</span>
              <span className="rank-pill-name">{fishName(sp, lang)}</span>
              <span className="rank-pill-score">{item.score}</span>
            </button>
          );
        })}
      </div>

      {/* Hero matching reference: Big name, Rank badge, large side-floating cut-out fish */}
      <div key={cand.speciesId} className="rank-hero">
        <div className="rank-hero-top">
          <div>
            <h4 className="rank-fish-title">{name}</h4>
            <span className="rank-badge">{c.rank} #{safeIdx + 1}</span>
          </div>
        </div>

        <div className="rank-fish-stage">
          <img
            src={`/img/fish/${encodeURIComponent(fish.id)}.webp`}
            alt={name}
            className="rank-fish-img"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
          />
        </div>

        {/* 2x2 Frosted White Metric Cards */}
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
            onClick={() => setWhyOpen((v) => !v)}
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
    </section>
  );
}
