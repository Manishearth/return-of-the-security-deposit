import * as THREE from "three";
import { deposit } from "../game/deposit";
import { built, type Cue, type Face, type Figure, type Moment, type Prop, type Vec3 } from "../game/types";
import type { CardMaterial } from "./figures";
import { readSwitches } from "./looks";

// `?fig=3d`: each person as a jointed low-poly mannequin, a painted wooden or
// folded-paper figure built in code, instead of the drawn cutouts. A trial:
// poses for one moment (m13, move-out; g1 has a few too), the rest derived
// from the figure flags the game already gives (sitting, height).
//
// Every figure is one merged mesh (posed once: scenes are frozen), drawn with
// one shared material over one shared painted atlas (garment patterns, faces,
// hair), plus one shared paper-rim hull. Colours are flat; light is two tones
// from a fixed key, as the house is painted; the per-look figure tint is the
// card kit's own uniform. Nothing here names a person: looks are keyed by face
// id (a colour) and by cue.

const DEG = Math.PI / 180;
const INK = "#1f1b16";
const CREAM = "#efe3c8";
const BRASS = "#c8a64a";
const CLAY = "#8f7f76";
const WHITE = "#ffffff";

// ---------------------------------------------------------------- the painted atlas

const TILE = 128;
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
  const { canvas, texture } = atlas();
  const g = canvas.getContext("2d")!;
  g.save();
  g.translate((i % COLS) * TILE, Math.floor(i / COLS) * TILE);
  g.beginPath();
  g.rect(0, 0, TILE, TILE);
  g.clip();
  g.scale(TILE, TILE);
  draw(g);
  g.restore();
  texture.needsUpdate = true;
  return i;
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
const line = (g: CanvasRenderingContext2D, c: string, w: number, pts: [number, number][], dash: number[] = []): void => {
  g.strokeStyle = c;
  g.lineWidth = w;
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
/** Draws at x and again a whole turn either side, for marks that cross the back seam. */
const wrapX = (draw: (dx: number) => void): void => [-1, 0, 1].forEach(draw);

/** A part's paint: a vertex colour multiplied with an atlas tile (white tiles take the colour as is). */
interface Paint {
  c: string;
  t: string;
  draw?: Draw;
}
const flat = (c: string): Paint => ({ c, t: "plain" });
const painted = (t: string, draw: Draw): Paint => ({ c: WHITE, t, draw });

// ---- garments

function ribs(g: CanvasRenderingContext2D, base: string, rib: string, n = 18): void {
  fill(g, base);
  for (let k = 0; k < n; k++) fill(g, rib, (k + 0.5) / n - 0.006, 0, 0.012, 1);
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
function gingham(g: CanvasRenderingContext2D, base: string, dark: string): void {
  fill(g, base);
  g.globalAlpha = 0.45;
  for (let k = 0; k < 20; k += 2) {
    fill(g, dark, k / 20, 0, 1 / 20, 1);
    fill(g, dark, 0, k / 20, 1, 1 / 20);
  }
  g.globalAlpha = 1;
}
function flour(g: CanvasRenderingContext2D, spots: [number, number, number][]): void {
  g.globalAlpha = 0.8;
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
}

function faceTile(skin: string, f: FaceMarks): Paint {
  const key = `face:${skin}:${f.glasses ? "g" : ""}${f.freckles ? "f" : ""}${f.beard ?? ""}${f.mouth ?? ""}`;
  return painted(key, (g) => {
    fill(g, skin);
    const ey = 0.53;
    if (f.freckles) for (const [x, y] of [[0.43, 0.6], [0.45, 0.63], [0.47, 0.6], [0.53, 0.6], [0.55, 0.63], [0.57, 0.6]]) dot(g, "#c98a64", x, y, 0.006);
    if (f.beard) {
      g.fillStyle = f.beard;
      g.beginPath();
      g.ellipse(0.5, 0.78, 0.13, 0.2, 0, 0, Math.PI * 2);
      g.fill();
    }
    if (f.mouth === "laugh") {
      for (const s of [-1, 1]) line(g, INK, 0.012, [[0.5 + s * 0.062, ey], [0.5 + s * 0.045, ey - 0.014], [0.5 + s * 0.028, ey]]);
    } else {
      for (const s of [-1, 1]) dot(g, INK, 0.5 + s * 0.045, ey, 0.017);
    }
    if (f.glasses) {
      g.strokeStyle = "#3a3026";
      g.lineWidth = 0.008;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.arc(0.5 + s * 0.045, ey, 0.034, 0, Math.PI * 2);
        g.stroke();
      }
      line(g, "#3a3026", 0.008, [[0.489, ey], [0.511, ey]]);
    }
    const mouth = f.beard ? "#4a2a22" : "#6b3a32";
    if (f.mouth) dot(g, "#4a2420", 0.5, 0.69, 0.022);
    else line(g, mouth, 0.012, [[0.478, 0.685], [0.522, 0.685]]);
  });
}

type Hair = "short" | "buzz" | "bob" | "long" | "shaggy" | "curls" | "sleek";

function hairTile(style: Hair, c: string): Paint {
  return painted(`hair:${style}:${c}`, (g) => {
    g.fillStyle = c;
    const back = (to: number): void => {
      fill(g, c, 0, 0, 0.3, to);
      fill(g, c, 0.7, 0, 0.3, to);
    };
    switch (style) {
      case "short":
      case "sleek":
        fill(g, c, 0, 0, 1, 0.37);
        back(0.58);
        fill(g, c, 0.3, 0, 0.05, 0.47);
        fill(g, c, 0.65, 0, 0.05, 0.47);
        break;
      case "buzz":
        fill(g, c, 0, 0, 1, 0.33);
        back(0.5);
        break;
      case "curls":
        fill(g, c, 0, 0, 1, 0.34);
        back(0.56);
        // Curls: bumps along the hairline and the edge at the back.
        for (let k = 0; k <= 24; k++) {
          const x = k / 24;
          dot(g, c, x, x > 0.3 && x < 0.7 ? 0.35 : 0.57, 0.035);
        }
        break;
      case "bob":
        fill(g, c, 0, 0, 1, 0.78);
        g.clearRect(0.37, 0.37, 0.26, 1);
        break;
      case "long":
        fill(g, c);
        g.clearRect(0.38, 0.31, 0.24, 1);
        break;
      case "shaggy":
        fill(g, c, 0, 0, 1, 0.74);
        g.clearRect(0.37, 0.34, 0.26, 1);
        for (let k = 0; k < 16; k++) {
          const x = k / 16;
          if (x > 0.35 && x < 0.65) continue;
          g.beginPath();
          g.moveTo(x, 0.73);
          g.lineTo(x + 1 / 32, 0.86);
          g.lineTo(x + 1 / 16, 0.73);
          g.fill();
        }
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          g.moveTo(0.38 + k * 0.05, 0.33);
          g.lineTo(0.405 + k * 0.05, 0.42);
          g.lineTo(0.43 + k * 0.05, 0.33);
          g.fill();
        }
        break;
    }
  });
}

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
  return {
    limb: cylinder(6, 1, true),
    torso: cylinder(8, 3, false),
    skirt: cylinder(8, 1, true),
    head: sphere(8, 6),
    small: sphere(5, 3),
    box: new THREE.BoxGeometry(1, 1, 1),
  };
}
const shape = () => (shapes ??= makeShapes());

