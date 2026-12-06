import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { FACES } from "../../game/faces";
import type { Cue, Face, Figure } from "../../game/types";
import type { CardMaterial } from "../figures";
import { readSwitches } from "../looks";
import type { Pose } from "../poses/model";
import { BUILDS, DEG, FALLBACK, handShape, heft, joints, momentOf, orth, poseOf, SIDES, v3, type Build } from "../skeleton";
import { CREAM, INK, riggedAtlas, shade, sketchSkin } from "./atlas";
import { addHairAndHeadgear } from "./hair";
import { buildRiggedFigure } from "./index";
import { resolveOutfit } from "./outfits";
import { BONE_COUNT, buildRig } from "./rig";
import { addSculptedHead, RiggedMesher } from "./sculpt";
import { kitHooks, riggedMaterialsFor, riggedResolution, type KitHooks } from "./shader";

/**
 * Unified CC0 Quaternius Rigged GLB Bodies + Sketch-Faithful Heads/Faces Hybrid (`?fig=glb`):
 *
 * All 6 body meshes come from the exact same CC0 Quaternius Modular Men/Women rig family
 * (`Farmer`, `Casual2`, `Punk`, `Suit_Man`, `Suit_Woman`, `Formal_Woman`), so every character
 * shares clean Blender-sculpted shoulders, collars, long trousers, boots/flats, and 5-fingered
 * hands — combined with:
 *   1. Smooth per-vertex anatomical build morphing (Bart's barrel chest/belly, Jules's cosy roundness)
 *   2. Our beloved minimalist `public/cast/`-style sculpted heads, 17 expressions, and hair/headgear
 *   3. Soft matte gouache shading + whisper-thin warm umber contour matching the house
 */

type ModelKey = "Farmer.glb" | "Casual2.glb" | "Punk.glb" | "Suit_Man.glb" | "Suit_Woman.glb";

const ALL_MODELS: ModelKey[] = [
  "Farmer.glb",
  "Casual2.glb",
  "Punk.glb",
  "Suit_Man.glb",
  "Suit_Woman.glb",
];

const FEMALE_IDS = new Set(["teal", "stripes", "red", "sky", "green", "yellow"]);

/** Choose the closest matching unified Quaternius body archetype for a character's current outfit cues. */
function pickModel(face: Face, cues: Cue[]): ModelKey {
  const has = (...cs: Cue[]): boolean => cs.some((c) => cues.includes(c));
  if (has("bib")) return "Farmer.glb";
  if (has("vest")) return "Punk.glb";
  if (has("cloak")) return "Suit_Man.glb";
  if (FEMALE_IDS.has(face.id)) return "Suit_Woman.glb";
  return "Casual2.glb";
}

const glbCache = new Map<string, Promise<GLTF>>();
const glbResolved = new Map<string, GLTF>();
const loader = new GLTFLoader();

function loadGlb(file: ModelKey): Promise<GLTF> {
  let p = glbCache.get(file);
  if (!p) {
    const url = new URL(`models/${file}`, document.baseURI).href;
    p = loader.loadAsync(url).then((gltf) => {
      glbResolved.set(file, gltf);
      return gltf;
    });
    glbCache.set(file, p);
  }
  return p;
}

/** Preload all 6 unified Quaternius base GLBs when `?fig=glb` is active. */
export function preloadGlbs(): Promise<void> {
  return Promise.all(ALL_MODELS.map((m) => loadGlb(m))).then(() => undefined);
}

// ---- Sketch-faithful matte gouache + whisper-thin warm umber contour shader for GLB SkinnedMeshes

const LIGHT = { value: new THREE.Vector3(-0.38, 0.84, 0.39).normalize() };
const FILL = { value: new THREE.Vector3(0.55, 0.25, -0.78).normalize() };
const INK_LINE = new THREE.Color("#2d2620");
const LOW = readSwitches().quality === "low";
const drawnSize = new THREE.Vector2();

