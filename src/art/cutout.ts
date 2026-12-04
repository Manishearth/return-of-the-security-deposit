import type { Cue, Face, Figure } from "../game/types";
import { drawSticker } from "./stickers";

// Placeholder cutout art, drawn on a canvas in metres. Shared by the 3D
// viewer (card textures) and the notebook (uncaptioned sketches); knows
// nothing about either. Each person gets a silhouette cue (height, width,
// hair or headgear) and a pattern, so colour is never the only identifier.

const PX = 240; // canvas pixels per metre
const HAIR = "#2e221b";
const SKIN = "#d9b38c";
const CREAM = "#efe3c8";
const INK = "#1f1b16";
const BRASS = "#b89b4e";
const CLAY = "#a8603a";
const FLOUR = "#fbfaf6";
const OLIVE = "#585A20";

/** Seated or crouched figures are drawn at this fraction of standing height. */
export const SITTING = 0.6;

export type Pose = Pick<Figure, "sitting" | "scarf" | "dress" | "height" | "color" | "accent">;

/** Card size in metres. */
export function cardSize(face: Face, pose: Pose = {}): [w: number, h: number] {
  if (face.cat) return [face.width, face.height];
  return [face.width, face.height * (pose.height ?? (pose.sitting ? SITTING : 1))];
}

/** Height above the card's foot of the centre of the head, in metres (for placing props at the ear, hands at the face). */
export function headCentre(face: Face, pose: Pose = {}): number {
  const f = dressed(face, pose);
  return cardSize(face, pose)[1] - top(f) - radius(f);
}

const radius = (f: Face): number => (f.cues.includes("buzz") ? 0.095 : 0.105);
const top = (f: Face): number => {
  const has = (c: Cue): boolean => f.cues.includes(c);
  return has("puff") ? 0.2 : has("wrap") ? 0.16 : has("bun") ? 0.08
    : has("helmet") || has("firehelmet") ? 0.06 : has("cap") || has("pillbox") ? 0.04 : has("curls") ? 0.04 : 0.01;
};

/** A T-shirt: the face colour, washed pale. */
const tee = (hex: string): string => {
  const n = parseInt(hex.slice(1), 16);
  const c = [16, 8, 0].map((s) => Math.round(((n >> s) & 255) * 0.45 + 235 * 0.55));
  return `rgb(${c.join(",")})`;
};

/** A blank canvas `w` x `h` metres, scaled to draw in metres, optionally mirrored. */
function canvas(w: number, h: number, mirror = false): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = Math.round(w * PX);
  c.height = Math.round(h * PX);
  const g = c.getContext("2d")!;
  g.scale(PX, PX);
  if (mirror) {
    g.translate(w, 0);
    g.scale(-1, 1);
  }
  return [c, g];
}

/** The face as dressed for this moment. */
const dressed = (face: Face, pose: Pose): Face =>
  pose.dress || pose.color
    ? { ...face, cues: pose.dress ?? face.cues, color: pose.color ?? face.color, accent: pose.color ? pose.accent : face.accent }
    : face;

/**
 * One side of a figure's card. The back is the same outline mirrored, with
 * the back of the head and no face, so which way someone is turned reads
 * from anywhere.
 */
export function drawCutout(face: Face, side: "front" | "back", pose: Pose = {}): HTMLCanvasElement {
  const [W, H] = cardSize(face, pose);
  const [c, g] = canvas(W, H, side === "back");
  if (face.cat) cat(g, face, W, H);
  else person(g, dressed(face, pose), W, H, side === "front", pose.scarf ?? 0);
  return c;
}

/**
 * The four sides of a figure: a face-on card (front and back, `across` wide)
 * and a card at right angles to it (the side views, `along` deep), so nobody
 * vanishes edge-on. `right` shows the figure facing the viewer's right,
 * `left` is its mirror. Placeholder: the side card is a plain profile.
 */
export function figureCards(face: Face, pose: Pose = {}) {
  const [W, H] = cardSize(face, pose);
  if (face.cat) {
    const end = (front: boolean): HTMLCanvasElement => {
      const [c, g] = canvas(CAT_END, H, !front);
      catEnd(g, face, H, front);
      return c;
    };
    return { across: CAT_END, along: W, h: H, front: end(true), back: end(false), right: drawCutout(face, "front"), left: drawCutout(face, "back") };
  }
  const f = dressed(face, pose);
  const D = depth(f);
  const profile = (mirror: boolean): HTMLCanvasElement => {
    const [c, g] = canvas(D, H, mirror);
    side(g, f, D, H);
    return c;
  };
  return { across: W, along: D, h: H, front: drawCutout(face, "front", pose), back: drawCutout(face, "back", pose), right: profile(false), left: profile(true) };
}

