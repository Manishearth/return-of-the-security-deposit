import type { Cue, Face } from "../game/types";
import { CAST, CAST_PPM, type CastEntry } from "./castData";
import { SITTING, type Pose } from "./cutout";
import { drawSticker } from "./stickers";

// The drawn cast: standing reference views cut from the sheets by
// tools/cast.mjs into public/cast, named by opaque face id. Posed drawings do
// not exist yet, so a pose is the standing view cut straight across (seated,
// crouched), plus small flat elements drawn on in code where a moment's cues
// add something the sheet lacks (a harness, the knitting, a handprint). Where
// a moment's clothes are something no sheet shows, there is no drawn card and
// the caller falls back to the procedural cutout.

export type View = "front" | "back" | "right" | "left";
export const VIEWS: View[] = ["front", "back", "right", "left"];

/** One side of a figure: its drawing, size in metres, and where the feet are across it (0..1). */
export interface Side {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  ax: number;
}

const PPM = CAST_PPM;
const OLIVE = "#5d5824";
const OLIVE_DARK = "#48441b";
const PINK = "#F0A3C0";
const CLAY = "#9b8478";
const FLOUR = "#f6f2e8";
const SAWDUST = "#e2cf9e";
const STRAP = "#2b2724";
const ROPE = "#d9b23a";

// ---------------------------------------------------------------- loading

const images = new Map<string, HTMLImageElement>();
const failed = new Set<string>();
let loading: Promise<void> | null = null;

const file = (id: string, key: string, view: View): string => `${id}${key ? `-${key}` : ""}-${view}`;

/** Start loading every drawn view (once). Resolves when all have loaded or failed. */
export function loadCast(): Promise<void> {
  if (loading) return loading;
  // public/cast, beside the page.
  const base = new URL("cast/", document.baseURI).href;
  const all: Promise<void>[] = [];
  for (const [id, variants] of Object.entries(CAST)) {
    for (const key of Object.keys(variants)) {
      for (const view of VIEWS) {
        const name = file(id, key, view);
        const img = new Image();
        img.decoding = "async";
        img.alt = "";
        all.push(
          new Promise<void>((done) => {
            img.onload = () => {
              images.set(name, img);
              done();
            };
            img.onerror = () => {
              failed.add(name);
              done();
            };
          }),
        );
        img.src = `${base}${name}.webp`;
      }
    }
  }
  loading = Promise.all(all).then(() => undefined);
  return loading;
}

// ---------------------------------------------------------------- which drawing

/** Cues added on top of a drawing, in code, in the drawing's flat style. */
const OVERLAYS = new Set<Cue>(["harness", "rope", "handprint", "flour", "knees", "rainbow", "laugh", "agape", "ribs"]);
/** Expressions are drawn over the eyes found on the sheet. */
const FACES = new Set<Cue>(["laugh", "agape"]);

/**
 * The sheet that shows this face dressed as in `pose`, and what to draw on
 * it; null if no sheet shows it (the caller draws the procedural cutout).
 */
export function choose(face: Face, pose: Pose): { key: string; add: Set<Cue> } | null {
  const variants = CAST[face.id];
  if (!variants) return null;
  if (face.cat) return variants[""] ? { key: "", add: new Set() } : null;
  const base = new Set(face.cues);
  const now = new Set(pose.dress ?? face.cues);
  let key = "";
  // Costume sheets: wearing someone else's clothes, or scrubs. Their cues replace the everyday ones.
  if (pose.color && face.id === "stripes" && now.has("cloak")) {
    key = "c";
    for (const c of ["cloak", "clay"] as Cue[]) base.add(c);
    base.delete("stripes");
  } else if (pose.color && face.id === "olive" && now.has("stripes")) {
    key = "b";
    base.add("stripes");
    base.delete("cloak");
  } else if (pose.color) return null;
  else if (face.id === "red" && now.has("scrubs")) {
    key = "b";
    base.add("scrubs");
  } else if (face.id === "navy" && now.has("tee") && !now.has("vest")) {
    key = "b";
    base.add("tee");
    base.delete("vest");
  } else if (face.id === "stripes" && now.has("clay")) {
    key = "b";
    base.add("clay");
  }
  if (!variants[key]) return null;
  const add = new Set<Cue>();
  for (const c of now) {
    if (base.has(c)) continue;
    if (!OVERLAYS.has(c)) return null; // something the sheet cannot show: a T-shirt, a helmet off
    if (FACES.has(c) && !(["front", "right", "left"] as View[]).every((v) => variants[key].views[v].eyes)) return null;
    add.add(c);
  }
  for (const c of base) {
    if (now.has(c)) continue;
    // Thin piping under a climbing harness, or under scrubs that carry their own, is let go; anything else
    // missing (a helmet off, a scarf off) is not on any sheet.
    if (c === "piping" && (now.has("harness") || now.has("scrubs"))) continue;
    return null;
  }
  return { key, add };
}

