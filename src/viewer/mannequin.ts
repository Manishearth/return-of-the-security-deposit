import * as THREE from "three";
import { drawSticker } from "../art/stickers";
import { deposit } from "../game/deposit";
import { growAt } from "../game/enlarge";
import { SKIN } from "../game/house";
import { built, type Cue, type Face, type Figure, type Moment, type Prop, type Vec3 } from "../game/types";
import type { CardMaterial } from "./figures";
import { readSwitches } from "./looks";
import { SHAPES as PROP_SHAPES } from "./shapes";
import { EARLY } from "./poses/early";
import { LATE } from "./poses/late";
import { MIDDLE } from "./poses/middle";
import { HANG, LAP, type Arm, type FloorLeg, type Pose, type PoseTable } from "./poses/model";

// `?fig=3d`: each person as a jointed low-poly mannequin, a painted card or
// folded-paper figure built in code, instead of the drawn cutouts. Postures
// come from the figure flags the game already gives (sitting, height) and
// the per-moment tables in ./poses.
//
// Every figure is one merged mesh (posed once: scenes are frozen), drawn with
// one shared material over one shared painted atlas (garment patterns, faces,
// hair, stickers), plus one shared translucent paper-rim hull. Colours are
// flat; light is two tones from a fixed key, as the house is painted, with a
// cool shadow tone, a little paper grain and a soft paper edge; the per-look
// figure tint is the card kit's own uniform. Nothing here names a person:
// looks are keyed by face id (a colour) and by cue.
//
// Everything the cutouts carry is carried here too: every Cue, the knitting's
// length, someone else's clothes, and what the scene data draws round a body
// (the wet look's drops, a foil blanket), which the mannequin draws on itself.

const DEG = Math.PI / 180;
const INK = "#1f1b16";
const CREAM = "#efe3c8";
const BRASS = "#c8a64a";
const CLAY = "#8f7f76";
const WHITE = "#ffffff";
const FLOUR = "#f6f2e8";
const SAWDUST = "#e2cf9e";
// A climbing rope: an orange sheath with a grey fleck, clear of every figure's colour (and of the yellow figure's).
const ROPE = "#e0812e";
const ROPE_FLECK = "#8e939a";
// Harness webbing: dark grey, edged in a lighter grey; carabiners bare aluminium.
const STRAP = "#3a3f47";
const STRAP_EDGE = "#9aa0a8";
const ALLOY = "#c9ccd1";
const KNIT_OLIVE = "#585A20";
const KNIT_PINK = "#F0A3C0";
const DROP = "#e4eef0";

/** `?q=low`: a half-size atlas, coarser shapes and no rim hull. */
const LOW = readSwitches().quality === "low";

// ---------------------------------------------------------------- the painted atlas

const TILE = LOW ? 64 : 128;
const COLS = 8;
const ROWS = 16;
const INSET = 1.5 / TILE;

let atlasCanvas: HTMLCanvasElement | null = null;
let atlasTexture: THREE.CanvasTexture | null = null;
const tiles = new Map<string, number>();

function atlas(): { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture } {
  if (!atlasCanvas || !atlasTexture) {
    atlasCanvas = document.createElement("canvas");
    atlasCanvas.width = TILE * COLS;
    atlasCanvas.height = TILE * ROWS;
    atlasTexture = new THREE.CanvasTexture(atlasCanvas);
    atlasTexture.colorSpace = THREE.SRGBColorSpace;
    atlasTexture.generateMipmaps = false;
    atlasTexture.minFilter = THREE.LinearFilter;
    tile("plain", (g) => fill(g, WHITE));
  }
  return { canvas: atlasCanvas, texture: atlasTexture };
}

type Draw = (g: CanvasRenderingContext2D) => void;

/** A tile of the atlas, painted once by `draw` in a unit square (x round the part, front at 0.5; y down from its top). */
function tile(key: string, draw: Draw): number {
  const known = tiles.get(key);
  if (known !== undefined) return known;
  const i = tiles.size;
  if (i >= COLS * ROWS) return 0;
  tiles.set(key, i);
  paintTile(i, draw);
  return i;
}

function paintTile(i: number, draw: Draw): void {
  const { canvas, texture } = atlas();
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
}

// ---- painted skins (handoff/out/06/a, registered to these tiles: public/cast/skins/<face id>-face[-glad|-alarm].webp
// and <face id>-hair.webp, 128 px), drawn only with `?skin=painted`. Not the default: seen in the game at a figure's
// size, the painted faces read worse than the code's (small low-contrast eyes with no catch-light, no cheeks, almost
// nothing left of the features on the darker skins), and the painted hair is indistinguishable from flat at that size.

const SKINS = new URLSearchParams(typeof location === "undefined" ? "" : location.search).get("skin") === "painted";
/** People with painted skins, by face id (the cat and the firefighter have none). */
const SKINNED = new Set(["teal", "rust", "mustard", "stripes", "pink", "violet", "navy", "olive", "red", "sky", "green", "yellow", "grey"]);
const skinImages = new Map<string, HTMLImageElement>();
/** Tiles drawn before their painting arrived, redrawn when it does. */
const waiting = new Map<string, { i: number; draw: Draw }[]>();
function skinImage(name: string): HTMLImageElement {
  let img = skinImages.get(name);
  if (!img) {
    img = new Image();
    img.onload = () => {
      for (const w of waiting.get(name) ?? []) paintTile(w.i, w.draw);
      waiting.delete(name);
    };
    img.src = new URL(`cast/skins/${name}.webp`, document.baseURI).href;
    skinImages.set(name, img);
  }
  return img;
}
/** A painted tile drawn by `draw` (given the painting once it has loaded, null before), redrawn when it loads. */
function skinned(key: string, name: string, draw: (g: CanvasRenderingContext2D, img: HTMLImageElement | null) => void): Paint {
  const img = skinImage(name);
  const d: Draw = (g) => draw(g, img.complete && img.naturalWidth ? img : null);
  return {
    c: WHITE,
    t: key,
    draw: (g) => {
      d(g);
      if (!(img.complete && img.naturalWidth)) {
        const i = tiles.get(key);
        if (i !== undefined) waiting.set(name, [...(waiting.get(name) ?? []), { i, draw: d }]);
      }
    },
  };
}

const fill = (g: CanvasRenderingContext2D, c: string, x = 0, y = 0, w = 1, h = 1): void => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};
const dot = (g: CanvasRenderingContext2D, c: string, x: number, y: number, r: number): void => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
};
const oval = (g: CanvasRenderingContext2D, c: string, x: number, y: number, rx: number, ry: number): void => {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
};
const line = (g: CanvasRenderingContext2D, c: string, w: number, pts: [number, number][], dash: number[] = []): void => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.lineCap = "round";
  g.setLineDash(dash);
  g.beginPath();
  pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  g.setLineDash([]);
};
const zigzag = (g: CanvasRenderingContext2D, c: string, y: number, amp: number, n: number, w: number): void => {
  const pts: [number, number][] = [];
  for (let k = 0; k <= n * 2; k++) pts.push([k / (n * 2), y + (k % 2 ? amp : -amp)]);
  line(g, c, w, pts);
};

/** A part's paint: a vertex colour multiplied with an atlas tile (white tiles take the colour as is). `keep`: never darkened when wet (skin, water). */
interface Paint {
  c: string;
  t: string;
  draw?: Draw;
  keep?: boolean;
}
const flat = (c: string): Paint => ({ c, t: "plain" });
const kept = (c: string): Paint => ({ c, t: "plain", keep: true });
const painted = (t: string, draw: Draw): Paint => ({ c: WHITE, t, draw });

/** A T-shirt: the colour washed pale, as the cutouts draw it. */
function pale(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [16, 8, 0].map((s) => Math.round(((n >> s) & 255) * 0.45 + 235 * 0.55));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
/** A darker tone of a hex colour. */
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [16, 8, 0].map((s) => Math.round(((n >> s) & 255) * k));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

// ---- garments

function ribs(g: CanvasRenderingContext2D, base: string, rib: string, n = 18): void {
  fill(g, base);
  for (let k = 0; k < n; k++) fill(g, rib, (k + 0.5) / n - 0.007, 0, 0.014, 1);
}
function stripes(g: CanvasRenderingContext2D, a: string, b: string, n: number, from = 0): void {
  fill(g, a);
  for (let k = 0; k < n; k++) if ((k + from) % 2) fill(g, b, 0, k / n, 1, 1 / n);
}
function dots(g: CanvasRenderingContext2D, base: string, spot: string, cols = 16): void {
  fill(g, base);
  g.fillStyle = spot;
  for (let r = 0; r < 7; r++)
    for (let k = 0; k < cols; k++) {
      g.beginPath();
      g.ellipse((k + (r % 2) * 0.5) / cols, (r + 0.5) / 7, 0.24 / cols, 0.024, 0, 0, Math.PI * 2);
      g.fill();
    }
}
/** Gingham: a light ground, single bands in a mid tone, and the crossings dark, in big checks. */
function gingham(g: CanvasRenderingContext2D, base: string, dark: string, n = 7): void {
  fill(g, base);
  g.globalAlpha = 0.5;
  for (let k = 0; k < n; k++) {
    fill(g, dark, (k + 0.25) / n, 0, 0.5 / n, 1);
    fill(g, dark, 0, (k + 0.25) / n, 1, 0.5 / n);
  }
  g.globalAlpha = 1;
}
function flour(g: CanvasRenderingContext2D, spots: [number, number, number][]): void {
  g.globalAlpha = 0.85;
  for (const [x, y, r] of spots) {
    dot(g, "#f2ead8", x, y, r);
    dot(g, "#f2ead8", x + r * 0.7, y + r * 0.4, r * 0.6);
  }
  g.globalAlpha = 1;
}

// ---- faces and hair

interface FaceMarks {
  glasses?: boolean;
  freckles?: boolean;
  beard?: string;
  mouth?: "agape" | "laugh";
  child?: boolean;
}

/**
 * The face, painted on a mask over the front of the head (130 degrees across, from the brow to under the chin), so it
 * gets a whole tile: eyes with a catch-light, brows, a little colour in the cheeks, a mouth. Drawn in degrees.
 */
const FACE_PHI = 130;
const FACE_THETA: [number, number] = [32, 140];
function faceTile(skin: string, brow: string, f: FaceMarks, id?: string): Paint {
  const key = `face:${skin}:${brow}:${f.glasses ? "g" : ""}${f.freckles ? "f" : ""}${f.beard ?? ""}${f.mouth ?? ""}${f.child ? "c" : ""}`;
  if (SKINS && id && SKINNED.has(id)) {
    const name = `${id}-face${f.mouth === "laugh" ? "-glad" : f.mouth === "agape" ? "-alarm" : ""}`;
    return skinned(`p${key}:${id}`, name, (g, img) => {
      if (!img) return codeFace(g, skin, brow, f);
      g.drawImage(img, 0, 0, 1, 1);
      if (f.glasses) glasses(g);
    });
  }
  return painted(key, (g) => codeFace(g, skin, brow, f));
}

/** Round glasses over the eyes, in the face tile's frame. */
function glasses(g: CanvasRenderingContext2D): void {
  g.save();
  g.translate(0.5, -FACE_THETA[0] / (FACE_THETA[1] - FACE_THETA[0]));
  g.scale(1 / FACE_PHI, 1 / (FACE_THETA[1] - FACE_THETA[0]));
  const eyeX = 19;
  const eyeY = 93;
  g.strokeStyle = "#3a3026";
  g.lineWidth = 2.6;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(s * eyeX, eyeY, 10.5, 10.5 * 0.8, 0, 0, Math.PI * 2);
    g.stroke();
  }
  line(g, "#3a3026", 2.2, [[-eyeX + 10.5, eyeY - 1], [eyeX - 10.5, eyeY - 1]]);
  g.restore();
}

function codeFace(g: CanvasRenderingContext2D, skin: string, brow: string, f: FaceMarks): void {
  {
    fill(g, skin);
    g.save();
    // x: degrees round from the front; y: degrees down from the top of the head. The head is taller than it is wide:
    // round marks are drawn squat to come out round.
    g.translate(0.5, -FACE_THETA[0] / (FACE_THETA[1] - FACE_THETA[0]));
    g.scale(1 / FACE_PHI, 1 / (FACE_THETA[1] - FACE_THETA[0]));
    const sq = 0.8;
    const eyeY = 93;
    const eyeX = f.child ? 20 : 19;
    const lum = (() => {
      const n = parseInt(skin.slice(1), 16);
      return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
    })();
    // Cheeks: a warm flush, stronger on pale skin.
    g.globalAlpha = lum > 0.5 ? 0.28 : 0.18;
    for (const s of [-1, 1]) oval(g, lum > 0.5 ? "#e0806e" : "#a0483a", s * 28, 106, 7, 7 * sq);
    g.globalAlpha = 1;
    if (f.freckles) for (const [x, y] of [[-12, 101], [-9, 104], [-15, 104], [12, 101], [9, 104], [15, 104], [-6, 100], [6, 100]]) oval(g, "#b9734e", x, y, 1.1, 1.1 * sq);
    if (f.beard) {
      g.fillStyle = f.beard;
      g.beginPath();
      g.moveTo(-50, 96);
      g.quadraticCurveTo(-40, 112, -14, 108);
      g.quadraticCurveTo(0, 104, 14, 108);
      g.quadraticCurveTo(40, 112, 50, 96);
      g.lineTo(60, 150);
      g.lineTo(-60, 150);
      g.fill();
    }
    // Brows, in the hair's colour.
    for (const s of [-1, 1]) line(g, brow, 3.4, [[s * (eyeX - 7), 80], [s * eyeX, 77.5], [s * (eyeX + 7), 80.5]]);
    if (f.mouth === "laugh") {
      // Eyes screwed shut: arcs bowed up.
      for (const s of [-1, 1]) line(g, INK, 3, [[s * eyeX - 6.5, eyeY + 2], [s * eyeX, eyeY - 3.5], [s * eyeX + 6.5, eyeY + 2]]);
    } else {
      const r = f.child ? 6 : 5.2;
      for (const s of [-1, 1]) {
        oval(g, INK, s * eyeX, eyeY, r, r * 1.3 * sq);
        oval(g, "#fbf6ec", s * eyeX + 1.6, eyeY - 2, 1.6, 1.6 * sq);
      }
    }
    if (f.glasses) {
      g.strokeStyle = "#3a3026";
      g.lineWidth = 2.6;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(s * eyeX, eyeY, 10.5, 10.5 * sq, 0, 0, Math.PI * 2);
        g.stroke();
      }
      line(g, "#3a3026", 2.2, [[-eyeX + 10.5, eyeY - 1], [eyeX - 10.5, eyeY - 1]]);
    }
    const lip = f.beard ? "#4a2420" : lum > 0.5 ? "#9a4a40" : "#4a2420";
    if (f.mouth === "laugh") {
      g.fillStyle = "#5a1e1e";
      g.beginPath();
      g.moveTo(-11, 113);
      g.quadraticCurveTo(0, 116, 11, 113);
      g.quadraticCurveTo(0, 132, -11, 113);
      g.fill();
    } else if (f.mouth === "agape") oval(g, "#5a1e1e", 0, 118, 6.5, 9 * sq);
    else line(g, lip, 3, [[-8, 114], [0, 117], [8, 114]]);
    g.restore();
  }
}

type Hair = "short" | "buzz" | "bob" | "long" | "shaggy" | "curls" | "sleek";

function hairTile(style: Hair, c: string, id?: string): Paint {
  if (SKINS && id && SKINNED.has(id)) {
    // The head of hair's shape in code, painted with the person's own hair.
    return skinned(`phair:${style}:${c}:${id}`, `${id}-hair`, (g, img) => {
      hairShape(g, style, c);
      if (!img) return;
      g.globalCompositeOperation = "source-atop";
      g.drawImage(img, 0, 0, 1, 1);
      g.globalCompositeOperation = "source-over";
    });
  }
  return painted(`hair:${style}:${c}`, (g) => hairShape(g, style, c));
}

