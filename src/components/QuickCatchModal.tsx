import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { FISH_SPECIES } from '../data/fishSpecies';
import type { Lang, Spot } from '../types';
import { createCatchPost, rateSpot, type CatchPost } from '../services/community';
import { MOROCCAN_BAIT_GROUPS } from '../utils/livingSystem';
import { saveCatch, type CatchEntry } from '../utils/catchLog';

const GUEST_NAME_KEY = 'masyad_guest_name_v1';

const COPY: Record<Lang, Record<string, string>> = {
  en: {
    title: 'Post a Catch',
    spot: 'Spot',
    change: 'Change',
    fish: 'Fish caught',
    photo: 'Add catch photo',
    photoSub: 'Optional · auto-compressed',
    removePhoto: 'Remove',
    moreDetails: 'More details (optional)',
    hideDetails: 'Hide details',
    yourName: 'Your name',
    yourNamePh: 'Angler',
    weight: 'Weight (kg)',
    length: 'Length (cm)',
    bait: 'Bait used',
    baitNone: 'Not specified',
    rating: 'Rate spot',
    notes: 'Notes',
    notesPh: 'Tide, rig, or quick tip...',
    submit: 'Post Publicly',
    posting: 'Posting...',
    angler: 'Angler',
    imgError: 'Could not read that photo. Try a JPG or PNG image.',
  },
  fr: {
    title: 'Poster une prise',
    spot: 'Spot',
    change: 'Changer',
    fish: 'Poisson attrapé',
    photo: 'Ajouter une photo',
    photoSub: 'Optionnel · compressée auto',
    removePhoto: 'Retirer',
    moreDetails: 'Plus de détails (optionnel)',
    hideDetails: 'Masquer les détails',
    yourName: 'Votre nom',
    yourNamePh: 'Pêcheur',
    weight: 'Poids (kg)',
    length: 'Taille (cm)',
    bait: 'Appât utilisé',
    baitNone: 'Non précisé',
    rating: 'Noter le spot',
    notes: 'Notes',
    notesPh: 'Marée, montage ou conseil...',
    submit: 'Publier',
    posting: 'Publication...',
    angler: 'Pêcheur',
    imgError: 'Impossible de lire cette photo. Essayez un fichier JPG ou PNG.',
  },
  ar: {
    title: 'شارك صيدك',
    spot: 'الموقع',
    change: 'تغيير',
    fish: 'نوع السمك',
    photo: 'أضف صورة الصيد',
    photoSub: 'اختياري · تُضغط تلقائياً',
    removePhoto: 'حذف',
    moreDetails: 'تفاصيل إضافية (اختياري)',
    hideDetails: 'إخفاء التفاصيل',
    yourName: 'اسمك',
    yourNamePh: 'صياد',
    weight: 'الوزن (كلغ)',
    length: 'الطول (سم)',
    bait: 'الطعم المستعمل',
    baitNone: 'غير محدد',
    rating: 'تقييم الموقع',
    notes: 'ملاحظات',
    notesPh: 'المد، العدة، أو نصيحة سريعة...',
    submit: 'نشر للجميع',
    posting: 'جاري النشر...',
    angler: 'صياد',
    imgError: 'تعذرت قراءة الصورة. جرّب صورة JPG أو PNG.',
  },
};

