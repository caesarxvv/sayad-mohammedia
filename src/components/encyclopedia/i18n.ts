import type { Lang } from '../../types';

export const MONTHS_SHORT: Record<Lang, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  fr: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'],
  ar: ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'غشت', 'شتن', 'أكت', 'نون', 'دجن'],
};

export const ENC_I18N: Record<Lang, Record<string, string>> = {
  en: {
    title: 'Moroccan Fish Encyclopedia',
    subtitle: '148 Moroccan coastal & offshore species — rigs, seasons, baits, calendar & hotspots',
    backToMap: 'Back to map',
    backToIndex: 'All species',
    searchPlaceholder: 'Search EN, FR, Darija, Arabic or scientific…',
    views: 'Views',
    viewBrowse: 'Browse',
    viewMatch: 'Find my fish',
    viewTech: 'Techniques',
    viewBaits: 'Baits',
    viewCal: 'Calendar',
    allFilter: 'All',
    shoreOnly: 'From shore',
    offshoreOnly: 'Boat / Offshore',
    inSeason: 'In season now',
    favoritesOnly: 'Favorites',
    filtersToggle: 'Filters',
    resetFilters: 'Reset',
    allCategories: 'All groups',
    allMonths: 'All year',
    allTimes: 'Any time',
    allTides: 'Any tide',
    allTechs: 'Any technique',
    sortLabel: 'Sort',
    sortDefault: 'Recommended',
    sortSuitability: 'Best shore score',
    sortName: 'Name A–Z',
    sortSeason: 'In season now first',
    countLabel: 'species',
    offshoreBadge: 'Boat / Offshore only — not from shore',
    shoreBadge: 'Shore accessible',
    hotspot: 'Hotspot',
    depth: 'Depth',
    minSize: 'Min legal size',
    waterTemp: 'Water temp',
    idealSwell: 'Ideal swell',
    bestTide: 'Best tide',
    bestTime: 'Best time',
    coast: 'Coast',
    method: 'Primary method',
    habitat: 'Habitat',
    techniqueHeading: 'Technique & Rig',
    baitsHeading: 'Best Baits & Lures',
    safetyHeading: 'Safety & Legal',
    seasonTitle: 'Peak Season Calendar',
    spotsAction: 'See spots where it bites',
    prev: 'Previous',
    next: 'Next',
    empty: 'No matching species found.',
    wiki: 'Wikipedia',
    favAdd: 'Save favorite',
    favRemove: 'Saved',
    cmpAdd: 'Compare',
    cmpAdded: 'Comparing',
    cmpTitle: 'Species Comparison',
    cmpClose: 'Close',
    cmpClear: 'Clear',
    cmpHint: 'Select up to 3 species to compare side by side',
    wizardTitle: 'Find what bites in your conditions',
    wizardSub: 'Pick swell, time of day and tide stage to see the best Moroccan species right now.',
    swellCalm: 'Calm (< 1m)',
    swellMod: 'Moderate (1–2m)',
    swellRough: 'Rough (> 2m)',
    techGear: 'Gear & Rig',
    techEnv: 'Best Environments',
    techCond: 'Ideal Conditions',
    techTips: 'Moroccan Pro Tips',
    calHint: 'Click any month to inspect peak species, or tap a row to open its full guide.',
    calPeakIn: 'Top picks in',
    calMatrixTitle: '12-Month Coastal Activity Matrix',
    baitsTitle: 'Top Moroccan Baits & Lures',
    baitsSub: 'Tap any bait to see every species that feeds on it.',
  },
  fr: {
    title: 'Encyclopédie des Poissons du Maroc',
    subtitle: '148 espèces côtières et hauturières — montages, saisons, appâts, calendrier & spots',
    backToMap: 'Retour à la carte',
    backToIndex: 'Toutes les espèces',
    searchPlaceholder: 'Rechercher FR, EN, Darija, Arabe ou scientifique…',
    views: 'Vues',
    viewBrowse: 'Catalogue',
    viewMatch: 'Trouver un poisson',
    viewTech: 'Techniques',
    viewBaits: 'Appâts',
    viewCal: 'Calendrier',
    allFilter: 'Toutes',
    shoreOnly: 'Du bord',
    offshoreOnly: 'Bateau / Large',
    inSeason: 'De saison',
    favoritesOnly: 'Favoris',
    filtersToggle: 'Filtres',
    resetFilters: 'Réinitialiser',
    allCategories: 'Toutes familles',
    allMonths: 'Toute l’année',
    allTimes: 'Tout moment',
    allTides: 'Toute marée',
    allTechs: 'Toute technique',
    sortLabel: 'Trier',
    sortDefault: 'Recommandé',
    sortSuitability: 'Meilleur score bord',
    sortName: 'Nom A–Z',
    sortSeason: 'De saison d’abord',
    countLabel: 'espèces',
    offshoreBadge: 'Bateau / Large uniquement — non pêchable du bord',
    shoreBadge: 'Accessible du bord',
    hotspot: 'Zone clé',
    depth: 'Profondeur',
    minSize: 'Taille légale min.',
    waterTemp: 'Temp. eau',
    idealSwell: 'Houle idéale',
    bestTide: 'Meilleure marée',
    bestTime: 'Meilleur moment',
    coast: 'Côte',
    method: 'Méthode principale',
    habitat: 'Habitat',
    techniqueHeading: 'Technique & Montage',
    baitsHeading: 'Appâts & Leurres',
    safetyHeading: 'Sécurité & Réglementation',
    seasonTitle: 'Calendrier de Saison',
    spotsAction: 'Voir les spots où il mord',
    prev: 'Précédent',
    next: 'Suivant',
    empty: 'Aucune espèce trouvée.',
    wiki: 'Wikipédia',
    favAdd: 'Favori',
    favRemove: 'Enregistré',
    cmpAdd: 'Comparer',
    cmpAdded: 'Comparé',
    cmpTitle: 'Comparaison des espèces',
    cmpClose: 'Fermer',
    cmpClear: 'Vider',
    cmpHint: 'Sélectionnez jusqu’à 3 espèces pour comparer',
    wizardTitle: 'Trouver quoi pêcher selon la mer',
    wizardSub: 'Choisissez la houle, le moment et la marée pour voir les meilleures espèces.',
    swellCalm: 'Calme (< 1m)',
    swellMod: 'Modérée (1–2m)',
    swellRough: 'Forte (> 2m)',
    techGear: 'Matériel & Montage',
    techEnv: 'Milieux adaptés',
    techCond: 'Conditions idéales',
    techTips: 'Conseils Maroc',
    calHint: 'Cliquez sur un mois pour voir les espèces phares, ou touchez une ligne pour ouvrir sa fiche.',
    calPeakIn: 'Meilleures prises en',
    calMatrixTitle: 'Calendrier annuel d’activité côtière',
    baitsTitle: 'Meilleurs Appâts & Leurres au Maroc',
    baitsSub: 'Appuyez sur un appât pour voir toutes les espèces qui y mordent.',
  },
  ar: {
    title: 'موسوعة الأسماك المغربية',
    subtitle: '148 نوعاً ساحلياً وأعماقياً بالمغرب — العدة، المواسم، الطعوم، التقويم والمصايد',
    backToMap: 'العودة للخريطة',
    backToIndex: 'كل الأسماك',
    searchPlaceholder: 'ابحث بالعربية، الدارجة، الفرنسية، الإنجليزية أو العلمي…',
    views: 'الأقسام',
    viewBrowse: 'الموسوعة',
    viewMatch: 'دلّني على سمكة',
    viewTech: 'طرق الصيد',
    viewBaits: 'الطعوم',
    viewCal: 'التقويم',
    allFilter: 'الكل',
    shoreOnly: 'من الشاطئ',
    offshoreOnly: 'قارب / أعماق',
    inSeason: 'في الموسم الآن',
    favoritesOnly: 'المفضلة',
    filtersToggle: 'فلاتر',
    resetFilters: 'إعادة ضبط',
    allCategories: 'كل الفصائل',
    allMonths: 'طوال السنة',
    allTimes: 'كل الأوقات',
    allTides: 'كل حالات المد',
    allTechs: 'كل الطرق',
    sortLabel: 'ترتيب',
    sortDefault: 'الموصى به',
    sortSuitability: 'الأفضل من الشاطئ',
    sortName: 'الاسم أ-ي',
    sortSeason: 'الموسم الحالي أولاً',
    countLabel: 'نوع',
    offshoreBadge: 'قارب / أعماق فقط — غير متاح من الشاطئ',
    shoreBadge: 'متاح من الشاطئ',
    hotspot: 'مصيد',
    depth: 'العمق',
    minSize: 'الحجم القانوني الأدنى',
    waterTemp: 'حرارة الماء',
    idealSwell: 'الموج المثالي',
    bestTide: 'أفضل مد وجزر',
    bestTime: 'أفضل وقت',
    coast: 'الساحل',
    method: 'طريقة الصيد',
    habitat: 'الموئل',
    techniqueHeading: 'الطريقة والعدة',
    baitsHeading: 'أفضل الطعوم',
    safetyHeading: 'السلامة والقانون',
    seasonTitle: 'تقويم الموسم',
    spotsAction: 'عرض المصايد المناسبة',
    prev: 'السابق',
    next: 'التالي',
    empty: 'لم يتم العثور على أي نوع.',
    wiki: 'ويكيبيديا',
    favAdd: 'حفظ في المفضلة',
    favRemove: 'في المفضلة',
    cmpAdd: 'مقارنة',
    cmpAdded: 'في المقارنة',
    cmpTitle: 'مقارنة الأسماك',
    cmpClose: 'إغلاق',
    cmpClear: 'مسح',
    cmpHint: 'اختر حتى 3 أنواع للمقارنة جنباً إلى جنب',
    wizardTitle: 'اكتشف الأسماك المناسبة لحالة البحر',
    wizardSub: 'اختر ارتفاع الموج ووقت الصيد وحالة المد لعرض أفضل الأنواع الآن.',
    swellCalm: 'هادئ (< 1م)',
    swellMod: 'متوسط (1–2م)',
    swellRough: 'قوي (> 2م)',
    techGear: 'العدة والمونتاج',
    techEnv: 'البيئة المناسبة',
    techCond: 'الظروف المثالية',
    techTips: 'نصائح الصيد بالمغرب',
    calHint: 'اضغط على أي شهر لعرض أبرز الأسماك، أو اضغط على أي نوع لفتح دليله الكامل.',
    calPeakIn: 'أفضل الأنواع في',
    calMatrixTitle: 'جدول المواسم السنوي (12 شهراً)',
    baitsTitle: 'أشهر الطعوم في المغرب',
    baitsSub: 'اضغط على أي طعم لعرض كل الأسماك التي تقبل عليه.',
  },
};