function hairShape(g: CanvasRenderingContext2D, style: Hair, c: string): void {
  {
    g.fillStyle = c;
    const back = (to: number): void => {
      fill(g, c, 0, 0, 0.3, to);
      fill(g, c, 0.7, 0, 0.3, to);
    };
    switch (style) {
      case "short":
      case "sleek":
        fill(g, c, 0, 0, 1, 0.36);
        back(0.6);
        fill(g, c, 0.3, 0, 0.05, 0.47);
        fill(g, c, 0.65, 0, 0.05, 0.47);
        break;
      case "buzz":
        fill(g, c, 0, 0, 1, 0.33);
        back(0.52);
        break;
      case "curls":
        fill(g, c, 0, 0, 1, 0.34);
        back(0.56);
        for (let k = 0; k <= 24; k++) {
          const x = k / 24;
          dot(g, c, x, x > 0.3 && x < 0.7 ? 0.35 : 0.57, 0.035);
        }
        break;
      case "bob":
        fill(g, c, 0, 0, 1, 0.8);
        g.clearRect(0.36, 0.37, 0.28, 1);
        // A blunt fringe.
        fill(g, c, 0.36, 0.3, 0.28, 0.09);
        break;
      case "long":
        fill(g, c);
        g.clearRect(0.37, 0.33, 0.26, 1);
        break;
      case "shaggy":
        fill(g, c, 0, 0, 1, 0.74);
        g.clearRect(0.36, 0.34, 0.28, 1);
        for (let k = 0; k < 16; k++) {
          const x = k / 16;
          if (x > 0.34 && x < 0.66) continue;
          g.beginPath();
          g.moveTo(x, 0.73);
          g.lineTo(x + 1 / 32, 0.86);
          g.lineTo(x + 1 / 16, 0.73);
          g.fill();
        }
        for (let k = 0; k < 6; k++) {
          g.beginPath();
          g.moveTo(0.36 + k * 0.047, 0.33);
          g.lineTo(0.383 + k * 0.047, 0.43);
          g.lineTo(0.406 + k * 0.047, 0.33);
          g.fill();
        }
        break;
    }
  }
}

/** A sticker from the house's sticker set, alone on a tile (transparent round it), for a decal. */
const stickerTile = (name: string): Paint => painted(`sticker:${name}`, (g) => drawSticker(g, name, 0.5, 0.5, 0.92));

// ---------------------------------------------------------------- shared shapes

function cylinder(seg: number, rows: number, open: boolean): THREE.BufferGeometry {
  // thetaStart PI puts the front (+z) at u = 0.5; y from 0 to 1.
  const g = new THREE.CylinderGeometry(1, 1, 1, seg, rows, open, Math.PI);
  g.translate(0, 0.5, 0);
  return g;
}
// phiStart -PI/2 puts the front (+z) at u = 0.5.
const sphere = (w: number, h: number): THREE.BufferGeometry => new THREE.SphereGeometry(1, w, h, -Math.PI / 2);

let shapes: ReturnType<typeof makeShapes> | null = null;
function makeShapes() {
  const q = LOW ? 0.7 : 1;
  const n = (k: number): number => Math.max(4, Math.round(k * q));
  return {
    limb: cylinder(n(10), 3, true),
    skirt: cylinder(n(16), 1, true),
    head: sphere(n(18), n(13)),
    small: sphere(n(9), n(7)),
    bead: sphere(6, 4),
    /** The face mask over the front of the head (see faceTile). */
    face: new THREE.SphereGeometry(1, n(12), n(10), (90 - FACE_PHI / 2) * DEG, FACE_PHI * DEG, FACE_THETA[0] * DEG, (FACE_THETA[1] - FACE_THETA[0]) * DEG),
    box: new THREE.BoxGeometry(1, 1, 1),
    plane: new THREE.PlaneGeometry(1, 1),
    cols: n(18),
  };
}
const shape = () => (shapes ??= makeShapes());

// ---------------------------------------------------------------- merging parts into one mesh

const v3 = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** `w` less its part along unit `n`. */
const orth = (w: THREE.Vector3, n: THREE.Vector3): THREE.Vector3 => w.clone().sub(n.clone().multiplyScalar(w.dot(n)));

/** One ring of a loft: centre, side and front axes (unit), radii along them, and the arc it spans (radians round from the front towards +x). */
interface Ring {
  c: THREE.Vector3;
  x: THREE.Vector3;
  z: THREE.Vector3;
  rx: number;
  rz: number;
  from?: number;
  to?: number;
}

class Mesher {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  frame = new THREE.Matrix4();
  /** Wet: every colour but skin and water darkened and cooled by this. */
  wet: THREE.Color | null = null;
  private m = new THREE.Matrix4();
  private nm = new THREE.Matrix3();
  private p = new THREE.Vector3();
  private n = new THREE.Vector3();
  private c = new THREE.Color();

  private start(paint: Paint): [number, number] {
    const t = tile(paint.t, paint.draw ?? ((g) => fill(g, WHITE)));
    this.c.set(paint.c);
    if (this.wet && !paint.keep) this.c.multiply(this.wet);
    return [t % COLS, Math.floor(t / COLS)];
  }

  private vertex(p: THREE.Vector3, n: THREE.Vector3, ox: number, oy: number, tu: number, ty: number): void {
    this.pos.push(p.x, p.y, p.z);
    this.nor.push(n.x, n.y, n.z);
    this.col.push(this.c.r, this.c.g, this.c.b);
    this.uv.push((ox + INSET + tu * (1 - 2 * INSET)) / COLS, 1 - (oy + INSET + ty * (1 - 2 * INSET)) / ROWS);
  }

  /** A shape placed by `local` (in the current frame); `warp` reshapes it in its own space first. */
  add(geo: THREE.BufferGeometry, local: THREE.Matrix4, paint: Paint, warp?: (p: THREE.Vector3) => void): void {
    this.m.multiplyMatrices(this.frame, local);
    this.nm.getNormalMatrix(this.m);
    const P = geo.attributes.position;
    const N = geo.attributes.normal;
    const U = geo.attributes.uv;
    const base = this.pos.length / 3;
    const [ox, oy] = this.start(paint);
    for (let i = 0; i < P.count; i++) {
      this.p.fromBufferAttribute(P, i);
      if (warp) warp(this.p);
      this.p.applyMatrix4(this.m);
      this.n.fromBufferAttribute(N, i).applyMatrix3(this.nm).normalize();
      this.vertex(this.p, this.n, ox, oy, U.getX(i), 1 - U.getY(i));
    }
    const I = geo.index;
    if (I) for (let i = 0; i < I.count; i++) this.idx.push(base + I.getX(i));
    else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
  }