async function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 840;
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
      resolve(canvas.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Image decode failed'));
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

function loadGuestName(): string {
  try {
    return localStorage.getItem(GUEST_NAME_KEY) || '';
  } catch {
    return '';
  }
}

export default function QuickCatchModal({
  open,
  spots,
  lang,
  initialSpotId,
  suggestedSpeciesIds,
  userId,
  userName,
  onClose,
  onSaved,
}: {
  open: boolean;
  spots: Spot[];
  lang: Lang;
  initialSpotId?: string;
  suggestedSpeciesIds?: string[];
  userId?: string | null;
  userName?: string | null;
  onRequireAuth?: () => void;
  onClose: () => void;
  onSaved?: (post: CatchPost | null, storedInCloud: boolean) => void;
}) {
  const c = COPY[lang] ?? COPY.en;
  const [spotId, setSpotId] = useState<string>(() => initialSpotId || spots[0]?.id || '');
  const [editingSpot, setEditingSpot] = useState<boolean>(!initialSpotId);
  const [speciesId, setSpeciesId] = useState<string>(
    () => suggestedSpeciesIds?.[0] || FISH_SPECIES[0]?.id || 'SP-01'
  );
  const [fishQuery, setFishQuery] = useState<string>('');
  const [imageData, setImageData] = useState<string | null>(null);
  const [showMore, setShowMore] = useState<boolean>(false);
  const [guestName, setGuestName] = useState<string>(() => loadGuestName());
  const [baitGroup, setBaitGroup] = useState<string>('');
  const [weight, setWeight] = useState<string>('');
  const [length, setLength] = useState<string>('');
  const [rating, setRating] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialSpotId) {
      setSpotId(initialSpotId);
      setEditingSpot(false);
    } else if (!spotId && spots.length > 0) {
      setSpotId(spots[0].id);
      setEditingSpot(true);
    }
    if (suggestedSpeciesIds && suggestedSpeciesIds.length > 0) {
      setSpeciesId(suggestedSpeciesIds[0]);
    }
    setFishQuery('');
    setErrorMsg(null);
  }, [open, initialSpotId, suggestedSpeciesIds, spots]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filteredFish = useMemo(() => {
    const q = fishQuery.trim().toLowerCase();
    if (!q) return FISH_SPECIES;
    return FISH_SPECIES.filter((f) => {
      const hay = [f.nameEn, f.nameFr, f.nameAr, (f as any).nameDarija, f.scientific]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [fishQuery]);

  const quickFish = useMemo(() => {
    if (fishQuery.trim()) return filteredFish.slice(0, 6);
    const ids = (suggestedSpeciesIds && suggestedSpeciesIds.length > 0)
      ? suggestedSpeciesIds
      : ['SP-01', 'SP-02', 'SP-03', 'SP-04', 'SP-05'];
    const found = ids
      .map((id) => FISH_SPECIES.find((f) => f.id === id))
      .filter((f): f is (typeof FISH_SPECIES)[number] => Boolean(f));
    return found.length > 0 ? found.slice(0, 5) : FISH_SPECIES.slice(0, 5);
  }, [suggestedSpeciesIds, fishQuery, filteredFish]);

  if (!open) return null;

  const selectedSpot = spots.find((s) => s.id === spotId);
  const selectedSpotName = spotLabel(selectedSpot, lang, spotId);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressImage(file);
      setImageData(compressed);
    } catch {
      setErrorMsg(c.imgError);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!spotId || !speciesId) return;
    setSubmitting(true);
    setErrorMsg(null);

    const trimmedGuest = guestName.trim();
    if (!userId && trimmedGuest) {
      try { localStorage.setItem(GUEST_NAME_KEY, trimmedGuest); } catch { /* ignore */ }
    }
    const authorDisplay = userName || trimmedGuest || c.angler;

    const now = new Date();
    const wNum = weight ? Number(weight) : null;
    const lNum = length ? Number(length) : null;
    const cleanW = wNum != null && Number.isFinite(wNum) && wNum > 0 ? wNum : null;
    const cleanL = lNum != null && Number.isFinite(lNum) && lNum > 0 ? lNum : null;
    const baitObj = baitGroup ? MOROCCAN_BAIT_GROUPS.find((b) => b.id === baitGroup) : null;
    const cleanRating = rating >= 1 && rating <= 5 ? rating : null;

    // 1. Save to personal catch logbook
    const entry: CatchEntry = {
      id: `c-${Date.now()}`,
      spotId,
      spotName: selectedSpotName,
      date: now.toISOString().slice(0, 10),
      time: now.toTimeString().slice(0, 5),
      speciesId,
      count: 1,
      weightKg: cleanW,
      lengthCm: cleanL,
      bait: baitObj ? baitObj.name.en : null,
      predictedScore: 0,
      result: cleanRating ? (cleanRating >= 4 ? 'good' : cleanRating >= 3 ? 'fair' : 'poor') : 'good',
      notes: notes.trim(),
    };
    await saveCatch(entry);

    // 2. Save optional spot rating publicly
    if (cleanRating) {
      await rateSpot(spotId, cleanRating, userId);
    }

    // 3. Publish publicly to Supabase catch_posts so everyone sees it
    const postRes = await createCatchPost({
      spot_id: spotId,
      spot_name: selectedSpotName,
      species_id: speciesId,
      bait_group: baitGroup || null,
      weight_kg: cleanW,
      length_cm: cleanL,
      image_data: imageData,
      notes: notes.trim() || null,
      rating: cleanRating,
      user_id: userId ?? null,
      author_name: authorDisplay,
    });

    if (postRes.error) {
      setErrorMsg(postRes.error);
      setSubmitting(false);
      return;
    }

    // Reset transient fields
    setImageData(null);
    setWeight('');
    setLength('');
    setBaitGroup('');
    setRating(0);
    setNotes('');
    setShowMore(false);
    setSubmitting(false);
    onSaved?.(postRes.post, postRes.storedInCloud);
    onClose();
  };

  return (
    <div
      className="qc-backdrop"
      role="presentation"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        className="qc-modal"
        role="dialog"
        aria-modal="true"
        aria-label={c.title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="qc-head">
          <h2>{c.title}</h2>
          <button type="button" className="qc-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="qc-form">
          {errorMsg && (
            <div className="qc-error" role="alert">
              {errorMsg}
            </div>
          )}

          {/* 1. Spot (auto-filled pill when opened from a spot popup) */}
          <div className="qc-field">
            <span className="qc-label">{c.spot}</span>
            {!editingSpot && selectedSpot ? (
              <div className="qc-spot-locked">
                <span className="qc-spot-name">📍 {selectedSpotName}</span>
                <button
                  type="button"
                  className="qc-link-btn"
                  onClick={() => setEditingSpot(true)}
                >
                  {c.change}
                </button>
              </div>
            ) : (
              <select
                className="qc-input"
                value={spotId}
                onChange={(e) => setSpotId(e.target.value)}
                required
              >
                {spots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {spotLabel(s, lang, s.id)}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* 2. Fish Type (instant search + 1-tap chips + full list) */}
          <div className="qc-field">
            <span className="qc-label">{c.fish}</span>
            <input
              type="search"
              className="qc-input qc-search"
              placeholder={lang === 'ar' ? 'ابحث بالدارجة أو العربية (درعي، شرغو...)' : lang === 'fr' ? 'Rechercher (loup, sar, dorade...)' : 'Search fish (bass, sargus, derai...)'}
              value={fishQuery}
              onChange={(e) => {
                setFishQuery(e.target.value);
                const q = e.target.value.trim().toLowerCase();
                if (q) {
                  const first = FISH_SPECIES.find((f) =>
                    [f.nameEn, f.nameFr, f.nameAr, (f as any).nameDarija, f.scientific]
                      .filter(Boolean)
                      .join(' ')
                      .toLowerCase()
                      .includes(q)
                  );
                  if (first) setSpeciesId(first.id);
                }
              }}
            />
            <div className="qc-chips">
              {quickFish.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`qc-chip${speciesId === f.id ? ' active' : ''}`}
                  onClick={() => setSpeciesId(f.id)}
                >
                  {f.emoji} {fishLabel(f, lang)}
                </button>
              ))}
            </div>
            <select
              className="qc-input"
              value={speciesId}
              onChange={(e) => setSpeciesId(e.target.value)}
              required
            >
              {(filteredFish.length > 0 ? filteredFish : FISH_SPECIES).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.emoji} {fishLabel(f, lang)}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Photo (minimalist tap area) */}
          <div className="qc-field">
            {imageData ? (
              <div className="qc-photo-preview">
                <img src={imageData} alt="Catch" />
                <button
                  type="button"
                  className="qc-photo-remove"
                  onClick={() => setImageData(null)}
                >
                  {c.removePhoto}
                </button>
              </div>
            ) : (
              <label className="qc-photo-drop">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFile}
                  className="qc-file-hidden"
                />
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
                <span>{c.photo}</span>
                <small>{c.photoSub}</small>
              </label>
            )}
          </div>

          {/* 4. Optional details disclosure */}
          <button
            type="button"
            className="qc-more-toggle"
            aria-expanded={showMore}
            onClick={() => setShowMore((v) => !v)}
          >
            <span>{showMore ? `− ${c.hideDetails}` : `+ ${c.moreDetails}`}</span>
          </button>

          {showMore && (
            <div className="qc-optional-box">
              {!userId && (
                <label className="qc-field">
                  <span className="qc-label">{c.yourName}</span>
                  <input
                    type="text"
                    maxLength={40}
                    className="qc-input"
                    placeholder={c.yourNamePh}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                  />
                </label>
              )}

              <div className="qc-row-2">
                <label className="qc-field">
                  <span className="qc-label">{c.weight}</span>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    className="qc-input"
                    placeholder="1.2"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                  />
                </label>
                <label className="qc-field">
                  <span className="qc-label">{c.length}</span>
                  <input
                    type="number"
                    min={0}
                    className="qc-input"
                    placeholder="30"
                    value={length}
                    onChange={(e) => setLength(e.target.value)}
                  />
                </label>
              </div>

              <label className="qc-field">
                <span className="qc-label">{c.bait}</span>
                <select
                  className="qc-input"
                  value={baitGroup}
                  onChange={(e) => setBaitGroup(e.target.value)}
                >
                  <option value="">{c.baitNone}</option>
                  {MOROCCAN_BAIT_GROUPS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name[lang]}
                    </option>
                  ))}
                </select>
              </label>

              <div className="qc-field">
                <span className="qc-label">{c.rating}</span>
                <div className="qc-stars">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`qc-star${s <= rating ? ' active' : ''}`}
                      onClick={() => setRating(rating === s ? 0 : s)}
                      aria-label={`${s} stars`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <label className="qc-field">
                <span className="qc-label">{c.notes}</span>
                <textarea
                  rows={2}
                  className="qc-input"
                  placeholder={c.notesPh}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>
            </div>
          )}

          <button type="submit" disabled={submitting} className="qc-submit">
            {submitting ? c.posting : c.submit}
          </button>
        </form>
      </div>
    </div>
  );
}
