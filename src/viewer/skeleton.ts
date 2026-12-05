import * as THREE from "three";
import { deposit } from "../game/deposit";
import { growAt } from "../game/enlarge";
import { SKIN } from "../game/house";
import { built, type Figure, type Moment, type Vec3, type Cue } from "../game/types";
import { EARLY } from "./poses/early";
import { LATE } from "./poses/late";
import { MIDDLE } from "./poses/middle";
import { HANG, LAP, type Arm, type FloorLeg, type Pose, type PoseTable, type SpineJoint } from "./poses/model";

// A mannequin's skeleton: its posture (from the figure's flags, the pose tables and the scene's own hands) and
// where every joint is, with the arms' reach solve. Pure geometry (three.js maths only, no drawing, no DOM), so
// that the mannequin (./mannequin.ts) and the checks in solver/ (solver/contacts.ts) share the one solve.

export const DEG = Math.PI / 180;
export const v3 = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** `w` less its part along unit `n`. */
export const orth = (w: THREE.Vector3, n: THREE.Vector3): THREE.Vector3 => w.clone().sub(n.clone().multiplyScalar(w.dot(n)));

// ---------------------------------------------------------------- pose model

/** Per-moment postures, by scene id and figure id. Everything else comes from the figure's flags. */
export const POSES: PoseTable = { ...EARLY, ...MIDDLE, ...LATE };

/**
 * The scene's own hands (Prop.body: a figure's hand drawn as a box for the cutouts): where each figure's hands are,
 * an elbow's place where the data gives one, and a hand's colour when it is gloved.
 */
export interface DataHands {
  at: [Vec3 | null, Vec3 | null];
  elbow: [Vec3 | null, Vec3 | null];
  color: [string | null, string | null];
  feet: [string | null, string | null];
}
const handCache =new WeakMap<Moment, Map<string, DataHands>>();
export function handsIn(moment: Moment): Map<string, DataHands> {
  let out = handCache.get(moment);
  if (out) return out;
  out = new Map();
  for (const p of moment.props) {
    const h = p.body;
    if (!h || h === true) continue;
    let e = out.get(h.figure);
    if (!e) out.set(h.figure, (e = { at: [null, null], elbow: [null, null], color: [null, null], feet: [null, null] }));
    const i = h.side === "left" ? 0 : 1;
    if (h.part === "elbow") e.elbow[i] = p.position;
    else if (h.part === "foot") e.feet[i] = p.color ?? null;
    else {
      e.at[i] = p.position;
      e.color[i] = p.color && p.color.toLowerCase() !== SKIN.toLowerCase() ? p.color : null;
    }
  }
  handCache.set(moment, out);
  return out;
}

/** A world point in a figure's frame (front +z, feet at the origin). */
export function toLocal(figure: Figure, p: Vec3): THREE.Vector3 {
  const a = -(180 - figure.facing) * DEG;
  const x = p[0] - figure.position[0];
  const z = p[2] - figure.position[2];
  return v3(x * Math.cos(a) + z * Math.sin(a), p[1] - figure.position[1], -x * Math.sin(a) + z * Math.cos(a));
}
/** A point of a figure's frame in the world (toLocal undone). */
export function toWorld(figure: Figure, p: THREE.Vector3): Vec3 {
  const a = -(180 - figure.facing) * DEG;
  return [figure.position[0] + p.x * Math.cos(a) - p.z * Math.sin(a), figure.position[1] + p.y, figure.position[2] + p.x * Math.sin(a) + p.z * Math.cos(a)];
}

let owners: Map<Figure, Moment> | null = null;
export function momentOf(figure: Figure): Moment | null {
  if (!owners) {
    owners = new Map();
    for (const chapter of deposit.chapters) for (const item of chapter.items) if (built(item)) for (const f of item.figures) owners.set(f, item);
  }
  return owners.get(figure) ?? null;
}

/**
 * The pose table's reach for a figure, where the house is built: the table is written on the plan, as the scene data
 * is, so each point moves with whatever it is put on (src/game/enlarge.ts).
 */
export function tableReach(moment: Moment, figure: Figure): [Vec3 | null, Vec3 | null] | null {
  const reach = POSES[moment.id]?.[figure.id]?.reach;
  return reach ? [reach[0] && growAt(moment.id, reach[0]), reach[1] && growAt(moment.id, reach[1])] : null;
}

/** The figure's posture: from its flags, then the per-moment postures, then the hands the scene data draws (Prop.body). */
export function poseOf(figure: Figure): Pose {
  const pose: Pose = { kind: "stand", lean: 0, head: 0, yaw: 0, knees: 4, arms: [HANG, HANG], reach: [null, null] };
  const h = figure.height;
  if (h !== undefined && h < 0.7) Object.assign(pose, { kind: "crouch", lean: 30, arms: [LAP, LAP] });
  else if (h !== undefined && h < 0.97) Object.assign(pose, { lean: Math.round(((1 - h) / 0.3) * 40), knees: 15 });
  else if (figure.sitting) Object.assign(pose, { kind: "sit", arms: [LAP, LAP] });
  const moment = momentOf(figure);
  if (!moment) return pose;
  Object.assign(pose, POSES[moment.id]?.[figure.id] ?? {});
  pose.reach = tableReach(moment, figure) ?? pose.reach;
  // A reach in the table wins over the data's hand on that side.
  const data = handsIn(moment).get(figure.id);
  if (data) {
    pose.reach = [pose.reach[0] ?? data.at[0], pose.reach[1] ?? data.at[1]];
    pose.hands = { elbow: data.elbow, color: [pose.reach[0] === data.at[0] ? data.color[0] : null, pose.reach[1] === data.at[1] ? data.color[1] : null], feet: data.feet };
  } else pose.reach = [...pose.reach];
  for (let i = 0; i < 2; i++) {
    const anchor = pose.grip?.[i];
    if (!anchor) continue;
    const prop = moment.props.find(p => p.id === anchor.prop);
    if (!prop) throw new Error(`Missing hand anchor ${moment.id}/${figure.id}/${anchor.prop}`);
    const at = v3(...anchor.offset).applyAxisAngle(v3(0, 0, 1), (prop.cant ?? 0) * DEG).applyAxisAngle(v3(0, 1, 0), -(prop.turn ?? 0) * DEG).add(v3(...prop.position));
    pose.reach[i] = [at.x, at.y, at.z];
  }
  return pose;
}

