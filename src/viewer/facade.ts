import * as THREE from "three";
import { grow } from "../game/enlarge";
import { S } from "../game/house";
import type { Prop } from "../game/types";
import { V, seeded, worldUV, type Batch, type Batches } from "./build";
import type { Kit } from "./card";
import { Clear, dot, foliage, leafy, lobes, upright, type Life } from "./planting";
import type { Roof } from "./roof";

// Dressing on the outside of the house that belongs to one place: blind
// windows, the front door's surround and step, the front porch and the hood
// over the addition's front, the porch lamp, window boxes, the climber on the
// stairwell's east wall, the chimney's corbel and flashing, downpipes and air
// bricks. All of it is painted flat on walls that are already solid, or is
// decoration that takes no taps and stands where nothing can be seen past it
// or walked into (above every head, or closer to a wall than the player gets);
// none of it opens, widens or blocks an opening.

/**
 * The outside of the house: a painted timber house. Soft sage weatherboard; cream trim, corner boards, fascias and
 * window surrounds; a dark plinth; a slate roof well below the walls in value; one strong door colour (deep plum).
 * No large surface is near a tenant's colour (teal, rust, mustard, pink, violet, navy, olive, red, sky, green,
 * yellow, ink-and-cream stripes): the sage is light and grey-green, the plum is only the door.
 */
export const OUTSIDE = {
  boards: "#a9baa1",
  trim: "#ece7da",
  plinth: "#5d615b",
  roof: "#5a5f66",
  door: "#6a2c4a",
  /** Under a sill: the boards in shade. */
  shadow: "#7d8a78",
  lead: "#80858a",
  gutter: "#4f5452",
};

const STONE = OUTSIDE.trim;
const FRAME = "#e4ded0";
const LIFT = 0.009;

/** A flat rectangle on a wall face that looks along -z or +z (n = +1 faces south), at depth z. */
function onZ(b: Batches, batch: Batch, x0: number, x1: number, y0: number, y1: number, z: number, n: 1 | -1, k = 1): void {
  b.quad(batch, V(x0, y0, z + n * LIFT * k), V(x1 - x0, 0, 0), V(0, y1 - y0, 0), V(0, 0, n), worldUV(undefined));
}

/** The same on a wall face that looks along x (n = +1 faces east), at x. */
function onX(b: Batches, batch: Batch, z0: number, z1: number, y0: number, y1: number, x: number, n: 1 | -1): void {
  b.quad(batch, V(x + n * LIFT, y0, z0), V(0, 0, z1 - z0), V(0, y1 - y0, 0), V(n, 0, 0), worldUV(undefined));
}

export interface FacadeParts extends Life {
  kit: Kit;
  batches: Batches;
  roof: Roof;
  props: Prop[];
}

/** Lean-to roofs over the front: wall plate and eave heights, shared by the porch and the addition's hood. */
const PLATE = 3.12;
const EAVE = 2.6;
const DEPTH = 1.3;

