import type { Lang, Spot } from '../types';

export type BaitGroup = {
  id: string;
  codes: string;
  image: string;
  name: Record<Lang, string>;
  matchKeywords: string[];
  bestTerrain: Array<'rocky' | 'sandy' | 'port' | 'estuary' | 'mixed'>;
};

export const MOROCCAN_BAIT_GROUPS: BaitGroup[] = [
  {
    id: 'pastes',
    codes: 'BT-01 – BT-04',
    image: '/img/baits/01_pelote_and_sardine_BT01-BT04.webp',
    name: {
      en: 'Pelote & Sardine Paste',
      fr: 'Pelote & Pâte à la sardine',
      ar: 'بيلوطة وعجينة السردين',
    },
    matchKeywords: ['algae', 'seaweed', 'detritus', 'plant', 'omnivore', 'herbivore', 'plankt', 'bread'],
    bestTerrain: ['rocky', 'port'],
  },
  {
    id: 'crustaceans',
    codes: 'BT-05 – BT-09',
    image: '/img/baits/02_crab_and_shrimp_BT05-BT09.webp',
    name: {
      en: 'Crab & Shrimp',
      fr: 'Crabe & Crevette',
      ar: 'السلطعون والروبيان',
    },
    matchKeywords: ['crab', 'shrimp', 'prawn', 'crustace', 'amphipod', 'isopod', 'lobster', 'decapod'],
    bestTerrain: ['rocky', 'estuary', 'port'],
  },
  {
    id: 'worms',
    codes: 'BT-10 – BT-13',
    image: '/img/baits/03_bibi_and_ragworm_BT10-BT13.webp',
    name: {
      en: 'Bibi & Marine Worms',
      fr: 'Bibi & Vers marins',
      ar: 'بيبي وديدان البحر',
    },
    matchKeywords: ['worm', 'polychaete', 'annelid', 'nematode', 'benthic', 'sand'],
    bestTerrain: ['sandy', 'estuary', 'mixed'],
  },
  {
    id: 'shellfish',
    codes: 'BT-14 – BT-18',
    image: '/img/baits/04_mussel_razorclam_urchin_BT14-BT18.webp',
    name: {
      en: 'Mussel, Razor Clam & Urchin',
      fr: 'Moule, Couteau & Oursin',
      ar: 'بوزروك، كوطو وقنفذ البحر',
    },
    matchKeywords: ['mussel', 'clam', 'bivalve', 'mollusc', 'snail', 'gastropod', 'urchin', 'shell', 'barnacle', 'echinoderm', 'limpet'],
    bestTerrain: ['rocky', 'sandy'],
  },
  {
    id: 'cephalopods',
    codes: 'BT-19 – BT-21',
    image: '/img/baits/05_squid_and_octopus_BT19-BT21.webp',
    name: {
      en: 'Squid, Cuttlefish & Octopus',
      fr: 'Calamar, Seiche & Poulpe',
      ar: 'الكلامار، السيبيا والأخطبوط',
    },
    matchKeywords: ['squid', 'cuttlefish', 'octopus', 'cephalopod'],
    bestTerrain: ['rocky', 'sandy', 'port'],
  },
  {
    id: 'baitfish',
    codes: 'BT-22',
    image: '/img/baits/06_sardine_and_mackerel_BT22.webp',
    name: {
      en: 'Sardine, Mackerel & Live Mullet',
      fr: 'Sardine, Maquereau & Mulet vif',
      ar: 'السردين، الماكريل والبوري الحي',
    },
    matchKeywords: ['fish', 'sardine', 'anchov', 'herring', 'mullet', 'mackerel', 'pisciv', 'predator'],
    bestTerrain: ['rocky', 'sandy', 'port', 'estuary'],
  },
];

export type TerrainKind = 'rocky' | 'sandy' | 'port' | 'estuary' | 'mixed';

export interface TerrainFingerprint {
  kind: TerrainKind;
  label: Record<Lang, string>;
  waveEnergy: number; // H^2 * T
  foamZone: 'calm' | 'oxygenated' | 'heavy' | 'storm';
  clarity: 'clear' | 'mixed' | 'murky';
  depthM: number | null;
}

export interface LivingPulse {
  id: string;
  tone: 'good' | 'warn' | 'info';
  label: Record<Lang, string>;
}

export interface LivingSnapshot {
  terrain: TerrainFingerprint;
  pulses: LivingPulse[];
  recommendedBaits: Array<BaitGroup & { score: number }>;
  confidence: 'verified' | 'high' | 'moderate' | 'low';
  blankCount: number;
}

const BLANKS_KEY = 'masyad_blank_reports_v1';

export function getLocalBlankCount(spotId: string): number {
  try {
    const raw = localStorage.getItem(BLANKS_KEY);
    if (!raw) return 0;
    const map = JSON.parse(raw) as Record<string, string[]>;
    return (map[spotId] || []).length;
  } catch {
    return 0;
  }
}

