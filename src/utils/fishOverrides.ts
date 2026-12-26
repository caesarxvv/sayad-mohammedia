// Merge admin-edited fish_species rows (Supabase) into the built-in fish database.
// The built-in list is the base. Non-empty DB fields override it, so the admin
// panel can tune seasons, sizes, baits and text without a redeploy.

import type { FishSpecies } from '../types';

export type FishRow = {
  id: string;
  name_en?: string | null;
  name_fr?: string | null;
  name_darija?: string | null;
  name_ar?: string | null;
  scientific?: string | null;
  emoji?: string | null;
  category?: string | null;
  coast?: string | null;
  habitat?: string | null;
  depth?: string | null;
  peak?: string | null;
  peak_months?: number[] | null;
  best_times?: string[] | null;
  preferred_tide?: string[] | null;
  ideal_swell_min?: number | null;
  ideal_swell_max?: number | null;
  water_temp_min?: number | null;
  water_temp_max?: number | null;
  wind_max?: number | null;
  clarity?: string | null;
  baits?: string[] | null;
  lures?: string[] | null;
  rig?: string | null;
  tip?: string | null;
  safety?: string | null;
  notes?: string | null;
  season?: string | null;
  bait?: string | null;
};

function text(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

function arr(v: unknown): string[] | null {
  if (!Array.isArray(v)) return null;
  const clean = v.map((x) => String(x).trim()).filter(Boolean);
  return clean.length ? clean : null;
}

/** Apply one DB row onto a built-in fish. Returns a new object. */
export function applyFishRow(base: any, row: FishRow | null | undefined): any {
  if (!row) return base;
  const next: any = { ...base };
  const en = text(row.name_en); if (en) next.nameEn = en;
  const fr = text(row.name_fr); if (fr) next.nameFr = fr;
  const da = text(row.name_darija); if (da) next.nameDarija = da;
  const ar = text(row.name_ar); if (ar) next.nameAr = ar;
  const sci = text(row.scientific); if (sci) next.scientific = sci;
  const emoji = text(row.emoji); if (emoji) next.emoji = emoji;
  const cat = text(row.category); if (cat) next.category = cat;
  const coast = text(row.coast); if (coast) next.coast = coast;
  const habitat = text(row.habitat); if (habitat) next.habitat = habitat;
  const depth = text(row.depth); if (depth) next.depth = depth;
  const peak = text(row.peak); if (peak) next.peak = peak;
  const clarity = text(row.clarity); if (clarity) next.clarity = clarity;
  const safety = text(row.safety); if (safety) next.safety = safety;

  const months = Array.isArray(row.peak_months) ? row.peak_months.filter((m) => Number.isFinite(m) && m >= 1 && m <= 12) : null;
  if (months && months.length) next.peakMonths = months;
  const times = arr(row.best_times); if (times) next.bestTimes = times;
  const tides = arr(row.preferred_tide); if (tides) next.preferredTide = tides;

  if (typeof row.ideal_swell_min === 'number' && typeof row.ideal_swell_max === 'number' && row.ideal_swell_max >= row.ideal_swell_min) {
    next.idealSwell = [row.ideal_swell_min, row.ideal_swell_max];
  }
  if (typeof row.water_temp_min === 'number' && typeof row.water_temp_max === 'number' && row.water_temp_max >= row.water_temp_min) {
    next.waterTemp = [row.water_temp_min, row.water_temp_max];
  }
  if (typeof row.wind_max === 'number' && row.wind_max > 0) next.windMax = row.wind_max;

  const baits = arr(row.baits);
  if (baits) next.baits = { en: baits, fr: baits, ar: baits };
  const lures = arr(row.lures);
  if (lures) next.lures = { en: lures, fr: lures, ar: lures };
  else if (baits) next.lures = { en: baits, fr: baits, ar: baits };

  const rig = text(row.rig);
  if (rig) next.rig = { en: rig, fr: rig, ar: rig };
  const tip = text(row.tip);
  if (tip) next.tip = { en: tip, fr: tip, ar: tip };

  // Keep the flat copies in sync for the cyclopedia page.
  next.baitsLoc = next.baits;
  next.luresLoc = next.lures;
  next.rigLoc = next.rig;
  next.tipLoc = next.tip;
  return next;
}

/** Merge DB rows into the built-in species list. Unknown DB ids are ignored. */
export function mergeFishRows(base: any[], rows: FishRow[] | null | undefined): any[] {
  if (!rows || !rows.length) return base;
  const byId = new Map(rows.map((r) => [r.id, r]));
  return base.map((f) => applyFishRow(f, byId.get(f.id)));
}

/** Built-in fish → fish_species table row, for the admin "sync" button. */
export function fishToRow(f: any): Record<string, any> {
  return {
    id: f.id,
    name_en: f.nameEn ?? f.name_en ?? '',
    name_fr: f.nameFr ?? f.name_fr ?? '',
    name_darija: f.nameDarija ?? f.name_darija ?? '',
    name_ar: f.nameAr ?? f.name_ar ?? '',
    scientific: f.scientific ?? '',
    emoji: f.emoji ?? '',
    category: f.category ?? '',
    coast: f.coast ?? '',
    habitat: f.habitat ?? '',
    depth: f.depth ?? '',
    peak: f.peak ?? '',
    peak_months: Array.isArray(f.peakMonths) ? f.peakMonths : [],
    best_times: Array.isArray(f.bestTimes) ? f.bestTimes : [],
    preferred_tide: Array.isArray(f.preferredTide) ? f.preferredTide : [],
    ideal_swell_min: Array.isArray(f.idealSwell) ? f.idealSwell[0] : null,
    ideal_swell_max: Array.isArray(f.idealSwell) ? f.idealSwell[1] : null,
    water_temp_min: Array.isArray(f.waterTemp) ? f.waterTemp[0] : null,
    water_temp_max: Array.isArray(f.waterTemp) ? f.waterTemp[1] : null,
    wind_max: typeof f.windMax === 'number' ? f.windMax : null,
    clarity: f.clarity ?? '',
    baits: f.baits?.en ?? (Array.isArray(f.baits) ? f.baits : []),
    lures: f.lures?.en ?? (Array.isArray(f.lures) ? f.lures : []),
    rig: f.rig?.en ?? (typeof f.rig === 'string' ? f.rig : ''),
    tip: f.tip?.en ?? (typeof f.tip === 'string' ? f.tip : ''),
    safety: f.safety ?? '',
    notes: f.notes ?? undefined,
    season: f.peak ?? f.season ?? null,
    updated_at: new Date().toISOString(),
  };
}

export type { FishSpecies };