export function dressFacade(parts: FacadeParts): void {
  const { kit, batches, roof, props, garden } = parts;
  const mat = (color: string, offset: 1 | 2 = 2): Batch => batches.get(kit.mat({ color, outdoor: true, offset }));
  const stone = mat(STONE);
  const frame = mat(FRAME);
  const lintel = mat(OUTSIDE.trim);
  // Places on the plan are grown with the house (src/game/enlarge.ts); sizes and heights are not. A wall's face is
  // its grown line plus half its thickness.
  const g = (v: number): number => grow(v);
  const front = g(10) + 0.05;
  const addFront = g(6.2) + 0.05;
  const clear = new Clear(props, parts.figures, parts.indoor);

  // ---- blind windows, where the front is a blank wall ----
  // Ground floor, the pantry room's front: a window long since boarded, under Dev's (under the porch now).
  {
    const [x0, x1, y0, y1] = [g(1.0), g(2.0), 0.8, 2.0];
    onZ(batches, mat("#8f9a8c"), x0, x1, y0, y1, front, 1);
    onZ(batches, lintel, x0 - 0.1, x1 + 0.1, y1, y1 + 0.16, front, 1);
    onZ(batches, stone, x0 - 0.07, x1 + 0.07, y0 - 0.08, y0, front, 1);
    onZ(batches, frame, x0 - 0.06, x0, y0, y1, front, 1);
    onZ(batches, frame, x1, x1 + 0.06, y0, y1, front, 1);
  }
  // Upstairs, over the front door: a window with its curtains drawn. (The east wing's front is behind the addition.)
  for (const [x0, x1, z] of [[g(3.75), g(4.75), front]] as const) {
    curtained(batches, kit, x0, x1, S + 0.8, S + 2.0, z, stone, frame);
  }

  // ---- the front door: surround, step ----
  {
    const [x0, x1, top] = [g(3.4), g(4.24), 2.1];
    const w = 0.15;
    onZ(batches, stone, x0 - w, x0, 0.12, top, front, 1);
    onZ(batches, stone, x1, x1 + w, 0.12, top, front, 1);
    // Plinth blocks at the foot of each side, and a head with a cornice strip over it.
    const plinth = mat(OUTSIDE.plinth);
    onZ(batches, plinth, x0 - w - 0.02, x0, 0, 0.12, front, 1);
    onZ(batches, plinth, x1, x1 + w + 0.02, 0, 0.12, front, 1);
    onZ(batches, stone, x0 - w - 0.04, x1 + w + 0.04, top, top + 0.2, front, 1);
    onZ(batches, mat("#d9d2c2", 2), x0 - w - 0.08, x1 + w + 0.08, top + 0.2, top + 0.26, front, 1);
    // A shallow stone step on the porch, under the threshold: decoration, a hair high, so it takes no taps.
    const step = batches.get(kit.mat({ color: "#bdb4a4", outdoor: true }), { cast: true });
    batches.box(step, V(x0 - 0.12, 0, front), V(x1 + 0.12, 0.03, front + 0.34), worldUV(undefined), "-y-z");
  }

  // ---- the front porch, across the whole of the old front, and a hood over the addition's ground floor ----
  // One lean-to design at one height (wall plate, eave, fascia), so the two fronts read as one house. Held on timber
  // brackets from the wall: nothing stands on the ground, so nothing can be walked into (posts would need to be solid
  // props in the game data). The roof is above every head and below the upstairs sills.
  const lean = new LeanTo(kit, batches);
  lean.build(g(0) - 0.06, g(5.5) + 0.06, front, [g(0) + 0.22, g(2.7), g(5.5) - 0.3]);
  // The addition: east of its lobby window (and well clear of the stair window round the corner), to its east corner.
  lean.build(g(6.5), g(9.5) + 0.06, addFront, [g(6.65), g(9.5) - 0.18]);
  // The porch floor: painted boards flush on the ground (so no step changes where anyone stands), and a dark edge.
  {
    const deck = batches.get(kit.mat({ slot: "floor-boards", outdoor: true, offset: 2, bright: 0.82 }));
    const [x0, x1, z0, z1] = [g(0) - 0.04, g(5.5) + 0.04, front, front + DEPTH - 0.1];
    batches.quad(deck, V(x0, 0.006, z0), V(0, 0, z1 - z0), V(x1 - x0, 0, 0), V(0, 1, 0), worldUV("floor-boards"));
    batches.quad(mat("#6f655a"), V(x0, 0.007, z1), V(0, 0, 0.05), V(x1 - x0, 0, 0), V(0, 1, 0), worldUV(undefined));
  }

  // ---- the porch lamp, right of the door: lit at night in a lived-in moment, a pool of light on the boards ----
  {
    const [x, z] = [g(4.24) + 0.42, front];
    const dark = batches.get(kit.mat({ color: "#3d3f3e", outdoor: true }), { cast: true });
    batches.box(dark, V(x - 0.02, 1.98, z), V(x + 0.02, 2.02, z + 0.12), worldUV(undefined));
    batches.box(dark, V(x - 0.085, 2.0, z + 0.06), V(x + 0.085, 2.04, z + 0.2), worldUV(undefined));
    batches.box(dark, V(x - 0.07, 1.74, z + 0.07), V(x + 0.07, 1.77, z + 0.19), worldUV(undefined));
    const lit = parts.night && !garden.vacant;
    const glass = lit ? kit.mat({ color: "#ffd796", flame: true }) : kit.mat({ color: "#59625f", outdoor: true });
    batches.box(batches.get(glass), V(x - 0.06, 1.77, z + 0.08), V(x + 0.06, 2.0, z + 0.18), worldUV(undefined));
    if (lit) {
      const pool = batches.get(parts.glow);
      for (const r of [0.55, 0.95, 1.35]) {
        const disc = new THREE.CircleGeometry(r, 20).rotateX(-Math.PI / 2);
        batches.geometry(pool, disc, new THREE.Matrix4().makeTranslation(x - 0.3, 0.012, z + 0.55), worldUV(undefined));
        disc.dispose();
      }
    }
  }

  // ---- window boxes under the front windows: planted through the year, empty in the present ----
  const boxes: [number, number, number, number][] = [
    [g(1.0), g(2.0), S + 0.8, front], // Dev's
    [g(7.3), g(8.5), S + 0.8, addFront], // the addition's upstairs bedroom
    [g(7.3), g(8.5), 0.8, addFront], // and its ground-floor bedroom, under the hood
  ];
  for (const [x0, x1, sill, z] of boxes) windowBox(parts, x0, x1, sill, z, clear);

  // ---- the climber on the stairwell's east wall, south of the stair window ----
  climber(parts, g(5.5) + 0.05, g(8.0), front - 0.12, clear);

  // ---- the chimney: a corbelled course near its top and lead flashing where it meets the roof ----
  const stack = props.find((p) => p.id === "chimney");
  if (stack) {
    const [cx, cy, cz] = stack.position;
    const [sx, sy, sz] = stack.size;
    const top = cy + sy / 2;
    const brick = batches.get(kit.mat({ color: "#93624d", outdoor: true }), { cast: true });
    for (const [y0, y1, o] of [[top - 0.32, top - 0.22, 0.05], [top - 0.22, top - 0.16, 0.08]] as const) {
      batches.box(brick, V(cx - sx / 2 - o, y0, cz - sz / 2 - o), V(cx + sx / 2 + o, y1, cz + sz / 2 + o), worldUV(undefined));
    }
    const lead = batches.get(kit.mat({ color: OUTSIDE.lead, outdoor: true, offset: 2 }));
    for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      const px = cx + (dx * sx) / 2;
      const pz = cz + (dz * sz) / 2;
      const h = roof.at(px + dx * 0.05, pz + dz * 0.05);
      if (h === null) continue;
      const [ax, bx] = dx ? [Math.min(px, px + dx * 0.04), Math.max(px, px + dx * 0.04)] : [cx - sx / 2 - 0.04, cx + sx / 2 + 0.04];
      const [az, bz] = dz ? [Math.min(pz, pz + dz * 0.04), Math.max(pz, pz + dz * 0.04)] : [cz - sz / 2 - 0.04, cz + sz / 2 + 0.04];
      batches.box(lead, V(ax, h - 0.04, az), V(bx, h + 0.16, bz), worldUV(undefined));
    }
  }

  // ---- air bricks in the plinth ----
  const air = mat("#3b3c39");
  for (const x of [0.3, 2.45]) onZ(batches, air, g(x), g(x) + 0.22, 0.12, 0.195, front, 1, 2);
  // The addition's front, and the east side of the east wing and the addition.
  for (const x of [6.9, 9.0]) onZ(batches, air, g(x), g(x) + 0.22, 0.12, 0.195, g(6.2) + 0.05, 1, 2);
  for (const z of [-2.2, 1.0, 4.6]) onX(batches, air, g(z), g(z) + 0.22, 0.12, 0.195, g(9.5) + 0.05 + LIFT, 1);
  for (const z of [-2.4, 2.4]) onX(batches, air, g(z), g(z) + 0.22, 0.12, 0.195, g(-2) - 0.05 - LIFT, -1);

  // ---- downpipes, from the gutters, on stretches of blank wall ----
  // (The addition's: on its east side by its front corner, from the eave there.)
  for (const [x, z] of [[g(-2) - 0.09, g(-2.88)], [g(-0.09), g(9.86)], [g(9.5) + 0.09, g(6.05)], [g(9.33), g(-3.09)]] as const) {
    const top = roof.gutterAt(x, z);
    if (top !== null) roof.downpipe(batches, kit, x, z, top);
  }
}

