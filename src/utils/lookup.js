// Name and coordinate resolution shared by the AI tools and the UI.

export function norm(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, " ")
    .trim();
}

const FISH_ALIASES = {
  loubine: ["loubine", "loup", "bar", "sea bass", "bass", "lubina", "لوبينة", "قرب", "القرب", "لوبين"],
  sargue: ["sargue", "white seabream", "sargus", "sar", "سرغو", "السرغو", "سرغ"],
  dorade: ["dorade", "dorade royale", "zrika", "gilthead", "seabream", "دوراد", "زريكة", "الدوراد"],
  courbine: ["courbine", "maigre", "meagre", "corbina", "كوربين", "ميمة", "الميمة"],
  marbre: ["marbre", "hmir", "sand steenbras", "steenbras", "مربر", "مربرة", "حمير", "الحمير"],
  liche: ["liche", "tassergal", "bluefish", "leerfish", "ليش", "ليشة", "الليشة"],
  calamar: ["calamar", "squid", "calamari", "كلمار", "الربيان", "سيبيا"],
  mulet: ["mulet", "mullet", "bouri", "بوري", "موлет", "البوري"],
  congre: ["congre", "conger", "كونغر", "الكونغر"],
  anguille: ["anguille", "eel", "ثعبان", "ثعبان البحر", "الانقليس"],
  vieille: ["vieille", "wrasse", "فيي", "الفيي"],
  pageot: ["pageot", "pandora", "باجو", "الباجو"],
  sole: ["sole", "صول", "الصول", "سمك موسى"],
  sar_tambour: ["sar tambour", "sar_tambour", "sartambour", "سار طبور", "السار طبور"],
  poulpe: ["poulpe", "octopus", "rokho", "rokh", "اخطبوط", "أخطبوط", "روخ"],
};

const STOP_WORDS = new Set([
  "the", "a", "an", "is", "are", "at", "in", "on", "for", "of", "to", "and", "or", "de", "du", "des", "la", "le", "les",
  "au", "aux", "et", "est", "ce", "cette", "في", "فين", "واش", "ديال", "على", "من", "الى", "إلى", "هل", "هو", "هي",
  "safe", "safe?", "tonight", "today", "now", "tomorrow", "dawn", "dusk", "night", "morning", "evening", "fishing", "fish",
  "spot", "spots", "best", "check", "report", "conditions", "weather", "surf", "rock", "rocks", "beach", "jetty", "port",
]);

