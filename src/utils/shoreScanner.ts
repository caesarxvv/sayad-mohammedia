import { MOHAMMEDIA_SPOTS } from '../data/mohammediaSpots';
import { probeBathymetry, type BathymetryProbe } from './bathymetry';
import { predictHarmonicTideAtIso } from './solunar';
import type { BottomType, Lang, Spot } from '../types';

export type OsmSubstrateSignal = {
  hasBreakwater: boolean;
  hasRockOrCliff: boolean;
  hasSandBeach: boolean;
  hasEstuary: boolean;
  tags: string[];
};

export type SubstrateClassification = {
  bottomType: BottomType;
  isRocky: boolean;
  confidence: number; // 45..96
  evidence: Array<'osm' | 'bathymetry' | 'anchor'>;
  icon: string;
  label: Record<Lang, string>;
  dominantFish: Record<Lang, string>;
  rigHint: Record<Lang, string>;
};

export type ShoreScanResult = {
  lat: number;
  lon: number;
  isLand: boolean;
  drying: boolean;
  chartDepthM: number;
  tideHeightM: number;
  liveDepthM: number;
  slopePct: number;
  rugosity: number;
  shoreFacingDeg: number;
  castProfile: {
    at30m: number | null;
    at70m: number | null;
    at130m: number | null;
  };
  substrate: SubstrateClassification;
};

const SUBSTRATE_COPY: Record<
  BottomType,
  {
    icon: string;
    label: Record<Lang, string>;
    dominantFish: Record<Lang, string>;
    rigHint: Record<Lang, string>;
  }
> = {
  REEF: {
    icon: '🪨',
    label: { en: 'Rocky Reef & Drop-Off', fr: 'Récif Rocheux & Tombant', ar: 'شعاب صخرية وحافة عميقة' },
    dominantFish: { en: 'Sarago · Dentex · Sea Bass · Octopus', fr: 'Sar · Denti · Bar · Poulpe', ar: 'الشرغو · الدانتي · الدرعي · الأخطبوط' },
    rigHint: { en: 'Breakaway sinker or weighted float · Shrimp / Crab', fr: 'Plomb dégrafable ou flotteur · Crevette / Crabe', ar: 'عوامة مثقلة أو رصاص خفيف · قمرون / سلطعون' },
  },
  FLAT_ROCK: {
    icon: '🪨',
    label: { en: 'Flat Rock Shelf / Ledge', fr: 'Dalle Rocheuse & Plateau', ar: 'صخور مسطحة ورصيف ساحلي' },
    dominantFish: { en: 'Sarago · Oblade · Mullet · Sea Bass', fr: 'Sar · Oblade · Mulet · Bar', ar: 'الشرغو · الكحيلة · البوري · الدرعي' },
    rigHint: { en: '5–6m float rod in foam seam · Pelote / Mussel', fr: 'Bolognaise 5-6m dans l’écume · Pelote / Moule', ar: 'قصبة عوامة في خط الرغوة · بيلوطة / بوزروك' },
  },
  BREAKWATER: {
    icon: '🧱',
    label: { en: 'Port Breakwater / Jetty', fr: 'Digue Portuaire / Jetée', ar: 'كسر أمواج / رصيف ميناء' },
    dominantFish: { en: 'Gilthead · Meagre · Conger · Squid', fr: 'Daurade · Courbine · Congre · Calamar', ar: 'الدوراد · القرب · الفرخ · الكلامار' },
    rigHint: { en: 'Heavy bottom ledger or shore jig · Squid / Sardine', fr: 'Posé fort ou shore jig · Calamar / Sardine', ar: 'صيد القاع أو الشور جيغ · كلامار / سردين' },
  },
  ESTUARY_MOUTH: {
    icon: '🌊',
    label: { en: 'Estuary / Oued Channel', fr: 'Embouchure / Chenal d’Oued', ar: 'مصب وادٍ / قناة مد وجزر' },
    dominantFish: { en: 'Sea Bass · Meagre · Bluefish · Mullet', fr: 'Bar · Courbine · Tassergal · Mulet', ar: 'الدرعي · القرب · الشنشار · البوري' },
    rigHint: { en: 'White soft shad or live mullet on tide turn', fr: 'Shad blanc ou mulet vif à la renverse', ar: 'شاد أبيض أو بوري حي عند تحول المد' },
  },
  SAND: {
    icon: '🏖️',
    label: { en: 'Sandy Surf Beach', fr: 'Plage de Surf Sableuse', ar: 'شاطئ رملي للأمواج' },
    dominantFish: { en: 'Marbre · Gilthead · Sea Bass · Sole', fr: 'Marbré · Daurade · Bar · Sole', ar: 'المربر · الدوراد · الدرعي · الصول' },
    rigHint: { en: 'Long surfcast into 2nd bar · Bibi / Razor Clam', fr: 'Surfcasting 2e banc · Bibi / Couteau', ar: 'رمي بعيد خلف الحاجز · بيبي / كوطو' },
  },
  MIXED: {
    icon: '🔀',
    label: { en: 'Mixed Rock & Sand Seam', fr: 'Fond Mixte Roche & Sable', ar: 'قاع مختلط صخر ورمل' },
    dominantFish: { en: 'Sea Bass · Gilthead · Sarago · Marbre', fr: 'Bar · Daurade · Sar · Marbré', ar: 'الدرعي · الدوراد · الشرغو · المربر' },
    rigHint: { en: 'Cast to the rock-sand transition · Shrimp / Worm', fr: 'Visez la bordure roche-sable · Crevette / Ver', ar: 'ارمِ على الحد بين الصخر والرمل · قمرون / دود' },
  },
};

