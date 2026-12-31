import { useMemo, useState } from 'react';
import type { Lang } from '../../types';
import { MOROCCAN_BAIT_MANUALS, type BaitCategory, type BaitManual } from '../../data/moroccanBaits';

type SpeciesLike = Record<string, any>;

const BAIT_COPY: Record<
  Lang,
  {
    title: string;
    sub: string;
    searchPh: string;
    cats: Record<'all' | BaitCategory, string>;
    readManual: string;
    backToBaits: string;
    hookLbl: string;
    elasticLbl: string;
    terrainLbl: string;
    seaLbl: string;
    prepTitle: string;
    stepsTitle: string;
    proTipTitle: string;
    targetSpeciesTitle: string;
    speciesCount: string;
    browseMatching: string;
  }
> = {
  en: {
    title: 'Moroccan Baits & Rigging Manuals',
    sub: 'Visual guide with step-by-step preparation, hooking manuals, and target Moroccan fish.',
    searchPh: 'Search sardine, shrimp, bibi, squid, jig…',
    cats: {
      all: 'All baits',
      fish_paste: 'Fish & Pastes',
      shellfish_worms: 'Shellfish & Worms',
      cephalopods: 'Squid & Octopus',
      lures: 'Artificial Lures',
    },
    readManual: 'Open How-To Manual →',
    backToBaits: '← All Baits',
    hookLbl: 'Hook size',
    elasticLbl: 'Bait elastic',
    terrainLbl: 'Best terrain',
    seaLbl: 'Ideal sea',
    prepTitle: '1. Selection, Preparation & Storage',
    stepsTitle: '2. Step-by-Step Hooking & Rigging Manual',
    proTipTitle: 'Moroccan Pro Tip',
    targetSpeciesTitle: 'Target Moroccan Species',
    speciesCount: 'species',
    browseMatching: 'Filter Encyclopedia by this bait →',
  },
  fr: {
    title: 'Guide des Appâts & Manuels de Montage',
    sub: 'Photos détaillées, préparation, eschage étape par étape et poissons cibles au Maroc.',
    searchPh: 'Chercher sardine, crevette, bibi, calamar, jig…',
    cats: {
      all: 'Tous les appâts',
      fish_paste: 'Poissons & Pâtes',
      shellfish_worms: 'Coquillages & Vers',
      cephalopods: 'Calamar & Poulpe',
      lures: 'Leurres artificiels',
    },
    readManual: 'Ouvrir le manuel →',
    backToBaits: '← Tous les appâts',
    hookLbl: 'Hameçon',
    elasticLbl: 'Fil élastique',
    terrainLbl: 'Meilleur fond',
    seaLbl: 'Mer idéale',
    prepTitle: '1. Choix, Préparation & Conservation',
    stepsTitle: '2. Manuel d’Eschage & Montage Étape par Étape',
    proTipTitle: 'Astuce Pro Maroc',
    targetSpeciesTitle: 'Espèces Marocaines Cibles',
    speciesCount: 'espèces',
    browseMatching: 'Voir les espèces dans le catalogue →',
  },
  ar: {
    title: 'دليل الطعوم المغربية وشرح التركيب',
    sub: 'صور واضحة ودليل عملي خطوة بخطوة للتحضير والتطعيم على الصنارة مع الأسماك المستهدفة.',
    searchPh: 'ابحث عن سردين، كروفيت، بيبي، كلامار، جيغ…',
    cats: {
      all: 'كل الطعوم',
      fish_paste: 'الأسماك والعجين',
      shellfish_worms: 'المحاريات والديدان',
      cephalopods: 'الكلامار والأخطبوط',
      lures: 'الطعوم الصناعية',
    },
    readManual: 'افتح دليل التركيب ←',
    backToBaits: '→ كل الطعوم',
    hookLbl: 'مقاس الصنارة',
    elasticLbl: 'خيط المطاط',
    terrainLbl: 'أفضل قاع',
    seaLbl: 'حالة البحر',
    prepTitle: '1. الاختيار، التحضير والحفظ',
    stepsTitle: '2. طريقة التطعيم والتركيب خطوة بخطوة',
    proTipTitle: 'نصيحة صياد محترف',
    targetSpeciesTitle: 'الأسماك المغربية المستهدفة',
    speciesCount: 'نوع',
    browseMatching: 'تصفية الموسوعة بهذا الطعم ←',
  },
};

function speciesTitle(sp: SpeciesLike, lang: Lang): string {
  return lang === 'ar' ? sp.nameAr || sp.nameEn : lang === 'fr' ? sp.nameFr || sp.nameEn : sp.nameEn;
}

function matchSpeciesForBait(bait: BaitManual, allSpecies: SpeciesLike[]): SpeciesLike[] {
  const kws = bait.matchKeywords.map((k) => k.toLowerCase());
  const out: SpeciesLike[] = [];
  for (const sp of allSpecies) {
    const baitArr: string[] = [
      ...(Array.isArray(sp.baits?.en) ? sp.baits.en : Array.isArray(sp.baits) ? sp.baits : []),
      ...(Array.isArray(sp.lures?.en) ? sp.lures.en : []),
      ...(Array.isArray(sp.techniques) ? sp.techniques : []),
      ...(Array.isArray(sp.preyItems) ? sp.preyItems : []),
      sp.nameEn || '',
      sp.nameFr || '',
    ];
    const hay = baitArr.join(' ').toLowerCase();
    if (kws.some((kw) => hay.includes(kw))) {
      out.push(sp);
    }
  }
  return out.sort((a, b) => (b.suitability ?? 0) - (a.suitability ?? 0));
}