  /**
   * A skin over rings, top to bottom: the tile runs round each ring (u, from `from` to `to`) and down the rings (by
   * length). A closed ring runs from the back round by -x to the front (u 0.5) and +x, as the round parts do.
   */
  loft(rings: Ring[], paint: Paint, cols = shape().cols): void {
    const [ox, oy] = this.start(paint);
    this.nm.getNormalMatrix(this.frame);
    const base = this.pos.length / 3;
    const along = [0];
    for (let i = 1; i < rings.length; i++) along.push(along[i - 1] + rings[i].c.distanceTo(rings[i - 1].c) + 1e-6);
    const total = along[along.length - 1] || 1;
    const p = this.p;
    const n = this.n;
    rings.forEach((r, i) => {
      const from = r.from ?? -Math.PI;
      const to = r.to ?? Math.PI;
      for (let j = 0; j <= cols; j++) {
        const f = j / cols;
        const a = from + (to - from) * f;
        const s = Math.sin(a);
        const k = Math.cos(a);
        p.copy(r.c).addScaledVector(r.x, s * r.rx).addScaledVector(r.z, k * r.rz).applyMatrix4(this.frame);
        n.copy(r.x).multiplyScalar(s / Math.max(r.rx, 1e-4)).addScaledVector(r.z, k / Math.max(r.rz, 1e-4)).applyMatrix3(this.nm).normalize();
        this.vertex(p, n, ox, oy, f, along[i] / total);
      }
    });
    const w = cols + 1;
    for (let i = 0; i + 1 < rings.length; i++)
      for (let j = 0; j < cols; j++) {
        const a = base + i * w + j;
        this.idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
  }

  /** A tapered, elliptical limb from a to b; its front (u = 0.5) turned towards `front`. */
  seg(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, paint: Paint, o: { depth?: number; front?: THREE.Vector3; bulge?: number; geo?: THREE.BufferGeometry } = {}): void {
    const y = b.clone().sub(a);
    const len = y.length();
    if (len < 1e-5) return;
    y.divideScalar(len);
    const f = (o.front ?? v3(0, 0, 1)).clone();
    let z = orth(f, y);
    if (z.lengthSq() < 1e-6) z = orth(Math.abs(y.y) < 0.9 ? v3(0, 1, 0) : v3(0, 0, 1), y);
    z.normalize();
    const x = y.clone().cross(z);
    const d = o.depth ?? 1;
    const m = new THREE.Matrix4().makeBasis(x.multiplyScalar(ra), y.multiplyScalar(len), z.multiplyScalar(ra * d)).setPosition(a);
    const k = rb / ra;
    const bulge = (o.bulge ?? 0) / ra;
    this.add(o.geo ?? shape().limb, m, paint, (p) => {
      const s = 1 + (k - 1) * p.y + bulge * Math.sin(Math.PI * p.y);
      p.x *= s;
      p.z *= s;
    });
  }

  ball(c: THREE.Vector3, r: THREE.Vector3, paint: Paint, o: { rot?: THREE.Matrix4; geo?: THREE.BufferGeometry; warp?: (p: THREE.Vector3) => void } = {}): void {
    const m = new THREE.Matrix4().makeScale(r.x, r.y, r.z);
    if (o.rot) m.premultiply(o.rot);
    m.premultiply(new THREE.Matrix4().makeTranslation(c.x, c.y, c.z));
    this.add(o.geo ?? shape().small, m, paint, o.warp);
  }

  box(c: THREE.Vector3, size: THREE.Vector3, paint: Paint, rot?: THREE.Matrix4): void {
    const m = new THREE.Matrix4().makeScale(size.x, size.y, size.z);
    if (rot) m.premultiply(rot);
    m.premultiply(new THREE.Matrix4().makeTranslation(c.x, c.y, c.z));
    this.add(shape().box, m, paint);
  }

  /** A flat sticker `size` across at `c`, facing `normal`, upright towards `up`. */
  decal(c: THREE.Vector3, normal: THREE.Vector3, up: THREE.Vector3, size: number, paint: Paint): void {
    const z = normal.clone().normalize();
    const y = orth(up, z).normalize();
    const x = y.clone().cross(z);
    const m = new THREE.Matrix4().makeBasis(x.multiplyScalar(size), y.multiplyScalar(size), z).setPosition(c);
    this.add(shape().plane, m, paint);
  }

  /** Runs `draw` with parts placed in `frame` (relative to the current one). */
  within(frame: THREE.Matrix4, draw: () => void): void {
    const keep = this.frame.clone();
    this.frame.multiply(frame);
    draw();
    this.frame.copy(keep);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Rings along a path of centres, each `rx` by `rz`, their side axis `side` and front `front` squared to the path. */
function ringsAlong(pts: THREE.Vector3[], rx: number[], rz: number[], side: (i: number) => THREE.Vector3, front: (i: number) => THREE.Vector3, arc?: (i: number) => [number, number]): Ring[] {
  return pts.map((c, i) => {
    const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
    const x = orth(side(i), t).normalize();
    let z = orth(orth(front(i), t), x);
    if (z.lengthSq() < 1e-6) {
      z = t.clone().cross(x);
      if (z.y < 0) z.negate();
    }
    z.normalize();
    const [from, to] = arc ? arc(i) : [-Math.PI, Math.PI];
    return { c, x, z, rx: rx[i], rz: rz[i], from, to };
  });
}

// ---------------------------------------------------------------- pose model

/** Per-moment postures, by scene id and figure id. Everything else comes from the figure's flags. */
const POSES: PoseTable = { ...EARLY, ...MIDDLE, ...LATE };

/**
 * The scene's own hands (Prop.body: a figure's hand drawn as a box for the cutouts): where each figure's hands are,
 * an elbow's place where the data gives one, and a hand's colour when it is gloved.
 */
interface DataHands {
  at: [Vec3 | null, Vec3 | null];
  elbow: [Vec3 | null, Vec3 | null];
  color: [string | null, string | null];
  feet: [string | null, string | null];
}
const handCache = new WeakMap<Moment, Map<string, DataHands>>();
function handsIn(moment: Moment): Map<string, DataHands> {
  let out = handCache.get(moment);
  if (out) return out;
  out = new Map();
  for (const p of moment.props) {
    const h = p.body;
    if (!h || h === true) continue;
    let e = out.get(h.figure);
    if (!e) out.set(h.figure, (e = { at: [null, null], elbow: [null, null], color: [null, null], feet: [null, null] }));
    const i = h.side === "left" ? 0 : 1;
    if (h.part === "elbow") e.elbow[i] = p.position;
    else if (h.part === "foot") e.feet[i] = p.color ?? null;
    else {
      e.at[i] = p.position;
      e.color[i] = p.color && p.color.toLowerCase() !== SKIN.toLowerCase() ? p.color : null;
    }
  }
  handCache.set(moment, out);
  return out;
}

/**
 * Props that stand in for part of a cutout's body (Prop.body): sleeves, hands, fingers, a cardigan's open fronts or a
 * foil blanket round a card, the drops falling from a wet figure's hems. A mannequin draws these itself (its hands
 * where the data's are), so the scene builder leaves them out (figures.ts, replacedByFigure).
 */
export function standsInForBody(prop: Prop): boolean {
  return prop.body !== undefined;
}
/** A world point in a figure's frame (front +z, feet at the origin). */
function toLocal(figure: Figure, p: Vec3): THREE.Vector3 {
  const a = -(180 - figure.facing) * DEG;
  const x = p[0] - figure.position[0];
  const z = p[2] - figure.position[2];
  return v3(x * Math.cos(a) + z * Math.sin(a), p[1] - figure.position[1], -x * Math.sin(a) + z * Math.cos(a));
}

let owners: Map<Figure, Moment> | null = null;
function momentOf(figure: Figure): Moment | null {
  if (!owners) {
    owners = new Map();
    for (const chapter of deposit.chapters) for (const item of chapter.items) if (built(item)) for (const f of item.figures) owners.set(f, item);
  }
  return owners.get(figure) ?? null;
}

/**
 * The pose table's reach for a figure, where the house is built: the table is written on the plan, as the scene data
 * is, so each point moves with whatever it is put on (src/game/enlarge.ts).
 */
function tableReach(moment: Moment, figure: Figure): [Vec3 | null, Vec3 | null] | null {
  const reach = POSES[moment.id]?.[figure.id]?.reach;
  return reach ? [reach[0] && growAt(moment.id, reach[0]), reach[1] && growAt(moment.id, reach[1])] : null;
}

/** The figure's posture: from its flags, then the per-moment postures, then the hands the scene data draws (Prop.body). */
export function poseOf(figure: Figure): Pose {
  const pose: Pose = { kind: "stand", lean: 0, head: 0, yaw: 0, knees: 4, arms: [HANG, HANG], reach: [null, null] };
  const h = figure.height;
  if (h !== undefined && h < 0.7) Object.assign(pose, { kind: "crouch", lean: 30, arms: [LAP, LAP] });
  else if (h !== undefined && h < 0.97) Object.assign(pose, { lean: Math.round(((1 - h) / 0.3) * 40), knees: 15 });
  else if (figure.sitting) Object.assign(pose, { kind: "sit", arms: [LAP, LAP] });
  const moment = momentOf(figure);
  if (!moment) return pose;
  Object.assign(pose, POSES[moment.id]?.[figure.id] ?? {});
  pose.reach = tableReach(moment, figure) ?? pose.reach;
  // A reach in the table wins over the data's hand on that side.
  const data = handsIn(moment).get(figure.id);
  if (data) {
    pose.reach = [pose.reach[0] ?? data.at[0], pose.reach[1] ?? data.at[1]];
    pose.hands = { elbow: data.elbow, color: [pose.reach[0] === data.at[0] ? data.color[0] : null, pose.reach[1] === data.at[1] ? data.color[1] : null], feet: data.feet };
  } else pose.reach = [...pose.reach];
  return pose;
}
/** What the scene data draws round this figure that the mannequin wears instead: wet (drops from its hems), a foil blanket. */
interface Around {
  wet: boolean;
  foil: boolean;
}
function aroundOf(figure: Figure): Around {
  const moment = momentOf(figure);
  if (!moment) return { wet: false, foil: false };
  const i = moment.figures.indexOf(figure);
  const wet = moment.props.some((p) => p.id === `drop-${i}-a` || p.id === `puddle-${i}`);
  const foil = moment.props.some((p) => p.id === "foil-blanket" && Math.hypot(p.position[0] - figure.position[0], p.position[2] - figure.position[2]) < 0.4);
  return { wet, foil };
}

/** An animal with a lid just over its head: shut in a box or carrier. */
function pennedIn(figure: Figure, face: Face): boolean {
  const moment = momentOf(figure);
  if (!moment) return false;
  const [x, y, z] = figure.position;
  return moment.props.some((p) => {
    const under = p.position[1] - p.size[1] / 2 - y;
    return under > face.height * 0.6 && under < face.height * 1.3 &&
      Math.abs(p.position[0] - x) < p.size[0] / 2 && Math.abs(p.position[2] - z) < p.size[2] / 2 && !p.turn;
  });
}

// ---------------------------------------------------------------- bodies

/** What does not change: skin, hair, build. Keyed by face id; heights come from the face. */
interface Build {
  skin: string;
  hair: string;
  /** Metres of hair or headgear above the skull in the face's height. */
  top: number;
  /** Shoulder and hip half-widths, chest depth (fraction of width), belly. */
  sw: number;
  hw: number;
  depth: number;
  belly: number;
  /** Limb thickness. */
  bulk: number;
  /** A child's proportions: a bigger head for the height. */
  child?: boolean;
}

const BUILDS: Record<string, Build> = {
  teal: { skin: "#4b2e22", hair: "#18130f", top: 0.14, sw: 0.18, hw: 0.13, depth: 0.62, belly: 0, bulk: 1 },
  // The widest and heaviest in the house: broad shoulders, a big belly, thick limbs.
  rust: { skin: "#efc6ab", hair: "#d9d2c2", top: 0.02, sw: 0.27, hw: 0.21, depth: 0.82, belly: 0.1, bulk: 1.5 },
  mustard: { skin: "#9b6743", hair: "#1b1512", top: 0.13, sw: 0.18, hw: 0.13, depth: 0.62, belly: 0, bulk: 1 },
  stripes: { skin: "#5b3826", hair: "#17120f", top: 0.15, sw: 0.18, hw: 0.13, depth: 0.6, belly: 0, bulk: 0.95 },
  pink: { skin: "#4f3022", hair: "#17120f", top: 0.03, sw: 0.2, hw: 0.18, depth: 0.95, belly: 0.06, bulk: 1.25 },
  violet: { skin: "#f2d6c4", hair: "#efe8d4", top: 0.005, sw: 0.16, hw: 0.12, depth: 0.64, belly: 0, bulk: 1 },
  navy: { skin: "#c79670", hair: "#15121a", top: 0.03, sw: 0.17, hw: 0.11, depth: 0.58, belly: 0, bulk: 1 },
  olive: { skin: "#d8b48e", hair: "#2b211a", top: 0.01, sw: 0.16, hw: 0.12, depth: 0.6, belly: 0, bulk: 0.9 },
  red: { skin: "#f3d2be", hair: "#b0502c", top: 0.01, sw: 0.17, hw: 0.12, depth: 0.6, belly: 0, bulk: 1 },
  sky: { skin: "#f3dccb", hair: "#e6d196", top: 0.05, sw: 0.16, hw: 0.12, depth: 0.6, belly: 0, bulk: 0.9 },
  green: { skin: "#eccaa9", hair: "#141214", top: 0.015, sw: 0.15, hw: 0.11, depth: 0.62, belly: 0, bulk: 0.9 },
  yellow: { skin: "#b27d55", hair: "#2e1f16", top: 0.04, sw: 0.15, hw: 0.11, depth: 0.6, belly: 0, bulk: 0.9 },
  grey: { skin: "#b27d55", hair: "#2e1f16", top: 0.03, sw: 0.13, hw: 0.1, depth: 0.58, belly: 0, bulk: 0.8, child: true },
  charcoal: { skin: "#8a5f44", hair: "#1b1512", top: 0.08, sw: 0.22, hw: 0.16, depth: 0.7, belly: 0, bulk: 1.25 },
};
const FALLBACK: Build = { skin: "#b98a66", hair: "#2a2018", top: 0.02, sw: 0.17, hw: 0.12, depth: 0.62, belly: 0, bulk: 1 };

/** Where every joint is, in the figure's frame. */
interface Joints {
  u: number;
  pelvis: THREE.Vector3;
  neck: THREE.Vector3;
  /** Up the torso (leaned), and its front. */
  up: THREE.Vector3;
  front: THREE.Vector3;
  /** The chest's side and front, turned by the twist. */
  side: THREE.Vector3;
  chestFront: THREE.Vector3;
  twist: number;
  head: THREE.Matrix4;
  /** The hips' frame (pelvis, leaned) and the chest's (the same, twisted). */
  body: THREE.Matrix4;
  chest: THREE.Matrix4;
  shoulder: [THREE.Vector3, THREE.Vector3];
  elbow: [THREE.Vector3, THREE.Vector3];
  wrist: [THREE.Vector3, THREE.Vector3];
  hip: [THREE.Vector3, THREE.Vector3];
  knee: [THREE.Vector3, THREE.Vector3];
  ankle: [THREE.Vector3, THREE.Vector3];
  /** Each foot's toe direction and the top of the foot (the sole faces away from it). */
  toe: [THREE.Vector3, THREE.Vector3];
  instep: [THREE.Vector3, THREE.Vector3];
  /** Head radii. */
  rx: number;
  ry: number;
  rz: number;
  thighR: number;
}

const SIDES = [1, -1] as const;

/** Two bones from `a` towards `t`: where the middle joint is, bent towards `pole`, and the end (short of `t` if out of reach). */
function bend(a: THREE.Vector3, t: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3): [THREE.Vector3, THREE.Vector3] {
  const d = t.clone().sub(a);
  let L = d.length();
  const dir = L > 1e-6 ? d.divideScalar(L) : v3(0, -1, 0);
  L = Math.min(Math.max(L, Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-4);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
  if (p.lengthSq() < 1e-8) p.set(0, 0, 1);
  p.normalize();
  return [a.clone().addScaledVector(dir, x).addScaledVector(p, h), a.clone().addScaledVector(dir, L)];
}

const armDir = (f: number, o: number, s: number): THREE.Vector3 =>
  v3(s * Math.sin(o * DEG), -Math.cos(o * DEG) * Math.cos(f * DEG), Math.cos(o * DEG) * Math.sin(f * DEG));

/** Arms at rest on a body lying down: a little away from the sides, elbows soft. */
const LIE_ARM: Arm = { fwd: 0, out: 16, elbow: 14 };
const isHang = (a: Arm): boolean => a.fwd === HANG.fwd && a.out === HANG.out && a.elbow === HANG.elbow;

/** Head size as a fraction of the height unit (a child's is bigger). */
const headScale = (b: Build): number => (b.child ? 1.14 : 1);

/**
 * How heavy-set a build is, 0 to 1, from its limb bulk: 0 up to 1 (every slim build, drawn exactly as before), 1 at
 * 1.4 and over. A heavy body is built differently, not just wider: shoulders broader than the hips and sloping into a short
 * thick neck, a flat chest under the bib, the belly carried low and forward (widest at the waistband), thighs set
 * under the hips and a wider stance, arms hanging out clear of the belly.
 */
const heft = (b: Build): number => Math.min(1, Math.max(0, (b.bulk - 1) / 0.4));
/** The hip joints' half-spread: closer in on a heavy build, so the thighs (thicker) stay under the hips. */
const hipX = (b: Build): number => b.hw * (0.75 - 0.25 * heft(b));

function joints(H: number, b: Build, pose: Pose, figure: Figure): Joints {
  const u = H / 6;
  const ankleY = 0.07;
  const standHip = H * 0.49;
  const leg = standHip - ankleY;
  const thigh = leg / 2;
  const shin = leg / 2;
  const thighR = 0.27 * u * b.bulk;
  const shinR = 0.18 * u * b.bulk;
  const hip: THREE.Vector3[] = [];
  const knee: THREE.Vector3[] = [];
  const ankle: THREE.Vector3[] = [];
  const toe: THREE.Vector3[] = [];
  const instep: THREE.Vector3[] = [];
  const lie = pose.kind === "lie";
  // The ground under a standing figure: its height at a point of the figure's frame, and which way is up from it.
  const rise = Math.tan((pose.slope?.ahead ?? 0) * DEG);
  const riseL = Math.tan((pose.slope?.left ?? 0) * DEG);
  const ground = (x: number, z: number): number => z * rise + x * riseL;
  const groundUp = v3(-riseL, 1, -rise).normalize();
  const step = pose.step ?? [0, 0];
  const flatFoot = (s: number): void => {
    toe.push(orth(v3(s * 0.12, 0, 1), groundUp).normalize());
    instep.push(groundUp.clone());
  };
  let pelvis: THREE.Vector3;
  let lean = pose.lean;
  const kneel = pose.kneel && (pose.kind === "stand" || pose.kind === "crouch") ? pose.kneel : null;
  if (pose.kind === "sit") {
    pelvis = v3(0, thighR * 0.9, -0.05);
    SIDES.forEach((s, i) => {
      const hp = v3(s * hipX(b), pelvis.y, pelvis.z);
      hip.push(hp);
      const how: FloorLeg | undefined = Array.isArray(pose.floor) ? pose.floor[i] : pose.floor;
      if (how === "out") {
        // Straight out along the floor, the knee a little up, resting on the heel, toes up and rolled out.
        const [kn, an] = bend(hp, v3(s * b.hw * 1.05, ankleY, pelvis.z + leg * 0.97), thigh, shin, v3(s * 0.2, 1, 0));
        knee.push(kn);
        ankle.push(an);
        const t = v3(s * 0.35, 1, 0.12).normalize();
        toe.push(t);
        instep.push(orth(v3(0, 0, -1), t).normalize());
      } else if (how === "up") {
        // The knee drawn up, the foot flat on the floor in front.
        const [kn, an] = bend(hp, v3(s * b.hw * 0.9, ankleY, pelvis.z + leg * 0.6), thigh, shin, v3(s * 0.15, 1, 0.2));
        knee.push(kn);
        ankle.push(an);
        flatFoot(s);
      } else if (how === "tucked") {
        // Folded down on the floor: the knee out in front, the foot back beside the hip, lying on its outer edge.
        const [kn, an] = bend(hp, v3(s * (b.hw * 0.75 + 0.1), ankleY, pelvis.z + 0.02), thigh, shin, v3(s * 0.8, 0, 1));
        knee.push(kn);
        ankle.push(an);
        const t = v3(s * 0.35, 0, -1).normalize();
        toe.push(t);
        instep.push(orth(v3(s, 0.4, 0), t).normalize());
      } else if (pose.step) {
        // Feet down on a stair (or the floor) below the seat.
        const [kn, an] = bend(hp, v3(s * b.hw * 0.85, ankleY + step[i], pelvis.z + thigh * 1.1), thigh, shin, v3(0, 1, 1));
        knee.push(kn);
        ankle.push(an);
        flatFoot(s);
      } else {
        const kn = hp.clone().add(v3(s * 0.02, 0, thigh));
        knee.push(kn);
        ankle.push(kn.clone().add(v3(0, -shin, 0.04)));
        flatFoot(s);
      }
    });
  } else if (kneel) {
    // A knee on the ground (or both): that thigh near upright, the shin along the floor behind, toes tucked under;
    // the other foot planted ahead, thigh level, as in a proposal.
    const kneeY = shinR * 1.05;
    const ahead = 0.05;
    pelvis = v3(0, kneeY + Math.sqrt(Math.max(0, thigh * thigh - ahead * ahead)), 0);
    SIDES.forEach((s, i) => {
      const down = kneel === "both" || (kneel === "left" ? i === 0 : i === 1);
      const hp = v3(s * hipX(b), pelvis.y, 0);
      hip.push(hp);
      if (down) {
        const kn = v3(s * b.hw * 0.8, kneeY, ahead);
        knee.push(kn);
        ankle.push(kn.clone().add(v3(0, ankleY - kneeY, -Math.sqrt(Math.max(0, shin * shin - (ankleY - kneeY) ** 2)))));
        const f = v3(0, -0.55, -1).normalize();
        toe.push(f);
        instep.push(f.clone().cross(v3(1, 0, 0)).normalize());
      } else {
        const [kn, an] = bend(hp, v3(s * b.hw * 0.95, ankleY, thigh * 0.95), thigh, shin, v3(0, 1, 0.4));
        knee.push(kn);
        ankle.push(an);
        flatFoot(s);
      }
    });
  } else if (pose.kind === "crouch") {
    pelvis = v3(0, ankleY + leg * 0.42, -0.14);
    for (const s of SIDES) {
      const hp = v3(s * hipX(b), pelvis.y, pelvis.z);
      const [kn, an] = bend(hp, v3(s * b.hw * 0.95, ankleY, 0.06), thigh, shin, v3(s * 0.3, 0, 1));
      hip.push(hp);
      knee.push(kn);
      ankle.push(an);
      flatFoot(s);
    }
    lean = Math.max(lean, 25);
  } else {
    // Lying down the knees fall a little apart and bend (towards the front, which is up), the feet roll outwards.
    const knees = lie ? Math.max(pose.knees, 14) : pose.knees;
    const drop = leg * (1 - Math.cos((knees / 2) * DEG));
    const st = lie ? 0 : ((pose.stride ?? 0) / 2) * DEG;
    const reach = leg - drop;
    // Each foot where it stands (on a step, on the slope); the hips over the lower one, the other knee bending more.
    const feet = SIDES.map((s, i) => {
      // (A heavy build stands with its feet further apart.)
      const x = s * b.hw * (lie ? 1.25 : 0.85 + 0.12 * heft(b));
      const z = (i === 0 ? 1 : -1) * reach * Math.sin(st);
      return v3(x, ankleY + (lie ? 0 : step[i] + ground(x, z)), z);
    });
    const low = Math.min(feet[0].y, feet[1].y) - ankleY;
    pelvis = v3(0, ankleY + reach * Math.cos(st) + low, 0);
    SIDES.forEach((s, i) => {
      const hp = v3(s * hipX(b), pelvis.y, 0);
      const [kn, an] = bend(hp, feet[i], thigh, shin, v3(lie ? s * 0.25 : 0, 0, 1));
      hip.push(hp);
      knee.push(kn);
      ankle.push(an);
      if (lie) {
        toe.push(v3(s * 0.65, 0, 0.75).normalize());
        instep.push(v3(0, 1, 0));
      } else flatFoot(s);
    });
  }
  // The whole body tilted from the ankles (the feet stay put): R turns, T turns about the ankles' height.
  const R = new THREE.Matrix4();
  if (!lie && pose.tilt) R.makeRotationZ(-(pose.tilt.side ?? 0) * DEG).multiply(new THREE.Matrix4().makeRotationX(-(pose.tilt.back ?? 0) * DEG));
  const pivotY = Math.min(ankle[0].y, ankle[1].y);
  const T = new THREE.Matrix4().makeTranslation(0, pivotY, 0).multiply(R).multiply(new THREE.Matrix4().makeTranslation(0, -pivotY, 0));
  pelvis.applyMatrix4(T);
  for (const p of [...hip, ...knee]) p.applyMatrix4(T);
  const leanR = new THREE.Matrix4().makeRotationX(lean * DEG);
  const up = v3(0, 1, 0).applyMatrix4(leanR).applyMatrix4(R);
  const front = v3(0, 0, 1).applyMatrix4(leanR).applyMatrix4(R);
  const twist = (pose.twist ?? 0) * DEG;
  const turn = new THREE.Matrix4().makeRotationAxis(up, twist);
  const side = v3(1, 0, 0).applyMatrix4(R).applyMatrix4(turn);
  const chestFront = front.clone().applyMatrix4(turn);
  const hs = headScale(b);
  const rx = 0.38 * u * hs;
  const ry = 0.5 * u * hs;
  const rz = 0.43 * u * hs;
  const torsoLen = H - (0.13 * u + ry * 1.85) - standHip;
  const neck = pelvis.clone().addScaledVector(up, torsoLen);
  const tip = (lean - (lie ? pose.head - 8 : pose.head)) * DEG;
  const headUp = v3(0, Math.cos(tip), Math.sin(tip)).applyMatrix4(R);
  const headC = neck.clone().addScaledVector(up, 0.13 * u).addScaledVector(headUp, ry * 0.85);
  const head = new THREE.Matrix4().makeTranslation(headC.x, headC.y, headC.z)
    .multiply(R)
    .multiply(new THREE.Matrix4().makeRotationX(tip))
    .multiply(new THREE.Matrix4().makeRotationY(pose.yaw * DEG + twist + (lie && pose.yaw === 0 ? 14 * DEG : 0)))
    .multiply(new THREE.Matrix4().makeRotationZ(-(pose.roll ?? 0) * DEG));
  const body = new THREE.Matrix4().makeTranslation(pelvis.x, pelvis.y, pelvis.z).multiply(R).multiply(leanR);
  const chest = body.clone().multiply(new THREE.Matrix4().makeRotationY(twist));
  const upper = 1.2 * u;
  const fore = 1.05 * u;
  const shoulder: THREE.Vector3[] = [];
  const elbow: THREE.Vector3[] = [];
  const wrist: THREE.Vector3[] = [];
  // Posed arms hang from the world's down, or with `withBody` from the torso's.
  const withBody = leanR.clone().premultiply(R);
  // A heavy build's shoulders stand further out, past the belly, and its arms hang out round it.
  const hf = heft(b);
  SIDES.forEach((s, i) => {
    const sh = neck.clone().addScaledVector(up, -0.3 * u).addScaledVector(side, s * b.sw * (1 + 0.12 * hf));
    shoulder.push(sh);
    const target = pose.reach[i];
    const elbowAt = pose.hands?.elbow[i];
    if (target && !lie) {
      const t = toLocal(figure, target);
      // The hand's middle on the target: the wrist a little short of it.
      if (elbowAt) {
        // The data says where the elbow is too: the upper arm points there, the forearm at the hand.
        const el = sh.clone().addScaledVector(toLocal(figure, elbowAt).sub(sh).normalize(), upper);
        elbow.push(el);
        wrist.push(el.clone().addScaledVector(t.sub(el).normalize(), fore));
      } else {
        const d = t.clone().sub(sh);
        t.addScaledVector(d.divideScalar(Math.max(d.length(), 1e-6)), -0.18 * u);
        const pole = pose.pole?.[i];
        const [el, wr] = bend(sh, t, upper, fore, pole ? v3(...pole) : v3(s * 0.6, -1, -0.5));
        elbow.push(el);
        wrist.push(wr);
      }
    } else {
      const a = lie && isHang(pose.arms[i]) ? LIE_ARM : pose.arms[i];
      const out = a.out + 9 * hf;
      const upperDir = armDir(a.fwd, out, s);
      const foreDir = armDir(a.fwd + a.elbow, out, s);
      // The forearm swung in (or out) about the upper arm.
      if (a.turn) foreDir.applyAxisAngle(upperDir, s * a.turn * DEG);
      if (a.withBody) {
        upperDir.applyMatrix4(withBody);
        foreDir.applyMatrix4(withBody);
      }
      const el = sh.clone().addScaledVector(upperDir.applyMatrix4(turn), upper);
      elbow.push(el);
      wrist.push(el.clone().addScaledVector(foreDir.applyMatrix4(turn), fore));
    }
  });
  const pair = <T,>(l: T[]): [T, T] => [l[0], l[1]];
  return {
    u, pelvis, neck, up, front, side, chestFront, twist, head, body, chest, rx, ry, rz, thighR,
    shoulder: pair(shoulder), elbow: pair(elbow), wrist: pair(wrist), hip: pair(hip), knee: pair(knee), ankle: pair(ankle),
    toe: pair(toe), instep: pair(instep),
  };
}

// ---------------------------------------------------------------- clothes

type Sleeve = "short" | "elbow" | "long" | "over";

/** A garment worn open over the rest (a dressing gown, a cardigan, a foil blanket): from the collar to its hem. */
interface Open {
  paint: Paint;
  /** Hem as a fraction of the leg below the hips (0.5 the knee, 1 the ankle). */
  hem: number;
  /** Half the front opening, radians, at the collar and at the hem. */
  gap: [number, number];
  /** How far it stands off the body, and flares out to the hem. */
  ease: number;
  flare: number;
}

interface Outfit {
  torso: Paint;
  sleeve: Paint;
  /** The forearm's sleeve, where it differs from the upper arm's (a cuff). */
  cuff?: Paint;
  sleeves: Sleeve;
  /** Sleeves that widen to the cuff (a gown's), as a multiple of the wrist. */
  wide?: number;
  /** Bare arms: skin, tattoos, clay. */
  arm: Paint;
  forearm: Paint;
  hand?: Paint;
  /** A coat or skirt below the waist: its hem as a fraction of the leg (0.5 the knee, 1 the ankle), and how far it flares. */
  coat?: { paint: Paint; hem: number; flare: number };
  open?: Open;
  /** A bib apron: a panel down the front from the chest to `hem`. */
  apron?: { paint: Paint; hem: number; strap: string };
  thigh: Paint;
  shin: Paint;
  foot: Paint;
  /** Trouser legs wider than the leg (bib overalls). */
  legs?: number;
  /** The torso is wider than the body (a jumper three sizes too big). */
  baggy?: number;
  /** The top stops at the waist: the trousers show over the hips. */
  short?: boolean;
}

const has = (cues: Cue[], ...c: Cue[]): boolean => c.some((x) => cues.includes(x));

/** Long ribbed knit, open down the front, its edges (the button bands) cream. */
const cardiganKnit = (cg: string): Paint => painted(`cardigan-open:${cg}`, (c) => {
  ribs(c, cg, CREAM, 22);
  fill(c, CREAM, 0, 0, 0.035, 1);
  fill(c, CREAM, 0.965, 0, 0.035, 1);
  fill(c, shade(cg, 0.8), 0, 0.95, 1, 0.05);
});

function outfit(face: Face, figure: Figure, cues: Cue[], b: Build): Outfit {
  const g = figure.color ?? face.color;
  const a = figure.accent ?? face.accent ?? CREAM;
  const skin = kept(b.skin);
  const ink = flat(INK);
  const tee = pale(g);
  const base: Outfit = { torso: flat(g), sleeve: flat(g), sleeves: "long", arm: skin, forearm: has(cues, "clay") ? flat(CLAY) : skin, thigh: ink, shin: ink, foot: ink };
  const fid = face.id;
  const glassesChain = (c: CanvasRenderingContext2D): void => {
    line(c, "#b5a27a", 0.006, [[0.44, 0], [0.5, 0.3], [0.56, 0]]);
    c.strokeStyle = INK;
    c.lineWidth = 0.008;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.arc(0.5 + s * 0.025, 0.33, 0.02, 0, Math.PI * 2);
      c.stroke();
    }
  };
  if (has(cues, "wrap") && has(cues, "ribs")) {
    // A knee-length ribbed cardigan worn open over a cream top; reading glasses on a chain.
    return {
      ...base,
      torso: painted("top:cream:glasses", (c) => {
        fill(c, CREAM);
        glassesChain(c);
      }),
      sleeve: painted(`ribs:${g}`, (c) => ribs(c, g, CREAM, 8)),
      open: { paint: cardiganKnit(g), hem: 0.55, gap: [0.28, 0.42], ease: 0.018, flare: 0.04 },
    };
  }
  if (has(cues, "ribs")) {
    // Someone else's long ribbed cardigan, open, over their own jumper (the jumper's colour, the cardigan's from the teal face).
    const cg = deposit.faces.find((f) => f.id === "teal")?.color ?? "#1B6B72";
    const own = outfit(face, figure, cues.filter((c) => c !== "ribs"), b);
    return {
      ...own,
      sleeve: painted(`ribs:${cg}`, (c) => ribs(c, cg, CREAM, 8)),
      cuff: undefined,
      sleeves: "over",
      wide: 1.15,
      baggy: (own.baggy ?? 0) + 0.01,
      coat: own.coat && own.coat.hem < 0.3 ? own.coat : undefined,
      open: { paint: cardiganKnit(cg), hem: 1, gap: [0.3, 0.5], ease: 0.03, flare: 0.05 },
    };
  }
  if (has(cues, "tee") && fid === "teal") {
    return {
      ...base,
      torso: painted(`top:${tee}:glasses`, (c) => {
        fill(c, tee);
        glassesChain(c);
      }),
      short: true,
      sleeve: flat(tee),
      sleeves: "elbow",
    };
  }
  if (has(cues, "bib")) {
    // Bib overalls with two brass buttons over a cream shirt, sleeves rolled; wide trouser legs. On a heavy build the
    // bib comes up higher on the chest and the waistband sits lower, under the belly.
    const hf = heft(b);
    const bibTop = 0.3 - 0.08 * hf;
    const waist = 0.58 + 0.08 * hf;
    return {
      ...base,
      torso: painted(`overalls:${g}${hf ? `:${hf.toFixed(2)}` : ""}`, (c) => {
        fill(c, CREAM);
        fill(c, g, 0.3, bibTop, 0.4, 1 - bibTop);
        fill(c, g, 0, waist, 1, 1 - waist);
        for (const x of [0.33, 0.67, 0.1, 0.9]) fill(c, g, x - 0.025, 0, 0.05, waist + 0.02);
        for (const x of [0.36, 0.64]) {
          dot(c, BRASS, x, bibTop + 0.04, 0.03);
          dot(c, "#8a6e2a", x, bibTop + 0.04, 0.012);
        }
        fill(c, shade(g, 0.78), 0.42, bibTop + 0.15, 0.16, 0.12);
      }),
      sleeve: flat(CREAM),
      sleeves: "elbow",
      thigh: flat(g),
      shin: flat(g),
      legs: 1.2,
    };
  }
  if (has(cues, "apron")) {
    // A gingham bib apron with flour on it, over a cream T-shirt and dark trousers.
    return {
      ...base,
      torso: flat(CREAM),
      sleeve: flat(CREAM),
      sleeves: "short",
      short: true,
      apron: {
        paint: painted(`apron:${g}`, (c) => {
          gingham(c, g, "#7a4f06", 6);
          flour(c, [[0.38, 0.55, 0.05], [0.62, 0.78, 0.045], [0.5, 0.26, 0.035], [0.3, 0.86, 0.03]]);
          fill(c, shade(g, 0.7), 0, 0, 1, 0.025);
        }),
        hem: 0.5,
        strap: shade(g, 0.75),
      },
    };
  }
  if (has(cues, "stripes")) {
    // A loose smock in wide equal stripes to mid-thigh, sleeves pushed above the elbows.
    const s = (c: CanvasRenderingContext2D, n: number): void => stripes(c, g, a, n);
    return {
      ...base,
      torso: painted(`smock:${g}:${a}`, (c) => s(c, 7)),
      sleeve: painted(`smock-sleeve:${g}:${a}`, (c) => s(c, 3)),
      sleeves: "elbow",
      baggy: 0.02,
      coat: { paint: painted(`smock-skirt:${g}:${a}`, (c) => stripes(c, g, a, 3, 1)), hem: 0.3, flare: 0.04 },
    };
  }
  if (has(cues, "dots")) {
    // A buttoned dotted cardigan over a cream shirt.
    const spot = face.accent ?? "#B5577B";
    return {
      ...base,
      torso: painted(`dots:${g}`, (c) => {
        dots(c, g, spot);
        c.fillStyle = CREAM;
        c.beginPath();
        c.moveTo(0.42, 0);
        c.lineTo(0.5, 0.22);
        c.lineTo(0.58, 0);
        c.fill();
        line(c, "#c77a98", 0.008, [[0.5, 0.22], [0.5, 1]]);
        for (let k = 0; k < 4; k++) dot(c, CREAM, 0.5, 0.3 + k * 0.17, 0.015);
      }),
      sleeve: painted(`dots-sleeve:${g}`, (c) => dots(c, g, spot, 6)),
    };
  }
  if (has(cues, "print")) {
    // A loose band tee with one cream chest print; tattoo sleeves.
    const tattoo: Paint = { ...painted(`tattoo:${b.skin}`, (c) => {
      fill(c, b.skin);
      c.fillStyle = INK;
      for (const [x, y, w, h] of [[0.1, 0.1, 0.2, 0.12], [0.45, 0.05, 0.12, 0.25], [0.7, 0.3, 0.2, 0.1], [0.2, 0.45, 0.15, 0.2], [0.55, 0.55, 0.25, 0.08], [0.05, 0.75, 0.3, 0.1], [0.6, 0.78, 0.1, 0.2]]) c.fillRect(x, y, w, h);
      for (const [x, y] of [[0.85, 0.1], [0.35, 0.3], [0.8, 0.6], [0.4, 0.85]]) dot(c, INK, x, y, 0.06);
    }), keep: true };
    return {
      ...base,
      torso: painted(`tee-print:${g}`, (c) => {
        fill(c, g);
        dot(c, CREAM, 0.5, 0.36, 0.11);
        for (let k = 0; k < 3; k++) {
          const y = 0.33 + k * 0.045;
          const pts: [number, number][] = [];
          for (let i = 0; i <= 8; i++) pts.push([0.4 + i * 0.025, y + (i % 2 ? 0.012 : -0.012)]);
          line(c, g, 0.016, pts);
        }
      }),
      sleeves: "short",
      arm: tattoo,
      short: true,
      forearm: tattoo,
    };
  }
  if (has(cues, "vest")) {
    // A denim vest with cream topstitching over a short-sleeved T-shirt.
    return {
      ...base,
      torso: painted(`vest:${g}`, (c) => {
        fill(c, g);
        fill(c, "#121829", 0.46, 0, 0.08, 1);
        const st = (pts: [number, number][]): void => line(c, CREAM, 0.007, pts, [0.02, 0.012]);
        for (const x of [0.44, 0.425, 0.56, 0.575]) st([[x, 0.05], [x, 0.97]]);
        for (const x of [0.32, 0.6]) st([[x, 0.24], [x + 0.09, 0.24], [x + 0.09, 0.4], [x, 0.4], [x, 0.24]]);
        st([[0, 0.94], [1, 0.94]]);
        st([[0, 0.9], [1, 0.9]]);
        for (const x of [0.2, 0.8]) st([[x, 0], [x, 0.2]]);
      }),
      sleeve: flat("#121829"),
      sleeves: "short",
      short: true,
    };
  }
  if (has(cues, "cloak")) {
    // A dressing gown to the ankles worn open, a wide cream border down the fronts and round the hem and the wide
    // cuffs; a cream T-shirt and dark trousers under it.
    return {
      ...base,
      torso: flat(CREAM),
      short: true,
      sleeve: flat(g),
      sleeves: "long",
      wide: 1.55,
      cuff: painted(`cuff:${g}`, (c) => {
        fill(c, g);
        fill(c, CREAM, 0, 0.74, 1, 0.26);
      }),
      open: {
        paint: painted(`gown:${g}:${has(cues, "handprint") ? "h" : ""}`, (c) => {
          fill(c, g);
          fill(c, CREAM, 0, 0, 0.055, 1);
          fill(c, CREAM, 0.945, 0, 0.055, 1);
          fill(c, CREAM, 0, 0.92, 1, 0.08);
          // A shade along the folds.
          c.globalAlpha = 0.18;
          for (const x of [0.2, 0.35, 0.65, 0.8]) fill(c, INK, x, 0.35, 0.02, 0.57);
          c.globalAlpha = 1;
          if (has(cues, "handprint")) {
            // On the left shoulder blade, beside the hair (the back is u 0.5).
            const [x, y] = [0.665, 0.16];
            c.save();
            c.translate(x, y);
            c.scale(0.9, 1);
            oval(c, CLAY, 0, 0, 0.042, 0.045);
            for (const [dx, dy, t] of [[-0.05, -0.02, -0.5], [-0.025, -0.07, -0.15], [0.005, -0.08, 0], [0.03, -0.07, 0.15], [0.055, -0.005, 0.7]]) {
              c.save();
              c.translate(dx, dy);
              c.rotate(t);
              c.fillStyle = CLAY;
              c.beginPath();
              c.roundRect(-0.011, -0.027, 0.022, 0.054, 0.011);
              c.fill();
              c.restore();
            }
            c.restore();
          }
        }),
        hem: 1.02,
        gap: [0.16, 0.62],
        ease: 0.022,
        flare: 0.1,
      },
      foot: flat("#6d5440"),
    };
  }
  if (has(cues, "scrubs")) {
    const piped = painted(`scrubs:${g}`, (c) => {
      fill(c, g);
      c.fillStyle = pale(g);
      c.beginPath();
      c.moveTo(0.42, 0);
      c.lineTo(0.5, 0.2);
      c.lineTo(0.58, 0);
      c.fill();
      c.strokeStyle = pale(g);
      c.lineWidth = 0.01;
      c.strokeRect(0.56, 0.26, 0.1, 0.1);
      fill(c, CREAM, 0, 0.96, 1, 0.02);
    });
    return { ...base, short: true, torso: piped, sleeves: "short", sleeve: flat(g), thigh: flat(g), shin: flat(g) };
  }
  if (has(cues, "piping")) {
    // Fitted top and trousers with thin cream piping round the neckline, cuffs and hems.
    const cuffed = painted(`piped-cuff:${g}`, (c) => {
      fill(c, g);
      fill(c, CREAM, 0, 0.88, 1, 0.035);
    });
    return {
      ...base,
      torso: painted(`piped:${g}`, (c) => {
        fill(c, g);
        fill(c, CREAM, 0, 0.03, 1, 0.025);
        fill(c, CREAM, 0, 0.92, 1, 0.025);
      }),
      cuff: cuffed,
      thigh: flat(g),
      short: true,
      shin: cuffed,
      foot: flat("#3b3530"),
    };
  }
  if (has(cues, "wings", "pillbox", "neckscarf")) {
    // A uniform jacket with one row of brass buttons, a knee-length skirt.
    return {
      ...base,
      torso: painted(`uniform:${g}`, (c) => {
        fill(c, g);
        line(c, "#6f9cc4", 0.008, [[0.43, 0], [0.5, 0.25], [0.57, 0]]);
        for (let k = 0; k < 4; k++) dot(c, BRASS, 0.5, 0.3 + k * 0.15, 0.02);
        fill(c, "#7fb0d8", 0, 0.86, 1, 0.02);
      }),
      coat: { paint: flat(g), hem: 0.55, flare: 0.015 },
      thigh: skin,
      shin: skin,
    };
  }
  if (has(cues, "zigzag")) {
    // A jumper three sizes too big, a cream zigzag band across the chest, sleeves past the hands; leggings, cream socks.
    return {
      ...base,
      torso: painted(`jumper:${g}`, (c) => {
        fill(c, g);
        fill(c, CREAM, 0, 0.24, 1, 0.16);
        zigzag(c, g, 0.24, 0.05, 6, 0.06);
        zigzag(c, g, 0.4, 0.05, 6, 0.06);
        fill(c, shade(g, 0.85), 0, 0.9, 1, 0.1);
      }),
      sleeves: "over",
      baggy: 0.04,
      coat: { paint: painted(`jumper-hem:${g}`, (c) => {
        fill(c, g);
        for (let k = 0; k < 24; k++) fill(c, shade(g, 0.85), k / 24, 0, 0.018, 1);
      }), hem: 0.12, flare: 0.015 },
      shin: painted(`socks:${INK}`, (c) => {
        fill(c, INK);
        fill(c, CREAM, 0, 0.6, 1, 0.4);
      }),
      foot: flat(CREAM),
    };
  }
  if (has(cues, "toggles")) {
    // A raincoat to mid-thigh with large ink toggles.
    return {
      ...base,
      torso: painted(`raincoat:${g}`, (c) => {
        fill(c, g);
        line(c, shade(g, 0.8), 0.008, [[0.5, 0.1], [0.5, 1]]);
        for (let k = 0; k < 4; k++) {
          fill(c, INK, 0.45, 0.22 + k * 0.2, 0.1, 0.04);
          line(c, INK, 0.006, [[0.47, 0.24 + k * 0.2], [0.53, 0.24 + k * 0.2]]);
        }
      }),
      coat: {
        paint: painted(`raincoat-skirt:${g}`, (c) => {
          fill(c, g);
          line(c, shade(g, 0.8), 0.01, [[0.5, 0], [0.5, 1]]);
          fill(c, INK, 0.45, 0.25, 0.1, 0.08);
        }),
        hem: 0.3,
        flare: 0.05,
      },
    };
  }
  if (has(cues, "hood")) {
    // A plain hoodie, hood up; grey socks, no shoes. Floury to the elbows, and floury socks, when baking.
    const floured = has(cues, "flour");
    return {
      ...base,
      torso: painted(`hoodie:${g}`, (c) => {
        fill(c, g);
        line(c, "#6e6c68", 0.01, [[0.36, 0.95], [0.4, 0.6], [0.6, 0.6], [0.64, 0.95]]);
        line(c, "#d8d4cc", 0.008, [[0.47, 0], [0.47, 0.25]]);
        line(c, "#d8d4cc", 0.008, [[0.53, 0], [0.53, 0.25]]);
      }),
      cuff: floured ? { ...painted(`floury:${g}`, (c) => {
        fill(c, FLOUR);
        c.fillStyle = g;
        for (let k = 0; k < 9; k++) {
          c.beginPath();
          c.moveTo(k / 9, 0);
          c.lineTo(k / 9 + 0.06, 0.12 + (k % 3) * 0.05);
          c.lineTo(k / 9 + 0.11, 0);
          c.fill();
        }
      }), keep: true } : undefined,
      hand: floured ? kept(FLOUR) : undefined,
      foot: floured ? kept(FLOUR) : flat("#8e8c88"),
    };
  }
  if (has(cues, "bands")) {
    const banded = painted(`bands:${g}`, (c) => {
      fill(c, g);
      fill(c, "#e8e2cc", 0, 0.55, 1, 0.07);
      fill(c, "#e8e2cc", 0, 0.75, 1, 0.07);
    });
    return { ...base, torso: banded, sleeve: banded, thigh: flat(g), shin: banded, coat: { paint: flat(g), hem: 0.25, flare: 0.04 }, hand: flat("#2a2724"), legs: 1.15 };
  }
  if (has(cues, "tee")) return { ...base, torso: flat(tee), sleeve: flat(tee), sleeves: "short", short: true };
  return base;
}

// ---------------------------------------------------------------- one person

/** The torso's half-width at `t` up it (0 the crotch, 1 the neck), as a fraction of the hips' (`rb`) and chest's (`rt`). */
function torsoWidth(t: number, rb: number, rt: number, neckR: number, belly: number): number {
  const keys: [number, number][] = [
    [0, rb * 0.5], [0.06, rb * 0.92], [0.17, rb], [0.32, rb * 0.94 + belly * 0.5], [0.46, Math.min(rb, rt) * 0.9 + belly * 0.7],
    [0.62, rt * 0.94 + belly * 0.4], [0.78, rt], [0.9, rt * 0.97], [0.965, rt * 0.7], [1, neckR * 1.25],
  ];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, a] = keys[i - 1];
      const [t1, b] = keys[i];
      const f = (t - t0) / (t1 - t0);
      return a + (b - a) * (f * f * (3 - 2 * f));
    }
  }
  return neckR;
}
/**
 * The same for a heavy build: hips no wider than they need be, the belly widest low (the waistband), the chest as broad
 * as the shoulders and held up to them, then a short slope over the shoulders into a thick neck.
 */
