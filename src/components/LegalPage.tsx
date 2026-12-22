import type { Lang } from '../types';

export type LegalPageId = 'privacy' | 'terms' | 'safety';

type Section = { h: string; p: string[] };
type Doc = { title: string; back: string; sections: Section[] };

const T: Record<LegalPageId, Record<Lang, Doc>> = {
  privacy: {
    en: {
      title: 'Privacy policy',
      back: 'Back to the map',
      sections: [
        { h: 'What stays on your device', p: ['The app saves your language, saved pins, catch log, last forecast, depth values and map settings in this browser. They stay on your device until you sign in or clear the site data.'] },
        { h: 'When you sign in', p: ['Sign-in uses your email through Supabase. Your email address and the pins and catches linked to your account are stored so you can use them on other devices. We do not sell data and we show no ads.'] },
        { h: 'Requests to other services', p: ['Weather and map requests go to Open-Meteo, Esri, OpenSeaMap, EMODnet, OpenWaters and GEBCO. These services see your IP address and the map area you view. They do not receive your email.'] },
        { h: 'Your choices', p: ['Use the app without an account and nothing leaves your device except weather and map requests. Sign out to stop syncing. To delete your account and synced data, contact the app owner.'] },
      ],
    },
    fr: {
      title: 'Politique de confidentialité',
      back: 'Retour à la carte',
      sections: [
        { h: 'Ce qui reste sur votre appareil', p: ["L'application enregistre la langue, les points sauvegardés, le carnet de pêche, la dernière prévision, les profondeurs et les réglages dans ce navigateur. Ces données restent sur votre appareil sauf si vous vous connectez ou effacez les données du site."] },
        { h: 'Quand vous vous connectez', p: ["La connexion utilise votre e-mail via Supabase. Votre adresse e-mail et les points et prises liés à votre compte sont stockés pour être utilisés sur vos autres appareils. Nous ne vendons aucune donnée et nous n'affichons pas de publicité."] },
        { h: 'Requêtes vers d\'autres services', p: ["Les requêtes météo et carte vont vers Open-Meteo, Esri, OpenSeaMap, EMODnet, OpenWaters et GEBCO. Ces services voient votre adresse IP et la zone de carte affichée. Ils ne reçoivent pas votre e-mail."] },
        { h: 'Vos choix', p: ["Vous pouvez utiliser l'application sans compte : seules les requêtes météo et carte quittent votre appareil. Déconnectez-vous pour arrêter la synchronisation. Pour supprimer votre compte et vos données synchronisées, contactez le propriétaire de l'application."] },
      ],
    },
    ar: {
      title: 'سياسة الخصوصية',
      back: 'رجوع إلى الخريطة',
      sections: [
        { h: 'ما يبقى على جهازك', p: ['يحفظ التطبيق اللغة، النقاط المحفوظة، سجل الصيد، آخر توقعات، قيم العمق وإعدادات الخريطة في هذا المتصفح. تبقى هذه البيانات على جهازك إلى أن تسجل الدخول أو تمسح بيانات الموقع.'] },
        { h: 'عند تسجيل الدخول', p: ['يتم تسجيل الدخول بالبريد الإلكتروني عبر Supabase. نحفظ بريدك والنقاط والصيد المرتبطة بحسابك لتستعملها على أجهزة أخرى. لا نبيع البيانات ولا نعرض إعلانات.'] },
        { h: 'طلبات إلى خدمات أخرى', p: ['طلبات الطقس والخريطة ترسل إلى Open-Meteo وEsri وOpenSeaMap وEMODnet وOpenWaters وGEBCO. ترى هذه الخدمات عنوان IP الخاص بك ومنطقة الخريطة التي تشاهدها. لا تتلقى بريدك الإلكتروني.'] },
        { h: 'خياراتك', p: ['يمكنك استعمال التطبيق بدون حساب: لا يخرج من جهازك إلا طلبات الطقس والخريطة. سجل الخروج لإيقاف المزامنة. لحذف حسابك وبياناتك المزامنة تواصل مع صاحب التطبيق.'] },
      ],
    },
  },
  terms: {
    en: {
      title: 'Terms of use',
      back: 'Back to the map',
      sections: [
        { h: 'Information only', p: ['The app shows forecasts, scores and fishing notes for information. It is not a navigation tool. It is not a promise of fish, good conditions or safety.'] },
        { h: 'Your responsibility', p: ['You decide if and where to fish. Follow local rules: size limits, closed seasons, protected species and access rules.'] },
        { h: 'Data accuracy', p: ['Forecasts come from free third-party services. Data can be late, wrong or missing. Weather and sea conditions can change fast.'] },
        { h: 'Changes', p: ['The app and these terms can change at any time. Continued use means you accept the current terms.'] },
      ],
    },
    fr: {
      title: "Conditions d'utilisation",
      back: 'Retour à la carte',
      sections: [
        { h: 'Information seulement', p: ["L'application affiche des prévisions, des scores et des notes de pêche à titre informatif. Ce n'est pas un outil de navigation. Ce n'est pas une promesse de poisson, de bonnes conditions ou de sécurité."] },
        { h: 'Votre responsabilité', p: ['Vous décidez si et où pêcher. Respectez les règles locales : tailles minimales, saisons fermées, espèces protégées et règles d\'accès.'] },
        { h: 'Fiabilité des données', p: ['Les prévisions viennent de services tiers gratuits. Les données peuvent être en retard, fausses ou manquantes. La météo et la mer changent vite.'] },
        { h: 'Modifications', p: ["L'application et ces conditions peuvent changer à tout moment. Continuer à utiliser l'application vaut acceptation des conditions en vigueur."] },
      ],
    },
    ar: {
      title: 'شروط الاستعمال',
      back: 'رجوع إلى الخريطة',
      sections: [
        { h: 'للمعلومات فقط', p: ['يعرض التطبيق التوقعات والنقاط وملاحظات الصيد للمعلومة فقط. ليس أداة ملاحة. وليس ضمانة للسمك أو الظروف الجيدة أو السلامة.'] },
        { h: 'مسؤوليتك', p: ['أنت تقرر هل وأين تصطاد. احترم القواعد المحلية: الأحجام الدنيا، مواسم المنع، الأنواع المحمية وقواعد الولوج.'] },
        { h: 'دقة البيانات', p: ['التوقعات تأتي من خدمات مجانية خارجية. يمكن أن تتأخر البيانات أو تكون خاطئة أو ناقصة. الطقس والبحر يتغيران بسرعة.'] },
        { h: 'التغييرات', p: ['يمكن للتطبيق وهذه الشروط أن تتغير في أي وقت. استعمالك المستمر يعني قبولك للشروط الحالية.'] },
      ],
    },
  },
  safety: {
    en: {
      title: 'Safety & data credits',
      back: 'Back to the map',
      sections: [
        { h: 'Check the sea yourself', p: ['A forecast is not a guarantee. Watch the waves, keep an escape route clear, and do not fish on rocks or jetties in dangerous conditions. Never turn your back on the sea.'] },
        { h: 'Two separate scores', p: ['Sea safety and fish activity are separate. A high bite score never means the spot is safe. A red or pulsing pin means a safety limit is exceeded.'] },
        { h: 'Not for navigation', p: ['Depth colours, contours and bathymetry are approximate. Do not use them to navigate a boat or to plan a crossing.'] },
        { h: 'Data and map credits', p: ['Weather and marine forecast: Open-Meteo. Satellite imagery and labels: Esri. Seamarks: OpenSeaMap. Bathymetry: EMODnet. Depth contours: OpenWaters. Water depth: GEBCO. Fish database: Moroccan Coastal Fishing Database.'] },
      ],
    },
    fr: {
      title: 'Sécurité et crédits des données',
      back: 'Retour à la carte',
      sections: [
        { h: 'Vérifiez la mer vous-même', p: ["Une prévision n'est pas une garantie. Surveillez les vagues, gardez une issue de secours et ne pêchez pas sur les rochers ou la digue par conditions dangereuses. Ne tournez jamais le dos à la mer."] },
        { h: 'Deux scores séparés', p: ["La sécurité en mer et l'activité des poissons sont séparées. Un score d'activité élevé ne signifie jamais que le lieu est sûr. Une épingle rouge ou clignotante signifie qu'une limite de sécurité est dépassée."] },
        { h: 'Pas pour la navigation', p: ['Les couleurs de profondeur, les courbes et la bathymétrie sont approximatives. Ne les utilisez pas pour naviguer en bateau ou préparer une traversée.'] },
        { h: 'Crédits des données et de la carte', p: ['Prévisions météo et marines : Open-Meteo. Imagerie satellite et noms : Esri. Balises marines : OpenSeaMap. Bathymétrie : EMODnet. Courbes de profondeur : OpenWaters. Profondeur : GEBCO. Base des poissons : Moroccan Coastal Fishing Database.'] },
      ],
    },
    ar: {
      title: 'السلامة ومصادر البيانات',
      back: 'رجوع إلى الخريطة',
      sections: [
        { h: 'راقب البحر بنفسك', p: ['التوقعات ليست ضمانة. راقب الأمواج، احتفظ بمخرج للنجاة، ولا تصطاد على الصخور أو الكسر في الظروف الخطيرة. لا تدِر ظهرك للبحر أبدًا.'] },
        { h: 'نقطتان منفصلتان', p: ['سلامة البحر ونشاط السمك منفصلان. النقطة العالية للنشاط لا تعني أبدًا أن المكان آمن. الدبوس الأحمر أو النابض يعني تجاوز حد الأمان.'] },
        { h: 'ليس للملاحة', p: ['ألوان العمق والخطوط الكنتورية والقياسات البحرية تقريبية. لا تستعملها لقيادة قارب أو التخطيط لعبور.'] },
        { h: 'مصادر البيانات والخريطة', p: ['الطقس والتوقعات البحرية: Open-Meteo. صور الأقمار الصناعية والأسماء: Esri. العلامات البحرية: OpenSeaMap. قياس الأعماق: EMODnet. خطوط العمق: OpenWaters. عمق المياه: GEBCO. قاعدة الأسماك: Moroccan Coastal Fishing Database.'] },
      ],
    },
  },
};

