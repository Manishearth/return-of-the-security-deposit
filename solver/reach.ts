// CLI: node --experimental-strip-types solver/reach.ts
//
// Checks how far each memory reaches (Moment.reach, built in src/game/reach.ts
// and next to each moment): every moment has a reach; its walk boxes make one
// connected set; the player arrives inside it (the damage spot's `stand`, with
// a metre of walk round it, and the moment's start vantage); every figure,
// feet and head, is inside walk or seen; every prop that carries lettering or
// a sticker, or whose id names a fact, is inside walk or seen or on the
// commented allow-list below. Then, for the facts that are seen indirectly
// (through a doorway, a window, from the well, from the roof), that the
// standing position is inside walk, that it can be walked to from the
// arrival point, and that the line from the eye to the fact passes the
// house's walls, floors and ceilings only through openings (props, figures,
// the frosted pane and the roof are not modelled: see the report).
//
// The player walks wherever the memory paints in full and a little way into
// its fuzzy edge (src/game/reach.ts `walkable`, FRAY), not only in the walk
// boxes: so "inside walk" below means that, and the walk is flooded as the
// viewer walks it (people, drops and the climbing of ladders included). Facts
// the design shows from one place only (RESTRICTED) are checked against every
// place that wider walk adds to the walk boxes' own: none of them may have a
// clear line to such a fact from outside the place it belongs to.
// Then the present-day house at each stage of the gating (one item opens at a
// time, in the file's order): the next item's damage can be walked to from the
// pavement and touched, and the epilogue's is out of reach until it opens.
// Prints a table and what each moment leaves outside. Exits non-zero on any failure.

import { register } from "node:module";

const HOOK = `
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (e) {
    if (/^\\.{1,2}\\//.test(specifier) && !/\\.[cm]?[jt]s$/.test(specifier)) return next(specifier + ".ts", context);
    throw e;
  }
}`;
register("data:text/javascript," + encodeURIComponent(HOOK));

const { deposit: game } = await import("../src/game/deposit.ts");
const T = await import("../src/game/types.ts");
const H = await import("../src/game/house.ts");
const { Walkways } = await import("../src/viewer/walk.ts");
const { growPoint, growAt } = await import("../src/game/enlarge.ts");
const { FRAY, painted, walkable: feetIn, away } = await import("../src/game/reach.ts");

type Vec = [number, number, number];
type Area = import("../src/game/types.ts").Area;
type Moment = import("../src/game/types.ts").Moment;
type Room = import("../src/game/types.ts").Room;
type Prop = import("../src/game/types.ts").Prop;

let failures = 0;
function ok(cond: boolean, msg: string): void {
  if (cond) console.log(`ok    ${msg}`);
  else {
    failures++;
    console.log(`FAIL  ${msg}`);
  }
}
const note = (msg: string): void => console.log(`note  ${msg}`);

/** The viewer draws at most this many reach boxes (post.ts REACH_MAX). */
const REACH_MAX = 16;
/** Damage in the house is in reach this far from the eye in plan, and this far above or below it (SceneViewer.ts REACH, REACH_UP, REACH_DOWN). */
const HOUSE_REACH = 2.6;
const HOUSE_REACH_UP = 1.9;
const HOUSE_REACH_DOWN = 2.1;
const BODY = 1.7;
const EPS = 1e-6;
const f2 = (v: number): string => v.toFixed(2);
const at = (p: Vec): string => `(${f2(p[0])}, ${f2(p[1])}, ${f2(p[2])})`;

const inside = (a: Area, p: Vec): boolean =>
  p[0] >= a.min[0] - EPS && p[0] <= a.max[0] + EPS && p[1] >= a.min[1] - EPS && p[1] <= a.max[1] + EPS && p[2] >= a.min[2] - EPS && p[2] <= a.max[2] + EPS;
const inAny = (list: Area[], p: Vec): boolean => list.some((a) => inside(a, p));
const touch = (a: Area, b: Area): boolean => [0, 1, 2].every((i) => a.min[i] <= b.max[i] + EPS && b.min[i] <= a.max[i] + EPS);

// ---------------------------------------------------------------- what counts as a fact

/** Props built into every scene by houseFixtures (stairs, hooks, the fridge): furniture, unless lettered. */
const FIXTURES = new Set<string>(
  [{}, { hatch: true }, { garden: false }, { now: true }, { basementDoor: "none" as const }, { clock: "0:00" }]
    .flatMap((o) => H.houseFixtures(o).map((p) => p.id)),
);
const lettered = (p: Prop): boolean => !!(p.text || p.mark || p.cells || p.wedding);
/** Words in prop ids that name a fact in docs/design.md (an object the Facts list, or part of one). */
const FACT_ID = /sticker|badge|^post-|parcel|photo|calendar|roster|rota|^sheet-|banner|poster|card|slip|notice|envelope|letter|plate|key|ring|sketchbook|jar|binder|phone|shelf|^box|tin$|-tin|bag|helmet|knitting|scarf|necklace|bead|arch|wardrobe|sock|torch|sleeping|toolbox|lolly|marker|umbrella|clock|door|tag|screen|truck|kiln|wheel|^die-|lighter|tray|vest|wine|mattress|pizza|overalls|raincoat|pencil|tape|plank|saw|drill|agreements|strip|visor|carrier|pancake|foil|spatula|griddle|kiss|ladder|rope|engine|smoke|gouge|lamp|hem|map|candle|paw|flour|spray|glove|hook$|pane|glazed|handprint|mug|keys|rota/;
const isFact = (p: Prop): boolean => lettered(p) || (!FIXTURES.has(p.id) && FACT_ID.test(p.id));

/**
 * Props that match the test above but are furniture of the wider house or
 * carried-over set dressing, not facts of this moment (checked by hand
 * against docs/design.md). Keyed by moment; an entry is an id or an id prefix
 * ending in "*".
 */