const CAT_MAP: Record<string, { fr: string; ar: string }> = {
  Sparidae: { fr: 'Sparidés', ar: 'الشرغو والدوراد' },
  Predators: { fr: 'Prédateurs', ar: 'الأسماك المفترسة' },
  'Coastal Predators': { fr: 'Prédateurs côtiers', ar: 'مفترسات الساحل' },
  Pelagics: { fr: 'Pélagiques', ar: 'الأسماك السطحية' },
  'Coastal Pelagics': { fr: 'Pélagiques côtiers', ar: 'سطحيات الساحل' },
  'Rock & Reef': { fr: 'Poissons de roche', ar: 'أسماك الصخور' },
  'Rocky Coast': { fr: 'Côte rocheuse', ar: 'أسماك السواحل الصخرية' },
  Flatfish: { fr: 'Poissons plats', ar: 'الأسماك المفلطحة' },
  Drums: { fr: 'Maigres & Ombrines', ar: 'القرب والأومبرين' },
  'Drums/Sciaenids': { fr: 'Sciaenidés', ar: 'عائلة القرب' },
  'Rays & Sharks': { fr: 'Raies & Requins', ar: 'الرايا والقرش' },
  Cephalopods: { fr: 'Céphalopodes', ar: 'الرخويات (كلامار وأخطبوط)' },
  Crustaceans: { fr: 'Crustacés', ar: 'القشريات' },
  'Sandy Bottom': { fr: 'Fonds sableux', ar: 'أسماك الرمال' },
  'Offshore Pelagic': { fr: 'Pélagiques du large', ar: 'سطحيات أعالي البحار' },
  'Offshore Demersal': { fr: 'Démersaux du large', ar: 'أسماك القاع العميق' },
};

