import { rectsMinus, type Figure, type BodyPart, type Prop, type Rect, type Room, type Strand, type Vantage, type Vec3 } from "./types";

// The house, built once and shared by every moment and by the present day.
// Metres; see Vec3 (x east, z south). The front is to the south: pavement,
// front lawn, porch. The back garden is to the north.
//
// Ground floor (y 0). The front hall runs the depth of the house on the east:
// a double-height stairwell at the front with the main stair up its east
// wall to the gallery landing, and a single-storey back part with the back
// door to the patio. West of the hall, front to back: the pantry room (under
// Dev's room), the dining room, the kitchen. East of the back hall, the
// living room. Rings: hall, dining room, kitchen, hall; hall, pantry room,
// dining room, hall; hall, living room, patio, back door, hall.
//
// A narrow back stair at the north end of the hall: one flight up to the
// upstairs hall, one down to the cellarway and the basement's padded door.
// The two staircases make the upstairs ring.
//
// Upstairs (y S): the upstairs hall over the back hall, the gallery landing
// over the stairwell; off them the sunroom (over the kitchen), the big
// bedroom (over the dining room), Dev's room (over the pantry room), the
// Adeyemis' room and Tamsin's room (over the living room).
//
// The addition, two storeys on the front of the east wing (ADD): on each floor
// a lobby along the stairwell, a bathroom and a bedroom; entered from the
// stairwell under the gallery and from the gallery landing.
//
// Basement (y BASEMENT): one room under the kitchen, its high window into the
// window well in the patio; a shower room east of the cellarway. Outside: patio, garden with the flowerbed under
// the sunroom, pergola, shed with its window facing the house, the side fence
// between the garden and the drive, the drive down the east side to the
// pavement, the front lawn with the gatepost, the west side path.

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
export const SAWDUST = "#e2cf9e";
const DOOR = "#c9b08a";
const LAWN = "#7d9a5c";
const PAVING = "#a49c8e";
const CONCRETE = "#9d978c";
const BRICK = "#9a6a52";
const FENCE = "#7a6248";
const CELLAR = "#7b7368";

/** Storey height, ground to upstairs floor. */
export const S = 2.8;
/** Upstairs room height. */
export const UP = 2.6;
/** Height on the upper storey. */
export const S2 = (y: number): number => S + y;
/** Basement floor. */
export const BASEMENT = -2.6;
/** Window well floor. */
export const WELL = -1.85;

/** The back stair's shaft in plan: the down flight on the west, the up flight on the east, a landing at the north end. */
const BS = { x0: 3, xm: 3.65, x1: 4.3, z0: -3, landing: -2.3, z1: -0.6 };

/**
 * The addition: two storeys on the front of the east wing, on what was the lawn east of the stairwell. On each floor a
 * lobby strip along the stairwell (x0 to xl), the bathroom (z0 to zm) and a bedroom (zm to z1) east of it. Its south
 * wall stops short of the window over the main stair. The ground-floor lobby is entered from the stairwell under the
 * gallery, the upper one from the gallery landing (where the landing window was).
 */
const ADD = {
  x0: 5.5, xl: 6.6, x1: 9.5, z0: 2.5, zm: 4.1, z1: 6.2,
  // (The two doors in the stairwell's east wall must not overlap along it: a wall's openings are cut one after another.)
  stairDoor: [4.36, 5.2], galleryDoor: [3.5, 4.32], bathDoor: [3.15, 4.0], bedDoor: [4.3, 5.15],
} as const;
/** The cellar shower room, east of the cellarway under the hall; its door from the cellarway. */
const CS = { x0: BS.x1, x1: 5.5, z0: BS.z1, z1: 1.5, door: [0.6, 1.4] } as const;
/**
 * Fittings and beds are built (they grow on plan with the house, src/game/enlarge.ts, by 1.25): author them at their
 * real plan size times this, so a 1.7 m bath comes out 1.7 m long. Heights are real.
 */
const REAL = 0.8;

const room = (id: string, min: [number, number], max: [number, number], more: Partial<Room> = {}): Room =>
  ({ id, min, max, height: S, ...more });
const outdoor = (id: string, min: [number, number], max: [number, number], floor: string, more: Partial<Room> = {}): Room =>
  room(id, min, max, { height: 1.2, walls: "", sky: true, floor, ...more });

