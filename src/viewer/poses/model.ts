import type { Vec3 } from "../../game/types";

// How a figure is posed. Postures are keyed by scene id and figure id (a
// colour); nothing here names a person.

/** One arm: degrees forward from hanging, out to the side (negative: across the body), and the elbow's bend. */
export interface Arm {
  fwd: number;
  out: number;
  elbow: number;
}

/** A frozen posture in the figure's own frame (front towards +z). Heading is the figure's own `facing`. */
export interface Pose {
  /**
   * "lie": on the back, head away from the facing (the front faces up), knees a little bent and fallen apart, feet
   * rolled out, head turned a little; arms left at HANG lie a little away from the sides.
   */
  kind: "stand" | "sit" | "crouch" | "lie";
  /** Degrees the body leans forward from the hips. */
  lean: number;
  /** Degrees the head tips up (negative: down), and turns to the figure's left (relative to the chest). */
  head: number;
  yaw: number;
  /** Degrees the knees bend when standing. */
  knees: number;
  /** Left (+x) then right. */
  arms: [Arm, Arm];
  /** Where a hand is, in the world, if it reaches for something: overrides that arm. */
  reach: [Vec3 | null, Vec3 | null];
  /**
   * Degrees the chest turns relative to the hips, to the figure's left as `yaw` (negative: to its right). The
   * shoulders, the arms and the head turn with it; the hips and legs keep the figure's facing. Default 0.
   */
  twist?: number;
  /**
   * Degrees the legs part fore and aft when standing (`kind: "stand"`, not kneeling): the left foot forward by half,
   * the right back by half (negative: the right foot forward). The hips drop so both feet stay on the floor; `knees`
   * still bends both. Default 0.
   */
  stride?: number;
  /**
   * Down on the knees, replacing the legs of "stand" or "crouch" (ignored for "sit" and "lie"): "both" knees on the
   * floor, the body upright over them (shins along the floor behind, toes tucked); or just the "left" or "right" knee
   * down with the other foot planted ahead, that thigh level (as in a proposal). `lean` still leans the body; crouch's
   * extra forward lean does not apply. Default: not kneeling.
   */
  kneel?: "left" | "right" | "both";
}

/** Postures for one group of moments: scene id, then figure id. */
export type PoseTable = Record<string, Record<string, Partial<Pose>>>;

export const HANG: Arm = { fwd: 3, out: 7, elbow: 10 };
export const LAP: Arm = { fwd: 30, out: 6, elbow: 50 };
export const TABLE: Arm = { fwd: 45, out: 8, elbow: 35 };
export const KNIT: Arm = { fwd: 22, out: -14, elbow: 95 };
export const WHEEL: Arm = { fwd: 55, out: 6, elbow: 30 };
export const FLUNG: Arm = { fwd: 20, out: 128, elbow: 18 };
