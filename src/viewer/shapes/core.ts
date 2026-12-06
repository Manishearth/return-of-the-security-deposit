import type { Vec3 } from "../../game/types";
import * as THREE from "three";
import {
  alongAxis, axisOf, ball, barePart, block, dome, extra, lathe, part, ring, rod, roundBox, seg, torus, v3,
  type Shape, type ShapeInput,
} from "./model";

// Shapes that suit anything, straight from the data: a box with its edges
// softened, a board, and the round solids, each fitted to the prop's box.

/** The sizes across an axis: [the one after it, the one after that] (x: y z; y: z x; z: x y). */
const across = (size: Vec3, axis: 0 | 1 | 2): [number, number] => [size[(axis + 1) % 3], size[(axis + 2) % 3]];

/** A cylinder along `axis`, filling the box (elliptical where the box is not square across it). */
function cylinder(s: ShapeInput, axis: 0 | 1 | 2, sides = 16) {
  const len = s.size[axis];
  // Thin ones (a dowel, a peg, a pipe) need fewer sides to look round: 8 under 5 cm across, 12 under 15 cm.
  const across0 = Math.max(...across(s.size, axis));
  const n = across0 < 0.05 ? Math.min(sides, 8) : across0 < 0.15 ? Math.min(sides, 12) : sides;
  const g = rod(v3(0, -len / 2, 0), v3(0, len / 2, 0), 0.5, 0.5, seg(s, n, 6));
  // Scale the unit-diameter rod to the box's two sizes across, before turning it.
  const [a, b] = across(s.size, axis);
  // Across y (before turning) the rod's x and z map to: axis x -> (y, z); y -> (x, z); z -> (x, y).
  const sx = axis === 0 ? a : axis === 1 ? b : s.size[0];
  const sz = axis === 0 ? b : axis === 1 ? a : s.size[1];
  g.scale(sx, 1, sz);
  return alongAxis(g, axis);
}

const cyl = (axis?: 0 | 1 | 2): Shape => (s) => [part(s.color, cylinder(s, axis ?? axisOf(s.size)))];