export const ROOMS = {
  // ---- ground floor ----
  porch: outdoor("porch", [3, 10], [5.5, 11.6], "#9a8f80"),
  stairwell: room("stairwell", [3, 3.4], [5.5, 10], {
    height: S + UP, walls: "sew",
    openings: [
      { wall: "s", from: 3.4, to: 4.6 }, // front door
      { wall: "w", from: 6, to: 7.2 }, // pantry room
      { wall: "w", from: 4.25, to: 5.05, bottom: S, top: S + 2.1 }, // Dev, off the gallery landing
      { wall: "e", from: 6.4, to: 7.8, bottom: 2.0, top: 3.4 }, // window over the stair
      { wall: "e", from: ADD.stairDoor[0], to: ADD.stairDoor[1] }, // the addition's lobby, under the gallery
      { wall: "e", from: ADD.galleryDoor[0], to: ADD.galleryDoor[1], bottom: S, top: S + 2.1 }, // the addition upstairs, off the gallery
    ],
  }),
  hall: room("hall", [3, -3], [5.5, 3.4], {
    walls: "new",
    floorHoles: [[BS.x0, BS.z0, BS.x1, BS.z1]],
    ceilingHoles: [[BS.xm, BS.landing, BS.x1, BS.z1]],
    openings: [
      { wall: "n", from: 4.4, to: 5.4 }, // back door
      { wall: "w", from: -0.5, to: 0.4 }, // kitchen
      { wall: "w", from: 2, to: 3.2 }, // dining room
      { wall: "e", from: -1.4, to: 0.9 }, // living room, double doors
    ],
  }),
  pantry: room("pantry", [0, 5], [3, 10], {
    openings: [
      { wall: "e", from: 6, to: 7.2 },
      { wall: "n", from: 0.3, to: 1.1 }, // through to the dining room
    ],
  }),
  dining: room("dining", [-2, 0.5], [3, 5], {
    openings: [
      { wall: "e", from: 2, to: 3.2 },
      { wall: "n", from: 0.6, to: 1.6 }, // the glazed door to the kitchen
      { wall: "s", from: 0.3, to: 1.1 },
      { wall: "w", from: 3.6, to: 4.6 }, // French windows to the side garden
    ],
  }),
  kitchen: room("kitchen", [-2, -3], [3, 0.5], {
    openings: [
      { wall: "s", from: 0.6, to: 1.6 },
      { wall: "e", from: -0.5, to: 0.4 },
      { wall: "n", from: -1.6, to: -0.1, bottom: 1, top: 2 },
    ],
  }),
  living: room("living", [5.5, -3], [9.5, 2.5], {
    floor: "#b9a689",
    openings: [
      { wall: "w", from: -1.4, to: 0.9 },
      { wall: "n", from: 7.4, to: 8.4 }, // glazed door to the patio
      { wall: "e", from: -1.8, to: 1.4, bottom: 0.7, top: 2.2 }, // bay
      // (No window in the south wall: the addition is built against it.)
    ],
  }),
  // ---- the addition, on the east wing's front: a lobby strip on the west, the bathroom and a bedroom east of it ----
  eastLobby: room("eastLobby", [ADD.x0, ADD.z0], [ADD.xl, ADD.z1], {
    openings: [
      { wall: "w", from: ADD.stairDoor[0], to: ADD.stairDoor[1] },
      { wall: "e", from: ADD.bathDoor[0], to: ADD.bathDoor[1] },
      { wall: "e", from: ADD.bedDoor[0], to: ADD.bedDoor[1] },
      { wall: "s", from: 5.75, to: 6.35, bottom: 0.9, top: 2.0 },
    ],
  }),
  eastBath: room("eastBath", [ADD.xl, ADD.z0], [ADD.x1, ADD.zm], {
    openings: [
      { wall: "w", from: ADD.bathDoor[0], to: ADD.bathDoor[1] },
      { wall: "e", from: 2.65, to: 3.45, bottom: 1.1, top: 1.9 }, // frosted
    ],
  }),
  eastBedroom: room("eastBedroom", [ADD.xl, ADD.zm], [ADD.x1, ADD.z1], {
    openings: [
      { wall: "w", from: ADD.bedDoor[0], to: ADD.bedDoor[1] },
      { wall: "s", from: 7.3, to: 8.5, bottom: 0.8, top: 2.1 },
    ],
  }),
  // ---- the back stair and the cellarway ----
  backStair: room("backStair", [BS.x0, BS.z0], [BS.x1, BS.z1], {
    y: BASEMENT, height: S + UP - BASEMENT, walls: "ne", sky: true, floor: CELLAR,
    openings: [{ wall: "e", from: BS.z0, to: BS.z1, bottom: -BASEMENT, top: S + UP - BASEMENT }],
  }),
  cellarway: room("cellarway", [BS.x0, BS.z1], [BS.x1, 1.5], {
    y: BASEMENT, height: -BASEMENT, walls: "se", floor: CELLAR,
    openings: [{ wall: "e", from: CS.door[0], to: CS.door[1] }],
  }),
  // A shower room and WC east of the cellarway, under the hall; its door opens out into the cellarway.
  cellarShower: room("cellarShower", [CS.x0, CS.z0], [CS.x1, CS.z1], {
    y: BASEMENT, height: -BASEMENT,
    openings: [{ wall: "w", from: CS.door[0], to: CS.door[1] }],
  }),
  basement: room("basement", [-2, -3], [3, 1.5], {
    y: BASEMENT, height: -BASEMENT, floor: CELLAR,
    openings: [{ wall: "n", from: 0.4, to: 1.4, bottom: 1.35, top: 2.55 }, { wall: "e", from: 0.2, to: 1.1 }],
  }),
  // ---- upstairs ----
  upHall: room("upHall", [3, -3], [5.5, 3.4], {
    y: S, height: UP, walls: "new", floor: "#a8916f",
    floorHoles: [[BS.xm, BS.landing, BS.x1, BS.z1]],
    openings: [
      { wall: "w", from: -2.5, to: -1.6 }, // Wen's sunroom
      { wall: "w", from: 1.6, to: 2.5 }, // the big bedroom
      { wall: "e", from: -1.2, to: -0.3 }, // Tamsin
      { wall: "e", from: 1.2, to: 2.1 }, // the Adeyemis
    ],
  }),
  sunroom: room("sunroom", [-2, -3], [3, 0.5], {
    y: S, height: UP,
    openings: [
      { wall: "n", from: -1.6, to: 2.4, bottom: 0.8, top: 2.2 },
      { wall: "w", from: -2.6, to: 0.1, bottom: 0.8, top: 2.2 },
      { wall: "e", from: -2.5, to: -1.6 },
    ],
  }),
  bigBedroom: room("bigBedroom", [-2, 0.5], [3, 3.6], {
    y: S, height: UP,
    openings: [{ wall: "e", from: 1.6, to: 2.5 }, { wall: "w", from: 1.2, to: 2.8, bottom: 0.8, top: 2.0 }],
  }),
  devRoom: room("devRoom", [0, 3.6], [3, 10], {
    y: S, height: UP,
    openings: [{ wall: "e", from: 4.25, to: 5.05 }, { wall: "s", from: 1.0, to: 2.0, bottom: 0.8, top: 2.0 }],
  }),
  adeyemiRoom: room("adeyemiRoom", [5.5, 0], [9.5, 2.5], {
    y: S, height: UP,
    openings: [{ wall: "w", from: 1.2, to: 2.1 }, { wall: "e", from: 0.5, to: 2.0, bottom: 0.8, top: 2.0 }],
  }),
  tamsinRoom: room("tamsinRoom", [5.5, -3], [9.5, 0], {
    y: S, height: UP,
    openings: [{ wall: "w", from: -1.2, to: -0.3 }, { wall: "n", from: 7.0, to: 8.5, bottom: 0.8, top: 2.0 }],
  }),
  // The addition upstairs: the same plan as below, reached from the gallery landing.
  upLobby: room("upLobby", [ADD.x0, ADD.z0], [ADD.xl, ADD.z1], {
    y: S, height: UP,
    openings: [
      { wall: "w", from: ADD.galleryDoor[0], to: ADD.galleryDoor[1] },
      { wall: "e", from: ADD.bathDoor[0], to: ADD.bathDoor[1] },
      { wall: "e", from: ADD.bedDoor[0], to: ADD.bedDoor[1] },
      { wall: "s", from: 5.75, to: 6.35, bottom: 0.9, top: 2.0 },
    ],
  }),
  upBath: room("upBath", [ADD.xl, ADD.z0], [ADD.x1, ADD.zm], {
    y: S, height: UP,
    openings: [
      { wall: "w", from: ADD.bathDoor[0], to: ADD.bathDoor[1] },
      { wall: "e", from: 2.65, to: 3.25, bottom: 1.1, top: 1.9 }, // frosted
    ],
  }),
  upBedroom: room("upBedroom", [ADD.xl, ADD.zm], [ADD.x1, ADD.z1], {
    y: S, height: UP,
    openings: [
      { wall: "w", from: ADD.bedDoor[0], to: ADD.bedDoor[1] },
      { wall: "s", from: 7.3, to: 8.5, bottom: 0.8, top: 2.0 },
      { wall: "e", from: 5.35, to: 6.05, bottom: 0.8, top: 2.0 },
    ],
  }),
  // ---- outside ----
  pavement: outdoor("pavement", [-4.5, 16], [12.5, 18], "#a7a39b"),
  frontLawn: outdoor("frontLawn", [-4.5, 11.6], [9.5, 16], LAWN),
  lawnWest: outdoor("lawnWest", [-4.5, 10], [3, 11.6], LAWN),
  // The front garden east of the stairwell, in front of the addition.
  lawnEast: outdoor("lawnEast", [5.5, ADD.z1], [9.5, 11.6], LAWN),
  nook: outdoor("nook", [-2, 5], [0, 10], LAWN),
  sideWest: outdoor("sideWest", [-4.5, -4], [-2, 10], LAWN),
  drive: outdoor("drive", [9.5, -12], [12.5, 16], "#7a766e"),
  garden: outdoor("garden", [-4.5, -12], [9.5, -4], LAWN, { floorHoles: [[-3.5, -11.6, -0.5, -9.6]] }),
  patio: outdoor("patio", [3.78, -4], [9.5, -3], PAVING),
  // The basement window well, below the patio, and the trench of steps down into it from the east.
  well: outdoor("well", [0, -4], [1.8, -3], "#8f8a80", { y: WELL, height: -WELL }),
  trench: outdoor("trench", [1.8, -4], [3.78, -3.4], "#8f8a80", { y: WELL, height: -WELL }),
  shed: room("shed", [-3.5, -11.6], [-0.5, -9.6], {
    height: 2.3, floor: "#8a7458",
    openings: [{ wall: "s", from: -3.2, to: -2.4 }, { wall: "s", from: -1.6, to: -0.9, bottom: 1.0, top: 1.7 }],
  }),
} satisfies Record<string, Room>;