const TIME_MAP: Record<string, { en: string; fr: string; ar: string }> = {
  dawn: { en: 'Dawn', fr: 'Aube', ar: 'الفجر' },
  day: { en: 'Day', fr: 'Jour', ar: 'النهار' },
  dusk: { en: 'Dusk', fr: 'Crépuscule', ar: 'الغروب' },
  night: { en: 'Night', fr: 'Nuit', ar: 'الليل' },
};

const TIDE_MAP: Record<string, { en: string; fr: string; ar: string }> = {
  rising: { en: 'Rising', fr: 'Montante', ar: 'المد الصاعد' },
  falling: { en: 'Falling', fr: 'Descendante', ar: 'المد النازل' },
  high: { en: 'High', fr: 'Pleine mer', ar: 'ذروة المد' },
  low: { en: 'Low', fr: 'Basse mer', ar: 'الجزر' },
};

const TECH_MAP: Record<string, { fr: string; ar: string }> = {
  Pelote: { fr: 'Pelote', ar: 'البيلوطة' },
  'Pelote (Pilota)': { fr: 'Pelote', ar: 'البيلوطة' },
  Surfcasting: { fr: 'Surfcasting', ar: 'السورف كاستينغ' },
  Float: { fr: 'Flotteur', ar: 'الصيد بالفلوطة' },
  Spinning: { fr: 'Leurre / Spinning', ar: 'السبينينغ / الطعم الصناعي' },
  'Rockfishing': { fr: 'Rockfishing', ar: 'روك فيشينغ' },
  Jigging: { fr: 'Jigging', ar: 'الجيجينغ' },
  'Shore Jigging': { fr: 'Shore Jigging', ar: 'شور جيجينغ' },
  Eging: { fr: 'Eging (Turlutte)', ar: 'صيد الكلامار (إيجينغ)' },
  Bottom: { fr: 'Pêche au posé', ar: 'الصيد بالرصاص (القاع)' },
  'Bottom fishing': { fr: 'Pêche au posé', ar: 'الصيد بالرصاص (القاع)' },
  'Live bait': { fr: 'Vif', ar: 'الطعم الحي' },
  Lure: { fr: 'Leurre', ar: 'الطعم الصناعي' },
};