/** A lean-to roof on brackets against a south-facing wall at z: slate on top, cream fascia, soffit and end boards. */
class LeanTo {
  private slate: Batch;
  private board: Batch;
  private soffit: Batch;
  private gutter: Batch;
  private lead: Batch;
  private timber: Batch;

  constructor(kit: Kit, private b: Batches) {
    this.slate = b.get(kit.mat({ slot: "roof-slate", tint: OUTSIDE.roof, outdoor: true }), { cast: true });
    this.board = b.get(kit.mat({ color: OUTSIDE.trim, outdoor: true }), { cast: true });
    this.soffit = b.get(kit.mat({ color: "#e3ddd0", outdoor: true }));
    this.gutter = b.get(kit.mat({ color: OUTSIDE.gutter, outdoor: true }));
    this.lead = b.get(kit.mat({ color: OUTSIDE.lead, outdoor: true, offset: 2 }));
    this.timber = this.board;
  }

  build(x0: number, x1: number, z: number, brackets: number[]): void {
    const b = this.b;
    const uv = worldUV(undefined);
    const zf = z + DEPTH;
    const t = 0.09;
    const up = V(0, DEPTH, PLATE - EAVE).normalize();
    b.quad4(this.slate, V(x0, PLATE, z), V(x1, PLATE, z), V(x1, EAVE, zf), V(x0, EAVE, zf), up, worldUV("roof-slate"));
    b.quad4(this.soffit, V(x0, PLATE - t, z), V(x1, PLATE - t, z), V(x1, EAVE - t, zf), V(x0, EAVE - t, zf), up.clone().negate(), uv);
    // Fascia across the front, end boards at the sides, a gutter on the fascia, lead flashing on the wall.
    b.box(this.board, V(x0 - 0.02, EAVE - 0.19, zf - 0.03), V(x1 + 0.02, EAVE + 0.02, zf + 0.02), uv);
    for (const [x, n] of [[x0, -1], [x1, 1]] as const) {
      const o = n * 0.012;
      b.quad4(this.board, V(x + o, PLATE + 0.02, z), V(x + o, EAVE + 0.02, zf), V(x + o, EAVE - 0.19, zf), V(x + o, PLATE - 0.19, z), V(n, 0, 0), uv);
    }
    b.box(this.gutter, V(x0, EAVE - 0.13, zf + 0.02), V(x1, EAVE - 0.05, zf + 0.09), uv);
    b.quad(this.lead, V(x0, PLATE - 0.01, z + 0.004), V(x1 - x0, 0, 0), V(0, 0.08, 0), V(0, 0, 1), uv);
    // Brackets: a post on the wall, an arm out under the eave, a brace between them; all above head height.
    const armLo = EAVE - 0.32;
    for (const x of brackets) {
      b.box(this.timber, V(x - 0.05, armLo - 0.55, z), V(x + 0.05, PLATE - t, z + 0.06), uv);
      b.box(this.timber, V(x - 0.045, armLo, z), V(x + 0.045, armLo + 0.13, zf - 0.04), uv);
      this.beam(V(x, armLo - 0.48, z + 0.06), V(x, armLo + 0.02, z + 0.66), 0.08, 0.08);
    }
  }