function makeGlbGouacheMat(colorHex: string, k: KitHooks, isSkin = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uTint: k.tint,
      uLight: LIGHT,
      uFill: FILL,
      uWarm: { value: new THREE.Vector3(1.03, 1.02, 0.99) },
      uShade: { value: isSkin ? new THREE.Vector3(0.84, 0.82, 0.85) : new THREE.Vector3(0.80, 0.80, 0.86) },
      uDeep: { value: isSkin ? new THREE.Vector3(0.74, 0.71, 0.75) : new THREE.Vector3(0.69, 0.69, 0.77) },
      uGrain: { value: LOW ? 0 : 0.045 },
    },
    side: THREE.FrontSide,
    vertexShader: /* glsl */ `
varying vec3 vN;
varying vec3 vVN;
varying vec3 vVP;
varying vec3 vRestP;
#include <skinning_pars_vertex>
void main() {
  vRestP = position;
  vec3 transformed = vec3(position);
  vec3 objectNormal = vec3(normal);
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vN = normalize(mat3(modelMatrix) * objectNormal);
  vVN = normalize(normalMatrix * objectNormal);
  vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
  vVP = mv.xyz;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uColor;
uniform vec3 uTint;
uniform vec3 uLight;
uniform vec3 uFill;
uniform vec3 uWarm;
uniform vec3 uShade;
uniform vec3 uDeep;
uniform float uGrain;
varying vec3 vN;
varying vec3 vVN;
varying vec3 vVP;
varying vec3 vRestP;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z
  );
}

void main() {
  vec3 n = normalize(vN);
  float ndl = dot(n, uLight);
  float litMain = smoothstep(-0.08, 0.16, ndl);
  float litHi   = smoothstep(0.42, 0.72, ndl);
  float fillBounce = smoothstep(0.1, 0.85, dot(n, uFill)) * 0.08;
  float hemi = n.y * 0.5 + 0.5;
  vec3 shadeTone = mix(uDeep, uShade, 0.55 + 0.45 * hemi);
  vec3 tone = mix(shadeTone, vec3(1.0), litMain);
  tone = mix(tone, uWarm, litHi * 0.45);
  tone += vec3(fillBounce * 0.9, fillBounce * 0.95, fillBounce * 1.1);
  vec3 c = uColor * tone;
  if (uGrain > 0.0) {
    float gr = noise(vRestP * 2.5) * 0.6 + noise(vRestP * 0.9) * 0.4;
    c *= 1.0 + (gr - 0.5) * uGrain;
  }
  vec3 vn = normalize(vVN);
  float ndv = abs(dot(vn, normalize(-vVP)));
  c = mix(c, vec3(0.18, 0.15, 0.12), smoothstep(0.22, 0.03, ndv) * 0.08);
  gl_FragColor = vec4(c * uTint, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
}

const glbInkCache = new WeakMap<object, THREE.ShaderMaterial>();
function getGlbInkMat(k: KitHooks): THREE.ShaderMaterial | null {
  if (LOW || !readSwitches().rim) return null;
  let m = glbInkCache.get(k.tint);
  if (m) return m;
  m = new THREE.ShaderMaterial({
    uniforms: {
      uTint: k.tint,
      uInkColor: { value: INK_LINE },
      uRes: riggedResolution,
      uLinePx: { value: 1.12 },
    },
    side: THREE.BackSide,
    polygonOffset: true,
    polygonOffsetFactor: 1.5,
    polygonOffsetUnits: 3,
    vertexShader: /* glsl */ `
