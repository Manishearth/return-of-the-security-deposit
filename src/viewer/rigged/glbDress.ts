import * as THREE from "three";
import type { Cue, Face, Figure } from "../../game/types";
import type { Pose } from "../poses/model";
import { heft, momentOf, SIDES, v3, type Build } from "../skeleton";
import { CLAY, COLS, flat, INSET, riggedAtlas, riggedTile, ROWS, sketchSkin, type Paint } from "./atlas";
import { addBodyExtras } from "./hair";
import type { Around } from "./index";
import { BONE, type RigState } from "./rig";
import { addLayeredGarments, buildTorsoRing, dustPaint, RiggedMesher, skin1, type RigOutfit } from "./sculpt";
import { riggedMaterialsFor, riggedResolution, type KitHooks } from "./shader";

/**
 * Clothing for the Quaternius GLB bodies (`?fig=glb`), so they show every cue the mannequin shows.
 *
 * Two layers, both built from what `?fig=rigged` already resolves (`resolveOutfit`, `addLayeredGarments`,
 * `addBodyExtras`):
 *
 * 1. Paint. The GLB's own torso, sleeves, trousers and shoes are painted per fragment with the outfit's atlas
 *    tiles (stripes, dots, the vest's topstitching, the uniform's buttons, socks, piping, bare or tattooed
 *    forearms, gloves...). The GLBs' UVs are not usable, so the tiles are projected from the rest pose: round
 *    the body for the torso (u 0.5 the front, v 0 the neck, as the rigged torso loft lays them out), round
 *    and along each arm (the GLB rest pose is a T-pose) and each leg. Which garment a fragment shows depends
 *    on where it is, not on the GLB's material slot, so every model wears the same clothes the same way: a
 *    short-sleeved model's bare forearms take a long sleeve's paint, a long sleeve is painted as skin below
 *    a T-shirt's sleeve, the hips take the top's paint unless the top stops at the waist.
 * 2. Overlay. Whatever changes the silhouette (coat and smock skirts, open gowns and cardigans, aprons, bib
 *    straps and buttons, toggles, the vest's collar, the foil blanket, headphones round the neck, scarves,
 *    rope, harness, the tote, the knitting, drips, sleeves past the hands) is the rigged path's own geometry,
 *    skinned to an 18-bone rig posed from the same `skeleton.ts` joints as the GLB, with a little more ease
 *    so it stands clear of the GLB's body.
 */

/** Rest-pose landmarks of one GLB model, in its geometry's own units (Blender Z-up, 0.01 = 1 m; -Y the front). */
export interface GlbMarks {
  crotchZ: number;
  neckZ: number;
  torsoY: number;
  /** Upper arm, elbow, wrist along +X (T-pose), and the arm's axis. */
  xUA: number;
  xLA: number;
  xW: number;
  armY: number;
  armZ: number;
  hipZ: number;
  kneeZ: number;
  ankleZ: number;
  legX: number;
  legY: number;
}

const marksCache = new Map<string, GlbMarks>();

/** Read a model's landmarks from its skeleton's bind pose (and the trouser hem from the legs' geometry). */
export function glbMarks(model: string, meshes: THREE.SkinnedMesh[]): GlbMarks {
  const known = marksCache.get(model);
  if (known) return known;
  const body = meshes.find((m) => /body/i.test(m.name)) ?? meshes[0];
  const legs = meshes.find((m) => /legs|pants/i.test(m.name));
  const skel = body.skeleton;
  const invBind = body.bindMatrix.clone().invert();
  const at = (name: string): THREE.Vector3 => {
    const i = skel.bones.findIndex((bn) => bn.name === name);
    if (i < 0) return v3();
    return v3().applyMatrix4(skel.boneInverses[i].clone().invert()).applyMatrix4(invBind);
  };
  const ua = at("UpperArmL"), la = at("LowerArmL"), w = at("HandL");
  const ul = at("UpperLegL"), ll = at("LowerLegL");
  const neck = at("Neck"), chest = at("Chest");
  let ankleZ = 0.0012;
  if (legs) {
    legs.geometry.computeBoundingBox();
    ankleZ = legs.geometry.boundingBox!.min.z + 0.00008;
  }
  const marks: GlbMarks = {
    crotchZ: ul.z - 0.0005,
    neckZ: neck.z,
    torsoY: chest.y,
    xUA: ua.x,
    xLA: la.x,
    xW: w.x,
    armY: (ua.y + la.y) / 2,
    armZ: (ua.z + la.z) / 2,
    hipZ: ul.z,
    kneeZ: ll.z,
    ankleZ,
    legX: ul.x,
    legY: (ul.y + ll.y) / 2,
  };
  marksCache.set(model, marks);
  return marks;
}