  /** A square timber from a to c (in a plane of constant x), w across in x and t thick. */
  private beam(a: THREE.Vector3, c: THREE.Vector3, w: number, t: number): void {
    const d = c.clone().sub(a);
    const len = d.length();
    const Z = d.normalize();
    const X = V(1, 0, 0);
    const Y = Z.clone().cross(X).normalize();
    const m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(a.clone().add(c).multiplyScalar(0.5));
    const geo = new THREE.BoxGeometry(w, t, len);
    this.b.geometry(this.timber, geo, m, worldUV(undefined));
    geo.dispose();
  }
}

/** A planted box hung under a window's sill (front wall at z, facing south), between x0 and x1. */
function windowBox({ kit, batches, garden }: FacadeParts, x0: number, x1: number, sill: number, z: number, clear: Clear): void {
  if (!clear.ok(x0 - 0.1, z, x1 + 0.1, z + 0.3, 0.1)) return;
  const uv = worldUV(undefined);
  const top = sill - 0.2;
  const [a, c] = [x0 - 0.08, x1 + 0.08];
  const box = batches.get(kit.mat({ color: OUTSIDE.plinth, outdoor: true }), { cast: true });
  batches.box(box, V(a, top - 0.2, z), V(c, top, z + 0.17), uv, "-z");
  batches.quad(batches.get(kit.mat({ color: "#4a3b30", outdoor: true, offset: 2 })), V(a + 0.02, top - 0.03, z + 0.02), V(0, 0, 0.13), V(c - a - 0.04, 0, 0), V(0, 1, 0), uv);
  if (garden.vacant) return;
  // Low lobes over the front lip (never above the sill), trailing a little down the front; flowers by June.
  const rnd = seeded(Math.round(x0 * 100 + sill * 10));
  const tone = foliage(garden);
  const h = 0.05 + 0.1 * garden.growth;
  const back = batches.get(leafy(kit, tone.back));
  const fore = batches.get(leafy(kit, tone.front));
  const n = V(0, 0, 1);
  upright(batches, back, lobes(c - a - 0.06, h + 0.03, rnd, 4), V(a + 0.03, top - 0.03, z + 0.09), n);
  if (garden.growth > 0.25) {
    const trail = lobes(c - a - 0.1, h * 1.6, rnd, 5);
    // Hung from the lip, upside down: lobes falling over the box's front.
    const geo = new THREE.ShapeGeometry(trail, 3);
    const m = new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, -1, 0), V(0, 0, -1)).setPosition(a + 0.05, top + 0.02, z + 0.185);
    batches.geometry(fore, geo, m, uv);
    geo.dispose();
  }
  const dots = tone.dots;
  if (dots.length && garden.growth > 0.55) {
    const k = Math.round(4 + 8 * garden.growth);
    for (let i = 0; i < k; i++) {
      const d = batches.get(leafy(kit, dots[i % dots.length], false));
      const x = a + 0.08 + rnd() * (c - a - 0.16);
      upright(batches, d, dot(0, 0, 0.022 + rnd() * 0.01), V(x, top - 0.01 + rnd() * h, z + 0.15 + rnd() * 0.02), n, 2);
    }
  }
}

