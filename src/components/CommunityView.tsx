import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { FISH_SPECIES } from '../data/fishSpecies';
import type { Lang, Spot } from '../types';
import { supabase } from '../services/supabase';
import { MOROCCAN_BAIT_GROUPS } from '../utils/livingSystem';

const FISH = FISH_SPECIES;

export interface CatchPost {
  id: string;
  spot_id: string;
  spot_name: string;
  species_id: string;
  bait_group?: string | null;
  image_data?: string | null;
  notes?: string | null;
  rating?: number | null;
  user_id?: string | null;
  author_name?: string | null;
  created_at: string;
}

const POSTS_KEY = 'masyad_catch_posts_v1';
const RATINGS_KEY = 'masyad_spot_ratings_v1';

const COPY: Record<Lang, {
  title: string;
  subtitle: string;
  postBtn: string;
  cancel: string;
  spotLabel: string;
  fishLabel: string;
  ratingLabel: string;
  photoLabel: string;
  photoHint: string;
  notesLabel: string;
  notesPh: string;
  submit: string;
  posting: string;
  allSpots: string;
  empty: string;
  angler: string;
  deletePost: string;
}> = {
  en: {
    title: 'Community Catches',
    subtitle: 'Share your catch, rate spots, and see what anglers are landing.',
    postBtn: '+ Post a Catch',
    cancel: 'Cancel',
    spotLabel: 'Fishing Spot',
    fishLabel: 'Fish Caught',
    ratingLabel: 'Spot Rating (optional)',
    photoLabel: 'Catch Photo',
    photoHint: 'Tap to upload a photo (compressed automatically)',
    notesLabel: 'Notes / Bait / Tide',
    notesPh: 'e.g. Caught on sardine at rising tide...',
    submit: 'Publish Catch',
    posting: 'Publishing...',
    allSpots: 'All Spots',
    empty: 'No catches shared yet. Be the first to post!',
    angler: 'Angler',
    deletePost: 'Delete',
  },
  fr: {
    title: 'Prises de la Communauté',
    subtitle: 'Partagez vos prises, notez les spots et découvrez les captures récentes.',
    postBtn: '+ Publier une prise',
    cancel: 'Annuler',
    spotLabel: 'Spot de pêche',
    fishLabel: 'Poisson attrapé',
    ratingLabel: 'Note du spot (optionnel)',
    photoLabel: 'Photo de la prise',
    photoHint: 'Appuyez pour ajouter une photo (compressée auto)',
    notesLabel: 'Notes / Appât / Marée',
    notesPh: 'ex. Pris à la sardine à marée montante...',
    submit: 'Publier',
    posting: 'Publication...',
    allSpots: 'Tous les spots',
    empty: 'Aucune prise partagée pour le moment. Soyez le premier !',
    angler: 'Pêcheur',
    deletePost: 'Supprimer',
  },
  ar: {
    title: 'صيد المجتمع',
    subtitle: 'شارك صيدك، قيّم المواقع، وشاهد ما يصطاده الصيادون.',
    postBtn: '+ نشر صيد جديد',
    cancel: 'إلغاء',
    spotLabel: 'موقع الصيد',
    fishLabel: 'نوع السمك',
    ratingLabel: 'تقييم الموقع (اختياري)',
    photoLabel: 'صورة الصيد',
    photoHint: 'اضغط لإضافة صورة (تُضغط تلقائياً)',
    notesLabel: 'ملاحظات / الطعم / المد',
    notesPh: 'مثال: تم الصيد بالسردين عند صعود المد...',
    submit: 'نشر الصيد',
    posting: 'جاري النشر...',
    allSpots: 'كل المواقع',
    empty: 'لا توجد مشاركات بعد. كن أول من يشارك صيده!',
    angler: 'صياد',
    deletePost: 'حذف',
  },
};

function readLocalPosts(): CatchPost[] {
  try {
    const raw = localStorage.getItem(POSTS_KEY);
    return raw ? (JSON.parse(raw) as CatchPost[]) : [];
  } catch {
    return [];
  }
}

