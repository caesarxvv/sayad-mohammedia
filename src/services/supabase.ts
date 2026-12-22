import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Masyad intentionally uses its own opt-in backend variables. Do not inherit the
// original Sayad deployment's Supabase project while this branch is being tested.
const url = (import.meta as any).env?.VITE_MASYAD_SUPABASE_URL as string | undefined;
const key = (import.meta as any).env?.VITE_MASYAD_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;

export const hasSupabase = !!supabase;

export type DbCustomSpot = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  notes?: string | null;
  created_at?: string;
};
