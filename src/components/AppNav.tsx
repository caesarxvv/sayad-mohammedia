import type { Lang } from '../types';

export type NavTab = 'map' | 'spots' | 'tides' | 'fish' | 'account';

const LABELS: Record<Lang, { map: string; spots: string; tides: string; fish: string; account: string; admin: string }> = {
  en: { map: 'Map', spots: 'Spots', tides: 'Tides', fish: 'Fish', account: 'Account', admin: 'Admin' },
  fr: { map: 'Carte', spots: 'Spots', tides: 'Marées', fish: 'Poissons', account: 'Compte', admin: 'Admin' },
  ar: { map: 'الخريطة', spots: 'المصايد', tides: 'المد', fish: 'الأسماك', account: 'الحساب', admin: 'الإدارة' },
};

export default function AppNav({
  lang,
  activeTab,
  isAdmin,
  onSelectTab,
  onNavigate,
}: {
  lang: Lang;
  activeTab: NavTab;
  isAdmin: boolean;
  onSelectTab: (tab: NavTab) => void;
  onNavigate: (path: string) => void;
}) {
  const l = LABELS[lang];

  return (
    <nav className="sayad-nav" aria-label="Primary navigation">
      <button
        type="button"
        className={`sayad-nav-item${activeTab === 'map' ? ' active' : ''}`}
        aria-current={activeTab === 'map' ? 'page' : undefined}
        onClick={() => onSelectTab('map')}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20V6.5Z" />
          <path d="M9 4v13.5M15 6.5V20" />
        </svg>
        <span>{l.map}</span>
      </button>

      <button
        type="button"
        className={`sayad-nav-item${activeTab === 'spots' ? ' active' : ''}`}
        aria-current={activeTab === 'spots' ? 'page' : undefined}
        onClick={() => onSelectTab('spots')}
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
        onClick={() => onSelectTab('tides')}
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
        onClick={() => onSelectTab('fish')}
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
        className={`sayad-nav-item${activeTab === 'account' ? ' active' : ''}`}
        aria-current={activeTab === 'account' ? 'page' : undefined}
        onClick={() => onSelectTab('account')}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </svg>
        <span>{l.account}</span>
      </button>

      {isAdmin && (
        <button
          type="button"
          className="sayad-nav-item sayad-nav-admin"
          onClick={() => onNavigate('/admin')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8L12 3z" />
          </svg>
          <span>{l.admin}</span>
        </button>
      )}
    </nav>
  );
}
