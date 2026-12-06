import * as THREE from "three";
import { FACES } from "../../game/faces";
import type { Face, Figure } from "../../game/types";
import type { CardMaterial } from "../figures";
import { readSwitches } from "../looks";
import type { Pose } from "../poses/model";
import { BUILDS, DEG, FALLBACK, momentOf, poseOf, POSES, SIDES, tableReach, toLocal, v3 } from "../skeleton";
import { fill, flat, INK, oval, painted, riggedAtlas, type FaceMarks } from "./atlas";
import { addBodyExtras, addHairAndHeadgear } from "./hair";
import { resolveOutfit } from "./outfits";
import { BONE, buildRig } from "./rig";
import { addLayeredGarments, addSculptedHead, addSkinnedArms, addSkinnedLegsAndShoes, addTorsoAndNeck, RiggedMesher, skin1 } from "./sculpt";
import { kitHooks, riggedMaterialsFor, riggedResolution } from "./shader";

export interface Around {
  wet: boolean;
  foil: boolean;
}

export function aroundOf(figure: Figure): Around {
  const moment = momentOf(figure);
  if (!moment) return { wet: false, foil: false };
  const i = moment.figures.indexOf(figure);
  const wet = moment.props.some((p) => p.id === `drop-${i}-a` || p.id === `puddle-${i}`);
  const foil = moment.props.some(
    (p) => p.id === "foil-blanket" && Math.hypot(p.position[0] - figure.position[0], p.position[2] - figure.position[2]) < 0.4,
  );
  return { wet, foil };
}

function pennedIn(figure: Figure, face: Face): boolean {
  const moment = momentOf(figure);
  if (!moment) return false;
  const [x, y, z] = figure.position;
  return moment.props.some((p) => {
    const under = p.position[1] - p.size[1] / 2 - y;
    return under > face.height * 0.6 && under < face.height * 1.3 &&
      Math.abs(p.position[0] - x) < p.size[0] / 2 && Math.abs(p.position[2] - z) < p.size[2] / 2 && !p.turn;
  });
}

const drawnSize = new THREE.Vector2();