const ALLOW: Record<string, Record<string, string>> = {
  m1: {
    "front-door": "folded right back against the outside wall beside the porch for the move, seen from the porch; not a fact of 1",
  },
  m10a: {
    "arch-*": "the arch standing on the lawn by the pergola, carried over from 10; 10a's Facts are the shed and the four people at its door",
    sawdust: "sawdust on the grass where the arch was put up, carried over from 10; not a fact of 10a (nor of 10)",
  },
  m11: {
    "engine-*": "the fire engine behind its nose (bumper, lights, windscreen), which is inside; the Fact is only the nose in the drive",
  },
  m12: {
    "shed-door": "the shed door lying on the far lawn after 10a, set dressing for the garden; not a fact of 12",
    "shed-hinge": "its hinge, as above",
    "fence-down-*": "the side fence as the truck left it in 11 (its panel pressed flat), set dressing for the garden; not a fact of 12",
  },
  m13: {
    "fence-down-*": "the side fence as the truck left it in 11, behind the house, seen only by walking up the drive; not a fact of 13",
  },
};
const allowed = (m: string, id: string): string | undefined => {
  for (const [k, why] of Object.entries(ALLOW[m] ?? {})) if (k.endsWith("*") ? id.startsWith(k.slice(0, -1)) : id === k) return why;
  return undefined;
};

// ---------------------------------------------------------------- indirect facts and where they are seen from

interface Witness {
  /** What is seen. */
  fact: string;
  /** Feet of the one looking. */
  feet: Vec;
  /** Eye above the feet (default the standing eye). */
  eye?: number;
  /** A prop id (its centre), a figure's face (its position plus `up`), or a point. */
  target: string | { face: string; up: number } | Vec;
}

