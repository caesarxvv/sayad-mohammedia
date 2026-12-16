import { useState } from 'react';
import type { FishSpecies, Lang, ScoredSpot, Spot, SpotForecast } from '../types';
import { fishAlt, fishById, fishName, fmtDateTime, fmtTime, loc, locList } from '../i18n.js';
import { compass, formatSpeciesReason } from '../utils/spotScorer.js';
import Sparkline from './Sparkline';
import { CheckIcon, CloseIcon, PinIcon, TrashIcon } from './Icons';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  lang: Lang;
  t: TFunc;
  fishList: FishSpecies[];
  spot: Spot;
  forecast: SpotForecast | null;
  entry: ScoredSpot | null;
  offset: number;
  pendingPin: boolean;
  pinError: string | null;
  onRetryPin: () => void;
  onClose: () => void;
  onOffset: (offset: number) => void;
  customName: string;
  onCustomName: (name: string) => void;
  onSavePin: () => void;
  onDeletePin: () => void;
  isSavedPin: boolean;
  customDirty: boolean;
};

function coordText(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${ns}, ${Math.abs(lon).toFixed(4)}° ${ew}`;
}

/** Spot card: score, safety, live metrics, 3 sparklines, score breakdown and top fish with bait/lure advice. */
export default function SpotDetail({
  lang,
  t,
  fishList,
  spot,
  forecast,
  entry,
  offset: _offset,
  pendingPin,
  pinError,
  onRetryPin,
  onClose,
  onOffset,
  customName,
  onCustomName,
  onSavePin,
  onDeletePin,
  isSavedPin,
  customDirty,
}: Props) {
  const [expandedFish, setExpandedFish] = useState<string | null>(null);
  const displaySpot = entry?.spot ?? spot;
  const title = lang === 'ar' ? displaySpot.nameAr : lang === 'fr' ? displaySpot.nameFr : displaySpot.name;
  const typeText = lang === 'ar' ? displaySpot.typeAr : lang === 'fr' ? displaySpot.typeFr : displaySpot.type;
  const custom = Boolean(displaySpot.custom);

  const head = (
    <div className="detail-head">
      <div className="detail-title">
        <span className="detail-type">
          {custom ? <PinIcon size={12} /> : null}
          {typeText}
        </span>
        <h2>{title}</h2>
        <span className="detail-coords">{coordText(displaySpot.lat, displaySpot.lon)}</span>
      </div>
      <button type="button" className="icon-btn small" onClick={onClose} aria-label={t('btn.close')}>
        <CloseIcon size={16} />
      </button>
    </div>
  );

  if (!entry || !forecast) {
    return (
      <section className="card detail-card" aria-label={title}>
        {head}
        <div className="detail-state">
          {pinError ? (
            <>
              <p>{t('detail.pinError')}</p>
              <button type="button" className="ghost-btn" onClick={onRetryPin}>
                {t('detail.retryPin')}
              </button>
            </>
          ) : (
            <>
              <span className="spinner" aria-hidden="true" />
              <p>{pendingPin ? t('detail.loadingPin') : t('detail.noForecast')}</p>
            </>
          )}
        </div>
      </section>
    );
  }

  const { score, conditions } = entry;
  const w = conditions.weather;
  const m = conditions.marine;
  const tide = conditions.tide;
  const iso = entry.forecast.weatherSeries.time[entry.offset] ?? conditions.iso;
  const goodWind = w.windSpeed <= 22 && w.windGusts <= 35;
  const goodSwell = m.swellWaveHeight >= 0.4 && m.swellWaveHeight <= 1.9 && m.swellWavePeriod >= 8 && m.swellWavePeriod <= 16;
  const goodWaves = m.waveHeight <= 1.8;
  const goodTide = (displaySpot.bestTide || []).includes(tide.state);
  const goodSea = m.seaSurfaceTemperature >= 15 && m.seaSurfaceTemperature <= 22;
  const goodPressure = w.pressure >= 1012 && w.pressure <= 1025;
  const tierLabel = score.tier === 'green' ? t('tier.good') : score.tier === 'amber' ? t('tier.fair') : t('tier.poor');
  const safetyTexts = score.safetyFlags.map((flag) => t(`safety.${flag.key}`, flag.values));
  const summary = loc(displaySpot.description, lang);
  const tip = loc(displaySpot.tip, lang);

  const parts: { key: string; label: string; value: number; color: string }[] = [
    { key: 'swell', label: t('detail.partSwell'), value: score.parts.swell, color: '#38bdf8' },
    { key: 'wind', label: t('detail.partWind'), value: score.parts.wind, color: '#2dd4bf' },
    { key: 'tide', label: t('detail.partTide'), value: score.parts.tide, color: '#fbbf24' },
    { key: 'time', label: t('detail.partTime'), value: score.parts.time, color: '#a78bfa' },
  ];

  const ws = forecast.weatherSeries;
  const ms = forecast.marineSeries;

  return (
    <section className="card detail-card" aria-label={title}>
      {head}

      <div className="detail-scroll">
        {summary && <p className="detail-summary">{summary}</p>}

        {custom && (
          <div className="pin-editor">
            <div className="pin-editor-row">
              <input
                type="text"
                value={customName}
                maxLength={40}
                onChange={(e) => onCustomName(e.target.value)}
                placeholder={t('detail.namePlaceholder')}
                aria-label={t('detail.namePlaceholder')}
              />
              <button
                type="button"
                className={`save-pin-btn${isSavedPin && !customDirty ? ' saved' : ''}`}
                onClick={onSavePin}
                disabled={!customName.trim() || (isSavedPin && !customDirty)}
              >
                {isSavedPin && !customDirty ? <CheckIcon size={14} /> : <PinIcon size={14} />}
                {isSavedPin && !customDirty ? t('btn.saved') : t('btn.savePin')}
              </button>
            </div>
            <div className="pin-editor-foot">
              <span>{isSavedPin ? t('detail.savedTag') : t('detail.customHint')}</span>
              {isSavedPin && (
                <button type="button" className="text-danger" onClick={onDeletePin}>
                  <TrashIcon size={13} /> {t('btn.deletePin')}
                </button>
              )}
            </div>
          </div>
        )}

        <div className={`score-hero tier-${score.tier}`}>
          <div className="score-ring">
            <span className="score-num">{score.overallScore}</span>
            <span className="score-den">/100</span>
          </div>
          <div className="score-meta">
            <div className="score-badges">
              <span className={`verdict-chip tier-${score.tier}`}>{tierLabel}</span>
              <span className={`safety-badge ${score.safetyLevel.toLowerCase()}`}>
                {score.safetyLevel === 'DANGEROUS' ? 'DANGEROUS' : score.safetyLevel === 'CAUTION' ? 'CAUTION' : 'SAFE'}
              </span>
            </div>
            <span className="hero-note">
              {t('detail.forecastAt', { time: fmtDateTime(iso, lang) })}
            </span>
          </div>
        </div>

        <div className="metrics">
          <div className={`metric${goodWind ? ' good' : ''}`}>
            <span className="metric-label">{t('detail.wind')}</span>
            <span className="metric-value">
              {Math.round(w.windSpeed)} <small>{t('unit.kmh')}</small>
            </span>
            <span className="metric-sub">
              {compass(w.windDirection)} · {t('detail.gusts')} {Math.round(w.windGusts)}
            </span>
          </div>
          <div className={`metric${goodSwell ? ' good' : ''}`}>
            <span className="metric-label">{t('detail.swell')}</span>
            <span className="metric-value">
              {m.swellWaveHeight.toFixed(1)} <small>{t('unit.m')}</small>
              <em>{Math.round(m.swellWavePeriod)} {t('unit.s')}</em>
            </span>
            <span className="metric-sub">
              {compass(m.swellWaveDirection)} · {t('detail.period')}
            </span>
          </div>
          <div className={`metric${goodWaves ? ' good' : ''}`}>
            <span className="metric-label">{t('detail.waves')}</span>
            <span className="metric-value">
              {m.waveHeight.toFixed(1)} <small>{t('unit.m')}</small>
              <em>{Math.round(m.wavePeriod)} {t('unit.s')}</em>
            </span>
            <span className="metric-sub">{compass(m.waveDirection)}</span>
          </div>
          <div className={`metric${goodTide ? ' good' : ''}`}>
            <span className="metric-label">{t('detail.tide')}</span>
            <span className={`metric-value tide-${tide.state}`}>
              {t(`tide.${tide.state}`)}
              <em>{tide.level.toFixed(2)} {t('unit.m')}</em>
            </span>
            <span className="metric-sub">
              {tide.nextHigh
                ? `${t('detail.nextHigh')} ${fmtTime(tide.nextHigh.timeIso, lang)} (${t('detail.inHours', { h: tide.nextHigh.hoursAway })})`
                : tide.nextLow
                  ? `${t('detail.nextLow')} ${fmtTime(tide.nextLow.timeIso, lang)}`
                  : '—'}
            </span>
          </div>
          <div className={`metric${goodSea ? ' good' : ''}`}>
            <span className="metric-label">{t('detail.sea')}</span>
            <span className="metric-value">
              {m.seaSurfaceTemperature > 0 ? Math.round(m.seaSurfaceTemperature) : '–'} <small>{t('unit.c')}</small>
            </span>
            <span className="metric-sub">
              {t('detail.air')} {Math.round(w.temperature)} {t('unit.c')}
            </span>
          </div>
          <div className={`metric${goodPressure ? ' good' : ''}`}>
            <span className="metric-label">{t('detail.pressure')}</span>
            <span className="metric-value">
              {Math.round(w.pressure)} <small>{t('unit.hpa')}</small>
            </span>
            <span className="metric-sub">
              {t('detail.cloud')} {Math.round(w.cloudCover)}
              {t('unit.pct')}
            </span>
          </div>
        </div>

        <div className="charts">
          <div className="section-line">
            <h3>{t('timeline.title')} · 72h</h3>
            <span>{t('detail.chartHint')}</span>
          </div>
          <Sparkline
            values={ws.windSpeed}
            offset={entry.offset}
            color="#38bdf8"
            label={`${t('detail.wind')} (${t('unit.kmh')})`}
            valueText={`${Math.round(w.windSpeed)} ${t('unit.kmh')}`}
            onClickOffset={onOffset}
          />
          <Sparkline
            values={ms.swellWaveHeight}
            offset={entry.offset}
            color="#2dd4bf"
            label={`${t('detail.swell')} (${t('unit.m')})`}
            valueText={`${m.swellWaveHeight.toFixed(1)} ${t('unit.m')} · ${Math.round(m.swellWavePeriod)} ${t('unit.s')}`}
            onClickOffset={onOffset}
          />
          <Sparkline
            values={ms.seaLevelHeightMsl}
            offset={entry.offset}
            color="#fbbf24"
            label={`${t('detail.tide')} (${t('unit.m')})`}
            valueText={`${tide.level.toFixed(2)} ${t('unit.m')}`}
            onClickOffset={onOffset}
          />
        </div>

        <div className="parts">
          <div className="section-line">
            <h3>{t('detail.parts')}</h3>
          </div>
          <div className="parts-grid">
            {parts.map((p) => (
              <div className="part" key={p.key}>
                <span className="part-label">{p.label}</span>
                <span className="part-bar">
                  <i style={{ width: `${Math.max(2, Math.min(100, p.value))}%`, background: p.color }} />
                </span>
                <span className="part-val">{p.value}</span>
              </div>
            ))}
          </div>
        </div>

        <details className="explain-box">
          <summary>{t('detail.explainTitle')}</summary>
          <p>{t('detail.explainBody')}</p>
        </details>

        <div className="fish-section">
          <div className="section-line">
            <h3>{t('detail.fishTitle')}</h3>
            <span>{t('detail.fishSub')}</span>
          </div>
          {score.activeSpecies.map((cand, i) => {
            const fish = fishById(fishList, cand.speciesId);
            if (!fish) return null;
            const isTop = i === 0;
            const open = isTop || expandedFish === cand.speciesId;
            return (
              <article className={`fish-card${isTop ? ' top' : ''}${open ? ' open' : ''}`} key={cand.speciesId}>
                <button type="button" className="fish-head fish-toggle" onClick={() => setExpandedFish(open && !isTop ? null : cand.speciesId)} aria-expanded={open}>
                  <span className="fish-emoji" aria-hidden="true">
                    {fish.emoji}
                  </span>
                  <div className="fish-names">
                    <strong>{fishName(fish, lang)}</strong>
                    <span>{fishAlt(fish, lang)}</span>
                  </div>
                  <span className="fish-score">
                    {cand.score}
                    <small>/100</small>
                  </span>
                  <span className="fish-chevron">{open ? '▾' : '▸'}</span>
                </button>
                <div className="fish-bar">
                  <i style={{ width: `${Math.max(4, Math.min(100, cand.score))}%` }} />
                </div>
                <p className="fish-reason">{formatSpeciesReason(cand, lang)}</p>
                {open && (
                  <div className="fish-advice">
                    <div className="advice-row">
                      <span className="advice-label">{t('fish.habitat')}</span>
                      <p className="advice-text">{fish.habitat}</p>
                    </div>
                    <div className="advice-row">
                      <span className="advice-label">{t('fish.depth')}</span>
                      <p className="advice-text">{fish.depth}</p>
                    </div>
                    <div className="advice-row">
                      <span className="advice-label">{t('detail.bait')}</span>
                      <div className="chips">
                        {locList(fish.baits, lang).map((b: string) => (
                          <span className="chip" key={b}>
                            {b}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="advice-row">
                      <span className="advice-label">{t('detail.rig')}</span>
                      <p className="advice-text">{loc(fish.rig, lang)}</p>
                    </div>
                    {fish.tip?.en && (
                      <div className="advice-row">
                        <span className="advice-label">{t('detail.tip')}</span>
                        <p className="advice-text">{loc(fish.tip, lang)}</p>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
          {tip && (
            <div className="tip-box">
              <span className="tip-title">{t('detail.tip')}</span>
              <p>{tip}</p>
            </div>
          )}
        </div>

        <div className={`safety-box ${score.safetyLevel.toLowerCase()}`} role="status">
          <div className="safety-box-title">
            <span className="safety-ico" aria-hidden="true">
              {score.safetyLevel === 'SAFE' ? '✓' : '!'}
            </span>
            {t('safety.title')} <small style={{ opacity: 0.7, fontWeight: 400 }}>(low priority)</small>
          </div>
          {safetyTexts.length > 0 ? (
            <ul>
              {safetyTexts.map((text, i) => (
                <li key={i}>{text}</li>
              ))}
            </ul>
          ) : (
            <p>{t('safety.safe')}</p>
          )}
          {score.safetyLevel === 'DANGEROUS' && (
            <p className="safety-strong">{lang === 'fr' ? 'Ne sortez pas sur les rochers ou la digue.' : lang === 'ar' ? 'لا تخرج إلى الصخور أو الكسر في هذه الظروف.' : 'Do not go out on the rocks or jetty in these conditions.'}</p>
          )}
        </div>
      </div>
    </section>
  );
}
