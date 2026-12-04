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
  [GUEST, "guest or unauthorised occupant"],
  [WEAR, "fair wear and tear"],
];

/** A name on the lease. Only the name and move-in order are ever shown. */
export interface Person {
  id: Id;
  /** As on the lease: initial and surname, "M. Okafor". */
  name: string;
  /** Move-in rank; ties share a rank. */
  movedIn: number;
}

/**
 * Cheap silhouette and pattern cues for grey-box cutouts, so colour is never
 * the only thing that tells two people apart (see docs/art-brief.md).
 */
export type Cue =
  | "wrap" | "ribs" | "beard" | "bib" | "bun" | "glasses" | "apron" | "puff" | "stripes"
  | "cap" | "dots" | "round" | "buzz" | "print" | "shaggy" | "headphones" | "topstitch"
  | "long" | "cloak" | "braid" | "piping" | "pillbox" | "neckscarf" | "bob" | "zigzag"
  | "helmet" | "toggles" | "hood" | "firehelmet" | "bands";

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
}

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
 * A fixed spot the player can stand (or crouch) on. Movement is tap-to-move
 * between linked vantages, drag to look around. What is visible from where
 * is part of the puzzle, so vantages are authored, not generated.
 */
export interface Vantage {
  id: Id;
  /** Eye position. */
  position: Vec3;
  /** Initial look direction when arriving here. */
  lookAt: Vec3;
  /** Vantages reachable from this one. */
  links: Id[];
  /** Eye height above the floor marker. Default EYE_HEIGHT; lower to crouch. */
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
  /** Metres of scarf hanging from the knitting needles (Remi's clock). */
  scarf?: number;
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
  /** Lettering on the prop. "\n" separates lines. */
  text?: string;
  /** A small labelled token on the prop, e.g. a calendar sticker: "mushroom". */
  mark?: string;
}

/** One frozen moment: a damage item on the checklist. */
export interface Moment {
  id: Id;
  /** Checklist wording, landlord-terse: "Gouge, front hall wall". */
  item: string;
  /** Ground truth: person id, PET, GUEST or WEAR. */
  cause: Id;
  rooms: Room[];
  vantages: Vantage[];
  start: Id;
  figures: Figure[];
  props: Prop[];
}

/** Moments in checklist order. Chapters have no titles; their order is all. */
export interface Chapter {
  id: Id;
  moments: Moment[];
}

/** A question on the last page of the form, unreadable until the rest is done. */
export interface Closing {
  id: Id;
  question: string;
  /** Ground truth: person id. */
  answer: Id;
}

export interface Game {
  title: string;
  /** Lease order. */
  people: Person[];
  faces: Face[];
  chapters: Chapter[];
  /** Ground truth: who left with whom. Every person is in exactly one. */
  households: Id[][];
  closing: Closing[];
}
