import type { FishSpecies, Lang, ScoredSpot, Spot } from '../types';
import type { DepthBand } from '../utils/depth';
import { bandForDepth } from '../utils/depth';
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
  depthBySpot: Record<string, number>;
  depthFilter: 'all' | DepthBand;
  onDepthFilter: (f: 'all' | DepthBand) => void;
  onInstall?: () => void;
};

/** Ranked list of the zones plus the user's saved pins, with depth band filter. */
export default function SpotList({ lang, t, ranked, saved, fishList, selectedId, onSelect, onClose, depthBySpot, depthFilter, onDepthFilter, onInstall }: Props) {
  const bandOf = (spot: Spot) => bandForDepth(depthBySpot[spot.id]);
  const filterFn = (entry: ScoredSpot) => depthFilter === 'all' || bandOf(entry.spot) === depthFilter;
  const filteredRanked = ranked.filter(filterFn);
  const filteredSaved = saved.filter(filterFn);

  const tierWord = (bite: number, hazard: boolean) => {
    if (hazard) return lang === 'ar' ? 'خطر' : lang === 'fr' ? 'Danger' : 'Unsafe';
    if (bite >= 75) return lang === 'ar' ? 'ممتاز' : lang === 'fr' ? 'Top' : 'Great';
    if (bite >= 45) return lang === 'ar' ? 'متوسط' : lang === 'fr' ? 'Moyen' : 'Fair';
    return lang === 'ar' ? 'ضعيف' : lang === 'fr' ? 'Faible' : 'Low';
  };

  const renderRow = (entry: ScoredSpot, rank: number | null) => {
    const { spot, score, conditions } = entry;
    const bite = score.bite_score ?? score.overallScore;
    const hazard = (score.fishability_status ?? score.safetyLevel) === 'HAZARDOUS' || score.safetyLevel === 'DANGEROUS';
    const top = score.activeSpecies[0];
    const fish = top ? fishById(fishList, top.speciesId) : null;
    const band = bandOf(spot);
    const depth = depthBySpot[spot.id];
    const badgeTier = hazard ? 'red' : score.tier;
    return (
      <button
        key={spot.id}
        type="button"
        className={`spot-row tier-${badgeTier}${selectedId === spot.id ? ' active' : ''}`}
        onClick={() => onSelect(spot)}
      >
        <span className={`spot-rank-num${rank == null ? ' pin' : ''}`} aria-hidden="true">
          {rank == null ? <PinIcon size={12} /> : rank}
        </span>
        <span className="spot-row-main">
          <span className="spot-row-name">{spotShort(spot, lang)}</span>
          <span className="spot-row-sub">
            {fish ? fishName(fish, lang) : spot.shortName}
            <i className="sep" aria-hidden="true" />
            {Math.round(conditions.weather.windSpeed)} {t('unit.kmh')}
            <i className="sep" aria-hidden="true" />
            {conditions.marine.swellWaveHeight.toFixed(1)} {t('unit.m')}
            {depth != null && (
              <>
                <i className="sep" aria-hidden="true" />
                <span className={`depth-badge depth-${band}`}>{depth}m</span>
              </>
            )}
          </span>
        </span>
        <span
          className={`spot-score-pill tier-${badgeTier}`}
          title={`${t('score.bite')} ${bite}/100 · ${t('score.safety')} ${score.safety_score ?? '–'}/100`}
        >
          <strong dir="ltr">{hazard ? '!' : bite}</strong>
          <small>{tierWord(bite, hazard)}</small>
        </span>
      </button>
    );
  };

  const bands: Array<'all' | DepthBand> = ['all', 'shallow', 'medium', 'deep'];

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

      <div className="list-legend-top" aria-label="Rating scale">
        <span className="list-key green"><i>●</i> 75+ {lang === 'ar' ? 'ممتاز' : lang === 'fr' ? 'Top' : 'Great'}</span>
        <span className="list-key amber"><i>●</i> 45–74 {lang === 'ar' ? 'متوسط' : lang === 'fr' ? 'Moyen' : 'Fair'}</span>
        <span className="list-key red"><i>●</i> &lt;45 / ! {lang === 'ar' ? 'خطر' : lang === 'fr' ? 'À éviter' : 'Rough'}</span>
      </div>

      <div className="depth-filter" role="group" aria-label={t('depth.filter')}>
        {bands.map((b) => (
          <button
            key={b}
            type="button"
            className={depthFilter === b ? 'active' : ''}
            aria-pressed={depthFilter === b}
            onClick={() => onDepthFilter(b)}
          >
            {b === 'all' ? t('depth.all') : t(`depth.${b}`)}
          </button>
        ))}
      </div>

      <div className="list-scroll">
        {filteredRanked.length === 0 && filteredSaved.length === 0 && <div className="empty">{t('list.empty')}</div>}
        {filteredRanked.map((entry, i) => renderRow(entry, i + 1))}

        {filteredSaved.length > 0 && (
          <>
            <div className="list-subhead">
              <PinIcon size={13} />
              <span>{t('list.pins')}</span>
            </div>
            {filteredSaved.map((entry) => renderRow(entry, null))}
          </>
        )}
      </div>

      <div className="list-foot">
        <span className="attrib">Map © Esri · Data © Open-Meteo</span>
        {onInstall && (
          <button type="button" className="install-side-btn" onClick={onInstall}>
            <span aria-hidden="true">⬇</span> {t('install.app')}
          </button>
        )}
        <div className="legal-links">
          <a href="/privacy">{t('legal.privacy')}</a>
          <span aria-hidden="true">·</span>
          <a href="/terms">{t('legal.terms')}</a>
          <span aria-hidden="true">·</span>
          <a href="/safety">{t('legal.safety')}</a>
        </div>
      </div>
    </section>
  );
}