/** What a GLB material slot is: cloth (painted by region), skin (keeps skin at the neckline and on bare insteps), or a shoe's sole. */
export function slotKind(meshName: string, matName: string): number {
  const mn = matName.toLowerCase();
  if (mn === "skin") return 1;
  if (/feet/i.test(meshName) && (mn === "white" || mn === "brown2")) return 2;
  return 0;
}

const slotted = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

/** One geometry, one draw: the slots become a per-vertex `aSlot` and the groups go. */
export function withSlots(geo: THREE.BufferGeometry, meshName: string, matNames: string[]): THREE.BufferGeometry {
  const known = slotted.get(geo);
  if (known) return known;
  const g = geo.clone();
  const n = g.attributes.position.count;
  const slot = new Float32Array(n);
  const index = g.index;
  const groups = g.groups.length ? g.groups : [{ start: 0, count: index ? index.count : n, materialIndex: 0 }];
  for (const gr of groups) {
    const k = slotKind(meshName, matNames[gr.materialIndex ?? 0] ?? "");
    for (let i = gr.start; i < gr.start + gr.count; i++) slot[index ? index.getX(i) : i] = k;
  }
  g.setAttribute("aSlot", new THREE.BufferAttribute(slot, 1));
  g.clearGroups();
  slotted.set(geo, g);
  return g;
}

// ---- Paint uniforms

interface Tile {
  t: THREE.Vector4;
  c: THREE.Color;
}

function tileOf(p: Paint): Tile {
  const i = riggedTile(p.t, p.draw);
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  const span = 1 - 2 * INSET;
  return {
    t: new THREE.Vector4((col + INSET) / COLS, 1 - (row + INSET) / ROWS, span / COLS, -span / ROWS),
    c: new THREE.Color(p.c),
  };
}

export interface DressCtx {
  face: Face;
  figure: Figure;
  cues: Cue[];
  b: Build;
  posed: Pose;
  outfit: RigOutfit;
  wet: boolean;
}

/** Sleeve lengths along the arm (0 the shoulder, 0.5 the elbow, 1 the wrist), as the rigged arms cut them. */
const SLEEVE_END = { short: 0.25, elbow: 0.44, long: 0.98, over: 1.2 } as const;

