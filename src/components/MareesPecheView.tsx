import { useMemo, useState } from 'react';
import type { Conditions, Lang, Spot, SpotForecast } from '../types';
import { compass } from '../utils/spotScorer.js';
import {
  buildMonthTideTable,
  getAstroDistances,
  getBarometerSignal,
  getTideDay,
  getUpcomingMoonPhases,
  getUvLevel,
  getWaveStats,
  type ActivityLevel,
  type CoeffTier,
  type TideDaySummary,
} from '../utils/solunar';

type Props = {
  lang: Lang;
  spot: Spot;
  spots?: Spot[];
  onSelectSpot?: (spot: Spot) => void;
  forecast: SpotForecast | null;
  conditions: Conditions | null;
  compact?: boolean;
  onBack?: () => void;
  onOpenFullPage?: () => void;
};

type SectionFilter = 'all' | 'tides' | 'solunar' | 'weather' | 'swell' | 'table';

const COPY = {
  en: {
    pageTitle: 'TIDES, SOLUNAR & WEATHER',
    pageSub: 'Casablanca-Settat & Mohammedia Atlantic Coast',
    backMap: 'Map',
    openFull: 'Open Full Tides & Solunar Page',
    spotLabel: 'Station',
    sections: {
      all: 'All',
      tides: 'Tides & Coeff',
      solunar: 'Solunar & Moon',
      weather: 'Weather & Barometer',
      swell: 'Swell & Water',
      table: 'Tide Table',
    },
    quickTiles: {
      tides: { title: 'Tides', sub: 'High, low & coefficient' },
      solunar: { title: 'Solunar', sub: 'Major & minor feeding' },
      weather: { title: 'Weather', sub: 'Wind, barometer & UV' },
      swell: { title: 'Swell & Water', sub: 'Waves & sea temp' },
    },
    weatherTitle: 'WEATHER & FISHING BAROMETER',
    wind: 'Wind',
    gusts: 'Gusts',
    temp: 'Temperature',
    feelsLike: 'Feels like',
    humidity: 'Humidity',
    dewPoint: 'Dew point',
    visibility: 'Visibility',
    pressureTitle: 'Atmospheric Pressure (hPa)',
    baroStatus: 'Current fishing status',
    baroInfluence: 'Pressure trend influence on fish activity',
    baroExplain: {
      rising: 'Very good signal — rising pressure triggers active feeding.',
      stable: 'Normal fish activity — steady conditions along the coast.',
      falling: 'Good bite at first, then fish tend to slow down as pressure drops.',
    },
    trends: { rising: 'RISING', stable: 'STABLE', falling: 'FALLING' },
    ratings: { very_good: 'VERY GOOD', good: 'GOOD', poor: 'POOR' },
    uvTitle: 'Ultraviolet Index',
    uvLevels: { low: 'Low', moderate: 'Moderate', high: 'High', very_high: 'Very High', extreme: 'Extreme' },
    uvAdvice: {
      low: 'No sun protection needed for short shore sessions.',
      moderate: 'Wear a cap, sunglasses, and SPF 30+ sunscreen.',
      high: 'Wear a cap, sunglasses, and SPF 30+ sunscreen; seek shade midday.',
      very_high: 'Extra protection: UV shirt, hat, sunglasses, SPF 50+.',
      extreme: 'Extreme UV: avoid midday sun and use full SPF 50+ protection.',
    },
    waterTitle: 'WATER TEMPERATURE & SWELL',
    waterTemp: 'Sea water temp',
    airWater: 'Air / Water',
    swellDir: 'Swell direction',
    sigHeight: 'Significant height',
    wavePeriod: 'Wave period',
    waveFreq: 'Most frequent (50%)',
    waveSig: 'Significant (1 in 7 waves)',
    waveMax: 'Max wave (2× Hs / 24h)',
    tidesTitle: 'HIGH & LOW TIDES',
    highTide: 'High tide',
    lowTide: 'Low tide',
    risingWord: 'rising',
    fallingWord: 'falling',
    rising: 'Tide rising',
    falling: 'Tide falling',
    sunrise: 'Sunrise',
    sunset: 'Sunset',
    daylight: 'Daylight',
    solarTransit: 'Solar transit',
    coeffTitle: 'TIDE COEFFICIENT',
    morning: 'MORNING',
    midday: 'MIDDAY',
    evening: 'EVENING',
    maxMinRef: 'Historical Casablanca range: 4.1 m max · 0.3 m min (BMI datum)',
    coeffTiers: { low: 'low', medium: 'medium', high: 'high', very_high: 'very high' },
    monthlyCoeff: 'Monthly Coefficient Progression',
    solunarTitle: 'SOLUNAR PERIODS',
    moonrise: 'Moonrise',
    moonset: 'Moonset',
    moonTransit: 'Moon transit',
    moonUnderfoot: 'Underfoot',
    majors: 'MAJOR PERIODS',
    minors: 'MINOR PERIODS',
    majorSubAbove: 'Lunar transit (moon overhead)',
    majorSubBelow: 'Opposing transit (moon underfoot)',
    minorSubRise: 'Moonrise',
    minorSubSet: 'Moonset',
    highAct: 'HIGH ACTIVITY',
    medAct: 'MEDIUM ACTIVITY',
    moonPhaseTitle: 'MOON PHASE',
    lunarAge: 'LUNAR AGE',
    daysUnit: 'DAYS',
    illumination: 'ILLUMINATION',
    upcomingPhases: 'Upcoming Moon Phases',
    astroTitle: 'ASTRONOMICAL OBSERVATION',
    moonLabel: 'MOON',
    sunLabel: 'SUN',
    earthMoonDist: 'EARTH–MOON DISTANCE',
    earthSunDist: 'EARTH–SUN DISTANCE',
    fishActivity: 'Fish Activity',
    activityLevels: { low: 'low', medium: 'medium', high: 'high', very_high: 'very high' },
    tableTitle: 'MONTHLY TIDE TABLE',
    cols: { day: 'Day', sun: 'Sun', t1: '1st Tide', t2: '2nd Tide', t3: '3rd Tide', t4: '4th Tide', coeff: 'Coeff', act: 'Activity' },
    moonNames: {
      new: 'New Moon',
      waxing_crescent: 'Waxing Crescent',
      first_quarter: 'First Quarter',
      waxing_gibbous: 'Waxing Gibbous',
      full: 'Full Moon',
      waning_gibbous: 'Waning Gibbous',
      last_quarter: 'Last Quarter',
      waning_crescent: 'Waning Crescent',
    } as Record<string, string>,
  },
  fr: {
    pageTitle: 'MARÉES, SOLUNAIRE & MÉTÉO',
    pageSub: 'Côte Atlantique Casablanca-Settat & Mohammedia',
    backMap: 'Carte',
    openFull: 'Ouvrir la page complète Marées & Solunaire',
    spotLabel: 'Station',
    sections: {
      all: 'Tout',
      tides: 'Marées & Coeff.',
      solunar: 'Solunaire & Lune',
      weather: 'Météo & Baromètre',
      swell: 'Houle & Eau',
      table: 'Table des marées',
    },
    quickTiles: {
      tides: { title: 'Marées', sub: 'Pleines, basses & coeff.' },
      solunar: { title: 'Solunaire', sub: 'Périodes majeures & lune' },
      weather: { title: 'Météo', sub: 'Vent, baromètre & UV' },
      swell: { title: 'Houle & Eau', sub: 'Vagues & temp. mer' },
    },
    weatherTitle: 'LA MÉTÉO & BAROMÈTRE DE PÊCHE',
    wind: 'Vent',
    gusts: 'Rafales',
    temp: 'Température',
    feelsLike: 'Ressenti',
    humidity: 'Humidité',
    dewPoint: 'Point de rosée',
    visibility: 'Visibilité',
    pressureTitle: 'Pression atmosphérique (hPa)',
    baroStatus: 'État actuel pour la pêche',
    baroInfluence: 'Influence des changements de pression',
    baroExplain: {
      rising: 'Très bon signal — activité importante prévue.',
      stable: 'Activité normale des poissons le long de la côte.',
      falling: 'Bonne pêche au début, puis les poissons cessent de s’alimenter.',
    },
    trends: { rising: 'EN ASCENSION', stable: 'STABLE', falling: 'EN BAISSE' },
    ratings: { very_good: 'TRÈS BON', good: 'BON', poor: 'MAUVAIS' },
    uvTitle: 'Indice Ultraviolet',
    uvLevels: { low: 'Bas', moderate: 'Modéré', high: 'Élevé', very_high: 'Très élevé', extreme: 'Extrême' },
    uvAdvice: {
      low: 'Sortie possible sans protection solaire particulière.',
      moderate: 'Portez un chapeau, lunettes et protection solaire 30+.',
      high: 'Chapeau, lunettes et crème 30+ ; restez à l’ombre à midi.',
      very_high: 'Protection extra : T-shirt UV, chapeau, lunettes, 50+.',
      extreme: 'UV extrême : évitez les heures chaudes et appliquez 50+.',
    },
    waterTitle: 'TEMPÉRATURE DE L’EAU & HOULE',
    waterTemp: 'Température de l’eau',
    airWater: 'Air / Eau',
    swellDir: 'Direction de la houle',
    sigHeight: 'Hauteur significative',
    wavePeriod: 'Période des vagues',
    waveFreq: 'Plus fréquente (50%)',
    waveSig: 'Significative (1 sur 7)',
    waveMax: 'Vague maximale (2× Hs / 24h)',
    tidesTitle: 'MARÉES HAUTES ET BASSES',
    highTide: 'marée haute',
    lowTide: 'marée basse',
    risingWord: 'monte',
    fallingWord: 'baisse',
    rising: 'La marée monte',
    falling: 'La marée baisse',
    sunrise: 'Lever du soleil',
    sunset: 'Coucher du soleil',
    daylight: 'Durée du jour',
    solarTransit: 'Transit solaire',
    coeffTitle: 'COEFFICIENT DES MARÉES',
    morning: 'MATIN',
    midday: 'MIDI',
    evening: 'SOIR',
    maxMinRef: 'Réf. Casablanca : pleine mer max 4,1 m · basse mer min 0,3 m (BMI)',
    coeffTiers: { low: 'bas', medium: 'moyen', high: 'haut', very_high: 'très haut' },
    monthlyCoeff: 'Évolution mensuelle du coefficient',
    solunarTitle: 'PÉRIODES SOLUNAIRES',
    moonrise: 'Lever de lune',
    moonset: 'Coucher de lune',
    moonTransit: 'Transit lunaire',
    moonUnderfoot: 'Transit opposé',
    majors: 'PÉRIODES MAJEURES',
    minors: 'PÉRIODES MINEURES',
    majorSubAbove: 'Transit lunaire (lune au-dessus de nos têtes)',
    majorSubBelow: 'Transit lunaire opposé (lune sous nos pieds)',
    minorSubRise: 'Lever de la lune',
    minorSubSet: 'Coucher de la lune',
    highAct: 'ACTIVITÉ ÉLEVÉE',
    medAct: 'ACTIVITÉ MOYENNE',
    moonPhaseTitle: 'PHASE LUNAIRE',
    lunarAge: 'ÂGE LUNAIRE',
    daysUnit: 'JOURS',
    illumination: 'ILLUMINATION',
    upcomingPhases: 'Prochaines phases lunaires',
    astroTitle: 'OBSERVATION ASTRONOMIQUE',
    moonLabel: 'LUNE',
    sunLabel: 'SOLEIL',
    earthMoonDist: 'DISTANCE TERRE-LUNE',
    earthSunDist: 'DISTANCE TERRE-SOLEIL',
    fishActivity: 'Activité des poissons',
    activityLevels: { low: 'basse', medium: 'moyenne', high: 'élevée', very_high: 'très élevée' },
    tableTitle: 'TABLE DES MARÉES DU MOIS',
    cols: { day: 'Jour', sun: 'Soleil', t1: '1ère Marée', t2: '2ème Marée', t3: '3ème Marée', t4: '4ème Marée', coeff: 'Coeff.', act: 'Activité' },
    moonNames: {
      new: 'Nouvelle lune',
      waxing_crescent: 'Premier croissant',
      first_quarter: 'Premier quartier',
      waxing_gibbous: 'Lune gibbeuse',
      full: 'Pleine lune',
      waning_gibbous: 'Gibbeuse décroissante',
      last_quarter: 'Dernier quartier',
      waning_crescent: 'Dernier croissant',
    } as Record<string, string>,
  },
  ar: {
    pageTitle: 'المد والجزر والقمر والطقس',
    pageSub: 'ساحل الدار البيضاء - المحمدية الأطلسي',
    backMap: 'الخريطة',
    openFull: 'فتح صفحة المد والجزر الكاملة',
    spotLabel: 'المحطة',
    sections: {
      all: 'الكل',
      tides: 'المد والمعامل',
      solunar: 'القمر والنشاط',
      weather: 'الطقس والضغط',
      swell: 'الأمواج والماء',
      table: 'جدول المد',
    },
    quickTiles: {
      tides: { title: 'المد والجزر', sub: 'المد العالي والمنخفض والمعامل' },
      solunar: { title: 'الفترات القمرية', sub: 'أوقات النشاط والقمر' },
      weather: { title: 'الطقس', sub: 'الرياح والضغط والأشعة' },
      swell: { title: 'الأمواج والماء', sub: 'الموج وحرارة البحر' },
    },
    weatherTitle: 'الطقس ومقياس الضغط الجوي للصيد',
    wind: 'الرياح',
    gusts: 'هبات الرياح',
    temp: 'الحرارة',
    feelsLike: 'المحسوسة',
    humidity: 'الرطوبة',
    dewPoint: 'نقطة الندى',
    visibility: 'الرؤية',
    pressureTitle: 'الضغط الجوي (hPa)',
    baroStatus: 'حالة الصيد الحالية',
    baroInfluence: 'تأثير تغير الضغط على نشاط الأسماك',
    baroExplain: {
      rising: 'إشارة ممتازة — ارتفاع الضغط يحفز الأسماك على التغذية.',
      stable: 'نشاط طبيعي للأسماك على طول الساحل.',
      falling: 'صيد جيد في البداية ثم يقل نشاط الأسماك مع هبوط الضغط.',
    },
    trends: { rising: 'في ارتفاع', stable: 'مستقر', falling: 'في انخفاض' },
    ratings: { very_good: 'ممتاز', good: 'جيد', poor: 'ضعيف' },
    uvTitle: 'مؤشر الأشعة فوق البنفسجية',
    uvLevels: { low: 'منخفض', moderate: 'معتدل', high: 'مرتفع', very_high: 'مرتفع جداً', extreme: 'قصوى' },
    uvAdvice: {
      low: 'لا حاجة لحماية إضافية للرحلات القصيرة.',
      moderate: 'ارتدِ قبعة ونظارة شمسية وواقي شمس 30+.',
      high: 'قبعة ونظارة وواقي 30+ وتجنب شمس الظهيرة.',
      very_high: 'حماية إضافية: قميص واقٍ وقبعة وواقي 50+.',
      extreme: 'أشعة قصوى: تجنب ساعات الذروة واستعمل واقي 50+.',
    },
    waterTitle: 'حرارة المياه والأمواج',
    waterTemp: 'حرارة ماء البحر',
    airWater: 'الهواء / الماء',
    swellDir: 'اتجاه الموج',
    sigHeight: 'الارتفاع المؤثر',
    wavePeriod: 'فترة الموجة',
    waveFreq: 'الأكثر تكراراً (50%)',
    waveSig: 'المؤثرة (1 من كل 7)',
    waveMax: 'أقصى موجة (2× / 24س)',
    tidesTitle: 'المد العالي والمد المنخفض',
    highTide: 'المد العالي',
    lowTide: 'الجزر',
    risingWord: 'صاعد',
    fallingWord: 'نازل',
    rising: 'المد في صعود',
    falling: 'المد في نزول',
    sunrise: 'الشروق',
    sunset: 'الغروب',
    daylight: 'ساعات النهار',
    solarTransit: 'ذروة الشمس',
    coeffTitle: 'معامل المد والجزر',
    morning: 'الصباح',
    midday: 'الظهر',
    evening: 'المساء',
    maxMinRef: 'مرجع الدار البيضاء: أقصى مد 4.1 م · أدنى جزر 0.3 م',
    coeffTiers: { low: 'ضعيف', medium: 'متوسط', high: 'مرتفع', very_high: 'قوي جداً' },
    monthlyCoeff: 'تطور المعامل خلال الشهر',
    solunarTitle: 'الفترات القمرية (SOLUNAR)',
    moonrise: 'طلوع القمر',
    moonset: 'غروب القمر',
    moonTransit: 'تعامد القمر',
    moonUnderfoot: 'التعامد المقابل',
    majors: 'الفترات الرئيسية',
    minors: 'الفترات الثانوية',
    majorSubAbove: 'تعامد القمر فوقنا',
    majorSubBelow: 'التعامد المقابل تحتنا',
    minorSubRise: 'طلوع القمر',
    minorSubSet: 'غروب القمر',
    highAct: 'نشاط مرتفع',
    medAct: 'نشاط متوسط',
    moonPhaseTitle: 'أطوار القمر',
    lunarAge: 'عمر القمر',
    daysUnit: 'يوم',
    illumination: 'الإضاءة',
    upcomingPhases: 'الأطوار القادمة',
    astroTitle: 'المراقبة الفلكية',
    moonLabel: 'القمر',
    sunLabel: 'الشمس',
    earthMoonDist: 'المسافة بين الأرض والقمر',
    earthSunDist: 'المسافة بين الأرض والشمس',
    fishActivity: 'نشاط الأسماك',
    activityLevels: { low: 'منخفض', medium: 'متوسط', high: 'مرتفع', very_high: 'مرتفع جداً' },
    tableTitle: 'جدول المد الشهري',
    cols: { day: 'اليوم', sun: 'الشمس', t1: 'المد 1', t2: 'المد 2', t3: 'المد 3', t4: 'المد 4', coeff: 'المعامل', act: 'النشاط' },
    moonNames: {
      new: 'محاق',
      waxing_crescent: 'هلال متزايد',
      first_quarter: 'تربيع أول',
      waxing_gibbous: 'أحدب متزايد',
      full: 'بدر',
      waning_gibbous: 'أحدب متناقص',
      last_quarter: 'تربيع أخير',
      waning_crescent: 'هلال متناقص',
    } as Record<string, string>,
  },
};