const SEED_SPOTS = MOHAMMEDIA_SPOTS as Spot[];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function fallbackShoreFacingDeg(lat: number, lon: number): number {
  // Mediterranean coast faces N / NE
  if (lat >= 35.0 && lon >= -5.38) return 35;
  // Strait of Gibraltar faces N / NW
  if (lat >= 35.72 && lon >= -5.95) return 345;
  // Atlantic coast faces WNW / NW
  if (lat >= 33.0) return 315;
  if (lat >= 30.0) return 285;
  return 300;
}

/**
 * Pure multi-signal coastal substrate classifier (rocky vs. sandy vs. breakwater vs. estuary).
 * Combines OSM tags, 5x5 bathymetric rugosity/slope/drying shelf, and nearest verified coastal anchors.
 */
export function classifySubstratePure(input: {
  lat: number;
  lon: number;
  probe: Pick<BathymetryProbe, 'depthM' | 'slopePct' | 'rugosity' | 'drying' | 'isLand' | 'castProfile'> | null;
  osm?: OsmSubstrateSignal | null;
  nearestAnchor?: { bottomType: BottomType; distKm: number } | null;
}): SubstrateClassification {
  const { probe, osm, nearestAnchor } = input;
  const evidence: Array<'osm' | 'bathymetry' | 'anchor'> = [];

  // Weighted vote accumulator across bottom types
  const scores: Record<BottomType, number> = {
    REEF: 0,
    FLAT_ROCK: 0,
    BREAKWATER: 0,
    ESTUARY_MOUTH: 0,
    SAND: 0,
    MIXED: 10, // mild neutral baseline
  };

  // 1. OpenStreetMap verified shoreline features (highest precision when present)
  if (osm && (osm.hasBreakwater || osm.hasRockOrCliff || osm.hasSandBeach || osm.hasEstuary)) {
    evidence.push('osm');
    if (osm.hasBreakwater) scores.BREAKWATER += 72;
    if (osm.hasEstuary) scores.ESTUARY_MOUTH += 64;
    if (osm.hasRockOrCliff && osm.hasSandBeach) {
      scores.MIXED += 56;
      scores.REEF += 22;
    } else if (osm.hasRockOrCliff) {
      scores.REEF += 54;
      scores.FLAT_ROCK += 44;
    } else if (osm.hasSandBeach) {
      scores.SAND += 62;
    }
  }

  // 2. Bathymetric DEM Rugosity, Slope & Intertidal Shelf Signature
  if (probe) {
    evidence.push('bathymetry');
    const slope = probe.slopePct ?? 0;
    const rug = probe.rugosity ?? 0;
    const d30 = probe.castProfile?.d30 ?? probe.depthM;
    const d130 = probe.castProfile?.d130 ?? null;
    const dropSpan = d130 !== null && d30 !== null ? d130 - d30 : 0;

    if (probe.drying) {
      // Intertidal flat shelf (common Moroccan limestone platier like Mohammedia/Rabat/Safi)
      scores.FLAT_ROCK += 44;
      scores.REEF += 18;
    } else if (slope >= 4.2 || rug >= 30 || dropSpan >= 6.5) {
      scores.REEF += 48;
      scores.FLAT_ROCK += 20;
    } else if (rug >= 18 || slope >= 2.5) {
      scores.FLAT_ROCK += 34;
      scores.MIXED += 32;
      scores.REEF += 16;
    } else if (slope <= 1.9 && rug <= 14 && !probe.isLand) {
      scores.SAND += 46;
      scores.MIXED += 12;
    } else {
      scores.MIXED += 24;
    }
  }

  // 3. Verified Moroccan Coastal Database Anchor (decays smoothly within 2.2 km)
  if (nearestAnchor && nearestAnchor.distKm <= 2.2) {
    evidence.push('anchor');
    const weight = Math.round(52 * Math.exp(-nearestAnchor.distKm / 0.95));
    scores[nearestAnchor.bottomType] += weight;
  }

  let best: BottomType = 'MIXED';
  let bestScore = -1;
  let secondScore = -1;
  for (const [k, v] of Object.entries(scores) as Array<[BottomType, number]>) {
    if (v > bestScore) {
      secondScore = bestScore;
      bestScore = v;
      best = k;
    } else if (v > secondScore) {
      secondScore = v;
    }
  }

  const margin = Math.max(0, bestScore - Math.max(0, secondScore));
  let confidence = 48 + Math.min(34, Math.round(margin * 0.55));
  if (evidence.includes('osm')) confidence += 10;
  if (evidence.includes('bathymetry') && evidence.includes('anchor')) confidence += 5;
  confidence = Math.max(48, Math.min(96, confidence));

  const meta = SUBSTRATE_COPY[best];
  const isRocky = best === 'REEF' || best === 'FLAT_ROCK' || best === 'BREAKWATER';

  return {
    bottomType: best,
    isRocky,
    confidence,
    evidence,
    icon: meta.icon,
    label: meta.label,
    dominantFish: meta.dominantFish,
    rigHint: meta.rigHint,
  };
}

