import { useMemo, useState } from 'react';
import type { Conditions, Lang, Spot, SpotForecast } from '../types';
import { compass } from '../utils/spotScorer.js';
import {
  buildMonthTideTable,
  getBarometerSignal,
  getTideDay,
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

type SectionFilter = 'all' | 'weather' | 'tides' | 'solunar' | 'swell' | 'table';

const COPY = {
  en: {
    pageTitle: 'Tides, Weather & Solunar',
    pageSub: 'Casablanca-Settat & Mohammedia Atlantic Coast · Live marine & lunar tables',
    backMap: 'Map',
    openFull: 'Open Full Tides & Solunar Page',
    spotLabel: 'Location',
    sections: {
      all: 'All',
      weather: 'Weather & Barometer',
      tides: 'Tides & Coeff',
      solunar: 'Solunar & Moon',
      swell: 'Swell & Water',
      table: 'Tide Table',
    },
    weatherTitle: 'Weather & Fishing Barometer',
    wind: 'Wind',
    gusts: 'Gusts',
    temp: 'Temperature',
    feelsLike: 'Feels like',
    humidity: 'Humidity',
    dewPoint: 'Dew point',
    visibility: 'Visibility',
    pressureTitle: 'Fishing Barometer (hPa)',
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
    waterTitle: 'Water & Swell',
    waterTemp: 'Sea water temp',
    airWater: 'Air / Water',
    swellDir: 'Swell direction',
    sigHeight: 'Significant height',
    wavePeriod: 'Wave period',
    waveFreq: 'Most frequent (50%)',
    waveSig: 'Significant (1 in 7 waves)',
    waveMax: 'Max wave (2× Hs / 24h)',
    tidesTitle: 'High & Low Tides',
    highTide: 'High Tide',
    lowTide: 'Low Tide',
    rising: 'Tide rising',
    falling: 'Tide falling',
    sunrise: 'Sunrise',
    sunset: 'Sunset',
    daylight: 'Daylight',
    solarTransit: 'Solar transit',
    coeffTitle: 'Tide Coefficient',
    morning: 'Morning',
    midday: 'Midday',
    evening: 'Evening',
    maxMinRef: 'Historical Casablanca range: 4.1 m max · 0.3 m min (BMI datum)',
    coeffTiers: { low: 'Low (Neap)', medium: 'Medium', high: 'High', very_high: 'Very High (Spring)' },
    monthlyCoeff: 'Monthly Coefficient Progression',
    solunarTitle: 'Solunar Periods & Moon',
    moonrise: 'Moonrise',
    moonset: 'Moonset',
    moonTransit: 'Moon transit',
    moonUnderfoot: 'Underfoot',
    majors: 'Major Periods (2h)',
    minors: 'Minor Periods (1h)',
    illumination: 'Illumination',
    fishActivity: 'Fish Activity',
    activityLevels: { low: 'Low', medium: 'Medium', high: 'High', very_high: 'Very High' },
    tableTitle: 'Monthly Tide Table',
    cols: { day: 'Day', moon: 'Moon', sun: 'Sun', t1: '1st Tide', t2: '2nd Tide', t3: '3rd Tide', t4: '4th Tide', coeff: 'Coeff', act: 'Activity' },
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
    pageTitle: 'Marées, Météo & Solunaire',
    pageSub: 'Côte Atlantique Casablanca-Settat & Mohammedia · Tables marines et lunaires',
    backMap: 'Carte',
    openFull: 'Ouvrir la page complète Marées & Solunaire',
    spotLabel: 'Zone',
    sections: {
      all: 'Tout',
      weather: 'Météo & Baromètre',
      tides: 'Marées & Coeff.',
      solunar: 'Solunaire & Lune',
      swell: 'Houle & Eau',
      table: 'Table des marées',
    },
    weatherTitle: 'La Météo & Baromètre de pêche',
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
    waterTitle: 'Température de l’eau & Houle',
    waterTemp: 'Température de l’eau',
    airWater: 'Air / Eau',
    swellDir: 'Direction de la houle',
    sigHeight: 'Hauteur significative',
    wavePeriod: 'Période des vagues',
    waveFreq: 'Plus fréquente (50%)',
    waveSig: 'Significative (1 sur 7)',
    waveMax: 'Vague maximale (2× Hs / 24h)',
    tidesTitle: 'Marées hautes et basses',
    highTide: 'Marée haute',
    lowTide: 'Marée basse',
    rising: 'La marée monte',
    falling: 'La marée baisse',
    sunrise: 'Lever du soleil',
    sunset: 'Coucher du soleil',
    daylight: 'Durée du jour',
    solarTransit: 'Transit solaire',
    coeffTitle: 'Coefficient des marées',
    morning: 'Matin',
    midday: 'Midi',
    evening: 'Soir',
    maxMinRef: 'Réf. Casablanca : pleine mer max 4,1 m · basse mer min 0,3 m (BMI)',
    coeffTiers: { low: 'Bas (Mortes-eaux)', medium: 'Moyen', high: 'Haut', very_high: 'Très haut (Vives-eaux)' },
    monthlyCoeff: 'Évolution mensuelle du coefficient',
    solunarTitle: 'Périodes solunaires & Lune',
    moonrise: 'Lever de lune',
    moonset: 'Coucher de lune',
    moonTransit: 'Transit lunaire',
    moonUnderfoot: 'Nadir lunaire',
    majors: 'Périodes majeures (2h)',
    minors: 'Périodes mineures (1h)',
    illumination: 'Illumination',
    fishActivity: 'Activité des poissons',
    activityLevels: { low: 'Basse', medium: 'Moyenne', high: 'Élevée', very_high: 'Très élevée' },
    tableTitle: 'Table des marées du mois',
    cols: { day: 'Jour', moon: 'Lune', sun: 'Soleil', t1: '1ère Marée', t2: '2ème Marée', t3: '3ème Marée', t4: '4ème Marée', coeff: 'Coeff.', act: 'Activité' },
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
    pageTitle: 'المد والجزر والطقس والقمر',
    pageSub: 'ساحل الدار البيضاء - المحمدية الأطلسي · جداول بحرية وفلكية مباشرة',
    backMap: 'الخريطة',
    openFull: 'فتح صفحة المد والجزر الكاملة',
    spotLabel: 'الموقع',
    sections: {
      all: 'الكل',
      weather: 'الطقس والضغط',
      tides: 'المد والمعامل',
      solunar: 'القمر والنشاط',
      swell: 'الأمواج والماء',
      table: 'جدول المد',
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
    lowTide: 'الجزر (منخفض)',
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
    coeffTiers: { low: 'ضعيف (ماء ميت)', medium: 'متوسط', high: 'مرتفع', very_high: 'قوي جداً (ماء حي)' },
    monthlyCoeff: 'تطور المعامل خلال الشهر',
    solunarTitle: 'الفترات القمرية (Solunar) والقمر',
    moonrise: 'طلوع القمر',
    moonset: 'غروب القمر',
    moonTransit: 'تعامد القمر',
    moonUnderfoot: 'مقابل التعامد',
    majors: 'الفترات الرئيسية (ساعتان)',
    minors: 'الفترات الثانوية (ساعة)',
    illumination: 'الإضاءة',
    fishActivity: 'نشاط الأسماك',
    activityLevels: { low: 'منخفض', medium: 'متوسط', high: 'مرتفع', very_high: 'مرتفع جداً' },
    tableTitle: 'جدول المد الشهري',
    cols: { day: 'اليوم', moon: 'القمر', sun: 'الشمس', t1: 'المد 1', t2: 'المد 2', t3: 'المد 3', t4: 'المد 4', coeff: 'المعامل', act: 'النشاط' },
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

function ActivityBadge({ level, label }: { level: ActivityLevel; label: string }) {
  return <span className={`mp-act-badge lvl-${level}`}>{label}</span>;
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

  const w = conditions?.weather;
  const m = conditions?.marine;
  const tide = conditions?.tide;

  const pressureHpa = Math.round(w?.pressure ?? 1022);
  const pressureTrend = w?.pressureTrendHpa ?? 0;
  const baro = getBarometerSignal(pressureTrend);
  const uv = Math.round(w?.uvIndex ?? 4);
  const uvLevel = getUvLevel(uv);
  const waveStats = getWaveStats(m?.swellWaveHeight ?? m?.waveHeight ?? 1.1);

  const pressure24h = useMemo(() => {
    const arr = forecast?.weatherSeries.pressure ?? [];
    return arr.slice(0, 24);
  }, [forecast]);

  const waterTemp24h = useMemo(() => {
    const arr = forecast?.marineSeries.seaSurfaceTemperature ?? [];
    return arr.slice(0, 24);
  }, [forecast]);

  const tideCurvePoints = useMemo(() => {
    const ex = activeDay.extremes;
    if (ex.length < 2) return '';
    // Build smooth 25-point curve across 0..1440 min
    const pts: string[] = [];
    for (let h = 0; h <= 24; h++) {
      const min = h * 60;
      // Cosine interpolation between nearest extremes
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
      if (min <= ex[0].minutes) {
        val = ex[0].heightM;
      } else if (min >= ex[ex.length - 1].minutes) {
        val = ex[ex.length - 1].heightM;
      } else {
        const span = Math.max(1, next.minutes - prev.minutes);
        const f = (min - prev.minutes) / span;
        val = prev.heightM + (next.heightM - prev.heightM) * ((1 - Math.cos(Math.PI * f)) / 2);
      }
      const x = (h / 24) * 320;
      const y = 104 - Math.min(4.5, Math.max(0, val)) * 20;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [activeDay.extremes]);

  const spotTitle = lang === 'ar' ? spot.nameAr : lang === 'fr' ? spot.nameFr : spot.name;
  const show = (id: SectionFilter) => section === 'all' || section === id;

  return (
    <div className={`mp-wrap${compact ? ' mp-compact' : ' mp-full'}`} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {!compact && (
        <header className="mp-top-header">
          <div className="mp-top-row">
            {onBack && (
              <button type="button" className="mp-back-btn" onClick={onBack}>
                ← {t.backMap}
              </button>
            )}
            <div className="mp-title-block">
              <h1>{t.pageTitle}</h1>
              <p>{t.pageSub}</p>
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

      {compact && onOpenFullPage && (
        <div className="mp-compact-banner">
          <div>
            <strong>{spotTitle}</strong>
            <span> · {selectedDate}</span>
          </div>
          <button type="button" className="mp-open-full-btn" onClick={onOpenFullPage}>
            {t.openFull} ↗
          </button>
        </div>
      )}

      {/* 14-day horizontal calendar strip */}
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

      {/* Section filter tabs */}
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

      {/* 1. TIDES & COEFFICIENT */}
      {show('tides') && (
        <section className="mp-card">
          <div className="mp-card-head">
            <h2>{t.tidesTitle}</h2>
            <span className="mp-tide-state-pill">
              {tide?.state === 'falling' ? t.falling : t.rising}
            </span>
          </div>

          <div className="mp-sun-row">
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

          {/* Tide Extremes */}
          <div className="mp-extremes-grid">
            {activeDay.extremes.map((ex, i) => (
              <div key={i} className={`mp-extreme-item ${ex.kind}`}>
                <small>{ex.kind === 'high' ? t.highTide : t.lowTide}</small>
                <strong dir="ltr">{ex.timeStr}</strong>
                <span dir="ltr">{ex.heightM.toFixed(1)} m</span>
              </div>
            ))}
          </div>

          {/* Interactive 24h Tide Curve + Solunar Bands */}
          {tideCurvePoints && (
            <div className="mp-chart-box">
              <svg viewBox="0 0 320 120" className="mp-tide-svg" aria-label={t.tidesTitle}>
                <defs>
                  <linearGradient id="mpTideGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0b8778" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#0b8778" stopOpacity="0.03" />
                  </linearGradient>
                </defs>
                {/* Solunar Major Bands */}
                {activeDay.solunar.majors.map((maj, idx) => {
                  const x1 = Math.max(0, (maj.startMin / 1440) * 320);
                  const wPx = Math.max(10, ((maj.endMin - maj.startMin) / 1440) * 320);
                  return <rect key={idx} x={x1} y={0} width={wPx} height={106} fill="rgba(16, 185, 129, 0.14)" />;
                })}
                {/* Grid lines */}
                {[20, 45, 70, 95].map((y) => (
                  <line key={y} x1={0} y1={y} x2={320} y2={y} stroke="rgba(15,28,46,0.07)" strokeDasharray="3 3" />
                ))}
                {/* Tide Curve */}
                <polygon
                  points={`0,110 ${tideCurvePoints} 320,110`}
                  fill="url(#mpTideGrad)"
                />
                <polyline
                  fill="none"
                  stroke="#0b8778"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  points={tideCurvePoints}
                />
                {/* Extreme dots */}
                {activeDay.extremes.map((ex, i) => {
                  const x = (ex.minutes / 1440) * 320;
                  const y = 104 - Math.min(4.5, Math.max(0, ex.heightM)) * 20;
                  return (
                    <g key={i}>
                      <circle cx={x} cy={y} r="3.8" fill={ex.kind === 'high' ? '#0b8778' : '#0284c7'} stroke="#fff" strokeWidth="1.2" />
                      <text x={x} y={Math.max(11, y - 7)} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#162432">
                        {ex.timeStr}
                      </text>
                    </g>
                  );
                })}
                {/* Hour axis */}
                {[0, 6, 12, 18, 24].map((h) => (
                  <text key={h} x={Math.min(308, Math.max(10, (h / 24) * 320))} y={118} textAnchor="middle" fontSize="8.5" fill="#607080">
                    {h}h
                  </text>
                ))}
              </svg>
            </div>
          )}

          {/* Tide Coefficient */}
          <div className="mp-coeff-block">
            <div className="mp-card-subhead">
              <h3>{t.coeffTitle}</h3>
              <span className={`mp-tier-tag tier-${activeDay.coeffTier}`}>{t.coeffTiers[activeDay.coeffTier]}</span>
            </div>
            <div className="mp-coeff-row">
              <div className="mp-coeff-cell">
                <span>{t.morning} (00h)</span>
                <CoeffBadge value={activeDay.coeffMorning} tier={activeDay.coeffTier} />
              </div>
              <div className="mp-coeff-cell">
                <span>{t.midday} (12h)</span>
                <CoeffBadge value={activeDay.coeffMidday} tier={activeDay.coeffTier} />
              </div>
              <div className="mp-coeff-cell">
                <span>{t.evening} (00h)</span>
                <CoeffBadge value={activeDay.coeffEvening} tier={activeDay.coeffTier} />
              </div>
            </div>
            <p className="mp-note">{t.maxMinRef}</p>

            {/* Monthly Coefficient Bars */}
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

      {/* 2. SOLUNAR & MOON */}
      {show('solunar') && (
        <section className="mp-card">
          <div className="mp-card-head">
            <h2>{t.solunarTitle}</h2>
            <ActivityBadge level={activeDay.solunar.activity} label={t.activityLevels[activeDay.solunar.activity]} />
          </div>

          <div className="mp-moon-hero">
            <div className="mp-moon-orb" aria-hidden="true">
              <svg viewBox="0 0 48 48">
                <circle cx="24" cy="24" r="20" fill="#1e293b" />
                <circle
                  cx={24 + (1 - activeDay.solunar.illuminationPct / 100) * 16}
                  cy="24"
                  r="19"
                  fill="#fef08a"
                  opacity={Math.max(0.15, activeDay.solunar.illuminationPct / 100)}
                />
              </svg>
            </div>
            <div className="mp-moon-meta">
              <strong>{t.moonNames[activeDay.solunar.moonName] ?? activeDay.solunar.moonName}</strong>
              <span>{t.illumination}: {activeDay.solunar.illuminationPct}% · {t.fishActivity}: {activeDay.solunar.activityScore}/100</span>
            </div>
          </div>

          <div className="mp-sun-row">
            <div className="mp-mini-kpi">
              <span>{t.moonrise}</span>
              <strong dir="ltr">{activeDay.solunar.moonriseStr}</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.moonset}</span>
              <strong dir="ltr">{activeDay.solunar.moonsetStr}</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.moonTransit}</span>
              <strong dir="ltr">{activeDay.solunar.transitStr}</strong>
            </div>
            <div className="mp-mini-kpi">
              <span>{t.moonUnderfoot}</span>
              <strong dir="ltr">{activeDay.solunar.underfootStr}</strong>
            </div>
          </div>

          <div className="mp-solunar-windows">
            <div className="mp-win-col">
              <h4>{t.majors}</h4>
              {activeDay.solunar.majors.map((wItem, idx) => (
                <div key={idx} className="mp-win-pill major" dir="ltr">
                  <strong>{wItem.startStr} – {wItem.endStr}</strong>
                  <small>★ {wItem.peakStr}</small>
                </div>
              ))}
            </div>
            <div className="mp-win-col">
              <h4>{t.minors}</h4>
              {activeDay.solunar.minors.map((wItem, idx) => (
                <div key={idx} className="mp-win-pill minor" dir="ltr">
                  <strong>{wItem.startStr} – {wItem.endStr}</strong>
                  <small>• {wItem.peakStr}</small>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3. WEATHER, BAROMETER & UV */}
      {show('weather') && (
        <section className="mp-card">
          <div className="mp-card-head">
            <h2>{t.weatherTitle}</h2>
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
                <span key={n} className={`mp-uv-step${uv >= n ? ' on' : ''}${uv === n || (n === 11 && uv >= 11) ? ' cur' : ''}`}>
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
          <div className="mp-card-head">
            <h2>{t.waterTitle}</h2>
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

      {/* 5. MONTHLY TIDE TABLE */}
      {show('table') && (
        <section className="mp-card">
          <div className="mp-card-head">
            <h2>{t.tableTitle}</h2>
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
                  return (
                    <tr
                      key={row.dateStr}
                      className={isSel ? 'selected' : ''}
                      onClick={() => setSelectedDate(row.dateStr)}
                    >
                      <td><strong>{num}</strong> <small>{wk}</small></td>
                      <td dir="ltr">{row.sun.sunriseStr} / {row.sun.sunsetStr}</td>
                      {[0, 1, 2, 3].map((idx) => {
                        const ex = row.extremes[idx];
                        return (
                          <td key={idx} dir="ltr" className={ex ? `tide-${ex.kind}` : ''}>
                            {ex ? (
                              <>
                                <b>{ex.timeStr}</b> <small>{ex.heightM.toFixed(1)}m</small>
                              </>
                            ) : '—'}
                          </td>
                        );
                      })}
                      <td><CoeffBadge value={row.coeffMidday} tier={row.coeffTier} /></td>
                      <td><ActivityBadge level={row.solunar.activity} label={t.activityLevels[row.solunar.activity]} /></td>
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
