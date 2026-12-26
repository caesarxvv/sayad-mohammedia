import { useMemo, useState } from 'react';
import type { FishSpecies, Lang } from '../types';
import { getFishMedia } from '../utils/fishMedia';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  lang: Lang;
  t: TFunc;
  fishList: FishSpecies[] | any[];
  initialFishId?: string | null;
  onClose?: () => void;
  onFilterOnMap?: (fishId: string) => void;
  embedded?: boolean;
};

const MONTH_SHORT = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  fr: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'],
  ar: ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'],
};

function MoroccoCoastMap({ highlight }: { highlight?: string }) {
  const isNorth = /med|tangier|nador|hoceima|m'diq/i.test(highlight || '');
  const isSouth = /dakhla|agadir|ifni|tan-tan|tarfaya/i.test(highlight || '');
  const dotY = isNorth ? 34 : isSouth ? 94 : 52;
  const dotX = isNorth ? 76 : isSouth ? 42 : 60;
  return (
    <svg className="ed-map-svg" viewBox="0 0 130 120" role="img" aria-label="Moroccan Atlantic coast highlight">
      <path
        d="M58 18 L92 18 L99 30 L88 45 L72 56 L58 76 L46 98 L36 112 L24 108 L34 86 L46 66 L52 46 L50 28 Z"
        fill="#a3acb5"
        opacity="0.52"
      />
      <path
        d="M54 22 L48 45 L42 64 L31 85 L22 106"
        fill="none"
        stroke="#5aa0c8"
        strokeWidth="2"
        strokeDasharray="3 3"
      />
      <circle cx={dotX} cy={dotY} r="10" fill="none" stroke="#d94f4f" strokeWidth="1.6" opacity="0.8" />
      <circle cx={dotX} cy={dotY} r="3.4" fill="#d94f4f" />
      <line x1={dotX - 14} y1={dotY} x2={dotX + 14} y2={dotY} stroke="#d94f4f" strokeWidth="1" opacity="0.7" />
      <line x1={dotX} y1={dotY - 14} x2={dotX} y2={dotY + 14} stroke="#d94f4f" strokeWidth="1" opacity="0.7" />
    </svg>
  );
}

