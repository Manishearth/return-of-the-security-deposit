// Game data model. Nothing in this folder may import from the viewer or the
// notebook UI: moments are plain data so the renderer can be swapped (2D
// tableau, cutout diorama, full meshes) without touching the puzzle.

export type Id = string;

/** Metres. x = east, y = up, z = south. */
export type Vec3 = [x: number, y: number, z: number];

/** Causes on the damage form that are not a tenant. */
export const PET = "pet";
export const GUEST = "guest";
export const WEAR = "wear";
export const OTHER_CAUSES: [Id, string][] = [
  [PET, "pet"],
  [GUEST, "guest or unauthorized occupant"],
  [WEAR, "normal wear and tear"],
];

/** A line on the lease. Only the name and move-in date are ever shown. */
export interface Person {
  id: Id;
  /** As on the lease: initial and surname, "M. Okafor". */
  name: string;
  /** As printed: "Apr 6, 2024". */
  movedIn: string;
}

/**
 * Cheap silhouette and pattern cues for grey-box cutouts, so colour is never
 * the only thing that tells two people apart (see docs/art-brief.md).
 */
export type Cue =
  | "wrap" | "ribs" | "beard" | "bib" | "bun" | "glasses" | "apron" | "puff" | "stripes"
  | "cap" | "dots" | "round" | "buzz" | "print" | "shaggy" | "headphones" | "topstitch"
  | "long" | "cloak" | "braid" | "piping" | "pillbox" | "neckscarf" | "bob" | "zigzag"
  | "helmet" | "toggles" | "hood" | "firehelmet" | "bands" | "clay" | "wings"
  // Clothing that only some moments use (see Figure.dress).
  | "harness" | "rope" | "flour" | "handprint"
  // Curly hair (Jules, Pip); a denim vest over a T-shirt; a T-shirt only, in a pale tint of the face colour;
  // a rainbow sticker on the bike helmet; an open mouth; laughing (eyes shut, mouth open); sawdust on the knees.
  | "curls" | "vest" | "tee" | "rainbow" | "agape" | "laugh" | "knees"
  // Hospital scrubs: short sleeves, V neck, chest pocket.
  | "scrubs";

/**
 * A recognisable body, drawn the same in every moment. The player never sees
 * a name or caption for it, only the cutout.
 */
export interface Face {
  /** Opaque key. Safe to put in the DOM: it says nothing about who this is. */
  id: Id;
  /** Ground truth: person id, PET, GUEST, or another non-tenant id. Never shown. */
  person: Id;
  /** Signature colour of the largest garment. */
  color: string;
  /** Second colour for patterned garments (Kemi's stripes). */
  accent?: string;
  /** Metres: standing height to the top of any hair or headgear, and width. */
  height: number;
  width: number;
  cues: Cue[];
  /** Drawn as a cat seen side-on, and never offered on the lease. */
  cat?: boolean;
}

/** A rectangle on the floor plane: x0, z0, x1, z1. */
export type Rect = [x0: number, z0: number, x1: number, z1: number];

/** An axis-aligned box room. Walls are derived from the footprint. */
export interface Room {
  id: Id;
  /** Footprint corners on the floor plane: [x, z]. */
  min: [x: number, z: number];
  max: [x: number, z: number];
  height: number;
  /** Floor level, for upper storeys. Default 0. */
  y?: number;
  /** Which walls exist, as letters from "nsew". Default all four. */
  walls?: string;
  /** Outdoors: no ceiling. */
  sky?: boolean;
  floor?: string;
  /** Doorways and windows. Everything else on a wall is solid. */
  openings?: Opening[];
  /** Parts of the footprint with no floor (a stairwell, a shed standing on the lawn). */
  floorHoles?: Rect[];
  /** Parts of the footprint with no ceiling. */
  ceilingHoles?: Rect[];
}

/** `r` less every hole, as non-overlapping rectangles. */
export function rectsMinus(r: Rect, holes: Rect[] = []): Rect[] {
  let out: Rect[] = [r];
  for (const [hx0, hz0, hx1, hz1] of holes) {
    const next: Rect[] = [];
    for (const [x0, z0, x1, z1] of out) {
      if (hx0 >= x1 || hx1 <= x0 || hz0 >= z1 || hz1 <= z0) {
        next.push([x0, z0, x1, z1]);
        continue;
      }
      const cx0 = Math.max(x0, hx0);
      const cx1 = Math.min(x1, hx1);
      if (hz0 > z0) next.push([x0, z0, x1, hz0]);
      if (hz1 < z1) next.push([x0, hz1, x1, z1]);
      const mz0 = Math.max(z0, hz0);
      const mz1 = Math.min(z1, hz1);
      if (cx0 > x0) next.push([x0, mz0, cx0, mz1]);
      if (cx1 < x1) next.push([cx1, mz0, x1, mz1]);
    }
    out = next;
  }
  return out;
}

