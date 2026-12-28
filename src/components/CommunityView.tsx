import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { FISH_SPECIES } from '../data/fishSpecies';
import type { Lang, Spot } from '../types';
import {
  deleteCatchPost,
  deleteSpotReview,
  fetchAllSpotRatings,
  fetchCatchPosts,
  fetchSpotReviews,
  fetchUserLikes,
  flushOfflineCatchQueue,
  getLocalSpotRatingStats,
  loadCachedLikes,
  loadCachedPosts,
  loadCachedReviews,
  toggleCatchPostLike,
  upsertSpotReview,
  type CatchPost,
  type SpotRatingStats,
  type SpotReview,
} from '../services/community';
import { MOROCCAN_BAIT_GROUPS } from '../utils/livingSystem';
import QuickCatchModal from './QuickCatchModal';

export type { CatchPost, SpotReview, SpotRatingStats };
export { getLocalSpotRatingStats, saveLocalSpotRating } from '../services/community';

const FISH = FISH_SPECIES;

type CommunityTab = 'catches' | 'reviews';

const REVIEW_TAGS: Array<{ id: string; label: Record<Lang, string> }> = [
  { id: 'easy_access', label: { en: 'Easy access', fr: 'Accès facile', ar: 'وصول سهل' } },
  { id: 'rocky', label: { en: 'Rocky', fr: 'Rocheux', ar: 'صخري' } },
  { id: 'sandy', label: { en: 'Sandy', fr: 'Sable', ar: 'رملي' } },
  { id: 'rising_tide', label: { en: 'Rising tide', fr: 'Marée montante', ar: 'صعود المد' } },
  { id: 'calm_shelter', label: { en: 'Sheltered', fr: 'Abrité', ar: 'محمي' } },
  { id: 'crowded', label: { en: 'Busy', fr: 'Fréquenté', ar: 'مزدحم' } },
];

