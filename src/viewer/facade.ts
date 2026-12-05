import { grow } from "../game/enlarge";
import { S } from "../game/house";
import type { Prop } from "../game/types";
import { V, worldUV, type Batch, type Batches } from "./build";
import type { Kit } from "./card";
import type { Roof } from "./roof";

// Dressing on the outside of the house that belongs to one place: blind
// windows, the front door's surround and step, the porch canopy's brackets,
// downpipes and air bricks. All of it is painted flat on walls that are
// already solid, or is decoration that takes no taps and stands where nothing
// can be seen past it; none of it opens, widens or blocks an opening.

const STONE = "#ddd4c2";
const FRAME = "#efeae0";
const LIFT = 0.009;

/** A flat rectangle on a wall face that looks along -z or +z (n = +1 faces south), at depth z. */
function onZ(b: Batches, batch: Batch, x0: number, x1: number, y0: number, y1: number, z: number, n: 1 | -1, k = 1): void {
  b.quad(batch, V(x0, y0, z + n * LIFT * k), V(x1 - x0, 0, 0), V(0, y1 - y0, 0), V(0, 0, n), worldUV(undefined));
}

/** The same on a wall face that looks along x (n = +1 faces east), at x. */
function onX(b: Batches, batch: Batch, z0: number, z1: number, y0: number, y1: number, x: number, n: 1 | -1): void {
  b.quad(batch, V(x + n * LIFT, y0, z0), V(0, 0, z1 - z0), V(0, y1 - y0, 0), V(n, 0, 0), worldUV(undefined));
}

export interface FacadeParts {
  kit: Kit;
  batches: Batches;
  roof: Roof;
  props: Prop[];
}

export function dressFacade({ kit, batches, roof, props }: FacadeParts): void {
  const mat = (color: string, offset: 1 | 2 = 2): Batch => batches.get(kit.mat({ color, outdoor: true, offset }));
  const stone = mat(STONE);
  const frame = mat(FRAME);
  const lintel = mat("#86574a");
  const has = (id: string): boolean => props.some((p) => p.id === id);
  // Places on the plan are grown with the house (src/game/enlarge.ts); sizes and heights are not. A wall's face is
  // its grown line plus half its thickness.
  const g = (v: number): number => grow(v);
  const front = g(10) + 0.05;

  // ---- blind windows, where the front is a blank wall ----
  // Ground floor, the pantry room's front: a window long since bricked up, under Dev's.
  {
    const [x0, x1, y0, y1] = [g(1.0), g(2.0), 0.8, 2.0];
    onZ(batches, batches.get(kit.mat({ slot: "wall-brick", outdoor: true, offset: 2, bright: 0.86 })), x0, x1, y0, y1, front, 1);
    onZ(batches, lintel, x0 - 0.1, x1 + 0.1, y1, y1 + 0.16, front, 1);
    onZ(batches, stone, x0 - 0.07, x1 + 0.07, y0 - 0.08, y0, front, 1);
  }
  // Upstairs, over the front door: a window with its curtains drawn. (The east wing's front is behind the addition.)
  for (const [x0, x1, z] of [[g(3.75), g(4.75), front]] as const) {
    curtained(batches, kit, x0, x1, S + 0.8, S + 2.0, z, stone, frame);
  }

  // ---- the front door: surround, step ----
  {
    const [x0, x1, top] = [g(3.4), g(4.6), 2.1];
    const w = 0.15;
    onZ(batches, stone, x0 - w, x0, 0.12, top, front, 1);
    onZ(batches, stone, x1, x1 + w, 0.12, top, front, 1);
    // Plinth blocks at the foot of each side, and a head with a cornice strip over it.
    const plinth = mat("#cfc5b1");
    onZ(batches, plinth, x0 - w - 0.02, x0, 0, 0.12, front, 1);
    onZ(batches, plinth, x1, x1 + w + 0.02, 0, 0.12, front, 1);
    onZ(batches, stone, x0 - w - 0.04, x1 + w + 0.04, top, top + 0.2, front, 1);
    onZ(batches, mat("#cfc5b1", 2), x0 - w - 0.08, x1 + w + 0.08, top + 0.2, top + 0.26, front, 1);
    // A shallow stone step on the porch, under the threshold: decoration, a hair high, so it takes no taps.
    const step = batches.get(kit.mat({ color: "#bdb4a4", outdoor: true }), { cast: true });
    batches.box(step, V(x0 - 0.12, 0, front), V(x1 + 0.12, 0.03, front + 0.34), worldUV(undefined), "-y-z");
  }

  // ---- the porch canopy: brackets under it, against the wall ----
  if (has("porch-roof")) {
    const br = batches.get(kit.mat({ color: "#e4ddcf", outdoor: true }), { cast: true });
    for (const x of [3.02, 5.48]) bracket(batches, br, g(x), front, 2.7, 0.5, 0.5, 0.05);
  }

  // ---- air bricks in the plinth ----
  const air = mat("#4d443d");
  for (const x of [0.3, 2.45]) onZ(batches, air, g(x), g(x) + 0.22, 0.12, 0.195, front, 1);
  // The addition's front, and the east side of the east wing and the addition.
  for (const x of [6.9, 9.0]) onZ(batches, air, g(x), g(x) + 0.22, 0.12, 0.195, g(6.2) + 0.05, 1);
  for (const z of [-2.2, 1.0, 4.6]) onX(batches, air, g(z), g(z) + 0.22, 0.12, 0.195, g(9.5) + 0.05, 1);
  for (const z of [-2.4, 2.4]) onX(batches, air, g(z), g(z) + 0.22, 0.12, 0.195, g(-2) - 0.05, -1);

  // ---- downpipes, from the gutters, on stretches of blank wall ----
  // (The addition's: on its east side by its front corner, from the eave there.)
  for (const [x, z] of [[g(-2) - 0.09, g(-2.88)], [g(-0.09), g(9.86)], [g(9.5) + 0.09, g(6.05)], [g(9.33), g(-3.09)]] as const) {
    const top = roof.gutterAt(x, z);
    if (top !== null) roof.downpipe(batches, kit, x, z, top);
  }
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

/** A timber bracket under a canopy: a right triangle standing out from a south-facing wall at z, its top at y. */
function bracket(b: Batches, batch: Batch, x: number, z: number, y: number, h: number, d: number, t: number): void {
  const uv = worldUV(undefined);
  const [xa, xb] = [x - t / 2, x + t / 2];
  // The two flat sides, then the sloping underside and the top and back.
  for (const [xx, n] of [[xa, -1], [xb, 1]] as const) {
    b.tri(batch, V(xx, y, z), V(xx, y, z + d), V(xx, y - h, z), V(n, 0, 0), uv);
  }
  b.quad4(batch, V(xa, y - h, z), V(xb, y - h, z), V(xb, y, z + d), V(xa, y, z + d), V(0, -d, h), uv);
}

