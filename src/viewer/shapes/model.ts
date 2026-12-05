import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Vec3 } from "../../game/types";

// Shapes: what a prop is drawn as in place of its box (Prop.shape), in the card
// look. A shape is a function from the box's size (and colours) to a few
// coloured pieces of geometry in the box's own frame: centred on the origin,
// spanning ±size/2, x and z before the prop's turn, y up. The viewer places
// them, paints each piece with the card look's flat material for its colour,
// merges them with the other fixtures, and inks them like everything else.
// The box itself is never drawn but still takes every tap, so touching,
// walking and sight are exactly what they were.
//
// Rules for a shape:
// - Stay inside the box (a few millimetres over is fine; a strap or a handle
//   that has to reach further belongs to a strand or a neighbouring prop).
// - Keep it modest: a mug 100-200 triangles, a chair or a ladder a few hundred.
//   Size segment counts with `seg(s, n)`, which halves them on `?q=low`.
// - Pieces need positions and normals (every helper here makes both). Smooth
//   normals on curved surfaces; the ink is drawn where depth folds, so a
//   curve needs about 12+ sides round to read as smooth, and fewer reads as
//   drawn facets.
// - Colours: `color` (the prop's), then `colors` (Prop.shapeColors) with a
//   default for each one the shape names. Each colour is one flat material;
//   where two colours meet the ink draws a line.
// - Lettered props (text, mark, cells, wedding) keep their lettering painted
//   on the box's faces: only shapes whose faces there are flat suit them.

/** What a shape is made from. */
export interface ShapeInput {
  /** The box, metres along its own x, y and z. The shape spans ±size/2 about the origin. */
  size: Vec3;
  /** The prop's colour. */
  color: string;
  /** Prop.shapeColors, or empty: the shape picks a default for each one it uses. */
  colors: string[];
  /** Seeded from the prop's id: the same prop gets the same wobble every time. */
  rand: () => number;
  /** Segment multiplier: 1, or 0.5 at low quality. Use `seg(s, n)`. */
  detail: number;
}

/** One coloured piece of a shape, in the box's frame. */
export interface Part {
  geometry: THREE.BufferGeometry;
  color: string;
  /**
   * Light of its own (a flame, an ember): painted its colour whatever the scene's light or the night, still inked.
   * Keep such colours flat and few (two or three tones a fire).
   */
  glow?: true;
  /**
   * Never inked: a mark too small for an outline (a floury paw print, a drip), which a line round it would turn
   * into a grey ring. Painted and lit like any other part.
   */
  bare?: true;
  /**
   * Translucent overlay (smoke, steam): drawn on layer 1 after the ink pass with opacity `alpha` and no depth write,
   * so it takes no outline and reads as vapour rather than solid geometry.
   */
  alpha?: number;
}

export type Shape = (s: ShapeInput) => Part[];

export type V3 = THREE.Vector3;
export const v3 = (x: number, y: number, z: number): V3 => new THREE.Vector3(x, y, z);
const vec = (p: V3 | Vec3): V3 => (p instanceof THREE.Vector3 ? p.clone() : new THREE.Vector3(...p));
const DEG = Math.PI / 180;

/**
 * Whether the shape being made is for the low quality level. Set by the Shaper round each shape it makes, so
 * helpers that are not handed the ShapeInput (roundBox) can save triangles too.
 */
let lowDetail = false;
export function withDetail<T>(detail: number, make: () => T): T {
  const was = lowDetail;
  lowDetail = detail < 1;
  try {
    return make();
  } finally {
    lowDetail = was;
  }
}

/** `n` segments at full detail, fewer at low quality, never under `min`. */
export const seg = (s: ShapeInput, n: number, min = 3): number => Math.max(min, Math.round(n * s.detail));

/** The i-th extra colour, or a default. */
export const extra = (s: ShapeInput, i: number, fallback: string): string => s.colors[i] ?? fallback;

/** A part: one colour, any number of pieces merged. */
export const part = (color: string, ...gs: THREE.BufferGeometry[]): Part => ({ geometry: merge(...gs), color });

/** A part with light of its own (a flame): see Part.glow. */
export const glowPart = (color: string, ...gs: THREE.BufferGeometry[]): Part => ({ geometry: merge(...gs), color, glow: true });

