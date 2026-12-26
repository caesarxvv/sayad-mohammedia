import { useEffect } from 'react';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  t: TFunc;
  canPrompt: boolean;
  helpOpen: boolean;
  onOpenHelp: () => void;
  onCloseHelp: () => void;
  onPrompt: () => void;
  hidden?: boolean;
};

/** Small corner install button plus a manual install guide (iOS, Android, desktop). */
export default function InstallWidget({ t, canPrompt, helpOpen, onOpenHelp, onCloseHelp, onPrompt, hidden }: Props) {
  useEffect(() => {
    if (!helpOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCloseHelp(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [helpOpen, onCloseHelp]);

  if (hidden) return null;

  const click = () => {
    if (canPrompt) onPrompt();
    else onOpenHelp();
  };

  return (
    <>
      <button type="button" className="install-widget glass" onClick={click} title={t('install.app')} aria-label={t('install.app')}>
        <span className="install-widget-ico" aria-hidden="true">⬇</span>
        <span>{t('install.app')}</span>
      </button>
      {helpOpen && (
        <div className="modal-backdrop" role="presentation" onClick={onCloseHelp}>
          <div
            className="modal-card install-help-card"
            role="dialog"
            aria-modal="true"
            aria-label={t('install.helpTitle')}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="icon-btn small modal-close" onClick={onCloseHelp} aria-label={t('btn.close')}>
              ✕
            </button>
            <h2>{t('install.helpTitle')}</h2>
            <ul className="install-help-list">
              <li>
                <strong>{t('install.iosTitle')}</strong>
                <span>{t('install.ios')}</span>
              </li>
              <li>
                <strong>{t('install.androidTitle')}</strong>
                <span>{t('install.android')}</span>
              </li>
              <li>
                <strong>{t('install.desktopTitle')}</strong>
                <span>{t('install.desktop')}</span>
              </li>
            </ul>
            <div className="modal-actions">
              {canPrompt && (
                <button type="button" className="ghost-btn accent" onClick={onPrompt}>
                  ⬇ {t('install.app')}
                </button>
              )}
              <button type="button" className="ghost-btn" onClick={onCloseHelp}>
                {t('btn.close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