export const floorRects = (room: Room): Rect[] => rectsMinus([room.min[0], room.min[1], room.max[0], room.max[1]], room.floorHoles);
export const ceilingRects = (room: Room): Rect[] => rectsMinus([room.min[0], room.min[1], room.max[0], room.max[1]], room.ceilingHoles);

/** A gap in one wall of a room: a doorway by default, a window with `bottom`. */
export interface Opening {
  /** Which side of the footprint: n = min z, s = max z, w = min x, e = max x. */
  wall: "n" | "s" | "e" | "w";
  /** World coordinates along the wall: x for n/s walls, z for e/w walls. */
  from: number;
  to: number;
  /** Heights above the room floor. Default 0 and door height. */
  bottom?: number;
  top?: number;
}

/**
 * An authored viewpoint (standing or crouched): where a moment starts, and
 * where the solver checks (solver/reach.ts) that a fact is seen from. The
 * player walks; nothing on screen marks a vantage, and every one inside a
 * moment's walk must be reachable on foot from where the player arrives.
 */
export interface Vantage {
  id: Id;
  /** Eye position. */
  position: Vec3;
  /** Initial look direction when arriving here. */
  lookAt: Vec3;
  /** Vantages reachable from this one. */
  links: Id[];
  /** Eye height above the floor. Default EYE_HEIGHT; lower to crouch. */
  eye?: number;
}

export const EYE_HEIGHT = 1.6;

/**
 * A face frozen in a moment: a flat card standing at a fixed facing. Its
 * front is towards `facing`; from behind the player sees its back.
 */
export interface Figure {
  id: Id;
  face: Id;
  /** Feet (or seat, if sitting). */
  position: Vec3;
  /** Degrees clockwise from north (-z) that the figure faces. */
  facing: number;
  /** Seated or crouched: drawn shorter, from `position` up. */
  sitting?: boolean;
  /** Drawn at this fraction of standing height, from `position` up: half-risen, bent over. Overrides `sitting`. */
  height?: number;
  /** Metres of scarf hanging from the knitting needles (Remi's clock). */
  scarf?: number;
  /**
   * The scarf runs on along the ground as props (Remi's knitting trailing behind him): its cast-on end, and the
   * motif knitted into it, are drawn there, not at the end of the scarf from the needles.
   */
  trail?: true;
  /** Replaces the face's cues for this moment: other clothes, a clay handprint. The body cues must be repeated. */
  dress?: Cue[];
  /** Wearing someone else's clothes: the garment colour (and second colour) to draw instead of the face's own. */
  color?: string;
  accent?: string;
}

/**
 * Furniture or anything else in the room. Words are never shown as UI: they
 * are painted on the prop's largest faces and have to be read in the room.
 */