/** The uniforms one figure's GLB body is painted with (shared by its body, legs and feet). */
export function dressUniforms(ctx: DressCtx, marks: GlbMarks, broad: number): Record<string, THREE.IUniform> {
  const { cues, b, posed, outfit: o } = ctx;
  const skin = sketchSkin(b.skin);
  const knees = cues.includes("knees");
  const thighP = knees ? dustPaint(o.thigh, "glbleg") : o.thigh;
  const shinP = knees ? thighP : o.shin;
  const sleeveEnd = SLEEVE_END[o.sleeves];
  // A cuff of its own (Theo's cream-bordered gown sleeves, Pip's flour) from mid-forearm; a rolled cuff (Bart, Kemi) is a band at the sleeve's end.
  const cuffP = o.sleeves === "long" && o.cuff ? o.cuff : o.rolledCuff ?? null;
  const cuffStart = o.sleeves === "long" && o.cuff ? 0.56 : o.rolledCuff ? sleeveEnd - 0.07 : 9;
  const handOf = (i: number): THREE.Color =>
    new THREE.Color(posed.hands?.color[i] ?? o.hand?.c ?? (cues.includes("clay") ? CLAY : skin));
  const footOf = (i: number): THREE.Color => {
    const c = posed.hands?.feet[i] ?? o.foot.c;
    return new THREE.Color(c === "#ffffff" ? "#24201c" : c);
  };
  const torso = tileOf(o.torso);
  const sleeve = tileOf(o.sleeve);
  const cuff = tileOf(cuffP ?? o.sleeve);
  const arm = tileOf(o.arm);
  const fore = tileOf(o.forearm);
  const thigh = tileOf(thighP);
  const shin = tileOf(shinP);
  // A closed skirt (smock, uniform, raincoat, jumper, firefighter's coat): the GLB's hips and thighs under it take its
  // paint, so where they press through it they do not show as trousers or skin. Its hem as a fraction down the leg.
  const coat = tileOf(o.coat?.paint ?? o.torso);
  const coatHem = o.coat ? (o.coat.hem <= 0.5 ? 0.5 * Math.min(1, (o.coat.hem + 0.1) / 0.6) : 0.5 + 0.5 * Math.min(1, (o.coat.hem - 0.5) / 0.5)) - 0.03 : 0;
  const wet = ctx.wet ? new THREE.Color(0.72, 0.75, 0.82) : new THREE.Color(1, 1, 1);
  // Where the torso's sides end and the arm begins: the build morph widens heavy chests.
  const armStart = 0.0019 * Math.max(1, 1 + (broad - 1) * 0.55);
  const cut = o.short ? 0.34 : -1;
  return {
    uAtlas: { value: riggedAtlas().texture },
    tTorso: { value: torso.t }, cTorso: { value: torso.c },
    tSleeve: { value: sleeve.t }, cSleeve: { value: sleeve.c },
    tCuff: { value: cuff.t }, cCuff: { value: cuff.c },
    tArm: { value: arm.t }, cArm: { value: arm.c },
    tFore: { value: fore.t }, cFore: { value: fore.c },
    tThigh: { value: thigh.t }, cThigh: { value: thigh.c },
    tShin: { value: shin.t }, cShin: { value: shin.c },
    cHandL: { value: handOf(0) }, cHandR: { value: handOf(1) },
    cFootL: { value: footOf(0) }, cFootR: { value: footOf(1) },
    cSkin: { value: new THREE.Color(skin) },
    cCollar: { value: new THREE.Color(o.collar ?? "#000000") },
    uWet: { value: wet },
    uTorsoL: { value: new THREE.Vector4(marks.crotchZ, marks.neckZ, marks.torsoY, cut) },
    uArmA: { value: new THREE.Vector4(armStart, marks.xUA, marks.xLA, marks.xW) },
    uArmB: { value: new THREE.Vector4(marks.armY, marks.armZ, sleeveEnd, cuffStart) },
    uLegA: { value: new THREE.Vector4(marks.hipZ, marks.kneeZ, marks.ankleZ, marks.legX) },
    uLegB: { value: new THREE.Vector4(marks.legY, o.collar ? 1 : 0, o.sleeves === "over" ? 1 : 0, knees ? 1 : 0) },
    tCoat: { value: coat.t }, cCoat: { value: coat.c },
    uFootA: { value: new THREE.Vector4(o.boot || o.sock ? 1 : 0, o.sock ? 1 : 0.72, coatHem, 0) },
  };
}

const LIGHT = { value: new THREE.Vector3(-0.38, 0.84, 0.39).normalize() };
const FILL = { value: new THREE.Vector3(0.55, 0.25, -0.78).normalize() };