uniform float uLinePx;
uniform vec2 uRes;
#include <skinning_pars_vertex>
void main() {
  vec3 transformed = vec3(position);
  vec3 objectNormal = vec3(normal);
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
  float dist = max(0.6, -mv.z);
  float px = uLinePx * clamp(2.8 / dist, 0.65, 1.35);
  vec4 clip = projectionMatrix * mv;
  vec2 nd = (projectionMatrix * vec4(normalize(normalMatrix * objectNormal), 0.0)).xy;
  float nl = length(nd);
  nd = nl > 1e-5 ? nd / nl : vec2(0.0);
  clip.xy += nd * (px * 2.0 / uRes) * clip.w;
  gl_Position = clip;
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uTint;
uniform vec3 uInkColor;
void main() {
  gl_FragColor = vec4(uInkColor * mix(vec3(1.0), uTint, 0.65), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  glbInkCache.set(k.tint, m);
  return m;
}

// ---- Smooth vertex-level body-type morphing directly on Blender GLB meshes (gives Bart his true barrel build!)

const morphedGeoCache = new Map<string, THREE.BufferGeometry>();

/**
 * Smoothly sculpt-deform a Quaternius GLB mesh's rest vertices to match a character's `Build`
 * (Bart's barrel belly & broad chest, Jules's cosy roundness, etc.) while keeping smooth
 * Blender-sculpted topology and recomputed normals!
 *
 * NOTE: Quaternius meshes are authored in Blender Z-up cm (`scale = 100`, `rotX = -90°`):
 *   local X = left/right (width), local Y = back/front (negative Y = front +Z in Three.js!),
 *   local Z = height up from floor (0..0.0185 in cm-scaled local space!).
 */
function morphGlbGeometry(geo: THREE.BufferGeometry, cacheKey: string, b: Build, isLegs: boolean): THREE.BufferGeometry {
  const hf = heft(b);
  const bellyAmt = b.belly;
  const broad = THREE.MathUtils.clamp(b.sw / 0.175, 0.90, 1.42);
  if (hf < 0.05 && bellyAmt < 0.01 && Math.abs(broad - 1) < 0.06) return geo;

  const fullKey = `${cacheKey}:${b.sw.toFixed(2)}:${bellyAmt.toFixed(2)}:${hf.toFixed(2)}:${isLegs ? "L" : "B"}`;
  const cached = morphedGeoCache.get(fullKey);
  if (cached) return cached;

  const g = geo.clone();
  const pos = g.attributes.position;
  // Local Z runs ~0 (feet) to ~0.0185 (head); torso spans ~0.0085..0.0145, belly peaks at ~0.0108
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);

    // Torso/belly region (z in 0.0075..0.0148, |x| < 0.0022 so arms out in T-pose don't balloon!)
    const inTorsoX = Math.exp(-(((Math.abs(x) / 0.0028)) ** 4));
    const bellyBand = Math.exp(-(((z - 0.0108) / 0.0024) ** 2));
    const chestBand = Math.exp(-(((z - 0.0128) / 0.0022) ** 2));
    const legBand = isLegs ? THREE.MathUtils.smoothstep(z, 0.0008, 0.0098) : 0;

    // 1. Broaden barrel torso & hips smoothly
    const sideGrow = 1 + (broad - 1) * (0.68 * chestBand + 0.85 * bellyBand) * inTorsoX + hf * 0.24 * legBand;
    x *= sideGrow;

    // 2. Round forward belly (negative local Y = world +Z front in Blender->GLB rotation!)
    const frontFactor = y < 0 ? 1.0 : 0.45;
    const bellyPush = (bellyAmt * 0.0115 + hf * 0.00055) * bellyBand * inTorsoX * frontFactor;
    const depthScale = 1 + (hf * 0.34 * chestBand + hf * 0.42 * bellyBand) * inTorsoX + hf * 0.22 * legBand;
    y = y * depthScale - (y < 0 ? bellyPush : -bellyPush * 0.25);

    // 3. Gently thicken sturdy arms on heavy builds (|x| > 0.0018, z ~ 0.0143)
    if (!isLegs && Math.abs(x) > 0.0018 && z > 0.0125 && z < 0.0155) {
      const armT = THREE.MathUtils.smoothstep(Math.abs(x), 0.0018, 0.0036) * (1 - THREE.MathUtils.smoothstep(Math.abs(x), 0.0050, 0.0062));
      const armThick = hf * 0.00022 * armT;
      // Push gently outward from arm axis (z ≈ 0.0143, y ≈ -0.0006)
      const dy = y - (-0.0006);
      const dz = z - 0.0143;
      const d = Math.hypot(dy, dz) || 1;
      y += (dy / d) * armThick;
      pos.setZ(i, z + (dz / d) * armThick);
    }

    pos.setX(i, x);
    pos.setY(i, y);
  }
  g.computeVertexNormals();
  morphedGeoCache.set(fullKey, g);
  return g;
}

// ---- Skeleton retargeting helpers

const _wp = new THREE.Vector3();
const _wp2 = new THREE.Vector3();
const _wq = new THREE.Quaternion();
const _pq = new THREE.Quaternion();
const _dq = new THREE.Quaternion();

function applyWorldDelta(bone: THREE.Object3D, worldDeltaQ: THREE.Quaternion): void {
  bone.updateMatrixWorld(true);
  bone.parent!.getWorldQuaternion(_pq);
  bone.getWorldQuaternion(_wq);
  const targetWorldQ = worldDeltaQ.clone().multiply(_wq);
  bone.quaternion.copy(_pq.invert().multiply(targetWorldQ));
  bone.updateMatrixWorld(true);
}

