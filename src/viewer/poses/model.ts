import type { Vec3 } from "../../game/types";

// How a figure is posed. Postures are keyed by scene id and figure id (a
// colour); nothing here names a person.

/** One arm: degrees forward from hanging, out to the side (negative: across the body), and the elbow's bend. */
export interface Arm {
  fwd: number;
  out: number;
  elbow: number;
  /**
   * Degrees the forearm swings in towards the body's middle about the upper arm, after the elbow bends (negative:
   * outwards): with the elbow bent, hands meet in front (clapping, folded arms, over the mouth) or come back to the hips.
   * Default 0.
   */
  turn?: number;
  /** The angles are measured from the torso as leaned and tilted, not from hanging straight down. Default false. */
  withBody?: boolean;
}

/**
 * How a leg lies when sitting on the floor: straight out along it; the knee drawn up and the foot flat; or folded
 * down on the floor, the knee out in front and the foot tucked back beside the hip.
 */
export type FloorLeg = "out" | "up" | "tucked";

/** A frozen posture in the figure's own frame (front towards +z). Heading is the figure's own `facing`. */
export type HandShape = "relaxed" | "open" | "point" | "fist" | "grip" | "pinch" | "cup" | "edge" | "glass" | "alarm";

/** Angles in degrees, relative to the preceding spine segment. Positive bend is forward, side is left. */
export interface SpineJoint { bend?: number; side?: number; twist?: number }
/** A sole support in the figure frame, in actual metres (not plan metres). */
export interface FootPose {
  at: Vec3;
  normal?: Vec3;
  /** Toe heading in the support plane; default forward with a little turnout. */
  toe?: Vec3;
  /** Heel lift in degrees about the forefoot; the toe stays on the support plane. */
  pitch?: number;
  /** Deliberately airborne: solve the leg, but do not lower the pelvis to chase this target. */
  air?: boolean;
}

export interface Pose {
  /** Two articulated segments: pelvis to waist, then waist to neck. Added to legacy lean/twist. */
  spine?: [SpineJoint, SpineJoint];
  /** Neck bend/side/turn, independent of the existing head angles. */
  neck?: SpineJoint;
  /** Left/right shoulder lift in metres, measured along the chest. */
  shoulders?: [number, number];
  /** Hip translation in the figure's ground plane: left, forward, in metres. */
  hipShift?: [number, number];
  /** Explicit sole supports; null keeps that side's existing foot placement. */
  feet?: [FootPose | null, FootPose | null];
  /** Seat top relative to the figure origin. The pelvis rests one clothed thigh radius above it. */
  seat?: number;
  /** Left then right; omitted hands retain the original mitten. Palm direction sets roll about the forearm. */
  handShape?: [HandShape, HandShape];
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
  /** Where a hand is, in the world, if it reaches for something: overrides that arm. The scene's own hands (Prop.body) fill in the rest. */
  reach: [Vec3 | null, Vec3 | null];
  /** Hand centres relative to a named prop after enlargement. Offsets are metres in the prop's rotated frame. */
  grip?: [{ prop: string; offset: Vec3 } | null, { prop: string; offset: Vec3 } | null];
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
  /**
   * Sitting ("sit") on the floor at the figure's position rather than on a seat: each leg (one value for both, or left
   * then right) straight out along the floor, or drawn up with the foot flat. Default: on a seat, shins hanging.
   */
  floor?: FloorLeg | [FloorLeg, FloorLeg];
  /**
   * Degrees the whole body leans from the ankles, the feet staying put: towards its left (negative: right), and back
   * (negative: forward). Arms posed from hanging still hang; `withBody` arms lean with it. Default upright.
   */
  tilt?: { side?: number; back?: number };
  /** Degrees the head tips towards the left shoulder (negative: the right). Default 0. */
  roll?: number;
  /**
   * Metres each foot (left, right) is above the figure's position: a stair or a step. Standing, the lower foot takes
   * the weight and the other knee bends; sitting, the feet are put there (a stair below the seat, or the floor).
   */
  step?: [number, number];
  /** Degrees the ground under a standing figure rises ahead of it (negative: falls away) and to its left. The feet follow it. */
  slope?: { ahead?: number; left?: number };
  /**
   * For an arm that reaches (`reach`, or the scene's own hand): the way its elbow points, in the figure's frame (its
   * left +x, up +y, front +z), left arm then right. Default down, out and a little back; set it where a hand is close
   * to the body and the elbow must go out to the side (spraying, holding something to the chest).
   */
  pole?: [Vec3 | null, Vec3 | null];
  /**
   * The way each hand's palm faces, in the figure's frame (its left +x, up +y, front +z), left then right: (0, 1, 0)
   * held out palm up to take something, (0, -1, 0) palm down over it. Default: the back of the hand outward.
   */
  palm?: [Vec3 | null, Vec3 | null];
  /** For the cat: stretched out mid-leap, pitched forward with forelegs reaching out and hind legs kicked back. */
  leap?: boolean;
  /** Filled in from the scene data, never set in the tables. */
  hands?: HandData;
}

/** What the scene data says of a figure's hands and feet besides `reach` (Prop.body): an elbow's place, a glove's colour, a shoe's. */
export interface HandData {
  elbow: [Vec3 | null, Vec3 | null];
  color: [string | null, string | null];
  feet: [string | null, string | null];
}

/** Postures for one group of moments: scene id, then figure id. */
export type PoseTable = Record<string, Record<string, Partial<Pose>>>;

export const HANG: Arm = { fwd: 3, out: 7, elbow: 10 };
export const LAP: Arm = { fwd: 30, out: 6, elbow: 50 };
export const TABLE: Arm = { fwd: 70, out: 8, elbow: 60 };
export const KNIT: Arm = { fwd: 22, out: -14, elbow: 95 };
export const WHEEL: Arm = { fwd: 55, out: 6, elbow: 30 };
export const FLUNG: Arm = { fwd: 20, out: 128, elbow: 18 };
/** Hands meeting in front of the chest: clapping. */
export const CLAP: Arm = { fwd: 35, out: 12, elbow: 85, turn: 62 };
/** Arms folded across the body. */
export const FOLD: Arm = { fwd: 18, out: 14, elbow: 100, turn: 80 };
/** A hand flat over the mouth. */
export const MOUTH: Arm = { fwd: 40, out: 6, elbow: 132, turn: 42 };
/** Hand on the hip, elbow out to the side. */
export const HIP: Arm = { fwd: -12, out: 42, elbow: 95, turn: 95 };