function torsoWidthHeavy(t: number, rb: number, rt: number, neckR: number, belly: number): number {
  const keys: [number, number][] = [
    [0, rb * 0.5], [0.06, rb * 0.9], [0.17, rb * 0.98], [0.3, rb + belly * 0.5], [0.4, rb + belly * 0.55],
    [0.54, rt * 0.97 + belly * 0.2], [0.7, rt * 0.99], [0.86, rt], [0.92, rt * 0.86], [0.965, rt * 0.55], [1, neckR * 1.2],
  ];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, a] = keys[i - 1];
      const [t1, b] = keys[i];
      const f = (t - t0) / (t1 - t0);
      return a + (b - a) * (f * f * (3 - 2 * f));
    }
  }
  return neckR;
}
const TORSO_T = [0, 0.03, 0.08, 0.17, 0.27, 0.36, 0.46, 0.56, 0.66, 0.78, 0.86, 0.92, 0.965, 1];

/**
 * A trouser paint with sawdust worked into it: a pale scatter of fine flecks over the front of the leg, thickest at the
 * knee and thinning away from it (up the thigh, down the shin). A limb's tile runs round it (the front at u 0.5) and
 * along it (v 0 at its far end: the knee end of the thigh, the ankle end of the shin).
 */
function dust(under: Paint, part: "thigh" | "knee" | "shin"): Paint {
  return painted(`dust:${part}:${under.t}:${under.c}`, (c) => {
    if (under.draw) under.draw(c);
    else fill(c, under.c);
    let seed = part === "thigh" ? 11 : part === "knee" ? 23 : 37;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // How thick the dust is at v (along the limb): at the knee end, falling away.
    const at = (v: number): number => (part === "knee" ? 0.55 : part === "thigh" ? Math.max(0, 1 - v / 0.45) ** 1.6 : Math.max(0, (v - 0.25) / 0.75) ** 1.8);
    for (let k = 0; k < 420; k++) {
      const v = rnd();
      // Mostly on the front, some round the sides.
      const off = (rnd() - 0.5) * (rnd() < 0.75 ? 0.36 : 0.7);
      const u = 0.5 + off;
      if (rnd() > at(v) * (1 - Math.abs(off) * 1.1)) continue;
      const r = 0.0025 + rnd() * rnd() * 0.009;
      c.fillStyle = rnd() < 0.3 ? "#f3e6c2" : rnd() < 0.5 ? "#cdb47c" : SAWDUST;
      c.beginPath();
      c.ellipse(u, v, r * (1 + rnd()), r, rnd() * Math.PI, 0, Math.PI * 2);
      c.fill();
    }
  });
}

