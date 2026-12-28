import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { FISH_SPECIES } from '../data/fishSpecies';
import type { Lang, Spot } from '../types';
import { supabase } from '../services/supabase';
import { MOROCCAN_BAIT_GROUPS } from '../utils/livingSystem';
import { deleteCatch, loadCatches, saveCatch, type CatchEntry } from '../utils/catchLog';

const FISH = FISH_SPECIES;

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
  likes?: number;
  user_id?: string | null;
  author_name?: string | null;
  created_at: string;
}

export interface SpotReview {
  id: string;
  spot_id: string;
  spot_name: string;
  rating: number;
  tags: string[];
  comment: string;
  author_name: string;
  created_at: string;
}

type CommunityTab = 'feed' | 'reviews' | 'log';

const POSTS_KEY = 'masyad_catch_posts_v1';
const RATINGS_KEY = 'masyad_spot_ratings_v1';
const REVIEWS_KEY = 'masyad_spot_reviews_v1';
const LIKES_KEY = 'masyad_liked_posts_v1';

const REVIEW_TAGS: Array<{ id: string; label: Record<Lang, string> }> = [
  { id: 'easy_access', label: { en: 'Easy access', fr: 'Accès facile', ar: 'وصول سهل' } },
  { id: 'rocky', label: { en: 'Rocky bottom', fr: 'Fond rocheux', ar: 'قاع صخري' } },
  { id: 'sandy', label: { en: 'Sandy beach', fr: 'Plage sable', ar: 'شاطئ رملي' } },
  { id: 'rising_tide', label: { en: 'Best on rising tide', fr: 'Top marée montante', ar: 'أفضل عند صعود المد' } },
  { id: 'calm_shelter', label: { en: 'Sheltered from swell', fr: 'Abrité de la houle', ar: 'محمي من الموج' } },
  { id: 'crowded', label: { en: 'Busy / crowded', fr: 'Fréquenté', ar: 'مزدحم أحياناً' } },
];