const CAT_END = 0.26;
const depth = (f: Face): number =>
  f.cues.includes("round") ? 0.46 : f.cues.includes("cloak") ? 0.42 : f.cues.includes("bib") ? 0.4 : 0.3;

const sketches = new Map<string, string>();

/** An uncaptioned front sketch for the notebook, all faces at one scale so heights compare. */
export function sketch(face: Face): string {
  let url = sketches.get(face.id);
  if (!url) {
    const card = drawCutout(face, "front");
    const out = document.createElement("canvas");
    out.width = 88;
    out.height = 112;
    const g = out.getContext("2d")!;
    const k = (out.height - 8) / (1.9 * PX);
    const w = card.width * k;
    g.drawImage(card, (out.width - w) / 2, out.height - 4 - card.height * k, w, card.height * k);
    url = out.toDataURL();
    sketches.set(face.id, url);
  }
  return url;
}

function circle(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function rect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, r = 0): void {
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}

/** A halo of curls round the head (only round the sides and nape under a helmet). */
function curls(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, helmet: boolean): void {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    if (helmet && Math.sin(a) < -0.2) continue; // canvas y down: the top half is under the helmet
    circle(g, cx + Math.cos(a) * r * 1.02, cy + Math.sin(a) * r * 1.02, r * 0.34, HAIR);
  }
}

