// Game data model. Nothing in this folder may import from the viewer or the
// notebook UI: scenes are plain data so the renderer can be swapped (2D
// tableau, cutout diorama, full meshes) without touching the puzzle.

export type Id = string;

/** Metres. x = east, y = up, z = south. */
export type Vec3 = [x: number, y: number, z: number];

/** Damage can be caused by a tenant (person id) or by the cat. */
export const CAT = "cat";

/** House marks. Each room is named after one; residents use it on their things. */
export type Bird = "heron" | "magpie" | "owl" | "nightjar" | "kestrel" | "wren" | "cuckoo";

/** A name on the lease. Only the name and move-in order are ever shown. */
export interface Person {
  id: Id;
  name: string;
  /** Move-in rank; ties share a rank (the lease's earliest date is shared). */
  movedIn: number;
}

/**
 * A recognisable body, drawn the same in every scene. The player never sees
 * a name or caption for it, only the cutout and its colour.
 */
export interface Face {
  /** Opaque key. Safe to put in the DOM: it says nothing about who this is. */
  id: Id;
  /** Ground truth: person id, or CAT. Never shown. */
  person: Id;
  /** Signature colour, on the largest garment in every pose. */
  color: string;
  /** Standing height and silhouette width, metres. */
  height: number;
  width: number;
  /** Drawn as a cat, and not a tenant. */
  cat?: boolean;
}

/** An axis-aligned box room. Walls are derived from the footprint. */
export interface Room {
  id: Id;
  /** Footprint corners on the floor plane: [x, z]. */
  min: [x: number, z: number];
  max: [x: number, z: number];
  height: number;
  /** Doorways. Everything else on the footprint is solid wall. */
  openings?: Opening[];
}

/** A door-height gap in one wall of a room. */
export interface Opening {
  /** Which side of the footprint: n = min z, s = max z, w = min x, e = max x. */
  wall: "n" | "s" | "e" | "w";
  /** World coordinates along the wall: x for n/s walls, z for e/w walls. */
  from: number;
  to: number;
}

/**
 * A fixed spot the player can stand on. Movement is tap-to-move between
 * linked vantages, drag to look around. What is visible from where is part
 * of the puzzle, so vantages are authored, not generated.
 */
export interface Vantage {
  id: Id;
  /** Eye position; the floor marker is drawn EYE_HEIGHT below it. */
  position: Vec3;
  /** Initial look direction when arriving here. */
  lookAt: Vec3;
  /** Vantages reachable from this one. */
  links: Id[];
}

export const EYE_HEIGHT = 1.6;

/** A face frozen in a scene. Tapping it adds the face to the notebook. */
export interface Figure {
  id: Id;
  face: Id;
  /** Feet (or seat, if sitting). */
  position: Vec3;
  /** Degrees clockwise from north (-z) that the figure faces. For future front/back art. */
  facing: number;
  /** Seated or crouched: drawn shorter, from `position` up. */
  sitting?: boolean;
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
  /** Lettering on the prop. "\n" separates lines. */
  text?: string;
  /** Bird mark painted on the prop. */
  bird?: Bird;
}

/** One frozen moment: a damage item on the checklist. */
export interface Scene {
  id: Id;
  /** Checklist wording, landlord-terse: "Dent, dining room, north wall". */
  damage: string;
  /** Ground truth: person id or CAT. */
  cause: Id;
  rooms: Room[];
  vantages: Vantage[];
  start: Id;
  figures: Figure[];
  props: Prop[];
}

export interface Game {
  title: string;
  /** Lease order. */
  people: Person[];
  faces: Face[];
  scenes: Scene[];
  /** Ground truth: who left with whom. Every person is in exactly one. */
  households: Id[][];
}
