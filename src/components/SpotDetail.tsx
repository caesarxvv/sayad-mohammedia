import { useEffect, useState } from 'react';
import type { FishSpecies, Lang, ScoredSpot, Spot, SpotForecast } from '../types';
import { saveCatch, deleteCatch, loadCatches } from '../utils/catchLog';
import type { CatchEntry } from '../utils/catchLog';
import { fishAlt, fishById, fishName, fmtDateTime, fmtTime, loc, locList } from '../i18n.js';
import { compass, formatSpeciesReason } from '../utils/spotScorer.js';
import { applyImportedTide } from '../utils/conditions';
import { moonPhase } from '../utils/astro.js';
import { supabase } from '../services/supabase';
import Sparkline from './Sparkline';
import WhyScore from './WhyScore';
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
  customNotes: string;
  onCustomNotes: (notes: string) => void;
  onSavePin: () => void;
  onDeletePin: () => void;
  isSavedPin: boolean;
  customDirty: boolean;
};

function beaufortFromKmh(kmh: number): number {
  const kt = kmh / 1.852;
  const thresholds = [1, 4, 7, 11, 17, 22, 28, 34, 41, 48, 56, 64];
  for (let i = 0; i < thresholds.length; i++) {
    if (kt < thresholds[i]) return i;
  }
  return 12;
}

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
  customNotes,
  onCustomNotes,
  onSavePin,
  onDeletePin,
  isSavedPin,
  customDirty,
}: Props) {
  const [expandedFish, setExpandedFish] = useState<string | null>(null);
  const [forecastTab, setForecastTab] = useState<'weather' | 'solunar' | 'tides'>('weather');
  const [showCatchForm, setShowCatchForm] = useState(false);
  const [catchSpecies, setCatchSpecies] = useState<string>(fishList[0]?.id ?? '');
  const [catchCount, setCatchCount] = useState<number>(1);
  const [catchNotes, setCatchNotes] = useState<string>('');
  const [catchResult, setCatchResult] = useState<'good' | 'fair' | 'poor'>('good');
  const [catches, setCatches] = useState<CatchEntry[]>([]);
  const [catchError, setCatchError] = useState<string | null>(null);
  const [rulesText, setRulesText] = useState<{ en: string; fr: string; ar: string }>({ en: 'Check size limits, seasons, and protected species before keeping a fish.', fr: 'Vérifiez les tailles minimales, les saisons et les espèces protégées avant de garder un poisson.', ar: 'تحقق من حدود الحجم والمواسم والأنواع المحمية قبل الاحتفاظ بالسمك.' });
  useEffect(() => {
    if (!supabase) return;
    (async () => {
      try {
        const { data } = await supabase.from('app_content').select('value').eq('key', 'local_rules').maybeSingle();
        if (data?.value) { const v = JSON.parse(data.value); setRulesText({ en: v.en ?? rulesText.en, fr: v.fr ?? rulesText.fr, ar: v.ar ?? rulesText.ar }); }
      } catch { /* keep default */ }
    })();
  }, []);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const all = await loadCatches();
      if (!cancelled) setCatches(all.filter((c) => c.spotId === spot.id));
    })();
    return () => { cancelled = true; };
  }, [spot.id]);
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
        {displaySpot.zoneName ? (
          <span className="detail-shore">{displaySpot.zoneName}</span>
        ) : null}
        {entry?.score?.fishability_status === 'HAZARDOUS' ? (
          <span className="detail-shore detail-hazard">{lang === 'ar' ? 'خطر: حد الأمان تجاوز الحد' : lang === 'fr' ? 'Danger : plafond de sécurité dépassé' : 'Hazardous: safety limit exceeded'}</span>
        ) : null}
      </div>
      <button type="button" className="icon-btn small" onClick={() => {
        const text = `${title} — ${lang === 'ar' ? 'نشاط الصيد' : lang === 'fr' ? 'Activité' : 'Bite'} ${entry?.score?.bite_score ?? entry?.score?.overallScore ?? ''}/100 · ${lang === 'ar' ? 'الأمان' : lang === 'fr' ? 'Sécurité' : 'Safety'} ${entry?.score?.safety_score ?? ''}/100`;
        const link = `${window.location.origin}${window.location.pathname}?spot=${encodeURIComponent(spot.id)}`;
        if (navigator.share) navigator.share({ title, text, url: link }).catch(() => {});
        else navigator.clipboard?.writeText(`${text}\n${link}`).catch(() => {});
      }} aria-label="Share">
        ↗
      </button>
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
  const safetyBand = score.safety_band ?? (score.fishability_status === 'HAZARDOUS' ? 'HAZARDOUS' : score.safetyLevel === 'CAUTION' ? 'CAUTION' : 'SAFE');
  const hazard = safetyBand === 'HAZARDOUS';
  const safetyScore = score.safety_score ?? 0;
  const biteScore = score.bite_score ?? score.overallScore;
  const biteTier = hazard || biteScore < 45 ? 'red' : biteScore >= 75 ? 'green' : 'amber';
  const tierLabel = biteTier === 'green' ? t('tier.good') : biteTier === 'amber' ? t('tier.fair') : t('tier.poor');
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
  const ms = applyImportedTide(forecast.marineSeries);

  return (
    <section className="card detail-card" aria-label={title}>
      {head}

      <div className="detail-scroll">
        {summary && <p className="detail-summary">{summary}</p>}

        {forecastTab === 'solunar' && (() => {
          const moon = moonPhase(iso);
          return (
            <div className="moon-card">
              <strong>{lang === 'ar' ? 'طور القمر' : lang === 'fr' ? 'Phase lunaire' : 'Moon phase'}: {moon.name.replace(/_/g, ' ')}</strong>
              <span>{Math.round(moon.illumination * 100)}% {lang === 'ar' ? 'إضاءة' : lang === 'fr' ? 'illumination' : 'illumination'}</span>
              {moon.springTide && <span>{lang === 'ar' ? 'مد كبير' : lang === 'fr' ? 'Marée de vive-eau' : 'Spring tide'}</span>}
            </div>
          );
        })()}

        {forecastTab === 'solunar' && (
        <div className="rules-card">
          <strong>{lang === 'ar' ? 'القواعد المحلية' : lang === 'fr' ? 'Règles locales' : 'Local rules'}</strong>
          <p>{lang === 'ar' ? rulesText.ar : lang === 'fr' ? rulesText.fr : rulesText.en}</p>
          {score.activeSpecies.length > 0 && (
            <ul className="rules-list">
              {score.activeSpecies.slice(0, 4).map((s) => {
                const info = fishList.find((f) => f.id === s.speciesId) as any;
                const safety = String(info?.safety || '');
                const minSize = safety.match(/Min legal size ([^;]+)/i)?.[1] || safety.match(/min size \(([^)]+)\)/i)?.[1];
                const special = /protected|regulated/i.test(safety) ? (lang === 'ar' ? 'منظم أو محمي' : lang === 'fr' ? 'réglementé ou protégé' : 'regulated or protected') : '';
                return (
                  <li key={s.speciesId}>
                    {s.name}
                    {minSize ? ` — min ${minSize}` : ''}
                    {info?.peak ? ` · ${info.peak}` : ''}
                    {special ? ` · ${special}` : ''}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        )}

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
            <textarea
              className="pin-notes"
              value={customNotes}
              onChange={(e) => onCustomNotes(e.target.value)}
              placeholder={t('detail.notesPlaceholder')}
              rows={3}
            />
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

        {forecastTab === 'weather' && (
          <WhyScore lang={lang} t={t} entry={entry} fetchedAt={iso} />
        )}

        <div className="forecast-tabs" role="tablist">
          {(['weather', 'solunar', 'tides'] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={forecastTab === id}
              className={`forecast-tab${forecastTab === id ? ' active' : ''}`}
              onClick={() => setForecastTab(id)}
            >
              {id === 'weather' ? (lang === 'ar' ? 'الطقس' : lang === 'fr' ? 'Météo' : 'Weather') : id === 'solunar' ? (lang === 'ar' ? 'شمس/قمر' : lang === 'fr' ? 'Solunar' : 'Solunar') : (lang === 'ar' ? 'المد' : lang === 'fr' ? 'Marées' : 'Tides')}
            </button>
          ))}
        </div>

        {forecastTab === 'weather' && (
        <>
        <div className={`condition-banner tier-${biteTier}`}>
          <strong>{tierLabel}</strong>
          <span>{Math.round(w.windSpeed)} {t('unit.kmh')} · Beaufort {beaufortFromKmh(w.windSpeed)} · {m.waveHeight.toFixed(1)} {t('unit.m')} {lang === 'ar' ? 'أمواج' : lang === 'fr' ? 'vagues' : 'waves'}</span>
        </div>
        <div className={`score-hero tier-${biteTier}${hazard ? ' hazard' : ''}`}>
          <div className="score-ring" title={t('score.bite')}>
            <span className="score-num">{biteScore}</span>
            <span className="score-den">/100</span>
            <span className="score-ring-label">{t('score.bite')}</span>
          </div>
          <div className="score-meta">
            <div className="score-badges">
              <span className={`verdict-chip tier-${biteTier}`}>{tierLabel}</span>
              <span className={`safety-badge ${hazard ? 'dangerous' : safetyBand.toLowerCase()}`}>{safetyBand}</span>
            </div>
            <div className="score-layers">
              <div className="score-layer">
                <span>{t('score.safety')}</span>
                <i><b style={{ width: `${Math.max(2, Math.min(100, safetyScore))}%` }} /></i>
                <strong>{safetyScore}/100</strong>
              </div>
              <div className="score-layer bite">
                <span>{t('score.bite')}</span>
                <i><b style={{ width: `${Math.max(2, Math.min(100, biteScore))}%` }} /></i>
                <strong>{biteScore}/100</strong>
              </div>
            </div>
            <span className="hero-note">
              {t('detail.forecastAt', { time: fmtDateTime(iso, lang) })}
            </span>
          </div>
        </div>

        <div className={`tip-box decision-card ${hazard || biteScore < 45 ? 'no-go' : biteScore >= 75 ? 'go' : 'caution'}`}>
          <span className="tip-title">
            {hazard || biteScore < 45
              ? (lang === 'ar' ? 'لا تذهب' : lang === 'fr' ? 'Ne pas y aller' : 'No-Go')
              : biteScore >= 75
              ? (lang === 'ar' ? 'اذهب' : lang === 'fr' ? 'Y aller' : 'Go')
              : (lang === 'ar' ? 'توخّ الحذر' : lang === 'fr' ? 'Prudence' : 'Caution')}
          </span>
          <p>
            {hazard
              ? (lang === 'ar' ? 'حد الأمان تجاوز الحد. لا تخرج إلى الصخور أو الكسر.' : lang === 'fr' ? 'Le plafond de sécurité est dépassé. Ne sortez pas sur les rochers ou la digue.' : 'A safety limit is exceeded. Do not go out on the rocks or jetty.')
              : biteScore >= 75
              ? (lang === 'ar' ? 'فرص جيدة. تابع الخطة مع مراقبة المد والرياح.' : lang === 'fr' ? 'Bonnes chances. Suivez le plan en surveillant houle et vent.' : 'Good chances. Follow the plan while watching swell and wind.')
              : biteScore >= 45
              ? (lang === 'ar' ? 'ظروف متوسطة. توخّ الحذر واحتفظ بمخرج آمن.' : lang === 'fr' ? 'Conditions moyennes. Prudence et issue de secours.' : 'Marginal conditions. Proceed with caution and keep an escape route.')
              : (lang === 'ar' ? 'ظروف ضعيفة. اختر وقتاً أو مكاناً آخر.' : lang === 'fr' ? 'Conditions faibles. Choisissez un autre moment ou spot.' : 'Poor conditions. Pick another time or spot.')}
          </p>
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
          <p>{lang === 'ar' ? 'النتيجة مفصولة إلى طبقتين: أمان البحر (0–100) ونشاط عض السمك (0–100). لا نخلطهما أبدا. إذا تجاوز المد أو الدوران أو الريح حد الأمان الخاص بالمكان، يصبح الوضع خطيرا مهما كان نشاط السمك. افتح "لماذا هذه النتيجة؟" فوق لرؤية كل المدخلات والأوزان.' : lang === 'fr' ? "Le score est séparé en deux couches : sécurité en mer (0–100) et activité de morsure (0–100). Elles ne sont jamais mélangées. Si houle, période ou vent dépassent la limite du poste, le statut devient dangereux quelle que soit l'activité." : 'The score is split into two layers: sea safety (0–100) and fish bite activity (0–100). They are never blended. If swell, period or wind exceeds the limit for the spot, the status becomes hazardous whatever the bite activity is. Open “Why this score?” above to see every input and weight.'}</p>
        </details>
        </>
        )}

        {forecastTab === 'solunar' && (
          <div className="solunar-block">
            <div className="metric" style={{ marginBottom: 8 }}>
              <span className="metric-label">{lang === 'ar' ? 'أفضل الأوقات' : lang === 'fr' ? 'Meilleurs moments' : 'Best times'}</span>
              <span className="metric-value">{(displaySpot.bestTimes || []).join(', ') || '—'}</span>
            </div>
          </div>
        )}

        {forecastTab === 'tides' && (
          <div className="tides-block">
            <div className={`metric${tide.state === 'rising' ? ' good' : ''}`} style={{ marginBottom: 8 }}>
              <span className="metric-label">{t('detail.tide')}</span>
              <span className={`metric-value tide-${tide.state}`}>{t(`tide.${tide.state}`)} <em>{tide.level.toFixed(2)} {t('unit.m')}</em></span>
              <span className="metric-sub">
                {tide.nextHigh ? `${t('detail.nextHigh')} ${fmtTime(tide.nextHigh.timeIso, lang)} (${t('detail.inHours', { h: tide.nextHigh.hoursAway })})` : tide.nextLow ? `${t('detail.nextLow')} ${fmtTime(tide.nextLow.timeIso, lang)}` : '—'}
              </span>
            </div>
            <Sparkline values={ms.seaLevelHeightMsl} offset={entry.offset} color="#fbbf24" label={`${t('detail.tide')} (${t('unit.m')})`} valueText={`${tide.level.toFixed(2)} ${t('unit.m')}`} onClickOffset={onOffset} />
          </div>
        )}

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
                      <a
                        className="fish-more-link"
                        href={`/tide-tackle.html?fish=${fish.id}`}
                        title={lang === 'ar' ? 'افتح صفحة هذا النوع في الموسوعة' : lang === 'fr' ? 'Ouvrir la fiche dans le guide' : 'Open this species in the cyclopedia'}
                      >
                        {lang === 'ar' ? 'المزيد من المعلومات →' : lang === 'fr' ? 'Plus d’infos →' : 'More info →'}
                      </a>
                    </div>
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

        <div className={`safety-box ${hazard ? 'dangerous' : safetyBand.toLowerCase()}`} role="status">
          <div className="safety-box-title">
            <span className="safety-ico" aria-hidden="true">
              {safetyBand === 'SAFE' ? '✓' : '!'}
            </span>
            {t('safety.title')} <small style={{ opacity: 0.8, fontWeight: 700 }}>{safetyBand} · {safetyScore}/100</small>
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
          {hazard && (
            <p className="safety-strong">{lang === 'fr' ? 'Ne sortez pas sur les rochers ou la digue.' : lang === 'ar' ? 'لا تخرج إلى الصخور أو الكسر في هذه الظروف.' : 'Do not go out on the rocks or jetty in these conditions.'}</p>
          )}
          <p className="safety-disclaimer">
            {t('legal.disclaimer')} <a href="/safety">{t('legal.safety')}</a>
          </p>
        </div>

        <div className="catch-log">
          <div className="section-line">
            <h3>{lang === 'ar' ? 'سجل الصيد' : lang === 'fr' ? 'Carnet de pêche' : 'Catch log'}</h3>
            <button type="button" className="chip" onClick={() => setShowCatchForm((v) => !v)}>
              {showCatchForm ? (lang === 'ar' ? 'إلغاء' : lang === 'fr' ? 'Annuler' : 'Cancel') : (lang === 'ar' ? '+ إضافة صيد' : lang === 'fr' ? '+ Ajouter' : '+ Log catch')}
            </button>
          </div>
          {showCatchForm && (
            <div className="catch-form">
              <select value={catchSpecies} onChange={(e) => setCatchSpecies(e.target.value)}>
                {fishList.map((f) => (
                  <option key={f.id} value={f.id}>
                    {lang === 'ar' ? f.nameAr : lang === 'fr' ? f.nameFr : f.nameEn}
                  </option>
                ))}
              </select>
              <input type="number" min={1} value={catchCount} onChange={(e) => setCatchCount(Number(e.target.value) || 1)} />
              <input type="text" placeholder={lang === 'ar' ? 'ملاحظات' : lang === 'fr' ? 'Notes' : 'Notes'} value={catchNotes} onChange={(e) => setCatchNotes(e.target.value)} />
              <select value={catchResult} onChange={(e) => setCatchResult(e.target.value as any)}>
                <option value="good">{lang === 'ar' ? 'جيد' : lang === 'fr' ? 'Bon' : 'Good'}</option>
                <option value="fair">{lang === 'ar' ? 'متوسط' : lang === 'fr' ? 'Moyen' : 'Fair'}</option>
                <option value="poor">{lang === 'ar' ? 'ضعيف' : lang === 'fr' ? 'Faible' : 'Poor'}</option>
              </select>
              <button
                type="button"
                className="primary"
                onClick={async () => {
                  const catchEntry: CatchEntry = {
                    id: `c-${Date.now()}`,
                    spotId: spot.id,
                    spotName: lang === 'ar' ? spot.nameAr : lang === 'fr' ? spot.nameFr : spot.name,
                    date: new Date().toISOString().slice(0, 10),
                    time: new Date().toTimeString().slice(0, 5),
                    speciesId: catchSpecies,
                    count: catchCount,
                    predictedScore: biteScore,
                    notes: catchNotes,
                    result: catchResult,
                  };
                  const { list: next, error } = await saveCatch(catchEntry);
                  setCatchError(error);

                  setCatches(next.filter((c) => c.spotId === spot.id));
                  setShowCatchForm(false);
                  setCatchNotes('');
                  setCatchResult('good');
                }}
              >
                {lang === 'ar' ? 'حفظ' : lang === 'fr' ? 'Enregistrer' : 'Save'}
              </button>
            </div>
          )}
          {catchError && (
            <p className="catch-empty" style={{ color: '#b91c1c' }}>
              {lang === 'ar' ? 'خطأ في الحفظ: ' : lang === 'fr' ? 'Erreur de sauvegarde : ' : 'Save error: '}{catchError}
            </p>
          )}
          {catches.length === 0 ? (
            <p className="catch-empty">{lang === 'ar' ? 'لا توجد صيدات مسجلة بعد.' : lang === 'fr' ? 'Aucune prise enregistrée.' : 'No catches logged yet.'}</p>
          ) : (
            <ul className="catch-list">
              {catches.slice(0, 8).map((c) => {
                const f = fishList.find((x) => x.id === c.speciesId);
                return (
                  <li key={c.id}>
                    <span>{f ? (lang === 'ar' ? f.nameAr : lang === 'fr' ? f.nameFr : f.nameEn) : c.speciesId}</span>
                    <span>×{c.count}</span>
                    <span>{c.date}</span>
                    <span>{lang === 'ar' ? 'التنبؤ' : lang === 'fr' ? 'Prédit' : 'Predicted'}: {c.predictedScore}/100</span>
                    <button type="button" onClick={async () => { const { list, error } = await deleteCatch(c.id); setCatchError(error); setCatches(list.filter((x) => x.spotId === spot.id)); }}>×</button>
                  </li>
                );
              })}
            </ul>
          )}
          {catches.length > 0 && (
            <>
            <p className="catch-empty">
              {catches.length} {lang === 'ar' ? 'صيدات' : lang === 'fr' ? 'prises' : 'catches'} · {lang === 'ar' ? 'متوسط التنبؤ' : lang === 'fr' ? 'prédit moyen' : 'avg predicted'} {Math.round(catches.reduce((a, c) => a + c.predictedScore, 0) / catches.length)}/100
            </p>
            </>
          )}
        </div>

      </div>
    </section>
  );
}