/** Every room of the house, inside and out. Every scene uses all of them. */
export const HOUSE: Room[] = Object.values(ROOMS);

/** The loft hatch in the upstairs hall ceiling, over the ladder to the roof: x0, z0, x1, z1. */
export const HATCH: Rect = [4.6, 1.85, 5.2, 3.25];

/** The house with the loft hatch open (see `houseFixtures({ hatch: true })`): the upstairs hall's ceiling has a hole in it. */
export const HOUSE_HATCH: Room[] = HOUSE.map((r) => (r.id === "upHall" ? { ...r, ceilingHoles: [...(r.ceilingHoles ?? []), HATCH] } : r));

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

/**
 * Props that draw part of a figure's body for the cutouts (Prop.body): all of them, and with `hand`, the last is that
 * figure's hand.
 */
export function limb(props: Prop[], hand?: BodyPart): Prop[] {
  return props.map((p, i) => ({ ...p, body: hand && i === props.length - 1 ? hand : true }));
}

/** The links of a chain drawn as one strand where shapes are drawn (Prop.strand): a rope, a cord, a strap, a rail. */
export function strung(props: Prop[], strand: Strand): Prop[] {
  return props.map((p) => ({ ...p, strand }));
}

/** A part of a figure's body, for Prop.body: the figure's id, its own left or right, the part (a hand unless given). */
export const handOf = (figure: string, side: "left" | "right", part: BodyPart["part"] = "hand"): BodyPart => ({ figure, side, part });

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
    q("seat", [-0.21, 0.42, -0.21], [0.21, 0.46, 0.21], WOOD, { shape: "slab" }),
    q("back", [-0.21, 0.46, -0.23], [0.21, 0.95, -0.19], WOOD, { shape: "chair-back" }),
    q("rung", [-0.21, 0.2, 0.17], [0.21, 0.24, 0.21], WOOD, { shape: "cylinder" }),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([su, sw], i) =>
      q(`leg${i}`, [su * 0.17, 0, sw * 0.17], [su * 0.21, 0.42, sw * 0.21], WOOD, { shape: "leg" })),
  ];
}

/** Main stair: 14 steps up the east wall of the stairwell, climbing north from the front door to the gallery landing. */
const STEP = { x0: 4.5, x1: 5.5, bottom: 9.4, rise: 0.2, run: 0.3, n: 14 };
export const tread = (z: number): number =>
  (Math.min(STEP.n - 1, Math.floor((STEP.bottom - z) / STEP.run)) + 1) * STEP.rise;

/** A pile of post on a surface at height y: `blanks` unlabelled items, then `names` laid side by side on top. */
export function post(id: string, x: number, y: number, z: number, names: string[], blanks = 0): Prop[] {
  const item = (i: number, h: number, dz: number, text?: string): Prop =>
    b(`${id}-${i}`, [x - 0.17, h, z - 0.1 + dz], [x + 0.17, h + 0.03, z + 0.1 + dz], i % 2 ? "#e9dcc0" : "#ffffff", text ? { text, shape: "slab" } : { shape: "slab" });
  return [
    ...Array.from({ length: blanks }, (_, i) => item(i, y + i * 0.03, (i % 3) * 0.02)),
    ...names.map((name, j) => item(blanks + j, y + blanks * 0.03, j * 0.21, name)),
  ];
}

/** A thin square plate carrying one sticker, its faces across `axis`: for stickers on a jar, a lid rim, a bag side. */
export function sticker(id: string, at: Vec3, mark: string, axis: "x" | "z", size = 0.08): Prop {
  const h = size / 2;
  const [dx, dz] = axis === "x" ? [0.003, h] : [h, 0.003];
  return b(id, [at[0] - dx, at[1] - h, at[2] - dz], [at[0] + dx, at[1] + h, at[2] + dz], CREAM, { mark });
}

// ---------------------------------------------------------------- fixtures

/** The main stair, its banister, the gallery landing and its rail. */
function mainStair(): Prop[] {
  const out: Prop[] = [];
  for (let i = 0; i < STEP.n; i++) {
    const z1 = STEP.bottom - i * STEP.run;
    const z0 = z1 - STEP.run;
    const top = (i + 1) * STEP.rise;
    out.push(b(`step-${i}`, [STEP.x0, 0, z0], [STEP.x1, top, z1], WOOD, { walk: true }));
    if (i >= 2) out.push(b(`banister-${i}`, [STEP.x0 - 0.05, top, z0], [STEP.x0, top + 0.9, z1], WOOD, { solid: true, shape: "stair-rail" }));
  }
  out.push(
    b("newel", [STEP.x0 - 0.08, 0, 8.72], [STEP.x0, 1.25, 8.8], WOOD, { shape: "newel" }),
    b("landing", [3, S - 0.2, 3.4], [5.5, S, 5.2], WOOD, { walk: true }),
    b("gallery-rail", [3, S, 5.17], [STEP.x0, S + 0.95, 5.23], WOOD, { solid: true, shape: "balustrade" }),
  );
  return out;
}

