import type { FishSpecies, Lang, ScoredSpot, Spot } from '../types';
import { fishById, fishName, spotShort } from '../i18n.js';
import { CloseIcon, PinIcon } from './Icons';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = { lang: Lang; t: TFunc; ranked: ScoredSpot[]; saved: ScoredSpot[]; fishList: FishSpecies[]; selectedId: string | null; onSelect: (spot: Spot) => void; onClose?: () => void; compactHeader?: boolean };

function xmlEscape(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function exportSavedPins(entries: ScoredSpot[]) {
  if (!entries.length) return;
  const waypoints = entries.map(({ spot }) =>
    '  <wpt lat="' + spot.lat.toFixed(6) + '" lon="' + spot.lon.toFixed(6) + '"><name>' + xmlEscape(spot.name) + '</name><desc>Saved fishing waypoint from Masyad</desc></wpt>'
  ).join('\n');
  const gpx = '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Masyad" xmlns="http://www.topografix.com/GPX/1/1">\n' + waypoints + '\n</gpx>';
  const blob = new Blob([gpx], { type: 'application/gpx+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'masyad-waypoints-' + new Date().toISOString().slice(0, 10) + '.gpx';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function SpotList({ lang, t, ranked, saved, fishList, selectedId, onSelect, onClose }: Props) {
  const renderRow = (entry: ScoredSpot, rank: number | null) => {
    const { spot, score, conditions } = entry;
    const top = score.activeSpecies[0];
    const fish = top ? fishById(fishList, top.speciesId) : null;
    return (
      <button key={spot.id} type="button" className={`spot-row tier-${score.tier}${selectedId === spot.id ? ' active' : ''}`} onClick={() => onSelect(spot)}>
        <span className={`spot-rank${rank == null ? ' pin' : ''}`}>{rank == null ? <PinIcon size={14} /> : rank}</span>
        <span className="spot-row-main">
          <span className="spot-row-name">{spotShort(spot, lang)}</span>
          <span className="spot-row-sub">
            {fish ? `${fish.emoji} ${fishName(fish, lang)}` : spot.shortName}
            <i>·</i>
            {Number.isFinite(conditions.weather.windSpeed) ? Math.round(conditions.weather.windSpeed) : '—'} {t('unit.kmh')}
            <i>·</i>
            {Number.isFinite(conditions.marine.swellWaveHeight) ? conditions.marine.swellWaveHeight.toFixed(1) : '—'} {t('unit.m')}
          </span>
        </span>
        <span className={`score-badge tier-${score.tier}`}>{score.safetyLevel === 'UNKNOWN' ? '—' : score.overallScore}{score.safetyLevel === 'DANGEROUS' && <em>!</em>}</span>
      </button>
    );
  };
  return (
    <section className="card list-card" aria-label={t('list.title')}>
      <div className="card-head">
        <div><h2>{t('list.title')}</h2><p>{t('list.subtitle')}</p></div>
        {onClose && <button type="button" className="icon-btn small" onClick={onClose} aria-label={t('btn.close')}><CloseIcon size={16} /></button>}
      </div>
      <div className="list-scroll">
        {ranked.length === 0 && saved.length === 0 && <div className="empty">{t('list.empty')}</div>}
        {ranked.map((entry, i) => renderRow(entry, i + 1))}
        {saved.length > 0 && (<><div className="list-subhead"><PinIcon size={13} /><span>{t('list.pins')}</span><button type="button" className="ghost-btn tiny" onClick={() => exportSavedPins(saved)}>{t('btn.exportGpx')}</button></div>{saved.map((entry) => renderRow(entry, null))}</>)}
      </div>
      <div className="list-foot">
        <div className="legend-row"><span className="dot green" /> <span>75+</span><span className="dot amber" /> <span>45–74</span><span className="dot red" /> <span>&lt;45</span></div>
        <span className="attrib">Satellite © Esri · Seamarks © OpenSeaMap · Data © Open-Meteo · Bathymetry © GEBCO (approx.)</span>
      </div>
    </section>
  );
}