import { useState } from 'react';
import type { FishSpecies, Lang } from '../types';
import FishEncyclopedia from './FishEncyclopedia';
import SeasonCalendar from './SeasonCalendar';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  lang: Lang;
  t: TFunc;
  fishList: FishSpecies[] | any[];
  initialFishId?: string | null;
  onFilterOnMap?: (fishId: string) => void;
  onClose: () => void;
};

export default function FishDataPage({ lang, t, fishList, initialFishId, onFilterOnMap, onClose }: Props) {
  const [tab, setTab] = useState<'species' | 'season'>('species');
  return (
    <div className="fish-page" role="dialog" aria-modal="true" aria-label={t('fish.title')} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="fish-page-inner">
        <div className="fish-page-header">
          <div>
            <h2>{t('fish.title')}</h2>
            <p>{t('fish.subtitle')}</p>
          </div>
          <button type="button" className="ghost-btn" onClick={onClose} aria-label={t('fish.close')}>{t('fish.close')}</button>
        </div>
        <div className="fish-tabs">
          <button type="button" className={tab === 'species' ? 'active' : ''} aria-pressed={tab === 'species'} onClick={() => setTab('species')}>{t('fish.tabSpecies')}</button>
          <button type="button" className={tab === 'season' ? 'active' : ''} aria-pressed={tab === 'season'} onClick={() => setTab('season')}>{t('fish.tabSeason')}</button>
        </div>
        {tab === 'species' ? (
          <FishEncyclopedia lang={lang} t={t} fishList={fishList} initialFishId={initialFishId} onFilterOnMap={onFilterOnMap} onClose={onClose} embedded />
        ) : (
          <SeasonCalendar lang={lang} t={t} fishList={fishList} />
        )}
      </div>
    </div>
  );
}