export interface Prop {
  id: Id;
  position: Vec3;
  size: Vec3;
  color?: string;
  /** Degrees clockwise (seen from above) about the prop's vertical axis. */
  turn?: number;
  /** Degrees the prop is turned in its own x-y plane (about its own z, before `turn`): +x end up. Hanging doors. */ cant?: number;
  /**
   * Lettering on the prop. "\n" separates lines, "{acorn}" draws that sticker
   * inline, and a line of "~" is an unreadable smudge.
   */
  text?: string;
  /**
   * Painted paper (public/paper/<name>.webp; its print areas in src/art/paperSheets.ts) laid over the lettered face,
   * read upright as `text` would be; outside its ragged edge nothing is drawn. Until the painting has loaded the face
   * is drawn as without it (`text` and the colour), so `text` should say the same as `print`.
   */
  paper?: string;
  /**
   * What is printed on the paper, by area name. On the party list, `rows` is a line a row, a name then its sticker
   * ("SIR PURL {yarn}"); on the redirected letter, `address` is struck through and `redirect` typed on the label.
   */
  print?: Record<string, string>;
  /** The part of the painting this face shows, [left, top, right, bottom] as fractions (one panel of a screen). */
  paperCrop?: [number, number, number, number];
  /**
   * One sticker or printed picture on the prop, beside the text: "mushroom", "idphoto". Never a house sticker on
   * anything printed by an outside body (post, ID cards): they carry words. Where there is no text and it is one of
   * the house's stickers (src/art/stickers.ts), it is drawn as a small die-cut sticker stuck on the prop: see markAt.
   */
  mark?: string;
  /** Where a sticker `mark` is stuck, and how big it is. */
  markAt?: MarkAt;
  /** Lettering laid out as a grid `cols` wide under `text`; the first row is column headings. */
  cells?: string[];
  cols?: number;
  /** Lettering on one face only: the positive side of the thinnest axis, before `turn`. */
  oneSide?: boolean;
  /** Torn off along the bottom edge. */
  torn?: boolean;
  /** A wedding photograph of these faces, front on, side by side. */
  wedding?: Id[];
  /** Blocks walking. Default: props at least 0.3 m across that reach more than 0.3 m above the floor. */
  solid?: boolean;
  /** Its top can be stood on (stairs, a landing). */
  walk?: boolean;
  /** Part of the present-day evidence of this damage item: touching it opens the moment. */
  damage?: Id;
  /**
   * The inspector's paper tag on a damage item (the label and its string): shown only once the item's moment has been
   * seen, the label numbered; it glints when the item is within reach.
   */
  tag?: boolean;
  /** Not drawn and never in the way: a generous touch area round a small piece of damage. */
  hit?: boolean;
  /**
   * A painted mark lying flat on a surface instead of a box: `size` is its extent, about nothing across the face it
   * lies on. Never solid. Drawn only when painted surfaces are (the card look, any quality but "none").
   */
  decal?: Decal;
  /**
   * The stand-in for a painted mark of this name: drawn until that mark is in place (and wherever marks are not
   * drawn), and kept in the data as it was, solid or not.
   */
  standIn?: string;
  /**
   * Part of a figure's body, drawn as a box for the flat cutouts: a sleeve, a hand, a finger, a shoe, a drop falling
   * from a wet hem. A figure drawn with a body of its own leaves it out. `true`, or which part of whose body: that
   * figure's hand is put here, in the prop's colour if it is not bare (a worn glove). Never an object a figure holds
   * (a bottle, a scarf, the knitting).
   */
  body?: true | BodyPart;
  /**
   * Drawn as this shape instead of a box where shapes are drawn (the card look, unless `?shape=0`): "round", "cylinder",
   * "tote", ... (src/viewer/shapes). The shape is fitted to the box (position, size, turn) and painted in `color`; the
   * box stays the truth for walking, touching and sight, and is what the plain look draws. An unknown name draws the
   * box. Ignored on a prop with `tag`, `hit`, `decal`, `standIn` or `body`. On a prop with `text`, `mark`, `cells` or
   * `wedding` the lettering is still painted flat on the box's faces, so use only a shape that keeps those faces flat
   * ("round", "slab").
   */
  shape?: string;
  /** More colours the shape may use, in the order it names them: a book's pages, a mug's inside, a hub. */
  shapeColors?: string[];
  /**
   * Drawn as part of a neighbouring prop's shape (a strap, a rung, a spiral binding): left out wherever shapes are
   * drawn, and drawn as a box everywhere else. Never on a prop with `text`, `mark`, `cells`, `wedding`, `damage`,
   * `tag`, `decal` or `body`.
   */
  covered?: true;
  /**
   * One link of a rope, cord, strap or rail built as a chain of small boxes (`name-0`, `name-1`, ... as `chain` makes
   * them): where shapes are drawn, the consecutive links of one chain that carry this are drawn as one smooth strand
   * through their centres, each link's stretch in its own colour. Plain links only (no lettering, damage, tag or body).
   */
  strand?: Strand;
  /**
   * How the house's enlargement (src/game/enlarge.ts) moves this prop, where its own rule gets it wrong. Data is
   * authored in plan metres; the game exports it enlarged, with this field stripped. See Enlarge.
   */
  enlarge?: Enlarge;
  /**
   * Declared contacts, for solver/contacts.ts only (nothing draws, moves or enlarges by it): the parts of figures'
   * bodies meant to touch this prop as the scene is drawn. A hand or an elbow (`part`, default "hand") names its
   * `side`; a "head" needs none. On a prop that stands for part of a figure's body (`body`: a hand, an elbow) the touch
   * is with that part where the figure draws it: another's hand round this wrist, a head held in this hand.
   */
  heldBy?: { figure: Id; side?: "left" | "right"; part?: "hand" | "elbow" | "head" }[];
}