function person(m: Mesher, face: Face, figure: Figure, pose: Pose, around: Around): void {
  const b = BUILDS[face.id] ?? FALLBACK;
  const cues = figure.dress ?? face.cues;
  const H = face.height - b.top;
  const J = joints(H, b, pose, figure);
  const o = outfit(face, figure, cues, b);
  const u = J.u;
  const skin = kept(b.skin);
  const sitting = pose.kind === "sit" || pose.kind === "crouch";
  if (around.wet) m.wet = new THREE.Color(0.72, 0.75, 0.82);

  // Legs and feet.
  const hf = heft(b);
  // (A heavy build's thighs a little thicker again, set closer under the hips: see hipX.)
  const thighR = J.thighR * (o.legs ?? 1) * (1 + 0.15 * hf);
  const shinR = 0.18 * u * b.bulk * (o.legs ?? 1);
  // Sawdust ground into the knees of the trousers and dusted down the shins: painted into the cloth (see dust).
  const dusty = has(cues, "knees");
  SIDES.forEach((_s, i) => {
    const hp = J.hip[i];
    const kn = J.knee[i];
    const an = J.ankle[i];
    m.seg(hp, kn, thighR, thighR * 0.8, dusty ? dust(o.thigh, "thigh") : o.thigh);
    m.ball(kn, v3(thighR * 0.8, thighR * 0.8, thighR * 0.8), dusty ? dust(o.thigh, "knee") : o.thigh);
    m.seg(kn, an, shinR * 1.12, shinR * (o.legs ? 1 : 0.72), dusty ? dust(o.shin, "shin") : o.shin);
    // The shoe: a rounded last, flat underneath, toe forward.
    const f = J.toe[i];
    const up = J.instep[i];
    const x = up.clone().cross(f).normalize();
    const footL = 0.8 * u * Math.min(b.bulk, 1.2);
    const fw = 0.33 * u * Math.min(b.bulk, 1.2);
    const c = an.clone().addScaledVector(f, footL * 0.28).addScaledVector(up, -0.045);
    const rot = new THREE.Matrix4().makeBasis(x, up, f);
    const shoe = pose.hands?.feet[i];
    m.ball(c, v3(fw / 2, 0.075, footL / 2), shoe ? flat(shoe) : o.foot, {
      rot,
      warp: (p) => {
        if (p.y < 0) p.y *= 0.3;
        // Narrower at the heel, a touch of toe spring.
        p.x *= 1 - 0.18 * Math.max(0, -p.z);
        if (p.z > 0.6) p.y += (p.z - 0.6) * 0.25;
      },
    });
  });

  // The torso, from the crotch to the neck: hips, waist, belly, chest, the shoulders sloping into the neck.
  const baggy = o.baggy ?? 0;
  const rBottom = b.hw + thighR * (0.55 - 0.3 * hf) + baggy;
  const rTop = b.sw * (0.92 + 0.1 * hf) + baggy;
  const neckR = 0.15 * u * Math.max(1, b.bulk * 0.9) * (1 + 0.25 * hf);
  const crotch = J.pelvis.clone().addScaledVector(J.up, -0.4 * u);
  const torsoLen = J.neck.distanceTo(crotch);
  const belly = b.belly + baggy * 0.5;
  const turnAt = (t: number): number => J.twist * THREE.MathUtils.smoothstep(t, 0.35, 0.8);
  const ring = (t: number, grow = 0): Ring => {
    // Twisting about up: the side and front turn together, more towards the chest.
    const rot = new THREE.Matrix4().makeRotationAxis(J.up, turnAt(t));
    const side = v3(1, 0, 0).applyMatrix4(rot);
    const front = J.front.clone().applyMatrix4(rot);
    const slim = torsoWidth(t, rBottom, rTop, neckR, belly);
    const w = slim + (torsoWidthHeavy(t, rBottom, rTop, neckR, belly) - slim) * hf + grow;
    const bellyHere = belly * Math.exp(-(((t - 0.4) / 0.16) ** 2));
    // A heavy build's chest is flatter front to back (the bib lies flat on it); its depth is in the belly.
    const d0 = t > 0.6 ? b.depth + 0.04 : b.depth;
    const depth = d0 + ((t > 0.6 ? 0.62 : 0.66) - d0) * hf;
    const c = crotch.clone().addScaledVector(J.up, t * torsoLen).addScaledVector(front, bellyHere * (0.6 - 0.1 * hf));
    return { c, x: side, z: front, rx: w, rz: w * depth + bellyHere * (0.9 - 0.35 * hf) };
  };
  const topT = TORSO_T.slice().reverse();
  if (o.short) {
    const cut = 0.34;
    m.loft(topT.filter((t) => t >= cut).map((t) => ring(t, t === cut ? 0.008 : 0)).concat([ring(cut, -0.01)]), o.torso);
    m.loft(topT.filter((t) => t <= cut + 0.02).map((t) => ring(t)), o.thigh);
  } else m.loft(topT.map((t) => ring(t)), o.torso);
  const torsoAt = (t: number): Ring => ring(t);

  // Below the waist: a coat or skirt, from the waist to its hem; an open garment from the collar; an apron.
  const kneeMid = J.knee[0].clone().add(J.knee[1]).multiplyScalar(0.5);
  const ankleMid = J.ankle[0].clone().add(J.ankle[1]).multiplyScalar(0.5);
  const legPath = (hem: number): THREE.Vector3[] => {
    const hips = J.pelvis.clone().addScaledVector(J.up, -0.15 * u);
    const pts = [hips];
    if (hem <= 0.5) pts.push(hips.clone().lerp(kneeMid, Math.min(1, (hem + 0.1) / 0.6)));
    else {
      pts.push(kneeMid.clone());
      const down = ankleMid.clone().sub(kneeMid);
      const end = kneeMid.clone().addScaledVector(down, Math.min(1.15, (hem - 0.5) / 0.5));
      if (!sitting) end.y = Math.max(end.y, 0.025);
      pts.push(kneeMid.clone().lerp(end, 0.5), end);
    }
    return pts;
  };
  const legWidth = (k: number, flare: number): number => b.hw + thighR * (1 - 0.1 * k) + flare * k + 0.01;
  if (o.coat) {
    const c = o.coat;
    const t0 = torsoAt(0.42);
    const path = [t0.c, ...legPath(c.hem)];
    const n = path.length;
    const rx = path.map((_, i) => (i === 0 ? t0.rx * 1.04 : i === 1 ? rBottom * 1.06 : legWidth((i - 1) / (n - 2), c.flare)));
    const rz = rx.map((r, i) => (i === 0 ? t0.rz * 1.04 : r * (sitting && i > 1 ? 0.6 : b.depth + 0.12)));
    m.loft(ringsAlong(path, rx, rz, () => v3(1, 0, 0), () => J.front), c.paint);
  }
  const garment = (g: Open, sideOnly = false): void => {
    const pts: THREE.Vector3[] = [];
    const rx: number[] = [];
    const rz: number[] = [];
    const ts = [1.0, 0.93, 0.8, 0.6, 0.42, 0.2];
    const sides: THREE.Vector3[] = [];
    const fronts: THREE.Vector3[] = [];
    for (const t of ts) {
      const r = torsoAt(t);
      const e = g.ease + (t > 0.95 ? 0.012 : 0);
      pts.push(r.c.clone().addScaledVector(r.z, t > 0.95 ? -0.01 : 0));
      rx.push(t > 0.95 ? neckR * 1.9 : t > 0.88 ? b.sw + 0.04 + e : Math.max(r.rx, t < 0.5 ? rBottom : 0) + e);
      rz.push(t > 0.95 ? neckR * 1.8 : r.rz + e);
      sides.push(r.x);
      fronts.push(r.z);
    }
    const legs = legPath(g.hem).slice(1);
    legs.forEach((p, k) => {
      const f = (k + 1) / legs.length;
      pts.push(p);
      const w = legWidth(f, g.flare) + g.ease;
      rx.push(w);
      rz.push(w * (sitting ? 0.65 : b.depth + 0.18));
      sides.push(v3(1, 0, 0));
      fronts.push(J.front);
    });
    const n = pts.length;
    const gapAt = (i: number): number => g.gap[0] + (g.gap[1] - g.gap[0]) * Math.pow(i / (n - 1), 0.8);
    m.loft(ringsAlong(pts, rx, rz, (i) => sides[i], (i) => fronts[i], (i) => (sideOnly ? [-gapAt(i), gapAt(i)] : [gapAt(i), Math.PI * 2 - gapAt(i)])), g.paint);
  };
  if (o.open) garment(o.open);
  if (around.foil) {
    // A foil blanket round the shoulders, held closed at the chest and open below, to the thighs.
    garment({
      paint: { ...painted("foil", (c) => {
        fill(c, "#c3c8cd");
        let seed = 7;
        const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        for (let k = 0; k < 70; k++) {
          const x = rnd();
          const y = rnd();
          const s = 0.04 + rnd() * 0.08;
          c.fillStyle = ["#e9ecef", "#9aa1a8", "#f6f7f8", "#b0b6bc", "#d6dade"][k % 5];
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + s, y + s * 0.4);
          c.lineTo(x + s * 0.3, y + s);
          c.fill();
        }
        fill(c, "#a3a8ad", 0.3, 0.1, 0.012, 0.9);
        fill(c, "#e9ecef", 0, 0, 0.04, 1);
        fill(c, "#e9ecef", 0.96, 0, 0.04, 1);
      }), keep: true },
      hem: 0.25,
      gap: [0.35, 0.95],
      ease: 0.045,
      flare: 0.08,
    });
  }
  if (o.apron) {
    const ap = o.apron;
    const pts: THREE.Vector3[] = [];
    const rx: number[] = [];
    const rz: number[] = [];
    const span: number[] = [];
    for (const [t, w] of [[0.8, 0.62], [0.66, 0.66], [0.5, 0.9], [0.36, 1.05]] as [number, number][]) {
      const r = torsoAt(t);
      pts.push(r.c);
      rx.push(r.rx + 0.012);
      rz.push(r.rz + 0.012);
      span.push(w);
    }
    const legs = legPath(ap.hem).slice(1);
    legs.forEach((p, k) => {
      pts.push(p);
      const w = legWidth((k + 1) / legs.length, 0.02) + 0.012;
      rx.push(w);
      rz.push(w * (sitting ? 0.62 : b.depth + 0.14));
      span.push(sitting ? 0.9 : 0.8);
    });
    m.loft(ringsAlong(pts, rx, rz, () => v3(1, 0, 0), () => J.front, (i) => [-span[i], span[i]]), ap.paint, 10);
    // The neck strap and the waist tie.
    const top = torsoAt(0.8);
    const neckBack = torsoAt(1).c.clone().addScaledVector(J.chestFront, -neckR * 0.9).addScaledVector(J.up, -0.01);
    for (const s of SIDES) {
      const corner = top.c.clone().addScaledVector(top.x, s * Math.sin(0.62) * (top.rx + 0.012)).addScaledVector(top.z, Math.cos(0.62) * (top.rz + 0.012));
      m.seg(corner, neckBack.clone().addScaledVector(top.x, s * neckR * 1.1), 0.008, 0.008, flat(ap.strap));
    }
    const waist = torsoAt(0.48);
    m.loft([0.012, -0.012].map((dy) => ({ ...waist, c: waist.c.clone().addScaledVector(J.up, dy), rx: waist.rx + 0.016, rz: waist.rz + 0.016 })), flat(ap.strap), 14);
  }

  // Arms: a shoulder, the sleeve, an elbow, the forearm, a mitten hand with a thumb.
  const upperR = 0.16 * u * b.bulk ** 1.15 + baggy * 0.6;
  const foreR = 0.13 * u * b.bulk ** 1.1 + baggy * 0.5;
  const handPaint = o.hand ?? (has(cues, "clay") ? flat(CLAY) : skin);
  SIDES.forEach((s, i) => {
    const sh = J.shoulder[i];
    const el = J.elbow[i];
    const wr = J.wrist[i];
    const along = wr.clone().sub(el).normalize();
    const wide = o.wide ?? 1;
    m.ball(sh.clone().addScaledVector(J.side, -s * upperR * 0.15), v3(upperR * 1.08, upperR * 1.02, upperR * 1.05), o.sleeve);
    if (o.sleeves === "short") {
      const mid = sh.clone().lerp(el, 0.45);
      m.seg(sh, mid, upperR * 1.12, upperR * 1.08, o.sleeve);
      m.seg(mid, el, upperR * 0.9, foreR, o.arm);
      m.ball(el, v3(foreR, foreR, foreR), o.arm);
      m.seg(el, wr, foreR, foreR * 0.75, o.forearm);
    } else if (o.sleeves === "elbow") {
      const mid = sh.clone().lerp(el, 0.85);
      m.seg(sh, mid, upperR * 1.05, upperR * 1.05, o.sleeve);
      m.seg(mid, el, upperR * 0.85, foreR, o.arm);
      m.ball(el, v3(foreR, foreR, foreR), o.arm);
      m.seg(el, wr, foreR, foreR * 0.75, o.forearm);
    } else {
      m.seg(sh, el, upperR, foreR * 1.05, o.sleeve);
      m.ball(el, v3(foreR * 1.05, foreR * 1.05, foreR * 1.05), o.sleeve);
      const end = o.sleeves === "over" ? wr.clone().addScaledVector(along, 0.3 * u) : wr;
      m.seg(el, end, foreR * 1.05, o.sleeves === "over" ? foreR * 1.25 : foreR * 0.85 * wide, o.cuff ?? o.sleeve, { bulge: wide > 1 ? foreR * 0.1 : 0 });
    }
    if (o.sleeves !== "over") {
      // Back of the hand outward, thumb forward (as it hangs).
      // (Or the back of the hand away from where the pose turns the palm.)
      const palm = pose.palm?.[i];
      const n = palm ? orth(v3(-palm[0], -palm[1], -palm[2]), along) : orth(v3(s, 0, 0), along);
      if (n.lengthSq() < 1e-4) n.copy(orth(v3(0, 0, -1), along));
      n.normalize();
      const thumb = along.clone().cross(n).multiplyScalar(s).normalize();
      const k = b.bulk > 1.1 ? 1.12 : 1;
      const rot = new THREE.Matrix4().makeBasis(thumb, along, n);
      // A gloved hand where the data draws the glove (Prop.body).
      const glove = pose.hands?.color[i];
      const hand = glove ? flat(glove) : handPaint;
      m.ball(wr.clone().addScaledVector(along, 0.18 * u * k), v3(0.125 * u * k, 0.2 * u * k, 0.075 * u * k), hand, {
        rot,
        warp: (p) => {
          // Squarer across the knuckles, narrower at the wrist.
          if (p.y < 0) p.x *= 1 + 0.25 * p.y;
        },
      });
      const tDir = along.clone().add(thumb.clone().multiplyScalar(0.9)).normalize();
      m.ball(wr.clone().addScaledVector(along, 0.09 * u * k).addScaledVector(thumb, 0.09 * u * k), v3(0.042 * u * k, 0.085 * u * k, 0.042 * u * k), hand, {
        rot: new THREE.Matrix4().lookAt(v3(), tDir, n).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)),
      });
    }
  });

  // The neck, flaring a little into the shoulders.
  m.seg(J.neck.clone().addScaledVector(J.up, -0.12 * u), J.neck.clone().addScaledVector(J.up, 0.38 * u), neckR * 1.08, neckR * 0.92, skin);

  torsoExtras(m, face, figure, cues, J, b, torsoAt);
  m.within(J.head, () => head(m, face, cues, J, b, around));
  if (around.wet) drips(m, J, o, u, torsoAt, sitting);
  m.wet = null;
}

