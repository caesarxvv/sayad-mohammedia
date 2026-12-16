import { useEffect, useRef, useState } from 'react';
import type { ChatMessage, Lang } from '../types';
import { translate } from '../i18n.js';
import { CheckIcon, CloseIcon, SendIcon, SparkleIcon, TrashIcon } from './Icons';

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  open: boolean;
  lang: Lang;
  t: TFunc;
  messages: ChatMessage[];
  pending: boolean;
  onClose: () => void;
  onSend: (text: string, intent?: string) => void;
  onClear: () => void;
};

const QUICK: { intent: string; key: string }[] = [
  { intent: 'where', key: 'ai.quick.where' },
  { intent: 'target_fish', key: 'ai.quick.loubine' },
  { intent: 'safety', key: 'ai.quick.port' },
  { intent: 'tomorrow', key: 'ai.quick.tomorrow' },
];

function inline(text: string) {
  const pieces = text.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).filter(Boolean);
  return pieces.map((piece, i) => {
    if (piece.startsWith('**') && piece.endsWith('**') && piece.length > 4) return <strong key={i}>{piece.slice(2, -2)}</strong>;
    if (piece.startsWith('_') && piece.endsWith('_') && piece.length > 2) return <em key={i}>{piece.slice(1, -1)}</em>;
    return <span key={i}>{piece}</span>;
  });
}

function RichText({ text }: { text: string }) {
  const lines = String(text || '').split('\n');
  return (
    <div className="rich">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="rich-gap" />;
        if (/^#{1,4}\s+/.test(trimmed)) return <h4 key={i}>{inline(trimmed.replace(/^#{1,4}\s+/, ''))}</h4>;
        if (/^(\*\*[^*]+\*\*:?)$/.test(trimmed) || /^(\*\*[^*]+\*\*)\s*$/.test(trimmed)) {
          return (
            <h4 key={i} className="rich-heading">
              {inline(trimmed)}
            </h4>
          );
        }
        if (/^[-*•]\s+/.test(trimmed)) return <div key={i} className="rich-li">{inline(trimmed.replace(/^[-*•]\s+/, ''))}</div>;
        if (/^\d+[.)]\s+/.test(trimmed)) return <div key={i} className="rich-li numbered">{inline(trimmed)}</div>;
        if (/^_.*_$/.test(trimmed)) return <p key={i} className="rich-note">{inline(trimmed)}</p>;
        return <p key={i}>{inline(trimmed)}</p>;
      })}
    </div>
  );
}

/** Collapsible AI fishing guide drawer with quick questions, tool trace chips and a small markdown renderer. */
export default function CopilotDrawer({ open, lang, t, messages, pending, onClose, onSend, onClear }: Props) {
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, pending, open]);

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  if (!open) return null;

  const submit = () => {
    const text = draft.trim();
    if (!text || pending) return;
    setDraft('');
    onSend(text);
  };

  const quickClick = (intent: string, key: string) => {
    if (pending) return;
    onSend(translate(lang, key), intent);
  };

  return (
    <aside className="copilot glass" aria-label={t('ai.title')}>
      <header className="copilot-head">
        <div className="copilot-title">
          <span className="copilot-ico">
            <SparkleIcon size={18} />
          </span>
          <div>
            <h2>{t('ai.title')}</h2>
            <p>{t('ai.sub')}</p>
          </div>
        </div>
        <div className="copilot-head-actions">
          {messages.length > 0 && (
            <button type="button" className="icon-btn small" onClick={onClear} aria-label={t('btn.clear')} title={t('btn.clear')}>
              <TrashIcon size={15} />
            </button>
          )}
          <button type="button" className="icon-btn small" onClick={onClose} aria-label={t('btn.close')}>
            <CloseIcon size={16} />
          </button>
        </div>
      </header>

      <div className="copilot-body" ref={scrollRef}>
        {messages.length === 0 && (
          <div className="msg assistant welcome">
            <div className="msg-avatar" aria-hidden="true">
              <SparkleIcon size={15} />
            </div>
            <div className="msg-bubble">
              <RichText text={t('ai.welcome')} />
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div key={msg.id} className={`msg ${msg.role}${msg.error ? ' error' : ''}`}>
            {msg.role === 'assistant' && (
              <div className="msg-avatar" aria-hidden="true">
                <SparkleIcon size={15} />
              </div>
            )}
            <div className="msg-col">
              {msg.role === 'assistant' && msg.local && <span className="msg-tag">{t('ai.localBadge')}</span>}
              <div className="msg-bubble">
                {msg.role === 'assistant' ? <RichText text={msg.text} /> : <p>{msg.text}</p>}
              </div>
              {msg.trace && msg.trace.length > 0 && (
                <div className="trace" aria-label={t('ai.tools')}>
                  <span className="trace-label">{t('ai.tools')}:</span>
                  {msg.trace.map((tr, i) => (
                    <span key={`${tr.name}-${i}`} className={`trace-chip${tr.ok ? '' : ' fail'}`}>
                      {tr.ok ? <CheckIcon size={11} /> : '!'} {tr.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {pending && (
          <div className="msg assistant">
            <div className="msg-avatar" aria-hidden="true">
              <SparkleIcon size={15} />
            </div>
            <div className="msg-bubble thinking">
              <span className="spinner small" aria-hidden="true" />
              {t('ai.thinking')}
            </div>
          </div>
        )}
      </div>

      <div className="quick-wrap">
        <span className="quick-title">{t('ai.quick')}</span>
        <div className="quick-chips">
          {QUICK.map((q) => (
            <button key={q.intent} type="button" className="quick-chip" onClick={() => quickClick(q.intent, q.key)} disabled={pending}>
              {t(q.key)}
            </button>
          ))}
        </div>
      </div>

      <form
        className="copilot-input"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <textarea
          ref={inputRef}
          rows={1}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={t('ai.placeholder')}
          aria-label={t('ai.placeholder')}
          maxLength={800}
          disabled={pending}
        />
        <button type="submit" className="send-btn" disabled={pending || !draft.trim()} aria-label={t('ai.send')} title={t('ai.send')}>
          <SendIcon size={17} />
        </button>
      </form>
      <p className="copilot-disclaimer">{t('ai.disclaimer')}</p>
    </aside>
  );
}