/** The back stair: a landing at hall level, the flight down to the cellarway, the flight up beside it, and their rails. */
function backStair(): Prop[] {
  const out: Prop[] = [];
  const { x0, xm, x1, z0, landing, z1 } = BS;
  const len = z1 - landing;
  out.push(b("bs-landing", [x0, -0.05, z0], [x1, 0, landing], WOOD, { walk: true }));
  // Down: 12 risers to the cellar floor, southwards.
  const dn = 12;
  const rise = -BASEMENT / dn;
  const runDown = len / dn;
  for (let k = 1; k < dn; k++) {
    const top = -k * rise;
    const za = landing + (k - 1) * runDown;
    out.push(b(`bs-down-${k}`, [x0, BASEMENT, za], [xm, top, za + runDown], WOOD, { walk: true }));
    out.push(b(`bs-down-rail-${k}`, [xm - 0.02, top, za], [xm + 0.02, top + 0.9, za + runDown], WOOD, { solid: true, shape: "steep-rail" }));
  }
  // Up: 14 risers to the upstairs hall, northwards from the south end of the shaft.
  const up = 13;
  const runUp = len / up;
  for (let k = 1; k <= up; k++) {
    const top = k * 0.2;
    const zb = z1 - (k - 1) * runUp;
    out.push(b(`bs-up-${k}`, [xm, top - 0.2, zb - runUp], [x1, top, zb], WOOD, { walk: true }));
    out.push(b(`bs-up-rail-w-${k}`, [xm - 0.02, top, zb - runUp], [xm + 0.02, top + 0.9, zb], WOOD, { solid: true, shape: "steep-rail" }));
    out.push(b(`bs-up-rail-e-${k}`, [x1 - 0.02, top, zb - runUp], [x1 + 0.02, top + 0.9, zb], WOOD, { solid: true, shape: "steep-rail" }));
  }
  // At hall level: round the void under the up flight, and across the foot of the down flight.
  out.push(
    b("bs-rail-landing", [xm, 0, landing - 0.02], [x1, 0.95, landing + 0.02], WOOD, { solid: true, shape: "balustrade" }),
    b("bs-rail-hall", [x1 - 0.02, 0, landing], [x1 + 0.02, 0.95, z1], WOOD, { solid: true, shape: "balustrade" }),
    b("bs-rail-foot", [x0, 0, z1 - 0.02], [xm, 0.95, z1 + 0.02], WOOD, { solid: true, shape: "balustrade" }),
    // Upstairs: round the stairwell.
    b("bs-rail-up-w", [xm - 0.02, S, landing], [xm + 0.02, S + 0.95, z1], WOOD, { solid: true, shape: "balustrade" }),
    b("bs-rail-up-e", [x1 - 0.02, S, landing], [x1 + 0.02, S + 0.95, z1], WOOD, { solid: true, shape: "balustrade" }),
    b("bs-rail-up-s", [xm, S, z1 - 0.02], [x1, S + 0.95, z1 + 0.02], WOOD, { solid: true, shape: "balustrade" }),
  );
  return out;
}

/** Twelve coat hooks and a shoe rack of twelve cubbies in the back hall; the post shelf by the front door. */
function hallStorage(): Prop[] {
  const [z0, z1] = [0.5, 1.95];
  const out: Prop[] = [
    b("hook-rail", [3.04, 1.58, z0], [3.07, 1.72, z1], WOOD, { shape: "round" }),
    b("rack-top", [3.04, 0.43, z0], [3.36, 0.46, z1], WOOD, { shape: "slab" }),
    b("rack-mid", [3.04, 0.21, z0], [3.36, 0.24, z1], WOOD, { shape: "slab" }),
    b("rack-base", [3.04, 0, z0], [3.36, 0.04, z1], WOOD, { shape: "slab" }),
    b("post-shelf", [3.04, 1.05, 9.3], [3.3, 1.08, 9.85], WOOD, { shape: "slab" }),
    b("post-shelf-bracket", [3.04, 0.9, 9.55], [3.2, 1.05, 9.6], STEEL, { shape: "slab" }),
  ];
  for (let i = 0; i < 12; i++) {
    const z = z0 + 0.06 + i * 0.12;
    out.push(b(`hook-${i}`, [3.07, 1.6, z - 0.012], [3.13, 1.66, z + 0.012], STEEL, { shape: "hook" }));
  }
  for (let i = 0; i <= 6; i++) {
    const z = z0 + (i * (z1 - z0)) / 6;
    out.push(b(`rack-div-${i}`, [3.04, 0.04, z - 0.012], [3.36, 0.43, z + 0.012], WOOD, { shape: "slab" }));
  }
  return out;
}

/** The pantry room's door casing; the living room's double doors, open; the back door, open against the east jamb. */
function doors(): Prop[] {
  return [
    b("jamb-n", [3.04, 0, 5.9], [3.1, 2.15, 6.0], "#b49a78"),
    b("jamb-s", [3.04, 0, 7.2], [3.1, 2.15, 7.3], "#b49a78"),
    b("jamb-top", [3.04, 2.1, 5.9], [3.1, 2.2, 7.3], "#b49a78"),
    // Back door: the threshold is two steps above the patio, one above the hall.
    b("back-step-in", [4.4, 0, -3], [5.4, 0.2, -2.65], WOOD, { walk: true }),
    b("back-sill", [4.4, 0, -3.04], [5.4, 0.4, -2.96], WOOD, { walk: true }),
    b("back-door", [5.33, 0.42, -2.95], [5.38, 2.1, -2.05], DOOR, { shape: "door-panel" }),
    b("living-door-a", [5.56, 0, -1.4], [6.7, 2.1, -1.36], DOOR, { shape: "door-panel" }),
    b("living-door-b", [5.56, 0, 0.86], [6.7, 2.1, 0.9], DOOR, { shape: "door-panel" }),
  ];
}

/** Kitchen fixtures. The oven clock faces into the kitchen; it is blank unless the moment gives a time. */
export function kitchenFixtures(clock?: string): Prop[] {
  return [
    b("counter", [-2, 0, -3], [-1.4, 0.9, 0.5], "#cfc6b5", { shape: "counter-e" }),
    b("oven", [-1.3, 0, -0.1], [-0.7, 0.9, 0.5], "#d8d8d8", { shape: "oven-n" }),
    b("oven-back", [-1.3, 0.9, 0.42], [-0.7, 1.22, 0.5], "#e8e8e8", { shape: "slab" }),
    b("oven-clock", [-1.17, 0.96, 0.41], [-0.83, 1.14, 0.415], "#b8d4a8", { shape: "slab", ...(clock ? { text: clock } : {}) }),
    b("sill", [-1.6, 0.95, -3], [-0.1, 1, -2.86], WOOD, { shape: "slab" }),
    b("fridge", [0.62, 0, -3], [1.58, 1.85, -2.3], "#eeeeee", { shape: "fridge-s" }),
  ];
}

