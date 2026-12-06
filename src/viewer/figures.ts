import * as THREE from "three";
import { drawnSides, loadCast, pending, VIEWS, type Side, type View } from "../art/cast";
import { figureCards } from "../art/cutout";
import type { Face, Figure, Prop } from "../game/types";
import { buildMannequin, standsInForBody } from "./mannequin";
import { buildRiggedFigure } from "./rigged";
import { buildGlbFigure, preloadGlbs } from "./rigged/glbRig";

const CARD = 0.025; // the gap between a figure's back-to-back cards, metres
const DEG = Math.PI / 180;

/** Makes the material for one side of a figure card from its drawn canvas. */
export type CardMaterial = (canvas: HTMLCanvasElement) => THREE.Material;

/** The material the grey-box look has always used: the drawing as is, cut out at its alpha. */
export const plainCard: CardMaterial = (canvas) => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5 });
};

/**
 * How a figure's four sides stand (`?fig=` in the address, comma-separated):
 * - `turn`: one card, the side nearest the viewer (front, back or a
 *   profile), turned toward the viewer by at most TURN from its fixed plane;
 * - `pick` (the default among cards): nothing turns. The two fixed crossed planes, but only the one facing the viewer
 *   more is drawn;
 * - `cross`: both crossed planes drawn, as the grey-box prototype had them.
 * `code` draws the procedural cutouts instead of the drawn cast.
 */
export type Arrangement = "cross" | "pick" | "turn";
const switches = new URLSearchParams(typeof location === "undefined" ? "" : location.search).get("fig")?.split(",") ?? [];
export const ARRANGEMENT: Arrangement = (["cross", "pick", "turn"] as const).find((m) => switches.includes(m)) ?? "pick";
const CODE = switches.includes("code");
/** Legacy Mii-like primitive mannequin (`?fig=mii` or `?fig=old`) for A/B comparison. */
const LEGACY_MII = switches.includes("mii") || switches.includes("old");
/** Procedural 18-bone `THREE.SkinnedMesh` characters (`?fig=rigged`) for A/B comparison. */
const PROCEDURAL_RIG = switches.includes("rigged");
const MANNEQUIN = !CODE && !["card", "cross", "pick", "turn"].some((m) => switches.includes(m));
/** Unified CC0 Quaternius rigged GLB bodies with sculpted heads (`src/viewer/rigged/`), behind `?fig=glb` until every clothing cue is drawn on them. */
const GLB_RIG = MANNEQUIN && switches.includes("glb") && !LEGACY_MII && !PROCEDURAL_RIG;
const RIGGED = MANNEQUIN && PROCEDURAL_RIG && !LEGACY_MII;
/** The most a `turn` card turns off its fixed plane toward the viewer. */
const TURN = 30 * DEG;

if (!CODE && !MANNEQUIN) void loadCast();
if (GLB_RIG) void preloadGlbs();

/** Sleeve and hand stand-ins in the scene data, which a figure with a body of its own replaces. */
export const replacedByFigure = (prop: Prop): boolean => MANNEQUIN && standsInForBody(prop);

/** Where each side stands in the figure's frame (front towards +z), and the direction it is seen from. */
const PLACE: Record<View, { rot: number; x: number; z: number }> = {
  front: { rot: 0, x: 0, z: CARD / 2 },
  back: { rot: Math.PI, x: 0, z: -CARD / 2 },
  // Seen from +x the figure faces the viewer's left: the left-facing profile.
  left: { rot: Math.PI / 2, x: CARD / 2, z: 0 },
  right: { rot: -Math.PI / 2, x: -CARD / 2, z: 0 },
};

function codeSides(face: Face, figure: Figure): Record<View, Side> {
  const c = figureCards(face, figure);
  return {
    front: { canvas: c.front, w: c.across, h: c.h, ax: 0.5 },
    back: { canvas: c.back, w: c.across, h: c.h, ax: 0.5 },
    right: { canvas: c.right, w: c.along, h: c.h, ax: 0.5 },
    left: { canvas: c.left, w: c.along, h: c.h, ax: 0.5 },
  };
}

/**
 * A figure: four standing cards round its fixed facing (front on the side it
 * faces, back behind, a profile either side), drawn per ARRANGEMENT so a
 * figure reads as one cutout and which way it faces always reads. The drawn
 * cast where a sheet shows the figure as dressed, else the procedural
 * cutout (also while the drawing loads; the cards are swapped when it
 * arrives). This is the one place figure cards are made.
 */
export function buildFigure(figure: Figure, face: Face, mat: CardMaterial = plainCard): THREE.Group {
  if (GLB_RIG) return buildGlbFigure(figure, face, mat);
  if (RIGGED) return buildRiggedFigure(figure, face, mat);
  if (MANNEQUIN) return buildMannequin(figure, face, mat);
  const group = new THREE.Group();
  group.position.set(...figure.position);
  // Facing is clockwise from north (-z); rotation.y turns +z anticlockwise seen from above.
  group.rotation.y = (180 - figure.facing) * DEG;
  const drawn = CODE ? null : drawnSides(face, figure);
  const sides = drawn ?? codeSides(face, figure);
  fill(group, figure, sides, mat);
  group.userData.footprint = { across: sides.front.w, along: sides.left.w, feet: figure.position[1] };
  if (!drawn && !CODE && pending(face, figure)) {
    void loadCast().then(() => {
      const late = drawnSides(face, figure);
      if (!late) return;
      const layers = group.children[0]?.layers.mask ?? 1;
      for (const old of [...group.children]) {
        group.remove(old);
        const m = old as THREE.Mesh;
        m.geometry.dispose();
        const mt = m.material as THREE.MeshBasicMaterial;
        mt.map?.dispose();
        mt.dispose();
      }
      fill(group, figure, late, mat);
      for (const c of group.children) c.layers.mask = layers;
    });
  }
  return group;
}