const NAV: Record<LegalPageId, Record<Lang, string>> = {
  privacy: { en: 'Privacy', fr: 'Confidentialité', ar: 'الخصوصية' },
  terms: { en: 'Terms', fr: 'Conditions', ar: 'الشروط' },
  safety: { en: 'Safety & credits', fr: 'Sécurité & crédits', ar: 'السلامة والمصادر' },
};

type Props = {
  page: LegalPageId;
  lang: Lang;
  onLang: (lang: Lang) => void;
};

/** Static legal, safety and credits page. */
export default function LegalPage({ page, lang, onLang }: Props) {
  const doc = T[page][lang] ?? T[page].en;
  const pages: LegalPageId[] = ['privacy', 'terms', 'safety'];
  return (
    <div className="legal-page">
      <div className="legal-card">
        <div className="legal-top">
          <a className="ghost-btn" href="/">← {doc.back}</a>
          <div className="seg legal-lang" role="group" aria-label="Language">
            {(['ar', 'fr', 'en'] as Lang[]).map((l) => (
              <button key={l} type="button" className={lang === l ? 'active' : ''} aria-pressed={lang === l} onClick={() => onLang(l)}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <nav className="legal-nav" aria-label="Legal pages">
          {pages.map((p) => (
            <a key={p} href={`/${p}`} className={p === page ? 'active' : ''}>
              {NAV[p][lang] ?? NAV[p].en}
            </a>
          ))}
        </nav>
        <h1>{doc.title}</h1>
        {page === 'safety' && (
          <p className="legal-warning">
            {lang === 'ar' ? 'التوقعات ليست ضمانة. راقب البحر بنفسك.' : lang === 'fr' ? "Une prévision n'est pas une garantie. Vérifiez la mer vous-même." : 'A forecast is not a guarantee. Check the sea yourself.'}
          </p>
        )}
        {doc.sections.map((s, i) => (
          <section key={i} className="legal-section">
            <h2>{s.h}</h2>
            {s.p.map((text, j) => (
              <p key={j}>{text}</p>
            ))}
          </section>
        ))}
        <p className="legal-foot">
          Sayad Mohammedia · {lang === 'ar' ? 'المغرب' : 'Morocco'}
        </p>
      </div>
    </div>
  );
}

export function legalPageFromPath(): LegalPageId | null {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.replace(/\/+$/, '');
  if (path === '/privacy') return 'privacy';
  if (path === '/terms') return 'terms';
  if (path === '/safety') return 'safety';
  return null;
}