/** The back stoop: two steps down from the back door to the patio. */
function stoop(): Prop[] {
  return [
    b("stoop-top", [4.35, 0, -3.35], [5.45, 0.4, -3.0], WOOD, { walk: true, shape: "round" }),
    b("stoop-low", [4.35, 0, -3.7], [5.45, 0.2, -3.35], WOOD, { walk: true, shape: "round" }),
  ];
}

/**
 * Outside the back of the house: a raised herb bed and a planter either side
 * of the window well, its retaining wall, the steps down into it, the paving
 * and the stoop. The bed and planter stand on the well's floor so they also
 * make its walls. The flowerbed under the sunroom.
 */
function backYard(): Prop[] {
  const w = WELL;
  const rise = -w / 9;
  return [
    b("herb-bed", [-2, w, -4], [0, 0.5, -3], "#7a5a3e", { solid: true, shape: "round" }),
    b("herb-soil", [-1.95, 0.5, -3.95], [-0.05, 0.52, -3.05], SOIL),
    b("planter", [1.8, w, -3.4], [3.78, 0.5, -3], "#8a7a68", { solid: true, shape: "round" }),
    b("planter-soil", [1.85, 0.5, -3.35], [3.73, 0.52, -3.05], SOIL),
    // The well's north face, under the lip of the lawn; it never blocks walking.
    b("well-wall", [0, w, -4.06], [3.78, 0, -4.0], CONCRETE, { solid: false }),
    b("well-lip", [0, -0.02, -4.12], [3.78, 0.03, -3.98], "#b8b0a2", { solid: false, shape: "slab" }),
    ...Array.from({ length: 9 }, (_, i) =>
      b(`well-step-${i}`, [1.8 + i * 0.22, w, -4], [2.02 + i * 0.22, w + rise * (i + 1), -3.4], CONCRETE, { walk: true })),
    b("paving", [0, 0, -6.2], [5.5, 0.01, -4], PAVING),
    b("bed", [-1.5, 0, -5.1], [1.8, 0.12, -4.2], SOIL),
    ...stoop(),
  ];
}

/**
 * The basement window from both sides: a clear upper pane, a frosted lower
 * pane with its bottom east corner broken out, and, inside, a high shelf
 * under the window and a low crate below it.
 */
function basementWindow(furnished: boolean): Prop[] {
  const y = (h: number): number => BASEMENT + h;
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
    // Inside: a shelf under the transom and (while the house is lived in) a crate of offcuts under the sill.
    b("window-shelf", [-0.2, mid - 0.08, z + 0.04], [2.0, mid - 0.05, z + 0.45], WOOD, { shape: "slab" }),
    ...[0.0, 1.6].map((x, i) => b(`shelf-bracket-${i}`, [x, mid - 0.3, z + 0.04], [x + 0.04, mid - 0.08, z + 0.3], STEEL, { shape: "slab" })),
    ...(furnished ? [b("offcut-crate", [0.2, y(0), z + 0.04], [1.6, y(0.95), z + 0.55], "#7e6248", { shape: "crate" })] : []),
  ];
}

/** The basement's heavy padded door, shut, seen from the cellarway (and its plain back, from inside). */
export function paddedDoor(): Prop[] {
  const y = (h: number): number => BASEMENT + h;
  return [
    b("padded-door", [2.96, y(0), 0.2], [3.06, y(2.05), 1.1], "#5a3a3a", { shape: "soft" }),
    ...[0.45, 0.85, 1.25, 1.65].map((h, i) => b(`padded-button-${i}`, [3.06, y(h), 0.3], [3.075, y(h + 0.03), 1.0], "#3e2626", { shape: "round" })),
    b("padded-handle", [3.06, y(1.0), 0.95], [3.11, y(1.06), 1.04], STEEL, { shape: "round" }),
  ];
}

/** Sunroom: the sill under its window, where Wen's hands go on the glass in 5. */
function upstairsFixtures(): Prop[] {
  return [b("sunroom-sill", [-1.6, S2(0.75), -2.98], [2.4, S2(0.8), -2.75], WOOD, { shape: "slab" })];
}

// ---- fittings, beds, and the addition ----

const SANITARY = "#f4f2ec";
const CHROME = "#c9ccd1";
const FROST = "#e4ecee";
const MATTRESS = "#ece6d8";
const WARDROBE = "#a88a66";
/** How far a fitting's back stands off a wall's line: half a wall. */
const INSET = 0.035;

/**
 * A fitting with its back to a room's wall (on line `at`: x for an e or w wall, z for n or s), centred `along` it, its
 * front to the room. `size` is real metres across, tall and deep (front to back), from floor height `y`. The shape's
 * front is its local +z: turned to face the room.
 */
function against(id: string, wall: "n" | "e" | "s" | "w", at: number, along: number, y: number, size: Vec3, color: string, shape: string, more: Partial<Prop> = {}): Prop {
  const [w, h, d] = [size[0] * REAL, size[1], size[2] * REAL];
  const off = INSET + d / 2;
  const [x, z, turn] =
    wall === "n" ? [along, at + off, 0] : wall === "s" ? [along, at - off, 180] : wall === "e" ? [at - off, along, 90] : [at + off, along, 270];
  return { id, position: [x, y + h / 2, z], size: [w, h, d], color, ...(turn ? { turn } : {}), shape, ...more };
}

/** A bed with its head to a wall: single (0.9 by 1.95 m) or double (1.4 m). */
const bed = (id: string, wall: "n" | "e" | "s" | "w", at: number, along: number, y: number, double = false): Prop =>
  against(id, wall, at, along, y, [double ? 1.4 : 0.9, 0.95, 1.95], WOOD, "bed", { shapeColors: [MATTRESS, "#f7f3ea"] });

/** A wardrobe with its back to a wall: 1.0 m wide, 0.6 deep. */
const wardrobe = (id: string, wall: "n" | "e" | "s" | "w", at: number, along: number, y: number): Prop =>
  against(id, wall, at, along, y, [1.0, 2.0, 0.6], WARDROBE, "wardrobe");

