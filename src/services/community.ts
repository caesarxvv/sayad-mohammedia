// Persistent community data service backed by Supabase with localStorage cache/fallback.
// Also provides pooled, anonymous catch statistics via RPC spot_species_stats.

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

export interface CatchPost {
  id: string;
  spot_id: string;
  spot_name: string;
  species_id: string;
  bait_group?: string | null;
  weight_kg?: number | null;
  length_cm?: number | null;
  image_data?: string | null;
  notes?: string | null;
  rating?: number | null;
  likes_count: number;
  user_id?: string | null;
  author_name: string;
  created_at: string;
}

export interface SpotReview {
  id: string;
  spot_id: string;
  spot_name: string;
  rating: number;
  tags: string[];
  comment: string;
  user_id?: string | null;
  author_name: string;
  created_at: string;
  updated_at?: string;
}

export interface SpotRatingStats {
  avg: number;
  count: number;
}

const POSTS_KEY = 'masyad_catch_posts_v1';
const RATINGS_KEY = 'masyad_spot_ratings_v1';
const RATINGS_SUMMARY_KEY = 'masyad_spot_ratings_summary_v1';
const REVIEWS_KEY = 'masyad_spot_reviews_v1';
const LIKES_KEY = 'masyad_liked_posts_v1';

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key: string, val: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    /* ignore quota errors */
  }
}

