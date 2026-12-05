import { EYE_HEIGHT, floorRects, type Area, type Opening, type Reach, type Rect, type Room } from "./types";
import { HATCH, RIDGE, ROOF_NORTH, ROOMS, S, UP, roofAt } from "./house";

// How far each memory reaches (see Reach in types.ts): shared pieces of the
// house, so each moment's `reach` reads as a short list of places. Plain data
// and pure functions.
//
// Walk boxes are a storey tall, not just a slab at the feet: the viewer paints
// everything inside a box in full and thins what is beyond it, so a box has to
// hold the people standing in it and the walls round them. A storey's box
// stops short of the storey above (and the basement's short of the ground
// floor), so feet inside a box still pick out one storey, and boxes on
// different storeys never touch unless a stair joins them.

/** Feet may be this far below a floor and still be on it. */
export const BELOW = 0.25;
/** A walk box reaches this far above its floor: over everyone's head, short of the next floor up (2.8 m, less BELOW). */
export const STOREY = 2.3;
/** The roofs' eaves, as house.ts builds them: a hair above the upstairs ceilings. */
export const EAVES = S + UP + 0.02;
/** How far the roofs overhang the walls. */
const EAVE = 0.1;

export const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Area =>
  ({ min: [x0, y0, z0], max: [x1, y1, z1] });

// ---- one rule for where the player may go ----
//
// Nothing invisible stops the player: only walls, shut doors, furniture,
// people, fences and drops (src/viewer/walk.ts), and the memory's fuzzy edge.
// That edge is drawn and walked from the same boxes: everything inside walk
// or seen is painted in full, and the picture thins with the distance from
// them (src/viewer/post.ts: the wash starts 0.2 m out and is gone by 2.2 m).
// Feet may go anywhere that is less than FRAY from a painted box, so wherever
// floor is painted in full and joined to the player's floor on foot it can be
// walked (a seen box is no different from a walk box, once something leads
// into it), and where the walking stops without a wall the floor underfoot is
// already visibly thinning, a step or two past any doorway. Something meant to
// be seen from one place only is kept out of reach by a thing in the way.

/** How far past the painted boxes feet may go, in metres of the world as built: about a third washed out there. */
export const FRAY = 1.0;

/** What a memory paints in full: its walk and seen boxes. */
export const painted = (r: Reach): Area[] => [...r.walk, ...(r.seen ?? [])];

