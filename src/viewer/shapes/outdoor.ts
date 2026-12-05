import * as THREE from "three";
import type { Vec3 } from "../../game/types";
import { block, extra, extrude, lathe, part, place, rescale, rod, seg, torus, tube, type Part, type Shape, type ShapeInput } from "./model";

const otBox = (size: Vec3, at: Vec3 = [0, 0, 0], turn: Vec3 = [0, 0, 0]) => place(block(size), { at, turn });
const otDark = (s: ShapeInput) => `#${new THREE.Color(s.color).multiplyScalar(0.38).getHexString()}`;
const otRod = (s: ShapeInput, a: Vec3, b: Vec3, r: number, r1 = r) => rod(a, b, r, r1, seg(s, 12));
/** Normalize the designed silhouette once, then map it into the requested box. */
function otFinish(s: ShapeInput, parts: Part[]): Part[] {
  const bounds = new THREE.Box3();
  for (const p of parts) { p.geometry.computeBoundingBox(); bounds.union(p.geometry.boundingBox!); }
  const centre = bounds.getCenter(new THREE.Vector3());
  const span = bounds.getSize(new THREE.Vector3());
  for (const p of parts) p.geometry.translate(-centre.x, -centre.y, -centre.z).scale(s.size[0] / span.x, s.size[1] / span.y, s.size[2] / span.z);
  return parts;
}
function otCrate(width: number, height: number, depth: number): THREE.BufferGeometry[] {
  return [otBox([width, 0.055, depth], [0, -0.5 + 0.0275, 0]),
    ...[-1, 1].map(k => otBox([0.055, height, depth], [k * (width / 2 - 0.0275), -0.5 + height / 2, 0])),
    ...[-1, 1].map(k => otBox([width, height, 0.055], [0, -0.5 + height / 2, k * (depth / 2 - 0.0275)]))];
}
function otBottle(s: ShapeInput, x: number, z: number, h: number, r: number): THREE.BufferGeometry {
  return lathe([[0, 0], [r, 0], [r, h * 0.63], [r * 0.42, h * 0.77], [r * 0.42, h], [0, h]], seg(s, 12)).translate(x, -0.45, z);
}

export const wheelieBin: Shape = s => {
  const shell = otCrate(0.82, 0.84, 0.75);
  const lid = otBox([0.92, 0.065, 0.85], [0, 0.39, 0], [-9, 0, 0]);
  const handle = [otBox([0.48, 0.045, 0.05], [0, 0.35, -0.46]), ...[-1, 1].map(k => otBox([0.045, 0.10, 0.12], [k * 0.22, 0.32, -0.42]))];
  const wheels = [-1, 1].map(k => otRod(s, [k * 0.39, -0.42, -0.28], [k * 0.49, -0.42, -0.28], 0.10));
  return otFinish(s, [part(s.color, ...shell, ...handle), part(extra(s, 0, otDark(s)), lid), part(extra(s, 1, "#2a2a2a"), ...wheels)]);
};

export const recyclingCrate: Shape = s => {
  const crate = otCrate(0.95, 0.51, 0.88);
  const card = [-1, 0, 1].map((k) => otBox([0.42 + k * 0.07, 0.72 + k * 0.08, 0.045], [k * 0.14, -0.03 + k * 0.03, -0.17 + k * 0.08], [0, 0, k * 9]));
  const bottles = [-1, 0, 1].map(k => otBottle(s, k * 0.22, 0.21, 0.65 - k * 0.08, 0.075));
  return otFinish(s, [part(s.color, ...crate), part(extra(s, 0, "#b89a6a"), ...card), part(extra(s, 1, "#5f6b5a"), ...bottles)]);
};

export const wateringCan: Shape = s => {
  const body = lathe([[0, -0.5], [0.23, -0.5], [0.27, 0.08], [0.24, 0.15], [0.15, 0.15], [0.15, 0.08], [0.14, -0.43], [0, -0.43]], seg(s, 12));
  body.scale(1, 1, 1.35);
  const handle = torus(0.24, 0.025, seg(s, 12), seg(s, 3), 180).scale(0.95, 1, 1).translate(0, 0.12, 0);
  const spout = otRod(s, [-0.17, -0.29, 0], [-0.49, 0.12, 0], 0.075, 0.037);
  const rose = otRod(s, [-0.49, 0.12, 0], [-0.53, 0.18, 0], 0.10, 0.10);
  return otFinish(s, [part(s.color, body, handle, spout, rose)]);
};

