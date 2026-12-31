import type { Map as MlMap } from 'maplibre-gl';
import type { BottomType, FishGuild, Lang } from '../types';

export type FishSpotVector = {
  id: string;
  lat: number;
  lon: number;
  score: number;
  bottomType: BottomType;
  shoreFacingDeg: number;
  tideState: string; // 'rising' | 'falling' | 'high' | 'low'
  currentSpeed: number;
  currentDir: number;
  swellM: number;
  sst: number;
  topSpecies: string;
  guildScores: Record<FishGuild, number>;
};

type SchoolAgent = {
  anchorIdx: number;
  /** Offset alongshore (-1..1) and cross-shore (0.12..1.0 seaward) */
  along: number;
  seaward: number;
  phase: number;
  speed: number;
  size: number;
  age: number;
  maxAge: number;
  guild: Exclude<FishGuild, 'all'>;
};

type Callbacks = {
  getActive: () => boolean;
  getAnchors: () => FishSpotVector[];
  getGuild: () => FishGuild;
};

const GUILD_COLORS: Record<Exclude<FishGuild, 'all'>, { core: string; glow: string; halo: string }> = {
  reef: { core: '#f59e0b', glow: 'rgba(245, 158, 11, 0.42)', halo: 'rgba(245, 158, 11, 0.16)' },
  surf: { core: '#06b6d4', glow: 'rgba(6, 182, 212, 0.44)', halo: 'rgba(14, 165, 233, 0.17)' },
  pelagic: { core: '#a855f7', glow: 'rgba(168, 85, 247, 0.42)', halo: 'rgba(168, 85, 247, 0.15)' },
};

export function guildForBottom(b: BottomType): Exclude<FishGuild, 'all'> {
  if (b === 'REEF' || b === 'FLAT_ROCK') return 'reef';
  if (b === 'BREAKWATER') return 'pelagic';
  return 'surf';
}

/**
 * Pure movement vector computation (inshore/offshore + alongshore drift) for a coastal spot.
 * Returns heading in compass degrees (0 = N, 90 = E, 180 = S, 270 = W) and relative speed 0.4..1.4.
 */
export function computeFishHeading(
  anchor: Pick<FishSpotVector, 'shoreFacingDeg' | 'tideState' | 'currentDir' | 'currentSpeed'>,
  guild: Exclude<FishGuild, 'all'>,
): { headingDeg: number; speedMult: number; phaseKind: 'inshore' | 'holding' | 'outflow' | 'alongshore' } {
  const seawardRad = (anchor.shoreFacingDeg * Math.PI) / 180;
  const inshoreRad = ((anchor.shoreFacingDeg + 180) * Math.PI) / 180;
  // Alongshore tangent aligned with local ocean current
  const alongARad = ((anchor.shoreFacingDeg + 90) * Math.PI) / 180;
  const alongBRad = ((anchor.shoreFacingDeg + 270) * Math.PI) / 180;
  const curRad = (anchor.currentDir * Math.PI) / 180;
  const dotA = Math.sin(alongARad) * Math.sin(curRad) + Math.cos(alongARad) * Math.cos(curRad);
  const alongRad = dotA >= 0 ? alongARad : alongBRad;

  let vx = 0;
  let vy = 0;
  let phaseKind: 'inshore' | 'holding' | 'outflow' | 'alongshore' = 'alongshore';
  let speedMult = 0.85;

  if (guild === 'pelagic') {
    // Pelagics cruise alongshore along current seams & headlands, nudging inshore on rising tide
    const inshoreWeight = anchor.tideState === 'rising' ? 0.35 : anchor.tideState === 'falling' ? -0.25 : 0.08;
    vx = Math.sin(alongRad) * 0.9 + Math.sin(inshoreRad) * inshoreWeight;
    vy = Math.cos(alongRad) * 0.9 + Math.cos(inshoreRad) * inshoreWeight;
    phaseKind = anchor.tideState === 'rising' ? 'inshore' : 'alongshore';
    speedMult = 1.25;
  } else if (anchor.tideState === 'rising') {
    // Flood tide: schools push INSHORE onto flooded rock shelves, reefs & estuaries
    const push = guild === 'reef' ? 0.92 : 0.78;
    vx = Math.sin(inshoreRad) * push + Math.sin(alongRad) * 0.32;
    vy = Math.cos(inshoreRad) * push + Math.cos(alongRad) * 0.32;
    phaseKind = 'inshore';
    speedMult = 1.05;
  } else if (anchor.tideState === 'high') {
    // High slack: feeding concentrated tight along shore structure
    vx = Math.sin(alongRad) * 0.55 + Math.sin(inshoreRad) * 0.25;
    vy = Math.cos(alongRad) * 0.55 + Math.cos(inshoreRad) * 0.25;
    phaseKind = 'holding';
    speedMult = 0.65;
  } else if (anchor.tideState === 'falling') {
    // Ebb tide: baitfish flush outward from estuaries & shallow ledges -> predators stack along outflow
    vx = Math.sin(seawardRad) * 0.58 + Math.sin(alongRad) * 0.68;
    vy = Math.cos(seawardRad) * 0.58 + Math.cos(alongRad) * 0.68;
    phaseKind = 'outflow';
    speedMult = 0.98;
  } else {
    // Low tide: cruise parallel along the outer drop-off awaiting flood
    vx = Math.sin(alongRad) * 0.88 + Math.sin(seawardRad) * 0.16;
    vy = Math.cos(alongRad) * 0.88 + Math.cos(seawardRad) * 0.16;
    phaseKind = 'alongshore';
    speedMult = 0.75;
  }

  const headingDeg = ((Math.atan2(vx, vy) * 180) / Math.PI + 360) % 360;
  return { headingDeg, speedMult, phaseKind };
}

