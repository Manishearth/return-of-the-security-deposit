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
      // Back door to the patio, and the double doors to the living room (both shut unless a moment opens them).
      { wall: "n", from: 3.9, to: 4.9 },
      { wall: "e", from: -1.4, to: 0.9 },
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
  garden: { id: "garden", min: [-2, -10], max: [5.5, -4], height: 1.2, walls: "new", sky: true, floor: "#7d9a5c" },
  // Paving between the back door stoop and the window well's steps.
  patio: { id: "patio", min: [3.78, -4], max: [5.5, -3], height: 1.2, walls: "e", sky: true, floor: "#a49c8e" },
  // The basement window well, below the patio, and the trench of steps down into it from the east.
  well: { id: "well", min: [0, -4], max: [1.8, -3], y: -1.85, height: 1.85, walls: "", sky: true, floor: "#8f8a80" },
  trench: { id: "trench", min: [1.8, -4], max: [3.78, -3.4], y: -1.85, height: 1.85, walls: "", sky: true, floor: "#8f8a80" },
  // Nacho's basement, under the kitchen: the window in the well on the north, his door on the east.
  basement: {
    id: "basement", min: [-2, -3], max: [3, 1.5], y: -S + 0.2, height: S - 0.2, floor: "#7b7368",
    openings: [{ wall: "n", from: 0.4, to: 1.4, bottom: 1.35, top: 2.55 }, { wall: "e", from: 0.2, to: 1.1 }],
  },
  /** The stair up from the basement door (only built where the basement is the scene). */
  basementStair: {
    id: "basementStair", min: [3, -3], max: [4.4, 1.5], y: -S + 0.2, height: 2 * S, floor: "#7b7368",
    openings: [{ wall: "w", from: 0.2, to: 1.1 }],
  },
  living: {
    id: "living", min: [5.5, -3], max: [9.5, 2.5], height: S, floor: "#b9a689",
    openings: [{ wall: "w", from: -1.4, to: 0.9 }],
  },
} satisfies Record<string, Room>;

/** Window well floor and basement floor heights. */
export const WELL = ROOMS.well.y;
export const BASEMENT = ROOMS.basement.y;

export const GROUND: Room[] = [ROOMS.porch, ROOMS.hall, ROOMS.pantry, ROOMS.dining, ROOMS.kitchen];

/** The back garden: lawn, the patio by the back door, the window well and its steps. */
export const GARDEN: Room[] = [ROOMS.garden, ROOMS.patio, ROOMS.well, ROOMS.trench];

/**
 * Upstairs, for the landing scene. The ground hall is split so the upper
 * walls can carry bedroom doors: a single-storey north part under the
 * upstairs hall, and the double-height stairwell over the stairs.
 */
export const UPSTAIRS: Room[] = [
  { id: "hallNorth", min: [3, -3], max: [5.5, 5.2], height: S, walls: "new",
    openings: [{ wall: "w", from: -0.5, to: 0.4 }, { wall: "w", from: 2, to: 3.2 }, { wall: "n", from: 3.9, to: 4.9 }, { wall: "e", from: -1.4, to: 0.9 }] },
  { id: "stairwell", min: [3, 5.2], max: [5.5, 10], height: S + 2.6, walls: "sew",
    openings: [{ wall: "s", from: 3.6, to: 4.6 }, { wall: "w", from: 6, to: 7.2 }] },
  { id: "upHall", min: [3, -3], max: [5.5, 5.2], y: S, height: 2.6, walls: "new", floor: "#a8916f",
    openings: [
      { wall: "w", from: -2.5, to: -1.6 }, // Wen's sunroom
      { wall: "w", from: 1.6, to: 2.5 }, // the big bedroom
      { wall: "w", from: 4.25, to: 5.05 }, // Dev
      { wall: "e", from: 1.2, to: 2.1 }, // the Adeyemis
    ] },
  { ...ROOMS.sunroom, openings: [...ROOMS.sunroom.openings, { wall: "e", from: -2.5, to: -1.6 }] },
  { id: "bigBedroom", min: [-2, 0.5], max: [3, 3.6], y: S, height: 2.6, openings: [{ wall: "e", from: 1.6, to: 2.5 }] },
  { id: "devRoom", min: [0, 3.6], max: [3, 9], y: S, height: 2.6, openings: [{ wall: "e", from: 4.25, to: 5.05 }] },
  { id: "adeyemiRoom", min: [5.5, 0], max: [9.5, 3.5], y: S, height: 2.6, openings: [{ wall: "w", from: 1.2, to: 2.1 }] },
];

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

const DOOR = "#c9b08a";

/**
 * Fixtures in the hall: stairs, the landing, the casing round the pantry
 * room door, the back door (a step up inside, a stoop outside) and the
 * living room's double doors. Doors are shut unless a moment says otherwise.
 */