/** Build Veto the cat in the same cohesive ink-contoured gouache style (sleek sculpted body, torn left ear). */
function buildRiggedCat(m: RiggedMesher, face: Face, figure: Figure): void {
  const k = face.height / 0.44;
  const c = flat(face.color);
  const penned = pennedIn(figure, face);
  const moment = momentOf(figure);
  const paws = ((moment ? tableReach(moment, figure) : null) ?? [null, null]).map((p) => (p ? toLocal(figure, p) : null));
  const leap = Boolean(moment && POSES[moment.id]?.[figure.id]?.leap);
  const L = face.width * (leap ? 0.68 : 0.55) * k;

  if (penned) m.frame.makeTranslation(0, 0, -0.03);
  if (leap) m.frame.makeTranslation(0, 0.04 * k, 0).multiply(new THREE.Matrix4().makeRotationX(-18 * DEG));

  const sk = skin1(BONE.PELVIS);
  // Sculpted cat torso (curved haunches -> waist -> chest)
  const bodyGeo = new THREE.SphereGeometry(1, 16, 12);
  const bm = new THREE.Matrix4().makeTranslation(0, 0.21 * k, 0).multiply(new THREE.Matrix4().makeScale(0.072 * k, 0.082 * k, L * 0.52));
  m.addGeo(bodyGeo, bm, c, sk, {
    warp: (p) => {
      if (p.z > 0.25) p.y += (p.z - 0.25) * 0.18;
      if (p.y < -0.4) p.y *= 0.85;
    },
  });

  // Sculpted cat head + muzzle
  const hc = v3(0, 0.31 * k, L * 0.5 + 0.036 * k);
  const hm = new THREE.Matrix4().makeTranslation(hc.x, hc.y, hc.z).multiply(new THREE.Matrix4().makeScale(0.068 * k, 0.060 * k, 0.064 * k));
  m.addGeo(bodyGeo, hm, c, sk);
  const muzzleM = new THREE.Matrix4().makeTranslation(hc.x, hc.y - 0.018 * k, hc.z + 0.048 * k).multiply(new THREE.Matrix4().makeScale(0.032 * k, 0.024 * k, 0.028 * k));
  m.addGeo(bodyGeo, muzzleM, c, sk);

  // Expressive amber cat eyes & pink nose decal
  const catFace = painted(`rcatface:${face.color}`, (g) => {
    fill(g, face.color);
    for (const s of [-1, 1]) {
      g.save();
      g.translate(0.5 + s * 0.18, 0.48);
      oval(g, "#e0c448", 0, 0, 0.11, 0.12);
      oval(g, INK, 0, 0, 0.032, 0.095);
      oval(g, "#fff8e0", -0.028, -0.035, 0.018, 0.018);
      g.restore();
    }
    oval(g, "#cc8c8c", 0.5, 0.72, 0.042, 0.032);
  });
  m.decal(hc.clone().add(v3(0, 0.002 * k, 0.066 * k)), v3(0, 0, 1), v3(0, 1, 0), 0.105 * k, catFace, sk);

  // Ears (left torn ear preserved!)
  for (const s of SIDES) {
    const dz = s * 0.014 * k;
    const base = hc.clone().add(v3(s * 0.04 * k, 0.04 * k, dz));
    const tip = hc.clone().add(v3(s * 0.056 * k, 0.115 * k, dz - 0.008 * k));
    if (s === 1) {
      const stump = base.clone().lerp(tip, 0.5);
      m.tube(base, stump, 0.028 * k, 0.017 * k, c, sk, { segs: 8, depth: 0.55 });
      m.tube(stump.clone().add(v3(0, 0, -0.009 * k)), stump.clone().add(v3(s * 0.006 * k, 0.03 * k, -0.014 * k)), 0.009 * k, 0.002, c, sk, { segs: 6, depth: 0.5 });
      m.tube(stump.clone().add(v3(0, 0, 0.011 * k)), stump.clone().add(v3(s * 0.004 * k, 0.016 * k, 0.016 * k)), 0.007 * k, 0.002, c, sk, { segs: 6, depth: 0.5 });
    } else {
      m.tube(base, tip, 0.028 * k, 0.003, c, sk, { segs: 8, depth: 0.55 });
    }
  }

  // Smooth cat legs & paws
  for (const [i, s] of SIDES.entries()) {
    for (const z of [L * 0.33, -L * 0.33]) {
      const paw = z > 0 ? paws[i] : null;
      if (paw) {
        const sh = v3(s * 0.04 * k, 0.19 * k, z + 0.03 * k);
        const to = paw.clone().sub(sh);
        to.setLength(Math.min(to.length(), 0.24 * k));
        const end = sh.clone().add(to);
        const el = sh.clone().lerp(end, 0.45).add(v3(0, -0.025 * k, 0));
        m.tube(sh, el, 0.021 * k, 0.016 * k, c, sk, { segs: 8 });
        m.tube(el, end, 0.016 * k, 0.013 * k, c, sk, { segs: 8 });
        m.addGeo(bodyGeo, new THREE.Matrix4().makeTranslation(end.x, end.y, end.z).multiply(new THREE.Matrix4().makeScale(0.018 * k, 0.013 * k, 0.022 * k)), c, sk);
        continue;
      }
      if (leap) {
        if (z > 0) {
          const sh = v3(s * 0.044 * k, 0.19 * k, z + 0.02 * k);
          const el = v3(s * 0.052 * k, 0.11 * k, z + 0.10 * k);
          const end = v3(s * 0.056 * k, 0.04 * k, z + 0.19 * k);
          m.tube(sh, el, 0.021 * k, 0.016 * k, c, sk, { segs: 8 });
          m.tube(el, end, 0.016 * k, 0.013 * k, c, sk, { segs: 8 });
          m.addGeo(bodyGeo, new THREE.Matrix4().makeTranslation(end.x, end.y, end.z).multiply(new THREE.Matrix4().makeScale(0.018 * k, 0.013 * k, 0.024 * k)), c, sk);
        } else {
          const hip = v3(s * 0.044 * k, 0.19 * k, z);
          const kn = v3(s * 0.05 * k, 0.13 * k, z - 0.10 * k);
          const end = v3(s * 0.052 * k, 0.11 * k, z - 0.21 * k);
          m.tube(hip, kn, 0.023 * k, 0.016 * k, c, sk, { segs: 8 });
          m.tube(kn, end, 0.016 * k, 0.013 * k, c, sk, { segs: 8 });
          m.addGeo(bodyGeo, new THREE.Matrix4().makeTranslation(end.x, end.y, end.z).multiply(new THREE.Matrix4().makeScale(0.017 * k, 0.013 * k, 0.024 * k)), c, sk);
        }
        continue;
      }
      m.tube(v3(s * 0.042 * k, 0.17 * k, z), v3(s * 0.04 * k, 0.015, z + 0.01), 0.020 * k, 0.014 * k, c, sk, { segs: 8 });
      m.addGeo(bodyGeo, new THREE.Matrix4().makeTranslation(s * 0.04 * k, 0.012, z + 0.02).multiply(new THREE.Matrix4().makeScale(0.016 * k, 0.012, 0.022 * k)), c, sk);
    }
  }

  // Smooth curved cat tail
  const tail = penned
    ? [v3(0, 0.2 * k, -L / 2), v3(0.05 * k, 0.09 * k, -L / 2 - 0.01 * k), v3(0.09 * k, 0.03 * k, -L / 2 + 0.07 * k), v3(0.1 * k, 0.025 * k, -L * 0.05), v3(0.08 * k, 0.025 * k, L * 0.3)]
    : leap
      ? [v3(0, 0.22 * k, -L / 2), v3(0, 0.23 * k, -L / 2 - 0.09 * k), v3(0, 0.26 * k, -L / 2 - 0.19 * k), v3(0, 0.31 * k, -L / 2 - 0.28 * k)]
      : [v3(0, 0.22 * k, -L / 2), v3(0, 0.14 * k, -L / 2 - 0.08 * k), v3(0, 0.16 * k, -L / 2 - 0.17 * k), v3(0, 0.27 * k, -L / 2 - 0.22 * k), v3(0, 0.38 * k, -L / 2 - 0.2 * k)];
  m.ribbonLock(tail, tail.map(() => 0.017 * k), tail.map(() => 0.015 * k), v3(1, 0, 0), c, sk);
  bodyGeo.dispose();
}