function aimBone(bone: THREE.Object3D, child: THREE.Object3D, targetWorldDir: THREE.Vector3, rollHint?: { curAxis: THREE.Vector3; targetAxis: THREE.Vector3 }): void {
  bone.updateMatrixWorld(true);
  bone.getWorldPosition(_wp);
  child.getWorldPosition(_wp2);
  const curDir = _wp2.sub(_wp);
  if (curDir.lengthSq() < 1e-8) return;
  curDir.normalize();
  const tgt = targetWorldDir.clone().normalize();
  const dot = THREE.MathUtils.clamp(curDir.dot(tgt), -1, 1);
  if (dot < -0.999) _dq.setFromAxisAngle(v3(0, 0, 1), Math.PI);
  else _dq.setFromUnitVectors(curDir, tgt);
  applyWorldDelta(bone, _dq);

  if (rollHint) {
    const curRoll = orth(rollHint.curAxis.clone().applyQuaternion(_dq), tgt);
    const tgtRoll = orth(rollHint.targetAxis, tgt);
    if (curRoll.lengthSq() > 1e-4 && tgtRoll.lengthSq() > 1e-4) {
      curRoll.normalize();
      tgtRoll.normalize();
      if (curRoll.dot(tgtRoll) > -0.995) {
        _dq.setFromUnitVectors(curRoll, tgtRoll);
        applyWorldDelta(bone, _dq);
      }
    }
  }
}

/** Resolve per-material-slot colours for each of the 6 unified Quaternius outfit models. */
function slotColorFor(model: ModelKey, meshName: string, matName: string, face: Face, figure: Figure, cues: Cue[], b: Build): string {
  const g = figure.color ?? face.color;
  const outfit = resolveOutfit(face, figure, cues, b);
  const mn = matName.toLowerCase();
  const ms = meshName.toLowerCase();
  const skin = sketchSkin(b.skin);
  const trouserHex = outfit.thigh.c === "#ffffff" ? INK : outfit.thigh.c;
  const shoeHex = outfit.foot.c === "#ffffff" ? "#24201c" : outfit.foot.c;

  if (mn === "skin") return skin;
  if (ms.includes("feet")) {
    if (mn === "brown2" || mn === "white") return shade(shoeHex, 0.72);
    return shoeHex;
  }
  if (ms.includes("legs") || ms.includes("pants")) {
    if (cues.includes("wings") || cues.includes("pillbox")) return g;
    return trouserHex;
  }

  // Body material slots per model archetype!
  if (model === "Farmer.glb") {
    // Bart: LightBlue = overalls bib/straps (rust!), Brown = work shirt (cream!), Beige = rolled sleeve cuffs (warm cream!)
    if (mn === "lightblue") return g;
    if (mn === "brown") return CREAM;
    if (mn === "beige") return "#e8dcc2";
    return g;
  }
  if (model === "Suit_Woman.glb") {
    // Margo/Tamsin/Mei/Kemi/Johanne: Black = outer jacket/cardigan (signature colour!), White = inner top (cream!)
    if (mn === "white") return cues.includes("ribs") || cues.includes("cloak") || cues.includes("wings") || cues.includes("pillbox") ? CREAM : g;
    return g;
  }
  if (model === "Suit_Man.glb") {
    // Theo: Suit = open robe (olive!), White = inner tee (cream!), Tie = robe lapel trim (cream!)
    if (mn === "white" || mn === "tie") return CREAM;
    return g;
  }
  if (model === "Punk.glb") {
    // Ignacio: Black = denim vest (navy!), White = inner dark T-shirt (`#141a2b`)!
    if (mn === "white") return "#161c2e";
    return g;
  }
  // Casual2.glb: LightBrown = shirt/cardigan (signature colour!)
  return g;
}