function person(g: CanvasRenderingContext2D, f: Face, W: number, H: number, front: boolean, scarf: number): void {
  const has = (c: Cue): boolean => f.cues.includes(c);
  const r = radius(f);
  const cx = W / 2;
  const cy = top(f) + r;
  const neck = cy + r + 0.015;
  const body = has("tee") ? tee(f.color) : f.color;

  // Hair that hangs behind the head.
  if (has("long")) rect(g, cx - r * 1.2, cy - r * 0.9, r * 2.4, r * 4, HAIR, r);
  if (has("bob")) rect(g, cx - r * 1.25, cy - r * 1.15, r * 2.5, r * 2.2, HAIR, r * 0.8);
  if (has("shaggy")) rect(g, cx - r * 1.2, cy - r * 1.15, r * 2.4, r * 2.1, HAIR, r * 0.5);
  if (has("hood") && front) circle(g, cx, cy + r * 0.1, r * 1.4, f.color);
  if (has("curls") && !has("hood")) curls(g, cx, cy, r, has("helmet"));

  // Body: a cloak flares to the floor, a round body bulges, everyone else is a rounded slab.
  g.beginPath();
  if (has("cloak")) {
    g.moveTo(cx - W * 0.33, neck);
    g.lineTo(cx + W * 0.33, neck);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.closePath();
  } else {
    const bw = has("round") ? W : W * 0.86;
    g.roundRect(cx - bw / 2, neck, bw, H - neck, has("round") ? bw * 0.45 : 0.08);
  }
  g.fillStyle = body;
  g.fill();
  g.save();
  g.clip();
  pattern(g, f, W, H, neck, front);
  g.restore();

  // Long hair falls over the shoulders and down the back.
  if (has("long") && !front) rect(g, cx - r * 1.2, cy, r * 2.4, r * 4, HAIR, r);
  if (has("braid") && !front) rect(g, cx - 0.025, cy, 0.05, Math.min(H - cy, 0.75), HAIR, 0.02);
  // A clay handprint on the shoulder blade, beside the hair.
  if (has("handprint") && !front) {
    const [x, y] = [cx + 0.17, neck + 0.16];
    circle(g, x, y, 0.045, CLAY);
    for (const [dx, dy] of [[-0.05, -0.03], [-0.025, -0.07], [0.005, -0.08], [0.03, -0.07], [0.055, -0.01]]) {
      rect(g, x + dx - 0.01, y + dy - 0.02, 0.02, 0.05, CLAY, 0.01);
    }
  }
  if (has("headphones")) rect(g, cx - r * 1.3, neck - 0.01, r * 2.6, 0.05, "#444", 0.025);

  // Head: a face with two eyes on the front only; the back of the head on the back.
  circle(g, cx, cy, r, front ? SKIN : has("buzz") ? "#b59a80" : HAIR);
  if (front) {
    if (has("beard")) {
      g.fillStyle = HAIR;
      g.beginPath();
      g.arc(cx, cy, r, 0.1 * Math.PI, 0.9 * Math.PI);
      g.fill();
      // A full beard, below the chin.
      g.beginPath();
      g.ellipse(cx, cy + r * 0.95, r * 0.7, r * 0.4, 0, 0, Math.PI * 2);
      g.fill();
    }
    if (has("bob") || has("shaggy")) rect(g, cx - r, cy - r, r * 2, r * 0.55, HAIR, r * 0.3);
    // A fringe of curls, under a hood or a helmet too.
    if (has("curls")) for (const dx of [-0.6, -0.2, 0.2, 0.6]) circle(g, cx + dx * r, cy - r * 0.78, r * 0.3, HAIR);
    if (has("agape") || has("laugh")) {
      g.fillStyle = "#5a1e1e";
      g.beginPath();
      g.ellipse(cx, cy + r * 0.5, r * 0.28, r * (has("laugh") ? 0.3 : 0.22), 0, 0, Math.PI * 2);
      g.fill();
    }
    for (const dx of [-0.38, 0.38]) {
      if (has("laugh")) {
        // Eyes screwed shut.
        g.strokeStyle = INK;
        g.lineWidth = 0.012;
        g.beginPath();
        g.arc(cx + dx * r, cy, r * 0.16, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
        continue;
      }
      circle(g, cx + dx * r, cy - 0.05 * r, r * 0.13, INK);
      if (has("glasses")) {
        g.strokeStyle = INK;
        g.lineWidth = 0.008;
        g.beginPath();
        g.arc(cx + dx * r, cy - 0.05 * r, r * 0.3, 0, Math.PI * 2);
        g.stroke();
      }
    }
  }

  // Headgear and big hair, both sides.
  if (has("puff")) circle(g, cx, 0.11, 0.11, HAIR);
  if (has("bun")) circle(g, cx, 0.045, 0.045, HAIR);
  if (has("wrap")) {
    rect(g, cx - r * 1.05, 0, r * 2.1, cy, f.color, r * 0.7);
    for (let x = cx - r; x < cx + r; x += 0.04) rect(g, x, cy * 0.45, 0.02, 0.02, CREAM);
  }
  if (has("hood") && !front) circle(g, cx, cy + r * 0.1, r * 1.4, f.color);
  if (has("helmet") || has("firehelmet")) {
    g.fillStyle = has("firehelmet") ? "#f4f1e8" : CREAM;
    g.beginPath();
    g.ellipse(cx, cy - r * 0.15, r * 1.25, r * 0.95 + 0.04, 0, Math.PI, 0);
    g.fill();
    if (has("firehelmet")) rect(g, cx - r * 1.6, cy - r * 0.2, r * 3.2, 0.03, "#f4f1e8");
    if (has("rainbow")) drawSticker(g, "rainbow", cx, cy - r * 0.75, 0.085);
  }
  if (has("cap")) {
    g.fillStyle = f.color;
    g.beginPath();
    g.ellipse(cx, cy - r * 0.35, r * 1.05, r * 0.8, 0, Math.PI, 0);
    g.fill();
    if (front) rect(g, cx - r * 0.9, cy - r * 0.45, r * 1.8, 0.025, shade(f.color));
  }
  if (has("pillbox")) rect(g, cx - r * 0.8, 0, r * 1.6, cy - r * 0.6, shade(f.color), 0.01);
  if (has("wings") && front) drawSticker(g, "wings", cx, (cy - r * 0.6) / 2, 0.075);

  // Remi's knitting: needles at the chest, the scarf hanging from them, a pink band every forearm.
  if (scarf > 0 && front) {
    const top = neck + 0.16;
    const len = Math.min(scarf, H - top);
    rect(g, cx - 0.06, top, 0.12, len, OLIVE);
    for (let y = 0.28; y < len; y += 0.3) rect(g, cx - 0.06, top + y, 0.12, 0.025, "#F0A3C0");
    g.strokeStyle = "#8a8a8a";
    g.lineWidth = 0.008;
    g.beginPath();
    g.moveTo(cx - 0.12, top - 0.04);
    g.lineTo(cx + 0.02, top + 0.02);
    g.moveTo(cx + 0.12, top - 0.04);
    g.lineTo(cx - 0.02, top + 0.02);
    g.stroke();
  }
}

/**
 * Garment patterns, clipped to the body. From docs/art-brief.md, "Telling
 * the twelve apart without colour". `front` is false for backs and sides.
 */
function pattern(g: CanvasRenderingContext2D, f: Face, W: number, H: number, neck: number, front: boolean): void {
  const has = (c: Cue): boolean => f.cues.includes(c);
  const cx = W / 2;
  const chest = neck + 0.12;
  const arms = (color: string): void => {
    for (const x of [0, W - 0.07]) rect(g, x, neck + (H - neck) * 0.28, 0.07, (H - neck) * 0.3, color);
  };
  if (has("clay")) arms(CLAY);
  if (has("vest")) {
    // A denim vest (the face colour) over a pale T-shirt: shirt at the arms and down the front opening.
    arms(tee(f.color));
    if (front) rect(g, cx - 0.045, neck, 0.09, H - neck, tee(f.color));
    g.strokeStyle = CREAM;
    g.lineWidth = 0.01;
    g.setLineDash([0.02, 0.015]);
    g.strokeRect(0.09, neck + 0.03, W - 0.18, (H - neck) * 0.45);
    g.setLineDash([]);
  }
  if (has("scrubs")) {
    // Hospital scrubs (the face colour): short sleeves, a V neck and a chest pocket.
    arms(SKIN);
    if (front) {
      g.fillStyle = tee(f.color);
      g.beginPath();
      g.moveTo(cx - 0.08, neck);
      g.lineTo(cx + 0.08, neck);
      g.lineTo(cx, neck + 0.13);
      g.closePath();
      g.fill();
      rect(g, cx + 0.05, chest, 0.09, 0.08, tee(f.color));
    }
  }
  if (has("knees")) for (const x of [cx - W * 0.28, cx + W * 0.06]) rect(g, x, H * 0.7, W * 0.22, 0.12, "#e2cf9e", 0.03);
  if (has("flour")) {
    arms(FLOUR);
    rect(g, 0, H - 0.06, W, 0.06, FLOUR);
  }
  if (has("harness")) {
    rect(g, 0, neck + (H - neck) * 0.45, W, 0.05, "#333");
    for (const x of [cx - 0.11, cx + 0.03]) rect(g, x, neck + (H - neck) * 0.55, 0.08, 0.04, "#333");
  }
  if (has("rope")) {
    g.strokeStyle = "#d9b23a";
    g.lineWidth = 0.05;
    g.beginPath();
    g.moveTo(0, neck + 0.02);
    g.lineTo(W, neck + (H - neck) * 0.5);
    g.stroke();
  }

  if (has("stripes")) for (let y = neck; y < H; y += 0.16) rect(g, 0, y + 0.08, W, 0.08, f.accent ?? CREAM);
  if (has("ribs")) for (let x = 0.04; x < W; x += 0.07) rect(g, x, neck, 0.012, H, CREAM);
  if (has("dots")) {
    for (let row = 0, y = neck + 0.05; y < H; row++, y += 0.09) {
      for (let x = 0.04 + (row % 2) * 0.045; x < W; x += 0.09) circle(g, x, y, 0.018, "#B5577B");
    }
  }
  if (has("topstitch")) {
    g.strokeStyle = CREAM;
    g.lineWidth = 0.01;
    g.setLineDash([0.02, 0.015]);
    g.strokeRect(0.035, neck + 0.03, W - 0.07, H - neck - 0.06);
    g.setLineDash([]);
  }
  if (has("piping")) {
    rect(g, 0, neck, W, 0.02, CREAM);
    rect(g, 0, H - 0.04, W, 0.02, CREAM);
  }
  if (has("cloak")) {
    rect(g, 0, H - 0.07, W, 0.07, CREAM);
    if (front) {
      rect(g, cx - 0.09, neck, 0.05, H - neck, CREAM);
      rect(g, cx + 0.04, neck, 0.05, H - neck, CREAM);
    }
  }
  if (has("bands")) for (const y of [0.55, 0.8]) rect(g, 0, H * y, W, 0.04, CREAM);
  if (has("neckscarf")) {
    for (let i = 0; i < 4; i++) rect(g, cx - 0.06 + i * 0.03, neck, 0.015, 0.1, i % 2 ? CREAM : shade(f.color));
  }
  if (!front) return;
  if (has("bib")) {
    rect(g, cx - W * 0.25, chest, W * 0.5, 0.3, shade(f.color));
    circle(g, cx - W * 0.17, chest + 0.04, 0.025, BRASS);
    circle(g, cx + W * 0.17, chest + 0.04, 0.025, BRASS);
  }
  if (has("apron")) {
    const top = chest + 0.05;
    rect(g, cx - W * 0.3, top, W * 0.6, H - top, CREAM);
    for (let y = top; y < H; y += 0.06) rect(g, cx - W * 0.3, y, W * 0.6, 0.03, shade(f.color, 0.75));
    for (let x = cx - W * 0.3; x < cx + W * 0.3; x += 0.06) rect(g, x, top, 0.03, H - top, shade(f.color, 0.75));
  }
  if (has("print")) {
    g.strokeStyle = CREAM;
    g.lineWidth = 0.015;
    g.beginPath();
    g.arc(cx, chest + 0.07, 0.07, 0, Math.PI * 2);
    g.stroke();
    for (const dy of [-0.03, 0, 0.03]) {
      g.beginPath();
      g.moveTo(cx - 0.07, chest + 0.07 + dy);
      g.quadraticCurveTo(cx, chest + 0.04 + dy, cx + 0.07, chest + 0.07 + dy);
      g.stroke();
    }
  }
  if (has("zigzag")) {
    g.strokeStyle = CREAM;
    g.lineWidth = 0.025;
    g.beginPath();
    for (let i = 0, x = 0; x <= W; i++, x += 0.05) g.lineTo(x, chest + (i % 2 ? 0.04 : 0));
    g.stroke();
  }
  if (has("toggles")) for (let y = chest; y < H - 0.1; y += 0.12) rect(g, cx - 0.03, y, 0.06, 0.02, INK);
}

/** Right profile, facing +x: silhouette, colour and pattern, hair and headgear, a nose bump and no other face. */
function side(g: CanvasRenderingContext2D, f: Face, D: number, H: number): void {
  const has = (c: Cue): boolean => f.cues.includes(c);
  const r = radius(f);
  const cx = D / 2;
  const cy = top(f) + r;
  const neck = cy + r + 0.015;
  if (has("long")) rect(g, cx - r * 1.2, cy - r * 0.6, r * 1.2, r * 4.2, HAIR, r * 0.5);
  if (has("braid")) rect(g, cx - r - 0.03, cy, 0.05, Math.min(H - cy, 0.75), HAIR, 0.02);
  if (has("hood")) circle(g, cx - r * 0.5, cy + r * 0.3, r * 1.2, f.color);
  if (has("curls") && !has("hood")) curls(g, cx - r * 0.15, cy, r, has("helmet"));

  g.beginPath();
  if (has("cloak")) {
    g.moveTo(cx - D * 0.22, neck);
    g.lineTo(cx + D * 0.18, neck);
    g.lineTo(D, H);
    g.lineTo(0, H);
    g.closePath();
  } else {
    const bw = has("round") ? D : D * 0.8;
    g.roundRect(cx - bw / 2, neck, bw, H - neck, has("round") ? bw * 0.45 : 0.06);
  }
  g.fillStyle = has("tee") ? tee(f.color) : f.color;
  g.fill();
  g.save();
  g.clip();
  pattern(g, f, D, H, neck, false);
  g.restore();
  if (has("headphones")) circle(g, cx, neck, 0.04, "#444");

  circle(g, cx + r * 0.95, cy + r * 0.05, r * 0.24, SKIN);
  circle(g, cx, cy, r, SKIN);
  g.fillStyle = has("buzz") ? "#b59a80" : HAIR;
  g.beginPath();
  g.arc(cx, cy, r, Math.PI * 0.5, Math.PI * 1.55);
  g.fill();
  if (has("beard")) {
    g.fillStyle = HAIR;
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, r * 1.05, Math.PI * 0.05, Math.PI * 0.6);
    g.fill();
    g.beginPath();
    g.ellipse(cx + r * 0.35, cy + r * 0.95, r * 0.6, r * 0.4, 0, 0, Math.PI * 2);
    g.fill();
  }
  if (has("bob") || has("shaggy")) rect(g, cx - r * 1.15, cy - r * 1.1, r * 1.5, r * (has("bob") ? 2.1 : 1.9), HAIR, r * 0.6);
  if (has("puff")) circle(g, cx - r * 0.2, 0.11, 0.11, HAIR);
  if (has("bun")) circle(g, cx - r * 0.7, 0.05, 0.045, HAIR);
  if (has("wrap")) rect(g, cx - r * 1.05, 0, r * 2.0, cy, f.color, r * 0.7);
  if (has("helmet") || has("firehelmet")) {
    g.fillStyle = has("firehelmet") ? "#f4f1e8" : CREAM;
    g.beginPath();
    g.ellipse(cx, cy - r * 0.15, r * 1.2, r * 0.95 + 0.04, 0, Math.PI, 0);
    g.fill();
    if (has("firehelmet")) rect(g, cx - r * 1.9, cy - r * 0.2, r * 2.4, 0.03, "#f4f1e8");
    if (has("rainbow")) drawSticker(g, "rainbow", cx, cy - r * 0.7, 0.085);
  }
  if (has("curls") && has("hood")) circle(g, cx + r * 0.75, cy - r * 0.55, r * 0.3, HAIR);
  if (has("laugh") || has("agape")) circle(g, cx + r * 0.85, cy + r * 0.45, r * 0.18, "#5a1e1e");
  if (has("cap")) {
    g.fillStyle = f.color;
    g.beginPath();
    g.ellipse(cx, cy - r * 0.35, r * 1.05, r * 0.8, 0, Math.PI, 0);
    g.fill();
    rect(g, cx, cy - r * 0.45, r * 1.6, 0.03, shade(f.color));
  }
  if (has("pillbox")) rect(g, cx - r * 0.8, 0, r * 1.6, cy - r * 0.6, shade(f.color), 0.01);
}

