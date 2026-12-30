import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../types';

export type NavTab = 'map' | 'spots' | 'tides' | 'fish' | 'community' | 'account';

const LABELS: Record<
  Lang,
  {
    map: string;
    spots: string;
    tides: string;
    fish: string;
    community: string;
    account: string;
    more: string;
    nearMe: string;
    admin: string;
    faq: string;
    regulations: string;
    about: string;
    privacy: string;
    terms: string;
    aboutBody: string;
    faqBody: string;
  }
> = {
  en: {
    map: 'Map',
    spots: 'Spots',
    tides: 'Tides',
    fish: 'Fish',
    community: 'Community',
    account: 'Account',
    more: 'More',
    nearMe: 'Nearest spot (GPS)',
    admin: 'Admin Panel',
    faq: 'FAQ & Scoring',
    regulations: 'Regulations & Safety',
    about: 'About Masyad',
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
    aboutBody: 'Masyad (مصيد) is an Atlantic & Mediterranean shore-fishing guide for Morocco, combining Open-Meteo marine forecasts, calibrated SHOM harmonic tides, HD seabed relief, and community catch logs.',
    faqBody: 'Spots are ranked (0–100) by fish bite probability and weather compatibility (tide, light, water temp, swell, wind, and local catches). Normal rough weather displays a helpful note; only critical storm swell or storm-force gusts trigger a Storm Alert.',
  },
  fr: {
    map: 'Carte',
    spots: 'Spots',
    tides: 'Marées',
    fish: 'Poissons',
    community: 'Communauté',
    account: 'Compte',
    more: 'Plus',
    nearMe: 'Spot le plus proche (GPS)',
    admin: 'Panneau Admin',
    faq: 'FAQ & Score',
    regulations: 'Règlements & Sécurité',
    about: 'À propos de Masyad',
    privacy: 'Confidentialité',
    terms: 'Conditions d’utilisation',
    aboutBody: 'Masyad (مصيد) est un guide de pêche côtière au Maroc combinant prévisions marines Open-Meteo, marées harmoniques calibrées SHOM, relief sous-marin HD et carnet de prises.',
    faqBody: 'Les spots sont classés (0–100) selon la probabilité de poisson et la compatibilité météo (marée, lumière, température de l’eau, houle, vent et prises locales). Seules les tempêtes critiques déclenchent une alerte.',
  },
  ar: {
    map: 'الخريطة',
    spots: 'المصايد',
    tides: 'المد',
    fish: 'الأسماك',
    community: 'المجتمع',
    account: 'الحساب',
    more: 'المزيد',
    nearMe: 'أقرب مصيد لي (GPS)',
    admin: 'لوحة الإدارة',
    faq: 'الأسئلة الشائعة',
    regulations: 'القوانين والسلامة',
    about: 'عن مصيد',
    privacy: 'سياسة الخصوصية',
    terms: 'شروط الاستخدام',
    aboutBody: 'مصيد هو دليل الصيد الساحلي في المغرب، يجمع بين توقعات البحر والطقس، حركة المد والجزر المضبوطة، خريطة الأعماق HD، وسجلات صيد المجتمع.',
    faqBody: 'يتم ترتيب المصايد (0–100) حسب احتمالية وجود السمك وملاءمة الطقس (المد، الإضاءة، حرارة الماء، الموج، الرياح وصيد المجتمع). الطقس المتقلب يظهر كملاحظة فقط، وتظهر إشارة عاصفة فقط عند العواصف الخطيرة.',
  },
};