export const gardenChair: Shape = s => {
  const wood: THREE.BufferGeometry[] = [];
  const splitBack = s.rand() > 0.5;
  for (const x of [-0.39, 0.39]) {
    wood.push(otBox([0.075, 1, 0.065], [x, -0.01, -0.22], [-13, 0, 0]));
    wood.push(otBox([0.07, 0.65, 0.065], [x, -0.22, 0.10], [-43, 0, 0]));
  }
  const slats = seg(s, 5, 3);
  for (let i = 0; i < slats; i++) wood.push(otBox([0.9, 0.055, 0.60 / slats * 0.8], [0, -0.04, -0.26 + i * 0.60 / slats]));
  if (splitBack) {
    for (let i = 0; i < slats; i++) wood.push(otBox([0.70 / slats * 0.7, 0.37, 0.055], [-0.35 + (i + 0.5) * 0.70 / slats, 0.30, -0.29], [-13, 0, 0]));
    for (const y of [0.12, 0.46]) wood.push(otBox([0.88, 0.04, 0.055], [0, y, -0.22 - 0.225 * (y + 0.01)], [-13, 0, 0]));
  } else for (const y of [0.22, 0.39]) wood.push(otBox([0.9, 0.13, 0.055], [0, y, -0.22 - 0.225 * (y + 0.01)], [-13, 0, 0]));
  return otFinish(s, [part(s.color, ...wood)]);
};

export const barbecue: Shape = s => {
  const barrel = otRod(s, [-0.38, 0.20, 0], [0.16, 0.20, 0], 0.28);
  const seam = torus(0.281, 0.014, seg(s, 12), seg(s, 3)).rotateY(Math.PI / 2).translate(-0.12, 0.20, 0);
  const handle = [otBox([0.22, 0.035, 0.04], [-0.12, 0.49, 0.11]), ...[-0.21, -0.03].map(x => otBox([0.03, 0.08, 0.035], [x, 0.45, 0.11]))];
  const wood = [otBox([0.37, 0.045, 0.52], [0.335, 0.11, 0]), ...[-0.29, 0.10].flatMap(x => [-1, 1].map(k => otBox([0.05, 0.56, 0.05], [x, -0.23, k * 0.21], [k * 10, 0, 0])))];
  return otFinish(s, [part(s.color, barrel, seam, ...handle), part(extra(s, 0, "#6b5a3a"), ...wood)]);
};

export const compostBin: Shape = s => {
  const wood: THREE.BufferGeometry[] = [];
  for (const x of [-0.43, 0.43]) for (const z of [-0.43, 0.43]) wood.push(otBox([0.07, 0.86, 0.07], [x, -0.07, z]));
  const n = seg(s, 6, 3);
  for (let i = 0; i < n; i++) {
    const y = -0.45 + (i + 0.5) * 0.78 / n;
    for (const k of [-1, 1]) wood.push(otBox([0.94, 0.78 / n * 0.76, 0.055], [0, y, k * 0.46]), otBox([0.055, 0.78 / n * 0.76, 0.9], [k * 0.46, y, 0]));
  }
  wood.push(otBox([1, 0.05, 0.98], [0, 0.41, 0], [-11, 0, 0]));
  return otFinish(s, [part(s.color, ...wood)]);
};

export const bucket: Shape = s => {
  const body = lathe([[0, -0.5], [0.25, -0.5], [0.35, 0.08], [0.39, 0.08], [0.39, 0.15], [0.32, 0.15], [0.32, 0.06], [0.21, -0.43], [0, -0.43]], seg(s, 12));
  const handle = torus(0.35, 0.012, seg(s, 12), seg(s, 3), 180).translate(0, 0.10, 0);
  return otFinish(s, [part(s.color, body), part(extra(s, 0, "#b8b8b0"), handle)]);
};

export const bikePump: Shape = s => {
  const body = [otBox([0.82, 0.055, 0.8], [0, -0.4725, 0]), otRod(s, [0, -0.45, 0], [0, 0.21, 0], 0.095), otRod(s, [0, 0.21, 0], [0, 0.43, 0], 0.035), otBox([0.80, 0.065, 0.16], [0, 0.46, 0])];
  const hose = tube([[0.04, -0.39, 0.10], [0.40, -0.39, 0.10], [0.38, 0.23, 0.10], [0.10, 0.17, 0.10]], 0.024, seg(s, 4), seg(s, 12));
  return otFinish(s, [part(s.color, ...body), part(extra(s, 0, "#2a2a2a"), hose)]);
};

export const dehumidifier: Shape = s => {
  const shell = [otBox([0.83, 0.85, 0.75], [0, -0.025, 0]), ...[-1, 1].map(k => otRod(s, [k * 0.34, -0.43, -0.21], [k * 0.47, -0.43, -0.21], 0.07)), otBox([0.5, 0.045, 0.055], [0, 0.48, -0.10]), ...[-1, 1].map(k => otBox([0.045, 0.13, 0.055], [k * 0.23, 0.42, -0.10]))];
  const vents = Array.from({ length: seg(s, 6, 3) }, (_, i) => otBox([0.68, 0.018, 0.025], [0, 0.06 + i * 0.29 / (seg(s, 6, 3) - 1), 0.39]));
  return otFinish(s, [part(s.color, ...shell), part(extra(s, 0, "#cfe0e4"), otBox([0.67, 0.24, 0.04], [0, -0.27, 0.395])), part(extra(s, 1, "#8a8478"), ...vents)]);
};