/** A part never inked: see Part.bare. */
export const barePart = (color: string, ...gs: THREE.BufferGeometry[]): Part => ({ geometry: merge(...gs), color, bare: true });

/** A translucent un-inked veil drawn after the ink pass (smoke, steam): see Part.alpha. */
export const veilPart = (color: string, alpha: number, ...gs: THREE.BufferGeometry[]): Part => ({ geometry: merge(...gs), color, bare: true, alpha });

/** Index of the longest (or, with `least`, shortest) of three sizes: 0 x, 1 y, 2 z. */
export function axisOf(size: Vec3, least = false): 0 | 1 | 2 {
  const [x, y, z] = size;
  if (least) return x <= y && x <= z ? 0 : y <= z ? 1 : 2;
  return x >= y && x >= z ? 0 : y >= z ? 1 : 2;
}

// ---------------------------------------------------------------- placing and merging

/**
 * Move a geometry in place and return it: scaled (per axis), then turned (degrees about x, y, z in that order, as
 * three.js Euler XYZ), then moved to `at`.
 */
export function place(g: THREE.BufferGeometry, o: { at?: V3 | Vec3; turn?: Vec3; scale?: number | Vec3 } = {}): THREE.BufferGeometry {
  const m = new THREE.Matrix4();
  const s = o.scale === undefined ? v3(1, 1, 1) : typeof o.scale === "number" ? v3(o.scale, o.scale, o.scale) : vec(o.scale);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...((o.turn ?? [0, 0, 0]).map((d) => d * DEG) as Vec3)));
  m.compose(o.at ? vec(o.at) : v3(0, 0, 0), q, s);
  g.applyMatrix4(m);
  return g;
}

/** Turn a geometry made along +y so that +y points along `dir`, in place. */
export function alongDir(g: THREE.BufferGeometry, dir: V3): THREE.BufferGeometry {
  const q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir.clone().normalize());
  g.applyQuaternion(q);
  return g;
}

/** Turn a geometry made along +y to lie along axis 0 (x), 1 (y) or 2 (z), in place. */
export function alongAxis(g: THREE.BufferGeometry, axis: 0 | 1 | 2): THREE.BufferGeometry {
  if (axis === 0) g.rotateZ(-Math.PI / 2);
  if (axis === 2) g.rotateX(Math.PI / 2);
  return g;
}

/** Several geometries as one (positions and normals only). The inputs are used up. */
export function merge(...gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = gs.some((g) => !g.index);
  const clean = gs.map((g) => {
    let h = flat && g.index ? g.toNonIndexed() : g;
    if (!h.getAttribute("normal")) h.computeVertexNormals();
    for (const name of Object.keys(h.attributes)) if (name !== "position" && name !== "normal") h.deleteAttribute(name);
    h.clearGroups();
    if (h !== g) g.dispose();
    h.morphAttributes = {};
    return h;
  });
  if (clean.length === 1) return clean[0];
  const out = mergeGeometries(clean, false);
  for (const g of clean) g.dispose();
  if (!out) throw new Error("shapes: could not merge geometries");
  return out;
}

/**
 * Parts drawn in metres for a box of size `from` stretched to fit a box of size `to` (per axis, about the origin),
 * in place. For shapes drawn at their natural size: any box then gets the same drawing, squashed or stretched.
 */
export function rescale(parts: Part[], from: Vec3, to: Vec3): Part[] {
  for (const p of parts) p.geometry.scale(to[0] / from[0], to[1] / from[1], to[2] / from[2]);
  return parts;
}

/** Triangles in some parts. */
export function triangles(parts: Part[]): number {
  return parts.reduce((n, p) => n + (p.geometry.index ? p.geometry.index.count : p.geometry.getAttribute("position").count) / 3, 0);
}

// ---------------------------------------------------------------- solids

