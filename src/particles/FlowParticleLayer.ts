import type { Map as MapLibreMap } from 'maplibre-gl';
import type { FlowGrid, FlowLayerMode } from '../types';

type Getters = {
  getGrid: () => FlowGrid | null;
  getMode: () => FlowLayerMode;
  getHour: () => number;
};

/** Luminous high-contrast wind palette (calm sky → crisp mint → gold → coral → storm magenta). */
export const WIND_COLORS = ['#bae6fd', '#38bdf8', '#2dd4bf', '#a3e635', '#fde047', '#fb923c', '#f43f5e', '#e879f9'];
export const WIND_THRESHOLDS = [0, 6, 12, 20, 28, 38, 50, 65];

/** Luminous swell & tidal-current palette (calm pearl-aqua → electric cyan → deep turquoise → gold → heavy swell rose). */
export const SWELL_COLORS = ['#e0f7ff', '#7dd3fc', '#22d3ee', '#2dd4bf', '#fde047', '#fb923c', '#f43f5e', '#c084fc'];
export const SWELL_THRESHOLDS = [0, 0.4, 0.8, 1.2, 1.6, 2.0, 2.5, 3.5];

const WIND_PX_PER_UNIT = 2.2; // pixels per second per km/h
const SWELL_PX_PER_UNIT = 62; // pixels per second per m of swell/current energy

// Broad Morocco domain (Atlantic, Strait of Gibraltar, Alboran & Mediterranean + full viewport bleed)
const MOROCCO_FLOW_WEST = -22.0;
const MOROCCO_FLOW_EAST = 1.5;
const MOROCCO_FLOW_SOUTH = 18.5;
const MOROCCO_FLOW_NORTH = 38.5;

const MAX_PARTICLES = 2600;
const BUCKET_COUNT = 8;
const DEG2RAD = Math.PI / 180;

function clamp(n: number, min: number, max: number): number {
  return n < min ? min : n > max ? max : n;
}

/** Exact Web Mercator Y coordinate so vertical projection is pixel-accurate across all of Morocco (20°N–36°N). */
function mercatorY(latDeg: number): number {
  const rad = clamp(latDeg, -85, 85) * DEG2RAD;
  return Math.log(Math.tan(Math.PI * 0.25 + rad * 0.5));
}

function colorIndex(mag: number, thresholds: number[]): number {
  // Unrolled-friendly fast scan over 8 buckets
  let i = 0;
  while (i < BUCKET_COUNT - 1 && mag >= thresholds[i + 1]) i++;
  return i;
}

/**
 * Zero-allocation, Web-Mercator-accurate animated wind & swell/tide particle layer.
 * - Covers 100% of the visible Moroccan map (Lagouira/Dakhla → Tangier → Strait → Saidia) with no hard box cutoff.
 * - Uses flat Float32Arrays + pre-baked hourly velocity field (0 per-particle heap allocations per frame).
 * - Renders Windy-style smooth tapered streamlines with subtle bright crests and zero shadowBlur cost.
 * - Adaptive FPS governor trims particle density automatically on slower devices so map pan/zoom stays silky 60fps.
 */
export class FlowParticleLayer {
  private ctx: CanvasRenderingContext2D | null;
  private raf = 0;
  private lastTime = 0;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private observer: ResizeObserver | null = null;

  // Cached state & pre-baked flat hourly field
  private grid: FlowGrid | null = null;
  private mode: FlowLayerMode = 'off';
  private bakedGrid: FlowGrid | null = null;
  private bakedHour = -1;
  private fieldRows = 0;
  private fieldCols = 0;
  private uField = new Float32Array(0);
  private vField = new Float32Array(0);
  private magField = new Float32Array(0);
  private maskField = new Float32Array(0);

  // Flat typed-array particle pool (zero GC churn)
  private pLon = new Float32Array(MAX_PARTICLES);
  private pLat = new Float32Array(MAX_PARTICLES);
  private pAge = new Float32Array(MAX_PARTICLES);
  private pLife = new Float32Array(MAX_PARTICLES);
  private count = 0;