/**
 * Overrides for the enlargement (src/game/enlarge.ts). By default the house's fixtures (houseFixtures and the like)
 * are built: they grow on plan with the house. Everything else a scene adds is loose: it keeps its size and moves as
 * one rigid piece with whatever it touches (a figure with its hands and what they hold).
 * - "built": part of the house: position and plan size grow (a doorway's door, a fence panel lying flat, floor marks
 *   that run from one room to another).
 * - "loose": a thing on its own (a fixture's id reused for something carried): keeps its size, touches nothing.
 * - "stretch": a link of a rope or cord strung between two things: each end moves with what it touches, the links
 *   between are spread along.
 * - "anchor": the piece this prop is part of moves as this prop's centre would (instead of its figure's feet).
 * - { with }: moves rigidly with the piece holding the figure or prop of that id (or every prop naming the same key),
 *   and with nothing else it merely touches (a car and its load, not the car parked against it).
 * - { as }: moves exactly as a prop of a moment moved ("m7/wine-stain"): the present-day damage and its moment agree.
 */
export type Enlarge = "built" | "loose" | "stretch" | "anchor" | { with: Id } | { as: string };

/** How a chain of links is drawn as one strand (Prop.strand). */
export interface Strand {
  /** "round": a rope, a cord, a rod; "flat": a strap, a belt, a ladder's rail. */
  profile: "round" | "flat";
  /** Metres across: the diameter, or a flat strand's width. Default the link's smallest size. */
  width?: number;
  /** A flat strand's thickness. Default a quarter of its width. */
  thick?: number;
  /**
   * A flat strand's width lies level across its run (a strap over a shoulder, a belt) by default; upright, it stands
   * in the vertical plane through its run (a ladder's rail, a plank on edge).
   */
  upright?: boolean;
  /** Two strands, together at the first link and this far apart (across the width) at the last: a bag's two handles. */
  pair?: number;
}

/**
 * Which part of whose body a prop draws: the figure (by id), its own left or right, and the part. A hand or an elbow is
 * put where the prop is; a foot keeps its place and wears the prop's colour (a boot, a trainer).
 */
export interface BodyPart {
  figure: Id;
  side: "left" | "right";
  part: "hand" | "elbow" | "foot";
}

/** A painted damage mark, public/marks/<name>.webp, laid on a surface. */
export interface Decal {
  name: string;
  /**
   * The way the surface faces; the painting is seen from that side. On a wall its top is up; on a floor (+y) its
   * top is towards -z and on a ceiling (-y) towards +z; then `turn` and `spin` apply.
   */
  face: "+x" | "-x" | "+y" | "-y" | "+z" | "-z";
  /** Degrees anticlockwise as seen, in the surface's plane. */
  spin?: number;
  /** Part of the painting only, as fractions of its width and height from its top left: left, top, right, bottom. */
  crop?: [number, number, number, number];
  /** A colour the painting is multiplied by (pale lines painted for dark glass, shown on pale glass). */
  tint?: string;
}

/**
 * A sticker on a prop (Prop.mark, with no text): a die-cut vinyl sticker, a little askew (by its prop's id), flat on
 * a face of the prop's box. By default 6 cm across, towards a corner of the lettered face(s) (the two largest, or the
 * positive one with `oneSide`), centred where the face is too small for a corner.
 */
export interface MarkAt {
  /**
   * The prop is the sticker itself (house.ts `sticker()`): its box is never drawn, only the sticker, as big as the
   * box's faces across its thinnest side, on both of them (the one against the thing it is stuck to is never seen).
   */
  alone?: true;
  /** The face it is stuck on, before `turn`. */
  face?: Decal["face"];
  /** Its centre on that face: metres right and up from the face's middle, as the face is seen (see Decal.face). */
  at?: [number, number];
  /** Metres across. */
  size?: number;
  /** Metres out from the box's face (negative: in, onto a shape that falls short of its box). */
  lift?: number;
  /** Degrees it leans back, its face turned from the box's face towards its up: on the upper slope of a dome. */
  tilt?: number;
  /** Burnt into the surface as a maker's brand (one dark tone, no cream border, set square) instead of stuck on. */
  brand?: true;
  /** Knitted into the wool as a motif (pale stitches on a grid, no border, set square) instead of stuck on. */
  knit?: true;
}

/** A damage item on the checklist. Items without a built moment are listed but cannot be viewed. */
export interface Item {
  id: Id;
  /** Checklist wording, landlord-terse: "Gouge, front hall wall". */
  item: string;
  /** Ground truth: person id, PET, GUEST or WEAR. */
  cause: Id;
}

/** A box of the world, corner to corner. */
export interface Area {
  min: Vec3;
  max: Vec3;
}

/**
 * How far a memory reaches. A moment is not the whole house: it is the part
 * of it somebody remembers. The player can stand only inside `walk` (feet
 * inside a box). Everything inside `walk` or `seen` is painted in full;
 * beyond them the picture thins to a bare line drawing and then to nothing.
 * `seen` is for what is looked at from a distance and never reached: a wall
 * through a doorway, a window across the garden, a roof.
 */