/** Metres from a point to the nearest box (0 inside one), as post.ts measures it. */
export function away(boxes: Area[], x: number, y: number, z: number): number {
  let best = Infinity;
  for (const a of boxes) {
    const dx = Math.max(a.min[0] - x, x - a.max[0], 0);
    const dy = Math.max(a.min[1] - y, y - a.max[1], 0);
    const dz = Math.max(a.min[2] - z, z - a.max[2], 0);
    const d = Math.hypot(dx, dy, dz);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Whether a player standing at this spot is inside the memory: feet and eyes both within FRAY of what it paints. (Both:
 * a ground floor's ceiling is painted, so the floor above it is too, but upstairs at eye height the picture is gone;
 * and a well beside a painted lawn is open to the eye but its floor is not painted.)
 */
export const walkable = (boxes: Area[], x: number, foot: number, z: number, fray = FRAY): boolean =>
  away(boxes, x, foot, z) <= fray && away(boxes, x, foot + EYE_HEIGHT, z) <= fray;

/** A room's footprint. */
export const rect = (r: Room): Rect => [r.min[0], r.min[1], r.max[0], r.max[1]];

/** Where two plan rectangles overlap, or null. */
export function clip(a: Rect, b: Rect): Rect | null {
  const r: Rect = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
  return r[0] < r[2] && r[1] < r[3] ? r : null;
}

/** Feet on a floor at height `y` over a plan rectangle. */
export const floorArea = ([x0, z0, x1, z1]: Rect, y: number, top = STOREY): Area => box(x0, y - BELOW, z0, x1, y + top, z1);

/** A flight of stairs (or a ladder) over `r`, from a floor at `bottom` to one at `top`: tall enough for both. */
export const flight = ([x0, z0, x1, z1]: Rect, bottom: number, top: number): Area => box(x0, bottom - BELOW, z0, x1, top + STOREY, z1);

/** A room's floor, less its holes (a stair shaft), and only the part inside `part` if given. */
export function walkIn(room: Room, part?: Rect): Area[] {
  return floorRects(room)
    .map((r) => (part ? clip(r, part) : r))
    .filter((r): r is Rect => r !== null)
    .map((r) => floorArea(r, room.y ?? 0));
}

/** A room from floor to ceiling (outdoors, to `top` above the ground), or the part of it inside `part`. */
export function seenIn(room: Room, part?: Rect, top?: number): Area {
  const r = part ? clip(rect(room), part) : rect(room);
  if (!r) throw new Error(`seenIn: ${room.id} does not overlap ${part}`);
  const y = room.y ?? 0;
  return box(r[0], y, r[1], r[2], y + (top ?? room.height), r[3]);
}

/** The `n`th opening in one wall of a room, in authored order. */
export function opening(room: Room, wall: Opening["wall"], n = 0): Opening {
  const o = (room.openings ?? []).filter((p) => p.wall === wall)[n];
  if (!o) throw new Error(`opening: ${room.id} has no opening ${n} in its ${wall} wall`);
  return o;
}

// ---- pieces of the house used by more than one moment ----

const { stairwell, hall, kitchen, dining, upHall, garden, shed } = ROOMS;

/** The main stair's footprint (house.ts STEP, not exported): x 4.5 to 5.5, from the gallery's edge to the bottom step. */
export const MAIN_STAIR: Rect = [4.5, 5.2, stairwell.max[0], 9.4];
/** The gallery landing over the stairwell, at the top of the main stair. */
export const GALLERY: Rect = [stairwell.min[0], stairwell.min[1], stairwell.max[0], MAIN_STAIR[1]];
/** The back stair's shaft through the hall floor (both flights and the landing at the top of the down flight). */
export const BACK_SHAFT: Rect = floorHole(hall);
/** The back stair's up flight, from the hall to the upstairs hall (the hole in the upstairs hall's floor). */
export const UP_FLIGHT: Rect = floorHole(upHall);
/** The main roof over the sunroom, the big bedroom and the upstairs hall, eaves included. */
export const MAIN_ROOF: Rect = [ROOMS.sunroom.min[0] - EAVE, ROOF_NORTH, upHall.max[0] + EAVE, ROOMS.bigBedroom.max[1] + EAVE];

/** The pergola's footprint, beams and slats included (house.ts pergola(), not exported). */
export const PERGOLA: Rect = [2.4, -8.6, 5.6, -6.4];

function floorHole(r: Room): Rect {
  const h = r.floorHoles?.[0];
  if (!h) throw new Error(`${r.id} has no floor hole`);
  return h;
}

/** The stairwell's floor, the main stair and the gallery landing. */
export const frontHall = (): Area[] => [
  ...walkIn(stairwell),
  flight(MAIN_STAIR, 0, S),
  floorArea(GALLERY, S),
];

/** The back hall outside the dining room door, from the door's north jamb to the stairwell. */
export const hallAtDining = (): Area[] => walkIn(hall, [hall.min[0], opening(hall, "w", 1).from, hall.max[0], hall.max[1]]);

/** The hall in front of the kitchen door, floor to ceiling (seen from the kitchen, never walked). */
export const hallAtKitchen = (): Area => {
  const d = opening(hall, "w", 0);
  return seenIn(hall, [hall.min[0], d.from, hall.max[0], d.to]);
};

/** The kitchen calendar's wall, over the counter, floor to ceiling. */
export const calendarWall = (): Area => seenIn(kitchen, [kitchen.min[0], kitchen.min[1], -1.4, kitchen.max[1]]);

/** The kitchen, as seen through its door from the hall: the band of it in line with that door. */
export const kitchenFromHall = (): Area => {
  const d = opening(kitchen, "e", 0);
  return seenIn(kitchen, [kitchen.min[0], d.from, kitchen.max[0], d.to]);
};

/** The kitchen as seen through the glazed doorway from the dining room: the band in line with it, to the fridge. */
export const kitchenFromDining = (): Area => {
  const d = opening(dining, "n", 0);
  return seenIn(kitchen, [d.from, kitchen.min[1], d.to, kitchen.max[1]]);
};

/** The garden from the shed's front to the house, wall to fence. */
export const gardenFront = (): Area[] => walkIn(garden, [garden.min[0], shed.max[1], garden.max[0], garden.max[1]]);

/** The garden behind the shed's front line, east of the shed. */
export const gardenBack = (): Area[] => walkIn(garden, [shed.max[0], garden.min[1], garden.max[0], shed.max[1]]);

/** Inside the shed, to its roof. */
export const shedSeen = (): Area => seenIn(shed, undefined, 2.42);

/** The loft ladder from the upstairs hall up through the hatch onto the main roof (house.ts loftLadder: fifteen treads of 0.1 m, ending at the hatch's south edge). */
export const loftLadder = (): Area => {
  const [x0, , x1, z1] = HATCH;
  return flight([x0, z1 - 1.5, x1, z1], S, roofAt((x0 + x1) / 2, z1 + 0.01) ?? EAVES);
};

/** The main roof, from the eaves to the ridge and a body's height above it. */
export const mainRoof = (): Area => box(MAIN_ROOF[0], EAVES + 0.1 - BELOW, MAIN_ROOF[1], MAIN_ROOF[2], RIDGE.y + STOREY, MAIN_ROOF[3]);