/** Veto seen from in front (eyes) or behind (tail up). */
function catEnd(g: CanvasRenderingContext2D, f: Face, H: number, front: boolean): void {
  const cx = CAT_END / 2;
  g.fillStyle = f.color;
  g.beginPath();
  g.ellipse(cx, H * 0.62, CAT_END * 0.4, H * 0.3, 0, 0, Math.PI * 2);
  g.fill();
  circle(g, cx, H * 0.3, H * 0.18, f.color);
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx + s * H * 0.16, H * 0.25);
    g.lineTo(cx + s * H * 0.15, 0);
    g.lineTo(cx + s * H * 0.04, H * 0.14);
    g.fill();
  }
  if (front) for (const s of [-1, 1]) circle(g, cx + s * H * 0.07, H * 0.28, H * 0.035, "#d8c04a");
  else {
    g.strokeStyle = f.color;
    g.lineWidth = 0.035;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(cx, H * 0.8);
    g.quadraticCurveTo(cx + CAT_END * 0.45, H * 0.6, cx + CAT_END * 0.3, H * 0.2);
    g.stroke();
  }
}

/** Veto, side-on, facing +x. A notch out of one ear. */
function cat(g: CanvasRenderingContext2D, f: Face, W: number, H: number): void {
  g.fillStyle = f.color;
  g.beginPath();
  g.ellipse(W * 0.45, H * 0.55, W * 0.3, H * 0.2, 0, 0, Math.PI * 2);
  g.fill();
  for (const x of [0.22, 0.32, 0.58, 0.68]) rect(g, W * x, H * 0.6, 0.035, H * 0.4, f.color);
  circle(g, W * 0.8, H * 0.33, H * 0.18, f.color);
  g.beginPath();
  g.moveTo(W * 0.7, H * 0.25);
  g.lineTo(W * 0.72, 0);
  g.lineTo(W * 0.8, H * 0.18);
  g.moveTo(W * 0.84, H * 0.18);
  g.lineTo(W * 0.93, 0.01);
  g.lineTo(W * 0.95, H * 0.28);
  g.fill();
  g.save();
  g.globalCompositeOperation = "destination-out";
  circle(g, W * 0.735, H * 0.08, H * 0.05, "#000");
  g.restore();
  g.strokeStyle = f.color;
  g.lineWidth = 0.035;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(W * 0.17, H * 0.5);
  g.quadraticCurveTo(W * 0.02, H * 0.45, W * 0.05, H * 0.1);
  g.stroke();
  circle(g, W * 0.86, H * 0.3, H * 0.035, "#d8c04a");
}

/** A darker tone of a hex colour. */
function shade(hex: string, k = 0.65): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [16, 8, 0].map((s) => Math.round(((n >> s) & 255) * k));
  return `rgb(${c.join(",")})`;
}