// ---------------------------------------------------------------- merging parts into one mesh

const v3 = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);

class Mesher {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  frame = new THREE.Matrix4();
  private m = new THREE.Matrix4();
  private nm = new THREE.Matrix3();
  private p = new THREE.Vector3();
  private n = new THREE.Vector3();
  private c = new THREE.Color();

  add(geo: THREE.BufferGeometry, local: THREE.Matrix4, paint: Paint, taper?: (y: number) => number): void {
    this.m.multiplyMatrices(this.frame, local);
    this.nm.getNormalMatrix(this.m);
    const P = geo.attributes.position;
    const N = geo.attributes.normal;
    const U = geo.attributes.uv;
    const base = this.pos.length / 3;
    const t = tile(paint.t, paint.draw ?? ((g) => fill(g, WHITE)));
    const ox = t % COLS;
    const oy = Math.floor(t / COLS);
    this.c.set(paint.c);
    for (let i = 0; i < P.count; i++) {
      this.p.fromBufferAttribute(P, i);
      if (taper) {
        const k = taper(this.p.y);
        this.p.x *= k;
        this.p.z *= k;
      }
      this.p.applyMatrix4(this.m);
      this.n.fromBufferAttribute(N, i).applyMatrix3(this.nm).normalize();
      this.pos.push(this.p.x, this.p.y, this.p.z);
      this.nor.push(this.n.x, this.n.y, this.n.z);
      this.col.push(this.c.r, this.c.g, this.c.b);
      const u = U.getX(i);
      const v = U.getY(i);
      this.uv.push((ox + INSET + u * (1 - 2 * INSET)) / COLS, 1 - (oy + INSET + (1 - v) * (1 - 2 * INSET)) / ROWS);
    }
    const I = geo.index;
    if (I) for (let i = 0; i < I.count; i++) this.idx.push(base + I.getX(i));
    else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
  }

  /** A tapered, elliptical limb from a to b; its front (u = 0.5) turned towards `front`. */
  seg(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, paint: Paint, o: { depth?: number; front?: THREE.Vector3; bulge?: number; geo?: THREE.BufferGeometry } = {}): void {
    const y = b.clone().sub(a);
    const len = y.length();
    if (len < 1e-5) return;
    y.divideScalar(len);
    const f = (o.front ?? v3(0, 0, 1)).clone();
    const square = (w: THREE.Vector3): THREE.Vector3 => w.sub(y.clone().multiplyScalar(w.dot(y)));
    let z = square(f);
    if (z.lengthSq() < 1e-6) z = square(Math.abs(y.y) < 0.9 ? v3(0, 1, 0) : v3(0, 0, 1));
    z.normalize();
    const x = y.clone().cross(z);
    const d = o.depth ?? 1;
    const m = new THREE.Matrix4().makeBasis(x.multiplyScalar(ra), y.multiplyScalar(len), z.multiplyScalar(ra * d)).setPosition(a);
    const k = rb / ra;
    const bulge = (o.bulge ?? 0) / ra;
    this.add(o.geo ?? shape().limb, m, paint, (t) => 1 + (k - 1) * t + bulge * Math.sin(Math.PI * t));
  }

  ball(c: THREE.Vector3, r: THREE.Vector3, paint: Paint, o: { rot?: THREE.Matrix4; geo?: THREE.BufferGeometry } = {}): void {
    const m = new THREE.Matrix4().makeScale(r.x, r.y, r.z);
    if (o.rot) m.premultiply(o.rot);
    m.premultiply(new THREE.Matrix4().makeTranslation(c.x, c.y, c.z));
    this.add(o.geo ?? shape().small, m, paint);
  }