const COPY: Record<Lang, Record<string, string>> = {
  en: {
    title: 'Community & Catch Log',
    subtitle: 'Share catches, review Moroccan fishing spots, and track your personal logbook.',
    tabFeed: 'Community Feed',
    tabReviews: 'Spot Reviews',
    tabLog: 'Log Catch',
    spotLabel: 'Fishing Spot',
    fishLabel: 'Fish Caught',
    baitLabel: 'Moroccan Bait Used',
    countLabel: 'Count',
    weightLabel: 'Weight (kg)',
    lengthLabel: 'Length (cm)',
    ratingLabel: 'Spot Rating',
    photoLabel: 'Catch Photo',
    photoHint: 'Tap to attach a photo (auto-compressed)',
    notesLabel: 'Notes / Tide / Rig',
    notesPh: 'e.g. Caught on sardine pelote at rising tide...',
    sharePublic: 'Also publish to Community Feed',
    submitCatch: 'Save & Log Catch',
    saving: 'Saving...',
    savedOk: 'Catch logged successfully!',
    allSpots: 'All Spots',
    allFish: 'All Species',
    emptyFeed: 'No community catches yet. Switch to "Log Catch" to share the first one!',
    angler: 'Angler',
    deleteBtn: 'Delete',
    helpful: 'Helpful',
    reviewTitle: 'Write a Spot Review',
    reviewPh: 'Share access tips, bottom structure, best tide, or safety notes...',
    reviewSubmit: 'Publish Review',
    reviewTags: 'Quick Spot Tags',
    noReviews: 'No reviews for this spot yet. Be the first to rate it!',
    myLogTitle: 'My Personal Catch Log',
    myLogEmpty: 'No catches logged in your personal logbook yet.',
    totalLogged: 'Logged',
    totalFish: 'Fish',
    spotsFished: 'Spots',
    openOnMap: 'View on map',
  },
  fr: {
    title: 'Communauté & Carnet',
    subtitle: 'Partagez vos prises, notez les spots marocains et suivez votre carnet de pêche.',
    tabFeed: 'Communauté',
    tabReviews: 'Avis Spots',
    tabLog: 'Noter une prise',
    spotLabel: 'Spot de pêche',
    fishLabel: 'Poisson attrapé',
    baitLabel: 'Appât marocain utilisé',
    countLabel: 'Quantité',
    weightLabel: 'Poids (kg)',
    lengthLabel: 'Taille (cm)',
    ratingLabel: 'Note du spot',
    photoLabel: 'Photo de la prise',
    photoHint: 'Appuyez pour ajouter une photo (compressée auto)',
    notesLabel: 'Notes / Marée / Montage',
    notesPh: 'ex. Pris à la pelote de sardine à marée montante...',
    sharePublic: 'Publier aussi dans le fil Communauté',
    submitCatch: 'Enregistrer la prise',
    saving: 'Enregistrement...',
    savedOk: 'Prise enregistrée avec succès !',
    allSpots: 'Tous les spots',
    allFish: 'Toutes espèces',
    emptyFeed: 'Aucune prise partagée pour le moment. Utilisez "Noter une prise" pour commencer !',
    angler: 'Pêcheur',
    deleteBtn: 'Supprimer',
    helpful: 'Utile',
    reviewTitle: 'Donner un avis sur un spot',
    reviewPh: 'Partagez accès, type de fond, meilleure marée ou sécurité...',
    reviewSubmit: 'Publier l’avis',
    reviewTags: 'Tags rapides du spot',
    noReviews: 'Aucun avis pour ce spot. Soyez le premier à le noter !',
    myLogTitle: 'Mon carnet personnel',
    myLogEmpty: 'Aucune prise enregistrée dans votre carnet.',
    totalLogged: 'Sorties',
    totalFish: 'Poissons',
    spotsFished: 'Spots',
    openOnMap: 'Voir sur la carte',
  },
  ar: {
    title: 'المجتمع وسجل الصيد',
    subtitle: 'شارك صيدك، قيّم المصايد المغربية، واحتفظ بسجلك الشخصي للصيد.',
    tabFeed: 'مشاركات الصيد',
    tabReviews: 'تقييم المصايد',
    tabLog: 'تسجيل صيد',
    spotLabel: 'موقع الصيد',
    fishLabel: 'نوع السمك',
    baitLabel: 'الطعم المغربي المستعمل',
    countLabel: 'العدد',
    weightLabel: 'الوزن (كلغ)',
    lengthLabel: 'الطول (سم)',
    ratingLabel: 'تقييم الموقع',
    photoLabel: 'صورة الصيد',
    photoHint: 'اضغط لإضافة صورة (تُضغط تلقائياً)',
    notesLabel: 'ملاحظات / المد / العدة',
    notesPh: 'مثال: تم الصيد بالبيلوطة عند صعود المد...',
    sharePublic: 'نشر الصيد أيضاً في صفحة المجتمع',
    submitCatch: 'حفظ وتسجيل الصيد',
    saving: 'جاري الحفظ...',
    savedOk: 'تم تسجيل الصيد بنجاح!',
    allSpots: 'كل المواقع',
    allFish: 'كل الأسماك',
    emptyFeed: 'لا توجد مشاركات بعد. انتقل إلى "تسجيل صيد" لتكون أول من يشارك!',
    angler: 'صياد',
    deleteBtn: 'حذف',
    helpful: 'مفيد',
    reviewTitle: 'أضف تقييماً لموقع صيد',
    reviewPh: 'شارك تجربتك حول الوصول، نوع القاع، أفضل مد، أو السلامة...',
    reviewSubmit: 'نشر التقييم',
    reviewTags: 'خصائص سريعة للموقع',
    noReviews: 'لا توجد تقييمات لهذا الموقع بعد. كن أول من يقيّمه!',
    myLogTitle: 'سجلي الشخصي للصيد',
    myLogEmpty: 'لم تسجل أي صيد في سجلك الشخصي بعد.',
    totalLogged: 'تسجيلات',
    totalFish: 'أسماك',
    spotsFished: 'مواقع',
    openOnMap: 'عرض في الخريطة',
  },
};

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key: string, val: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    /* ignore */
  }
}

export function saveLocalSpotRating(spotId: string, rating: number) {
  const map = readLocal<Record<string, number[]>>(RATINGS_KEY, {});
  const arr = map[spotId] ?? [];
  map[spotId] = [...arr.slice(-49), rating];
  writeLocal(RATINGS_KEY, map);
}

