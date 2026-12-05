import * as THREE from "three";
import { BRAND, KNIT, drawSticker, isSticker, whenStickerPainted } from "../art/stickers";
import type { Decal, Prop } from "../game/types";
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
  return kit.shared(`decal:${paintedSize()}:${name}:${outdoor ? 1 : 0}:${tint}`, () => makeMaterial(kit, entry(name).texture, outdoor, tint));
}

function makeMaterial(kit: Kit, map: THREE.Texture, outdoor: boolean, tint: string): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ map, color: tint, transparent: true, depthWrite: false });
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

// ---------------------------------------------------------------- stickers

// The house's stickers (src/art/stickers.ts) stuck on people's things: small
// die-cut vinyl, cream-edged, a little askew, drawn as a decal over the face
// it is stuck to (so the ink pass sees only that face: no outline round it,
// no plate). Drawn from the sticker art on a canvas, so it needs no painting
// and is there at every quality.

/** A sticker's size where the data does not give one (MarkAt.size), metres across. */
export const STICKER_SIZE = 0.085;
/** How far a sticker floats off its face, metres; the polygon offset does the rest. */
const STICKER_LIFT = 0.0012;

/** One sticker, placed: its centre, the way it faces, its up, metres across, degrees askew. */
export interface StickerSpot {
  name: string;
  centre: THREE.Vector3;
  normal: THREE.Vector3;
  up: THREE.Vector3;
  size: number;
  spin: number;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * A prop's sticker (Prop.mark with no text, one of the house's set), placed as Prop.markAt says, or null if it has
 * none. `alone`: the prop is the sticker and nothing else, and its box is not drawn.
 */
export function stickerOf(prop: Prop): { alone: boolean; spots: StickerSpot[] } | null {
  const name = prop.mark;
  if (!name || !isSticker(name) || prop.text || prop.cells || prop.wedding) return null;
  const how = prop.markAt ?? {};
  const [sx, sy, sz] = prop.size;
  const thin = (["x", "y", "z"] as const)[sx <= sy && sx <= sz ? 0 : sy <= sz ? 1 : 2];
  const faces: Decal["face"][] = how.face ? [how.face] : how.alone || !prop.oneSide ? [`+${thin}`, `-${thin}`] : [`+${thin}`];
  const h = hash(prop.id);
  // A few degrees askew, one way or the other.
  const spin = how.brand || how.knit ? 0 : (h & 1 ? 1 : -1) * (3 + ((h >>> 3) % 6));
  const turn = new THREE.Quaternion().setFromAxisAngle(AXIS.y, -(prop.turn ?? 0) * DEG);
  if (prop.cant) turn.multiply(new THREE.Quaternion().setFromAxisAngle(AXIS.z, prop.cant * DEG));
  const spots = faces.map((face): StickerSpot => {
    const sign = face[0] === "-" ? -1 : 1;
    const axis = face[1] as "x" | "y" | "z";
    const n = AXIS[axis].clone().multiplyScalar(sign);
    // As decalMesh: the face's up and right, seen from the side it faces.
    const up = axis === "y" ? new THREE.Vector3(0, 0, -sign) : new THREE.Vector3(0, 1, 0);
    const right = n.clone().negate().cross(up);
    const w = axis === "x" ? sz : sx;
    const ht = axis === "y" ? sz : sy;
    const size = how.alone ? Math.min(w, ht) : (how.size ?? STICKER_SIZE);
    let [u, v] = how.at ?? [0, 0];
    if (!how.at && !how.alone) {
      // Towards a corner (which one by the id), clear of the edge; centred across a face too narrow for that.
      const inset = size / 2 + Math.max(0.012, 0.1 * Math.min(w, ht));
      u = (h & 2 ? 1 : -1) * Math.max(0, w / 2 - inset);
      v = (h & 4 ? 1 : -1) * Math.max(0, ht / 2 - inset);
    }
    const out = prop.size["xyz".indexOf(axis)] / 2 + (how.lift ?? 0);
    const centre = n.clone().multiplyScalar(out).addScaledVector(right, u).addScaledVector(up, v);
    if (how.tilt) {
      // Leaning back: turned about its right, its face towards its up.
      const q = new THREE.Quaternion().setFromAxisAngle(right, -how.tilt * DEG);
      n.applyQuaternion(q);
      up.applyQuaternion(q);
    }
    centre.addScaledVector(n, STICKER_LIFT);
    return {
      name: how.brand ? BRAND + name : how.knit ? KNIT + name : name,
      centre: centre.applyQuaternion(turn).add(new THREE.Vector3(...prop.position)),
      normal: n.applyQuaternion(turn),
      up: up.applyQuaternion(turn),
      size,
      spin,
    };
  });
  return { alone: !!how.alone, spots };
}

const stickerArt = new Map<string, THREE.CanvasTexture>();
/** The sticker alone on a transparent tile, the art filling nearly all of it (premultiplied for the card look). */
function stickerTexture(name: string, premultiplied: boolean): THREE.CanvasTexture {
  const key = `${name}:${premultiplied ? 1 : 0}`;
  let t = stickerArt.get(key);
  if (t) return t;
  const canvas = document.createElement("canvas");
  // (A brand twice as fine: a painted stamp has lettering in it.)
  const px = name.startsWith(BRAND) ? 512 : 256;
  canvas.width = canvas.height = px;
  const draw = () => {
    const g = canvas.getContext("2d")!;
    g.clearRect(0, 0, px, px);
    drawSticker(g, name, px / 2, px / 2, px * 0.88);
  };
  draw();
  t = new THREE.CanvasTexture(canvas);
  const made = t;
  // A painted brand: drawn from its outline until the painting has loaded, then again from the painting.
  whenStickerPainted(name, () => {
    draw();
    made.needsUpdate = true;
  });
  t.colorSpace = THREE.SRGBColorSpace;
  t.premultiplyAlpha = premultiplied;
  t.anisotropy = 4;
  stickerArt.set(key, t);
  return t;
}

const plainStickers = new Map<string, THREE.MeshLambertMaterial>();
/** A sticker's material: blended over its face in the card look (`kit`), cut out of its tile in the plain one. */
export function stickerMaterial(kit: Kit | null, name: string, outdoor: boolean): THREE.Material {
  if (kit) return kit.shared(`sticker:${name}:${outdoor ? 1 : 0}`, () => makeMaterial(kit, stickerTexture(name, true), outdoor, "#ffffff"));
  let m = plainStickers.get(name);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ map: stickerTexture(name, false), alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 });
    plainStickers.set(name, m);
  }
  return m;
}

const STICKER_QUAD = new THREE.PlaneGeometry(1, 1);
/** A sticker's mesh: a square of its tile on its face, turned askew. Takes no taps. */
export function stickerMesh(spot: StickerSpot, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(STICKER_QUAD, material);
  const z = spot.normal.clone().normalize();
  const y = spot.up.clone().addScaledVector(z, -spot.up.dot(z)).normalize();
  const x = y.clone().cross(z);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  mesh.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(AXIS.z, spot.spin * DEG));
  mesh.scale.set(spot.size, spot.size, 1);
  mesh.position.copy(spot.centre);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  mesh.raycast = () => {};
  return mesh;
}
