import { useEffect, useState } from 'react';

const TEXT: Record<string, { msg: string; action: string }> = {
  en: { msg: 'A new version is ready.', action: 'Reload' },
  fr: { msg: 'Une nouvelle version est prête.', action: 'Recharger' },
  ar: { msg: 'توجد نسخة جديدة جاهزة.', action: 'إعادة التحميل' },
};

/** Shows a reload banner when a new service worker is waiting. */
export default function UpdateNotice() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let cancelled = false;

    const onController = () => {
      if (!cancelled) window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onController);

    navigator.serviceWorker.ready
      .then((reg) => {
        if (cancelled) return;
        const check = () => {
          if (reg.waiting && navigator.serviceWorker.controller) {
            setReady(true);
          }
        };
        check();
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed') check();
          });
        });
        // Check for a new version every hour while the app stays open.
        const id = window.setInterval(() => void reg.update().catch(() => {}), 60 * 60 * 1000);
        return () => window.clearInterval(id);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', onController);
    };
  }, []);

  if (!ready) return null;
  const lang = (typeof document !== 'undefined' && document.documentElement.lang) || 'en';
  const copy = TEXT[lang] ?? TEXT.en;

  return (
    <div className="update-banner glass" role="status">
      <span>{copy.msg}</span>
      <button
        type="button"
        className="ghost-btn accent tiny"
        onClick={() => {
          setReady(false);
          void navigator.serviceWorker.getRegistration().then((reg) => {
            reg?.waiting?.postMessage({ type: 'SKIP_WAITING' });
            // Fallback: if the worker does not answer, reload anyway.
            window.setTimeout(() => window.location.reload(), 1500);
          });
        }}
      >
        {copy.action}
      </button>
    </div>
  );
}