const BAIT_TERMS: Array<[RegExp, string, string]> = [
  [/sardine pelote|crushed sardine/i, 'Pelote de sardine', 'عجينة السردين (بيلوطة)'],
  [/sardine/i, 'Sardine', 'السردين'],
  [/mussel/i, 'Moules (Bouzroug)', 'بلح البحر (بوزروك)'],
  [/sandworm|ragworm|nereid|bibi/i, 'Vers marins', 'دود البحر'],
  [/shrimp|prawn/i, 'Crevette', 'القمرون (كروفيت)'],
  [/crab|akrich/i, 'Crabe', 'السلطعون (عقريش)'],
  [/razor clam/i, 'Couteau', 'الموس (سكين البحر)'],
  [/squid|calamari/i, 'Calmar', 'الكلامار'],
  [/cuttlefish/i, 'Seiche', 'السيبيا'],
  [/octopus/i, 'Poulpe', 'الأخطبوط (أزايز)'],
  [/barnacle/i, 'Pouce-pied', 'باكباك'],
  [/bread/i, 'Pain', 'الخبز'],
];

export function trCategory(cat: string, lang: Lang): string {
  if (!cat || lang === 'en') return cat;
  return CAT_MAP[cat]?.[lang] ?? cat;
}

export function trTimes(times: string[], lang: Lang): string {
  return times.map((t) => TIME_MAP[t]?.[lang] ?? t).join(' · ');
}

export function trTides(tides: string[], lang: Lang): string {
  return tides.map((t) => TIDE_MAP[t]?.[lang] ?? t).join(' · ');
}

export function trTech(tech: string, lang: Lang): string {
  if (!tech || lang === 'en') return tech;
  return TECH_MAP[tech]?.[lang] ?? tech;
}

export function trBait(bait: string, lang: Lang): string {
  if (!bait || lang === 'en') return bait;
  for (const [rx, fr, ar] of BAIT_TERMS) {
    if (rx.test(bait)) return lang === 'fr' ? fr : ar;
  }
  return bait;
}