/** A basin on its pedestal with the mirror cabinet over it, on a wall. */
const basin = (id: string, wall: "n" | "e" | "s" | "w", at: number, along: number, y: number): Prop[] => [
  against(`${id}-basin`, wall, at, along, y, [0.55, 0.88, 0.45], SANITARY, "basin", { shapeColors: ["#e3e9ea", CHROME] }),
  against(`${id}-cabinet`, wall, at, along, y + 1.3, [0.5, 0.6, 0.13], SANITARY, "mirror-cabinet", { shapeColors: ["#b9c7cc"] }),
];

const toilet = (id: string, wall: "n" | "e" | "s" | "w", at: number, along: number, y: number): Prop =>
  against(id, wall, at, along, y, [0.38, 0.8, 0.68], SANITARY, "toilet", { shapeColors: ["#c4d4d8", CHROME] });

const towelRail = (id: string, wall: "n" | "e" | "s" | "w", at: number, along: number, y: number): Prop =>
  against(id, wall, at, along, y + 0.3, [0.5, 1.0, 0.1], CHROME, "towel-rail", { solid: false });

const radiator = (id: string, wall: "n" | "e" | "s" | "w", at: number, along: number, y: number): Prop =>
  against(id, wall, at, along, y + 0.12, [0.6, 0.6, 0.1], SANITARY, "radiator", { solid: false, shapeColors: [CHROME] });

/** A shower cubicle, 0.9 m square, in a corner: its back to `wall`, its other wall on its left (local -x). */
const cubicle = (id: string, wall: "n" | "e" | "s" | "w", at: number, along: number, y: number): Prop =>
  against(id, wall, at, along, y, [0.9, 2.0, 0.9], GLASS, "shower-cubicle", { shapeColors: [SANITARY, CHROME] });

/** A frosted pane in a window opening that looks along x (an e or w wall at `x`): z from z0 to z1, heights from the floor y. */
const frostX = (id: string, x: number, z0: number, z1: number, y0: number, y1: number): Prop =>
  b(id, [x - 0.02, y0, z0], [x - 0.012, y1, z1], FROST, { solid: false });

/** A plain door, shut in its doorway in a wall along z at `x`. */
const shutDoor = (id: string, x: number, z0: number, z1: number, y: number): Prop =>
  b(id, [x - 0.02, y, z0], [x + 0.02, y + 2.06, z1], DOOR, { shape: "door-panel" });

/** The bathroom on each floor of the addition, and the shower room off the cellarway. */
function bathrooms(): Prop[] {
  const { xl, x1, z0, zm } = ADD;
  const out: Prop[] = [];
  // Ground floor: the bath along the south wall at the east end, the shower over it; the WC on the east wall under
  // the frosted window; the basin on the north wall; a towel rail beside the door, a radiator by the bath.
  const bathX = x1 - INSET - 0.68;
  out.push(
    against("eastBath-bath", "s", zm, bathX, 0, [1.7, 0.62, 0.7], SANITARY, "bath", { shapeColors: ["#e3e9ea", CHROME] }),
    against("eastBath-shower", "e", x1, zm - INSET - 0.3, 0.95, [0.15, 1.2, 0.12], CHROME, "shower-riser"),
    // The screen on the bath's rim at its shower end, along its open side.
    b("eastBath-screen", [x1 - INSET - 0.6, 0.56, zm - INSET - 0.56 - 0.012], [x1 - INSET, 2.0, zm - INSET - 0.56 + 0.012], GLASS, { solid: false, shape: "bath-screen", shapeColors: [CHROME] }),
    toilet("eastBath-wc", "e", x1, 2.95, 0),
    ...basin("eastBath", "n", z0, 7.92, 0),
    towelRail("eastBath-rail", "w", xl, 2.85, 0),
    radiator("eastBath-radiator", "s", zm, 7.8, 0),
    frostX("eastBath-frost", x1, 2.65, 3.45, 1.1, 1.9),
  );
  // Upstairs: a shower cubicle in the south-east corner, the WC under the frosted window, the basin on the north wall.
  out.push(
    cubicle("upBath-shower", "s", zm, x1 - INSET - 0.36, S),
    toilet("upBath-wc", "e", x1, 2.9, S),
    ...basin("upBath", "n", z0, 7.92, S),
    towelRail("upBath-rail", "w", xl, 2.85, S),
    radiator("upBath-radiator", "s", zm, 7.8, S),
    frostX("upBath-frost", x1, 2.65, 3.25, S + 1.1, S + 1.9),
  );
  // The cellar shower room: the cubicle in the north-east corner, the WC on the east wall, the basin on the south.
  out.push(
    cubicle("cellarShower-shower", "e", CS.x1, CS.z0 + INSET + 0.36, BASEMENT),
    toilet("cellarShower-wc", "e", CS.x1, 0.75, BASEMENT),
    ...basin("cellarShower", "s", CS.z1, 5.1, BASEMENT),
    towelRail("cellarShower-rail", "w", CS.x0, -0.2, BASEMENT),
  );
  return out;
}

/** The addition's bedroom radiators: built in, so in the empty house too. */
function bedroomRadiators(): Prop[] {
  const { z1 } = ADD;
  return [radiator("eastBedroom-radiator", "s", z1, 7.4, 0), radiator("upBedroom-radiator", "s", z1, 7.4, S)];
}

/**
 * Beds and wardrobes, while the house is lived in (not the present day, which is emptied for the inspection). Couples
 * share a double; everyone else has a single. The big bedroom's bed is left to the moments (its frame stands in 8,
 * after the mattress is dragged out; the present day has only the clean patch). The basement's is left to them too
 * (6, 9 and 14 happen there).
 */
function bedrooms(): Prop[] {
  const { xl, x1 } = ADD;
  return [
    // The addition: two singles downstairs (two who share a room), one single upstairs with floor for a second.
    bed("eastBedroom-bed-a", "e", x1, 4.55, 0),
    bed("eastBedroom-bed-b", "e", x1, 5.75, 0),
    wardrobe("eastBedroom-wardrobe", "w", xl, 5.75, 0),
    bed("upBedroom-bed", "e", x1, 4.55, S),
    wardrobe("upBedroom-wardrobe", "w", xl, 5.75, S),
    // The rooms of the house as it was.
    bed("pantry-bed", "s", ROOMS.pantry.max[1], 0.43, 0),
    // (Ids by place, not by whose room it is.)
    bed("frontUp-bed", "n", ROOMS.devRoom.min[1], 0.43, S),
    bed("eastNorthUp-bed", "e", ROOMS.tamsinRoom.max[0], -0.44, S),
    bed("eastSouthUp-bed", "n", ROOMS.adeyemiRoom.min[1], 7.6, S, true),
    bed("sunroom-bed", "s", ROOMS.sunroom.max[1], -1.6, S),
  ];
}