export function hallFixtures(o: { backDoor?: "shut" | "open"; living?: "shut" | "open"; landing?: boolean } = {}): Prop[] {
  const steps = Array.from({ length: STEP.n }, (_, i) =>
    b(`step-${i}`, [STEP.x0, 0, STEP.bottom - (i + 1) * STEP.run], [STEP.x1, (i + 1) * STEP.rise, STEP.bottom - i * STEP.run], WOOD, { walk: true }));
  return [
    ...steps,
    ...(o.landing === false ? [] : [b("landing", [3, S - 0.2, 3.4], [5.5, S, 5.2], WOOD, { walk: true })]),
    b("jamb-n", [3.04, 0, 5.9], [3.1, 2.15, 6.0], "#b49a78"),
    b("jamb-s", [3.04, 0, 7.2], [3.1, 2.15, 7.3], "#b49a78"),
    b("jamb-top", [3.04, 2.1, 5.9], [3.1, 2.2, 7.3], "#b49a78"),
    // Back door: the threshold is two steps above the patio, one above the hall.
    b("back-step-in", [3.9, 0, -3], [4.9, 0.2, -2.65], WOOD, { walk: true }),
    b("back-sill", [3.9, 0, -3.04], [4.9, 0.4, -2.96], WOOD, { walk: true }),
    ...(o.backDoor === "open"
      ? [b("back-door", [3.92, 0.42, -2.95], [3.97, 2.1, -2.05], DOOR)]
      : [b("back-door", [3.9, 0.4, -3.02], [4.9, 2.1, -2.97], DOOR)]),
    ...(o.living === "open"
      ? [b("living-door-a", [5.56, 0, -1.4], [6.7, 2.1, -1.36], DOOR), b("living-door-b", [5.56, 0, 0.86], [6.7, 2.1, 0.9], DOOR)]
      : [b("living-door-a", [5.47, 0, -1.4], [5.52, 2.1, -0.25], DOOR), b("living-door-b", [5.47, 0, -0.25], [5.52, 2.1, 0.9], DOOR)]),
  ];
}

/** The back stoop: two steps down from the back door to the patio. */
export function stoop(): Prop[] {
  return [
    b("stoop-top", [3.85, 0, -3.35], [4.95, 0.4, -3.0], WOOD, { walk: true }),
    b("stoop-low", [3.85, 0, -3.7], [4.95, 0.2, -3.35], WOOD, { walk: true }),
  ];
}

const CONCRETE = "#9d978c";

/**
 * Outside the back of the house: a raised herb bed and a planter either side
 * of the window well, its retaining wall, the steps down into it, the patio
 * paving and the stoop. The bed and planter stand on the well's floor so they
 * also make its walls.
 */
export function gardenFixtures(): Prop[] {
  const w = ROOMS.well.y;
  const rise = -w / 9;
  return [
    b("herb-bed", [-2, w, -4], [0, 0.5, -3], "#7a5a3e", { solid: true }),
    b("herb-soil", [-1.95, 0.5, -3.95], [-0.05, 0.52, -3.05], SOIL),
    b("planter", [1.8, w, -3.4], [3.78, 0.5, -3], "#8a7a68", { solid: true }),
    b("planter-soil", [1.85, 0.5, -3.35], [3.73, 0.52, -3.05], SOIL),
    // The well's north face, under the lip of the lawn; it never blocks walking.
    b("well-wall", [0, w, -4.06], [3.78, 0, -4.0], CONCRETE, { solid: false }),
    b("well-lip", [0, -0.02, -4.12], [3.78, 0.03, -3.98], "#b8b0a2", { solid: false }),
    ...Array.from({ length: 9 }, (_, i) =>
      b(`well-step-${i}`, [1.8 + i * 0.22, w, -4], [2.02 + i * 0.22, w + rise * (i + 1), -3.4], CONCRETE, { walk: true })),
    b("paving", [0, 0, -6.2], [5.5, 0.01, -4], "#a49c8e"),
    ...stoop(),
  ];
}

/**
 * The basement window from both sides: a clear upper pane, a frosted lower
 * pane with its bottom east corner broken out, and, inside, a high shelf
 * under the window and a low crate below it.
 */
export function basementWindow(): Prop[] {
  const y = (h: number): number => ROOMS.basement.y + h; // heights above the basement floor
  const FROST = "#e4ecee";
  const FRAME = "#e8e4da";
  const [x0, x1, z] = [0.4, 1.4, -3];
  const [lo, mid, hi] = [y(1.35), y(2.0), y(2.55)];
  const hole = { x: 1.1, y: y(1.62) };
  return [
    b("window-frame-w", [x0, lo, z - 0.05], [x0 + 0.04, hi, z + 0.05], FRAME),
    b("window-frame-e", [x1 - 0.04, lo, z - 0.05], [x1, hi, z + 0.05], FRAME),
    b("window-frame-top", [x0, hi - 0.04, z - 0.05], [x1, hi, z + 0.05], FRAME),
    b("window-frame-sill", [x0, lo, z - 0.08], [x1, lo + 0.03, z + 0.05], FRAME),
    b("window-transom", [x0, mid - 0.02, z - 0.04], [x1, mid + 0.02, z + 0.04], FRAME),
    // Frosted lower pane, in two pieces round the missing corner, with a jagged edge.
    b("frost-upper", [x0 + 0.04, hole.y, z - 0.01], [x1 - 0.04, mid - 0.02, z + 0.01], FROST),
    b("frost-lower", [x0 + 0.04, lo + 0.03, z - 0.01], [hole.x, hole.y, z + 0.01], FROST),
    b("frost-shard-a", [hole.x, hole.y - 0.07, z - 0.01], [hole.x + 0.05, hole.y, z + 0.01], FROST),
    b("frost-shard-b", [hole.x + 0.12, hole.y - 0.03, z - 0.01], [hole.x + 0.2, hole.y, z + 0.01], FROST),
    b("frost-shard-c", [hole.x, lo + 0.03, z - 0.01], [hole.x + 0.03, lo + 0.12, z + 0.01], FROST),
    // Inside: a shelf under the transom and a crate of offcuts under the sill.
    b("window-shelf", [-0.2, mid - 0.08, z + 0.04], [2.0, mid - 0.05, z + 0.45], WOOD),
    ...[0.0, 1.6].map((x, i) => b(`shelf-bracket-${i}`, [x, mid - 0.3, z + 0.04], [x + 0.04, mid - 0.08, z + 0.3], STEEL)),
    b("offcut-crate", [0.2, y(0), z + 0.04], [1.6, y(0.95), z + 0.55], "#7e6248"),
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
