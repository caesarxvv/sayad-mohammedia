import { useState } from 'react';
import { COAST_CITIES } from '../data/moroccoZones';
import type { Lang } from '../types';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  lang: Lang;
  t: TFunc;
  onLang: (lang: Lang) => void;
  onPickCity: (city: { name: string; lat: number; lon: number }) => void;
  onDone: () => void;
  canInstall: boolean;
  onInstall: () => void;
};

/** First-run screen: choose language and city, optional install button. */
export default function Onboarding({ lang, t, onLang, onPickCity, onDone, canInstall, onInstall }: Props) {
  const [city, setCity] = useState<string>('');
  const langs: { id: Lang; label: string }[] = [
    { id: 'ar', label: 'الدارجة' },
    { id: 'fr', label: 'Français' },
    { id: 'en', label: 'English' },
  ];

  const start = () => {
    if (city) {
      const found = COAST_CITIES.find((c) => c.name === city);
      if (found) onPickCity(found);
    }
    onDone();
  };

  return (
    <div className="modal-backdrop onboard-backdrop" role="presentation">
      <div className="modal-card onboard-card" role="dialog" aria-modal="true" aria-label={t('onboard.title')}>
        <div className="onboard-head">
          <img src="/logo.png" alt="" width={56} height={56} />
          <div>
            <h2>{t('onboard.title')}</h2>
            <p>{t('onboard.sub')}</p>
          </div>
        </div>

        <div className="onboard-block">
          <span className="modal-label">{t('onboard.lang')}</span>
          <div className="seg onboard-lang" role="group" aria-label={t('onboard.lang')}>
            {langs.map((l) => (
              <button key={l.id} type="button" className={lang === l.id ? 'active' : ''} aria-pressed={lang === l.id} onClick={() => onLang(l.id)}>
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <div className="onboard-block">
          <label className="modal-label" htmlFor="onboard-city">{t('onboard.city')}</label>
          <select id="onboard-city" value={city} onChange={(e) => setCity(e.target.value)}>
            <option value="">{t('onboard.cityPick')}</option>
            {COAST_CITIES.map((c) => (
              <option key={c.name} value={c.name}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="modal-actions">
          {canInstall && (
            <button type="button" className="ghost-btn" onClick={onInstall}>
              ⬇ {t('onboard.install')}
            </button>
          )}
          <button type="button" className="ghost-btn accent" onClick={start}>
            {t('onboard.start')}
          </button>
        </div>
      </div>
    </div>
  );
}