/** Populate `container` with the unified Quaternius GLB body + build morph + beloved sketch head/face/hair! */
function populateGlb(
  container: THREE.Group,
  gltf: GLTF,
  model: ModelKey,
  figure: Figure,
  face: Face,
  k: KitHooks,
  posed: Pose,
): void {
  const b = BUILDS[face.id] ?? FALLBACK;
  const cues = figure.dress ?? face.cues;
  const H = face.height - b.top;
  const J = joints(H, b, posed, figure);

  const root = SkeletonUtils.clone(gltf.scene);
  root.updateMatrixWorld(true);

  const isWoman = model.includes("Woman");
  const restH = isWoman ? 1.84 : 1.86;
  const scY = H / restH;

  // Pose inside detached `scaleWrap` (identity parent) so every world transform is pure figure-local!
  const scaleWrap = new THREE.Group();
  scaleWrap.scale.set(scY, scY, scY);
  scaleWrap.add(root);
  scaleWrap.updateMatrixWorld(true);

  const bones = new Map<string, THREE.Bone>();
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.set(o.name, o as THREE.Bone);
  });
  const B = (name: string): THREE.Bone | undefined => bones.get(name);

  const glbRoot = B("Root");
  const hips = B("Hips");
  const abdomen = B("Abdomen");
  const torso = B("Torso");
  const chest = B("Chest");
  const head = B("Head");

  // 1. Align pelvis height & spine lean/twist to `skeleton.ts`
  if (glbRoot && hips) {
    const curHips = new THREE.Vector3();
    hips.getWorldPosition(curHips);
    scaleWrap.position.add(J.pelvis.clone().sub(curHips));
    scaleWrap.updateMatrixWorld(true);

    if (abdomen && chest) {
      const leanQ = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), J.up.clone().normalize());
      const halfLean = new THREE.Quaternion().slerpQuaternions(new THREE.Quaternion(), leanQ, 0.5);
      const twistQ = new THREE.Quaternion().setFromAxisAngle(J.up.clone().normalize(), J.twist * 0.5);
      applyWorldDelta(hips, halfLean);
      applyWorldDelta(abdomen, halfLean.clone().premultiply(twistQ));
      if (torso) applyWorldDelta(torso, twistQ);
    }
  }

  // 2. Align Head bone orientation to `J.head`
  if (head) {
    const headQ = new THREE.Quaternion().setFromRotationMatrix(J.head);
    head.parent!.getWorldQuaternion(_pq);
    head.quaternion.copy(_pq.invert().multiply(headQ));
    head.updateMatrixWorld(true);
  }

  // 3. Retarget Arms (`UpperArm` -> `LowerArm` -> `Hand`) + proportional hand scale, palm orientation & anatomical finger curl
  const wristsClose = !posed.reach[0] && !posed.reach[1] && J.wrist[0].distanceTo(J.wrist[1]) < 0.24;
  const _hx = new THREE.Vector3();
  const _hy = new THREE.Vector3();
  const _hz = new THREE.Vector3();
  const _handMat = new THREE.Matrix4();
  const _handQ = new THREE.Quaternion();
  const _uaPos = new THREE.Vector3();
  const _laPos = new THREE.Vector3();

  SIDES.forEach((s, i) => {
    const suf = i === 0 ? "L" : "R";
    const sh = B(`Shoulder${suf}`);
    const ua = B(`UpperArm${suf}`);
    const la = B(`LowerArm${suf}`);
    const ha = B(`Hand${suf}`);
    if (!ua || !la || !ha) return;

    // Aim upper arm from actual GLB shoulder position toward `J.elbow[i]`
    ua.updateMatrixWorld(true);
    ua.getWorldPosition(_uaPos);
    const uDir = J.elbow[i].clone().sub(_uaPos);
    if (uDir.lengthSq() < 1e-6) uDir.copy(J.elbow[i]).sub(J.shoulder[i]);
    uDir.normalize();
    if (sh && uDir.y > 0.25) {
      applyWorldDelta(sh, new THREE.Quaternion().setFromAxisAngle(v3(0, 0, s), uDir.y * 0.28));
    }
    aimBone(ua, la, uDir);

    // Target wrist position (pull slightly outward & separate depth gently on clasped poses so hands meet cleanly!)
    la.updateMatrixWorld(true);
    la.getWorldPosition(_laPos);
    const targetWrist = J.wrist[i].clone();
    if (wristsClose) {
      const pullBack = _laPos.clone().sub(targetWrist);
      if (pullBack.lengthSq() > 1e-6) targetWrist.addScaledVector(pullBack.normalize(), 0.032);
      targetWrist.z += i === 0 ? 0.012 : -0.010;
    }
    const fDir = targetWrist.clone().sub(_laPos);
    if (fDir.lengthSq() < 1e-6) fDir.copy(J.wrist[i]).sub(J.elbow[i]);
    fDir.normalize();

    // Extract intended palm basis from `skeleton.ts` `handShape`
    const hs = handShape(J, b, posed, i);
    hs.palm.rot.extractBasis(_hx, _hy, _hz); // _hx = thumb, _hy = along fingers, _hz = back-of-hand normal
    if (wristsClose && !posed.palm?.[i]) {
      // Gentle resting clasp orientation: backs of hands face softly outward/forward, fingers point softly downward-inward
      _hz.set(s * 0.45, 0.22, 0.86).normalize();
      _hz.copy(orth(_hz, fDir)).normalize();
      _hx.copy(fDir).cross(_hz).multiplyScalar(s).normalize();
    }

    // Aim forearm toward wrist AND gently roll forearm partway toward palm normal so elbows never pinch
    la.getWorldQuaternion(_wq);
    const curForeBack = v3(0, 0, 1).applyQuaternion(_wq);
    const softRollTarget = curForeBack.clone().lerp(_hz, 0.55).normalize();
    aimBone(la, ha, fDir, { curAxis: curForeBack, targetAxis: softRollTarget });

    // Scale oversized Quaternius paddle hands down to natural human proportions!
    const hScale = b.bulk > 1.2 ? 0.72 : b.child ? 0.60 : 0.65;
    ha.scale.set(hScale, hScale, hScale);

    // Align `HandL`/`HandR` cleanly to `handShape` basis:
    //   HandL: +X = thumb, +Y = along, +Z = back-of-hand
    //   HandR: -X = thumb (+X = -thumb), +Y = along, +Z = back-of-hand
    const handAlong = fDir.clone();
    const handBack = orth(_hz, handAlong);
    if (handBack.lengthSq() < 1e-4) handBack.copy(orth(v3(0, 0, 1), handAlong));
    handBack.normalize();
    const handThumb = handAlong.clone().cross(handBack).multiplyScalar(s).normalize();
    const handX = s > 0 ? handThumb : handThumb.clone().negate();
    _handMat.makeBasis(handX, handAlong, handBack);
    _handQ.setFromRotationMatrix(_handMat);
    ha.updateMatrixWorld(true);
    ha.parent!.getWorldQuaternion(_pq);
    ha.quaternion.copy(_pq.invert().multiply(_handQ));
    ha.updateMatrixWorld(true);

    // Anatomical inward finger flexion around local X (`-angle`), supporting BOTH men (2/3/4) & women (1/2/3)!
    const shapeKind = posed.handShape?.[i] ?? (wristsClose ? "cup" : "relaxed");
    const fingers: { name: string; scale: number }[] = [
      { name: "Index", scale: 0.86 },
      { name: "Middle", scale: 0.98 },
      { name: "Ring", scale: 1.10 },
      { name: "Pinky", scale: 1.24 },
    ];
    for (const { name, scale: fCasc } of fingers) {
      let curls: [number, number, number];
      if (shapeKind === "fist") curls = [1.12, 1.24, 0.92];
      else if (shapeKind === "grip" || shapeKind === "cup" || shapeKind === "glass" || shapeKind === "edge") curls = [0.58, 0.74, 0.56];
      else if (shapeKind === "point") curls = name === "Index" ? [0.04, 0.05, 0.04] : [1.08, 1.18, 0.86];
      else if (shapeKind === "pinch") curls = name === "Index" ? [0.48, 0.62, 0.44] : [0.76, 0.86, 0.64];
      else if (shapeKind === "open" || shapeKind === "alarm") curls = [0.12, 0.16, 0.12];
      else curls = [0.34 * fCasc, 0.46 * fCasc, 0.36 * fCasc];

      const segBones = ["1", "2", "3", "4"].map((seg) => B(`${name}${seg}${suf}`)).filter((x): x is THREE.Bone => !!x);
      segBones.forEach((fb, si) => {
        const c = curls[Math.min(si, curls.length - 1)];
        fb.rotation.x -= c;
      });
    }

    // Gently tuck & oppose thumb inward toward the palm (eliminates stiff hitchhiker T-pose thumb!)
    const thumbBones = ["1", "2", "3"].map((seg) => B(`Thumb${seg}${suf}`)).filter((x): x is THREE.Bone => !!x);
    const thumbCurl = shapeKind === "fist" ? 0.82 : shapeKind === "grip" || shapeKind === "cup" || shapeKind === "glass" || shapeKind === "pinch" ? 0.58 : shapeKind === "open" || shapeKind === "alarm" ? 0.18 : 0.44;
    thumbBones.forEach((tb, si) => {
      tb.rotation.x -= thumbCurl * (si === 0 ? 0.82 : 1.0);
      if (si === 0) {
        tb.rotation.z += s * -0.34;
        tb.rotation.y += s * 0.24;
      }
    });
  });

  // 4. Retarget Legs (`UpperLeg` -> `LowerLeg` -> `Foot`)
  SIDES.forEach((_s, i) => {
    const suf = i === 0 ? "L" : "R";
    const ul = B(`UpperLeg${suf}`);
    const ll = B(`LowerLeg${suf}`);
    const ft = B(`Foot${suf}`);
    if (!ul || !ll || !ft) return;
    aimBone(ul, ll, J.knee[i].clone().sub(J.hip[i]).normalize());
    aimBone(ll, ft, J.ankle[i].clone().sub(J.knee[i]).normalize());
  });

  // Ground standing feet cleanly at y = 0
  scaleWrap.updateMatrixWorld(true);
  if (posed.kind === "stand") {
    const ftL = B("FootL"), ftR = B("FootR");
    if (ftL && ftR) {
      const pL = new THREE.Vector3(), pR = new THREE.Vector3();
      ftL.getWorldPosition(pL);
      ftR.getWorldPosition(pR);
      scaleWrap.position.y += 0.024 - Math.min(pL.y, pR.y);
      scaleWrap.updateMatrixWorld(true);
    }
  }

  // 5. Morph body meshes per `Build`, hide generic Quaternius Head (replaced by our beloved sketch head!),
  //    and apply our sketch-faithful matte gouache + warm umber contour shaders!
  const inkMat = getGlbInkMat(k);
  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinnedMeshes.push(o as THREE.SkinnedMesh);
  });

  for (const sm of skinnedMeshes) {
    const isHead = sm.name.toLowerCase().includes("head");
    if (isHead) {
      // Replace generic Quaternius blocky head with our beloved `public/cast/`-style head, face & hair!
      sm.visible = false;
      continue;
    }

    const isLegs = sm.name.toLowerCase().includes("legs") || sm.name.toLowerCase().includes("pants");
    // Apply smooth anatomical vertex morph for heavy/round builds (Bart's barrel overalls, Jules's roundness!)
    sm.geometry = morphGlbGeometry(sm.geometry, `${model}:${sm.name}`, b, isLegs);

    const srcMats = Array.isArray(sm.material) ? sm.material : [sm.material];
    const newMats = srcMats.map((m) => {
      const mn = m?.name ?? "";
      const hex = slotColorFor(model, sm.name, mn, face, figure, cues, b);
      return makeGlbGouacheMat(hex, k, mn.toLowerCase() === "skin");
    });
    sm.material = Array.isArray(sm.material) ? newMats : newMats[0];
    sm.frustumCulled = false;
    sm.userData.figure = figure;

    if (inkMat) {
      const hull = new THREE.SkinnedMesh(sm.geometry, inkMat);
      hull.position.copy(sm.position);
      hull.quaternion.copy(sm.quaternion);
      hull.scale.copy(sm.scale);
      hull.bind(sm.skeleton, sm.bindMatrix);
      hull.frustumCulled = false;
      hull.raycast = () => {};
      hull.onBeforeRender = (renderer) => {
        renderer.getDrawingBufferSize(drawnSize);
        riggedResolution.value.copy(drawnSize);
      };
      sm.parent!.add(hull);
    }
  }

  // 6. Attach our beloved sketch-faithful sculpted head + minimalist dot/arc face + 17 expressions +
  //    sculpted hair/headgear/beard/glasses cleanly onto the GLB's `Head` bone position!
  if (head) {
    const rig = buildRig(H, b, posed, figure);
    const expr = FACES[momentOf(figure)?.id ?? ""]?.[figure.face];
    const hm = new RiggedMesher();
    const localRig = { ...rig, restMats: rig.restMats.map(() => new THREE.Matrix4()), restHeadCenter: v3() };
    const dims = addSculptedHead(hm, localRig, face, cues, b, expr);
    // Add a clean sculpted neck column descending from the jaw into the GLB shirt collar so there is zero gap!
    const neckR = dims.rx * 0.44;
    const neckSkin = { c: sketchSkin(b.skin), t: "plain", keep: true };
    hm.tube(v3(0, -dims.ry * 1.55, -dims.rz * 0.08), v3(0, -dims.ry * 0.45, -dims.rz * 0.05), neckR * 1.15, neckR * 0.96, neckSkin, [0, 1], { segs: 14, ao: 0.84 });
    // Use relative hair/headgear cues (exclude torso-anchored `long`/`braid` ribbons and add clean shoulder-draped hair below)
    const headCues = cues.filter((c) => c !== "long" && c !== "braid");
    addHairAndHeadgear(hm, localRig, face, headCues, b, dims, false, momentOf(figure)?.id === "m9");

    // Clean head-local long hair / braid fallback when on GLB head
    if (cues.includes("long")) {
      const hair = { c: b.hair, t: "plain" };
      for (let idx = 0; idx < 10; idx++) {
        const az = (72 + (idx / 9) * 216) * DEG;
        const sa = Math.sin(az), ca = Math.cos(az);
        hm.ribbonLock(
          [v3(sa * dims.rx * 1.06, dims.ry * 0.35, ca * dims.rz * 1.06), v3(sa * dims.rx * 1.18, -dims.ry * 0.55, ca * dims.rz * 1.14), v3(sa * dims.rx * 1.32, -dims.ry * 1.85, ca * dims.rz * 1.16)],
          [0.032, 0.034, 0.018],
          [0.015, 0.015, 0.008],
          v3(sa, 0, ca),
          hair,
          [0, 1],
        );
      }
    }

    const hGeo = hm.geometry();
    const { texture } = riggedAtlas();
    const mats = riggedMaterialsFor(texture, k, readSwitches().rim);
    const bone = new THREE.Bone();
    const skel = new THREE.Skeleton(
      Array.from({ length: BONE_COUNT }, () => bone),
      Array.from({ length: BONE_COUNT }, () => new THREE.Matrix4()),
    );
    const hMesh = new THREE.SkinnedMesh(hGeo, mats.body);
    hMesh.add(bone);
    hMesh.bind(skel, new THREE.Matrix4());
    hMesh.frustumCulled = false;
    hMesh.userData.figure = figure;

    const headWorld = new THREE.Vector3();
    head.getWorldPosition(headWorld);
    const headHolder = new THREE.Group();
    headHolder.position.copy(headWorld).add(v3(0, dims.ry * 0.88, 0.004).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(J.head)));
    headHolder.quaternion.setFromRotationMatrix(J.head);
    headHolder.add(hMesh);
    if (mats.ink) {
      const hHull = new THREE.SkinnedMesh(hGeo, mats.ink);
      hHull.bind(skel, new THREE.Matrix4());
      hHull.frustumCulled = false;
      hHull.raycast = () => {};
      headHolder.add(hHull);
    }
    container.add(headHolder);
  }

  container.add(scaleWrap);
}

