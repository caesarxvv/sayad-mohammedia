// Pooled, anonymous catch statistics from Supabase (RPC spot_species_stats).
// Each row is: how many catches and catch reports were logged for a spot + species.
// Raw catch rows keep their RLS privacy; this function only returns totals.

import { supabase } from './supabase';

export type CommunityStat = {
  spotId: string;
  speciesId: string;
  catches: number;
  reports: number;
  lastCaught: string | null;
};

export type CommunityMap = Record<string, CommunityStat>;

const CACHE_KEY = 'sayad.community.v1';

export function statKey(spotId: string, speciesId: string): string {
  return `${spotId}|${speciesId}`;
}

export function loadCommunityCache(): CommunityMap {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as CommunityMap) : {};
  } catch {
    return {};
  }
}

export async function fetchCommunityStats(): Promise<CommunityMap | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc('spot_species_stats');
    if (error || !Array.isArray(data)) return null;
    const map: CommunityMap = {};
    for (const r of data as any[]) {
      if (!r?.spot_id || !r?.species_id) continue;
      map[statKey(r.spot_id, r.species_id)] = {
        spotId: r.spot_id,
        speciesId: r.species_id,
        catches: Number(r.catches) || 0,
        reports: Number(r.reports) || 0,
        lastCaught: r.last_caught ?? null,
      };
    }
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(map)); } catch { /* ignore */ }
    return map;
  } catch {
    return null;
  }
}

/** Per-spot totals from the community map: reports, catches and last log time. */
export function spotTotals(map: CommunityMap, spotId: string): { reports: number; catches: number; lastCaught: string | null } {
  const prefix = `${spotId}|`;
  let reports = 0;
  let catches = 0;
  let lastCaught: string | null = null;
  for (const key of Object.keys(map)) {
    if (!key.startsWith(prefix)) continue;
    const s = map[key];
    reports += s.reports;
    catches += s.catches;
    if (s.lastCaught && (!lastCaught || s.lastCaught > lastCaught)) lastCaught = s.lastCaught;
  }
  return { reports, catches, lastCaught };
}