// 30-day cached Overpass coastal tag lookup (only called on explicit tap / custom pin, never spammed on hover)
const OSM_CACHE_KEY = 'masyad.osmSubstrate.v1';
const OSM_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const osmMemCache = new Map<string, { ts: number; data: OsmSubstrateSignal }>();

function loadOsmCache(key: string): OsmSubstrateSignal | null {
  const mem = osmMemCache.get(key);
  if (mem && Date.now() - mem.ts < OSM_TTL_MS) return mem.data;
  try {
    const raw = localStorage.getItem(OSM_CACHE_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw) as Record<string, { ts: number; data: OsmSubstrateSignal }>;
    const hit = obj[key];
    if (hit && Date.now() - hit.ts < OSM_TTL_MS) {
      osmMemCache.set(key, hit);
      return hit.data;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function saveOsmCache(key: string, data: OsmSubstrateSignal): void {
  const entry = { ts: Date.now(), data };
  osmMemCache.set(key, entry);
  try {
    const raw = localStorage.getItem(OSM_CACHE_KEY);
    const obj: Record<string, { ts: number; data: OsmSubstrateSignal }> = raw ? JSON.parse(raw) : {};
    obj[key] = entry;
    const keys = Object.keys(obj);
    if (keys.length > 160) delete obj[keys[0]];
    localStorage.setItem(OSM_CACHE_KEY, JSON.stringify(obj));
  } catch {
    /* ignore */
  }
}

export async function fetchOsmCoastalFeatures(lat: number, lon: number): Promise<OsmSubstrateSignal | null> {
  const key = `${lat.toFixed(3)},${lon.toFixed(3)}`;
  const cached = loadOsmCache(key);
  if (cached) return cached;

  const query = `[out:json][timeout:4];(way(around:360,${lat.toFixed(5)},${lon.toFixed(5)})["natural"~"beach|cliff|reef|shoal|bare_rock|rock|shingle|wetland"];way(around:360,${lat.toFixed(5)},${lon.toFixed(5)})["man_made"~"breakwater|pier|groyne|jetty"];way(around:450,${lat.toFixed(5)},${lon.toFixed(5)})["waterway"~"river|estuary"];);out tags 25;`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2800);
  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { elements?: Array<{ tags?: Record<string, string> }> };
    const els = json.elements ?? [];
    const tags: string[] = [];
    let hasBreakwater = false;
    let hasRockOrCliff = false;
    let hasSandBeach = false;
    let hasEstuary = false;

    for (const el of els) {
      const t = el.tags ?? {};
      if (t.man_made && /breakwater|pier|groyne|jetty/.test(t.man_made)) {
        hasBreakwater = true;
        tags.push(t.man_made);
      }
      if (t.natural && /cliff|reef|bare_rock|rock|shoal/.test(t.natural)) {
        hasRockOrCliff = true;
        tags.push(t.natural);
      }
      if (t.surface && /rock|stone|cobble|pebble/.test(t.surface)) {
        hasRockOrCliff = true;
        tags.push(t.surface);
      }
      if (t.natural === 'beach' || t.surface === 'sand') {
        hasSandBeach = true;
        tags.push(t.surface || 'beach');
      }
      if (t.waterway && /river|estuary/.test(t.waterway)) {
        hasEstuary = true;
        tags.push(t.waterway);
      }
    }

    const signal: OsmSubstrateSignal = {
      hasBreakwater,
      hasRockOrCliff,
      hasSandBeach,
      hasEstuary,
      tags: Array.from(new Set(tags)).slice(0, 6),
    };
    saveOsmCache(key, signal);
    return signal;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function findNearestVerifiedAnchor(lat: number, lon: number): { bottomType: BottomType; distKm: number } | null {
  let best: { bottomType: BottomType; distKm: number } | null = null;
  for (const s of SEED_SPOTS) {
    if (!s.bottom_type) continue;
    const d = haversineKm(lat, lon, s.lat, s.lon);
    if (!best || d < best.distKm) {
      best = { bottomType: s.bottom_type, distKm: d };
    }
  }
  return best;
}

/**
 * Full shore-specialized scan for any coastal coordinate in Morocco:
 * - Chart depth + live SHOM-calibrated harmonic tide height = true water depth NOW
 * - 30m / 70m / 130m shore-casting depth profile
 * - Auto-detected seaward shore-facing bearing
 * - Multi-signal Rocky vs. Sandy vs. Breakwater vs. Estuary substrate classification
 */
export async function scanShorePoint(
  lat: number,
  lon: number,
  opts?: { mapZoom?: number; isoTime?: string; includeOsm?: boolean },
): Promise<ShoreScanResult> {
  const iso = opts?.isoTime || new Date().toISOString();
  const zoom = opts?.mapZoom ?? 13;
  const tideHeightM = Number(predictHarmonicTideAtIso(iso, lon).toFixed(2));

  const [probe, osm] = await Promise.all([
    probeBathymetry(lat, lon, zoom),
    opts?.includeOsm ? fetchOsmCoastalFeatures(lat, lon) : Promise.resolve(null),
  ]);

  const nearestAnchor = findNearestVerifiedAnchor(lat, lon);
  const substrate = classifySubstratePure({ lat, lon, probe, osm, nearestAnchor });

  const chartDepthM = probe && !probe.isLand ? probe.depthM : 0;
  const liveDepthM = probe?.isLand
    ? 0
    : Number(Math.max(0, chartDepthM + tideHeightM).toFixed(1));

  const addTide = (d: number | null | undefined): number | null =>
    d == null ? null : Number(Math.max(0, d + tideHeightM).toFixed(1));

  const shoreFacingDeg = probe?.castProfile?.shoreFacingDeg ?? fallbackShoreFacingDeg(lat, lon);

  return {
    lat,
    lon,
    isLand: probe?.isLand ?? false,
    drying: probe?.drying ?? false,
    chartDepthM: Number(chartDepthM.toFixed(1)),
    tideHeightM,
    liveDepthM,
    slopePct: probe?.slopePct ?? 0,
    rugosity: probe?.rugosity ?? 0,
    shoreFacingDeg,
    castProfile: {
      at30m: addTide(probe?.castProfile?.d30),
      at70m: addTide(probe?.castProfile?.d70),
      at130m: addTide(probe?.castProfile?.d130),
    },
    substrate,
  };
}
