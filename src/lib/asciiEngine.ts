/*
 * Animated ASCII Portrait engine.
 * Adapted from the MIT-licensed Animated ASCII Portrait project:
 * https://github.com/aiwithaarzoo/animated-ASCII-portrait
 * The pranjal-samaiya fork was also used as an intermediate reference:
 * https://github.com/pranjal-samaiya/animated-ASCII-portrait
 * Refactored into a TypeScript class for React; upstream attribution and MIT
 * license terms are retained in THIRD_PARTY_NOTICES.md.
 */
import {
  BG_RAMP,
  CHAR_ASPECT,
  CHAR_SIZE,
  Cell,
  EyeSetting,
  FONT,
  PaletteId,
  PortraitSettings,
  REVEAL_SECONDS,
  RAMP,
  SCRAMBLE,
  tint,
} from './asciiTypes';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const viewportHeight = () => window.visualViewport?.height ?? window.innerHeight;

const hash = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

const pointInPoly = (x: number, y: number, poly: [number, number][]) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

interface Mote {
  x: number;
  y: number;
  s: number;
  p: number;
}

export interface EngineOptions {
  settings: PortraitSettings;
  palette: PaletteId;
  reducedMotion: boolean;
  onFrame?: (t: number) => void;
}

export class AsciiEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private image: HTMLImageElement | null = null;
  private settings: PortraitSettings;
  private palette: PaletteId;
  private reduced: boolean;
  private onFrame?: (t: number) => void;

  private cells: Cell[] = [];
  private grid: (Cell | null)[][] = [];
  private eyes: { cells: Cell[]; cx: number; cy: number; rx: number; ry: number }[] = [];
  private cols = 0;
  private rows = 0;
  private cellW = 0;
  private cellH = 0;
  private offsetX = 0;
  private offsetY = 0;
  private stage = { x: 0, y: 0, w: 0, h: 0 };
  private bg = { cols: 0, rows: 0, w: 0, h: 0, skip: new Uint8Array(0) };
  private mouseRadius = 180;
  private grain: CanvasPattern | null = null;
  private startTime = 0;
  private paused = false;
  private raf = 0;
  private lastNow = 0;
  private heldTime = 0;
  private previousDrawTime = 0;
  private isPhone = false;

  private mouse = { x: 0, y: 0, sx: 0, sy: 0, active: false, presence: 0 };
  private gaze = { x: 0, y: 0 };
  private ripples: { x: number; y: number; t: number; strength: number }[] = [];
  private lastTrail = { x: 0, y: 0, t: -10 }; 
  private dust: Mote[] = [];
  private bloom = document.createElement('canvas');
  private bctx = this.bloom.getContext('2d')!;

  /** calibration click target while setting up: 'eyeL' | 'eyeR' | 'chin' | null */
  calib: { step: number; pts: [number, number][]; done: boolean } | null = null;
  private debug = false;

  constructor(canvas: HTMLCanvasElement, opts: EngineOptions) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.settings = opts.settings;
    this.palette = opts.palette;
    this.reduced = opts.reducedMotion;
    this.onFrame = opts.onFrame;
  }

  setPalette(p: PaletteId) {
    this.palette = p;
    if (this.image) this.applyTheme();
  }

  setDebug(d: boolean) {
    this.debug = d;
  }

  isDebug() {
    return this.debug;
  }

  replay() {
    this.startTime = performance.now();
    this.heldTime = 0;
    this.previousDrawTime = 0;
    this.ripples = [];
    this.gaze = { x: 0, y: 0 };
    this.lastNow = 0;
  }

  pause() {
    this.paused = true;
  }

  resume() {
    this.paused = false;
    this.lastNow = 0;
  }

  isPaused() {
    return this.paused;
  }

  start(image: HTMLImageElement, settings?: PortraitSettings) {
    this.image = image;
    if (settings) this.settings = settings;
    this.startTime = performance.now();
    this.heldTime = 0;
    this.previousDrawTime = 0;
    this.build();
    if (!this.raf) {
      this.lastNow = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    }
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /** Build the character grid from the current image. */
  build() {
    const image = this.image;
    if (!image) return;
    const W = window.innerWidth;
    const H = viewportHeight();
    const isPhone = W < 640;
    this.isPhone = isPhone;
    const dpr = Math.min(window.devicePixelRatio || 1, isPhone ? 1.5 : 2);
    this.canvas.width = W * dpr;
    this.canvas.height = H * dpr;
    this.canvas.style.width = `${W}px`;
    this.canvas.style.height = `${H}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.stage = { x: 0, y: 0, w: W, h: H };

    const imgAspect = image.width / image.height;

    // Keep a clear caption column beside the portrait on desktop.
    // On phones, use a slightly smaller portrait to leave room for the heading.
    const desktopSideCaption = W >= 900 && W > H;
    const portraitAreaW = desktopSideCaption ? W * 0.76 : W;
    const portraitH = desktopSideCaption
      ? Math.min(H * 0.9, (portraitAreaW * 0.94) / imgAspect)
      : W > H
        ? Math.min(H * 0.88, (W * 0.9) / imgAspect)
        : Math.min(H * (isPhone ? 0.86 : 0.82), (W * (isPhone ? 0.94 : 0.92)) / imgAspect);

    // Phones get a finer grid so eyes, brows and lips remain recognizable.
    const characterSize = isPhone ? 9.75 : W < 900 ? 10.25 : CHAR_SIZE;
    this.rows = clamp(Math.round(portraitH / characterSize), isPhone ? 50 : 40, 130);
    this.cols = Math.round((this.rows * imgAspect) / CHAR_ASPECT);
    this.cellH = portraitH / this.rows;
    this.cellW = this.cellH * CHAR_ASPECT;
    this.offsetX = desktopSideCaption
      ? (portraitAreaW - this.cols * this.cellW) / 2
      : this.stage.x + (this.stage.w - this.cols * this.cellW) / 2;
    this.offsetY = Math.max(0, (H - portraitH) / 2);
    this.mouseRadius = Math.max(100, this.stage.h * 0.16);
    const dustCount = isPhone ? 34 : W < 900 ? 55 : 90;
    if (this.dust.length !== dustCount) {
      this.dust = Array.from({ length: dustCount }, () => ({
        x: Math.random(),
        y: Math.random(),
        s: 0.2 + Math.random() * 0.8,
        p: Math.random() * 6.28,
      }));
    }

    // Shrink the photo to one pixel per character and read the pixels.
    const off = document.createElement('canvas');
    off.width = this.cols;
    off.height = this.rows;
    const octx = off.getContext('2d', { willReadFrequently: true })!;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(image, 0, 0, this.cols, this.rows);
    const px = octx.getImageData(0, 0, this.cols, this.rows).data;

    const { cols, rows } = this;
    const lumAt = (c: number, r: number) => {
      const j = (clamp(r, 0, rows - 1) * cols + clamp(c, 0, cols - 1)) * 4;
      return (0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2]) / 255;
    };
    const localMean = (c: number, r: number) => {
      let sum = 0;
      let n = 0;
      for (let y = r - 2; y <= r + 2; y++)
        for (let x = c - 4; x <= c + 4; x++) {
          sum += lumAt(x, y);
          n++;
        }
      return sum / n;
    };

    // Background = transparent pixels, plus near-white pixels connected to the
    // photo's border (flood fill), so plain white backdrops disappear too.
    const isBackdrop = (c: number, r: number) => {
      const j = (r * cols + c) * 4;
      if (px[j + 3] < 200) return true;
      const sat = Math.max(px[j], px[j + 1], px[j + 2]) - Math.min(px[j], px[j + 1], px[j + 2]);
      return lumAt(c, r) > 0.8 && sat < 30;
    };
    const bgMask = new Uint8Array(cols * rows);
    const stack: number[] = [];
    for (let c = 0; c < cols; c++) stack.push(c, 0, c, rows - 1);
    for (let r = 0; r < rows; r++) stack.push(0, r, cols - 1, r);
    while (stack.length) {
      const r = stack.pop()!;
      const c = stack.pop()!;
      if (c < 0 || r < 0 || c >= cols || r >= rows || bgMask[r * cols + c] || !isBackdrop(c, r)) continue;
      bgMask[r * cols + c] = 1;
      stack.push(c + 1, r, c - 1, r, c, r + 1, c, r - 1);
    }
    const bgAt = (c: number, r: number) => (c < 0 || r < 0 || c >= cols || r >= rows ? r < rows : bgMask[r * cols + c] === 1);

    const hand = this.settings.hand && this.settings.hand.length > 2 ? (this.settings.hand as unknown as [number, number][]) : null;
    const fingers = (this.settings.fingers || []).map((line) => line.map(([x, y]) => [x * cols, y * rows] as [number, number])) as [number, number][][];
    // Distance from cell (c, r) to a finger line, plus position along it (0..1).
    const distToLine = (c: number, r: number, pts: [number, number][]) => {
      let best = 1e9;
      let bestU = 0;
      let total = 0;
      let run = 0;
      for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1];
        const [bx, by] = pts[i];
        const dx = bx - ax;
        const dy = by - ay;
        const len2 = dx * dx + dy * dy;
        const len = Math.sqrt(len2);
        const k = clamp(((c - ax) * dx + (r - ay) * dy) / len2, 0, 1);
        const d = Math.hypot((ax + dx * k - c) * CHAR_ASPECT, ay + dy * k - r);
        if (d < best) {
          best = d;
          bestU = (run + k * len) / (total || 1);
        }
        run += len;
      }
      return [best, bestU] as const;
    };

    const face = this.settings.face || { x: 0.5, y: 0.35, w: 0.22, h: 0.28 };
    const fcx = face.x * cols;
    const fcy = face.y * rows;
    const cells: Cell[] = [];
    const grid = Array.from({ length: rows }, () => new Array<Cell | null>(cols).fill(null));

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = (r * cols + c) * 4;
        if (bgAt(c, r) || bgAt(c - 1, r) || bgAt(c + 1, r) || bgAt(c, r - 1) || bgAt(c, r + 1)) continue;
        const R = px[i];
        const G = px[i + 1];
        const B = px[i + 2];
        const base = lumAt(c, r);
        const detail = base - localMean(c, r);
        const inHand = hand && pointInPoly(c / cols, r / rows, hand as [number, number][]);
        const lum = clamp(base + detail * (isPhone ? 2.2 : 1.6), 0, 1);

        const cell: Cell = { c, r, R, G, B, lum, hair: 0, body: r / rows, delay: 0, seed: 0, fade: 1, ink: 0, ch: ' ', color: '#fff' };
        const fd = Math.hypot((c - fcx) / (face.w * cols), (r - fcy) / (face.h * rows));
        const onBody = (this.settings.body || []).some((poly) => pointInPoly(c / cols, r / rows, poly));
        cell.hand = !!inHand;
        cell.hair = fd > 1 && lum < 0.33 && !onBody ? clamp((fd - 1) * 1.4, 0, 1) * smooth(fcy - face.h * rows, rows * 0.7, r) : 0;
        cell.delay = 0.4 + clamp(fd / 3.2, 0, 1) * (REVEAL_SECONDS - 1.2) + hash(c, r) * 0.6;
        cell.seed = hash(r, c, 7);
        if (inHand && fingers.length) {
          let d1 = 1e9;
          let d2 = 1e9;
          let best = -1;
          let along = 0;
          fingers.forEach((line, fi) => {
            const [d, u] = distToLine(c, r, line);
            if (d < d1) {
              d2 = d1;
              d1 = d;
              best = fi;
              along = u;
            } else if (d < d2) d2 = d;
          });
          if (d1 < 2.2) {
            cell.finger = best;
            cell.along = along;
            cell.crease = d2 - d1 < 0.6;
            cell.core = d1 < 0.7;
          }
        }
        if (cell.hair) {
          // Split hair into thin strands that follow the hair's gentle curve.
          const strand = Math.floor((c + Math.sin(r * 0.08) * 2.5) / 1.5);
          cell.sPhase = hash(strand, 1) * 6.283;
          cell.sSpeed = 0.6 + hash(strand, 2) * 0.8;
          cell.strand = strand;
          cell.windSide = smooth(face.x - 0.05, face.x + 0.3, c / cols);
        }
        cells.push(cell);
        grid[r][c] = cell;
      }
    }
    this.cells = cells;
    this.grid = grid;

    // Backdrop grid: bigger, faint characters. Skip spots hidden behind the portrait.
    this.bg.h = this.cellH * 2;
    this.bg.w = this.bg.h * CHAR_ASPECT;
    this.bg.cols = Math.ceil(this.stage.w / this.bg.w);
    this.bg.rows = Math.ceil(this.stage.h / this.bg.h);
    this.bg.skip = new Uint8Array(this.bg.cols * this.bg.rows);
    for (let r = 0; r < this.bg.rows; r++)
      for (let c = 0; c < this.bg.cols; c++) {
        const gc = Math.floor((this.stage.x + (c + 0.5) * this.bg.w - this.offsetX) / this.cellW);
        const gr = Math.floor((this.stage.y + (r + 0.5) * this.bg.h - this.offsetY) / this.cellH);
        if (grid[gr] && grid[gr][gc]) this.bg.skip[r * this.bg.cols + c] = 1;
      }

    // Stretch the tones so the darkest 3% and brightest 3% use the full ramp.
    const sorted = cells.map((k) => k.lum).sort((a, b) => a - b);
    const lo = sorted[Math.floor(sorted.length * 0.03)] || 0;
    const hi = sorted[Math.floor(sorted.length * 0.97)] || 1;
    for (const k of cells) if (!k.hand) k.lum = clamp((k.lum - lo) / (hi - lo || 1), 0, 1);

    // Feather: distance from the background/photo edge, for a dissolving outline.
    const FEATHER = Math.round(60 / this.cellH);
    const dist = new Float32Array(cols * rows).fill(FEATHER);
    const queue: number[] = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (bgMask[i]) {
          dist[i] = 0;
          queue.push(i);
        } else {
          const edge = Math.min(c + 1, cols - c, r + 1, rows - r);
          if (edge < FEATHER) {
            dist[i] = edge;
            queue.push(i);
          }
        }
      }
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q];
      const c = i % cols;
      const r = (i / cols) | 0;
      const d = dist[i] + 1;
      if (d >= FEATHER) continue;
      for (const j of [c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1, r > 0 ? i - cols : -1, r < rows - 1 ? i + cols : -1]) {
        if (j >= 0 && dist[j] > d) {
          dist[j] = d;
          queue.push(j);
        }
      }
    }
    for (const k of cells) {
      const f = smooth(0, FEATHER, dist[k.r * cols + k.c]);
      k.fade = f;
      if (k.hair) {
        const loose = f < 0.9;
        const active = hash(k.strand!, 4) > 0.75 || (loose && hash(k.strand!, 5) > 0.4);
        k.sAmp = active ? (0.6 + hash(k.strand!, 3) * 0.9) * (0.3 + 0.7 * k.windSide!) : 0.08;
      }
    }

    this.addFlyaways();
    this.applyTheme();
    this.buildEyes();
  }

  /** Flyaway hairs: thin strands that reach out over the photo's background. */
  private addFlyaways() {
    const image = this.image;
    if (!image) return;
    const { cols, rows } = this;
    const SUB = 4;
    const w = cols * SUB;
    const h = rows * SUB;
    const hi = document.createElement('canvas');
    hi.width = w;
    hi.height = h;
    const hctx = hi.getContext('2d', { willReadFrequently: true })!;
    hctx.drawImage(image, 0, 0, w, h);
    const d = hctx.getImageData(0, 0, w, h).data;
    const dark = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const j = i * 4;
      if (d[j + 3] < 128) continue;
      if ((0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]) / 255 < 0.8) dark[i] = 1;
    }
    const face = this.settings.face || { x: 0.5 };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (this.grid[r][c]) continue;
        let touching = false;
        for (let y = r - 1; y <= r + 1 && !touching; y++)
          for (let x = c - 1; x <= c + 1; x++) if (this.grid[y]?.[x]) {
            touching = true;
            break;
          }
        if (touching) continue;
        let n = 0;
        let R = 0;
        let G = 0;
        let B = 0;
        for (let y = r * SUB; y < (r + 1) * SUB; y++)
          for (let x = c * SUB; x < (c + 1) * SUB; x++) {
            const i = y * w + x;
            if (dark[i]) {
              n++;
              R += d[i * 4];
              G += d[i * 4 + 1];
              B += d[i * 4 + 2];
            }
          }
        const cover = n / (SUB * SUB);
        if (cover < 0.06 || cover > 0.55) continue;
        let m = 0;
        let sx = 0;
        let sy = 0;
        let sxx = 0;
        let syy = 0;
        let sxy = 0;
        for (let y = (r - 1) * SUB; y < (r + 2) * SUB; y++)
          for (let x = (c - 1) * SUB; x < (c + 2) * SUB; x++) {
            if (x < 0 || y < 0 || x >= w || y >= h || !dark[y * w + x]) continue;
            const X = x * CHAR_ASPECT;
            const Y = y;
            m++;
            sx += X;
            sy += Y;
            sxx += X * X;
            syy += Y * Y;
            sxy += X * Y;
          }
        const mx = sx / m;
        const my = sy / m;
        const cxx = sxx / m - mx * mx;
        const cyy = syy / m - my * my;
        const cxy = sxy / m - mx * my;
        const angle = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
        const spread = Math.sqrt((cxx - cyy) ** 2 + 4 * cxy * cxy) / (cxx + cyy + 1e-6);
        let ch = '~';
        if (spread > 0.35) {
          const a = ((angle % Math.PI) + Math.PI) % Math.PI;
          ch = a < Math.PI / 8 || a > (7 * Math.PI) / 8 ? '-' : a < (3 * Math.PI) / 8 ? '\\' : a < (5 * Math.PI) / 8 ? '|' : '/';
        }
        const strand = Math.floor((c + Math.sin(r * 0.08) * 2.5) / 1.5);
        this.cells.push({
          c,
          r,
          R: R / n,
          G: G / n,
          B: B / n,
          lum: 0.3,
          hair: 1,
          body: r / rows,
          wisp: ch,
          fade: clamp(cover * 2.2, 0.25, 0.85),
          sPhase: hash(strand, 1) * 6.283,
          sSpeed: 0.6 + hash(strand, 2) * 0.8,
          sAmp: (0.7 + hash(strand, 3) * 0.8) * (0.4 + 0.6 * smooth(face.x - 0.05, face.x + 0.3, c / cols)),
          delay: 0.4 + (REVEAL_SECONDS - 1.2) + hash(c, r) * 0.6,
          seed: hash(r, c, 7),
          ink: 0,
          ch: ' ',
          color: '#fff',
          strand,
          windSide: 1,
        });
      }
    }
  }

  /** Character + colour for every cell depend on the palette. */
  private applyTheme() {
    const palette = this.palette;
    for (const cell of this.cells) {
      const { lum, R, G, B } = cell;
      const n = clamp((lum - 0.04) / 0.92, 0, 1);
      const ink = (0.2 + 0.8 * Math.pow(n, 0.85)) * (0.45 + 0.55 * cell.fade);
      cell.ink = ink;
      cell.ch = cell.wisp || RAMP[clamp(Math.round(ink * (RAMP.length - 1)), 0, RAMP.length - 1)];
      cell.color = tint(R, G, B, palette, ink);
    }
    // Film grain texture, made once.
    let grainCanvas = document.createElement('canvas');
    grainCanvas.width = grainCanvas.height = 160;
    const g = grainCanvas.getContext('2d')!;
    const img = g.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    this.grain = this.ctx.createPattern(grainCanvas, 'repeat');
    grainCanvas = null as unknown as HTMLCanvasElement;
  }

  /** Collect the cells inside each eye so we can blink and move the pupils. */
  private buildEyes() {
    const { cols, rows } = this;
    this.eyes = (this.settings.eyes || []).map((e: EyeSetting) => {
      const cx = e.x * cols;
      const cy = e.y * rows;
      const rx = (e.w * cols) / 2;
      const ry = Math.max((e.h * rows) / 2, 1.5);
      const list: Cell[] = [];
      for (let r = Math.floor(cy - ry); r <= Math.ceil(cy + ry); r++) {
        for (let c = Math.floor(cx - rx); c <= Math.ceil(cx + rx); c++) {
          const cell = this.grid[r] && this.grid[r][c];
          if (!cell) continue;
          const u = (c - cx) / rx;
          const v = (r - cy) / ry;
          if (u * u + v * v <= 1) {
            cell.eye = { u, v, lid: cell };
            list.push(cell);
          }
        }
      }
      const lid = this.grid[Math.round(cy - ry - 1.5)]?.[Math.round(cx)] || list[0];
      for (const cell of list) cell.eye!.lid = lid;
      return { cells: list, cx, cy, rx, ry };
    });
  }

  /** 0 = open, 1 = closed. Blinks every few seconds, sometimes twice. */
  private blinkAmount(t: number) {
    // A slightly irregular blink rhythm feels more human than a fixed metronome.
    const period = 4.15;
    const n = Math.floor(t / period);
    const phase = hash(n, 3) * 1.05;
    const local = t - n * period - phase;
    const duration = 0.16 + hash(n, 11) * 0.075;
    const blink = (x: number) =>
      x > 0 && x < duration ? Math.pow(Math.sin((x / duration) * Math.PI), 0.82) : 0;
    const doubleBlink = hash(n, 9) > 0.76 ? blink(local - (0.25 + hash(n, 12) * 0.08)) * 0.82 : 0;
    return Math.max(blink(local), doubleBlink);
  }

  private frame = (now: number) => {
    if (this.paused) {
      this.lastNow = now;
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    if (!this.lastNow) this.lastNow = now;
    this.heldTime += Math.min(now - this.lastNow, 50);
    this.lastNow = now;
    this.draw(now, this.heldTime / 1000);
    this.raf = requestAnimationFrame(this.frame);
  };

  private draw(now: number, t: number) {
    const ctx = this.ctx;
    const deltaSeconds = this.previousDrawTime ? Math.min((now - this.previousDrawTime) / 1000, 0.05) : 1 / 60;
    this.previousDrawTime = now;
    const gazeEase = 1 - Math.exp(-deltaSeconds * 10);
    const W = window.innerWidth;
    const H = viewportHeight();
    const motion = this.calib && !this.calib.done ? 0 : this.reduced ? 0.2 : 1;
    const S = this.stage;
    this.onFrame?.(t);

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(S.x, S.y, S.w, S.h);
    ctx.clip();
    ctx.fillStyle = '#050505';
    ctx.fillRect(S.x, S.y, S.w, S.h);
    if (!this.cells.length) {
      ctx.restore();
      return;
    }

    this.mouse.sx += (this.mouse.x - this.mouse.sx) * 0.24;
    this.mouse.sy += (this.mouse.y - this.mouse.sy) * 0.24;
    this.mouse.presence += ((this.mouse.active ? 1 : 0) - this.mouse.presence) * 0.14;

    this.drawBackdrop(t, motion);

    // Camera: starts close on the eyes and pulls back during the reveal,
    // then keeps a slow drift and gentle push-in.
    const face = this.settings.face || { x: 0.5, y: 0.35 };
    const eyeY = this.eyes.length ? this.eyes[0].cy / this.rows : face.y;
    const intro = easeOut(t / (REVEAL_SECONDS + 1.6));
    const fx = this.offsetX + face.x * this.cols * this.cellW;
    const fy = this.offsetY + (eyeY + (face.y - eyeY) * intro) * this.rows * this.cellH;
    // Keep a modest face-centered crop on phones after the reveal settles.
    const mobileFaceZoom = this.isPhone ? 1.16 : 1;
    const zoom =
      mobileFaceZoom *
      (1 + (1 - intro) * 0.9 * motion) *
      (1 + motion * 0.05 * smooth(REVEAL_SECONDS, REVEAL_SECONDS + 5, t) * (0.5 - 0.5 * Math.cos(t * 0.14)));
    const driftX = Math.sin(t * 0.21) * 8 * motion;
    const driftY = Math.cos(t * 0.17) * 5 * motion;
    // Layered low-amplitude rhythms avoid a mechanical, perfectly even breath.
    const breathe = (Math.sin(t * 1.18) * 0.78 + Math.sin(t * 0.59 + 0.7) * 0.22) * motion;
    ctx.save();
    ctx.translate(fx + driftX, fy + driftY);
    ctx.scale(zoom, zoom);
    ctx.translate(-fx, -fy);

    const toWorld = (sx: number, sy: number): [number, number] => [
      (sx - fx - driftX) / zoom + fx,
      (sy - fy - driftY) / zoom + fy,
    ];
    const [mx, my] = toWorld(this.mouse.sx, this.mouse.sy);
    const R = this.mouseRadius / zoom;
    const pres = this.mouse.presence;

    // Eyes follow the cursor (or wander when idle).
    const eyeMidX = this.offsetX + (this.eyes.length ? this.eyes.reduce((s, e) => s + e.cx, 0) / this.eyes.length : 0) * this.cellW;
    const eyeMidY = this.offsetY + (this.eyes.length ? this.eyes[0].cy : 0) * this.cellH;
    // Tiny idle saccades keep the eyes from appearing frozen when nobody is
    // interacting; pointer tracking takes over smoothly when the cursor moves.
    const wanderX = Math.sin(t * 0.37) * 0.22 + Math.sin(t * 0.91 + 1.4) * 0.07;
    const wanderY = Math.sin(t * 0.29 + 0.8) * 0.12;
    const pointerX = clamp((mx - eyeMidX) / 260, -0.78, 0.78);
    const pointerY = clamp((my - eyeMidY) / 260, -0.58, 0.58);
    const targetX = wanderX + (pointerX - wanderX) * pres;
    const targetY = wanderY + (pointerY - wanderY) * pres;
    this.gaze.x += (targetX - this.gaze.x) * gazeEase;
    this.gaze.y += (targetY - this.gaze.y) * gazeEase;
    const blink = this.blinkAmount(t);
    const wind = this.settings.wind || { x: 1, y: 0 };
    const chestX = this.offsetX + this.cols * this.cellW * 0.5;

    for (let i = this.ripples.length - 1; i >= 0; i--) if (t - this.ripples[i].t > 2.5) this.ripples.splice(i, 1);
    const rippleWorld = this.ripples.map((rp) => {
      const [x, y] = toWorld(rp.x, rp.y);
      return { x, y, age: t - rp.t, strength: rp.strength };
    });

    ctx.font = `bold ${this.cellH * 1.1}px ${FONT}`;
    ctx.textBaseline = 'top';
    let lastStyle = '';
    const glowing: (string | number)[] = [];

    for (const cell of this.cells) {
      const p = (t - cell.delay) / 0.7;
      if (p <= 0) continue;
      let ch = cell.ch;
      let color = cell.color;
      let alpha = cell.fade;
      if (p < 1) {
        alpha *= p;
        ch = SCRAMBLE[(Math.floor(t * 30 + cell.seed * 100)) % SCRAMBLE.length];
      }

      let x = this.offsetX + cell.c * this.cellW;
      let y = this.offsetY + cell.r * this.cellH;
      let glow = 0;

      // Shoulders rise and fall a little with each breath.
      const lower = smooth(0.45, 1, cell.body);
      y -= breathe * 3.2 * lower;
      x += (x - chestX) * 0.006 * breathe * lower + Math.sin(t * 0.55) * 1.6 * lower * motion;

      // Hair sways like it is caught in a soft breeze.
      if (cell.hair) {
        const wgt = cell.hair * motion * (cell.sAmp ?? 0);
        const sp = cell.sSpeed ?? 1;
        const ph = cell.sPhase ?? 0;
        const strand = cell.strand ?? 0;
        const rowPhase = cell.r * 0.075;
        const gust = Math.pow(0.5 + 0.5 * Math.sin(t * sp + ph - rowPhase), 2);
        const travellingWave = Math.sin(t * sp * 1.65 - rowPhase * 2.2 + strand * 0.17);
        const fineFlutter = Math.sin(t * sp * 4.2 + cell.r * 0.31 + ph * 2) * 0.12;
        const tipWeight = smooth(0.05, 0.95, cell.hair);
        const sway = gust * 1.9 + travellingWave * 0.48 + fineFlutter;
        x += (wind.x * sway + fineFlutter) * wgt * tipWeight * this.cellW;
        y += (wind.y * gust * 1.8 + travellingWave * 0.16) * wgt * tipWeight * this.cellH * 0.55;
      }

      if (cell.finger !== undefined && p >= 1) {
        if (cell.crease) {
          ch = ':';
          alpha *= 0.5;
        } else {
          if (cell.core) ch = '@';
          const wave = (t * 0.7 - cell.finger * 0.18) % 2.5;
          const glint = 1 - Math.abs(wave * 1.6 - (cell.along ?? 0)) * 4;
          glow = Math.max(glow, cell.core ? 0.25 : 0.1, glint > 0 ? glint * 0.9 : 0);
        }
      }

      // Eyes: move pupils toward the gaze, close the lids when blinking.
      if (cell.eye && p >= 1) {
        const src = this.grid[cell.r - Math.round(this.gaze.y)]?.[cell.c - Math.round(this.gaze.x * 2)];
        if (src && src.eye && Math.abs(cell.eye.u) < 0.85) {
          ch = src.ch;
          color = src.color;
        }
        const lidLine = -1 + 2.2 * blink;
        if (cell.eye.v < lidLine - 0.35) {
          ch = cell.eye.lid.ch;
          color = cell.eye.lid.color;
        } else if (cell.eye.v < lidLine + 0.35 && blink > 0.05) {
          ch = '-';
          color = '#2a2a2a';
        }
      }

      // Cursor: soft water-like ripples that keep rolling outward from the pointer.
      if (pres > 0.01) {
        const dx = x - mx;
        const dy = y - my;
        const d2 = dx * dx + dy * dy;
        if (d2 < R * R) {
          const d = Math.sqrt(d2) || 1;
          const f = Math.pow(1 - d2 / (R * R), 2) * pres;
          const wave = Math.sin(d * 0.09 - t * 6);
          const push = wave * f * 4.5 * motion;
          x += (dx / d) * push;
          y += (dy / d) * push;
          glow = Math.max(0, wave) * f * 0.6;
        }
      }

      // Click ripples: an expanding ring that lifts and lights the characters.
      for (const rp of rippleWorld) {
        const radius = rp.age * 420;
        const rdx = x - rp.x;
        const rdy = y - rp.y;
        const rd = Math.hypot(rdx, rdy);
        const band = 1 - Math.abs(rd - radius) / 50;
        if (band > 0) {
          const k = band * band * (1 - rp.age / 2.5);
          const force = k * rp.strength;
          x += (rdx / (rd || 1)) * force * 8;
          y += (rdy / (rd || 1)) * force * 8;
          glow = Math.max(glow, force * 0.85);
        }
      }

      // Shimmer: a few random characters twinkle each moment.
      if (p >= 1 && hash(cell.c, cell.r, Math.floor(t * 4)) > 0.996) glow = Math.max(glow, 0.6);

      if (ch === ' ') continue;
      if (color + alpha !== lastStyle) {
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha;
        lastStyle = color + alpha;
      }
      ctx.fillText(ch, x, y);
      if (glow > 0.03) glowing.push(ch, x, y, glow * cell.fade);
    }

    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < glowing.length; i += 4) {
      ctx.globalAlpha = Math.min(1, (glowing[i + 3] as number) * 0.8);
      ctx.fillText(glowing[i] as string, glowing[i + 1] as number, glowing[i + 2] as number);
    }
    ctx.globalAlpha = 1;

    // Draw the cursor light above the ASCII glyphs so it remains visible on
    // the portrait itself, not just in the empty background behind it.
    if (pres > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const spotlightRadius = R * 0.92;
      const spotlight = ctx.createRadialGradient(mx, my, 0, mx, my, spotlightRadius);
      spotlight.addColorStop(0, `rgba(255, 239, 204, ${0.19 * pres})`);
      spotlight.addColorStop(0.42, `rgba(155, 213, 225, ${0.075 * pres})`);
      spotlight.addColorStop(1, 'rgba(155, 213, 225, 0)');
      ctx.fillStyle = spotlight;
      ctx.fillRect(mx - spotlightRadius, my - spotlightRadius, spotlightRadius * 2, spotlightRadius * 2);
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = `rgba(221, 193, 133, ${0.2 * pres})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(mx, my, 11 + Math.sin(t * 3.2) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // A restrained champagne light sweep travels across the portrait as the
    // characters resolve. It adds a clear cinematic reveal without obscuring
    // the ASCII detail or changing the underlying character animation.
    const revealSweepProgress = smooth(0.55, REVEAL_SECONDS + 0.85, t);
    if (revealSweepProgress > 0 && revealSweepProgress < 1) {
      const portraitW = this.cols * this.cellW;
      const portraitH = this.rows * this.cellH;
      const sweepX = this.offsetX - portraitW * 0.22 + revealSweepProgress * portraitW * 1.44;
      const bandW = Math.max(42, portraitW * 0.13);
      ctx.save();
      ctx.beginPath();
      ctx.rect(this.offsetX, this.offsetY, portraitW, portraitH);
      ctx.clip();
      ctx.globalCompositeOperation = 'screen';
      const sweep = ctx.createLinearGradient(
        sweepX - bandW,
        this.offsetY,
        sweepX + bandW,
        this.offsetY + portraitH * 0.12,
      );
      sweep.addColorStop(0, 'rgba(221,193,133,0)');
      sweep.addColorStop(0.42, 'rgba(221,193,133,0.018)');
      sweep.addColorStop(0.5, 'rgba(255,238,199,0.13)');
      sweep.addColorStop(0.58, 'rgba(221,193,133,0.025)');
      sweep.addColorStop(1, 'rgba(221,193,133,0)');
      ctx.fillStyle = sweep;
      ctx.fillRect(this.offsetX, this.offsetY, portraitW, portraitH);
      ctx.restore();
    }

    if (this.debug) {
      ctx.globalAlpha = 0.4;
      ctx.drawImage(this.image!, this.offsetX, this.offsetY, this.cols * this.cellW, this.rows * this.cellH);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'lime';
      ctx.lineWidth = 1;
      const f = this.settings.face || { x: 0, y: 0, w: 0, h: 0 };
      ctx.beginPath();
      ctx.ellipse(this.offsetX + f.x * this.cols * this.cellW, this.offsetY + f.y * this.rows * this.cellH, f.w * this.cols * this.cellW, f.h * this.rows * this.cellH, 0, 0, 6.29);
      for (const e of this.eyes) {
        ctx.moveTo(this.offsetX + (e.cx + e.rx) * this.cellW, this.offsetY + e.cy * this.cellH);
        ctx.ellipse(this.offsetX + e.cx * this.cellW, this.offsetY + e.cy * this.cellH, e.rx * this.cellW, e.ry * this.cellH, 0, 0, 6.29);
      }
      for (const poly of this.settings.body || []) {
        poly.forEach(([hx, hy], i) => ctx[i ? 'lineTo' : 'moveTo'](this.offsetX + hx * this.cols * this.cellW, this.offsetY + hy * this.rows * this.cellH));
        ctx.closePath();
      }
      ctx.stroke();
    }
    ctx.restore();

    this.drawBloom(W, H);
    this.drawLens(t);
    ctx.restore();
  }

  private drawBackdrop(t: number, motion: number) {
    const ctx = this.ctx;
    const S = this.stage;
    ctx.font = `${this.bg.h * 0.95}px ${FONT}`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgb(200,200,200)';
    const tm = t * motion;
    const fade = smooth(0, 1.5, t);
    for (let r = 0; r < this.bg.rows; r++) {
      for (let c = 0; c < this.bg.cols; c++) {
        if (this.bg.skip[r * this.bg.cols + c]) continue;
        const n = Math.sin(c * 0.09 + tm * 0.35) + Math.sin(r * 0.15 - tm * 0.25 + c * 0.03) + Math.sin((c + r) * 0.05 + tm * 0.2);
        const v = (n + 3) / 6;
        const u = c / this.bg.cols;
        const w = r / this.bg.rows;
        const beam = Math.exp(-Math.pow((u - 0.15 - w * 0.55) * 4.2, 2)) * (1 - w * 0.5);
        const level = v * (0.35 + beam * 0.9);
        if (level < 0.26) continue;
        ctx.globalAlpha = fade * clamp((level - 0.26) * 0.9, 0, 0.45);
        ctx.fillText(BG_RAMP[clamp(Math.floor(level * BG_RAMP.length), 1, BG_RAMP.length - 1)], S.x + c * this.bg.w, S.y + r * this.bg.h);
      }
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (const d of this.dust) {
      const x = S.x + ((d.x + t * 0.004 * d.s) % 1) * S.w;
      const y = S.y + (((d.y - t * 0.006 * d.s) % 1) + 1) % 1 * S.h + Math.sin(t * 0.5 + d.p) * 8;
      ctx.fillRect(x, y, d.s * 1.8, d.s * 1.8);
    }
  }

  private drawBloom(W: number, H: number) {
    const ctx = this.ctx;
    const bw = Math.ceil(W / 3);
    const bh = Math.ceil(H / 3);
    if (this.bloom.width !== bw || this.bloom.height !== bh) {
      this.bloom.width = bw;
      this.bloom.height = bh;
    }
    this.bctx.drawImage(this.canvas, 0, 0, this.bloom.width, this.bloom.height);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = this.isPhone ? 0.42 : 0.6;
    ctx.filter = this.isPhone ? 'blur(3px)' : 'blur(5px)';
    ctx.drawImage(this.bloom, 0, 0, W, H);
    ctx.restore();
  }

  private drawLens(t: number) {
    const ctx = this.ctx;
    const S = this.stage;
    const cx = S.x + S.w / 2;
    const cy = S.y + S.h / 2;
    const vig = ctx.createRadialGradient(cx, cy, S.h * 0.45, cx, cy, S.w * 0.66);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = vig;
    ctx.fillRect(S.x, S.y, S.w, S.h);

    if (this.grain) {
      ctx.save();
      ctx.globalAlpha = this.isPhone ? 0.035 : 0.05;
      ctx.globalCompositeOperation = 'overlay';
      ctx.translate(Math.random() * 160, Math.random() * 160);
      ctx.fillStyle = this.grain;
      ctx.fillRect(S.x - 160, S.y - 160, S.w + 160, S.h + 160);
      ctx.restore();
    }

    const fadeIn = 1 - smooth(0, 1.2, t);
    if (fadeIn > 0) {
      ctx.fillStyle = `rgba(0,0,0,${fadeIn})`;
      ctx.fillRect(S.x, S.y, S.w, S.h);
    }
  }

  // ---------- interaction ----------
  setMouse(x: number, y: number) {
    const now = this.heldTime / 1000;
    if (!this.mouse.active) {
      // Re-entering the scene starts at the real pointer location instead of
      // easing from a stale position left behind by the previous visit.
      this.mouse.sx = x;
      this.mouse.sy = y;
      this.lastTrail = { x, y, t: now };
    } else {
      const travelled = Math.hypot(x - this.lastTrail.x, y - this.lastTrail.y);
      // Leave a restrained sequence of expanding rings as the pointer moves.
      if (travelled > 18 && now - this.lastTrail.t > 0.07) {
        this.ripples.push({ x, y, t: now, strength: 0.34 });
        if (this.ripples.length > 9) this.ripples.shift();
        this.lastTrail = { x, y, t: now };
      }
    }
    this.mouse.x = x;
    this.mouse.y = y;
    this.mouse.active = true;
  }

  mouseLeft() {
    this.mouse.active = false;
  }

  click(x: number, y: number) {
    this.setMouse(x, y);
    this.ripples.push({ x, y, t: this.heldTime / 1000, strength: 1 });
    if (this.ripples.length > 9) this.ripples.shift();
  }

  hasEyeCalibration() {
    return (this.settings.eyes?.length ?? 0) === 2;
  }

  /** Calibration: screen point -> photo fraction, camera is still during set-up. */
  private screenToPhoto(x: number, y: number): [number, number] {
    return [(x - this.offsetX) / (this.cols * this.cellW), (y - this.offsetY) / (this.rows * this.cellH)];
  }

  beginCalibration() {
    if (!this.image) return;
    this.calib = { step: 0, pts: [], done: false };
    this.startTime = performance.now() - 60000;
  }

  calibClick(x: number, y: number): string {
    if (!this.calib) return '';

    // Only accept calibration points inside the visible portrait. This avoids
    // accidentally storing coordinates from the surrounding empty canvas.
    const photoRight = this.offsetX + this.cols * this.cellW;
    const photoBottom = this.offsetY + this.rows * this.cellH;
    if (x < this.offsetX || x > photoRight || y < this.offsetY || y > photoBottom) {
      return 'Please click on the portrait itself.';
    }

    const pt = this.screenToPhoto(x, y);
    const currentStep = this.calib.pts.length;
    if (currentStep === 1) {
      const [leftX, leftY] = this.calib.pts[0];
      if (pt[0] <= leftX || Math.abs(pt[0] - leftX) < 0.015 || Math.abs(pt[1] - leftY) > 0.12) {
        return 'Please click the RIGHT eye, level with and to the right of the LEFT eye.';
      }
    }
    if (currentStep === 2) {
      const eyeY = (this.calib.pts[0][1] + this.calib.pts[1][1]) / 2;
      if (pt[1] <= eyeY + 0.04) {
        return 'Please click the bottom of the chin, below the eyes.';
      }
    }

    this.calib.pts.push(pt);
    this.calib.step = this.calib.pts.length;
    if (this.calib.pts.length < 3) return `Click ${this.calibStepLabel()}`;
    const [[lx, ly], [rx, ry]] = this.calib.pts;
    const chinY = this.calib.pts[2][1];
    const dx = Math.abs(rx - lx);
    const eyeY = (ly + ry) / 2;
    const aspect = this.image!.width / this.image!.height;
    const r3 = (v: number) => Math.round(v * 1000) / 1000;
    const ew = r3(dx * 0.45);
    const eh = r3(dx * 0.45 * aspect * 0.42);
    const eyesSet = [
      { x: r3(lx), y: r3(ly), w: ew, h: eh },
      { x: r3(rx), y: r3(ry), w: ew, h: eh },
    ];
    const faceSet = { x: r3((lx + rx) / 2), y: r3(eyeY + (chinY - eyeY) * 0.25), w: r3(dx), h: r3((chinY - eyeY) * 0.83) };
    this.settings = { ...this.settings, eyes: eyesSet, face: faceSet };
    this.calib.done = true;
    this.build();
    return 'done';
  }

  static calibStepLabel(step: number): string {
    return ['the centre of the LEFT eye', 'the centre of the RIGHT eye', 'the bottom of the CHIN'][step] || '';
  }

  calibStepLabel() {
    return AsciiEngine.calibStepLabel(this.calib?.step ?? 0);
  }

  cancelCalibration() {
    this.calib = null;
  }

  getSettings(): PortraitSettings {
    return this.settings;
  }

  /** Export the current frame at a chosen size (PNG). */
  exportPNG(maxW = 1920): string {
    const dpr = this.canvas.width / Math.max(1, Number.parseFloat(this.canvas.style.width) || window.innerWidth);
    const out = document.createElement('canvas');
    const w = Math.round(this.stage.w * dpr);
    const h = Math.round(this.stage.h * dpr);
    const scale = Math.min(1, maxW / w);
    out.width = Math.round(w * scale);
    out.height = Math.round(h * scale);
    const octx = out.getContext('2d')!;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(this.canvas, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }
}
