import * as THREE from "three";
import type { Figure } from "../../game/types";
import { HANG, type Pose } from "../poses/model";
import { handShape, joints, orth, shoeOf, SIDES, spineSection, v3, type Build, type Joints } from "../skeleton";

/**
 * 18-bone humanoid skeleton driven directly from `skeleton.ts` `Joints`.
 *
 * Rest pose is built per character `(H, b)` with exact matching limb lengths so
 * Linear Blend Skinning never stretches or shrinks limbs, and every child bone
 * frame is parallel-transported from its parent so elbow/knee bends stay twist-free.
 */
export const BONE = {
  PELVIS: 0,
  SPINE1: 1,
  SPINE2: 2,
  CHEST: 3,
  NECK: 4,
  HEAD: 5,
  UPPER_ARM_L: 6,
  FOREARM_L: 7,
  HAND_L: 8,
  UPPER_ARM_R: 9,
  FOREARM_R: 10,
  HAND_R: 11,
  THIGH_L: 12,
  SHIN_L: 13,
  FOOT_L: 14,
  THIGH_R: 15,
  SHIN_R: 16,
  FOOT_R: 17,
} as const;

export const BONE_COUNT = 18;

export const BONE_NAMES: readonly string[] = [
  "pelvis", "spine1", "spine2", "chest", "neck", "head",
  "upperArmL", "forearmL", "handL",
  "upperArmR", "forearmR", "handR",
  "thighL", "shinL", "footL",
  "thighR", "shinR", "footR",
];

/** Parent index for each bone (-1 for root). */
export const BONE_PARENTS: readonly number[] = [
  -1, 0, 1, 2, 3, 4,
  3, 6, 7,
  3, 9, 10,
  0, 12, 13,
  0, 15, 16,
];

/** Standing A-pose used to construct smooth rest geometry and bind-pose inverses. */
export const REST_POSE: Pose = {
  kind: "stand",
  lean: 0,
  head: 0,
  yaw: 0,
  knees: 2,
  arms: [
    { ...HANG, out: 18, fwd: 0, elbow: 6 },
    { ...HANG, out: 18, fwd: 0, elbow: 6 },
  ],
  reach: [null, null],
};

export interface RigState {
  /** Rest-pose joints (exact same H & Build as posed, neutral A-pose). */
  restJ: Joints;
  /** Posed joints from `skeleton.ts`. */
  poseJ: Joints;
  /** Rest-pose bone matrices in figure-local space (used to author rest geometry & boneInverses). */
  restMats: THREE.Matrix4[];
  /** Posed bone matrices in figure-local space. */
  poseMats: THREE.Matrix4[];
  /** Live Three.js Bone array (hierarchical) and Skeleton ready for `SkinnedMesh.bind`. */
  bones: THREE.Bone[];
  skeleton: THREE.Skeleton;
  /** Head scale refinements (adult ~6.8 heads instead of 6-head bobblehead). */
  headScale: number;
  /** Rest-pose head centre in figure-local space (adjusted slightly so chin sits naturally on neck). */
  restHeadCenter: THREE.Vector3;
}

const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _inv = new THREE.Matrix4();

/** Build an orthonormal right-handed Matrix4 at `origin` with Y along `yAxis` and Z as close as possible to `zHint`. */
function makeFrame(origin: THREE.Vector3, yAxis: THREE.Vector3, zHint: THREE.Vector3): THREE.Matrix4 {
  const y = yAxis.clone().normalize();
  const z = orth(zHint, y);
  if (z.lengthSq() < 1e-6) z.copy(orth(Math.abs(y.z) < 0.9 ? v3(0, 0, 1) : v3(1, 0, 0), y));
  z.normalize();
  const x = y.clone().cross(z).normalize();
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(origin);
}

/**
 * Parallel-transport a parent bone's frame onto a child bone whose Y axis is `childDir` (unit).
 * Using shortest-arc quaternion from `parentY` to `childDir` eliminates axial twist on bends.
 */
function transportFrame(parent: THREE.Matrix4, origin: THREE.Vector3, childDir: THREE.Vector3): THREE.Matrix4 {
  parent.extractBasis(_x, _y, _z);
  const y = childDir.clone().normalize();
  _y.normalize();
  const dot = THREE.MathUtils.clamp(_y.dot(y), -1, 1);
  if (dot < -0.9995) {
    // 180° flip fallback: rotate around parent X
    _q.setFromAxisAngle(_x.normalize(), Math.PI);
  } else {
    _q.setFromUnitVectors(_y, y);
  }
  const x = _x.clone().applyQuaternion(_q).normalize();
  const z = x.clone().cross(y).normalize();
  const xFix = y.clone().cross(z).normalize();
  return new THREE.Matrix4().makeBasis(xFix, y, z).setPosition(origin);
}