/** The addition's doors from the house (and the cellar shower room's), shut: in the moments it is somebody's room. */
function additionDoors(): Prop[] {
  return [
    shutDoor("addition-door-hall", ADD.x0, ADD.stairDoor[0], ADD.stairDoor[1], 0),
    shutDoor("addition-door-gallery", ADD.x0, ADD.galleryDoor[0], ADD.galleryDoor[1], S),
    shutDoor("cellar-shower-door", CS.x0, CS.door[0], CS.door[1], BASEMENT),
  ];
}

// ---- the roof ----
//
// Three pitched roofs over the upper storey, all with their eaves at the top
// of the upstairs walls: the main roof over the back of the house (sunroom,
// big bedroom, upstairs hall), its ridge running north to south so its gable
// end faces the garden; a lower roof over Dev's room and the stairwell at the
// front, the same way; and the east wing's roof over the two east bedrooms,
// its ridge running east to west into the main roof, with the chimney on it.
// Each is built of stepped courses (props turn only about the vertical), so
// figures can stand on it and, with the loft hatch open, so can the player.

/** The roof's underside: a hair above the upstairs ceilings, so the two never fight for the same plane. */
const EAVES = S + UP + 0.02;
const COURSE = 0.1;
const ROOF = "#5e4d45";

interface Pitch { id: string; x0: number; z0: number; x1: number; z1: number; ridge: "x" | "z"; courses: number }

const PITCHES: Pitch[] = [
  { id: "roof-main", x0: -2.1, z0: -3.15, x1: 5.6, z1: 3.65, ridge: "z", courses: 16 },
  { id: "roof-front", x0: -0.1, z0: 3.6, x1: 5.6, z1: 10.15, ridge: "z", courses: 12 },
  { id: "roof-east", x0: 2.7, z0: -3.15, x1: 9.6, z1: 2.65, ridge: "x", courses: 12 },
  // The addition's roof: a lower ridge running south from the east wing's south slope (it starts where its ridge meets
  // that slope, so it is never above the east wing's roof north of there) to a gable over the front garden; west, it
  // meets the front roof's eave.
  { id: "roof-addition", x0: 5.6, z0: 0.45, x1: 9.6, z1: ADD.z1 + 0.1, ridge: "z", courses: 9 },
];

/** Course `k` of a roof in plan: the slope steps in across the ridge. */
function course(p: Pitch, k: number): Rect {
  const run = ((p.ridge === "z" ? p.x1 - p.x0 : p.z1 - p.z0) / 2) / p.courses;
  return p.ridge === "z" ? [p.x0 + k * run, p.z0, p.x1 - k * run, p.z1] : [p.x0, p.z0 + k * run, p.x1, p.z1 - k * run];
}

/** The main roof's ridge line: x, and its height; its north gable end is at z ROOF_NORTH. */
export const RIDGE = { x: 1.75, y: EAVES + 16 * COURSE };
export const ROOF_NORTH = -3.15;
/** The east wing roof's ridge: z, and its height. The chimney stands on it at CHIMNEY. */
export const EAST_RIDGE = { z: -0.25, y: EAVES + 12 * COURSE };
export const CHIMNEY: Vec3 = [8.4, EAVES, -0.25];

/** Height of the roof's surface at (x, z), or null if there is no roof there. */
export function roofAt(x: number, z: number): number | null {
  let best: number | null = null;
  for (const p of PITCHES) {
    for (let k = 0; k < p.courses; k++) {
      const [x0, z0, x1, z1] = course(p, k);
      if (x >= x0 && x <= x1 && z >= z0 && z <= z1) best = Math.max(best ?? 0, EAVES + (k + 1) * COURSE);
    }
  }
  return best;
}

/** The roofs, course by course, with a hole through them over the loft hatch if it is open; and the chimney. */
function roofs(hatch: boolean): Prop[] {
  const out: Prop[] = [];
  for (const p of PITCHES) {
    for (let k = 0; k < p.courses; k++) {
      const y0 = EAVES + k * COURSE;
      rectsMinus(course(p, k), hatch ? [HATCH] : []).forEach(([x0, z0, x1, z1], i) =>
        out.push(b(`${p.id}-${k}-${i}`, [x0, y0, z0], [x1, y0 + COURSE, z1], ROOF, { walk: true })));
    }
  }
  const [cx, , cz] = CHIMNEY;
  out.push(
    b("chimney", [cx - 0.25, EAVES, cz - 0.25], [cx + 0.25, EAST_RIDGE.y + 0.75, cz + 0.25], BRICK, { solid: true, shape: "pier" }),
    b("chimney-cap", [cx - 0.3, EAST_RIDGE.y + 0.75, cz - 0.3], [cx + 0.3, EAST_RIDGE.y + 0.83, cz + 0.3], CONCRETE, { shape: "slab" }),
    ...[-0.1, 0.1].map((dx, i) => b(`chimney-pot-${i}`, [cx + dx - 0.06, EAST_RIDGE.y + 0.83, cz - 0.06], [cx + dx + 0.06, EAST_RIDGE.y + 1.03, cz + 0.06], "#a8583a", { shape: "chimney-pot" })),
  );
  return out;
}

/**
 * A steep loft ladder in the upstairs hall, climbing south from the floor to
 * the roof through the open hatch: fifteen treads, each a stair's rise.
 */
function loftLadder(): Prop[] {
  const [hx0, , hx1, hz1] = HATCH;
  const n = 15;
  const top = roofAt((hx0 + hx1) / 2, hz1 + 0.01) ?? EAVES;
  const rise = (top - S) / n;
  const run = 0.1;
  const z0 = hz1 - n * run;
  const [x0, x1] = [hx0 + 0.1, hx1 - 0.1];
  const out: Prop[] = [];
  for (let k = 0; k < n; k++) {
    const y = S + (k + 1) * rise;
    out.push(b(`loft-tread-${k}`, [x0, y - 0.04, z0 + k * run], [x1, y, z0 + (k + 1) * run], WOOD, { walk: true, shape: "slab" }));
  }
  for (const [i, x] of [x0 - 0.04, x1].entries()) {
    const stile = chain(`loft-stile-${i}`, [x + 0.02, S + 0.3, z0 + 0.1], [x + 0.02, top + 0.6, hz1 - 0.05], 18, 0.04, [WOOD]);
    out.push(...strung(stile, { profile: "flat", upright: true, width: 0.09, thick: 0.03 }).map((p) => ({ ...p, solid: false })));
  }
  // The hatch lid, swung up and resting open on the roof.
  out.push(b("hatch-lid", [hx0, top, HATCH[1] - 0.06], [hx1, top + 0.9, HATCH[1] - 0.02], WOOD, { solid: false, shape: "slab" }));
  return out;
}