function tokenize(text) {
  return norm(text)
    .split(" ")
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

function scoreNameMatch(query, fields) {
  const q = norm(query);
  if (!q) return 0;
  const names = fields.map(norm).filter(Boolean);
  if (names.includes(q)) return 1000;
  let best = 0;
  for (const name of names) {
    if (name.includes(q) || q.includes(name)) {
      best = Math.max(best, 400 + Math.min(name.length, q.length));
    }
  }
  if (best > 0) return best;
  const tokens = tokenize(query);
  for (const name of names) {
    const words = name.split(" ");
    let hits = 0;
    for (const token of tokens) {
      if (words.some((w) => w === token || w.startsWith(token) || token.startsWith(w))) hits++;
    }
    if (hits > 0) best = Math.max(best, hits * 20 - Math.abs(words.length - hits));
  }
  return best;
}

export function resolveFish(query, fishList) {
  if (!query) return null;
  const q = norm(query);
  let best = null;
  let bestScore = 0;
  for (const fish of fishList) {
    const aliases = [...(FISH_ALIASES[fish.id] || []), ...(Array.isArray(fish.aliases) ? fish.aliases : [])];
    const fields = [fish.id, fish.nameEn, fish.nameFr, fish.nameDarija, fish.nameAr, fish.scientific, fish.id.replace(/_/g, " "), ...aliases];
    let score = scoreNameMatch(query, fields);
    if (fish.id === q || norm(fish.id) === q) score = Math.max(score, 1200);
    if (score > bestScore) {
      bestScore = score;
      best = fish;
    }
  }
  return bestScore >= 20 ? best : null;
}

export function resolveSpot(query, spots) {
  if (!query) return null;
  const q = norm(query);
  let best = null;
  let bestScore = 0;
  for (const spot of spots) {
    const fields = [spot.id, spot.id.replace(/_/g, " "), spot.name, spot.nameFr, spot.nameAr, spot.shortName, spot.shortFr, spot.shortAr];
    let score = scoreNameMatch(query, fields);
    if (spot.id === q) score = Math.max(score, 1200);
    if (score > bestScore) {
      bestScore = score;
      best = spot;
    }
  }
  return bestScore >= 20 ? best : null;
}

/** Accept "33.71,-7.39", "[33.71, -7.39]", "33.71 -7.39", {lat, lon} or [lat, lon]. */
export function parseCoords(input) {
  if (input == null) return null;
  if (Array.isArray(input) && input.length >= 2) {
    const lat = Number(input[0]);
    const lon = Number(input[1]);
    return validCoords(lat, lon) ? { lat, lon } : null;
  }
  if (typeof input === "object") {
    const lat = Number(input.lat ?? input.latitude);
    const lon = Number(input.lon ?? input.lng ?? input.longitude);
    return validCoords(lat, lon) ? { lat, lon } : null;
  }
  if (typeof input === "string") {
    const m = input.match(/(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)/);
    if (!m) return null;
    const lat = Number(m[1]);
    const lon = Number(m[2]);
    return validCoords(lat, lon) ? { lat, lon } : null;
  }
  return null;
}

function validCoords(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}

export function pinIdFor(lat, lon) {
  return `pin_${Number(lat).toFixed(5)}_${Number(lon).toFixed(5)}`;
}

/** Build a full Spot object for a custom map pin, so it works with the same scoring engine. */
export function makeCustomSpot(lat, lon, options = {}) {
  const id = options.id || pinIdFor(lat, lon);
  const label = String(options.name || "").trim() || `Pin ${Number(lat).toFixed(4)}, ${Number(lon).toFixed(4)}`;
  const short = label.length > 18 ? `${label.slice(0, 17)}…` : label;
  const arShort = short;
  return {
    id,
    order: 100,
    custom: true,
    name: label,
    nameFr: label,
    nameAr: options.nameAr || arShort,
    shortName: short,
    shortFr: short,
    shortAr: arShort,
    lat: Number(lat),
    lon: Number(lon),
    type: options.type || "Custom shore pin",
    typeFr: options.typeFr || "Point personnalisé",
    typeAr: options.typeAr || "نقطة مخصصة",
    terrain: options.terrain || (options.isRocky ? "rocks" : "custom"),
    rocky: Boolean(options.isRocky),
    ...(options.bottomType ? { bottom_type: options.bottomType } : {}),
    ...(typeof options.shoreFacingDeg === "number" ? { shore_face_deg: options.shoreFacingDeg } : {}),
    idealSwell: { min: 0.5, max: 1.6 },
    swellTolerance: 0.85,
    bestTide: ["rising", "falling"],
    bestTimes: ["dawn", "dusk", "night"],
    idealWindMax: 28,
    preferredWindDirs: ["N", "NNE", "NE", "ENE", "E", "ESE", "SE"],
    species: Array.isArray(options.species) && options.species.length ? options.species : ["SP-01", "SP-02", "SP-07", "PR-01", "PR-03", "PR-04", "PL-01", "CE-01", "CE-04", "DR-01", "SD-01", "FL-01"],
    description: {
      en: "Your custom pin. Live wind, swell, tide and species scores are calculated for this exact coordinate.",
      fr: "Votre point personnalisé. Vent, houle, marée et scores d'espèces sont calculés pour cette coordonnée exacte.",
      ar: "نقطتك المخصصة. يتم حساب الريح والمد والجزر ومؤشرات الأسماك لهذه الإحداثيات بدقة.",
    },
    safetyNote: {
      en: "You chose this mark. Check the rocks, the tide and your escape route yourself before you go down to the water.",
      fr: "Vous avez choisi ce poste. Vérifiez vous-même les roches, la marée et votre issue avant de descendre au bord de l'eau.",
      ar: "اخترت هذا المكان بنفسك. تحقق من الصخور والمد ومخرجك الآمن قبل النزول إلى الماء.",
    },
    tip: {
      en: "Use the sparklines to pick your hour, and keep a saved pin for each secret rock you fish.",
      fr: "Utilisez les courbes pour choisir votre heure et enregistrez un point pour chaque rocher secret.",
      ar: "استعمل المنحنيات لاختيار ساعتك، واحفظ نقطة لكل مكان سري تصطاد فيه.",
    },
    savedAt: options.savedAt,
  };
}
