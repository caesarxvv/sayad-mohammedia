// Personal catch log persisted locally in localStorage.
// Supabase sync can be layered on once user authentication and RLS policies are enabled.

export interface CatchEntry {
  id: string;
  spotId: string;
  spotName: string;
  date: string;
  time: string;
  speciesId: string;
  count: number;
  predictedScore: number;
  notes: string;
  result: 'good' | 'fair' | 'poor';
}

const STORAGE_KEY = 'sayad.catches.v1';

function readLocal(): CatchEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CatchEntry[]) : [];
  } catch {
    return [];
  }
}

function writeLocal(list: CatchEntry[]): string | null {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return null;
  } catch {
    return 'Browser storage is full or unavailable.';
  }
}

export async function loadCatches(): Promise<CatchEntry[]> {
  return readLocal().sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
}

export async function saveCatch(entry: CatchEntry): Promise<{ list: CatchEntry[]; error: string | null }> {
  const existing = readLocal().filter((item) => item.id !== entry.id);
  const next = [entry, ...existing];
  const error = writeLocal(next);
  return { list: next, error };
}

export async function deleteCatch(id: string): Promise<{ list: CatchEntry[]; error: string | null }> {
  const next = readLocal().filter((item) => item.id !== id);
  const error = writeLocal(next);
  return { list: next, error };
}
