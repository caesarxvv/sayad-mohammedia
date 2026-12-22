import { forwardRef } from 'react';
import type { Conditions, FlowLayerMode, Lang } from '../types';
import { fmtTime, translate } from '../i18n.js';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  MenuIcon,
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
  onToggleSpots: () => void;
  onOpenFish: () => void;
  onRefresh: () => void;
  onImportTide?: () => void;
  loading: boolean;
  hasData: boolean;
  isStale: boolean;
  lastUpdatedIso: string | null;
  errorText: string;
  userEmail: string | null;
  onAccount: () => void;
  canInstall: boolean;
  onInstall: () => void;
};

/** Top HUD: brand, live marine ticker and layer/language/settings/copilot controls. */
const TopBar = forwardRef<HTMLElement, Props>(function TopBar(
  {
    lang,
    ticker,
    spotLabel,
    layerMode,
    onLayerMode,
    onLang,
    onToggleSpots,
    onOpenFish,
    onRefresh,
    onImportTide,
    loading,
    hasData,
    isStale,
    lastUpdatedIso,
    errorText,
    userEmail,
    onAccount,
    canInstall,
    onInstall,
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
          <img src="/logo.png" alt="Sayad Mohammedia logo" className="logo-mark" width={46} height={46} />
          <div className="brand-text">
            <h1>
              {t('app.title')} <span className="brand-ar">صياد المحمدية</span>
            </h1>
            <p>{t('app.subtitle')}</p>
          </div>
        </div>

        <div className="ticker" aria-label="Live Atlantic marine conditions">
          <div className="tick tick-wind" title={`${t('ticker.wind')} · ${spotLabel}`}>
            <span className="tick-icon wind">
              <WindIcon size={15} />
            </span>
            <div className="tick-body">
              <span className="tick-label">{t('ticker.wind')}</span>
              <span className="tick-value">
                {Math.round(wind)} <small>{t('unit.kmh')}</small>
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

          <button type="button" className="icon-btn spots-btn" onClick={onToggleSpots} aria-label={t('btn.spots')} title={t('btn.spots')}>
            <MenuIcon size={18} />
            <span>{t('btn.spots')}</span>
          </button>

          <button type="button" className="icon-btn fish-btn" onClick={onOpenFish} aria-label={t('btn.fish')} title={t('btn.fish')}>
            <span aria-hidden="true">🐟</span>
            <span>{t('btn.fish')}</span>
          </button>

        </div>
      </div>

      <div className="topbar-foot">
        <button
          type="button"
          className={`status-pill ${statusClass}`}
          onClick={onRefresh}
          title={errorText || t('status.refresh')}
          aria-label={`${statusText}. ${t('status.refresh')}`}
        >
          <span className="status-dot" aria-hidden="true" />
          <span className="status-text">{statusText}</span>
          <RefreshIcon size={13} className={loading ? 'spin' : ''} />
        </button>
        {onImportTide ? (
          <button type="button" className="status-pill tide-import-btn" onClick={onImportTide} title={t('btn.tide')}>
            {t('btn.tide')}
          </button>
        ) : null}
        {canInstall ? (
          <button type="button" className="status-pill install-pill" onClick={onInstall} title={t('onboard.install')}>
            ⬇ {t('onboard.install')}
          </button>
        ) : null}
        <button type="button" className="status-pill account-pill" onClick={onAccount} title={t('auth.title')} aria-label={t('auth.title')}>
          <span aria-hidden="true">👤</span>
          <span className="status-text">{userEmail ? userEmail.split('@')[0] : t('auth.signIn')}</span>
        </button>
      </div>
    </header>
  );
});

export default TopBar;