export function trCoast(coast: string, lang: Lang): string {
  if (!coast || lang === 'en') return coast;
  const low = coast.toLowerCase();
  if (low.includes('both') && low.includes('atlantic')) {
    return lang === 'fr' ? 'Les deux côtes (abondant Atlantique)' : 'الساحلان (وفرة في الأطلسي)';
  }
  if (low.includes('both')) return lang === 'fr' ? 'Atlantique & Méditerranée' : 'الأطلسي والمتوسط';
  if (low.includes('atlantic') && low.includes('south')) {
    return lang === 'fr' ? 'Atlantique Centre & Sud' : 'الأطلسي الوسط والجنوب';
  }
  if (low.includes('atlantic')) return lang === 'fr' ? 'Côte Atlantique' : 'الساحل الأطلسي';
  if (low.includes('mediterranean')) return lang === 'fr' ? 'Méditerranée' : 'البحر الأبيض المتوسط';
  return coast;
}

const BIO_TAGS: Record<string, { fr: string; ar: string }> = {
  // Diet
  carnivore: { fr: 'Carnivore', ar: 'لاحم' },
  'piscivore / predator': { fr: 'Piscivore / Prédateur', ar: 'مفترس يتغذى على الأسماك' },
  omnivore: { fr: 'Omnivore', ar: 'متنوع الغذاء' },
  herbivore: { fr: 'Herbivore', ar: 'عاشب' },
  planktivore: { fr: 'Planctophage', ar: 'يتغذى على العوالق' },
  // Activity cycle
  diurnal: { fr: 'Diurne', ar: 'نهاري' },
  nocturnal: { fr: 'Nocturne', ar: 'ليلي' },
  crepuscular: { fr: 'Crépusculaire', ar: 'نشط عند الفجر والغروب' },
  // Social behavior
  schooling: { fr: 'Grégaire (bancs)', ar: 'يعيش في أسراب' },
  solitary: { fr: 'Solitaire', ar: 'منعزل' },
  territorial: { fr: 'Territorial', ar: 'إقليمي' },
  // IUCN status
  'least concern': { fr: 'Préoccupation mineure', ar: 'غير مهدد' },
  'near threatened': { fr: 'Quasi menacé', ar: 'قريب من التهديد' },
  vulnerable: { fr: 'Vulnérable', ar: 'معرض للخطر' },
  endangered: { fr: 'En danger', ar: 'مهدد بالانقراض' },
  'critically endangered': { fr: 'En danger critique', ar: 'مهدد بشكل حرج' },
  'data deficient': { fr: 'Données insuffisantes', ar: 'بيانات غير كافية' },
  'not listed': { fr: 'Non classé', ar: 'غير مصنف' },
  // Water zones
  'surf zone': { fr: 'Zone de surf', ar: 'منطقة تكسر الأمواج' },
  'reef / rocky': { fr: 'Récif / Roche', ar: 'شعاب وصخور' },
  'sandy / soft': { fr: 'Sable / Fond meuble', ar: 'رمال / قاع ناعم' },
  'estuary / lagoon': { fr: 'Estuaire / Lagune', ar: 'مصب وادٍ / لاغون' },
  seagrass: { fr: 'Herbier marin', ar: 'أعشاب بحرية' },
  'benthic / bottom': { fr: 'Benthique / Fond', ar: 'قاعي (قرب القاع)' },
  'pelagic / open': { fr: 'Pélagique / Pleine eau', ar: 'مياه مفتوحة' },
  'deep sea': { fr: 'Eau profonde', ar: 'أعماق سحيقة' },
};

export function trBioTag(label: string | null | undefined, lang: Lang): string {
  if (!label) return '';
  if (lang === 'en') return label;
  const hit = BIO_TAGS[label.trim().toLowerCase()];
  if (!hit) return label;
  return lang === 'fr' ? hit.fr : hit.ar;
}

