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

