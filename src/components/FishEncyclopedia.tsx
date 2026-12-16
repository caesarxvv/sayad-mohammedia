import { useMemo, useState } from 'react';
import type { FishSpecies, Lang } from '../types';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  lang: Lang;
  t: TFunc;
  fishList: FishSpecies[] | any[];
  onClose?: () => void;
  embedded?: boolean;
};

export default function FishEncyclopedia({ lang, t, fishList, onClose, embedded }: Props) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [expanded, setExpanded] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    (fishList || []).forEach((f: any) => set.add(f.category || 'Other'));
    return ['all', ...Array.from(set).sort()];
  }, [fishList]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (fishList || []).filter((f: any) => {
      if (category !== 'all' && (f.category || 'Other') !== category) return false;
      if (!q) return true;
      const hay = [
        f.nameEn, f.nameFr, f.nameDarija, f.nameAr, f.scientific, f.category,
        ...(Array.isArray(f.hotspots) ? f.hotspots : []),
        ...(Array.isArray(f.aliases) ? f.aliases : []),
      ].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [fishList, query, category]);

  const name = (f: any) => (lang === 'ar' ? f.nameAr || f.nameEn : lang === 'fr' ? f.nameFr || f.nameEn : f.nameEn);

  const body = (
    <>
      <div className="fish-toolbar">
          <input
            type="search"
            className="fish-search"
            placeholder={t('fish.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t('fish.search')}
          />
          <div className="fish-cat-chips">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                className={`chip ${category === c ? 'active' : ''}`}
                onClick={() => setCategory(c)}
              >
                {c === 'all' ? t('fish.all') : c}
              </button>
            ))}
          </div>
        </div>

        <div className="fish-count">{filtered.length} / {(fishList || []).length}</div>

        <div className="fish-list">
          {filtered.length === 0 && <div className="fish-empty">{t('fish.noResults')}</div>}
          {filtered.map((f: any) => {
            const isOpen = expanded === f.id;
            return (
              <article key={f.id} className={`fish-card ${isOpen ? 'open' : ''}`}>
                <button
                  type="button"
                  className="fish-card-head"
                  onClick={() => setExpanded(isOpen ? null : f.id)}
                  aria-expanded={isOpen}
                >
                  <span className="fish-emoji">{f.emoji || '🐟'}</span>
                  <div className="fish-names">
                    <strong>{name(f)}</strong>
                    <span className="fish-sci">{f.scientific}</span>
                    <span className="fish-darija">{f.nameDarija} · {f.nameFr}</span>
                  </div>
                  <span className="fish-cat">{f.category}</span>
                  <span className="fish-chevron">{isOpen ? '▾' : '▸'}</span>
                </button>
                {isOpen && (
                  <div className="fish-card-body">
                    <div className="fish-grid">
                      <div><b>{t('fish.coast')}</b> {f.coast}</div>
                      <div><b>{t('fish.habitat')}</b> {f.habitat}</div>
                      <div><b>{t('fish.depth')}</b> {f.depth}</div>
                      <div><b>{t('fish.peak')}</b> {f.peak}</div>
                      <div><b>{t('fish.time')}</b> {(f.bestTimes || []).join(', ')}</div>
                      <div><b>{t('fish.tide')}</b> {(f.preferredTide || []).join(', ')}</div>
                      <div><b>{t('fish.swell')}</b> {(f.idealSwell || []).join('–')} m</div>
                      <div><b>{t('fish.temp')}</b> {(f.waterTemp || []).join('–')} °C</div>
                      <div><b>{t('fish.clarity')}</b> {f.clarity}</div>
                      <div><b>{t('fish.wind')}</b> {f.windBaro} (max {f.windMax} km/h)</div>
                    </div>
                    <div className="fish-block">
                      <b>{t('fish.hotspots')}</b>
                      <span>{(f.hotspots || []).join(', ')}</span>
                    </div>
                    <div className="fish-block">
                      <b>{t('fish.techniques')}</b>
                      <span>{(f.techniques || []).join(', ')}</span>
                    </div>
                    <div className="fish-block">
                      <b>{t('fish.baits')}</b>
                      <span>{(Array.isArray(f.baits) ? f.baits : (f.baits?.en || [])).join('; ')}</span>
                    </div>
                    <div className="fish-block">
                      <b>{t('fish.rig')}</b>
                      <span>{typeof f.rig === 'string' ? f.rig : (f.rig?.en || '')}</span>
                    </div>
                    <div className="fish-block fish-safety">
                      <b>{t('fish.safety')}</b>
                      <span>{f.safety}</span>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
    </>
  );
  if (embedded) return <div className="fish-embedded">{body}</div>;
  return (
    <div className="fish-page" role="dialog" aria-modal="true" aria-label={t('fish.title')}>
      <div className="fish-page-inner glass">
        <div className="fish-page-header">
          <div>
            <h2>{t('fish.title')}</h2>
            <p>{t('fish.subtitle')}</p>
          </div>
          <button type="button" className="ghost-btn" onClick={onClose} aria-label={t('fish.close')}>{t('fish.close')}</button>
        </div>
        {body}
      </div>
    </div>
  );
}
