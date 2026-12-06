import * as THREE from "three";
import { drawKnit, drawSticker } from "../../art/stickers";
import type { FaceExpression, FaceEyes } from "../../game/types";
import { readSwitches } from "../looks";

/**
 * Dedicated 256×256-per-tile gouache fabric & non-Mii editorial face atlas
 * for the rigged character experiment.
 */

export const INK = "#1f1b16";
export const CREAM = "#efe3c8";
export const BRASS = "#c8a64a";
export const CLAY = "#8f7f76";
export const WHITE = "#ffffff";
export const FLOUR = "#f6f2e8";
export const SAWDUST = "#e2cf9e";
export const ROPE = "#e0812e";
export const ROPE_FLECK = "#8e939a";
export const STRAP = "#3a3f47";
export const STRAP_EDGE = "#9aa0a8";
export const ALLOY = "#c9ccd1";
export const KNIT_OLIVE = "#585A20";
export const KNIT_PINK = "#F0A3C0";
export const DROP = "#e4eef0";

const LOW = readSwitches().quality === "low";
const TILE = LOW ? 128 : 256;
// 16 x 12 = 192 tiles (4096 x 3072 at normal quality, 2048 x 1536 at low).
export const COLS = 16;
export const ROWS = 12;
export const INSET = 2.0 / TILE;

let atlasCanvas: HTMLCanvasElement | null = null;
let atlasTexture: THREE.CanvasTexture | null = null;
const tiles = new Map<string, number>();

export function riggedAtlas(): { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture } {
  if (!atlasCanvas || !atlasTexture) {
    atlasCanvas = document.createElement("canvas");
    atlasCanvas.width = TILE * COLS;
    atlasCanvas.height = TILE * ROWS;
    atlasTexture = new THREE.CanvasTexture(atlasCanvas);
    atlasTexture.colorSpace = THREE.SRGBColorSpace;
    atlasTexture.generateMipmaps = false;
    atlasTexture.minFilter = THREE.LinearFilter;
    atlasTexture.magFilter = THREE.LinearFilter;
    riggedTile("plain", (g) => fill(g, WHITE));
  }
  return { canvas: atlasCanvas, texture: atlasTexture };
}

export type Draw = (g: CanvasRenderingContext2D) => void;

export interface Paint {
  c: string;
  t: string;
  draw?: Draw;
  keep?: boolean;
}

export const flat = (c: string): Paint => ({ c, t: "plain" });
export const kept = (c: string): Paint => ({ c, t: "plain", keep: true });
export const painted = (t: string, draw: Draw): Paint => ({ c: WHITE, t, draw });

export function riggedTile(key: string, draw?: Draw): number {
  const known = tiles.get(key);
  if (known !== undefined) return known;
  if (!draw) return 0;
  const i = tiles.size;
  if (i >= COLS * ROWS) {
    console.warn(`rigged atlas full (${COLS * ROWS}): ${key} painted plain`);
    return 0;
  }
  tiles.set(key, i);
  const { canvas, texture } = riggedAtlas();
  const g = canvas.getContext("2d")!;
  g.save();
  g.translate((i % COLS) * TILE, Math.floor(i / COLS) * TILE);
  g.beginPath();
  g.rect(0, 0, TILE, TILE);
  g.clip();
  g.clearRect(0, 0, TILE, TILE);
  g.scale(TILE, TILE);
  draw(g);
  g.restore();
  texture.needsUpdate = true;
  return i;
}

export function tileUv(tileIndex: number, u: number, v: number): [number, number] {
  const col = tileIndex % COLS;
  const row = Math.floor(tileIndex / COLS);
  const uu = (col + INSET + u * (1 - 2 * INSET)) / COLS;
  const vv = 1 - (row + INSET + v * (1 - 2 * INSET)) / ROWS;
  return [uu, vv];
}

// ---- colour helpers