const PREY_MAP: Record<string, { fr: string; ar: string }> = {
  crustaceans: { fr: 'Crustacés', ar: 'القشريات' },
  'small fish': { fr: 'Petits poissons', ar: 'أسماك صغيرة' },
  'squid & octopus': { fr: 'Calamars & poulpes', ar: 'الكلامار والأخطبوط' },
  molluscs: { fr: 'Mollusques', ar: 'الرخويات' },
  'marine worms': { fr: 'Vers marins', ar: 'ديدان البحر' },
  'algae & seaweed': { fr: 'Algues marines', ar: 'الطحالب والأعشاب البحرية' },
  crabs: { fr: 'Crabes', ar: 'السلطعون (عقريش)' },
  'mackerel & horse mackerel': { fr: 'Maquereaux & chinchards', ar: 'الماكريل والشاخور' },
  plankton: { fr: 'Plancton', ar: 'العوالق البحرية' },
  'amphipods & isopods': { fr: 'Amphipodes & isopodes', ar: 'مفصليات وقشريات دقيقة' },
  'shrimp & prawns': { fr: 'Crevettes', ar: 'الروبيان (كروفيت)' },
  'mussels & clams': { fr: 'Moules & palourdes', ar: 'بوزروك والمحار' },
  'sardines & anchovies': { fr: 'Sardines & anchois', ar: 'السردين والأنشوجة' },
  'gastropods & snails': { fr: 'Gastéropodes & escargots', ar: 'الحلزون البحري' },
  'detritus & organic matter': { fr: 'Détritus & matière organique', ar: 'المواد العضوية في القاع' },
  'jellyfish & tunicates': { fr: 'Méduses & tuniciers', ar: 'قناديل البحر' },
  'starfish & brittle stars': { fr: 'Étoiles de mer', ar: 'نجوم البحر' },
  'sea urchins': { fr: 'Oursins', ar: 'قنافذ البحر' },
  'sand eels': { fr: 'Lançons', ar: 'أسماك الرمل الدقيقة' },
  barnacles: { fr: 'Balanes', ar: 'القشريات الملتصقة بالصخور' },
};

export function trPrey(item: string, lang: Lang): string {
  if (!item || lang === 'en') return item;
  const hit = PREY_MAP[item.trim().toLowerCase()];
  if (!hit) return item;
  return lang === 'fr' ? hit.fr : hit.ar;
}

const MONTH_NAME_MAP: Record<string, { fr: string; ar: string }> = {
  jan: { fr: 'Janv', ar: 'يناير' },
  feb: { fr: 'Févr', ar: 'فبراير' },
  mar: { fr: 'Mars', ar: 'مارس' },
  apr: { fr: 'Avr', ar: 'أبريل' },
  may: { fr: 'Mai', ar: 'ماي' },
  jun: { fr: 'Juin', ar: 'يونيو' },
  jul: { fr: 'Juil', ar: 'يوليوز' },
  aug: { fr: 'Août', ar: 'غشت' },
  sep: { fr: 'Sept', ar: 'شتنبر' },
  oct: { fr: 'Oct', ar: 'أكتوبر' },
  nov: { fr: 'Nov', ar: 'نونبر' },
  dec: { fr: 'Déc', ar: 'دجنبر' },
};

export function trPeak(peak: string | null | undefined, lang: Lang): string {
  if (!peak || lang === 'en') return peak || '';
  let out = String(peak);
  if (lang === 'ar') {
    out = out
      .replace(/year-round/gi, 'طوال السنة')
      .replace(/year round/gi, 'طوال السنة')
      .replace(/\bpeak\b/gi, 'الذروة')
      .replace(/\bspring\b/gi, 'الربيع')
      .replace(/\bsummer\b/gi, 'الصيف')
      .replace(/\bautumn\b|\bfall\b/gi, 'الخريف')
      .replace(/\bwinter\b/gi, 'الشتاء');
  } else if (lang === 'fr') {
    out = out
      .replace(/year-round/gi, 'Toute l’année')
      .replace(/year round/gi, 'Toute l’année')
      .replace(/\bpeak\b/gi, 'pic')
      .replace(/\bspring\b/gi, 'printemps')
      .replace(/\bsummer\b/gi, 'été')
      .replace(/\bautumn\b|\bfall\b/gi, 'automne')
      .replace(/\bwinter\b/gi, 'hiver');
  }
  out = out.replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b/gi, (m) => {
    const key = m.slice(0, 3).toLowerCase();
    const hit = MONTH_NAME_MAP[key];
    if (!hit) return m;
    return lang === 'fr' ? hit.fr : hit.ar;
  });
  return out;
}