/** Water hanging from a wet figure's hems, cuffs and fingers, and two drops falling past the shins (as the cutouts show them). */
function drips(m: Mesher, J: Joints, o: Outfit, u: number, torsoAt: (t: number) => Ring, sitting: boolean): void {
  const water = kept(DROP);
  const drop = (c: THREE.Vector3, k = 1): void => m.ball(c, v3(0.015 * k, 0.026 * k, 0.015 * k), water, { warp: (p) => {
    // A teardrop: pointed at the top.
    if (p.y > 0) {
      p.x *= 1 - p.y * 0.7;
      p.z *= 1 - p.y * 0.7;
    }
  } });
  SIDES.forEach((_s, i) => {
    const along = J.wrist[i].clone().sub(J.elbow[i]).normalize();
    drop(J.wrist[i].clone().addScaledVector(along, (o.sleeves === "over" ? 0.34 : 0.36) * u).add(v3(0, -0.03, 0)));
  });
  // From the hem of whatever is outermost.
  const hemY = o.open ? 0.12 : o.coat ? (o.coat.hem > 0.5 ? 0.15 : 0.55) : torsoAt(0.05).c.y;
  if (!sitting) {
    const t = torsoAt(0.2);
    for (const s of SIDES) drop(v3(s * t.rx * 0.8, Math.max(0.05, hemY - 0.04), t.rz * 0.6), 1.1);
    // Two drops in the air, in front of and beside the shins.
    const shinFront = J.ankle[0].clone().lerp(J.knee[0], 0.6);
    drop(v3(shinFront.x + 0.12, 0.33, shinFront.z + 0.1));
    drop(v3(J.ankle[1].x - 0.1, 0.17, J.ankle[1].z + 0.08));
  }
}