const COPY: Record<Lang, Record<string, string>> = {
  en: {
    title: 'Catches',
    tabCatches: 'Catches',
    tabReviews: 'Reviews',
    postBtn: 'Post Catch',
    filter: 'Filter',
    clearFilter: 'Clear',
    allSpots: 'All spots',
    allFish: 'All fish',
    emptyTitle: 'No catches shared yet',
    emptySub: 'Be the first to share a catch from Morocco’s coast.',
    angler: 'Angler',
    deleteBtn: 'Delete',
    shareBtn: 'Share',
    copied: 'Link copied!',
    guestLine: 'Sign in to publish your catches & reviews to everyone',
    signIn: 'Sign in',
    postedCloud: 'Catch posted!',
    postedLocal: 'Saved offline · will upload when online.',
    reviewSaved: 'Review published!',
    reviewLocal: 'Saved on this device.',
    reviewHeading: 'Rate a Spot',
    reviewPh: 'Quick note on access, bottom, or best tide (optional)...',
    reviewSubmit: 'Publish Review',
    saving: 'Saving...',
    noReviews: 'No reviews for this spot yet.',
    openOnMap: 'Map',
    localOnly: 'Queued offline',
    loading: 'Loading...',
  },
  fr: {
    title: 'Prises',
    tabCatches: 'Prises',
    tabReviews: 'Avis',
    postBtn: 'Poster',
    filter: 'Filtrer',
    clearFilter: 'Réinitialiser',
    allSpots: 'Tous les spots',
    allFish: 'Tous les poissons',
    emptyTitle: 'Aucune prise partagée',
    emptySub: 'Soyez le premier à partager une prise sur la côte marocaine.',
    angler: 'Pêcheur',
    deleteBtn: 'Supprimer',
    shareBtn: 'Partager',
    copied: 'Lien copié !',
    guestLine: 'Connectez-vous pour publier vos prises et avis pour tous',
    signIn: 'Connexion',
    postedCloud: 'Prise publiée !',
    postedLocal: 'Enregistrée hors-ligne · envoi auto en ligne.',
    reviewSaved: 'Avis publié !',
    reviewLocal: 'Enregistré sur cet appareil.',
    reviewHeading: 'Noter un spot',
    reviewPh: 'Accès, fond ou meilleure marée (optionnel)...',
    reviewSubmit: 'Publier',
    saving: 'Envoi...',
    noReviews: 'Aucun avis pour ce spot.',
    openOnMap: 'Carte',
    localOnly: 'En attente',
    loading: 'Chargement...',
  },
  ar: {
    title: 'صيد المجتمع',
    tabCatches: 'الصيد',
    tabReviews: 'التقييمات',
    postBtn: 'شارك صيدك',
    filter: 'تصفية',
    clearFilter: 'مسح',
    allSpots: 'كل المواقع',
    allFish: 'كل الأسماك',
    emptyTitle: 'لا توجد مشاركات بعد',
    emptySub: 'كن أول من يشارك صيده من الساحل المغربي.',
    angler: 'صياد',
    deleteBtn: 'حذف',
    shareBtn: 'مشاركة',
    copied: 'تم نسخ الرابط!',
    guestLine: 'سجّل الدخول لنشر صيدك وتقييماتك للجميع',
    signIn: 'تسجيل الدخول',
    postedCloud: 'تم نشر الصيد بنجاح!',
    postedLocal: 'حُفظ بدون إنترنت وسيُرفع تلقائياً عند الاتصال.',
    reviewSaved: 'تم نشر التقييم!',
    reviewLocal: 'حُفظ على جهازك.',
    reviewHeading: 'قيّم موقع صيد',
    reviewPh: 'ملاحظة سريعة عن الوصول أو القاع أو المد (اختياري)...',
    reviewSubmit: 'نشر التقييم',
    saving: 'جاري الحفظ...',
    noReviews: 'لا توجد تقييمات لهذا الموقع بعد.',
    openOnMap: 'الخريطة',
    localOnly: 'في الانتظار',
    loading: 'جاري التحميل...',
  },
};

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
  const [activeTab, setActiveTab] = useState<CommunityTab>('catches');
  const [composerOpen, setComposerOpen] = useState<boolean>(false);
  const [composerSpotId, setComposerSpotId] = useState<string | undefined>(undefined);
  const [filtersOpen, setFiltersOpen] = useState<boolean>(false);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  // Feed state
  const [posts, setPosts] = useState<CatchPost[]>(() => loadCachedPosts());
  const [likedIds, setLikedIds] = useState<string[]>(() => loadCachedLikes());
  const [filterSpot, setFilterSpot] = useState<string>('all');
  const [filterSpecies, setFilterSpecies] = useState<string>('all');
  const [loadingCloud, setLoadingCloud] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Reviews state
  const [reviews, setReviews] = useState<SpotReview[]>(() => loadCachedReviews());
  const [ratingMap, setRatingMap] = useState<Record<string, SpotRatingStats>>({});
  const [reviewSpotId, setReviewSpotId] = useState<string>(() => spots[0]?.id ?? '');
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewTags, setReviewTags] = useState<string[]>([]);
  const [reviewText, setReviewText] = useState<string>('');
  const [savingReview, setSavingReview] = useState<boolean>(false);

  useEffect(() => {
    if (!reviewSpotId && spots.length > 0) setReviewSpotId(spots[0].id);
  }, [spots, reviewSpotId]);

  // Support optional URL params (/community?spot=<id>&post=1)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const sp = params.get('spot');
    const post = params.get('post');
    if (sp && spots.some((s) => s.id === sp)) {
      if (post === '1') {
        setComposerSpotId(sp);
        setComposerOpen(true);
      } else {
        setFilterSpot(sp);
      }
    }
  }, [spots]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoadingCloud(true);
    setSyncError(null);
    try {
      await flushOfflineCatchQueue();
      const [postsRes, reviewsRes, ratingsRes, likesList] = await Promise.all([
        fetchCatchPosts(60),
        fetchSpotReviews(100),
        fetchAllSpotRatings(),
        fetchUserLikes(userId),
      ]);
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
    const onOnline = () => { void refreshAll(); };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [refreshAll]);

  const shareCatch = useCallback((post: CatchPost, fishText: string, spotText: string) => {
    const url = `${window.location.origin}/community?spot=${encodeURIComponent(post.spot_id)}`;
    const text = `${fishText} @ ${spotText} — Masyad`;
    if (navigator.share) {
      navigator.share({ title: fishText, text, url }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(`${text}\n${url}`).then(() => showToast(c.copied)).catch(() => {});
    }
  }, [c.copied, showToast]);

  const toggleLike = async (postId: string) => {
    const already = likedIds.includes(postId);
    const delta = already ? -1 : 1;
    setLikedIds((prev) => (already ? prev.filter((x) => x !== postId) : [...prev, postId]));
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, likes_count: Math.max(0, (p.likes_count || 0) + delta) } : p))
    );
    const { error } = await toggleCatchPostLike(postId, already, userId);
    if (error) {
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
    showToast(res.storedInCloud ? c.reviewSaved : c.reviewLocal);
  };

  const handleDeleteReview = async (id: string) => {
    setReviews((prev) => prev.filter((r) => r.id !== id));
    const { error } = await deleteSpotReview(id, userId);
    if (error) setSyncError(error);
  };

  const visiblePosts = useMemo(() => {
    return posts.filter((p) => {
      if (filterSpot !== 'all' && p.spot_id !== filterSpot) return false;
      if (filterSpecies !== 'all' && p.species_id !== filterSpecies) return false;
      return true;
    });
  }, [posts, filterSpot, filterSpecies]);

  const hasActiveFilter = filterSpot !== 'all' || filterSpecies !== 'all';

  const spotReviewStats = useMemo<SpotRatingStats>(() => {
    if (!reviewSpotId) return { avg: 0, count: 0 };
    if (ratingMap[reviewSpotId] && ratingMap[reviewSpotId].count > 0) return ratingMap[reviewSpotId];
    return getLocalSpotRatingStats(reviewSpotId);
  }, [reviewSpotId, ratingMap, reviews]);

  const filteredReviews = useMemo(
    () => (reviewSpotId ? reviews.filter((r) => r.spot_id === reviewSpotId) : reviews),
    [reviews, reviewSpotId]
  );

  return (
    <div className="comm-shell comm-min">
      {/* Minimalist Top Bar */}
      <header className="comm-min-bar">
        <div className="comm-min-left">
          <h1 className="comm-min-title">{c.title}</h1>
          <div className="comm-seg" role="tablist" aria-label={c.title}>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'catches'}
              className={`comm-seg-btn${activeTab === 'catches' ? ' active' : ''}`}
              onClick={() => setActiveTab('catches')}
            >
              {c.tabCatches}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'reviews'}
              className={`comm-seg-btn${activeTab === 'reviews' ? ' active' : ''}`}
              onClick={() => setActiveTab('reviews')}
            >
              {c.tabReviews}
            </button>
          </div>
        </div>

        <div className="comm-min-right">
          {activeTab === 'catches' && (
            <button
              type="button"
              className={`comm-icon-pill${filtersOpen || hasActiveFilter ? ' active' : ''}`}
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
            >
              <span>{c.filter}</span>
              {hasActiveFilter && <span className="comm-dot" />}
            </button>
          )}
          <button
            type="button"
            className="comm-primary-btn comm-post-cta"
            onClick={() => {
              setComposerSpotId(filterSpot !== 'all' ? filterSpot : undefined);
              setComposerOpen(true);
            }}
          >
            + {c.postBtn}
          </button>
        </div>
      </header>

      {toast && <div className="comm-toast" role="status">✓ {toast}</div>}

      {syncError && (
        <div className="comm-error-banner" role="alert">
          <span>{syncError}</span>
          <button type="button" className="comm-del-btn" onClick={() => setSyncError(null)}>
            ✕
          </button>
        </div>
      )}

      {/* ==================== CATCHES FEED (DEFAULT) ==================== */}
      {activeTab === 'catches' && (
        <section className="comm-section">
          {filtersOpen && (
            <div className="comm-filter-bar comm-filter-minimal">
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
              {hasActiveFilter && (
                <button
                  type="button"
                  className="comm-clear-btn"
                  onClick={() => {
                    setFilterSpot('all');
                    setFilterSpecies('all');
                  }}
                >
                  {c.clearFilter}
                </button>
              )}
            </div>
          )}

          {loadingCloud && visiblePosts.length === 0 ? (
            <div className="comm-min-empty">{c.loading}</div>
          ) : visiblePosts.length === 0 ? (
            <div className="comm-min-empty">
              <p className="comm-min-empty-title">{c.emptyTitle}</p>
              <p className="comm-min-empty-sub">{c.emptySub}</p>
              <button
                type="button"
                className="comm-primary-btn"
                onClick={() => {
                  setComposerSpotId(filterSpot !== 'all' ? filterSpot : undefined);
                  setComposerOpen(true);
                }}
              >
                + {c.postBtn}
              </button>
            </div>
          ) : (
            <div className="comm-grid">
              {visiblePosts.map((post) => {
                const fish = FISH.find((f) => f.id === post.species_id);
                const baitObj = post.bait_group ? MOROCCAN_BAIT_GROUPS.find((b) => b.id === post.bait_group) : null;
                const liked = likedIds.includes(post.id);
                const isLocalOnly = post.id.startsWith('local-');
                const spotObj = spots.find((s) => s.id === post.spot_id);
                const displaySpotName = spotLabel(spotObj, lang, post.spot_name);
                return (
                  <article key={post.id} className="comm-card comm-min-card">
                    {post.image_data && (
                      <button
                        type="button"
                        className="comm-img-btn"
                        onClick={() => setLightboxImg(post.image_data || null)}
                        aria-label={fish ? fishLabel(fish, lang) : post.species_id}
                      >
                        <img
                          src={post.image_data}
                          alt={fish ? fishLabel(fish, lang) : post.species_id}
                          className="comm-card-img comm-min-img"
                          loading="lazy"
                        />
                      </button>
                    )}
                    <div className="comm-card-body">
                      <div className="comm-card-top">
                        <strong className="comm-fish-name">
                          {fish ? `${fish.emoji} ${fishLabel(fish, lang)}` : post.species_id}
                        </strong>
                        {post.rating ? <span className="comm-stars">{'★'.repeat(post.rating)}</span> : null}
                      </div>

                      <div className="comm-chip-row">
                        <button
                          type="button"
                          className="comm-spot-pill"
                          onClick={() => onOpenSpot?.(post.spot_id)}
                        >
                          📍 {displaySpotName}
                        </button>
                        {post.weight_kg != null && (
                          <span className="comm-meta-pill">{post.weight_kg} {lang === 'ar' ? 'كلغ' : 'kg'}</span>
                        )}
                        {post.length_cm != null && (
                          <span className="comm-meta-pill">{post.length_cm} {lang === 'ar' ? 'سم' : 'cm'}</span>
                        )}
                        {baitObj && <span className="comm-meta-pill">{baitObj.name[lang]}</span>}
                        {isLocalOnly && <span className="comm-local-pill">{c.localOnly}</span>}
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
                            {liked ? '♥' : '♡'} {post.likes_count || 0}
                          </button>
                          <button
                            type="button"
                            className="comm-like-btn"
                            title={c.shareBtn}
                            aria-label={c.shareBtn}
                            onClick={() =>
                              shareCatch(
                                post,
                                fish ? `${fish.emoji} ${fishLabel(fish, lang)}` : post.species_id,
                                displaySpotName
                              )
                            }
                          >
                            ↗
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

      {/* ==================== SPOT REVIEWS ==================== */}
      {activeTab === 'reviews' && (
        <section className="comm-section comm-two-col">
          <form onSubmit={handleReviewSubmit} className="comm-form-card">
            <h2 className="comm-card-heading">{c.reviewHeading}</h2>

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

            <textarea
              rows={2}
              className="comm-input"
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder={c.reviewPh}
            />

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
                      ? `${spotReviewStats.avg.toFixed(1)} (${spotReviewStats.count})`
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
              <div className="comm-min-empty">{c.noReviews}</div>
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
                    <small className="comm-date">{new Date(rev.updated_at || rev.created_at).toLocaleDateString()}</small>
                  </article>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* Minimalist Quick Catch Composer Modal */}
      <QuickCatchModal
        open={composerOpen}
        spots={spots}
        lang={lang}
        initialSpotId={composerSpotId}
        userId={userId}
        userName={userName}
        onRequireAuth={onRequireAuth}
        onClose={() => setComposerOpen(false)}
        onSaved={(newPost, storedInCloud) => {
          if (newPost) {
            setPosts((prev) => [newPost, ...prev.filter((p) => p.id !== newPost.id)]);
            setActiveTab('catches');
          }
          showToast(storedInCloud ? c.postedCloud : c.postedLocal);
        }}
      />

      {lightboxImg && (
        <div
          className="comm-lightbox"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImg(null)}
        >
          <button
            type="button"
            className="comm-lightbox-close"
            onClick={() => setLightboxImg(null)}
            aria-label="Close"
          >
            ✕
          </button>
          <img src={lightboxImg} alt="" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
}
