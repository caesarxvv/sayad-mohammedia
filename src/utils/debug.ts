// Lightweight in-app debug log. Always mirrors to the browser console and keeps
// the last entries in memory so the ?debug=1 panel can show what happened.

export type DebugLevel = 'info' | 'warn' | 'error';

export type DebugEntry = {
  id: number;
  time: string;
  scope: string;
  message: string;
  data?: string;
  level: DebugLevel;
};

const MAX_ENTRIES = 200;
let nextId = 1;
const entries: DebugEntry[] = [];
let snapshot: DebugEntry[] = [];
const listeners = new Set<() => void>();

function stringify(data: unknown): string | undefined {
  if (data === undefined || data === null || data === '') return undefined;
  if (typeof data === 'string') return data;
  if (data instanceof Error) return data.message;
  try {
    const text = JSON.stringify(data);
    return text.length > 600 ? `${text.slice(0, 600)}…` : text;
  } catch {
    return String(data);
  }
}

export function debugLog(scope: string, message: string, data?: unknown, level: DebugLevel = 'info'): void {
  const now = new Date();
  const entry: DebugEntry = {
    id: nextId++,
    time: now.toISOString().slice(11, 19),
    scope,
    message,
    data: stringify(data),
    level,
  };
  entries.push(entry);
  if (entries.length > MAX_ENTRIES) entries.shift();
  snapshot = entries.slice();

  const line = `[sayad:${scope}] ${message}`;
  if (level === 'error') console.error(line, data ?? '');
  else if (level === 'warn') console.warn(line, data ?? '');
  else console.info(line, data ?? '');

  for (const fn of listeners) fn();
}

export function getDebugEntries(): DebugEntry[] {
  return snapshot;
}

export function clearDebug(): void {
  entries.length = 0;
  snapshot = [];
  for (const fn of listeners) fn();
}

export function subscribeDebug(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function isDebugMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).has('debug');
  } catch {
    return false;
  }
}

if (typeof window !== 'undefined') {
  (window as unknown as { __sayadDebug?: unknown }).__sayadDebug = {
    log: debugLog,
    entries: getDebugEntries,
    clear: clearDebug,
  };
}