export function logLocalBlankReport(spotId: string): number {
  try {
    const raw = localStorage.getItem(BLANKS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
    const list = map[spotId] || [];
    const updated = [...list.slice(-49), new Date().toISOString()];
    map[spotId] = updated;
    localStorage.setItem(BLANKS_KEY, JSON.stringify(map));
    return updated.length;
  } catch {
    return 0;
  }
}

export function classifySpotTerrain(
  spot: Spot,
  swellM: number,
  periodS: number,
  windKmh: number,
  depthM: number | null
): TerrainFingerprint {
  const t = `${spot.type || ''} ${spot.name || ''}`.toLowerCase();
  let kind: TerrainKind = 'mixed';
  if (/port|jetty|harbor|marina|pier|digue|jetée/.test(t)) kind = 'port';
  else if (/estuar|lagoon|oued|river|mouth|embouchure/.test(t)) kind = 'estuary';
  else if (Boolean(spot.rocky) || /rock|reef|cliff|point|cap|roche|falaise/.test(t)) kind = 'rocky';
  else if (/beach|sand|plage|surf|dune/.test(t)) kind = 'sandy';

  const labelMap: Record<TerrainKind, Record<Lang, string>> = {
    rocky: { en: 'Rocky Reef & Ledge', fr: 'Roche & Récif', ar: 'صخور وشعاب' },
    sandy: { en: 'Sandy Surf Beach', fr: 'Plage de sable & surf', ar: 'شاطئ رملي وأمواج' },
    port: { en: 'Port / Jetty Structure', fr: 'Port & Digues', ar: 'ميناء وحاجز صخري' },
    estuary: { en: 'Estuary / Oued Mouth', fr: 'Estuaire / Embouchure', ar: 'مصب وادٍ / لاغون' },
    mixed: { en: 'Mixed Coastal Bottom', fr: 'Fond mixte côtier', ar: 'قاع ساحلي مختلط' },
  };

  const h = Math.max(0, Number.isFinite(swellM) ? swellM : 0.8);
  const p = Math.max(4, Number.isFinite(periodS) ? periodS : 8);
  const waveEnergy = Number((h * h * p).toFixed(1));

  const foamZone: TerrainFingerprint['foamZone'] =
    waveEnergy >= 42 ? 'storm' : waveEnergy >= 22 ? 'heavy' : waveEnergy >= 7 ? 'oxygenated' : 'calm';

  const clarity: TerrainFingerprint['clarity'] =
    kind === 'estuary' || (kind === 'sandy' && waveEnergy >= 18) || windKmh >= 28
      ? 'murky'
      : waveEnergy >= 10 || windKmh >= 18
        ? 'mixed'
        : 'clear';

  return {
    kind,
    label: labelMap[kind],
    waveEnergy,
    foamZone,
    clarity,
    depthM,
  };
}

export function matchMoroccanBaits(
  species: Record<string, any> | null | undefined,
  terrainKind: TerrainKind
): Array<BaitGroup & { score: number }> {
  const text = [
    ...(Array.isArray(species?.preyItems) ? species!.preyItems : []),
    species?.dietType || '',
    species?.appCard?.whatItEats || '',
    species?.habitat || '',
  ]
    .join(' ')
    .toLowerCase();

  return MOROCCAN_BAIT_GROUPS.map((group) => {
    let score = 20;
    for (const kw of group.matchKeywords) {
      if (text.includes(kw)) score += 28;
    }
    if (group.bestTerrain.includes(terrainKind)) score += 18;
    return { ...group, score: Math.min(100, score) };
  })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

export function computeLivingSnapshot(params: {
  spot: Spot;
  topSpecies?: Record<string, any> | null;
  swellM: number;
  periodS: number;
  windKmh: number;
  tideState: string;
  depthM: number | null;
  catchReports: number;
  pressureTrendHpa?: number | null;
  hour?: number;
}): LivingSnapshot {
  const {
    spot,
    topSpecies,
    swellM,
    periodS,
    windKmh,
    tideState,
    depthM,
    catchReports,
    pressureTrendHpa,
  } = params;

  const terrain = classifySpotTerrain(spot, swellM, periodS, windKmh, depthM);
  const pulses: LivingPulse[] = [];

  // 1. Oxygenated white-water / Ecume pulse
  if (terrain.foamZone === 'oxygenated') {
    pulses.push({
      id: 'ecume',
      tone: 'good',
      label: {
        en: 'Foam Zone Active · Oxygenated water attracts predators',
        fr: 'Zone d’écume active · Eau oxygénée favorable',
        ar: 'منطقة الرغوة نشطة · ماء غني بالأكسجين يجذب الأسماك',
      },
    });
  } else if (terrain.foamZone === 'storm') {
    pulses.push({
      id: 'storm',
      tone: 'warn',
      label: {
        en: 'High Swell Energy · Dangerous surge on rocks',
        fr: 'Forte énergie de houle · Danger sur les rochers',
        ar: 'طاقة موج عالية · خطر على الصخور',
      },
    });
  } else if (terrain.foamZone === 'calm') {
    pulses.push({
      id: 'calm',
      tone: 'info',
      label: {
        en: 'Calm & Clear · Light leaders & natural presentation',
        fr: 'Mer calme & claire · Bas de ligne fin conseillé',
        ar: 'بحر هادئ وصافٍ · خيط رفيع وطعم طبيعي أفضل',
      },
    });
  }

  // 2. Clarity / Scent vs Sight pulse
  if (terrain.clarity === 'murky') {
    pulses.push({
      id: 'scent',
      tone: 'info',
      label: {
        en: 'Murky Water · Scent baits (sardine, worm, bibi) win',
        fr: 'Eau teintée · Appâts odorants privilégiés',
        ar: 'ماء عكر · الطعوم القوية الرائحة أفضل (سردين، دود، بيبي)',
      },
    });
  }

  // 3. Moving tide momentum
  const tide = (tideState || '').toLowerCase();
  if (tide === 'rising' || tide === 'falling') {
    pulses.push({
      id: 'tide-flow',
      tone: 'good',
      label: {
        en: tide === 'rising' ? 'Incoming Tide · Fish push closer to shore' : 'Falling Tide · Food drains past ambush points',
        fr: tide === 'rising' ? 'Marée montante · Les poissons approchent du bord' : 'Marée descendante · Passage aux postes d’affût',
        ar: tide === 'rising' ? 'مد صاعد · الأسماك تقترب من الساحل' : 'جزر نازل · الغذاء يمر أمام نقاط الكمين',
      },
    });
  }

  // 4. Activity cycle alignment
  const hour = typeof params.hour === 'number' ? params.hour : new Date().getHours();
  const isNight = hour < 6 || hour >= 20;
  const isDawnDusk = (hour >= 6 && hour < 8) || (hour >= 17 && hour < 20);
  if (topSpecies?.activityCycle === 'Nocturnal' && isNight) {
    pulses.push({
      id: 'cycle',
      tone: 'good',
      label: {
        en: 'Nocturnal Peak · Top species feeds actively now',
        fr: 'Pic nocturne · Espèce cible active maintenant',
        ar: 'ذروة ليلية · السمكة المستهدفة نشطة الآن',
      },
    });
  } else if (isDawnDusk) {
    pulses.push({
      id: 'golden-hour',
      tone: 'good',
      label: {
        en: 'Golden Feeding Window · Dawn/Dusk surge',
        fr: 'Heure dorée · Pic d’activité aube/crépuscule',
        ar: 'فترة الذروة الذهبية · نشاط الفجر والغروب',
      },
    });
  }

  // 5. Barometric trend trigger
  if (typeof pressureTrendHpa === 'number') {
    if (pressureTrendHpa <= -2) {
      pulses.push({
        id: 'baro-drop',
        tone: 'good',
        label: {
          en: 'Falling Pressure · Pre-front feeding spike',
          fr: 'Pression en baisse · Frénésie avant perturbation',
          ar: 'انخفاض الضغط · نشاط تغذية قوي قبل تغير الجو',
        },
      });
    } else if (pressureTrendHpa >= 3.5) {
      pulses.push({
        id: 'baro-rise',
        tone: 'warn',
        label: {
          en: 'Rising Pressure Spike · Fish may feed slower',
          fr: 'Hausse rapide de pression · Touches plus timides',
          ar: 'ارتفاع سريع في الضغط · قد يقل نشاط الأكل',
        },
      });
    }
  }

  // 6. Food-chain apex pulse
  if (topSpecies?.dietType === 'Piscivore / Predator' && (tide === 'rising' || isDawnDusk)) {
    pulses.push({
      id: 'food-chain',
      tone: 'info',
      label: {
        en: 'Baitfish Chain · Predators patrol the surge',
        fr: 'Chaîne alimentaire · Prédateurs en chasse',
        ar: 'سلسلة الغذاء · المفترسات تلاحق أسماك الطعم الآن',
      },
    });
  }

  const blankCount = getLocalBlankCount(spot.id);
  const totalObs = catchReports + blankCount;
  const confidence: LivingSnapshot['confidence'] =
    totalObs >= 4 ? 'verified' : totalObs >= 2 ? 'high' : totalObs >= 1 || topSpecies?.preyItems?.length ? 'moderate' : 'low';

  return {
    terrain,
    pulses: pulses.slice(0, 4),
    recommendedBaits: matchMoroccanBaits(topSpecies, terrain.kind),
    confidence,
    blankCount,
  };
}
