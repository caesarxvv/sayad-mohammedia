import { useEffect, useMemo, useRef, useState } from 'react';
import type { Lang } from '../../types';
import * as db from '../../data/fishDatabase.js';
import { ENC_I18N, MONTHS_SHORT, trBait, trCategory, trTech, trTides, trTimes } from './i18n';
import SpeciesPage from './SpeciesPage';
import './encyclopedia.css';

type SpeciesLike = Record<string, any>;
type EncView = 'browse' | 'match' | 'tech' | 'baits' | 'cal';
type SortMode = 'default' | 'suitability' | 'name' | 'season';

const ALL_LIST: SpeciesLike[] = (db as any).ALL_SPECIES ?? (db as any).FISH_DATABASE ?? [];
const METHODS_LIST: Array<Record<string, string>> = (db as any).SHORE_METHODS ?? [];

function loadSet(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch {
    return [];
  }
}

function speciesTitle(sp: SpeciesLike, lang: Lang): string {
  return lang === 'ar' ? sp.nameAr || sp.nameEn : lang === 'fr' ? sp.nameFr || sp.nameEn : sp.nameEn;
}

function SpeciesCard({
  sp,
  lang,
  currentMonth,
  isFav,
  inCmp,
  onToggleFav,
  onToggleCmp,
  onSelect,
}: {
  sp: SpeciesLike;
  lang: Lang;
  currentMonth: number;
  isFav: boolean;
  inCmp: boolean;
  onToggleFav: (e: React.MouseEvent) => void;
  onToggleCmp: (e: React.MouseEvent) => void;
  onSelect: (id: string) => void;
}) {
  const [src, setSrc] = useState(sp.image || `/img/fish/${sp.id}.webp`);
  const [failed, setFailed] = useState(false);

  const title = speciesTitle(sp, lang);
  const isPeakNow = Array.isArray(sp.peakMonths) && sp.peakMonths.includes(currentMonth);
  const isOffshore = sp.availability === 'offshore';

  return (
    <div className="enc-card-wrap">
      <button type="button" className="enc-card" onClick={() => onSelect(sp.id)}>
        <div className="enc-card-media">
          {!failed ? (
            <img
              src={src}
              alt={title}
              loading="lazy"
              className="enc-card-img"
              onError={() => {
                if (src.endsWith('.webp')) setSrc(`/img/fish/${sp.id}.jpg`);
                else setFailed(true);
              }}
            />
          ) : (
            <span style={{ fontSize: 40 }} aria-hidden="true">{sp.emoji || '🐟'}</span>
          )}
          {isPeakNow && <span className="enc-season-dot" title="In season" />}
          {isOffshore && <span className="enc-offshore-tag">{lang === 'ar' ? 'أعماق' : lang === 'fr' ? 'Large' : 'Offshore'}</span>}
        </div>
        <div className="enc-card-title">{title}</div>
        <div className="enc-card-sub">{sp.nameDarija || sp.nameFr}</div>
        <div className="enc-card-sci">{sp.scientific}</div>
      </button>
      <div className="enc-card-actions">
        <button
          type="button"
          className={`enc-mini-btn${isFav ? ' active' : ''}`}
          aria-pressed={isFav}
          title={isFav ? 'Remove favorite' : 'Favorite'}
          onClick={onToggleFav}
        >
          {isFav ? '★' : '☆'}
        </button>
        <button
          type="button"
          className={`enc-mini-btn${inCmp ? ' active' : ''}`}
          aria-pressed={inCmp}
          title="Compare"
          onClick={onToggleCmp}
        >
          ⚖
        </button>
      </div>
    </div>
  );
}

