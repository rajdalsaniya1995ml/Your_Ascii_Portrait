/**
 * ASCII engine types and palette handling.
 */

export interface EyeSetting {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FaceSetting {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Poly = [number, number][];

export interface PortraitSettings {
  eyes?: EyeSetting[];
  face?: FaceSetting;
  wind?: { x: number; y: number };
  body?: Poly[];
  hand?: Poly[];
  fingers?: Poly[];
}

export type PaletteId = 'mono' | 'cyan' | 'champagne' | 'color';

export interface Cell {
  c: number;
  r: number;
  R: number;
  G: number;
  B: number;
  lum: number;
  hair: number;
  body: number;
  delay: number;
  seed: number;
  fade: number;
  ink: number;
  ch: string;
  color: string;
  wisp?: string;
  sPhase?: number;
  sSpeed?: number;
  sAmp?: number;
  strand?: number;
  windSide?: number;
  eye?: { u: number; v: number; lid: Cell };
  finger?: number;
  hand?: boolean;
  along?: number;
  crease?: boolean;
  core?: boolean;
}

// The portrait is intentionally drawn only with letters from her name: URVI.
export const RAMP = '   UURRVVII';
export const BG_RAMP = ' UVRI';
export const SCRAMBLE = 'URVI';
export const FONT = "'Courier New', ui-monospace, Menlo, monospace";
export const CHAR_ASPECT = 0.6;
export const CHAR_SIZE = 9.5;
export const REVEAL_SECONDS = 3.4;

/** Tone the photo's colour toward a palette accent. monochrome = pure greys. */
export function tint(r: number, g: number, b: number, palette: PaletteId, ink: number): string {
  if (palette === 'color') {
    const grey = (r + g + b) / 3;
    const sat = 1.35;
    let rr = grey + (r - grey) * sat;
    let gg = grey + (g - grey) * sat;
    let bb = grey + (b - grey) * sat;
    const m = Math.max(rr, gg, bb, 1);
    const value = 120 + ink * 135;
    rr = clamp255((rr / m) * value);
    gg = clamp255((gg / m) * value);
    bb = clamp255((bb / m) * value);
    return `rgb(${rr | 0},${gg | 0},${bb | 0})`;
  }
  let accent: [number, number, number];
  if (palette === 'mono') accent = [255, 255, 255];
  else if (palette === 'cyan') accent = [127, 212, 226];
  else accent = [221, 193, 133];
  // luminance-shaped accent colour, warm tint kept from the photo for champagne
  const value = 70 + ink * 185;
  if (palette === 'champagne') {
    const grey = (r + g + b) / 3;
    const mix = 0.35;
    const rr = accent[0] * (1 - mix) + (grey + (r - grey) * 1.6) * mix;
    const gg = accent[1] * (1 - mix) + (grey + (g - grey) * 1.6) * mix;
    const bb = accent[2] * (1 - mix) + (grey + (b - grey) * 1.6) * mix;
    return `rgb(${clamp255((rr / Math.max(rr, gg, bb, 1)) * value) | 0},${clamp255((gg / Math.max(rr, gg, bb, 1)) * value) | 0},${clamp255((bb / Math.max(rr, gg, bb, 1)) * value) | 0})`;
  }
  return `rgb(${clamp255((accent[0] / Math.max(accent[0], accent[1], accent[2], 1)) * value) | 0},${clamp255((accent[1] / Math.max(accent[0], accent[1], accent[2], 1)) * value) | 0},${clamp255((accent[2] / Math.max(accent[0], accent[1], accent[2], 1)) * value) | 0})`;
}

function clamp255(v: number) {
  return Math.max(0, Math.min(255, v));
}
