import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { FishSpecies, Lang, ScoredSpot, Spot, SpotForecast } from '../types';
import { saveCatch, deleteCatch, loadCatches } from '../utils/catchLog';
import type { CatchEntry } from '../utils/catchLog';
import { fishAlt, fishById, fishName, fmtDateTime, fmtTime, loc, locList, localeOf, spotShort } from '../i18n.js';
import { compass, calculateSpotScore, formatSpeciesReason } from '../utils/spotScorer.js';
import { getConditionsAt, applyImportedTide } from '../utils/conditions';
import { moonPhase } from '../utils/astro.js';
import { supabase } from '../services/supabase';
import {
  fetchSpotCatches,
  fetchSpotRatingStats,
  getLocalSpotRatingStats,
  rateSpot,
  spotTotals,
  type CatchPost,
  type CommunityMap,
} from '../services/community';
import Sparkline from './Sparkline';
import WhyScore from './WhyScore';
import WeatherScene from './WeatherScene';
import FishRankShowcase from './FishRankShowcase';
import LivingEcosystemCard from './LivingEcosystemCard';
import QuickCatchModal from './QuickCatchModal';
import { CheckIcon, CloseIcon, PinIcon, TrashIcon } from './Icons';

const MareesPecheView = lazy(() => import('./MareesPecheView'));

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  lang: Lang;
  t: TFunc;
  fishList: FishSpecies[];
  community?: CommunityMap | null;
  spot: Spot;
  allSpots?: Spot[];
  rankedSpots?: ScoredSpot[];
  onSelectSpot?: (spot: Spot) => void;
  expanded?: boolean;
  onToggleExpand?: () => void;
  forecast: SpotForecast | null;
  entry: ScoredSpot | null;
  offset: number;
  pendingPin: boolean;
  pinError: string | null;
  onRetryPin: () => void;
  onClose: () => void;
  onOffset: (offset: number) => void;
  customName: string;
  onCustomName: (name: string) => void;
  customNotes: string;
  onCustomNotes: (notes: string) => void;
  onSavePin: () => void;
  onDeletePin: () => void;
  isSavedPin: boolean;
  customDirty: boolean;
  onOpenSpecies?: (id: string) => void;
  onOpenTides?: () => void;
  userId?: string | null;
  userName?: string | null;
  onRequireAuth?: () => void;
  onOpenCommunity?: (spotId?: string) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (spotId: string) => void;
};

type TabId = 'fish' | 'tides' | 'conditions' | 'rig';

function coordText(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${ns}, ${Math.abs(lon).toFixed(4)}° ${ew}`;
}

function timeAgo(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return '';
  const mins = Math.max(0, Math.round((Date.now() - then) / 60000));
  if (mins < 1) return lang === 'ar' ? 'الآن' : lang === 'fr' ? "à l'instant" : 'just now';
  if (mins < 60) return lang === 'ar' ? `قبل ${mins} د` : lang === 'fr' ? `il y a ${mins} min` : `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return lang === 'ar' ? `قبل ${hrs} س` : lang === 'fr' ? `il y a ${hrs} h` : `${hrs} h ago`;
  const days = Math.round(hrs / 24);
  return lang === 'ar' ? `قبل ${days} يوم` : lang === 'fr' ? `il y a ${days} j` : `${days} d ago`;
}

/** All popup copy in one place so every new label has EN / FR / AR. */
const D = {
  en: {
    go: 'Prime bite', caution: 'Fair bite', nogo: 'Slow bite', hazard: 'Storm alert',
    goText: 'Strong fish probability and compatible weather right now.',
    cautionText: 'Moderate fish activity — worth a session with the right bait.',
    nogoText: 'Quieter bite window — fish are still around, try matching local bait.',
    hazardText: 'Critical storm alert: extreme swell or storm-force gusts.',
    weatherNotIdeal: 'Weather is not ideal for fishing (choppy or breezy) — still fishable from sheltered angles.',
    tabs: { fish: 'Fish', tides: 'Tides & Solunar', conditions: 'Sea & sky', rig: 'Rig & Spot' } as Record<TabId, string>,
    live: 'Live hour',
    inH: '+{h} h',
    bestWindow: 'Best window',
    noWindow: 'Storm conditions over the next 24 h',
    windowAvg: '{score}/100',
    tapBar: 'Tap a bar to move the hour',
    fishTitle: 'Fish in this area',
    fishSub: 'Match for this spot, hour and tide',
    topPick: 'Top pick now',
    rigTitle: 'Your rig for this hour',
    rigSub: 'Tackle that suits the top species and this spot',
    gearTitle: 'Gear checklist',
    gearSub: 'Tick what you packed',
    gearDone: '{n}/{total} ready',
    prepTitle: 'Before you go',
    strong: 'Strong match', good: 'Good match', possible: 'Possible', weak: 'Low chance',
    modelled: 'Model estimate',
    observed: '{n} caught here',
    bait: 'Baits', rig: 'Rig', habitat: 'Habitat', depth: 'Depth',
    moreFish: 'Also possible',
    moreInfo: 'Open guide →',
    evidenceNote: 'Match score blends the habitat model with anonymous catch logs from this spot.',
    seaSky: 'Sea and sky now',
    wind: 'Wind', swell: 'Swell', waves: 'Waves', tide: 'Tide', sea: 'Sea', pressure: 'Pressure',
    gust: 'gusts', air: 'Air', cloud: 'Cloud', period: 'period',
    windFrom: 'blowing from',
    tide24: 'Tide height, next 24 h',
    safetyTitle: 'Weather review',
    limits: 'Comfort range here',
    swellNow: 'Swell', periodNow: 'Period', accessRisk: 'Shore access', bottom: 'Bottom',
    risk: { LOW: 'Easy', MODERATE: 'Moderate', HIGH_SURGE_RISK: 'Exposed' } as Record<string, string>,
    seaFloor: { SAND: 'Sand', FLAT_ROCK: 'Flat rock', REEF: 'Reef', BREAKWATER: 'Breakwater', ESTUARY_MOUTH: 'Estuary mouth', MIXED: 'Mixed' } as Record<string, string>,
    localRules: 'Local rules',
    bestTimes: 'Best time', bestTides: 'Best tide', moon: 'Moon',
    springTide: 'Spring tide', illumination: 'illumination',
    logTitle: 'My catches here',
    logSub: 'Private, linked to your account',
    addCatch: '+ Log a catch', cancel: 'Cancel', save: 'Save',
    species: 'Species', count: 'Count', notes: 'Notes', result: 'Result',
    resultGood: 'Good', resultFair: 'Fair', resultPoor: 'Poor',
    noCatches: 'No catches logged here yet.',
    community: '{reports} community catches',
    communityLast: ' · last {when}',
    myStats: '{n} catches · {species} species · avg predicted {avg}/100',
    saveError: 'Save error: ',
    howTitle: 'How this rating works',
    howBody: 'Spots are ranked by fish probability and weather compatibility (tide, light, water temp, swell, and wind). Only critical storms trigger a storm alert; bumpy weather simply shows a small note.',
    sources: 'Data: Open-Meteo marine and weather models · GEBCO depth · Sayad catch logs.',
    updated: 'Updated {when}',
    shareSpot: 'Share spot',
    tips: 'Local tip',
    safety: 'Weather fit',
    safetyShort: 'Weather',
    bite: 'Fish chance',
  },
  fr: {
    go: 'Excellente pêche', caution: 'Pêche correcte', nogo: 'Activité faible', hazard: 'Alerte tempête',
    goText: 'Forte probabilité de poisson et météo compatible.',
    cautionText: 'Activité modérée — une belle session possible avec le bon appât.',
    nogoText: 'Créneau plus calme — adaptez l’appât ou attendez la bascule de marée.',
    hazardText: 'Alerte tempête : houle extrême ou rafales violentes.',
    weatherNotIdeal: 'Météo peu idéale (mer formée ou vent soutenu) — pêchable à l’abri.',
    tabs: { fish: 'Poissons', tides: 'Marées & Solunaire', conditions: 'Mer & ciel', rig: 'Montage & spot' } as Record<TabId, string>,
    live: 'Heure choisie',
    inH: '+{h} h',
    bestWindow: 'Meilleure fenêtre',
    noWindow: 'Conditions de tempête sur 24 h',
    windowAvg: '{score}/100',
    tapBar: 'Touchez une barre pour changer d’heure',
    fishTitle: 'Poissons de cette zone',
    fishSub: 'Correspondance pour ce spot, cette heure et cette marée',
    topPick: 'Meilleur choix',
    rigTitle: 'Votre montage pour cette heure',
    rigSub: "Le matériel qui va à l'espèce du moment et au spot",
    gearTitle: 'Liste du matériel',
    gearSub: 'Cochez ce que vous emportez',
    gearDone: '{n}/{total} prêt',
    prepTitle: 'Avant de partir',
    strong: 'Très probable', good: 'Probable', possible: 'Possible', weak: 'Peu probable',
    modelled: 'Estimation du modèle',
    observed: '{n} prises ici',
    bait: 'Appâts', rig: 'Montage', habitat: 'Habitat', depth: 'Profondeur',
    moreFish: 'Aussi possibles',
    moreInfo: 'Ouvrir la fiche →',
    evidenceNote: "Le score mélange le modèle d'habitat et les prises anonymes enregistrées ici.",
    seaSky: 'Mer et ciel maintenant',
    wind: 'Vent', swell: 'Houle', waves: 'Vagues', tide: 'Marée', sea: 'Mer', pressure: 'Pression',
    gust: 'rafales', air: 'Air', cloud: 'Nuages', period: 'période',
    windFrom: 'vient de',
    tide24: 'Hauteur de marée, 24 h à venir',
    safetyTitle: 'Avis météo',
    limits: 'Plage de confort ici',
    swellNow: 'Houle', periodNow: 'Période', accessRisk: 'Accès bord', bottom: 'Fond',
    risk: { LOW: 'Facile', MODERATE: 'Modéré', HIGH_SURGE_RISK: 'Exposé' } as Record<string, string>,
    seaFloor: { SAND: 'Sable', FLAT_ROCK: 'Roche plate', REEF: 'Récif', BREAKWATER: 'Digue', ESTUARY_MOUTH: 'Embouchure', MIXED: 'Mixte' } as Record<string, string>,
    localRules: 'Règles locales',
    bestTimes: 'Meilleur moment', bestTides: 'Meilleure marée', moon: 'Lune',
    springTide: 'Marée de vive-eau', illumination: "d'illumination",
    logTitle: 'Mes prises ici',
    logSub: 'Privé, lié à votre compte',
    addCatch: '+ Ajouter une prise', cancel: 'Annuler', save: 'Enregistrer',
    species: 'Espèce', count: 'Nombre', notes: 'Notes', result: 'Résultat',
    resultGood: 'Bon', resultFair: 'Moyen', resultPoor: 'Faible',
    noCatches: 'Aucune prise enregistrée ici.',
    community: '{reports} prises de la communauté',
    communityLast: ' · dernière {when}',
    myStats: '{n} prises · {species} espèces · prédit moyen {avg}/100',
    saveError: 'Erreur de sauvegarde : ',
    howTitle: 'Comment cette note fonctionne',
    howBody: 'Les spots sont classés selon la probabilité de poisson et la compatibilité météo (marée, lumière, température, houle et vent). Seules les tempêtes critiques déclenchent une alerte.',
    sources: 'Données : modèles marins et météo Open-Meteo · profondeur GEBCO · prises Sayad.',
    updated: 'Mis à jour {when}',
    shareSpot: 'Partager le spot',
    tips: 'Conseil local',
    safety: 'Météo',
    safetyShort: 'Météo',
    bite: 'Poissons',
  },
  ar: {
    go: 'صيد ممتاز', caution: 'صيد متوسط', nogo: 'نشاط ضعيف', hazard: 'عاصفة قوية',
    goText: 'احتمالية صيد عالية والطقس ملائم جداً الآن.',
    cautionText: 'نشاط متوسط للأسماك — فرصة جيدة مع الطعم المناسب.',
    nogoText: 'نشاط أهدأ حالياً — جرّب تغيير الطعم أو انتظار تحول المد.',
    hazardText: 'تنبيه عاصفة قوية: أمواج عاتية جداً أو رياح عاصفة.',
    weatherNotIdeal: 'الطقس ليس مثالياً للصيد (موج مرتفع أو ريح قوية) — يمكنك الصيد من جهة محمية.',
    tabs: { fish: 'الأسماك', tides: 'المد والقمر', conditions: 'البحر والجو', rig: 'العدة والمكان' } as Record<TabId, string>,
    live: 'الساعة المختارة',
    inH: '+{h} س',
    bestWindow: 'أفضل وقت',
    noWindow: 'ظروف عاصفة خلال 24 ساعة',
    windowAvg: '{score}/100',
    tapBar: 'اضغط على عمود لتغيير الساعة',
    fishTitle: 'أسماك هذه المنطقة',
    fishSub: 'ملاءمة هذا المكان وهذه الساعة وهذا المد',
    topPick: 'الخيار الأول الآن',
    rigTitle: 'تركيبتك لهذه الساعة',
    rigSub: 'عدة تناسب أفضل سمكة وهذا المكان',
    gearTitle: 'قائمة العدة',
    gearSub: 'علّم ما أخذته معك',
    gearDone: '{n}/{total} جاهز',
    prepTitle: 'قبل الخروج',
    strong: 'ملاءمة قوية', good: 'ملاءمة جيدة', possible: 'ممكن', weak: 'فرصة ضعيفة',
    modelled: 'تقدير النموذج',
    observed: '{n} صيد مسجل هنا',
    bait: 'الطعم', rig: 'التركيبة', habitat: 'الموطن', depth: 'العمق',
    moreFish: 'أسماك محتملة أخرى',
    moreInfo: 'افتح الدليل ←',
    evidenceNote: 'درجة الملاءمة تمزج نموذج الموطن مع سجلات الصيد المجهولة في هذا المكان.',
    seaSky: 'البحر والجو الآن',
    wind: 'الريح',     swell: 'الموج', waves: 'الأمواج', tide: 'المد والجزر', sea: 'البحر', pressure: 'الضغط',
    gust: 'هبات', air: 'الهواء', cloud: 'السحاب', period: 'الدوران',
    windFrom: 'تهب من',
    tide24: 'ارتفاع المد خلال 24 ساعة',
    safetyTitle: 'مراجعة الطقس',
    limits: 'نطاق الراحة هنا',
    swellNow: 'المد', periodNow: 'الدوران', accessRisk: 'الوصول', bottom: 'القاع',
    risk: { LOW: 'سهل', MODERATE: 'متوسط', HIGH_SURGE_RISK: 'مكشوف' } as Record<string, string>,
    seaFloor: { SAND: 'رمل', FLAT_ROCK: 'صخور مسطحة', REEF: 'شعاب', BREAKWATER: 'كسر أمواج', ESTUARY_MOUTH: 'مصب واد', MIXED: 'مختلط' } as Record<string, string>,
    localRules: 'القواعد المحلية',
    bestTimes: 'أفضل وقت', bestTides: 'أفضل مد', moon: 'القمر',
    springTide: 'مد كبير', illumination: 'إضاءة',
    logTitle: 'صيداتي هنا',
    logSub: 'خاص ومرتبط بحسابك',
    addCatch: '+ أضف صيداً', cancel: 'إلغاء', save: 'حفظ',
    species: 'النوع', count: 'العدد', notes: 'ملاحظات', result: 'النتيجة',
    resultGood: 'جيد', resultFair: 'متوسط', resultPoor: 'ضعيف',
    noCatches: 'لا توجد صيدات مسجلة هنا بعد.',
    community: '{reports} صيد من المجتمع',
    communityLast: ' · آخرها {when}',
    myStats: '{n} صيدات · {species} أنواع · متوسط التوقع {avg}/100',
    saveError: 'خطأ في الحفظ: ',
    howTitle: 'كيف يعمل هذا التقييم',
    howBody: 'يتم ترتيب المواقع حسب احتمالية وجود السمك وملاءمة الطقس (المد، الضوء، حرارة الماء، الموج والريح). التنبيه الحرج يظهر فقط في العواصف القوية، بينما الطقس المتقلب يظهر كملاحظة بسيطة.',
    sources: 'البيانات: نماذج أوبن-ميتيو البحرية والجوية · عمق GEBCO · سجلات صيد صياد.',
    updated: 'آخر تحديث {when}',
    shareSpot: 'شارك المكان',
    tips: 'نصيحة محلية',
    safety: 'ملاءمة الطقس',
    safetyShort: 'الطقس',
    bite: 'احتمال السمك',
  },
} as const;