/** Whether every image of this choice has loaded. */
function ready(id: string, key: string): boolean {
  return VIEWS.every((v) => images.has(file(id, key, v)));
}

/** Whether a drawn figure exists for this face and pose but is still loading. */
export function pending(face: Face, pose: Pose): boolean {
  const c = choose(face, pose);
  if (!c) return false;
  return VIEWS.some((v) => !images.has(file(face.id, c.key, v)) && !failed.has(file(face.id, c.key, v)));
}

// ---------------------------------------------------------------- measuring a drawing

interface Shape {
  /** First row with figure in it. */
  top: number;
  /** Figure extent on a row, or null. */
  row: (y: number) => [number, number] | null;
}
const shapes = new WeakMap<HTMLImageElement | HTMLCanvasElement, Shape>();

function shape(img: HTMLImageElement | HTMLCanvasElement): Shape {
  let s = shapes.get(img);
  if (s) return s;
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  if (img instanceof HTMLImageElement) {
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
  }
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const { data, width, height } = g.getImageData(0, 0, c.width, c.height);
  const rows: ([number, number] | null)[] = [];
  let top = height;
  for (let y = 0; y < height; y++) {
    let a = -1;
    let b = -1;
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 128) {
        if (a < 0) a = x;
        b = x;
      }
    }
    rows.push(a < 0 ? null : [a, b + 1]);
    if (a >= 0 && top === height) top = y;
  }
  s = { top, row: (y) => rows[Math.max(0, Math.min(height - 1, Math.round(y)))] };
  shapes.set(img, s);
  return s;
}

// ---------------------------------------------------------------- the cards

/** Fraction of standing height a pose is drawn at. */
export const heightOf = (face: Face, pose: Pose): number => (face.cat ? 1 : pose.height ?? (pose.sitting ? SITTING : 1));

/**
 * The four drawn sides of a figure as posed, or null (no sheet shows it, or
 * its images have not loaded yet).
 */
export function drawnSides(face: Face, pose: Pose): Record<View, Side> | null {
  const c = choose(face, pose);
  if (!c || !ready(face.id, c.key)) return null;
  const entry = CAST[face.id][c.key];
  const frac = heightOf(face, pose);
  const out = {} as Record<View, Side>;
  for (const view of VIEWS) out[view] = side(face, entry, c.key, view, frac, c.add, pose);
  return out;
}

