import type { FishSpecies, Lang, ScoredSpot, Spot } from '../types';
import { fishById, fishName, spotShort } from '../i18n.js';
import { CloseIcon, PinIcon } from './Icons';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  lang: Lang;
  t: TFunc;
  ranked: ScoredSpot[];
  saved: ScoredSpot[];
  fishList: FishSpecies[];
  selectedId: string | null;
  onSelect: (spot: Spot) => void;
  onClose?: () => void;
  compactHeader?: boolean;
};

/** Ranked list of the 8 zones plus the user's saved pins. */
export default function SpotList({ lang, t, ranked, saved, fishList, selectedId, onSelect, onClose }: Props) {
  const renderRow = (entry: ScoredSpot, rank: number | null) => {
    const { spot, score, conditions } = entry;
    const top = score.activeSpecies[0];
    const fish = top ? fishById(fishList, top.speciesId) : null;
    return (
      <button
        key={spot.id}
        type="button"
        className={`spot-row tier-${score.tier}${selectedId === spot.id ? ' active' : ''}`}
        onClick={() => onSelect(spot)}
      >
        <span className={`spot-rank${rank == null ? ' pin' : ''}`}>{rank == null ? <PinIcon size={14} /> : rank}</span>
        <span className="spot-row-main">
          <span className="spot-row-name">{spotShort(spot, lang)}</span>
          <span className="spot-row-sub">
            {fish ? `${fish.emoji} ${fishName(fish, lang)}` : spot.shortName}
            <i>·</i>
            {Math.round(conditions.weather.windSpeed)} {t('unit.kmh')}
            <i>·</i>
            {conditions.marine.swellWaveHeight.toFixed(1)} {t('unit.m')}
          </span>
        </span>
        <span className={`score-badge tier-${score.tier}`}>
          {score.overallScore}
          {score.safetyLevel === 'DANGEROUS' && <em>!</em>}
        </span>
      </button>
    );
  };

  return (
    <section className="card list-card" aria-label={t('list.title')}>
      <div className="card-head">
        <div>
          <h2>{t('list.title')}</h2>
          <p>{t('list.subtitle')}</p>
        </div>
        {onClose && (
          <button type="button" className="icon-btn small" onClick={onClose} aria-label={t('btn.close')}>
            <CloseIcon size={16} />
          </button>
        )}
      </div>

      <div className="list-scroll">
        {ranked.length === 0 && saved.length === 0 && <div className="empty">{t('list.empty')}</div>}
        {ranked.map((entry, i) => renderRow(entry, i + 1))}

        {saved.length > 0 && (
          <>
            <div className="list-subhead">
              <PinIcon size={13} />
              <span>{t('list.pins')}</span>
          </div>
            {saved.map((entry) => renderRow(entry, null))}
          </>
        )}
      </div>

      <div className="list-foot">
        <div className="legend-row">
          <span className="dot green" /> <span>75+</span>
          <span className="dot amber" /> <span>45–74</span>
          <span className="dot red" /> <span>&lt;45</span>
        </div>
        <span className="attrib">Map © Esri · Data © Open-Meteo</span>
      </div>
    </section>
  );
}
