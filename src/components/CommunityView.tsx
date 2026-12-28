import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { FISH_SPECIES } from '../data/fishSpecies';
import type { Lang, Spot } from '../types';
import { hasSupabase } from '../services/supabase';
import {
  createCatchPost,
  deleteCatchPost,
  deleteSpotReview,
  fetchAllSpotRatings,
  fetchCatchPosts,
  fetchSpotReviews,
  fetchUserLikes,
  getLocalSpotRatingStats,
  loadCachedLikes,
  loadCachedPosts,
  loadCachedReviews,
  rateSpot,
  toggleCatchPostLike,
  upsertSpotReview,
  type CatchPost,
  type SpotRatingStats,
  type SpotReview,
} from '../services/community';
import { MOROCCAN_BAIT_GROUPS } from '../utils/livingSystem';
import { deleteCatch, loadCatches, saveCatch, type CatchEntry } from '../utils/catchLog';

export type { CatchPost, SpotReview, SpotRatingStats };
export { getLocalSpotRatingStats, saveLocalSpotRating } from '../services/community';

const FISH = FISH_SPECIES;

type CommunityTab = 'feed' | 'reviews' | 'log';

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
    savedCloud: 'Saved & synced to the cloud!',
    savedLocal: 'Saved on this device. Sign in to publish publicly & sync across devices.',
    reviewSavedCloud: 'Review saved & published to the community!',
    reviewSavedLocal: 'Review saved on this device. Sign in to publish publicly.',
    allSpots: 'All Spots',
    allFish: 'All Species',
    emptyFeed: 'No community catches yet. Switch to "Log Catch" to share the first one!',
    angler: 'Angler',
    deleteBtn: 'Delete',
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
    cloudSyncActive: 'Cloud sync active',
    guestBannerTitle: 'Sign in to store & publish your catches, reviews, and ratings in the cloud',
    guestBannerSub: 'As a guest, entries are saved only on this device. Sign in to share with Moroccan anglers everywhere.',
    signInBtn: 'Sign in',
    syncErrorPrefix: 'Could not sync to cloud:',
    localOnlyBadge: 'This device only',
    refreshBtn: 'Refresh',
    loadingFeed: 'Loading community data...',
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
    savedCloud: 'Prise enregistrée et synchronisée dans le cloud !',
    savedLocal: 'Enregistrée sur cet appareil. Connectez-vous pour publier et synchroniser.',
    reviewSavedCloud: 'Avis enregistré et publié dans la communauté !',
    reviewSavedLocal: 'Avis enregistré sur cet appareil. Connectez-vous pour le publier.',
    allSpots: 'Tous les spots',
    allFish: 'Toutes espèces',
    emptyFeed: 'Aucune prise partagée pour le moment. Utilisez "Noter une prise" pour commencer !',
    angler: 'Pêcheur',
    deleteBtn: 'Supprimer',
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
    cloudSyncActive: 'Synchronisation cloud active',
    guestBannerTitle: 'Connectez-vous pour sauvegarder et publier vos prises, avis et notes',
    guestBannerSub: 'En invité, vos entrées restent uniquement sur cet appareil. Connectez-vous pour partager avec la communauté.',
    signInBtn: 'Se connecter',
    syncErrorPrefix: 'Erreur de synchronisation cloud :',
    localOnlyBadge: 'Appareil uniquement',
    refreshBtn: 'Actualiser',
    loadingFeed: 'Chargement de la communauté...',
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
    savedCloud: 'تم الحفظ والمزامنة في السحابة بنجاح!',
    savedLocal: 'تم الحفظ على هذا الجهاز فقط. سجّل الدخول للنشر والمزامنة بين الأجهزة.',
    reviewSavedCloud: 'تم حفظ ونشر تقييمك في المجتمع!',
    reviewSavedLocal: 'تم حفظ التقييم على هذا الجهاز. سجّل الدخول لنشره للجميع.',
    allSpots: 'كل المواقع',
    allFish: 'كل الأسماك',
    emptyFeed: 'لا توجد مشاركات بعد. انتقل إلى "تسجيل صيد" لتكون أول من يشارك!',
    angler: 'صياد',
    deleteBtn: 'حذف',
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
    cloudSyncActive: 'المزامنة السحابية مفعّلة',
    guestBannerTitle: 'سجّل الدخول لحفظ ونشر صيدك وتقييماتك في السحابة',
    guestBannerSub: 'كزائر تُحفظ البيانات على هذا الجهاز فقط. سجّل الدخول لمشاركتها مع الصيادين وحفظها دائماً.',
    signInBtn: 'تسجيل الدخول',
    syncErrorPrefix: 'تعذّر الحفظ في السحابة:',
    localOnlyBadge: 'على هذا الجهاز فقط',
    refreshBtn: 'تحديث',
    loadingFeed: 'جاري تحميل بيانات المجتمع...',
  },
};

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
  onRequireAuth,
}: {
  spots: Spot[];
  lang: Lang;
  userId?: string | null;
  userName?: string | null;
  onOpenSpot?: (spotId: string) => void;
  onRequireAuth?: () => void;
}) {
  const c = COPY[lang] ?? COPY.en;
  const [activeTab, setActiveTab] = useState<CommunityTab>('feed');

  // Community feed state (hydrated from cache immediately, refreshed from Supabase)
  const [posts, setPosts] = useState<CatchPost[]>(() => loadCachedPosts());
  const [likedIds, setLikedIds] = useState<string[]>(() => loadCachedLikes());
  const [filterSpot, setFilterSpot] = useState<string>('all');
  const [filterSpecies, setFilterSpecies] = useState<string>('all');
  const [loadingCloud, setLoadingCloud] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Reviews + Live Ratings state
  const [reviews, setReviews] = useState<SpotReview[]>(() => loadCachedReviews());
  const [ratingMap, setRatingMap] = useState<Record<string, SpotRatingStats>>({});
  const [reviewSpotId, setReviewSpotId] = useState<string>(() => spots[0]?.id ?? '');
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewTags, setReviewTags] = useState<string[]>([]);
  const [reviewText, setReviewText] = useState<string>('');
  const [savingReview, setSavingReview] = useState<boolean>(false);
  const [reviewToast, setReviewToast] = useState<string | null>(null);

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
  const [savedToast, setSavedToast] = useState<string | null>(null);

  useEffect(() => {
    if (!logSpotId && spots.length > 0) setLogSpotId(spots[0].id);
    if (!reviewSpotId && spots.length > 0) setReviewSpotId(spots[0].id);
  }, [spots, logSpotId, reviewSpotId]);

  const refreshAll = useCallback(async () => {
    setLoadingCloud(true);
    setSyncError(null);
    try {
      const [catchesList, postsRes, reviewsRes, ratingsRes, likesList] = await Promise.all([
        loadCatches(),
        fetchCatchPosts(60),
        fetchSpotReviews(100),
        fetchAllSpotRatings(),
        fetchUserLikes(userId),
      ]);
      setPersonalLog(catchesList);
      setPosts(postsRes.posts);
      setReviews(reviewsRes.reviews);
      setRatingMap(ratingsRes.stats);
      setLikedIds(likesList);
      const firstErr = postsRes.error || reviewsRes.error || ratingsRes.error;
      if (firstErr) setSyncError(firstErr);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setLoadingCloud(false);
    }
  }, [userId]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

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
    setSyncError(null);

    const spotObj = spots.find((s) => s.id === logSpotId);
    const sName = spotLabel(spotObj, lang, logSpotId);
    const now = new Date();
    const wNum = logWeight ? Number(logWeight) : null;
    const lNum = logLength ? Number(logLength) : null;
    const cleanW = wNum != null && Number.isFinite(wNum) ? wNum : null;
    const cleanL = lNum != null && Number.isFinite(lNum) ? lNum : null;
    const baitObj = MOROCCAN_BAIT_GROUPS.find((b) => b.id === logBaitGroup);

    // 1. Save to personal catch logbook (Supabase public.catches + localStorage)
    const entry: CatchEntry = {
      id: `c-${Date.now()}`,
      spotId: logSpotId,
      spotName: sName,
      date: now.toISOString().slice(0, 10),
      time: now.toTimeString().slice(0, 5),
      speciesId: logSpeciesId,
      count: Math.max(1, logCount),
      weightKg: cleanW,
      lengthCm: cleanL,
      bait: baitObj ? baitObj.name.en : logBaitGroup,
      predictedScore: 0,
      result: logRating >= 4 ? 'good' : logRating >= 3 ? 'fair' : 'poor',
      notes: logNotes.trim(),
    };
    const nextLog = await saveCatch(entry);
    setPersonalLog(nextLog.list);

    let cloudError: string | null = nextLog.error;
    let storedInCloud = !!(hasSupabase && userId && !nextLog.error);

    // 2. Save spot rating (Supabase public.spot_ratings + localStorage)
    if (logRating >= 1 && logRating <= 5) {
      const rateRes = await rateSpot(logSpotId, logRating, userId);
      setRatingMap((prev) => ({ ...prev, [logSpotId]: rateRes.stats }));
      if (rateRes.error) cloudError = cloudError || rateRes.error;
    }

    // 3. Optionally publish publicly to Community Feed (Supabase public.catch_posts)
    if (sharePublic) {
      const postRes = await createCatchPost({
        spot_id: logSpotId,
        spot_name: sName,
        species_id: logSpeciesId,
        bait_group: logBaitGroup,
        weight_kg: cleanW,
        length_cm: cleanL,
        image_data: logImage,
        notes: logNotes.trim() || null,
        rating: logRating,
        user_id: userId ?? null,
        author_name: userName || c.angler,
      });
      setPosts((prev) => [postRes.post, ...prev.filter((p) => p.id !== postRes.post.id)]);
      if (postRes.error) cloudError = cloudError || postRes.error;
      storedInCloud = storedInCloud && postRes.storedInCloud;
    }

    if (cloudError) setSyncError(cloudError);

    setLogNotes('');
    setLogWeight('');
    setLogLength('');
    setLogCount(1);
    setLogImage(null);
    setSaving(false);
    setSavedToast(storedInCloud ? c.savedCloud : c.savedLocal);
    window.setTimeout(() => setSavedToast(null), 4000);
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewSpotId) return;
    setSavingReview(true);
    setSyncError(null);

    const spotObj = spots.find((s) => s.id === reviewSpotId);
    const sName = spotLabel(spotObj, lang, reviewSpotId);

    const res = await upsertSpotReview({
      spot_id: reviewSpotId,
      spot_name: sName,
      rating: reviewRating,
      tags: reviewTags,
      comment: reviewText,
      user_id: userId ?? null,
      author_name: userName || c.angler,
    });

    setReviews((prev) => [
      res.review,
      ...prev.filter(
        (r) => !(r.id === res.review.id || (userId && r.spot_id === res.review.spot_id && r.user_id === userId))
      ),
    ]);

    const ratingsFresh = await fetchAllSpotRatings();
    setRatingMap(ratingsFresh.stats);

    if (res.error) setSyncError(res.error);
    setReviewText('');
    setReviewTags([]);
    setSavingReview(false);
    setReviewToast(res.storedInCloud ? c.reviewSavedCloud : c.reviewSavedLocal);
    window.setTimeout(() => setReviewToast(null), 4000);
  };

  const handleDeleteReview = async (id: string) => {
    setReviews((prev) => prev.filter((r) => r.id !== id));
    const { error } = await deleteSpotReview(id, userId);
    if (error) setSyncError(error);
  };

  const toggleLike = async (postId: string) => {
    const already = likedIds.includes(postId);
    const delta = already ? -1 : 1;

    // Optimistic UI update
    setLikedIds((prev) => (already ? prev.filter((x) => x !== postId) : [...prev, postId]));
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, likes_count: Math.max(0, (p.likes_count || 0) + delta) } : p))
    );

    const { error } = await toggleCatchPostLike(postId, already, userId);
    if (error) {
      // Revert on failure
      setLikedIds((prev) => (already ? [...prev, postId] : prev.filter((x) => x !== postId)));
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, likes_count: Math.max(0, (p.likes_count || 0) - delta) } : p))
      );
      setSyncError(error);
    }
  };

  const handleDeletePost = async (id: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
    const { error } = await deleteCatchPost(id, userId);
    if (error) setSyncError(error);
  };

  const handleDeletePersonalCatch = async (id: string) => {
    const next = await deleteCatch(id);
    setPersonalLog(next.list);
    if (next.error) setSyncError(next.error);
  };

  const visiblePosts = useMemo(() => {
    return posts.filter((p) => {
      if (filterSpot !== 'all' && p.spot_id !== filterSpot) return false;
      if (filterSpecies !== 'all' && p.species_id !== filterSpecies) return false;
      return true;
    });
  }, [posts, filterSpot, filterSpecies]);

  const spotReviewStats = useMemo<SpotRatingStats>(() => {
    if (!reviewSpotId) return { avg: 0, count: 0 };
    if (ratingMap[reviewSpotId] && ratingMap[reviewSpotId].count > 0) {
      return ratingMap[reviewSpotId];
    }
    return getLocalSpotRatingStats(reviewSpotId);
  }, [reviewSpotId, ratingMap, reviews]);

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
          <div className="comm-title-row">
            <h1 className="comm-title">{c.title}</h1>
            {hasSupabase && userId && (
              <span className="comm-cloud-pill">● {c.cloudSyncActive}</span>
            )}
          </div>
          <p className="comm-sub">{c.subtitle}</p>
        </div>
        <div className="comm-header-actions">
          <button
            type="button"
            className="comm-ghost-btn"
            onClick={() => void refreshAll()}
            disabled={loadingCloud}
          >
            {loadingCloud ? '…' : `↻ ${c.refreshBtn}`}
          </button>
          <button
            type="button"
            className="comm-primary-btn"
            onClick={() => setActiveTab('log')}
          >
            + {c.tabLog}
          </button>
        </div>
      </header>

      {/* Guest Cloud-Sync Callout */}
      {hasSupabase && !userId && (
        <div className="comm-auth-banner" role="region" aria-label={c.signInBtn}>
          <div>
            <strong>☁ {c.guestBannerTitle}</strong>
            <p>{c.guestBannerSub}</p>
          </div>
          {onRequireAuth && (
            <button type="button" className="comm-primary-btn" onClick={onRequireAuth}>
              {c.signInBtn}
            </button>
          )}
        </div>
      )}

      {/* Explicit Cloud Sync Error Alert */}
      {syncError && (
        <div className="comm-error-banner" role="alert">
          <span>⚠ {c.syncErrorPrefix} {syncError}</span>
          <button type="button" className="comm-del-btn" onClick={() => setSyncError(null)}>
            ✕
          </button>
        </div>
      )}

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

          {loadingCloud && visiblePosts.length === 0 ? (
            <div className="comm-empty">{c.loadingFeed}</div>
          ) : visiblePosts.length === 0 ? (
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
                const isLocalOnly = post.id.startsWith('local-');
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
                        {post.weight_kg != null && (
                          <span className="comm-meta-pill">⚖ {post.weight_kg} {lang === 'ar' ? 'كلغ' : 'kg'}</span>
                        )}
                        {post.length_cm != null && (
                          <span className="comm-meta-pill">📏 {post.length_cm} {lang === 'ar' ? 'سم' : 'cm'}</span>
                        )}
                        {isLocalOnly && <span className="comm-local-pill">{c.localOnlyBadge}</span>}
                      </div>

                      {post.notes && <p className="comm-notes">{post.notes}</p>}

                      <div className="comm-card-foot">
                        <span>{post.author_name || c.angler} · {new Date(post.created_at).toLocaleDateString()}</span>
                        <div className="comm-foot-actions">
                          <button
                            type="button"
                            className={`comm-like-btn${liked ? ' active' : ''}`}
                            onClick={() => void toggleLike(post.id)}
                          >
                            👍 {post.likes_count || 0}
                          </button>
                          {(isLocalOnly || (userId && post.user_id === userId)) && (
                            <button
                              type="button"
                              className="comm-del-btn"
                              onClick={() => void handleDeletePost(post.id)}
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

            {reviewToast && <div className="comm-toast">✓ {reviewToast}</div>}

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

            <button type="submit" disabled={savingReview} className="comm-primary-btn">
              {savingReview ? c.saving : c.reviewSubmit}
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
              filteredReviews.map((rev) => {
                const isLocalOnly = rev.id.startsWith('rev-');
                const canDelete = isLocalOnly || (userId && rev.user_id === userId);
                return (
                  <article key={rev.id} className="comm-review-item">
                    <div className="comm-card-top">
                      <strong>{rev.author_name}</strong>
                      <div className="comm-foot-actions">
                        <span className="comm-stars">{'★'.repeat(rev.rating)}</span>
                        {canDelete && (
                          <button
                            type="button"
                            className="comm-del-btn"
                            onClick={() => void handleDeleteReview(rev.id)}
                          >
                            {c.deleteBtn}
                          </button>
                        )}
                      </div>
                    </div>
                    {(rev.tags.length > 0 || isLocalOnly) && (
                      <div className="comm-chip-row">
                        {rev.tags.map((tid) => {
                          const found = REVIEW_TAGS.find((t) => t.id === tid);
                          return (
                            <span key={tid} className="comm-meta-pill">
                              {found ? found.label[lang] : tid}
                            </span>
                          );
                        })}
                        {isLocalOnly && <span className="comm-local-pill">{c.localOnlyBadge}</span>}
                      </div>
                    )}
                    {rev.comment && <p className="comm-notes">{rev.comment}</p>}
                    <small className="comm-date">{new Date(rev.updated_at || rev.created_at).toLocaleDateString()}</small>
                  </article>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* ==================== TAB 3: LOG CATCH + PERSONAL LOGBOOK ==================== */}
      {activeTab === 'log' && (
        <section className="comm-section comm-two-col">
          <form onSubmit={handleLogSubmit} className="comm-form-card">
            <h2 className="comm-card-heading">🎣 {c.tabLog}</h2>

            {savedToast && <div className="comm-toast">✓ {savedToast}</div>}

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
                        onClick={() => void handleDeletePersonalCatch(item.id)}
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
                      {item.weightKg != null && (
                        <span className="comm-meta-pill">⚖ {item.weightKg} {lang === 'ar' ? 'كلغ' : 'kg'}</span>
                      )}
                      {item.lengthCm != null && (
                        <span className="comm-meta-pill">📏 {item.lengthCm} {lang === 'ar' ? 'سم' : 'cm'}</span>
                      )}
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
