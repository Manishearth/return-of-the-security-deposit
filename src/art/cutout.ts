import type { Cue, Face, Figure } from "../game/types";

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

/** Seated or crouched figures are drawn at this fraction of standing height. */
export const SITTING = 0.6;

export type Pose = Pick<Figure, "sitting" | "scarf">;

/** Card size in metres. */
export function cardSize(face: Face, pose: Pose = {}): [w: number, h: number] {
  return [face.width, face.height * (pose.sitting && !face.cat ? SITTING : 1)];
}

/**
 * One side of a figure's card. The back is the same outline mirrored, with
 * the back of the head and no face, so which way someone is turned reads
 * from anywhere.
 */
export function drawCutout(face: Face, side: "front" | "back", pose: Pose = {}): HTMLCanvasElement {
  const [W, H] = cardSize(face, pose);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(W * PX);
  canvas.height = Math.round(H * PX);
  const g = canvas.getContext("2d")!;
  g.scale(PX, PX);
  if (side === "back") {
    g.translate(W, 0);
    g.scale(-1, 1);
  }
  if (face.cat) cat(g, face, W, H);
  else person(g, face, W, H, side === "front", pose.scarf ?? 0);
  return canvas;
}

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

function person(g: CanvasRenderingContext2D, f: Face, W: number, H: number, front: boolean, scarf: number): void {
  const has = (c: Cue): boolean => f.cues.includes(c);
  const r = has("buzz") ? 0.095 : 0.105;
  const above = has("puff") ? 0.2 : has("wrap") ? 0.16 : has("bun") ? 0.08
    : has("helmet") || has("firehelmet") ? 0.06 : has("cap") || has("pillbox") ? 0.04 : 0.01;
  const cx = W / 2;
  const cy = above + r;
  const neck = cy + r + 0.015;

  // Hair that hangs behind the head.
  if (has("long")) rect(g, cx - r * 1.2, cy - r * 0.9, r * 2.4, r * 4, HAIR, r);
  if (has("bob")) rect(g, cx - r * 1.25, cy - r * 1.15, r * 2.5, r * 2.2, HAIR, r * 0.8);
  if (has("shaggy")) rect(g, cx - r * 1.2, cy - r * 1.15, r * 2.4, r * 2.1, HAIR, r * 0.5);
  if (has("hood") && front) circle(g, cx, cy + r * 0.1, r * 1.4, f.color);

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
  g.fillStyle = f.color;
  g.fill();
  g.save();
  g.clip();
  pattern(g, f, W, H, neck, front);
  g.restore();

  // Long hair falls over the shoulders and down the back.
  if (has("long") && !front) rect(g, cx - r * 1.2, cy, r * 2.4, r * 4, HAIR, r);
  if (has("braid") && !front) rect(g, cx - 0.025, cy, 0.05, Math.min(H - cy, 0.75), HAIR, 0.02);
  if (has("headphones")) rect(g, cx - r * 1.3, neck - 0.01, r * 2.6, 0.05, "#444", 0.025);

  // Head: a face with two eyes on the front only; the back of the head on the back.
  circle(g, cx, cy, r, front ? SKIN : has("buzz") ? "#b59a80" : HAIR);
  if (front) {
    if (has("beard")) {
      g.fillStyle = HAIR;
      g.beginPath();
      g.arc(cx, cy, r, 0.1 * Math.PI, 0.9 * Math.PI);
      g.fill();
    }
    if (has("bob") || has("shaggy")) rect(g, cx - r, cy - r, r * 2, r * 0.55, HAIR, r * 0.3);
    for (const dx of [-0.38, 0.38]) {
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
  }
  if (has("cap")) {
    g.fillStyle = f.color;
    g.beginPath();
    g.ellipse(cx, cy - r * 0.35, r * 1.05, r * 0.8, 0, Math.PI, 0);
    g.fill();
    if (front) rect(g, cx - r * 0.9, cy - r * 0.45, r * 1.8, 0.025, shade(f.color));
  }
  if (has("pillbox")) rect(g, cx - r * 0.8, 0, r * 1.6, cy - r * 0.6, shade(f.color), 0.01);

  // Remi's knitting: needles at the chest, the scarf hanging from them, a pink band every forearm.
  if (scarf > 0 && front) {
    const top = neck + 0.16;
    const len = Math.min(scarf, H - top);
    rect(g, cx - 0.06, top, 0.12, len, CREAM);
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

/** Garment patterns, clipped to the body. From docs/art-brief.md, "Telling the twelve apart without colour". */
function pattern(g: CanvasRenderingContext2D, f: Face, W: number, H: number, neck: number, front: boolean): void {
  const has = (c: Cue): boolean => f.cues.includes(c);
  const cx = W / 2;
  const chest = neck + 0.12;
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