export function computeCoastalMovementSummary(
  anchors: FishSpotVector[],
  guild: FishGuild,
  lang: Lang,
): { title: string; detail: string; badge: string } {
  if (!anchors.length) {
    return {
      title: lang === 'ar' ? 'حركة الأسماك الساحلية' : lang === 'fr' ? 'Mouvement côtier des poissons' : 'Coastal Fish Movement',
      detail: lang === 'ar' ? 'جاري تحليل التيارات والمد…' : lang === 'fr' ? 'Analyse des courants et marées…' : 'Analyzing currents & tides…',
      badge: '…',
    };
  }
  const counts = { rising: 0, high: 0, falling: 0, low: 0 };
  for (const a of anchors) {
    if (a.tideState === 'rising') counts.rising++;
    else if (a.tideState === 'high') counts.high++;
    else if (a.tideState === 'falling') counts.falling++;
    else counts.low++;
  }
  const dominantTide = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'rising') as keyof typeof counts;
  const avgScore = Math.round(anchors.reduce((acc, a) => acc + (a.guildScores[guild] ?? a.score), 0) / anchors.length);

  if (dominantTide === 'rising') {
    return {
      title: lang === 'ar' ? '↗ دخول الأسماك نحو الشاطئ (المد الطالع)' : lang === 'fr' ? '↗ Poussée vers la côte (Marée montante)' : '↗ Pushing Inshore (Rising Tide)',
      detail:
        guild === 'reef'
          ? lang === 'ar' ? 'الشرغو والدوراد تصعد فوق الصخور المغمورة للبحث عن القمرون وبوزروك.' : lang === 'fr' ? 'Sars et daurades montent sur les dalles rocheuses noyées.' : 'Sarago & bream surge onto flooded rock ledges & reefs.'
          : guild === 'surf'
            ? lang === 'ar' ? 'الدرعي والقرب تدخل مصبات الأودية وحفر الأمواج القريبة.' : lang === 'fr' ? 'Bars et courbines entrent dans les embouchures et baïnes.' : 'Sea bass & meagre flood into estuaries & surf gutters.'
            : guild === 'pelagic'
              ? lang === 'ar' ? 'البونيتو والشنشار تقترب من الرؤوس الصخرية وكواسر الأمواج.' : lang === 'fr' ? 'Bonites et tassergals longent les caps et digues.' : 'Bonito & bluefish sweep along capes & breakwaters.'
              : lang === 'ar' ? 'الأسماك تقترب من الشاطئ للتغذية في الصخور والمصبات.' : lang === 'fr' ? 'Les bancs se rapprochent du bord sur les roches et embouchures.' : 'Schools push tight to shore across reefs, surf & estuaries.',
      badge: `${avgScore}/100`,
    };
  }
  if (dominantTide === 'high') {
    return {
      title: lang === 'ar' ? '◎ تمركز عالٍ قرب الصخور (أعلى المد)' : lang === 'fr' ? '◎ Concentration près des roches (Pleine mer)' : '◎ Holding Tight on Structure (High Tide)',
      detail: lang === 'ar' ? 'الأسماك تتمركز حول الحواف الصخرية والجيوب العميقة.' : lang === 'fr' ? 'Poissons concentrés autour des roches et cassures côtières.' : 'Schools hold tight around rock seams, reefs & deep jetties.',
      badge: `${avgScore}/100`,
    };
  }
  if (dominantTide === 'falling') {
    return {
      title: lang === 'ar' ? '↘ كمين عند المصبات والحواف (الجزر)' : lang === 'fr' ? '↘ Affût sur les sorties d’eau (Descendante)' : '↘ Outflow Ambush (Falling Tide)',
      detail: lang === 'ar' ? 'المفترسات تترصد السمك الصغير الخارج من الأودية والبرك الصخرية.' : lang === 'fr' ? 'Les carnassiers guettent le fourrage sortant des oueds et récifs.' : 'Predators stack at river outflows & reef drop-offs ambushing bait.',
      badge: `${avgScore}/100`,
    };
  }
  return {
    title: lang === 'ar' ? '⇄ حركة موازية للساحل (الجزر المنخفض)' : lang === 'fr' ? '⇄ Patrouille le long du tombant (Basse mer)' : '⇄ Cruising Outer Drop-Off (Low Tide)',
    detail: lang === 'ar' ? 'الأسماك تتحرك بموازاة الحافة العميقة بانتظار صعود المد.' : lang === 'fr' ? 'Les poissons longent la cassure en attendant la bascule.' : 'Schools patrol parallel along the outer ledge awaiting flood turn.',
    badge: `${avgScore}/100`,
  };
}