/** Compute torso ring centre & basis at fraction `t` (0 = crotch, 1 = neck) directly from `Joints`. */
export function torsoFrameAt(J: Joints, pose: Pose, b: Build, t: number): THREE.Matrix4 {
  const crotch = J.pelvis.clone().addScaledVector(J.up, -0.4 * J.u);
  const torsoLen = J.neck.distanceTo(crotch);
  const turn = J.twist * THREE.MathUtils.smoothstep(t, 0.35, 0.8);
  const rot = new THREE.Matrix4().makeRotationAxis(J.up, turn);
  const section = J.spineFrames ? spineSection(J, t) : null;
  const side = (section?.side ?? v3(1, 0, 0).applyMatrix4(rot)).clone().normalize();
  const front = (section?.front ?? J.front.clone().applyMatrix4(rot)).clone().normalize();
  const c = (section?.c ?? crotch.clone().addScaledVector(J.up, t * torsoLen)).clone();
  if (pose.shoulders) {
    const weight = Math.max(0, 1 - Math.abs(t - 0.84) / 0.16);
    c.addScaledVector(J.chestUp, (pose.shoulders[0] + pose.shoulders[1]) * 0.5 * weight);
    side.addScaledVector(J.chestUp, ((pose.shoulders[0] - pose.shoulders[1]) / (2 * b.sw)) * weight).normalize();
  }
  const up = front.clone().cross(side).normalize();
  // Ensure `up` points along torso up (cross order: side x up = front => z x x = y)
  if (up.dot(J.up) < 0) up.negate();
  const sideFix = up.clone().cross(front).normalize();
  return new THREE.Matrix4().makeBasis(sideFix, up, front).setPosition(c);
}

/** Compute all 18 bone world matrices (in figure-local space) for a given `Joints` & `Pose`. */
function computeBoneMatrices(J: Joints, pose: Pose, b: Build, headScale: number): THREE.Matrix4[] {
  const mats: THREE.Matrix4[] = new Array(BONE_COUNT);

  // Spine chain
  mats[BONE.PELVIS] = makeFrame(J.pelvis, J.up, J.front);
  mats[BONE.SPINE1] = torsoFrameAt(J, pose, b, 0.42);
  mats[BONE.SPINE2] = torsoFrameAt(J, pose, b, 0.72);
  mats[BONE.CHEST] = torsoFrameAt(J, pose, b, 0.90);

  // Neck & Head
  mats[BONE.NECK] = makeFrame(J.neck, J.neckUp, J.chestFront);
  // Adjust head centre slightly lower onto the neck when adult head is sleeker so neck never looks elongated.
  const headMat = J.head.clone();
  const headDown = (1 - headScale) * J.ry * 0.65;
  const hy = new THREE.Vector3().setFromMatrixColumn(headMat, 1).normalize();
  const hp = new THREE.Vector3().setFromMatrixPosition(headMat).addScaledVector(hy, -headDown);
  headMat.setPosition(hp);
  mats[BONE.HEAD] = headMat;

  // Arms: Y points down the limb from shoulder -> elbow -> wrist.
  const chestMat = mats[BONE.CHEST];
  SIDES.forEach((s, i) => {
    const idxU = i === 0 ? BONE.UPPER_ARM_L : BONE.UPPER_ARM_R;
    const idxF = i === 0 ? BONE.FOREARM_L : BONE.FOREARM_R;
    const idxH = i === 0 ? BONE.HAND_L : BONE.HAND_R;
    const sh = J.shoulder[i];
    const el = J.elbow[i];
    const wr = J.wrist[i];
    const uDir = el.clone().sub(sh);
    if (uDir.lengthSq() < 1e-6) uDir.set(0, -1, 0);
    else uDir.normalize();
    const fDir = wr.clone().sub(el);
    if (fDir.lengthSq() < 1e-6) fDir.copy(uDir);
    else fDir.normalize();

    // Base frame for upper arm: parallel-transported from an inverted-Y chest reference
    // (because arms hang -Y while chest is +Y) so arm hanging down aligns cleanly with chest front!
    const chestDown = chestMat.clone();
    chestDown.extractBasis(_x, _y, _z);
    // Right-handed frame pointing down: X = -chestX * s? Keep consistent right-handed: (-x, -y, z)
    const armRef = new THREE.Matrix4().makeBasis(_x.clone().negate(), _y.clone().negate(), _z.clone()).setPosition(sh);
    const upperMat = transportFrame(armRef, sh, uDir);
    const foreMat = transportFrame(upperMat, el, fDir);

    // Hand frame directly from `handShape` so palms orient to props/gestures!
    const hs = handShape(J, b, pose, i);
    const handMat = hs.palm.rot.clone().setPosition(wr);
    // Ensure right-handed determinant (+1)
    if (handMat.determinant() < 0) {
      handMat.extractBasis(_x, _y, _z);
      handMat.makeBasis(_x.negate(), _y, _z).setPosition(wr);
    }

    mats[idxU] = upperMat;
    mats[idxF] = foreMat;
    mats[idxH] = handMat;
    void s;
  });

  // Legs: Y points down the limb from hip -> knee -> ankle.
  const pelvisMat = mats[BONE.PELVIS];
  pelvisMat.extractBasis(_x, _y, _z);
  const legRef = new THREE.Matrix4().makeBasis(_x.clone().negate(), _y.clone().negate(), _z.clone());
  SIDES.forEach((_s, i) => {
    const idxT = i === 0 ? BONE.THIGH_L : BONE.THIGH_R;
    const idxS = i === 0 ? BONE.SHIN_L : BONE.SHIN_R;
    const idxFt = i === 0 ? BONE.FOOT_L : BONE.FOOT_R;
    const hp = J.hip[i];
    const kn = J.knee[i];
    const an = J.ankle[i];
    const tDir = kn.clone().sub(hp);
    if (tDir.lengthSq() < 1e-6) tDir.set(0, -1, 0);
    else tDir.normalize();
    const sDir = an.clone().sub(kn);
    if (sDir.lengthSq() < 1e-6) sDir.copy(tDir);
    else sDir.normalize();

    const thighMat = transportFrame(legRef, hp, tDir);
    const shinMat = transportFrame(thighMat, kn, sDir);

    const shoe = shoeOf(J, b, i);
    const footMat = new THREE.Matrix4().makeBasis(shoe.x, shoe.up, shoe.f).setPosition(an);
    if (footMat.determinant() < 0) {
      footMat.extractBasis(_x, _y, _z);
      footMat.makeBasis(_x.negate(), _y, _z).setPosition(an);
    }

    mats[idxT] = thighMat;
    mats[idxS] = shinMat;
    mats[idxFt] = footMat;
  });

  return mats;
}