const B = (h: number): number => H.BASEMENT + h;
const WITNESSES: Record<string, Witness[]> = {
  m1: [
    { fact: "wedding photograph, from the foot of the stairs", feet: [4.3, 0, 9.55], target: "wedding-photo" },
    { fact: "J. BRANDT post from the airline (printed sender)", feet: [3.7, 0, 9.7], target: "post-brandt" },
    { fact: "the gold star on the binder's cover, from the newcomer's side", feet: [3.9, 0, 5.0], target: "binder-front" },
    { fact: "the gold star on the binder's cover, from the gallery", feet: [4.0, H.S, 4.95], target: "binder-front" },
    { fact: "the cat on the stairs", feet: [4.3, 0, 9.55], target: { face: "cat", up: 0.3 } },
  ],
  m2: [
    { fact: "inside the wardrobe through its back: the face in the hood", feet: [1.3, 0, 6.6], target: { face: "grey", up: 0.6 } },
    { fact: "inside the wardrobe: the torch", feet: [1.3, 0, 6.6], target: "wardrobe-torch" },
  ],
  g1: [
    { fact: "the party notes behind the game screen, from the DM's side of the table", feet: [0.86, 0, 1.79], target: "roster" },
    { fact: "the handprint on the back of the gown, from behind the screen", feet: [1.05, 0, 0.95], target: { face: "olive", up: 1.2 } },
  ],
  g2: [
    { fact: "the party notes still behind the game screen, from the DM's side of the table", feet: [1.1, 0, 1.6], target: "roster" },
    { fact: "the airline uniform (cap with silver wings) in the hall doorway", feet: [2.4, 0, 2.4], target: { face: "sky", up: 1.6 } },
    { fact: "the aeroplane sticker on the roller bag", feet: [1.9, 0, 3.6], target: "roller-bag" },
  ],
  m3: [
    { fact: "sock prints leading out to the hall", feet: [0.9, 0, -0.4], target: "sock-print-9" },
    // The planner is 1.2 by 0.8 m, its lettering about 4 cm: read standing at the counter under it.
    { fact: "the calendar, week 3, read at the counter under it", feet: [-0.9, 0, -0.25], target: "calendar" },
    { fact: "the calendar on its wall, from the kitchen door", feet: [0.9, 0, -0.4], target: "calendar" },
    { fact: "the bin rota on the fridge", feet: [0.9, 0, -1.2], target: "bin-rota" },
    { fact: "the house agreements, rules 4 and 7 among the nine", feet: [2.3, 0, -0.25], target: "agreements" },
  ],
  m4: [{ fact: "the one in the doorway, hands over mouth", feet: [-0.45, 0, -0.75], target: { face: "yellow", up: 1.4 } }],
  m5: [
    { fact: "the figure at the sunroom window above", feet: [0.5, 0, -6.1], target: { face: "green", up: 1.15 } },
    { fact: "the oven clock, through the kitchen window", feet: [-0.85, 0, -4.3], target: "oven-clock" },
  ],
  m6: [
    { fact: "rust overalls on the hook, from the paving", feet: [0.9, 0, -6.6], target: "overalls" },
    { fact: "yellow raincoat on the hook, from the paving", feet: [0.9, 0, -6.6], target: "raincoat" },
    { fact: "the bearded head, from the paving", feet: [0.9, 0, -6.6], target: { face: "rust", up: 1.6 } },
    { fact: "the curly head, from the paving", feet: [0.9, 0, -6.6], target: { face: "yellow", up: 1.45 } },
    { fact: "the arch drawing in the sketchbook, crouched in the well", feet: [1.4, H.WELL, -3.3], eye: 0.8, target: "sketchbook-page" },
    { fact: "the tape measure on the plank, crouched in the well", feet: [1.4, H.WELL, -3.3], eye: 0.8, target: "tape-case" },
    { fact: "the pencil behind the bearded one's ear, crouched in the well", feet: [1.4, H.WELL, -3.3], eye: 0.8, target: "pencil" },
  ],
  m7: [
    { fact: "J. ABERNATHY post at the pantry room door", feet: [3.9,0,6.65], target: "pantry-post-address" },
    { fact: "the calendar, week 4, read at the counter under it (across the hall and into the kitchen)", feet: [-0.9, 0, -0.25], target: "calendar" },
    { fact: "the calendar on its wall, seen from the hall at the kitchen door", feet: [3.6, 0, -0.05], target: "calendar" },
    { fact: "the calendar on its wall, seen (too far to read) from the far side of the living room", feet: [8.6, 0, -0.1], target: [-1.95, 1.6, -0.25] },
    { fact: "the patio view on the phone", feet: [7.75, 0, 1.15], target: "phone-screen" },
  ],
  m8: [
    { fact: "the BASEMENT key tag, from the front hall", feet: [3.45, 0, 8.0], target: "key-tag" },
    { fact: "the BASEMENT key tag, from the gallery", feet: [3.6, H.S, 5.0], target: "key-tag" },
    { fact: "the drag marks starting inside the big bedroom", feet: [3.9, H.S, 2.4], target: "drag-0-a" },
    { fact: "post at the big bedroom door", feet: [4.3, H.S, 3.0], target: "post-bigbed-1" },
    { fact: "M. ZHAO post at the sunroom door", feet: [4.3, H.S, -1.0], target: "post-zhao-0" },
    { fact: "the Adeyemis' wedding photograph", feet: [3.6, H.S, 2.6], target: "adeyemi-photo" },
    { fact: "the two parcels", feet: [4.2, H.S, 1.6], target: "parcel-remi" },
  ],
  m9: [
    { fact: "'& B' on the arch, from behind the sheet", feet: [-1.8, H.BASEMENT, 0.3], target: "arch-head-s" },
    { fact: "'20' on the arch, from behind the sheet", feet: [-1.8, H.BASEMENT, 0.3], target: "arch-rail-n" },
    { fact: "the hospital staff ID", feet: [2.2, H.BASEMENT, 0.3], target: "badge" },
    { fact: "I. BELTRÃN post inside the door", feet: [2.2, H.BASEMENT, 1.25], target: "post-ignacio-0" },
    { fact: "the wall clock", feet: [0.5, H.BASEMENT, -0.8], target: "wall-clock" },
  ],
  m10: [
    { fact: "the card in the hand on the ridge, from the roof", feet: [1.62, H.RIDGE.y, -1.85], target: "roof-card" },
    { fact: "the kiss, through the shed window", feet: [-1.1, 0, -8.3], target: "kiss-a-head" },
    { fact: "the figure on the ridge, from the back of the garden", feet: [2.1, 0, -10.6], target: { face: "grey", up: 0.6 } },
    { fact: "the notice slip", feet: [4.35, 0, -7.1], target: "notice-slip" },
    { fact: "the arch drawing in the sketchbook", feet: [4.7, 0, -6.2], target: "sketchbook-page" },
  ],
  m10a: [
    { fact: "the potter's wheel's chilli sticker, through the doorway", feet: [-2.8, 0, -7.0], target: "wheel-sticker" },
    { fact: "the kiln, through the doorway", feet: [-2.8, 0, -7.0], target: "kiln-body" },
    { fact: "the shelf of dice, through the doorway", feet: [-2.8, 0, -7.0], target: "die-1-3" },
  ],
  m11: [
    { fact: "the card handed to the firefighter", feet: [11.2, 0, -3.25], target: "company-card" },
    { fact: "LINDQVIST WOODWORKS on the truck's open door, from the drive", feet: [10.08, 0, -4.0], target: "truck-door-r" },
    { fact: "LINDQVIST WOODWORKS on the truck's far door, from the top of the drive", feet: [10.4, 0, -11.36], target: "truck-door-l" },
    { fact: "the driver at the wheel looking back through the rear window, from the lawn", feet: [5.28, 0, -10.0], target: { face: "yellow", up: 0.7 } },
    { fact: "the fire engine's nose where the truck stood, from the top of the drive", feet: [10.4, 0, -11.36], target: "engine-bumper" },
    { fact: "the arch dragged clear by the bearded one, from the lawn", feet: [5.12, 0, -3.52], target: { face: "rust", up: 1.4 } },
    { fact: "the grass scored where the arch was dragged, from the lawn", feet: [5.12, 0, -3.52], target: "arch-drag-0" },
    { fact: "the climber on the east wing roof, from the garden", feet: [7.3, 0, -5.1], target: { face: "red", up: 1.2 } },
    { fact: "the boy on the roof, from the garden", feet: [6.0, 0, -5.4], target: { face: "grey", up: 0.6 } },
  ],
  m12: [
    { fact: "the calendar, week 7, read at the counter under it", feet: [-0.9, 0, -0.25], target: "calendar" },
    { fact: "the calendar on its wall, seen from the kitchen side of the glazed doorway", feet: [0.9, 0, -0.25], target: "calendar" },
    { fact: "the elbow through the pane, from the east", feet: [2.88, 0, 1.3], target: "glazed-crack-0" },
    { fact: "the ring held out", feet: [1.1, 0, 0.95], target: "wedding-ring" },
    { fact: "the chilli on the necklace's clay tag, held out over the table corner", feet: [0.6, 0, 2.2], target: "necklace-tag" },
    { fact: "the die knitted into the scarf's end in the long-haired figure's fist", feet: [1.5, 0, 2.3], target: "scarf-end" },
    { fact: "the arch tilted through the French windows", feet: [-0.7, 0, 4.1], target: { face: "rust", up: 1.4 } },
  ],
  m13: [
    { fact: "the photo strip in the estate's visor", feet: [9.05, 0, 13.0], target: "photo-strip" },
    { fact: "the eleven numbered key tags, from the porch", feet: [4.0, 0, 11.45], target: "key-tag-6" },
    { fact: "the die sticker on the game screen in the camper's back window, from the pavement", feet: [1.4, 0, 17.9], target: "game-screen-sticker" },
    { fact: "& ABERNATHY on the truck door", feet: [4.35, 0, 12.05], target: "truck-cab-door-r-paint" },
    { fact: "the jar belted into the small car, through its open kerb-side door", feet: [7.9, 0, 17.8], target: "new-jar-lid" },
  ],
  m14: [
    { fact: "the HOLD notice", feet: [-0.7, H.BASEMENT, 0.95], target: "hold-notice" },
    { fact: "I. BELTRÃN's envelope", feet: [-0.55, H.BASEMENT, -0.6], target: "envelope-6" },
    { fact: "the brass plate", feet: [1.7, H.BASEMENT, 0.15], target: "brass-plate" },
    // The poster is 0.48 by 0.68 m, its lettering about 2 cm: read standing in front of it.
    { fact: "rule 7 on the basement poster", feet: [-1.25, H.BASEMENT, -2.25], target: "agreements-basement" },
  ],
};