export const floorFan: Shape = s => {
  const cage: THREE.BufferGeometry[] = [];
  for (const z of [-0.09, 0.09]) cage.push(torus(0.36, 0.016, seg(s, 16), seg(s, 3)).translate(0, 0.12, z));
  const spokes = seg(s, 6, 3);
  for (let i = 0; i < spokes; i++) {
    const a = i * Math.PI * 2 / spokes;
    cage.push(rod([0, 0.12, 0.13], [Math.cos(a) * 0.35, 0.12 + Math.sin(a) * 0.35, 0.10], 0.007, 0.007, seg(s, 4), true));
  }
  cage.push(otBox([0.72, 0.04, 0.60], [0, -0.48, 0]), ...[-1, 1].map(k => otBox([0.04, 0.37, 0.06], [k * 0.25, -0.29, 0])), otRod(s, [0, 0.12, -0.12], [0, 0.12, 0.14], 0.075));
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const blade = extrude([[-0.055, 0], [0.055, 0], [0.095, 0.22], [0.075, 0.29], [-0.045, 0.29], [-0.095, 0.23]], 0.035, 0, seg(s, 12));
    blades.push(blade.rotateZ(i * Math.PI * 2 / 3).translate(0, 0.12, 0));
  }
  const tilt = new THREE.Matrix4().makeRotationX(-0.12);
  for (const g of [...cage.slice(0, 2 + spokes), ...blades]) g.applyMatrix4(tilt);
  return otFinish(s, [part(s.color, ...cage), part(extra(s, 0, "#8a8478"), ...blades)]);
};

export const emptyPots: Shape = s => {
  const pots = [-1, 0, 1].map((k, i) => {
    const r = [0.14, 0.18, 0.145][i], h = [0.39, 0.52, 0.34][i];
    const g = lathe([[0, 0], [r * 0.67, 0], [r, h * 0.80], [r * 1.10, h * 0.80], [r * 1.10, h], [r * 0.82, h], [r * 0.82, h * 0.75], [r * 0.55, h * 0.12], [0, h * 0.12]], seg(s, 12));
    if (i === 2) g.rotateX(Math.PI / 2).translate(k * 0.30, -0.34, 0.10);
    else g.translate(k * 0.31, -0.5, -0.05);
    return g;
  });
  return otFinish(s, [part(s.color, ...pots)]);
};

/**
 * A yard broom stood on its head in a corner, leaning back against the wall (-z): a long round handle (`color`) into a
 * pale wooden stock (colors[0]) and a deep block of dark bristles flaring out below it (colors[1]), the broom's whole
 * width facing the room. Drawn for a box 0.35 x 1.3 x 0.25 m.
 */
export const broom: Shape = s => {
  const N: Vec3 = [0.35, 1.3, 0.25];
  const [X, Y, Z] = N;
  const b = -Y / 2;
  const zh = Z / 2 - 0.05; // the head's line, forward of the wall
  // Bristles: wider at the floor than at the stock, seen square on from the front.
  const bristleH = 0.1;
  const bristles = extrude([[-X / 2 + 0.005, 0], [X / 2 - 0.005, 0], [X / 2 - 0.04, bristleH], [-X / 2 + 0.04, bristleH]], 0.07, 0, 1)
    .translate(0, b, zh);
  const stock = block([X - 0.07, 0.045, 0.06]).translate(0.0, b + bristleH + 0.0225, zh);
  // The handle leaves the stock's middle and leans back to rest on the wall.
  const handle = otRod(s, [0, b + bristleH + 0.03, zh], [0, Y / 2 - 0.02, -Z / 2 + 0.022], 0.014);
  const cap = otRod(s, [0, Y / 2 - 0.05, -Z / 2 + 0.03], [0, Y / 2, -Z / 2 + 0.02], 0.016);
  return rescale([part(s.color, handle, cap), part(extra(s, 0, "#c9a978"), stock), part(extra(s, 1, "#35302b"), bristles)], N, s.size);
};

export const OUTDOOR: Record<string, Shape> = {
  "wheelie-bin": wheelieBin,
  "recycling-crate": recyclingCrate,
  "watering-can": wateringCan,
  "garden-chair": gardenChair,
  "barbecue": barbecue,
  "compost-bin": compostBin,
  "bucket": bucket,
  "bike-pump": bikePump,
  "dehumidifier": dehumidifier,
  "floor-fan": floorFan,
  "empty-pots": emptyPots,
  "broom": broom,
};