function side(face: Face, entry: CastEntry, key: string, view: View, frac: number, add: Set<Cue>, pose: Pose): Side {
  const img = images.get(file(face.id, key, view))!;
  const meta = entry.views[view];
  const W = img.naturalWidth;
  const IH = img.naturalHeight;
  // Seated, crouched, kneeling: the standing drawing cut straight across, the top part kept.
  const H = Math.max(1, Math.round(IH * frac));
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!;
  g.drawImage(img, 0, 0, W, H, 0, 0, W, H);

  const s = shape(img);
  const m = (v: number): number => v * PPM; // metres to pixels
  const cx = meta.ax * W;
  const top = s.top;
  const fh = IH - top; // figure height in pixels
  const cut = H < IH - 2;
  const front = view === "front";
  const profile = view === "right" || view === "left";
  /** +1 where the figure faces in a profile (the nose's side of the image), 0 face-on. */
  const ahead = view === "right" ? 1 : view === "left" ? -1 : 0;

  // On the figure only (straps, flour, patches follow the drawn edge).
  const onFigure = (draw: () => void): void => {
    g.save();
    g.globalCompositeOperation = "source-atop";
    draw();
    g.restore();
  };

  if (add.has("ribs")) {
    // Ribbed knit (the cardigan's cue): cream ribs down the garment, on pixels of the garment's own colour only.
    const n = parseInt(face.color.slice(1), 16);
    const want = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    const id = g.getImageData(0, 0, W, H);
    const mask = document.createElement("canvas");
    mask.width = W;
    mask.height = H;
    const mg = mask.getContext("2d")!;
    const md = mg.createImageData(W, H);
    for (let i = 0; i < id.data.length; i += 4) {
      const d = Math.hypot(id.data[i] - want[0], id.data[i + 1] - want[1], id.data[i + 2] - want[2]);
      if (id.data[i + 3] > 128 && d < 70) md.data[i + 3] = 255;
    }
    mg.putImageData(md, 0, 0);
    const ribs = document.createElement("canvas");
    ribs.width = W;
    ribs.height = H;
    const rg = ribs.getContext("2d")!;
    rg.fillStyle = "#EFE3C8";
    for (let x = (cx % m(0.07)) - m(0.006); x < W; x += m(0.07)) rg.fillRect(x, 0, m(0.012), H);
    rg.globalCompositeOperation = "destination-in";
    rg.drawImage(mask, 0, 0);
    g.drawImage(ribs, 0, 0);
  }
  if (add.has("harness")) {
    onFigure(() => {
      const belt = top + fh * 0.47;
      const half = m(profile ? 0.13 : 0.17);
      g.fillStyle = STRAP;
      g.fillRect(cx - half, belt, half * 2, m(0.045));
      // Leg loops, and a belay loop down the front.
      if (profile) g.fillRect(cx - half * 0.7, belt + m(0.1), half * 1.4, m(0.035));
      if (front) {
        for (const dx of [-1, 1]) g.fillRect(cx + dx * m(0.075) - m(0.055), belt + m(0.11), m(0.11), m(0.035));
        g.fillRect(cx - m(0.015), belt, m(0.03), m(0.11));
      }
    });
  }
  if (add.has("rope")) {
    onFigure(() => {
      g.strokeStyle = ROPE;
      g.lineWidth = m(0.035);
      g.lineCap = "round";
      g.beginPath();
      const sh = top + fh * 0.2;
      const hip = top + fh * 0.48;
      if (profile) {
        g.moveTo(cx - ahead * m(0.08), sh);
        g.lineTo(cx + ahead * m(0.1), hip);
      } else {
        g.moveTo(cx - m(0.15), sh);
        g.lineTo(cx + m(0.16), hip);
      }
      g.stroke();
    });
  }
  if (add.has("handprint") && view === "back") {
    onFigure(() => {
      // On the shoulder blade, beside the long hair.
      const x = cx + m(0.12);
      const y = top + fh * 0.27;
      g.fillStyle = CLAY;
      g.beginPath();
      g.ellipse(x, y, m(0.04), m(0.045), 0, 0, Math.PI * 2);
      g.fill();
      for (const [dx, dy, a] of [[-0.05, -0.02, -0.5], [-0.025, -0.07, -0.15], [0.005, -0.08, 0], [0.03, -0.07, 0.15], [0.055, -0.005, 0.7]]) {
        g.save();
        g.translate(x + m(dx), y + m(dy));
        g.rotate(a);
        g.beginPath();
        g.roundRect(-m(0.01), -m(0.025), m(0.02), m(0.05), m(0.01));
        g.fill();
        g.restore();
      }
    });
  }
  if (add.has("flour")) {
    onFigure(() => {
      // Flour to the elbows: the forearms and hands, either side of the body; and on the socks.
      g.fillStyle = FLOUR;
      const y0 = top + fh * 0.41;
      const y1 = top + fh * 0.64;
      for (let y = Math.floor(y0); y < y1; y++) {
        const r = s.row(y);
        if (!r) continue;
        // A ragged top edge, as flour wipes off.
        if (y - y0 < m(0.03) && Math.sin(y * 1.7) + Math.sin(y * 0.6) > (y - y0) / m(0.015) - 1) continue;
        const reach = profile ? m(0.055) : m(0.07);
        if (profile) {
          // The near arm hangs over the body in a profile: a band down its middle.
          g.fillRect(cx - reach, y, reach * 2, 1.5);
        } else {
          g.fillRect(r[0], y, reach, 1.5);
          g.fillRect(r[1] - reach, y, reach, 1.5);
        }
      }
      g.fillRect(0, IH - m(0.07), W, m(0.07));
    });
  }
  if (add.has("knees") && (front || profile)) {
    onFigure(() => {
      g.fillStyle = SAWDUST;
      // Kneeling or crouched, the knees are at the cut; standing, two thirds of the way down the legs.
      const y = cut ? H - m(0.09) : top + fh * 0.72;
      const h = m(0.09);
      if (profile) g.fillRect(cx + ahead * m(0.02) - m(0.07), y, m(0.14), h);
      else for (const dx of [-1, 1]) g.fillRect(cx + dx * m(0.1) - m(0.08), y, m(0.16), h);
    });
  }
  if (add.has("rainbow") && view !== "back") {
    // The rainbow sticker on the bike helmet.
    const r = s.row(top + m(0.06));
    const x = profile ? cx + ahead * m(0.01) : r ? (r[0] + r[1]) / 2 : cx;
    g.save();
    g.scale(PPM, PPM);
    drawSticker(g, "rainbow", x / PPM, (top + m(0.05)) / PPM, 0.08);
    g.restore();
  }
  // Johanne's winged badge, on the front of the cap, in every moment that has it (the sheet's cap is plain).
  if (face.id === "sky" && front && (pose.dress ?? face.cues).includes("wings")) {
    const r = s.row(top + m(0.04));
    const x = r ? (r[0] + r[1]) / 2 : cx;
    g.save();
    g.scale(PPM, PPM);
    drawSticker(g, "wings", x / PPM, (top + m(0.045)) / PPM, 0.07);
    g.restore();
  }
  // Laughing (eyes screwed shut, mouth open) or agape (mouth open), over the sheet's dot eyes.
  const laugh = add.has("laugh");
  if ((laugh || add.has("agape")) && meta.eyes && view !== "back") {
    const pts = meta.eyes.map(([x, y]) => [x * W, y * IH] as const);
    const px = g.getImageData(0, 0, W, H).data;
    const at = (x: number, y: number): [number, number, number] | null => {
      const i = (Math.round(y) * W + Math.round(x)) * 4;
      if (x < 0 || y < 0 || x >= W || y >= H || px[i + 3] < 250) return null;
      const c: [number, number, number] = [px[i], px[i + 1], px[i + 2]];
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 70 ? c : null;
    };
    onFigure(() => {
      for (const [ex, ey] of pts) {
        if (laugh) {
          // The skin beside the eye, painted over the dot.
          const out = profile ? -ahead : ex < cx ? -1 : 1;
          const skin = at(ex + out * m(0.02), ey) ?? at(ex, ey + m(0.022)) ?? at(ex, ey - m(0.02));
          if (skin) {
            g.fillStyle = `rgb(${skin.join(",")})`;
            g.beginPath();
            g.arc(ex, ey, m(0.011), 0, Math.PI * 2);
            g.fill();
          }
          g.strokeStyle = "#1f1b16";
          g.lineWidth = m(0.006);
          g.lineCap = "round";
          g.beginPath();
          g.arc(ex, ey + m(0.004), m(0.009), Math.PI * 1.15, Math.PI * 1.85);
          g.stroke();
        }
      }
      // The mouth, open (lower in a full beard, where the sheet draws it).
      const drop = m(face.cues.includes("beard") ? 0.075 : 0.052);
      g.fillStyle = "#5a1e1e";
      g.beginPath();
      if (profile) g.ellipse(pts[0][0] + ahead * m(0.028), pts[0][1] + drop, m(0.011), m(laugh ? 0.014 : 0.012), 0, 0, Math.PI * 2);
      else {
        const mx = (pts[0][0] + (pts[1] ?? pts[0])[0]) / 2;
        g.ellipse(mx, pts[0][1] + drop, m(0.02), m(laugh ? 0.017 : 0.014), 0, 0, Math.PI * 2);
      }
      g.fill();
    });
  }
  // Remi's knitting, drawn to its length for the moment from where the sheet's hung.
  const scarf = pose.scarf ?? 0;
  if (meta.knit && scarf > 0) {
    const k = meta.knit;
    const kw = Math.min(m(0.085), m(k.w));
    const x = k.x * W - kw / 2;
    const y = k.y * IH + m(0.03);
    const len = Math.min(m(scarf), H - y);
    if (len > 0) {
      g.fillStyle = OLIVE;
      g.fillRect(x, y, kw, len);
      g.fillStyle = OLIVE_DARK;
      g.fillRect(x + kw * 0.72, y, kw * 0.28, len);
      // A pink band every forearm of length.
      g.fillStyle = PINK;
      for (let d = m(0.28); d < len; d += m(0.3)) g.fillRect(x, y + d, kw, m(0.025));
    }
  }
  return { canvas, w: W / PPM, h: H / PPM, ax: meta.ax };
}

