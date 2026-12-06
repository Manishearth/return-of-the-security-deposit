import * as THREE from "three";
import type { CardMaterial } from "../figures";
import { readSwitches } from "../looks";

/**
 * SkinnedMesh-compatible illustrated gouache shader + warm ink-brown contour hull.
 *
 * Unlike the legacy mannequin (plastic 2-tone + bright white Mii sticker rim), this shader
 * matches the Blue Prince / painted-card house directly:
 *   - 3-band matte gouache shading (warm sunlit key, true flat signature midtone, soft cool shadow)
 *   - Baked per-vertex crevice ambient occlusion (`aAo`) under chin, collar, sleeves, armpits, hems
 *   - Subtle paper grain fixed to rest-pose coordinates (`vRestP`)
 *   - Thin calm ink-brown (#1F1B16) outer silhouette contour on a shared GPU-skinned back-face hull
 */

const LOW = readSwitches().quality === "low";

export interface KitHooks {
  tint: { value: THREE.Vector3 };
  rimPx: { value: number } | null;
  rimColor: { value: THREE.Color } | null;
}

const hooks = new WeakMap<CardMaterial, KitHooks>();
export function kitHooks(mat: CardMaterial): KitHooks {
  let k = hooks.get(mat);
  if (k) return k;
  const probe = document.createElement("canvas");
  probe.width = probe.height = 1;
  const material = mat(probe);
  const shader = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: "", fragmentShader: "" };
  try {
    material.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
  } catch {
    // Plain look: neutral tint.
  }
  (material as THREE.MeshBasicMaterial).map?.dispose();
  material.dispose();
  const u = shader.uniforms;
  k = {
    tint: (u.uFigTint as { value: THREE.Vector3 } | undefined) ?? { value: new THREE.Vector3(1, 1, 1) },
    rimPx: (u.uRimPx as { value: number } | undefined) ?? null,
    rimColor: (u.uRimColor as { value: THREE.Color } | undefined) ?? null,
  };
  hooks.set(mat, k);
  return k;
}

/** Key light from above-front-west, matching the architectural model's studio feel. */
const LIGHT = { value: new THREE.Vector3(-0.38, 0.84, 0.39).normalize() };
const FILL = { value: new THREE.Vector3(0.55, 0.25, -0.78).normalize() };
const INK_LINE = new THREE.Color("#2d2620");
export const riggedResolution = { value: new THREE.Vector2(1280, 720) };

export interface RiggedMaterials {
  body: THREE.ShaderMaterial;
  ink: THREE.ShaderMaterial | null;
}

const matCache = new WeakMap<THREE.Texture, Map<object, RiggedMaterials>>();