function writeLocalPosts(posts: CatchPost[]) {
  try {
    localStorage.setItem(POSTS_KEY, JSON.stringify(posts.slice(0, 50)));
  } catch {
    // ignore storage quota errors
  }
}

export function saveLocalSpotRating(spotId: string, rating: number) {
  try {
    const raw = localStorage.getItem(RATINGS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number[]>) : {};
    const arr = map[spotId] ?? [];
    map[spotId] = [...arr.slice(-49), rating];
    localStorage.setItem(RATINGS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getLocalSpotRatingStats(spotId: string): { avg: number; count: number } {
  try {
    const raw = localStorage.getItem(RATINGS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number[]>) : {};
    const arr = map[spotId] ?? [];
    if (!arr.length) return { avg: 0, count: 0 };
    const sum = arr.reduce((a, b) => a + b, 0);
    return { avg: sum / arr.length, count: arr.length };
  } catch {
    return { avg: 0, count: 0 };
  }
}

async function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 900;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas not supported'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.76));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
    img.src = url;
  });
}

function fishLabel(fish: (typeof FISH_SPECIES)[number], lang: Lang) {
  if (lang === 'ar') return fish.nameAr || fish.nameEn;
  if (lang === 'fr') return fish.nameFr || fish.nameEn;
  return fish.nameEn;
}

