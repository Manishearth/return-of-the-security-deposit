// Game data model. Nothing in this folder may import from the viewer or the
// notebook UI: scenes are plain data so the renderer can be swapped (2D
// tableau, cutout diorama, full meshes) without touching the puzzle.

export type Id = string;

/** Metres. x = east, y = up, z = south. */
export type Vec3 = [x: number, y: number, z: number];

/** A member of the household. The player has the roster from the start. */
export interface Person {
  id: Id;
  name: string;
  /** One line shown on the roster, e.g. "Keeps the sourdough starter". */
  blurb: string;
}

/** An axis-aligned box room. Walls are derived from the footprint. */
export interface Room {
  id: Id;
  name: string;
  /** Footprint corners on the floor plane: [x, z]. */
  min: [x: number, z: number];
  max: [x: number, z: number];
  height: number;
}

/**
 * A fixed spot the player can stand on. Movement is tap-to-move between
 * linked vantages, drag to look around. What is visible from where is part
 * of the puzzle, so vantages are authored, not generated.
 */
export interface Vantage {
  id: Id;
  position: Vec3;
  /** Initial look direction when arriving here. */
  lookAt: Vec3;
  /** Vantages reachable from this one. */
  links: Id[];
}

/**
 * A person frozen in a scene. The player sees the figure, not the name:
 * working out `person` is the game.
 */
export interface Figure {
  id: Id;
  /** Ground truth. Never shown directly. */
  person: Id;
  position: Vec3;
  /** Degrees clockwise from north (-z) that the figure faces. */
  facing: number;
  /** Stable look across scenes so the player can track them. Art key later. */
  appearance: string;
  /** What they are visibly doing, shown on inspect. */
  pose: string;
}

/** Anything inspectable that is not a person: whiteboard, phone, fridge shelf. */
export interface Prop {
  id: Id;
  label: string;
  position: Vec3;
  size: Vec3;
  /** Text revealed on inspect. Clues live here. */
  inspect?: string;
}

/** One frozen moment in the house. */
export interface Scene {
  id: Id;
  title: string;
  /** The household object that opens this memory. */
  trigger: string;
  /** Free-text date, for ordering the timeline in the notebook. */
  when: string;
  rooms: Room[];
  vantages: Vantage[];
  start: Id;
  figures: Figure[];
  props: Prop[];
}

/** What became of someone once the house fell apart. */
export interface Fate {
  person: Id;
  /** Verb key from `Game.fateVerbs`, e.g. "dumped", "moved-in-with". */
  verb: Id;
  /** Other person involved, if the verb takes one. */
  object?: Id;
}

export interface FateVerb {
  id: Id;
  /** Sentence template: "{subject} broke up with {object}". */
  template: string;
  takesObject: boolean;
}

export interface Game {
  title: string;
  people: Person[];
  fateVerbs: FateVerb[];
  scenes: Scene[];
  /** Ground-truth fates, checked in batches of three. */
  fates: Fate[];
}