/** What is worn on the body besides the clothes: tote, braid, hair down the back, headphones, scarf, harness, rope, knitting. */
function torsoExtras(m: Mesher, face: Face, figure: Figure, cues: Cue[], J: Joints, b: Build, torsoAt: (t: number) => Ring): void {
  const u = J.u;
  const back = -(b.sw * b.depth) - 0.01;
  const neckY = J.neck.clone().sub(J.pelvis).length();
  m.within(J.chest, () => {
    // A moment that draws the tote in its data (a prop shaped "tote") has it there instead.
    if (face.id === "yellow" && !has(cues, "tee") && !momentOf(figure)?.props.some((p) => p.shape === "tote")) {
      // A cream canvas tote on the left shoulder, a spiral sketchbook out of its top (the prop shapes, shapes/early.ts).
      const parts = (name: string, size: Vec3, color: string, colors: string[] = []) =>
        PROP_SHAPES[name]({ size, color, colors, rand: () => 0.5, detail: 1 });
      const put = (ps: ReturnType<typeof parts>, at: THREE.Vector3): void => {
        for (const p of ps) {
          const g = p.geometry;
          g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
          m.add(g, new THREE.Matrix4().makeTranslation(at.x, at.y, at.z), flat(p.color));
          g.dispose();
        }
      };
      put(parts("tote", [0.08, 0.3, 0.27], "#e9dfc8"), v3(b.sw + 0.065, 0.0, 0));
      put(parts("sketchbook", [0.03, 0.2, 0.17], "#3a3026", ["#f4eee0", "#9aa0a6"]), v3(b.sw + 0.065, 0.1, -0.03));
      m.seg(v3(b.sw + 0.065, 0.14, 0.09), v3(b.sw * 0.7, neckY - 0.3 * u, 0.0), 0.012, 0.012, flat("#e9dfc8"), { depth: 0.35 });
      m.seg(v3(b.sw + 0.065, 0.14, -0.09), v3(b.sw * 0.7, neckY - 0.3 * u, -0.02), 0.012, 0.012, flat("#e9dfc8"), { depth: 0.35 });
    }
    if (has(cues, "braid")) {
      // An auburn braid from the nape to the waist.
      for (let k = 0; k < 8; k++) {
        const t = k / 7;
        m.ball(v3(0, neckY + 0.02 - t * (neckY - 0.1), back - 0.012 + t * 0.012), v3(0.04 - t * 0.013, 0.052, 0.032), flat(k % 2 ? "#9a4426" : b.hair));
      }
    }
    if (has(cues, "long")) {
      // Dark hair past the shoulders, down the back, wide enough to show either side of the neck from the front.
      m.seg(v3(0, neckY + 0.6 * u, back + 0.05), v3(0, neckY - 0.8 * u, back - 0.004), 0.42 * u, 0.44 * u, flat(b.hair), { depth: 0.32 });
    }
    if (has(cues, "headphones")) {
      // Round the neck: the two ear cups resting on the collarbones either side of the throat, their grey cushions
      // facing out from the chest, and the headband up round the back of the neck joining them (a horseshoe, open at
      // the front), so they read as headphones and not as lumps.
      const dark = flat("#2a2a2a");
      const pad = flat("#6a6a6e");
      for (const s of SIDES) {
        m.ball(v3(s * 0.085, neckY - 0.04, 0.05), v3(0.04, 0.042, 0.02), dark);
        m.ball(v3(s * 0.085, neckY - 0.04, 0.066), v3(0.03, 0.032, 0.008), pad);
        // Each end of the band from its cup up the side of the neck and round to the back.
        m.seg(v3(s * 0.085, neckY - 0.012, 0.045), v3(s * 0.09, neckY + 0.005, -0.02), 0.009, 0.009, dark);
        m.seg(v3(s * 0.09, neckY + 0.005, -0.02), v3(s * 0.045, neckY + 0.01, -0.07), 0.009, 0.009, dark);
      }
      m.seg(v3(0.045, neckY + 0.01, -0.07), v3(-0.045, neckY + 0.01, -0.07), 0.009, 0.009, dark);
    }
    if (has(cues, "vest")) for (const s of [-0.03, 0.02]) m.seg(v3(s - 0.05, -0.12, back + 0.02), v3(s - 0.04, 0.12, back - 0.005), 0.009, 0.009, flat("#c9a76a"));
    if (has(cues, "neckscarf")) {
      m.seg(v3(0, neckY - 0.05, 0), v3(0, neckY + 0.04, 0), 0.075, 0.065, painted("scarf:diagonal", (c) => {
        fill(c, "#93C6EE");
        for (let k = -4; k < 8; k++) line(c, CREAM, 0.05, [[k * 0.15, 0], [k * 0.15 + 0.4, 1]]);
      }), { geo: shape().skirt });
      m.ball(v3(0.02, neckY - 0.06, 0.075), v3(0.036, 0.03, 0.025), flat(CREAM));
      m.seg(v3(0.02, neckY - 0.07, 0.08), v3(0.05, neckY - 0.16, 0.09), 0.02, 0.012, flat("#93C6EE"));
    }
    if (has(cues, "cloak")) {
      // The gown's tie, hanging loose from the waist at the sides.
      const w = torsoAt(0.46);
      for (const s of SIDES) {
        const at = v3(s * (w.rx + 0.03), neckY * 0.18, 0.03);
        m.seg(at, at.clone().add(v3(s * 0.02, -0.36, 0.02)), 0.016, 0.014, flat(figure.color ?? face.color), { depth: 0.4 });
      }
    }
    if (has(cues, "rope")) {
      // A climbing rope carried as a mountaineer's coil: five loops over the left shoulder and across the body to the
      // right hip, front and back, each sagging a little more than the last and spread apart, the rope two-tone (an
      // orange sheath flecked grey), tied off with turns round the bundle at the hip and a tail hanging from them.
      const chest = torsoAt(0.78);
      const mid = torsoAt(0.5);
      const hipR = torsoAt(0.2);
      const a = v3(b.sw * 0.7, neckY - 0.2 * u, 0);
      const z = (r: Ring, k: number): number => r.rz * k + 0.022;
      const loops = 5;
      for (let k = 0; k < loops; k++) {
        const s = (k - (loops - 1) / 2) * 0.016;
        const sag = k * 0.014;
        const side = -(hipR.rx + 0.035 + k * 0.006);
        const front = [
          v3(a.x + s * 0.6, a.y + 0.035, 0),
          v3(a.x * 0.75 + s * 0.4, a.y - 0.06, z(chest, 0.95)),
          v3(s * 0.8 - 0.01, neckY * 0.48 + s - sag * 0.4, z(mid, 1.05)),
          v3(-hipR.rx * 0.7 + s * 0.4, 0.06 * u + s * 0.5 - sag, z(hipR, 0.9)),
          v3(side, -0.01 * u - sag * 1.1, z(hipR, 0.35)),
        ];
        const loop = [...front, ...front.slice(1, -1).reverse().map((p) => v3(p.x, p.y, -p.z)), front[0]];
        // The two sides at the hip meet round the hip's side, not through it.
        loop.splice(front.length, 0, v3(side, -0.01 * u - sag * 1.1, -z(hipR, 0.35)));
        for (let i = 0; i + 1 < loop.length; i++) {
          const fleck = (i + k) % 3 === 2;
          m.seg(loop[i], loop[i + 1], 0.0095, 0.0095, flat(fleck ? ROPE_FLECK : ROPE), { front: v3(0, 0, Math.sign(loop[i].z + loop[i + 1].z) || 1) });
        }
      }
      // The tie-off: three turns round the bundle at the right hip, and the tail hanging from them.
      const tie = v3(-(hipR.rx + 0.05), 0.0, 0);
      for (let i = 0; i < 3; i++) m.ball(tie.clone().add(v3(0, -0.03 * u - i * 0.022, 0)), v3(0.03, 0.011, 0.07), flat(ROPE_FLECK));
      m.seg(tie.clone().add(v3(0, -0.1 * u, 0.02)), tie.clone().add(v3(0.01, -0.3 * u, 0.04)), 0.0095, 0.0085, flat(ROPE));
    }
  });
  m.within(J.body, () => {
    if (has(cues, "harness")) {
      // A climbing harness: a padded waist belt edged in pale grey with a buckle at the front; a leg loop round each
      // thigh, joined to the belt at the front by a belay loop (the ring the rope ties into); two carabiners clipped to
      // gear loops on the hips; a chalk bag hanging at the back.
      const w = torsoAt(0.32);
      const strap = flat(STRAP);
      const edge = flat(STRAP_EDGE);
      const alloy = flat(ALLOY);
      const y = w.c.clone().sub(J.pelvis).dot(J.up);
      const belt = (dy: number, grow: number) => ({ c: v3(0, y + dy, 0), x: v3(1, 0, 0), z: v3(0, 0, 1), rx: w.rx + grow, rz: w.rz + grow });
      m.loft([belt(0.032, 0.014), belt(-0.032, 0.014)], strap, 16);
      for (const dy of [0.034, -0.034]) m.loft([belt(dy + 0.004, 0.016), belt(dy - 0.004, 0.016)], edge, 16);
      m.box(v3(0, y, w.rz + 0.022), v3(0.05, 0.04, 0.01), alloy);
      // The leg loops, and the belay loop: from the belt's front down to a ring between the legs' tops, the two leg
      // loops tied in to it.
      const legY = -0.17;
      const ring = v3(0, legY + 0.02, w.rz * 0.75 + 0.02);
      for (const s of SIDES) {
        const t = v3(s * b.hw * 0.78, legY, 0.02);
        m.loft([0.02, -0.02].map((dy) => ({ c: t.clone().add(v3(0, dy, 0)), x: v3(1, 0, 0), z: v3(0, 0, 1), rx: J.thighR * 1.14, rz: J.thighR * 1.16 })), strap, 12);
        m.seg(v3(s * b.hw * 0.4, legY + 0.005, J.thighR * 1.1 + 0.02), ring.clone().add(v3(s * 0.012, 0, 0)), 0.011, 0.011, strap);
      }
      m.seg(v3(0, y - 0.03, w.rz + 0.016), ring.clone().add(v3(0.018, 0.0, 0.005)), 0.012, 0.012, edge);
      m.seg(v3(0, y - 0.03, w.rz + 0.016), ring.clone().add(v3(-0.018, 0.0, 0.005)), 0.012, 0.012, edge);
      m.ball(ring, v3(0.026, 0.014, 0.012), edge);
      // Carabiners on the gear loops, either hip: a D of bare metal each, hanging.
      for (const s of SIDES) {
        const c = v3(s * (w.rx + 0.018), y - 0.075, w.rz * 0.45);
        const pts = [v3(0, 0.035, 0), v3(0.016 * s, 0.02, 0), v3(0.016 * s, -0.02, 0), v3(0, -0.035, 0), v3(-0.008 * s, 0, 0), v3(0, 0.035, 0)];
        for (let i = 0; i + 1 < pts.length; i++) m.seg(c.clone().add(pts[i]), c.clone().add(pts[i + 1]), 0.005, 0.005, alloy);
      }
      // The chalk bag at the back: a short soft cylinder, its rim turned down in pale grey.
      const bag = v3(0, y - 0.05, -(w.rz + 0.05));
      m.seg(bag.clone().add(v3(0, -0.06, 0)), bag.clone().add(v3(0, 0.04, 0)), 0.042, 0.048, flat("#5a4e44"));
      m.seg(bag.clone().add(v3(0, 0.035, 0)), bag.clone().add(v3(0, 0.055, 0)), 0.05, 0.05, edge);
    }
  });
  if (figure.scarf && figure.scarf > 0) {
    // Knitting between the hands, its length hanging down, a pink band every forearm's length; the rest on the floor.
    const mid = J.wrist[0].clone().add(J.wrist[1]).multiplyScalar(0.5).add(v3(0, 0, 0.04));
    const w = 0.15;
    const top = mid.y - 0.01;
    const hang = Math.min(figure.scarf, Math.max(0.02, top - 0.01));
    // A pink band from 0.28 to 0.3 of every 0.3, as the cutouts have it.
    const isPink = (d: number): boolean => d % 0.3 >= 0.28 - 1e-6;
    const segLen = (d: number): number => {
      const r = d % 0.3;
      return r < 0.28 - 1e-6 ? 0.28 - r : 0.3 - r;
    };
    const run = (from: number, to: number, place: (d: number) => THREE.Vector3, size: (l: number) => THREE.Vector3): void => {
      let d = from;
      while (d < to - 1e-4) {
        const l = Math.max(0.004, Math.min(segLen(d), to - d));
        m.box(place(d + l / 2), size(l), flat(isPink(d) ? KNIT_PINK : KNIT_OLIVE));
        d += l;
      }
    };
    run(0, hang, (d) => v3(mid.x, top - d, mid.z), (l) => v3(w, l, 0.02));
    const rest = Math.min(figure.scarf - hang, 1.4);
    if (rest > 0.01) run(hang, hang + rest, (d) => v3(mid.x, 0.012, mid.z + 0.02 + (d - hang)), (l) => v3(w, 0.02, l));
    for (const s of SIDES) m.seg(mid.clone().add(v3(s * 0.13, 0.08, 0)), mid.clone().add(v3(-s * 0.06, -0.02, 0.02)), 0.006, 0.006, flat("#b9b9b4"));
  }
}

/** The head, in its own frame (centre at the origin, front +z): face, hair, headgear. */
function head(m: Mesher, face: Face, cues: Cue[], J: Joints, b: Build, around: Around): void {
  const { rx, ry, rz } = J;
  const H = shape().head;
  const skin = kept(b.skin);
  const hairC = b.hair;
  const marks: FaceMarks = {
    glasses: has(cues, "glasses"),
    freckles: face.id === "red",
    beard: has(cues, "beard") ? hairC : undefined,
    mouth: has(cues, "laugh") ? "laugh" : has(cues, "agape") ? "agape" : undefined,
    child: b.child,
  };
  // A skull a little narrower at the jaw, the chin forward.
  const jaw = (p: THREE.Vector3): void => {
    if (p.y < 0) {
      const k = -p.y;
      p.x *= 1 - 0.2 * k * k;
      p.z *= 1 - 0.08 * k;
      if (p.z > 0) p.z += 0.04 * k;
    }
  };
  m.ball(v3(), v3(rx, ry, rz), skin, { geo: H, warp: jaw });
  m.ball(v3(), v3(rx * 1.006, ry * 1.006, rz * 1.006), { ...faceTile(b.skin, has(cues, "beard") ? hairC : shade(hairC === "#efe8d4" ? "#b8ad98" : hairC, 1), marks, face.id), keep: true }, { geo: shape().face, warp: jaw });
  // A nose; ears.
  m.ball(v3(0, -0.2 * ry, rz * 0.97), v3(0.13 * rx, 0.17 * ry, 0.14 * rz), skin);
  for (const s of SIDES) m.ball(v3(s * rx * 0.97, -0.06 * ry, -0.04 * rz), v3(0.13 * rx, 0.24 * ry, 0.17 * rz), skin);
  const hair = flat(hairC);
  const shell = (style: Hair, k = 1.08, dy = 0.03, warp?: (p: THREE.Vector3) => void): void =>
    m.ball(v3(0, dy * ry, -0.03 * rz), v3(rx * k, ry * k, rz * k), hairTile(style, hairC, face.id), { geo: H, warp });
  /** Curls round the head: a ring at the nape and sides, and over the crown unless something covers it. */
  /** Curls round the head: under a helmet, a mass of them round the sides and nape; bare, over the crown too; in a hood, only the fringe. */
  const curls = (cover: "none" | "helmet" | "hood", k = 1): void => {
    const bead = shape().bead;
    const at = (az: number, el: number, r: number): void => {
      const c = Math.cos(el * DEG);
      m.ball(v3(Math.sin(az * DEG) * c * rx * 1.02 * k, Math.sin(el * DEG) * ry * 1.0 * k, Math.cos(az * DEG) * c * rz * 1.0 * k - 0.02 * rz), v3(r * rx, r * rx, r * rx), hair, { geo: bead });
    };
    if (cover !== "hood") {
      for (let az = 62; az <= 298; az += 26) at(az, 8, 0.27);
      for (let az = 75; az <= 285; az += 30) at(az + 13, -22, 0.25);
    }
    if (cover === "none") {
      for (let az = 0; az < 360; az += 36) at(az, 42, 0.3);
      for (const az of [0, 90, 180, 270]) at(az, 70, 0.3);
    }
    // A fringe of curls, under a hood or a helmet too.
    for (const az of [-36, -12, 12, 36]) at(az, cover === "none" ? 50 : 40, 0.22);
  };
  if (has(cues, "beard")) {
    m.ball(v3(0, -0.52 * ry, 0.4 * rz), v3(rx * 0.9, ry * 0.6, rz * 0.64), hair, { geo: H });
    // A moustache over the mouth; open (laughing, agape), the mouth shows through the beard.
    m.ball(v3(0, -0.3 * ry, rz * 0.92), v3(rx * 0.42, ry * 0.12, rz * 0.14), hair);
    if (marks.mouth) m.ball(v3(0, -0.47 * ry, rz * 1.02), v3(rx * 0.2, ry * (marks.mouth === "laugh" ? 0.15 : 0.13), rz * 0.06), kept("#5a1e1e"));
    shell("short", 1.06);
    // A pencil behind the ear.
    m.seg(v3(-rx * 1.02, 0.12 * ry, 0.25 * rz), v3(-rx * 1.02, 0.25 * ry, -0.6 * rz), 0.008, 0.006, flat("#e7b93c"));
  }
  if (has(cues, "wrap")) {
    // A tall headwrap with cream zigzag bands, a knot at the front.
    m.ball(v3(0, 0.72 * ry, -0.12 * rz), v3(rx * 1.14, ry * 1.02, rz * 1.16), painted(`wrap:${face.color}`, (c) => {
      fill(c, face.color);
      for (let k = 0; k < 4; k++) zigzag(c, CREAM, 0.15 + k * 0.17, 0.03, 9, 0.028);
    }), { geo: H, warp: (p) => {
      if (p.y > 0.3) p.z -= (p.y - 0.3) * 0.25;
    } });
    m.ball(v3(0, 0.62 * ry, rz * 0.95), v3(rx * 0.32, ry * 0.25, rz * 0.2), flat(face.color));
  }
  if (has(cues, "bun")) {
    shell("sleek", 1.05);
    m.ball(v3(0, 1.1 * ry, -0.15 * rz), v3(0.4 * rx, 0.33 * ry, 0.4 * rz), hair);
  }
  if (has(cues, "puff")) {
    shell("buzz", 1.04);
    const R = b.top / 2 + 0.25 * ry;
    m.ball(v3(0, ry + b.top - R, -0.25 * rz), v3(R * 1.15, R, R * 1.05), hair, { geo: H });
  }
  if (has(cues, "cap")) {
    shell("short", 1.05);
    m.ball(v3(0, 0.38 * ry, -0.02 * rz), v3(rx * 1.12, ry * 0.76, rz * 1.14), painted(`cap:${face.color}`, (c) => fill(c, face.color, 0, 0, 1, 0.5)), { geo: H });
    m.ball(v3(0, 0.42 * ry, rz * 1.02), v3(rx * 0.75, 0.012, rz * 0.42), flat(shade(face.color, 0.65)), { rot: new THREE.Matrix4().makeRotationX(-0.12), warp: (p) => {
      if (p.z < 0) p.z = 0;
    } });
    m.ball(v3(0, 1.12 * ry, -0.02 * rz),v3(0.12 * rx, 0.06 * ry, 0.12 * rx), flat(shade(face.color, 0.8)));
  }
  if (has(cues, "buzz")) shell("buzz", 1.03);
  if (has(cues, "shaggy")) {
    shell("shaggy", 1.14, 0.02, (p) => {
      if (p.y < 0.2) {
        const k = 1 + 0.12 * (0.2 - p.y);
        p.x *= k;
        if (p.z < 0) p.z *= k;
      }
    });
    m.ball(v3(0, -0.25 * ry, -0.55 * rz), v3(rx * 1.05, ry * 0.85, rz * 0.62), hair);
  }
  if (has(cues, "long")) shell("long", 1.08, 0.03, (p) => {
    if (p.y < 0) {
      p.x *= 1 + 0.1 * -p.y;
    }
  });
  if (has(cues, "braid")) shell("sleek", 1.05);
  if (has(cues, "pillbox", "wings")) {
    shell("sleek", 1.05);
    m.ball(v3(0, -0.45 * ry, -0.95 * rz), v3(0.4 * rx, 0.34 * ry, 0.34 * rz), hair);
    const capTop = v3(0.05 * rx, 0.78 * ry + 0.07, 0.15 * rz);
    m.seg(v3(0.05 * rx, 0.78 * ry, 0.15 * rz), capTop, rx * 0.62, rx * 0.6, flat(shade(face.color, 0.8)), { front: v3(0, -0.2, 1) });
    m.ball(capTop, v3(rx * 0.6, 0.004, rx * 0.6), flat(shade(face.color, 0.8)), { rot: new THREE.Matrix4().makeRotationX(-0.2) });
    if (has(cues, "wings")) {
      // The winged badge on the front of the cap.
      const n = v3(0, -0.2, 1).normalize();
      m.decal(v3(0.05 * rx, 0.78 * ry + 0.035, 0.15 * rz + rx * 0.6 + 0.004), n, v3(0, 1, 0), 0.07, stickerTile("wings"));
    }
  }
  if (has(cues, "bob")) shell("bob", 1.13, 0.02, (p) => {
    // Hair hangs straight and flares a little at the ends.
    if (p.y < 0.15) {
      const k = 1 + 0.18 * (0.15 - p.y);
      p.x *= k;
      if (p.z < 0.3) p.z *= k;
    }
  });
  if (has(cues, "hood")) {
    curls("hood");
    m.ball(v3(0, 0.05 * ry, -0.1 * rz), v3(rx * 1.32, ry * 1.2, rz * 1.32), painted(`hood:${face.color}`, (c) => {
      fill(c, face.color);
      c.clearRect(0.36, 0.3, 0.28, 1);
      fill(c, shade(face.color, 0.8), 0.33, 0.28, 0.03, 0.72);
      fill(c, shade(face.color, 0.8), 0.64, 0.28, 0.03, 0.72);
    }), { geo: H });
  } else if (has(cues, "curls")) {
    shell("curls", 1.04);
    curls(has(cues, "helmet") ? "helmet" : "none", has(cues, "helmet") ? 1.04 : 1.06);
  }
  if (has(cues, "helmet")) {
    m.ball(v3(0, 0.22 * ry, -0.03 * rz), v3(rx * 1.22, ry * 1.08, rz * 1.24), painted("helmet:cream", (c) => {
      fill(c, "#ece4d0", 0, 0, 1, 0.42);
      for (const x of [0.12, 0.3, 0.7, 0.88]) fill(c, "#b9ae96", x - 0.02, 0.05, 0.04, 0.22);
      fill(c, "#b9ae96", 0, 0.4, 1, 0.025);
    }), { geo: H });
    if (has(cues, "rainbow")) {
      // The rainbow sticker on the front of the helmet, big enough to read across a room.
      const el = 48 * DEG;
      const n = v3(0, Math.sin(el), Math.cos(el));
      const c = v3(0, 0.22 * ry + Math.sin(el) * ry * 1.08, -0.03 * rz + Math.cos(el) * rz * 1.24).addScaledVector(n, 0.006);
      m.decal(c, n, v3(0, 1, 0), 0.085, stickerTile("rainbow"));
    }
  }
  if (has(cues, "firehelmet")) {
    m.ball(v3(0, 0.3 * ry, 0), v3(rx * 1.27, ry * 1.02, rz * 1.27), painted("helmet:white", (c) => {
      fill(c, "#f4f2ec", 0, 0, 1, 0.5);
      fill(c, "#d8d4c8", 0.48, 0, 0.04, 0.5);
    }), { geo: H });
    // The brim, longer at the back; a badge on the front.
    m.ball(v3(0, 0.22 * ry, -0.25 * rz), v3(rx * 1.6, 0.012, rz * 1.9), flat("#f4f2ec"));
    m.box(v3(0, 0.6 * ry, rz * 1.15), v3(rx * 0.4, ry * 0.32, 0.012), flat(BRASS), new THREE.Matrix4().makeRotationX(-0.45));
  }
  if (!cues.some((c) => ["beard", "wrap", "bun", "puff", "cap", "buzz", "shaggy", "long", "braid", "pillbox", "wings", "bob", "hood", "curls", "helmet", "firehelmet"].includes(c))) {
    shell("short");
    m.ball(v3(0, 0.75 * ry, -0.2 * rz), v3(rx * 0.75, ry * 0.32, rz * 0.7), hair);
  }
  if (around.wet && !has(cues, "hood", "helmet", "firehelmet", "cap", "wrap", "pillbox")) {
    // A drop at the ends of the hair, behind.
    m.ball(v3(rx * 0.4, -ry * 0.62, -rz * 0.85), v3(0.012, 0.02, 0.012), kept(DROP));
  }
}

