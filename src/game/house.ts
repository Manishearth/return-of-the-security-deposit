import type { Figure, Prop, Room, Vantage, Vec3 } from "./types";

// The house, grey-boxed once and shared by every moment. Metres; see Vec3.
// Ground floor: front hall (with stairs) along the east, pantry room, dining
// room and kitchen to its west, garden to the north. Wen's sunroom is over
// the kitchen. The kitchen's long east wall is kept clear for the calendar.

export const WOOD = "#8a6a4a";
export const PAPER = "#fbf3dc";
export const CREAM = "#efe3c8";
export const INK = "#1f1b16";
export const SKIN = "#b98a66";
export const STEEL = "#c9ccd1";
export const GLASS = "#cfe3e8";
export const FLOUR = "#fbfaf6";
export const SOIL = "#5a4030";
export const PLANT = "#5f8a3a";

/** Storey height. */
export const S = 2.8;

export const ROOMS = {
  porch: { id: "porch", min: [3, 10], max: [5.5, 11.6], height: S, walls: "", sky: true, floor: "#9a8f80" },
  hall: {
    id: "hall", min: [3, -3], max: [5.5, 10], height: 2 * S,
    openings: [
      { wall: "s", from: 3.6, to: 4.6 },
      { wall: "w", from: 6, to: 7.2 },
      { wall: "w", from: 2, to: 3.2 },
      { wall: "w", from: -0.5, to: 0.4 },
    ],
  },
  pantry: { id: "pantry", min: [0, 5], max: [3, 9], height: S, openings: [{ wall: "e", from: 6, to: 7.2 }] },
  dining: {
    id: "dining", min: [-2, 0.5], max: [3, 5], height: S,
    openings: [{ wall: "e", from: 2, to: 3.2 }, { wall: "n", from: 0.6, to: 1.6 }],
  },
  kitchen: {
    id: "kitchen", min: [-2, -3], max: [3, 0.5], height: S,
    openings: [
      { wall: "s", from: 0.6, to: 1.6 },
      { wall: "e", from: -0.5, to: 0.4 },
      { wall: "n", from: -1.6, to: -0.1, bottom: 1, top: 2 },
    ],
  },
  sunroom: {
    id: "sunroom", min: [-2, -3], max: [3, 0.5], y: S, height: 2.6,
    openings: [{ wall: "n", from: -0.6, to: 1.6, bottom: 0.8, top: 2.2 }],
  },
  garden: { id: "garden", min: [-2, -10], max: [5.5, -3], height: 1.2, walls: "new", sky: true, floor: "#7d9a5c" },
} satisfies Record<string, Room>;

export const GROUND: Room[] = [ROOMS.porch, ROOMS.hall, ROOMS.pantry, ROOMS.dining, ROOMS.kitchen];

/** A box prop from two opposite corners, in any order. */
export function b(id: string, a: Vec3, c: Vec3, color?: string, more: Partial<Prop> = {}): Prop {
  const mid = (i: number): number => (a[i] + c[i]) / 2;
  const len = (i: number): number => Math.abs(c[i] - a[i]);
  return { id, position: [mid(0), mid(1), mid(2)], size: [len(0), len(1), len(2)], color, ...more };
}

/** `n` cubes strung from `a` to `c`, cycling through `colors`: cords, hems, a striped leg. */
export function chain(id: string, a: Vec3, c: Vec3, n: number, size: number, colors: string[]): Prop[] {
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const p: Vec3 = [0, 1, 2].map((k) => a[k] + (c[k] - a[k]) * t) as Vec3;
    return { id: `${id}-${i}`, position: p, size: [size, size, size], color: colors[i % colors.length] };
  });
}

/** Degrees clockwise from north for something at `from` turned towards `to`. */
export function toward(from: Vec3, to: Vec3): number {
  return ((Math.atan2(to[0] - from[0], from[2] - to[2]) * 180) / Math.PI + 360) % 360;
}

/** A figure facing a heading in degrees, or turned towards a point. */
export function fig(face: string, position: Vec3, facing: number | Vec3, more: Partial<Figure> = {}): Figure {
  return { id: face, face, position, facing: typeof facing === "number" ? facing : toward(position, facing), ...more };
}

/** Vantages that all link to each other. The first is where the player starts. */
export function vantages(list: [id: string, position: Vec3, lookAt: Vec3, eye?: number][]): Vantage[] {
  return list.map(([id, position, lookAt, eye]) => ({
    id, position, lookAt, eye, links: list.map(([other]) => other).filter((o) => o !== id),
  }));
}

/**
 * A box in a frame centred on (cx, cz) and turned `k` quarter-turns
 * clockwise. Local u is across, w is forward: at k = 0 forward is south.
 */