/** Write a list of figure-local bone matrices into a hierarchical `THREE.Bone[]`. */
export function applyMatricesToBones(bones: THREE.Bone[], localWorldMats: THREE.Matrix4[]): void {
  for (let i = 0; i < BONE_COUNT; i++) {
    const p = BONE_PARENTS[i];
    if (p < 0) {
      _m.copy(localWorldMats[i]);
    } else {
      _inv.copy(localWorldMats[p]).invert();
      _m.multiplyMatrices(_inv, localWorldMats[i]);
    }
    _m.decompose(bones[i].position, bones[i].quaternion, bones[i].scale);
    bones[i].updateMatrix();
  }
  bones[0].updateMatrixWorld(true);
}

/**
 * Build the complete 18-bone `THREE.Skeleton` rig for a figure, computing rest-pose
 * bind inverses and applying the figure's exact solved `Pose` from `skeleton.ts`.
 */
export function buildRig(H: number, b: Build, pose: Pose, figure: Figure): RigState {
  // Refined proportions: shift adults from chibi 6-head Mii toward stylized 6.9-head editorial proportions;
  // keep child (Pip) closer to child proportions.
  const headScale = b.child ? 0.94 : 0.87;
  const restJ = joints(H, b, REST_POSE, figure);
  const poseJ = joints(H, b, pose, figure);

  const restMats = computeBoneMatrices(restJ, REST_POSE, b, headScale);
  const poseMats = computeBoneMatrices(poseJ, pose, b, headScale);

  const bones: THREE.Bone[] = [];
  for (let i = 0; i < BONE_COUNT; i++) {
    const bone = new THREE.Bone();
    bone.name = BONE_NAMES[i];
    bones.push(bone);
  }
  for (let i = 0; i < BONE_COUNT; i++) {
    const p = BONE_PARENTS[i];
    if (p >= 0) bones[p].add(bones[i]);
  }

  // Compute exact bind-pose inverses from rest matrices (in figure-local space).
  const boneInverses = restMats.map((mat) => mat.clone().invert());

  // Apply the posed bone transforms to the hierarchy.
  applyMatricesToBones(bones, poseMats);

  const skeleton = new THREE.Skeleton(bones, boneInverses);
  const restHeadCenter = new THREE.Vector3().setFromMatrixPosition(restMats[BONE.HEAD]);

  return {
    restJ,
    poseJ,
    restMats,
    poseMats,
    bones,
    skeleton,
    headScale,
    restHeadCenter,
  };
}