export default function BaitsGuide({
  lang,
  allSpecies,
  onOpenSpecies,
  onFilterBrowse,
}: {
  lang: Lang;
  allSpecies: SpeciesLike[];
  onOpenSpecies: (id: string) => void;
  onFilterBrowse: (keyword: string) => void;
}) {
  const c = BAIT_COPY[lang] ?? BAIT_COPY.en;
  const [cat, setCat] = useState<'all' | BaitCategory>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const speciesMap = useMemo(() => {
    const m = new Map<string, SpeciesLike[]>();
    for (const b of MOROCCAN_BAIT_MANUALS) {
      m.set(b.id, matchSpeciesForBait(b, allSpecies));
    }
    return m;
  }, [allSpecies]);

  const selectedBait = useMemo(
    () => (selectedId ? MOROCCAN_BAIT_MANUALS.find((b) => b.id === selectedId) ?? null : null),
    [selectedId],
  );

  const filteredBaits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MOROCCAN_BAIT_MANUALS.filter((b) => {
      if (cat !== 'all' && b.category !== cat) return false;
      if (!q) return true;
      const hay = `${b.name.en} ${b.name.fr} ${b.name.ar} ${b.darija} ${b.summary[lang]} ${b.matchKeywords.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [cat, query, lang]);

  if (selectedBait) {
    const matched = speciesMap.get(selectedBait.id) ?? [];
    return (
      <section className="enc-panel bait-manual-view" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <div className="bait-manual-top">
          <button type="button" className="bait-back-btn" onClick={() => setSelectedId(null)}>
            {c.backToBaits}
          </button>
          <span className="bait-cat-pill">{c.cats[selectedBait.category]}</span>
        </div>

        <div className="bait-manual-hero">
          <div className="bait-manual-img-wrap">
            <img src={selectedBait.image} alt={selectedBait.name[lang]} className="bait-manual-img" />
          </div>
          <div className="bait-manual-head-info">
            <h2>{selectedBait.name[lang]}</h2>
            <p className="bait-darija-tag">{selectedBait.darija}</p>
            <p className="bait-manual-summary">{selectedBait.summary[lang]}</p>

            <div className="bait-spec-grid">
              <div className="bait-spec-tile">
                <span>{c.hookLbl}</span>
                <strong dir="ltr">{selectedBait.hookSize}</strong>
              </div>
              <div className="bait-spec-tile">
                <span>{c.elasticLbl}</span>
                <strong>{selectedBait.elasticThread[lang]}</strong>
              </div>
              <div className="bait-spec-tile">
                <span>{c.terrainLbl}</span>
                <strong>{selectedBait.bestTerrain[lang]}</strong>
              </div>
              <div className="bait-spec-tile">
                <span>{c.seaLbl}</span>
                <strong>{selectedBait.bestSea[lang]}</strong>
              </div>
            </div>
          </div>
        </div>

        <div className="bait-manual-sections">
          <div className="bait-manual-box">
            <h3>{c.prepTitle}</h3>
            <p>{selectedBait.prepStorage[lang]}</p>
          </div>

          <div className="bait-manual-box bait-steps-box">
            <h3>{c.stepsTitle}</h3>
            <ol className="bait-steps-list">
              {selectedBait.steps[lang].map((step, i) => (
                <li key={i}>
                  <span className="bait-step-num" dir="ltr">{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="bait-protip-box">
            <strong>💡 {c.proTipTitle}</strong>
            <p>{selectedBait.proTip[lang]}</p>
          </div>
        </div>

        {matched.length > 0 && (
          <div className="bait-species-section">
            <div className="bait-species-head">
              <h3>{c.targetSpeciesTitle} ({matched.length})</h3>
              <button
                type="button"
                className="bait-filter-link"
                onClick={() => onFilterBrowse(selectedBait.matchKeywords[0])}
              >
                {c.browseMatching}
              </button>
            </div>
            <div className="bait-species-row">
              {matched.slice(0, 14).map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  className="bait-sp-chip"
                  onClick={() => onOpenSpecies(sp.id)}
                >
                  <img
                    src={sp.image || `/img/fish/${sp.id}.webp`}
                    alt=""
                    loading="lazy"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                  />
                  <span>{speciesTitle(sp, lang)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="enc-panel bait-guide-panel" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="bait-guide-header">
        <div>
          <h2 className="enc-panel-title">{c.title}</h2>
          <p className="enc-panel-sub">{c.sub}</p>
        </div>
        <input
          type="search"
          className="enc-search bait-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={c.searchPh}
          aria-label={c.searchPh}
        />
      </div>

      <div className="enc-chips bait-cat-chips" role="tablist">
        {(['all', 'fish_paste', 'shellfish_worms', 'cephalopods', 'lures'] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={cat === k}
            className={`enc-chip${cat === k ? ' active' : ''}`}
            onClick={() => setCat(k)}
          >
            {c.cats[k]}
          </button>
        ))}
      </div>

      <div className="bait-cards-grid">
        {filteredBaits.map((b) => {
          const count = (speciesMap.get(b.id) ?? []).length;
          return (
            <article key={b.id} className="bait-visual-card">
              <button
                type="button"
                className="bait-card-btn"
                onClick={() => {
                  setSelectedId(b.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <div className="bait-card-media">
                  <img src={b.image} alt={b.name[lang]} loading="lazy" />
                  <span className="bait-card-count">{count} {c.speciesCount}</span>
                </div>
                <div className="bait-card-body">
                  <h3>{b.name[lang]}</h3>
                  <small className="bait-card-darija">{b.darija}</small>
                  <p>{b.summary[lang]}</p>
                  <div className="bait-card-meta">
                    <span dir="ltr">🪝 {b.hookSize.split('·')[0].trim()}</span>
                    <span className="bait-card-cta">{c.readManual}</span>
                  </div>
                </div>
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
