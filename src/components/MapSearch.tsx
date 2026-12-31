import { useEffect, useMemo, useRef, useState } from 'react';
import { COAST_CITIES } from '../data/moroccoZones';
import { spotName } from '../i18n.js';
import type { Lang, ScoredSpot, Spot } from '../types';

type CoastCity = {
  name: string;
  nameFr?: string;
  nameAr?: string;
  region?: { en?: string; fr?: string; ar?: string };
  lat: number;
  lon: number;
  priority?: number;
};

const CITIES = COAST_CITIES as CoastCity[];

function cityTitle(c: CoastCity, lang: Lang): string {
  return lang === 'ar' ? c.nameAr || c.name : lang === 'fr' ? c.nameFr || c.name : c.name;
}

function spotTypeLabel(s: Spot, lang: Lang): string {
  return lang === 'ar' ? s.typeAr || s.type || '' : lang === 'fr' ? s.typeFr || s.type || '' : s.type || '';
}

function tierColor(score: number | null): string {
  if (score === null) return '#64748b';
  if (score >= 72) return '#0f9d8a';
  if (score >= 52) return '#d97706';
  return '#64748b';
}

export default function MapSearch({
  lang,
  spots,
  ranked,
  onSelectSpot,
  onFlyCity,
}: {
  lang: Lang;
  spots: Spot[];
  ranked: ScoredSpot[];
  onSelectSpot: (spot: Spot) => void;
  onFlyCity: (lat: number, lon: number, zoom: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const scoreById = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of ranked) {
      const s = r.score?.bite_score ?? r.score?.overallScore;
      if (typeof s === 'number') m.set(r.spot.id, Math.round(s));
    }
    return m;
  }, [ranked]);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => inputRef.current?.focus());
    const onDocDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const q = query.trim().toLowerCase();

  const matchedCities = useMemo(() => {
    if (!open) return [];
    if (!q) return CITIES.filter((c) => (c.priority ?? 2) === 1).slice(0, 5);
    return CITIES.filter((c) =>
      `${c.name} ${c.nameFr ?? ''} ${c.nameAr ?? ''} ${c.region?.en ?? ''} ${c.region?.fr ?? ''} ${c.region?.ar ?? ''}`
        .toLowerCase()
        .includes(q),
    ).slice(0, 4);
  }, [open, q]);

  const matchedSpots = useMemo(() => {
    if (!open) return [];
    if (!q) {
      return [...spots]
        .sort((a, b) => (scoreById.get(b.id) ?? 0) - (scoreById.get(a.id) ?? 0))
        .slice(0, 6);
    }
    return spots
      .filter((s) =>
        `${s.name} ${s.nameFr ?? ''} ${s.nameAr ?? ''} ${s.shortName ?? ''} ${s.shortFr ?? ''} ${s.shortAr ?? ''} ${s.type ?? ''} ${s.typeFr ?? ''} ${s.typeAr ?? ''}`
          .toLowerCase()
          .includes(q),
      )
      .sort((a, b) => (scoreById.get(b.id) ?? 0) - (scoreById.get(a.id) ?? 0))
      .slice(0, 8);
  }, [open, q, spots, scoreById]);

  const placeholder =
    lang === 'ar'
      ? `ابحث في ${spots.length} مصيد أو مدينة…`
      : lang === 'fr'
        ? `Chercher parmi ${spots.length} spots ou villes…`
        : `Search ${spots.length} spots or cities…`;

  const triggerLabel =
    lang === 'ar'
      ? `بحث (${spots.length})`
      : lang === 'fr'
        ? `Spots (${spots.length})`
        : `Spots (${spots.length})`;

  return (
    <div ref={wrapRef} className={`map-search-wrap${open ? ' open' : ''}`} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {!open ? (
        <button
          type="button"
          className="map-qpill glass map-search-trigger"
          onClick={() => setOpen(true)}
          aria-label={placeholder}
        >
          <span aria-hidden="true">🔍</span>
          <span>{triggerLabel}</span>
        </button>
      ) : (
        <div className="map-search-box glass">
          <div className="map-search-input-row">
            <span className="map-search-icon" aria-hidden="true">🔍</span>
            <input
              ref={inputRef}
              type="search"
              className="map-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder}
              aria-label={placeholder}
            />
            <button
              type="button"
              className="map-search-close"
              aria-label={lang === 'ar' ? 'إغلاق' : lang === 'fr' ? 'Fermer' : 'Close'}
              onClick={() => {
                setQuery('');
                setOpen(false);
              }}
            >
              ✕
            </button>
          </div>

          <div className="map-search-results" role="listbox">
            {matchedCities.length > 0 && (
              <div className="map-search-group">
                <div className="map-search-group-lbl">
                  {q
                    ? lang === 'ar' ? 'المدن الساحلية' : lang === 'fr' ? 'Villes côtières' : 'Coastal Cities'
                    : lang === 'ar' ? 'المدن الرئيسية' : lang === 'fr' ? 'Grandes villes' : 'Major Cities'}
                </div>
                <div className="map-search-cities">
                  {matchedCities.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      className="map-search-city-chip"
                      onClick={() => {
                        onFlyCity(c.lat, c.lon, 11.4);
                        setOpen(false);
                        setQuery('');
                      }}
                    >
                      📍 {cityTitle(c, lang)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="map-search-group">
              <div className="map-search-group-lbl">
                {q
                  ? lang === 'ar' ? 'المصايد المطابقة' : lang === 'fr' ? 'Spots correspondants' : 'Matching Spots'
                  : lang === 'ar' ? 'أفضل المصايد الآن' : lang === 'fr' ? 'Meilleurs spots maintenant' : 'Top Spots Right Now'}
              </div>
              {matchedSpots.length === 0 ? (
                <div className="map-search-empty">
                  {lang === 'ar' ? 'لم يتم العثور على مصيد مطابق.' : lang === 'fr' ? 'Aucun spot trouvé.' : 'No matching spots found.'}
                </div>
              ) : (
                matchedSpots.map((s) => {
                  const sc = scoreById.get(s.id) ?? null;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className="map-search-item"
                      onClick={() => {
                        onSelectSpot(s);
                        setOpen(false);
                        setQuery('');
                      }}
                    >
                      <div className="map-search-item-txt">
                        <strong>{spotName(s, lang)}</strong>
                        <small>{spotTypeLabel(s, lang)}</small>
                      </div>
                      {sc !== null && (
                        <span className="map-search-score" style={{ background: tierColor(sc) }} dir="ltr">
                          {sc}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
