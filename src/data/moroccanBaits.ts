import type { Lang } from '../types';

export type BaitCategory = 'fish_paste' | 'shellfish_worms' | 'cephalopods' | 'lures';

export type BaitManual = {
  id: string;
  category: BaitCategory;
  image: string;
  name: Record<Lang, string>;
  darija: string;
  summary: Record<Lang, string>;
  hookSize: string;
  elasticThread: Record<Lang, string>;
  bestTerrain: Record<Lang, string>;
  bestSea: Record<Lang, string>;
  prepStorage: Record<Lang, string>;
  steps: Record<Lang, string[]>;
  proTip: Record<Lang, string>;
  matchKeywords: string[];
};

export const MOROCCAN_BAIT_MANUALS: BaitManual[] = [
  {
    id: 'pelote_sardine',
    category: 'fish_paste',
    image: '/img/baits/01_pelote_and_sardine_BT01-BT04.webp',
    name: {
      en: 'Sardine Pelote (Moroccan Ground Paste)',
      fr: 'Pelote à la Sardine (Pâte marocaine)',
      ar: 'البيلوطة (عجينة السردين المغربية)',
    },
    darija: 'البيلوطة · Pelote',
    summary: {
      en: 'Morocco’s #1 rock-fishing bait for white seabream (sargo), zebra bream, and oblade in oxygenated Atlantic foam.',
      fr: 'L’appât roi des roches au Maroc pour le sar (chergo), le sar tambour et l’oblade dans l’écume atlantique.',
      ar: 'الطعم رقم 1 للصيد من الصخور في المغرب للشرغو والحداد والزريق داخل الرغوة الأطلسية.',
    },
    hookSize: 'Treble #6 – #10 · Single #4 – #8',
    elasticThread: { en: 'Not needed (molded firm)', fr: 'Non requis (pâte ferme)', ar: 'غير مطلوب (عجينة متماسكة)' },
    bestTerrain: { en: 'Rocky ledges, reefs & port breakwaters', fr: 'Roches plates, récifs & digues', ar: 'الصخور المسطحة، الشعاب وكاسر الأمواج' },
    bestSea: { en: 'Foamy whitewater (0.8–1.8m swell) · Rising tide', fr: 'Écume oxygénée (houle 0,8–1,8 m) · Montante', ar: 'رغوة غنية بالأكسجين (موج 0.8–1.8م) · مد طالع' },
    prepStorage: {
      en: 'Grind 1 kg fresh oily sardines with bones removed, mix with 150–250 g fine semolina/flour and a splash of sardine oil + fine beach sand until it holds a firm non-sticky ball. Keep shaded in a cool cloth — never add freshwater.',
      fr: 'Hachez 1 kg de sardines fraîches sans arêtes, mélangez avec 150–250 g de semoule fine/farine, un filet d’huile de sardine et une pincée de sable sec jusqu’à obtenir une boule ferme. Gardez à l’ombre sans eau douce.',
      ar: 'اطحن 1 كلغ سردين طازج منزوع الشوك، اخلطه مع 150–250 غ سميد ناعم أو دقيق وقليل من زيت السردين ورشة رمل بحر ناعم حتى تتماسك العجينة ولا تلتصق باليد. احفظها في الظل دون ماء عذب.',
    },
    steps: {
      en: [
        'Pinch a walnut-sized ball of pelote and squeeze out air bubbles between your fingers.',
        'Hide a small treble hook (#6–#8) or long-shank single hook inside the center so only the sharp points barely touch the outer skin.',
        'Shape it into a smooth pear around the eye of the hook to survive a gentle lob cast.',
        'Throw 2–3 small chum balls into the foam edge first, then drift your float right through the oily scent slick.',
      ],
      fr: [
        'Prenez une noisette de pelote et pressez-la pour chasser l’air.',
        'Cachez un petit triple (n° 6–8) ou hameçon simple au cœur en laissant affleurer les pointes.',
        'Modelez une poire bien lisse autour de l’œillet pour résister au lancer souple.',
        'Amorcez 2 à 3 boulettes dans la bordure d’écume, puis faites dériver votre flotteur dans la trace huileuse.',
      ],
      ar: [
        'خذ كرة بحجم الجوزة من البيلوطة واعصرها جيداً بين أصابعك لإخراج الهواء.',
        'أخفِ الصنارة الثلاثية (#6–#8) أو الفردية داخل قلب العجينة مع إبقاء الأطراف قريبة من السطح.',
        'شكّل العجينة كإجاصة ناعمة حول عنق الصنارة لتثبت جيداً عند الرمي الهادئ.',
        'ارمِ 2–3 كرات صغيرة للتطعيم في حافة الرغوة أولاً، ثم مرّر العوامة مباشرة في مسار رائحة الزيت.',
      ],
    },
    proTip: {
      en: 'If small fish strip your pelote too fast, knead in a bit more fine flour or wrap a pinch of cotton wool into the paste for extra toughness.',
      fr: 'Si les petits poissons mangent trop vite, ajoutez un peu de farine ou une pincée de coton cardé pour durcir la tenue.',
      ar: 'إذا كانت الأسماك الصغيرة تأكل العجينة بسرعة، أضف قليلاً من الدقيق أو خيوط قطن دقيقة لتقوية تماسكها على الصنارة.',
    },
    matchKeywords: ['pelote', 'paste', 'sardine', 'bread', 'dough', 'sar', 'sargo', 'mullet'],
  },
  {
    id: 'sardine_mackerel',
    category: 'fish_paste',
    image: '/img/baits/06_sardine_and_mackerel_BT22.webp',
    name: {
      en: 'Fresh Sardine & Mackerel (Whole / Fillets)',
      fr: 'Sardine & Maquereau frais (Entier / Filets)',
      ar: 'السردين والماكريل الطازج (كامل أو شرائح)',
    },
    darija: 'السردين / كابايلا · Sardine',
    summary: {
      en: 'The ultimate oily predator bait along Morocco’s Atlantic beaches for meagre (courbine), sea bass, bluefish, and conger.',
      fr: 'L’appât gras incontournable des plages atlantiques pour courbine, bar (loup), tassergal et congre.',
      ar: 'أقوى طعم دهني للمفترسات على شواطئ الأطلسي للقرب (الكوربين)، الدرعي، الشنشار والفرخ.',
    },
    hookSize: 'Single #1 – #4/0 · Tandem / Pennell rig',
    elasticThread: { en: 'Essential (15–20 tight wraps)', fr: 'Indispensable (15–20 tours serrés)', ar: 'ضروري جداً (15–20 لفة محكمة)' },
    bestTerrain: { en: 'Surf beaches, river mouths & deep breakwaters', fr: 'Plages de surf, embouchures & digues profondes', ar: 'شواطئ الأمواج، مصبات الأودية والموانئ' },
    bestSea: { en: 'Dusk, night & murky post-storm surf', fr: 'Crépuscule, nuit & mer teintée après coup de vent', ar: 'الغروب، الليل والمياه العكرة بعد هيجان البحر' },
    prepStorage: {
      en: 'Choose firm, shiny-eyed sardines or mackerel. To firm up soft fillets for 100 m surfcasting, lightly sprinkle coarse sea salt on both sides for 30 minutes on newspaper before leaving.',
      fr: 'Choisissez des sardines fermes aux yeux brillants. Pour lancer à 100 m, salez légèrement les filets au gros sel 30 min sur papier absorbant pour raffermir la chair.',
      ar: 'اختر سرديناً طازجاً بعيون لامعة وجسم متماسك. للرمي البعيد (100م)، رشّ الشرائح بملح البحر الخشن لمدة 30 دقيقة فوق ورق ماص لتتماسك اللحمة.',
    },
    steps: {
      en: [
        'For fillets: butterfly two fillets inside-out (oily flesh facing outward, shiny skin inside) for maximum scent trail.',
        'Place your hook (#1/0–#3/0) along the spine with the point fully exposed near the wider end.',
        'Wrap bait elastic tightly from top to bottom and back up, locking the head and tail firmly to the hook shank.',
        'For big meagre/bluefish at night, use a whole headless sardine on a 2-hook Pennell rig with a baiting needle.',
      ],
      fr: [
        'En filet : placez deux filets chair vers l’extérieur (peau à l’intérieur) pour diffuser un maximum d’odeur.',
        'Alignez l’hameçon (1/0–3/0) avec la pointe bien dégagée vers la partie large.',
        'Ligatez fermement au fil élastique de haut en bas puis remontez en serrant la tête sur la hampe.',
        'Pour grosse courbine ou tassergal la nuit, montez une sardine entière sans tête sur un montage Pennell à 2 hameçons.',
      ],
      ar: [
        'للشرائح: ضع شريحتين بحيث يكون اللحم الدهني للخارج والجلد للداخل لإطلاق أقوى رائحة في الماء.',
        'ثبّت الصنارة (#1/0–#3/0) على طول الشريحة مع ترك الرأس الحاد مكشوفاً بالكامل.',
        'لفّ خيط المطاط (فيل إيلاستيك) بإحكام من الأعلى للأسفل ثم صعوداً لتثبيت الطعم على ساق الصنارة.',
        'للقرب الكبير والشنشار ليلاً، استعمل سردينة كاملة منزوعة الرأس بتركيبة صنارتين (بينيل) وإبرة التطعيم.',
      ],
    },
    proTip: {
      en: 'Mackerel skin is 3× tougher than sardine — cut thin tapered strips (1.5 × 8 cm) when surfcasting into strong Atlantic cross-currents or bluefish.',
      fr: 'La peau de maquereau est 3× plus résistante : découpez des lanières effilées (1,5 × 8 cm) par fort courant ou présence de tassergals.',
      ar: 'جلد الماكريل (كابايلا) أقوى 3 مرات من السردين — قطّعه شرائط رفيعة عند الرمي في التيارات القوية أو عند وجود الشنشار.',
    },
    matchKeywords: ['sardine', 'mackerel', 'anchov', 'pilchard', 'mullet', 'fish', 'baitfish'],
  },
  {
    id: 'shrimp_gambas',
    category: 'shellfish_worms',
    image: '/img/baits/02_crab_and_shrimp_BT05-BT09.webp',
    name: {
      en: 'Fresh Shrimp & Gambas (Peeled / Whole)',
      fr: 'Crevette & Gambas fraîche (Décortiquée / Entière)',
      ar: 'القمرون / الكروفيت الطازج (مقشر أو كامل)',
    },
    darija: 'الكروفيت / القمرون · Crevette',
    summary: {
      en: 'Universal crowd-pleaser across both Atlantic and Mediterranean coasts — deadly for gilt-head bream, sea bass, pageot, and sargo.',
      fr: 'Appât universel Atlantique & Méditerranée — irrésistible pour dorade royale, bar, pageot et sar.',
      ar: 'طعم شامل وفعّال في الأطلسي والمتوسط — ممتاز للدوراد (الزريقة)، الدرعي، الباجو والشرغو.',
    },
    hookSize: 'Single #2 – #6 (Aberdeen / Chinu)',
    elasticThread: { en: 'Recommended for surfcasting', fr: 'Recommandé en surfcasting', ar: 'مستحب للرمي البعيد' },
    bestTerrain: { en: 'Ports, mixed rock-sand channels & beaches', fr: 'Ports, zones mixtes sable-roche & plages', ar: 'الموانئ، القاع المختلط والشواطئ' },
    bestSea: { en: 'Calm to moderate swell · Dawn, day & dusk', fr: 'Houle calme à modérée · Aube, jour & soir', ar: 'موج هادئ إلى متوسط · الفجر، النهار والغروب' },
    prepStorage: {
      en: 'Never buy cooked (pink) shrimp! Always use raw grey/translucent fresh shrimp. Peel the shell (keep the tail fan for scent) and firm lightly with fine salt or sugar for 20 minutes.',
      fr: 'N’utilisez jamais de crevettes cuites ! Choisissez des crevettes crues grises. Décortiquez le corps (gardez la queue) et raffermissez 20 min avec un peu de sel fin ou sucre.',
      ar: 'لا تستعمل أبداً الكروفيت المسلوق! اختر دائماً الكروفيت النيئ الطازج. قشّر الجسم واترك الذيل للرائحة، ورشّ عليه قليلاً من الملح الناعم أو السكر لـ20 دقيقة ليتماسك.',
    },
    steps: {
      en: [
        'Remove the head and shell segments while leaving the last tail segment intact if casting light.',
        'Thread the shrimp tail-first onto a baiting needle or directly onto a Chinu #4–#2 hook following the natural curve.',
        'Bring the hook point cleanly out through the belly or head end so it sets instantly on a shy bite.',
        'Add 6–8 gentle wraps of fine bait elastic for long casts so small bream cannot steal it off the hook.',
      ],
      fr: [
        'Retirez la tête et la carapace en gardant éventuellement le dernier anneau de la queue.',
        'Enfilez la crevette par la queue sur une aiguille ou un hameçon Chinu n° 4–2 en suivant sa courbure.',
        'Faites ressortir la pointe nettement côté tête pour un ferrage instantané.',
        'Ajoutez 6 à 8 tours légers de fil élastique pour résister aux lancers et aux petits poissons.',
      ],
      ar: [
        'أزل الرأس والقشرة واترك القطعة الأخيرة من الذيل للرائحة والتثبيت.',
        'أدخل الكروفيت من جهة الذيل على إبرة التطعيم أو مباشرة على صنارة (#4–#2) متبعاً انحناءها الطبيعي.',
        'أخرج سنّ الصنارة بوضوح من جهة الرأس لضمان تعليق سريع عند أول نقرة.',
        'لفّ 6–8 لفات خفيفة من الخيط المطاطي للرمي البعيد ولمنع الأسماك الصغيرة من سرقته.',
      ],
    },
    proTip: {
      en: 'Keep the raw shrimp heads in a small bucket — crush and toss a handful into port corners to pull gilt-head bream straight to your rig.',
      fr: 'Gardez les têtes crues : écrasez-en une poignée au bord des digues pour attirer les dorades directement sur votre ligne.',
      ar: 'احتفظ برؤوس الكروفيت النيئة، اسحقها وارمها قرب الرصيف لتجذب أسماك الدوراد مباشرة إلى مكان خيطك.',
    },
    matchKeywords: ['shrimp', 'prawn', 'gambas', 'crevette', 'crustace'],
  },
  {
    id: 'shore_crab',
    category: 'shellfish_worms',
    image: '/img/baits/02_crab_and_shrimp_BT05-BT09.webp',
    name: {
      en: 'Live Green Shore Crab (Big Dorade Killer)',
      fr: 'Crabe Vert Vivant (Spécial Grosse Dorade)',
      ar: 'العقريش / السلطعون الحي (قاتل الدوراد الكبير)',
    },
    darija: 'العقريش / السلطعون · Crabe',
    summary: {
      en: 'The selective trophy bait: small bait-stealers ignore it, while big gilt-head bream (dorade royale) and giant sargo crush it whole.',
      fr: 'L’appât sélectif des gros poissons : les petits n’y touchent pas, tandis que les grosses dorades royales le broient.',
      ar: 'طعم الانتقاء للأسماك الكبيرة: تتجاهله الأسماك الصغيرة بينما تسحقه الدوراد الملكية والشرغو الضخم.',
    },
    hookSize: 'Strong Single #1 – #2/0 (Short shank / Circle)',
    elasticThread: { en: 'Optional (wrap across shell to keep alive)', fr: 'Optionnel (ligature sans percer)', ar: 'اختياري (ربط فوق الدرع لإبقائه حياً)' },
    bestTerrain: { en: 'Rocky reefs, mussel beds, ports & estuaries', fr: 'Récifs rocheux, moulières, ports & estuaires', ar: 'الشعاب الصخرية، مناطق بوزروك والموانئ' },
    bestSea: { en: 'Clear to lightly foamy water · Summer & Autumn', fr: 'Eau claire à peu agitée · Été & Automne', ar: 'مياه صافية إلى خفيفة الرغوة · الصيف والخريف' },
    prepStorage: {
      en: 'Collect small-to-medium crabs (2.5–4 cm across the shell) from rock pools at low tide. Store in a ventilated box lined with damp seaweed — never submerge them in stagnant warm water.',
      fr: 'Ramassez des crabes de 2,5 à 4 cm à marée basse. Conservez-les dans une boîte aérée avec des algues humides — jamais dans un seau d’eau chaude stagnante.',
      ar: 'اجمع سلطعونات صغيرة إلى متوسطة (2.5–4 سم) بين الصخور وقت الجزر. احفظها في علبة مهوّاة مع أعشاب بحرية مبللة ولا تغمرها في ماء راكد دافئ.',
    },
    steps: {
      en: [
        'Snap off the two back swimming legs cleanly so the crab cannot dig itself into the sand.',
        'Insert a strong #1 or #1/0 hook into the back leg socket and bring the point out through the next socket — avoiding the vital center so it stays alive.',
        'Alternative (100% live): tie the crab gently onto the hook bend with elastic thread without piercing the shell at all.',
        'Keep your drag light: dorade crushes the crab first, then swims off — strike firmly on the steady run.',
      ],
      fr: [
        'Retirez les deux pattes arrière pour empêcher le crabe de s’enfouir dans le sable.',
        'Passez un hameçon fort (n° 1 ou 1/0) par l’orifice d’une patte arrière et ressortez par la suivante sans toucher le centre vital.',
        'Alternative 100 % vivante : ficelez le crabe sur la courbure avec du fil élastique sans percer la carapace.',
        'Frein réglé souple : la dorade écrase le crabe puis part — ferrez franchement sur le départ continu.',
      ],
      ar: [
        'انزع الأرجل الخلفية بلطف حتى لا يدفن السلطعون نفسه في الرمل.',
        'أدخل صنارة قوية (#1 أو #1/0) من فتحة الرجل الخلفية وأخرجها من الفتحة المجاورة بعيداً عن القلب ليبقى حياً.',
        'طريقة بديلة بدون ثقب: اربط السلطعون بلطف فوق الصنارة بخيط المطاط ليبقى حياً يتحرك.',
        'أرخِ الفرامل قليلاً: الدوراد تسحق السلطعون أولاً ثم تنطلق — اشدد الخيط بقوة عند الانطلاق المستمر.',
      ],
    },
    proTip: {
      en: 'Soft-shell molting crabs (crabe mou) are pure gold in Morocco — wrap lightly in elastic thread and fish on a long 1.5 m fluorocarbon leader.',
      fr: 'Le crabe mou en mue est de l’or pur : ligaturez-le doucement au fil élastique sur un bas de ligne fluorocarbone de 1,5 m.',
      ar: 'السلطعون الطري (في فترة تبديل القشرة) كنز حقيقي — اربطه بلطف بخيط المطاط على خيط فلوروكربون طويل 1.5م.',
    },
    matchKeywords: ['crab', 'crabe', 'hermit', 'crustace'],
  },
  {
    id: 'marine_worms_bibi',
    category: 'shellfish_worms',
    image: '/img/baits/03_bibi_and_ragworm_BT10-BT13.webp',
    name: {
      en: 'Bibi & Marine Worms (Ragworm / Sandworm)',
      fr: 'Bibi & Vers Marins (Néréide / Arénicole)',
      ar: 'بيبي وديدان البحر (حنش البحر / الدود الرملي)',
    },
    darija: 'حنش البحر / بيبي · Ver / Bibi',
    summary: {
      en: 'The undisputed surfcasting champions for sandy beaches — unmatched for striped seabream (marbré), dorade, sole, and sea bass.',
      fr: 'Les champions incontestés du surfcasting sur plage — redoutables pour marbré, dorade, sole et bar.',
      ar: 'أبطال الصيد من الشواطئ الرملية بلا منازع — الأفضل للمربر (الحلامة)، الدوراد، الصول والدرعي.',
    },
    hookSize: 'Long-shank Aberdeen #2 – #6',
    elasticThread: { en: 'Light wraps for Bibi; none for ragworm', fr: 'Léger pour Bibi ; aucun pour vers fins', ar: 'لفات خفيفة للبيبي؛ لا يلزم للدود الرفيع' },
    bestTerrain: { en: 'Sandy surf beaches, gutters & estuaries', fr: 'Plages de sable, baïnes & embouchures', ar: 'الشواطئ الرملية، الحفر الرملية والمصبات' },
    bestSea: { en: 'Light to moderate surf · Dawn, dusk & night', fr: 'Surf léger à modéré · Aube, soir & nuit', ar: 'موج خفيف إلى متوسط · الفجر، الغروب والليل' },
    prepStorage: {
      en: 'Keep marine worms cool (10–14 °C) in their damp sawdust/seaweed tray inside an insulated cooler bag — direct Moroccan sun kills worms in 15 minutes.',
      fr: 'Conservez les vers au frais (10–14 °C) dans leur boîte humide en glacière — le soleil direct les tue en 15 minutes.',
      ar: 'احفظ ديدان البحر في مكان بارد (10–14°م) داخل علبتها الرطبة في حافظة مبردة — الشمس المباشرة تقتلها في 15 دقيقة.',
    },
    steps: {
      en: [
        'Use a thin hollow brass baiting needle (aiguille à ver) — never impale worms in clumps if you want distant casts.',
        'Slide the worm smoothly onto the needle starting from the head (for Bibi, push the needle gently through the center without popping its inner juice).',
        'Insert your hook point into the hollow tip of the needle and slide the worm down onto the hook shank and slightly up the line.',
        'Leave the last 2 cm dangling freely past the hook bend to wiggle naturally in the surf current.',
      ],
      fr: [
        'Utilisez une aiguille à ver fine en laiton — ne piquez pas le ver en boule pour lancer loin.',
        'Enfilez le ver délicatement par la tête (pour le Bibi, traversez le centre sans crever son jus interne).',
        'Placez la pointe de l’hameçon dans le creux de l’aiguille et faites glisser le ver sur la hampe et le fil.',
        'Laissez 2 cm libres au bout pour onduler naturellement dans le courant.',
      ],
      ar: [
        'استعمل إبرة تطعيم نحاسية رفيعة مجوفة (إبرة الدود) — لا تشكّ الدودة بشكل عشوائي.',
        'أدخل الدودة برفق عبر الإبرة بدءاً من الرأس (للبـيبي، مرّر الإبرة بالوسط دون تفجير السائل الداخلي).',
        'ضع سنّ الصنارة في طرف الإبرة واسحب الدودة بانسيابية لتغطي الصنارة وجزءاً بسيطاً من الخيط.',
        'اترك آخر 2 سم حرّة لتتحرك بشكل طبيعي ومغري في تيار الموج.',
      ],
    },
    proTip: {
      en: 'For big Atlantic dorade, thread a whole medium Bibi onto a long #1/0 hook with 5 loose wraps of elastic — its glowing iodine scent works even at night.',
      fr: 'Pour la grosse dorade atlantique, enfilez un Bibi entier sur un hameçon 1/0 avec 5 tours d’élastique : son odeur iodée agit même la nuit.',
      ar: 'لبدوراد الأطلسي الكبير، مرّر بيبي كاملاً على صنارة طويلة #1/0 مع 5 لفات خفيفة من المطاط — رائحته القوية تعمل حتى ليلاً.',
    },
    matchKeywords: ['worm', 'ragworm', 'lugworm', 'sandworm', 'bibi', 'bloodworm', 'nereis', 'ver'],
  },
  {
    id: 'mussel_razor_urchin',
    category: 'shellfish_worms',
    image: '/img/baits/04_mussel_razorclam_urchin_BT14-BT18.webp',
    name: {
      en: 'Mussel, Razor Clam & Sea Urchin',
      fr: 'Moule, Couteau & Oursin (Coquillages)',
      ar: 'بوزروك، الكوطو وقنفذ البحر (المحاريات)',
    },
    darija: 'بوزروك / كوطو · Moule & Couteau',
    summary: {
      en: 'Natural rock-edge delicacies already growing on Morocco’s coast — top triggers for wary sargo, dorade, wrasse, and triggerfish.',
      fr: 'Délices naturels présents sur nos côtes — déclencheurs immédiats pour sar méfiant, dorade, vieille et baliste.',
      ar: 'أطعمة طبيعية تنمو أصلاً على صخور سواحلنا — تجذب الشرغو الحذر، الدوراد، البوقا والحلوفة.',
    },
    hookSize: 'Single #2 – #6 (Strong forged)',
    elasticThread: { en: 'Essential (wraps soft meat cleanly)', fr: 'Indispensable (maintient la chair molle)', ar: 'ضروري جداً (لتثبيت اللحم الطري)' },
    bestTerrain: { en: 'Mussel-covered rocks, reefs & sandy bays', fr: 'Roches à moules, récifs & baies sableuses', ar: 'الصخور الغنية ببوزروك، الشعاب والخلجان' },
    bestSea: { en: 'Clear water & rising tide over reef shelves', fr: 'Eau claire & marée montante sur les dalles', ar: 'مياه صافية ومد طالع فوق الصفائح الصخرية' },
    prepStorage: {
      en: 'Keep shellfish alive in a damp cloth until rigging. For Razor Clam (couteau), tie live clams together in a bundle with rubber bands so they stay closed and juicy all day.',
      fr: 'Gardez les coquillages vivants dans un linge humide. Pour les couteaux, maintenez-les serrés en botte par un élastique pour qu’ils restent fermés et frais.',
      ar: 'احفظ المحاريات حية في قماش مبلل حتى وقت الصيد. بالنسبة للكوطو، اربط الحبات معاً بمطاط لتبقى مغلقة وطازجة طوال اليوم.',
    },
    steps: {
      en: [
        'Mussel (Bozroug): shuck 2–3 fresh mussels, pierce the tougher dark rim first, pile the soft orange flesh onto the hook, and wrap tightly in bait elastic like a small sausage.',
        'Razor Clam (Couteau): either rig whole inside its cracked shell (secured with elastic for big dorade) or slide the peeled meat onto a needle and bind firmly.',
        'Sea Urchin: crack open with gloves, spoon out the bright orange roe (gonads), wrap inside a tiny mussel/squid pocket or elastic mesh on a #6 hook.',
        'Drop crushed shells around your feet on rocky ledges as natural chumming to draw sargo in fast.',
      ],
      fr: [
        'Moule : ouvrez 2–3 moules fraîches, piquez d’abord le bord ferme, enroulez la chair et ligaturez au fil élastique en petit boudin.',
        'Couteau : montez-le entier dans sa coquille ficelée pour grosse dorade, ou décortiqué à l’aiguille bien ligaturé.',
        'Oursin : ouvrez avec des gants, récupérez le corail orange et enveloppez-le dans un petit morceau de moule ou fil élastique.',
        'Écrasez quelques coquilles vides au bord des roches pour amorcer naturellement le poste.',
      ],
      ar: [
        'بوزروك: افتح 2–3 حبات طازجة، اغرس الصنارة في الحافة المتماسكة أولاً ثم لفّ اللحم البرتقالي بخيط المطاط بإحكام.',
        'الكوطو: ركّبه كاملاً بقشرته المربوطة للدوراد الكبير، أو مقشراً عبر الإبرة وملفوفاً بخيط المطاط.',
        'قنفذ البحر: افتحه بقفازات، استخرج البيض البرتقالي وثبّته بخيط المطاط أو داخل قطعة صغيرة من بوزروك على صنارة #6.',
        'كسّر بعض القشور الفارغة وارمها حول الصخور كـتطعيم طبيعي يجلب الشرغو بسرعة.',
      ],
    },
    proTip: {
      en: 'When big dorade are picky on sandy beaches, a whole razor clam tied inside its own shell with 10 wraps of elastic resists crabs and delivers massive crunch.',
      fr: 'Quand les dorades sont méfiantes sur plage, un couteau entier dans sa coquille ligaturée résiste aux crabes et déclenche de grosses touches.',
      ar: 'عندما تكون الدوراد حذرة في الشواطئ الرملية، الكوطو الكامل داخل قشرته المربوطة يقاوم السلطعون ويعطي نتائج مذهلة.',
    },
    matchKeywords: ['mussel', 'clam', 'razor', 'urchin', 'limpet', 'cockle', 'shellfish', 'mollusc', 'bivalve'],
  },
  {
    id: 'squid_cuttlefish',
    category: 'cephalopods',
    image: '/img/baits/05_squid_and_octopus_BT19-BT21.webp',
    name: {
      en: 'Squid, Cuttlefish & Octopus Tentacle',
      fr: 'Calamar, Seiche & Tentacule de Poulpe',
      ar: 'الكلامار، السيبيا وأرجل الأخطبوط (الروطال)',
    },
    darija: 'الكلامار / السيبيا / الروطال · Calamar',
    summary: {
      en: 'Tough, glowing white Atlantic all-rounder that survives 120 m power casts and stays on the hook through heavy surf for meagre, bass, dentex, and sargo.',
      fr: 'Appât blanc ultra-résistant aux lancers de 120 m et aux fortes vagues — idéal pour courbine, bar, denti et gros sar.',
      ar: 'طعم أبيض شديد المتانة يتحمل الرمي لمسافة 120م والأمواج القوية — رائع للقرب، الدرعي، الدانتي والشرغو الكبير.',
    },
    hookSize: 'Single #2 – #4/0 (J-hook or Circle)',
    elasticThread: { en: 'Medium wraps (keeps strips aerodynamic)', fr: 'Ligature moyenne (lancer aérodynamique)', ar: 'لفات متوسطة (لشكل انسيابي عند الرمي)' },
    bestTerrain: { en: 'All Atlantic beaches, deep reefs & breakwaters', fr: 'Toutes plages atlantiques, récifs & digues', ar: 'جميع شواطئ الأطلسي، الشعاب العميقة والموانئ' },
    bestSea: { en: 'Rough surf, night sessions & murky water', fr: 'Forte houle, pêche de nuit & eau trouble', ar: 'الأمواج القوية، الصيد الليلي والمياه العكرة' },
    prepStorage: {
      en: 'Fresh unwashed cuttlefish (seiche) with its natural ink slime intact outfishes bleached supermarket squid 3-to-1! Keep chilled on ice without washing in tap water.',
      fr: 'La seiche fraîche non lavée (avec son mucus et un peu d’encre) bat le calamar blanchi 3 fois sur 1 ! Gardez sur glace sans jamais rincer à l’eau du robinet.',
      ar: 'السيبيا الطازجة غير المغسولة (بمادتها الطبيعية وحبرها) تتفوق 3 مرات على الكلامار المجمد المغسول! احفظها مبردة دون غسلها بماء الصنبور.',
    },
    steps: {
      en: [
        'Cut a triangular pennant strip (2 cm wide × 8–10 cm long) from fresh squid/cuttlefish mantle, or peel a firm white octopus tentacle.',
        'Tenderize the strip lightly with the back of your knife so juices leak out immediately in the water.',
        'Weave the hook cleanly through the strip 2–3 times (or slide onto a baiting needle) leaving the tapered tail free to flutter.',
        'For surfcasting, wrap the top 2/3 firmly with bait elastic leaving the fluttering tail tip & sharp hook point completely free.',
      ],
      fr: [
        'Découpez une lanière en triangle (2 × 8–10 cm) dans le manteau frais, ou pelez une tentacule de poulpe.',
        'Tapotez légèrement la chair au dos du couteau pour libérer le jus dans l’eau.',
        'Piquez l’hameçon en couture 2 à 3 fois en laissant la pointe fine flotter librement.',
        'En surfcasting, ligaturez les deux tiers supérieurs au fil élastique en dégageant bien la pointe de l’hameçon.',
      ],
      ar: [
        'قطّع شريطاً مثلثاً (عرض 2 سم × طول 8–10 سم) من لحم الكلامار/السيبيا الطازج، أو قشّر رجل أخطبوط بيضاء.',
        'اطرق الشريط برفق بظهر السكين لتنفتح الألياف وتنتشر العصارة والرائحة في الماء.',
        'أدخل الصنارة بخياطة مرتين إلى ثلاث مرات مع ترك الذيل الرفيع حراً يرفرف في التيار.',
        'للرمي البعيد، لفّ الثلثين العلويين بخيط المطاط مع إبقاء الذيل وسنّ الصنارة مكشوفين تماماً.',
      ],
    },
    proTip: {
      en: 'Combine a strip of white cuttlefish with a juicy sardine fillet wrapped inside ("calamar-sardine sandwich") — unbeatable for big Moroccan night meagre!',
      fr: 'Associez une lanière de seiche avec un filet de sardine à l’intérieur (« sandwich seiche-sardine ») — imparable pour la grosse courbine de nuit !',
      ar: 'ادمج شريط سيبيا بيضاء مع شريحة سردين داخلها («سندويتش سيبيا-سردين») — خلطة خارقة لصيد القرب الكبير ليلاً!',
    },
    matchKeywords: ['squid', 'cuttlefish', 'octopus', 'calamar', 'seiche', 'poulpe', 'cephalopod'],
  },
  {
    id: 'bread_paste_float',
    category: 'fish_paste',
    image: '/img/baits/09_bread_paste_elastic.webp',
    name: {
      en: 'Bread Dough & Cheese Paste (Mullet & Salema)',
      fr: 'Pâte de Pain & Fromage (Mulet & Saupe)',
      ar: 'عجينة الخبز والجبن (للبوري والحلبة)',
    },
    darija: 'العجينة / الخبز · Pâte de pain',
    summary: {
      en: 'Clean, zero-mess beginner favorite for calm port basins, estuaries, and sunny coves targeting grey mullet (bouri), salema, and bogue.',
      fr: 'Appât propre et facile pour les ports, estuaires et criques calmes — idéal pour mulet (bouri), saupe et bogue.',
      ar: 'طعم نظيف وسهل للمبتدئين في الموانئ، المصبات والخلجان الهادئة لصيد البوري، الحلبة والبوكة.',
    },
    hookSize: 'Fine Single #8 – #14 or Small Treble #10',
    elasticThread: { en: 'Not needed (press firm on hook)', fr: 'Non requis (pression ferme)', ar: 'غير مطلوب (تُضغط جيداً)' },
    bestTerrain: { en: 'Harbor walls, marinas, river mouths & calm coves', fr: 'Quais portuaires, marinas & embouchures calmes', ar: 'أرصفة الموانئ، المارينا ومصبات الأودية الهادئة' },
    bestSea: { en: 'Calm clear water (< 1.0 m) · Daytime & sunny afternoons', fr: 'Eau calme et claire (< 1 m) · Journée ensoleillée', ar: 'ماء هادئ وصافٍ (< 1م) · النهار وبعد الظهر' },
    prepStorage: {
      en: 'Soak crusty white bread crumb briefly in seawater, squeeze dry inside a clean towel, then knead with a little grated cheese or flour until elastic and rubbery.',
      fr: 'Trempez rapidement de la mie de pain dans l’eau de mer, essorez dans un torchon puis malaxez avec un peu de fromage râpé ou farine jusqu’à obtenir une pâte élastique.',
      ar: 'بلّل لبّ الخبز الأبيض قليلاً بماء البحر، اعصره في قماش نظيف ثم اعجنه مع قليل من الجبن المبشور أو الدقيق حتى يصبح مطاطياً.',
    },
    steps: {
      en: [
        'Use a sensitive slim float (2–5 g) and light fluorocarbon leader (0.16–0.22 mm).',
        'Pinch a pea-sized piece of paste and mold it firmly around the hook shank, keeping the tip barely covered.',
        'Throw a few floating bread crusts near the harbor wall to bring schools of mullet to the surface.',
        'Watch the float dip smoothly and strike with a light wrist flick — mullet spit hooks fast.',
      ],
      fr: [
        'Montez un flotteur fin (2–5 g) et un bas de ligne fluorocarbone discret (0,16–0,22 mm).',
        'Modelez une petite boule de pâte taille petit pois autour de la hampe en couvrant juste la pointe.',
        'Lancez quelques croûtes de pain en surface pour faire monter les bancs de mulets.',
        'Faites un ferrage sec et souple dès que le flotteur s’enfonce.',
      ],
      ar: [
        'استعمل عوامة حساسة خفيفة (2–5 غ) وخيط فلوروكربون رفيع (0.16–0.22 مم).',
        'شكّل كرة صغيرة بحجم الحمص حول ساق الصنارة مع تغطية خفيفة لسنّها.',
        'ارمِ بعض قطع الخبز على السطح لتجميع أسراب البوري قرب الرصيف.',
        'اضرب بخفة وسرعة فور غطس العوامة لأن البوري يلفظ الصنارة بسرعة.',
      ],
    },
    proTip: {
      en: 'Catching small live mullet on bread paste is also the #1 way Moroccan pros secure live bait (vif) for giant sea bass and leerfish!',
      fr: 'Attraper de petits mulets à la pâte de pain est aussi le meilleur moyen d’obtenir des vifs pour gros bars et liches !',
      ar: 'صيد البوري الصغير بالعجينة هو أيضاً أفضل طريقة للحصول على طعم حي لصيد الدرعي الكبير والليش!',
    },
    matchKeywords: ['bread', 'dough', 'paste', 'mullet', 'salema', 'bogue', 'algae'],
  },
  {
    id: 'lures_minnow_shad',
    category: 'lures',
    image: '/img/baits/07_lures_minnow_shad.webp',
    name: {
      en: 'Hard Minnows & Soft Plastic Shads (Spinning)',
      fr: 'Poissons Nageurs & Shads Souples (Spinning)',
      ar: 'الطعوم الصناعية (المينو والشاد المطاطي)',
    },
    darija: 'اللور / الشاد · Leurre & Shad',
    summary: {
      en: 'Active shore-spinning weapons for European & spotted sea bass (derii), bluefish, barracuda, and leerfish along rocky points & foam seams.',
      fr: 'Armes actives du bord pour le bar (loup), tassergal, barracuda et liche sur pointes rocheuses et veines d’écume.',
      ar: 'أسلحة الصيد النشط (سبينينغ) من الشاطئ للدرعي، الشنشار، البراكودا والليش في النقاط الصخرية والرغوة.',
    },
    hookSize: 'Jighead 10–30 g · Trebles #4 – #2',
    elasticThread: { en: 'N/A (Use strong snap + fluorocarbon)', fr: 'Sans (agrafe solide + fluorocarbone)', ar: 'غير مطلوب (قفل قوي + فلوروكربون)' },
    bestTerrain: { en: 'Rocky headlands, river mouths, surf troughs & port entries', fr: 'Pointes rocheuses, embouchures, baïnes & entrées de port', ar: 'الرؤوس الصخرية، مصبات الأودية ومداخل الموانئ' },
    bestSea: { en: 'Dawn, dusk & foamy breaking waves (0.8–2.0m)', fr: 'Aube, crépuscule & vagues écumeuses (0,8–2 m)', ar: 'الفجر، الغروب والأمواج الرغوية (0.8–2م)' },
    prepStorage: {
      en: 'Rinse all hard lures & jigheads in fresh water after every salty Atlantic session so treble hooks stay razor sharp and rust-free.',
      fr: 'Rincez toujours vos leurres et têtes plombées à l’eau douce après chaque sortie pour éviter la rouille des hameçons.',
      ar: 'اشطف الطعوم الصناعية والصنارات بالماء العذب بعد كل رحلة صيد للحفاظ على حدتها ومنع الصدأ.',
    },
    steps: {
      en: [
        'Tie a 1–1.5 m fluorocarbon leader (0.30–0.40 mm) to your braided mainline (PE 1.2–1.5) using an FG or Albright knot.',
        'Hard Minnow (110–145 mm): cast across the foam edge and retrieve steadily with 2 quick rod twitches followed by a 1-second pause.',
        'Soft Shad (90–120 mm on 15–25 g jighead): let it sink close to bottom rocks, then hop it slowly across current seams — most bass hit on the drop!',
        'Match lure color to water clarity: natural silver/blue in clear water; pearl white or chartreuse yellow in murky foam or dusk.',
      ],
      fr: [
        'Reliez 1 à 1,5 m de fluorocarbone (0,30–0,40 mm) à votre tresse (PE 1.2–1.5) par un nœud FG ou Albright.',
        'Minnow dur (110–145 mm) : lancez en travers de l’écume, ramenez en linéaire entrecoupé de 2 twitchs et 1 seconde de pause.',
        'Shad souple (90–120 mm, tête 15–25 g) : laissez descendre près du fond puis animez par petites tirées — les touches arrivent souvent à la descente !',
        'Adaptez la couleur : argent/bleu naturel en eau claire ; blanc nacré ou jaune fluo dans l’écume ou au soir.',
      ],
      ar: [
        'اربط خيط فلوروكربون (1–1.5م بسمك 0.30–0.40مم) بخيط البريد الرئيسي بعقدة FG أو ألبرايت.',
        'المينو الصلب (110–145مم): ارمِ عبر حافة الرغوة واسحب بانتظام مع نترتين سريعتين وتوقف لثانية واحدة.',
        'الشاد المطاطي (90–120مم برأس 15–25غ): اتركه ينزل قرب القاع ثم ارفعه بقفزات هادئة — أغلب ضربات الدرعي تقع أثناء الهبوط!',
        'اختر اللون حسب صفاء الماء: فضي/أزرق في الماء الصافي؛ أبيض لؤلؤي أو أصفر فاقع في الرغوة وعند الغروب.',
      ],
    },
    proTip: {
      en: 'In heavy Atlantic whitewater, a pearl-white soft shad on a 20 g head cuts through crosswinds and never tangles in surface foam.',
      fr: 'Dans la grosse écume atlantique, un shad blanc nacré sur tête de 20 g fend le vent de travers et nage proprement sous la mousse.',
      ar: 'في الرغوة الأطلسية الكثيفة، الشاد الأبيض اللؤلؤي برأس 20غ يخترق الرياح الجانبية ويسبح بثبات تحت السطح.',
    },
    matchKeywords: ['lure', 'minnow', 'shad', 'soft plastic', 'topwater', 'popper', 'wobbler', 'jerkbait', 'spinner'],
  },
  {
    id: 'metal_jigs_spoons',
    category: 'lures',
    image: '/img/baits/08_metal_jigs_spoons.webp',
    name: {
      en: 'Metal Casting Jigs & Spoons (Shore Jigging)',
      fr: 'Jigs Métalliques & Cuillères (Shore Jigging)',
      ar: 'الجيغ المعدني والملاعق (شور جيغينغ)',
    },
    darija: 'الجيغ / المعلقة · Jig & Cuillère',
    summary: {
      en: 'Long-range bullets (20–60 g) built to punch into Atlantic headwinds and reach deep reefs for bonito, mackerel, amberjack, bluefish, and sea bass.',
      fr: 'Projectiles longue distance (20–60 g) capables de percer le vent atlantique pour atteindre bonite, maquereau, sériole et tassergal.',
      ar: 'طعوم معدنية بعيدة المدى (20–60غ) تخترق الرياح القوية للوصول إلى البونيتو، الماكريل، السيريول والشنشار.',
    },
    hookSize: 'Assist Hook #1/0 – #3/0 · Split Ring + Swivel',
    elasticThread: { en: 'N/A (Use solid ring + heavy fluoro)', fr: 'Sans (anneau soudé + fluoro fort)', ar: 'غير مطلوب (حلقة قوية + فلوروكربون)' },
    bestTerrain: { en: 'Deep breakwaters, rocky cliffs & southern headlands', fr: 'Grandes digues, falaises profondes & caps du sud', ar: 'الموانئ العميقة، الجروف الصخرية ورؤوس الجنوب' },
    bestSea: { en: 'Windy days, deep water & boiling baitfish schools', fr: 'Jours ventés, eaux profondes & chasses en surface', ar: 'الأيام العاصفة، المياه العميقة ومطاردات السردين' },
    prepStorage: {
      en: 'Swap stock treble hooks for a single front Assist Hook on rocky Moroccan bottoms — it cuts snags by 70% and improves hookup hold on fighting pelagics.',
      fr: 'Remplacez le triple arrière par un Assist Hook en tête sur les fonds rocheux marocains : 70 % d’accrochages en moins et meilleure tenue au combat.',
      ar: 'استبدل الصنارة الثلاثية الخلفية بـ Assist Hook أمامية فوق الصخور المغربية لتقليل التشابك بنسبة 70% وضمان ثبات السمك القوي.',
    },
    steps: {
      en: [
        'Tie your fluorocarbon leader (0.35–0.50 mm) directly to the jig’s solid ring (never clip onto the split ring).',
        'Cast as far as possible and count down seconds on a semi-tight line so you know when the jig hits bottom.',
        'Start a rhythmic pitch-jerk retrieve (1 rod sweep up per reel turn) for 5–8 cranks, then let the jig flutter back down for 2–3 seconds.',
        'When bonito or mackerel boil on the surface, burn a chrome spoon or 25 g sardine jig fast just beneath the surface.',
      ],
      fr: [
        'Nouez le fluorocarbone (0,35–0,50 mm) directement sur l’anneau soudé du jig (pas sur l’anneau brisé).',
        'Lancez loin et comptez les secondes bannière semi-tendue jusqu’au contact avec le fond.',
        'Enchaînez 5 à 8 animations saccadées vers le haut (1 tour de manivelle par tirée), puis laissez papilloter 2–3 secondes.',
        'En chasse de bonites ou maquereaux, récupérez vite une cuillère chromée ou un jig 25 g juste sous la surface.',
      ],
      ar: [
        'اربط الفلوروكربون (0.35–0.50مم) مباشرة في الحلقة المغلقة للجيغ.',
        'ارمِ لأبعد مسافة وعدّ الثواني بخيط نصف مشدود حتى تشعر بملامسة الجيغ للقاع.',
        'ابدأ سحباً إيقاعياً برفعات متتابعة للقصبة (5–8 دورات)، ثم اترك الجيغ يهبط مترنحاً لـ2–3 ثوانٍ.',
        'عند رؤية مطاردات البونيتو أو الماكريل على السطح، اسحب المعلقة أو جيغ 25غ بسرعة تحت السطح مباشرة.',
      ],
    },
    proTip: {
      en: 'Keep both 20–30 g (shallow reefs/beaches) and 40–60 g (deep harbor jetties & cliffs like Cap Spartel, Cap Cantin, Cap Ghir) in your vest.',
      fr: 'Ayez toujours 20–30 g (plages/récifs) et 40–60 g (grandes digues et caps profonds : Cap Spartel, Cap Cantin, Cap Ghir).',
      ar: 'احمل دائماً أوزان 20–30غ للشواطئ والصخور القريبة، و40–60غ للموانئ العميقة والرؤوس مثل رأس سبارتيل وكاب غير.',
    },
    matchKeywords: ['jig', 'spoon', 'metal', 'bonito', 'mackerel', 'amberjack', 'tuna', 'bluefish', 'pelagic'],
  },
];