  box(c: THREE.Vector3, size: THREE.Vector3, paint: Paint, rot?: THREE.Matrix4): void {
    const m = new THREE.Matrix4().makeScale(size.x, size.y, size.z);
    if (rot) m.premultiply(rot);
    m.premultiply(new THREE.Matrix4().makeTranslation(c.x, c.y, c.z));
    this.add(shape().box, m, paint);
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

// ---------------------------------------------------------------- pose model

/** One arm: degrees forward from hanging, out to the side (negative: across the body), and the elbow's bend. */
export interface Arm {
  fwd: number;
  out: number;
  elbow: number;
}

/** A frozen posture in the figure's own frame (front towards +z). Heading is the figure's own `facing`. */
export interface Pose {
  kind: "stand" | "sit" | "crouch" | "lie";
  /** Degrees the body leans forward from the hips. */
  lean: number;
  /** Degrees the head tips up (negative: down), and turns to the figure's left. */
  head: number;
  yaw: number;
  /** Degrees the knees bend when standing. */
  knees: number;
  /** Left (+x) then right. */
  arms: [Arm, Arm];
  /** Where a hand is, in the world, if it reaches for something: overrides that arm. */
  reach: [Vec3 | null, Vec3 | null];
}

const HANG: Arm = { fwd: 3, out: 7, elbow: 10 };
const LAP: Arm = { fwd: 30, out: 6, elbow: 50 };
const TABLE: Arm = { fwd: 45, out: 8, elbow: 35 };
const KNIT: Arm = { fwd: 22, out: -14, elbow: 95 };
const WHEEL: Arm = { fwd: 55, out: 6, elbow: 30 };
const FLUNG: Arm = { fwd: 20, out: 128, elbow: 18 };

/** Per-moment postures for the trial, by scene id and figure id. Everything else comes from the figure's flags. */
const POSES: Record<string, Record<string, Partial<Pose>>> = {
  g1: {
    // On his chair, knees bent, both arms flung up and out (the left is the arm reaching for the lamp in the data).
    olive: { knees: 14, head: 18, arms: [FLUNG, FLUNG] },
    pink: { head: 10, arms: [KNIT, KNIT] },
    stripes: { head: 28, arms: [TABLE, TABLE] },
    violet: { head: 28, arms: [TABLE, TABLE] },
    mustard: { head: 28, arms: [TABLE, TABLE] },
    yellow: { head: 28, arms: [TABLE, TABLE] },
    green: { head: 28, arms: [TABLE, TABLE] },
  },
  m13: {
    sky: { arms: [WHEEL, WHEEL] },
    yellow: { lean: 8, head: -8 },
    violet: { lean: 10, head: -6, yaw: -10 },
    mustard: { head: -6 },
    teal: { head: -8 },
    green: { head: 8 },
    pink: { head: -12, arms: [KNIT, KNIT] },
    stripes: { head: -4 },
    olive: { head: 4 },
  },
};

/** Arms the data draws as a chain of sleeve cubes (`…arm…-0`, `-1`, …, and a `-hand`): who they belong to, and where the hand is. */
interface Reach {
  start: Vec3;
  hand: Vec3;
}
const reachCache = new WeakMap<Moment, Reach[]>();
function reachesIn(moment: Moment): Reach[] {
  let out = reachCache.get(moment);
  if (out) return out;
  const chains = new Map<string, Map<number, Vec3>>();
  const hands = new Map<string, Vec3>();
  for (const p of moment.props) {
    const hand = /^(.*(?:-arm|-hold)[a-z-]*)-hand$/.exec(p.id);
    if (hand) {
      hands.set(hand[1], p.position);
      continue;
    }
    const m = /^(.*(?:-arm|-hold)[a-z-]*)-(\d+)$/.exec(p.id);
    if (!m) continue;
    if (!chains.has(m[1])) chains.set(m[1], new Map());
    chains.get(m[1])!.set(Number(m[2]), p.position);
  }
  out = [];
  for (const [id, links] of chains) {
    if (links.size < 2) continue;
    const last = Math.max(...links.keys());
    out.push({ start: links.get(0) ?? links.values().next().value!, hand: hands.get(id) ?? links.get(last)! });
  }
  reachCache.set(moment, out);
  return out;
}

const STAND_IN = /(?:-arm|-hold)[a-z-]*-(?:\d+|hand)$|\d+-cardigan-(?:l|r|back)$/;

/**
 * Props that stand in for part of a cutout's body (an arm reaching, as a chain of sleeve cubes and a hand; a
 * cardigan's open fronts round a card). A mannequin draws these itself, so with `?fig=3d` the scene builder should
 * leave them out. Not wired in yet: SceneViewer's prop loops would need `if (MANNEQUIN && standsInForBody(prop)) continue`.
 */
export function standsInForBody(prop: Prop): boolean {
  return STAND_IN.test(prop.id);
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

/** The figure's posture: from its flags, then the trial's per-moment postures, then any arm the data draws reaching. */
export function poseOf(figure: Figure): Pose {
  const pose: Pose = { kind: "stand", lean: 0, head: 0, yaw: 0, knees: 4, arms: [HANG, HANG], reach: [null, null] };
  const h = figure.height;
  if (h !== undefined && h < 0.7) Object.assign(pose, { kind: "crouch", lean: 30, arms: [LAP, LAP] });
  else if (h !== undefined && h < 0.97) Object.assign(pose, { lean: Math.round(((1 - h) / 0.3) * 40), knees: 15 });
  else if (figure.sitting) Object.assign(pose, { kind: "sit", arms: [LAP, LAP] });
  const moment = momentOf(figure);
  if (!moment) return pose;
  Object.assign(pose, POSES[moment.id]?.[figure.id] ?? {});
  pose.reach = [...pose.reach];
  for (const r of reachesIn(moment)) {
    const s = toLocal(figure, r.start);
    const d = Math.hypot(s.x, s.z);
    if (d > 0.45 || s.y < 0.3 || s.y > 2.4) continue;
    // Nearest figure only.
    const nearer = moment.figures.some((f) => f !== figure && Math.hypot(...([0, 2].map((k) => r.start[k] - f.position[k]) as [number, number])) < d - 1e-6);
    if (nearer) continue;
    pose.reach[s.x >= 0 ? 0 : 1] = r.hand;
  }
  return pose;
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
}

const BUILDS: Record<string, Build> = {
  teal: { skin: "#4b2e22", hair: "#18130f", top: 0.14, sw: 0.18, hw: 0.13, depth: 0.62, belly: 0, bulk: 1 },
  rust: { skin: "#efc6ab", hair: "#c9bb9c", top: 0.02, sw: 0.25, hw: 0.17, depth: 0.72, belly: 0.03, bulk: 1.3 },
  mustard: { skin: "#9b6743", hair: "#1b1512", top: 0.13, sw: 0.18, hw: 0.13, depth: 0.62, belly: 0, bulk: 1 },
  stripes: { skin: "#5b3826", hair: "#17120f", top: 0.15, sw: 0.18, hw: 0.13, depth: 0.6, belly: 0, bulk: 0.95 },
  pink: { skin: "#4f3022", hair: "#17120f", top: 0.03, sw: 0.2, hw: 0.17, depth: 0.95, belly: 0.06, bulk: 1.25 },
  violet: { skin: "#f2d6c4", hair: "#efe8d4", top: 0.005, sw: 0.16, hw: 0.12, depth: 0.64, belly: 0, bulk: 1 },
  navy: { skin: "#c79670", hair: "#15121a", top: 0.03, sw: 0.17, hw: 0.11, depth: 0.58, belly: 0, bulk: 0.85 },
  olive: { skin: "#d8b48e", hair: "#2b211a", top: 0.01, sw: 0.16, hw: 0.12, depth: 0.6, belly: 0, bulk: 0.9 },
  red: { skin: "#f3d2be", hair: "#b0502c", top: 0.01, sw: 0.17, hw: 0.12, depth: 0.6, belly: 0, bulk: 1 },
  sky: { skin: "#f3dccb", hair: "#e6d196", top: 0.05, sw: 0.16, hw: 0.12, depth: 0.6, belly: 0, bulk: 0.9 },
  green: { skin: "#eccaa9", hair: "#141214", top: 0.015, sw: 0.15, hw: 0.11, depth: 0.62, belly: 0, bulk: 0.9 },
  yellow: { skin: "#b27d55", hair: "#2e1f16", top: 0.04, sw: 0.15, hw: 0.11, depth: 0.6, belly: 0, bulk: 0.9 },
  grey: { skin: "#b27d55", hair: "#2e1f16", top: 0.03, sw: 0.13, hw: 0.1, depth: 0.58, belly: 0, bulk: 0.8 },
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
  head: THREE.Matrix4;
  body: THREE.Matrix4;
  shoulder: [THREE.Vector3, THREE.Vector3];
  elbow: [THREE.Vector3, THREE.Vector3];
  wrist: [THREE.Vector3, THREE.Vector3];
  hip: [THREE.Vector3, THREE.Vector3];
  knee: [THREE.Vector3, THREE.Vector3];
  ankle: [THREE.Vector3, THREE.Vector3];
  /** Head radii. */
  rx: number;
  ry: number;
  rz: number;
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

function joints(H: number, b: Build, pose: Pose, figure: Figure): Joints {
  const u = H / 6;
  const ankleY = 0.07;
  const standHip = H * 0.49;
  const leg = standHip - ankleY;
  const thigh = leg / 2;
  const shin = leg / 2;
  const thighR = 0.27 * u * b.bulk;
  const hip: THREE.Vector3[] = [];
  const knee: THREE.Vector3[] = [];
  const ankle: THREE.Vector3[] = [];
  let pelvis: THREE.Vector3;
  let lean = pose.lean;
  if (pose.kind === "sit") {
    pelvis = v3(0, thighR * 0.9, -0.05);
    for (const s of SIDES) {
      const hp = v3(s * b.hw * 0.75, pelvis.y, pelvis.z);
      const kn = hp.clone().add(v3(s * 0.02, 0, thigh));
      hip.push(hp);
      knee.push(kn);
      ankle.push(kn.clone().add(v3(0, -shin, 0.04)));
    }
  } else if (pose.kind === "crouch") {
    pelvis = v3(0, ankleY + leg * 0.42, -0.14);
    for (const s of SIDES) {
      const hp = v3(s * b.hw * 0.75, pelvis.y, pelvis.z);
      const [kn, an] = bend(hp, v3(s * b.hw * 0.95, ankleY, 0.06), thigh, shin, v3(s * 0.3, 0, 1));
      hip.push(hp);
      knee.push(kn);
      ankle.push(an);
    }
    lean = Math.max(lean, 25);
  } else {
    const drop = leg * (1 - Math.cos((pose.knees / 2) * DEG));
    pelvis = v3(0, standHip - drop, 0);
    for (const s of SIDES) {
      const hp = v3(s * b.hw * 0.75, pelvis.y, 0);
      const [kn, an] = bend(hp, v3(s * b.hw * 0.85, ankleY, 0), thigh, shin, v3(0, 0, 1));
      hip.push(hp);
      knee.push(kn);
      ankle.push(an);
    }
  }
  const up = v3(0, Math.cos(lean * DEG), Math.sin(lean * DEG));
  const front = v3(0, -Math.sin(lean * DEG), Math.cos(lean * DEG));
  const torsoLen = H - 1.05 * u - standHip;
  const neck = pelvis.clone().addScaledVector(up, torsoLen);
  const rx = 0.38 * u;
  const ry = 0.5 * u;
  const rz = 0.43 * u;
  const tip = (lean - pose.head) * DEG;
  const headUp = v3(0, Math.cos(tip), Math.sin(tip));
  const headC = neck.clone().addScaledVector(up, 0.13 * u).addScaledVector(headUp, ry * 0.85);
  const head = new THREE.Matrix4().makeTranslation(headC.x, headC.y, headC.z)
    .multiply(new THREE.Matrix4().makeRotationX(tip))
    .multiply(new THREE.Matrix4().makeRotationY(pose.yaw * DEG));
  const body = new THREE.Matrix4().makeTranslation(pelvis.x, pelvis.y, pelvis.z).multiply(new THREE.Matrix4().makeRotationX(lean * DEG));
  const upper = 1.2 * u;
  const fore = 1.05 * u;
  const shoulder: THREE.Vector3[] = [];
  const elbow: THREE.Vector3[] = [];
  const wrist: THREE.Vector3[] = [];
  SIDES.forEach((s, i) => {
    const sh = neck.clone().addScaledVector(up, -0.3 * u).add(v3(s * b.sw, 0, 0));
    shoulder.push(sh);
    const target = pose.reach[i];
    if (target && pose.kind !== "lie") {
      const t = toLocal(figure, target);
      // The hand's middle on the target: the wrist a little short of it.
      const d = t.clone().sub(sh);
      const reach = d.length();
      t.addScaledVector(d.divideScalar(Math.max(reach, 1e-6)), -0.18 * u);
      const [el, wr] = bend(sh, t, upper, fore, v3(s * 0.6, -1, -0.5));
      elbow.push(el);
      wrist.push(wr);
    } else {
      const a = pose.arms[i];
      const el = sh.clone().addScaledVector(armDir(a.fwd, a.out, s), upper);
      elbow.push(el);
      wrist.push(el.clone().addScaledVector(armDir(a.fwd + a.elbow, a.out, s), fore));
    }
  });
  const pair = (l: THREE.Vector3[]): [THREE.Vector3, THREE.Vector3] => [l[0], l[1]];
  return {
    u, pelvis, neck, up, front, head, body, rx, ry, rz,
    shoulder: pair(shoulder), elbow: pair(elbow), wrist: pair(wrist), hip: pair(hip), knee: pair(knee), ankle: pair(ankle),
  };
}

// ---------------------------------------------------------------- clothes

type Sleeve = "short" | "elbow" | "long" | "over";

interface Outfit {
  torso: Paint;
  sleeve: Paint;
  /** The forearm's sleeve, where it differs from the upper arm's (a cuff). */
  cuff?: Paint;
  sleeves: Sleeve;
  /** Bare arms: skin, tattoos, clay. */
  arm: Paint;
  forearm: Paint;
  /** A coat or skirt below the waist: its hem as a fraction of the leg (0.5 the knee, 1 the ankle), and how far it flares. */
  coat?: { paint: Paint; hem: number; flare: number; upper?: Paint };
  thigh: Paint;
  shin: Paint;
  foot: Paint;
  /** The torso is wider than the body (a jumper three sizes too big). */
  baggy?: number;
  /** The top stops at the waist: the trousers show over the hips. */
  short?: boolean;
}

const has = (cues: Cue[], ...c: Cue[]): boolean => c.some((x) => cues.includes(x));

function outfit(face: Face, figure: Figure, cues: Cue[], b: Build): Outfit {
  const g = figure.color ?? face.color;
  const a = figure.accent ?? face.accent ?? CREAM;
  const skin = flat(b.skin);
  const ink = flat(INK);
  const base: Outfit = { torso: flat(g), sleeve: flat(g), sleeves: "long", arm: skin, forearm: has(cues, "clay") ? flat(CLAY) : skin, thigh: ink, shin: ink, foot: ink };
  const fid = face.id;
  if (has(cues, "wrap") && has(cues, "ribs")) {
    // A knee-length open cardigan with cream ribs over a cream top; reading glasses on a chain.
    return {
      ...base,
      torso: painted(`cardigan:${g}`, (c) => {
        ribs(c, g, CREAM);
        fill(c, CREAM, 0.42, 0, 0.16, 1);
        line(c, "#b5a27a", 0.006, [[0.45, 0], [0.5, 0.3], [0.55, 0]]);
        c.strokeStyle = INK;
        c.lineWidth = 0.008;
        for (const s of [-1, 1]) {
          c.beginPath();
          c.arc(0.5 + s * 0.025, 0.33, 0.02, 0, Math.PI * 2);
          c.stroke();
        }
      }),
      sleeve: painted(`ribs:${g}`, (c) => ribs(c, g, CREAM, 8)),
      coat: {
        paint: painted(`cardigan-skirt:${g}`, (c) => {
          ribs(c, g, CREAM);
          c.clearRect(0.44, 0, 0.12, 1);
        }),
        hem: 0.55,
        flare: 0.04,
      },
    };
  }
  if (has(cues, "ribs")) {
    // Someone else's ribbed cardigan, open, over their own jumper (the jumper's colour, the cardigan's from the teal face).
    const cg = deposit.faces.find((f) => f.id === "teal")?.color ?? "#1B6B72";
    return {
      ...base,
      torso: painted(`cardigan-over:${cg}:${g}`, (c) => {
        ribs(c, cg, CREAM);
        fill(c, g, 0.4, 0, 0.2, 1);
        zigzag(c, CREAM, 0.32, 0.05, 2, 0.06);
        fill(c, cg, 0, 0, 0.4, 1);
        fill(c, cg, 0.6, 0, 0.4, 1);
        for (let k = 0; k < 18; k++) {
          const x = (k + 0.5) / 18;
          if (x < 0.4 || x > 0.6) fill(c, CREAM, x - 0.006, 0, 0.012, 1);
        }
      }),
      sleeve: painted(`ribs:${cg}`, (c) => ribs(c, cg, CREAM, 8)),
      sleeves: "over",
      baggy: 0.03,
      coat: {
        paint: painted(`cardigan-skirt:${cg}`, (c) => {
          ribs(c, cg, CREAM);
          c.clearRect(0.44, 0, 0.12, 1);
        }),
        hem: 1,
        flare: 0.05,
      },
      shin: painted(`socks:${INK}`, (c) => {
        fill(c, INK);
        fill(c, CREAM, 0, 0.6, 1, 0.4);
      }),
      foot: flat(CREAM),
    };
  }
  if (has(cues, "tee") && fid === "teal") {
    return {
      ...base,
      torso: painted("top:cream:glasses", (c) => {
        fill(c, CREAM);
        line(c, "#b5a27a", 0.006, [[0.44, 0], [0.5, 0.3], [0.56, 0]]);
        c.strokeStyle = INK;
        c.lineWidth = 0.008;
        for (const s of [-1, 1]) {
          c.beginPath();
          c.arc(0.5 + s * 0.025, 0.33, 0.02, 0, Math.PI * 2);
          c.stroke();
        }
      }),
      short: true,
      sleeve: flat(CREAM),
      sleeves: "elbow",
    };
  }
  if (has(cues, "bib")) {
    // Bib overalls with two brass buttons over a cream shirt, sleeves rolled.
    return {
      ...base,
      torso: painted(`overalls:${g}`, (c) => {
        fill(c, CREAM);
        fill(c, g, 0.3, 0.3, 0.4, 0.7);
        fill(c, g, 0, 0.58, 1, 0.42);
        for (const x of [0.33, 0.67, 0.1, 0.9]) fill(c, g, x - 0.025, 0, 0.05, 0.6);
        for (const x of [0.36, 0.64]) {
          dot(c, BRASS, x, 0.34, 0.03);
          dot(c, "#8a6e2a", x, 0.34, 0.012);
        }
        fill(c, "#6f2d13", 0.42, 0.45, 0.16, 0.12);
      }),
      sleeve: flat(CREAM),
      sleeves: "elbow",
      thigh: flat(g),
      shin: flat(g),
    };
  }
  if (has(cues, "apron")) {
    // A gingham bib apron with flour on it, over a cream T-shirt.
    const apron = (c: CanvasRenderingContext2D): void => {
      gingham(c, g, "#8a5f0c");
      flour(c, [[0.42, 0.55, 0.05], [0.58, 0.78, 0.04], [0.5, 0.3, 0.03]]);
    };
    return {
      ...base,
      torso: painted(`apron:${g}`, (c) => {
        fill(c, CREAM);
        c.save();
        c.beginPath();
        c.rect(0.3, 0.22, 0.4, 0.78);
        c.rect(0, 0.62, 1, 0.12);
        c.clip();
        apron(c);
        c.restore();
        fill(c, g, 0.34, 0, 0.03, 0.22);
        fill(c, g, 0.63, 0, 0.03, 0.22);
      }),
      sleeve: flat(CREAM),
      sleeves: "short",
      coat: {
        paint: painted(`apron-skirt:${g}`, (c) => {
          c.save();
          c.beginPath();
          c.rect(0.3, 0, 0.4, 1);
          c.clip();
          apron(c);
          c.restore();
        }),
        hem: 0.5,
        flare: 0.02,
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
    const tattoo = painted(`tattoo:${b.skin}`, (c) => {
      fill(c, b.skin);
      c.fillStyle = INK;
      for (const [x, y, w, h] of [[0.1, 0.1, 0.2, 0.12], [0.45, 0.05, 0.12, 0.25], [0.7, 0.3, 0.2, 0.1], [0.2, 0.45, 0.15, 0.2], [0.55, 0.55, 0.25, 0.08], [0.05, 0.75, 0.3, 0.1], [0.6, 0.78, 0.1, 0.2]]) c.fillRect(x, y, w, h);
      for (const [x, y] of [[0.85, 0.1], [0.35, 0.3], [0.8, 0.6], [0.4, 0.85]]) dot(c, INK, x, y, 0.06);
    });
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
    // A floor-length gown worn open with a wide cream border at the lapels, cuffs and hem; a cream T-shirt.
    return {
      ...base,
      torso: painted(`gown:${g}`, (c) => {
        fill(c, g);
        fill(c, CREAM, 0.44, 0, 0.12, 1);
        c.fillStyle = CREAM;
        for (const s of [-1, 1]) {
          c.beginPath();
          c.moveTo(0.5 + s * 0.1, 0);
          c.lineTo(0.5 + s * 0.16, 0);
          c.lineTo(0.5 + s * 0.12, 1);
          c.lineTo(0.5 + s * 0.06, 1);
          c.fill();
        }
        if (has(cues, "handprint")) wrapX((dx) => {
          dot(c, CLAY, dx + 0.0, 0.35, 0.05);
          for (let k = 0; k < 4; k++) fill(c, CLAY, dx - 0.045 + k * 0.025, 0.22, 0.016, 0.1);
          fill(c, CLAY, dx + 0.04, 0.32, 0.04, 0.016);
        });
      }),
      sleeve: flat(g),
      cuff: painted(`cuff:${g}`, (c) => {
        fill(c, g);
        fill(c, CREAM, 0, 0.72, 1, 0.28);
      }),
      coat: {
        paint: painted(`gown-skirt:${g}`, (c) => {
          fill(c, g);
          fill(c, CREAM, 0.38, 0, 0.24, 1);
          fill(c, CREAM, 0, 0.88, 1, 0.12);
          c.clearRect(0.445, 0, 0.11, 1);
        }),
        hem: 1.1,
        upper: painted(`gown-upper:${g}`, (c) => {
          fill(c, g);
          fill(c, CREAM, 0.38, 0, 0.24, 1);
          c.clearRect(0.445, 0, 0.11, 1);
        }),
        flare: 0.07,
      },
      foot: flat("#6d5440"),
    };
  }
  if (has(cues, "scrubs")) {
    const piped = painted(`scrubs:${g}`, (c) => {
      fill(c, g);
      line(c, CREAM, 0.012, [[0.42, 0], [0.5, 0.18], [0.58, 0]]);
      c.strokeStyle = CREAM;
      c.lineWidth = 0.008;
      c.strokeRect(0.56, 0.24, 0.1, 0.1);
      fill(c, CREAM, 0, 0.96, 1, 0.02);
    });
    return { ...base, short: true, torso: piped, sleeves: "short", sleeve: flat(g), thigh: flat(g), shin: flat(g) };
  }
  if (has(cues, "piping")) {
    // Fitted top and trousers with thin cream piping round the neckline, cuffs and hems.
    const cuffed = painted(`piped-cuff:${g}`, (c) => {
      fill(c, g);
      fill(c, CREAM, 0, 0.9, 1, 0.025);
    });
    return {
      ...base,
      torso: painted(`piped:${g}`, (c) => {
        fill(c, g);
        fill(c, CREAM, 0, 0.03, 1, 0.02);
        fill(c, CREAM, 0, 0.93, 1, 0.02);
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
        for (let k = 0; k < 4; k++) dot(c, BRASS, 0.5, 0.3 + k * 0.15, 0.018);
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
        fill(c, g, 0, 0.9, 1, 0.1);
      }),
      sleeves: "over",
      baggy: 0.04,
      coat: { paint: flat(g), hem: 0.12, flare: 0.05 },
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
        line(c, "#c9ad2a", 0.008, [[0.5, 0.1], [0.5, 1]]);
        for (let k = 0; k < 4; k++) {
          fill(c, INK, 0.455, 0.22 + k * 0.2, 0.09, 0.035);
          line(c, INK, 0.006, [[0.47, 0.235 + k * 0.2], [0.53, 0.235 + k * 0.2]]);
        }
      }),
      coat: {
        paint: painted(`raincoat-skirt:${g}`, (c) => {
          fill(c, g);
          line(c, "#c9ad2a", 0.01, [[0.5, 0], [0.5, 1]]);
          fill(c, INK, 0.455, 0.25, 0.09, 0.07);
        }),
        hem: 0.3,
        flare: 0.05,
      },
    };
  }
  if (has(cues, "hood")) {
    // A plain hoodie, hood up; grey socks, no shoes.
    return {
      ...base,
      torso: painted(`hoodie:${g}`, (c) => {
        fill(c, g);
        line(c, "#6e6c68", 0.01, [[0.36, 0.95], [0.4, 0.6], [0.6, 0.6], [0.64, 0.95]]);
        line(c, "#d8d4cc", 0.008, [[0.47, 0], [0.47, 0.25]]);
        line(c, "#d8d4cc", 0.008, [[0.53, 0], [0.53, 0.25]]);
      }),
      foot: flat("#8e8c88"),
    };
  }
  if (has(cues, "bands")) {
    const banded = painted(`bands:${g}`, (c) => {
      fill(c, g);
      fill(c, "#e8e2cc", 0, 0.55, 1, 0.07);
      fill(c, "#e8e2cc", 0, 0.75, 1, 0.07);
    });
    return { ...base, torso: banded, sleeve: banded, thigh: flat(g), shin: banded, coat: { paint: flat(g), hem: 0.25, flare: 0.04 } };
  }
  if (has(cues, "tee")) return { ...base, torso: flat(CREAM), sleeve: flat(CREAM), sleeves: "short", short: true };
  return base;
}

// ---------------------------------------------------------------- one person

function person(m: Mesher, face: Face, figure: Figure, pose: Pose): void {
  const b = BUILDS[face.id] ?? FALLBACK;
  const cues = figure.dress ?? face.cues;
  const H = face.height - b.top;
  const J = joints(H, b, pose, figure);
  const o = outfit(face, figure, cues, b);
  const u = J.u;
  const skin = flat(b.skin);

  // Legs and feet.
  const thighR = 0.27 * u * b.bulk;
  const shinR = 0.18 * u * b.bulk;
  SIDES.forEach((s, i) => {
    m.seg(J.hip[i], J.knee[i], thighR, thighR * 0.78, o.thigh);
    m.seg(J.knee[i], J.ankle[i], shinR * 1.05, shinR * 0.72, o.shin);
    // The foot: forward along the figure's front, flat on what it stands on.
    const fwd = pose.kind === "lie" ? v3(0, 0, 1) : v3(s * 0.12, 0, 1).normalize();
    const footL = 0.78 * u;
    const c = J.ankle[i].clone().add(v3(0, -0.04, 0)).addScaledVector(fwd, footL * 0.3);
    const rot = new THREE.Matrix4().makeRotationY(Math.atan2(fwd.x, fwd.z));
    m.box(c, v3(0.3 * u * Math.min(b.bulk, 1.15), 0.06, footL), o.foot, rot);
  });

  // The torso, and the pelvis under it.
  const crotch = J.pelvis.clone().addScaledVector(J.up, -0.4 * u);
  const bottom = o.short ? J.pelvis.clone().addScaledVector(J.up, 0.2 * u) : crotch;
  const top = J.neck.clone();
  const baggy = o.baggy ?? 0;
  const rBottom = b.hw + thighR * 0.55 + baggy;
  const rTop = b.sw * 0.92 + baggy;
  if (o.short) m.seg(crotch, J.pelvis.clone().addScaledVector(J.up, 0.3 * u), rBottom * 0.97, rBottom * 0.95, o.thigh, { depth: b.depth, front: J.front });
  m.seg(bottom, top, rBottom, rTop, o.torso, { depth: b.depth, front: J.front, bulge: b.belly + baggy * 0.5 + 0.012, geo: shape().torso });
  // Below the waist: coat, skirt or apron, from the hips to past the knees.
  if (o.coat) {
    const c = o.coat;
    const waist = J.pelvis.clone().addScaledVector(J.up, 0.4 * u);
    const kneeMid = J.knee[0].clone().add(J.knee[1]).multiplyScalar(0.5);
    const ankleMid = J.ankle[0].clone().add(J.ankle[1]).multiplyScalar(0.5);
    const rWaist = rBottom * 1.04;
    const rKnee = b.hw + thighR + c.flare;
    const sitting = pose.kind === "sit" || pose.kind === "crouch";
    if (c.hem <= 0.5) {
      const end = waist.clone().lerp(kneeMid, Math.min(1, (c.hem + 0.12) / 0.62));
      m.seg(waist, end, rWaist, rWaist + (rKnee - rWaist) * (c.hem / 0.5), c.paint, { depth: sitting ? 0.6 : b.depth + 0.15, front: J.front, geo: shape().skirt });
    } else {
      m.seg(waist, kneeMid, rWaist, rKnee, c.upper ?? c.paint, { depth: sitting ? 0.6 : b.depth + 0.15, front: J.front, geo: shape().skirt });
      const down = ankleMid.clone().sub(kneeMid);
      const len = down.length() * Math.min(1.2, (c.hem - 0.5) / 0.5);
      const end = kneeMid.clone().addScaledVector(down.normalize(), len);
      if (!sitting) end.y = Math.max(end.y, 0.02);
      m.seg(kneeMid, end, rKnee, rKnee + c.flare * 1.2, c.paint, { depth: sitting ? 0.5 : b.depth + 0.15, front: sitting ? v3(0, 1, 0) : J.front, geo: shape().skirt });
    }
  }

  // Arms.
  const upperR = 0.16 * u * b.bulk + baggy * 0.6;
  const foreR = 0.13 * u * b.bulk + baggy * 0.5;
  SIDES.forEach((s, i) => {
    const sh = J.shoulder[i];
    const el = J.elbow[i];
    const wr = J.wrist[i];
    const along = wr.clone().sub(el).normalize();
    m.ball(sh, v3(upperR * 1.15, upperR * 1.15, upperR * 1.15), o.sleeve);
    if (o.sleeves === "short") {
      const mid = sh.clone().lerp(el, 0.45);
      m.seg(sh, mid, upperR * 1.12, upperR * 1.05, o.sleeve);
      m.seg(mid, el, upperR * 0.9, foreR, o.arm);
      m.seg(el, wr, foreR, foreR * 0.75, o.forearm);
    } else if (o.sleeves === "elbow") {
      const mid = sh.clone().lerp(el, 0.85);
      m.seg(sh, mid, upperR * 1.05, upperR * 1.05, o.sleeve);
      m.seg(mid, el, upperR * 0.85, foreR, o.arm);
      m.seg(el, wr, foreR, foreR * 0.75, o.forearm);
    } else {
      m.seg(sh, el, upperR, foreR * 1.05, o.sleeve);
      const end = o.sleeves === "over" ? wr.clone().addScaledVector(along, 0.3 * u) : wr;
      m.seg(el, end, foreR * 1.05, o.sleeves === "over" ? foreR * 1.2 : foreR * 0.85, o.cuff ?? o.sleeve);
    }
    if (o.sleeves !== "over") {
      const hand = wr.clone().addScaledVector(along, 0.2 * u);
      m.ball(hand, v3(0.13 * u, 0.2 * u, 0.09 * u).multiplyScalar(b.bulk > 1.1 ? 1.1 : 1), has(cues, "clay") ? flat(CLAY) : skin, {
        rot: new THREE.Matrix4().lookAt(v3(), along, v3(s, 0, 0)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)),
      });
    }
  });

  // The neck.
  m.seg(J.neck.clone().addScaledVector(J.up, -0.1 * u), J.neck.clone().addScaledVector(J.up, 0.35 * u), 0.15 * u * Math.max(1, b.bulk * 0.9), 0.14 * u, skin);

  torsoExtras(m, face, figure, cues, J, b);
  m.within(J.head, () => head(m, face, cues, J, b));
}

/** What is worn on the body besides the clothes: tote, dice bag, braid, hair down the back, headphones, scarf, knitting. */
function torsoExtras(m: Mesher, face: Face, figure: Figure, cues: Cue[], J: Joints, b: Build): void {
  const u = J.u;
  const back = -(b.sw * b.depth) - 0.01;
  m.within(J.body, () => {
    const neckY = J.neck.clone().sub(J.pelvis).length();
    if (face.id === "yellow") {
      // A cream tote on the left shoulder, a sketchbook out of its top.
      m.box(v3(b.sw + 0.06, 0.02, 0), v3(0.05, 0.3, 0.28), flat("#e9dfc8"));
      m.box(v3(b.sw + 0.06, 0.2, -0.04), v3(0.03, 0.08, 0.18), flat("#3a3026"));
      m.seg(v3(b.sw + 0.05, 0.16, 0.12), v3(b.sw * 0.7, neckY - 0.3 * u, 0.0), 0.012, 0.012, flat("#e9dfc8"));
      m.seg(v3(b.sw + 0.05, 0.16, -0.12), v3(b.sw * 0.7, neckY - 0.3 * u, -0.02), 0.012, 0.012, flat("#e9dfc8"));
    }
    if (has(cues, "cloak")) m.ball(v3(-(b.hw + 0.08), -0.02, 0.06), v3(0.045, 0.06, 0.045), flat("#3e3a22"));
    if (has(cues, "braid")) {
      // An auburn braid from the nape to the waist.
      for (let k = 0; k < 7; k++) {
        const t = k / 6;
        m.ball(v3(0, neckY - 0.05 - t * (neckY - 0.1), back - 0.015 + t * 0.01), v3(0.038 - t * 0.012, 0.055, 0.03), flat(k % 2 ? "#9a4426" : b.hair));
      }
    }
    if (has(cues, "long") && !has(cues, "handprint")) {
      // Dark hair past the shoulders, down the back.
      m.seg(v3(0, neckY + 0.55 * u, back + 0.04), v3(0, neckY - 0.65 * u, back - 0.005), 0.34 * u, 0.4 * u, flat(b.hair), { depth: 0.35 });
    }
    if (has(cues, "headphones")) {
      const dark = flat("#2a2a2a");
      for (const s of SIDES) m.ball(v3(s * 0.065, neckY - 0.04, 0.04), v3(0.035, 0.04, 0.02), dark);
      m.box(v3(0, neckY - 0.03, -0.06), v3(0.14, 0.02, 0.025), dark);
    }
    if (has(cues, "vest")) for (const s of [-0.03, 0.02]) m.seg(v3(s - 0.05, -0.12, back + 0.02), v3(s - 0.04, 0.12, back - 0.005), 0.009, 0.009, flat("#c9a76a"));
    if (has(cues, "neckscarf")) {
      m.seg(v3(0, neckY - 0.05, 0), v3(0, neckY + 0.04, 0), 0.075, 0.065, painted("scarf:diagonal", (c) => {
        fill(c, "#93C6EE");
        for (let k = -4; k < 8; k++) line(c, CREAM, 0.05, [[k * 0.15, 0], [k * 0.15 + 0.4, 1]]);
      }), { geo: shape().skirt });
      m.ball(v3(0.02, neckY - 0.06, 0.07), v3(0.035, 0.03, 0.025), flat(CREAM));
    }
    if (has(cues, "harness")) m.seg(v3(0, -0.05, 0), v3(0, 0.03, 0), b.hw + 0.06, b.hw + 0.06, flat("#3b3530"), { depth: b.depth + 0.2, geo: shape().skirt });
  });
  if (figure.scarf && figure.scarf > 0) {
    // Knitting between the hands, its length hanging down.
    const mid = J.wrist[0].clone().add(J.wrist[1]).multiplyScalar(0.5).add(v3(0, 0, 0.04));
    m.box(mid.clone().add(v3(0, -figure.scarf / 2, 0)), v3(0.16, figure.scarf, 0.02), flat("#585A20"));
    for (const s of SIDES) m.seg(mid.clone().add(v3(s * 0.12, 0.08, 0)), mid.clone().add(v3(-s * 0.06, -0.02, 0.02)), 0.006, 0.006, flat("#b9b9b4"));
  }
}

/** The head, in its own frame (centre at the origin, front +z): face, hair, headgear. */
function head(m: Mesher, face: Face, cues: Cue[], J: Joints, b: Build): void {
  const { rx, ry, rz } = J;
  const H = shape().head;
  const marks: FaceMarks = {
    glasses: has(cues, "glasses"),
    freckles: face.id === "red",
    beard: has(cues, "beard") ? b.hair : undefined,
    mouth: has(cues, "laugh") ? "laugh" : has(cues, "agape") ? "agape" : undefined,
  };
  m.ball(v3(), v3(rx, ry, rz), faceTile(b.skin, marks), { geo: H });
  // Ears.
  for (const s of SIDES) m.ball(v3(s * rx * 0.98, -0.05 * ry, -0.05 * rz), v3(0.12 * rx, 0.22 * ry, 0.16 * rz), flat(b.skin));
  const shell = (style: Hair, k = 1.08, dy = 0.03): void =>
    m.ball(v3(0, dy * ry, -0.03 * rz), v3(rx * k, ry * k, rz * k), hairTile(style, b.hair), { geo: H });
  if (has(cues, "beard")) {
    m.ball(v3(0, -0.55 * ry, 0.42 * rz), v3(rx * 0.85, ry * 0.55, rz * 0.6), flat(b.hair), { geo: H });
    shell("short", 1.06);
    // A pencil behind the ear.
    m.seg(v3(-rx * 1.0, 0.12 * ry, 0.25 * rz), v3(-rx * 1.0, 0.25 * ry, -0.6 * rz), 0.008, 0.006, flat("#e7b93c"));
  }
  if (has(cues, "wrap")) {
    // A tall headwrap with cream zigzag bands.
    m.ball(v3(0, 0.75 * ry, -0.12 * rz), v3(rx * 1.12, ry * 1.0, rz * 1.15), painted(`wrap:${face.color}`, (c) => {
      fill(c, face.color);
      for (let k = 0; k < 4; k++) zigzag(c, CREAM, 0.15 + k * 0.17, 0.03, 9, 0.025);
    }), { geo: H });
  }
  if (has(cues, "bun")) {
    shell("sleek", 1.05);
    m.ball(v3(0, 1.12 * ry, -0.15 * rz), v3(0.36 * rx, 0.3 * ry, 0.36 * rz), flat(b.hair));
  }
  if (has(cues, "puff")) {
    shell("buzz", 1.04);
    const R = b.top / 2 + 0.25 * ry;
    m.ball(v3(0, ry + b.top - R, -0.25 * rz), v3(R * 1.15, R, R * 1.05), flat(b.hair), { geo: H });
  }
  if (has(cues, "cap")) {
    shell("short", 1.05);
    m.ball(v3(0, 0.38 * ry, -0.02 * rz), v3(rx * 1.1, ry * 0.75, rz * 1.12), painted(`cap:${face.color}`, (c) => fill(c, face.color, 0, 0, 1, 0.5)), { geo: H });
    m.box(v3(0, 0.42 * ry, rz * 1.05), v3(rx * 1.2, 0.012, rz * 0.6), flat(INK), new THREE.Matrix4().makeRotationX(-0.15));
  }
  if (has(cues, "buzz")) shell("buzz", 1.03);
  if (has(cues, "shaggy")) {
    shell("shaggy", 1.13, 0.02);
    m.ball(v3(0, -0.2 * ry, -0.55 * rz), v3(rx * 1.0, ry * 0.8, rz * 0.6), flat(b.hair));
  }
  if (has(cues, "long")) shell("long", 1.08);
  if (has(cues, "braid")) shell("sleek", 1.05);
  if (has(cues, "pillbox", "wings")) {
    shell("sleek", 1.05);
    m.ball(v3(0, -0.45 * ry, -0.95 * rz), v3(0.38 * rx, 0.32 * ry, 0.32 * rz), flat(b.hair));
    m.seg(v3(0.05 * rx, 0.78 * ry, 0.15 * rz), v3(0.05 * rx, 0.78 * ry + 0.06, 0.15 * rz), rx * 0.62, rx * 0.6, flat(face.color), { geo: shape().torso, front: v3(0, -0.2, 1) });
  }
  if (has(cues, "bob")) shell("bob", 1.12, 0.02);
  if (has(cues, "hood")) {
    shell("curls", 1.07);
    m.ball(v3(0, 0.05 * ry, -0.1 * rz), v3(rx * 1.3, ry * 1.18, rz * 1.3), painted(`hood:${face.color}`, (c) => {
      fill(c, face.color);
      c.clearRect(0.36, 0.3, 0.28, 1);
      for (let k = 0; k < 7; k++) dot(c, b.hair, 0.38 + k * 0.04, 0.32, 0.028);
    }), { geo: H });
  } else if (has(cues, "curls")) shell("curls", has(cues, "helmet") ? 1.06 : 1.12);
  if (has(cues, "helmet")) {
    m.ball(v3(0, 0.2 * ry, -0.03 * rz), v3(rx * 1.2, ry * 1.08, rz * 1.22), painted("helmet:cream", (c) => {
      fill(c, "#ece4d0", 0, 0, 1, 0.42);
      for (const x of [0.2, 0.4, 0.6, 0.8]) fill(c, "#b9ae96", x - 0.02, 0.05, 0.04, 0.2);
      fill(c, "#b9ae96", 0, 0.4, 1, 0.02);
    }), { geo: H });
  }
  if (has(cues, "firehelmet")) {
    m.ball(v3(0, 0.3 * ry, 0), v3(rx * 1.25, ry * 1.0, rz * 1.25), painted("helmet:white", (c) => fill(c, "#f4f2ec", 0, 0, 1, 0.5)), { geo: H });
    m.seg(v3(0, 0.25 * ry, -0.05), v3(0, 0.25 * ry + 0.015, -0.05), rx * 1.7, rx * 1.6, flat("#f4f2ec"), { geo: shape().torso });
  }
  if (!cues.some((c) => ["beard", "wrap", "bun", "puff", "cap", "buzz", "shaggy", "long", "braid", "pillbox", "wings", "bob", "hood", "curls", "helmet", "firehelmet"].includes(c))) shell("short");
}

// ---------------------------------------------------------------- the cat

function cat(m: Mesher, face: Face): void {
  const k = face.height / 0.44;
  const c = flat(face.color);
  const L = face.width * 0.55 * k;
  m.ball(v3(0, 0.2 * k, 0), v3(0.075 * k, 0.085 * k, L / 2), c, { geo: shape().head });
  m.ball(v3(0, 0.3 * k, L / 2 + 0.03 * k), v3(0.07 * k, 0.065 * k, 0.065 * k), painted(`catface:${face.color}`, (g) => {
    fill(g, face.color);
    for (const s of [-1, 1]) {
      dot(g, "#e8dcb8", 0.5 + s * 0.06, 0.52, 0.03);
      fill(g, face.color, 0.5 + s * 0.06 - 0.035, 0.47, 0.07, 0.04);
    }
  }), { geo: shape().head });
  for (const s of SIDES) {
    m.seg(v3(s * 0.04 * k, 0.34 * k, L / 2 + 0.02 * k), v3(s * 0.05 * k, 0.42 * k, L / 2 + 0.015 * k), 0.022 * k, 0.003, c);
    for (const z of [L * 0.35, -L * 0.35]) m.seg(v3(s * 0.04 * k, 0.16 * k, z), v3(s * 0.04 * k, 0, z + 0.01), 0.018 * k, 0.014 * k, c);
  }
  const tail = [v3(0, 0.2 * k, -L / 2), v3(0, 0.12 * k, -L / 2 - 0.1 * k), v3(0, 0.22 * k, -L / 2 - 0.2 * k), v3(0, 0.36 * k, -L / 2 - 0.2 * k)];
  for (let i = 0; i < 3; i++) m.seg(tail[i], tail[i + 1], 0.016 * k, 0.014 * k, c);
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

const materials = new Map<object, { body: THREE.ShaderMaterial; rim: THREE.ShaderMaterial | null }>();
function materialsFor(k: KitHooks, rim: boolean): { body: THREE.ShaderMaterial; rim: THREE.ShaderMaterial | null } {
  let mats = materials.get(k.tint);
  if (mats) return mats;
  const map = { value: atlas().texture };
  const body = new THREE.ShaderMaterial({
    uniforms: { uAtlas: map, uTint: k.tint, uLight: LIGHT, uShadeTone: { value: 0.76 } },
    vertexColors: true,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
varying vec3 vC;
varying vec2 vUv;
varying vec3 vN;
void main() {
  vC = color;
  vUv = uv;
  vN = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D uAtlas;
uniform vec3 uTint;
uniform vec3 uLight;
uniform float uShadeTone;
varying vec3 vC;
varying vec2 vUv;
varying vec3 vN;
void main() {
  vec4 t = texture2D(uAtlas, vUv);
  if (t.a < 0.5) discard;
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  float tone = mix(uShadeTone, 1.0, smoothstep(-0.06, 0.06, dot(n, uLight)));
  gl_FragColor = vec4(t.rgb * vC * tone * uTint, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const rimMat = rim && k.rimPx && k.rimColor
    ? new THREE.ShaderMaterial({
      uniforms: { uAtlas: map, uTint: k.tint, uRimPx: k.rimPx, uRimColor: k.rimColor, uRes: resolution },
      side: THREE.BackSide,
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
  c.xy += d * uRimPx * 2.0 / uRes * c.w;
  gl_Position = c;
}`,
      fragmentShader: /* glsl */ `
uniform sampler2D uAtlas;
uniform vec3 uTint;
uniform vec3 uRimColor;
varying vec2 vUv;
void main() {
  if (texture2D(uAtlas, vUv).a < 0.5) discard;
  gl_FragColor = vec4(uRimColor * uTint, 1.0);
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
 */
export function buildMannequin(figure: Figure, face: Face, mat: CardMaterial): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...figure.position);
  group.rotation.y = (180 - figure.facing) * DEG;
  const m = new Mesher();
  const pose = face.cat ? null : poseOf(figure);
  if (!pose) cat(m, face);
  else {
    if (pose.kind === "lie") {
      // On the back, head away from the facing, raised by the body's depth.
      m.frame.makeTranslation(0, 0.12, 0).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
    }
    person(m, face, figure, pose);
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
