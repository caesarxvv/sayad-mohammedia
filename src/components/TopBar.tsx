import { forwardRef } from 'react';
import type { Conditions, FlowLayerMode, Lang } from '../types';
import { fmtTime, translate } from '../i18n.js';
import { compass } from '../utils/spotScorer.js';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  RefreshIcon,
  WindIcon,
  WaveIcon,
} from './Icons';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  lang: Lang;
  ticker: Conditions | null;
  spotLabel: string;
  layerMode: FlowLayerMode;
  onLayerMode: (mode: FlowLayerMode) => void;
  onLang: (lang: Lang) => void;
  onRefresh: () => void;
  loading: boolean;
  hasData: boolean;
  isStale: boolean;
  lastUpdatedIso: string | null;
  errorText: string;
  onToggleSpots?: () => void;
  onOpenFish?: () => void;
  onImportTide?: () => void;
  userEmail?: string | null;
  onAccount?: () => void;
};

/** Top HUD: brand, live marine ticker, layer/language toggles and live refresh pill. */
const TopBar = forwardRef<HTMLElement, Props>(function TopBar(
  {
    lang,
    ticker,
    spotLabel,
    layerMode,
    onLayerMode,
    onLang,
    onRefresh,
    loading,
    hasData,
    isStale,
    lastUpdatedIso,
    errorText,
  },
  ref,
) {
  const t: TFunc = (key, vars) => translate(lang, key, vars);

  const wind = ticker?.weather.windSpeed ?? 0;
  const windDir = ticker?.weather.windDirection ?? 0;
  const swell = ticker?.marine.swellWaveHeight ?? 0;
  const period = ticker?.marine.swellWavePeriod ?? 0;
  const sea = ticker?.marine.seaSurfaceTemperature ?? 0;
  const tide = ticker?.tide.state ?? 'rising';

  let statusClass = 'live';
  let statusText = '';
  if (loading && !hasData) {
    statusClass = 'loading';
    statusText = t('status.loading');
  } else if (errorText && hasData) {
    statusClass = 'stale';
    statusText = `${t('status.offline')}${lastUpdatedIso ? ` · ${fmtTime(lastUpdatedIso, lang)}` : ''}`;
  } else if (loading && hasData) {
    statusClass = 'loading';
    statusText = t('status.updating');
  } else if (isStale) {
    statusClass = 'stale';
    statusText = `${t('status.cached')}${lastUpdatedIso ? ` · ${fmtTime(lastUpdatedIso, lang)}` : ''}`;
  } else {
    statusClass = 'live';
    statusText = `${t('status.live')}${lastUpdatedIso ? ` · ${fmtTime(lastUpdatedIso, lang)}` : ''}`;
  }

  const layers: { id: FlowLayerMode; label: string }[] = [
    { id: 'wind', label: t('layer.wind') },
    { id: 'swell', label: t('layer.swell') },
    { id: 'depth', label: t('layer.depth') },
    { id: 'fish', label: t('layer.fish') },
    { id: 'off', label: t('layer.off') },
  ];
  const langs: { id: Lang; label: string; title: string }[] = [
    { id: 'en', label: 'EN', title: 'English' },
    { id: 'fr', label: 'FR', title: 'Français' },
    { id: 'ar', label: 'AR', title: 'الدارجة / العربية' },
  ];

  return (
    <header className="topbar" ref={ref}>
      <div className="topbar-main glass">
        <div className="brand">
          <img src="/logo.png?v=2" alt="Masyad logo" className="logo-mark" width={46} height={46} />
          <div className="brand-text">
            <h1>
              {t('app.title')} <span className="brand-ar">مصيد</span>
            </h1>
            <p>{t('app.subtitle')}</p>
          </div>
        </div>

        <div className="ticker" aria-label="Live Atlantic marine conditions">
          <div className="tick tick-wind" title={`${t('ticker.wind')} · ${spotLabel} (${compass(windDir)} ${Math.round(windDir)}°)`}>
            <span className="tick-icon wind">
              <WindIcon size={15} />
            </span>
            <div className="tick-body">
              <span className="tick-label">{t('ticker.wind')}</span>
              <span className="tick-value" dir="ltr">
                {Math.round(wind)} <small>{t('unit.kmh')}</small>
                <em className="wind-compass">{compass(windDir)}</em>
                <span className="wind-arrow" style={{ transform: `rotate(${windDir + 180}deg)` }} aria-hidden="true">
                  ↑
                </span>
              </span>
            </div>
          </div>
          <div className="tick tick-swell" title={`${t('ticker.swell')} · ${spotLabel}`}>
            <span className="tick-icon swell">
              <WaveIcon size={15} />
            </span>
            <div className="tick-body">
              <span className="tick-label">{t('ticker.swell')}</span>
              <span className="tick-value">
                {swell.toFixed(1)} <small>{t('unit.m')}</small>
                <em>
                  {Math.round(period)} {t('unit.s')}
                </em>
              </span>
            </div>
          </div>
          <div className="tick tick-sea">
            <span className="tick-icon sea">≈</span>
            <div className="tick-body">
              <span className="tick-label">{t('ticker.sea')}</span>
              <span className="tick-value">
                {sea > 0 ? Math.round(sea) : '–'} <small>{t('unit.c')}</small>
              </span>
            </div>
          </div>
          <div className="tick tick-tide">
            <span className={`tide-ico ${tide}`}>{tide === 'rising' ? <ArrowUpIcon size={16} /> : <ArrowDownIcon size={16} />}</span>
            <div className="tick-body">
              <span className="tick-label">{t('ticker.tide')}</span>
              <span className={`tick-value tide-text ${tide}`}>{t(`tide.${tide}`)}</span>
            </div>
          </div>
        </div>

        <div className="top-actions">
          <div className="seg layer-seg" role="group" aria-label={t('layer.label')}>
            {layers.map((l) => (
              <button
                key={l.id}
                type="button"
                className={layerMode === l.id ? 'active' : ''}
                aria-pressed={layerMode === l.id}
                onClick={() => onLayerMode(l.id)}
                title={`${t('layer.label')}: ${l.label}`}
              >
                {l.label}
              </button>
            ))}
          </div>

          <div className="seg lang-seg" role="group" aria-label="Language">
            {langs.map((l) => (
              <button
                key={l.id}
                type="button"
                className={lang === l.id ? 'active' : ''}
                aria-pressed={lang === l.id}
                onClick={() => onLang(l.id)}
                title={l.title}
              >
                {l.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`status-pill topbar-live-pill ${statusClass}`}
            onClick={onRefresh}
            title={errorText || t('status.refresh')}
            aria-label={`${statusText}. ${t('status.refresh')}`}
          >
            <span className="status-dot" aria-hidden="true" />
            <span className="status-text">{statusText}</span>
            <RefreshIcon size={13} className={loading ? 'spin' : ''} />
          </button>
        </div>
      </div>
    </header>
  );
});

export default TopBar;