function normalizePost(row: Record<string, unknown>): CatchPost {
  const likesRaw = row.likes_count ?? row.likes ?? 0;
  return {
    id: String(row.id ?? `local-${Date.now()}`),
    spot_id: String(row.spot_id ?? ''),
    spot_name: String(row.spot_name ?? ''),
    species_id: String(row.species_id ?? ''),
    bait_group: row.bait_group != null ? String(row.bait_group) : null,
    weight_kg: row.weight_kg != null && Number.isFinite(Number(row.weight_kg)) ? Number(row.weight_kg) : null,
    length_cm: row.length_cm != null && Number.isFinite(Number(row.length_cm)) ? Number(row.length_cm) : null,
    image_data: row.image_data != null ? String(row.image_data) : null,
    notes: row.notes != null ? String(row.notes) : null,
    rating: row.rating != null && Number.isFinite(Number(row.rating)) ? Number(row.rating) : null,
    likes_count: Number.isFinite(Number(likesRaw)) ? Math.max(0, Number(likesRaw)) : 0,
    user_id: row.user_id != null ? String(row.user_id) : null,
    author_name: String(row.author_name ?? 'Angler'),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function normalizeReview(row: Record<string, unknown>): SpotReview {
  return {
    id: String(row.id ?? `rev-${Date.now()}`),
    spot_id: String(row.spot_id ?? ''),
    spot_name: String(row.spot_name ?? ''),
    rating: Math.min(5, Math.max(1, Number(row.rating ?? 5))),
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
    comment: String(row.comment ?? ''),
    user_id: row.user_id != null ? String(row.user_id) : null,
    author_name: String(row.author_name ?? 'Angler'),
    created_at: String(row.created_at ?? new Date().toISOString()),
    updated_at: row.updated_at != null ? String(row.updated_at) : undefined,
  };
}

// ---------------------------------------------------------------------------
// Local cache readers (instant hydration before network resolves)
// ---------------------------------------------------------------------------

export function loadCachedPosts(): CatchPost[] {
  const raw = readLocal<Array<Record<string, unknown>>>(POSTS_KEY, []);
  return raw.map(normalizePost);
}

export function loadCachedReviews(): SpotReview[] {
  const raw = readLocal<Array<Record<string, unknown>>>(REVIEWS_KEY, []);
  return raw.map(normalizeReview);
}

export function loadCachedLikes(): string[] {
  return readLocal<string[]>(LIKES_KEY, []);
}

export function saveLocalSpotRating(spotId: string, rating: number): void {
  const map = readLocal<Record<string, number[]>>(RATINGS_KEY, {});
  const arr = map[spotId] ?? [];
  map[spotId] = [...arr.slice(-49), rating];
  writeLocal(RATINGS_KEY, map);
}

export function getLocalSpotRatingStats(spotId: string): SpotRatingStats {
  const cachedSummary = readLocal<Record<string, SpotRatingStats>>(RATINGS_SUMMARY_KEY, {});
  if (cachedSummary[spotId] && cachedSummary[spotId].count > 0) {
    return cachedSummary[spotId];
  }
  const map = readLocal<Record<string, number[]>>(RATINGS_KEY, {});
  const arr = map[spotId] ?? [];
  if (!arr.length) return { avg: 0, count: 0 };
  const sum = arr.reduce((a, b) => a + b, 0);
  return { avg: sum / arr.length, count: arr.length };
}

// ---------------------------------------------------------------------------
// Live Supabase Spot Ratings
// ---------------------------------------------------------------------------

export async function fetchAllSpotRatings(): Promise<{
  stats: Record<string, SpotRatingStats>;
  error: string | null;
}> {
  if (!supabase) {
    return { stats: readLocal<Record<string, SpotRatingStats>>(RATINGS_SUMMARY_KEY, {}), error: null };
  }
  const { data, error } = await supabase.from('spot_ratings').select('spot_id, rating');
  if (error || !data) {
    return {
      stats: readLocal<Record<string, SpotRatingStats>>(RATINGS_SUMMARY_KEY, {}),
      error: error?.message ?? null,
    };
  }
  const buckets = new Map<string, { sum: number; count: number }>();
  for (const row of data as Array<{ spot_id: string; rating: number }>) {
    const prev = buckets.get(row.spot_id) ?? { sum: 0, count: 0 };
    prev.sum += Number(row.rating) || 0;
    prev.count += 1;
    buckets.set(row.spot_id, prev);
  }
  const stats: Record<string, SpotRatingStats> = {};
  for (const [sid, val] of buckets.entries()) {
    stats[sid] = { avg: val.sum / val.count, count: val.count };
  }
  writeLocal(RATINGS_SUMMARY_KEY, stats);
  return { stats, error: null };
}

export async function fetchSpotRatingStats(spotId: string): Promise<SpotRatingStats> {
  if (!spotId) return { avg: 0, count: 0 };
  if (!supabase) return getLocalSpotRatingStats(spotId);
  const { data, error } = await supabase.from('spot_ratings').select('rating').eq('spot_id', spotId);
  if (error || !data) return getLocalSpotRatingStats(spotId);
  if (data.length === 0) return getLocalSpotRatingStats(spotId);
  const sum = (data as Array<{ rating: number }>).reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
  const res = { avg: sum / data.length, count: data.length };
  const cached = readLocal<Record<string, SpotRatingStats>>(RATINGS_SUMMARY_KEY, {});
  cached[spotId] = res;
  writeLocal(RATINGS_SUMMARY_KEY, cached);
  return res;
}

export async function rateSpot(
  spotId: string,
  rating: number,
  userId?: string | null
): Promise<{ stats: SpotRatingStats; storedInCloud: boolean; error: string | null }> {
  const clamped = Math.min(5, Math.max(1, Math.round(rating)));
  saveLocalSpotRating(spotId, clamped);

  let uid = userId ?? null;
  if (!uid && supabase) {
    try {
      const { data } = await supabase.auth.getUser();
      uid = data.user?.id ?? null;
    } catch {
      uid = null;
    }
  }

  if (supabase) {
    const nowIso = new Date().toISOString();
    const res = uid
      ? await supabase.from('spot_ratings').upsert(
          { spot_id: spotId, user_id: uid, rating: clamped, updated_at: nowIso },
          { onConflict: 'spot_id,user_id' }
        )
      : await supabase.from('spot_ratings').insert({
          spot_id: spotId,
          user_id: null,
          rating: clamped,
          updated_at: nowIso,
        });
    if (res.error) {
      return { stats: getLocalSpotRatingStats(spotId), storedInCloud: false, error: res.error.message };
    }
    const fresh = await fetchSpotRatingStats(spotId);
    return { stats: fresh, storedInCloud: true, error: null };
  }

  return { stats: getLocalSpotRatingStats(spotId), storedInCloud: false, error: null };
}

// ---------------------------------------------------------------------------
// Live Supabase Catch Posts
// ---------------------------------------------------------------------------

const OFFLINE_QUEUE_KEY = 'masyad_offline_catch_queue_v1';
const FAV_SPOTS_KEY = 'masyad_fav_spots_v1';

export function loadFavoriteSpots(): string[] {
  return readLocal<string[]>(FAV_SPOTS_KEY, []);
}

export function toggleFavoriteSpot(spotId: string): string[] {
  const prev = loadFavoriteSpots();
  const next = prev.includes(spotId) ? prev.filter((id) => id !== spotId) : [...prev, spotId];
  writeLocal(FAV_SPOTS_KEY, next);
  return next;
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string; mime: string } | null {
  try {
    const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
    if (!match) return null;
    const mime = match[1];
    const b64 = match[2];
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
    return { blob: new Blob([bytes], { type: mime }), ext, mime };
  } catch {
    return null;
  }
}

/** Uploads a catch photo data URL to Supabase Storage `catch-photos` bucket and returns its public URL. */
export async function uploadCatchPhoto(imageData: string | null | undefined): Promise<string | null> {
  if (!imageData) return null;
  if (!imageData.startsWith('data:image/')) return imageData;
  if (!supabase) return imageData;

  const parsed = dataUrlToBlob(imageData);
  if (!parsed) return imageData;

  try {
    const now = new Date();
    const folder = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const rand = Math.random().toString(36).slice(2, 9);
    const path = `${folder}/${Date.now()}-${rand}.${parsed.ext}`;
    const { error } = await supabase.storage
      .from('catch-photos')
      .upload(path, parsed.blob, { contentType: parsed.mime, upsert: false, cacheControl: '31536000' });
    if (error) return imageData;
    const { data } = supabase.storage.from('catch-photos').getPublicUrl(path);
    return data?.publicUrl || imageData;
  } catch {
    return imageData;
  }
}

export async function fetchCatchPosts(limit = 60): Promise<{
  posts: CatchPost[];
  fromCloud: boolean;
  error: string | null;
}> {
  if (!supabase) {
    return { posts: loadCachedPosts(), fromCloud: false, error: null };
  }
  const { data, error } = await supabase
    .from('catch_posts')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error || !data) {
    return { posts: loadCachedPosts(), fromCloud: false, error: error?.message ?? null };
  }
  const cloudPosts = (data as Array<Record<string, unknown>>).map(normalizePost);
  // Keep any offline-only posts created while disconnected
  const localOnly = loadCachedPosts().filter((p) => p.id.startsWith('local-'));
  const merged = [...localOnly, ...cloudPosts].slice(0, limit);
  writeLocal(POSTS_KEY, merged);
  return { posts: merged, fromCloud: true, error: null };
}

/** Fetches the latest public catches posted for a single spot (for SpotDetail). */
export async function fetchSpotCatches(spotId: string, limit = 6): Promise<CatchPost[]> {
  if (!spotId) return [];
  const cached = loadCachedPosts().filter((p) => p.spot_id === spotId).slice(0, limit);
  if (!supabase) return cached;
  try {
    const { data, error } = await supabase
      .from('catch_posts')
      .select('*')
      .eq('spot_id', spotId)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error || !data) return cached;
    return (data as Array<Record<string, unknown>>).map(normalizePost);
  } catch {
    return cached;
  }
}