// ---------------------------------------------------------------- bodies

/** What does not change: skin, hair, build. Keyed by face id; heights come from the face. */
export interface Build {
  skin: string;
  hair: string;
  /** Metres of hair or headgear above the skull in the face's height. */
  top: number;
  /** Shoulder and hip half-widths, chest depth (fraction of width), belly. */
  sw: number;
  hw: number;
  depth: number;
  belly: number;
  /** Limb thickness. */
  bulk: number;
  /** A child's proportions: a bigger head for the height. */
  child?: boolean;
}

export const BUILDS: Record<string, Build> = {
  teal: { skin: "#4b2e22", hair: "#18130f", top: 0.14, sw: 0.18, hw: 0.13, depth: 0.62, belly: 0, bulk: 1 },
  // The widest and heaviest in the house: broad shoulders, a big belly, thick limbs.
  rust: { skin: "#efc6ab", hair: "#d9d2c2", top: 0.02, sw: 0.27, hw: 0.21, depth: 0.82, belly: 0.1, bulk: 1.5 },
  mustard: { skin: "#9b6743", hair: "#1b1512", top: 0.13, sw: 0.18, hw: 0.13, depth: 0.62, belly: 0, bulk: 1 },
  stripes: { skin: "#5b3826", hair: "#17120f", top: 0.15, sw: 0.18, hw: 0.13, depth: 0.6, belly: 0, bulk: 0.95 },
  pink: { skin: "#4f3022", hair: "#17120f", top: 0.03, sw: 0.2, hw: 0.18, depth: 0.95, belly: 0.06, bulk: 1.25 },
  violet: { skin: "#f2d6c4", hair: "#efe8d4", top: 0.005, sw: 0.16, hw: 0.12, depth: 0.64, belly: 0, bulk: 1 },
  navy: { skin: "#c79670", hair: "#15121a", top: 0.03, sw: 0.17, hw: 0.11, depth: 0.58, belly: 0, bulk: 1 },
  olive: { skin: "#d8b48e", hair: "#2b211a", top: 0.01, sw: 0.16, hw: 0.12, depth: 0.6, belly: 0, bulk: 0.9 },
  red: { skin: "#f3d2be", hair: "#b0502c", top: 0.01, sw: 0.17, hw: 0.12, depth: 0.6, belly: 0, bulk: 1 },
  sky: { skin: "#f3dccb", hair: "#e6d196", top: 0.05, sw: 0.16, hw: 0.12, depth: 0.6, belly: 0, bulk: 0.9 },
  green: { skin: "#eccaa9", hair: "#141214", top: 0.015, sw: 0.15, hw: 0.11, depth: 0.62, belly: 0, bulk: 0.9 },
  yellow: { skin: "#b27d55", hair: "#2e1f16", top: 0.04, sw: 0.15, hw: 0.11, depth: 0.6, belly: 0, bulk: 0.9 },
  grey: { skin: "#b27d55", hair: "#2e1f16", top: 0.03, sw: 0.13, hw: 0.1, depth: 0.58, belly: 0, bulk: 0.8, child: true },
  charcoal: { skin: "#8a5f44", hair: "#1b1512", top: 0.08, sw: 0.22, hw: 0.16, depth: 0.7, belly: 0, bulk: 1.25 },
};
export const FALLBACK: Build = { skin: "#b98a66", hair: "#2a2018", top: 0.02, sw: 0.17, hw: 0.12, depth: 0.62, belly: 0, bulk: 1 };

/** Where every joint is, in the figure's frame. */
export interface Joints {
  u: number;
  pelvis: THREE.Vector3;
  neck: THREE.Vector3;
  waist: THREE.Vector3;
  chestUp: THREE.Vector3;
  neckUp: THREE.Vector3;
  /** Frames and segment lengths for the bent torso; absent preserves legacy lofting exactly. */
  spineFrames?: [THREE.Matrix4, THREE.Matrix4];
  spineLength: number;
  footMiss: [number | null, number | null];
  /** Positive amount by which an explicit support solve lowered the hips. */
  pelvisDrop: number;
  /** Up the torso (leaned), and its front. */
  up: THREE.Vector3;
  front: THREE.Vector3;
  /** The chest's side and front, turned by the twist. */
  side: THREE.Vector3;
  chestFront: THREE.Vector3;
  twist: number;
  head: THREE.Matrix4;
  /** The hips' frame (pelvis, leaned) and the chest's (the same, twisted). */
  body: THREE.Matrix4;
  chest: THREE.Matrix4;
  shoulder: [THREE.Vector3, THREE.Vector3];
  elbow: [THREE.Vector3, THREE.Vector3];
  wrist: [THREE.Vector3, THREE.Vector3];
  /** Metres between each requested hand centre and its solved position; null when not reaching. */
  reachMiss: [number | null, number | null];
  hip: [THREE.Vector3, THREE.Vector3];
  knee: [THREE.Vector3, THREE.Vector3];
  ankle: [THREE.Vector3, THREE.Vector3];
  /** Each foot's toe direction and the top of the foot (the sole faces away from it). */
  toe: [THREE.Vector3, THREE.Vector3];
  instep: [THREE.Vector3, THREE.Vector3];
  /** Head radii. */
  rx: number;
  ry: number;
  rz: number;
  thighR: number;
}

