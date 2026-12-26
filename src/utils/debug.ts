// In-app debug log & telemetry capture. Persists recent entries in sessionStorage
// and captures console warnings/errors + failed/slow fetch calls for the Admin Terminal.

export type DebugLevel = 'info' | 'warn' | 'error';

export type DebugEntry = {
  id: number;
  time: string;
  scope: string;
  message: string;
  data?: string;
  level: DebugLevel;
};

const MAX_ENTRIES = 250;
const STORAGE_KEY = 'sayad.debug.logs.v1';
let nextId = 1;
const entries: DebugEntry[] = [];
let snapshot: DebugEntry[] = [];
const listeners = new Set<() => void>();

const origInfo = typeof console !== 'undefined' ? console.info.bind(console) : () => {};
const origWarn = typeof console !== 'undefined' ? console.warn.bind(console) : () => {};
const origError = typeof console !== 'undefined' ? console.error.bind(console) : () => {};

function hydrate(): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const item of parsed.slice(-MAX_ENTRIES)) {
        if (item && typeof item.message === 'string') {
          entries.push({
            id: nextId++,
            time: String(item.time || ''),
            scope: String(item.scope || 'app'),
            message: item.message,
            data: typeof item.data === 'string' ? item.data : undefined,
            level: item.level === 'error' || item.level === 'warn' ? item.level : 'info',
          });
        }
      }
      snapshot = entries.slice();
    }
  } catch {
    /* ignore storage errors */
  }
}

function persist(): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(-120)));
  } catch {
    /* ignore */
  }
}

function stringify(data: unknown): string | undefined {
  if (data === undefined || data === null || data === '') return undefined;
  if (typeof data === 'string') return data;
  if (data instanceof Error) return data.stack || data.message;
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
  persist();

  const line = `[sayad:${scope}] ${message}`;
  if (level === 'error') origError(line, data ?? '');
  else if (level === 'warn') origWarn(line, data ?? '');
  else origInfo(line, data ?? '');

  for (const fn of listeners) fn();
}

export function getDebugEntries(): DebugEntry[] {
  return snapshot;
}

export function clearDebug(): void {
  entries.length = 0;
  snapshot = [];
  persist();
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

function installHooks(): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { __sayadHooksInstalled?: boolean; __sayadDebug?: unknown };
  if (w.__sayadHooksInstalled) return;
  w.__sayadHooksInstalled = true;

  hydrate();

  console.warn = (...args: unknown[]) => {
    origWarn(...args);
    const first = String(args[0] ?? '');
    if (!first.startsWith('[sayad:')) {
      debugLog('console', first, args.slice(1).map((a) => stringify(a)).filter(Boolean).join(' '), 'warn');
    }
  };
  console.error = (...args: unknown[]) => {
    origError(...args);
    const first = String(args[0] ?? '');
    if (!first.startsWith('[sayad:')) {
      debugLog('console', first, args.slice(1).map((a) => stringify(a)).filter(Boolean).join(' '), 'error');
    }
  };

  const origFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const t0 = performance.now();
    try {
      const res = await origFetch(input, init);
      const ms = Math.round(performance.now() - t0);
      if (!res.ok) {
        debugLog('net', `HTTP ${res.status} (${ms}ms)`, url, res.status >= 500 ? 'error' : 'warn');
      } else if (ms > 2500) {
        debugLog('net', `Slow ${res.status} (${ms}ms)`, url, 'warn');
      }
      return res;
    } catch (err) {
      const ms = Math.round(performance.now() - t0);
      debugLog('net', `Fetch failed (${ms}ms)`, `${url} — ${err instanceof Error ? err.message : String(err)}`, 'error');
      throw err;
    }
  };

  w.__sayadDebug = {
    log: debugLog,
    entries: getDebugEntries,
    clear: clearDebug,
  };
}

installHooks();