/** A box `size` with its edges rounded to radius `r` (`segs` steps round each edge), centred. */
export function roundBox(size: Vec3, r: number, segs = 2): THREE.BufferGeometry {
  const [w, h, d] = size;
  // At low quality an edge rounded by under a centimetre and a bit is not worth 32 triangles: a plain box.
  if (lowDetail && segs <= 1 && r < 0.012) return block(size);
  const rr = Math.max(1e-4, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
  return softBox([w / 2, h / 2, d / 2], rr, Math.max(1, segs));
}

/**
 * A rounded box as rings round it, without the flat faces subdivided (three's RoundedBoxGeometry grids every face:
 * 108 triangles at one step round an edge, 300 at two; this is 44 and 108). Normals are exact (the direction from
 * the box shrunk by r), so the faces stay flat and the roundings smooth.
 */
function softBox(half: Vec3, r: number, n: number): THREE.BufferGeometry {
  const [a, b, c] = [half[0] - r, half[1] - r, half[2] - r];
  // Round the corner arcs of each ring: the corners of the inner rectangle, each swept through a quarter.
  const corners: [number, number, number][] = [[a, c, 0], [-a, c, 90], [-a, -c, 180], [a, -c, 270]];
  const around: [number, number, number, number][] = []; // inner x, inner z, cos, sin
  for (const [cx, cz, start] of corners) {
    for (let i = 0; i <= n; i++) {
      const t = ((start + (90 * i) / n) * Math.PI) / 180;
      around.push([cx, cz, Math.cos(t), Math.sin(t)]);
    }
  }
  // Rings up the box: the bottom rounding (from straight down to level), then the top (level to straight up).
  const ups: [number, number][] = []; // inner y, angle from level (-90..90)
  for (let i = 0; i <= n; i++) ups.push([-b, -90 + (90 * i) / n]);
  for (let i = 0; i <= n; i++) ups.push([b, (90 * i) / n]);
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const k = around.length;
  for (const [y0, deg] of ups) {
    const e = (deg * Math.PI) / 180;
    const [ce, se] = [Math.cos(e), Math.sin(e)];
    for (const [x0, z0, ca, sa] of around) {
      const nx = ca * ce;
      const ny = se;
      const nz = sa * ce;
      pos.push(x0 + nx * r, y0 + ny * r, z0 + nz * r);
      nor.push(nx, ny, nz);
    }
  }
  const tri = (p: number, q: number, s: number): void => {
    // Wound to face along the normals, whatever order the rings came in.
    const P = v3(pos[3 * p], pos[3 * p + 1], pos[3 * p + 2]);
    const Q = v3(pos[3 * q], pos[3 * q + 1], pos[3 * q + 2]).sub(P);
    const S = v3(pos[3 * s], pos[3 * s + 1], pos[3 * s + 2]).sub(P);
    const N = v3(nor[3 * p] + nor[3 * q] + nor[3 * s], nor[3 * p + 1] + nor[3 * q + 1] + nor[3 * s + 1], nor[3 * p + 2] + nor[3 * q + 2] + nor[3 * s + 2]);
    const cr = Q.cross(S);
    if (cr.lengthSq() < 1e-14) return; // a corner pinched to a point
    if (cr.dot(N) >= 0) idx.push(p, q, s);
    else idx.push(p, s, q);
  };
  for (let j = 0; j + 1 < ups.length; j++) {
    for (let i = 0; i < k; i++) {
      const p = j * k + i;
      const q = j * k + ((i + 1) % k);
      const s = (j + 1) * k + ((i + 1) % k);
      const t = (j + 1) * k + i;
      tri(p, q, s);
      tri(p, s, t);
    }
  }
  // Flat caps, their own vertices facing straight down and up.
  for (const [y, ny] of [[-half[1], -1], [half[1], 1]] as const) {
    const base = pos.length / 3;
    for (const [x0, z0] of [[a, c], [-a, c], [-a, -c], [a, -c]]) {
      pos.push(x0, y, z0);
      nor.push(0, ny, 0);
    }
    tri(base, base + 1, base + 2);
    tri(base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** A plain box, centred (hard edges). */
export const block = (size: Vec3): THREE.BufferGeometry => new THREE.BoxGeometry(...size);

/** A cylinder (or a truncated cone) from `a` to `b`, radius r0 at a and r1 at b. Ends capped unless `open`. */
export function rod(a: V3 | Vec3, b: V3 | Vec3, r0: number, r1 = r0, sides = 12, open = false): THREE.BufferGeometry {
  const A = vec(a);
  const B = vec(b);
  const dir = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r1, r0, Math.max(1e-4, dir.length()), sides, 1, open);
  alongDir(g, dir);
  g.translate(...A.add(B).multiplyScalar(0.5).toArray());
  return g;
}

/**
 * A surface of revolution about y: `profile` is [radius, height] from bottom to top (a radius of 0 closes it there).
 * Seen from outside when the profile runs upward.
 */
export function lathe(profile: [r: number, y: number][], sides = 16): THREE.BufferGeometry {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y)), sides);
}