export default function AppNav({
  lang,
  activeTab,
  isAdmin,
  onSelectTab,
  onNavigate,
  onNearMe,
  locatingGps,
}: {
  lang: Lang;
  activeTab: NavTab;
  isAdmin: boolean;
  onSelectTab: (tab: NavTab) => void;
  onNavigate: (path: string) => void;
  onNearMe?: () => void;
  locatingGps?: boolean;
}) {
  const l = LABELS[lang];
  const [moreOpen, setMoreOpen] = useState(false);
  const [infoPanel, setInfoPanel] = useState<'faq' | 'about' | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [moreOpen]);

  return (
    <>
      <nav className="sayad-nav" aria-label="Primary navigation">
        <button
          type="button"
          className={`sayad-nav-item${activeTab === 'map' ? ' active' : ''}`}
          aria-current={activeTab === 'map' ? 'page' : undefined}
          onClick={() => { setMoreOpen(false); onSelectTab('map'); }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20V6.5Z" />
            <path d="M9 4v13.5M15 6.5V20" />
          </svg>
          <span>{l.map}</span>
        </button>

        <button
          type="button"
          className={`sayad-nav-item sayad-nav-desktop-only${activeTab === 'spots' ? ' active' : ''}`}
          aria-current={activeTab === 'spots' ? 'page' : undefined}
          onClick={() => { setMoreOpen(false); onSelectTab('spots'); }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10Z" />
            <circle cx="12" cy="11" r="2.2" />
          </svg>
          <span>{l.spots}</span>
        </button>

        <button
          type="button"
          className={`sayad-nav-item${activeTab === 'tides' ? ' active' : ''}`}
          aria-current={activeTab === 'tides' ? 'page' : undefined}
          onClick={() => { setMoreOpen(false); onSelectTab('tides'); }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12c2-2.2 4-2.2 6 0s4 2.2 6 0 4-2.2 6 0" />
            <path d="M2 17c2-2.2 4-2.2 6 0s4 2.2 6 0 4-2.2 6 0" />
            <circle cx="12" cy="6" r="2.5" />
          </svg>
          <span>{l.tides}</span>
        </button>

        <button
          type="button"
          className={`sayad-nav-item${activeTab === 'fish' ? ' active' : ''}`}
          aria-current={activeTab === 'fish' ? 'page' : undefined}
          onClick={() => { setMoreOpen(false); onSelectTab('fish'); }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12c-2.5 3.5-6 5-9.5 5-2.5 0-4.5-1-6.5-3.5C5 11 7 7 9.5 7c3.5 0 7 1.5 9.5 5Z" />
            <path d="M19 12l3-2.5v5L19 12Z" />
            <circle cx="8.5" cy="11" r="0.8" fill="currentColor" />
          </svg>
          <span>{l.fish}</span>
        </button>

        <button
          type="button"
          className={`sayad-nav-item${activeTab === 'community' ? ' active' : ''}`}
          aria-current={activeTab === 'community' ? 'page' : undefined}
          onClick={() => { setMoreOpen(false); onSelectTab('community'); }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          <span>{l.community}</span>
        </button>

        <div className="sayad-more-wrap" ref={menuRef}>
          <button
            type="button"
            className={`sayad-nav-item${moreOpen || activeTab === 'account' ? ' active' : ''}`}
            aria-expanded={moreOpen}
            aria-haspopup="menu"
            onClick={() => setMoreOpen((v) => !v)}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="6" cy="12" r="1.8" />
              <circle cx="12" cy="12" r="1.8" />
              <circle cx="18" cy="12" r="1.8" />
            </svg>
            <span>{l.more}</span>
          </button>

          {moreOpen && (
            <div className="sayad-more-menu" role="menu" aria-label={l.more}>
              <button
                type="button"
                role="menuitem"
                className={`sayad-more-item${activeTab === 'account' ? ' active' : ''}`}
                onClick={() => { setMoreOpen(false); onSelectTab('account'); }}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="8" r="3.5" />
                  <path d="M5 20a7 7 0 0 1 14 0" />
                </svg>
                <span>{l.account}</span>
              </button>
              {onNearMe && (
                <button
                  type="button"
                  role="menuitem"
                  className="sayad-more-item"
                  disabled={locatingGps}
                  onClick={() => { setMoreOpen(false); onNearMe(); }}
                >
                  <span>{locatingGps ? '…' : '◎'}</span>
                  <span>{l.nearMe}</span>
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  role="menuitem"
                  className="sayad-more-item admin"
                  onClick={() => { setMoreOpen(false); onNavigate('/admin'); }}
                >
                  <span>★</span>
                  <span>{l.admin}</span>
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                className="sayad-more-item"
                onClick={() => { setMoreOpen(false); setInfoPanel('faq'); }}
              >
                <span>?</span>
                <span>{l.faq}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="sayad-more-item"
                onClick={() => { setMoreOpen(false); onNavigate('/safety'); }}
              >
                <span>⚖</span>
                <span>{l.regulations}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="sayad-more-item"
                onClick={() => { setMoreOpen(false); setInfoPanel('about'); }}
              >
                <span>ℹ</span>
                <span>{l.about}</span>
              </button>
              <div className="sayad-more-sep" />
              <button
                type="button"
                role="menuitem"
                className="sayad-more-item subtle"
                onClick={() => { setMoreOpen(false); onNavigate('/privacy'); }}
              >
                <span>{l.privacy}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="sayad-more-item subtle"
                onClick={() => { setMoreOpen(false); onNavigate('/terms'); }}
              >
                <span>{l.terms}</span>
              </button>
            </div>
          )}
        </div>
      </nav>

      {infoPanel && (
        <div className="modal-backdrop" role="presentation" onClick={() => setInfoPanel(null)}>
          <div
            className="modal-card sayad-info-modal"
            role="dialog"
            aria-modal="true"
            aria-label={infoPanel === 'faq' ? l.faq : l.about}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="icon-btn small modal-close" onClick={() => setInfoPanel(null)} aria-label="Close">
              ✕
            </button>
            <h2>{infoPanel === 'faq' ? l.faq : l.about}</h2>
            <p className="sayad-info-body">{infoPanel === 'faq' ? l.faqBody : l.aboutBody}</p>
          </div>
        </div>
      )}
    </>
  );
}