export function trMinSize(size: string | null | undefined, lang: Lang): string {
  if (!size || lang === 'en') return size || '—';
  let out = String(size);
  if (lang === 'ar') {
    return out
      .replace(/\(regional\)/gi, '(حسب الجهة)')
      .replace(/\(recommended\)/gi, '(موصى به)')
      .replace(/no official limit/gi, 'لا يوجد حد رسمي')
      .replace(/\bcm\b/gi, 'سم')
      .replace(/\bmm\b/gi, 'مم')
      .replace(/\bkg\b/gi, 'كلغ');
  }
  if (lang === 'fr') {
    return out
      .replace(/\(regional\)/gi, '(régional)')
      .replace(/\(recommended\)/gi, '(recommandé)')
      .replace(/no official limit/gi, 'Aucune taille officielle');
  }
  return out;
}

export function trSafety(text: string | null | undefined, lang: Lang): string {
  if (!text || lang === 'en') return text || '—';
  let out = String(text);
  if (lang === 'ar') {
    out = out
      .replace(/observe legal size/gi, 'احترم الحجم القانوني الأدنى')
      .replace(/beware sneaker waves/gi, 'احذر من الموجات المفاجئة')
      .replace(/venomous spines/gi, 'أشواك سامة — لا تلمسها بيدك')
      .replace(/sharp teeth/gi, 'أسنان حادة — استعمل ملقطاً')
      .replace(/slippery rocks/gi, 'صخور زلقة — انتبه لموضع قدميك')
      .replace(/release juveniles/gi, 'أعد الصغار إلى البحر')
      .replace(/use gloves/gi, 'استعمل قفازات واقية')
      .replace(/protected species/gi, 'نوع محمي — يُنصح بالإطلاق');
  } else if (lang === 'fr') {
    out = out
      .replace(/observe legal size/gi, 'Respectez la taille légale')
      .replace(/beware sneaker waves/gi, 'Méfiez-vous des vagues scélérates')
      .replace(/venomous spines/gi, 'Épines venimeuses — ne pas saisir à main nue')
      .replace(/sharp teeth/gi, 'Dents tranchantes — utilisez une pince')
      .replace(/slippery rocks/gi, 'Rochers glissants')
      .replace(/release juveniles/gi, 'Relâchez les juvéniles')
      .replace(/use gloves/gi, 'Portez des gants')
      .replace(/protected species/gi, 'Espèce protégée');
  }
  return out;
}

export function trHabitatPhrase(text: string | null | undefined, lang: Lang): string {
  if (!text || lang === 'en') return text || '';
  let out = String(text);
  if (lang === 'ar') {
    out = out
      .replace(/deep crevices/gi, 'الشقوق العميقة')
      .replace(/cliff drop-offs/gi, 'حواف الجروف الصخرية')
      .replace(/shellfish beds/gi, 'مناطق المحار وبوزروك')
      .replace(/sand-rock edges/gi, 'الحدود بين الرمل والصخر')
      .replace(/mixed sand-rock/gi, 'قاع مختلط بين الرمل والصخر')
      .replace(/sand-mud bays/gi, 'خلجان رملية طينية')
      .replace(/algae-covered flat rocks/gi, 'صخور مسطحة مغطاة بالطحالب')
      .replace(/algae ledges/gi, 'حواف صخرية بالطحالب')
      .replace(/rocky reefs/gi, 'شعاب صخرية')
      .replace(/rocky points/gi, 'رؤوس صخرية')
      .replace(/rocky shores?/gi, 'شواطئ صخرية')
      .replace(/shallow rock flats/gi, 'مسطحات صخرية ضحلة')
      .replace(/surf foam/gi, 'رغوة الأمواج')
      .replace(/flat sandy beaches/gi, 'شواطئ رملية مسطحة')
      .replace(/sandy beaches/gi, 'شواطئ رملية')
      .replace(/sandy bottoms?/gi, 'قاع رملي')
      .replace(/sand near rocks/gi, 'رمل قرب الصخور')
      .replace(/first\/second baïnes/gi, 'الحفر الساحلية الأولى والثانية')
      .replace(/deep channels/gi, 'قنوات عميقة')
      .replace(/clear cliffs/gi, 'جروف بمياه صافية')
      .replace(/harbor edges/gi, 'حواف الموانئ')
      .replace(/estuaries/gi, 'مصبات الأودية')
      .replace(/lagoons/gi, 'البحيرات الساحلية')
      .replace(/harbors?|ports?/gi, 'الموانئ')
      .replace(/jetties|breakwaters/gi, 'الحواجز الصخرية')
      .replace(/deep water/gi, 'المياه العميقة')
      .replace(/midwater/gi, 'وسط العمود المائي')
      .replace(/seagrass/gi, 'الأعشاب البحرية')
      .replace(/open water/gi, 'المياه المفتوحة')
      .replace(/boulders/gi, 'صخور كبيرة')
      .replace(/kelp/gi, 'أعشاب بحرية كثيفة')
      .replace(/platins/gi, 'المسطحات الصخرية')
      .replace(/\(المسطحات الصخرية\)/gi, '');
  }
  return out;
}