/**
 * Facts docs/design.md shows from one place only, or only close to: `from` says whether a place (feet) is that
 * place. Checked against the places the fuzzy edge adds to the walk (the walk boxes' own places are the design's).
 */
interface Restricted {
  fact: string;
  target: Witness["target"];
  from: (feet: Vec, target: Vec, rooms: Room[]) => boolean;
  /** The way the fact faces, in plan, if it is seen from one side only (the back of a gown, a gap in a back panel). */
  side?: (m: Moment) => [number, number];
}
const room = (id: string) => (p: Vec, _t: Vec, rooms: Room[]): boolean => roomOf(rooms, p) === id;
/** The way a figure's back faces, in plan (facing is clockwise from north, -z). */
const backOf = (face: string) => (m: Moment): [number, number] => {
  const f = m.figures.find((g) => g.face === face)!;
  const t = (f.facing * Math.PI) / 180;
  return [-Math.sin(t), Math.cos(t)];
};
const RESTRICTED: Record<string, Restricted[]> = {
  m2: [
    // "From inside the room only, through a gap in the wardrobe's back panel."
    { fact: "the torch in the wardrobe, from the pantry room only", target: "wardrobe-torch", from: room("pantry"), side: () => [-1, 0] },
    { fact: "the face in the hood, from the pantry room only", target: { face: "grey", up: 0.6 }, from: room("pantry"), side: () => [-1, 0] },
  ],
  g1: [
    // "From behind the game screen only": the back of Theo's gown, from his side of the screen.
    { fact: "the handprint on the gown, from behind the screen only", target: { face: "olive", up: 1.2 }, from: (p, t) => p[2] < t[2], side: backOf("olive") },
  ],
  m6: [
    // "Only from down in the window well."
    ...["sketchbook-page", "tape-case", "pencil"].map((id): Restricted => ({ fact: `${id}, from the well only`, target: id, from: (p) => p[1] < -0.5 })),
  ],
  m9: [
    // "From behind the sheet only."
    { fact: "'& B' on the arch, from behind the sheet only", target: "arch-head-s", from: () => false },
    { fact: "'20' on the arch, from behind the sheet only", target: "arch-rail-n", from: () => false },
  ],
  m10: [
    // "his card is read from the roof itself": from the ground it is too far up to read.
    { fact: "the card in the hand on the ridge, from the roof only", target: "roof-card", from: (p, t) => p[1] > H.S + H.UP || Math.hypot(p[0] - t[0], p[1] + T.EYE_HEIGHT - t[1], p[2] - t[2]) > 4 },
  ],
};

/**
 * Lettering lying flat behind something standing on the same table, read only from its own side ("the player has to
 * come round the back of the screen"): from every place the player can walk to, on the other side (in z) of the
 * first of `screens` and within `read` metres of it, one of the screens' boxes (turned as they are: a game screen's
 * middle panel and its two wings) must cross the line from the eye to its middle and to each corner of its lettering. People
 * and the lamp are not modelled, so this errs strict. `read`: the party list's names are about 1.7 cm high (legible to about 1.1 m); 1.8 m is kept, which errs strict.
 */
interface Screened { fact: string; target: string; screens: string[]; read: number }
const NOTES: Screened = { fact: "the party notes behind the game screen", target: "roster", screens: ["game-screen", "game-screen-wing-w", "game-screen-wing-e"], read: 1.8 };
const SCREENED: Record<string, Screened[]> = { g1: [NOTES], g2: [NOTES] };

/** Whether the segment from a to b passes through a prop's box, turned as it is (Prop.turn, about its centre). */
function crossesProp(a: Vec, b: Vec, p: Prop): boolean {
  const t = (-(p.turn ?? 0) * Math.PI) / 180;
  const c = p.position;
  // Into the box's own frame: undo the turn about its centre.
  const local = (q: Vec): Vec => {
    const [dx, dz] = [q[0] - c[0], q[2] - c[2]];
    return [c[0] + dx * Math.cos(t) - dz * Math.sin(t), q[1], c[2] + dx * Math.sin(t) + dz * Math.cos(t)];
  };
  return crosses(local(a), local(b), c, p.size);
}

/** Whether the segment from a to b passes through an axis-aligned box (centre c, size s). */
function crosses(a: Vec, b: Vec, c: Vec, s: Vec): boolean {
  let t0 = 0;
  let t1 = 1;
  for (let i = 0; i < 3; i++) {
    const d = b[i] - a[i];
    const lo = c[i] - s[i] / 2;
    const hi = c[i] + s[i] / 2;
    if (Math.abs(d) < 1e-9) {
      if (a[i] < lo || a[i] > hi) return false;
      continue;
    }
    let u = (lo - a[i]) / d;
    let v = (hi - a[i]) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u);
    t1 = Math.min(t1, v);
    if (t0 > t1) return false;
  }
  return true;
}