const TIDE_LABEL: Record<string, { en: string; fr: string; ar: string }> = {
  rising: { en: 'Rising', fr: 'Montante', ar: 'طالع' },
  falling: { en: 'Falling', fr: 'Descendante', ar: 'نازل' },
  high: { en: 'High', fr: 'Haute', ar: 'عالٍ' },
  low: { en: 'Low', fr: 'Basse', ar: 'منخفض' },
  dawn: { en: 'Dawn', fr: 'Aube', ar: 'الفجر' },
  day: { en: 'Day', fr: 'Jour', ar: 'النهار' },
  dusk: { en: 'Dusk', fr: 'Crépuscule', ar: 'الغروب' },
  night: { en: 'Night', fr: 'Nuit', ar: 'الليل' },
};

/** Packing list. The tick state is stored per spot on this device. */
const GEAR: { id: string; en: string; fr: string; ar: string }[] = [
  { id: 'rod', en: 'Rod', fr: 'Canne', ar: 'قصبة' },
  { id: 'reel', en: 'Reel', fr: 'Moulinet', ar: 'بكرة' },
  { id: 'line', en: 'Line 0.30', fr: 'Fil 0.30', ar: 'خيط 0.30' },
  { id: 'hooks', en: 'Hooks', fr: 'Hameçons', ar: 'صنارات' },
  { id: 'weights', en: 'Weights', fr: 'Plombs', ar: 'أثقال' },
  { id: 'bait', en: 'Bait', fr: 'Appâts', ar: 'طعم' },
  { id: 'lamp', en: 'Headlamp', fr: 'Lampe', ar: 'مصباح' },
  { id: 'pliers', en: 'Pliers', fr: 'Pince', ar: 'كماشة' },
  { id: 'towel', en: 'Towel', fr: 'Serviette', ar: 'منشفة' },
  { id: 'bucket', en: 'Bucket', fr: 'Seau', ar: 'دلو' },
];

function word(key: string, lang: Lang): string {
  const w = TIDE_LABEL[key];
  if (!w) return key;
  return lang === 'ar' ? w.ar : lang === 'fr' ? w.fr : w.en;
}

function monthShort(m: number, lang: Lang): string {
  try {
    return new Intl.DateTimeFormat(localeOf(lang), { month: 'short' }).format(new Date(2026, m - 1, 1));
  } catch {
    return String(m);
  }
}