/**
 * The climber on the stairwell's east wall (x), between z0 (north, kept clear of the stair window) and z1 (the front
 * corner): woody stems from one root, bare in April, in round leaf-dots by May, full and flowering by June; in the
 * present, cut back to stumps.
 */
function climber({ kit, batches, garden }: FacadeParts, x: number, z0: number, z1: number, clear: Clear): void {
  if (!clear.ok(x, z0, x + 0.4, z1, 0.2)) return;
  const rnd = seeded(23);
  const n = V(1, 0, 0);
  const stem = batches.get(leafy(kit, garden.vacant ? "#7a6f63" : "#6b5848"));
  const top = S - 0.12;
  const root = z1 - 0.5;
  // Stems: a few leaders fanning up and north from the root, each a chain of thin segments, with short side shoots.
  const tips: THREE.Vector3[] = [];
  const leaders = 5;
  const reach = garden.vacant ? 0.35 : 1;
  for (let i = 0; i < leaders; i++) {
    let p = V(x + 0.012, 0.3, root + (rnd() - 0.5) * 0.1);
    const lean = ((i + 0.5) / leaders) * 1.25 - 0.15 + (rnd() - 0.5) * 0.15;
    const steps = Math.round(6 * reach) + 1;
    for (let s = 0; s < steps; s++) {
      const q = V(x + 0.012, Math.min(top, p.y + 0.36), Math.max(z0, Math.min(z1 - 0.05, p.z - lean * 0.38 + (rnd() - 0.5) * 0.12)));
      segment(batches, stem, p, q, 0.022 - s * 0.002);
      if (!garden.vacant && s > 1 && rnd() < 0.5) {
        const side = V(x + 0.012, Math.min(top, q.y + 0.18), Math.max(z0, Math.min(z1 - 0.05, q.z + (rnd() - 0.5) * 0.5)));
        segment(batches, stem, q, side, 0.012);
        tips.push(side);
      }
      tips.push(q);
      p = q;
    }
  }
  if (garden.vacant || garden.growth < 0.15) return;
  // Leaf-dots (round) clustered round the stems, more as the year grows; two tones; flowers in June.
  const tone = foliage(garden);
  const mats = [batches.get(leafy(kit, tone.back)), batches.get(leafy(kit, tone.front))];
  const count = Math.round(260 * Math.min(1, garden.growth));
  for (let i = 0; i < count; i++) {
    const t = tips[Math.floor(rnd() * tips.length)];
    const r = 0.06 + rnd() * 0.06 * (0.5 + garden.growth);
    const y = Math.min(top - 0.04, Math.max(0.35, t.y + (rnd() - 0.5) * 0.4));
    const zz = Math.max(z0 + r, Math.min(z1 - r, t.z + (rnd() - 0.5) * 0.45));
    upright(batches, mats[i % 2], dot(0, 0, r), V(x + 0.02 + (i % 2) * 0.012, y, zz), n, 2);
  }
  if (garden.growth > 0.9) {
    const flower = batches.get(leafy(kit, "#efe7d6", false));
    for (let i = 0; i < 40; i++) {
      const t = tips[Math.floor(rnd() * tips.length)];
      const y = Math.min(top - 0.04, Math.max(0.5, t.y + (rnd() - 0.5) * 0.3));
      upright(batches, flower, dot(0, 0, 0.028), V(x + 0.045, y, Math.max(z0, Math.min(z1, t.z + (rnd() - 0.5) * 0.3))), n, 2);
    }
  }
}