/**
 * 60fps Coastal Fish Movement & Feeding Corridor Canvas Overlay.
 * Strictly confined to Morocco's nearshore & coastal belt (never open ocean noise).
 */
export class FishMovementLayer {
  private map: MlMap;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cb: Callbacks;
  private agents: SchoolAgent[] = [];
  private raf: number | null = null;
  private moving = false;
  private destroyed = false;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private lastTs = 0;
  private pulseTime = 0;

  private onMoveStart = () => {
    this.moving = true;
    this.clear();
  };
  private onMoveEnd = () => {
    this.moving = false;
    this.resize();
    this.reseed();
    this.wake();
  };
  private onResize = () => {
    this.resize();
    this.reseed();
  };
  private onVisibility = () => {
    if (!document.hidden) this.wake();
  };

  constructor(map: MlMap, canvas: HTMLCanvasElement, cb: Callbacks) {
    this.map = map;
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;
    this.cb = cb;

    this.resize();
    this.map.on('movestart', this.onMoveStart);
    this.map.on('zoomstart', this.onMoveStart);
    this.map.on('moveend', this.onMoveEnd);
    this.map.on('zoomend', this.onMoveEnd);
    this.map.on('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  start() {
    this.reseed();
    this.wake();
  }

  wake() {
    if (this.destroyed || this.raf !== null) return;
    if (!this.cb.getActive()) {
      this.clear();
      return;
    }
    this.reseed();
    this.lastTs = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    this.destroyed = true;
    if (this.raf !== null) cancelAnimationFrame(this.raf);
    this.raf = null;
    this.map.off('movestart', this.onMoveStart);
    this.map.off('zoomstart', this.onMoveStart);
    this.map.off('moveend', this.onMoveEnd);
    this.map.off('zoomend', this.onMoveEnd);
    this.map.off('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  private resize() {
    const rect = this.map.getContainer().getBoundingClientRect();
    this.width = Math.max(1, Math.round(rect.width));
    this.height = Math.max(1, Math.round(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private clear() {
    this.ctx.clearRect(0, 0, this.width, this.height);
  }

  private visibleAnchors(): Array<{ idx: number; anchor: FishSpotVector; score: number }> {
    const anchors = this.cb.getAnchors();
    const guild = this.cb.getGuild();
    const bounds = this.map.getBounds();
    const padLat = Math.max(0.18, (bounds.getNorth() - bounds.getSouth()) * 0.16);
    const padLon = Math.max(0.18, (bounds.getEast() - bounds.getWest()) * 0.16);
    const s = bounds.getSouth() - padLat;
    const n = bounds.getNorth() + padLat;
    const w = bounds.getWest() - padLon;
    const e = bounds.getEast() + padLon;

    const out: Array<{ idx: number; anchor: FishSpotVector; score: number }> = [];
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      if (a.lat < s || a.lat > n || a.lon < w || a.lon > e) continue;
      const sc = a.guildScores[guild] ?? a.score;
      if (sc < 34) continue;
      out.push({ idx: i, anchor: a, score: sc });
    }
    return out;
  }

  private reseed() {
    const vis = this.visibleAnchors();
    if (!vis.length) {
      this.agents = [];
      return;
    }
    const guild = this.cb.getGuild();
    const zoom = this.map.getZoom();
    const perAnchor = zoom >= 11 ? 5 : zoom >= 8.5 ? 4 : 2;
    const maxAgents = Math.min(260, Math.max(36, vis.length * perAnchor));
    const list: SchoolAgent[] = [];

    for (let i = 0; i < maxAgents; i++) {
      const pick = vis[i % vis.length];
      const g: Exclude<FishGuild, 'all'> =
        guild === 'all' ? guildForBottom(pick.anchor.bottomType) : guild;
      list.push(this.spawnAgent(pick.idx, g, true));
    }
    this.agents = list;
  }

  private spawnAgent(anchorIdx: number, guild: Exclude<FishGuild, 'all'>, randomAge: boolean): SchoolAgent {
    const maxAge = 110 + Math.random() * 110;
    return {
      anchorIdx,
      along: (Math.random() - 0.5) * 2,
      seaward: 0.14 + Math.random() * 0.86,
      phase: Math.random() * Math.PI * 2,
      speed: 0.75 + Math.random() * 0.55,
      size: guild === 'pelagic' ? 5.2 : guild === 'surf' ? 4.8 : 4.4,
      age: randomAge ? Math.random() * maxAge : 0,
      maxAge,
      guild,
    };
  }

  private frame = (ts: number) => {
    this.raf = null;
    if (this.destroyed || document.hidden || !this.cb.getActive()) {
      this.clear();
      return;
    }
    const dt = Math.min(0.05, Math.max(0.008, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.pulseTime += dt;

    if (!this.moving) {
      this.renderStep(dt);
    }
    this.raf = requestAnimationFrame(this.frame);
  };

  private renderStep(dt: number) {
    const ctx = this.ctx;
    const anchors = this.cb.getAnchors();
    const guild = this.cb.getGuild();
    if (!anchors.length) {
      this.clear();
      return;
    }

    const zoom = this.map.getZoom();
    // Nearshore coastal belt scale in degrees (tight & shore-focused as user zooms in!)
    const beltDeg = zoom >= 12.5 ? 0.014 : zoom >= 10.5 ? 0.032 : zoom >= 8.5 ? 0.075 : 0.16;
    const haloRadius = zoom >= 12 ? 42 : zoom >= 9.5 ? 30 : 22;

    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Draw pulsing coastal feeding zone halos right along active shorelines (seaward offset!)
    const vis = this.visibleAnchors();
    const pulse = 0.84 + 0.16 * Math.sin(this.pulseTime * 2.4);

    for (let i = 0; i < vis.length; i++) {
      const { anchor, score } = vis[i];
      if (score < 48) continue;
      const g = guild === 'all' ? guildForBottom(anchor.bottomType) : guild;
      const colors = GUILD_COLORS[g];
      const seaRad = (anchor.shoreFacingDeg * Math.PI) / 180;
      const hLat = anchor.lat + Math.cos(seaRad) * beltDeg * 0.28;
      const hLon = anchor.lon + (Math.sin(seaRad) * beltDeg * 0.28) / Math.max(0.3, Math.cos((anchor.lat * Math.PI) / 180));
      const pt = this.map.project([hLon, hLat]);
      if (pt.x < -60 || pt.x > this.width + 60 || pt.y < -60 || pt.y > this.height + 60) continue;

      const intensity = Math.min(1, (score - 44) / 48);
      const r = haloRadius * (0.72 + intensity * 0.52) * pulse;
      const grad = ctx.createRadialGradient(pt.x, pt.y, 2, pt.x, pt.y, r);
      grad.addColorStop(0, colors.glow);
      grad.addColorStop(0.5, colors.halo);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Animate directional coastal fish-school chevrons & subtle motion wakes
    for (let i = 0; i < this.agents.length; i++) {
      const ag = this.agents[i];
      const anchor = anchors[ag.anchorIdx];
      if (!anchor) continue;
      const score = anchor.guildScores[guild] ?? anchor.score;
      if (score < 36) continue;

      const { headingDeg, speedMult } = computeFishHeading(anchor, ag.guild);
      const seaRad = (anchor.shoreFacingDeg * Math.PI) / 180;
      const alongRad = ((anchor.shoreFacingDeg + 90) * Math.PI) / 180;
      const headRad = (headingDeg * Math.PI) / 180;

      // Advance agent inside the coastal belt along the real movement vector
      const step = dt * 0.24 * ag.speed * speedMult * (0.65 + (score / 100) * 0.65);
      // Project heading onto (along, seaward) basis
      const dAlong = Math.sin(headRad) * Math.sin(alongRad) + Math.cos(headRad) * Math.cos(alongRad);
      const dSea = Math.sin(headRad) * Math.sin(seaRad) + Math.cos(headRad) * Math.cos(seaRad);

      ag.along += dAlong * step;
      ag.seaward += dSea * step * 0.72;
      ag.age += dt * 32;

      // Wrap/respawn if school exits the coastal belt or reaches end of life
      if (ag.age >= ag.maxAge || ag.seaward < 0.08 || ag.seaward > 1.12 || Math.abs(ag.along) > 1.25) {
        const fresh = this.spawnAgent(ag.anchorIdx, ag.guild, false);
        // When rising tide pushes inshore, spawn further seaward so schools visibly stream toward shore!
        if (anchor.tideState === 'rising') fresh.seaward = 0.72 + Math.random() * 0.34;
        else if (anchor.tideState === 'falling') fresh.seaward = 0.14 + Math.random() * 0.28;
        this.agents[i] = fresh;
        continue;
      }

      const cosLat = Math.max(0.3, Math.cos((anchor.lat * Math.PI) / 180));
      const lat =
        anchor.lat +
        (Math.cos(seaRad) * ag.seaward + Math.cos(alongRad) * ag.along * 0.95) * beltDeg;
      const lon =
        anchor.lon +
        ((Math.sin(seaRad) * ag.seaward + Math.sin(alongRad) * ag.along * 0.95) * beltDeg) / cosLat;

      const pt = this.map.project([lon, lat]);
      if (pt.x < -20 || pt.x > this.width + 20 || pt.y < -20 || pt.y > this.height + 20) continue;

      const lifeT = ag.age / ag.maxAge;
      const alpha = Math.sin(Math.min(1, lifeT) * Math.PI) * (0.55 + Math.min(0.42, (score - 35) / 140));
      const colors = GUILD_COLORS[ag.guild];

      // Screen angle: headingDeg 0=North (up, -y), 90=East (+x)
      const wobble = Math.sin(this.pulseTime * 6.5 + ag.phase) * 0.11;
      const screenAngle = headRad - Math.PI / 2 + wobble;

      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(screenAngle);
      ctx.globalAlpha = Math.max(0.08, Math.min(0.95, alpha));

      // Subtle motion wake behind fish school
      const wakeLen = ag.size * 3.1;
      const wakeGrad = ctx.createLinearGradient(-wakeLen, 0, ag.size, 0);
      wakeGrad.addColorStop(0, 'rgba(255,255,255,0)');
      wakeGrad.addColorStop(1, colors.core);
      ctx.strokeStyle = wakeGrad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-wakeLen, 0);
      ctx.lineTo(0, 0);
      ctx.stroke();

      // Sleek stylized fish-chevron silhouette (head + forked tail)
      const s = ag.size;
      ctx.fillStyle = colors.core;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(s * 1.35, 0);
      ctx.quadraticCurveTo(s * 0.25, -s * 0.62, -s * 0.72, 0);
      ctx.lineTo(-s * 1.22, -s * 0.45);
      ctx.lineTo(-s * 0.96, 0);
      ctx.lineTo(-s * 1.22, s * 0.45);
      ctx.lineTo(-s * 0.72, 0);
      ctx.quadraticCurveTo(s * 0.25, s * 0.62, s * 1.35, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  }
}
