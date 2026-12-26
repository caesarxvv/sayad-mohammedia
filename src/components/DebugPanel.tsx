import { useSyncExternalStore, useState } from 'react';
import { clearDebug, getDebugEntries, isDebugMode, subscribeDebug } from '../utils/debug';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

/** Hidden diagnostics panel, shown only when the URL has ?debug=1. */
export default function DebugPanel({ t }: { t: TFunc }) {
  const enabled = isDebugMode();
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);
  const snapshot = useSyncExternalStore(subscribeDebug, getDebugEntries, getDebugEntries);

  if (!enabled || !open) return null;

  const lines = snapshot.map((e) => {
    const data = e.data ? ` ${e.data}` : '';
    return `${e.time} [${e.level}] ${e.scope}: ${e.message}${data}`;
  });

  const env = {
    online: typeof navigator !== 'undefined' ? navigator.onLine : null,
    serviceWorker: typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? !!navigator.serviceWorker.controller : false,
    cache: (() => {
      try {
        const raw = localStorage.getItem('sayad.marine.cache.v1');
        if (!raw) return 'empty';
        const parsed = JSON.parse(raw);
        return `${parsed?.forecasts?.length ?? 0} spots · ${parsed?.fetchedAt ?? '?'}`;
      } catch {
        return 'unreadable';
      }
    })(),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText([`ENV ${JSON.stringify(env)}`, ...lines].join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard may be blocked */
    }
  };

  return (
    <div className="debug-panel" role="dialog" aria-label={t('debug.title')}>
      <div className="debug-head">
        <strong>{t('debug.title')}</strong>
        <div className="debug-actions">
          <button type="button" className="ghost-btn tiny" onClick={copy}>
            {copied ? t('debug.copied') : t('debug.copy')}
          </button>
          <button type="button" className="ghost-btn tiny" onClick={() => clearDebug()}>
            {t('debug.clear')}
          </button>
          <button type="button" className="icon-btn small" onClick={() => setOpen(false)} aria-label={t('btn.close')}>
            ✕
          </button>
        </div>
      </div>
      <div className="debug-env">
        online: {String(env.online)} · sw: {String(env.serviceWorker)} · cache: {env.cache}
      </div>
      <div className="debug-list">
        {snapshot.length === 0 && <div className="debug-empty">{t('debug.empty')}</div>}
        {snapshot.slice().reverse().map((e) => (
          <div className={`debug-row ${e.level}`} key={e.id}>
            <span className="debug-time">{e.time}</span>
            <span className="debug-scope">{e.scope}</span>
            <span className="debug-msg">
              {e.message}
              {e.data ? <em>{e.data}</em> : null}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
