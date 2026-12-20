// Catch log. Saved to Supabase when configured, with localStorage as a fallback/cache.

import { supabase } from '../services/supabase';

export type CatchEntry = {
  id: string;
  spotId: string;
  spotName: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  speciesId: string;
  count: number;
  predictedScore: number;
  result?: 'good' | 'fair' | 'poor';
  notes: string;
};

const KEY = 'sayad.catches.v1';

function lsLoad(): CatchEntry[] {
  try {
    const r = localStorage.getItem(KEY);
    return r ? (JSON.parse(r) as CatchEntry[]) : [];
  } catch {
    return [];
  }
}

function lsSave(list: CatchEntry[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

type DbRow = {
  id: string;
  spot_id: string | null;
  spot_name: string | null;
  species_id: string | null;
  count: number | null;
  predicted_score: number | null;
  result: string | null;
  notes: string | null;
  caught_date: string | null;
  caught_time: string | null;
};

function rowToEntry(row: DbRow): CatchEntry {
  return {
    id: row.id,
    spotId: row.spot_id ?? '',
    spotName: row.spot_name ?? '',
    date: row.caught_date ?? new Date().toISOString().slice(0, 10),
    time: row.caught_time ?? '00:00',
    speciesId: row.species_id ?? '',
    count: row.count ?? 1,
    predictedScore: row.predicted_score ?? 0,
    result: (row.result as CatchEntry['result']) ?? undefined,
    notes: row.notes ?? '',
  };
}

export async function loadCatches(): Promise<CatchEntry[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('catches')
      .select('*')
      .order('caught_at', { ascending: false });
    if (!error && data) {
      const entries = (data as DbRow[]).map(rowToEntry);
      lsSave(entries);
      return entries;
    }
  }
  return lsLoad();
}

export async function saveCatch(entry: CatchEntry): Promise<{ list: CatchEntry[]; error: string | null }> {
  const list = lsLoad();
  list.unshift(entry);
  if (list.length > 200) list.length = 200;
  lsSave(list);

  let error: string | null = null;
  if (supabase) {
    const { error: err } = await supabase.from('catches').upsert({
      id: entry.id,
      spot_id: entry.spotId,
      spot_name: entry.spotName,
      species_id: entry.speciesId,
      count: entry.count,
      predicted_score: entry.predictedScore,
      result: entry.result ?? null,
      notes: entry.notes,
      caught_date: entry.date,
      caught_time: entry.time,
    });
    if (err) error = err.message;
  }
  return { list, error };
}

export async function deleteCatch(id: string): Promise<{ list: CatchEntry[]; error: string | null }> {
  const list = lsLoad().filter((c) => c.id !== id);
  lsSave(list);

  let error: string | null = null;
  if (supabase) {
    const { error: err } = await supabase.from('catches').delete().eq('id', id);
    if (err) error = err.message;
  }
  return { list, error };
}

export function catchesForSpot(spotId: string, list?: CatchEntry[]): CatchEntry[] {
  const src = list ?? lsLoad();
  return src.filter((c) => c.spotId === spotId);
}