/**
 * Build a genuine rigged `THREE.SkinnedMesh` character driven by an 18-bone `THREE.Skeleton`
 * solved from `skeleton.ts` `Joints`, rendered with illustrated gouache + warm ink-brown contours.
 */
export function buildRiggedFigure(
  figure: Figure,
  face: Face,
  mat: CardMaterial,
  pose?: Pose,
  expression?: FaceMarks,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(...figure.position);
  group.rotation.y = (180 - figure.facing) * DEG;

  const k = kitHooks(mat);
  const { texture } = riggedAtlas();
  const mats = riggedMaterialsFor(texture, k, readSwitches().rim);

  if (face.cat) {
    const m = new RiggedMesher();
    buildRiggedCat(m, face, figure);
    const geo = m.geometry();
    // Single-bone identity skeleton for cat so it shares the exact same SkinnedMesh shader seamlessly!
    const rootBone = new THREE.Bone();
    const skeleton = new THREE.Skeleton([rootBone], [new THREE.Matrix4()]);
    const mesh = new THREE.SkinnedMesh(geo, mats.body);
    mesh.add(rootBone);
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.frustumCulled = false;
    mesh.userData.figure = figure;
    mesh.userData.triangles = geo.index!.count / 3;
    group.add(mesh);

    if (mats.ink) {
      const hull = new THREE.SkinnedMesh(geo, mats.ink);
      hull.bind(skeleton, new THREE.Matrix4());
      hull.frustumCulled = false;
      hull.raycast = () => {};
      hull.onBeforeRender = (renderer) => {
        renderer.getDrawingBufferSize(drawnSize);
        riggedResolution.value.copy(drawnSize);
      };
      group.add(hull);
    }
    group.userData.footprint = { across: face.width, along: face.width, feet: figure.position[1] };
    return group;
  }

  const b = BUILDS[face.id] ?? FALLBACK;
  const cues = figure.dress ?? face.cues;
  const H = face.height - b.top;
  const posed = pose ?? poseOf(figure);
  const around = aroundOf(figure);
  const expr = expression ?? FACES[momentOf(figure)?.id ?? ""]?.[figure.face];

  // Build 18-bone skeleton rig (rest pose -> posed from `skeleton.ts`!)
  const rig = buildRig(H, b, posed, figure);

  // Build continuous sculpted body, layered clothing, sculpted head, volumetric hair, and extras in rest pose!
  const m = new RiggedMesher();
  if (around.wet) m.wet = new THREE.Color(0.72, 0.75, 0.82);

  const outfit = resolveOutfit(face, figure, cues, b);
  addTorsoAndNeck(m, rig, b, outfit);
  addSkinnedArms(m, rig, b, outfit, posed, cues);
  addSkinnedLegsAndShoes(m, rig, b, outfit, posed, cues);
  addLayeredGarments(m, rig, face, figure, cues, b, outfit, around.foil);
  const headDims = addSculptedHead(m, rig, face, cues, b, expr);
  addHairAndHeadgear(m, rig, face, cues, b, headDims, around.wet, momentOf(figure)?.id === "m9");
  addBodyExtras(m, rig, face, figure, cues, b, outfit, around.wet);
  m.wet = null;

  const geo = m.geometry();

  // Inner poseGroup carries the lying-down transform if `posed.kind === "lie"`,
  // so both the skeleton bones and the SkinnedMesh move together in figure-local space!
  const poseGroup = new THREE.Group();
  if (posed.kind === "lie") {
    const back = (b.sw * 0.92 + 0.01) * (b.depth + 0.04) + b.belly * 0.3;
    poseGroup.position.set(0, back, 0);
    poseGroup.rotation.x = -Math.PI / 2;
  }
  group.add(poseGroup);

  const mesh = new THREE.SkinnedMesh(geo, mats.body);
  // Attach root bone to poseGroup (or mesh) so bone.matrixWorld = poseGroup.matrixWorld * M_pose_k
  mesh.add(rig.bones[0]);
  mesh.bind(rig.skeleton, new THREE.Matrix4());
  mesh.frustumCulled = false;
  mesh.userData.figure = figure;
  mesh.userData.triangles = geo.index!.count / 3;
  poseGroup.add(mesh);

  // Precompute posed bounding sphere/box for accurate raycasting in SceneViewer!
  group.updateMatrixWorld(true);
  rig.skeleton.update();
  mesh.computeBoundingBox();
  mesh.computeBoundingSphere();

  // Warm ink-brown outer contour hull sharing the exact same GPU skeleton!
  if (mats.ink) {
    const hull = new THREE.SkinnedMesh(geo, mats.ink);
    hull.bind(rig.skeleton, new THREE.Matrix4());
    hull.frustumCulled = false;
    hull.raycast = () => {};
    hull.onBeforeRender = (renderer) => {
      renderer.getDrawingBufferSize(drawnSize);
      riggedResolution.value.copy(drawnSize);
    };
    poseGroup.add(hull);
  }

  group.userData.rig = rig;
  group.userData.footprint = { across: face.width, along: face.width * 0.6, feet: figure.position[1] };
  return group;
}