export function trDepth(depth: string | null | undefined, lang: Lang): string {
  if (!depth || lang === 'en') return depth || '—';
  let out = String(depth).replace(/-/g, '–');
  if (lang === 'ar') {
    out = out.replace(/\bm\b/gi, 'م');
  }
  return out;
}

export function trBaitPhrase(text: string | null | undefined, lang: Lang): string {
  if (!text || lang === 'en') return text || '';
  if (lang === 'fr') return trBait(text, lang);
  const direct = trBait(text, lang);
  if (direct !== text) return direct;
  return String(text)
    .replace(/sardine pelote/gi, 'بيلوطة السردين')
    .replace(/sardine paste/gi, 'عجينة السردين')
    .replace(/sardine strips?/gi, 'شرائح السردين')
    .replace(/whole sardine/gi, 'سردينة كاملة')
    .replace(/bread paste/gi, 'عجينة الخبز')
    .replace(/live mullet/gi, 'بوري حي')
    .replace(/live shrimp/gi, 'كروفيت حي')
    .replace(/tiny shrimp|small shrimp/gi, 'كروفيت صغير')
    .replace(/shrimp|prawns?/gi, 'الروبيان (كروفيت)')
    .replace(/squid strips?/gi, 'شرائح الكلامار')
    .replace(/whole squid/gi, 'كلامار كامل')
    .replace(/squid/gi, 'الكلامار')
    .replace(/cuttlefish/gi, 'السيبيا')
    .replace(/octopus/gi, 'الأخطبوط')
    .replace(/razor clams?/gi, 'الكوطو (موس البحر)')
    .replace(/mussels?/gi, 'بوزروك')
    .replace(/marine worms?|small worms?|worms?/gi, 'ديدان البحر')
    .replace(/crabs?/gi, 'السلطعون (عقريش)')
    .replace(/sardines?/gi, 'السردين')
    .replace(/metal jigs?/gi, 'طعم معدني (جيغ)')
    .replace(/poppers?/gi, 'بوبر سطحي')
    .replace(/sabiki/gi, 'سابيكي (ريش)')
    .replace(/sea urchin/gi, 'قنفذ البحر')
    .replace(/limpets?/gi, 'باتيلا')
    .replace(/bibi/gi, 'بيبي');
}

export function trRigPhrase(text: string | null | undefined, lang: Lang): string {
  if (!text || lang === 'en') return text || '—';
  let out = String(text);
  if (lang === 'ar') {
    out = out
      .replace(/surfcasting|surf/gi, 'سيرف كاستينغ')
      .replace(/float/gi, 'عوامة (فلوط)')
      .replace(/spinning/gi, 'سبينينغ')
      .replace(/jigging/gi, 'جيغينغ')
      .replace(/pelote/gi, 'بيلوطة')
      .replace(/treble/gi, 'سنارة ثلاثية')
      .replace(/hook/gi, 'سنارة')
      .replace(/leader/gi, 'ليدر')
      .replace(/fluorocarbon/gi, 'فلوروكاربون')
      .replace(/braid/gi, 'بريد')
      .replace(/sinker/gi, 'رصاصة')
      .replace(/rod/gi, 'قصبة')
      .replace(/\bor\b/gi, 'أو')
      .replace(/\bwith\b/gi, 'مع')
      .replace(/\bmm\b/gi, 'مم')
      .replace(/\bcm\b/gi, 'سم')
      .replace(/(\d)\s*m\b/gi, '$1 م');
  }
  return out;
}



