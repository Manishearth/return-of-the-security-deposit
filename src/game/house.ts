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
// The stairs and the hall's joinery: pale treads, slate rails (handoff/out/10/c/furniture.json).
const TREAD = "#C4C8C3";
const RAIL = "#4C566A";
const RACK = "#626E88";
/** Woodwork by room, as the walls are painted (src/viewer/card.ts DECOR): window sills take it. */
const SILL = { kitchen: "#777c68", sunroom: "#7c9383" } as const;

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
  stairDoor: [4.42, 5.12], galleryDoor: [3.56, 4.26], bathDoor: [3.22, 3.92], bedDoor: [4.38, 5.08],
} as const;
/** The cellar shower room, east of the cellarway under the hall; its door from the cellarway. */
const CS = { x0: BS.x1, x1: 5.5, z0: BS.z1, z1: 1.5, door: [0.65, 1.35] } as const;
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
      { wall: "s", from: 3.4, to: 4.24 }, // front door
      { wall: "w", from: 6, to: 7.2 }, // pantry room
      { wall: "w", from: 4.3, to: 5.0, bottom: S, top: S + 2.1 }, // Dev, off the gallery landing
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
      { wall: "w", from: -0.5, to: 0.22 }, // kitchen
      { wall: "w", from: 2.35, to: 3.15 }, // dining room
      { wall: "e", from: -1.36, to: -0.04 }, // living room, double doors
    ],
  }),
  pantry: room("pantry", [0, 5], [3, 10], {
    openings: [
      { wall: "e", from: 6, to: 7.2 },
      { wall: "n", from: 0.36, to: 1.06 }, // through to the dining room
    ],
  }),
  dining: room("dining", [-2, 0.5], [3, 5], {
    openings: [
      { wall: "e", from: 2.35, to: 3.15 },
      { wall: "n", from: 0.6, to: 1.6 }, // the glazed door to the kitchen
      { wall: "s", from: 0.36, to: 1.06 },
      { wall: "w", from: 3.6, to: 4.6 }, // French windows to the side garden
    ],
  }),
  kitchen: room("kitchen", [-2, -3], [3, 0.5], {
    openings: [
      { wall: "s", from: 0.6, to: 1.6 },
      { wall: "e", from: -0.5, to: 0.22 },
      { wall: "n", from: -1.6, to: -0.1, bottom: 1, top: 2 },
    ],
  }),
  living: room("living", [5.5, -3], [9.5, 2.5], {
    floor: "#b9a689",
    openings: [
      { wall: "w", from: -1.36, to: -0.04 },
      { wall: "n", from: 7.54, to: 8.26 }, // glazed door to the patio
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
      { wall: "w", from: -2.4, to: -1.7 }, // Mei's sunroom
      { wall: "w", from: 1.68, to: 2.38 }, // the big bedroom
      { wall: "e", from: -1.1, to: -0.4 }, // Tamsin
      { wall: "e", from: 1.3, to: 2.0 }, // the Adeyemis
    ],
  }),
  sunroom: room("sunroom", [-2, -3], [3, 0.5], {
    y: S, height: UP,
    openings: [
      { wall: "n", from: -1.6, to: 2.4, bottom: 0.8, top: 2.2 },
      { wall: "w", from: -2.6, to: 0.1, bottom: 0.8, top: 2.2 },
      { wall: "e", from: -2.4, to: -1.7 },
    ],
  }),
  bigBedroom: room("bigBedroom", [-2, 0.5], [3, 3.6], {
    y: S, height: UP,
    openings: [{ wall: "e", from: 1.68, to: 2.38 }, { wall: "w", from: 1.2, to: 2.8, bottom: 0.8, top: 2.0 }],
  }),
  devRoom: room("devRoom", [0, 3.6], [3, 10], {
    y: S, height: UP,
    openings: [{ wall: "e", from: 4.3, to: 5.0 }, { wall: "s", from: 1.0, to: 2.0, bottom: 0.8, top: 2.0 }],
  }),
  adeyemiRoom: room("adeyemiRoom", [5.5, 0], [9.5, 2.5], {
    y: S, height: UP,
    openings: [{ wall: "w", from: 1.3, to: 2.0 }, { wall: "e", from: 0.5, to: 2.0, bottom: 0.8, top: 2.0 }],
  }),
  tamsinRoom: room("tamsinRoom", [5.5, -3], [9.5, 0], {
    y: S, height: UP,
    openings: [{ wall: "w", from: -1.1, to: -0.4 }, { wall: "n", from: 7.0, to: 8.5, bottom: 0.8, top: 2.0 }],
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

/**
 * Theo's die knitted into the cast-on end of Remi's olive scarf in a pale wool (MarkAt.knit): a patch of the scarf, its
 * box `size` at `p`, the motif `across` metres wide on its face (the thin side's two faces unless `face`). Shared by
 * every scene where the scarf has an end to show as props (the figure's own scarf from the needles draws the same motif
 * in src/viewer/mannequin.ts).
 */
export function knittedDie(id: string, p: Vec3, size: Vec3, across: number, more: Partial<Prop> & { face?: "+x" | "-x" | "+y" | "-y" | "+z" | "-z"; at?: [number, number] } = {}): Prop {
  const { face, at = [0, 0], ...rest } = more;
  return { id, position: p, size, color: "#585A20", mark: "die", markAt: { knit: true, size: across, at, ...(face ? { face } : {}) }, solid: false, ...rest };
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

/** The dining chairs, none matching (handoff/out/10/c/furniture.json, dining). */
export const CHAIRS = ["#69747A", "#857887", "#928976", "#768579", "#A28B7D", "#7F8498", "#A6A58B", "#8D747C", "#969F99", "#B4A494", "#77716E", "#AEA4B7"];

/** A chair whose sitter faces local forward, painted `color`. */
export function chair(id: string, cx: number, cz: number, k: number, color = WOOD): Prop[] {
  const q = (part: string, a: Vec3, c: Vec3, more: Partial<Prop> = {}): Prop =>
    quarter(`${id}-${part}`, cx, cz, k, a, c, color, more);
  return [
    q("seat", [-0.21, 0.42, -0.21], [0.21, 0.46, 0.21], { shape: "slab" }),
    q("back", [-0.21, 0.46, -0.23], [0.21, 0.95, -0.19], { shape: "chair-back" }),
    q("rung", [-0.21, 0.2, 0.17], [0.21, 0.24, 0.21], { shape: "cylinder" }),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([su, sw], i) =>
      q(`leg${i}`, [su * 0.17, 0, sw * 0.17], [su * 0.21, 0.42, sw * 0.21], { shape: "leg" })),
  ];
}

/** Main stair: 14 steps up the east wall of the stairwell, climbing north from the front door to the gallery landing. */
const STEP = { x0: 4.5, x1: 5.5, bottom: 9.4, rise: 0.2, run: 0.3, n: 14 };
export const tread = (z: number): number =>
  (Math.min(STEP.n - 1, Math.floor((STEP.bottom - z) / STEP.run)) + 1) * STEP.rise;

/**
 * A piece of post on a pile (post()), lettered: what it is, what is typed on it, where it lies.
 * - "letter": an envelope 22 x 11 cm, stamped, the address typed on it.
 * - "old": the same, yellowed with age.
 * - "large": a large letter 32 x 23 cm, franked, the sender's printed name and the address on it.
 * - "flyer": a mailshot 22 x 11 cm in a bright envelope, franked: junk addressed to nobody in particular.
 * - "padded": a padded envelope 27 x 19 cm, franked, a pale address label on it.
 * - "parcel": a small cardboard parcel, taped and franked, a pale address label on it.
 */
export interface Piece {
  /** The lettered part: the envelope itself, or the label on a padded envelope or a parcel. */
  id: string;
  kind: "letter" | "old" | "large" | "flyer" | "padded" | "parcel";
  /** As typed: the name, then a line of "~" for the rest of the address. */
  text: string;
  /** The sender, printed small in the top left corner of an envelope (`${id}-from`): who it is from, never what about. */
  from?: string;
  /** A printed picture beside the address, on the label or the envelope (never a house sticker). */
  mark?: string;
  /** A parcel's or a padded envelope's printed logo: on the carrier, to the right of the label (`${pile id}-logo-<i>`). */
  logo?: string;
  /** Its centre, metres from the pile's on plan. */
  at?: [x: number, z: number];
  /** Degrees clockwise. The typing reads upright to someone standing on the side away from where 0 points (north). */
  turn?: number;
  /** A parcel's box, or a padded envelope's: width, height, depth. */
  size?: Vec3;
  /** The address label on a parcel or a padded envelope: width and depth. */
  label?: [w: number, d: number];
  color?: string;
  /**
   * A line struck through part of the typing, in the piece's own frame as it reads: its middle `u` right and `v` down
   * from the piece's centre, `w` long.
   */
  strike?: { u: number; v: number; w: number };
  /**
   * Readdressed by hand: `text` is struck through and this typed on a label beside it (the painted redirected
   * envelope, letter-redirected).
   */
  redirect?: string;
}

const LABEL = "#f8f5ec";

/**
 * The painted paper (public/paper) for a flat piece: plain and yellowed envelopes, the readdressed one, and mailshots
 * (painted as leaflets, A5, one of three by its id); none for a large letter, whose printed sender is lettered in code.
 * Its depth follows the painting's proportions (`aspect`, depth over width).
 */
function postPaper(q: Piece): { paper: string; aspect: number; size?: Vec3 } | null {
  if (q.redirect !== undefined) return {paper:"post18-redirected",aspect:.5};
  if(q.kind==="letter")return q.from ? {paper:"post18-dl-window",aspect:.5} : q.size && q.size[2]/q.size[0]>.6 ? {paper:"post18-c5-official",aspect:724/1024} : {paper:"post18-dl-handwritten",aspect:.5};
  if(q.kind==="old")return {paper:"post18-large-manila",aspect:724/1024};
  if(q.kind==="large")return {paper:q.from?"post18-large-business":"post18-large-manila",aspect:724/1024};
  if(q.kind==="padded")return {paper:"post18-padded",aspect:709/1024};
  if(q.kind==="flyer"){
    const n=1+([...q.id].reduce((h,c)=>h*31+c.charCodeAt(0),7)>>>0)%3;
    return {paper:`junk-${n}`,aspect:724/512,size:[.148,.003,.21]};
  }
  return null;
}
const POST_COLOR: Record<Piece["kind"], string> = {
  letter: "#f4f1ea", old: "#e4d6a6", large: "#f4f1ea", flyer: "#f1d66a", padded: "#d8b878", parcel: "#c39a66",
};
const POST_SIZE: Record<Piece["kind"], Vec3> = {
  letter: [0.22, 0.004, 0.11], old: [0.22, 0.004, 0.11], large: [0.32, 0.005, 0.23], flyer: [0.22, 0.003, 0.11],
  padded: [0.27, 0.022, 0.19], parcel: [0.3, 0.12, 0.22],
};

/**
 * Post lying on a surface at height y, centred on (x, z): an untidy pile of plain envelopes (one shape, `pile`: its
 * width, height and depth; `turn` it askew), then `pieces` on and round it in order, each on whatever is under it.
 * Ids: `${id}-pile`, a carrier under a label `${id}-bag-<i>` or `${id}-box-<i>`, a struck line `${id}-strike-<i>`, a
 * rolled magazine (`rolls`: centre from the pile's and turn) `${id}-roll-<i>`; every lettered piece has its own id.
 */
export function post(
  id: string, x: number, y: number, z: number,
  o: { pile?: Vec3; turn?: number; pieces?: Piece[]; rolls?: [x: number, z: number, turn: number][] } = {},
): Prop[] {
  const [pw, ph, pd] = o.pile ?? [0.4, 0.025, 0.32];
  const out: Prop[] = [];
  /** Footprints laid so far (axis-aligned, round their turn) and their tops. */
  const laid: { x0: number; x1: number; z0: number; z1: number; top: number }[] = [];
  const lay = (p: Prop): void => {
    const t = ((p.turn ?? 0) * Math.PI) / 180;
    const [c, s] = [Math.abs(Math.cos(t)), Math.abs(Math.sin(t))];
    const hx = (c * p.size[0] + s * p.size[2]) / 2;
    const hz = (s * p.size[0] + c * p.size[2]) / 2;
    laid.push({ x0: p.position[0] - hx, x1: p.position[0] + hx, z0: p.position[2] - hz, z1: p.position[2] + hz, top: p.position[1] + p.size[1] / 2 });
    out.push(p);
  };
  /** The height something lands at, centred on (cx, cz), `w` by `d` turned `turn`: the top of whatever its middle half is over. */
  const under = (cx: number, cz: number, w: number, d: number, turn: number): number => {
    const t = (turn * Math.PI) / 180;
    const [c, s] = [Math.abs(Math.cos(t)), Math.abs(Math.sin(t))];
    const hx = (c * w + s * d) / 4;
    const hz = (s * w + c * d) / 4;
    return laid.filter((l) => l.x0 < cx + hx && l.x1 > cx - hx && l.z0 < cz + hz && l.z1 > cz - hz).reduce((h, l) => Math.max(h, l.top), y);
  };
  if (ph > 0) lay({ id: `${id}-pile`, position: [x, y + ph / 2, z], size: [pw, ph, pd], color: "#f4f1ea", turn: o.turn, shape: "post-pile" });
  (o.pieces ?? []).forEach((q, i) => {
    const [dx, dz] = q.at ?? [0, 0];
    const [cx, cz] = [x + dx, z + dz];
    const turn = q.turn ?? 0;
    const painted = postPaper(q);
    const given = (painted?.size && !q.size ? painted.size : null) ?? q.size ?? POST_SIZE[q.kind];
    // A painted piece in its painting's proportions (its width as given).
    const size: Vec3 = painted ? [given[0], given[1], given[0] * painted.aspect] : given;
    const color = q.color ?? POST_COLOR[q.kind];
    const base = under(cx, cz, size[0], size[2], turn);
    let top = base + size[1];
    /** A point on the piece, `u` right and `v` down from its middle as it reads, at height h. */
    const on = (u: number, v: number, h: number): Vec3 => {
      const t = (turn * Math.PI) / 180;
      return [cx + u * Math.cos(t) - v * Math.sin(t), h, cz + u * Math.sin(t) + v * Math.cos(t)];
    };
    const print: Record<string,string> = q.kind==="flyer" ? {recipient:q.text} : {address:q.text};
    if(q.from)print.sender=q.from;
    if(q.redirect!==undefined)print.redirect=q.redirect;
    const text=[q.from,q.text,q.redirect].filter(v=>v!==undefined).join("\n");
    if(q.kind==="parcel"){
      lay({id:`${id}-box-${i}`,position:[cx,base+size[1]/2,cz],size,color,turn,shape:"parcel-small"});
      const lw=q.label?.[0]??size[0]*.65,ld=lw*683/1024;
      lay({id:q.id,position:on(q.logo?-size[0]*.12:0,0,top+.0005),size:[lw,.001,ld],color:LABEL,turn,text,oneSide:true,paper:"post18-parcel-label",print});
      // Existing supplier emblems are generic business logos, never house identity stickers.
      if(q.logo){const ls=Math.min(.07,size[2]*.3);lay({id:`${id}-logo-${i}`,position:on(size[0]*.34,size[2]*.2,top+.0015),size:[ls,.001,ls],color,turn,mark:q.logo,oneSide:true});}
      top+=.002;
    }else if(q.kind==="padded"){
      lay({id:`${id}-bag-${i}`,position:[cx,base+size[1]/2,cz],size,color,turn,shape:"padded-envelope"});
      lay({id:q.id,position:[cx,top+.0005,cz],size:[size[0],.001,size[2]],color,turn,text,oneSide:true,paper:painted!.paper,print});
      top+=.001;
    }else{
      lay({id:q.id,position:[cx,base+size[1]/2,cz],size,color,turn,text,oneSide:true,paper:painted!.paper,print});
    }
    if (q.strike) {
      const { u, v, w } = q.strike;
      out.push({ id: `${id}-strike-${i}`, position: on(u, v, top + 0.0025), size: [w, 0.001, 0.0025], color: INK, turn });
    }
  });
  // Magazines rolled in their wrappers, on top.
  (o.rolls ?? []).forEach(([dx, dz, turn], i) => {
    const base = under(x + dx, z + dz, 0.3, 0.065, turn);
    lay({ id: `${id}-roll-${i}`, position: [x + dx, base + 0.0325, z + dz], size: [0.3, 0.065, 0.065], color: "#7f93a8", turn, shape: "post-roll" });
  });
  return out;
}

/**
 * One sticker on its own, `size` across, centred on `at` on a surface facing along `axis` (either way): for stickers
 * on a jar, a bag side, a drum head. Only the sticker is drawn (MarkAt.alone); `at` should be on the surface. `tilt`
 * leans it back (MarkAt.tilt), for the upper slope of something round.
 */
export function sticker(id: string, at: Vec3, mark: string, axis: "x" | "y" | "z", size = 0.085, tilt = 0): Prop {
  const h = size / 2;
  const t = 0.001;
  const [dx, dy, dz] = axis === "x" ? [t, h, h] : axis === "y" ? [h, t, h] : [h, h, t];
  return b(id, [at[0] - dx, at[1] - dy, at[2] - dz], [at[0] + dx, at[1] + dy, at[2] + dz], CREAM, { mark, markAt: tilt ? { alone: true, tilt } : { alone: true } });
}

// ---------------------------------------------------------------- fixtures

/** The main stair, its banister, the gallery landing and its rail. */
function mainStair(): Prop[] {
  const out: Prop[] = [];
  for (let i = 0; i < STEP.n; i++) {
    const z1 = STEP.bottom - i * STEP.run;
    const z0 = z1 - STEP.run;
    const top = (i + 1) * STEP.rise;
    out.push(b(`step-${i}`, [STEP.x0, 0, z0], [STEP.x1, top, z1], TREAD, { walk: true }));
    if (i >= 2) out.push(b(`banister-${i}`, [STEP.x0 - 0.05, top, z0], [STEP.x0, top + 0.9, z1], RAIL, { solid: true, shape: "stair-rail" }));
  }
  out.push(
    b("newel", [STEP.x0 - 0.08, 0, 8.72], [STEP.x0, 1.25, 8.8], RAIL, { shape: "newel" }),
    b("landing", [3, S - 0.2, 3.4], [5.5, S, 5.2], TREAD, { walk: true }),
    b("gallery-rail", [3, S, 5.17], [STEP.x0, S + 0.95, 5.23], RAIL, { solid: true, shape: "balustrade" }),
  );
  return out;
}

/** The back stair: a landing at hall level, the flight down to the cellarway, the flight up beside it, and their rails. */
function backStair(): Prop[] {
  const out: Prop[] = [];
  const { x0, xm, x1, z0, landing, z1 } = BS;
  const len = z1 - landing;
  out.push(b("bs-landing", [x0, -0.05, z0], [x1, 0, landing], TREAD, { walk: true }));
  // Down: 12 risers to the cellar floor, southwards.
  const dn = 12;
  const rise = -BASEMENT / dn;
  const runDown = len / dn;
  for (let k = 1; k < dn; k++) {
    const top = -k * rise;
    const za = landing + (k - 1) * runDown;
    out.push(b(`bs-down-${k}`, [x0, BASEMENT, za], [xm, top, za + runDown], TREAD, { walk: true }));
    out.push(b(`bs-down-rail-${k}`, [xm - 0.02, top, za], [xm + 0.02, top + 0.9, za + runDown], RAIL, { solid: true, shape: "steep-rail" }));
  }
  // Up: 14 risers to the upstairs hall, northwards from the south end of the shaft.
  const up = 13;
  const runUp = len / up;
  for (let k = 1; k <= up; k++) {
    const top = k * 0.2;
    const zb = z1 - (k - 1) * runUp;
    out.push(b(`bs-up-${k}`, [xm, top - 0.2, zb - runUp], [x1, top, zb], TREAD, { walk: true }));
    out.push(b(`bs-up-rail-w-${k}`, [xm - 0.02, top, zb - runUp], [xm + 0.02, top + 0.9, zb], RAIL, { solid: true, shape: "steep-rail" }));
    out.push(b(`bs-up-rail-e-${k}`, [x1 - 0.02, top, zb - runUp], [x1 + 0.02, top + 0.9, zb], RAIL, { solid: true, shape: "steep-rail" }));
  }
  // At hall level: round the void under the up flight, and across the foot of the down flight.
  out.push(
    b("bs-rail-landing", [xm, 0, landing - 0.02], [x1, 0.95, landing + 0.02], RAIL, { solid: true, shape: "balustrade" }),
    b("bs-rail-hall", [x1 - 0.02, 0, landing], [x1 + 0.02, 0.95, z1], RAIL, { solid: true, shape: "balustrade" }),
    b("bs-rail-foot", [x0, 0, z1 - 0.02], [xm, 0.95, z1 + 0.02], RAIL, { solid: true, shape: "balustrade" }),
    // Upstairs: round the stairwell.
    b("bs-rail-up-w", [xm - 0.02, S, landing], [xm + 0.02, S + 0.95, z1], RAIL, { solid: true, shape: "balustrade" }),
    b("bs-rail-up-e", [x1 - 0.02, S, landing], [x1 + 0.02, S + 0.95, z1], RAIL, { solid: true, shape: "balustrade" }),
    b("bs-rail-up-s", [xm, S, z1 - 0.02], [x1, S + 0.95, z1 + 0.02], RAIL, { solid: true, shape: "balustrade" }),
  );
  return out;
}

/** Twelve coat hooks and a shoe rack of twelve cubbies in the back hall; the post shelf by the front door. */
function hallStorage(): Prop[] {
  const [z0, z1] = [0.5, 1.95];
  const out: Prop[] = [
    b("hook-rail", [3.04, 1.58, z0], [3.07, 1.72, z1], RAIL, { shape: "round" }),
    b("rack-top", [3.04, 0.43, z0], [3.36, 0.46, z1], RACK, { shape: "slab" }),
    b("rack-mid", [3.04, 0.21, z0], [3.36, 0.24, z1], RACK, { shape: "slab" }),
    b("rack-base", [3.04, 0, z0], [3.36, 0.04, z1], RACK, { shape: "slab" }),
    b("post-shelf", [3.04, 1.05, 9.3], [3.3, 1.08, 9.85], WOOD, { shape: "slab" }),
    b("post-shelf-bracket", [3.04, 0.9, 9.55], [3.2, 1.05, 9.6], STEEL, { shape: "slab" }),
  ];
  for (let i = 0; i < 12; i++) {
    const z = z0 + 0.06 + i * 0.12;
    out.push(b(`hook-${i}`, [3.07, 1.6, z - 0.012], [3.13, 1.66, z + 0.012], STEEL, { shape: "hook" }));
  }
  for (let i = 0; i <= 6; i++) {
    const z = z0 + (i * (z1 - z0)) / 6;
    out.push(b(`rack-div-${i}`, [3.04, 0.04, z - 0.012], [3.36, 0.43, z + 0.012], RACK, { shape: "slab" }));
  }
  return out;
}

/** The pantry room's door casing; the living room's double doors, open; the back door, open against the east jamb. */
function doors(): Prop[] {
  return [
    b("jamb-n", [3.04, 0, 5.9], [3.1, 2.15, 6.0], RAIL),
    b("jamb-s", [3.04, 0, 7.2], [3.1, 2.15, 7.3], RAIL),
    b("jamb-top", [3.04, 2.1, 5.9], [3.1, 2.2, 7.3], RAIL),
    // Back door: the threshold is two steps above the patio, one above the hall.
    b("back-step-in", [4.4, 0, -3], [5.4, 0.2, -2.65], WOOD, { walk: true }),
    b("back-sill", [4.4, 0, -3.04], [5.4, 0.4, -2.96], WOOD, { walk: true }),
    b("back-door", [5.33, 0.42, -2.95], [5.38, 2.1, -2.05], DOOR, { shape: "door-panel" }),
    b("living-door-a", [5.56, 0, -1.36], [6.22, 2.1, -1.32], DOOR, { shape: "door-panel" }),
    b("living-door-b", [5.56, 0, -0.08], [6.22, 2.1, -0.04], DOOR, { shape: "door-panel" }),
  ];
}

/** Kitchen fixtures. The oven clock faces into the kitchen; it is blank unless the moment gives a time. */
export function kitchenFixtures(clock?: string): Prop[] {
  return [
    // Sage units under a pale worktop (handoff/out/10/c/furniture.json, kitchen).
    b("counter", [-2, 0, -3], [-1.4, 0.9, 0.5], "#777C68", { shape: "counter-e", shapeColors: ["#E2DDD2"] }),
    b("oven", [-1.3, 0, -0.1], [-0.7, 0.9, 0.5], "#D4D5CD", { shape: "oven-n" }),
    b("oven-back", [-1.3, 0.9, 0.42], [-0.7, 1.22, 0.5], "#D4D5CD", { shape: "slab" }),
    b("oven-clock", [-1.17, 0.96, 0.41], [-0.83, 1.14, 0.415], "#b8d4a8", { shape: "slab", ...(clock ? { text: clock } : {}) }),
    b("sill", [-1.6, 0.95, -3], [-0.1, 1, -2.86], SILL.kitchen, { shape: "slab" }),
    b("fridge", [0.62, 0, -3], [1.58, 1.85, -2.3], "#E7E8DF", { shape: "fridge-s" }),
  ];
}

/**
 * The kitchen calendar (3, 7, 12): a week-to-view wall planner 1.2 m wide and 0.8 m tall, pinned at eye height on the
 * west wall over the counter, in line with the kitchen door, so it is seen from down the hall and across the living
 * room and read by walking up to it. Its face is at x, its middle at (y, z).
 */
export const CALENDAR = { x: -1.955, y: 1.6, z: -0.25, w: 1.2, h: 0.8 };
/** Where its four drawing pins go in, as (y, z) offsets from its middle: a little in from each corner. */
export const CALENDAR_PINS: [number, number][] = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([dy, dz]) =>
  [dy * (CALENDAR.h / 2 - 0.02), dz * (CALENDAR.w / 2 - 0.025)]);

/** The planner page, lettered as `more` gives (the week's title and days), and its four drawing pins. */
export function calendar(more: Partial<Prop>): Prop[] {
  const { x, y, z, w, h } = CALENDAR;
  // A date night is two stickers side by side: a small heart is drawn between them, so a pair reads as a pair and
  // two people who each happen to be busy the same evening do not.
  const paired: Partial<Prop> = more.cells ? { ...more, cells: more.cells.map((c) => c.replace(/\}\{/g, "}{heart}{")) } : more;
  return [
    b("calendar", [x, y - h / 2, z - w / 2], [x + 0.003, y + h / 2, z + w / 2], PAPER, paired),
    // Red plastic heads, a hair proud of the page.
    ...CALENDAR_PINS.map(([dy, dz], i) =>
      b(`calendar-pin-${i}`, [x + 0.002, y + dy - 0.007, z + dz - 0.007], [x + 0.009, y + dy + 0.007, z + dz + 0.007], "#c8322a")),
  ];
}

/**
 * The house agreements (3, in the kitchen; 14, the same poster in the basement): every rule written out, none picked
 * out. Rules 4 and 7 are clues and are worded exactly so (rule 4 runs on to a second line; rule 7
 * has the house's own aside under it: the tenants wrote it as a joke about a landlord none of them has met).
 */
export const AGREEMENTS = [
  "HOUSE AGREEMENTS",
  "1. DISHES DONE THE SAME DAY",
  "2. QUIET AFTER ELEVEN",
  "3. LABEL YOUR FOOD",
  "4. NEW CONNECTIONS ARE",
  "ANNOUNCED AT THE HOUSE MEETING",
  "5. KEEP THE CALENDAR UP TO DATE",
  "6. NO DRUMS BEFORE NINE",
  "7. NOBODY DATES THE LANDLORD",
  "(WHOEVER THAT IS)",
  "8. TRASH BY THE CHORE CHART",
  "9. THE CAT DOES NOT GET A VOTE",
].join("\n");

/**
 * The agreements poster, 0.48 m by 0.68 m (under A1), pinned flat to a north or south wall with its middle at (x, y)
 * and its back at z, facing `faces` (the way into the room).
 */
export function agreementsPoster(id: string, x: number, y: number, z: number, faces: "n" | "s"): Prop {
  const [w, h, t] = [0.48, 0.68, 0.003];
  const [z0, z1] = faces === "n" ? [z - t, z] : [z, z + t];
  return b(id, [x - w / 2, y - h / 2, z0], [x + w / 2, y + h / 2, z1], PAPER, { text: AGREEMENTS });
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
    b("window-shelf", [-0.2, mid - 0.08, z + 0.04], [2.0, mid - 0.05, z + 0.45], "#87778E", { shape: "slab" }),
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

/** Sunroom: the sill under its window, where Mei's hands go on the glass in 5. */
function upstairsFixtures(): Prop[] {
  return [b("sunroom-sill", [-1.6, S2(0.75), -2.98], [2.4, S2(0.8), -2.75], SILL.sunroom, { shape: "slab" })];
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

/**
 * A bed with its head to a wall: single (0.9 by 1.95 m) or double (1.4 m), its frame and bedding in the room's colours
 * (handoff/out/10/c/furniture.json).
 */
const bed = (id: string, wall: "n" | "e" | "s" | "w", at: number, along: number, y: number, frame: string, bedding = MATTRESS, double = false): Prop =>
  against(id, wall, at, along, y, [double ? 1.4 : 0.9, 0.95, 1.95], frame, "bed", { shapeColors: [bedding, "#f7f3ea"] });

/** A wardrobe with its back to a wall: 1.0 m wide, 0.6 deep. */
const wardrobe = (id: string, wall: "n" | "e" | "s" | "w", at: number, along: number, y: number, color = WARDROBE): Prop =>
  against(id, wall, at, along, y, [1.0, 2.0, 0.6], color, "wardrobe");

/** A basin on its pedestal with the mirror cabinet over it, on a wall: in the bathroom's own white, the cabinet painted. */
const basin = (id: string, wall: "n" | "e" | "s" | "w", at: number, along: number, y: number, white = SANITARY, cabinet = SANITARY): Prop[] => [
  against(`${id}-basin`, wall, at, along, y, [0.55, 0.88, 0.45], white, "basin", { shapeColors: ["#e3e9ea", CHROME] }),
  against(`${id}-cabinet`, wall, at, along, y + 1.3, [0.5, 0.6, 0.13], cabinet, "mirror-cabinet", { shapeColors: ["#b9c7cc"] }),
];

const toilet = (id: string, wall: "n" | "e" | "s" | "w", at: number, along: number, y: number, white = SANITARY): Prop =>
  against(id, wall, at, along, y, [0.38, 0.8, 0.68], white, "toilet", { shapeColors: ["#c4d4d8", CHROME] });

/** The two bathrooms' fittings and cabinets (furniture.json, bathroom-down and bathroom-up). */
const BATH_DOWN = { white: "#E7E9DE", cabinet: "#7C8466" };
const BATH_UP = { white: "#ECEAF0", cabinet: "#7C8395" };

const towelRail = (id: string, wall: "n" | "e" | "s" | "w", at: number, along: number, y: number): Prop =>
  against(id, wall, at, along, y + 0.3, [0.5, 1.0, 0.1], CHROME, "towel-rail", { solid: false });

const radiator = (id: string, wall: "n" | "e" | "s" | "w", at: number, along: number, y: number): Prop =>
  against(id, wall, at, along, y + 0.12, [0.6, 0.6, 0.1], SANITARY, "radiator", { solid: false, shapeColors: [CHROME] });

/** A shower cubicle, 0.9 m square, in a corner: its back to `wall`, its other wall on its left (local -x). */
const cubicle = (id: string, wall: "n" | "e" | "s" | "w", at: number, along: number, y: number, white = SANITARY): Prop =>
  against(id, wall, at, along, y, [0.9, 2.0, 0.9], GLASS, "shower-cubicle", { shapeColors: [white, CHROME] });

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
    against("eastBath-bath", "s", zm, bathX, 0, [1.7, 0.62, 0.7], BATH_DOWN.white, "bath", { shapeColors: ["#e3e9ea", CHROME] }),
    against("eastBath-shower", "e", x1, zm - INSET - 0.3, 0.95, [0.15, 1.2, 0.12], CHROME, "shower-riser"),
    // The screen on the bath's rim at its shower end, along its open side.
    b("eastBath-screen", [x1 - INSET - 0.6, 0.56, zm - INSET - 0.56 - 0.012], [x1 - INSET, 2.0, zm - INSET - 0.56 + 0.012], GLASS, { solid: false, shape: "bath-screen", shapeColors: [CHROME] }),
    toilet("eastBath-wc", "e", x1, 2.95, 0, BATH_DOWN.white),
    ...basin("eastBath", "n", z0, 7.92, 0, BATH_DOWN.white, BATH_DOWN.cabinet),
    towelRail("eastBath-rail", "w", xl, 2.85, 0),
    radiator("eastBath-radiator", "s", zm, 7.8, 0),
    frostX("eastBath-frost", x1, 2.65, 3.45, 1.1, 1.9),
  );
  // Upstairs: a shower cubicle in the south-east corner, the WC under the frosted window, the basin on the north wall.
  out.push(
    cubicle("upBath-shower", "s", zm, x1 - INSET - 0.36, S, BATH_UP.white),
    toilet("upBath-wc", "e", x1, 2.9, S, BATH_UP.white),
    ...basin("upBath", "n", z0, 7.92, S, BATH_UP.white, BATH_UP.cabinet),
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
 * share a double; everyone else has a single. The big bedroom's double stands free of the wall where its frame stands
 * in 8 (and the clean patch is in the present day): made up until the mattress is dragged out in week 5, left to 8
 * itself that week, a bare frame after. The basement's single is in its north-east corner, clear of the window, the kit
 * and the arch.
 */
function bedrooms(week?: number): Prop[] {
  const { xl, x1 } = ADD;
  const BIG = { frame: "#737B67", bedding: "#E4DCD0" };
  const big: Prop[] =
    week === undefined || week < 5
      ? [{ id: "bigBedroom-bed", position: [-0.65, S2(0.475), 2.25], size: [1.6, 0.95, 1.9], turn: 180, color: BIG.frame, shape: "bed", shapeColors: [BIG.bedding, "#f7f3ea"], enlarge: "loose" }]
      : week > 5
        ? [b("bigBedroom-frame", [-1.5, S, 1.3], [0.2, S2(0.35), 3.2], BIG.frame, { shape: "round", enlarge: "loose" })]
        : [];
  return [
    // The addition: two singles downstairs (two who share a room), one single upstairs with floor for a second.
    bed("eastBedroom-bed-a", "e", x1, 4.55, 0, "#8B8978", "#D9DED3"),
    bed("eastBedroom-bed-b", "e", x1, 5.75, 0, "#8B8978", "#D9DED3"),
    wardrobe("eastBedroom-wardrobe", "w", xl, 5.75, 0, "#B0AD99"),
    bed("upBedroom-bed", "e", x1, 4.55, S, "#798A7C", "#E4DED6"),
    wardrobe("upBedroom-wardrobe", "w", xl, 5.75, S, "#9DAF9F"),
    // The rooms of the house as it was.
    bed("pantry-bed", "s", ROOMS.pantry.max[1], 0.43, 0, "#807C69", "#D7D1C2"),
    // (Ids by place, not by whose room it is.)
    bed("frontUp-bed", "n", ROOMS.devRoom.min[1], 0.43, S, "#8A8173", "#E0E3D5"),
    bed("eastNorthUp-bed", "e", ROOMS.tamsinRoom.max[0], -0.44, S, "#6D8184", "#D9D4DD"),
    bed("eastSouthUp-bed", "n", ROOMS.adeyemiRoom.min[1], 7.6, S, "#86768A", "#DCD8E1", true),
    bed("sunroom-bed", "s", ROOMS.sunroom.max[1], -1.6, S, "#A6B9A5", "#E6E8DC"),
    ...big,
    wardrobe("bigBedroom-wardrobe", "s", ROOMS.bigBedroom.max[1], 1.6, S, "#949C87"),
    bed("basement-bed", "n", ROOMS.basement.min[1], 2.55, BASEMENT, "#6E6878", "#D9D4DD"),
  ];
}

// ---- dressing: what twelve people leave about a house (handoff/out/07/b/LIST.md) ----
//
// Clumps of everyday things, three or so to a room, against walls and on surfaces: never in a walking line, a
// doorway or in front of anything that matters, and nothing that could be read as evidence (no mugs, jars, keys,
// post or lettering). Each clump is loose (it keeps its real size as the house grows) and moves as one piece. A moment
// names the rooms it dresses (FixtureOptions.dress) and its week of the lease, which varies a few things with the
// season: coats in April, garden chairs out from May, plants in flower from mid-May.

/** Muted dressing colours, clear of the signature colours. */
const D = {
  cream: "#e6dccb", oat: "#c9b99a", stone: "#a9a598", slate: "#6f7782", mauve: "#9a8790", sage: "#8f9a86",
  clay: "#b48a76", dusk: "#7d7f8e", pine: "#c2a57e", brown: "#7a6352", grey: "#8a8c88", dark: "#3e4146",
  leaf: "#6f8a5a", pot: "#a8705a",
} as const;

/** A dressing thing with its back to a wall (as `against`, but at its real size), `out` metres off it. */
function by(wall: "n" | "e" | "s" | "w", at: number, along: number, y: number, size: Vec3, color: string, shape: string, more: Partial<Prop> = {}, out = 0): Prop {
  const [w, h, d] = size;
  const off = INSET + out + d / 2;
  const [x, z, turn] =
    wall === "n" ? [along, at + off, 0] : wall === "s" ? [along, at - off, 180] : wall === "e" ? [at - off, along, 90] : [at + off, along, 270];
  return { id: "", position: [x, y + h / 2, z], size: [w, h, d], color, ...(turn ? { turn } : {}), shape, ...more };
}

/** A dressing thing standing free at (x, y, z), turned `turn` degrees. */
const free = (x: number, y: number, z: number, size: Vec3, color: string, shape: string, turn = 0, more: Partial<Prop> = {}): Prop =>
  ({ id: "", position: [x, y + size[1] / 2, z], size, color, ...(turn ? { turn } : {}), shape, ...more });

/** One clump: named `dress-<room>-<name>-<n>`, moving as one piece. */
const clump = (room: string, name: string, props: Prop[]): Prop[] =>
  props.map((p, i) => ({ ...p, id: `dress-${room}-${name}-${i}`, enlarge: { with: `dress-${room}-${name}` } }));

/**
 * A squat pot plant (never taller than twice its width: round lobes, not a cactus), greener from mid-May: its size,
 * colour, shape and colours, for `by`.
 */
const plant = (wk: number, w = 0.32, h = 0.3): [Vec3, string, string, Partial<Prop>] =>
  [[w, h, w], wk >= 4 ? "#7d8f5e" : D.leaf, "pot-plant", { shapeColors: [D.pot, "#4a3a2e"] }];
/** The same, standing free at (x, y, z). */
const potAt = (wk: number, x: number, y: number, z: number, w = 0.32, h = 0.3): Prop => {
  const [size, color, shape, more] = plant(wk, w, h);
  return free(x, y, z, size, color, shape, 0, more);
};

type Dresser = (wk: number) => Prop[];

const DRESSING: Record<string, Dresser> = {
  // The back hall: coats on the hook rail over the shoe rack, shoes in its cubbies; a boot rack on the east wall. (Each
  // coat and pair of shoes is a piece of its own, so they keep to their hooks and cubbies as the hall grows.)
  hall: (wk) => {
    const { max } = ROOMS.hall;
    const coats = wk < 3 ? [0.65, 0.98, 1.31] : [0.75, 1.3];
    const coatColours = ["#5d6678", D.brown, D.mauve, D.grey];
    return [
      ...coats.flatMap((z, i) => clump("hall", `coat${i}`, [
        free(3.14, 0.72, z, [0.38, 1.0, 0.14], coatColours[i % 4], "coat-hook", 270, { solid: false, shapeColors: [D.dark] }),
      ])),
      ...clump("hall", "satchel", [free(3.13, 0.98, 1.72, [0.3, 0.6, 0.12], D.oat, "shoulder-bag", 270, { solid: false, shapeColors: [D.brown] })]),
      ...[[0.62, 0.04], [1.1, 0.24], [1.58, 0.04]].flatMap(([z, y], i) => clump("hall", `shoes${i}`, [
        free(3.2, y, z, [0.19, 0.12, 0.26], [D.slate, D.brown, D.cream][i], "shoe-pair", 270, { solid: false, shapeColors: [D.cream] }),
      ])),
      ...clump("hall", "boots", [
        by("e", max[0], 2.4, 0, [0.95, 0.75, 0.34], "#b8a688", "boot-rack", { shapeColors: ["#55604f", "#6b5a52", D.dark, "#8a7458", "#22201e"] }),
      ]),
    ];
  },
  // The kitchen, kept clear of the counter (where the moments happen): a plate rack high on the north wall past the
  // fridge, a shelf over the south wall with a teapot and cookery books, a towel on the oven door, a plant on the sill.
  kitchen: (wk) => {
    const { min, max } = ROOMS.kitchen;
    return [
      ...clump("kitchen", "rack", [
        by("n", min[1], 2.3, 1.2, [1.2, 1.0, 0.28], "#9a8f7a", "plate-rack", { solid: false, shapeColors: [D.cream, "#9cae9b", "#c9a597", "#a69bb0"] }),
      ]),
      ...clump("kitchen", "ledge", [
        by("s", max[1], -0.05, 1.45, [1.0, 0.03, 0.22], "#8f9483", "slab", { solid: false }),
        by("s", max[1], -0.38, 1.48, [0.24, 0.16, 0.15], "#d7c9a8", "teapot", { solid: false, shapeColors: [D.brown] }),
        by("s", max[1], 0.15, 1.48, [0.4, 0.26, 0.18], D.oat, "book-row", { solid: false, shapeColors: [D.sage, D.clay, D.dusk, D.cream] }),
      ]),
      ...clump("kitchen", "towel", [
        free(-1.0, 0.42, -0.14, [0.44, 0.42, 0.08], D.cream, "towel-on-rail", 180, { solid: false, shapeColors: ["#7a8aa8", "#c9ccd1"] }),
      ]),
      ...clump("kitchen", "sill", [
        potAt(wk, -0.32, 1.0, -2.9, 0.22, 0.22),
      ]),
    ];
  },
  // The kitchen counter, where no moment happens on it (named on its own, as "kitchen" keeps it clear): chopping
  // boards and bottles against the wall at its north end, a crock of spoons in the corner, all below the calendar.
  counter: () => {
    const { min } = ROOMS.kitchen;
    return [
      ...clump("counter", "boards", [
        by("w", min[0], -2.05, 0.9, [0.45, 0.4, 0.1], "#dfbf88", "chopping-boards", { solid: false, shapeColors: ["#9a7648"] }),
        by("w", min[0], -1.55, 0.9, [0.32, 0.3, 0.1], "#5f6b5a", "bottles", { solid: false, shapeColors: [D.pine] }),
      ]),
      ...clump("counter", "crock", [
        by("w", min[0], -2.65, 0.9, [0.2, 0.42, 0.2], "#eee2c3", "utensil-crock", { solid: false }, 0.05),
      ]),
    ];
  },
  // The dining room: a sideboard on the west wall, a games cabinet on the north wall, a plant in the south-east corner.
  dining: (wk) => {
    const { min, max } = ROOMS.dining;
    return [
      ...clump("dining", "sideboard", [
        by("w", min[0], 1.8, 0, [1.8, 0.85, 0.45], "#675463", "wardrobe"),
        by("w", min[0], 1.25, 0.85, [0.3, 0.28, 0.1], "#5f6b5a", "bottles", { shapeColors: [D.pine] }, 0.12),
        by("w", min[0], 1.85, 0.85, [0.24, 0.16, 0.15], D.cream, "teapot", { shapeColors: [D.brown] }, 0.12),
        by("w", min[0], 2.4, 0.85, ...plant(wk, 0.3, 0.28), 0.06),
      ]),
      ...clump("dining", "cabinet", [
        by("n", min[1], -0.95, 0, [1.1, 1.1, 0.4], "#7a6774", "wardrobe"),
        by("n", min[1], -1.2, 1.1, [0.4, 0.26, 0.22], D.oat, "book-row", { shapeColors: [D.sage, D.clay, D.dusk, D.cream] }, 0.06),
        by("n", min[1], -0.7, 1.1, [0.3, 0.17, 0.24], D.stone, "book-pile", { shapeColors: [D.mauve, D.cream, D.sage, D.cream] }, 0.06),
      ]),
      // (Not on the night of the party, when someone stands in that corner.)
      ...(wk >= 7 ? [] : clump("dining", "corner", [potAt(wk, max[0] - 0.3, 0, max[1] - 0.3, 0.42, 0.42)])),
    ];
  },
  // The living room: a tower of cushions in the south-west corner, a low media cabinet on the north wall with a
  // projector and speakers, a crate of records by the sofa's east end.
  living: (wk) => {
    const { min, max } = ROOMS.living;
    return [
      ...clump("living", "cushions", [
        free(min[0] + 0.33, 0, max[1] - 0.3, [0.5, 1.4, 0.5], "#8a8f9a", "cushion-tower", 0, { shapeColors: [D.cream, "#9a9a7a", D.clay, D.slate] }),
      ]),
      ...clump("living", "media", [
        by("n", min[1], 6.45, 0, [1.5, 0.5, 0.4], "#697970", "wardrobe"),
        by("n", min[1], 6.45, 0.5, [0.35, 0.18, 0.25], "#d1d4c9", "projector", {}, 0.05),
        ...[5.85, 7.05].map((x) => by("n", min[1], x, 0.5, [0.22, 0.36, 0.22], D.stone, "speaker", {}, 0.05)),
      ]),
      ...clump("living", "records", [
        by("e", max[0], 1.8, 0, [0.4, 0.35, 0.35], D.pine, "record-crate", { shapeColors: [D.cream, D.slate, D.clay] }),
        by("e", max[0], 1.8, 0.35, ...plant(wk, 0.26, 0.26), 0.05),
      ]),
    ];
  },
  // Jules's first night in the pantry room: cartons at the foot of the bed, a shelf unit of boxes by the south wall,
  // a ledge over the bed head with a lamp and a book.
  pantry: () => {
    const { min, max } = ROOMS.pantry;
    const unit: Prop[] = [];
    for (const [i, y] of [0.02, 0.6, 1.18, 1.76].entries()) unit.push(by("s", max[1], 2.45, y, [0.7, 0.03, 0.34], "#8c918a", "slab", i ? { solid: false } : {}));
    for (const x of [2.11, 2.79]) unit.push(by("s", max[1], x, 0, [0.03, 1.79, 0.34], "#8c918a", "slab"));
    return [
      ...clump("pantry", "cartons", [
        by("w", min[0], 7.75, 0, [0.4, 0.35, 0.38], D.pine, "packing-box"),
        by("w", min[0], 8.17, 0, [0.4, 0.35, 0.38], D.pine, "packing-box"),
        by("w", min[0], 7.95, 0.35, [0.36, 0.3, 0.34], "#b89a74", "packing-box"),
      ]),
      ...clump("pantry", "unit", [
        ...unit,
        by("s", max[1], 2.3, 0.63, [0.3, 0.25, 0.28], "#b8a27e", "packing-box", { solid: false }),
        by("s", max[1], 2.6, 1.21, [0.3, 0.25, 0.28], "#a8957a", "packing-box", { solid: false }),
        by("s", max[1], 2.3, 1.21, [0.3, 0.17, 0.22], D.oat, "book-pile", { solid: false, shapeColors: [D.sage, D.cream, D.clay, D.cream] }),
      ]),
      ...clump("pantry", "bedhead", [
        by("s", max[1], 1.05, 0, [0.4, 0.5, 0.35], D.pine, "packing-box"),
        by("s", max[1], 1.0, 0.5, [0.18, 0.4, 0.18], "#8a9a8c", "desk-lamp", { shapeColors: [D.stone] }, 0.06),
        by("s", max[1], 1.15, 0.5, [0.18, 0.1, 0.16], D.clay, "book-pile", { shapeColors: [D.cream, D.sage, D.cream, D.cream] }, 0.1),
      ]),
    ];
  },
  // Mei's sunroom: a plant stand on the east wall, an easel by the south wall, pots along the north sill.
  sunroom: (wk) => {
    const { max } = ROOMS.sunroom;
    const flower = wk >= 4 ? ["#c99aa6", "#d9c27a", "#b8a0c8"] : [D.leaf, D.leaf, D.leaf];
    return [
      ...clump("sunroom", "steps", [
        by("e", max[0], 0.0, S, [0.9, 0.75, 0.5], "#90a592", "step-stand"),
        by("e", max[0], -0.25, S2(0.25), [0.22, 0.2, 0.22], flower[0], "pot-plant", { shapeColors: [D.pot] }, 0.3),
        by("e", max[0], 0.2, S2(0.5), [0.24, 0.22, 0.24], D.leaf, "pot-plant", { shapeColors: [D.pot] }, 0.13),
        by("e", max[0], -0.1, S2(0.75), [0.2, 0.2, 0.2], flower[1], "pot-plant", { shapeColors: [D.cream] }, 0),
      ]),
      ...clump("sunroom", "easel", [
        by("s", max[1], -0.55, S, [0.6, 1.55, 0.55], "#9a7a5a", "easel", { shapeColors: [D.cream] }),
      ]),
      ...clump("sunroom", "pots", [1.35, 1.75, 2.15].map((x, i) =>
        free(x, S2(0.8), -2.87, [0.2, 0.2, 0.18], i === 1 ? flower[2] : D.leaf, "pot-plant", 0, { shapeColors: [i === 1 ? D.cream : D.pot] }))),
    ];
  },
  // Margo and Bart's room: Bart's workbench on the north wall, a bench at the foot of the bed, a laundry basket.
  bigBedroom: (wk) => {
    const { min, max } = ROOMS.bigBedroom;
    return [
      ...clump("bigBedroom", "workbench", [
        by("n", min[1], 1.2, S2(0.82), [1.5, 0.04, 0.6], D.pine, "slab"),
        ...[0.5, 1.9].map((x) => by("n", min[1], x, S, [0.05, 0.82, 0.55], D.pine, "slab", {}, 0.02)),
        by("n", min[1], 0.8, S2(0.86), [0.5, 0.06, 0.12], "#b89a74", "timber", {}, 0.1),
        by("n", min[1], 1.05, S2(0.92), [0.4, 0.06, 0.1], "#c8ad84", "timber", {}, 0.12),
        by("n", min[1], 1.6, S2(0.86), [0.3, 0.17, 0.22], D.oat, "book-pile", { shapeColors: [D.sage, D.cream, D.clay, D.cream] }, 0.05),
      ]),
      ...clump("bigBedroom", "bench", wk === 5 ? [] : [
        free(-0.65, S, 1.0, [1.2, 0.42, 0.36], "#a08c72", "wardrobe"),
        free(-0.85, S2(0.42), 1.0, [0.55, 0.12, 0.34], D.sage, "folded-blanket", 0, { shapeColors: [D.cream] }),
      ]),
      ...clump("bigBedroom", "basket", [
        by("s", max[1], 0.55, S, [0.45, 0.45, 0.35], D.cream, "laundry-basket", { shapeColors: [D.slate, D.sage] }),
      ]),
    ];
  },
  // Dev's room: books and a lamp on a low cabinet on the west wall, a laundry basket beside it.
  devRoom: () => {
    const { min } = ROOMS.devRoom;
    return [
      ...clump("devRoom", "books", [
        by("w", min[0], 6.6, S, [0.9, 0.8, 0.4], "#9a917e", "wardrobe"),
        by("w", min[0], 6.35, S2(0.8), [0.4, 0.26, 0.2], D.oat, "book-row", { shapeColors: [D.dusk, D.clay, D.sage, D.cream] }, 0.08),
        by("w", min[0], 6.85, S2(0.8), [0.2, 0.42, 0.2], "#a3a08c", "desk-lamp", { shapeColors: [D.stone] }, 0.1),
        by("w", min[0], 7.35, S, [0.45, 0.45, 0.35], D.cream, "laundry-basket", { shapeColors: [D.brown, D.sage] }),
      ]),
    ];
  },
  // Kemi and Remi's room: canvases against the north wall past the bed, a chest on the south wall with two lamps.
  adeyemiRoom: () => {
    const { min, max } = ROOMS.adeyemiRoom;
    return [
      ...clump("adeyemiRoom", "canvases", [
        by("n", min[1], 8.85, S, [0.9, 1.3, 0.35], D.cream, "canvas-stack", { shapeColors: ["#99703f"] }),
      ]),
      ...clump("adeyemiRoom", "chest", [
        by("s", max[1], 7.8, S, [1.0, 0.8, 0.4], "#A597A9", "wardrobe"),
        by("s", max[1], 7.45, S2(0.8), [0.2, 0.42, 0.2], D.cream, "desk-lamp", { shapeColors: [D.stone] }, 0.1),
        by("s", max[1], 8.15, S2(0.8), [0.2, 0.36, 0.2], "#b3a6c0", "desk-lamp", { shapeColors: [D.stone] }, 0.1),
        by("s", max[1], 7.8, S2(0.8), [0.26, 0.42, 0.18], "#eee2c3", "brush-crock", { shapeColors: ["#7a8aa8", "#3a2c22", "#4f6470", "#8a7458"] }, 0.12),
      ]),
    ];
  },
  // Tamsin's room: records, an amp and a speaker in the north-west corner.
  tamsinRoom: () => {
    const { min } = ROOMS.tamsinRoom;
    return [
      ...clump("tamsinRoom", "records", [
        by("n", min[1], 5.8, S, [0.4, 0.35, 0.35], D.pine, "record-crate", { shapeColors: [D.cream, D.slate, D.clay] }),
        by("n", min[1], 5.8, S2(0.35), [0.4, 0.35, 0.35], "#b8a27e", "record-crate", { shapeColors: [D.dusk, D.cream, D.sage] }),
        by("n", min[1], 6.35, S, [0.5, 0.55, 0.28], "#3c4545", "amp", { shapeColors: ["#8a8478", D.cream] }),
        by("n", min[1], 6.85, S, [0.25, 0.4, 0.25], "#5d6470", "speaker", {}),
        free(6.4, S, -2.3, [0.35, 0.06, 0.35], "#343333", "cable-coil"),
      ]),
    ];
  },
  // Ignacio's corner of the basement: an amp, a speaker and a cable by the north wall's west end; a dehumidifier and a
  // laundry basket at the foot of his bed.
  basement: () => {
    const { min, max } = ROOMS.basement;
    return [
      ...clump("basement", "practice", [
        by("n", min[1], -1.65, BASEMENT, [0.5, 0.55, 0.28], "#4a5252", "amp", { shapeColors: ["#8a8478", D.cream] }),
        by("n", min[1], -1.15, BASEMENT, [0.25, 0.4, 0.25], "#5d6470", "speaker"),
        free(-1.45, BASEMENT, -2.45, [0.35, 0.06, 0.35], "#343333", "cable-coil"),
      ]),
      ...clump("basement", "damp", [
        by("e", max[0], -1.17, BASEMENT, [0.45, 0.95, 0.3], "#5a6266", "dehumidifier", { shapeColors: ["#cfe0e4", "#8a8478"] }),
      ]),
      ...clump("basement", "laundry", [
        free(2.42, BASEMENT, -1.22, [0.42, 0.42, 0.32], D.cream, "laundry-basket", 0, { shapeColors: [D.slate, D.sage] }),
      ]),
    ];
  },
  // The addition and the cellar shower room: towels, laundry, an ironing board set up.
  eastBath: () => [
    ...clump("eastBath", "towels", [
      by("n", ADD.z0, 8.5, 0, [0.42, 0.42, 0.33], D.cream, "laundry-basket", { shapeColors: [D.slate, D.sage] }),
      free(8.3, 0.62, 3.75, [0.3, 0.18, 0.24], D.sage, "towel-stack", 90, { shapeColors: [D.cream, D.clay] }),
    ]),
  ],
  eastBedroom: () => [
    ...clump("eastBedroom", "beds", [
      free(8.2, 0.5, 4.55, [0.55, 0.12, 0.42], D.dusk, "folded-blanket", 90, { shapeColors: [D.cream] }),
      free(8.2, 0.5, 5.75, [0.55, 0.12, 0.42], D.clay, "folded-blanket", 90, { shapeColors: [D.cream] }),
      by("e", ADD.x1, 5.15, 0, [0.4, 0.42, 0.32], D.cream, "laundry-basket", { shapeColors: [D.brown, D.sage] }),
    ]),
  ],
  upBath: () => [
    ...clump("upBath", "towels", [
      by("n", ADD.z0, 8.5, S, [0.42, 0.42, 0.33], D.cream, "laundry-basket", { shapeColors: [D.mauve, D.sage] }),
      by("n", ADD.z0, 8.5, S2(0.42), [0.3, 0.18, 0.24], D.slate, "towel-stack", { shapeColors: [D.cream, D.sage] }, 0.04),
    ]),
  ],
  upBedroom: () => [
    ...clump("upBedroom", "ironing", [
      free(8.3, S, 5.72, [1.2, 0.95, 0.38], "#7d8ca3", "ironing-board", 0, { shapeColors: [D.stone, D.cream] }),
      by("e", ADD.x1, 5.7, S, [0.42, 0.42, 0.32], D.cream, "laundry-basket", { shapeColors: [D.sage, D.clay] }),
      free(8.2, S2(0.5), 4.55, [0.55, 0.12, 0.42], D.sage, "folded-blanket", 90, { shapeColors: [D.cream] }),
    ]),
  ],
  cellarShower: () => [
    ...clump("cellarShower", "towels", [
      free(5.3, BASEMENT + 0.8, 0.75, [0.26, 0.16, 0.22], D.cream, "towel-stack", 90, { shapeColors: [D.sage, D.slate] }),
    ]),
  ],
  // The garden: a compost corner by the north-west walls, chairs under the pergola from May, a barbecue on the patio.
  garden: (wk) => [
    ...clump("garden", "compost", [
      free(-4.09, 0, -11.59, [0.75, 1.0, 0.75], "#8a7a5c", "compost-bin"),
      free(-4.3, 0, -10.95, [0.3, 0.3, 0.3], "#6f8a8f", "bucket", 0, { shapeColors: ["#b8b8b0"] }),
      free(-4.18, 0, -10.45, [0.6, 0.3, 0.35], D.pot, "empty-pots", 270),
    ]),
    // (Put away again for the party in week 7, where the arch goes up.)
    ...(wk >= 3 && wk < 7 ? clump("garden", "chairs", [
      free(4.0, 0, -7.9, [0.55, 0.85, 0.55], "#9aa7b4", "garden-chair", 200),
      free(4.75, 0, -7.75, [0.55, 0.85, 0.55], D.oat, "garden-chair", 160),
      free(5.0, 0, -7.1, [0.55, 0.85, 0.55], "#c4a6a0", "garden-chair", 110),
    ]) : []),
  ],
  // The patio, by the house wall between the stoop and the glazed door: the barbecue and a watering can.
  patio: () => [
    ...clump("patio", "grill", [
      by("s", -3, 6.35, 0, [0.9, 1.0, 0.5], "#2f3636", "barbecue", { shapeColors: ["#6b5a3a"] }),
      by("s", -3, 7.05, 0, [0.4, 0.28, 0.17], "#8daaa1", "watering-can"),
    ]),
  ],
};

/** The dressing for the rooms a moment names, in its week. */
function dressing(rooms: string[], week: number): Prop[] {
  return rooms.flatMap((r) => {
    const d = DRESSING[r];
    if (!d) throw new Error(`dressing: no room ${r}`);
    return d(week);
  });
}

/**
 * A door leaf standing open (plan corners, as `b`), hung on the jamb at its local -z end (-x if thin along z), its knob
 * at the other: `hingeAtMax` when it is hung at its +z (+x) end. Plain and cheap ("door-leaf"): there are many of them.
 */
const openDoor = (id: string, a: Vec3, c: Vec3, hingeAtMax = false): Prop =>
  b(id, a, c, DOOR, { shape: "door-leaf", ...(hingeAtMax ? { turn: 180 } : {}) });

/**
 * The bedrooms' and bathrooms' doors. Each opens into its room and stands open: folded flat against the wall it hangs
 * in, just inside it (a wall is 0.08 thick: its face is 0.04 off its line), hung on the doorway's jamb so that swung
 * shut it fills the doorway. The pantry room's door to the hall stands open on the south side, clear of the wardrobe
 * carried into its doorway in 1 and 2. In the addition each door is swung square into its room along the partition
 * between the bathroom and the bedroom (the bedroom's wardrobe is on the wall beside its door); while the addition's
 * own doors are shut (every moment: its rooms are private, and on moving day the bathrooms are left out behind them)
 * these are shut too. (Bathroom doors are not named eastBath- or upBath-: moving day leaves those out.)
 */
function roomDoors(addition: "shut" | "open"): Prop[] {
  const H = 2.06;
  const xIn = ROOMS.stairwell.min[0] - 0.08; // the west rooms' east walls, at x 3, inside face 2.96
  const xEast = ROOMS.upHall.max[0] + 0.04; // the east rooms' west walls, at x 5.5, inside face 5.54
  const { xl, bathDoor, bedDoor } = ADD;
  const xa = xl + 0.04; // the addition's lobby wall, inside face
  const bathW = bathDoor[1] - bathDoor[0];
  const bedW = bedDoor[1] - bedDoor[0];
  const wing = (y: number, tag: "down" | "up", bed: string): Prop[] =>
    addition === "open"
      ? [
          openDoor(`bath-door-${tag}`, [xa, y, bathDoor[1]], [xa + bathW, y + H, bathDoor[1] + 0.04]),
          openDoor(`${bed}-door`, [xa, y, bedDoor[0] - 0.04], [xa + bedW, y + H, bedDoor[0]]),
        ]
      : [
          b(`bath-door-${tag}`, [xl - 0.02, y, bathDoor[0]], [xl + 0.02, y + H, bathDoor[1]], DOOR, { shape: "door-leaf", turn: 180 }),
          b(`${bed}-door`, [xl - 0.02, y, bedDoor[0]], [xl + 0.02, y + H, bedDoor[1]], DOOR, { shape: "door-leaf" }),
        ];
  return [
    // Ground floor: the pantry room's two doors (the hall's doorway z 6 to 7.2; the dining room's x 0.36 to 1.06).
    openDoor("pantry-door", [xIn, 0, 7.2], [xIn + 0.04, H, 8.4]),
    openDoor("pantry-door-dining", [1.06, 0, ROOMS.pantry.min[1] + 0.04], [1.76, H, ROOMS.pantry.min[1] + 0.08]),
    // Upstairs, off the gallery landing and the upstairs hall.
    openDoor("devRoom-door", [xIn, S, 5.0], [xIn + 0.04, S + H, 5.7]),
    openDoor("bigBedroom-door", [xIn, S, 2.38], [xIn + 0.04, S + H, 3.08]),
    openDoor("sunroom-door", [xIn, S, -1.7], [xIn + 0.04, S + H, -1.0]),
    openDoor("adeyemiRoom-door", [xEast, S, 0.6], [xEast + 0.04, S + H, 1.3], true),
    openDoor("tamsinRoom-door", [xEast, S, -1.8], [xEast + 0.04, S + H, -1.1], true),
    // The addition.
    ...wing(0, "down", "eastBedroom"),
    ...wing(S, "up", "upBedroom"),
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
  /** The week of the lease (week 0 is Jules's move-in): the big bedroom's bed, and the dressing's season. */
  week?: number;
  /** The rooms to dress with the household's things (DRESSING), in a lived-in house. */
  dress?: string[];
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
    ...(o.furnished === false ? [] : bedrooms(o.week)),
    ...(o.furnished === false || !o.dress ? [] : dressing(o.dress, o.week ?? 0)),
    ...(o.addition === "open" ? [] : additionDoors()),
    ...roomDoors(o.addition ?? "shut"),
    ...grounds(),
    ...roofs(!!o.hatch),
    ...(o.hatch ? loftLadder() : []),
    ...(o.now || o.garden === false ? [] : groundsThen()),
  ];
}