/** A flat prop's middle and the four corners of the lettering on its top (85% of it each way), turned as it is. */
function topPoints(p: Prop): Vec[] {
  const t = ((p.turn ?? 0) * Math.PI) / 180;
  const y = p.position[1] + p.size[1] / 2;
  const k = 0.85;
  const out: Vec[] = [[p.position[0], y, p.position[2]]];
  for (const [u, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const [du, dw] = [(k * u * p.size[0]) / 2, (k * w * p.size[2]) / 2];
    out.push([p.position[0] + du * Math.cos(t) - dw * Math.sin(t), y, p.position[2] + du * Math.sin(t) + dw * Math.cos(t)]);
  }
  return out;
}

/** Where a witness's target is in moment `m`. */
function targetOf(m: Moment, t: Witness["target"]): Vec | null {
  if (typeof t === "string") return m.props.find((p) => p.id === t)?.position ?? null;
  if (Array.isArray(t)) return growAt(m.id, t);
  const f = m.figures.find((g) => g.face === t.face);
  return f ? [f.position[0], f.position[1] + t.up, f.position[2]] : null;
}

// ---------------------------------------------------------------- sightlines through the house

/** Why the segment from `a` to `b` is blocked by a wall, floor or ceiling of the house (openings let it through), or null. */
function blocked(rooms: Room[], a: Vec, b: Vec): string | null {
  const lerp = (t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  for (const r of rooms) {
    const y = r.y ?? 0;
    const [x0, z0] = r.min;
    const [x1, z1] = r.max;
    for (const w of (r.walls ?? "nsew").split("") as ("n" | "s" | "e" | "w")[]) {
      const alongX = w === "n" || w === "s";
      const fixed = w === "n" ? z0 : w === "s" ? z1 : w === "w" ? x0 : x1;
      const i = alongX ? 2 : 0;
      if ((a[i] - fixed) * (b[i] - fixed) >= 0) continue;
      const p = lerp((fixed - a[i]) / (b[i] - a[i]));
      const along = alongX ? p[0] : p[2];
      if (along <= (alongX ? x0 : z0) || along >= (alongX ? x1 : z1)) continue;
      const h = p[1] - y;
      if (h <= 0 || h >= r.height) continue;
      const gap = (r.openings ?? []).some((o) => o.wall === w && along > o.from && along < o.to && h > (o.bottom ?? 0) && h < (o.top ?? 2.1));
      if (!gap) return `${r.id}'s ${w} wall at ${at(p)}`;
    }
    const planes: [string, number, ReturnType<typeof T.floorRects>][] = [["floor", y, T.floorRects(r)]];
    if (!r.sky) planes.push(["ceiling", y + r.height, T.ceilingRects(r)]);
    for (const [name, py, rects] of planes) {
      if ((a[1] - py) * (b[1] - py) >= 0) continue;
      const p = lerp((py - a[1]) / (b[1] - a[1]));
      if (rects.some(([rx0, rz0, rx1, rz1]) => p[0] > rx0 && p[0] < rx1 && p[2] > rz0 && p[2] < rz1)) return `${r.id}'s ${name} at ${at(p)}`;
    }
  }
  return null;
}

// ---------------------------------------------------------------- walking

/**
 * Where the player can get to on foot from `from`, inside the reach: a flood over a 0.25 m grid, and up every ladder
 * whose foot it comes to. `fray` 0 and walk boxes only: the walk as it was before the fuzzy edge was walkable.
 */
function walkable(m: Moment, from: Vec, ways = new Walkways(m)): Vec[] {
  const STEP = 0.25;
  const seen = new Set<string>();
  const out: Vec[] = [];
  // Keyed finer than the step: a step that slides along something lands between the grid points, and must not take the
  // place of the grid point next to it (the walk would then depend on the order it was explored in).
  const key = (p: Vec): string => `${Math.round((p[0] * 2) / STEP)},${Math.round((p[2] * 2) / STEP)},${Math.round(p[1] * 4)}`;
  const queue: Vec[] = [from];
  seen.add(key(from));
  while (queue.length && out.length < 100000) {
    const p = queue.shift()!;
    out.push(p);
    for (const [i, l] of ways.ladders.entries()) {
      const base = ways.onLadder(i, 0);
      if (Math.hypot(p[0] - base.x, p[2] - base.z) > 0.45 || Math.abs(p[1] - base.foot) > 0.3) continue;
      for (let s = 0.25; s < l.reach + 0.25; s += 0.25) {
        const at = { ...base, climb: { ladder: i, s: 0 } };
        ways.climb(at, Math.min(s, l.reach));
        const q: Vec = [at.x, at.foot, at.z];
        const k = key(q);
        if (seen.has(k)) continue;
        seen.add(k);
        // Up the ladder is somewhere to look from; walking on from it starts only where it lets the player off.
        if (at.climb) out.push(q);
        else queue.push(q);
      }
    }
    for (const [dx, dz] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) {
      const s = { x: p[0], z: p[2], foot: p[1] };
      const moved = ways.move(s, dx, dz, BODY);
      if (moved < STEP * 0.5) continue;
      const q: Vec = [s.x, s.foot, s.z];
      const k = key(q);
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push(q);
    }
  }
  return out;
}
const reached = (nodes: Vec[], p: Vec): boolean => nodes.some((q) => Math.hypot(q[0] - p[0], q[2] - p[2]) < 0.4 && Math.abs(q[1] - p[1]) < 0.35);
/** How near the walk from the stand comes to `p`, for a failure message. */
const nearest = (nodes: Vec[], p: Vec): string => {
  let best: [number, Vec] | null = null;
  for (const q of nodes) {
    const d = Math.hypot(q[0] - p[0], q[2] - p[2]) + Math.abs(q[1] - p[1]);
    if (!best || d < best[0]) best = [d, q];
  }
  return best ? `${f2(best[0])} m from ${at(best[1])}` : "nowhere";
};

/** Which room's floor a spot is on (all of outdoors counts as one place, there being no walls between). */
function roomOf(rooms: Room[], p: Vec): string | null {
  const r = rooms.find((q) => Math.abs((q.y ?? 0) - p[1]) < 0.45 && T.floorRects(q).some(([x0, z0, x1, z1]) => p[0] >= x0 && p[0] <= x1 && p[2] >= z0 && p[2] <= z1));
  return r ? (r.sky ? "outdoors" : r.id) : null;
}

/**
 * Walking out from `stand` a metre in each of 16 directions, ignoring the
 * reach: the first spot outside the walk that is still in the stand's own room
 * (a failure), and the nearest one through a doorway into another room (the
 * memory's edge at that doorway, which is allowed).
 */
function margin(m: Moment, stand: Vec): { fail?: string; edge?: string } {
  const free = new Walkways({ ...m, reach: undefined });
  const walk = m.reach!.walk;
  const home = roomOf(m.rooms, stand);
  let edge: [number, string] | null = null;
  for (let k = 0; k < 16; k++) {
    const t = (k / 16) * Math.PI * 2;
    const s = { x: stand[0], z: stand[2], foot: stand[1] };
    for (let d = 0; d < 20; d++) {
      const moved = free.move(s, Math.cos(t) * 0.05, Math.sin(t) * 0.05, BODY);
      if (moved < 0.01) break;
      const p: Vec = [s.x, s.foot, s.z];
      if (inAny(walk, p)) continue;
      const dist = Math.hypot(s.x - stand[0], s.z - stand[2]);
      const where = `${f2(dist)} m out towards ${Math.round((t * 180) / Math.PI)} degrees, at ${at(p)} in ${roomOf(m.rooms, p)}`;
      if (roomOf(m.rooms, p) === home) return { fail: where };
      if (!edge || dist < edge[0]) edge = [dist, where];
      break;
    }
  }
  if (!moves(free, stand)) {
    // Something solid stands on the stand in this moment, so nobody walks out of it: check the floor round it instead.
    for (let dx = -1; dx <= 1 + EPS; dx += 0.1) {
      for (let dz = -1; dz <= 1 + EPS; dz += 0.1) {
        const p: Vec = [stand[0] + dx, stand[1], stand[2] + dz];
        if (Math.hypot(dx, dz) <= 1 + EPS && roomOf(m.rooms, p) === home && !inAny(walk, p)) return { fail: `the floor at ${at(p)}` };
      }
    }
  }
  return edge ? { edge: edge[1] } : {};
}

/** Whether a player at `p` can take a step in any direction. */
function moves(ways: InstanceType<typeof Walkways>, p: Vec): boolean {
  return [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]].some(([dx, dz]) => ways.move({ x: p[0], z: p[2], foot: p[1] }, dx, dz, BODY) > 0.05);
}

// ---------------------------------------------------------------- the checks

const spots = new Map(game.house.spots.map((s) => [s.item, s]));
const moments = game.chapters.flatMap((c) => c.items).filter(T.built) as Moment[];

interface Row { id: string; area: number; boxes: number; figures: number; letteredIn: number; letteredAll: number }
const rows: Row[] = [];
const outside: Record<string, string[]> = {};

for (const m of moments) {
  console.log(`\n---- ${m.id}: ${m.item}`);
  const left: string[] = (outside[m.id] = []);
  const r = m.reach;
  ok(!!r && r.walk.length > 0, `${m.id} has a reach with walk boxes`);
  if (!r) continue;
  const walk = r.walk;
  const all = painted(r);
  /** Feet where the player may stand: anywhere painted, and FRAY into the fuzz past it. */
  const inWalk = (p: Vec): boolean => feetIn(all, p[0], p[1], p[2]);
  ok(all.length <= REACH_MAX, `${m.id}: ${walk.length} walk and ${(r.seen ?? []).length} seen boxes, at most ${REACH_MAX}`);
  ok(all.every((a) => [0, 1, 2].every((i) => a.min[i] < a.max[i])), `${m.id}: every box has min below max`);

  // One connected set of walk boxes.
  const group = walk.map((_, i) => i);
  const find = (i: number): number => (group[i] === i ? i : (group[i] = find(group[i])));
  for (let i = 0; i < walk.length; i++) for (let j = i + 1; j < walk.length; j++) if (touch(walk[i], walk[j])) group[find(i)] = find(j);
  ok(new Set(walk.map((_, i) => find(i))).size === 1, `${m.id}: walk boxes overlap into one connected set`);

  // Arriving.
  const spot = spots.get(m.id);
  ok(!!spot, `${m.id} has a damage spot`);
  if (spot) {
    ok(inAny(walk, spot.stand), `${m.id}: the damage spot's stand ${at(spot.stand)} is inside walk`);
    const short = margin(m, spot.stand);
    ok(!short.fail, `${m.id}: a metre of walk round the stand in its own room${short.fail ? ` (not ${short.fail})` : ""}`);
    if (short.edge) note(`${m.id}: the memory's edge is at a doorway within a metre of the stand: ${short.edge}`);
  }
  const start = m.vantages.find((v) => v.id === m.start)!;
  const startFeet: Vec = [start.position[0], start.position[1] - (start.eye ?? T.EYE_HEIGHT), start.position[2]];
  ok(inAny(walk, startFeet), `${m.id}: the start vantage "${m.start}" ${at(startFeet)} is inside walk`);

  // Figures, feet and head.
  for (const f of m.figures) {
    const head: Vec = [f.position[0], f.position[1] + 1.5, f.position[2]];
    ok(inAny(all, f.position) && inAny(all, head), `${m.id}: figure ${f.face} at ${at(f.position)} is inside, feet and head`);
  }

  // Facts on props.
  const facts = m.props.filter(isFact);
  let lin = 0;
  for (const p of facts) {
    const within = inAny(all, p.position);
    if (within) {
      if (lettered(p)) lin++;
      continue;
    }
    const why = allowed(m.id, p.id);
    left.push(`${p.id}${lettered(p) ? " (lettered)" : ""}${why ? `: allowed, ${why}` : ""}`);
    ok(!!why, `${m.id}: ${p.id} at ${at(p.position)} is inside walk or seen${why ? " (allow-listed)" : ""}`);
  }

  // Vantages: offered only inside the memory, and how each is reached.
  // Walk from the stand, or from the start vantage if the moment has something solid standing on the stand.
  // There are no markers to jump by: the player walks from where they arrive (the stand, or the start vantage), so
  // the two must be one walkable place, and every vantage inside the walk, and every place a fact is seen from, must
  // be reachable on foot from them.
  const nodes = spot ? walkable(m, spot.stand) : walkable(m, startFeet);
  ok(nodes.length >= 5, `${m.id}: the player can walk from the stand${spot ? ` ${at(spot.stand)}` : ""} (${nodes.length} places)`);
  ok(reached(nodes, startFeet), `${m.id}: the start vantage "${m.start}" is reachable on foot from the stand`);
  for (const v of m.vantages) {
    const feet: Vec = [v.position[0], v.position[1] - (v.eye ?? T.EYE_HEIGHT), v.position[2]];
    if (!inAny(walk, feet) && !(inWalk(feet) && reached(nodes, feet))) {
      left.push(`vantage "${v.id}" ${at(feet)}: outside walk${inWalk(feet) ? ", out of reach on foot" : ""} (a viewpoint for the solver only)`);
      continue;
    }
    const on = reached(nodes, feet);
    ok(on, `${m.id}: vantage "${v.id}" ${at(feet)} is reachable on foot${on ? "" : ` (the walk comes ${nearest(nodes, feet)})`}`);
  }

  // Ladders: whatever looks climbable is climbed to its top (src/viewer/walk.ts), from the walk.
  const ways = new Walkways(m);
  for (const [i, l] of ways.ladders.entries()) {
    const top = ways.onLadder(i, l.reach);
    const feet: Vec = [top.x, top.foot, top.z];
    const on = reached(nodes, feet);
    ok(on, `${m.id}: the ${l.id} is climbed from the walk to feet at ${at(feet)}${l.reach < l.length ? `, ${f2(l.top[1])} m its top, nowhere to step off` : ""}${on ? "" : ` (the walk comes ${nearest(nodes, feet)})`}`);
  }

  // Indirect facts.
  for (const plan of WITNESSES[m.id] ?? []) {
    // Written in plan metres: the one looking stands where the house put that spot; a point looked at moves with
    // what it is on (src/game/enlarge.ts).
    const w: Witness = { ...plan, feet: growPoint(plan.feet), target: Array.isArray(plan.target) ? growAt(m.id, plan.target) : plan.target };
    const eye: Vec = [w.feet[0], w.feet[1] + (w.eye ?? T.EYE_HEIGHT), w.feet[2]];
    let target: Vec | null = null;
    if (typeof w.target === "string") target = m.props.find((p) => p.id === w.target)?.position ?? null;
    else if (Array.isArray(w.target)) target = w.target;
    else {
      const t = w.target;
      const f = m.figures.find((g) => g.face === t.face);
      target = f ? [f.position[0], f.position[1] + t.up, f.position[2]] : null;
    }
    ok(!!target, `${m.id}: witness target for "${w.fact}" exists`);
    if (!target) continue;
    const why = blocked(m.rooms, eye, target);
    const on = reached(nodes, w.feet);
    ok(inWalk(w.feet) && inAny(all, target) && !why && on,
      `${m.id}: ${w.fact}: from ${at(w.feet)}${on ? "" : `, NOT reachable on foot (the walk comes ${nearest(nodes, w.feet)})`}${why ? `, blocked by ${why}` : ""}${inWalk(w.feet) ? "" : ", standing outside walk"}${inAny(all, target) ? "" : ", target outside reach"}`);
  }

  // What the fuzzy edge adds to the walk boxes' own walk, and whether any of it sees a fact meant for one place only.
  const before = walkable(m, spot ? spot.stand : startFeet, new Walkways({ ...m, reach: { walk } }, 0));
  const near = (list: Vec[], p: Vec, d: number): boolean => list.some((q) => Math.hypot(q[0] - p[0], q[2] - p[2]) < d && Math.abs(q[1] - p[1]) < 0.35);
  const added = nodes.filter((p) => !near(before, p, 0.3));
  const rooms = new Map<string, number>();
  for (const p of added) {
    const where = roomOf(m.rooms, p) ?? (p[1] > H.S + H.UP ? "roof" : "between");
    rooms.set(where, (rooms.get(where) ?? 0) + 1);
  }
  note(`${m.id}: the fuzzy edge adds ${added.length} of ${nodes.length} places${added.length ? `: ${[...rooms].map(([k, n]) => `${k} ${n}`).join(", ")}` : ""}`);
  const edge = added.reduce((d, p) => Math.max(d, away(all, p[0], p[1], p[2])), 0);
  ok(edge <= FRAY + EPS, `${m.id}: no place walked is further than ${FRAY} m into the fuzz (furthest ${f2(edge)} m)`);
  for (const x of RESTRICTED[m.id] ?? []) {
    const target = targetOf(m, x.target);
    ok(!!target, `${m.id}: restricted fact "${x.fact}" exists`);
    if (!target) continue;
    // In sight from outside its place: a clear line through the house (props are not modelled), from the side it
    // faces. A place the walk boxes already gave sees it as near as the design allows; added places must not be nearer.
    const side = x.side?.(m);
    const sees = (p: Vec): number | null => {
      if (x.from(p, target, m.rooms)) return null;
      if (side && (p[0] - target[0]) * side[0] + (p[2] - target[2]) * side[1] <= 0) return null;
      const eye: Vec = [p[0], p[1] + T.EYE_HEIGHT, p[2]];
      return blocked(m.rooms, eye, target) ? null : Math.hypot(eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]);
    };
    const was = Math.min(Infinity, ...before.map(sees).filter((d): d is number => d !== null));
    const nearer = added.filter((p) => (sees(p) ?? Infinity) < was - 0.25);
    ok(!nearer.length, `${m.id}: ${x.fact}: no place the fuzzy edge adds sees it nearer than ${was === Infinity ? "never" : `${f2(was)} m`}${nearer.length ? ` (seen from ${nearer.length}, e.g. ${at(nearer[0])} at ${f2(sees(nearer[0])!)} m)` : ""}`);
  }
  for (const x of SCREENED[m.id] ?? []) {
    const p = m.props.find((q) => q.id === x.target);
    const screens = x.screens.map((id) => m.props.find((q) => q.id === id));
    ok(!!p && screens.every(Boolean), `${m.id}: "${x.fact}" and ${x.screens.join(", ")} exist`);
    if (!p || !screens.every(Boolean)) continue;
    const s = screens[0]!;
    const own = Math.sign(p.position[2] - s.position[2]);
    const points = topPoints(p);
    // Every place walked (the fuzzy edge's too) on the players' side, near enough to read it, has the screen in the way.
    const open = nodes.filter((q) => {
      if (Math.sign(q[2] - s.position[2]) === own) return false;
      const eye: Vec = [q[0], q[1] + T.EYE_HEIGHT, q[2]];
      return points.some((t) => Math.hypot(eye[0] - t[0], eye[1] - t[1], eye[2] - t[2]) <= x.read && !blocked(m.rooms, eye, t) && !screens.some((w) => crossesProp(eye, t, w!)));
    });
    const near = nodes.filter((q) => Math.sign(q[2] - s.position[2]) === own && Math.hypot(q[0] - p.position[0], q[2] - p.position[2]) <= x.read);
    ok(!open.length && near.length > 0, `${m.id}: ${x.fact}: read within ${x.read} m only from its own side of the screen (${near.length} places there)${open.length ? `; also from ${open.length} on the other side, e.g. ${at(open[0])}` : ""}`);
  }

  // The table.
  const cells = new Set<string>();
  for (const a of walk) {
    const level = Math.round((a.min[1] + 0.25) * 10);
    for (let x = Math.ceil(a.min[0] * 10 - EPS); x < a.max[0] * 10 - EPS; x++) {
      for (let z = Math.ceil(a.min[2] * 10 - EPS); z < a.max[2] * 10 - EPS; z++) cells.add(`${x},${z},${level}`);
    }
  }
  rows.push({
    id: m.id, area: cells.size / 100, boxes: all.length, figures: m.figures.length,
    letteredIn: lin, letteredAll: facts.filter(lettered).length,
  });
}

