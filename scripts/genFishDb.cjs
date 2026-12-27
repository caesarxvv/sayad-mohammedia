const fs = require('fs');
const data = require('./species.json');
const offshoreData = require('./offshore.json');
const methodsData = require('./methods.json');
const enrichment = fs.existsSync('scripts/enrichment.json') ? require('./enrichment.json') : {};

function mergeEnrichment(id, base) {
  const e = enrichment[id];
  if (!e) return base;
  return {
    ...base,
    slug: e.slug || base.slug || id.toLowerCase(),
    family: e.family || base.family || null,
    genus: e.genus || base.genus || null,
    iucnCode: e.iucnCode || null,
    iucnLabel: e.iucnLabel || null,
    maxLengthCm: e.maxLengthCm ?? null,
    maxWeightKg: e.maxWeightKg ?? null,
    depthMinM: e.depthMinM ?? null,
    depthMaxM: e.depthMaxM ?? null,
    dietType: e.dietType && e.dietType !== 'Unspecified' ? e.dietType : null,
    activityCycle: e.activityCycle && e.activityCycle !== 'Unspecified' ? e.activityCycle : null,
    socialBehavior: e.socialBehavior && e.socialBehavior !== 'Unspecified' ? e.socialBehavior : null,
    waterZones: Array.isArray(e.waterZones) ? e.waterZones : [],
    hasHazardNote: Boolean(e.hasHazardNote),
    preyItems: Array.isArray(e.preyItems) ? e.preyItems : [],
    wikipediaUrl: e.wikipediaUrl || base.wiki || null,
    appCard: e.appCard || null,
  };
}

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function parseMonths(str) {
  const s = String(str || '').toLowerCase();
  const tokens = s.match(/jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec/g) || [];
  if (/year-round|year round/.test(s) && tokens.length === 0) return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const ranges = s.match(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s*[-–]\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/g) || [];
  const set = new Set();
  if (ranges.length) {
    for (const r of ranges) {
      const [a, b] = r.split(/[-–]/).map((x) => x.trim().slice(0, 3));
      const ma = MONTHS[a], mb = MONTHS[b];
      if (!ma || !mb) continue;
      let cur = ma;
      for (let i = 0; i < 12; i++) {
        set.add(cur);
        if (cur === mb) break;
        cur = cur === 12 ? 1 : cur + 1;
      }
    }
  }
  for (const t of tokens) set.add(MONTHS[t]);
  if (set.size === 0) return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  return [...set].sort((a, b) => a - b);
}
function parseTime(str) {
  const s = String(str || '').toLowerCase();
  const out = new Set();
  if (/dawn|early morning|first light|sunrise|aube/.test(s)) out.add('dawn');
  if (/daytime|day |sunny|midday|afternoon/.test(s)) out.add('day');
  if (/dusk|sunset|evening|crépuscule|late afternoon/.test(s)) out.add('dusk');
  if (/night|midnight/.test(s)) out.add('night');
  if (out.size === 0) { out.add('dawn'); out.add('dusk'); out.add('night'); }
  return [...out];
}
function parseTide(str) {
  const s = String(str || '').toLowerCase();
  const out = new Set();
  if (/rising|incoming|flood/.test(s)) out.add('rising');
  if (/falling|ebb/.test(s)) out.add('falling');
  if (/high/.test(s)) out.add('high');
  if (/low/.test(s)) out.add('low');
  if (/any|moving/.test(s)) { out.add('rising'); out.add('falling'); }
  if (out.size === 0) { out.add('rising'); out.add('falling'); }
  return [...out];
}
function parseRange(str) {
  const m = String(str || '').match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)/);
  if (!m) return null;
  return [parseFloat(m[1]), parseFloat(m[2])];
}
function windMax(str) {
  const s = String(str || '').toLowerCase();
  if (/calm/.test(s)) return 18;
  if (/light/.test(s)) return 24;
  if (/moderate/.test(s)) return 30;
  if (/strong|storm/.test(s)) return 36;
  return 28;
}
function emojiFor(cat) {
  const c = String(cat || '').toLowerCase();
  if (/cephalopod|squid|cuttlefish|octopus/.test(c)) return '🦑';
  if (/crustacean|crab|lobster|shrimp/.test(c)) return '🦀';
  if (/shellfish/.test(c)) return '🐚';
  if (/ray|shark|elasmobranch/.test(c)) return '🦈';
  return '🐟';
}
function splitList(str) {
  return String(str || '').split(/[,;]/).map((x) => x.trim()).filter(Boolean);
}