export function getLocalSpotRatingStats(spotId: string): { avg: number; count: number } {
  const map = readLocal<Record<string, number[]>>(RATINGS_KEY, {});
  const arr = map[spotId] ?? [];
  if (!arr.length) return { avg: 0, count: 0 };
  const sum = arr.reduce((a, b) => a + b, 0);
  return { avg: sum / arr.length, count: arr.length };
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

function spotLabel(spot: Spot | undefined, lang: Lang, fallback: string) {
  if (!spot) return fallback;
  if (lang === 'ar') return spot.nameAr || spot.name;
  if (lang === 'fr') return spot.nameFr || spot.name;
  return spot.name;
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
  const [activeTab, setActiveTab] = useState<CommunityTab>('feed');

  // Community feed state
  const [posts, setPosts] = useState<CatchPost[]>(() => readLocal<CatchPost[]>(POSTS_KEY, []));
  const [likedIds, setLikedIds] = useState<string[]>(() => readLocal<string[]>(LIKES_KEY, []));
  const [filterSpot, setFilterSpot] = useState<string>('all');
  const [filterSpecies, setFilterSpecies] = useState<string>('all');

  // Reviews state
  const [reviews, setReviews] = useState<SpotReview[]>(() => readLocal<SpotReview[]>(REVIEWS_KEY, []));
  const [reviewSpotId, setReviewSpotId] = useState<string>(() => spots[0]?.id ?? '');
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewTags, setReviewTags] = useState<string[]>([]);
  const [reviewText, setReviewText] = useState<string>('');

  // Catch logger + personal logbook state
  const [personalLog, setPersonalLog] = useState<CatchEntry[]>([]);
  const [logSpotId, setLogSpotId] = useState<string>(() => spots[0]?.id ?? '');
  const [logSpeciesId, setLogSpeciesId] = useState<string>(() => FISH[0]?.id ?? 'SP-01');
  const [logBaitGroup, setLogBaitGroup] = useState<string>(MOROCCAN_BAIT_GROUPS[0].id);
  const [logCount, setLogCount] = useState<number>(1);
  const [logWeight, setLogWeight] = useState<string>('');
  const [logLength, setLogLength] = useState<string>('');
  const [logRating, setLogRating] = useState<number>(5);
  const [logNotes, setLogNotes] = useState<string>('');
  const [logImage, setLogImage] = useState<string | null>(null);
  const [sharePublic, setSharePublic] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [savedToast, setSavedToast] = useState<boolean>(false);

  useEffect(() => {
    if (!logSpotId && spots.length > 0) setLogSpotId(spots[0].id);
    if (!reviewSpotId && spots.length > 0) setReviewSpotId(spots[0].id);
  }, [spots, logSpotId, reviewSpotId]);

  useEffect(() => {
    let active = true;
    loadCatches().then((list) => {
      if (active) setPersonalLog(list);
    });
    (async () => {
      if (!supabase) return;
      const { data, error } = await supabase
        .from('catch_posts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(60);
      if (!active || error || !data) return;
      if (data.length > 0) {
        setPosts(data as CatchPost[]);
        writeLocal(POSTS_KEY, data.slice(0, 60));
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
      setLogImage(dataUrl);
    } catch {
      /* ignore */
    }
  };

  const handleLogSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!logSpotId || !logSpeciesId) return;
    setSaving(true);

    const spotObj = spots.find((s) => s.id === logSpotId);
    const sName = spotLabel(spotObj, lang, logSpotId);
    const now = new Date();
    const wNum = logWeight ? Number(logWeight) : null;
    const lNum = logLength ? Number(logLength) : null;

    // 1. Always save to personal catch logbook (Supabase catches + localStorage)
    const entry: CatchEntry = {
      id: `c-${Date.now()}`,
      spotId: logSpotId,
      spotName: sName,
      date: now.toISOString().slice(0, 10),
      time: now.toTimeString().slice(0, 5),
      speciesId: logSpeciesId,
      count: Math.max(1, logCount),
      predictedScore: 0,
      result: logRating >= 4 ? 'good' : logRating >= 3 ? 'fair' : 'poor',
      notes: [
        wNum ? `${wNum}kg` : '',
        lNum ? `${lNum}cm` : '',
        logNotes.trim(),
      ]
        .filter(Boolean)
        .join(' · '),
    };
    const nextLog = await saveCatch(entry);
    setPersonalLog(nextLog.list);

    if (logRating >= 1 && logRating <= 5) {
      saveLocalSpotRating(logSpotId, logRating);
    }

    // 2. Optionally publish publicly to Community Feed
    if (sharePublic) {
      const newPost: CatchPost = {
        id: `local-${Date.now()}`,
        spot_id: logSpotId,
        spot_name: sName,
        species_id: logSpeciesId,
        bait_group: logBaitGroup,
        weight_kg: Number.isFinite(wNum) ? wNum : null,
        length_cm: Number.isFinite(lNum) ? lNum : null,
        image_data: logImage,
        notes: logNotes.trim() || null,
        rating: logRating,
        likes: 0,
        user_id: userId ?? null,
        author_name: userName || c.angler,
        created_at: now.toISOString(),
      };

      if (supabase && userId) {
        const { data, error } = await supabase
          .from('catch_posts')
          .insert({
            spot_id: logSpotId,
            spot_name: sName,
            species_id: logSpeciesId,
            image_data: logImage,
            notes: newPost.notes,
            rating: logRating,
            user_id: userId,
            author_name: userName || c.angler,
          })
          .select()
          .single();
        if (!error && data) newPost.id = data.id;
        await supabase.from('spot_ratings').upsert(
          { spot_id: logSpotId, user_id: userId, rating: logRating },
          { onConflict: 'spot_id,user_id' }
        );
      }

      const updated = [newPost, ...posts];
      setPosts(updated);
      writeLocal(POSTS_KEY, updated.slice(0, 60));
    }

    setLogNotes('');
    setLogWeight('');
    setLogLength('');
    setLogCount(1);
    setLogImage(null);
    setSaving(false);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 3200);
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewSpotId) return;
    const spotObj = spots.find((s) => s.id === reviewSpotId);
    const sName = spotLabel(spotObj, lang, reviewSpotId);

    saveLocalSpotRating(reviewSpotId, reviewRating);
    if (supabase && userId) {
      await supabase.from('spot_ratings').upsert(
        { spot_id: reviewSpotId, user_id: userId, rating: reviewRating },
        { onConflict: 'spot_id,user_id' }
      );
    }

    const rev: SpotReview = {
      id: `rev-${Date.now()}`,
      spot_id: reviewSpotId,
      spot_name: sName,
      rating: reviewRating,
      tags: reviewTags,
      comment: reviewText.trim(),
      author_name: userName || c.angler,
      created_at: new Date().toISOString(),
    };
    const next = [rev, ...reviews];
    setReviews(next);
    writeLocal(REVIEWS_KEY, next.slice(0, 100));
    setReviewText('');
    setReviewTags([]);
  };

  const toggleLike = (postId: string) => {
    const already = likedIds.includes(postId);
    const nextLikes = already ? likedIds.filter((x) => x !== postId) : [...likedIds, postId];
    setLikedIds(nextLikes);
    writeLocal(LIKES_KEY, nextLikes);
    setPosts((prev) => {
      const next = prev.map((p) =>
        p.id === postId ? { ...p, likes: Math.max(0, (p.likes || 0) + (already ? -1 : 1)) } : p
      );
      writeLocal(POSTS_KEY, next.slice(0, 60));
      return next;
    });
  };

  const handleDeletePost = async (id: string) => {
    const updated = posts.filter((p) => p.id !== id);
    setPosts(updated);
    writeLocal(POSTS_KEY, updated);
    if (supabase && userId && !id.startsWith('local-')) {
      await supabase.from('catch_posts').delete().eq('id', id);
    }
  };

  const handleDeletePersonalCatch = async (id: string) => {
    const next = await deleteCatch(id);
    setPersonalLog(next.list);
  };

  const visiblePosts = useMemo(() => {
    return posts.filter((p) => {
      if (filterSpot !== 'all' && p.spot_id !== filterSpot) return false;
      if (filterSpecies !== 'all' && p.species_id !== filterSpecies) return false;
      return true;
    });
  }, [posts, filterSpot, filterSpecies]);

  const spotReviewStats = useMemo(() => getLocalSpotRatingStats(reviewSpotId), [reviewSpotId, reviews]);
  const filteredReviews = useMemo(
    () => (reviewSpotId ? reviews.filter((r) => r.spot_id === reviewSpotId) : reviews),
    [reviews, reviewSpotId]
  );

  const personalTotals = useMemo(() => {
    const fishSum = personalLog.reduce((acc, item) => acc + (item.count || 1), 0);
    const uniqueSpots = new Set(personalLog.map((item) => item.spotId)).size;
    return { entries: personalLog.length, fishSum, uniqueSpots };
  }, [personalLog]);

  return (
    <div className="comm-shell">
      <header className="comm-header">
        <div>
          <h1 className="comm-title">{c.title}</h1>
          <p className="comm-sub">{c.subtitle}</p>
        </div>
        <button
          type="button"
          className="comm-primary-btn"
          onClick={() => setActiveTab('log')}
        >
          + {c.tabLog}
        </button>
      </header>

      {/* 3-Tab Switcher: Community Feed | Spot Reviews | Log Catch */}
      <nav className="comm-tabs" role="tablist" aria-label={c.title}>
        {(
          [
            ['feed', '📸', c.tabFeed, posts.length],
            ['reviews', '⭐', c.tabReviews, reviews.length],
            ['log', '🎣', c.tabLog, personalLog.length],
          ] as Array<[CommunityTab, string, string, number]>
        ).map(([id, icon, label, count]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            className={`comm-tab${activeTab === id ? ' active' : ''}`}
            onClick={() => setActiveTab(id)}
          >
            <span aria-hidden="true">{icon}</span>
            <span>{label}</span>
            {count > 0 && <span className="comm-tab-badge">{count}</span>}
          </button>
        ))}
      </nav>

      {/* ==================== TAB 1: COMMUNITY FEED ==================== */}
      {activeTab === 'feed' && (
        <section className="comm-section">
          <div className="comm-filter-bar">
            <select
              className="comm-select"
              value={filterSpot}
              onChange={(e) => setFilterSpot(e.target.value)}
            >
              <option value="all">{c.allSpots}</option>
              {spots.map((s) => (
                <option key={s.id} value={s.id}>
                  {spotLabel(s, lang, s.id)}
                </option>
              ))}
            </select>
            <select
              className="comm-select"
              value={filterSpecies}
              onChange={(e) => setFilterSpecies(e.target.value)}
            >
              <option value="all">{c.allFish}</option>
              {FISH.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.emoji} {fishLabel(f, lang)}
                </option>
              ))}
            </select>
          </div>

          {visiblePosts.length === 0 ? (
            <div className="comm-empty">
              <p>{c.emptyFeed}</p>
              <button type="button" className="comm-primary-btn" onClick={() => setActiveTab('log')}>
                + {c.tabLog}
              </button>
            </div>
          ) : (
            <div className="comm-grid">
              {visiblePosts.map((post) => {
                const fish = FISH.find((f) => f.id === post.species_id);
                const baitObj = post.bait_group ? MOROCCAN_BAIT_GROUPS.find((b) => b.id === post.bait_group) : null;
                const liked = likedIds.includes(post.id);
                return (
                  <article key={post.id} className="comm-card">
                    {post.image_data && (
                      <img
                        src={post.image_data}
                        alt={fish ? fishLabel(fish, lang) : post.species_id}
                        className="comm-card-img"
                        loading="lazy"
                      />
                    )}
                    <div className="comm-card-body">
                      <div className="comm-card-top">
                        <strong>{fish ? `${fish.emoji} ${fishLabel(fish, lang)}` : post.species_id}</strong>
                        {post.rating ? <span className="comm-stars">{'★'.repeat(post.rating)}</span> : null}
                      </div>

                      <div className="comm-chip-row">
                        <button
                          type="button"
                          className="comm-spot-pill"
                          onClick={() => onOpenSpot?.(post.spot_id)}
                        >
                          📍 {post.spot_name}
                        </button>
                        {baitObj && <span className="comm-meta-pill">🪱 {baitObj.name[lang]}</span>}
                        {post.weight_kg != null && <span className="comm-meta-pill">⚖ {post.weight_kg} {lang === 'ar' ? 'كلغ' : 'kg'}</span>}
                        {post.length_cm != null && <span className="comm-meta-pill">📏 {post.length_cm} {lang === 'ar' ? 'سم' : 'cm'}</span>}
                      </div>

                      {post.notes && <p className="comm-notes">{post.notes}</p>}

                      <div className="comm-card-foot">
                        <span>{post.author_name || c.angler} · {new Date(post.created_at).toLocaleDateString()}</span>
                        <div className="comm-foot-actions">
                          <button
                            type="button"
                            className={`comm-like-btn${liked ? ' active' : ''}`}
                            onClick={() => toggleLike(post.id)}
                          >
                            👍 {post.likes || 0}
                          </button>
                          {(post.id.startsWith('local-') || (userId && post.user_id === userId)) && (
                            <button
                              type="button"
                              className="comm-del-btn"
                              onClick={() => handleDeletePost(post.id)}
                            >
                              {c.deleteBtn}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ==================== TAB 2: SPOT REVIEWS ==================== */}
      {activeTab === 'reviews' && (
        <section className="comm-section comm-two-col">
          <form onSubmit={handleReviewSubmit} className="comm-form-card">
            <h2 className="comm-card-heading">{c.reviewTitle}</h2>

            <label className="comm-field">
              <span>{c.spotLabel}</span>
              <select
                className="comm-input"
                value={reviewSpotId}
                onChange={(e) => setReviewSpotId(e.target.value)}
              >
                {spots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {spotLabel(s, lang, s.id)}
                  </option>
                ))}
              </select>
            </label>

            <div className="comm-field">
              <span>{c.ratingLabel}</span>
              <div className="comm-star-picker">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    className={`comm-star-btn${star <= reviewRating ? ' active' : ''}`}
                    onClick={() => setReviewRating(star)}
                    aria-label={`${star} stars`}
                  >
                    ★
                  </button>
                ))}
                <span className="comm-star-num">{reviewRating}/5</span>
              </div>
            </div>

            <div className="comm-field">
              <span>{c.reviewTags}</span>
              <div className="comm-tag-grid">
                {REVIEW_TAGS.map((tag) => {
                  const active = reviewTags.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      className={`comm-tag-btn${active ? ' active' : ''}`}
                      onClick={() =>
                        setReviewTags((prev) =>
                          prev.includes(tag.id) ? prev.filter((x) => x !== tag.id) : [...prev, tag.id]
                        )
                      }
                    >
                      {tag.label[lang]}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="comm-field">
              <span>{c.notesLabel}</span>
              <textarea
                rows={3}
                className="comm-input"
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder={c.reviewPh}
              />
            </label>

            <button type="submit" className="comm-primary-btn">
              {c.reviewSubmit}
            </button>
          </form>

          <div className="comm-reviews-list">
            <div className="comm-review-summary">
              <div>
                <strong>{spotLabel(spots.find((s) => s.id === reviewSpotId), lang, reviewSpotId)}</strong>
                <div className="comm-review-score">
                  <span className="comm-stars">
                    {'★'.repeat(Math.round(spotReviewStats.avg || 0)) || '☆☆☆☆☆'}
                  </span>
                  <span>
                    {spotReviewStats.count > 0
                      ? `${spotReviewStats.avg.toFixed(1)} / 5 (${spotReviewStats.count})`
                      : '—'}
                  </span>
                </div>
              </div>
              {onOpenSpot && reviewSpotId && (
                <button
                  type="button"
                  className="comm-spot-pill"
                  onClick={() => onOpenSpot(reviewSpotId)}
                >
                  📍 {c.openOnMap}
                </button>
              )}
            </div>

            {filteredReviews.length === 0 ? (
              <div className="comm-empty">{c.noReviews}</div>
            ) : (
              filteredReviews.map((rev) => (
                <article key={rev.id} className="comm-review-item">
                  <div className="comm-card-top">
                    <strong>{rev.author_name}</strong>
                    <span className="comm-stars">{'★'.repeat(rev.rating)}</span>
                  </div>
                  {rev.tags.length > 0 && (
                    <div className="comm-chip-row">
                      {rev.tags.map((tid) => {
                        const found = REVIEW_TAGS.find((t) => t.id === tid);
                        return (
                          <span key={tid} className="comm-meta-pill">
                            {found ? found.label[lang] : tid}
                          </span>
                        );
                      })}
                    </div>
                  )}
                  {rev.comment && <p className="comm-notes">{rev.comment}</p>}
                  <small className="comm-date">{new Date(rev.created_at).toLocaleDateString()}</small>
                </article>
              ))
            )}
          </div>
        </section>
      )}

      {/* ==================== TAB 3: LOG CATCH + PERSONAL LOGBOOK ==================== */}
      {activeTab === 'log' && (
        <section className="comm-section comm-two-col">
          <form onSubmit={handleLogSubmit} className="comm-form-card">
            <h2 className="comm-card-heading">🎣 {c.tabLog}</h2>

            {savedToast && <div className="comm-toast">✓ {c.savedOk}</div>}

            <div className="comm-form-row">
              <label className="comm-field">
                <span>{c.spotLabel}</span>
                <select className="comm-input" value={logSpotId} onChange={(e) => setLogSpotId(e.target.value)}>
                  {spots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {spotLabel(s, lang, s.id)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="comm-field">
                <span>{c.fishLabel}</span>
                <select className="comm-input" value={logSpeciesId} onChange={(e) => setLogSpeciesId(e.target.value)}>
                  {FISH.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.emoji} {fishLabel(f, lang)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="comm-form-row-3">
              <label className="comm-field">
                <span>{c.countLabel}</span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  className="comm-input"
                  value={logCount}
                  onChange={(e) => setLogCount(Math.max(1, Number(e.target.value) || 1))}
                />
              </label>
              <label className="comm-field">
                <span>{c.weightLabel}</span>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  className="comm-input"
                  placeholder="1.4"
                  value={logWeight}
                  onChange={(e) => setLogWeight(e.target.value)}
                />
              </label>
              <label className="comm-field">
                <span>{c.lengthLabel}</span>
                <input
                  type="number"
                  min={0}
                  className="comm-input"
                  placeholder="32"
                  value={logLength}
                  onChange={(e) => setLogLength(e.target.value)}
                />
              </label>
            </div>

            <label className="comm-field">
              <span>{c.baitLabel}</span>
              <select className="comm-input" value={logBaitGroup} onChange={(e) => setLogBaitGroup(e.target.value)}>
                {MOROCCAN_BAIT_GROUPS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name[lang]} ({b.codes})
                  </option>
                ))}
              </select>
            </label>

            <div className="comm-field">
              <span>{c.ratingLabel}</span>
              <div className="comm-star-picker">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    className={`comm-star-btn${star <= logRating ? ' active' : ''}`}
                    onClick={() => setLogRating(star)}
                    aria-label={`${star} stars`}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>

            <label className="comm-field">
              <span>{c.photoLabel}</span>
              <input type="file" accept="image/*" onChange={handleFile} />
              <small className="comm-hint">{c.photoHint}</small>
              {logImage && <img src={logImage} alt="Preview" className="comm-preview-img" />}
            </label>

            <label className="comm-field">
              <span>{c.notesLabel}</span>
              <textarea
                rows={2}
                className="comm-input"
                value={logNotes}
                onChange={(e) => setLogNotes(e.target.value)}
                placeholder={c.notesPh}
              />
            </label>

            <label className="comm-check">
              <input
                type="checkbox"
                checked={sharePublic}
                onChange={(e) => setSharePublic(e.target.checked)}
              />
              <span>{c.sharePublic}</span>
            </label>

            <button type="submit" disabled={saving} className="comm-primary-btn">
              {saving ? c.saving : c.submitCatch}
            </button>
          </form>

          <div className="comm-reviews-list">
            <div className="comm-kpi-strip">
              <div className="comm-kpi">
                <strong>{personalTotals.entries}</strong>
                <span>{c.totalLogged}</span>
              </div>
              <div className="comm-kpi">
                <strong>{personalTotals.fishSum}</strong>
                <span>{c.totalFish}</span>
              </div>
              <div className="comm-kpi">
                <strong>{personalTotals.uniqueSpots}</strong>
                <span>{c.spotsFished}</span>
              </div>
            </div>

            <h3 className="comm-card-heading" style={{ marginTop: 4 }}>{c.myLogTitle}</h3>
            {personalLog.length === 0 ? (
              <div className="comm-empty">{c.myLogEmpty}</div>
            ) : (
              personalLog.map((item) => {
                const fish = FISH.find((f) => f.id === item.speciesId);
                return (
                  <article key={item.id} className="comm-review-item">
                    <div className="comm-card-top">
                      <strong>
                        {fish ? `${fish.emoji} ${fishLabel(fish, lang)}` : item.speciesId} × {item.count}
                      </strong>
                      <button
                        type="button"
                        className="comm-del-btn"
                        onClick={() => handleDeletePersonalCatch(item.id)}
                      >
                        {c.deleteBtn}
                      </button>
                    </div>
                    <div className="comm-chip-row">
                      <button
                        type="button"
                        className="comm-spot-pill"
                        onClick={() => onOpenSpot?.(item.spotId)}
                      >
                        📍 {item.spotName}
                      </button>
                      <span className="comm-meta-pill">📅 {item.date} · {item.time}</span>
                    </div>
                    {item.notes && <p className="comm-notes">{item.notes}</p>}
                  </article>
                );
              })
            )}
          </div>
        </section>
      )}
    </div>
  );
}