// ---------------------------------------------------------------- the cat

function cat(m: Mesher, face: Face, penned = false, paws: (THREE.Vector3 | null)[] = []): void {
  const k = face.height / 0.44;
  const c = flat(face.color);
  const L = face.width * 0.55 * k;
  // A body slung between the shoulders and haunches.
  m.ball(v3(0, 0.21 * k, 0), v3(0.075 * k, 0.085 * k, L / 2), c, { geo: shape().head, warp: (p) => {
    if (p.z > 0.3) p.y += (p.z - 0.3) * 0.15;
  } });
  const hc = v3(0, 0.31 * k, L / 2 + 0.035 * k);
  m.ball(hc, v3(0.07 * k, 0.062 * k, 0.064 * k), c, { geo: shape().head });
  // The face: yellow eyes, as the cutouts have them, on a mask.
  m.ball(hc, v3(0.0705 * k, 0.0625 * k, 0.0645 * k), painted(`catface:${face.color}`, (g) => {
    fill(g, face.color);
    for (const s of [-1, 1]) {
      g.save();
      g.translate(0.5 + s * 0.17, 0.52);
      g.scale(1, 1.2);
      oval(g, "#d8c04a", 0, 0, 0.1, 0.1);
      oval(g, INK, 0, 0, 0.03, 0.08);
      g.restore();
    }
    oval(g, "#c98a8a", 0.5, 0.78, 0.04, 0.035);
  }), { geo: shape().face });
  m.ball(hc.clone().add(v3(0, -0.02 * k, 0.05 * k)), v3(0.035 * k, 0.026 * k, 0.03 * k), c);
  // Ears: the left one torn, a notch out of its edge and the tip gone.
  // The ears stand a little fore and aft of each other, so the torn one's outline shows side-on too.
  for (const s of SIDES) {
    const dz = s * 0.014 * k;
    const base = hc.clone().add(v3(s * 0.04 * k, 0.04 * k, dz));
    const tip = hc.clone().add(v3(s * 0.055 * k, 0.115 * k, dz - 0.008 * k));
    if (s === 1) {
      // Torn off short, and a bite out of the front edge: two ragged points.
      const stump = base.clone().lerp(tip, 0.5);
      m.seg(base, stump, 0.03 * k, 0.018 * k, c, { depth: 0.55, front: v3(s, 0, 0) });
      m.seg(stump.clone().add(v3(0, 0, -0.009 * k)), stump.clone().add(v3(s * 0.006 * k, 0.03 * k, -0.014 * k)), 0.009 * k, 0.002, c, { depth: 0.5 });
      m.seg(stump.clone().add(v3(0, 0, 0.011 * k)), stump.clone().add(v3(s * 0.004 * k, 0.016 * k, 0.016 * k)), 0.007 * k, 0.002, c, { depth: 0.5 });
    } else m.seg(base, tip, 0.03 * k, 0.002, c, { depth: 0.55, front: v3(s, 0, 0) });
  }
  for (const [i, s] of SIDES.entries())
    for (const z of [L * 0.33, -L * 0.33]) {
      const paw = z > 0 ? paws[i] : null;
      if (paw) {
        // Raised and put out: from the chest, the elbow a little low, to the paw on the thing (short of it if too far).
        const shoulder = v3(s * 0.04 * k, 0.19 * k, z + 0.03 * k);
        const to = paw.clone().sub(shoulder);
        to.setLength(Math.min(to.length(), 0.24 * k));
        const end = shoulder.clone().add(to);
        const elbow = shoulder.clone().lerp(end, 0.45).add(v3(0, -0.025 * k, 0));
        m.seg(shoulder, elbow, 0.021 * k, 0.017 * k, c);
        m.seg(elbow, end, 0.017 * k, 0.014 * k, c);
        m.ball(end, v3(0.019 * k, 0.014 * k, 0.022 * k), c);
        continue;
      }
      m.seg(v3(s * 0.042 * k, 0.17 * k, z), v3(s * 0.04 * k, 0.015, z + 0.01), 0.02 * k, 0.014 * k, c);
      m.ball(v3(s * 0.04 * k, 0.012, z + 0.02), v3(0.016 * k, 0.012, 0.022 * k), c);
    }
  // Shut in (a carrier), the tail is wrapped round the flank instead of raised behind.
  const tail = penned
    ? [v3(0, 0.2 * k, -L / 2), v3(0.05 * k, 0.09 * k, -L / 2 - 0.01 * k), v3(0.09 * k, 0.03 * k, -L / 2 + 0.07 * k), v3(0.1 * k, 0.025 * k, -L * 0.05), v3(0.08 * k, 0.025 * k, L * 0.3)]
    : [v3(0, 0.22 * k, -L / 2), v3(0, 0.14 * k, -L / 2 - 0.08 * k), v3(0, 0.16 * k, -L / 2 - 0.17 * k), v3(0, 0.27 * k, -L / 2 - 0.22 * k), v3(0, 0.38 * k, -L / 2 - 0.2 * k)];
  for (let i = 0; i + 1 < tail.length; i++) m.seg(tail[i], tail[i + 1], 0.017 * k, 0.014 * k, c);
}

// ---------------------------------------------------------------- materials

interface KitHooks {
  tint: { value: THREE.Vector3 };
  rimPx: { value: number } | null;
  rimColor: { value: THREE.Color } | null;
}

/**
 * The card kit's shared figure uniforms (night tint, rim width and colour), read from the material function it
 * hands buildFigure without changing it: its compile hook is run on an empty shader to collect them.
 */
const hooks = new WeakMap<CardMaterial, KitHooks>();
function kitHooks(mat: CardMaterial): KitHooks {
  let k = hooks.get(mat);
  if (k) return k;
  const probe = document.createElement("canvas");
  probe.width = probe.height = 1;
  const material = mat(probe);
  const shader = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: "", fragmentShader: "" };
  try {
    material.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
  } catch {
    // Not a hook we know: no tint.
  }
  (material as THREE.MeshBasicMaterial).map?.dispose();
  material.dispose();
  const u = shader.uniforms;
  k = {
    tint: (u.uFigTint as { value: THREE.Vector3 } | undefined) ?? { value: new THREE.Vector3(1, 1, 1) },
    rimPx: (u.uRimPx as { value: number } | undefined) ?? null,
    rimColor: (u.uRimColor as { value: THREE.Color } | undefined) ?? null,
  };
  hooks.set(mat, k);
  return k;
}

/** The key light's direction, fixed in the world: from above, a little to the west and south. */
const LIGHT = { value: new THREE.Vector3(-0.4, 0.85, 0.35).normalize() };
const resolution = { value: new THREE.Vector2(1, 1) };
const drawn = new THREE.Vector2();
const PAPER = new THREE.Color("#fbf6ec");

const materials = new Map<object, { body: THREE.ShaderMaterial; rim: THREE.ShaderMaterial | null }>();
function materialsFor(k: KitHooks, rim: boolean): { body: THREE.ShaderMaterial; rim: THREE.ShaderMaterial | null } {
  let mats = materials.get(k.tint);
  if (mats) return mats;
  const map = { value: atlas().texture };
  const paper = k.rimColor ?? { value: PAPER };
  const body = new THREE.ShaderMaterial({
    uniforms: {
      uAtlas: map, uTint: k.tint, uLight: LIGHT, uPaper: paper,
      // The shadow tone: darker and a little cooler, as gouache goes in shade; the soft paper edge, and the grain.
      uShade: { value: new THREE.Vector3(0.72, 0.74, 0.82) },
      uEdge: { value: rim && !LOW ? 0.26 : 0 },
      uGrain: { value: LOW ? 0 : 0.07 },
    },
    vertexColors: true,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
varying vec3 vC;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vVN;
varying vec3 vVP;
varying vec3 vP;
void main() {
  vC = color;
  vUv = uv;
  vN = mat3(modelMatrix) * normal;
  vVN = normalMatrix * normal;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vVP = mv.xyz;
  vP = position;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D uAtlas;
uniform vec3 uTint;
uniform vec3 uLight;
uniform vec3 uPaper;
uniform vec3 uShade;
uniform float uEdge;
uniform float uGrain;
varying vec3 vC;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vVN;
varying vec3 vVP;
varying vec3 vP;
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
void main() {
  vec4 t = texture2D(uAtlas, vUv);
  if (t.a < 0.5) discard;
  float facing = gl_FrontFacing ? 1.0 : -1.0;
  vec3 n = normalize(vN) * facing;
  // Two tones, as the house: lit, or the shadow tone, with a narrow soft step between.
  float lit = smoothstep(-0.05, 0.07, dot(n, uLight));
  vec3 c = t.rgb * vC * mix(uShade, vec3(1.0), lit);
  // Paper grain, fixed to the figure.
  float gr = noise(vP * 260.0) * 0.6 + noise(vP * 90.0) * 0.4;
  c *= 1.0 + (gr - 0.5) * uGrain;
  // A soft paper edge where the surface turns away: the cut edge of the card catching the light.
  vec3 vn = normalize(vVN) * facing;
  float edge = 1.0 - abs(dot(vn, normalize(-vVP)));
  c = mix(c, uPaper, smoothstep(0.7, 0.98, edge) * uEdge);
  gl_FragColor = vec4(c * uTint, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const rimMat = rim && !LOW && k.rimPx && k.rimColor
    ? new THREE.ShaderMaterial({
      uniforms: { uAtlas: map, uTint: k.tint, uRimPx: k.rimPx, uRimColor: k.rimColor, uRes: resolution },
      side: THREE.BackSide,
      // Behind the figure's own surfaces, so an open garment's inside never takes the rim colour.
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 4,
      vertexShader: /* glsl */ `
uniform float uRimPx;
uniform vec2 uRes;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 c = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vec2 d = (projectionMatrix * vec4(normalize(normalMatrix * normal), 0.0)).xy;
  float l = length(d);
  d = l > 1e-5 ? d / l : vec2(0.0);
  c.xy += d * uRimPx * 1.15 / uRes * c.w;
  gl_Position = c;
}`,
      fragmentShader: /* glsl */ `
uniform sampler2D uAtlas;
uniform vec3 uTint;
uniform vec3 uRimColor;
varying vec2 vUv;
void main() {
  if (texture2D(uAtlas, vUv).a < 0.5) discard;
  // A thin paper rim, a shade off white; the body's own paper edge (uEdge) fades into it, so it reads as the
  // card's cut edge rather than a drawn outline.
  gl_FragColor = vec4(uRimColor * uTint * 0.95, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    })
    : null;
  mats = { body, rim: rimMat };
  materials.set(k.tint, mats);
  return mats;
}

// ---------------------------------------------------------------- the figure

/**
 * A figure as a posed mannequin: one merged mesh at the figure's position and
 * facing (its front towards +z, as the cutouts'), taking taps like a cutout
 * (userData.figure on the mesh), and a paper rim drawn as a hull behind it.
 * `pose` overrides the figure's own (for looking at a posture on its own).
 */
/**
 * Dev only (from the console): each arm of a posed figure, how far its wrist ends from what the hand is put on (the
 * wrist sits a little short by design), and how deep its elbow and the middle of its forearm are inside the torso
 * (metres; positive means through the body).
 */
export function armCheck(figure: Figure, face: Face): { side: string; miss: number; elbowIn: number; foreIn: number }[] {
  if (face.cat) return [];
  const pose = poseOf(figure);
  const b = BUILDS[face.id] ?? FALLBACK;
  const J = joints(face.height - b.top, b, pose, figure);
  // Inside the torso: within its half-width across and its half-depth front to back, between hips and neck.
  const inside = (p: THREE.Vector3): number => {
    const rel = p.clone().sub(J.pelvis);
    const along = rel.dot(J.up);
    const len = J.neck.clone().sub(J.pelvis).dot(J.up);
    if (along < 0 || along > len) return -1;
    const across = Math.abs(rel.dot(J.side));
    const depth = Math.abs(rel.dot(J.chestFront));
    return Math.min(b.sw * 0.9 - across, b.sw * b.depth - depth);
  };
  return SIDES.map((_, i) => {
    const target = pose.reach[i];
    const miss = target ? J.wrist[i].distanceTo(toLocal(figure, target)) : 0;
    const mid = J.elbow[i].clone().lerp(J.wrist[i], 0.5);
    return { side: i ? "right" : "left", miss: +miss.toFixed(3), elbowIn: +inside(J.elbow[i]).toFixed(3), foreIn: +inside(mid).toFixed(3) };
  });
}

export function buildMannequin(figure: Figure, face: Face, mat: CardMaterial, pose?: Pose): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...figure.position);
  group.rotation.y = (180 - figure.facing) * DEG;
  const m = new Mesher();
  const posed = face.cat ? null : pose ?? poseOf(figure);
  if (!posed) {
    const penned = pennedIn(figure, face);
    // Back from the bars, so only the nose comes up to them.
    if (penned) m.frame.makeTranslation(0, 0, -0.03);
    // A paw put out to something (the pose table's `reach`, its own left then right): that foreleg raised to it.
    const moment = momentOf(figure);
    const paws = (moment ? tableReach(moment, figure) : null) ?? [null, null];
    cat(m, face, penned, paws.map((p) => (p ? toLocal(figure, p) : null)));
  }
  else {
    const b = BUILDS[face.id] ?? FALLBACK;
    if (posed.kind === "lie") {
      // On the back, head away from the facing, the back of the chest resting on the floor.
      const back = (b.sw * 0.92 + 0.01) * (b.depth + 0.04) + b.belly * 0.3;
      m.frame.makeTranslation(0, back, 0).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
    }
    person(m, face, figure, posed, aroundOf(figure));
  }
  const geo = m.geometry();
  const k = kitHooks(mat);
  const mats = materialsFor(k, readSwitches().rim);
  const mesh = new THREE.Mesh(geo, mats.body);
  mesh.userData.figure = figure;
  mesh.userData.triangles = geo.index!.count / 3;
  group.add(mesh);
  if (mats.rim) {
    const hull = new THREE.Mesh(geo, mats.rim);
    hull.raycast = () => {};
    hull.onBeforeRender = (renderer) => {
      renderer.getDrawingBufferSize(drawn);
      resolution.value.copy(drawn);
    };
    group.add(hull);
  }
  group.userData.footprint = { across: face.width, along: face.cat ? face.width : face.width * 0.6, feet: figure.position[1] };
  return group;
}