/** A flat stem on a wall facing +x: a thin quad from p to q. */
function segment(b: Batches, batch: Batch, p: THREE.Vector3, q: THREE.Vector3, w: number): void {
  const d = q.clone().sub(p);
  const across = V(0, -d.z, d.y).normalize().multiplyScalar(Math.max(0.008, w) / 2);
  b.quad4(batch, p.clone().sub(across), q.clone().sub(across), q.clone().add(across), p.clone().add(across), V(1, 0, 0), worldUV(undefined));
}

/** A window with its curtains drawn: frame, sill and head, and closed curtains behind where the glass would be. Flat. */
function curtained(b: Batches, kit: Kit, x0: number, x1: number, y0: number, y1: number, z: number, stone: Batch, frame: Batch): void {
  const mat = (color: string): Batch => b.get(kit.mat({ color, outdoor: true, offset: 2 }));
  const f = 0.06;
  onZ(b, stone, x0 - 0.06, x1 + 0.06, y0 - 0.08, y0, z, 1);
  onZ(b, stone, x0 - 0.04, x1 + 0.04, y1, y1 + 0.09, z, 1);
  // Curtains: two dusty panels meeting at the middle, a darker fold down each, and a strip of dark glass over them.
  const mid = (x0 + x1) / 2;
  onZ(b, mat("#a99a86"), x0, mid, y0, y1, z, 1);
  onZ(b, mat("#a3937f"), mid, x1, y0, y1, z, 1);
  const fold = mat("#8e7f6c");
  for (const x of [x0 + 0.12, mid - 0.1, mid + 0.08, x1 - 0.14]) onZ(b, fold, x, x + 0.025, y0 + f, y1 - 0.12, z, 1, 2);
  onZ(b, mat("#5b6670"), x0, x1, y1 - 0.12, y1, z, 1, 2);
  // The frame and a meeting rail.
  onZ(b, frame, x0 - f, x0 + 0.01, y0, y1, z, 1, 3);
  onZ(b, frame, x1 - 0.01, x1 + f, y0, y1, z, 1, 3);
  onZ(b, frame, x0 - f, x1 + f, y1 - 0.01, y1 + f - 0.02, z, 1, 3);
  onZ(b, frame, x0, x1, y0, y0 + 0.04, z, 1, 3);
  onZ(b, frame, x0, x1, (y0 + y1) / 2 - 0.02, (y0 + y1) / 2 + 0.02, z, 1, 3);
}