function fill(group: THREE.Group, figure: Figure, sides: Record<View, Side>, mat: CardMaterial): void {
  for (const view of VIEWS) {
    const s = sides[view];
    const p = PLACE[view];
    const geo = new THREE.PlaneGeometry(s.w, s.h);
    // Feet on the figure's axis, on the ground.
    geo.translate((0.5 - s.ax) * s.w, s.h / 2, 0);
    geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, mat(s.canvas));
    mesh.position.set(p.x, 0, p.z);
    mesh.rotation.y = p.rot;
    mesh.frustumCulled = false;
    mesh.userData.figure = figure;
    const card: Card = { group, view, angle: p.rot, canvas: s.canvas, shown: ARRANGEMENT === "cross" || view === "front", world: null, alpha: null };
    mesh.userData.card = card;
    mesh.onBeforeRender = (_r, _s, camera) => place(mesh, card, camera);
    mesh.raycast = (raycaster, hits) => hit(mesh, card, raycaster, hits);
    group.add(mesh);
  }
}

interface Card {
  group: THREE.Group;
  view: View;
  /** The direction, in the figure's frame, this side is seen from: 0 front, PI/2 the +x side. */
  angle: number;
  canvas: HTMLCanvasElement;
  /** Drawn this frame (and so tappable). */
  shown: boolean;
  /** Where it was drawn, if turned. */
  world: THREE.Matrix4 | null;
  /** Its alpha, for taps, made on the first tap. */
  alpha: { data: Uint8ClampedArray; w: number; h: number } | null;
}

const eye = new THREE.Vector3();
const turn = new THREE.Matrix4();
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Per frame, just before the card is drawn (three.js computes the card's
 * model-view matrix after this hook): show or hide it, and turn it, by where
 * the camera is in the figure's frame.
 */
function place(mesh: THREE.Mesh, card: Card, camera: THREE.Camera): void {
  if (ARRANGEMENT === "cross") {
    card.shown = true;
    card.world = null;
    return;
  }
  eye.setFromMatrixPosition(camera.matrixWorld);
  card.group.worldToLocal(eye);
  const a = Math.atan2(eye.x, eye.z);
  const off = wrap(a - card.angle);
  if (ARRANGEMENT === "pick") {
    // The pair of back-to-back cards (front and back, or the two profiles) more square to the viewer.
    const across = Math.abs(eye.z) >= Math.abs(eye.x);
    card.shown = across === (card.view === "front" || card.view === "back");
  } else {
    // The side whose fixed plane is nearest square to the viewer.
    const nearest = Math.round(a / (Math.PI / 2)) * (Math.PI / 2);
    card.shown = Math.abs(wrap(nearest - card.angle)) < 0.01;
  }
  if (!card.shown) {
    // Not drawn: collapsed to nothing at the figure's feet.
    mesh.matrixWorld.copy(card.group.matrixWorld).multiply(turn.makeScale(1e-5, 1e-5, 1e-5));
    card.world = null;
    return;
  }
  if (ARRANGEMENT === "pick") {
    card.world = null;
    return;
  }
  const d = Math.max(-TURN, Math.min(TURN, off));
  mesh.matrixWorld.copy(card.group.matrixWorld).multiply(turn.makeRotationY(d)).multiply(mesh.matrix);
  card.world = (card.world ?? new THREE.Matrix4()).copy(mesh.matrixWorld);
}

const inv = new THREE.Matrix4();
const ray = new THREE.Ray();

/**
 * Taps: the card as last drawn (turned, or not at all), and only where the
 * drawing is: a tap on a transparent part goes through to what is behind.
 */
function hit(mesh: THREE.Mesh, card: Card, raycaster: THREE.Raycaster, hits: THREE.Intersection[]): void {
  if (!card.shown) return;
  const world = card.world ?? mesh.matrixWorld;
  inv.copy(world).invert();
  ray.copy(raycaster.ray).applyMatrix4(inv);
  if (ray.direction.z >= 0) return; // the back of a one-sided card
  const t = -ray.origin.z / ray.direction.z;
  if (t < 0) return;
  const p = ray.at(t, new THREE.Vector3());
  const bb = mesh.geometry.boundingBox!;
  const u = (p.x - bb.min.x) / (bb.max.x - bb.min.x);
  const v = (p.y - bb.min.y) / (bb.max.y - bb.min.y);
  if (u < 0 || u > 1 || v < 0 || v > 1) return;
  if (!card.alpha) {
    const c = card.canvas;
    const g = c.getContext("2d", { willReadFrequently: true });
    card.alpha = g ? { data: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height } : { data: new Uint8ClampedArray([255, 255, 255, 255]), w: 1, h: 1 };
  }
  const { data, w, h } = card.alpha;
  const x = Math.min(w - 1, Math.floor(u * w));
  const y = Math.min(h - 1, Math.floor((1 - v) * h));
  if (data[(y * w + x) * 4 + 3] < 128) return;
  const point = p.applyMatrix4(world);
  const distance = raycaster.ray.origin.distanceTo(point);
  if (distance < raycaster.near || distance > raycaster.far) return;
  hits.push({
    distance,
    point,
    object: mesh,
    uv: new THREE.Vector2(u, v),
    face: { a: 0, b: 1, c: 2, normal: new THREE.Vector3(0, 0, 1), materialIndex: 0 },
  });
}
