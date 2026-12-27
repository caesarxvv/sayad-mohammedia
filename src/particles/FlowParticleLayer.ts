import type { Map as MapLibreMap } from 'maplibre-gl';
import type { FlowGrid, FlowLayerMode } from '../types';

type Particle = { lon: number; lat: number; age: number; life: number };

type Getters = {
  getGrid: () => FlowGrid | null;
  getMode: () => FlowLayerMode;
  getHour: () => number;
};

export const WIND_COLORS = ['#7dd3fc', '#38bdf8', '#2dd4bf', '#a3e635', '#fde047', '#fb923c', '#f43f5e', '#e879f9'];
export const WIND_THRESHOLDS = [0, 6, 12, 20, 28, 38, 50, 65];
export const SWELL_COLORS = ['#bae6fd', '#7dd3fc', '#38bdf8', '#22d3ee', '#fde047', '#fb923c', '#f43f5e', '#e879f9'];
export const SWELL_THRESHOLDS = [0, 0.4, 0.8, 1.2, 1.6, 2, 2.5, 3.5];

const WIND_PX_PER_UNIT = 1.9; // pixels per second at 1 km/h
const SWELL_PX_PER_UNIT = 58; // pixels per second at 1 m of swell

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/** Bilinear + temporal interpolation of the Morocco flow grid. u = east, v = north, mag = speed or height. */
function sampleFlow(grid: FlowGrid, lat: number, lon: number, hour: number) {
  const { lats, lons, cells } = grid;
  const rows = lats.length;
  const cols = lons.length;
  let r = 0;
  while (r < rows - 2 && lat > lats[r + 1]) r++;
  let c = 0;
  while (c < cols - 2 && lon > lons[c + 1]) c++;
  const r1 = Math.min(rows - 1, r + 1);
  const c1 = Math.min(cols - 1, c + 1);
  const fr = clamp((lat - lats[r]) / (lats[r1] - lats[r] || 1), 0, 1);
  const fc = clamp((lon - lons[c]) / (lons[c1] - lons[c] || 1), 0, 1);
  const n = cells[0]?.u.length ?? 0;
  if (n === 0) return { u: 0, v: 0, mag: 0 };
  const hClamped = clamp(hour, 0, n - 1);
  const h0 = Math.floor(hClamped);
  const h1 = Math.min(n - 1, h0 + 1);
  const fh = hClamped - h0;
  const a = cells[r * cols + c];
  const b = cells[r * cols + c1];
  const d = cells[r1 * cols + c];
  const e = cells[r1 * cols + c1];
  const mixAt = (key: 'u' | 'v' | 'mag', h: number) =>
    (a[key][h] * (1 - fc) + b[key][h] * fc) * (1 - fr) + (d[key][h] * (1 - fc) + e[key][h] * fc) * fr;
  const mix = (key: 'u' | 'v' | 'mag') =>
    fh === 0 ? mixAt(key, h0) : mixAt(key, h0) * (1 - fh) + mixAt(key, h1) * fh;
  return { u: mix('u'), v: mix('v'), mag: mix('mag') };
}

function colorIndex(mag: number, thresholds: number[]): number {
  let i = 0;
  while (i < thresholds.length - 1 && mag >= thresholds[i + 1]) i++;
  return i;
}

/**
 * Animated wind / swell streamlines drawn on a canvas inside MapLibre's canvas container.
 * Uses fast affine projection per frame for silky 60fps across all of Morocco (Dakhla to Tangier & Saidia).
 */
export class FlowParticleLayer {
  private ctx: CanvasRenderingContext2D | null;
  private particles: Particle[] = [];
  private raf = 0;
  private lastTime = 0;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private observer: ResizeObserver | null = null;
  private grid: FlowGrid | null = null;
  private mode: FlowLayerMode = 'off';
  private active = false;
  private getters: Getters;
  private reducedMotion = false;

