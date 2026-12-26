import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta as any).env?.VITE_SUPABASE_URL as string | undefined;
const key = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storageKey: 'sayad.auth.v1',
        },
      })
    : null;

export const hasSupabase = !!supabase;

export type DbCustomSpot = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  notes?: string | null;
  created_at?: string;
  user_id?: string | null;
};