/** Fetches per-spot catch counts posted in the last N hours (powers Hot-Spot pulse on map pins). */
export async function fetchRecentCatchCounts(hours = 48): Promise<Record<string, number>> {
  if (!supabase) return {};
  try {
    const sinceIso = new Date(Date.now() - hours * 3600 * 1000).toISOString();
    const { data, error } = await supabase
      .from('catch_posts')
      .select('spot_id')
      .gte('created_at', sinceIso)
      .limit(200);
    if (error || !data) return {};
    const counts: Record<string, number> = {};
    for (const row of data as Array<{ spot_id: string }>) {
      if (!row?.spot_id) continue;
      counts[row.spot_id] = (counts[row.spot_id] || 0) + 1;
    }
    return counts;
  } catch {
    return {};
  }
}

export interface CreateCatchPostInput {
  spot_id: string;
  spot_name: string;
  species_id: string;
  bait_group?: string | null;
  weight_kg?: number | null;
  length_cm?: number | null;
  image_data?: string | null;
  notes?: string | null;
  rating?: number | null;
  user_id?: string | null;
  author_name: string;
}

type QueuedCatch = { localId: string; input: CreateCatchPostInput; createdAt: string };

function enqueueOfflineCatch(localId: string, input: CreateCatchPostInput): void {
  const q = readLocal<QueuedCatch[]>(OFFLINE_QUEUE_KEY, []);
  q.push({ localId, input, createdAt: new Date().toISOString() });
  writeLocal(OFFLINE_QUEUE_KEY, q.slice(-20));
}