  // Reusable per-bucket coordinate scratch buffers (ax, ay, bx, by) for core + soft taper passes
  private coreSegs: Float32Array[] = Array.from({ length: BUCKET_COUNT }, () => new Float32Array(MAX_PARTICLES * 4));
  private coreLens = new Int32Array(BUCKET_COUNT);
  private softSegs: Float32Array[] = Array.from({ length: BUCKET_COUNT }, () => new Float32Array(MAX_PARTICLES * 4));
  private softLens = new Int32Array(BUCKET_COUNT);
  private crestSegs = new Float32Array(MAX_PARTICLES * 4);
  private crestLen = 0;

  private active = false;
  private interacting = false;
  private getters: Getters;
  private reducedMotion = false;
  private perfScale = 1;
  private emaFrameMs = 16.6;

  // Bound event listeners for clean teardown
  private onMoveStart: () => void;
  private onMoveEnd: () => void;
  private onVisibilityChange: () => void;

  constructor(
    private map: MapLibreMap,
    private canvas: HTMLCanvasElement,
    getters: Getters,
  ) {
    this.getters = getters;
    this.ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });
    this.reducedMotion =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe(this.map.getContainer());
    }

    this.onMoveStart = () => {
      this.interacting = true;
      this.clearCanvasOnly();
    };
    this.onMoveEnd = () => {
      this.interacting = false;
      this.clearCanvasOnly();
      this.kick();
    };
    this.onVisibilityChange = () => {
      if (!document.hidden) this.kick();
    };

    this.map.on('movestart', this.onMoveStart);
    this.map.on('zoomstart', this.onMoveStart);
    this.map.on('moveend', this.onMoveEnd);
    this.map.on('zoomend', this.onMoveEnd);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  start(): void {
    this.kick();
  }

  /** Wake the animation loop after sleep or state change. */
  kick(): void {
    if (this.raf) return;
    this.lastTime = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.observer?.disconnect();
    this.observer = null;
    this.map.off('movestart', this.onMoveStart);
    this.map.off('zoomstart', this.onMoveStart);
    this.map.off('moveend', this.onMoveEnd);
    this.map.off('zoomend', this.onMoveEnd);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.remove();
  }

  private resize(): void {
    const container = this.map.getContainer();
    const w = Math.round(container.clientWidth || window.innerWidth);
    const h = Math.round(container.clientHeight || window.innerHeight);
    if (!w || !h) return;
    this.width = w;
    this.height = h;
    // Cap DPR smartly: 1.5 on mobile keeps GPU fill-rate ultra-low with crisp lines; up to 2 on desktop.
    const rawDpr = window.devicePixelRatio || 1;
    this.dpr = w < 900 ? Math.min(rawDpr, 1.5) : Math.min(rawDpr, 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    if (this.ctx) this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.clearCanvasOnly();
  }

  private clearCanvasOnly(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.restore();
  }

  private clear(): void {
    this.clearCanvasOnly();
    this.count = 0;
  }

  /** Pre-bake the interpolated (u, v, mag, mask) velocity field for the current hour once. */
  private ensureBakedField(grid: FlowGrid, hour: number): void {
    if (this.bakedGrid === grid && this.bakedHour === hour) return;
    const rows = grid.lats.length;
    const cols = grid.lons.length;
    const total = rows * cols;
    if (this.uField.length !== total) {
      this.uField = new Float32Array(total);
      this.vField = new Float32Array(total);
      this.magField = new Float32Array(total);
      this.maskField = new Float32Array(total);
    }
    this.fieldRows = rows;
    this.fieldCols = cols;

    const n = grid.cells[0]?.u.length ?? 0;
    if (n === 0) {
      this.uField.fill(0);
      this.vField.fill(0);
      this.magField.fill(0);
      this.maskField.fill(1);
    } else {
      const hClamped = clamp(hour, 0, n - 1);
      const h0 = Math.floor(hClamped);
      const h1 = Math.min(n - 1, h0 + 1);
      const fh = hClamped - h0;
      const mask = grid.seaMask;

      for (let i = 0; i < total; i++) {
        const cell = grid.cells[i];
        if (fh === 0) {
          this.uField[i] = cell.u[h0];
          this.vField[i] = cell.v[h0];
          this.magField[i] = cell.mag[h0];
        } else {
          const w0 = 1 - fh;
          this.uField[i] = cell.u[h0] * w0 + cell.u[h1] * fh;
          this.vField[i] = cell.v[h0] * w0 + cell.v[h1] * fh;
          this.magField[i] = cell.mag[h0] * w0 + cell.mag[h1] * fh;
        }
        this.maskField[i] = mask ? mask[i] : 1;
      }
    }
    this.bakedGrid = grid;
    this.bakedHour = hour;
  }

  // Scratch output for allocation-free sampling
  private sU = 0;
  private sV = 0;
  private sMag = 0;
  private sMask = 1;

  /** O(1) bilinear sample from pre-baked Float32Arrays with smooth clamping outside grid edges. */
  private sampleBaked(grid: FlowGrid, lat: number, lon: number): void {
    const lats = grid.lats;
    const lons = grid.lons;
    const rows = this.fieldRows;
    const cols = this.fieldCols;

    // Uniform-like grid fast index search (9x10)
    const latMin = lats[0];
    const latMax = lats[rows - 1];
    const lonMin = lons[0];
    const lonMax = lons[cols - 1];

    const cLat = clamp(lat, latMin, latMax);
    const cLon = clamp(lon, lonMin, lonMax);

    let r = Math.min(rows - 2, Math.max(0, Math.floor(((cLat - latMin) / (latMax - latMin || 1)) * (rows - 1))));
    while (r > 0 && cLat < lats[r]) r--;
    while (r < rows - 2 && cLat > lats[r + 1]) r++;

    let c = Math.min(cols - 2, Math.max(0, Math.floor(((cLon - lonMin) / (lonMax - lonMin || 1)) * (cols - 1))));
    while (c > 0 && cLon < lons[c]) c--;
    while (c < cols - 2 && cLon > lons[c + 1]) c++;

    const r1 = r + 1;
    const c1 = c + 1;
    const fr = clamp((cLat - lats[r]) / (lats[r1] - lats[r] || 1), 0, 1);
    const fc = clamp((cLon - lons[c]) / (lons[c1] - lons[c] || 1), 0, 1);
    const omfr = 1 - fr;
    const omfc = 1 - fc;

    const i00 = r * cols + c;
    const i01 = i00 + 1;
    const i10 = r1 * cols + c;
    const i11 = i10 + 1;

    const w00 = omfr * omfc;
    const w01 = omfr * fc;
    const w10 = fr * omfc;
    const w11 = fr * fc;

    this.sU = this.uField[i00] * w00 + this.uField[i01] * w01 + this.uField[i10] * w10 + this.uField[i11] * w11;
    this.sV = this.vField[i00] * w00 + this.vField[i01] * w01 + this.vField[i10] * w10 + this.vField[i11] * w11;
    this.sMag =
      this.magField[i00] * w00 + this.magField[i01] * w01 + this.magField[i10] * w10 + this.magField[i11] * w11;
    this.sMask =
      this.maskField[i00] * w00 + this.maskField[i01] * w01 + this.maskField[i10] * w10 + this.maskField[i11] * w11;
  }

  private spawnAt(
    idx: number,
    grid: FlowGrid,
    isMarine: boolean,
    west: number,
    east: number,
    south: number,
    north: number,
    randomAge: boolean,
  ): void {
    const lonSpan = east - west;
    const latSpan = north - south;
    let lon = west + Math.random() * lonSpan;
    let lat = south + Math.random() * latSpan;

    // For marine (swell & tide) flow, bias spawns cleanly onto Moroccan waters & coastline (skip Sahara interior).
    if (isMarine && grid.seaMask) {
      for (let tries = 0; tries < 6; tries++) {
        this.sampleBaked(grid, lat, lon);
        if (this.sMask >= 0.24) break;
        lon = west + Math.random() * lonSpan;
        lat = south + Math.random() * latSpan;
      }
    }

    const life = 2.6 + Math.random() * 2.8;
    this.pLon[idx] = lon;
    this.pLat[idx] = lat;
    this.pLife[idx] = life;
    this.pAge[idx] = randomAge ? Math.random() * life : 0;
  }

  private frame = (now: number): void => {
    this.raf = 0;
    const ctx = this.ctx;
    if (!ctx) return;

    const rawDtMs = now - this.lastTime;
    this.lastTime = now;
    let dt = rawDtMs / 1000;
    if (!Number.isFinite(dt) || dt <= 0) dt = 0.016;
    dt = Math.min(dt, 0.045);

    const mode = this.getters.getMode();
    const grid = this.getters.getGrid();
    const hour = this.getters.getHour();

    // Sleep with 0% CPU when hidden, turned off, in depth mode, or awaiting data.
    if (mode === 'off' || mode === 'depth' || mode === 'fish' || !grid || document.hidden) {
      if (this.active) {
        this.clear();
        this.active = false;
      }
      this.mode = 'off';
      this.grid = null;
      return;
    }
    this.raf = requestAnimationFrame(this.frame);

    // Pause drawing during active pinch/drag pan so zero trails smear and map camera stays 60fps.
    if (this.interacting) return;

    // Adaptive FPS governor: trim density gently if frames consistently exceed 24ms (~42fps).
    if (rawDtMs > 4 && rawDtMs < 120) {
      this.emaFrameMs = this.emaFrameMs * 0.92 + rawDtMs * 0.08;
      if (this.emaFrameMs > 25 && this.perfScale > 0.55) {
        this.perfScale = Math.max(0.55, this.perfScale - 0.03);
      } else if (this.emaFrameMs < 18.5 && this.perfScale < 1) {
        this.perfScale = Math.min(1, this.perfScale + 0.015);
      }
    }

    if (mode !== this.mode || grid !== this.grid) {
      this.mode = mode;
      this.grid = grid;
      this.clear();
      this.active = true;
    }
    this.active = true;

    const width = this.width;
    const height = this.height;
    if (!width || !height) return;

    this.ensureBakedField(grid, hour);

    // Silky exponential trail fade (calibrated for crisp, unmistakably directional streamlines even in light winds).
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = mode === 'wind' ? 'rgba(0,0,0,0.946)' : 'rgba(0,0,0,0.938)';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';

    const bounds = this.map.getBounds();
    // Cover the ENTIRE visible Moroccan map seamlessly (no hard grid-box cutoff edges!).
    const west = Math.max(bounds.getWest(), MOROCCO_FLOW_WEST);
    const east = Math.min(bounds.getEast(), MOROCCO_FLOW_EAST);
    const south = Math.max(bounds.getSouth(), MOROCCO_FLOW_SOUTH);
    const north = Math.min(bounds.getNorth(), MOROCCO_FLOW_NORTH);
    if (east - west < 1e-5 || north - south < 1e-5) return;

    const nw = this.map.project([west, north]);
    const se = this.map.project([east, south]);
    const fieldW = Math.abs(se.x - nw.x);
    const fieldH = Math.abs(se.y - nw.y);
    if (fieldW < 8 || fieldH < 8) return;

    // Exact Web Mercator vertical scale (pixel-accurate across all 16° of Morocco latitude!)
    const mercN = mercatorY(north);
    const mercS = mercatorY(south);
    const spanLon = east - west;
    const spanMerc = Math.max(1e-6, mercN - mercS);
    const xScale = (se.x - nw.x) / spanLon;
    const yMercScale = (se.y - nw.y) / spanMerc; // positive downward
    const pxPerLon = Math.max(1, Math.abs(xScale));
    const pxPerLat = Math.max(1, Math.abs((se.y - nw.y) / Math.max(1e-6, north - south)));
    const mercDegScale = Math.max(1e-6, Math.abs(yMercScale * DEG2RAD));

    const isMarine = mode === 'swell';
    const densityDiv = isMarine ? 720 : 390;
    const minParticles = isMarine ? 260 : 460;
    const rawTarget = Math.round(clamp((fieldW * fieldH) / densityDiv, minParticles, MAX_PARTICLES));
    const target = Math.min(
      MAX_PARTICLES,
      Math.round(rawTarget * this.perfScale * (this.reducedMotion ? 0.45 : 1)),
    );

    if (this.count > target) this.count = target;
    while (this.count < target) {
      this.spawnAt(this.count, grid, isMarine, west, east, south, north, true);
      this.count++;
    }

    const padLon = 28 / pxPerLon;
    const padLat = 28 / pxPerLat;
    const visW = bounds.getWest() - padLon;
    const visE = bounds.getEast() + padLon;
    const visS = bounds.getSouth() - padLat;
    const visN = bounds.getNorth() + padLat;

    const motionScale = this.reducedMotion ? 0.35 : 1;
    const factor = (mode === 'wind' ? WIND_PX_PER_UNIT : SWELL_PX_PER_UNIT) * motionScale;
    const colors = mode === 'wind' ? WIND_COLORS : SWELL_COLORS;
    const thresholds = mode === 'wind' ? WIND_THRESHOLDS : SWELL_THRESHOLDS;

    this.coreLens.fill(0);
    this.softLens.fill(0);
    this.crestLen = 0;

    const pLon = this.pLon;
    const pLat = this.pLat;
    const pAge = this.pAge;
    const pLife = this.pLife;
    const total = this.count;

    for (let i = 0; i < total; i++) {
      const lon = pLon[i];
      const lat = pLat[i];
      this.sampleBaked(grid, lat, lon);

      const mag = this.sMag;
      const mask = this.sMask;

      // In marine (swell/tide) mode, keep streamlines strictly over ocean & coastal waters.
      if (isMarine && (mask < 0.2 || mag < 0.04)) {
        this.spawnAt(i, grid, true, west, east, south, north, false);
        continue;
      }

      // Windy-style non-linear advection speed: light 4-10 km/h breezes still glide visibly in the exact wind direction!
      let effU = this.sU;
      let effV = this.sV;
      if (!isMarine) {
        const rawSpeed = Math.hypot(effU, effV);
        if (rawSpeed > 0.15) {
          const visSpeed = Math.min(72, Math.max(13.5, rawSpeed * 1.35 + 9.5));
          const boost = visSpeed / rawSpeed;
          effU *= boost;
          effV *= boost;
        }
      } else {
        const rawSpeed = Math.hypot(effU, effV);
        if (rawSpeed > 0.04 && rawSpeed < 0.55) {
          const boost = (0.45 + rawSpeed * 0.65) / rawSpeed;
          effU *= boost;
          effV *= boost;
        }
      }

      const dxPx = effU * factor * dt;
      const dyPx = effV * factor * dt;
      // Conformal Web Mercator advection: preserves true meteorological wind/swell bearings across all latitudes
      const nextLon = lon + dxPx / pxPerLon;
      const nextLat = lat + (dyPx * Math.cos(lat * DEG2RAD)) / mercDegScale;

      const ax = nw.x + (lon - west) * xScale;
      const ay = nw.y + (mercN - mercatorY(lat)) * yMercScale;
      const bx = nw.x + (nextLon - west) * xScale;
      const by = nw.y + (mercN - mercatorY(nextLat)) * yMercScale;

      const stepSq = (bx - ax) * (bx - ax) + (by - ay) * (by - ay);
      // Skip pathological wrap jumps or invisible off-screen segments
      if (
        stepSq > 0.01 &&
        stepSq < 1800 &&
        ax >= -28 &&
        ax <= width + 28 &&
        ay >= -28 &&
        ay <= height + 28
      ) {
        const bIdx = colorIndex(mag, thresholds);
        const lifeFrac = pAge[i] / pLife[i];
        // Taper fade-in (first 16%) and fade-out (last 18%) into softer stroke pass for Windy-style tails
        if (lifeFrac < 0.16 || lifeFrac > 0.82 || (isMarine && mask < 0.45)) {
          const arr = this.softSegs[bIdx];
          const pos = this.softLens[bIdx];
          arr[pos] = ax;
          arr[pos + 1] = ay;
          arr[pos + 2] = bx;
          arr[pos + 3] = by;
          this.softLens[bIdx] = pos + 4;
        } else {
          const arr = this.coreSegs[bIdx];
          const pos = this.coreLens[bIdx];
          arr[pos] = ax;
          arr[pos + 1] = ay;
          arr[pos + 2] = bx;
          arr[pos + 3] = by;
          this.coreLens[bIdx] = pos + 4;

          // Bright leading highlight on wind/swell streaks so flow direction & wind fronts read instantly
          if ((isMarine ? bIdx >= 3 : bIdx >= 2) && this.crestLen + 4 <= this.crestSegs.length) {
            const cp = this.crestLen;
            this.crestSegs[cp] = ax;
            this.crestSegs[cp + 1] = ay;
            this.crestSegs[cp + 2] = bx;
            this.crestSegs[cp + 3] = by;
            this.crestLen = cp + 4;
          }
        }
      }

      pLon[i] = nextLon;
      pLat[i] = nextLat;
      pAge[i] += dt;

      if (
        pAge[i] > pLife[i] ||
        nextLon < MOROCCO_FLOW_WEST ||
        nextLon > MOROCCO_FLOW_EAST ||
        nextLat < MOROCCO_FLOW_SOUTH ||
        nextLat > MOROCCO_FLOW_NORTH ||
        nextLon < visW ||
        nextLon > visE ||
        nextLat < visS ||
        nextLat > visN
      ) {
        this.spawnAt(i, grid, isMarine, west, east, south, north, false);
      }
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Pass 1: Soft tapered heads & tails
    ctx.globalAlpha = 0.46;
    for (let b = 0; b < BUCKET_COUNT; b++) {
      const len = this.softLens[b];
      if (!len) continue;
      const arr = this.softSegs[b];
      ctx.beginPath();
      for (let k = 0; k < len; k += 4) {
        ctx.moveTo(arr[k], arr[k + 1]);
        ctx.lineTo(arr[k + 2], arr[k + 3]);
      }
      ctx.lineWidth = (isMarine ? 1.2 : 1.05) + b * 0.12;
      ctx.strokeStyle = colors[b];
      ctx.stroke();
    }

    // Pass 2: Full-body luminous streamlines
    ctx.globalAlpha = 0.92;
    for (let b = 0; b < BUCKET_COUNT; b++) {
      const len = this.coreLens[b];
      if (!len) continue;
      const arr = this.coreSegs[b];
      ctx.beginPath();
      for (let k = 0; k < len; k += 4) {
        ctx.moveTo(arr[k], arr[k + 1]);
        ctx.lineTo(arr[k + 2], arr[k + 3]);
      }
      ctx.lineWidth = (isMarine ? 1.7 : 1.45) + b * 0.16;
      ctx.strokeStyle = colors[b];
      ctx.stroke();
    }

    // Pass 3: Subtle bright filament core on energetic flow streaks for extra visual clarity over satellite imagery
    if (this.crestLen > 0) {
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      const arr = this.crestSegs;
      for (let k = 0; k < this.crestLen; k += 4) {
        ctx.moveTo(arr[k], arr[k + 1]);
        ctx.lineTo(arr[k + 2], arr[k + 3]);
      }
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
  };
}

/** Sample interpolated flow magnitude and meteorological FROM-direction (0–359°) at any lat/lon and hour. */
export function sampleFlowAt(
  grid: FlowGrid | null,
  hour: number,
  lat: number,
  lon: number,
): { mag: number; fromDeg: number } | null {
  if (!grid || !grid.lats.length || !grid.lons.length) return null;
  const rows = grid.lats.length;
  const cols = grid.lons.length;
  const n = grid.cells[0]?.u.length ?? 0;
  if (!n) return null;

  const h = clamp(Math.round(hour), 0, n - 1);
  const cLat = clamp(lat, grid.lats[0], grid.lats[rows - 1]);
  const cLon = clamp(lon, grid.lons[0], grid.lons[cols - 1]);

  let r = 0;
  while (r < rows - 2 && cLat > grid.lats[r + 1]) r++;
  let c = 0;
  while (c < cols - 2 && cLon > grid.lons[c + 1]) c++;

  const fr = clamp((cLat - grid.lats[r]) / (grid.lats[r + 1] - grid.lats[r] || 1), 0, 1);
  const fc = clamp((cLon - grid.lons[c]) / (grid.lons[c + 1] - grid.lons[c] || 1), 0, 1);

  const c00 = grid.cells[r * cols + c];
  const c01 = grid.cells[r * cols + c + 1];
  const c10 = grid.cells[(r + 1) * cols + c];
  const c11 = grid.cells[(r + 1) * cols + c + 1];

  const w00 = (1 - fr) * (1 - fc);
  const w01 = (1 - fr) * fc;
  const w10 = fr * (1 - fc);
  const w11 = fr * fc;

  const u = c00.u[h] * w00 + c01.u[h] * w01 + c10.u[h] * w10 + c11.u[h] * w11;
  const v = c00.v[h] * w00 + c01.v[h] * w01 + c10.v[h] * w10 + c11.v[h] * w11;
  const mag = c00.mag[h] * w00 + c01.mag[h] * w01 + c10.mag[h] * w10 + c11.mag[h] * w11;

  // (u, v) points TO where wind/swell travels; meteorological FROM bearing is opposite (+180°).
  const toDeg = (Math.atan2(u, v) * 180) / Math.PI;
  const fromDeg = ((toDeg + 180) % 360 + 360) % 360;
  return { mag, fromDeg };
}

