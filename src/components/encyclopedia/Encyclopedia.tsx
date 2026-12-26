import { useEffect, useMemo, useState } from 'react';
import type { Lang } from '../../types';
import * as db from '../../data/fishDatabase.js';
import { ENC_I18N } from './i18n';
import SpeciesPage from './SpeciesPage';
import './encyclopedia.css';

type SpeciesLike = Record<string, any>;

const ALL_LIST: SpeciesLike[] = (db as any).ALL_SPECIES ?? (db as any).FISH_DATABASE ?? [];

function SpeciesCard({
  sp,
  lang,
  currentMonth,
  onSelect,
}: {
  sp: SpeciesLike;
  lang: Lang;
  currentMonth: number;
  onSelect: (id: string) => void;
}) {
  const [src, setSrc] = useState(sp.image || `/img/fish/${sp.id}.webp`);
  const [failed, setFailed] = useState(false);

  const title =
    lang === 'ar'
      ? sp.nameAr || sp.nameEn
      : lang === 'fr'
        ? sp.nameFr || sp.nameEn
        : sp.nameEn;

  const isPeakNow = Array.isArray(sp.peakMonths) && sp.peakMonths.includes(currentMonth);
  const isOffshore = sp.availability === 'offshore';

  return (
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
        {isOffshore && <span className="enc-offshore-tag">Offshore</span>}
      </div>
      <div className="enc-card-title">{title}</div>
      <div className="enc-card-sub">{sp.nameDarija || sp.nameFr}</div>
      <div className="enc-card-sci">{sp.scientific}</div>
    </button>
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
  const [query, setQuery] = useState('');
  const [availFilter, setAvailFilter] = useState<'all' | 'shore' | 'offshore'>('all');
  const [seasonOnly, setSeasonOnly] = useState(false);
  const currentMonth = new Date().getMonth() + 1;

  const selectedIdx = useMemo(
    () => (speciesId ? ALL_LIST.findIndex((s) => s.id.toLowerCase() === speciesId.toLowerCase()) : -1),
    [speciesId],
  );
  const selected = selectedIdx >= 0 ? ALL_LIST[selectedIdx] : null;

  useEffect(() => {
    if (selected) {
      document.getElementById('enc-detail-heading')?.focus();
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [selected?.id]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_LIST.filter((s) => {
      if (availFilter === 'shore' && s.availability === 'offshore') return false;
      if (availFilter === 'offshore' && s.availability !== 'offshore') return false;
      if (seasonOnly && !(Array.isArray(s.peakMonths) && s.peakMonths.includes(currentMonth))) return false;
      if (!q) return true;
      const hay = [s.id, s.nameEn, s.nameFr, s.nameDarija, s.nameAr, s.scientific, s.category, ...(s.aliases || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [query, availFilter, seasonOnly, currentMonth]);

  const handleBack = () => {
    if (selected) {
      onNavigate('/fish');
    } else if (onBack) {
      onBack();
    } else {
      onNavigate('/');
    }
  };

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
            prevId={selectedIdx > 0 ? ALL_LIST[selectedIdx - 1].id : null}
            nextId={selectedIdx < ALL_LIST.length - 1 ? ALL_LIST[selectedIdx + 1].id : null}
          />
        ) : (
          <>
            <div className="enc-index-hero">
              <h1 className="enc-index-title">{copy.title}</h1>
              <p className="enc-index-sub">{copy.subtitle}</p>
            </div>

            <div className="enc-controls">
              <input
                type="search"
                className="enc-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                aria-label={copy.searchPlaceholder}
              />
              <div className="enc-chips">
                <button type="button" className={`enc-chip${availFilter === 'all' ? ' active' : ''}`} onClick={() => setAvailFilter('all')}>
                  {copy.allFilter}
                </button>
                <button type="button" className={`enc-chip${availFilter === 'shore' ? ' active' : ''}`} onClick={() => setAvailFilter('shore')}>
                  {copy.shoreOnly}
                </button>
                <button type="button" className={`enc-chip${availFilter === 'offshore' ? ' active' : ''}`} onClick={() => setAvailFilter('offshore')}>
                  {copy.offshoreOnly}
                </button>
                <button type="button" className={`enc-chip${seasonOnly ? ' active' : ''}`} onClick={() => setSeasonOnly((v) => !v)}>
                  {copy.inSeason}
                </button>
                <span className="enc-count">{filtered.length} {copy.countLabel}</span>
              </div>
            </div>

            {filtered.length === 0 ? (
              <p style={{ color: 'var(--enc-muted)', padding: '32px 0' }}>{copy.empty}</p>
            ) : (
              <div className="enc-grid">
                {filtered.map((sp) => (
                  <SpeciesCard
                    key={sp.id}
                    sp={sp}
                    lang={lang}
                    currentMonth={currentMonth}
                    onSelect={(id) => onNavigate(`/fish/${encodeURIComponent(id)}`)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