/** A sphere (or an ellipsoid, given three radii), centred. */
export function ball(r: number | Vec3, sides = 14): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, sides, Math.max(3, Math.round(sides * 0.6)));
  const [x, y, z] = typeof r === "number" ? [r, r, r] : r;
  g.scale(x, y, z);
  return g;
}

/** The top half of a sphere (or ellipsoid), its flat side on y = 0, closed underneath unless `open`. */
export function dome(r: number | Vec3, sides = 14, open = false): THREE.BufferGeometry {
  const [x, y, z] = typeof r === "number" ? [r, r, r] : r;
  const g = new THREE.SphereGeometry(1, sides, Math.max(2, Math.round(sides * 0.3)), 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(x, y, z);
  if (open) return g;
  const base = new THREE.CircleGeometry(1, sides).rotateX(Math.PI / 2);
  base.scale(x, 1, z);
  return merge(g, base);
}

/** A cone standing on y = 0, point up, radius r and height h. */
export function cone(r: number, h: number, sides = 14): THREE.BufferGeometry {
  return new THREE.ConeGeometry(r, h, sides, 1).translate(0, h / 2, 0);
}

/** A ring of tube (a hoop, a handle, a tyre) in the xy plane: radius R to the tube's centre, tube radius r, `arc` degrees. */
export function torus(R: number, r: number, sides = 16, tubeSides = 8, arc = 360): THREE.BufferGeometry {
  return new THREE.TorusGeometry(R, r, tubeSides, sides, arc * DEG);
}

/** A flat annulus in the xz plane facing up (a rim, a washer); a disc when r0 is 0. */
export function ring(r0: number, r1: number, sides = 16): THREE.BufferGeometry {
  const g = r0 > 0 ? new THREE.RingGeometry(r0, r1, sides) : new THREE.CircleGeometry(r1, sides);
  return g.rotateX(-Math.PI / 2);
}

/**
 * A thin panel w by h, `t` thick, bent across its width into an arc that bulges `bow` metres towards +z (0: flat).
 * A page, a bag's side, a curved shelf front. Centred.
 */
export function sheet(w: number, h: number, t: number, bow = 0, across = 8): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, t, bow ? across : 1, 1, 1);
  if (bow) {
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / (w / 2); // -1..1
      p.setZ(i, p.getZ(i) + bow * (1 - u * u));
    }
    g.computeVertexNormals();
  }
  return g;
}

/**
 * An outline in the xy plane pushed `depth` along z (centred on z = 0), with its edges bevelled by `bevel` (0: sharp).
 * The outline is [x, y] points, anticlockwise.
 */
export function extrude(outline: [number, number][], depth: number, bevel = 0, curveSegs = 6): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(1e-4, depth - 2 * bevel),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: curveSegs,
  });
  g.translate(0, 0, -(depth - 2 * bevel) / 2);
  return g;
}

/** A round tube along a smooth curve through `points` (a handle, a hose, a cord), ends capped. */
export function tube(points: (V3 | Vec3)[], r: number, sides = 8, along = 16): THREE.BufferGeometry {
  return merge(...sweep(points.map(vec), { round: r }, sides, along));
}

/** A flat strap along a smooth curve through `points`, `w` wide and `t` thick; its width lies along `side` where given. */
export function ribbon(points: (V3 | Vec3)[], w: number, t: number, along = 16, side?: V3): THREE.BufferGeometry {
  return merge(...sweep(points.map(vec), { flat: [w, t], side }, 4, along));
}

/**
 * A skin through closed rings of points (each ring the same count, in order round the same way), smooth across
 * the rings; `cap` closes the first and/or last ring flat. Rings that run anticlockwise seen from the end the
 * sequence heads towards face outward.
 */
