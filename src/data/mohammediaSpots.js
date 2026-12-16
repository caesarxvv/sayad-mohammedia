// Mohammedia coastal zones. Coordinates are WGS84 (lat, lon).
// `idealSwell`, `bestTide`, `bestTimes`, `idealWindMax` and `species` feed the scoring engine.

export const MOHAMMEDIA_BOUNDS = {
  south: 33.64,
  west: -7.48,
  north: 33.76,
  east: -7.28,
};

export const MOHAMMEDIA_CENTER = { lat: 33.708, lon: -7.385 };

export const MOHAMMEDIA_SPOTS = [
  {
    id: "port_jetty",
    order: 1,
    name: "Jetée du Port de Mohammedia",
    nameFr: "Jetée du Port de Mohammedia",
    nameAr: "كسر أمواج ميناء المحمدية",
    shortName: "Port Jetty",
    shortFr: "Jetée du Port",
    shortAr: "الميناء",
    lat: 33.7135,
    lon: -7.386,
    type: "Breakwater / Deep Rock",
    typeFr: "Digue / Roches profondes",
    typeAr: "كسر أمواج / صخور عميقة",
    terrain: "breakwater",
    rocky: true,
    maxWave: 2.0,
    idealSwell: { min: 0.6, max: 1.8 },
    swellTolerance: 0.9,
    bestTide: ["rising"],
    bestTimes: ["dawn", "dusk", "night"],
    idealWindMax: 32,
    preferredWindDirs: ["N", "NNE", "NE", "ENE", "E", "ESE", "SE"],
    species: ["SP-01","SP-04","SP-05","SP-09","SP-10","SP-11","SP-12","SP-16","PR-03","PR-04","PR-08","PL-02","PL-03","PL-04","PL-06","PL-07","RK-03","RK-06","RK-07","RK-08","CE-01","CE-02","CE-03","CE-04"],
    description: {
      en: "Deep-water breakwater at the mouth of Mohammedia port, with strong currents, rocky drop-offs and easy access to deep water.",
      fr: "Digue en eau profonde à l'entrée du port de Mohammedia, avec courants marqués, tombants rocheux et accès facile au large.",
      ar: "كسر أمواج في المياه العميقة عند مدخل ميناء المحمدية، مع تيارات قوية وصخور عميقة ووصول سهل إلى المياه البعيدة.",
    },
    safetyNote: {
      en: "High wave-overtopping risk when Atlantic swell exceeds 2.0 m or the period is over 14 s. Never stand on the outer blocks in big surf.",
      fr: "Risque de paquets de mer quand la houle dépasse 2,0 m ou que la période dépasse 14 s. Ne restez pas sur les blocs extérieurs par grosse mer.",
      ar: "خطر ارتفاع الموج فوق الكسر عندما يتجاوز علو الموج 2.0 م أو الدوران 14 ثانية. لا تقف على الصخور الخارجية عند البحر القوي.",
    },
    tip: {
      en: "Fish the inside edge on the rising tide and cast along the current line at dusk. Always keep an escape route clear.",
      fr: "Pêchez le bord intérieur à marée montante et lancez le long du courant au crépuscule. Gardez toujours une issue libre.",
      ar: "اصطد من الحافة الداخلية مع المد الطالع، وارمِ بعيدا على خط التيار عند الغروب. احتفظ دائما بمخرج آمن.",
    },
  },
];