/** Retries any catches saved while offline on the beach as soon as connectivity returns. */
export async function flushOfflineCatchQueue(): Promise<number> {
  if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) return 0;
  const queue = readLocal<QueuedCatch[]>(OFFLINE_QUEUE_KEY, []);
  if (queue.length === 0) return 0;

  const remaining: QueuedCatch[] = [];
  let flushed = 0;

  for (const item of queue) {
    const photoUrl = await uploadCatchPhoto(item.input.image_data);
    const { data, error } = await supabase
      .from('catch_posts')
      .insert({
        spot_id: item.input.spot_id,
        spot_name: item.input.spot_name,
        species_id: item.input.species_id,
        bait_group: item.input.bait_group ?? null,
        weight_kg: item.input.weight_kg ?? null,
        length_cm: item.input.length_cm ?? null,
        image_data: photoUrl,
        notes: item.input.notes ?? null,
        rating: item.input.rating ?? null,
        user_id: item.input.user_id ?? null,
        author_name: item.input.author_name,
      })
      .select('*')
      .single();

    if (!error && data) {
      flushed += 1;
      const saved = normalizePost(data as Record<string, unknown>);
      const next = [saved, ...loadCachedPosts().filter((p) => p.id !== item.localId && p.id !== saved.id)].slice(0, 60);
      writeLocal(POSTS_KEY, next);
    } else {
      remaining.push(item);
    }
  }

  writeLocal(OFFLINE_QUEUE_KEY, remaining);
  return flushed;
}

