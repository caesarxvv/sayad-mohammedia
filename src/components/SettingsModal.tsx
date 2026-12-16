import { useEffect, useState } from 'react';
import type { AiSettings, Lang } from '../types';
import { translate } from '../i18n.js';
import { CloseIcon } from './Icons';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  open: boolean;
  lang: Lang;
  t: TFunc;
  settings: AiSettings;
  onClose: () => void;
  onSave: (next: AiSettings) => void;
};

/** Settings modal: Gemini or OpenRouter / OpenAI-compatible provider, key, model and base URL. */
export default function SettingsModal({ open, lang, t: _t, settings, onClose, onSave }: Props) {
  const [draft, setDraft] = useState<AiSettings>(settings);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(settings);
      setShowKey(false);
    }
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const tt: TFunc = (key, vars) => translate(lang, key, vars);
  const isGemini = draft.provider === 'gemini';
  const isNvidia = draft.provider === 'nvidia';
  const isOpenRouter = draft.provider === 'openrouter';
  const keyValue = isGemini ? draft.geminiKey : isNvidia ? draft.nvidiaKey : draft.openrouterKey;

  const setProvider = (provider: AiSettings['provider']) => setDraft((d) => ({ ...d, provider }));
  const setKey = (value: string) =>
    setDraft((d) =>
      d.provider === 'gemini'
        ? { ...d, geminiKey: value }
        : d.provider === 'nvidia'
          ? { ...d, nvidiaKey: value }
          : { ...d, openrouterKey: value },
    );

  const save = () => {
    onSave({
      ...draft,
      geminiKey: draft.geminiKey.trim(),
      openrouterKey: draft.openrouterKey.trim(),
      nvidiaKey: draft.nvidiaKey.trim(),
      geminiModel: draft.geminiModel.trim() || 'gemini-2.5-flash',
      openrouterModel: draft.openrouterModel.trim() || 'openai/gpt-4o-mini',
      openrouterBaseUrl: draft.openrouterBaseUrl.trim() || 'https://openrouter.ai/api/v1',
      nvidiaModel: draft.nvidiaModel.trim() || 'nvidia/nemotron-3-ultra-550b-a55b',
      nvidiaBaseUrl: draft.nvidiaBaseUrl.trim() || 'https://integrate.api.nvidia.com/v1',
    });
    onClose();
  };

  return (
    <div className="modal-overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal glass" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header className="modal-head">
          <div>
            <h2 id="settings-title">{tt('settings.title')}</h2>
            <p>{tt('settings.sub')}</p>
          </div>
          <button type="button" className="icon-btn small" onClick={onClose} aria-label={tt('btn.close')}>
            <CloseIcon size={17} />
          </button>
        </header>

        <div className="modal-body">
          <span className="field-label">{tt('settings.provider')}</span>
          <div className="provider-tabs" role="tablist" aria-label={tt('settings.provider')}>
            <button type="button" role="tab" aria-selected={isGemini} className={isGemini ? 'active' : ''} onClick={() => setProvider('gemini')}>
              {tt('settings.gemini')}
            </button>
            <button type="button" role="tab" aria-selected={isOpenRouter} className={isOpenRouter ? 'active' : ''} onClick={() => setProvider('openrouter')}>
              {tt('settings.openrouter')}
            </button>
            <button type="button" role="tab" aria-selected={isNvidia} className={isNvidia ? 'active' : ''} onClick={() => setProvider('nvidia')}>
              {tt('settings.nvidia')}
            </button>
          </div>

          <label className="field" htmlFor="ai-key">
            <span className="field-label">{isGemini ? tt('settings.geminiKey') : isNvidia ? tt('settings.nvidiaKey') : tt('settings.openrouterKey')}</span>
            <div className="key-input">
              <input
                id="ai-key"
                type={showKey ? 'text' : 'password'}
                value={keyValue}
                autoComplete="off"
                spellCheck={false}
                placeholder={isGemini ? 'AIza…' : isNvidia ? 'nvapi-…' : 'sk-or-v1-…'}
                onChange={(e) => setKey(e.target.value)}
              />
              <button type="button" className="ghost-btn tiny" onClick={() => setShowKey((s) => !s)}>
                {showKey ? tt('settings.hide') : tt('settings.show')}
              </button>
            </div>
            <span className="field-hint">{tt('settings.hint')}</span>
          </label>

          {isGemini ? (
            <label className="field" htmlFor="ai-model">
              <span className="field-label">{tt('settings.model')}</span>
              <input
                id="ai-model"
                type="text"
                value={draft.geminiModel}
                spellCheck={false}
                placeholder="gemini-2.5-flash"
                onChange={(e) => setDraft((d) => ({ ...d, geminiModel: e.target.value }))}
              />
              <span className="field-hint">{tt('settings.geminiModelHint')}</span>
            </label>
          ) : isNvidia ? (
            <>
              <label className="field" htmlFor="ai-model">
                <span className="field-label">{tt('settings.model')}</span>
                <input
                  id="ai-model"
                  type="text"
                  value={draft.nvidiaModel}
                  spellCheck={false}
                  placeholder="nvidia/nemotron-3-ultra-550b-a55b"
                  onChange={(e) => setDraft((d) => ({ ...d, nvidiaModel: e.target.value }))}
                />
                <span className="field-hint">{tt('settings.nvidiaModelHint')}</span>
              </label>
              <label className="field" htmlFor="ai-base">
                <span className="field-label">{tt('settings.baseUrl')}</span>
                <input
                  id="ai-base"
                  type="url"
                  value={draft.nvidiaBaseUrl}
                  spellCheck={false}
                  placeholder="https://integrate.api.nvidia.com/v1"
                  onChange={(e) => setDraft((d) => ({ ...d, nvidiaBaseUrl: e.target.value }))}
                />
                <span className="field-hint">{tt('settings.baseUrlHint')}</span>
              </label>
            </>
          ) : (
            <>
              <label className="field" htmlFor="ai-model">
                <span className="field-label">{tt('settings.model')}</span>
                <input
                  id="ai-model"
                  type="text"
                  value={draft.openrouterModel}
                  spellCheck={false}
                  placeholder="openai/gpt-4o-mini"
                  onChange={(e) => setDraft((d) => ({ ...d, openrouterModel: e.target.value }))}
                />
                <span className="field-hint">{tt('settings.openrouterModelHint')}</span>
              </label>
              <label className="field" htmlFor="ai-base">
                <span className="field-label">{tt('settings.baseUrl')}</span>
                <input
                  id="ai-base"
                  type="url"
                  value={draft.openrouterBaseUrl}
                  spellCheck={false}
                  placeholder="https://openrouter.ai/api/v1"
                  onChange={(e) => setDraft((d) => ({ ...d, openrouterBaseUrl: e.target.value }))}
                />
                <span className="field-hint">{tt('settings.baseUrlHint')}</span>
              </label>
            </>
          )}

          <div className="key-links">
            {isGemini ? (
              <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
                {tt('settings.getGemini')} ↗
              </a>
            ) : isNvidia ? (
              <a href="https://build.nvidia.com/settings/api-keys" target="_blank" rel="noreferrer">
                {tt('settings.getNvidia')} ↗
              </a>
            ) : (
              <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">
                {tt('settings.getOpenRouter')} ↗
              </a>
            )}
          </div>

          <p className="privacy-note">{tt('settings.privacy')}</p>
        </div>

        <footer className="modal-foot">
          <button type="button" className="ghost-btn" onClick={onClose}>
            {tt('btn.cancel')}
          </button>
          <button type="button" className="primary-btn" onClick={save}>
            {tt('btn.save')}
          </button>
        </footer>
      </div>
    </div>
  );
}