const panel = (id: string, a: Vec3, c: Vec3, color = FENCE): Prop => b(id, a, c, color, { solid: true });

/** The garden in moments: pergola standing, shed door open, the side fence whole, the gatepost whole. */
export function groundsThen(): Prop[] {
  return [
    ...pergola(false),
    // The shed door, open against the shed front.
    b("shed-door", [-3.24, 0, -9.6], [-3.2, 2.0, -8.8], "#6f5a3e", { shape: "shed-door" }),
    panel("side-fence-mid", [9.45, 0, -9], [9.55, 1.8, -7]),
    b("gatepost", [9.35, 0, 15.85], [9.65, 1.2, 16.15], BRICK, { solid: true, shape: "pier" }),
    b("gatepost-cap", [9.3, 1.2, 15.8], [9.7, 1.3, 16.2], CONCRETE, { shape: "pier-cap" }),
  ];
}

/** The pergola in the middle of the garden; burnt, in the present day. */
export function pergola(burnt: boolean, damage?: string): Prop[] {
  const c = burnt ? "#2e2620" : "#a07a52";
  const more: Partial<Prop> = damage ? { damage } : {};
  const out: Prop[] = [];
  for (const [x, z] of [[2.6, -8.4], [5.4, -8.4], [2.6, -6.6], [5.4, -6.6]]) {
    out.push(b(`pergola-post-${x}-${z}`, [x - 0.06, 0, z - 0.06], [x + 0.06, 2.4, z + 0.06], c, { solid: true, shape: burnt ? "timber-charred" : "timber", ...more }));
  }
  out.push(
    b("pergola-beam-n", [2.4, 2.4, -8.46], [5.6, 2.55, -8.34], c, { shape: burnt ? "rafter-burnt" : "rafter", ...more }),
    b("pergola-beam-s", [2.4, 2.4, -6.66], [5.6, 2.55, -6.54], c, { shape: burnt ? "rafter-burnt" : "rafter", ...more }),
  );
  for (let i = 0; i < 7; i++) {
    const x = 2.7 + i * 0.45;
    if (burnt && i === 3) continue;
    out.push(b(`pergola-slat-${i}`, [x - 0.03, 2.55, -8.6], [x + 0.03, 2.65, -6.4], burnt && i % 2 ? "#1e1814" : c, { shape: burnt ? "rafter-burnt" : "rafter", ...more }));
  }
  return out;
}

/** Boundaries, paths and the street: the same in every scene. */
function grounds(): Prop[] {
  return [
    // Garden walls; the neighbours' fence along the far side of the drive.
    panel("wall-n", [-4.6, 0, -12.1], [12.6, 1.8, -12], BRICK),
    panel("wall-w", [-4.6, 0, -12], [-4.5, 1.8, 16], BRICK),
    panel("fence-e", [12.5, 0, -12], [12.6, 1.8, 15.85]),
    // The side fence between the garden and the drive, and the side gate across the end of the patio.
    panel("side-fence-n", [9.45, 0, -12], [9.55, 1.8, -9]),
    panel("side-fence-s", [9.45, 0, -7], [9.55, 1.8, -4]),
    panel("side-gate", [9.45, 0, -4], [9.55, 1.6, -3], "#8c7354"),
    // Front: a low wall with a gap for the path, and the far gatepost of the drive.
    panel("front-wall-w", [-4.5, 0, 15.95], [3.3, 0.6, 16.05], BRICK),
    panel("front-wall-e", [4.9, 0, 15.95], [9.35, 0.6, 16.05], BRICK),
    b("gatepost-far", [12.35, 0, 15.85], [12.65, 1.2, 16.15], BRICK, { solid: true, shape: "pier" }),
    b("gatepost-far-cap", [12.3, 1.2, 15.8], [12.7, 1.3, 16.2], CONCRETE, { shape: "pier-cap" }),
    b("path", [3.5, 0, 11.6], [4.7, 0.012, 15.95], PAVING),
    b("kerb", [-12, -0.2, 18], [24, 0.1, 18.15], CONCRETE, { solid: false }),
    b("road", [-12, -0.25, 18.15], [24, -0.15, 30], "#4a4846", { solid: false }),
    b("road-line", [-12, -0.15, 23.9], [24, -0.14, 24.05], "#d8d4c8", { solid: false }),
    // Shed: its window faces the house.
    b("shed-roof", [-3.7, 2.3, -11.8], [-0.3, 2.42, -9.4], "#4a4038", { solid: false, shape: "slab" }),
    b("shed-sill", [-1.6, 0.97, -9.6], [-0.9, 1.0, -9.52], WOOD, { shape: "slab" }),
    // Porch roof.
    b("porch-roof", [2.9, 2.7, 9.95], [5.6, 2.82, 11.7], "#6a5a4a", { solid: false, shape: "slab" }),
  ];
}

export interface FixtureOptions {
  /** Oven clock lettering, when the moment's Facts give a time. */
  clock?: string;
  /** The padded basement door, shut (default), or left to the moment. */
  basementDoor?: "shut" | "none";
  /** The present day: the garden items are left to the damage props. */
  now?: boolean;
  /** Leave out the garden as it was (pergola, shed door, side fence, gatepost) so the moment can set it itself. */
  garden?: boolean;
  /** The loft hatch open, the ladder up to it, and a hole through the roof: use with HOUSE_HATCH. */
  hatch?: boolean;
  /**
   * The doors from the house into the addition (from the stairwell and the gallery) and into the cellar shower room:
   * shut (default: in the moments those rooms are private and add nothing), or open doorways (the empty house).
   */
  addition?: "shut" | "open";
  /**
   * The house as lived in, with its beds, wardrobes and the basement's crate (default), or emptied of them for the
   * inspection (the present day): only what is built in stays (stairs, kitchen units, baths, radiators, shelves).
   */
  furnished?: boolean;
}

/** Everything built into the house: the same in every moment and in the present day. */
export function houseFixtures(o: FixtureOptions = {}): Prop[] {
  return [
    ...mainStair(),
    ...backStair(),
    ...hallStorage(),
    ...doors(),
    ...kitchenFixtures(o.clock),
    ...backYard(),
    ...basementWindow(o.furnished !== false),
    ...(o.basementDoor === "none" ? [] : paddedDoor()),
    ...upstairsFixtures(),
    ...bathrooms(),
    ...bedroomRadiators(),
    ...(o.furnished === false ? [] : bedrooms()),
    ...(o.addition === "open" ? [] : additionDoors()),
    ...grounds(),
    ...roofs(!!o.hatch),
    ...(o.hatch ? loftLadder() : []),
    ...(o.now || o.garden === false ? [] : groundsThen()),
  ];
}