// ---------------------------------------------------------------- the present-day house, stage by stage

// Moments open one at a time in the file's order (src/game/state.ts `access`), and the house's stuck doors follow:
// at each stage, from where the game starts (the pavement), the player must be able to walk to the next item's damage.
{
  console.log("\n---- the present-day house: the next item's damage on foot from the pavement, at each stage");
  const S = await import("../src/game/state.ts");
  const st = S.newState(game);
  const floods = new Map<unknown, Vec[]>();
  const flood = (scene: import("../src/game/types.ts").Scene): Vec[] => {
    let nodes = floods.get(scene);
    if (!nodes) {
      const v = scene.vantages.find((x) => x.id === scene.start)!;
      const feet: Vec = [v.position[0], v.position[1] - (v.eye ?? T.EYE_HEIGHT), v.position[2]];
      // The house has no reach; the flood is the walking collision alone.
      nodes = walkable(scene as Moment, feet, new Walkways(scene));
      floods.set(scene, nodes);
      note(`house stage with ${nodes.length} places on foot from the pavement`);
    }
    return nodes;
  };
  /**
   * Where, on foot from the pavement, an item's damage is touched as the viewer allows (SceneViewer REACH, REACH_UP,
   * REACH_DOWN): the focus within reach of the eye, with no wall, floor or ceiling between. Null if nowhere.
   */
  const touchedFrom = (scene: import("../src/game/types.ts").Scene, f: Vec): Vec | null =>
    flood(scene).find((p) => {
      const eye: Vec = [p[0], p[1] + T.EYE_HEIGHT, p[2]];
      const dy = f[1] - eye[1];
      return Math.hypot(f[0] - eye[0], f[2] - eye[2]) <= HOUSE_REACH && dy <= HOUSE_REACH_UP && dy >= -HOUSE_REACH_DOWN && !blocked(scene.rooms, eye, f);
    }) ?? null;
  const focusOf = (scene: import("../src/game/types.ts").Scene, id: string): Vec =>
    scene.damage?.find((d) => d.item === id)?.focus ?? spots.get(id)!.focus;
  for (const item of S.items(game).filter(T.built)) {
    // The epilogue waits for Schedule A as well: until then its damage is behind the padded door.
    if (S.heldUnderCover(game, st, item.id)) {
      const shut = S.houseScene(game, st);
      ok(!touchedFrom(shut, focusOf(shut, item.id)), `${item.id}: out of reach behind its shut door until Schedule A is confirmed`);
      for (const p of game.people) st.confirmed.add(`lease:${p.id}`);
    }
    const next = S.nextItem(game, st);
    ok(next?.id === item.id && S.access(game, st, item.id) === "open", `${item.id} is next and open`);
    const spot = spots.get(item.id);
    ok(!!spot, `${item.id} has a damage spot in the house`);
    if (spot) {
      const scene = S.houseScene(game, st);
      const nodes = flood(scene);
      const f = focusOf(scene, item.id);
      const from = touchedFrom(scene, f);
      ok(!!from, `${item.id}: its damage at ${at(f)} can be walked to from the pavement and touched${from ? ` (from ${at(from)})` : ` (the walk comes ${nearest(nodes, f)})`}`);
      // The stand is where a visit from the file arrives, in the moment; in the house it may be under the furniture.
      if (!reached(nodes, spot.stand)) note(`${item.id}: its stand ${at(spot.stand)} is not itself walkable in the house (the walk comes ${nearest(nodes, spot.stand)})`);
    }
    st.viewed.add(item.id);
  }
}

console.log("\nmoment  walk m2  boxes  figures  lettered props inside");
for (const r of rows) {
  console.log(`${r.id.padEnd(6)}  ${r.area.toFixed(1).padStart(7)}  ${String(r.boxes).padStart(5)}  ${String(r.figures).padStart(7)}  ${r.letteredIn} of ${r.letteredAll}`);
}
console.log("\nLeft outside each memory:");
for (const [id, list] of Object.entries(outside)) {
  console.log(`  ${id}: ${list.length ? "" : "nothing"}`);
  for (const s of list) console.log(`    ${s}`);
}

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
