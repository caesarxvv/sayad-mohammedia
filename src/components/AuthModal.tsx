import { useEffect, useState } from 'react';
import { checkIsAdmin, sendSignInLink, signOut } from '../services/auth';
import { hasSupabase } from '../services/supabase';
import type { Lang } from '../types';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  open: boolean;
  lang: Lang;
  t: TFunc;
  email: string | null;
  onClose: () => void;
};

/** Sign-in dialog: email link when signed out, account card when signed in. */
export default function AuthModal({ open, t, email, onClose }: Props) {
  const [step, setStep] = useState<'email' | 'sent'>('email');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (open) {
      setStep('email');
      setError(null);
      setBusy(false);
    }
  }, [open, email]);

  useEffect(() => {
    let active = true;
    if (!open || !email) { setIsAdmin(false); return; }
    void checkIsAdmin().then((ok) => { if (active) setIsAdmin(ok); });
    return () => { active = false; };
  }, [open, email]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await sendSignInLink(value);
    setBusy(false);
    if (res.error) {
      setError(res.error === 'not-configured' ? t('auth.notConfigured') : res.error === 'invalid-email' ? t('auth.invalidEmail') : `${t('auth.error')} (${res.error})`);
      return;
    }
    setStep('sent');
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div className="modal-card auth-card" role="dialog" aria-modal="true" aria-label={t('auth.title')} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-close icon-btn small" onClick={onClose} aria-label={t('btn.close')}>
          ×
        </button>

        {email ? (
          <>
            <h2>{t('auth.title')}</h2>
            <p className="modal-text">{t('auth.signedInAs')} <strong>{email}</strong></p>
            <p className="modal-note">{t('auth.syncNote')}</p>
            <div className="modal-actions">
              {isAdmin && (
                <a className="ghost-btn" href="/admin">
                  Admin
                </a>
              )}
              <button type="button" className="ghost-btn" onClick={() => void signOut().then(onClose)}>
                {t('auth.signOut')}
              </button>
              <button type="button" className="ghost-btn accent" onClick={onClose}>
                {t('auth.close')}
              </button>
            </div>
          </>
        ) : !hasSupabase ? (
          <>
            <h2>{t('auth.title')}</h2>
            <p className="modal-text">{t('auth.notConfigured')}</p>
            <p className="modal-note">{t('auth.localNote')}</p>
            <div className="modal-actions">
              <button type="button" className="ghost-btn accent" onClick={onClose}>{t('auth.close')}</button>
            </div>
          </>
        ) : step === 'sent' ? (
          <>
            <h2>{t('auth.linkSentTitle')}</h2>
            <p className="modal-text">{t('auth.linkSent')} <strong>{value.trim().toLowerCase()}</strong></p>
            <p className="modal-note">{t('auth.linkHint')}</p>
            <div className="modal-actions">
              <button type="button" className="ghost-btn" onClick={() => setStep('email')}>{t('auth.useOtherEmail')}</button>
              <button type="button" className="ghost-btn accent" onClick={onClose}>{t('auth.close')}</button>
            </div>
          </>
        ) : (
          <form onSubmit={submit}>
            <h2>{t('auth.title')}</h2>
            <p className="modal-text">{t('auth.body')}</p>
            <label className="modal-label" htmlFor="auth-email">{t('auth.email')}</label>
            <input
              id="auth-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="name@example.com"
            />
            {error && <p className="modal-error" role="alert">{error}</p>}
            <p className="modal-note">{t('auth.localNote')}</p>
            <div className="modal-actions">
              <button type="button" className="ghost-btn" onClick={onClose}>{t('btn.cancel')}</button>
              <button type="submit" className="ghost-btn accent" disabled={busy || !value.trim()}>
                {busy ? t('auth.sending') : t('auth.sendLink')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