export function quarter(id: string, cx: number, cz: number, k: number, a: Vec3, c: Vec3, color?: string, more: Partial<Prop> = {}): Prop {
  const turn = ([u, y, w]: Vec3): Vec3 => {
    let [x, z] = [u, w];
    for (let i = 0; i < k; i++) [x, z] = [-z, x];
    return [cx + x, y, cz + z];
  };
  return b(id, turn(a), turn(c), color, more);
}

/** A chair whose sitter faces local forward. */
export function chair(id: string, cx: number, cz: number, k: number): Prop[] {
  const q = (part: string, a: Vec3, c: Vec3, color = WOOD, more: Partial<Prop> = {}): Prop =>
    quarter(`${id}-${part}`, cx, cz, k, a, c, color, more);
  return [
    q("seat", [-0.21, 0.42, -0.21], [0.21, 0.46, 0.21]),
    q("back", [-0.21, 0.46, -0.23], [0.21, 0.95, -0.19]),
    q("rung", [-0.21, 0.2, 0.17], [0.21, 0.24, 0.21]),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([su, sw], i) =>
      q(`leg${i}`, [su * 0.17, 0, sw * 0.17], [su * 0.21, 0.42, sw * 0.21])),
  ];
}

/** Hall stairs: 14 steps up the east wall, climbing north from the front door to the landing. */
const STEP = { x0: 4.5, x1: 5.5, bottom: 9.4, rise: 0.2, run: 0.3, n: 14 };
export const tread = (z: number): number =>
  (Math.min(STEP.n - 1, Math.floor((STEP.bottom - z) / STEP.run)) + 1) * STEP.rise;

/** A pile of post on a surface at height y: `blanks` unlabelled items, then `names` laid side by side on top. */
export function post(id: string, x: number, y: number, z: number, names: string[], blanks = 0): Prop[] {
  const item = (i: number, h: number, dz: number, text?: string): Prop =>
    b(`${id}-${i}`, [x - 0.17, h, z - 0.1 + dz], [x + 0.17, h + 0.03, z + 0.1 + dz], i % 2 ? "#e9dcc0" : "#ffffff", text ? { text } : {});
  return [
    ...Array.from({ length: blanks }, (_, i) => item(i, y + i * 0.03, (i % 3) * 0.02)),
    ...names.map((name, j) => item(blanks + j, y + blanks * 0.03, j * 0.21, name)),
  ];
}

/** Fixtures in the hall: stairs, the landing, and the casing round the pantry room door. */
export function hallFixtures(): Prop[] {
  const steps = Array.from({ length: STEP.n }, (_, i) =>
    b(`step-${i}`, [STEP.x0, 0, STEP.bottom - (i + 1) * STEP.run], [STEP.x1, (i + 1) * STEP.rise, STEP.bottom - i * STEP.run], WOOD, { walk: true }));
  return [
    ...steps,
    b("landing", [3, S - 0.2, 3.4], [5.5, S, 5.2], WOOD, { walk: true }),
    b("jamb-n", [3.04, 0, 5.9], [3.1, 2.15, 6.0], "#b49a78"),
    b("jamb-s", [3.04, 0, 7.2], [3.1, 2.15, 7.3], "#b49a78"),
    b("jamb-top", [3.04, 2.1, 5.9], [3.1, 2.2, 7.3], "#b49a78"),
  ];
}

/**
 * Kitchen fixtures. The oven clock faces into the kitchen and can be read
 * through the garden window; it is blank unless the moment's Facts give a time.
 */
export function kitchenFixtures(clock?: string): Prop[] {
  return [
    b("counter", [-2, 0, -3], [-1.4, 0.9, 0.5], "#cfc6b5"),
    b("oven", [-1.3, 0, -0.1], [-0.7, 0.9, 0.5], "#d8d8d8"),
    b("oven-back", [-1.3, 0.9, 0.42], [-0.7, 1.22, 0.5], "#e8e8e8"),
    b("oven-clock", [-1.17, 0.96, 0.41], [-0.83, 1.14, 0.415], "#b8d4a8", clock ? { text: clock } : {}),
    b("sill", [-1.6, 0.95, -3], [-0.1, 1, -2.86], WOOD),
    b("fridge", [0.62, 0, -3], [1.58, 1.85, -2.3], "#eeeeee"),
  ];
}

/** A thin square plate carrying one sticker, its faces across `axis`: for stickers on a jar, a lid rim, a bag side. */
export function sticker(id: string, at: Vec3, mark: string, axis: "x" | "z", size = 0.08): Prop {
  const h = size / 2;
  const [dx, dz] = axis === "x" ? [0.003, h] : [h, 0.003];
  return b(id, [at[0] - dx, at[1] - h, at[2] - dz], [at[0] + dx, at[1] + h, at[2] + dz], CREAM, { mark });
}