export function riggedMaterialsFor(atlasTex: THREE.Texture, k: KitHooks, outlineOn: boolean): RiggedMaterials {
  let byTint = matCache.get(atlasTex);
  if (!byTint) {
    byTint = new Map();
    matCache.set(atlasTex, byTint);
  }
  const cacheKey = outlineOn ? k.tint : { off: k.tint };
  const existing = byTint.get(cacheKey);
  if (existing) return existing;

  const map = { value: atlasTex };

  const body = new THREE.ShaderMaterial({
    uniforms: {
      uAtlas: map,
      uTint: k.tint,
      uLight: LIGHT,
      uFill: FILL,
      // Sketch-faithful matte gouache: luminous warm base, one soft cool shadow tone (matching `public/cast/*.webp`!)
      uWarm: { value: new THREE.Vector3(1.03, 1.02, 0.99) },
      uShade: { value: new THREE.Vector3(0.81, 0.81, 0.87) },
      uDeep: { value: new THREE.Vector3(0.71, 0.71, 0.78) },
      uGrain: { value: LOW ? 0 : 0.05 },
    },
    vertexColors: true,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
attribute float aAo;
attribute float aRim;
varying vec3 vC;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vVN;
varying vec3 vVP;
varying vec3 vRestP;
varying float vAo;
varying float vRim;
#include <skinning_pars_vertex>
void main() {
  vC = color;
  vUv = uv;
  vAo = aAo;
  vRim = aRim;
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
uniform sampler2D uAtlas;
uniform vec3 uTint;
uniform vec3 uLight;
uniform vec3 uFill;
uniform vec3 uWarm;
uniform vec3 uShade;
uniform vec3 uDeep;
uniform float uGrain;
varying vec3 vC;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vVN;
varying vec3 vVP;
varying vec3 vRestP;
varying float vAo;
varying float vRim;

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
  vec4 t = texture2D(uAtlas, vUv);
  if (t.a < 0.45) discard;
  float facing = gl_FrontFacing ? 1.0 : -1.0;
  vec3 n = normalize(vN) * facing;

  // Painterly 3-band gouache cel ramp:
  //   - sunlit key band (warm lift)
  //   - clean matte midtone (preserves signature colours accurately for puzzles)
  //   - soft cool shadow band + subtle opposite fill bounce so sculpted planes read cleanly
  float ndl = dot(n, uLight);
  float litMain = smoothstep(-0.08, 0.16, ndl);
  float litHi   = smoothstep(0.42, 0.72, ndl);
  float fillBounce = smoothstep(0.1, 0.85, dot(n, uFill)) * 0.08;
  float hemi = (n.y * 0.5 + 0.5);

  vec3 shadeTone = mix(uDeep, uShade, 0.55 + 0.45 * hemi);
  vec3 tone = mix(shadeTone, vec3(1.0), litMain);
  tone = mix(tone, uWarm, litHi * 0.55);
  tone += vec3(fillBounce * 0.9, fillBounce * 0.95, fillBounce * 1.1);

  // Baked crevice AO (chin, collar, armpits, cuffs, hems) — gives immediate sculptural weight.
  float ao = mix(0.68, 1.0, clamp(vAo, 0.0, 1.0));
  vec3 c = t.rgb * vC * tone * ao;

  // Subtle matte paper grain locked to rest coordinates.
  if (uGrain > 0.0) {
    float gr = noise(vRestP * 240.0) * 0.6 + noise(vRestP * 80.0) * 0.4;
    c *= 1.0 + (gr - 0.5) * uGrain;
  }

  // Whisper-thin warm umber contour: blends softly into the inked house while keeping the lineless gouache feel of public/cast/
  vec3 vn = normalize(vVN) * facing;
  float ndv = abs(dot(vn, normalize(-vVP)));
  float edgeDark = smoothstep(0.22, 0.03, ndv) * 0.08 * vRim;
  c = mix(c, vec3(0.18, 0.15, 0.12), edgeDark);

  gl_FragColor = vec4(c * uTint, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });

  // Warm dark ink-brown outer contour hull matching the house's Blue Prince inked aesthetic.
  const ink = outlineOn && !LOW
    ? new THREE.ShaderMaterial({
      uniforms: {
        uAtlas: map,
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
attribute float aRim;
varying float vRim;
varying vec2 vUv;
uniform float uLinePx;
uniform vec2 uRes;
#include <skinning_pars_vertex>
void main() {
  vRim = aRim;
  vUv = uv;

  vec3 transformed = vec3(position);
  vec3 objectNormal = vec3(normal);
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>

  // Slight world-space push + screen-space constant ink weight (clamped so distant figures stay clean).
  vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
  float dist = max(0.6, -mv.z);
  float px = uLinePx * clamp(2.8 / dist, 0.65, 1.35);
  vec4 clip = projectionMatrix * mv;
  vec2 nd = (projectionMatrix * vec4(normalize(normalMatrix * objectNormal), 0.0)).xy;
  float nl = length(nd);
  nd = nl > 1e-5 ? nd / nl : vec2(0.0);
  // NDC spans [-1, 1] (2.0 units across uRes), so 1 pixel = 2.0 / uRes.
  clip.xy += nd * (px * 2.0 / uRes) * clip.w;
  gl_Position = clip;
}`,
      fragmentShader: /* glsl */ `
uniform sampler2D uAtlas;
uniform vec3 uTint;
uniform vec3 uInkColor;
varying float vRim;
varying vec2 vUv;
void main() {
  if (texture2D(uAtlas, vUv).a < 0.45) discard;
  if (vRim < 0.5) discard;
  gl_FragColor = vec4(uInkColor * mix(vec3(1.0), uTint, 0.65), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    })
    : null;

  const res = { body, ink };
  byTint.set(cacheKey, res);
  return res;
}