export const SIDES = [1, -1] as const;

/**
 * An arm, in the body's unit (a sixth of the height under the hair): the upper arm's and the forearm's length, and how
 * far short of a hand target the reach solve puts the wrist (so the hand's middle lands on it).
 */
export const ARM = { upper: 1.2, fore: 1.05, short: 0.18 };
/**
 * The mitten hand the mannequin draws past the wrist, in the body's unit times handScale: its middle this far along
 * the forearm's line from the wrist, and its half-length (along), half-width (across the knuckles) and half-thickness.
 */
export const HAND = { centre: 0.18, along: 0.2, across: 0.125, thick: 0.075 };
/** A hand's size against the body's unit: a little bigger on a heavy build. */
export const handScale = (b: Build): number => (b.bulk > 1.1 ? 1.12 : 1);

/** A ball as the mannequin draws it: centre, half-sizes along its own axes, the turn to them, and a reshaping. */
export interface Ball { c: THREE.Vector3; r: THREE.Vector3; rot: THREE.Matrix4; warp?: (p: THREE.Vector3) => void }
/**
 * The mitten hand at the end of an arm (left 0, right 1), in the figure's frame: the palm (HAND) and the thumb. The back
 * of the hand faces outward, thumb forward (as it hangs), or away from where the pose turns the palm.
 */
export function handShape(J: Joints, b: Build, pose: Pose, i: number): { palm: Ball; thumb: Ball; fingers: Ball[] } {
  const s = SIDES[i];
  const u = J.u;
  const wr = J.wrist[i];
  const along = wr.clone().sub(J.elbow[i]).normalize();
  const palm = pose.palm?.[i];
  const n = palm ? orth(v3(-palm[0], -palm[1], -palm[2]), along) : orth(v3(s, 0, 0), along);
  if (n.lengthSq() < 1e-4) n.copy(orth(Math.abs(along.z) < .9 ? v3(0, 0, -1) : v3(1, 0, 0), along));
  n.normalize();
  const thumb = along.clone().cross(n).multiplyScalar(s).normalize();
  const k = handScale(b);
  const tDir = along.clone().add(thumb.clone().multiplyScalar(0.9)).normalize();
  const result = {
    fingers: [] as Ball[],
    palm: {
      c: wr.clone().addScaledVector(along, HAND.centre * u * k),
      r: v3(HAND.across * u * k, HAND.along * u * k, HAND.thick * u * k),
      rot: new THREE.Matrix4().makeBasis(thumb, along, n),
      warp: (p: THREE.Vector3) => {
        // Squarer across the knuckles, narrower at the wrist.
        if (p.y < 0) p.x *= 1 + 0.25 * p.y;
      },
    },
    thumb: {
      c: wr.clone().addScaledVector(along, 0.09 * u * k).addScaledVector(thumb, 0.09 * u * k),
      r: v3(0.042 * u * k, 0.085 * u * k, 0.042 * u * k),
      rot: new THREE.Matrix4().lookAt(v3(), tDir, n).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)),
    },
  };
  const kind = pose.handShape?.[i] ?? "relaxed";
  if (kind === "relaxed") return result;
  const frame = result.palm.rot;
  const piece = (x: number, y: number, z: number, rx: number, ry: number, rz: number): Ball => ({
    c: v3(x, y, z).multiplyScalar(u * k).applyMatrix4(frame).add(wr),
    r: v3(rx, ry, rz).multiplyScalar(u * k), rot: frame,
  });
  // Grouped fingers keep a clear silhouette without paying for five articulated fingers.
  result.palm = { ...piece(0, .18, 0, .12, .14, .065), warp: result.palm.warp };
  if (kind === "open" || kind === "alarm") {
    result.palm.r.y = .2 * u * k;
    result.palm.c.copy(piece(0, .18, 0, 1, 1, 1).c);
    result.thumb = piece(.135, .13, 0, .055, .1, .045);
    if (kind === "alarm") {
      result.palm.r.y = .13 * u * k;
      result.fingers = [-1, 0, 1].map(x => piece(x * .1, .32 - Math.abs(x) * .035, 0, .038, .12, .04));
    }
  } else if (kind === "point") {
    result.fingers = [piece(-.075, .34, 0, .04, .18, .04), piece(.04, .22, -.035, .08, .09, .085)];
    result.thumb = piece(.13, .15, -.04, .045, .08, .045);
  } else if (kind === "fist") {
    result.palm.r.set(.13 * u * k, .15 * u * k, .12 * u * k);
    result.thumb = piece(.09, .18, -.1, .065, .1, .045);
  } else {
    const gap = kind === "glass" ? .16 : kind === "grip" ? .1 : kind === "cup" ? .13 : .045;
    result.fingers = [piece(0, .29, -gap, .12, .075, .055)];
    result.thumb = piece(.1, .23, -gap * .4, .055, .09, .075);
    if (kind === "glass" || kind === "cup") result.fingers.push(piece(0, .27, -gap * .5, .115, .07, gap * .6));
    if (kind === "pinch") {
      result.fingers[0] = piece(-.055, .29, -.055, .05, .1, .045);
      result.thumb = piece(.05, .29, -.055, .045, .095, .045);
    }
    if (kind === "edge") result.thumb = piece(0, .23, -.11, .09, .09, .035);
  }
  return result;
}

