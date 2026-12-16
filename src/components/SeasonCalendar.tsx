import { useMemo } from 'react';
import type { FishSpecies, Lang } from '../types';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = { lang: Lang; t: TFunc; fishList: FishSpecies[] | any[] };

const MONTHS = [1,2,3,4,5,6,7,8,9,10,11,12];

export default function SeasonCalendar({ lang, t, fishList }: Props) {
  const locale = lang === 'ar' ? 'ar-MA' : lang === 'fr' ? 'fr-FR' : 'en-GB';
  const monthName = (m: number) => new Date(2026, m - 1, 1).toLocaleString(locale, { month: 'long' });

  const byMonth = useMemo(() => {
    const map: Record<number, any[]> = {};
    MONTHS.forEach((m) => { map[m] = []; });
    (fishList || []).forEach((f: any) => {
      const peaks = Array.isArray(f.peakMonths) ? f.peakMonths : [];
      const list = peaks.length ? peaks : MONTHS;
      list.forEach((m: number) => { if (map[m]) map[m].push(f); });
    });
    return map;
  }, [fishList]);

  const name = (f: any) => (lang === 'ar' ? f.nameAr || f.nameEn : lang === 'fr' ? f.nameFr || f.nameEn : f.nameEn);

  return (
    <div className="season-calendar">
      <p className="season-sub">{t('season.subtitle')}</p>
      <div className="season-grid">
        {MONTHS.map((m) => (
          <section key={m} className="season-month">
            <h3>{monthName(m)}</h3>
            <div className="season-fish">
              {byMonth[m].length === 0 && <span className="season-empty">—</span>}
              {byMonth[m].map((f: any) => (
                <span key={f.id} className="season-chip" title={`${name(f)} · ${(f.bestTimes || []).join(', ')}`}>
                  <span aria-hidden="true">{f.emoji || '🐟'}</span> {name(f)}
                </span>
              ))}
            </div>

          </section>
        ))}
      </div>
    </div>
  );
}