function addDaysIso(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function formatDayPill(dateStr: string, lang: Lang): { wk: string; num: string } {
  const dt = new Date(`${dateStr}T12:00:00Z`);
  const loc = lang === 'ar' ? 'ar-MA' : lang === 'fr' ? 'fr-FR' : 'en-GB';
  const wk = new Intl.DateTimeFormat(loc, { weekday: 'short', timeZone: 'UTC' }).format(dt);
  const num = dateStr.slice(8, 10);
  return { wk, num };
}

function formatShortDate(dateStr: string, lang: Lang): string {
  const dt = new Date(`${dateStr}T12:00:00Z`);
  const loc = lang === 'ar' ? 'ar-MA' : lang === 'fr' ? 'fr-FR' : 'en-GB';
  return new Intl.DateTimeFormat(loc, { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(dt);
}

function FishIcons({ count, max = 3, gold = false }: { count: number; max?: number; gold?: boolean }) {
  return (
    <span className={`mp-fish-rating${gold ? ' gold' : ''}`} aria-label={`${count}/${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} viewBox="0 0 24 14" className={`mp-fish-ico${i < count ? ' on' : ''}`} aria-hidden="true">
          <path d="M16 7c-2.6 3.5-5.8 5-9.2 5-2.2 0-4-.8-5.3-2.5C2.8 7.8 4.6 2 6.8 2c3.4 0 6.6 1.5 9.2 5Zm0 0 5-3v6l-5-3Z" />
        </svg>
      ))}
    </span>
  );
}

function activityCount(level: ActivityLevel): number {
  if (level === 'very_high') return 3;
  if (level === 'high') return 2;
  if (level === 'medium') return 1;
  return 0;
}

function CoeffBadge({ value, tier }: { value: number; tier: CoeffTier }) {
  return <span className={`mp-coeff-badge tier-${tier}`}>{value}</span>;
}

export default function MareesPecheView({
  lang,
  spot,
  spots,
  onSelectSpot,
  forecast,
  conditions,
  compact = false,
  onBack,
  onOpenFullPage,
}: Props) {
  const t = COPY[lang] ?? COPY.en;
  const todayStr = (conditions?.iso ?? forecast?.weatherSeries.time[0] ?? new Date().toISOString()).slice(0, 10);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [section, setSection] = useState<SectionFilter>('all');

  const datePills = useMemo(() => Array.from({ length: 14 }, (_, i) => addDaysIso(todayStr, i)), [todayStr]);

  const activeDay: TideDaySummary = useMemo(
    () => getTideDay(selectedDate, spot.lat, spot.lon, forecast),
    [selectedDate, spot.lat, spot.lon, forecast],
  );

  const monthTable: TideDaySummary[] = useMemo(() => {
    const [y, m] = selectedDate.split('-').map(Number);
    return buildMonthTideTable(y, m - 1, spot.lat, spot.lon, forecast);
  }, [selectedDate, spot.lat, spot.lon, forecast]);

  const upcomingPhases = useMemo(() => getUpcomingMoonPhases(selectedDate), [selectedDate]);
  const distances = useMemo(() => getAstroDistances(selectedDate), [selectedDate]);

  const w = conditions?.weather;
  const m = conditions?.marine;
  const tide = conditions?.tide;

  const pressureHpa = Math.round(w?.pressure ?? 1022);
  const pressureTrend = w?.pressureTrendHpa ?? 0;
  const baro = getBarometerSignal(pressureTrend);
  const uv = Math.round(w?.uvIndex ?? 4);
  const uvLevel = getUvLevel(uv);
  const waveStats = getWaveStats(m?.swellWaveHeight ?? m?.waveHeight ?? 1.1);

  const pressure24h = useMemo(() => (forecast?.weatherSeries.pressure ?? []).slice(0, 24), [forecast]);
  const waterTemp24h = useMemo(() => (forecast?.marineSeries.seaSurfaceTemperature ?? []).slice(0, 24), [forecast]);

  const nextHighEx = activeDay.extremes.find((e) => e.kind === 'high') ?? activeDay.extremes[0];
  const nextLowEx = activeDay.extremes.find((e) => e.kind === 'low') ?? activeDay.extremes[1];

  const tideCurvePoints = useMemo(() => {
    const ex = activeDay.extremes;
    if (ex.length < 2) return '';
    const pts: string[] = [];
    for (let h = 0; h <= 24; h++) {
      const min = h * 60;
      let prev = ex[0];
      let next = ex[ex.length - 1];
      for (let i = 0; i < ex.length - 1; i++) {
        if (min >= ex[i].minutes && min <= ex[i + 1].minutes) {
          prev = ex[i];
          next = ex[i + 1];
          break;
        }
      }
      let val: number;
      if (min <= ex[0].minutes) val = ex[0].heightM;
      else if (min >= ex[ex.length - 1].minutes) val = ex[ex.length - 1].heightM;
      else {
        const span = Math.max(1, next.minutes - prev.minutes);
        const f = (min - prev.minutes) / span;
        val = prev.heightM + (next.heightM - prev.heightM) * ((1 - Math.cos(Math.PI * f)) / 2);
      }
      const x = 18 + (h / 24) * 292;
      const y = 112 - Math.min(4.8, Math.max(0, val)) * 20;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [activeDay.extremes]);

  const spotTitle = lang === 'ar' ? spot.nameAr : lang === 'fr' ? spot.nameFr : spot.name;
  const show = (id: SectionFilter) => section === 'all' || section === id;
  const srX = 18 + (activeDay.sun.sunriseMin / 1440) * 292;
  const ssX = 18 + (activeDay.sun.sunsetMin / 1440) * 292;
  const nowTimeStr = conditions?.iso
    ? conditions.iso.slice(11, 16)
    : new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Casablanca',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(new Date());

  const beginnerGuide = lang === 'ar'
    ? {
        title: 'دليل مبسط للمبتدئين',
        tideTip: `المد اليوم ${activeDay.coeffMidday >= 70 ? 'قوي (تيار نشط وسمك جائع)' : activeDay.coeffMidday >= 45 ? 'متوسط (ظروف متوازنة)' : 'هادئ (مناسب للصيد الخفيف)'}.`,
        bestTip: `أفضل وقت للصيد: ساعتان قبل وبعد المد العالي${activeDay.solunar.majors[0] ? ` + فترة القمر الرئيسية (${activeDay.solunar.majors[0].startStr}–${activeDay.solunar.majors[0].endStr})` : ''}.`,
      }
    : lang === 'fr'
      ? {
          title: 'Guide simple pour débutants',
          tideTip: `Coefficient ${activeDay.coeffMidday} : ${activeDay.coeffMidday >= 70 ? 'Marée forte (courant actif, poissons en chasse)' : activeDay.coeffMidday >= 45 ? 'Marée moyenne (conditions équilibrées)' : 'Marée calme (idéal pêche légère)'}.`,
          bestTip: `Meilleur moment : 2 h avant et après la marée haute${activeDay.solunar.majors[0] ? ` + période majeure (${activeDay.solunar.majors[0].startStr}–${activeDay.solunar.majors[0].endStr})` : ''}.`,
        }
      : {
          title: 'Simple Beginner Guide',
          tideTip: `Coefficient ${activeDay.coeffMidday}: ${activeDay.coeffMidday >= 70 ? 'Strong tide (active currents, fish feed aggressively)' : activeDay.coeffMidday >= 45 ? 'Moderate tide (balanced shore conditions)' : 'Calm tide (best for light tackle & clear water)'}.`,
          bestTip: `Best time to fish: 2 hours before & after High Tide${activeDay.solunar.majors[0] ? ` + Major Solunar (${activeDay.solunar.majors[0].startStr}–${activeDay.solunar.majors[0].endStr})` : ''}.`,
        };

  return (
    <div className={`mp-wrap${compact ? ' mp-compact' : ' mp-full'}`} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="mp-beginner-card">
        <strong>💡 {beginnerGuide.title}</strong>
        <p>{beginnerGuide.tideTip}</p>
        <p>{beginnerGuide.bestTip}</p>
      </div>
      {/* MareesPeche-style Cyan Top Header + Date Strip */}
      {!compact && (
        <header className="mp-cyan-bar">
          <div className="mp-cyan-top">
            {onBack && (
              <button type="button" className="mp-back-btn-light" onClick={onBack}>
                ← {t.backMap}
              </button>
            )}
            <div className="mp-title-block">
              <h1>{t.pageTitle}</h1>
              <p>{t.pageSub}</p>
            </div>
            <div className="mp-clock-box" dir="ltr">
              <strong>{nowTimeStr}</strong>
              <small>UTC+1 · {spotTitle}</small>
            </div>
            {spots && spots.length > 0 && onSelectSpot && (
              <label className="mp-spot-select">
                <span>{t.spotLabel}</span>
                <select
                  value={spot.id}
                  onChange={(e) => {
                    const found = spots.find((s) => s.id === e.target.value);
                    if (found) onSelectSpot(found);
                  }}
                >
                  {spots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {lang === 'ar' ? s.nameAr : lang === 'fr' ? s.nameFr : s.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </header>
      )}

      {compact && (
        <div className="mp-compact-banner">
          <div>
            <strong>{spotTitle}</strong>
            <span> · {selectedDate}</span>
          </div>
          {onOpenFullPage && (
            <button type="button" className="mp-open-full-btn" onClick={onOpenFullPage}>
              {t.openFull} ↗
            </button>
          )}
        </div>
      )}

      {/* 14-day horizontal calendar strip with MareesPeche yellow active pill */}
      <div className="mp-date-strip" role="listbox" aria-label="Calendar">
        {datePills.map((d) => {
          const { wk, num } = formatDayPill(d, lang);
          return (
            <button
              key={d}
              type="button"
              role="option"
              aria-selected={selectedDate === d}
              className={`mp-date-pill${selectedDate === d ? ' active' : ''}`}
              onClick={() => setSelectedDate(d)}
            >
              <small>{wk}</small>
              <strong>{num}</strong>
            </button>
          );
        })}
      </div>

      {/* Color-coded 2x2 Quick-Jump Tiles (matching MareesPeche hero grid) */}
      <div className="mp-quick-grid">
        <button type="button" className={`mp-qtile tides${section === 'tides' ? ' active' : ''}`} onClick={() => setSection(section === 'tides' ? 'all' : 'tides')}>
          <strong>{t.quickTiles.tides.title}</strong>
          <span>{t.quickTiles.tides.sub}</span>
        </button>
        <button type="button" className={`mp-qtile solunar${section === 'solunar' ? ' active' : ''}`} onClick={() => setSection(section === 'solunar' ? 'all' : 'solunar')}>
          <strong>{t.quickTiles.solunar.title}</strong>
          <span>{t.quickTiles.solunar.sub}</span>
        </button>
        <button type="button" className={`mp-qtile weather${section === 'weather' ? ' active' : ''}`} onClick={() => setSection(section === 'weather' ? 'all' : 'weather')}>
          <strong>{t.quickTiles.weather.title}</strong>
          <span>{t.quickTiles.weather.sub}</span>
        </button>
        <button type="button" className={`mp-qtile swell${section === 'swell' ? ' active' : ''}`} onClick={() => setSection(section === 'swell' ? 'all' : 'swell')}>
          <strong>{t.quickTiles.swell.title}</strong>
          <span>{t.quickTiles.swell.sub}</span>
        </button>
      </div>

      <div className="mp-section-tabs" role="tablist">
        {(['all', 'tides', 'solunar', 'weather', 'swell', 'table'] as SectionFilter[]).map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={section === s}
            className={`mp-sec-tab${section === s ? ' active' : ''}`}
            onClick={() => setSection(s)}
          >
            {t.sections[s]}
          </button>
        ))}
      </div>

      {/* 1. HIGH & LOW TIDES + RADIAL DISC + 3D PERSPECTIVE CHART + TIDE COEFFICIENT */}
      {show('tides') && (
        <section className="mp-card">
          <div className="mp-sec-banner blue">
            <span>{t.tidesTitle}</span>
            <span className="mp-tide-state-pill">{tide?.state === 'falling' ? t.falling : t.rising}</span>
          </div>

          {/* Radial Tide-State Disc + Summary */}
          <div className="mp-tide-hero-row">
            <div className="mp-tide-disc-wrap">
              <div className="mp-disc-top" dir="ltr">
                <small>{t.highTide}</small>
                <strong>{nextHighEx?.timeStr ?? '—'}</strong>
              </div>
              <div className="mp-disc-middle">
                <span className={`mp-disc-side${tide?.state !== 'falling' ? ' active' : ''}`}>{t.risingWord}</span>
                <svg viewBox="0 0 100 100" className="mp-tide-disc" aria-hidden="true">
                  <defs>
                    <linearGradient id="mpDiscGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563eb" />
                      <stop offset="100%" stopColor="#dc2626" />
                    </linearGradient>
                  </defs>
                  <circle cx="50" cy="50" r="46" fill="#cbd5e1" />
                  {tide?.state === 'falling' ? (
                    <path d="M50,4 A46,46 0 0,1 50,96 Z" fill="url(#mpDiscGrad)" />
                  ) : (
                    <path d="M50,4 A46,46 0 0,0 50,96 Z" fill="url(#mpDiscGrad)" />
                  )}
                </svg>
                <span className={`mp-disc-side${tide?.state === 'falling' ? ' active' : ''}`}>{t.fallingWord}</span>
              </div>
              <div className="mp-disc-bottom" dir="ltr">
                <small>{t.lowTide}</small>
                <strong>{nextLowEx?.timeStr ?? '—'}</strong>
              </div>
            </div>

            <div className="mp-sun-row mp-sun-compact">
              <div className="mp-mini-kpi">
                <span>{t.sunrise}</span>
                <strong dir="ltr">{activeDay.sun.sunriseStr}</strong>
              </div>
              <div className="mp-mini-kpi">
                <span>{t.sunset}</span>
                <strong dir="ltr">{activeDay.sun.sunsetStr}</strong>
              </div>
              <div className="mp-mini-kpi">
                <span>{t.daylight}</span>
                <strong dir="ltr">{activeDay.sun.daylightStr}</strong>
              </div>
              <div className="mp-mini-kpi">
                <span>{t.solarTransit}</span>
                <strong dir="ltr">{activeDay.sun.transitStr}</strong>
              </div>
            </div>
          </div>

          {/* 3D Perspective Tide Curve SVG with Daylight Shading */}
          {tideCurvePoints && (
            <div className="mp-chart-box">
              <svg viewBox="0 0 330 132" className="mp-tide-svg" aria-label={t.tidesTitle}>
                {/* 3D Perspective Back Wall & Floor */}
                <polygon points="18,12 310,12 310,114 18,114" fill="#e5e7eb" />
                <polygon points="18,114 310,114 322,124 8,124" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="0.6" />
                {/* Daylight Shaded Window */}
                <rect x={srX} y={12} width={Math.max(12, ssX - srX)} height={102} fill="#cfe8f3" opacity="0.85" />
                {/* Sunrise / Sunset Top Labels */}
                <text x={srX} y={9} textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#d97706">☀ {activeDay.sun.sunriseStr}</text>
                <text x={ssX} y={9} textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#d97706">☀ {activeDay.sun.sunsetStr}</text>
                {/* Y-axis grid */}
                {[0, 1.3, 2.5, 3.8, 5.0].map((mVal) => {
                  const y = 112 - mVal * 20;
                  return (
                    <g key={mVal}>
                      <line x1={18} y1={y} x2={310} y2={y} stroke="rgba(15,28,46,0.08)" strokeDasharray="2 2" />
                      <text x={15} y={y + 3} textAnchor="end" fontSize="7.5" fill="#475569">{mVal.toFixed(1)}</text>
                    </g>
                  );
                })}
                {/* Smooth Cyan Tide Curve */}
                <polyline fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" points={tideCurvePoints} />
                {/* High & Low Extreme Dots */}
                {activeDay.extremes.map((ex, i) => {
                  const x = 18 + (ex.minutes / 1440) * 292;
                  const y = 112 - Math.min(4.8, Math.max(0, ex.heightM)) * 20;
                  return (
                    <g key={i}>
                      <circle cx={x} cy={y} r="3.6" fill={ex.kind === 'high' ? '#0284c7' : '#dc2626'} stroke="#fff" strokeWidth="1.1" />
                      <text x={x} y={Math.max(20, y - 6)} textAnchor="middle" fontSize="8" fontWeight="800" fill={ex.kind === 'high' ? '#0369a1' : '#b91c1c'}>
                        {ex.timeStr}
                      </text>
                    </g>
                  );
                })}
                {[0, 4, 8, 12, 16, 20, 24].map((h) => (
                  <text key={h} x={18 + (h / 24) * 292} y={130} textAnchor="middle" fontSize="7.5" fill="#475569">{h}h</text>
                ))}
              </svg>
              <div className="mp-legend-row">
                <span><i className="dot high" /> {t.highTide}</span>
                <span><i className="dot low" /> {t.lowTide}</span>
                <span><i className="dot sun" /> {t.sunrise} / {t.sunset}</span>
                <span><FishIcons count={activityCount(activeDay.solunar.activity)} /> {t.fishActivity}</span>
              </div>
            </div>
          )}

          {/* TIDE COEFFICIENT: Gradient Triangle + Teardrop Height Pins + Monthly Bars */}
          <div className="mp-coeff-block">
            <div className="mp-card-subhead">
              <h3>{t.coeffTitle}</h3>
              <span className={`mp-tier-tag tier-${activeDay.coeffTier}`}>{t.coeffTiers[activeDay.coeffTier]}</span>
            </div>

            <div className="mp-coeff-hero">
              <div className="mp-tri-box">
                <svg viewBox="0 0 80 68" className="mp-tri-svg" aria-hidden="true">
                  <defs>
                    <linearGradient id="mpTriGrad" x1="0" y1="1" x2="0" y2="0">
                      <stop offset="0%" stopColor="#84cc16" />
                      <stop offset="50%" stopColor="#facc15" />
                      <stop offset="100%" stopColor="#ef4444" />
                    </linearGradient>
                  </defs>
                  <polygon points="40,4 76,64 4,64" fill="url(#mpTriGrad)" />
                </svg>
                <div className="mp-tri-nums">
                  <div><strong dir="ltr">{activeDay.coeffMorning}</strong><small>{t.morning}</small></div>
                  <span className="mp-tri-sep" />
                  <div><strong dir="ltr">{activeDay.coeffMidday}</strong><small>{t.midday}</small></div>
                  <span className="mp-tri-sep" />
                  <div><strong dir="ltr">{activeDay.coeffEvening}</strong><small>{t.evening}</small></div>
                </div>
              </div>

              {/* Teardrop Tide Height Pins Chart */}
              <div className="mp-chart-box mp-pins-box" dir="ltr">
                <svg viewBox="0 0 340 124" className="mp-tide-svg" aria-label={t.coeffTitle}>
                  <polygon points="18,16 322,16 322,106 18,106" fill="#e5e7eb" />
                  <text x={314} y={28} textAnchor="end" fontSize="7.5" fontWeight="700" fill="#0284c7">max {activeDay.maxHistoricalM} m</text>
                  <text x={24} y={100} textAnchor="start" fontSize="7.5" fontWeight="700" fill="#dc2626">min {activeDay.minHistoricalM} m</text>
                  {activeDay.extremes.map((ex, i) => {
                    const x = 18 + (ex.minutes / 1440) * 292;
                    const y = 102 - Math.min(4.5, Math.max(0.2, ex.heightM)) * 16;
                    const color = ex.kind === 'high' ? '#0284c7' : '#dc2626';
                    return (
                      <g key={i}>
                        <circle cx={x} cy={y} r="12" fill={color} />
                        <circle cx={x} cy={y} r="9" fill="#fff" opacity="0.92" />
                        <text x={x} y={y + 3} textAnchor="middle" fontSize="7.8" fontWeight="800" fill="#142230">{ex.heightM.toFixed(1)}</text>
                        <rect x={x - 14} y={ex.kind === 'high' ? y - 24 : y + 14} width="28" height="11" rx="3" fill={color} />
                        <text x={x} y={ex.kind === 'high' ? y - 16 : y + 22} textAnchor="middle" fontSize="7" fontWeight="700" fill="#fff">{ex.timeStr}</text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            <p className="mp-note">{t.maxMinRef}</p>
            <p className="mp-sublabel">{t.monthlyCoeff}</p>
            <div className="mp-month-bars" aria-label={t.monthlyCoeff}>
              {monthTable.map((d) => {
                const hPct = Math.round((d.coeffMidday / 120) * 100);
                const isSel = d.dateStr === selectedDate;
                return (
                  <button
                    key={d.dateStr}
                    type="button"
                    title={`${d.dateStr}: ${d.coeffMidday}`}
                    className={`mp-mbar tier-${d.coeffTier}${isSel ? ' active' : ''}`}
                    onClick={() => setSelectedDate(d.dateStr)}
                  >
                    <i style={{ height: `${hPct}%` }} />
                    <span>{Number(d.dateStr.slice(8))}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 2. SOLUNAR PERIODS (Dark Charcoal Panel) + MOON PHASE (Dark Card) + ASTRO */}
      {show('solunar') && (
        <section className="mp-card">
          <div className="mp-sec-banner gold">
            <span>{t.solunarTitle}</span>
            <FishIcons count={activityCount(activeDay.solunar.activity)} />
          </div>

          {/* High-Contrast Dark Charcoal Panel matching screenshot 11 */}
          <div className="mp-solunar-dark">
            <div className="mp-solunar-cols">
              <div>
                <h4>{t.majors}</h4>
                {activeDay.solunar.majors.map((wItem, idx) => (
                  <div key={idx} className="mp-solunar-row">
                    <span className="mp-sol-ring major" />
                    <div>
                      <div className="mp-sol-act">
                        <span>{t.highAct}</span>
                        <FishIcons count={2} gold />
                      </div>
                      <strong dir="ltr">{wItem.startStr} – {wItem.endStr}</strong>
                      <small>{idx === 0 ? t.majorSubAbove : t.majorSubBelow}</small>
                    </div>
                  </div>
                ))}
              </div>
              <div>
                <h4>{t.minors}</h4>
                {activeDay.solunar.minors.map((wItem, idx) => (
                  <div key={idx} className="mp-solunar-row">
                    <span className="mp-sol-ring minor" />
                    <div>
                      <div className="mp-sol-act">
                        <span>{t.medAct}</span>
                        <FishIcons count={1} gold />
                      </div>
                      <strong dir="ltr">{wItem.startStr} – {wItem.endStr}</strong>
                      <small>{idx === 0 ? t.minorSubRise : t.minorSubSet}</small>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 24h Solunar Bar Timeline */}
            <div className="mp-sol-timeline" aria-hidden="true">
              {Array.from({ length: 24 }, (_, h) => {
                const min = h * 60 + 30;
                const isMajor = activeDay.solunar.majors.some((wItem) => min >= wItem.startMin && min <= wItem.endMin);
                const isMinor = activeDay.solunar.minors.some((wItem) => min >= wItem.startMin && min <= wItem.endMin);
                const hPct = isMajor ? 92 : isMinor ? 56 : 16;
                return (
                  <div key={h} className="mp-sol-bar-col">
                    <i className={isMajor ? 'major' : isMinor ? 'minor' : ''} style={{ height: `${hPct}%` }} />
                    {h % 4 === 0 && <span>{h}h</span>}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mp-sun-row">
            <div className="mp-mini-kpi"><span>{t.moonrise}</span><strong dir="ltr">{activeDay.solunar.moonriseStr}</strong></div>
            <div className="mp-mini-kpi"><span>{t.moonset}</span><strong dir="ltr">{activeDay.solunar.moonsetStr}</strong></div>
            <div className="mp-mini-kpi"><span>{t.moonTransit}</span><strong dir="ltr">{activeDay.solunar.transitStr}</strong></div>
            <div className="mp-mini-kpi"><span>{t.moonUnderfoot}</span><strong dir="ltr">{activeDay.solunar.underfootStr}</strong></div>
          </div>

          {/* Dark Moon Phase Card (matching screenshot 13) */}
          <div className="mp-moon-dark">
            <div className="mp-moon-dark-top">
              <div className="mp-moon-orb" aria-hidden="true">
                <svg viewBox="0 0 48 48">
                  <circle cx="24" cy="24" r="20" fill="#1e293b" />
                  <circle
                    cx={24 + (1 - activeDay.solunar.illuminationPct / 100) * 16}
                    cy="24"
                    r="19"
                    fill="#f8fafc"
                    opacity={Math.max(0.18, activeDay.solunar.illuminationPct / 100)}
                  />
                </svg>
              </div>
              <div>
                <small>{t.moonPhaseTitle}</small>
                <strong>{t.moonNames[activeDay.solunar.moonName] ?? activeDay.solunar.moonName}</strong>
              </div>
            </div>
            <div className="mp-moon-gauges">
              <div className="mp-moon-gauge">
                <small>{t.lunarAge}</small>
                <div className="mp-age-ring">
                  <strong>{activeDay.solunar.phaseDays.toFixed(1)}</strong>
                  <span>{t.daysUnit}</span>
                </div>
              </div>
              <div className="mp-moon-gauge">
                <small>{t.illumination}</small>
                <div className="mp-illum-pie" style={{ background: `conic-gradient(#facc15 ${activeDay.solunar.illuminationPct}%, #475569 0)` }}>
                  <span>{activeDay.solunar.illuminationPct}%</span>
                </div>
              </div>
            </div>
          </div>

          {/* 4 Upcoming Moon Phases 2x2 Grid */}
          <p className="mp-sublabel">{t.upcomingPhases}</p>
          <div className="mp-upcoming-grid">
            {upcomingPhases.map((p) => (
              <div key={p.kind} className="mp-upcoming-item">
                <span className={`mp-phase-dot ${p.kind}`} aria-hidden="true" />
                <div>
                  <strong>{t.moonNames[p.kind]}</strong>
                  <small>{formatShortDate(p.dateStr, lang)}</small>
                </div>
              </div>
            ))}
          </div>

          {/* Earth-Moon & Earth-Sun Distances (matching screenshot 15) */}
          <div className="mp-astro-dist">
            <div className="mp-dist-col">
              <small>{t.moonLabel} · {t.earthMoonDist}</small>
              <strong dir="ltr">{distances.moonKm.toLocaleString()} km</strong>
            </div>
            <div className="mp-dist-col sun">
              <small>{t.sunLabel} · {t.earthSunDist}</small>
              <strong dir="ltr">{distances.sunKm.toLocaleString()} km</strong>
            </div>
          </div>
        </section>
      )}

      {/* 3. WEATHER, BAROMETER & UV */}
      {show('weather') && (
        <section className="mp-card">
          <div className="mp-sec-banner slate">
            <span>{t.weatherTitle}</span>
            <span className={`mp-baro-pill rating-${baro.rating}`}>{t.ratings[baro.rating]}</span>
          </div>

          <div className="mp-wx-grid">
            <div className="mp-mini-kpi">
              <span>{t.wind}</span>
              <strong dir="ltr">{Math.round(w?.windSpeed ?? 0)} km/h {compass(w?.windDirection ?? 0)} ({Math.round(w?.windDirection ?? 0)}°)</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.gusts}</span>
              <strong dir="ltr">{Math.round(w?.windGusts ?? 0)} km/h</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.temp} / {t.feelsLike}</span>
              <strong dir="ltr">{Math.round(w?.temperature ?? 0)}°C / {Math.round(w?.apparentTemperature ?? w?.temperature ?? 0)}°C</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.humidity} / {t.dewPoint}</span>
              <strong dir="ltr">{Math.round(w?.humidity ?? 70)}% / {Math.round(w?.dewPoint ?? 12)}°C</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.visibility}</span>
              <strong dir="ltr">{(w?.visibility ?? 10).toFixed(1)} km</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.pressureTitle}</span>
              <strong dir="ltr">{pressureHpa} hPa · {t.trends[baro.trend]}</strong>
            </div>
          </div>

          <div className="mp-baro-box">
            <div className="mp-baro-head">
              <span>{t.baroInfluence}</span>
              <strong>{t.trends[baro.trend]} ({pressureTrend >= 0 ? `+${pressureTrend}` : pressureTrend} hPa / 3h)</strong>
            </div>
            <p>{t.baroExplain[baro.trend]}</p>
            {pressure24h.length > 0 && (
              <div className="mp-spark-bars">
                {pressure24h.map((p, idx) => {
                  const minP = Math.min(...pressure24h) - 2;
                  const maxP = Math.max(...pressure24h) + 2;
                  const pct = Math.max(15, Math.min(100, ((p - minP) / Math.max(1, maxP - minP)) * 100));
                  return <span key={idx} title={`${idx}h: ${Math.round(p)} hPa`} style={{ height: `${pct}%` }} />;
                })}
              </div>
            )}
          </div>

          <div className="mp-uv-box">
            <div className="mp-card-subhead">
              <h3>{t.uvTitle}: {uv}</h3>
              <span className={`mp-uv-badge lvl-${uvLevel}`}>{t.uvLevels[uvLevel]}</span>
            </div>
            <div className="mp-uv-scale" aria-hidden="true">
              {Array.from({ length: 11 }, (_, i) => i + 1).map((n) => (
                <span key={n} className={`mp-uv-step uv-${n <= 2 ? 'g' : n <= 5 ? 'y' : n <= 7 ? 'o' : n <= 10 ? 'r' : 'p'}${uv >= n ? ' on' : ''}${uv === n || (n === 11 && uv >= 11) ? ' cur' : ''}`}>
                  {n === 11 ? '11+' : n}
                </span>
              ))}
            </div>
            <p className="mp-note">{t.uvAdvice[uvLevel]}</p>
          </div>
        </section>
      )}

      {/* 4. SWELL & WATER TEMPERATURE */}
      {show('swell') && (
        <section className="mp-card">
          <div className="mp-sec-banner teal">
            <span>{t.waterTitle}</span>
            <strong dir="ltr" className="mp-water-pill">{m && m.seaSurfaceTemperature > 0 ? `${m.seaSurfaceTemperature.toFixed(1)} °C` : '18.0 °C'}</strong>
          </div>

          <div className="mp-wx-grid">
            <div className="mp-mini-kpi">
              <span>{t.swellDir}</span>
              <strong dir="ltr">{compass(m?.swellWaveDirection ?? 0)} ({Math.round(m?.swellWaveDirection ?? 0)}°)</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.sigHeight}</span>
              <strong dir="ltr">{waveStats.significantM.toFixed(1)} m</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.wavePeriod}</span>
              <strong dir="ltr">{Math.round(m?.swellWavePeriod ?? m?.wavePeriod ?? 10)} s</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.airWater}</span>
              <strong dir="ltr">{Math.round(w?.temperature ?? 18)}°C / {Math.round(m?.seaSurfaceTemperature ?? 18)}°C</strong>
            </div>
          </div>

          <div className="mp-wave-stats">
            <div className="mp-wave-stat">
              <small>{t.waveFreq}</small>
              <strong dir="ltr">{waveStats.mostFrequentM.toFixed(1)} m</strong>
            </div>
            <div className="mp-wave-stat">
              <small>{t.waveSig}</small>
              <strong dir="ltr">{waveStats.significantM.toFixed(1)} m</strong>
            </div>
            <div className="mp-wave-stat warn">
              <small>{t.waveMax}</small>
              <strong dir="ltr">{waveStats.max24hM.toFixed(1)} m</strong>
            </div>
          </div>

          {waterTemp24h.length > 0 && (
            <div className="mp-spark-bars water">
              {waterTemp24h.map((wt, idx) => {
                const minT = Math.min(...waterTemp24h) - 1;
                const maxT = Math.max(...waterTemp24h) + 1;
                const pct = Math.max(20, Math.min(100, ((wt - minT) / Math.max(1, maxT - minT)) * 100));
                return <span key={idx} title={`${idx}h: ${wt.toFixed(1)}°C`} style={{ height: `${pct}%` }} />;
              })}
            </div>
          )}
        </section>
      )}

      {/* 5. MONTHLY TIDE TABLE (Striped cyan/white + lime today row + ▲/▼ + 3-fish icons) */}
      {show('table') && (
        <section className="mp-card">
          <div className="mp-sec-banner cyan">
            <span>{t.tableTitle}</span>
            <span>{selectedDate.slice(0, 7)}</span>
          </div>
          <div className="mp-table-wrap">
            <table className="mp-table">
              <thead>
                <tr>
                  <th>{t.cols.day}</th>
                  <th>{t.cols.sun}</th>
                  <th>{t.cols.t1}</th>
                  <th>{t.cols.t2}</th>
                  <th>{t.cols.t3}</th>
                  <th>{t.cols.t4}</th>
                  <th>{t.cols.coeff}</th>
                  <th>{t.cols.act}</th>
                </tr>
              </thead>
              <tbody>
                {monthTable.map((row) => {
                  const { wk, num } = formatDayPill(row.dateStr, lang);
                  const isSel = row.dateStr === selectedDate;
                  const isToday = row.dateStr === todayStr;
                  return (
                    <tr
                      key={row.dateStr}
                      className={`${isSel ? 'selected' : ''}${isToday ? ' today' : ''}`}
                      onClick={() => setSelectedDate(row.dateStr)}
                    >
                      <td><strong>{num}</strong> <small>{wk}</small></td>
                      <td dir="ltr">
                        <span className="mp-sun-tri up">▲</span>{row.sun.sunriseStr} <span className="mp-sun-tri down">▼</span>{row.sun.sunsetStr}
                      </td>
                      {[0, 1, 2, 3].map((idx) => {
                        const ex = row.extremes[idx];
                        return (
                          <td key={idx} dir="ltr" className={ex ? `tide-${ex.kind}` : ''}>
                            {ex ? (
                              <div className="mp-td-tide">
                                <b>{ex.timeStr}</b>
                                <span>{ex.kind === 'high' ? '▲' : '▼'} {ex.heightM.toFixed(1)}m</span>
                              </div>
                            ) : '—'}
                          </td>
                        );
                      })}
                      <td>
                        <div className="mp-td-coeff">
                          <CoeffBadge value={row.coeffMidday} tier={row.coeffTier} />
                          <div className="mp-coeff-bar">
                            <i className={`tier-${row.coeffTier}`} style={{ width: `${Math.min(100, Math.round((row.coeffMidday / 120) * 100))}%` }} />
                          </div>
                        </div>
                      </td>
                      <td><FishIcons count={activityCount(row.solunar.activity)} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
