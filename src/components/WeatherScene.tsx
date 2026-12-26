import type { Lang } from '../types';

type SceneKind = 'sunny' | 'breezy' | 'rough' | 'night';

function pickScene(windSpeed: number, waveHeight: number, hazard: boolean, iso: string): SceneKind {
  const hr = new Date(iso).getHours();
  const isNight = Number.isFinite(hr) && (hr >= 20 || hr < 6);
  if (hazard || waveHeight >= 2.0 || windSpeed >= 30) return 'rough';
  if (isNight) return 'night';
  if (windSpeed >= 18 || waveHeight >= 1.3) return 'breezy';
  return 'sunny';
}

const SCENE_LABELS: Record<SceneKind, Record<Lang, string>> = {
  sunny: { en: 'Sunny & calm shore', fr: 'Côte ensoleillée et calme', ar: 'شاطئ مشمس وبحر هادئ' },
  breezy: { en: 'Breezy surf & swell', fr: 'Vent modéré et houle active', ar: 'رياح متوسطة وأمواج نشطة' },
  rough: { en: 'High wind & crashing waves', fr: 'Vent fort et vagues déferlantes', ar: 'رياح قوية وأمواج متلاطمة' },
  night: { en: 'Calm night tide', fr: 'Marée nocturne calme', ar: 'مد ليلي هادئ' },
};

export default function WeatherScene({
  windSpeed,
  waveHeight,
  hazard,
  iso,
  lang,
}: {
  windSpeed: number;
  waveHeight: number;
  hazard: boolean;
  iso: string;
  lang: Lang;
}) {
  const kind = pickScene(windSpeed, waveHeight, hazard, iso);
  const label = SCENE_LABELS[kind][lang];

  return (
    <div className={`wx-scene wx-${kind}`} aria-label={label}>
      <svg viewBox="0 0 360 118" className="wx-svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="wxSkySun" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#cdecf2" />
            <stop offset="100%" stopColor="#eef8fa" />
          </linearGradient>
          <linearGradient id="wxSkyRough" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#cbd5e1" />
            <stop offset="100%" stopColor="#e2e8f0" />
          </linearGradient>
          <linearGradient id="wxSkyNight" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#16283d" />
            <stop offset="100%" stopColor="#264563" />
          </linearGradient>
        </defs>

        <rect
          width="360"
          height="118"
          rx="16"
          fill={kind === 'rough' ? 'url(#wxSkyRough)' : kind === 'night' ? 'url(#wxSkyNight)' : 'url(#wxSkySun)'}
        />

        {/* Celestial / Clouds */}
        {kind === 'sunny' && (
          <g className="wx-sun-group">
            <circle cx="295" cy="34" r="24" fill="#fde68a" opacity="0.45" className="wx-pulse" />
            <circle cx="295" cy="34" r="14" fill="#fbbf24" />
          </g>
        )}
        {kind === 'breezy' && (
          <g className="wx-clouds">
            <circle cx="290" cy="32" r="12" fill="#fbbf24" opacity="0.85" />
            <path d="M55 34h46a10 10 0 0 0 0-20 14 14 0 0 0-27-4 11 11 0 0 0-19 24Z" fill="#ffffff" opacity="0.88" />
            <path d="M210 40h38a8 8 0 0 0 0-16 11 11 0 0 0-21-3 9 9 0 0 0-17 19Z" fill="#ffffff" opacity="0.8" />
          </g>
        )}
        {kind === 'rough' && (
          <g className="wx-storm">
            <path d="M40 36h64a12 12 0 0 0 0-24 18 18 0 0 0-34-4 14 14 0 0 0-30 28Z" fill="#94a3b8" opacity="0.8" />
            <path d="M200 32h70a12 12 0 0 0 0-24 18 18 0 0 0-34-4 14 14 0 0 0-36 28Z" fill="#64748b" opacity="0.72" />
            <path d="M24 52h58M120 46h72M255 54h64" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.7" className="wx-wind-streak" />
          </g>
        )}
        {kind === 'night' && (
          <g>
            <circle cx="65" cy="24" r="1.4" fill="#ffffff" opacity="0.8" />
            <circle cx="135" cy="18" r="1.8" fill="#ffffff" opacity="0.65" />
            <circle cx="215" cy="28" r="1.3" fill="#ffffff" opacity="0.8" />
            <path d="M294 20a14 14 0 1 0 14 14 11 11 0 0 1-14-14Z" fill="#fde68a" />
          </g>
        )}

        {/* Horizon & Animated Waves */}
        <path
          className="wx-wave-back"
          d={
            kind === 'rough'
              ? 'M0 78 Q30 58 60 76 T120 74 T180 78 T240 72 T300 78 T360 74 L360 118 L0 118 Z'
              : 'M0 82 Q45 74 90 82 T180 82 T270 82 T360 82 L360 118 L0 118 Z'
          }
          fill={kind === 'night' ? '#0f766e' : kind === 'rough' ? '#0d6e66' : '#14b8a6'}
          opacity="0.55"
        />
        <path
          className="wx-wave-front"
          d={
            kind === 'rough'
              ? 'M0 88 Q28 66 56 88 T112 86 T168 90 T224 84 T280 90 T336 86 L360 88 L360 118 L0 118 Z'
              : 'M0 92 Q45 85 90 92 T180 92 T270 92 T360 92 L360 118 L0 118 Z'
          }
          fill={kind === 'night' ? '#0b5c55' : '#0b8778'}
          opacity="0.88"
        />
        {kind === 'rough' && (
          <path
            d="M42 74c8-6 18-6 26 0M160 76c10-7 20-7 30 0M272 74c8-6 18-6 26 0"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.85"
            className="wx-foam"
          />
        )}
        {/* Warm sandy shore strip */}
        <path d="M0 106 Q120 100 240 106 T360 104 L360 118 L0 118 Z" fill="#f3e5cc" opacity="0.92" />
      </svg>
      <span className="wx-pill">{label}</span>
    </div>
  );
}