export const CORE: Record<string, Shape> = {
  // Ink-free pale clean circle where a sticker sat on a drum head, with a faint adhesive rim (never reads as a dark hole).
  "sticker-ghost": (s) => {
    const [, y, z] = s.size;
    const R = Math.min(y, z) / 2;
    const n = seg(s, 18, 10);
    const clean = new THREE.CircleGeometry(R, n).rotateY(Math.PI / 2);
    const rim = new THREE.RingGeometry(R * 0.88, R * 1.04, n).rotateY(Math.PI / 2).translate(0.0004, 0, 0);
    return [barePart(s.color, clean), barePart("#d8ceba", rim)];
  },
  // Half-lifted sticker backing: lower third stuck flat on the drum head (-x), upper two-thirds curling smoothly out (+x)
  // at a gentle angle (~24 deg) behind the lifted flame decal.
  "peeled-sticker": (s) => {
    const [x, y, z] = s.size;
    const points: [number, number][] = [
      [-x / 2, -y / 2],
      [-x / 2, -y * 0.18],
      [-x * 0.16, y * 0.14],
      [x * 0.36, y * 0.48],
    ];
    const vertices: number[] = [];
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      const q = [[a[0], a[1], -z / 2], [a[0], a[1], z / 2], [b[0], b[1], z / 2], [b[0], b[1], -z / 2]];
      for (const j of [0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0]) vertices.push(...q[j]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    g.computeVertexNormals();
    return [part(s.color, g)];
  },
  "yarn-ball": s => {
    const r=Math.min(...s.size)/2;
    return [part(s.color,ball(r,6)),part("#b7b987",torus(r*.96,.0025,6,3).rotateY(.5),torus(r*.96,.0025,6,3).rotateY(-.5))];
  },
  /** Open spoked bicycle wheel with a 3D tubular tyre, silver inner rim, and slender radial spokes. */
  "bicycle-wheel": s => {
    const R = Math.min(s.size[0], s.size[2]) / 2;
    const n = seg(s, 20, 10);
    const tubeR = Math.max(0.016, Math.min(s.size[1] / 2, R * 0.085));
    const tyre = torus(R - tubeR, tubeR, n, seg(s, 6, 4)).rotateX(Math.PI / 2);
    const rim = torus(R - tubeR * 2.1, tubeR * 0.42, n, 4).rotateX(Math.PI / 2);
    const spokes = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 6;
      const dx = Math.cos(a) * (R - tubeR * 2.0);
      const dz = Math.sin(a) * (R - tubeR * 2.0);
      spokes.push(rod(v3(-dx, 0, -dz), v3(dx, 0, dz), 0.0045, 0.0045, 4, true));
    }
    return [part(s.color, tyre), part("#c8d0d6", rim, ...spokes)];
  },
  /** The box with its edges softened: the default upgrade for furniture. */
  round: (s) => {
    const r = Math.min(0.035, 0.2 * Math.min(...s.size));
    return [part(s.color, roundBox(s.size, r, seg(s, 2, 1)))];
  },

  /** A thin board with fully rounded edges: a shelf, a tread, a tray, a lid. */
  slab: (s) => {
    const thin = Math.min(...s.size);
    // At low quality a board is a box: there are a great many boards.
    if (s.detail < 1) return [part(s.color, block(s.size))];
    // One step round each edge: a board's edges are small, and there are a lot of boards.
    return [part(s.color, roundBox(s.size, Math.min(thin * 0.45, 0.02), 1))];
  },

  /** A cylinder along the box's longest side. */
  cylinder: cyl(),
  "cylinder-x": cyl(0),
  "cylinder-y": cyl(1),
  "cylinder-z": cyl(2),
  /** A cylinder along the box's shortest side: a plate, a coin, a lid, a stool top. */
  disc: (s) => [part(s.color, cylinder(s, axisOf(s.size, true), 20))],

  /** A ball (an ellipsoid) filling the box. */
  ball: (s) => [part(s.color, ball([s.size[0] / 2, s.size[1] / 2, s.size[2] / 2], seg(s, 14, 8)))],

  /** A ball a few centimetres across (a bead): fewer facets, as more would not show at that size. */
  bead: (s) => [part(s.color, ball([s.size[0] / 2, s.size[1] / 2, s.size[2] / 2], seg(s, 8, 6)))],

  /** Half a ball, its flat side on the box's floor. */
  dome: (s) => {
    const g = dome([s.size[0] / 2, s.size[1], s.size[2] / 2], seg(s, 16, 8));
    return [part(s.color, g.translate(0, -s.size[1] / 2, 0))];
  },

  /** A cone on the box's floor, point up. */
  cone: (s) => {
    const g = lathe([[0, 0], [0.5, 0], [0, 1]], seg(s, 16, 6));
    g.scale(s.size[0], s.size[1], s.size[2]).translate(0, -s.size[1] / 2, 0);
    return [part(s.color, g)];
  },

  /** A pipe along the box's longest side: open at both ends, with a wall. */
  tube: (s) => {
    const axis = axisOf(s.size);
    const len = s.size[axis];
    const w = 0.15;
    const sides = seg(s, 16, 6);
    const g = lathe([[1 - w, len / 2], [1 - w, -len / 2], [1, -len / 2], [1, len / 2], [1 - w, len / 2]], sides);
    // Lathe profile in units of radius across, scaled per axis (see cylinder).
    const [a, b] = across(s.size, axis);
    g.scale(axis === 0 ? a / 2 : axis === 1 ? b / 2 : s.size[0] / 2, 1, axis === 0 ? b / 2 : axis === 1 ? a / 2 : s.size[1] / 2);
    return [part(s.color, alongAxis(g, axis))];
  },

  /** A pill along the box's longest side: a cylinder with round ends (a bolster, a rolled mat, a torch). */
  capsule: (s) => {
    const axis = axisOf(s.size);
    const len = s.size[axis];
    const [a, b] = across(s.size, axis);
    const r = Math.min(a, b) / 2;
    const n = seg(s, 14, 6);
    const prof: [number, number][] = [];
    const cap = Math.min(r, len / 2);
    for (let i = 0; i <= 4; i++) {
      const t = (i / 4) * (Math.PI / 2);
      prof.push([Math.sin(t) * r, -len / 2 + cap * (1 - Math.cos(t))]);
    }
    for (let i = 4; i >= 0; i--) {
      const t = (i / 4) * (Math.PI / 2);
      prof.push([Math.sin(t) * r, len / 2 - cap * (1 - Math.cos(t))]);
    }
    const g = lathe(prof, n);
    g.scale(((axis === 0 ? a : axis === 1 ? b : s.size[0]) / 2) / r, 1, ((axis === 0 ? b : axis === 1 ? a : s.size[1]) / 2) / r);
    return [part(s.color, alongAxis(g, axis))];
  },

  /** A rimmed splash pan for a potter's wheel (thin along y): raised circular wall and clay-stained inner floor. */
  "splash-pan": (s) => {
    const [X, Y, Z] = s.size;
    const n = seg(s, 18, 10);
    const wall = lathe([
      [0.42, -0.5], [0.5, -0.5], [0.5, 0.5], [0.43, 0.5], [0.43, -0.25], [0, -0.25],
    ], n);
    wall.scale(X, Y, Z);
    const slip = ring(0, 0.43, n).scale(X, 1, Z).translate(0, -Y * 0.22, 0);
    return [part(s.color, wall), part(extra(s, 0, "#8e7b6a"), slip)];
  },

  /** A half-thrown wet clay vessel on a potter's wheel: wide foot, rounded belly, flared rim and dark hollow inside. */
  "clay-pot": (s) => {
    const [X, Y, Z] = s.size;
    const n = seg(s, 14, 8);
    const prof: [number, number][] = [
      [0, -0.5], [0.38, -0.5], [0.36, -0.34], [0.49, -0.05], [0.46, 0.22],
      [0.32, 0.42], [0.38, 0.5], [0.27, 0.5], [0.24, 0.36], [0, 0.36],
    ];
    const outer = lathe(prof, n);
    outer.scale(X, Y, Z);
    const hollow = ring(0, 0.27, n).scale(X, 1, Z).translate(0, Y * 0.43, 0);
    return [part(s.color, outer), part(extra(s, 0, "#5c2e1c"), hollow)];
  },

  /**
   * A wheel on its side, its axle along the box's shortest side: a tyre in `color`, a hub in colors[0] (grey).
   */
  wheel: (s) => {
    const axis = axisOf(s.size, true);
    const [a, b] = across(s.size, axis);
    const R = Math.min(a, b) / 2;
    const w = s.size[axis];
    const tube = Math.min(w / 2, R * 0.28);
    // Ten round reads as round at a car's length away (the tyre's normals are smooth); a small one fewer.
    const sides = seg(s, R < 0.12 ? 8 : 10, 6);
    // The tyre: a fat torus squashed to the wheel's width.
    const tyre = torus(R - tube, tube, sides, seg(s, 4, 3));
    tyre.scale(1, 1, w / 2 / tube);
    // The hub: a disc each side, a little in.
    const hubR = (R - tube * 1.6);
    const hubs = [-1, 1].map((k) => ring(0, hubR, sides).rotateX(k > 0 ? Math.PI / 2 : -Math.PI / 2).translate(0, 0, k * (w / 2 - 0.01)));
    const turnTo = (g: ReturnType<typeof ring>) => (axis === 0 ? g.rotateY(Math.PI / 2) : axis === 1 ? g.rotateX(Math.PI / 2) : g);
    // Built with its axle along z: x and y become, once turned, these sizes.
    const [sx, sy] = [axis === 0 ? s.size[2] : s.size[0], axis === 1 ? s.size[2] : s.size[1]];
    const scaleTo = (g: ReturnType<typeof ring>) => g.scale(sx / 2 / R, sy / 2 / R, 1);
    return [
      part(s.color, turnTo(scaleTo(tyre))),
      part(extra(s, 0, "#8d8f90"), ...hubs.map((h) => turnTo(scaleTo(h)))),
    ];
  },
};
