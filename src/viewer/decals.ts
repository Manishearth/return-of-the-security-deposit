import * as THREE from "three";
import type { Prop } from "../game/types";
import type { Kit } from "./card";
import { paintedSize } from "./surfaces";

// Painted damage marks (public/marks/<name>.webp, from scripts/marks.mjs) laid
// flat on the surface they damaged, in the card look. A mark is lit in the
// surface's two tones, takes the paper grain, and is graded with everything
// else; it writes no depth and leaves the surface's ink id under it alone, so
// the ink pass sees only the surface (no outline round a stain). Until its
// painting has loaded, and wherever painted surfaces are off, the boxes that
// stand in for it (Prop.standIn) are drawn instead.

const DEG = Math.PI / 180;
/** How far a mark floats off its surface, metres; the polygon offset does the rest. */
const LIFT = 0.0015;

type Entry = { texture: THREE.Texture; ready: boolean; waiting: (() => void)[] };
const cache = new Map<string, Entry>();

function entry(name: string): Entry {
  const size = paintedSize();
  const key = `${size}:${name}`;
  let e = cache.get(key);
  if (e) return e;
  const texture = new THREE.Texture();
  texture.colorSpace = THREE.SRGBColorSpace;
  // Filtered premultiplied, so a soft or torn edge fades in its own colour (the shader divides it back out).
  texture.premultiplyAlpha = true;
  texture.anisotropy = size === 1024 ? 8 : 4;
  const made: Entry = (e = { texture, ready: false, waiting: [] });
  const img = new Image();
  img.onload = () => {
    // A new source, as in surfaces.ts: storage of another size is never reused.
    texture.source = new THREE.Source(img);
    texture.needsUpdate = true;
    made.ready = true;
    for (const f of made.waiting.splice(0)) f();
  };
  img.src = new URL(`marks/${size === 512 ? "512/" : ""}${name}.webp`, document.baseURI).href;
  cache.set(key, e);
  return e;
}

/** Whether marks are drawn at all (they follow the painted surfaces). */
export function marksOn(): boolean {
  return paintedSize() > 0;
}

/** Whether a mark's painting is already in hand (then its stand-ins need not be built). */
export function markReady(name: string): boolean {
  return marksOn() && entry(name).ready;
}

/** Call `f` once the mark's painting has loaded (now, if it has). */
export function whenMarkReady(name: string, f: () => void): void {
  const e = entry(name);
  if (e.ready) f();
  else e.waiting.push(f);
}

/**
 * A mark's material: a card surface (two tones, grain, grade) that blends over what is under it and keeps its ink
 * id. Shared through the kit, so it outlives any one scene.
 */
function material(kit: Kit, name: string, outdoor: boolean, tint = "#ffffff"): THREE.MeshLambertMaterial {
  return kit.shared(`decal:${paintedSize()}:${name}:${outdoor ? 1 : 0}:${tint}`, () => makeMaterial(kit, name, outdoor, tint));
}

function makeMaterial(kit: Kit, name: string, outdoor: boolean, tint: string): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ map: entry(name).texture, color: tint, transparent: true, depthWrite: false });
  m.polygonOffset = true;
  m.polygonOffsetFactor = -1;
  m.polygonOffsetUnits = -8;
  // Colour over the surface by the mark's alpha; the alpha channel (the surface's ink id) left as it is.
  m.blending = THREE.CustomBlending;
  m.blendEquation = THREE.AddEquation;
  m.blendSrc = THREE.SrcAlphaFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.ZeroFactor;
  m.blendDstAlpha = THREE.OneFactor;
  kit.patch(m, outdoor);
  const card = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    card(shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb /= max(diffuseColor.a, 1e-3);")
      .replace("gl_FragColor.a = uGradeOn > 0.5 ? 1.0 : uCardId;", "gl_FragColor.a = diffuseColor.a;");
  };
  m.customProgramCacheKey = () => "card-decal";
  return m;
}

const AXIS = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

/** The mesh of a decal prop: a quad on its surface, hidden until the painting has loaded. */
export function decalMesh(prop: Prop, kit: Kit, outdoor: boolean): THREE.Mesh {
  const d = prop.decal!;
  const sign = d.face[0] === "-" ? -1 : 1;
  const axis = d.face[1] as "x" | "y" | "z";
  const n = AXIS[axis].clone().multiplyScalar(sign);
  // The painting's up and right on the surface, as seen from the side it faces.
  const up = axis === "y" ? new THREE.Vector3(0, 0, -sign) : new THREE.Vector3(0, 1, 0);
  const right = n.clone().negate().cross(up);
  const [sx, sy, sz] = prop.size;
  const w = axis === "x" ? sz : sx;
  const h = axis === "y" ? sz : sy;

  const geometry = new THREE.PlaneGeometry(1, 1);
  if (d.crop) {
    const [l, t, r, b] = d.crop;
    const uv = geometry.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? r : l, uv.getY(i) ? 1 - t : 1 - b);
  }
  const mesh = new THREE.Mesh(geometry, material(kit, d.name, outdoor, d.tint));
  const basis = new THREE.Matrix4().makeBasis(right, up, n);
  mesh.quaternion.setFromRotationMatrix(basis);
  if (d.spin) mesh.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(AXIS.z, d.spin * DEG));
  if (prop.turn) mesh.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(AXIS.y, -prop.turn * DEG));
  mesh.scale.set(w, h, 1);
  const lift = n.clone().applyAxisAngle(AXIS.y, -(prop.turn ?? 0) * DEG).multiplyScalar(LIFT);
  mesh.position.set(...prop.position).add(lift);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  mesh.visible = entry(d.name).ready;
  if (!mesh.visible) whenMarkReady(d.name, () => (mesh.visible = true));
  if (prop.damage) mesh.userData.damage = prop.damage;
  return mesh;
}