export function loft(rings: V3[][], cap: { start?: boolean; end?: boolean } = {}): THREE.BufferGeometry {
  const k = rings[0].length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const r of rings) for (const p of r) pos.push(p.x, p.y, p.z);
  for (let j = 0; j + 1 < rings.length; j++) {
    for (let i = 0; i < k; i++) {
      const a = j * k + i;
      const b = j * k + ((i + 1) % k);
      const c = (j + 1) * k + ((i + 1) % k);
      const d = (j + 1) * k + i;
      idx.push(a, b, c, a, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const caps: THREE.BufferGeometry[] = [];
  if (cap.start) caps.push(fan(rings[0], true));
  if (cap.end) caps.push(fan(rings[rings.length - 1], false));
  return caps.length ? merge(g, ...caps) : g;
}

/** A flat cap over a closed ring of points (a fan from its centre), facing `toward`. */
export function capRing(r: V3[], toward: V3): THREE.BufferGeometry {
  const c = r.reduce((s, p) => s.add(p), v3(0, 0, 0)).multiplyScalar(1 / r.length);
  const n = r[0].clone().sub(c).cross(r[1].clone().sub(c));
  return fan(r, n.dot(toward) < 0);
}

/** A flat cap over a closed ring (a fan from its centre), facing back along the loft (`flip`) or forward. */
function fan(r: V3[], flip: boolean): THREE.BufferGeometry {
  const c = r.reduce((s, p) => s.add(p), v3(0, 0, 0)).multiplyScalar(1 / r.length);
  const pos: number[] = [c.x, c.y, c.z];
  for (const p of r) pos.push(p.x, p.y, p.z);
  const idx: number[] = [];
  for (let i = 0; i < r.length; i++) {
    const a = 1 + i;
    const b = 1 + ((i + 1) % r.length);
    if (flip) idx.push(0, b, a);
    else idx.push(0, a, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A rounded-rectangle ring (superellipse) in the xz plane at height y: half-widths a (x) and b (z), anticlockwise from above. */
export function roundRect(a: number, b: number, y: number, n = 16, square = 4): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < n; i++) {
    const t = (-i / n) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    out.push(v3(a * Math.sign(c) * Math.pow(Math.abs(c), 2 / square), y, b * Math.sign(s) * Math.pow(Math.abs(s), 2 / square)));
  }
  return out;
}

// ---------------------------------------------------------------- sweeps (strands, tubes, straps)

export interface Section {
  /** A round section of this radius... */
  round?: number;
  /** ...or a flat one, width by thickness. */
  flat?: [w: number, t: number];
  /** A flat section's width lies along this, made square to the run (default: level across the run). */
  side?: V3;
  /** A flat section's width stands in the vertical plane through the run instead (a ladder's rail). */
  upright?: boolean;
}

/**
 * A section swept along a Catmull-Rom curve through `points` (`along` steps in all), ends capped. `pieces` (curve
 * parameters from 0 to 1) cuts it into separate geometries, one per stretch, that share their boundary rings, so
 * stretches of different colours meet exactly; without it there is one.
 */
export function sweep(
  points: V3[], sec: Section, sides = 8, along = 16, pieces?: number[],
): THREE.BufferGeometry[] {
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
  const cuts = pieces ?? [0, 1];
  // Rings: `along` in all, spread over the pieces by length of parameter, at least one per piece.
  const rings: { t: number; piece: number; end: boolean }[] = [];
  for (let k = 0; k + 1 < cuts.length; k++) {
    const t0 = cuts[k];
    const t1 = cuts[k + 1];
    const n = Math.max(1, Math.round(along * (t1 - t0)));
    for (let i = 0; i <= n; i++) rings.push({ t: t0 + ((t1 - t0) * i) / n, piece: k, end: i === n });
  }
  // Frames: parallel transport from a start normal (round), or worked out per ring (flat).
  const up = v3(0, 1, 0);
  let prevT: V3 | null = null;
  let normal = v3(0, 0, 0);
  const frames = rings.map(({ t }) => {
    const T = curve.getTangent(Math.min(1, Math.max(0, t))).normalize();
    let W: V3;
    if (sec.flat && sec.side) {
      W = sec.side.clone().sub(T.clone().multiplyScalar(sec.side.dot(T)));
    } else if (sec.flat && sec.upright) {
      W = up.clone().sub(T.clone().multiplyScalar(up.dot(T)));
    } else if (sec.flat) {
      W = up.clone().cross(T);
    } else if (!prevT) {
      W = Math.abs(T.y) < 0.9 ? up.clone().cross(T) : v3(1, 0, 0).cross(T);
    } else {
      W = normal.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(prevT, T));
    }
    if (W.lengthSq() < 1e-8) W = normal.lengthSq() > 0 ? normal.clone() : v3(1, 0, 0).cross(T);
    W.normalize();
    // Keep a flat section from flipping over where its rule turns round.
    if (sec.flat && normal.lengthSq() > 0 && W.dot(normal) < 0) W.negate();
    normal = W;
    prevT = T;
    return { P: curve.getPoint(Math.min(1, Math.max(0, t))), T, W, N: T.clone().cross(W).normalize() };
  });

  // The section's outline: points and normals round it, as offsets along W and N.
  type Ring = { o: [number, number]; n: [number, number] }[];
  const outline: Ring[] = [];
  if (sec.flat) {
    const [w, t] = sec.flat;
    const [a, b] = [w / 2, t / 2];
    // Four sides, each with its own normal (hard edges): two points per side.
    const sidesFlat: [[number, number], [number, number], [number, number]][] = [
      [[a, -b], [a, b], [1, 0]], [[a, b], [-a, b], [0, 1]], [[-a, b], [-a, -b], [-1, 0]], [[-a, -b], [a, -b], [0, -1]],
    ];
    for (const [p, q, n] of sidesFlat) outline.push([{ o: p, n }, { o: q, n }]);
  } else {
    const r = sec.round ?? 0.01;
    const ringPts: Ring = [];
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      ringPts.push({ o: [Math.cos(a) * r, Math.sin(a) * r], n: [Math.cos(a), Math.sin(a)] });
    }
    outline.push(ringPts);
  }

  const parts: THREE.BufferGeometry[] = [];
  const at = (f: (typeof frames)[number], o: [number, number]): V3 => f.P.clone().addScaledVector(f.W, o[0]).addScaledVector(f.N, o[1]);
  const dirOf = (f: (typeof frames)[number], n: [number, number]): V3 => f.W.clone().multiplyScalar(n[0]).addScaledVector(f.N, n[1]).normalize();
  for (let k = 0; k + 1 < cuts.length; k++) {
    const pos: number[] = [];
    const nor: number[] = [];
    const idx: number[] = [];
    const mine = frames.filter((_, i) => rings[i].piece === k);
    for (const strip of outline) {
      const base = pos.length / 3;
      for (const f of mine) {
        for (const pt of strip) {
          const p = at(f, pt.o);
          const n = dirOf(f, pt.n);
          pos.push(p.x, p.y, p.z);
          nor.push(n.x, n.y, n.z);
        }
      }
      const m = strip.length;
      for (let j = 0; j + 1 < mine.length; j++) {
        for (let i = 0; i + 1 < m; i++) {
          const a = base + j * m + i;
          const b = base + j * m + i + 1;
          const c = base + (j + 1) * m + i + 1;
          const d = base + (j + 1) * m + i;
          idx.push(a, b, c, a, c, d);
        }
      }
    }
    // End caps on the first and last piece.
    const capAt = (f: (typeof frames)[number], back: boolean): void => {
      const base = pos.length / 3;
      const n = back ? f.T.clone().negate() : f.T.clone();
      const pts = outline.flatMap((s) => s.map((p) => p.o));
      for (const o of pts) {
        const p = at(f, o);
        pos.push(p.x, p.y, p.z);
        nor.push(n.x, n.y, n.z);
      }
      const c = f.P;
      pos.push(c.x, c.y, c.z);
      nor.push(n.x, n.y, n.z);
      const ci = base + pts.length;
      for (let i = 0; i + 1 < pts.length; i++) {
        if (back) idx.push(ci, base + i + 1, base + i);
        else idx.push(ci, base + i, base + i + 1);
      }
      if (sec.flat) {
        if (back) idx.push(ci, base, base + pts.length - 1);
        else idx.push(ci, base + pts.length - 1, base);
      }
    };
    if (k === 0) capAt(mine[0], true);
    if (k === cuts.length - 2) capAt(mine[mine.length - 1], false);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    parts.push(g);
  }
  return parts;
}