/**
 * Build a unified Quaternius GLB + Sketch-Face hybrid character (`?fig=glb`).
 */
export function buildGlbFigure(figure: Figure, face: Face, mat: CardMaterial, pose?: Pose): THREE.Group {
  if (face.cat) return buildRiggedFigure(figure, face, mat, pose);

  const group = new THREE.Group();
  group.position.set(...figure.position);
  group.rotation.y = (180 - figure.facing) * DEG;

  const posed = pose ?? poseOf(figure);
  const b = BUILDS[face.id] ?? FALLBACK;
  const cues = figure.dress ?? face.cues;
  const poseGroup = new THREE.Group();
  if (posed.kind === "lie") {
    const back = (b.sw * 0.92 + 0.01) * (b.depth + 0.04) + b.belly * 0.3;
    poseGroup.position.set(0, back, 0);
    poseGroup.rotation.x = -Math.PI / 2;
  }
  group.add(poseGroup);

  const k = kitHooks(mat);
  const file = pickModel(face, cues);

  const ready = glbResolved.get(file);
  if (ready) {
    populateGlb(poseGroup, ready, file, figure, face, k, posed);
  } else {
    void loadGlb(file).then((gltf) => {
      const layer = group.layers.mask;
      populateGlb(poseGroup, gltf, file, figure, face, k, posed);
      poseGroup.traverse((o) => {
        o.layers.mask = layer;
      });
    });
  }

  group.userData.footprint = { across: face.width, along: face.width * 0.6, feet: figure.position[1] };
  return group;
}