// ---------------------------------------------------------------- the notebook's likeness

/**
 * A head-and-shoulders crop of the drawn front view, every face at one scale
 * (so a head looks as big as it is). Null while the drawing loads, or where
 * there is no sheet.
 */
export function drawnHead(face: Face, out: HTMLCanvasElement): boolean {
  // Everyday clothes, with what is drawn on in code (Johanne's winged badge).
  const sides = drawnSides(face, {});
  if (!sides) return false;
  headCrop(sides.front.canvas, PPM, out);
  return true;
}

/** Crop a standing front drawing at `ppm` to head and shoulders on `out`, centred on the head. */
export function headCrop(src: HTMLImageElement | HTMLCanvasElement, ppm: number, out: HTMLCanvasElement): void {
  const g = out.getContext("2d")!;
  g.clearRect(0, 0, out.width, out.height);
  // A window 0.62 m wide, as tall as the output's aspect, from just above the top of the head.
  const winW = 0.62 * ppm;
  const winH = (winW * out.height) / out.width;
  const s = shape(src);
  const r = s.row(s.top + 0.12 * ppm);
  const cx = r ? (r[0] + r[1]) / 2 : src.width / 2;
  const y0 = s.top - 0.03 * ppm;
  g.imageSmoothingQuality = "high";
  g.drawImage(src, cx - winW / 2, y0, winW, winH, 0, 0, out.width, out.height);
}
