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

function pickSpotPhoto(terrain?: string, rocky?: boolean): string {
  const t = String(terrain || '').toLowerCase();
  if (/jetty|port|pier|breakwater|harbor|harbour|digue/.test(t)) return '/img/spots/jetty.webp';
  if (rocky || /rock|reef|cliff|platin|point/.test(t)) return '/img/spots/rocks.webp';
  return '/img/spots/beach.webp';
}

export const SCENE_LABELS: Record<SceneKind, Record<Lang, string>> = {
  sunny: { en: 'Sunny shore', fr: 'Côte ensoleillée', ar: 'شاطئ مشمس' },
  breezy: { en: 'Breezy surf', fr: 'Houle active', ar: 'أمواج نشطة' },
  rough: { en: 'High wind & waves', fr: 'Vent fort & vagues', ar: 'رياح وأمواج قوية' },
  night: { en: 'Night tide', fr: 'Marée nocturne', ar: 'مد ليلي' },
};

export default function WeatherScene({
  windSpeed,
  waveHeight,
  hazard,
  iso,
  lang,
  terrain,
  rocky,
}: {
  windSpeed: number;
  waveHeight: number;
  hazard: boolean;
  iso: string;
  lang: Lang;
  terrain?: string;
  rocky?: boolean;
}) {
  const kind = pickScene(windSpeed, waveHeight, hazard, iso);
  const photo = pickSpotPhoto(terrain, rocky);
  const label = SCENE_LABELS[kind][lang];

  return (
    <div className={`wx-hero-bg wx-${kind}`} aria-label={label}>
      <img src={photo} alt="" className="wx-hero-photo" loading="eager" />
      <div className="wx-hero-scrim" />
      <svg viewBox="0 0 360 180" className="wx-hero-svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {kind === 'sunny' && (
          <g className="wx-sun-group">
            <circle cx="305" cy="36" r="32" fill="#fde68a" opacity="0.22" className="wx-pulse" />
            <circle cx="305" cy="36" r="14" fill="#fef08a" opacity="0.55" />
          </g>
        )}
        {kind === 'breezy' && (
          <g className="wx-wind-lines">
            <path d="M28 48h66M145 36h84M250 58h72" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.32" className="wx-wind-streak" />
          </g>
        )}
        {kind === 'rough' && (
          <g className="wx-storm">
            <path d="M20 44h78M118 34h96M238 48h84" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.45" className="wx-wind-streak" />
            <path d="M40 132c10-8 24-8 34 0M165 136c12-9 26-9 38 0M275 130c10-8 22-8 32 0" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
          </g>
        )}
        {kind === 'night' && (
          <g>
            <circle cx="62" cy="28" r="1.5" fill="#ffffff" opacity="0.7" />
            <circle cx="142" cy="22" r="1.8" fill="#ffffff" opacity="0.6" />
            <circle cx="220" cy="32" r="1.4" fill="#ffffff" opacity="0.75" />
            <path d="M302 22a13 13 0 1 0 13 13 10 10 0 0 1-13-13Z" fill="#fde68a" opacity="0.75" />
          </g>
        )}
        <path
          className="wx-wave-back"
          d={
            kind === 'rough'
              ? 'M0 144 Q30 124 60 142 T120 140 T180 146 T240 138 T300 144 T360 140 L360 180 L0 180 Z'
              : 'M0 148 Q45 138 90 148 T180 148 T270 148 T360 148 L360 180 L0 180 Z'
          }
          fill="#ffffff"
          opacity="0.12"
        />
        <path
          className="wx-wave-front"
          d={
            kind === 'rough'
              ? 'M0 156 Q28 134 56 156 T112 154 T168 158 T224 152 T280 158 T336 154 L360 156 L360 180 L0 180 Z'
              : 'M0 160 Q45 152 90 160 T180 160 T270 160 T360 160 L360 180 L0 180 Z'
          }
          fill="#ffffff"
          opacity="0.16"
        />
      </svg>
    </div>
  );
}