export interface Reach {
  walk: Area[];
  seen?: Area[];
}

/** Something the viewer can show and the player can walk round: a moment, or the empty house. */
export interface Scene {
  /** Where the memory reaches. Absent: everywhere (the present-day house). */
  reach?: Reach;
  /** What shows through windows and doors to outside. Default: a neutral wash. "grey": the present day, flat daylight. */
  outside?: "day" | "night" | "grey";
  rooms: Room[];
  vantages: Vantage[];
  start: Id;
  figures: Figure[];
  props: Prop[];
  /** Damage items that can be touched here, and where to look at each. */
  damage?: { item: Id; focus: Vec3 }[];
  /** Small pools of light: daylight through an open door. */
  lamps?: Vec3[];
}

/** One frozen moment: a damage item the player can walk into. */
export interface Moment extends Item, Scene {}

export const built = (item: Item): item is Moment => "rooms" in item;

/**
 * Where a damage item is in the house. The player touches it in the present
 * day and is put into its moment standing where they were, turned to `look`.
 */
export interface DamageSpot {
  item: Id;
  /** The damage in the present-day house: what "near" and "in view" measure to. */
  focus: Vec3;
  /** The damage as it is in the moment, if somewhere else (a door that was hanging, now rehung). */
  look?: Vec3;
  /** Feet, for arriving from the clipboard rather than on foot. */
  stand: Vec3;
}

/** The house as the inspector finds it: empty, a week after everyone left. */
export interface House {
  /** The house before any gating has opened. */
  scene: Scene;
  spots: DamageSpot[];
  /**
   * The house as the gating stands: stuck doors present or gone, given which
   * chapters (by id) are open. Returns the same Scene object for the same
   * stage, so a viewer can cache it. Default: `scene` always.
   */
  staged?: (open: (chapter: Id) => boolean) => Scene;
}

/** Items in checklist order. Chapters have no titles, only a number (or "Epilogue") and a date. */
export interface Chapter {
  id: Id;
  date: string;
  epilogue?: boolean;
  items: Item[];
}

/** A question on the last page of the form, unreadable until sections A and B are confirmed. */
export interface Closing {
  id: Id;
  question: string;
  /** Ground truth: one person id per blank (or, with `likeness`, PET, GUEST or another non-tenant id). */
  answer: Id[];
  /**
   * Answered with a sketch only, never a name: the answer is on no lease line.
   * Drawn as an "affix likeness" box, like Schedule A's. A name in it is never right.
   */
  likeness?: boolean;
  /** Printed as the second part of the entry above it ("admitted by"), not as an entry of its own. */
  part?: boolean;
}

/** Schedule C. Kinds and "how" are the form's fixed lists (docs/design.md, "Schedule C"). */
export const KINDS: [Id, string][] = [["married", "married"], ["partners", "partners (declared to the house)"], ["undeclared", "undeclared"]];
export const HOWS = [
  "returned their belongings in a box", "dragged the mattress out", "handed back something the other had made",
  "put their things in a trash bag", "took their sticker back", "took off the ring", "gave away a gift meant for them",
  "changed the locks", "left a note", "moved out without a word",
];

/** A relationship during the lease. Ended when `endedBy` is set. */
export interface Relationship {
  pair: [Id, Id];
  kind: Id;
  endedBy?: Id;
  /** Index into HOWS. */
  how?: number;
}

/**
 * Schedule C is a web the player draws between lease lines. Nothing is
 * pre-printed and the sheet never says how many lines there are.
 */
export interface ScheduleC {
  /** Ground truth: every relationship during the lease, in any order. */
  truth: Relationship[];
}

export interface Game {
  title: string;
  /** Lease order. */
  people: Person[];
  faces: Face[];
  chapters: Chapter[];
  scheduleC: ScheduleC;
  /** Ground truth: who left with whom. Every person is in exactly one. */
  households: Id[][];
  closing: Closing[];
  /** The present-day house. */
  house: House;
  /** The instruction letter read at the start and kept on top of the clipboard: two reference lines, then paragraphs. */
  letter: string[];
}

/** Face paint only; independent of posture, clothes and identity. */
export type FaceExpression = "neutral" | "content" | "laughing" | "shocked" | "furious" | "cold" | "hurt" | "crying" | "pleading" | "guilty" | "worried" | "straining" | "wincing" | "smug" | "concentrating" | "asleep" | "oblivious";

/** Head-local gaze in degrees, or straight ahead. x positive to figure left, y positive down. */
export type FaceEyes = "ahead" | readonly [horizontal: number, vertical: number];
