import { useMemo, useState } from 'react';
import type { Conditions, Lang, Spot, SpotForecast } from '../types';
import { COAST_CITIES } from '../data/moroccoZones.js';
import { compass } from '../utils/spotScorer.js';
import { swellEnergy } from '../engine/oceanState.js';
import {
  buildMonthTideTable,
  getAstroDistances,
  getBarometerSignal,
  getNextTideCountdown,
  getTideDay,
  getUpcomingMoonPhases,
  getUvLevel,
  getWaveStats,
  minToHHMM,
  predictHourlyTidesForDay,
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

type SectionFilter = 'all' | 'tides' | 'hourly' | 'solunar' | 'weather' | 'swell' | 'table';

type CoastalCity = {
  name: string;
  nameFr?: string;
  nameAr?: string;
  region?: { en: string; fr: string; ar: string };
  lat: number;
  lon: number;
  priority?: number;
};

const CITIES = COAST_CITIES as CoastalCity[];

function cityLabel(city: CoastalCity, lang: Lang): string {
  if (lang === 'ar') return city.nameAr || city.name;
  if (lang === 'fr') return city.nameFr || city.name;
  return city.name;
}

function nearestCityForSpot(spot: Spot): CoastalCity {
  let best = CITIES[0];
  let bestDist = Infinity;
  for (const c of CITIES) {
    const d = Math.hypot(spot.lat - c.lat, spot.lon - c.lon);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

const COPY = {
  en: {
    pageTitle: 'TIDES, SOLUNAR & WEATHER',
    backMap: 'Map',
    openFull: 'Open Full Tides & Solunar Page',
    cityLabel: 'City',
    subSpotLabel: 'Coastal spot',
    todayBtn: 'Today',
    pickDate: 'Pick any date',
    sections: {
      all: 'All',
      tides: 'Tides & Coeff',
      hourly: 'Hour by Hour',
      solunar: 'Solunar & Moon',
      weather: 'Weather & Barometer',
      swell: 'Swell & Water',
      table: 'Monthly Table',
    },
    quickTiles: {
      tides: { title: 'Tides', sub: 'High, low & coefficient' },
      hourly: { title: 'Whole Day (24h)', sub: 'Hour-by-hour forecast' },
      solunar: { title: 'Solunar', sub: 'Major & minor feeding' },
      weather: { title: 'Weather & Swell', sub: 'Wind, waves & pressure' },
    },
    daySummaryTitle: 'WHOLE-DAY SUMMARY',
    tempRange: 'Air Min / Max',
    maxWind: 'Peak Wind / Gusts',
    rainClouds: 'Rain / Clouds',
    tidalAmp: 'Tidal Amplitude',
    oceanCurrent: 'Sea Current',
    waveEnergyLbl: 'Wave Energy',
    foamZones: { calm: 'Calm', oxygenated: 'Oxygenated foam', heavy: 'Heavy surf', storm: 'Storm surf' },
    hourlyTitle: 'WHOLE-DAY HOURLY FORECAST (00:00 – 23:00)',
    hourlyNoteBeyond: 'Showing harmonic tides & solunar activity for this date. Live wind/rain/swell models cover the next 72 hours.',
    hourlyCols: {
      hour: 'Hour',
      tide: 'Tide',
      act: 'Bite',
      wind: 'Wind',
      swell: 'Swell',
      temp: 'Air / Rain',
      sea: 'Sea / hPa',
    },
    weatherTitle: 'WEATHER & FISHING BAROMETER',
    wind: 'Wind',
    gusts: 'Gusts',
    temp: 'Temperature',
    feelsLike: 'Feels like',
    humidity: 'Humidity',
    dewPoint: 'Dew point',
    visibility: 'Visibility',
    cloudCover: 'Cloud cover',
    rainfall: 'Rain (24h)',
    pressureTitle: 'Atmospheric Pressure (hPa)',
    baroStatus: 'Current fishing status',
    baroInfluence: 'Pressure trend influence on fish activity',
    baroExplain: {
      rising: 'Very good signal — rising pressure triggers active feeding.',
      stable: 'Normal fish activity — steady conditions along the coast.',
      falling: 'Strong bite right before a front, then fish slow down as pressure drops.',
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
    waterTitle: 'WATER TEMPERATURE, SWELL & CURRENTS',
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
    firstLight: 'First light',
    lastLight: 'Last light',
    sunrise: 'Sunrise',
    sunset: 'Sunset',
    daylight: 'Daylight',
    solarTransit: 'Solar transit',
    ruleTwelfthsTitle: 'Tidal Flow Speed (Rule of Twelfths)',
    ruleTwelfthsSub: 'Hours 3 & 4 carry 50% of total water volume — peak current & fish movement.',
    coeffTitle: 'TIDE COEFFICIENT',
    morning: 'MORNING',
    midday: 'MIDDAY',
    evening: 'EVENING',
    coeffTiers: { low: 'low', medium: 'medium', high: 'high', very_high: 'very high' },
    monthlyCoeff: 'Monthly Coefficient Progression (tap any day)',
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
    backMap: 'Carte',
    openFull: 'Ouvrir la page complète Marées & Solunaire',
    cityLabel: 'Ville',
    subSpotLabel: 'Spot côtier',
    todayBtn: "Aujourd'hui",
    pickDate: 'Choisir une date',
    sections: {
      all: 'Tout',
      tides: 'Marées & Coeff.',
      hourly: 'Heure par heure',
      solunar: 'Solunaire & Lune',
      weather: 'Météo & Baromètre',
      swell: 'Houle & Eau',
      table: 'Table du mois',
    },
    quickTiles: {
      tides: { title: 'Marées', sub: 'Pleines, basses & coeff.' },
      hourly: { title: 'Journée (24h)', sub: 'Prévisions heure par heure' },
      solunar: { title: 'Solunaire', sub: 'Périodes majeures & lune' },
      weather: { title: 'Météo & Houle', sub: 'Vent, vagues & pression' },
    },
    daySummaryTitle: 'BILAN COMPLET DE LA JOURNÉE',
    tempRange: 'Air Min / Max',
    maxWind: 'Vent Max / Rafales',
    rainClouds: 'Pluie / Nuages',
    tidalAmp: 'Marnage (amplitude)',
    oceanCurrent: 'Courant marin',
    waveEnergyLbl: 'Énergie houle',
    foamZones: { calm: 'Calme', oxygenated: 'Écume oxygénée', heavy: 'Mer formée', storm: 'Tempête' },
    hourlyTitle: 'PRÉVISIONS HEURE PAR HEURE (00:00 – 23:00)',
    hourlyNoteBeyond: 'Marées harmoniques et périodes solunaires complètes pour cette date. La météo détaillée couvre les 72 prochaines heures.',
    hourlyCols: {
      hour: 'Heure',
      tide: 'Marée',
      act: 'Activité',
      wind: 'Vent',
      swell: 'Houle',
      temp: 'Air / Pluie',
      sea: 'Mer / hPa',
    },
    weatherTitle: 'LA MÉTÉO & BAROMÈTRE DE PÊCHE',
    wind: 'Vent',
    gusts: 'Rafales',
    temp: 'Température',
    feelsLike: 'Ressenti',
    humidity: 'Humidité',
    dewPoint: 'Point de rosée',
    visibility: 'Visibilité',
    cloudCover: 'Nuages',
    rainfall: 'Pluie (24h)',
    pressureTitle: 'Pression atmosphérique (hPa)',
    baroStatus: 'État actuel pour la pêche',
    baroInfluence: 'Influence des changements de pression',
    baroExplain: {
      rising: 'Très bon signal — activité importante prévue.',
      stable: 'Activité normale des poissons le long de la côte.',
      falling: 'Bonne pêche au début, puis les poissons ralentissent si la baisse dure.',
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
    waterTitle: 'TEMPÉRATURE DE L’EAU, HOULE & COURANTS',
    waterTemp: 'Température de l’eau',
    airWater: 'Air / Eau',
    swellDir: 'Direction de la houle',
    sigHeight: 'Hauteur significative',
    wavePeriod: 'Période des vagues',
    waveFreq: 'Plus fréquente (50%)',
    waveSig: 'Significative (1 sur 7)',
    waveMax: 'Vague maximale (2× Hs / 24h)',
    tidesTitle: 'MARÉES HAUTES ET BASSES',
    highTide: 'Marée haute',
    lowTide: 'Marée basse',
    risingWord: 'monte',
    fallingWord: 'baisse',
    rising: 'La marée monte',
    falling: 'La marée baisse',
    firstLight: 'Aube civile',
    lastLight: 'Crépuscule civil',
    sunrise: 'Lever du soleil',
    sunset: 'Coucher du soleil',
    daylight: 'Durée du jour',
    solarTransit: 'Transit solaire',
    ruleTwelfthsTitle: 'Vitesse du courant (Règle des douzièmes)',
    ruleTwelfthsSub: 'Les 3e et 4e heures déplacent 50 % du volume d’eau : pic de courant et d’activité.',
    coeffTitle: 'COEFFICIENT DES MARÉES',
    morning: 'MATIN',
    midday: 'MIDI',
    evening: 'SOIR',
    coeffTiers: { low: 'bas', medium: 'moyen', high: 'haut', very_high: 'très haut' },
    monthlyCoeff: 'Évolution mensuelle du coefficient (touchez un jour)',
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
    backMap: 'الخريطة',
    openFull: 'فتح صفحة المد والجزر الكاملة',
    cityLabel: 'المدينة',
    subSpotLabel: 'نقطة الصيد',
    todayBtn: 'اليوم',
    pickDate: 'اختر أي تاريخ',
    sections: {
      all: 'الكل',
      tides: 'المد والمعامل',
      hourly: 'كل ساعة (24س)',
      solunar: 'القمر والنشاط',
      weather: 'الطقس والضغط',
      swell: 'الأمواج والماء',
      table: 'جدول الشهر',
    },
    quickTiles: {
      tides: { title: 'المد والجزر', sub: 'المد العالي والمنخفض والمعامل' },
      hourly: { title: 'اليوم كامل (24س)', sub: 'توقعات دقيقة ساعة بساعة' },
      solunar: { title: 'الفترات القمرية', sub: 'أوقات النشاط وأطوار القمر' },
      weather: { title: 'الطقس والموج', sub: 'الرياح والضغط وحرارة البحر' },
    },
    daySummaryTitle: 'ملخص اليوم الكامل',
    tempRange: 'حرارة الهواء (أدنى/أقصى)',
    maxWind: 'أقصى رياح / هبات',
    rainClouds: 'الأمطار / السحب',
    tidalAmp: 'سعة المد (الفرق)',
    oceanCurrent: 'تيار البحر',
    waveEnergyLbl: 'طاقة الموج',
    foamZones: { calm: 'هادئ', oxygenated: 'رغوة غنية بالأكسجين', heavy: 'موج قوي', storm: 'عاصفة' },
    hourlyTitle: 'توقعات اليوم ساعة بساعة (00:00 – 23:00)',
    hourlyNoteBeyond: 'تعرض المد التوافقي والفترات القمرية الكاملة لهذا التاريخ. توقعات الريح والموج المباشرة تغطي 72 ساعة القادمة.',
    hourlyCols: {
      hour: 'الساعة',
      tide: 'المد',
      act: 'النشاط',
      wind: 'الرياح',
      swell: 'الموج',
      temp: 'الهواء / المطر',
      sea: 'البحر / الضغط',
    },
    weatherTitle: 'الطقس ومقياس الضغط الجوي للصيد',
    wind: 'الرياح',
    gusts: 'هبات الرياح',
    temp: 'الحرارة',
    feelsLike: 'المحسوسة',
    humidity: 'الرطوبة',
    dewPoint: 'نقطة الندى',
    visibility: 'الرؤية',
    cloudCover: 'السحب',
    rainfall: 'الأمطار (24س)',
    pressureTitle: 'الضغط الجوي (hPa)',
    baroStatus: 'حالة الصيد الحالية',
    baroInfluence: 'تأثير تغير الضغط على نشاط الأسماك',
    baroExplain: {
      rising: 'إشارة ممتازة — ارتفاع الضغط يحفز الأسماك على التغذية.',
      stable: 'نشاط طبيعي للأسماك على طول الساحل.',
      falling: 'صيد قوي قبيل انخفاض الضغط ثم يقل النشاط تدريجياً.',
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
    waterTitle: 'حرارة المياه والأمواج والتيارات',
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
    firstLight: 'أول الضوء',
    lastLight: 'آخر الضوء',
    sunrise: 'الشروق',
    sunset: 'الغروب',
    daylight: 'ساعات النهار',
    solarTransit: 'ذروة الشمس',
    ruleTwelfthsTitle: 'سرعة تيار المد (قاعدة الأثني عشر)',
    ruleTwelfthsSub: 'الساعة 3 و 4 تنقلان 50% من حجم المياه — ذروة التيار وحركة الأسماك.',
    coeffTitle: 'معامل المد والجزر',
    morning: 'الصباح',
    midday: 'الظهر',
    evening: 'المساء',
    coeffTiers: { low: 'ضعيف', medium: 'متوسط', high: 'مرتفع', very_high: 'قوي جداً' },
    monthlyCoeff: 'تطور المعامل خلال الشهر (اضغط على أي يوم)',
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

function formatFullDate(dateStr: string, lang: Lang): string {
  const dt = new Date(`${dateStr}T12:00:00Z`);
  const loc = lang === 'ar' ? 'ar-MA' : lang === 'fr' ? 'fr-FR' : 'en-GB';
  return new Intl.DateTimeFormat(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(dt);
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

  // Map every available spot to its nearest coastal city so the user filters by City first!
  const spotsByCity = useMemo(() => {
    const map = new Map<string, Spot[]>();
    for (const c of CITIES) map.set(c.name, []);
    for (const s of spots ?? [spot]) {
      const c = nearestCityForSpot(s);
      const list = map.get(c.name);
      if (list) list.push(s);
    }
    return map;
  }, [spots, spot]);

  const activeCity = useMemo(() => nearestCityForSpot(spot), [spot]);
  const activeCitySpots = useMemo(() => spotsByCity.get(activeCity.name) ?? [spot], [spotsByCity, activeCity.name, spot]);
  const activeCityName = cityLabel(activeCity, lang);
  const activeRegionText = activeCity.region ? activeCity.region[lang] : '';

  const handleSelectCity = (cityName: string) => {
    if (!onSelectSpot) return;
    const list = spotsByCity.get(cityName);
    if (list && list.length > 0) {
      onSelectSpot(list[0]);
      return;
    }
    const city = CITIES.find((c) => c.name === cityName);
    if (city && spots && spots.length > 0) {
      let closest = spots[0];
      let best = Infinity;
      for (const s of spots) {
        const d = Math.hypot(s.lat - city.lat, s.lon - city.lon);
        if (d < best) { best = d; closest = s; }
      }
      onSelectSpot(closest);
    }
  };

  // 14-day strip: stays anchored to today when selectedDate is within [today..today+13], or centers around selectedDate when browsing any other date
  const datePills = useMemo(() => {
    const diffDays = Math.round(
      (Date.parse(`${selectedDate}T12:00:00Z`) - Date.parse(`${todayStr}T12:00:00Z`)) / 86400000,
    );
    const base = diffDays >= 0 && diffDays < 14 ? todayStr : addDaysIso(selectedDate, -3);
    return Array.from({ length: 14 }, (_, i) => addDaysIso(base, i));
  }, [todayStr, selectedDate]);

  const activeDay: TideDaySummary = useMemo(
    () => getTideDay(selectedDate, spot.lat, spot.lon, forecast),
    [selectedDate, spot.lat, spot.lon, forecast],
  );

  const hourlyTides = useMemo(
    () => predictHourlyTidesForDay(selectedDate, spot.lon),
    [selectedDate, spot.lon],
  );

  const monthTable: TideDaySummary[] = useMemo(() => {
    const [y, m] = selectedDate.split('-').map(Number);
    return buildMonthTideTable(y, m - 1, spot.lat, spot.lon, forecast);
  }, [selectedDate, spot.lat, spot.lon, forecast]);

  const upcomingPhases = useMemo(() => getUpcomingMoonPhases(selectedDate), [selectedDate]);
  const distances = useMemo(() => getAstroDistances(selectedDate), [selectedDate]);

  // Extract all hourly weather & marine data belonging to `selectedDate` (00:00..23:00)
  const dayHourly = useMemo(() => {
    const ws = forecast?.weatherSeries;
    const ms = forecast?.marineSeries;
    const wxByHour = new Map<number, number>();
    const mrByHour = new Map<number, number>();
    if (ws?.time) {
      for (let i = 0; i < ws.time.length; i++) {
        if (ws.time[i]?.startsWith(selectedDate)) {
          const hh = Number(ws.time[i].slice(11, 13));
          if (Number.isFinite(hh)) wxByHour.set(hh, i);
        }
      }
    }
    if (ms?.time) {
      for (let i = 0; i < ms.time.length; i++) {
        if (ms.time[i]?.startsWith(selectedDate)) {
          const hh = Number(ms.time[i].slice(11, 13));
          if (Number.isFinite(hh)) mrByHour.set(hh, i);
        }
      }
    }

    const rows = hourlyTides.map((ht) => {
      const wi = wxByHour.get(ht.hour);
      const mi = mrByHour.get(ht.hour);
      const minCenter = ht.hour * 60 + 30;
      const inMajor = activeDay.solunar.majors.some((wItem) => minCenter >= wItem.startMin && minCenter <= wItem.endMin);
      const inMinor = activeDay.solunar.minors.some((wItem) => minCenter >= wItem.startMin && minCenter <= wItem.endMin);
      const nearSun =
        Math.abs(minCenter - activeDay.sun.sunriseMin) <= 60 || Math.abs(minCenter - activeDay.sun.sunsetMin) <= 60;
      const fishScore = inMajor ? (nearSun ? 3 : 2) : inMinor || nearSun ? 2 : ht.state === 'rising' ? 1 : 0;

      return {
        hour: ht.hour,
        timeStr: ht.timeStr,
        tideM: ht.heightM,
        tideState: ht.state,
        inMajor,
        inMinor,
        nearSun,
        fishScore,
        hasWx: wi !== undefined,
        windKmh: wi !== undefined ? (ws!.windSpeed?.[wi] ?? null) : null,
        gustKmh: wi !== undefined ? (ws!.windGusts?.[wi] ?? null) : null,
        windDir: wi !== undefined ? (ws!.windDirection?.[wi] ?? null) : null,
        tempC: wi !== undefined ? (ws!.temperature?.[wi] ?? null) : null,
        apparentC: wi !== undefined ? (ws!.apparentTemperature?.[wi] ?? null) : null,
        humidity: wi !== undefined ? (ws!.humidity?.[wi] ?? null) : null,
        dewPoint: wi !== undefined ? (ws!.dewPoint?.[wi] ?? null) : null,
        visibility: wi !== undefined ? (ws!.visibility?.[wi] ?? null) : null,
        clouds: wi !== undefined ? (ws!.cloudCover?.[wi] ?? null) : null,
        rainMm: wi !== undefined ? (ws!.precipitation?.[wi] ?? null) : null,
        pressure: wi !== undefined ? (ws!.pressure?.[wi] ?? null) : null,
        uv: wi !== undefined ? (ws!.uvIndex?.[wi] ?? null) : null,
        swellM: mi !== undefined ? (ms!.swellWaveHeight?.[mi] ?? ms!.waveHeight?.[mi] ?? null) : null,
        waveM: mi !== undefined ? (ms!.waveHeight?.[mi] ?? null) : null,
        periodS: mi !== undefined ? (ms!.swellWavePeriod?.[mi] ?? ms!.wavePeriod?.[mi] ?? null) : null,
        swellDir: mi !== undefined ? (ms!.swellWaveDirection?.[mi] ?? ms!.waveDirection?.[mi] ?? null) : null,
        seaTempC: mi !== undefined ? (ms!.seaSurfaceTemperature?.[mi] ?? null) : null,
        currentVel: mi !== undefined ? (ms!.oceanCurrentVelocity?.[mi] ?? null) : null,
        currentDir: mi !== undefined ? (ms!.oceanCurrentDirection?.[mi] ?? null) : null,
      };
    });

    const withWx = rows.filter((r) => r.hasWx);
    const hasDayForecast = withWx.length > 0;
    const middayRow = withWx.find((r) => r.hour === 12) ?? withWx[Math.floor(withWx.length / 2)] ?? null;
    const minTemp = hasDayForecast ? Math.min(...withWx.map((r) => r.tempC ?? 99)) : null;
    const maxTemp = hasDayForecast ? Math.max(...withWx.map((r) => r.tempC ?? -99)) : null;
    const maxWind = hasDayForecast ? Math.max(...withWx.map((r) => r.windKmh ?? 0)) : null;
    const maxGust = hasDayForecast ? Math.max(...withWx.map((r) => r.gustKmh ?? 0)) : null;
    const totalRain = hasDayForecast ? withWx.reduce((a, r) => a + Math.max(0, r.rainMm ?? 0), 0) : null;
    const avgClouds = hasDayForecast ? Math.round(withWx.reduce((a, r) => a + (r.clouds ?? 0), 0) / withWx.length) : null;
    const maxUv = hasDayForecast ? Math.round(Math.max(...withWx.map((r) => r.uv ?? 0))) : null;
    const maxSwell = hasDayForecast ? Math.max(...withWx.map((r) => r.swellM ?? 0)) : null;
    const pressures = withWx.map((r) => r.pressure).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const seaTemps = withWx.map((r) => r.seaTempC).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const dayPressureTrend =
      pressures.length >= 4
        ? Number((pressures[pressures.length - 1] - pressures[Math.max(0, pressures.length - 4)]).toFixed(1))
        : null;

    return {
      rows,
      hasDayForecast,
      middayRow,
      minTemp,
      maxTemp,
      maxWind,
      maxGust,
      totalRain,
      avgClouds,
      maxUv,
      maxSwell,
      pressures,
      seaTemps,
      dayPressureTrend,
    };
  }, [forecast, selectedDate, hourlyTides, activeDay.solunar, activeDay.sun]);

  const isToday = selectedDate === todayStr;
  const w = conditions?.weather;
  const m = conditions?.marine;
  const tide = conditions?.tide;

  // Use selected day's actual forecast when switching days (instead of staying stuck on today!)
  const repWindSpeed = isToday ? (w?.windSpeed ?? dayHourly.middayRow?.windKmh ?? 0) : (dayHourly.middayRow?.windKmh ?? w?.windSpeed ?? 0);
  const repWindDir = isToday ? (w?.windDirection ?? dayHourly.middayRow?.windDir ?? 0) : (dayHourly.middayRow?.windDir ?? w?.windDirection ?? 0);
  const repWindGusts = isToday ? (w?.windGusts ?? dayHourly.maxGust ?? 0) : (dayHourly.maxGust ?? w?.windGusts ?? 0);
  const repTemp = isToday ? (w?.temperature ?? dayHourly.middayRow?.tempC ?? 18) : (dayHourly.middayRow?.tempC ?? w?.temperature ?? 18);
  const repFeels = isToday ? (w?.apparentTemperature ?? repTemp) : (dayHourly.middayRow?.apparentC ?? repTemp);
  const repHumidity = isToday ? (w?.humidity ?? 70) : (dayHourly.middayRow?.humidity ?? w?.humidity ?? 70);
  const repDew = isToday ? (w?.dewPoint ?? 12) : (dayHourly.middayRow?.dewPoint ?? w?.dewPoint ?? 12);
  const repVis = isToday ? (w?.visibility ?? 10) : (dayHourly.middayRow?.visibility ?? w?.visibility ?? 10);
  const pressureHpa = Math.round(
    isToday ? (w?.pressure ?? dayHourly.middayRow?.pressure ?? 1018) : (dayHourly.middayRow?.pressure ?? w?.pressure ?? 1018),
  );
  const pressureTrend = isToday ? (w?.pressureTrendHpa ?? 0) : (dayHourly.dayPressureTrend ?? 0);
  const baro = getBarometerSignal(pressureTrend);
  const uv = Math.round(isToday ? (w?.uvIndex ?? dayHourly.maxUv ?? 4) : (dayHourly.maxUv ?? w?.uvIndex ?? 4));
  const uvLevel = getUvLevel(uv);

  const repSwellH = isToday
    ? (m?.swellWaveHeight ?? m?.waveHeight ?? dayHourly.middayRow?.swellM ?? 1.1)
    : (dayHourly.middayRow?.swellM ?? dayHourly.maxSwell ?? m?.swellWaveHeight ?? 1.1);
  const repPeriodS = isToday
    ? (m?.swellWavePeriod ?? m?.wavePeriod ?? dayHourly.middayRow?.periodS ?? 10)
    : (dayHourly.middayRow?.periodS ?? m?.swellWavePeriod ?? 10);
  const repSwellDir = isToday
    ? (m?.swellWaveDirection ?? dayHourly.middayRow?.swellDir ?? 310)
    : (dayHourly.middayRow?.swellDir ?? m?.swellWaveDirection ?? 310);
  const repSeaTemp = isToday
    ? (m?.seaSurfaceTemperature ?? dayHourly.middayRow?.seaTempC ?? 18)
    : (dayHourly.middayRow?.seaTempC ?? m?.seaSurfaceTemperature ?? 18);
  const repCurrentVel = isToday
    ? (m?.oceanCurrentVelocity ?? dayHourly.middayRow?.currentVel ?? 0.14)
    : (dayHourly.middayRow?.currentVel ?? m?.oceanCurrentVelocity ?? 0.14);
  const repCurrentDir = isToday
    ? (m?.oceanCurrentDirection ?? dayHourly.middayRow?.currentDir ?? 210)
    : (dayHourly.middayRow?.currentDir ?? m?.oceanCurrentDirection ?? 210);

  const waveStats = getWaveStats(repSwellH);
  const waveE = swellEnergy(repSwellH, repPeriodS);
  const foamZoneKey: 'calm' | 'oxygenated' | 'heavy' | 'storm' =
    waveE >= 42 ? 'storm' : waveE >= 22 ? 'heavy' : waveE >= 7 ? 'oxygenated' : 'calm';

  const pressure24h = dayHourly.pressures.length > 0 ? dayHourly.pressures : (forecast?.weatherSeries.pressure ?? []).slice(0, 24);
  const waterTemp24h = dayHourly.seaTemps.length > 0 ? dayHourly.seaTemps : (forecast?.marineSeries.seaSurfaceTemperature ?? []).slice(0, 24);

  const nextHighEx = activeDay.extremes.find((e) => e.kind === 'high') ?? activeDay.extremes[0];
  const nextLowEx = activeDay.extremes.find((e) => e.kind === 'low') ?? activeDay.extremes[1];
  const tidalRangeM = useMemo(() => {
    if (activeDay.extremes.length < 2) return 0;
    const hs = activeDay.extremes.map((e) => e.heightM);
    return Number((Math.max(...hs) - Math.min(...hs)).toFixed(2));
  }, [activeDay.extremes]);

  const nowTimeStr = conditions?.iso
    ? conditions.iso.slice(11, 16)
    : new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Casablanca',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(new Date());
  const nowMinutes = useMemo(() => {
    const [hh, mm] = nowTimeStr.split(':').map(Number);
    return (Number.isFinite(hh) ? hh : 12) * 60 + (Number.isFinite(mm) ? mm : 0);
  }, [nowTimeStr]);

  const countdown = useMemo(
    () => (isToday ? getNextTideCountdown(activeDay.extremes, nowMinutes) : null),
    [isToday, activeDay.extremes, nowMinutes],
  );

  // Smooth 24h tide SVG curve driven directly by our 24 hourly harmonic heights
  const maxChartM = activeDay.maxHistoricalM <= 1.2 ? 1.2 : 4.8;
  const tideCurvePoints = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i < hourlyTides.length; i++) {
      const x = 18 + (i / 23) * 292;
      const y = 112 - (Math.min(maxChartM, Math.max(0, hourlyTides[i].heightM)) / maxChartM) * 96;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [hourlyTides, maxChartM]);

  const spotTitle = lang === 'ar' ? spot.nameAr : lang === 'fr' ? spot.nameFr : spot.name;
  const show = (id: SectionFilter) => section === 'all' || section === id;
  const srX = 18 + (activeDay.sun.sunriseMin / 1440) * 292;
  const ssX = 18 + (activeDay.sun.sunsetMin / 1440) * 292;
  const nowX = 18 + (nowMinutes / 1440) * 292;
  const firstLightStr = minToHHMM(activeDay.sun.sunriseMin - 28);
  const lastLightStr = minToHHMM(activeDay.sun.sunsetMin + 28);

  const countdownText = useMemo(() => {
    if (!countdown) return null;
    const hrs = Math.floor(countdown.minsLeft / 60);
    const mins = countdown.minsLeft % 60;
    const kindWord = countdown.next.kind === 'high' ? t.highTide : t.lowTide;
    if (lang === 'ar') {
      const dur = hrs > 0 ? `${hrs} س و ${mins} د` : `${mins} دقيقة`;
      return `${countdown.state === 'rising' ? 'مستوى البحر يرتفع الآن' : 'مستوى البحر ينخفض الآن'} — متبقي ${dur} حتى ${kindWord} (${countdown.next.timeStr} · ${countdown.next.heightM.toFixed(1)} م)`;
    }
    if (lang === 'fr') {
      const dur = hrs > 0 ? `${hrs} h ${String(mins).padStart(2, '0')} min` : `${mins} min`;
      return `${countdown.state === 'rising' ? 'La mer monte actuellement' : 'La mer baisse actuellement'} — ${dur} avant la ${kindWord.toLowerCase()} (${countdown.next.timeStr} · ${countdown.next.heightM.toFixed(1)} m)`;
    }
    const dur = hrs > 0 ? `${hrs}h ${String(mins).padStart(2, '0')}m` : `${mins}m`;
    return `Water is ${countdown.state} now — ${dur} until ${kindWord} (${countdown.next.timeStr} · ${countdown.next.heightM.toFixed(1)} m)`;
  }, [countdown, lang, t.highTide, t.lowTide]);

  const coeffNarrative = useMemo(() => {
    const tierWord = t.coeffTiers[activeDay.coeffTier];
    if (lang === 'ar') {
      return `معامل المد في ${activeCityName} هو ${activeDay.coeffMidday} (${tierWord}) — يبدأ صباحاً بـ ${activeDay.coeffMorning}، يصل ظهراً إلى ${activeDay.coeffMidday}، وينهي اليوم بـ ${activeDay.coeffEvening}. سعة المد اليوم ${tidalRangeM.toFixed(1)} م.`;
    }
    if (lang === 'fr') {
      return `Le coefficient de marée à ${activeCityName} est de ${activeDay.coeffMidday} (${tierWord}) — matin ${activeDay.coeffMorning}, midi ${activeDay.coeffMidday}, soir ${activeDay.coeffEvening}. Marnage prévu : ${tidalRangeM.toFixed(1)} m.`;
    }
    return `Tide coefficient in ${activeCityName} is ${activeDay.coeffMidday} (${tierWord}) — morning ${activeDay.coeffMorning}, midday ${activeDay.coeffMidday}, evening ${activeDay.coeffEvening}. Total tidal range: ${tidalRangeM.toFixed(1)} m.`;
  }, [activeCityName, activeDay, tidalRangeM, lang, t.coeffTiers]);

  const solunarVerdict = useMemo(() => {
    const act = activeDay.solunar.activity;
    const sc = activeDay.solunar.activityScore;
    if (lang === 'ar') {
      const qual = act === 'very_high' ? 'يوم ممتاز جداً للصيد' : act === 'high' ? 'يوم جيد جداً للصيد' : act === 'medium' ? 'يوم متوسط للصيد' : 'يوم هادئ للصيد';
      return `${qual} في ${activeCityName} — النشاط القمري المتوقع ${sc}/100 (${t.activityLevels[act]}).`;
    }
    if (lang === 'fr') {
      const qual = act === 'very_high' ? 'Excellente journée de pêche' : act === 'high' ? 'Très bonne journée de pêche' : act === 'medium' ? 'Journée de pêche moyenne' : 'Journée calme pour la pêche';
      return `${qual} à ${activeCityName} — activité solunaire prévue : ${sc}/100 (${t.activityLevels[act]}).`;
    }
    const qual = act === 'very_high' ? 'Excellent day for fishing' : act === 'high' ? 'Very good day for fishing' : act === 'medium' ? 'Average fishing day' : 'Quieter fishing day';
    return `${qual} in ${activeCityName} — predicted solunar fish activity ${sc}/100 (${t.activityLevels[act]}).`;
  }, [activeCityName, activeDay.solunar, lang, t.activityLevels]);

  const beginnerGuide = lang === 'ar'
    ? {
        title: `ملخص سريع · ${activeCityName}`,
        tideTip: `المد في ${activeCityName} ${activeDay.coeffMidday >= 70 ? 'قوي (تيار نشط وسمك جائع)' : activeDay.coeffMidday >= 45 ? 'متوسط (ظروف متوازنة)' : 'هادئ (مناسب للصيد الخفيف)'} · المعامل ${activeDay.coeffMidday}.`,
        bestTip: `أفضل أوقات الصيد: ساعتان قبل وبعد المد العالي${activeDay.solunar.majors[0] ? ` + الفترة القمرية الرئيسية (${activeDay.solunar.majors[0].startStr}–${activeDay.solunar.majors[0].endStr})` : ''}.`,
      }
    : lang === 'fr'
      ? {
          title: `Résumé rapide · ${activeCityName}`,
          tideTip: `Coefficient ${activeDay.coeffMidday} à ${activeCityName} : ${activeDay.coeffMidday >= 70 ? 'marée forte (courant actif, poissons en chasse)' : activeDay.coeffMidday >= 45 ? 'marée moyenne (conditions équilibrées)' : 'marée calme (idéal pêche légère)'}.`,
          bestTip: `Meilleur moment : 2 h avant et après la marée haute${activeDay.solunar.majors[0] ? ` + période majeure (${activeDay.solunar.majors[0].startStr}–${activeDay.solunar.majors[0].endStr})` : ''}.`,
        }
      : {
          title: `Quick Fishing Summary · ${activeCityName}`,
          tideTip: `Coefficient ${activeDay.coeffMidday} in ${activeCityName}: ${activeDay.coeffMidday >= 70 ? 'Strong tide (active currents, aggressive feeding)' : activeDay.coeffMidday >= 45 ? 'Moderate tide (balanced coastal conditions)' : 'Calm tide (ideal for light tackle & clear water)'}.`,
          bestTip: `Best windows: 2 hours before & after High Tide${activeDay.solunar.majors[0] ? ` + Major Solunar (${activeDay.solunar.majors[0].startStr}–${activeDay.solunar.majors[0].endStr})` : ''}.`,
        };

  return (
    <div className={`mp-wrap${compact ? ' mp-compact' : ' mp-full'}`} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {/* MareesPeche-style Cyan Top Header with CITY-FIRST Filter */}
      {!compact && (
        <header className="mp-cyan-bar">
          <div className="mp-cyan-top">
            {onBack && (
              <button type="button" className="mp-back-btn-light" onClick={onBack}>
                ← {t.backMap}
              </button>
            )}
            <div className="mp-title-block">
              <h1>{activeCityName} · {t.pageTitle}</h1>
              <p>{activeRegionText} · {formatFullDate(selectedDate, lang)}</p>
            </div>
            <div className="mp-clock-box" dir="ltr">
              <strong>{nowTimeStr}</strong>
              <small>UTC+1 · {activeCityName}</small>
            </div>
          </div>

          {/* Primary City Selector + Optional Sub-Spot Refinement */}
          {onSelectSpot && (
            <div className="mp-city-controls">
              <label className="mp-spot-select mp-city-select">
                <span>📍 {t.cityLabel}</span>
                <select
                  value={activeCity.name}
                  onChange={(e) => handleSelectCity(e.target.value)}
                  aria-label={t.cityLabel}
                >
                  {CITIES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {cityLabel(c, lang)}
                    </option>
                  ))}
                </select>
              </label>

              {activeCitySpots.length > 1 && (
                <label className="mp-spot-select mp-subspot-select">
                  <span>{t.subSpotLabel}</span>
                  <select
                    value={spot.id}
                    onChange={(e) => {
                      const found = activeCitySpots.find((s) => s.id === e.target.value);
                      if (found) onSelectSpot(found);
                    }}
                    aria-label={t.subSpotLabel}
                  >
                    {activeCitySpots.map((s) => (
                      <option key={s.id} value={s.id}>
                        {lang === 'ar' ? s.nameAr : lang === 'fr' ? s.nameFr : s.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}

          {/* 1-Tap Quick Coastal Cities Strip */}
          {onSelectSpot && (
            <div className="mp-city-chips" role="listbox" aria-label={t.cityLabel}>
              {CITIES.map((c) => {
                const active = c.name === activeCity.name;
                return (
                  <button
                    key={c.name}
                    type="button"
                    role="option"
                    aria-selected={active}
                    className={`mp-city-chip${active ? ' active' : ''}`}
                    onClick={() => handleSelectCity(c.name)}
                  >
                    {cityLabel(c, lang)}
                  </button>
                );
              })}
            </div>
          )}
        </header>
      )}

      {compact && (
        <div className="mp-compact-banner">
          <div>
            <strong>{activeCityName} · {spotTitle}</strong>
            <span> · {selectedDate}</span>
          </div>
          {onOpenFullPage && (
            <button type="button" className="mp-open-full-btn" onClick={onOpenFullPage}>
              {t.openFull} ↗
            </button>
          )}
        </div>
      )}

      {/* Any-Day Switcher Bar (Prev / Today / Calendar Date Picker / Next) */}
      <div className="mp-day-nav">
        <button
          type="button"
          className="mp-day-step"
          onClick={() => setSelectedDate(addDaysIso(selectedDate, -1))}
          aria-label="Previous day"
        >
          {lang === 'ar' ? '›' : '‹'}
        </button>
        <button
          type="button"
          className={`mp-today-btn${isToday ? ' active' : ''}`}
          onClick={() => setSelectedDate(todayStr)}
        >
          {t.todayBtn}
        </button>
        <label className="mp-date-picker-wrap">
          <span className="mp-date-picker-lbl">📅 {formatShortDate(selectedDate, lang)}</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
            aria-label={t.pickDate}
          />
        </label>
        <button
          type="button"
          className="mp-day-step"
          onClick={() => setSelectedDate(addDaysIso(selectedDate, 1))}
          aria-label="Next day"
        >
          {lang === 'ar' ? '‹' : '›'}
        </button>
      </div>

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

      {/* Quick Beginner Summary + Live Countdown */}
      <div className="mp-beginner-card">
        <strong>💡 {beginnerGuide.title}</strong>
        {countdownText && <p className="mp-countdown-line">🌊 {countdownText}</p>}
        <p>{beginnerGuide.tideTip}</p>
        <p>{beginnerGuide.bestTip}</p>
      </div>

      {/* Whole-Day At-a-Glance Strip (updates for every selected city & day) */}
      <div className="mp-day-summary-strip" aria-label={t.daySummaryTitle}>
        <div className="mp-sum-tile">
          <span>{t.tidalAmp}</span>
          <strong dir="ltr">{tidalRangeM.toFixed(1)} m</strong>
          <small>{t.coeffTitle.split(' ')[0]} {activeDay.coeffMidday}</small>
        </div>
        <div className="mp-sum-tile">
          <span>{t.tempRange}</span>
          <strong dir="ltr">
            {dayHourly.minTemp != null && dayHourly.maxTemp != null
              ? `${Math.round(dayHourly.minTemp)}° / ${Math.round(dayHourly.maxTemp)}°`
              : `${Math.round(repTemp)}°C`}
          </strong>
          <small>{t.waterTemp} {repSeaTemp.toFixed(1)}°C</small>
        </div>
        <div className="mp-sum-tile">
          <span>{t.maxWind}</span>
          <strong dir="ltr">
            {Math.round(dayHourly.maxWind ?? repWindSpeed)} / {Math.round(dayHourly.maxGust ?? repWindGusts)} km/h
          </strong>
          <small dir="ltr">{compass(repWindDir)} ({Math.round(repWindDir)}°)</small>
        </div>
        <div className="mp-sum-tile">
          <span>{t.rainClouds}</span>
          <strong dir="ltr">
            {dayHourly.totalRain != null ? `${dayHourly.totalRain.toFixed(1)} mm` : '—'}
          </strong>
          <small>{dayHourly.avgClouds != null ? `${dayHourly.avgClouds}% ${t.cloudCover}` : `UV ${uv}`}</small>
        </div>
      </div>

      {/* Color-coded 2x2 Quick-Jump Tiles */}
      <div className="mp-quick-grid">
        <button type="button" className={`mp-qtile tides${section === 'tides' ? ' active' : ''}`} onClick={() => setSection(section === 'tides' ? 'all' : 'tides')}>
          <strong>{t.quickTiles.tides.title}</strong>
          <span>{t.quickTiles.tides.sub}</span>
        </button>
        <button type="button" className={`mp-qtile swell${section === 'hourly' ? ' active' : ''}`} onClick={() => setSection(section === 'hourly' ? 'all' : 'hourly')}>
          <strong>{t.quickTiles.hourly.title}</strong>
          <span>{t.quickTiles.hourly.sub}</span>
        </button>
        <button type="button" className={`mp-qtile solunar${section === 'solunar' ? ' active' : ''}`} onClick={() => setSection(section === 'solunar' ? 'all' : 'solunar')}>
          <strong>{t.quickTiles.solunar.title}</strong>
          <span>{t.quickTiles.solunar.sub}</span>
        </button>
        <button type="button" className={`mp-qtile weather${section === 'weather' ? ' active' : ''}`} onClick={() => setSection(section === 'weather' ? 'all' : 'weather')}>
          <strong>{t.quickTiles.weather.title}</strong>
          <span>{t.quickTiles.weather.sub}</span>
        </button>
      </div>

      <div className="mp-section-tabs" role="tablist">
        {(['all', 'tides', 'hourly', 'solunar', 'weather', 'swell', 'table'] as SectionFilter[]).map((s) => (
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

      {/* 1. HIGH & LOW TIDES + ALL 4 EXTREMES + 3D CURVE + RULE OF TWELFTHS + COEFFICIENT */}
      {show('tides') && (
        <section className="mp-card">
          <div className="mp-sec-banner blue">
            <span>{t.tidesTitle} · {activeCityName}</span>
            <span className="mp-tide-state-pill">
              {(countdown?.state ?? tide?.state) === 'falling' ? t.falling : t.rising}
            </span>
          </div>

          {/* All 4 Daily Tide Extremes Cards */}
          <div className="mp-extremes-grid">
            {activeDay.extremes.map((ex, i) => (
              <div key={i} className={`mp-extreme-item ${ex.kind}`}>
                <small>{ex.kind === 'high' ? `▲ ${t.highTide}` : `▼ ${t.lowTide}`}</small>
                <strong dir="ltr">{ex.timeStr}</strong>
                <span dir="ltr">{ex.heightM.toFixed(activeDay.maxHistoricalM <= 1.2 ? 2 : 1)} m</span>
              </div>
            ))}
          </div>

          {/* Radial Tide-State Disc + Sun & Civil Twilight Times */}
          <div className="mp-tide-hero-row">
            <div className="mp-tide-disc-wrap">
              <div className="mp-disc-top" dir="ltr">
                <small>{t.highTide}</small>
                <strong>{nextHighEx?.timeStr ?? '—'}</strong>
              </div>
              <div className="mp-disc-middle">
                <span className={`mp-disc-side${(countdown?.state ?? tide?.state) !== 'falling' ? ' active' : ''}`}>{t.risingWord}</span>
                <svg viewBox="0 0 100 100" className="mp-tide-disc" aria-hidden="true">
                  <defs>
                    <linearGradient id="mpDiscGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563eb" />
                      <stop offset="100%" stopColor="#dc2626" />
                    </linearGradient>
                  </defs>
                  <circle cx="50" cy="50" r="46" fill="#cbd5e1" />
                  {(countdown?.state ?? tide?.state) === 'falling' ? (
                    <path d="M50,4 A46,46 0 0,1 50,96 Z" fill="url(#mpDiscGrad)" />
                  ) : (
                    <path d="M50,4 A46,46 0 0,0 50,96 Z" fill="url(#mpDiscGrad)" />
                  )}
                </svg>
                <span className={`mp-disc-side${(countdown?.state ?? tide?.state) === 'falling' ? ' active' : ''}`}>{t.fallingWord}</span>
              </div>
              <div className="mp-disc-bottom" dir="ltr">
                <small>{t.lowTide}</small>
                <strong>{nextLowEx?.timeStr ?? '—'}</strong>
              </div>
            </div>

            <div className="mp-sun-row mp-sun-compact">
              <div className="mp-mini-kpi">
                <span>{t.firstLight}</span>
                <strong dir="ltr">{firstLightStr}</strong>
              </div>
              <div className="mp-mini-kpi">
                <span>{t.sunrise}</span>
                <strong dir="ltr">{activeDay.sun.sunriseStr}</strong>
              </div>
              <div className="mp-mini-kpi">
                <span>{t.sunset}</span>
                <strong dir="ltr">{activeDay.sun.sunsetStr}</strong>
              </div>
              <div className="mp-mini-kpi">
                <span>{t.lastLight}</span>
                <strong dir="ltr">{lastLightStr}</strong>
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

          {/* 3D Perspective Tide Curve SVG with Daylight Shading & Live Now Marker */}
          {tideCurvePoints && (
            <div className="mp-chart-box">
              <svg viewBox="0 0 330 132" className="mp-tide-svg" aria-label={t.tidesTitle}>
                <polygon points="18,12 310,12 310,114 18,114" fill="#e5e7eb" />
                <polygon points="18,114 310,114 322,124 8,124" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="0.6" />
                <rect x={srX} y={12} width={Math.max(12, ssX - srX)} height={102} fill="#cfe8f3" opacity="0.85" />
                <text x={srX} y={9} textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#d97706">☀ {activeDay.sun.sunriseStr}</text>
                <text x={ssX} y={9} textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#d97706">☀ {activeDay.sun.sunsetStr}</text>
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const mVal = frac * maxChartM;
                  const y = 112 - frac * 96;
                  return (
                    <g key={frac}>
                      <line x1={18} y1={y} x2={310} y2={y} stroke="rgba(15,28,46,0.08)" strokeDasharray="2 2" />
                      <text x={15} y={y + 3} textAnchor="end" fontSize="7.5" fill="#475569">{mVal.toFixed(1)}</text>
                    </g>
                  );
                })}
                {isToday && (
                  <line x1={nowX} y1={12} x2={nowX} y2={114} stroke="#0f9d8a" strokeWidth="1.4" strokeDasharray="3 2" />
                )}
                <polyline fill="none" stroke="#0284c7" strokeWidth="2.6" strokeLinecap="round" points={tideCurvePoints} />
                {activeDay.extremes.map((ex, i) => {
                  const x = 18 + (ex.minutes / 1440) * 292;
                  const y = 112 - (Math.min(maxChartM, Math.max(0, ex.heightM)) / maxChartM) * 96;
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

          {/* Rule of Twelfths (6-hour Tide Current Flow Speed) */}
          <div className="mp-twelfths-box">
            <div className="mp-card-subhead">
              <h3>{t.ruleTwelfthsTitle}</h3>
              <span dir="ltr">50% @ H3–H4</span>
            </div>
            <div className="mp-twelfths-bars" dir="ltr">
              {[
                { h: 'H1', pct: 33, lbl: '1/12' },
                { h: 'H2', pct: 66, lbl: '2/12' },
                { h: 'H3', pct: 100, lbl: '3/12', peak: true },
                { h: 'H4', pct: 100, lbl: '3/12', peak: true },
                { h: 'H5', pct: 66, lbl: '2/12' },
                { h: 'H6', pct: 33, lbl: '1/12' },
              ].map((b) => (
                <div key={b.h} className={`mp-tw-col${b.peak ? ' peak' : ''}`}>
                  <small>{b.lbl}</small>
                  <div className="mp-tw-track"><i style={{ height: `${b.pct}%` }} /></div>
                  <span>{b.h}</span>
                </div>
              ))}
            </div>
            <p className="mp-note">{t.ruleTwelfthsSub}</p>
          </div>

          {/* TIDE COEFFICIENT */}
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

              <div className="mp-chart-box mp-pins-box" dir="ltr">
                <svg viewBox="0 0 340 124" className="mp-tide-svg" aria-label={t.coeffTitle}>
                  <polygon points="18,16 322,16 322,106 18,106" fill="#e5e7eb" />
                  <text x={314} y={28} textAnchor="end" fontSize="7.5" fontWeight="700" fill="#0284c7">max {activeDay.maxHistoricalM} m</text>
                  <text x={24} y={100} textAnchor="start" fontSize="7.5" fontWeight="700" fill="#dc2626">min {activeDay.minHistoricalM} m</text>
                  {activeDay.extremes.map((ex, i) => {
                    const x = 18 + (ex.minutes / 1440) * 292;
                    const y = 102 - (Math.min(maxChartM, Math.max(0.1, ex.heightM)) / maxChartM) * 74;
                    const color = ex.kind === 'high' ? '#0284c7' : '#dc2626';
                    return (
                      <g key={i}>
                        <circle cx={x} cy={y} r="12" fill={color} />
                        <circle cx={x} cy={y} r="9" fill="#fff" opacity="0.92" />
                        <text x={x} y={y + 3} textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#142230">{ex.heightM.toFixed(1)}</text>
                        <rect x={x - 14} y={ex.kind === 'high' ? y - 24 : y + 14} width="28" height="11" rx="3" fill={color} />
                        <text x={x} y={ex.kind === 'high' ? y - 16 : y + 22} textAnchor="middle" fontSize="7" fontWeight="700" fill="#fff">{ex.timeStr}</text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            <p className="mp-note">{coeffNarrative}</p>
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

      {/* 2. WHOLE-DAY HOUR-BY-HOUR FORECAST TABLE (MareesPeche style 00:00 -> 23:00) */}
      {show('hourly') && (
        <section className="mp-card">
          <div className="mp-sec-banner teal">
            <span>{t.hourlyTitle}</span>
            <span>{formatShortDate(selectedDate, lang)}</span>
          </div>
          {!dayHourly.hasDayForecast && (
            <p className="mp-note mp-hourly-info">ℹ {t.hourlyNoteBeyond}</p>
          )}
          <div className="mp-table-wrap mp-hourly-wrap">
            <table className="mp-table mp-hourly-table">
              <thead>
                <tr>
                  <th>{t.hourlyCols.hour}</th>
                  <th>{t.hourlyCols.tide}</th>
                  <th>{t.hourlyCols.act}</th>
                  <th>{t.hourlyCols.wind}</th>
                  <th>{t.hourlyCols.swell}</th>
                  <th>{t.hourlyCols.temp}</th>
                  <th>{t.hourlyCols.sea}</th>
                </tr>
              </thead>
              <tbody>
                {dayHourly.rows.map((r) => {
                  const isNowHour = isToday && r.hour === Math.floor(nowMinutes / 60);
                  return (
                    <tr
                      key={r.hour}
                      className={`${isNowHour ? 'today' : ''}${r.inMajor ? ' mp-hr-major' : r.inMinor ? ' mp-hr-minor' : ''}`}
                    >
                      <td className="mp-hr-sticky" dir="ltr">
                        <strong>{r.timeStr}</strong>
                        {r.inMajor && <span className="mp-sol-dot major" title={t.majors}>★</span>}
                        {!r.inMajor && r.inMinor && <span className="mp-sol-dot minor" title={t.minors}>●</span>}
                      </td>
                      <td dir="ltr">
                        <span className={`mp-hr-tide ${r.tideState}`}>
                          {r.tideState === 'rising' ? '▲' : '▼'} {r.tideM.toFixed(activeDay.maxHistoricalM <= 1.2 ? 2 : 1)}m
                        </span>
                      </td>
                      <td>
                        <FishIcons count={r.fishScore} gold={r.inMajor} />
                      </td>
                      <td dir="ltr">
                        {r.windKmh != null ? (
                          <div className="mp-td-tide">
                            <b>{Math.round(r.windKmh)} km/h {compass(r.windDir ?? 0)}</b>
                            <span>{t.gusts}: {Math.round(r.gustKmh ?? r.windKmh)}</span>
                          </div>
                        ) : '—'}
                      </td>
                      <td dir="ltr">
                        {r.swellM != null ? (
                          <div className="mp-td-tide">
                            <b>{r.swellM.toFixed(1)}m · {Math.round(r.periodS ?? 10)}s</b>
                            <span>{compass(r.swellDir ?? 310)}</span>
                          </div>
                        ) : '—'}
                      </td>
                      <td dir="ltr">
                        {r.tempC != null ? (
                          <div className="mp-td-tide">
                            <b>{Math.round(r.tempC)}°C</b>
                            <span>{(r.rainMm ?? 0) > 0 ? `🌧 ${(r.rainMm ?? 0).toFixed(1)}mm` : `☁ ${Math.round(r.clouds ?? 0)}%`}</span>
                          </div>
                        ) : '—'}
                      </td>
                      <td dir="ltr">
                        {r.seaTempC != null || r.pressure != null ? (
                          <div className="mp-td-tide">
                            <b>{r.seaTempC != null ? `${r.seaTempC.toFixed(1)}°C` : '—'}</b>
                            <span>{r.pressure != null ? `${Math.round(r.pressure)} hPa` : ''}</span>
                          </div>
                        ) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 3. SOLUNAR PERIODS + DAILY VERDICT + MOON PHASE + ASTRO */}
      {show('solunar') && (
        <section className="mp-card">
          <div className="mp-sec-banner gold">
            <span>{t.solunarTitle} · {activeCityName}</span>
            <FishIcons count={activityCount(activeDay.solunar.activity)} />
          </div>

          <p className="mp-verdict-banner">{solunarVerdict}</p>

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

      {/* 4. WEATHER, BAROMETER & UV */}
      {show('weather') && (
        <section className="mp-card">
          <div className="mp-sec-banner slate">
            <span>{t.weatherTitle} · {activeCityName}</span>
            <span className={`mp-baro-pill rating-${baro.rating}`}>{t.ratings[baro.rating]}</span>
          </div>

          <div className="mp-wx-grid">
            <div className="mp-mini-kpi">
              <span>{t.wind}</span>
              <strong dir="ltr">{Math.round(repWindSpeed)} km/h {compass(repWindDir)} ({Math.round(repWindDir)}°)</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.gusts}</span>
              <strong dir="ltr">{Math.round(repWindGusts)} km/h</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.temp} / {t.feelsLike}</span>
              <strong dir="ltr">{Math.round(repTemp)}°C / {Math.round(repFeels)}°C</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.humidity} / {t.dewPoint}</span>
              <strong dir="ltr">{Math.round(repHumidity)}% / {Math.round(repDew)}°C</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.visibility} / {t.cloudCover}</span>
              <strong dir="ltr">{repVis.toFixed(1)} km · {dayHourly.avgClouds ?? Math.round(w?.cloudCover ?? 25)}%</strong>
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

      {/* 5. SWELL, WAVE ENERGY, OCEAN CURRENT & WATER TEMPERATURE */}
      {show('swell') && (
        <section className="mp-card">
          <div className="mp-sec-banner teal">
            <span>{t.waterTitle} · {activeCityName}</span>
            <strong dir="ltr" className="mp-water-pill">{repSeaTemp > 0 ? `${repSeaTemp.toFixed(1)} °C` : '18.0 °C'}</strong>
          </div>

          <div className="mp-wx-grid">
            <div className="mp-mini-kpi">
              <span>{t.swellDir}</span>
              <strong dir="ltr">{compass(repSwellDir)} ({Math.round(repSwellDir)}°)</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.sigHeight} / {t.wavePeriod}</span>
              <strong dir="ltr">{waveStats.significantM.toFixed(1)} m · {Math.round(repPeriodS)} s</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.waveEnergyLbl}</span>
              <strong>{waveE} · {t.foamZones[foamZoneKey]}</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.oceanCurrent}</span>
              <strong dir="ltr">{repCurrentVel.toFixed(2)} m/s {compass(repCurrentDir)}</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.airWater}</span>
              <strong dir="ltr">{Math.round(repTemp)}°C / {Math.round(repSeaTemp)}°C</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.rainfall}</span>
              <strong dir="ltr">{dayHourly.totalRain != null ? `${dayHourly.totalRain.toFixed(1)} mm` : '0.0 mm'}</strong>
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

      {/* 6. MONTHLY TIDE TABLE */}
      {show('table') && (
        <section className="mp-card">
          <div className="mp-sec-banner cyan">
            <span>{t.tableTitle} · {activeCityName}</span>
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
                  const isTodayRow = row.dateStr === todayStr;
                  return (
                    <tr
                      key={row.dateStr}
                      className={`${isSel ? 'selected' : ''}${isTodayRow ? ' today' : ''}`}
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