export async function createCatchPost(input: CreateCatchPostInput): Promise<{
  post: CatchPost;
  storedInCloud: boolean;
  queuedOffline?: boolean;
  error: string | null;
}> {
  const nowIso = new Date().toISOString();
  const localId = `local-${Date.now()}`;
  const fallbackPost: CatchPost = {
    id: localId,
    spot_id: input.spot_id,
    spot_name: input.spot_name,
    species_id: input.species_id,
    bait_group: input.bait_group ?? null,
    weight_kg: input.weight_kg ?? null,
    length_cm: input.length_cm ?? null,
    image_data: input.image_data ?? null,
    notes: input.notes ?? null,
    rating: input.rating ?? null,
    likes_count: 0,
    user_id: input.user_id ?? null,
    author_name: input.author_name,
    created_at: nowIso,
  };

  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  if (supabase && isOffline) {
    enqueueOfflineCatch(localId, input);
    const next = [fallbackPost, ...loadCachedPosts()].slice(0, 60);
    writeLocal(POSTS_KEY, next);
    return { post: fallbackPost, storedInCloud: false, queuedOffline: true, error: null };
  }

  if (supabase) {
    try {
      const photoUrl = await uploadCatchPhoto(input.image_data);
      const { data, error } = await supabase
        .from('catch_posts')
        .insert({
          spot_id: input.spot_id,
          spot_name: input.spot_name,
          species_id: input.species_id,
          bait_group: input.bait_group ?? null,
          weight_kg: input.weight_kg ?? null,
          length_cm: input.length_cm ?? null,
          image_data: photoUrl,
          notes: input.notes ?? null,
          rating: input.rating ?? null,
          user_id: input.user_id ?? null,
          author_name: input.author_name,
        })
        .select('*')
        .single();

      if (!error && data) {
        const saved = normalizePost(data as Record<string, unknown>);
        const next = [saved, ...loadCachedPosts().filter((p) => p.id !== saved.id)].slice(0, 60);
        writeLocal(POSTS_KEY, next);
        return { post: saved, storedInCloud: true, error: null };
      }

      enqueueOfflineCatch(localId, input);
      const next = [fallbackPost, ...loadCachedPosts()].slice(0, 60);
      writeLocal(POSTS_KEY, next);
      return { post: fallbackPost, storedInCloud: false, queuedOffline: true, error: error?.message ?? 'Upload failed' };
    } catch (err) {
      enqueueOfflineCatch(localId, input);
      const next = [fallbackPost, ...loadCachedPosts()].slice(0, 60);
      writeLocal(POSTS_KEY, next);
      return {
        post: fallbackPost,
        storedInCloud: false,
        queuedOffline: true,
        error: err instanceof Error ? err.message : 'Network error',
      };
    }
  }

  const next = [fallbackPost, ...loadCachedPosts()].slice(0, 60);
  writeLocal(POSTS_KEY, next);
  return { post: fallbackPost, storedInCloud: false, error: null };
}

export async function deleteCatchPost(
  id: string,
  userId?: string | null
): Promise<{ error: string | null }> {
  const next = loadCachedPosts().filter((p) => p.id !== id);
  writeLocal(POSTS_KEY, next);

  if (supabase && userId && !id.startsWith('local-')) {
    const { error } = await supabase.from('catch_posts').delete().eq('id', id);
    if (error) return { error: error.message };
  }
  return { error: null };
}

// ---------------------------------------------------------------------------
// Live Supabase Post Likes
// ---------------------------------------------------------------------------

export async function fetchUserLikes(userId?: string | null): Promise<string[]> {
  if (!supabase || !userId) return loadCachedLikes();
  const { data, error } = await supabase
    .from('catch_post_likes')
    .select('post_id')
    .eq('user_id', userId);
  if (error || !data) return loadCachedLikes();
  const ids = (data as Array<{ post_id: string }>).map((r) => String(r.post_id));
  writeLocal(LIKES_KEY, ids);
  return ids;
}

export async function toggleCatchPostLike(
  postId: string,
  currentlyLiked: boolean,
  userId?: string | null
): Promise<{ liked: boolean; error: string | null }> {
  const prev = loadCachedLikes();
  const next = currentlyLiked ? prev.filter((x) => x !== postId) : Array.from(new Set([...prev, postId]));
  writeLocal(LIKES_KEY, next);

  if (supabase && userId && !postId.startsWith('local-')) {
    if (currentlyLiked) {
      const { error } = await supabase
        .from('catch_post_likes')
        .delete()
        .eq('post_id', postId)
        .eq('user_id', userId);
      if (error) return { liked: currentlyLiked, error: error.message };
    } else {
      const { error } = await supabase
        .from('catch_post_likes')
        .insert({ post_id: postId, user_id: userId });
      // Ignore duplicate-key error if already liked
      if (error && !error.message.toLowerCase().includes('duplicate')) {
        return { liked: currentlyLiked, error: error.message };
      }
    }
  }
  return { liked: !currentlyLiked, error: null };
}