export function pale(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [16, 8, 0].map((s) => Math.round(((n >> s) & 255) * 0.45 + 235 * 0.55));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [16, 8, 0].map((s) => Math.min(255, Math.max(0, Math.round(((n >> s) & 255) * k))));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export function mixHex(a: string, b: string, t: number): string {
  const na = parseInt(a.slice(1), 16);
  const nb = parseInt(b.slice(1), 16);
  const c = [16, 8, 0].map((s) => Math.round(((na >> s) & 255) * (1 - t) + ((nb >> s) & 255) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

// ---- drawing primitives

export const fill = (g: CanvasRenderingContext2D, c: string, x = 0, y = 0, w = 1, h = 1): void => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};

export const dot = (g: CanvasRenderingContext2D, c: string, x: number, y: number, r: number): void => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
};

export const oval = (g: CanvasRenderingContext2D, c: string, x: number, y: number, rx: number, ry: number): void => {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
};

export const line = (g: CanvasRenderingContext2D, c: string, w: number, pts: [number, number][], dash: number[] = []): void => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.setLineDash(dash);
  g.beginPath();
  pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  g.setLineDash([]);
};

export const zigzag = (g: CanvasRenderingContext2D, c: string, y: number, amp: number, n: number, w: number): void => {
  const pts: [number, number][] = [];
  for (let k = 0; k <= n * 2; k++) pts.push([k / (n * 2), y + (k % 2 ? amp : -amp)]);
  line(g, c, w, pts);
};

/** Subtle gouache weave/brushstroke texture overlaid on fabric tiles so clothes feel tactile, not flat plastic. */
export function weave(g: CanvasRenderingContext2D, dark: string, light: string, strength = 0.08): void {
  g.save();
  g.globalAlpha = strength;
  for (let k = 0; k < 48; k++) {
    fill(g, k % 2 ? dark : light, k / 48, 0, 0.008, 1);
  }
  g.globalAlpha = strength * 0.65;
  for (let k = 0; k < 40; k++) {
    fill(g, k % 2 ? light : dark, 0, k / 40, 1, 0.008);
  }
  g.restore();
}

// ---- garment patterns

export function ribs(g: CanvasRenderingContext2D, base: string, rib: string, n = 18): void {
  fill(g, base);
  const dk = shade(base, 0.78);
  for (let k = 0; k < n; k++) {
    fill(g, dk, k / n, 0, 0.35 / n, 1);
    fill(g, rib, (k + 0.55) / n - 0.006, 0, 0.013, 1);
  }
  weave(g, dk, CREAM, 0.05);
}

export function stripes(g: CanvasRenderingContext2D, a: string, b: string, n: number, from = 0): void {
  fill(g, a);
  for (let k = 0; k < n; k++) if ((k + from) % 2) fill(g, b, 0, k / n, 1, 1 / n);
  weave(g, shade(a, 0.8), CREAM, 0.04);
}

export function dots(g: CanvasRenderingContext2D, base: string, spot: string, cols = 14): void {
  fill(g, base);
  weave(g, shade(base, 0.85), WHITE, 0.05);
  g.fillStyle = spot;
  for (let r = 0; r < 7; r++) {
    for (let k = 0; k < cols; k++) {
      g.beginPath();
      g.ellipse((k + (r % 2) * 0.5) / cols, (r + 0.5) / 7, 0.26 / cols, 0.025, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
}

export function gingham(g: CanvasRenderingContext2D, base: string, dark: string, n = 7): void {
  fill(g, base);
  g.globalAlpha = 0.48;
  for (let k = 0; k < n; k++) {
    fill(g, dark, (k + 0.25) / n, 0, 0.5 / n, 1);
    fill(g, dark, 0, (k + 0.25) / n, 1, 0.5 / n);
  }
  g.globalAlpha = 1;
  weave(g, dark, CREAM, 0.06);
}

export function flour(g: CanvasRenderingContext2D, spots: [number, number, number][]): void {
  g.save();
  for (const [x, y, r] of spots) {
    g.globalAlpha = 0.78;
    dot(g, "#f4ecdc", x, y, r);
    g.globalAlpha = 0.55;
    dot(g, "#f4ecdc", x + r * 0.65, y + r * 0.35, r * 0.65);
    g.globalAlpha = 0.35;
    dot(g, "#f4ecdc", x - r * 0.55, y - r * 0.25, r * 0.45);
  }
  g.restore();
}

export function stickerTile(name: string): Paint {
  return painted(`sticker:${name}`, (g) => drawSticker(g, name, 0.5, 0.5, 0.9));
}

export function knitDieTile(): Paint {
  return painted("knit-motif-die", (g) => drawKnit(g, "die", 0.5, 0.5, 0.92, KNIT_OLIVE));
}

// ---- non-Mii editorial faces

export interface FaceMarks {
  face?: FaceExpression;
  eyes?: FaceEyes;
  glasses?: boolean;
  freckles?: boolean;
  beard?: string;
  mouth?: "agape" | "laugh";
  child?: boolean;
}

/**
 * Face UV window on the sculpted head:
 *   u in [0, 1] maps azimuth [-65°, +65°] across front of face (0.5 = nose midline)
 *   v in [0, 1] maps elevation from forehead down to under-chin
 */
export const FACE_AZ_SPAN = 128; // degrees total (-64..+64)
export const FACE_EL_TOP = 54;   // degrees above horizontal
export const FACE_EL_BOT = -56;  // degrees below horizontal

function eyeOffset(eyes?: FaceEyes): [number, number] {
  if (!eyes || eyes === "ahead") return [0, 0];
  return [THREE.MathUtils.clamp(eyes[0] / 20, -1, 1), THREE.MathUtils.clamp(eyes[1] / 18, -1, 1)];
}

/**
 * Sketch-faithful minimalist gouache faces (directly inspired by `public/cast/*.webp`):
 *   - ZERO white sclera eyeballs (no Mii bug-eyes, no uncanny staring)
 *   - Crisp dark ink-brown dot/curve eyes + soft tapered brows + subtle nose shadow + clean lips/mouths
 *   - Covers all 17 `FACES` expressions cleanly and readably across every skin tone
 */
export function sketchSkin(hex: string): string {
  // Match `public/cast/*.webp` warm luminous chestnut on the deepest skins so minimalist
  // ink-dot eyes read cleanly across rooms without ever needing white sclera!
  if (hex.toLowerCase() === "#4b2e22") return "#684431";
  if (hex.toLowerCase() === "#4f3022") return "#6c4733";
  if (hex.toLowerCase() === "#5b3826") return "#724b36";
  return hex;
}

export interface FaceTraits {
  /** 3D craniofacial proportions (multipliers on base head radii & sculpting). */
  headW: number;
  headH: number;
  jawSquare: number;   // 0 = delicate pointed/heart, 0.5 = oval, 1 = broad square
  cheekFull: number;   // 0..1 cheek fullness
  noseSize: number;    // 0.6..1.35 nose prominence
  /** 2D minimalist graphic face personality (NO white sclera, zero realism). */
  eyeSpacing: number;  // x offset (default 0.135)
  eyeScale: number;    // 0.85..1.2
  eyeTall: number;     // vertical stretch (<1 sleek almond/heavy-lid, >1 bright round)
  lashWing?: boolean;  // graceful stylized upper lash flick
  heavyLid?: boolean;  // cool/calm relaxed upper lid
  browWeight: number;  // 0.014..0.032
  browArch: number;    // -0.01 (straight/flat) to +0.022 (expressive arch)
  alwaysBrows?: boolean;
  noseStyle: "refined" | "broad" | "angular" | "button";
  lipStyle: "full" | "line" | "petite";
  lipTint?: string;
  crowsFeet?: boolean;
  cheekBlush: number;  // 0..0.32 subtle gouache warmth
  noseBlush?: number;  // subtle warm gouache touch on nose tip
  mole?: [number, number];
}

const DEFAULT_TRAITS: FaceTraits = {
  headW: 1.0, headH: 1.0, jawSquare: 0.45, cheekFull: 0.4, noseSize: 0.95,
  eyeSpacing: 0.135, eyeScale: 1.0, eyeTall: 1.05,
  browWeight: 0.020, browArch: 0.008, noseStyle: "refined", lipStyle: "line", cheekBlush: 0.10,
};

/** Distinct stylized storybook character traits for every member of the cast. */
export const FACE_TRAITS: Record<string, FaceTraits> = {
  // Margo: tall poised oval, high cheekbones, elegant winged lash flick, full warm plum lips
  teal: {
    headW: 0.94, headH: 1.05, jawSquare: 0.25, cheekFull: 0.45, noseSize: 0.95,
    eyeSpacing: 0.138, eyeScale: 1.05, eyeTall: 0.94, lashWing: true, alwaysBrows: true,
    browWeight: 0.019, browArch: 0.016, noseStyle: "refined", lipStyle: "full", lipTint: "#5a2b2c", cheekBlush: 0.08,
  },
  // Bart: broad square carpenter jaw, prominent warm nose, thick taupe brows, friendly crow's-feet
  rust: {
    headW: 1.08, headH: 0.98, jawSquare: 0.95, cheekFull: 0.78, noseSize: 1.28,
    eyeSpacing: 0.132, eyeScale: 0.96, eyeTall: 0.95, alwaysBrows: true, crowsFeet: true,
    browWeight: 0.032, browArch: 0.004, noseStyle: "broad", lipStyle: "line", cheekBlush: 0.18, noseBlush: 0.22,
  },
  // Dev: warm friendly oval, round eyes behind 3D spectacles, soft broad nose, warm smile
  mustard: {
    headW: 1.01, headH: 1.0, jawSquare: 0.50, cheekFull: 0.58, noseSize: 1.05,
    eyeSpacing: 0.134, eyeScale: 1.02, eyeTall: 1.08, alwaysBrows: true,
    browWeight: 0.023, browArch: 0.011, noseStyle: "broad", lipStyle: "line", cheekBlush: 0.12,
  },
  // Kemi: sculpted heart-shaped face, poised lashes, crisp arched brows, sculpted full lips, subtle cheek mole
  stripes: {
    headW: 0.95, headH: 1.02, jawSquare: 0.20, cheekFull: 0.48, noseSize: 0.92,
    eyeSpacing: 0.140, eyeScale: 1.06, eyeTall: 1.0, lashWing: true, alwaysBrows: true,
    browWeight: 0.020, browArch: 0.018, noseStyle: "refined", lipStyle: "full", lipTint: "#613130", cheekBlush: 0.10,
    mole: [0.69, 0.59],
  },
  // Jules: cosy round friendly face, full warm cheeks, soft broad button nose, warm full lips
  pink: {
    headW: 1.08, headH: 0.94, jawSquare: 0.55, cheekFull: 0.92, noseSize: 1.05,
    eyeSpacing: 0.144, eyeScale: 1.04, eyeTall: 1.06, alwaysBrows: true,
    browWeight: 0.021, browArch: 0.010, noseStyle: "broad", lipStyle: "full", lipTint: "#5a2f2b", cheekBlush: 0.16,
  },
  // Remi: lean angular cheekbones, cool relaxed heavy-lidded eyes, sharp flat brows
  violet: {
    headW: 0.93, headH: 1.03, jawSquare: 0.65, cheekFull: 0.22, noseSize: 1.02,
    eyeSpacing: 0.132, eyeScale: 1.0, eyeTall: 0.84, heavyLid: true, alwaysBrows: true,
    browWeight: 0.024, browArch: -0.004, noseStyle: "angular", lipStyle: "line", cheekBlush: 0.06,
  },
  // Ignacio: youthful lean tapered jaw, thick straight-angled dark brows, bright expressive eyes
  navy: {
    headW: 0.96, headH: 1.02, jawSquare: 0.72, cheekFull: 0.30, noseSize: 1.04,
    eyeSpacing: 0.132, eyeScale: 1.05, eyeTall: 1.02, alwaysBrows: true,
    browWeight: 0.028, browArch: 0.002, noseStyle: "angular", lipStyle: "line", cheekBlush: 0.10,
  },
  // Theo: long slender theatrical face, narrow arched brows, longer angular nose, slight dramatic poise
  olive: {
    headW: 0.88, headH: 1.09, jawSquare: 0.30, cheekFull: 0.20, noseSize: 1.18,
    eyeSpacing: 0.126, eyeScale: 0.96, eyeTall: 0.90, heavyLid: true, alwaysBrows: true,
    browWeight: 0.021, browArch: 0.020, noseStyle: "angular", lipStyle: "line", cheekBlush: 0.08,
  },
  // Saoirse: lively oval face, bright round eyes, warm auburn arched brows, freckles across bridge
  red: {
    headW: 0.97, headH: 1.01, jawSquare: 0.35, cheekFull: 0.50, noseSize: 0.88,
    eyeSpacing: 0.138, eyeScale: 1.08, eyeTall: 1.10, lashWing: true, alwaysBrows: true,
    browWeight: 0.018, browArch: 0.014, noseStyle: "button", lipStyle: "petite", lipTint: "#b25f56", cheekBlush: 0.18, noseBlush: 0.14,
  },
  // Johanne: sculpted slender cheeks, serene calm eyes, sleek golden-blond brows, poise
  sky: {
    headW: 0.93, headH: 1.04, jawSquare: 0.32, cheekFull: 0.30, noseSize: 0.96,
    eyeSpacing: 0.136, eyeScale: 1.0, eyeTall: 0.95, lashWing: true, alwaysBrows: true,
    browWeight: 0.017, browArch: 0.012, noseStyle: "refined", lipStyle: "petite", lipTint: "#b46c62", cheekBlush: 0.10,
  },
  // Mei: petite soft round-oval face, gentle delicate dark brows, soft petite rosebud lips
  green: {
    headW: 0.99, headH: 0.96, jawSquare: 0.22, cheekFull: 0.62, noseSize: 0.78,
    eyeSpacing: 0.142, eyeScale: 1.02, eyeTall: 0.92, alwaysBrows: true,
    browWeight: 0.016, browArch: 0.008, noseStyle: "button", lipStyle: "petite", lipTint: "#a95d57", cheekBlush: 0.16,
  },
  // Tamsin: bright energetic heart-oval face, lively wide eyes, expressive dark brows, warm blush
  yellow: {
    headW: 0.98, headH: 0.99, jawSquare: 0.28, cheekFull: 0.60, noseSize: 0.90,
    eyeSpacing: 0.138, eyeScale: 1.10, eyeTall: 1.12, alwaysBrows: true,
    browWeight: 0.023, browArch: 0.015, noseStyle: "button", lipStyle: "petite", lipTint: "#8c4a40", cheekBlush: 0.20,
  },
  // Pip: child proportions — wide-set big innocent eyes, rosy cheeks, tiny button nose
  grey: {
    headW: 1.06, headH: 0.94, jawSquare: 0.20, cheekFull: 0.88, noseSize: 0.65,
    eyeSpacing: 0.152, eyeScale: 1.16, eyeTall: 1.14, alwaysBrows: true,
    browWeight: 0.015, browArch: 0.012, noseStyle: "button", lipStyle: "petite", cheekBlush: 0.26, noseBlush: 0.12,
  },
  // Firefighter: strong square jaw, steady brows
  charcoal: {
    headW: 1.05, headH: 1.01, jawSquare: 0.90, cheekFull: 0.50, noseSize: 1.12,
    eyeSpacing: 0.134, eyeScale: 0.98, eyeTall: 0.96, alwaysBrows: true,
    browWeight: 0.026, browArch: 0.002, noseStyle: "broad", lipStyle: "line", cheekBlush: 0.08,
  },
};

export function traitsFor(faceId?: string): FaceTraits {
  return (faceId && FACE_TRAITS[faceId]) || DEFAULT_TRAITS;
}

export type EyeStyle = "round" | "square" | "dot";

export function readEyeStyle(): EyeStyle {
  if (typeof location === "undefined") return "round";
  const v = new URLSearchParams(location.search).get("eyes");
  if (v === "square" || v === "dot" || v === "round") return v;
  return "round";
}

export function browColorFor(hairColor: string): string {
  return hairColor === "#efe8d4"
    ? "#9e937d"
    : hairColor === "#d9d2c2" || hairColor === "#c2b7a0"
      ? "#9a8f7a"
      : hairColor === "#e6d196"
        ? "#ad935d"
        : mixHex(hairColor, INK, 0.25);
}

/** Shared brow geometry in face-UV space so 3D sculpted brows and 2D brows stay 100% locked together! */
export function browCurveUv(
  tr: FaceTraits,
  expr: FaceExpression | "agape" | "laugh",
  side: -1 | 1,
  child: boolean,
): { p0: [number, number]; p1: [number, number]; p2: [number, number]; w: number } {
  const ex = tr.eyeSpacing;
  const ey = child ? 0.495 : 0.465;
  const by = ey - (child ? 0.104 : 0.106);
  const cx = 0.5 + side * ex;
  const innerX = cx - side * 0.056;
  const outerX = cx + side * 0.065;
  let yIn = by + 0.002;
  let yMid = by - tr.browArch;
  let yOut = by + (tr.browArch > 0.012 ? 0.005 : -0.001);

  if (expr === "furious") {
    yIn = by + 0.032; yMid = by + 0.006; yOut = by - 0.022;
  } else if (expr === "pleading") {
    yIn = by - 0.034; yMid = by - 0.008; yOut = by + 0.022;
  } else if (expr === "worried" || expr === "hurt" || expr === "crying") {
    yIn = by - 0.025; yMid = by - 0.006; yOut = by + 0.022;
  } else if (expr === "shocked" || expr === "agape") {
    yIn = by - 0.032; yMid = by - 0.044 - tr.browArch * 0.4; yOut = by - 0.022;
  } else if (expr === "straining" || expr === "wincing") {
    yIn = by + 0.024; yMid = by + 0.005; yOut = by - 0.008;
  } else if (expr === "concentrating") {
    yIn = by + 0.018; yMid = by + 0.004; yOut = by + 0.002;
  } else if (expr === "smug") {
    if (side > 0) { yIn = by - 0.014; yMid = by - 0.032; yOut = by - 0.012; }
    else { yIn = by + 0.010; yMid = by + 0.005; yOut = by + 0.008; }
  } else if (expr === "cold") {
    yIn = by + 0.012; yMid = by + 0.010; yOut = by + 0.012;
  } else if (expr === "guilty") {
    yIn = by - 0.016; yMid = by - 0.005; yOut = by + 0.018;
  }
  return {
    p0: [innerX, yIn],
    p1: [cx, yMid],
    p2: [outerX, yOut],
    w: expr === "furious" ? tr.browWeight * 1.18 : tr.browWeight,
  };
}

function eyePath(g: CanvasRenderingContext2D, style: EyeStyle, cx: number, cy: number, rx: number, ry: number): void {
  g.beginPath();
  if (style === "square") {
    const r = Math.min(rx, ry) * 0.44;
    const x = cx - rx, y = cy - ry, w = rx * 2, h = ry * 2;
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  } else {
    g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  }
}

export function facePaint(rawSkin: string, hairColor: string, f: FaceMarks, faceId?: string, sculptedBrows = true): Paint {
  const skin = sketchSkin(rawSkin);
  const tr = traitsFor(faceId);
  const eyeStyle = readEyeStyle();
  const browC = browColorFor(hairColor);
  const [gx, gy] = eyeOffset(f.eyes);
  const expr: FaceExpression | "agape" | "laugh" = f.face ?? f.mouth ?? "neutral";
  const key = `sface3:${eyeStyle}:${sculptedBrows ? "3b" : "2b"}:${faceId ?? ""}:${skin}:${browC}:${expr}:${f.freckles ? "f" : ""}:${f.beard ? "b" : ""}:${f.child ? "c" : ""}:${gx.toFixed(1)},${gy.toFixed(1)}`;

  return {
    ...painted(key, (g) => {
      fill(g, skin);
      const skinDark = shade(skin, 0.80);
      const skinDeep = shade(skin, 0.62);
      const lipColor = tr.lipTint ?? mixHex(skinDark, "#7c423b", 0.44);
      const blushColor = mixHex(skin, "#cf6452", 0.28);

      const ex = tr.eyeSpacing;
      const ey = f.child ? 0.495 : 0.465;
      const ny = ey + (tr.noseStyle === "angular" ? 0.148 : 0.132);
      const my = ey + (f.child ? 0.236 : 0.248);

      // 1. Warm gouache cheek & nose-tip blush + subtle recessed orbital socket tone
      g.save();
      g.globalAlpha = tr.cheekBlush * 1.15;
      for (const s of [-1, 1]) {
        oval(g, blushColor, 0.5 + s * (ex + 0.068), ey + 0.118, 0.082, 0.048);
      }
      if (tr.noseBlush) {
        g.globalAlpha = tr.noseBlush;
        oval(g, blushColor, 0.5, ny - 0.008, 0.044, 0.028);
      }
      // Subtle warm socket shade framing the eyes inside the 3D carved orbital recess
      g.globalAlpha = 0.16;
      for (const s of [-1, 1]) {
        oval(g, skinDark, 0.5 + s * ex, ey - 0.012, 0.068, 0.052);
      }
      g.restore();

      // Freckles (Saoirse)
      if (f.freckles) {
        g.save();
        g.globalAlpha = 0.50;
        const fCol = shade(skin, 0.60);
        for (const s of [-1, 1]) {
          for (const [dx, dy, r] of [[0.045, 0.088, 0.0055], [0.095, 0.094, 0.006], [0.142, 0.098, 0.006], [0.184, 0.084, 0.0055], [0.118, 0.122, 0.0055], [0.165, 0.118, 0.0055]]) {
            dot(g, fCol, 0.5 + s * dx, ey + dy, r);
          }
        }
        g.restore();
      }

      // Beauty mark (Kemi)
      if (tr.mole) {
        dot(g, skinDeep, tr.mole[0], tr.mole[1], 0.0085);
      }

      // 2. Rich expressive eyes (`round` default storybook circular, `square` stylized graphic square, or `dot` minimalist)
      const glanceX = f.eyes && f.eyes !== "ahead" ? gx : expr === "guilty" ? -0.65 : 0;
      const glanceY = f.eyes && f.eyes !== "ahead" ? gy : expr === "pleading" ? -0.25 : 0;

      for (const s of [-1, 1] as const) {
        const cx = 0.5 + s * ex;
        const cy = ey;

        if (expr === "asleep" || expr === "oblivious") {
          g.strokeStyle = INK;
          g.lineWidth = 0.020;
          g.lineCap = "round";
          g.beginPath();
          g.arc(cx, cy - 0.012, 0.042 * tr.eyeScale, 0.18 * Math.PI, 0.82 * Math.PI);
          g.stroke();
        } else if (expr === "laughing" || expr === "laugh" || expr === "crying") {
          g.strokeStyle = INK;
          g.lineWidth = 0.022;
          g.lineCap = "round";
          g.beginPath();
          g.arc(cx, cy + 0.020, 0.044 * tr.eyeScale, 1.15 * Math.PI, 1.85 * Math.PI);
          g.stroke();
          if (expr === "crying") {
            // Bright glistening storybook tear streams!
            g.fillStyle = "#bce4f4";
            g.beginPath();
            g.roundRect(cx - 0.015, cy + 0.022, 0.030, 0.095, 0.015);
            g.fill();
            dot(g, "#dff4fc", cx - 0.004, cy + 0.048, 0.006);
          }
        } else if (expr === "wincing") {
          g.strokeStyle = INK;
          g.lineWidth = 0.021;
          g.lineCap = "round";
          g.lineJoin = "round";
          g.beginPath();
          g.moveTo(cx + s * 0.038, cy - 0.028);
          g.lineTo(cx - s * 0.028, cy);
          g.lineTo(cx + s * 0.038, cy + 0.028);
          g.stroke();
        } else if (expr === "straining") {
          g.strokeStyle = INK;
          g.lineWidth = 0.021;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(cx - 0.042 * tr.eyeScale, cy + 0.006);
          g.quadraticCurveTo(cx, cy - 0.022, cx + 0.042 * tr.eyeScale, cy + 0.006);
          g.stroke();
        } else if (eyeStyle === "dot") {
          const wide = expr === "shocked" || expr === "agape";
          const halfLid = expr === "smug" || expr === "cold" || expr === "guilty" || expr === "concentrating" || tr.heavyLid;
          const rx = (wide ? 0.032 : 0.026) * tr.eyeScale;
          const ry = (wide ? 0.036 : halfLid ? 0.019 : 0.028) * tr.eyeScale * tr.eyeTall;
          oval(g, INK, cx + glanceX * 0.018, cy + glanceY * 0.014, rx, ry);
          if (tr.lashWing) {
            g.strokeStyle = INK;
            g.lineWidth = 0.011;
            g.lineCap = "round";
            g.beginPath();
            g.moveTo(cx - s * rx * 0.4, cy - ry * 0.65);
            g.quadraticCurveTo(cx + s * rx * 0.6, cy - ry * 0.85, cx + s * rx * 1.5, cy - ry * 0.95);
            g.stroke();
          }
        } else {
          // Expressive Circular (`round`) or Stylized Rounded-Square (`square`) storybook eyes!
          // Warm ivory sclera + huge soulful dark iris + warm iris highlight + crisp dual catchlights + expressive lids!
          const shocked = expr === "shocked" || expr === "agape";
          const pleading = expr === "pleading";
          const furious = expr === "furious";
          const sad = expr === "worried" || expr === "hurt";
          const coolLid = expr === "cold" || expr === "smug" || (!!tr.heavyLid && !shocked && !pleading);
          const focusLid = expr === "concentrating";

          const rx = (f.child ? 0.061 : 0.054) * tr.eyeScale * (shocked ? 1.08 : 1.0);
          const ry = (f.child ? 0.063 : 0.053) * tr.eyeScale * tr.eyeTall * (shocked ? 1.15 : pleading ? 1.08 : 1.0);

          // A. Soft warm-ivory sclera fill (harmonizes with gouache skin!)
          g.save();
          eyePath(g, eyeStyle, cx, cy, rx, ry);
          g.fillStyle = "#faf3e6";
          g.fill();
          g.clip();

          // Subtle soft upper-lid shadow cast onto sclera for handcrafted depth
          g.fillStyle = "rgba(52, 38, 28, 0.14)";
          g.fillRect(cx - rx * 1.2, cy - ry * 1.1, rx * 2.4, ry * 0.48);

          // B. Large soulful dark-espresso iris — on calm/content faces the top of the iris gently kisses
          //    the upper lash line (eliminating startled wide-eyed "sanpaku" ring; ONLY `shocked` shows full white around!)
          const irisScale = shocked ? 0.48 : pleading ? 0.84 : f.child ? 0.80 : 0.78;
          const irx = rx * irisScale;
          const iry = ry * irisScale * (eyeStyle === "square" ? 0.98 : 1.04);
          const calmLift = shocked ? 0 : pleading ? -ry * 0.06 : -ry * 0.11;
          const px = cx + glanceX * rx * 0.34;
          const py = cy + calmLift + glanceY * ry * 0.28;

          if (eyeStyle === "square") {
            eyePath(g, "square", px, py, irx, iry);
            g.fillStyle = "#221a14";
            g.fill();
            // Warm lower iris crescent glow (makes eyes feel genuinely alive!)
            g.save();
            eyePath(g, "square", px, py, irx, iry);
            g.clip();
            oval(g, "#4c3525", px, py + iry * 0.48, irx * 0.78, iry * 0.48);
            oval(g, "#15100c", px, py - iry * 0.05, irx * 0.50, iry * 0.50);
            g.restore();
          } else {
            oval(g, "#221a14", px, py, irx, iry);
            // Warm lower iris crescent glow + crisp dark pupil core
            g.save();
            g.beginPath();
            g.ellipse(px, py, irx, iry, 0, 0, Math.PI * 2);
            g.clip();
            oval(g, "#4c3525", px, py + iry * 0.48, irx * 0.76, iry * 0.48);
            oval(g, "#15100c", px, py - iry * 0.04, irx * 0.52, iry * 0.52);
            g.restore();
          }

          // C. Crisp dual specular catchlights (Pip's signature warmth & life!)
          const glintR = (pleading ? 0.34 : f.child ? 0.30 : 0.27) * irx;
          dot(g, "#fffdf8", px - irx * 0.28, py - iry * 0.30, glintR);
          dot(g, "#fffdf8", px + irx * 0.28, py + iry * 0.26, glintR * (pleading ? 0.68 : 0.44));
          if (pleading) {
            // Extra watery lower-left puppy-dog glimmer!
            dot(g, "#eef8fc", px - irx * 0.34, py + iry * 0.34, glintR * 0.52);
          }

          // D. Expressive opaque eyelids cropping inside the eye clip!
          if (furious) {
            // Fierce downward-inward diagonal upper lid slash
            g.fillStyle = skin;
            g.beginPath();
            g.moveTo(cx - rx * 1.3, cy - ry * 1.4);
            g.lineTo(cx + rx * 1.3, cy - ry * 1.4);
            g.lineTo(cx + s * rx * 1.3, cy - ry * 0.48);
            g.lineTo(cx - s * rx * 1.3, cy + ry * 0.16);
            g.closePath();
            g.fill();
            line(g, INK, 0.017, [[cx - s * rx * 1.15, cy + ry * 0.14], [cx + s * rx * 1.15, cy - ry * 0.46]]);
          } else if (sad || pleading) {
            // Tender upward-inward sorrowful upper lid bevel
            const dropOuter = pleading ? -0.20 : -0.14;
            const dropInner = pleading ? -0.82 : -0.68;
            g.fillStyle = skin;
            g.beginPath();
            g.moveTo(cx - rx * 1.3, cy - ry * 1.4);
            g.lineTo(cx + rx * 1.3, cy - ry * 1.4);
            g.lineTo(cx + s * rx * 1.3, cy + ry * dropOuter);
            g.lineTo(cx - s * rx * 1.3, cy + ry * dropInner);
            g.closePath();
            g.fill();
            line(g, INK, 0.015, [[cx - s * rx * 1.1, cy + ry * dropInner], [cx + s * rx * 1.1, cy + ry * dropOuter]]);
          } else if (coolLid || focusLid) {
            const lidY = cy - ry * (focusLid ? 0.36 : 0.18);
            g.fillStyle = skin;
            g.fillRect(cx - rx * 1.3, cy - ry * 1.4, rx * 2.6, lidY - (cy - ry * 1.4));
            line(g, INK, 0.017, [[cx - rx * 1.15, lidY], [cx + rx * 1.15, lidY]]);
          }
          g.restore();

          // E. Subtle sculpted eye outline + dark upper lash rim (breaks flat sticker look!)
          g.save();
          g.strokeStyle = skinDeep;
          g.globalAlpha = 0.55;
          g.lineWidth = 0.008;
          eyePath(g, eyeStyle, cx, cy, rx, ry);
          g.stroke();
          g.restore();

          // Crisp upper-lash arch / wing when not replaced by a sharp lid cut
          if (!furious && !coolLid && !focusLid && !sad && !pleading) {
            g.strokeStyle = INK;
            g.lineWidth = tr.lashWing ? 0.015 : 0.012;
            g.lineCap = "round";
            g.beginPath();
            if (eyeStyle === "square") {
              g.moveTo(cx - rx * 0.92, cy - ry * 0.92);
              g.lineTo(cx + rx * 0.92, cy - ry * 0.92);
            } else {
              g.ellipse(cx, cy, rx * 1.02, ry * 1.02, 0, 1.14 * Math.PI, 1.86 * Math.PI);
            }
            g.stroke();
            if (tr.lashWing) {
              g.lineWidth = 0.012;
              g.beginPath();
              g.moveTo(cx + s * rx * 0.72, cy - ry * 0.62);
              g.quadraticCurveTo(cx + s * rx * 1.12, cy - ry * 0.76, cx + s * rx * 1.34, cy - ry * 0.98);
              g.stroke();
            }
          }
        }

        // Friendly stylized crow's-feet crinkles (Bart!)
        if (tr.crowsFeet) {
          g.save();
          g.globalAlpha = 0.55;
          g.strokeStyle = skinDeep;
          g.lineWidth = 0.009;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(cx + s * 0.060, cy - 0.002);
          g.lineTo(cx + s * 0.080, cy - 0.011);
          g.moveTo(cx + s * 0.060, cy + 0.010);
          g.lineTo(cx + s * 0.078, cy + 0.017);
          g.stroke();
          g.restore();
        }
      }

      // Storybook sweat drop for `guilty` and `straining`
      if (expr === "guilty" || expr === "straining") {
        g.fillStyle = "#a7dfee";
        g.beginPath();
        g.moveTo(0.755, ey - 0.088);
        g.quadraticCurveTo(0.784, ey - 0.032, 0.755, ey - 0.018);
        g.quadraticCurveTo(0.726, ey - 0.032, 0.755, ey - 0.088);
        g.fill();
        dot(g, "#eefafd", 0.748, ey - 0.040, 0.006);
      }

      // 3. Eyebrows: soft under-brow shadow (when 3D sculpted brows sit above) OR full 2D brows
      for (const s of [-1, 1] as const) {
        const bc = browCurveUv(tr, expr, s, !!f.child);
        if (sculptedBrows) {
          // Soft contact shadow directly under the 3D sculpted eyebrow ribbon!
          g.save();
          g.globalAlpha = 0.24;
          g.strokeStyle = skinDeep;
          g.lineWidth = bc.w * 0.95;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(bc.p0[0], bc.p0[1] + 0.008);
          g.quadraticCurveTo(bc.p1[0], bc.p1[1] + 0.008, bc.p2[0], bc.p2[1] + 0.008);
          g.stroke();
          g.restore();
        } else {
          g.strokeStyle = browC;
          g.lineWidth = bc.w;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(bc.p0[0], bc.p0[1]);
          g.quadraticCurveTo(bc.p1[0], bc.p1[1], bc.p2[0], bc.p2[1]);
          g.stroke();
        }
      }

      // 4. Subtle soft under-nose blush/contact shadow (the crisp sculpted 3D faceted nose mesh sits directly above!)
      g.save();
      g.globalAlpha = 0.22;
      oval(g, skinDeep, 0.5, ny + 0.015, tr.noseStyle === "broad" ? 0.036 : 0.026, 0.011);
      g.restore();

      // 5. Expressive individualized mouths & lips (all 17 `FACES` states!)
      if (!f.beard || expr === "laughing" || expr === "laugh" || expr === "shocked" || expr === "agape" || expr === "furious" || expr === "straining") {
        if (expr === "laughing" || expr === "laugh") {
          g.fillStyle = "#5c2422";
          g.beginPath();
          g.moveTo(0.422, my - 0.006);
          g.quadraticCurveTo(0.5, my - 0.016, 0.578, my - 0.006);
          g.quadraticCurveTo(0.5, my + 0.088, 0.422, my - 0.006);
          g.fill();
          // Warm cream upper teeth curve
          line(g, "#faf3e6", 0.020, [[0.448, my + 0.006], [0.552, my + 0.006]]);
        } else if (expr === "shocked" || expr === "agape") {
          oval(g, "#4c1f1d", 0.5, my + 0.018, 0.042, 0.056);
        } else if (expr === "furious") {
          g.fillStyle = "#52211e";
          g.beginPath();
          g.moveTo(0.432, my + 0.036);
          g.quadraticCurveTo(0.5, my - 0.024, 0.568, my + 0.036);
          g.closePath();
          g.fill();
          line(g, "#faf3e6", 0.013, [[0.460, my + 0.016], [0.540, my + 0.016]]);
        } else if (expr === "straining") {
          g.fillStyle = "#52211e";
          g.beginPath();
          g.roundRect(0.430, my - 0.008, 0.140, 0.056, 0.018);
          g.fill();
          g.fillStyle = "#faf3e6";
          g.beginPath();
          g.roundRect(0.444, my + 0.004, 0.112, 0.032, 0.010);
          g.fill();
          line(g, "#52211e", 0.008, [[0.5, my + 0.004], [0.5, my + 0.036]]);
        } else if (expr === "wincing") {
          g.strokeStyle = mixHex(lipColor, INK, 0.45);
          g.lineWidth = 0.018;
          g.lineCap = "round";
          g.lineJoin = "round";
          g.beginPath();
          g.moveTo(0.436, my + 0.022);
          g.lineTo(0.474, my + 0.002);
          g.lineTo(0.526, my + 0.022);
          g.lineTo(0.564, my + 0.002);
          g.stroke();
        } else if (expr === "crying") {
          oval(g, "#5a2422", 0.5, my + 0.022, 0.054, 0.038);
        } else if (expr === "pleading") {
          g.strokeStyle = mixHex(lipColor, INK, 0.35);
          g.lineWidth = 0.018;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(0.460, my + 0.024);
          g.quadraticCurveTo(0.5, my - 0.004, 0.540, my + 0.024);
          g.stroke();
        } else if (expr === "worried" || expr === "hurt") {
          g.strokeStyle = mixHex(lipColor, INK, 0.36);
          g.lineWidth = 0.018;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(0.442, my + 0.024);
          g.quadraticCurveTo(0.5, my - 0.012, 0.558, my + 0.024);
          g.stroke();
        } else if (expr === "smug") {
          g.strokeStyle = mixHex(lipColor, INK, 0.36);
          g.lineWidth = 0.018;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(0.446, my + 0.014);
          g.quadraticCurveTo(0.514, my + 0.016, 0.566, my - 0.014);
          g.stroke();
        } else if (expr === "concentrating") {
          line(g, mixHex(lipColor, INK, 0.38), 0.017, [[0.446, my + 0.006], [0.554, my + 0.006]]);
          // Cute peeking tongue-tip at corner!
          oval(g, "#c45650", 0.542, my + 0.024, 0.022, 0.022);
          line(g, "#e89890", 0.007, [[0.542, my + 0.012], [0.542, my + 0.032]]);
        } else if (expr === "guilty") {
          line(g, mixHex(lipColor, INK, 0.42), 0.017, [[0.448, my + 0.010], [0.552, my + 0.014]]);
          line(g, "#faf3e6", 0.011, [[0.474, my + 0.011], [0.520, my + 0.012]]);
        } else if (expr === "cold") {
          line(g, mixHex(lipColor, INK, 0.40), 0.017, [[0.446, my + 0.012], [0.544, my + 0.012], [0.562, my + 0.004]]);
        } else if (expr === "asleep") {
          oval(g, mixHex(lipColor, INK, 0.35), 0.5, my + 0.012, 0.020, 0.014);
        } else if (expr === "oblivious") {
          line(g, mixHex(lipColor, INK, 0.35), 0.016, [[0.450, my + 0.008], [0.514, my + 0.018]]);
          oval(g, "#542422", 0.556, my + 0.012, 0.020, 0.022);
        } else if (tr.lipStyle === "full") {
          // Sculpted cupid's-bow full lips (Margo, Kemi, Jules)
          g.fillStyle = lipColor;
          g.beginPath();
          g.moveTo(0.434, my + 0.006);
          g.quadraticCurveTo(0.474, my - 0.020, 0.5, my - 0.009);
          g.quadraticCurveTo(0.526, my - 0.020, 0.566, my + 0.006);
          g.quadraticCurveTo(0.5, my + (expr === "content" ? 0.040 : 0.030), 0.434, my + 0.006);
          g.fill();
          g.strokeStyle = mixHex(lipColor, INK, 0.35);
          g.lineWidth = 0.009;
          g.beginPath();
          g.moveTo(0.440, my + 0.006);
          g.quadraticCurveTo(0.5, my + (expr === "content" ? 0.020 : 0.009), 0.560, my + 0.006);
          g.stroke();
        } else if (tr.lipStyle === "petite") {
          // Soft petite curved lips (Saoirse, Mei, Tamsin, Johanne, Pip)
          g.fillStyle = lipColor;
          g.beginPath();
          g.ellipse(0.5, my + 0.008, 0.045, 0.017, 0, 0, Math.PI * 2);
          g.fill();
          if (expr === "content") {
            g.strokeStyle = mixHex(lipColor, INK, 0.34);
            g.lineWidth = 0.012;
            g.lineCap = "round";
            g.beginPath();
            g.moveTo(0.450, my + 0.002);
            g.quadraticCurveTo(0.5, my + 0.024, 0.550, my + 0.002);
            g.stroke();
          }
        } else {
          // Clean warm storybook smile / line (Bart, Dev, Ignacio, Theo, Remi)
          g.strokeStyle = mixHex(lipColor, INK, 0.34);
          g.lineWidth = 0.018;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(0.440, my + (expr === "content" ? -0.002 : 0.008));
          g.quadraticCurveTo(0.5, my + (expr === "content" ? 0.030 : 0.010), 0.560, my + (expr === "content" ? -0.002 : 0.008));
          g.stroke();
        }
      }
    }),
    keep: true,
  };
}