/** The GLB gouache shader, painting by region: `part` 0 the body (torso, arms, hands), 1 the legs, 2 the feet. */
export function makeDressMat(part: number, dress: Record<string, THREE.IUniform>, k: KitHooks, grain: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...dress,
      uPart: { value: part },
      uTint: k.tint,
      uLight: LIGHT,
      uFill: FILL,
      uWarm: { value: new THREE.Vector3(1.03, 1.02, 0.99) },
      uShade: { value: new THREE.Vector3(0.8, 0.8, 0.86) },
      uDeep: { value: new THREE.Vector3(0.69, 0.69, 0.77) },
      uGrain: { value: grain },
    },
    side: THREE.FrontSide,
    vertexShader: /* glsl */ `
attribute float aSlot;
varying vec3 vN;
varying vec3 vVN;
varying vec3 vVP;
varying vec3 vRestP;
varying float vSlot;
#include <skinning_pars_vertex>
void main() {
  vRestP = position;
  vSlot = aSlot;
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
uniform sampler2D uAtlas;
uniform float uPart;
uniform vec4 tTorso; uniform vec3 cTorso;
uniform vec4 tSleeve; uniform vec3 cSleeve;
uniform vec4 tCuff; uniform vec3 cCuff;
uniform vec4 tArm; uniform vec3 cArm;
uniform vec4 tFore; uniform vec3 cFore;
uniform vec4 tThigh; uniform vec3 cThigh;
uniform vec4 tShin; uniform vec3 cShin;
uniform vec4 tCoat; uniform vec3 cCoat;
uniform vec3 cHandL; uniform vec3 cHandR;
uniform vec3 cFootL; uniform vec3 cFootR;
uniform vec3 cSkin; uniform vec3 cCollar; uniform vec3 uWet;
uniform vec4 uTorsoL; // crotch z, neck z, torso centre y, short cut (t, or -1)
uniform vec4 uArmA;   // arm starts at |x|, upper arm x, elbow x, wrist x
uniform vec4 uArmB;   // arm axis y, z, sleeve end (t), cuff start (t)
uniform vec4 uLegA;   // hip z, knee z, ankle z, leg x
uniform vec4 uLegB;   // leg axis y, collar on, sleeves over the hands, one tile down the whole leg
uniform vec4 uFootA;  // shoe covers the instep, sole shade, a closed skirt's hem down the leg (0 none)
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
varying float vSlot;

const float TAU = 6.2831853;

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

vec3 tileAt(vec4 t, vec3 c, float u, float v) {
  vec2 uv = vec2(t.x + fract(u) * t.z, t.y + clamp(v, 0.0, 1.0) * t.w);
  return texture2D(uAtlas, uv).rgb * c;
}

// The torso, round the body: u 0 the back, 0.5 the front; v 0 the neck. Below a short top's hem, the trousers.
vec3 torsoPaint(vec3 p, out float cloth) {
  float t = (p.z - uTorsoL.x) / (uTorsoL.y - uTorsoL.x);
  // The tops of the shoulders are nearly as high as the neck: away from the neck, keep them below the neckline's
  // bands (piping, a tee's collar), which belong round the neck.
  float r = length(vec2(p.x, p.y - uTorsoL.z));
  t -= smoothstep(0.78, 0.95, t) * 110.0 * max(0.0, r - 0.0008);
  float u = atan(-p.x, p.y - uTorsoL.z) / TAU;
  cloth = 1.0;
  if (t < uTorsoL.w) return tileAt(tThigh, cThigh, u, 1.0 - t);
  // A sleeveless model's own bare shoulders are not skin: only round the neck.
  if (vSlot > 0.5 && vSlot < 1.5 && t > 0.78 && abs(p.x) < 0.0009) { cloth = 0.0; return cSkin; }
  if (uLegB.y > 0.5 && t > 0.975) return cCollar;
  return tileAt(tTorso, cTorso, u, 1.0 - t);
}

void main() {
  vec3 p = vRestP;
  float cloth = 1.0;
  vec3 base;
  if (uPart < 0.5) {
    float ax = abs(p.x);
    if (ax > uArmA.x && p.z > uArmB.y - 0.0011) {
      if (ax > uArmA.w + 0.00005) {
        if (uLegB.z > 0.5) discard;
        base = p.x > 0.0 ? cHandL : cHandR;
        cloth = 0.0;
      } else {
        float at = ax < uArmA.z
          ? 0.5 * (ax - uArmA.y) / (uArmA.z - uArmA.y)
          : 0.5 + 0.5 * (ax - uArmA.z) / (uArmA.w - uArmA.z);
        float au = atan(p.y - uArmB.x, p.z - uArmB.y) / TAU;
        if (at < uArmB.z) {
          if (at > uArmB.w) base = tileAt(tCuff, cCuff, au, (at - uArmB.w) / max(0.01, uArmB.z - uArmB.w));
          else base = tileAt(tSleeve, cSleeve, au, max(at, 0.0) / uArmB.z);
        } else if (at < 0.5) {
          base = tileAt(tArm, cArm, au, at * 2.0);
          cloth = 0.0;
        } else {
          base = tileAt(tFore, cFore, au, (at - 0.5) * 2.0);
          cloth = 0.0;
        }
      }
    } else {
      base = torsoPaint(p, cloth);
    }
  } else if (uPart < 1.5) {
    if (p.z > uTorsoL.x) {
      base = torsoPaint(p, cloth);
    } else {
      float s = p.x > 0.0 ? 1.0 : -1.0;
      float lt = p.z > uLegA.y
        ? 0.5 * (uLegA.x - p.z) / (uLegA.x - uLegA.y)
        : 0.5 + 0.5 * (uLegA.y - p.z) / (uLegA.y - uLegA.z);
      float lu = atan(s * (p.x - s * uLegA.w), p.y - uLegB.x) / TAU;
      if (lt < uFootA.z) base = tileAt(tCoat, cCoat, lu, 0.5 + 0.5 * lt / uFootA.z);
      else if (uLegB.w > 0.5) base = tileAt(tThigh, cThigh, lu, lt);
      else if (lt < 0.5) base = tileAt(tThigh, cThigh, lu, lt * 2.0);
      else base = tileAt(tShin, cShin, lu, (lt - 0.5) * 2.0);
    }
  } else {
    vec3 foot = p.x > 0.0 ? cFootL : cFootR;
    if (vSlot > 1.5) base = foot * uFootA.y;
    else if (vSlot > 0.5 && uFootA.x < 0.5) { base = cSkin; cloth = 0.0; }
    else base = foot;
  }
  if (cloth > 0.5) base *= uWet;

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
  vec3 c = base * tone;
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

// ---- The overlay: the rigged path's own garments and accessories

/** How much further out than the rigged body the overlay's garments stand, to clear the GLB's chest and hips. */
const EASE = 0.014;

const drawn = new THREE.Vector2();

/**
 * The garments that change the silhouette, and the things worn or carried on the body, skinned to `rig`
 * (posed from the same joints as the GLB). `wrists` are where the GLB's own forearms end (figure-local), for
 * sleeves that reach past the hands. Returns the meshes to add beside the GLB (nothing if there is nothing).
 */
export function glbOverlay(
  ctx: DressCtx,
  rig: RigState,
  around: Around,
  k: KitHooks,
  rim: boolean,
  wrists: { elbow: THREE.Vector3; wrist: THREE.Vector3 }[],
): THREE.Object3D[] {
  const { face, figure, cues, b, outfit } = ctx;
  const o: RigOutfit = { ...outfit, baggy: (outfit.baggy ?? 0) + EASE };
  const m = new RiggedMesher();
  if (around.wet) m.wet = new THREE.Color(0.72, 0.75, 0.82);
  // The bib's straps are drawn here instead: the rigged path's run down the back of its own (deeper) torso and
  // stand off the GLB's back. The paint already carries them down the back; these come over the shoulders only.
  addLayeredGarments(m, rig, face, figure, cues.filter((c) => c !== "bib"), b, o, around.foil);
  if (cues.includes("bib")) {
    const topR = buildTorsoRing(rig, b, 0.78 + 0.02 * heft(b), o.baggy ?? 0, 0.016);
    const shR = buildTorsoRing(rig, b, 0.93, o.baggy ?? 0, 0.018);
    const strap = flat(figure.color ?? face.color);
    const btnGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.009, 14);
    for (const s of SIDES) {
      const pFront = v3(s * topR.rx * 0.44, topR.center.y, topR.rz * 0.98);
      const pMid = v3(s * shR.rx * 0.54, THREE.MathUtils.lerp(topR.center.y, shR.center.y, 0.52), topR.rz * 0.72);
      const pSh = v3(s * shR.rx * 0.62, shR.center.y + 0.014, 0.008);
      m.ribbonLock([pFront, pMid, pSh], [0.026, 0.026, 0.024], [0.006, 0.006, 0.006], v3(0, 0.7, 0.7), strap,
        [skin1(BONE.SPINE2), skin1(BONE.CHEST), skin1(BONE.CHEST)], { rim: 0 });
      const bm = new THREE.Matrix4().makeTranslation(pFront.x, pFront.y - 0.014, pFront.z + 0.007).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
      m.addGeo(btnGeo, bm, flat("#b89a42"), skin1(BONE.SPINE2), { ao: 1, rim: 0 });
    }
    btnGeo.dispose();
  }
  // Headphones round the neck are drawn here instead: the rigged path's sit under the GLB's collar and shaggy hair.
  const neckPhones = cues.includes("headphones") && momentOf(figure)?.id !== "m9";
  addBodyExtras(m, rig, face, figure, neckPhones ? cues.filter((c) => c !== "headphones") : cues, b, o, around.wet);
  if (neckPhones) {
    const neckY = rig.restJ.neck.y;
    const dark = flat("#27272b");
    const pad = flat("#8a8c94");
    const cupGeo = new THREE.CylinderGeometry(0.04, 0.038, 0.024, 14);
    for (const s of SIDES) {
      const at = v3(s * 0.068, neckY - 0.035, 0.084);
      const cm = new THREE.Matrix4().makeTranslation(at.x, at.y, at.z)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.35))
        .multiply(new THREE.Matrix4().makeRotationZ(s * 0.3));
      m.addGeo(cupGeo, cm, dark, skin1(BONE.CHEST));
      const pm = cm.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.014, 0)).multiply(new THREE.Matrix4().makeScale(0.78, 0.45, 0.78));
      m.addGeo(cupGeo, pm, pad, skin1(BONE.CHEST), { rim: 0 });
    }
    cupGeo.dispose();
    const band = [v3(0.07, neckY - 0.03, 0.08), v3(0.095, neckY + 0.0, 0.0), v3(0.05, neckY + 0.01, -0.07), v3(-0.05, neckY + 0.01, -0.07), v3(-0.095, neckY + 0.0, 0.0), v3(-0.07, neckY - 0.03, 0.08)];
    m.ribbonLock(band, band.map(() => 0.012), band.map(() => 0.007), v3(0, 1, 0), dark, skin1(BONE.CHEST));
  }

  // Sleeves past the hands (Mei's jumper, the borrowed cardigan): a flared sleeve end over where the GLB's hand was.
  if (outfit.sleeves === "over") {
    const hf = heft(b);
    const r = 0.138 * rig.restJ.u * Math.pow(Math.min(b.bulk, 1.32), 1.02) * (1 + 0.1 * hf) + (outfit.baggy ?? 0) * 0.45;
    SIDES.forEach((_s, i) => {
      const bF = i === 0 ? BONE.FOREARM_L : BONE.FOREARM_R;
      const toRest = rig.restMats[bF].clone().multiply(rig.poseMats[bF].clone().invert());
      const { elbow, wrist } = wrists[i];
      const dir = wrist.clone().sub(elbow).normalize();
      const a = wrist.clone().addScaledVector(dir, -0.06).applyMatrix4(toRest);
      const c = wrist.clone().addScaledVector(dir, 0.07).applyMatrix4(toRest);
      m.tube(a, c, r * 0.92, r * 1.08, outfit.sleeve, skin1(bF), { segs: 14 });
    });
  }

  const geo = m.geometry();
  if (!geo.index || geo.index.count === 0) return [];
  const { texture } = riggedAtlas();
  const mats = riggedMaterialsFor(texture, k, rim);
  const mesh = new THREE.SkinnedMesh(geo, mats.body);
  mesh.add(rig.bones[0]);
  mesh.bind(rig.skeleton, new THREE.Matrix4());
  mesh.frustumCulled = false;
  mesh.userData.figure = figure;
  const out: THREE.Object3D[] = [mesh];
  if (mats.ink) {
    const hull = new THREE.SkinnedMesh(geo, mats.ink);
    hull.bind(rig.skeleton, new THREE.Matrix4());
    hull.frustumCulled = false;
    hull.raycast = () => {};
    hull.onBeforeRender = (renderer) => {
      renderer.getDrawingBufferSize(drawn);
      riggedResolution.value.copy(drawn);
    };
    out.push(hull);
  }
  return out;
}