  constructor(
    private map: MapLibreMap,
    private canvas: HTMLCanvasElement,
    getters: Getters,
  ) {
    this.getters = getters;
    this.ctx = canvas.getContext('2d');
    this.reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe(this.map.getContainer());
    }
  }

  start(): void {
    this.kick();
  }

  /** Start the animation loop again after the layer was paused or newly enabled. */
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
    this.canvas.remove();
  }

  private resize(): void {
    const container = this.map.getContainer();
    const w = Math.round(container.clientWidth || window.innerWidth);
    const h = Math.round(container.clientHeight || window.innerHeight);
    if (!w || !h) return;
    this.width = w;
    this.height = h;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    if (this.ctx) this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private clear(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.restore();
    this.particles.length = 0;
  }

  private spawn(p: Particle, west: number, east: number, south: number, north: number): void {
    p.lon = west + Math.random() * (east - west);
    p.lat = south + Math.random() * (north - south);
    p.age = Math.random() * 0.5;
    p.life = 2.4 + Math.random() * 2.8;
  }

  private frame = (now: number): void => {
    this.raf = 0;
    const ctx = this.ctx;
    if (!ctx) return;
    let dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    if (!Number.isFinite(dt) || dt <= 0) dt = 0.016;
    dt = Math.min(dt, 0.05);

    const mode = this.getters.getMode();
    const grid = this.getters.getGrid();
    const hour = this.getters.getHour();

    // Sleep when there is nothing to draw. kick() wakes the loop again.
    if (mode === 'off' || mode === 'depth' || !grid || document.hidden) {
      if (this.active) {
        this.clear();
        this.active = false;
      }
      this.mode = 'off';
      this.grid = null;
      return;
    }
    this.raf = requestAnimationFrame(this.frame);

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

    // Smooth silky trail fade.
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = mode === 'wind' ? 'rgba(0,0,0,0.915)' : 'rgba(0,0,0,0.93)';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';

    const bounds = this.map.getBounds();
    const gLons = grid.lons;
    const gLats = grid.lats;
    const minLon = gLons[0];
    const maxLon = gLons[gLons.length - 1];
    const minLat = gLats[0];
    const maxLat = gLats[gLats.length - 1];
    const west = Math.max(bounds.getWest(), minLon);
    const east = Math.min(bounds.getEast(), maxLon);
    const south = Math.max(bounds.getSouth(), minLat);
    const north = Math.min(bounds.getNorth(), maxLat);

    const nw = this.map.project([west, north]);
    const se = this.map.project([east, south]);
    const fieldW = Math.abs(se.x - nw.x);
    const fieldH = Math.abs(se.y - nw.y);
    if (fieldW < 8 || fieldH < 8) return;

    // Fast affine screen mapping for all particles (avoids thousands of map.project() calls per frame).
    const spanLon = Math.max(1e-6, east - west);
    const spanLat = Math.max(1e-6, north - south);
    const xScale = (se.x - nw.x) / spanLon;
    const yScale = (nw.y - se.y) / spanLat; // negative when north is up
    const pxPerLon = Math.max(1, Math.abs(xScale));
    const pxPerLat = Math.max(1, Math.abs(yScale));

    // Adaptive particle density across all-Morocco zoom and close shore zoom.
    const rawTarget = Math.round(clamp((fieldW * fieldH) / 820, 180, 1500));
    const target = this.reducedMotion ? Math.round(rawTarget * 0.45) : rawTarget;
    const particles = this.particles;
    if (particles.length > target) particles.length = target;
    while (particles.length < target) {
      const p: Particle = { lon: 0, lat: 0, age: 0, life: 1 };
      this.spawn(p, west, east, south, north);
      p.age = Math.random() * p.life;
      particles.push(p);
    }

    const padLon = 24 / pxPerLon;
    const padLat = 24 / pxPerLat;
    const visW = bounds.getWest() - padLon;
    const visE = bounds.getEast() + padLon;
    const visS = bounds.getSouth() - padLat;
    const visN = bounds.getNorth() + padLat;

    const motionScale = this.reducedMotion ? 0.35 : 1;
    const factor = (mode === 'wind' ? WIND_PX_PER_UNIT : SWELL_PX_PER_UNIT) * motionScale;
    const colors = mode === 'wind' ? WIND_COLORS : SWELL_COLORS;
    const thresholds = mode === 'wind' ? WIND_THRESHOLDS : SWELL_THRESHOLDS;
    const paths = colors.map(() => new Path2D());

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const f = sampleFlow(grid, p.lat, p.lon, hour);
      const dxPx = f.u * factor * dt;
      const dyPx = f.v * factor * dt;
      const nextLon = p.lon + dxPx / pxPerLon;
      const nextLat = p.lat + dyPx / pxPerLat;

      const ax = nw.x + (p.lon - west) * xScale;
      const ay = nw.y - (north - p.lat) * yScale;
      const bx = nw.x + (nextLon - west) * xScale;
      const by = nw.y - (north - nextLat) * yScale;

      if (ax >= -24 && ax <= width + 24 && ay >= -24 && ay <= height + 24) {
        const path = paths[colorIndex(f.mag, thresholds)];
        path.moveTo(ax, ay);
        path.lineTo(bx, by);
      }

      p.lon = nextLon;
      p.lat = nextLat;
      p.age += dt;
      if (
        p.age > p.life ||
        nextLon < minLon ||
        nextLon > maxLon ||
        nextLat < minLat ||
        nextLat > maxLat ||
        nextLon < visW ||
        nextLon > visE ||
        nextLat < visS ||
        nextLat > visN
      ) {
        this.spawn(p, west, east, south, north);
      }
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.92;
    for (let i = 0; i < paths.length; i++) {
      // Slightly bolder stroke for stronger wind/swell bands for instant visual readability.
      ctx.lineWidth = (mode === 'wind' ? 1.35 : 1.55) + i * 0.14;
      ctx.strokeStyle = colors[i];
      ctx.stroke(paths[i]);
    }
    ctx.globalAlpha = 1;
  };
}