// ---------------------------------------------------------------------------
// Live Supabase Spot Reviews
// ---------------------------------------------------------------------------

export async function fetchSpotReviews(limit = 100): Promise<{
  reviews: SpotReview[];
  fromCloud: boolean;
  error: string | null;
}> {
  if (!supabase) {
    return { reviews: loadCachedReviews(), fromCloud: false, error: null };
  }
  const { data, error } = await supabase
    .from('spot_reviews')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(limit);
  if (error || !data) {
    return { reviews: loadCachedReviews(), fromCloud: false, error: error?.message ?? null };
  }
  const cloudReviews = (data as Array<Record<string, unknown>>).map(normalizeReview);
  const localOnly = loadCachedReviews().filter((r) => r.id.startsWith('rev-'));
  const merged = [...localOnly, ...cloudReviews].slice(0, limit);
  writeLocal(REVIEWS_KEY, merged);
  return { reviews: merged, fromCloud: true, error: null };
}

export interface UpsertSpotReviewInput {
  spot_id: string;
  spot_name: string;
  rating: number;
  tags: string[];
  comment: string;
  user_id?: string | null;
  author_name: string;
}

export async function upsertSpotReview(input: UpsertSpotReviewInput): Promise<{
  review: SpotReview;
  storedInCloud: boolean;
  error: string | null;
}> {
  const nowIso = new Date().toISOString();
  const clamped = Math.min(5, Math.max(1, Math.round(input.rating)));

  // Always update spot_ratings in parallel (public cloud + local cache)
  await rateSpot(input.spot_id, clamped, input.user_id);

  const fallbackReview: SpotReview = {
    id: `rev-${Date.now()}`,
    spot_id: input.spot_id,
    spot_name: input.spot_name,
    rating: clamped,
    tags: input.tags,
    comment: input.comment.trim(),
    user_id: input.user_id ?? null,
    author_name: input.author_name,
    created_at: nowIso,
    updated_at: nowIso,
  };

  if (supabase) {
    const payload = {
      spot_id: input.spot_id,
      spot_name: input.spot_name,
      rating: clamped,
      tags: input.tags,
      comment: input.comment.trim(),
      user_id: input.user_id ?? null,
      author_name: input.author_name,
      updated_at: nowIso,
    };

    const { data, error } = input.user_id
      ? await supabase
          .from('spot_reviews')
          .upsert(payload, { onConflict: 'spot_id,user_id' })
          .select('*')
          .single()
      : await supabase
          .from('spot_reviews')
          .insert(payload)
          .select('*')
          .single();

    if (!error && data) {
      const saved = normalizeReview(data as Record<string, unknown>);
      const existing = loadCachedReviews().filter(
        (r) => !(r.id === saved.id || (saved.user_id && r.spot_id === saved.spot_id && r.user_id === saved.user_id))
      );
      const next = [saved, ...existing].slice(0, 100);
      writeLocal(REVIEWS_KEY, next);
      return { review: saved, storedInCloud: true, error: null };
    }

    const next = [fallbackReview, ...loadCachedReviews()].slice(0, 100);
    writeLocal(REVIEWS_KEY, next);
    return { review: fallbackReview, storedInCloud: false, error: error?.message ?? 'Save failed' };
  }

  const next = [fallbackReview, ...loadCachedReviews()].slice(0, 100);
  writeLocal(REVIEWS_KEY, next);
  return { review: fallbackReview, storedInCloud: false, error: null };
}

export async function deleteSpotReview(
  id: string,
  userId?: string | null
): Promise<{ error: string | null }> {
  const next = loadCachedReviews().filter((r) => r.id !== id);
  writeLocal(REVIEWS_KEY, next);

  if (supabase && userId && !id.startsWith('rev-')) {
    const { error } = await supabase.from('spot_reviews').delete().eq('id', id);
    if (error) return { error: error.message };
  }
  return { error: null };
}