/** Wind compass dial: arrow points downwind, the label gives the compass the wind comes from. */
function WindDial({ deg, speed, label }: { deg: number; speed: number; label: string }) {
  return (
    <div className="dx-dial" aria-hidden="true">
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="45" className="dx-dial-face" />
        <circle cx="50" cy="50" r="37" className="dx-dial-inner" />
        {Array.from({ length: 12 }).map((_, i) => {
          const a = (i * 30 * Math.PI) / 180;
          const long = i % 3 === 0;
          return (
            <line
              key={i}
              x1={50 + Math.sin(a) * (long ? 36 : 39)}
              y1={50 - Math.cos(a) * (long ? 36 : 39)}
              x2={50 + Math.sin(a) * 44}
              y2={50 - Math.cos(a) * 44}
              className={long ? 'dx-dial-tick major' : 'dx-dial-tick'}
            />
          );
        })}
        <g transform={`rotate(${deg + 180} 50 50)`} className="dx-dial-arrow">
          <path d="M50 20 L56 47 L50 43 L44 47 Z" />
          <line x1="50" y1="45" x2="50" y2="74" />
        </g>
        <circle cx="50" cy="50" r="4.5" className="dx-dial-hub" />
      </svg>
      <div className="dx-dial-read">
        <strong>{Math.round(speed)}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

/** Tide line for the next 24 h, with a dot at the selected hour. */
function TideCurve({ values, offset, label }: { values: number[]; offset: number; label: string }) {
  const vals = values.length > 1 ? values : [0, 0];
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const W = 300;
  const H = 56;
  const x = (i: number) => (i / (vals.length - 1)) * W;
  const y = (v: number) => H - 8 - ((v - min) / span) * (H - 20);
  let d = `M ${x(0).toFixed(1)} ${y(vals[0]).toFixed(1)}`;
  for (let i = 1; i < vals.length; i++) d += ` L ${x(i).toFixed(1)} ${y(vals[i]).toFixed(1)}`;
  const area = `${d} L ${W} ${H} L 0 ${H} Z`;
  const idx = Math.max(0, Math.min(vals.length - 1, offset));
  return (
    <svg className="dx-curve" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
      <defs>
        <linearGradient id="dxCurveFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#14b8a6" stopOpacity="0.03" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#dxCurveFill)" />
      <path d={d} className="dx-curve-line" />
      <line x1={x(idx)} y1="2" x2={x(idx)} y2={H} className="dx-curve-needle" />
      <circle cx={x(idx)} cy={y(vals[idx])} r="3.4" className="dx-curve-dot" />
    </svg>
  );
}

/** Spot popup: ocean hero, live hour scrubber, then only two pages: Fish and Sea & sky. */
export default function SpotDetail({
  lang,
  t,
  fishList,
  community,
  spot,
  allSpots,
  rankedSpots,
  onSelectSpot,
  expanded = false,
  onToggleExpand,
  forecast,
  entry,
  pendingPin,
  pinError,
  onRetryPin,
  onClose,
  onOffset,
  customName,
  onCustomName,
  customNotes,
  onCustomNotes,
  onSavePin,
  onDeletePin,
  isSavedPin,
  customDirty,
  onOpenSpecies,
  onOpenTides,
  userId,
  userName,
  onRequireAuth,
  onOpenCommunity,
  isFavorite = false,
  onToggleFavorite,
}: Props) {
  const c = D[lang] ?? D.en;
  const [tab, setTab] = useState<TabId>('fish');
  const [quickCatchOpen, setQuickCatchOpen] = useState(false);
  const [quickCatchToast, setQuickCatchToast] = useState<string | null>(null);
  const [spotCatches, setSpotCatches] = useState<CatchPost[]>([]);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [ratingStats, setRatingStats] = useState(() => getLocalSpotRatingStats(spot.id));
  const [rateOpen, setRateOpen] = useState(false);
  useEffect(() => {
    let active = true;
    setRateOpen(false);
    setRatingStats(getLocalSpotRatingStats(spot.id));
    void fetchSpotRatingStats(spot.id).then((fresh) => {
      if (active) setRatingStats(fresh);
    });
    void fetchSpotCatches(spot.id, 6).then((list) => {
      if (active) setSpotCatches(list);
    });
    return () => {
      active = false;
    };
  }, [spot.id]);
  const [openFish, setOpenFish] = useState<string | null>(null);
  const [heroWhy, setHeroWhy] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [showCatchForm, setShowCatchForm] = useState(false);
  const [catchSpecies, setCatchSpecies] = useState<string>(fishList[0]?.id ?? '');
  const [catchCount, setCatchCount] = useState<number>(1);
  const [catchNotes, setCatchNotes] = useState<string>('');
  const [catchResult, setCatchResult] = useState<'good' | 'fair' | 'poor'>('good');
  const [catches, setCatches] = useState<CatchEntry[]>([]);
  const [catchError, setCatchError] = useState<string | null>(null);
  const [savingCatch, setSavingCatch] = useState(false);
  const [gear, setGear] = useState<Record<string, boolean>>({});
  const [rulesText, setRulesText] = useState<{ en: string; fr: string; ar: string }>({
    en: 'Check size limits, seasons, and protected species before keeping a fish.',
    fr: 'Vérifiez les tailles minimales, les saisons et les espèces protégées avant de garder un poisson.',
    ar: 'تحقق من حدود الحجم والمواسم والأنواع المحمية قبل الاحتفاظ بالسمك.',
  });
  const scrollRef = useRef<HTMLDivElement>(null);
  const workspaceScrollRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!supabase) return;
    (async () => {
      try {
        const { data } = await supabase.from('app_content').select('value').eq('key', 'local_rules').maybeSingle();
        if (data?.value) {
          const v = JSON.parse(data.value);
          setRulesText((prev) => ({ en: v.en ?? prev.en, fr: v.fr ?? prev.fr, ar: v.ar ?? prev.ar }));
        }
      } catch { /* keep default */ }
    })();
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const all = await loadCatches();
      if (!cancelled) setCatches(all.filter((x) => x.spotId === spot.id));
    })();
    return () => { cancelled = true; };
  }, [spot.id]);

  // Keep the catch species valid when the fish list changes.
  useEffect(() => {
    if (!catchSpecies || !fishList.some((f) => f.id === catchSpecies)) {
      setCatchSpecies(fishList[0]?.id ?? '');
    }
  }, [fishList, catchSpecies]);

  // Packing list survives reloads, but stays tied to this spot.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`sayad-gear-${spot.id}`);
      setGear(raw ? JSON.parse(raw) : {});
    } catch {
      setGear({});
    }
  }, [spot.id]);

  // A new language restarts the sheet at the hero.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    if (workspaceScrollRef.current) workspaceScrollRef.current.scrollTop = 0;
  }, [lang]);

  // Reset the open fish and scroll when the selected spot changes.
  useEffect(() => {
    setOpenFish(null);
    setCatchError(null);
    setShowCatchForm(false);
    setLogOpen(false);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    if (workspaceScrollRef.current) workspaceScrollRef.current.scrollTop = 0;
  }, [spot.id]);

  const displaySpot = entry?.spot ?? spot;
  const title = lang === 'ar' ? displaySpot.nameAr : lang === 'fr' ? displaySpot.nameFr : displaySpot.name;
  const typeText = lang === 'ar' ? displaySpot.typeAr : lang === 'fr' ? displaySpot.typeFr : displaySpot.type;
  const custom = Boolean(displaySpot.custom);
  const totals = useMemo(() => spotTotals(community ?? {}, displaySpot.id), [community, displaySpot.id]);

  // Hourly bite scores for the next 24h (strip) + top 3 safe Golden Windows across 48h.
  const dayPlan = useMemo(() => {
    if (!forecast) return null;
    const total48 = Math.min(48, forecast.weatherSeries.time.length);
    const hours48: { i: number; iso: string; bite: number; hazard: boolean; tide: string; swell: number }[] = [];
    for (let i = 0; i < total48; i++) {
      const cond = getConditionsAt(forecast, i);
      const s = calculateSpotScore(forecast.spot, cond.marine, cond.weather, cond.tide, community ?? null) as any;
      hours48.push({
        i,
        iso: cond.iso,
        bite: s.bite_score,
        hazard: s.fishability_status === 'HAZARDOUS' || s.safetyLevel === 'DANGEROUS',
        tide: String(cond.tide?.state || 'rising'),
        swell: Number(cond.marine?.swellWaveHeight ?? 0),
      });
    }
    const hours = hours48.slice(0, 24);
    // Best block of 3 consecutive safe hours in next 24h.
    let best: { start: number; end: number; avg: number } | null = null;
    for (let i = 0; i + 3 <= hours.length; i++) {
      const block = hours.slice(i, i + 3);
      if (block.some((h) => h.hazard)) continue;
      const avg = Math.round(block.reduce((a, h) => a + h.bite, 0) / 3);
      if (!best || avg > best.avg) best = { start: i, end: i + 3, avg };
    }
    // Top 3 distinct safe golden windows across 48h (at least 5 hours apart)
    const safeSorted = hours48.filter((h) => !h.hazard).sort((a, b) => b.bite - a.bite);
    const goldenWindows: typeof hours48 = [];
    for (const h of safeSorted) {
      if (goldenWindows.length >= 3) break;
      if (goldenWindows.every((g) => Math.abs(g.i - h.i) >= 5)) {
        goldenWindows.push(h);
      }
    }
    goldenWindows.sort((a, b) => a.i - b.i);
    return { hours, best, goldenWindows };
  }, [forecast, community]);

  // Barometric pressure 6h trend + coastal water clarity proxy
  const coastalIntel = useMemo(() => {
    if (!forecast || !entry) return null;
    const idx = Math.max(0, Math.min(entry.offset ?? 0, forecast.weatherSeries.time.length - 1));
    const pSeries = forecast.weatherSeries.pressure;
    const pNow = Array.isArray(pSeries) ? pSeries[idx] : undefined;
    const pPrev = Array.isArray(pSeries) ? pSeries[Math.max(0, idx - 6)] : undefined;
    const pDelta = typeof pNow === 'number' && typeof pPrev === 'number' ? pNow - pPrev : 0;

    let pressureKind: 'drop' | 'rise' | 'steady' = 'steady';
    if (pDelta <= -1.8) pressureKind = 'drop';
    else if (pDelta >= 1.8) pressureKind = 'rise';

    const swell = entry.conditions?.marine?.swellWaveHeight ?? 0;
    const wind = entry.conditions?.weather?.windSpeed ?? 0;
    const turbidityIndex = swell + wind * 0.025;
    let clarity: 'clear' | 'milky' | 'turbid' = 'milky';
    if (turbidityIndex < 1.05) clarity = 'clear';
    else if (turbidityIndex > 2.25) clarity = 'turbid';

    return { pDelta, pNow, pressureKind, clarity };
  }, [forecast, entry]);

  const switchTab = (id: TabId) => {
    setTab(id);
    if (expanded && workspaceScrollRef.current) {
      workspaceScrollRef.current.scrollTop = 0;
      return;
    }
    const body = scrollRef.current;
    const dock = dockRef.current;
    if (body && dock) {
      body.scrollTop += dock.getBoundingClientRect().top - body.getBoundingClientRect().top;
    }
  };

  const toggleGear = (id: string) => {
    setGear((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try { localStorage.setItem(`sayad-gear-${spot.id}`, JSON.stringify(next)); } catch { /* private mode */ }
      return next;
    });
  };

  const rankedList = rankedSpots ?? [];
  const curRankIdx = rankedList.findIndex((r) => r.spot.id === displaySpot.id);
  const stepSpot = (delta: number) => {
    if (!onSelectSpot || rankedList.length === 0) return;
    const nextIdx = curRankIdx < 0
      ? 0
      : (curRankIdx + delta + rankedList.length) % rankedList.length;
    onSelectSpot(rankedList[nextIdx].spot);
  };

  const expandLabel = expanded
    ? (lang === 'ar' ? 'تصغير النافذة' : lang === 'fr' ? 'Réduire le panneau' : 'Compact view')
    : (lang === 'ar' ? 'توسيع النافذة (عمودان)' : lang === 'fr' ? 'Vue large (2 colonnes)' : 'Expand 2-column view');

  const head = (
    <div className="dx-head">
      {rankedList.length > 1 && onSelectSpot && (
        <div className="dx-spot-switcher" aria-label={lang === 'ar' ? 'تبديل المصيد' : lang === 'fr' ? 'Changer de spot' : 'Switch spot'}>
          <button
            type="button"
            className="dx-sw-btn"
            onClick={() => stepSpot(-1)}
            aria-label={lang === 'ar' ? 'المصيد السابق' : lang === 'fr' ? 'Spot précédent' : 'Previous spot'}
            title="↑"
          >
            ‹
          </button>
          <select
            className="dx-sw-select"
            value={curRankIdx >= 0 ? displaySpot.id : ''}
            onChange={(e) => {
              const found = rankedList.find((r) => r.spot.id === e.target.value);
              if (found) onSelectSpot(found.spot);
            }}
            aria-label={lang === 'ar' ? 'اختر مصيداً' : lang === 'fr' ? 'Choisir un spot' : 'Choose fishing spot'}
          >
            {curRankIdx < 0 && <option value="">{title}</option>}
            {rankedList.map((r, idx) => {
              const sc = r.score.bite_score ?? r.score.overallScore;
              const isHaz = (r.score.fishability_status ?? r.score.safetyLevel) === 'HAZARDOUS' || r.score.safetyLevel === 'DANGEROUS';
              const dot = isHaz ? '🔴' : sc >= 75 ? '🟢' : sc >= 45 ? '🟡' : '🔴';
              return (
                <option key={r.spot.id} value={r.spot.id}>
                  #{idx + 1} · {dot} {sc}/100 — {spotShort(r.spot, lang)}
                </option>
              );
            })}
          </select>
          <button
            type="button"
            className="dx-sw-btn"
            onClick={() => stepSpot(1)}
            aria-label={lang === 'ar' ? 'المصيد التالي' : lang === 'fr' ? 'Spot suivant' : 'Next spot'}
            title="↓"
          >
            ›
          </button>
          <span className="dx-sw-kbd" aria-hidden="true">↑↓</span>
        </div>
      )}
      <div className="dx-head-title">
        <h2>{title}</h2>
        <div className="dx-head-actions">
          {onToggleFavorite && (
            <button
              type="button"
              className={`icon-btn small dx-fav-btn${isFavorite ? ' active' : ''}`}
              onClick={() => onToggleFavorite(displaySpot.id)}
              aria-pressed={isFavorite}
              title={lang === 'ar' ? 'المفضلة' : lang === 'fr' ? 'Favori' : 'Favorite spot'}
              aria-label={lang === 'ar' ? 'إضافة للمفضلة' : lang === 'fr' ? 'Ajouter aux favoris' : 'Toggle favorite'}
            >
              {isFavorite ? '★' : '☆'}
            </button>
          )}
          <button
            type="button"
            className="dx-catch-btn"
            onClick={() => setQuickCatchOpen(true)}
          >
            + {lang === 'ar' ? 'صيد' : lang === 'fr' ? 'Prise' : 'Catch'}
          </button>
          {onToggleExpand && (
            <button
              type="button"
              className={`icon-btn small dx-expand-btn${expanded ? ' active' : ''}`}
              title={expandLabel}
              aria-label={expandLabel}
              aria-pressed={expanded}
              onClick={onToggleExpand}
            >
              {expanded ? '⤡' : '⤢'}
            </button>
          )}
          <button
            type="button"
            className="icon-btn small"
            title={c.shareSpot}
            aria-label={c.shareSpot}
            onClick={() => {
              const text = `${title} — ${t('score.bite')} ${entry?.score?.bite_score ?? entry?.score?.overallScore ?? ''}/100 · ${t('score.safety')} ${entry?.score?.safety_score ?? ''}/100`;
              const link = `${window.location.origin}${window.location.pathname}?spot=${encodeURIComponent(spot.id)}`;
              if (navigator.share) navigator.share({ title, text, url: link }).catch(() => {});
              else navigator.clipboard?.writeText(`${text}\n${link}`).catch(() => {});
            }}
          >
            ↗
          </button>
          <button
            type="button"
            className="dx-back-map-btn"
            onClick={onClose}
            aria-label={t('btn.close')}
            title="Esc"
          >
            <span>{lang === 'ar' ? '→' : '←'}</span>
            <span>{lang === 'ar' ? 'رجوع' : lang === 'fr' ? 'Retour' : 'Back'}</span>
            <kbd>Esc</kbd>
          </button>
          <button type="button" className="icon-btn small" onClick={onClose} aria-label={t('btn.close')} title="Esc">
            <CloseIcon size={16} />
          </button>
        </div>
      </div>
      <div className="dx-meta">
        <span className="dx-type">
          {custom ? <PinIcon size={12} /> : null}
          {typeText}
          {displaySpot.zoneName ? <span className="dx-zone"> · {displaySpot.zoneName}</span> : null}
        </span>
        <span>{coordText(displaySpot.lat, displaySpot.lon)}</span>
        <span>{c.updated.replace('{when}', fmtTime(entry?.forecast?.weatherSeries.time[entry.offset] ?? entry?.conditions?.iso ?? '', lang))}</span>
        <span className="dx-rate-wrap">
          {rateOpen ? (
            <span className="dx-rate-picker" role="group" aria-label={lang === 'ar' ? 'تقييم الموقع' : lang === 'fr' ? 'Noter ce spot' : 'Rate this spot'}>
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= Math.round(ratingStats.avg);
                return (
                  <button
                    key={star}
                    type="button"
                    className={`dx-rate-star${active ? ' on' : ''}`}
                    onClick={async () => {
                      const res = await rateSpot(displaySpot.id, star);
                      setRatingStats(res.stats);
                      setRateOpen(false);
                    }}
                    aria-label={`${star} / 5`}
                  >
                    ★
                  </button>
                );
              })}
              <button
                type="button"
                className="dx-rate-close"
                aria-label={c.cancel}
                onClick={() => setRateOpen(false)}
              >
                ✕
              </button>
            </span>
          ) : (
            <button
              type="button"
              className="dx-rate-pill"
              onClick={() => setRateOpen(true)}
              title={lang === 'ar' ? 'قيّم هذا المصيد' : lang === 'fr' ? 'Noter ce spot' : 'Rate this spot'}
            >
              <span className="dx-rate-ico">{ratingStats.count > 0 ? '★' : '☆'}</span>
              <span>
                {ratingStats.count > 0
                  ? `${ratingStats.avg.toFixed(1)} (${ratingStats.count})`
                  : lang === 'ar' ? 'قيّم' : lang === 'fr' ? 'Noter' : 'Rate'}
              </span>
            </button>
          )}
        </span>
      </div>
      {quickCatchToast && (
        <div className="dx-catch-toast" role="status">
          <span>✓ {quickCatchToast}</span>
          {onOpenCommunity && (
            <button
              type="button"
              className="qc-link-btn"
              onClick={() => onOpenCommunity(displaySpot.id)}
            >
              {lang === 'ar' ? 'عرض في المجتمع ←' : lang === 'fr' ? 'Voir Communauté →' : 'View in Community →'}
            </button>
          )}
        </div>
      )}
    </div>
  );

  if (!entry || !forecast) {
    return (
      <section className="card detail-card dx-card" aria-label={title}>
        {head}
        <div className="detail-state">
          {pinError ? (
            <>
              <p>{t('detail.pinError')}</p>
              <button type="button" className="ghost-btn" onClick={onRetryPin}>
                {t('detail.retryPin')}
              </button>
            </>
          ) : (
            <>
              <span className="spinner" aria-hidden="true" />
              <p>{pendingPin ? t('detail.loadingPin') : t('detail.noForecast')}</p>
            </>
          )}
        </div>
      </section>
    );
  }

  const { score, conditions } = entry;
  const w = conditions.weather;
  const m = conditions.marine;
  const tide = conditions.tide;
  const iso = entry.forecast.weatherSeries.time[entry.offset] ?? conditions.iso;
  const goodSwell = m.swellWaveHeight >= 0.4 && m.swellWaveHeight <= 1.9 && m.swellWavePeriod >= 8 && m.swellWavePeriod <= 16;
  const goodWaves = m.waveHeight <= 1.8;
  const goodTide = (displaySpot.bestTide || []).includes(tide.state);
  const goodSea = m.seaSurfaceTemperature >= 15 && m.seaSurfaceTemperature <= 22;
  const goodPressure = w.pressure >= 1012 && w.pressure <= 1025;
  const safetyBand = score.safety_band ?? (score.fishability_status === 'HAZARDOUS' ? 'HAZARDOUS' : score.safetyLevel === 'CAUTION' ? 'CAUTION' : 'SAFE');
  const hazard = safetyBand === 'HAZARDOUS';
  const safetyScore = score.safety_score ?? 0;
  const biteScore = score.bite_score ?? score.overallScore;
  const biteTier = hazard || biteScore < 45 ? 'red' : biteScore >= 75 ? 'green' : 'amber';
  const verdictLabel = hazard ? c.hazard : biteTier === 'green' ? c.go : biteTier === 'amber' ? c.caution : c.nogo;
  const verdictText = hazard ? c.hazardText : biteTier === 'green' ? c.goText : biteTier === 'amber' ? c.cautionText : c.nogoText;
  const safetyTexts = score.safetyFlags.map((flag) => t(`safety.${flag.key}`, flag.values));
  const summary = loc(displaySpot.description, lang);
  const tip = loc(displaySpot.tip, lang);
  const safetyNote = loc(displaySpot.safetyNote, lang);
  const limits = {
    swell: Number(score.inputs?.max_safe_swell_m ?? displaySpot.hazard_thresholds?.max_safe_swell_m ?? displaySpot.maxWave ?? 2),
    period: Number(score.inputs?.max_safe_period_s ?? displaySpot.hazard_thresholds?.max_safe_period_s ?? 14),
    access: String(score.inputs?.access_risk ?? displaySpot.access_risk ?? 'LOW'),
    bottom: String(score.inputs?.bottom_type ?? displaySpot.bottom_type ?? 'SAND'),
  };
  const fishRanked = (score.species_match?.length ? score.species_match : score.activeSpecies) as any[];
  const fishTop = fishRanked.slice(6, 10);
  const fishRest = fishRanked.slice(2, 6);
  const topFish = fishRanked[0] ? fishById(fishList, fishRanked[0].speciesId) : null;
  const gearDone = GEAR.filter((g) => gear[g.id]).length;

  const ws = forecast.weatherSeries;
  const ms = applyImportedTide(forecast.marineSeries);
  const moon = moonPhase(iso);
  const fishingStatus =
    biteScore >= 75
      ? (lang === 'ar' ? 'ممتاز' : lang === 'fr' ? 'Top' : 'Prime')
      : biteScore >= 45
        ? (lang === 'ar' ? 'متوسط' : lang === 'fr' ? 'Moyen' : 'Fair')
        : (lang === 'ar' ? 'هادئ' : lang === 'fr' ? 'Calme' : 'Slow');
  const safetyStatus =
    safetyBand === 'HAZARDOUS'
      ? (lang === 'ar' ? 'عاصفة' : lang === 'fr' ? 'Tempête' : 'Storm')
      : safetyBand === 'CAUTION'
        ? (lang === 'ar' ? 'غير مثالي' : lang === 'fr' ? 'Peu idéal' : 'Not ideal')
        : (lang === 'ar' ? 'مثالي' : lang === 'fr' ? 'Idéal' : 'Ideal');
  const tideValues = ms.seaLevelHeightMsl.slice(0, Math.min(24, ms.seaLevelHeightMsl.length));
  const bestFrom = dayPlan?.best ? fmtTime(dayPlan.hours[dayPlan.best.start].iso, lang) : '';
  const bestTo = dayPlan?.best ? fmtTime(dayPlan.hours[dayPlan.best.end - 1].iso, lang) : '';

  const catchForm = (
    <div className="catch-form dx-catch-form">
      <label className="dx-field">
        <span>{c.species}</span>
        <select value={catchSpecies} onChange={(e) => setCatchSpecies(e.target.value)}>
          {fishList.map((f) => (
            <option key={f.id} value={f.id}>
              {lang === 'ar' ? f.nameAr : lang === 'fr' ? f.nameFr : f.nameEn}
            </option>
          ))}
        </select>
      </label>
      <label className="dx-field dx-field-sm">
        <span>{c.count}</span>
        <input type="number" min={1} value={catchCount} onChange={(e) => setCatchCount(Math.max(1, Number(e.target.value) || 1))} />
      </label>
      <label className="dx-field dx-field-sm">
        <span>{c.result}</span>
        <select value={catchResult} onChange={(e) => setCatchResult(e.target.value as any)}>
          <option value="good">{c.resultGood}</option>
          <option value="fair">{c.resultFair}</option>
          <option value="poor">{c.resultPoor}</option>
        </select>
      </label>
      <label className="dx-field dx-field-wide">
        <span>{c.notes}</span>
        <input type="text" placeholder={c.notes} value={catchNotes} onChange={(e) => setCatchNotes(e.target.value)} />
      </label>
      <div className="dx-form-actions">
        <button type="button" className="ghost-btn tiny" onClick={() => setShowCatchForm(false)}>{c.cancel}</button>
        <button
          type="button"
          className="ghost-btn accent tiny"
          disabled={savingCatch || !catchSpecies}
          onClick={async () => {
            setSavingCatch(true);
            const catchEntry: CatchEntry = {
              id: `c-${Date.now()}`,
              spotId: spot.id,
              spotName: lang === 'ar' ? spot.nameAr : lang === 'fr' ? spot.nameFr : spot.name,
              date: new Date().toISOString().slice(0, 10),
              time: new Date().toTimeString().slice(0, 5),
              speciesId: catchSpecies,
              count: catchCount,
              predictedScore: biteScore,
              notes: catchNotes.trim(),
              result: catchResult,
            };
            const { list, error } = await saveCatch(catchEntry);
            setSavingCatch(false);
            setCatchError(error);
            setCatches(list.filter((x) => x.spotId === spot.id));
            if (!error) {
              setShowCatchForm(false);
              setCatchNotes('');
              setCatchResult('good');
            }
          }}
        >
          {savingCatch ? '…' : c.save}
        </button>
      </div>
    </div>
  );

  return (
    <section className="card detail-card dx-card" aria-label={title}>
      {head}

      <div className="dx-body" ref={scrollRef}>
      <div className="dx-overview">
      {/* Clean Spot Rating Hero: fish probability + weather compatibility score, soft weather note & top fish link. */}
      <div className={`dx-hero tier-${biteTier}${hazard ? ' hazard' : ''}`}>
        <WeatherScene
          windSpeed={w.windSpeed}
          waveHeight={m.waveHeight}
          hazard={hazard}
          iso={iso}
          lang={lang}
          terrain={displaySpot.terrain}
          rocky={displaySpot.rocky}
        />
        <div className="dx-hero-glow" aria-hidden="true" />
        <div className="dx-hero-top">
          <span className="dx-hero-chip">{verdictLabel}</span>
          <span className="dx-hero-place">{displaySpot.zoneName || typeText}</span>
        </div>

        <div className="dx-hero-rating-row">
          <div className="dx-hero-score-block">
            <div className="dx-hero-score-num" dir="ltr">
              <strong>{biteScore}</strong>
              <small>/100</small>
            </div>
            <div className="dx-hero-meter" aria-hidden="true">
              <i style={{ width: `${Math.max(6, Math.min(100, biteScore))}%` }} />
            </div>
          </div>

          <div className="dx-hero-pillars">
            <button
              type="button"
              className={`dx-pillar-btn bite-${biteScore >= 75 ? 'good' : biteScore >= 45 ? 'fair' : 'low'}`}
              onClick={() => setHeroWhy((v) => !v)}
              aria-expanded={heroWhy}
            >
              <span className="dx-pillar-lbl">{c.bite}</span>
              <span className="dx-pillar-val">
                <b>{fishingStatus}</b>
                <small dir="ltr">{biteScore}</small>
              </span>
            </button>
            <button
              type="button"
              className={`dx-pillar-btn safe-${safetyBand === 'HAZARDOUS' ? 'bad' : safetyBand === 'CAUTION' ? 'fair' : 'good'}`}
              onClick={() => setHeroWhy((v) => !v)}
              aria-expanded={heroWhy}
            >
              <span className="dx-pillar-lbl">{c.safetyShort}</span>
              <span className="dx-pillar-val">
                <b>{safetyStatus}</b>
                <small dir="ltr">{safetyScore}</small>
              </span>
            </button>
          </div>
        </div>

        <div className="dx-hero-verdict-row">
          <p>{verdictText}</p>
          <button
            type="button"
            className="dx-hero-why-btn"
            aria-expanded={heroWhy}
            onClick={() => setHeroWhy((v) => !v)}
          >
            {heroWhy
              ? (lang === 'ar' ? 'إخفاء ▲' : lang === 'fr' ? 'Masquer ▲' : 'Hide ▲')
              : (lang === 'ar' ? 'لماذا؟ ▾' : lang === 'fr' ? 'Détails ▾' : 'Why? ▾')}
          </button>
        </div>

        {safetyBand === 'CAUTION' && (
          <div className="dx-weather-note" role="note">
            <span>🌦</span>
            <span>{c.weatherNotIdeal}</span>
          </div>
        )}

        {heroWhy && (
          <div className="dx-hero-why">
            <WhyScore lang={lang} t={t} entry={entry} defaultOpen />
          </div>
        )}
        {fishRanked.length > 0 && (() => {
          const top = fishRanked[0];
          const topFish = fishById(fishList, top.speciesId);
          if (!topFish) return null;
          return (
            <button
              type="button"
              className="dx-hero-match"
              onClick={() => { setOpenFish(top.speciesId); switchTab('fish'); }}
            >
              <img
                src={`/img/fish/${encodeURIComponent(topFish.id)}.webp`}
                alt=""
                className="dx-hero-fish-ico"
                loading="lazy"
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
              />
              <span className="dx-hero-match-main">
                <small>{c.topPick}</small>
                <strong>{fishName(topFish, lang)}</strong>
              </span>
              <span className="dx-hero-match-arrow" aria-hidden="true">{lang === 'ar' ? '←' : '→'}</span>
            </button>
          );
        })()}
      </div>

      {/* Four live numbers, template style: one flat row under the hero. */}
      <div className="dx-kpi" aria-label={c.seaSky}>
        <div className={`dx-kpi-item${w.windSpeed <= 25 ? ' good' : ' warn'}`}>
          <span>{c.wind}</span>
          <strong>{Math.round(w.windSpeed)}<small>{t('unit.kmh')}</small></strong>
        </div>
        <div className={`dx-kpi-item${goodSwell ? ' good' : ' warn'}`}>
          <span>{c.swell}</span>
          <strong>{m.swellWaveHeight.toFixed(1)}<small>{t('unit.m')}</small></strong>
        </div>
        <div className={`dx-kpi-item${goodTide ? ' good' : ' warn'}`}>
          <span>{c.tide}</span>
          {/* Arabic keeps the short state word here, so the tile stays on one line. */}
          <strong>{lang === 'ar' ? word(tide.state, lang) : t(`tide.${tide.state}`)}</strong>
        </div>
        <div className={`dx-kpi-item${goodSea ? ' good' : ' warn'}`}>
          <span>{c.sea}</span>
          <strong>{m.seaSurfaceTemperature > 0 ? Math.round(m.seaSurfaceTemperature) : '–'}<small>{t('unit.c')}</small></strong>
        </div>
      </div>

      {custom && (
        <div className="pin-editor dx-pin-editor">
          <div className="pin-editor-row">
            <input
              type="text"
              value={customName}
              maxLength={40}
              onChange={(e) => onCustomName(e.target.value)}
              placeholder={t('detail.namePlaceholder')}
              aria-label={t('detail.namePlaceholder')}
            />
            <button
              type="button"
              className={`save-pin-btn${isSavedPin && !customDirty ? ' saved' : ''}`}
              onClick={onSavePin}
              disabled={!customName.trim() || (isSavedPin && !customDirty)}
            >
              {isSavedPin && !customDirty ? <CheckIcon size={14} /> : <PinIcon size={14} />}
              {isSavedPin && !customDirty ? t('btn.saved') : t('btn.savePin')}
            </button>
          </div>
          <textarea
            className="pin-notes"
            value={customNotes}
            onChange={(e) => onCustomNotes(e.target.value)}
            placeholder={t('detail.notesPlaceholder')}
            rows={2}
          />
          <div className="pin-editor-foot">
            <span>{isSavedPin ? t('detail.savedTag') : t('detail.customHint')}</span>
            {isSavedPin && (
              <button type="button" className="text-danger" onClick={onDeletePin}>
                <TrashIcon size={13} /> {t('btn.deletePin')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Interactive 24h Forecast Hour Timer */}
      {dayPlan && dayPlan.hours.length > 0 && (
        <section className="dx-strip" aria-label={c.live}>
          <div className="dx-strip-top-label">
            <span>🕒 {c.live}</span>
            <small>{c.tapBar}</small>
          </div>
          <div className="dx-strip-head">
            <span className="dx-strip-when">
              <strong dir="ltr">{fmtTime(iso, lang)}</strong>
              <small>{fmtDateTime(iso, lang)}</small>
            </span>
            <span className="dx-strip-side">
              {dayPlan.best && (
                <button
                  type="button"
                  className="dx-strip-best"
                  title={c.bestWindow}
                  onClick={() => dayPlan.best && onOffset(dayPlan.best.start)}
                >
                  ★ <b dir="ltr">{bestFrom}–{bestTo}</b> · {c.windowAvg.replace('{score}', String(dayPlan.best.avg))}
                </button>
              )}
              <span className={`dx-strip-rel${entry.offset === 0 ? ' now' : ''}`}>
                {entry.offset === 0 ? t('timeline.now') : c.inH.replace('{h}', String(entry.offset))}
              </span>
            </span>
          </div>
          <div className="dx-strip-slider-row" dir="ltr">
            <button
              type="button"
              className="dx-strip-step"
              disabled={entry.offset <= 0}
              onClick={() => onOffset(Math.max(0, entry.offset - 1))}
              aria-label="-1h"
            >
              ‹
            </button>
            <input
              type="range"
              className="dx-strip-range"
              min={0}
              max={dayPlan.hours.length - 1}
              step={1}
              value={Math.min(dayPlan.hours.length - 1, Math.max(0, entry.offset))}
              onChange={(e) => onOffset(Number(e.target.value))}
              aria-label={c.live}
            />
            <button
              type="button"
              className="dx-strip-step"
              disabled={entry.offset >= dayPlan.hours.length - 1}
              onClick={() => onOffset(Math.min(dayPlan.hours.length - 1, entry.offset + 1))}
              aria-label="+1h"
            >
              ›
            </button>
          </div>
          <div className="dx-strip-bars" role="group" aria-label={c.tapBar} dir="ltr">
            {dayPlan.hours.map((h) => {
              const tier = h.hazard || h.bite < 45 ? 'red' : h.bite >= 75 ? 'green' : 'amber';
              const selected = entry.offset === h.i;
              const best = !!dayPlan.best && h.i >= dayPlan.best.start && h.i < dayPlan.best.end;
              return (
                <button
                  key={h.i}
                  type="button"
                  className={`dx-bar${selected ? ' active' : ''}${h.hazard ? ' hazard' : ''}${best ? ' best' : ''}`}
                  title={`${fmtTime(h.iso, lang)} · ${h.bite}/100`}
                  aria-label={`${fmtTime(h.iso, lang)} · ${h.bite}/100`}
                  aria-pressed={selected}
                  onClick={() => onOffset(h.i)}
                >
                  <span className="dx-bar-col"><i className={`tier-${tier}`} style={{ height: `${Math.max(8, Math.min(100, h.bite))}%` }} /></span>
                  <span className="dx-bar-lbl">{h.i % 4 === 0 ? fmtTime(h.iso, lang).slice(0, 2) : ''}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}
      </div>

      <div className="dx-workspace">
      <div className="dx-dock" ref={dockRef}>
      <nav className="dx-seg" role="tablist" aria-label={title}>
        <button
          type="button"
          role="tab"
          id="dx-tab-fish"
          aria-selected={tab === 'fish'}
          aria-controls="dx-panel-fish"
          className={tab === 'fish' ? 'active' : ''}
          onClick={() => switchTab('fish')}
        >
          {c.tabs.fish}
          {fishRanked.length > 0 && <b>{fishRanked.length}</b>}
        </button>
        <button
          type="button"
          role="tab"
          id="dx-tab-tides"
          aria-selected={tab === 'tides'}
          aria-controls="dx-panel-tides"
          className={tab === 'tides' ? 'active' : ''}
          onClick={() => switchTab('tides')}
        >
          {c.tabs.tides}
        </button>
        <button
          type="button"
          role="tab"
          id="dx-tab-conditions"
          aria-selected={tab === 'conditions'}
          aria-controls="dx-panel-conditions"
          className={tab === 'conditions' ? 'active' : ''}
          onClick={() => switchTab('conditions')}
        >
          {c.tabs.conditions}
        </button>
        <button
          type="button"
          role="tab"
          id="dx-tab-rig"
          aria-selected={tab === 'rig'}
          aria-controls="dx-panel-rig"
          className={tab === 'rig' ? 'active' : ''}
          onClick={() => switchTab('rig')}
        >
          {c.tabs.rig}
          {gearDone > 0 && <b>{gearDone}</b>}
        </button>
      </nav>
      </div>

      <div className="dx-scroll" ref={workspaceScrollRef} role="tabpanel" id={`dx-panel-${tab}`} aria-labelledby={`dx-tab-${tab}`}>
        {tab === 'tides' && (
          <Suspense fallback={<div className="detail-state"><span className="spinner" aria-hidden="true" /></div>}>
            <MareesPecheView
              lang={lang}
              spot={displaySpot}
              forecast={forecast}
              conditions={conditions}
              compact
              onOpenFullPage={onOpenTides}
            />
          </Suspense>
        )}
        {tab === 'fish' && (
          <>
            {/* Coastal Intel: Pressure Trend & Water Clarity */}
            {coastalIntel && (
              <div className="dx-intel-strip">
                <span className={`dx-intel-pill ${coastalIntel.pressureKind === 'drop' ? 'hot' : ''}`}>
                  {coastalIntel.pressureKind === 'drop'
                    ? (lang === 'ar' ? '↘ ضغط منخفض · نشاط قوي' : lang === 'fr' ? '↘ Pression en baisse · Pic' : '↘ Pressure falling · Bite trigger')
                    : coastalIntel.pressureKind === 'rise'
                      ? (lang === 'ar' ? '↗ ضغط مرتفع' : lang === 'fr' ? '↗ Pression en hausse' : '↗ Pressure rising')
                      : (lang === 'ar' ? '→ ضغط مستقر' : lang === 'fr' ? '→ Pression stable' : '→ Pressure steady')}
                  {typeof coastalIntel.pNow === 'number' ? ` · ${Math.round(coastalIntel.pNow)} hPa` : ''}
                </span>
                <span className={`dx-intel-pill clarity-${coastalIntel.clarity}`}>
                  {coastalIntel.clarity === 'clear'
                    ? (lang === 'ar' ? '💧 مياه صافية (طعوم دقيقة)' : lang === 'fr' ? '💧 Eau claire (finesse)' : '💧 Clear water · Finesse')
                    : coastalIntel.clarity === 'milky'
                      ? (lang === 'ar' ? '🌊 مياه رغوية (ممتازة للدرعي)' : lang === 'fr' ? '🌊 Eau teintée (top loup)' : '🌊 Milky/foamy · Prime bass')
                      : (lang === 'ar' ? '🌪 مياه عكرة (طعوم ذات رائحة)' : lang === 'fr' ? '🌪 Eau chargée (appâts odorants)' : '🌪 Churned · Scented bait')}
                </span>
              </div>
            )}

            {/* Best 48h Safe Fishing Windows (1-tap timeline jump) */}
            {dayPlan && dayPlan.goldenWindows.length > 0 && (
              <div className="dx-golden-box">
                <div className="dx-golden-head">
                  <strong>
                    {lang === 'ar' ? 'أفضل أوقات الصيد (48 ساعة)' : lang === 'fr' ? 'Meilleurs créneaux (48h)' : 'Best fishing windows (48h)'}
                  </strong>
                  <span>{lang === 'ar' ? 'اضغط للانتقال' : lang === 'fr' ? 'Appuyer pour voir' : 'Tap to jump'}</span>
                </div>
                <div className="dx-golden-row">
                  {dayPlan.goldenWindows.map((win) => {
                    const active = win.i === (entry?.offset ?? -1);
                    const d = new Date(win.iso);
                    const dayStr = d.toLocaleDateString(localeOf(lang), { weekday: 'short' });
                    const timeStr = fmtTime(win.iso, lang);
                    return (
                      <button
                        key={win.i}
                        type="button"
                        className={`dx-golden-btn${active ? ' active' : ''}`}
                        onClick={() => onOffset(win.i)}
                      >
                        <span className="dx-golden-when">{dayStr} · {timeStr}</span>
                        <span className="dx-golden-meta">
                          <b>{win.bite}/100</b>
                          <span>{win.tide === 'rising' ? '↗' : '↘'} {win.swell.toFixed(1)}m</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Live Recent Public Catches Here */}
            {spotCatches.length > 0 && (
              <div className="dx-spot-catches">
                <div className="dx-golden-head">
                  <strong>
                    {lang === 'ar' ? 'آخر الصيد في هذا الموقع' : lang === 'fr' ? 'Dernières prises ici' : 'Recent catches here'}
                  </strong>
                  {onOpenCommunity && (
                    <button
                      type="button"
                      className="qc-link-btn"
                      onClick={() => onOpenCommunity(displaySpot.id)}
                    >
                      {lang === 'ar' ? 'عرض الكل ←' : lang === 'fr' ? 'Tout voir →' : 'See all →'}
                    </button>
                  )}
                </div>
                <div className="dx-catches-strip">
                  {spotCatches.map((post) => {
                    const f = fishById(fishList, post.species_id);
                    const fLabel = f ? fishName(f, lang) : post.species_id;
                    return (
                      <div key={post.id} className="dx-catch-mini">
                        {post.image_data && (
                          <button
                            type="button"
                            className="dx-catch-thumb-btn"
                            onClick={() => setLightboxImg(post.image_data || null)}
                            aria-label={fLabel}
                          >
                            <img src={post.image_data} alt={fLabel} loading="lazy" />
                          </button>
                        )}
                        <div className="dx-catch-mini-body">
                          <strong>{f?.emoji ?? '🐟'} {fLabel}</strong>
                          <span>{post.author_name} · {new Date(post.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="dx-section-head">
              <h3>{c.fishTitle}</h3>
              <span>{c.fishSub}</span>
            </div>
            {totals.reports > 0 && (
              <p className="dx-community">
                {c.community.replace('{reports}', String(totals.reports))}
                {totals.lastCaught ? c.communityLast.replace('{when}', timeAgo(totals.lastCaught, lang)) : ''}
              </p>
            )}
            {fishRanked.length === 0 && (
              <p className="dx-empty">
                {lang === 'ar' ? 'لا توجد أنواع مسجلة لهذا المكان بعد.' : lang === 'fr' ? 'Aucune espèce correspondante pour ce spot.' : 'No species match for this spot yet.'}
              </p>
            )}

            <div className="dx-fish-desktop-split">
              {fishRanked.length > 0 && (
                <div className="dx-fish-split-main">
                  <FishRankShowcase
                    candidates={fishRanked}
                    fishList={fishList}
                    lang={lang}
                    onOpenSpecies={onOpenSpecies}
                  />
                </div>
              )}

              <div className="dx-fish-split-side">
                <LivingEcosystemCard
                  spot={displaySpot}
                  topSpecies={fishRanked[0] ? (fishById(fishList, fishRanked[0].speciesId) as any) : null}
                  swellM={m.swellWaveHeight}
                  periodS={m.swellWavePeriod}
                  windKmh={w.windSpeed}
                  tideState={String(conditions.tide?.state || 'rising')}
                  depthM={typeof (displaySpot as any).depthM === 'number' ? (displaySpot as any).depthM : null}
                  catchReports={totals.reports}
                  lang={lang}
                />
              </div>
            </div>

            {fishTop.map((cand, i) => {
              const fish = fishById(fishList, cand.speciesId);
              if (!fish) return null;
              const isTop = i === 0;
              const open = openFish === cand.speciesId || (isTop && openFish === null);
              const tier = cand.score >= 75 ? c.strong : cand.score >= 55 ? c.good : cand.score >= 35 ? c.possible : c.weak;
              const f = cand.factors;
              const chips: string[] = [];
              if (f?.swellFit) chips.push(`${t('detail.swell')} ${f.swellMin.toFixed(1)}–${f.swellMax.toFixed(1)} m`);
              if (f?.timeFit) chips.push(word(f.tod, lang));
              if (f?.tideFit) chips.push(word(f.tideState, lang));
              if (f?.monthFit) chips.push(monthShort(f.monthValue, lang));
              const ev = cand.evidence;
              return (
                <article className={`dx-fish${isTop ? ' top' : ''}${open ? ' open' : ''}`} key={cand.speciesId}>
                  <button
                    type="button"
                    className="dx-fish-head"
                    aria-expanded={open}
                    onClick={() => setOpenFish(open && !isTop ? null : isTop && openFish === cand.speciesId ? '' : cand.speciesId)}
                  >
                    <span className="dx-fish-emoji" aria-hidden="true">
                      <img
                        src={`/img/fish/${encodeURIComponent(fish.id)}.webp`}
                        alt=""
                        className="dx-fish-thumb"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                      />
                    </span>
                    <span className="dx-fish-names">
                      {isTop && <small className="dx-fish-pick">{c.topPick}</small>}
                      <strong>{fishName(fish, lang)}</strong>
                      <span>{isTop ? tier : `${tier} · ${fishAlt(fish, lang)}`}</span>
                    </span>
                    <span className="dx-fish-score" dir="ltr">
                      <strong>{cand.score}</strong>
                      <small>/100</small>
                    </span>
                  </button>
                  <div className="dx-fish-bar"><i style={{ width: `${Math.max(4, Math.min(100, cand.score))}%` }} /></div>
                  <div className="dx-fish-tags">
                    {chips.map((chip) => <span className="dx-tag" key={chip}>{chip}</span>)}
                    {ev?.adjusted
                      ? <span className="dx-tag data">{c.observed.replace('{n}', String(ev.reports))}</span>
                      : <span className="dx-tag model">{c.modelled}</span>}
                  </div>
                  {open && (
                    <div className="fish-advice dx-fish-advice">
                      <p className="dx-fish-reason">{formatSpeciesReason(cand, lang)}</p>
                      <div className="dx-advice-grid">
                        <div className="advice-row">
                          <span className="advice-label">{c.habitat}</span>
                          <p className="advice-text">{fish.habitat}</p>
                        </div>
                        <div className="advice-row">
                          <span className="advice-label">{c.depth}</span>
                          <p className="advice-text">{fish.depth}</p>
                        </div>
                        <div className="advice-row dx-advice-wide">
                          <span className="advice-label">{c.bait}</span>
                          <div className="chips">
                            {locList(fish.baits, lang).slice(0, 5).map((b: string) => (
                              <span className="chip" key={b}>{b}</span>
                            ))}
                          </div>
                        </div>
                        <div className="advice-row dx-advice-wide">
                          <span className="advice-label">{c.rig}</span>
                          <p className="advice-text">{loc(fish.rig, lang)}</p>
                        </div>
                        {fish.tip?.en && (
                          <div className="advice-row dx-advice-wide">
                            <span className="advice-label">{c.tips}</span>
                            <p className="advice-text">{loc(fish.tip, lang)}</p>
                          </div>
                        )}
                      </div>
                      <a
                        className="fish-more-link dx-more"
                        href={`/fish/${encodeURIComponent(fish.id)}`}
                        onClick={(e) => { if (onOpenSpecies) { e.preventDefault(); onOpenSpecies(fish.id); } }}
                      >
                        {c.moreInfo}
                      </a>
                    </div>
                  )}
                </article>
              );
            })}
            {fishRest.length > 0 && (
              <>
                <p className="dx-subhead">{c.moreFish}</p>
                <ul className="dx-fish-grid">
                  {fishRest.map((cand) => {
                    const fish = fishById(fishList, cand.speciesId);
                    if (!fish) return null;
                    const ev = cand.evidence;
                    return (
                      <li key={cand.speciesId}>
                        <a
                          href={`/fish/${encodeURIComponent(fish.id)}`}
                          onClick={(e) => { if (onOpenSpecies) { e.preventDefault(); onOpenSpecies(fish.id); } }}
                        >
                          <span className="dx-fish-grid-emoji" aria-hidden="true">{fish.emoji}</span>
                          <span className="dx-fish-grid-main">
                            <strong>{fishName(fish, lang)}</strong>
                            <small>{ev?.adjusted ? c.observed.replace('{n}', String(ev.reports)) : c.modelled}</small>
                          </span>
                          <span className="dx-fish-grid-score">{cand.score}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}

            <p className="dx-note">{c.evidenceNote}</p>

            <section className="dx-log">
              <button type="button" className="dx-log-toggle" aria-expanded={logOpen} onClick={() => setLogOpen((v) => !v)}>
                <span className="dx-log-ico" aria-hidden="true">📓</span>
                <span className="dx-log-main">
                  <strong>{c.logTitle}</strong>
                  <small>{c.logSub}</small>
                </span>
                <span className="dx-log-count">{catches.length > 0 ? catches.reduce((a, k) => a + k.count, 0) : '＋'}</span>
              </button>
              {logOpen && (
                <div className="dx-log-body">
                  {totals.reports > 0 && (
                    <p className="dx-community">
                      {c.community.replace('{reports}', String(totals.reports))}
                      {totals.lastCaught ? c.communityLast.replace('{when}', timeAgo(totals.lastCaught, lang)) : ''}
                    </p>
                  )}
                  <div className="dx-log-actions">
                    <button type="button" className="ghost-btn tiny accent" onClick={() => setShowCatchForm((v) => !v)}>
                      {showCatchForm ? c.cancel : c.addCatch}
                    </button>
                  </div>
                  {showCatchForm && catchForm}
                  {catchError && <p className="dx-error" role="alert">{c.saveError}{catchError}</p>}
                  {catches.length === 0 ? (
                    <p className="dx-empty">{c.noCatches}</p>
                  ) : (
                    <>
                      <ul className="dx-catch-list">
                        {catches.slice(0, 8).map((k) => {
                          const f = fishList.find((x) => x.id === k.speciesId);
                          return (
                            <li key={k.id}>
                              <span className="dx-catch-name">
                                {f ? fishName(f, lang) : k.speciesId}
                                {k.count > 1 ? <b> ×{k.count}</b> : null}
                              </span>
                              <span className="dx-catch-meta">{k.date}</span>
                              <span className="dx-catch-score">{k.predictedScore}/100</span>
                              <button
                                type="button"
                                className="dx-trash"
                                aria-label={t('btn.delete')}
                                title={t('btn.delete')}
                                onClick={async () => {
                                  const { list, error } = await deleteCatch(k.id);
                                  setCatchError(error);
                                  setCatches(list.filter((x) => x.spotId === spot.id));
                                }}
                              >
                                <TrashIcon size={13} />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                      <p className="dx-stat-line">
                        {c.myStats
                          .replace('{n}', String(catches.length))
                          .replace('{species}', String(new Set(catches.map((k) => k.speciesId)).size))
                          .replace('{avg}', String(Math.round(catches.reduce((a, k) => a + k.predictedScore, 0) / catches.length)))}
                      </p>
                    </>
                  )}
                </div>
              )}
            </section>
          </>
        )}

        {tab === 'conditions' && (
          <>
            {summary && <p className="dx-summary">{summary}</p>}

            {/* Sky and sea: wind dial beside the six live numbers. */}
            <div className="dx-sky">
              <div className="dx-sky-left">
                <WindDial deg={w.windDirection} speed={w.windSpeed} label={c.wind} />
                <p className="dx-sky-wind">
                  {c.windFrom} {compass(w.windDirection)} · {c.gust} {Math.round(w.windGusts)} {t('unit.kmh')}
                </p>
              </div>
              <div className="dx-metric-grid">
                <div className={`dx-metric${goodSwell ? ' good' : ''}`}>
                  <span>{c.swell}</span>
                  <strong>{m.swellWaveHeight.toFixed(1)}<small>{t('unit.m')}</small></strong>
                  <em>{Math.round(m.swellWavePeriod)} {t('unit.s')}</em>
                </div>
                <div className={`dx-metric${goodWaves ? ' good' : ''}`}>
                  <span>{c.waves}</span>
                  <strong>{m.waveHeight.toFixed(1)}<small>{t('unit.m')}</small></strong>
                  <em>{compass(m.waveDirection)}</em>
                </div>
                <div className={`dx-metric${goodSea ? ' good' : ''}`}>
                  <span>{c.sea}</span>
                  <strong>{m.seaSurfaceTemperature > 0 ? Math.round(m.seaSurfaceTemperature) : '–'}<small>{t('unit.c')}</small></strong>
                  <em>{c.air} {Math.round(w.temperature)}{t('unit.c')}</em>
                </div>
                <div className={`dx-metric${goodPressure ? ' good' : ''}`}>
                  <span>{c.pressure}</span>
                  <strong>{Math.round(w.pressure)}<small>{t('unit.hpa')}</small></strong>
                  <em>{c.cloud} {Math.round(w.cloudCover)}{t('unit.pct')}</em>
                </div>
                <div className={`dx-metric${goodTide ? ' good' : ''}`}>
                  <span>{c.tide}</span>
                  <strong className={`tide-${tide.state}`}>{t(`tide.${tide.state}`)}</strong>
                  <em>{tide.level.toFixed(2)} {t('unit.m')}</em>
                </div>
                <div className="dx-metric">
                  <span>{t('detail.nextHigh')}</span>
                  <strong>{tide.nextHigh ? fmtTime(tide.nextHigh.timeIso, lang) : '—'}</strong>
                  <em>{tide.nextHigh ? t('detail.inHours', { h: tide.nextHigh.hoursAway }) : ''}</em>
                </div>
              </div>
            </div>

            <section className="dx-section" aria-label={c.tide24}>
              <div className="dx-section-head">
                <h3>{c.tide24}</h3>
                <span dir="ltr">{tide.level.toFixed(2)} {t('unit.m')}</span>
              </div>
              <TideCurve values={tideValues} offset={entry.offset} label={c.tide24} />
            </section>

            <section className={`dx-safe${hazard ? ' danger' : safetyBand === 'CAUTION' ? ' caution' : ''}`} role="status">
              <div className="dx-safe-head">
                <span className="dx-safe-ico" aria-hidden="true">{safetyBand === 'SAFE' ? '✓' : '!'}</span>
                <strong>{c.safetyTitle}</strong>
                <span className="dx-safe-score">{safetyBand} · {safetyScore}/100</span>
              </div>
              {safetyTexts.length > 0 ? (
                <ul>
                  {safetyTexts.map((text, i) => <li key={i}>{text}</li>)}
                </ul>
              ) : (
                <p>{t('safety.safe')}</p>
              )}
              {hazard && <p className="safety-strong">{c.hazardText}</p>}
              {safetyNote && <p className="dx-safety-note">{safetyNote}</p>}
            </section>

            <div className="dx-limits">
              <div className={`dx-limit${m.swellWaveHeight > limits.swell ? ' over' : m.swellWaveHeight > limits.swell * 0.8 ? ' near' : ''}`}>
                <span>{c.swellNow}</span>
                <strong>{m.swellWaveHeight.toFixed(1)} <small>/ {limits.swell.toFixed(1)} m</small></strong>
              </div>
              <div className={`dx-limit${m.swellWavePeriod > limits.period ? ' over' : m.swellWavePeriod > limits.period * 0.8 ? ' near' : ''}`}>
                <span>{c.periodNow}</span>
                <strong>{Math.round(m.swellWavePeriod)} <small>/ {Math.round(limits.period)} s</small></strong>
              </div>
              <div className={`dx-limit${limits.access === 'HIGH_SURGE_RISK' ? ' near' : ''}`}>
                <span>{c.accessRisk}</span>
                <strong>{c.risk[limits.access] ?? limits.access}</strong>
              </div>
              <div className="dx-limit">
                <span>{c.bottom}</span>
                <strong>{c.seaFloor[limits.bottom] ?? limits.bottom}</strong>
              </div>
            </div>

            <div className="dx-chips">
              <span className="dx-chip-sep">{c.bestTimes}</span>
              {(displaySpot.bestTimes || []).map((bt) => <span className="chip" key={bt}>{word(bt, lang)}</span>)}
              <span className="dx-chip-sep">{c.bestTides}</span>
              {(displaySpot.bestTide || []).map((bt) => <span className="chip alt" key={bt}>{word(bt, lang)}</span>)}
            </div>

            {tip && (
              <div className="tip-box dx-tip">
                <span className="tip-title">{c.tips}</span>
                <p>{tip}</p>
              </div>
            )}

            <div className="dx-moon">
              <strong>{moon.name.replace(/_/g, ' ')}</strong>
              <span>{Math.round(moon.illumination * 100)}% {c.illumination}</span>
              {moon.springTide && <span>{c.springTide}</span>}
            </div>

            <div className="charts">
              <div className="section-line">
                <h3>{t('detail.trend')}</h3>
                <span>{c.tapBar}</span>
              </div>
              <Sparkline
                values={ws.windSpeed}
                offset={entry.offset}
                color="#38bdf8"
                label={`${t('detail.wind')} (${t('unit.kmh')})`}
                valueText={`${Math.round(w.windSpeed)} ${t('unit.kmh')}`}
                onClickOffset={onOffset}
              />
              <Sparkline
                values={ms.swellWaveHeight}
                offset={entry.offset}
                color="#2dd4bf"
                label={`${t('detail.swell')} (${t('unit.m')})`}
                valueText={`${m.swellWaveHeight.toFixed(1)} ${t('unit.m')} · ${Math.round(m.swellWavePeriod)} ${t('unit.s')}`}
                onClickOffset={onOffset}
              />
            </div>

            <WhyScore lang={lang} t={t} entry={entry} fetchedAt={iso} />

            <details className="explain-box dx-explain">
              <summary>{c.howTitle}</summary>
              <p>{c.howBody}</p>
            </details>
            <p className="safety-disclaimer">
              {t('legal.disclaimer')} <a href="/safety">{t('legal.safety')}</a>
            </p>
            <p className="dx-note">{c.sources}</p>
          </>
        )}

        {tab === 'rig' && (
          <>
            <div className="dx-section-head">
              <h3>{c.rigTitle}</h3>
              <span>{c.rigSub}</span>
            </div>

            {topFish && (
              <div className="dx-rig">
                <div className="dx-rig-head">
                  <span className="dx-rig-emoji" aria-hidden="true">{topFish.emoji}</span>
                  <span className="dx-rig-name">
                    <strong>{fishName(topFish, lang)}</strong>
                    <small>{fishAlt(topFish, lang)}</small>
                  </span>
                  <span className="dx-fish-score" dir="ltr">
                    <strong>{fishRanked[0].score}</strong>
                    <small>/100</small>
                  </span>
                </div>
                <div className="dx-rig-row">
                  <span>{c.rig}</span>
                  <p>{loc(topFish.rig, lang)}</p>
                </div>
                <div className="dx-rig-row">
                  <span>{c.bait}</span>
                  <div className="chips">
                    {locList(topFish.baits, lang).slice(0, 4).map((b: string) => (
                      <span className="chip" key={b}>{b}</span>
                    ))}
                  </div>
                </div>
                <a
                  className="dx-more"
                  href={`/fish/${encodeURIComponent(topFish.id)}`}
                  onClick={(e) => { if (onOpenSpecies) { e.preventDefault(); onOpenSpecies(topFish.id); } }}
                >
                  {c.moreInfo}
                </a>
              </div>
            )}

            <section className="dx-gear" aria-label={c.gearTitle}>
              <div className="dx-gear-head">
                <span className="dx-gear-title">
                  <strong>{c.gearTitle}</strong>
                  <small>{c.gearSub}</small>
                </span>
                <span className="dx-gear-progress">{c.gearDone.replace('{n}', String(gearDone)).replace('{total}', String(GEAR.length))}</span>
              </div>
              <ul className="dx-gear-list">
                {GEAR.map((g) => (
                  <li key={g.id} className={`dx-gear-item${gear[g.id] ? ' on' : ''}`}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={Boolean(gear[g.id])}
                      onClick={() => toggleGear(g.id)}
                    >
                      <span className="dx-gear-box" aria-hidden="true">{gear[g.id] ? '✓' : ''}</span>
                      <span className="dx-gear-label">{g[lang]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            <p className="dx-subhead">{c.prepTitle}</p>
            <div className="dx-limits">
              <div className={`dx-limit${limits.access === 'HIGH_SURGE_RISK' ? ' near' : ''}`}>
                <span>{c.accessRisk}</span>
                <strong>{c.risk[limits.access] ?? limits.access}</strong>
              </div>
              <div className="dx-limit">
                <span>{c.bottom}</span>
                <strong>{c.seaFloor[limits.bottom] ?? limits.bottom}</strong>
              </div>
              <div className={`dx-limit${m.swellWaveHeight > limits.swell ? ' over' : m.swellWaveHeight > limits.swell * 0.8 ? ' near' : ''}`}>
                <span>{c.swellNow}</span>
                <strong>{m.swellWaveHeight.toFixed(1)} <small>/ {limits.swell.toFixed(1)} m</small></strong>
              </div>
              <div className="dx-limit">
                <span>{c.bestTides}</span>
                <strong>{(displaySpot.bestTide || []).map((bt) => word(bt, lang)).join(' · ') || '—'}</strong>
              </div>
            </div>

            <div className="dx-rules">
              <strong>{c.localRules}</strong>
              <p>{lang === 'ar' ? rulesText.ar : lang === 'fr' ? rulesText.fr : rulesText.en}</p>
            </div>

            {tip && (
              <div className="tip-box dx-tip">
                <span className="tip-title">{c.tips}</span>
                <p>{tip}</p>
              </div>
            )}

            {safetyNote && <p className="dx-note">{safetyNote}</p>}
            <p className="dx-note">{c.evidenceNote}</p>
          </>
        )}
      </div>
      </div>
      </div>
      <QuickCatchModal
        open={quickCatchOpen}
        spots={allSpots && allSpots.length > 0 ? allSpots : [displaySpot]}
        lang={lang}
        initialSpotId={displaySpot.id}
        suggestedSpeciesIds={fishRanked.slice(0, 5).map((r) => r.speciesId)}
        userId={userId}
        userName={userName}
        onRequireAuth={onRequireAuth}
        onClose={() => setQuickCatchOpen(false)}
        onSaved={(newPost, storedInCloud) => {
          void loadCatches().then(setCatches);
          void fetchSpotRatingStats(displaySpot.id).then(setRatingStats);
          if (newPost && newPost.spot_id === displaySpot.id) {
            setSpotCatches((prev) => [newPost, ...prev.filter((p) => p.id !== newPost.id)].slice(0, 6));
          }
          const msg = storedInCloud
            ? (lang === 'ar' ? 'تم نشر الصيد للجميع!' : lang === 'fr' ? 'Prise publiée !' : 'Catch posted publicly!')
            : (lang === 'ar' ? 'حُفظ وسيُرفع عند عودة الإنترنت' : lang === 'fr' ? 'Enregistrée (envoi auto en ligne)' : 'Saved · will upload when online');
          setQuickCatchToast(msg);
          window.setTimeout(() => setQuickCatchToast(null), 5000);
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
    </section>
  );
}