const EXTRA_ALIASES = {
  'Dicentrarchus labrax': ['loubine', 'loup', 'bar', 'sea bass', 'bass', 'lubina', 'لوبينة', 'قرب', 'لوبين', 'darai', 'bouchouk', 'درعي', 'بوشوك'],
  'Diplodus sargus': ['sargue', 'white seabream', 'sargus', 'sar', 'سرغو', 'سرغ', 'chargho', 'شرغو'],
  'Sparus aurata': ['dorade', 'zrika', 'ourata', 'gilthead', 'seabream', 'دوراد', 'زريكة', 'وراطة'],
  'Argyrosomus regius': ['courbine', 'maigre', 'meagre', 'corbina', 'كوربين', 'ميمة', 'أزلمزا', 'azlimza'],
  'Lithognathus mormyrus': ['marbre', 'hmir', 'mramra', 'sand steenbras', 'steenbras', 'مربر', 'حمير', 'حنبل'],
  'Lichia amia': ['liche', 'oulah', 'leerfish', 'ليشة', 'أولاح'],
  'Pomatomus saltatrix': ['bluefish', 'tassergal', 'sargala', 'karradh', 'سركالة', 'قراض', 'ليشة'],
  'Loligo vulgaris': ['calamar', 'squid', 'calamari', 'كلامار', 'سيبيا', 'encornet'],
  'Mugil cephalus / Chelon ramada': ['mulet', 'mullet', 'bouri', 'بوري'],
  'Conger conger': ['congre', 'conger', 'كونغر', 'فرخ', 'صنور'],
  'Labrus bergylta / Coris julis': ['vieille', 'wrasse', 'labre', 'فيي', 'حراشة'],
  'Pagellus erythrinus': ['pageot', 'pandora', 'باجو', 'باغو'],
  'Solea solea': ['sole', 'moussa', 'موسى', 'صول'],
  'Diplodus cervinus': ['sar tambour', 'haddad', 'سار طبور', 'حداد', 'zebra seabream'],
  'Octopus vulgaris': ['poulpe', 'octopus', 'azayz', 'أزايز', 'أخطبوط', 'روخ'],
  'Diplodus vulgaris': ['two-banded seabream', 'sar à tête noire', 'charged kahal ras'],
  'Diplodus annularis': ['annular seabream', 'sparaillon', 'pataclet'],
  'Diplodus puntazzo': ['sharp-snout seabream', 'sar à museau pointu'],
  'Oblada melanura': ['saddled seabream', 'oblade', 'kahlaya'],
  'Sarpa salpa': ['salema porgy', 'saupe', 'hallama', 'chelba'],
  'Spondyliosoma cantharus': ['black seabream', 'dorade grise', 'barguig', 'chouka'],
};

const out = data.map((d) => {
  const f = d.fields;
  const id = f.ID;
  const nameEn = f.EN;
  const nameFr = f.FR;
  const nameDarija = f.Darija || '';
  const nameAr = f.AR || nameDarija;
  const scientific = f.Scientific;
  const category = f.Category;
  const coast = f.Coast;
  const habitat = f.Habitat;
  const depth = f.Depth;
  const hotspots = splitList(f.Hotspots);
  const techniques = splitList(f.Techniques);
  const rig = f.Rig;
  const baitsStr = f['Baits/Lures'];
  const baitsArr = splitList(baitsStr);
  const peak = f.Peak;
  const peakMonths = parseMonths(peak);
  const bestTimes = parseTime(f.Time);
  const preferredTide = parseTide(f.Tide);
  const swell = parseRange(f.Swell) || [0.5, 1.8];
  const clarity = f.Clarity;
  const waterTemp = parseRange(f.Temp) || [14, 24];
  const windBaro = f['Wind/Baro'];
  const safety = f.Safety;
  const wm = windMax(windBaro);

  const behaviorEn = `${nameEn} (${scientific}) — ${habitat}. ${safety}`;
  const baitsLoc = { en: baitsArr, fr: baitsArr, ar: baitsArr };
  const luresLoc = { en: baitsArr, fr: baitsArr, ar: baitsArr };
  const rigLoc = { en: rig, fr: rig, ar: rig };
  const tipLoc = { en: safety, fr: safety, ar: safety };
  const behaviorLoc = { en: behaviorEn, fr: behaviorEn, ar: behaviorEn };
  const description = {
    en: f.DescEn || behaviorEn,
    fr: f.DescFr || behaviorEn,
    ar: f.DescAr || `${nameAr} (${scientific}) — ${habitat}.`,
  };

  const aliases = [nameEn, nameFr, nameDarija, nameAr, scientific, id, category, ...(EXTRA_ALIASES[scientific] || [])];

  return mergeEnrichment(id, {
    id,
    availability: 'shore',
    category,
    nameEn,
    nameFr,
    nameDarija,
    nameAr,
    scientific,
    emoji: emojiFor(category),
    image: `/img/fish/${id}.webp`,
    coast,
    habitat,
    depth,
    hotspots,
    techniques,
    rig: rigLoc,
    baits: baitsLoc,
    lures: luresLoc,
    baitsLoc,
    luresLoc,
    rigLoc,
    tipLoc,
    behaviorLoc,
    description,
    peak,
    peakMonths,
    bestTimes,
    preferredTide,
    idealSwell: swell,
    tolerance: 0.8,
    clarity,
    waterTemp,
    windMax: wm,
    windBaro,
    safety,
    minLegalSize: f.MinSize || '',
    wiki: f.Wiki || '',
    suitability: typeof f.Suitability === 'number' ? f.Suitability : 0.7,
    extra: f.Extra || '',
    envVars: f.EnvVars || '',
    aliases,
    behavior: behaviorLoc,
    tip: tipLoc,
    spots: [],
  });
});

const offshoreOut = offshoreData.map((o) =>
  mergeEnrichment(o.id, {
    ...o,
    emoji: emojiFor(o.category),
    image: `/img/fish/${o.id}.webp`,
    aliases: [o.nameEn, o.nameFr, o.nameDarija, o.nameAr, o.scientific, o.id, o.category].filter(Boolean),
  })
);

const header = `// Auto-generated from Morocco_Coastal_Offshore_Fishing_Database.xlsx (${out.length} shore + ${offshoreOut.length} offshore species).\n`;
const body =
  `export const FISH_DATABASE = ${JSON.stringify(out, null, 2)};\n` +
  `export const OFFSHORE_SPECIES = ${JSON.stringify(offshoreOut, null, 2)};\n` +
  `export const SHORE_METHODS = ${JSON.stringify(methodsData, null, 2)};\n` +
  `export const ALL_SPECIES = [...FISH_DATABASE, ...OFFSHORE_SPECIES];\n`;

fs.writeFileSync('src/data/fishDatabase.js', header + body);
console.log('written', out.length, 'shore,', offshoreOut.length, 'offshore,', methodsData.length, 'methods');