export default function FishEncyclopedia({ lang, t, fishList, initialFishId, onClose, onFilterOnMap, embedded }: Props) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(initialFishId ?? null);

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

  const selectedIndex = useMemo(
    () => (selectedId ? (fishList || []).findIndex((f: any) => f.id === selectedId) : -1),
    [fishList, selectedId],
  );
  const selectedFish = selectedIndex >= 0 ? (fishList as any[])[selectedIndex] : null;

  // Editorial FishNation-inspired Species Detail view (Reference Photo 1)
  if (selectedFish) {
    const media = getFishMedia(selectedFish);
    const num = String(selectedIndex + 1).padStart(2, '0');
    const baits: string[] = Array.isArray(selectedFish.baits)
      ? selectedFish.baits
      : selectedFish.baits?.en || [];
    const rigText = typeof selectedFish.rig === 'string' ? selectedFish.rig : selectedFish.rig?.en || '';
    const peakMonths: number[] = Array.isArray(selectedFish.peakMonths) ? selectedFish.peakMonths : [];
    const backLbl = lang === 'ar' ? 'العودة إلى قائمة الأسماك' : lang === 'fr' ? 'Retour à la liste des poissons' : 'Back to fish catalog';
    const originTitle = lang === 'ar' ? `موطن ${name(selectedFish)}` : lang === 'fr' ? `Origine · ${name(selectedFish)}` : `Habitat & Origin`;
    const filterBtnLbl = lang === 'ar' ? 'عرض الأماكن على الخريطة' : lang === 'fr' ? 'Voir les spots sur la carte' : 'Filter spots on map';
    const mLabels = MONTH_SHORT[lang] || MONTH_SHORT.en;

    const editorial = (
      <div className="ed-sheet">
        <div className="ed-topbar">
          <button type="button" className="ed-back" onClick={() => setSelectedId(null)}>
            <span aria-hidden="true">{lang === 'ar' ? '→' : '←'}</span>
            <span>{backLbl}</span>
          </button>
          <span className="ed-brand">
            <b>Sayad</b>Atlas
          </span>
        </div>

        <div className="ed-stage">
          <div className="ed-ribbon" aria-hidden="true" />
          <div className="ed-watermark" aria-hidden="true">{media.watermark}</div>

          <div className="ed-origin-map">
            <MoroccoCoastMap highlight={(selectedFish.coast || '') + ' ' + (selectedFish.hotspots || []).join(' ')} />
          </div>

          <div className="ed-card">
            <h3 className="ed-card-title">{name(selectedFish).toUpperCase()}</h3>
            <p className="ed-card-sci">{selectedFish.scientific}</p>
            <p className="ed-card-sub">
              {selectedFish.nameDarija} · {selectedFish.category}
            </p>
            <p className="ed-card-desc">
              {selectedFish.habitat} — {selectedFish.depth}
            </p>
          </div>

          <div className="ed-index">
            <strong>{num}</strong>
            <span className="ed-index-bar" aria-hidden="true" />
            <h4>{originTitle}</h4>
            <p>{selectedFish.coast} · {(selectedFish.hotspots || []).slice(0, 4).join(', ')}</p>
            {onFilterOnMap && (
              <button
                type="button"
                className="ed-cta"
                onClick={() => {
                  onFilterOnMap(selectedFish.id);
                  onClose?.();
                }}
              >
                {filterBtnLbl}
              </button>
            )}
          </div>

          <div className="ed-hero-fish">
            <img src={media.src} alt={name(selectedFish)} decoding="async" />
          </div>
        </div>

        <div className="ed-specs">
          <div className="ed-spec-row">
            <div className="ed-spec">
              <span>{t('fish.swell')}</span>
              <strong>{(selectedFish.idealSwell || []).join('–')} m</strong>
            </div>
            <div className="ed-spec">
              <span>{t('fish.temp')}</span>
              <strong>{(selectedFish.waterTemp || []).join('–')} °C</strong>
            </div>
            <div className="ed-spec">
              <span>{t('fish.tide')}</span>
              <strong>{(selectedFish.preferredTide || []).join(' / ')}</strong>
            </div>
            <div className="ed-spec">
              <span>{t('fish.time')}</span>
              <strong>{(selectedFish.bestTimes || []).join(', ')}</strong>
            </div>
          </div>

          <div className="ed-detail-grid">
            <div className="ed-block">
              <h5>{t('fish.baits')}</h5>
              <div className="ed-chips">
                {baits.map((b) => <span key={b}>{b}</span>)}
              </div>
            </div>
            <div className="ed-block">
              <h5>{t('fish.rig')}</h5>
              <p>{rigText}</p>
            </div>
            <div className="ed-block">
              <h5>{t('fish.techniques')}</h5>
              <p>{(selectedFish.techniques || []).join(', ')}</p>
            </div>
            <div className="ed-block ed-block-safety">
              <h5>{t('fish.safety')}</h5>
              <p>{selectedFish.safety}</p>
            </div>
          </div>

          {peakMonths.length > 0 && (
            <div className="ed-months">
              <h5>{t('fish.peak')} · {selectedFish.peak}</h5>
              <div className="ed-month-strip">
                {mLabels.map((lbl, i) => (
                  <span key={lbl} className={peakMonths.includes(i + 1) ? 'on' : ''}>{lbl}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );

    if (embedded) return <div className="fish-embedded">{editorial}</div>;
    return (
      <div className="fish-page" role="dialog" aria-modal="true" aria-label={name(selectedFish)} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
        <div className="fish-page-inner">{editorial}</div>
      </div>
    );
  }

  // Fish Catalog stack view (Reference Photo 2, left phone)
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
      <div className="catalog-list">
        {filtered.length === 0 && <div className="fish-empty">{t('fish.noResults')}</div>}
        {filtered.map((f: any) => {
          const media = getFishMedia(f);
          const tempLabel = Array.isArray(f.waterTemp) && f.waterTemp.length === 2
            ? `${f.waterTemp[0]}–${f.waterTemp[1]}°C`
            : '17°C';
          return (
            <button
              key={f.id}
              type="button"
              className="catalog-card"
              onClick={() => setSelectedId(f.id)}
            >
              <div className="catalog-card-info">
                <strong>{name(f)}</strong>
                <span className="catalog-sci">{f.scientific}</span>
                <span className="catalog-temp">
                  <span aria-hidden="true">🌡</span> {tempLabel}
                </span>
              </div>
              <div className="catalog-card-art">
                <img
                  src={media.src}
                  alt={name(f)}
                  className={media.exact ? '' : 'is-related'}
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </button>
          );
        })}
      </div>
    </>
  );

  if (embedded) return <div className="fish-embedded">{body}</div>;
  return (
    <div className="fish-page" role="dialog" aria-modal="true" aria-label={t('fish.title')}>
      <div className="fish-page-inner">
        <div className="fish-page-header">
          <div>
            <h2>{t('fish.title')}</h2>
            <p>{t('fish.subtitle')}</p>
          </div>
          <button type="button" className="ghost-btn" onClick={onClose} aria-label={t('fish.close')}>
            {t('fish.close')}
          </button>
        </div>
        {body}
      </div>
    </div>
  );
}