/**
 * A shoe as the mannequin draws it, in the figure's frame: a ball at `c` with half-sizes `r` along its own axes `x`,
 * `up` (the top of the foot) and `f` (the toe), shaped by shoeWarp (a point of the unit ball, changed in place).
 */
export function shoeOf(J: Joints, b: Build, i: number): { c: THREE.Vector3; r: THREE.Vector3; x: THREE.Vector3; up: THREE.Vector3; f: THREE.Vector3 } {
  const u = J.u;
  const an = J.ankle[i];
  const f = J.toe[i];
  const up = J.instep[i];
  const x = up.clone().cross(f).normalize();
  const footL = 0.8 * u * Math.min(b.bulk, 1.2);
  const fw = 0.33 * u * Math.min(b.bulk, 1.2);
  const c = an.clone().addScaledVector(f, footL * 0.28).addScaledVector(up, -0.045);
  return { c, r: v3(fw / 2, 0.075, footL / 2), x, up, f };
}
/** Flat underneath, narrower at the heel, a touch of toe spring. */
export function shoeWarp(p: THREE.Vector3): void {
  if (p.y < 0) p.y *= 0.3;
  p.x *= 1 - 0.18 * Math.max(0, -p.z);
  if (p.z > 0.6) p.y += (p.z - 0.6) * 0.25;
}