export default function CommunityView({
  spots,
  lang,
  userId,
  userName,
  onOpenSpot,
}: {
  spots: Spot[];
  lang: Lang;
  userId?: string | null;
  userName?: string | null;
  onOpenSpot?: (spotId: string) => void;
}) {
  const c = COPY[lang] ?? COPY.en;
  const [posts, setPosts] = useState<CatchPost[]>(() => readLocalPosts());
  const [filterSpot, setFilterSpot] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);

  const [spotId, setSpotId] = useState<string>(() => spots[0]?.id ?? '');
  const [speciesId, setSpeciesId] = useState<string>(() => FISH[0]?.id ?? 'loup');
  const [baitGroup, setBaitGroup] = useState<string>(MOROCCAN_BAIT_GROUPS[0].id);
  const [rating, setRating] = useState<number>(5);
  const [notes, setNotes] = useState<string>('');
  const [imageData, setImageData] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!spotId && spots.length > 0) setSpotId(spots[0].id);
  }, [spots, spotId]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!supabase) return;
      const { data, error } = await supabase
        .from('catch_posts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (!active || error || !data) return;
      if (data.length > 0) {
        setPosts(data as CatchPost[]);
        writeLocalPosts(data as CatchPost[]);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImage(file);
      setImageData(dataUrl);
    } catch {
      // ignore invalid image
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!spotId || !speciesId) return;
    setSubmitting(true);
    const spotObj = spots.find((s) => s.id === spotId);
    const spotName = spotObj ? (lang === 'ar' ? spotObj.nameAr : lang === 'fr' ? spotObj.nameFr : spotObj.name) : spotId;

    const newPost: CatchPost = {
      id: `local-${Date.now()}`,
      spot_id: spotId,
      spot_name: spotName,
      species_id: speciesId,
      bait_group: baitGroup,
      image_data: imageData,
      notes: notes.trim() || null,
      rating,
      user_id: userId ?? null,
      author_name: userName || c.angler,
      created_at: new Date().toISOString(),
    };

    if (rating >= 1 && rating <= 5) {
      saveLocalSpotRating(spotId, rating);
    }

    if (supabase && userId) {
      const { data, error } = await supabase
        .from('catch_posts')
        .insert({
          spot_id: spotId,
          spot_name: spotName,
          species_id: speciesId,
          image_data: imageData,
          notes: notes.trim() || null,
          rating,
          user_id: userId,
          author_name: userName || c.angler,
        })
        .select()
        .single();
      if (!error && data) {
        newPost.id = data.id;
      }
      if (rating >= 1 && rating <= 5) {
        await supabase.from('spot_ratings').upsert(
          { spot_id: spotId, user_id: userId, rating },
          { onConflict: 'spot_id,user_id' }
        );
      }
    }

    const updated = [newPost, ...posts];
    setPosts(updated);
    writeLocalPosts(updated);
    setNotes('');
    setImageData(null);
    setShowForm(false);
    setSubmitting(false);
  };

  const handleDelete = async (id: string) => {
    const updated = posts.filter((p) => p.id !== id);
    setPosts(updated);
    writeLocalPosts(updated);
    if (supabase && userId && !id.startsWith('local-')) {
      await supabase.from('catch_posts').delete().eq('id', id);
    }
  };

  const visiblePosts = filterSpot === 'all' ? posts : posts.filter((p) => p.spot_id === filterSpot);

  return (
    <div style={{ padding: '20px 18px 96px', maxWidth: 960, margin: '0 auto' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 18 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 700, color: 'var(--ink, #14212e)' }}>{c.title}</h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.9rem', color: 'var(--muted, #5c6f82)' }}>{c.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          style={{
            background: showForm ? 'var(--surface, #fff)' : 'var(--accent, #0f9d8a)',
            color: showForm ? 'var(--ink, #14212e)' : '#fff',
            border: '1px solid var(--border, #d8e1ec)',
            borderRadius: 12,
            padding: '10px 16px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {showForm ? c.cancel : c.postBtn}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          style={{
            background: 'var(--surface, #fff)',
            border: '1px solid var(--border, #d8e1ec)',
            borderRadius: 16,
            padding: 18,
            marginBottom: 22,
            display: 'grid',
            gap: 14,
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
            <label style={{ display: 'grid', gap: 6, fontSize: '0.86rem', fontWeight: 600 }}>
              {c.spotLabel}
              <select
                value={spotId}
                onChange={(e) => setSpotId(e.target.value)}
                style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border, #d8e1ec)', background: 'var(--bg, #eef1f7)' }}
              >
                {spots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {lang === 'ar' ? s.nameAr : lang === 'fr' ? s.nameFr : s.name}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ display: 'grid', gap: 6, fontSize: '0.86rem', fontWeight: 600 }}>
              {c.fishLabel}
              <select
                value={speciesId}
                onChange={(e) => setSpeciesId(e.target.value)}
                style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border, #d8e1ec)', background: 'var(--bg, #eef1f7)' }}
              >
                {FISH.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.emoji} {fishLabel(f, lang)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div style={{ display: 'grid', gap: 6, fontSize: '0.86rem', fontWeight: 600 }}>
            <span>{c.ratingLabel}</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  style={{
                    fontSize: '1.35rem',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    color: star <= rating ? '#f59e0b' : '#cbd5e1',
                    padding: '2px 4px',
                  }}
                  aria-label={`${star} stars`}
                >
                  ★
                </button>
              ))}
            </div>
          </div>

          <label style={{ display: 'grid', gap: 6, fontSize: '0.86rem', fontWeight: 600 }}>
            {c.photoLabel}
            <input type="file" accept="image/*" onChange={handleFile} />
            <span style={{ fontSize: '0.78rem', fontWeight: 400, color: 'var(--muted, #5c6f82)' }}>{c.photoHint}</span>
            {imageData && (
              <img
                src={imageData}
                alt="Preview"
                style={{ maxHeight: 180, borderRadius: 12, objectFit: 'cover', border: '1px solid var(--border, #d8e1ec)' }}
              />
            )}
          </label>

          <label style={{ display: 'grid', gap: 6, fontSize: '0.86rem', fontWeight: 600 }}>
            {c.notesLabel}
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={c.notesPh}
              style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border, #d8e1ec)', background: 'var(--bg, #eef1f7)', resize: 'vertical' }}
            />
          </label>

          <label style={{ display: 'grid', gap: 6, fontSize: '0.86rem', fontWeight: 600 }}>
            {lang === 'ar' ? 'الطعم المستعمل' : lang === 'fr' ? 'Appât utilisé' : 'Bait Used'}
            <select
              value={baitGroup}
              onChange={(e) => setBaitGroup(e.target.value)}
              style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border, #d8e1ec)', background: 'var(--bg, #eef1f7)' }}
            >
              {MOROCCAN_BAIT_GROUPS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name[lang]} ({b.codes})
                </option>
              ))}
            </select>
          </label>

          <button
            type="submit"
            disabled={submitting}
            style={{
              background: 'var(--accent, #0f9d8a)',
              color: '#fff',
              border: 'none',
              borderRadius: 12,
              padding: '11px 18px',
              fontWeight: 700,
              cursor: 'pointer',
              justifySelf: 'start',
            }}
          >
            {submitting ? c.posting : c.submit}
          </button>
        </form>
      )}

      <div style={{ marginBottom: 16 }}>
        <select
          value={filterSpot}
          onChange={(e) => setFilterSpot(e.target.value)}
          style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid var(--border, #d8e1ec)', background: 'var(--surface, #fff)' }}
        >
          <option value="all">{c.allSpots}</option>
          {spots.map((s) => (
            <option key={s.id} value={s.id}>
              {lang === 'ar' ? s.nameAr : lang === 'fr' ? s.nameFr : s.name}
            </option>
          ))}
        </select>
      </div>

      {visiblePosts.length === 0 ? (
        <div
          style={{
            background: 'var(--surface, #fff)',
            border: '1px solid var(--border, #d8e1ec)',
            borderRadius: 16,
            padding: 32,
            textAlign: 'center',
            color: 'var(--muted, #5c6f82)',
          }}
        >
          {c.empty}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
          {visiblePosts.map((post) => {
            const fish = FISH.find((f) => f.id === post.species_id);
            const baitObj = post.bait_group ? MOROCCAN_BAIT_GROUPS.find((b) => b.id === post.bait_group) : null;
            return (
              <article
                key={post.id}
                style={{
                  background: 'var(--surface, #fff)',
                  border: '1px solid var(--border, #d8e1ec)',
                  borderRadius: 16,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {post.image_data && (
                  <img
                    src={post.image_data}
                    alt={fish ? fishLabel(fish, lang) : post.species_id}
                    style={{ width: '100%', height: 190, objectFit: 'cover' }}
                  />
                )}
                <div style={{ padding: 14, display: 'grid', gap: 8, flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: '1rem', color: 'var(--ink, #14212e)' }}>
                      {fish ? `${fish.emoji} ${fishLabel(fish, lang)}` : post.species_id}
                    </strong>
                    {post.rating ? (
                      <span style={{ color: '#f59e0b', fontSize: '0.9rem', fontWeight: 700 }}>
                        {'★'.repeat(post.rating)}
                      </span>
                    ) : null}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={() => onOpenSpot?.(post.spot_id)}
                      style={{
                        background: '#ecfdf5',
                        border: '1px solid rgba(15, 157, 138, 0.25)',
                        borderRadius: 999,
                        padding: '3px 10px',
                        fontSize: '0.8rem',
                        color: 'var(--accent, #0f9d8a)',
                        fontWeight: 700,
                        cursor: onOpenSpot ? 'pointer' : 'default',
                      }}
                    >
                      📍 {post.spot_name}
                    </button>
                    {baitObj && (
                      <span
                        style={{
                          background: '#f1f5f9',
                          borderRadius: 999,
                          padding: '3px 9px',
                          fontSize: '0.75rem',
                          color: '#334155',
                          fontWeight: 600,
                        }}
                      >
                        🪱 {baitObj.name[lang]}
                      </span>
                    )}
                  </div>
                  {post.notes && (
                    <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink, #14212e)', lineHeight: 1.4 }}>
                      {post.notes}
                    </p>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 6, fontSize: '0.76rem', color: 'var(--muted, #5c6f82)' }}>
                    <span>{post.author_name || c.angler} · {new Date(post.created_at).toLocaleDateString()}</span>
                    {(post.id.startsWith('local-') || (userId && post.user_id === userId)) && (
                      <button
                        type="button"
                        onClick={() => handleDelete(post.id)}
                        style={{ background: 'transparent', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: '0.76rem', fontWeight: 600 }}
                      >
                        {c.deletePost}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