export default function Encyclopedia({
  lang,
  onLang,
  speciesId,
  onNavigate,
  onBack,
}: {
  lang: Lang;
  t: (key: string, vars?: Record<string, string | number>) => string;
  onLang: (l: Lang) => void;
  speciesId: string | null;
  onNavigate: (path: string) => void;
  onBack?: () => void;
}) {
  const copy = ENC_I18N[lang];
  const monthsShort = MONTHS_SHORT[lang];
  const currentMonth = new Date().getMonth() + 1;

  const [view, setView] = useState<EncView>('browse');
  const [query, setQuery] = useState('');
  const [availFilter, setAvailFilter] = useState<'all' | 'shore' | 'offshore'>('all');
  const [seasonOnly, setSeasonOnly] = useState(false);
  const [favOnly, setFavOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [category, setCategory] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<number>(0);
  const [timeFilter, setTimeFilter] = useState<string>('all');
  const [tideFilter, setTideFilter] = useState<string>('all');
  const [techFilter, setTechFilter] = useState<string>('all');
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [calMonth, setCalMonth] = useState<number>(() => new Date().getMonth() + 1);

  // Wizard state ("Find my fish")
  const [wizSwell, setWizSwell] = useState<'calm' | 'mod' | 'rough'>('mod');
  const [wizTime, setWizTime] = useState<'dawn' | 'day' | 'dusk' | 'night'>('dawn');
  const [wizTide, setWizTide] = useState<'rising' | 'falling' | 'high' | 'low'>('rising');

  // Favorites & Compare
  const [favs, setFavs] = useState<string[]>(() => loadSet('sayad.favFish.v1'));
  const [cmpIds, setCmpIds] = useState<string[]>([]);
  const [cmpOpen, setCmpOpen] = useState(false);

  const toggleFav = (id: string) => {
    setFavs((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try { localStorage.setItem('sayad.favFish.v1', JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };

  const toggleCmp = (id: string) => {
    setCmpIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const selectedIdx = useMemo(
    () => (speciesId ? ALL_LIST.findIndex((s) => s.id.toLowerCase() === speciesId.toLowerCase()) : -1),
    [speciesId],
  );
  const selected = selectedIdx >= 0 ? ALL_LIST[selectedIdx] : null;
  const savedScrollRef = useRef<number>(0);
  const wasSelectedRef = useRef<boolean>(false);

  const openSpecies = (id: string) => {
    if (!selected) {
      savedScrollRef.current = window.scrollY;
      try { sessionStorage.setItem('masyad.enc.scroll', String(window.scrollY)); } catch { /* ignore */ }
    }
    onNavigate(`/fish/${encodeURIComponent(id)}`);
  };

  useEffect(() => {
    if (selected) {
      wasSelectedRef.current = true;
      document.getElementById('enc-detail-heading')?.focus();
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } else if (wasSelectedRef.current) {
      wasSelectedRef.current = false;
      const targetY =
        savedScrollRef.current ||
        (() => {
          try { return Number(sessionStorage.getItem('masyad.enc.scroll') || 0); } catch { return 0; }
        })();
      requestAnimationFrame(() => {
        window.scrollTo({ top: targetY, behavior: 'instant' as ScrollBehavior });
      });
    }
  }, [selected?.id]);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onNavigate('/fish');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, onNavigate]);

  const categories = useMemo(() => {
    const s = new Set<string>();
    for (const sp of ALL_LIST) if (sp.category) s.add(sp.category);
    return Array.from(s).sort();
  }, []);

  const techniques = useMemo(() => {
    const s = new Set<string>();
    for (const sp of ALL_LIST) {
      if (Array.isArray(sp.techniques)) {
        for (const t of sp.techniques) s.add(t);
      }
    }
    return Array.from(s).sort();
  }, []);

  const baitsIndex = useMemo(() => {
    const map = new Map<string, SpeciesLike[]>();
    for (const sp of ALL_LIST) {
      const arr = Array.isArray(sp.baits?.en) ? sp.baits.en : Array.isArray(sp.baits) ? sp.baits : [];
      for (const b of arr) {
        const clean = String(b).trim();
        if (!clean) continue;
        if (!map.has(clean)) map.set(clean, []);
        map.get(clean)!.push(sp);
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 24);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = ALL_LIST.filter((s) => {
      if (availFilter === 'shore' && s.availability === 'offshore') return false;
      if (availFilter === 'offshore' && s.availability !== 'offshore') return false;
      if (favOnly && !favs.includes(s.id)) return false;
      if (seasonOnly && !(Array.isArray(s.peakMonths) && s.peakMonths.includes(currentMonth))) return false;
      if (monthFilter > 0 && !(Array.isArray(s.peakMonths) && s.peakMonths.includes(monthFilter))) return false;
      if (category !== 'all' && s.category !== category) return false;
      if (timeFilter !== 'all' && !(Array.isArray(s.bestTimes) && s.bestTimes.includes(timeFilter))) return false;
      if (tideFilter !== 'all' && !(Array.isArray(s.preferredTide) && s.preferredTide.includes(tideFilter))) return false;
      if (techFilter !== 'all' && !(Array.isArray(s.techniques) && s.techniques.includes(techFilter))) return false;
      if (!q) return true;
      const hay = [
        s.id,
        s.nameEn,
        s.nameFr,
        s.nameDarija,
        s.nameAr,
        s.scientific,
        s.category,
        ...(s.aliases || []),
        ...(Array.isArray(s.baits?.en) ? s.baits.en : []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    if (sortMode === 'suitability') {
      return [...list].sort((a, b) => (b.suitability ?? 0) - (a.suitability ?? 0));
    }
    if (sortMode === 'name') {
      return [...list].sort((a, b) => speciesTitle(a, lang).localeCompare(speciesTitle(b, lang)));
    }
    if (sortMode === 'season') {
      return [...list].sort((a, b) => {
        const ap = Array.isArray(a.peakMonths) && a.peakMonths.includes(currentMonth) ? 1 : 0;
        const bp = Array.isArray(b.peakMonths) && b.peakMonths.includes(currentMonth) ? 1 : 0;
        return bp - ap || (b.suitability ?? 0) - (a.suitability ?? 0);
      });
    }
    return list;
  }, [query, availFilter, favOnly, favs, seasonOnly, currentMonth, monthFilter, category, timeFilter, tideFilter, techFilter, sortMode, lang]);

  const wizardMatches = useMemo(() => {
    const swellTarget = wizSwell === 'calm' ? 0.7 : wizSwell === 'mod' ? 1.5 : 2.4;
    return ALL_LIST.filter((s) => s.availability !== 'offshore')
      .map((s) => {
        let score = (s.suitability ?? 0.6) * 40;
        if (Array.isArray(s.peakMonths) && s.peakMonths.includes(currentMonth)) score += 20;
        if (Array.isArray(s.bestTimes) && s.bestTimes.includes(wizTime)) score += 18;
        if (Array.isArray(s.preferredTide) && s.preferredTide.includes(wizTide)) score += 14;
        if (Array.isArray(s.idealSwell) && swellTarget >= s.idealSwell[0] && swellTarget <= s.idealSwell[1]) score += 14;
        return { sp: s, score: Math.min(99, Math.round(score)) };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 18);
  }, [wizSwell, wizTime, wizTide, currentMonth]);

  const monthCounts = useMemo(() => {
    return monthsShort.map((_, idx) => {
      const m = idx + 1;
      return ALL_LIST.filter((s) => Array.isArray(s.peakMonths) && s.peakMonths.includes(m)).length;
    });
  }, [monthsShort]);

  const resetAllFilters = () => {
    setQuery('');
    setAvailFilter('all');
    setSeasonOnly(false);
    setFavOnly(false);
    setCategory('all');
    setMonthFilter(0);
    setTimeFilter('all');
    setTideFilter('all');
    setTechFilter('all');
    setSortMode('default');
  };

  const handleBack = () => {
    if (selected) {
      onNavigate('/fish');
    } else if (onBack) {
      onBack();
    } else {
      onNavigate('/');
    }
  };

  const cmpSpecies = cmpIds.map((id) => ALL_LIST.find((s) => s.id === id)).filter(Boolean) as SpeciesLike[];

  return (
    <div className="enc-root" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <header className="enc-header">
        <div className="enc-header-inner">
          <button type="button" className="enc-back-btn" onClick={handleBack}>
            <span>{lang === 'ar' ? '→' : '←'}</span>
            <span>{selected ? copy.backToIndex : copy.backToMap}</span>
          </button>

          <div className="enc-lang-pills" role="group" aria-label="Language">
            {(['en', 'fr', 'ar'] as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                className={`enc-lang-pill${lang === l ? ' active' : ''}`}
                onClick={() => onLang(l)}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="enc-container">
        {selected ? (
          <SpeciesPage
            key={selected.id}
            species={selected}
            lang={lang}
            onNavigate={onNavigate}
            onReturn={handleBack}
            prevId={selectedIdx > 0 ? ALL_LIST[selectedIdx - 1].id : null}
            nextId={selectedIdx < ALL_LIST.length - 1 ? ALL_LIST[selectedIdx + 1].id : null}
            isFav={favs.includes(selected.id)}
            inCmp={cmpIds.includes(selected.id)}
            onToggleFav={() => toggleFav(selected.id)}
            onToggleCmp={() => toggleCmp(selected.id)}
          />
        ) : (
          <>
            <div className="enc-index-hero">
              <h1 className="enc-index-title">{copy.title}</h1>
              <p className="enc-index-sub">{copy.subtitle}</p>
            </div>

            {/* Encyclopedia sub-views: Browse, Find my fish, Techniques, Baits, Calendar */}
            <div className="enc-view-tabs" role="tablist" aria-label={copy.views}>
              {(
                [
                  ['browse', '🐟', copy.viewBrowse],
                  ['cal', '📅', copy.viewCal],
                  ['match', '🎯', copy.viewMatch],
                  ['tech', '🎣', copy.viewTech],
                  ['baits', '🪱', copy.viewBaits],
                ] as Array<[EncView, string, string]>
              ).map(([id, icon, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={view === id}
                  className={`enc-view-tab${view === id ? ' active' : ''}`}
                  onClick={() => setView(id)}
                >
                  <span className="enc-tab-ico" aria-hidden="true">{icon}</span>
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* Clear Page Marker Banner so every section is immediately identifiable */}
            <div className="enc-page-marker" role="status" aria-live="polite">
              <span className="enc-page-marker-ico" aria-hidden="true">
                {view === 'browse' ? '🐟' : view === 'cal' ? '📅' : view === 'match' ? '🎯' : view === 'tech' ? '🎣' : '🪱'}
              </span>
              <div className="enc-page-marker-text">
                <strong>
                  {view === 'browse'
                    ? copy.viewBrowse
                    : view === 'cal'
                      ? copy.viewCal
                      : view === 'match'
                        ? copy.viewMatch
                        : view === 'tech'
                          ? copy.viewTech
                          : copy.viewBaits}
                </strong>
                <span>
                  {view === 'browse'
                    ? `${filtered.length} ${copy.countLabel}`
                    : view === 'cal'
                      ? `${monthsShort[calMonth - 1]} · ${copy.calHint}`
                      : view === 'match'
                        ? copy.matchSub
                        : view === 'tech'
                          ? `${METHODS_LIST.length} ${copy.viewTech}`
                          : `${baitsIndex.length} ${copy.viewBaits}`}
                </span>
              </div>
              {view === 'cal' && calMonth !== currentMonth && (
                <button type="button" className="enc-marker-action" onClick={() => setCalMonth(currentMonth)}>
                  {monthsShort[currentMonth - 1]}
                </button>
              )}
            </div>

            {view === 'browse' && (
              <>
                <div className="enc-controls">
                  <div className="enc-search-row">
                    <input
                      type="search"
                      className="enc-search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={copy.searchPlaceholder}
                      aria-label={copy.searchPlaceholder}
                    />
                    <button
                      type="button"
                      className={`enc-filter-toggle${filtersOpen ? ' active' : ''}`}
                      aria-expanded={filtersOpen}
                      onClick={() => setFiltersOpen((v) => !v)}
                    >
                      ⚙ {copy.filtersToggle}
                      {(category !== 'all' || monthFilter !== 0 || timeFilter !== 'all' || tideFilter !== 'all' || techFilter !== 'all' || seasonOnly) && (
                        <span className="enc-filter-dot" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  <div className="enc-chips enc-chips-compact">
                    <div className="enc-seg-inline" role="group" aria-label={copy.allFilter}>
                      {(['all', 'shore', 'offshore'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          className={`enc-seg-btn${availFilter === mode ? ' active' : ''}`}
                          onClick={() => setAvailFilter(mode)}
                        >
                          {mode === 'all' ? copy.allFilter : mode === 'shore' ? copy.shoreOnly : copy.offshoreOnly}
                        </button>
                      ))}
                    </div>
                    <button type="button" className={`enc-chip${seasonOnly ? ' active' : ''}`} onClick={() => setSeasonOnly((v) => !v)}>
                      {copy.inSeason}
                    </button>
                    <button type="button" className={`enc-chip${favOnly ? ' active' : ''}`} onClick={() => setFavOnly((v) => !v)}>
                      ★ {favs.length}
                    </button>
                    <span className="enc-count">{filtered.length} {copy.countLabel}</span>
                  </div>

                  {filtersOpen && (
                    <div className="enc-adv-filters">
                      <select className="enc-select" value={category} onChange={(e) => setCategory(e.target.value)} aria-label={copy.allCategories}>
                        <option value="all">{copy.allCategories}</option>
                        {categories.map((c) => <option key={c} value={c}>{trCategory(c, lang)}</option>)}
                      </select>

                      <select className="enc-select" value={monthFilter} onChange={(e) => setMonthFilter(Number(e.target.value))} aria-label={copy.allMonths}>
                        <option value={0}>{copy.allMonths}</option>
                        {monthsShort.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                      </select>

                      <select className="enc-select" value={timeFilter} onChange={(e) => setTimeFilter(e.target.value)} aria-label={copy.allTimes}>
                        <option value="all">{copy.allTimes}</option>
                        {(['dawn', 'day', 'dusk', 'night'] as const).map((t) => (
                          <option key={t} value={t}>{trTimes([t], lang)}</option>
                        ))}
                      </select>

                      <select className="enc-select" value={tideFilter} onChange={(e) => setTideFilter(e.target.value)} aria-label={copy.allTides}>
                        <option value="all">{copy.allTides}</option>
                        {(['rising', 'falling', 'high', 'low'] as const).map((t) => (
                          <option key={t} value={t}>{trTides([t], lang)}</option>
                        ))}
                      </select>

                      <select className="enc-select" value={techFilter} onChange={(e) => setTechFilter(e.target.value)} aria-label={copy.allTechs}>
                        <option value="all">{copy.allTechs}</option>
                        {techniques.map((t) => <option key={t} value={t}>{trTech(t, lang)}</option>)}
                      </select>

                      <select className="enc-select" value={sortMode} onChange={(e) => setSortMode(e.target.value as SortMode)} aria-label={copy.sortLabel}>
                        <option value="default">{copy.sortDefault}</option>
                        <option value="suitability">{copy.sortSuitability}</option>
                        <option value="name">{copy.sortName}</option>
                        <option value="season">{copy.sortSeason}</option>
                      </select>

                      <button type="button" className="enc-chip" onClick={resetAllFilters}>
                        {copy.resetFilters}
                      </button>
                    </div>
                  )}
                  <div className="enc-cat-strip" role="navigation" aria-label={copy.allCategories}>
                    <button
                      type="button"
                      className={`enc-cat-pill${category === 'all' ? ' active' : ''}`}
                      onClick={() => setCategory('all')}
                    >
                      {copy.allCategories} <b>{filtered.length}</b>
                    </button>
                    {categories.map((c) => {
                      const cnt = filtered.filter((sp) => sp.category === c).length;
                      if (cnt === 0 && category !== c) return null;
                      return (
                        <button
                          key={c}
                          type="button"
                          className={`enc-cat-pill${category === c ? ' active' : ''}`}
                          onClick={() => setCategory(category === c ? 'all' : c)}
                        >
                          {trCategory(c, lang)} <b>{cnt}</b>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {filtered.length === 0 ? (
                  <p style={{ color: 'var(--enc-muted)', padding: '32px 0' }}>{copy.empty}</p>
                ) : category === 'all' && sortMode === 'default' ? (
                  <div className="enc-tiers">
                    {categories.map((c) => {
                      const group = filtered.filter((sp) => sp.category === c);
                      if (group.length === 0) return null;
                      return (
                        <section className="enc-cat-tier" key={c} aria-label={trCategory(c, lang)}>
                          <header className="enc-cat-head">
                            <h2>{trCategory(c, lang)}</h2>
                            <button
                              type="button"
                              className="enc-cat-count"
                              onClick={() => setCategory(c)}
                            >
                              {group.length} {copy.countLabel} →
                            </button>
                          </header>
                          <div className="enc-grid">
                            {group.map((sp) => (
                              <SpeciesCard
                                key={sp.id}
                                sp={sp}
                                lang={lang}
                                currentMonth={currentMonth}
                                isFav={favs.includes(sp.id)}
                                inCmp={cmpIds.includes(sp.id)}
                                onToggleFav={(e) => { e.stopPropagation(); toggleFav(sp.id); }}
                                onToggleCmp={(e) => { e.stopPropagation(); toggleCmp(sp.id); }}
                                onSelect={(id) => openSpecies(id)}
                              />
                            ))}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                ) : (
                  <div className="enc-grid">
                    {filtered.map((sp) => (
                      <SpeciesCard
                        key={sp.id}
                        sp={sp}
                        lang={lang}
                        currentMonth={currentMonth}
                        isFav={favs.includes(sp.id)}
                        inCmp={cmpIds.includes(sp.id)}
                        onToggleFav={(e) => { e.stopPropagation(); toggleFav(sp.id); }}
                        onToggleCmp={(e) => { e.stopPropagation(); toggleCmp(sp.id); }}
                        onSelect={(id) => openSpecies(id)}
                      />
                    ))}
                  </div>
                )}
              </>
            )}

            {view === 'match' && (
              <section className="enc-panel">
                <h2 className="enc-panel-title">{copy.wizardTitle}</h2>
                <p className="enc-panel-sub">{copy.wizardSub}</p>
                <div className="enc-wiz-groups">
                  <div className="enc-chips">
                    {([['calm', copy.swellCalm], ['mod', copy.swellMod], ['rough', copy.swellRough]] as const).map(([k, lbl]) => (
                      <button key={k} type="button" className={`enc-chip${wizSwell === k ? ' active' : ''}`} onClick={() => setWizSwell(k)}>{lbl}</button>
                    ))}
                  </div>
                  <div className="enc-chips">
                    {(['dawn', 'day', 'dusk', 'night'] as const).map((k) => (
                      <button key={k} type="button" className={`enc-chip${wizTime === k ? ' active' : ''}`} onClick={() => setWizTime(k)}>{trTimes([k], lang)}</button>
                    ))}
                  </div>
                  <div className="enc-chips">
                    {(['rising', 'falling', 'high', 'low'] as const).map((k) => (
                      <button key={k} type="button" className={`enc-chip${wizTide === k ? ' active' : ''}`} onClick={() => setWizTide(k)}>{trTides([k], lang)}</button>
                    ))}
                  </div>
                </div>

                <div className="enc-grid" style={{ marginTop: 18 }}>
                  {wizardMatches.map(({ sp, score }) => (
                    <div key={sp.id} className="enc-card-wrap">
                      <button type="button" className="enc-card" onClick={() => openSpecies(sp.id)}>
                        <div className="enc-card-media">
                          <img src={sp.image || `/img/fish/${sp.id}.webp`} alt={speciesTitle(sp, lang)} loading="lazy" className="enc-card-img" />
                          <span className="enc-match-badge">{score}%</span>
                        </div>
                        <div className="enc-card-title">{speciesTitle(sp, lang)}</div>
                        <div className="enc-card-sub">{sp.nameDarija || sp.nameFr}</div>
                        <div className="enc-card-sci">{sp.scientific}</div>
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {view === 'tech' && (
              <section className="enc-panel">
                <div className="enc-methods-grid">
                  {METHODS_LIST.map((m) => (
                    <article key={m.method} className="enc-method-card">
                      <h3>{trTech(m.method, lang)}</h3>
                      <p className="enc-method-targets">{m.targetSpecies}</p>
                      <dl className="enc-method-dl">
                        <div><dt>{copy.techGear}</dt><dd>{m.gearRig}</dd></div>
                        <div><dt>{copy.techEnv}</dt><dd>{m.environments}</dd></div>
                        <div><dt>{copy.techCond}</dt><dd>{m.idealConditions}</dd></div>
                        <div><dt>{copy.techTips}</dt><dd>{m.tips}</dd></div>
                      </dl>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {view === 'baits' && (
              <section className="enc-panel">
                <h2 className="enc-panel-title">{copy.baitsTitle}</h2>
                <p className="enc-panel-sub">{copy.baitsSub}</p>
                <div className="enc-baits-grid">
                  {baitsIndex.map(([bait, list]) => (
                    <button
                      key={bait}
                      type="button"
                      className="enc-bait-card"
                      onClick={() => {
                        setQuery(bait);
                        setView('browse');
                      }}
                    >
                      <strong>{trBait(bait, lang)}</strong>
                      <span>{list.length} {copy.countLabel}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {view === 'cal' && (() => {
              const shoreSpecies = ALL_LIST.filter((s) => s.availability !== 'offshore');
              const peakThisMonth = shoreSpecies
                .filter((s) => Array.isArray(s.peakMonths) && s.peakMonths.includes(calMonth))
                .sort((a, b) => (b.suitability ?? 0) - (a.suitability ?? 0))
                .slice(0, 10);
              return (
                <section className="enc-panel">
                  <p className="enc-panel-sub">{copy.calHint}</p>
                  <div className="enc-cal-bars">
                    {monthsShort.map((m, idx) => {
                      const mNum = idx + 1;
                      const count = monthCounts[idx];
                      const pct = Math.round((count / Math.max(1, ...monthCounts)) * 100);
                      return (
                        <button
                          key={m}
                          type="button"
                          className={`enc-cal-bar-btn${mNum === currentMonth ? ' now' : ''}${mNum === calMonth ? ' selected' : ''}`}
                          onClick={() => setCalMonth(mNum)}
                        >
                          <div className="enc-cal-track"><i style={{ height: `${pct}%` }} /></div>
                          <strong>{m}</strong>
                          <small>{count}</small>
                        </button>
                      );
                    })}
                  </div>

                  <div className="enc-cal-picks-head">
                    <h2 className="enc-panel-title">{copy.calPeakIn} {monthsShort[calMonth - 1]}</h2>
                    <span className="enc-count">{peakThisMonth.length} / {shoreSpecies.length}</span>
                  </div>
                  <div className="enc-cal-picks">
                    {peakThisMonth.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        className="enc-cal-pick-card"
                        onClick={() => openSpecies(sp.id)}
                      >
                        <img src={sp.image || `/img/fish/${sp.id}.webp`} alt={speciesTitle(sp, lang)} loading="lazy" />
                        <div>
                          <strong>{speciesTitle(sp, lang)}</strong>
                          <small>{sp.nameDarija || sp.scientific}</small>
                        </div>
                      </button>
                    ))}
                  </div>

                  <h3 className="enc-cal-matrix-title">{copy.calMatrixTitle}</h3>
                  <div className="enc-cal-matrix-wrap">
                    <table className="enc-cal-matrix">
                      <thead>
                        <tr>
                          <th>{copy.viewBrowse}</th>
                          {monthsShort.map((m, idx) => (
                            <th key={m} className={idx + 1 === calMonth ? 'sel' : idx + 1 === currentMonth ? 'now' : ''}>
                              {m}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {shoreSpecies.map((sp) => {
                          const peaks: number[] = Array.isArray(sp.peakMonths) ? sp.peakMonths : [];
                          return (
                            <tr key={sp.id} onClick={() => openSpecies(sp.id)}>
                              <td>
                                <span className="enc-cal-row-sp">
                                  <img src={sp.image || `/img/fish/${sp.id}.webp`} alt="" loading="lazy" />
                                  <span>
                                    <strong>{speciesTitle(sp, lang)}</strong>
                                    <small>{trCategory(sp.category, lang)}</small>
                                  </span>
                                </span>
                              </td>
                              {monthsShort.map((m, idx) => {
                                const mNum = idx + 1;
                                const isPeak = peaks.includes(mNum);
                                return (
                                  <td key={m} className={mNum === calMonth ? 'sel' : ''}>
                                    <span className={`enc-cal-cell${isPeak ? ' peak' : ''}`} aria-label={isPeak ? 'Peak' : 'Quiet'} />
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })()}
          </>
        )}
      </main>

      {/* Floating Compare Tray */}
      {cmpIds.length > 0 && (
        <div className="enc-cmp-tray">
          <span>⚖ {cmpSpecies.map((s) => speciesTitle(s, lang)).join(' · ')}</span>
          <div className="enc-cmp-tray-btns">
            <button type="button" className="enc-nav-btn" onClick={() => setCmpIds([])}>{copy.cmpClear}</button>
            <button type="button" className="enc-cta-btn" onClick={() => setCmpOpen(true)}>{copy.cmpAdd} ({cmpIds.length})</button>
          </div>
        </div>
      )}

      {/* Side-by-side Compare Modal */}
      {cmpOpen && cmpSpecies.length > 0 && (
        <div className="enc-cmp-backdrop" role="presentation" onClick={() => setCmpOpen(false)}>
          <div className="enc-cmp-modal" role="dialog" aria-modal="true" aria-label={copy.cmpTitle} onClick={(e) => e.stopPropagation()}>
            <div className="enc-cmp-head">
              <h2>{copy.cmpTitle}</h2>
              <button type="button" className="enc-nav-btn" onClick={() => setCmpOpen(false)}>{copy.cmpClose}</button>
            </div>
            <div className="enc-cmp-table-wrap">
              <table className="enc-cmp-table">
                <thead>
                  <tr>
                    <th />
                    {cmpSpecies.map((sp) => <th key={sp.id}>{speciesTitle(sp, lang)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  <tr><td>{copy.depth}</td>{cmpSpecies.map((sp) => <td key={sp.id}>{sp.depth || '—'}</td>)}</tr>
                  <tr><td>{copy.minSize}</td>{cmpSpecies.map((sp) => <td key={sp.id}>{sp.minLegalSize || '—'}</td>)}</tr>
                  <tr><td>{copy.idealSwell}</td>{cmpSpecies.map((sp) => <td key={sp.id}>{Array.isArray(sp.idealSwell) ? `${sp.idealSwell[0]}–${sp.idealSwell[1]} m` : '—'}</td>)}</tr>
                  <tr><td>{copy.bestTide}</td>{cmpSpecies.map((sp) => <td key={sp.id}>{Array.isArray(sp.preferredTide) ? trTides(sp.preferredTide, lang) : '—'}</td>)}</tr>
                  <tr><td>{copy.bestTime}</td>{cmpSpecies.map((sp) => <td key={sp.id}>{Array.isArray(sp.bestTimes) ? trTimes(sp.bestTimes, lang) : '—'}</td>)}</tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