/** Two bones from `a` towards `t`: where the middle joint is, bent towards `pole`, and the end (short of `t` if out of reach). */
export function bend(a: THREE.Vector3, t: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3): [THREE.Vector3, THREE.Vector3] {
  const d = t.clone().sub(a);
  let L = d.length();
  const dir = L > 1e-6 ? d.divideScalar(L) : v3(0, -1, 0);
  L = Math.min(Math.max(L, Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-4);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
  if (p.lengthSq() < 1e-8) p.copy(orth(Math.abs(dir.z) < .9 ? v3(0, 0, 1) : v3(1, 0, 0), dir));
  p.normalize();
  return [a.clone().addScaledVector(dir, x).addScaledVector(p, h), a.clone().addScaledVector(dir, L)];
}

/** Target and result are in the same frame, in metres. Both arm bones retain their lengths. */
export function solveHand(shoulder: THREE.Vector3, target: THREE.Vector3, upper: number, fore: number, offset: number, pole: THREE.Vector3) {
  const [elbow, contact] = bend(shoulder, target, upper, fore + offset, pole);
  const along = contact.clone().sub(elbow).normalize();
  const wrist = elbow.clone().addScaledVector(along, fore);
  return { elbow, wrist, contact, shortfall: contact.distanceTo(target) };
}

export const armDir = (f: number, o: number, s: number): THREE.Vector3 =>
  v3(s * Math.sin(o * DEG), -Math.cos(o * DEG) * Math.cos(f * DEG), Math.cos(o * DEG) * Math.sin(f * DEG));

/** Arms at rest on a body lying down: a little away from the sides, elbows soft. */
export const LIE_ARM: Arm = { fwd: 0, out: 16, elbow: 14 };
export const isHang = (a: Arm): boolean => a.fwd === HANG.fwd && a.out === HANG.out && a.elbow === HANG.elbow;

/** Head size as a fraction of the height unit (a child's is bigger). */
export const headScale = (b: Build): number => (b.child ? 1.25 : 1);

/**
 * How heavy-set a build is, 0 to 1, from its limb bulk: 0 up to 1 (every slim build, drawn exactly as before), 1 at
 * 1.4 and over. A heavy body is built differently, not just wider: shoulders broader than the hips and sloping into a short
 * thick neck, a flat chest under the bib, the belly carried low and forward (widest at the waistband), thighs set
 * under the hips and a wider stance, arms hanging out clear of the belly.
 */
export const heft = (b: Build): number => Math.min(1, Math.max(0, (b.bulk - 1) / 0.4));
/** The hip joints' half-spread: closer in on a heavy build, so the thighs (thicker) stay under the hips. */
/** The same trouser thickness used by rendering and seat/knee clearance. */
export const legScale = (cues: Cue[]): number => cues.includes("bib") ? 1.2 : cues.includes("bands") ? 1.15 : 1;

export const hipX = (b: Build): number => b.hw * (0.75 - 0.25 * heft(b));

export function joints(H: number, b: Build, pose: Pose, figure: Figure): Joints {
  const u = H / 6;
  const ankleY = 0.07;
  const standHip = H * 0.49;
  const leg = standHip - ankleY;
  const thigh = leg / 2;
  const shin = leg / 2;
  const thighR = 0.27 * u * b.bulk;
  const clothes = legScale(figure.dress ?? deposit.faces.find(f => f.id === figure.face)?.cues ?? []);
  const clothedThighR = thighR * clothes * (1 + .15 * heft(b));
  const shinR = 0.18 * u * b.bulk * clothes;
  const hip: THREE.Vector3[] = [];
  const knee: THREE.Vector3[] = [];
  const ankle: THREE.Vector3[] = [];
  const toe: THREE.Vector3[] = [];
  const instep: THREE.Vector3[] = [];
  const lie = pose.kind === "lie";
  // The ground under a standing figure: its height at a point of the figure's frame, and which way is up from it.
  const rise = Math.tan((pose.slope?.ahead ?? 0) * DEG);
  const riseL = Math.tan((pose.slope?.left ?? 0) * DEG);
  const ground = (x: number, z: number): number => z * rise + x * riseL;
  const groundUp = v3(-riseL, 1, -rise).normalize();
  const step = pose.step ?? [0, 0];
  const flatFoot = (s: number): void => {
    toe.push(orth(v3(s * 0.12, 0, 1), groundUp).normalize());
    instep.push(groundUp.clone());
  };
  let pelvis: THREE.Vector3;
  let lean = pose.lean;
  const kneel = pose.kneel && (pose.kind === "stand" || pose.kind === "crouch") ? pose.kneel : null;
  if (pose.kind === "sit") {
    pelvis = v3(0, pose.seat === undefined ? thighR * 0.9 : pose.seat + clothedThighR, -0.05);
    SIDES.forEach((s, i) => {
      const hp = v3(s * hipX(b), pelvis.y, pelvis.z);
      hip.push(hp);
      const how: FloorLeg | undefined = Array.isArray(pose.floor) ? pose.floor[i] : pose.floor;
      if (how === "out") {
        // Straight out along the floor, the knee a little up, resting on the heel, toes up and rolled out.
        const [kn, an] = bend(hp, v3(s * b.hw * 1.05, ankleY, pelvis.z + leg * 0.97), thigh, shin, v3(s * 0.2, 1, 0));
        knee.push(kn);
        ankle.push(an);
        const t = v3(s * 0.35, 1, 0.12).normalize();
        toe.push(t);
        instep.push(orth(v3(0, 0, -1), t).normalize());
      } else if (how === "up") {
        // The knee drawn up, the foot flat on the floor in front.
        const [kn, an] = bend(hp, v3(s * b.hw * 0.9, ankleY, pelvis.z + leg * 0.6), thigh, shin, v3(s * 0.15, 1, 0.2));
        knee.push(kn);
        ankle.push(an);
        flatFoot(s);
      } else if (how === "tucked") {
        // Folded down on the floor: the knee out in front, the foot back beside the hip, lying on its outer edge.
        const [kn, an] = bend(hp, v3(s * (b.hw * 0.75 + 0.1), ankleY, pelvis.z + 0.02), thigh, shin, v3(s * 0.8, 0, 1));
        knee.push(kn);
        ankle.push(an);
        const t = v3(s * 0.35, 0, -1).normalize();
        toe.push(t);
        instep.push(orth(v3(s, 0.4, 0), t).normalize());
      } else if (pose.step) {
        // Feet down on a stair (or the floor) below the seat.
        const [kn, an] = bend(hp, v3(s * b.hw * 0.85, ankleY + step[i], pelvis.z + thigh * 1.1), thigh, shin, v3(0, 1, 1));
        knee.push(kn);
        ankle.push(an);
        flatFoot(s);
      } else {
        const kn = hp.clone().add(v3(s * 0.02, 0, thigh));
        knee.push(kn);
        ankle.push(kn.clone().add(v3(0, -shin, 0.04)));
        flatFoot(s);
      }
    });
  } else if (kneel) {
    // A knee on the ground (or both): that thigh near upright, the shin along the floor behind, toes tucked under;
    // the other foot planted ahead, thigh level, as in a proposal.
    const kneeY = Math.max(shinR * 1.12, clothedThighR * .8);
    const ahead = 0.05;
    pelvis = v3(0, kneeY + Math.sqrt(Math.max(0, thigh * thigh - ahead * ahead - (b.hw * .8 - hipX(b)) ** 2)), 0);
    SIDES.forEach((s, i) => {
      const down = kneel === "both" || (kneel === "left" ? i === 0 : i === 1);
      const hp = v3(s * hipX(b), pelvis.y, 0);
      hip.push(hp);
      if (down) {
        const kn = v3(s * b.hw * 0.8, kneeY, ahead);
        knee.push(kn);
        const heel = Math.max(ankleY, shinR * (clothes > 1 ? 1 : .72));
        ankle.push(kn.clone().add(v3(0, heel - kneeY, -Math.sqrt(Math.max(0, shin * shin - (heel - kneeY) ** 2)))));
        // Thick trouser cuffs must clear the floor too. Tuck the toes while lifting the ankle, not the whole shoe.
        const axis = v3(-1, 0, 0), normal = v3(0, 1, 0);
        let low = 0, high = 55 * DEG;
        for (let n = 0; n < 24; n++) {
          const pitch = (low + high) / 2;
          const depth = -shoeSupport(u, b, v3(0, 0, -1).applyAxisAngle(axis, pitch), normal.clone().applyAxisAngle(axis, pitch), normal);
          if (depth < heel) low = pitch; else high = pitch;
        }
        toe.push(v3(0, 0, -1).applyAxisAngle(axis, (low + high) / 2));
        instep.push(normal.clone().applyAxisAngle(axis, (low + high) / 2));
      } else {
        const [kn, an] = bend(hp, v3(s * b.hw * 0.95, ankleY, thigh * 0.95), thigh, shin, v3(0, 1, 0.4));
        knee.push(kn);
        ankle.push(an);
        flatFoot(s);
      }
    });
  } else if (pose.kind === "crouch") {
    pelvis = v3(0, ankleY + leg * 0.42, -0.14);
    for (const s of SIDES) {
      const hp = v3(s * hipX(b), pelvis.y, pelvis.z);
      const [kn, an] = bend(hp, v3(s * b.hw * 0.95, ankleY, 0.06), thigh, shin, v3(s * 0.3, 0, 1));
      hip.push(hp);
      knee.push(kn);
      ankle.push(an);
      flatFoot(s);
    }
    lean = Math.max(lean, 25);
  } else {
    // Lying down the knees fall a little apart and bend (towards the front, which is up), the feet roll outwards.
    const knees = lie ? Math.max(pose.knees, 14) : pose.knees;
    const drop = leg * (1 - Math.cos((knees / 2) * DEG));
    const st = lie ? 0 : ((pose.stride ?? 0) / 2) * DEG;
    const reach = leg - drop;
    // Each foot where it stands (on a step, on the slope); the hips over the lower one, the other knee bending more.
    const feet = SIDES.map((s, i) => {
      // (A heavy build stands with its feet further apart.)
      const x = s * b.hw * (lie ? 1.25 : 0.85 + 0.12 * heft(b));
      const z = (i === 0 ? 1 : -1) * reach * Math.sin(st);
      return v3(x, ankleY + (lie ? 0 : step[i] + ground(x, z)), z);
    });
    const low = Math.min(feet[0].y, feet[1].y) - ankleY;
    pelvis = v3(0, ankleY + reach * Math.cos(st) + low, 0);
    SIDES.forEach((s, i) => {
      const hp = v3(s * hipX(b), pelvis.y, 0);
      const [kn, an] = bend(hp, feet[i], thigh, shin, v3(lie ? s * 0.25 : 0, 0, 1));
      hip.push(hp);
      knee.push(kn);
      ankle.push(an);
      if (lie) {
        toe.push(v3(s * 0.65, 0, 0.75).normalize());
        instep.push(v3(0, 1, 0));
      } else flatFoot(s);
    });
  }
  // The whole body tilted from the ankles (the feet stay put): R turns, T turns about the ankles' height.
  const R = new THREE.Matrix4();
  if (!lie && pose.tilt) R.makeRotationZ(-(pose.tilt.side ?? 0) * DEG).multiply(new THREE.Matrix4().makeRotationX(-(pose.tilt.back ?? 0) * DEG));
  const pivotY = Math.min(ankle[0].y, ankle[1].y);
  const T = new THREE.Matrix4().makeTranslation(0, pivotY, 0).multiply(R).multiply(new THREE.Matrix4().makeTranslation(0, -pivotY, 0));
  if (pose.seat === undefined) {
    pelvis.applyMatrix4(T);
    for (const p of [...hip, ...knee]) p.applyMatrix4(T);
  }
  const footMiss: [number | null, number | null] = [null, null];
  let pelvisDrop = 0;
  if (!lie && (pose.feet || pose.hipShift || pose.seat !== undefined)) {
    const shifted = v3(pose.hipShift?.[0] ?? 0, 0, pose.hipShift?.[1] ?? 0);
    pelvis.add(shifted);
    for (const hp of hip) hp.add(shifted);
    const targets = ankle.map(p => p.clone());
    const supports = pose.feet ?? [null, null];
    for (let i = 0; i < 2; i++) {
      const foot = supports[i];
      if (!foot) continue;
      const normal = v3(...(foot.normal ?? [0, 1, 0])).normalize();
      if (normal.lengthSq() < .5) throw new Error("Foot support needs a nonzero normal");
      const fwd = orth(v3(...(foot.toe ?? [SIDES[i] * .12, 0, 1])), normal);
      if (fwd.lengthSq() < 1e-8) fwd.copy(orth(Math.abs(normal.z) < .9 ? v3(0, 0, 1) : v3(1, 0, 0), normal));
      fwd.normalize();
      const axis = normal.clone().cross(fwd).normalize();
      toe[i] = fwd.clone().applyAxisAngle(axis, (foot.pitch ?? 0) * DEG);
      instep[i] = normal.clone().applyAxisAngle(axis, (foot.pitch ?? 0) * DEG);
      targets[i] = v3(...foot.at).addScaledVector(normal, -shoeSupport(u, b, toe[i], instep[i], normal));
    }
    // Rising onto both forefeet lifts the body; a single raised heel leaves weight on the other leg.
    if (pose.kind === "stand" && !kneel) {
      const planted = [0, 1].filter(i => !supports[i]?.air);
      if (planted.length && planted.every(i => (supports[i]?.pitch ?? 0) > 0)) {
        const lift = Math.max(0, Math.min(...planted.map(i => targets[i].y - ankle[i].y)));
        pelvis.y += lift; for (const hp of hip) hp.y += lift;
      }
    }
    // Intersect both planted legs' feasible vertical intervals. Keep x/z of the authored hips.
    // A fixed seat or kneeling pose takes priority over lowering; impossible feet report their miss.
    if (pose.kind !== "sit" && !kneel) {
      let low = -Infinity, high = Infinity;
      for (let i = 0; i < 2; i++) if (!supports[i]?.air) {
        const dx = targets[i].x - hip[i].x, dz = targets[i].z - hip[i].z;
        const verticalSquared = (thigh + shin - .0001) ** 2 - dx * dx - dz * dz;
        if (verticalSquared < 0) continue; // Lowering cannot fix a support beyond horizontal reach.
        const reachY = Math.sqrt(verticalSquared);
        const rel = hip[i].y - pelvis.y;
        low = Math.max(low, targets[i].y - reachY - rel);
        high = Math.min(high, targets[i].y + reachY - rel);
      }
      if (low <= high && Number.isFinite(high)) {
        const drop = Math.max(0, pelvis.y - high);
        pelvis.y -= drop;
        for (const hp of hip) hp.y -= drop;
        pelvisDrop = drop;
      }
    }
    for (let i = 0; i < 2; i++) {
      // Preserve the authored knee side while recovering exact bone lengths after a hip shift or tilt.
      const hint = knee[i].clone().sub(hip[i]);
      let [kn, an] = bend(hip[i], targets[i], thigh, shin, hint);
      if (pose.seat !== undefined && pose.kind === "sit") {
        const kneeFloor = pose.seat + clothedThighR * .8;
        if (kn.y < kneeFloor) {
          // A high chair must leave the feet hanging rather than send the thighs through its seat.
          const dy = Math.min(thigh, kneeFloor - hip[i].y);
          const forward = targets[i].clone().sub(hip[i]); forward.y = 0;
          if (forward.lengthSq() < 1e-8) forward.set(0, 0, 1);
          kn = hip[i].clone().addScaledVector(forward.normalize(), Math.sqrt(Math.max(0, thigh * thigh - dy * dy))).add(v3(0, dy, 0));
          an = kn.clone().addScaledVector(targets[i].clone().sub(kn).normalize(), shin);
        }
      }
      knee[i] = kn; ankle[i] = an;
      footMiss[i] = an.distanceTo(targets[i]);
    }
  }
  const leanR = new THREE.Matrix4().makeRotationX(lean * DEG);
  const up = v3(0, 1, 0).applyMatrix4(leanR).applyMatrix4(R);
  const front = v3(0, 0, 1).applyMatrix4(leanR).applyMatrix4(R);
  const twist = (pose.twist ?? 0) * DEG;
  const turn = new THREE.Matrix4().makeRotationAxis(up, twist);
  let side = v3(1, 0, 0).applyMatrix4(R).applyMatrix4(turn);
  let chestFront = front.clone().applyMatrix4(turn);
  const hs = headScale(b);
  const rx = 0.38 * u * hs;
  const ry = 0.5 * u * hs;
  const rz = 0.43 * u * hs;
  const torsoLen = H - (0.13 * u + ry * 1.85) - standHip;
  const neck = pelvis.clone().addScaledVector(up, torsoLen);
  const waist = pelvis.clone().addScaledVector(up, torsoLen * .45);
  let spineFrames: [THREE.Matrix4, THREE.Matrix4] | undefined;
  let chestUp = up.clone();
  if (pose.spine) {
    const lower = R.clone().multiply(leanR).multiply(jointRotation(pose.spine[0]));
    const upperFrame = lower.clone().multiply(jointRotation(pose.spine[1])).multiply(new THREE.Matrix4().makeRotationY(twist));
    up.copy(v3(0, 1, 0).transformDirection(lower));
    front.copy(v3(0, 0, 1).transformDirection(lower));
    chestUp = v3(0, 1, 0).transformDirection(upperFrame);
    side = v3(1, 0, 0).transformDirection(upperFrame);
    chestFront = v3(0, 0, 1).transformDirection(upperFrame);
    waist.copy(pelvis).addScaledVector(up, torsoLen * .45);
    neck.copy(waist).addScaledVector(chestUp, torsoLen * .55);
    spineFrames = [lower, upperFrame];
  }
  let neckUp = chestUp.clone();
  const tip = (lean - (lie ? pose.head - 8 : pose.head)) * DEG;
  const headUp = v3(0, Math.cos(tip), Math.sin(tip)).applyMatrix4(R);
  const headC = neck.clone().addScaledVector(up, 0.13 * u).addScaledVector(headUp, ry * 0.85);
  let head = new THREE.Matrix4().makeTranslation(headC.x, headC.y, headC.z)
    .multiply(R)
    .multiply(new THREE.Matrix4().makeRotationX(tip))
    .multiply(new THREE.Matrix4().makeRotationY(pose.yaw * DEG + twist + (lie && pose.yaw === 0 ? 14 * DEG : 0)))
    .multiply(new THREE.Matrix4().makeRotationZ(-(pose.roll ?? 0) * DEG));
  if (pose.spine || pose.neck) {
    const chestRotation = spineFrames?.[1] ?? R.clone().multiply(leanR).multiply(new THREE.Matrix4().makeRotationY(twist));
    const neckRotation = chestRotation.clone().multiply(jointRotation(pose.neck ?? {}));
    neckUp = v3(0, 1, 0).transformDirection(neckRotation);
    const headRotation = neckRotation.clone().multiply(new THREE.Matrix4().makeRotationX(-pose.head * DEG))
      .multiply(new THREE.Matrix4().makeRotationY(pose.yaw * DEG)).multiply(new THREE.Matrix4().makeRotationZ(-(pose.roll ?? 0) * DEG));
    const centre = neck.clone().addScaledVector(neckUp, .13 * u).addScaledVector(v3(0, 1, 0).transformDirection(headRotation), ry * .85);
    head = headRotation.setPosition(centre);
  }
  const body = new THREE.Matrix4().makeTranslation(pelvis.x, pelvis.y, pelvis.z).multiply(spineFrames?.[0] ?? R.clone().multiply(leanR));
  const chest = spineFrames ? spineFrames[1].clone().setPosition(neck.clone().addScaledVector(chestUp, -neck.distanceTo(pelvis))) : body.clone().multiply(new THREE.Matrix4().makeRotationY(twist));
  const upper = ARM.upper * u;
  const fore = ARM.fore * u;
  const shoulder: THREE.Vector3[] = [];
  const elbow: THREE.Vector3[] = [];
  const wrist: THREE.Vector3[] = [];
  const reachMiss: [number | null, number | null] = [null, null];
  // Posed arms hang from the world's down, or with `withBody` from the torso's.
  const withBody = spineFrames?.[1] ?? leanR.clone().premultiply(R);
  // A heavy build's shoulders stand further out, past the belly, and its arms hang out round it.
  const hf = heft(b);
  SIDES.forEach((s, i) => {
    const sh = neck.clone().addScaledVector(chestUp, -0.3 * u + (pose.shoulders?.[i] ?? 0)).addScaledVector(side, s * b.sw * (1 + 0.12 * hf));
    shoulder.push(sh);
    const target = pose.reach[i];
    const elbowAt = pose.hands?.elbow[i];
    if (target && !lie) {
      const t = toLocal(figure, target);
      // Solve to the hand centre as an extension of the forearm, then recover the wrist.
      // An authored elbow is a bend hint, never permission to stretch either bone.
      const pole = pose.pole?.[i];
      const hint = pole ? v3(...pole) : elbowAt ? toLocal(figure, elbowAt).sub(sh) : v3(s * 0.6, -1, -0.5);
      const solved = solveHand(sh, t, upper, fore, HAND.centre * u * handScale(b), hint);
      elbow.push(solved.elbow);
      wrist.push(solved.wrist);
      reachMiss[i] = solved.shortfall;
    } else {
      const a = lie && isHang(pose.arms[i]) ? LIE_ARM : pose.arms[i];
      const out = a.out + 9 * hf;
      const upperDir = armDir(a.fwd, out, s);
      const foreDir = armDir(a.fwd + a.elbow, out, s);
      // The forearm swung in (or out) about the upper arm.
      if (a.turn) foreDir.applyAxisAngle(upperDir, s * a.turn * DEG);
      if (a.withBody) {
        upperDir.applyMatrix4(withBody);
        foreDir.applyMatrix4(withBody);
      }
      const armTurn = spineFrames ? (a.withBody ? new THREE.Matrix4() : new THREE.Matrix4().makeRotationY(Math.atan2(chestFront.x, chestFront.z))) : turn;
      const el = sh.clone().addScaledVector(upperDir.applyMatrix4(armTurn), upper);
      elbow.push(el);
      wrist.push(el.clone().addScaledVector(foreDir.applyMatrix4(armTurn), fore));
    }
  });
  const pair = <T,>(l: T[]): [T, T] => [l[0], l[1]];
  return {
    u, pelvis, neck, waist, chestUp, neckUp, spineFrames, spineLength: torsoLen, footMiss, pelvisDrop, up, front, side, chestFront, twist, head, body, chest, rx, ry, rz, thighR, reachMiss,
    shoulder: pair(shoulder), elbow: pair(elbow), wrist: pair(wrist), hip: pair(hip), knee: pair(knee), ankle: pair(ankle),
    toe: pair(toe), instep: pair(instep),
  };
}


/** Rotation of one relative joint, with tilt before twist. */
function jointRotation(j: SpineJoint): THREE.Matrix4 {
  return new THREE.Matrix4().makeRotationX((j.bend ?? 0) * DEG)
    .multiply(new THREE.Matrix4().makeRotationZ(-(j.side ?? 0) * DEG))
    .multiply(new THREE.Matrix4().makeRotationY((j.twist ?? 0) * DEG));
}

/** A bent torso section, measured from crotch (0) to neck (1). Existing lofts use these same frames. */
export function spineSection(J: Joints, t: number): { c: THREE.Vector3; side: THREE.Vector3; front: THREE.Vector3 } {
  const frames = J.spineFrames!;
  const length = J.spineLength + .4 * J.u;
  const d = t * length - .4 * J.u;
  const lowerLength = J.spineLength * .45;
  const c = d <= lowerLength ? J.pelvis.clone().addScaledVector(J.up, d) : J.waist.clone().addScaledVector(J.chestUp, d - lowerLength);
  const fraction = THREE.MathUtils.smoothstep(d / J.spineLength, .25, .7);
  const rotation = new THREE.Quaternion().setFromRotationMatrix(frames[0]).slerp(new THREE.Quaternion().setFromRotationMatrix(frames[1]), fraction);
  return { c, side: v3(1, 0, 0).applyQuaternion(rotation), front: v3(0, 0, 1).applyQuaternion(rotation) };
}

/** Lowest shoe vertex relative to the ankle along a support normal, using the rendered shoe's warp. */
export function shoeSupport(u: number, b: Build, toe: THREE.Vector3, up: THREE.Vector3, normal: THREE.Vector3): number {
  const x = up.clone().cross(toe).normalize();
  const length = .8 * u * Math.min(b.bulk, 1.2), width = .33 * u * Math.min(b.bulk, 1.2);
  let low = Infinity;
  // Include both normal and low-detail mesh vertices; all lie on or above the support plane.
  for (const [cols, rows] of [[9, 7], [6, 5]]) for (let a = 0; a <= rows; a++) for (let k = 0; k < cols; k++) {
    const th = a / rows * Math.PI, ph = k / cols * Math.PI * 2 - Math.PI / 2;
    const p = v3(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th));
    shoeWarp(p);
    const v = x.clone().multiplyScalar(p.x * width / 2).addScaledVector(up, p.y * .075 - .045).addScaledVector(toe, (p.z / 2 + .28) * length);
    low = Math.min(low, v.dot(normal));
  }
  return low;
}
