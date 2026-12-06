import * as THREE from "three";
import { barePart, block, extra, lathe, part, ring, rod, roundBox, seg, torus, tube, v3, veilPart, type Part, type Shape, type ShapeInput } from "./model";

// Things on the game-night table: character sheets, party notes, the ceiling rose and lamp.

/** A colour a little darker (k < 1) or lighter. */
function tone(hex: string, k: number): string {
  return `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
}

/** Pencil-grey of a printed form's lines. */
const FORM = "#a39a8a";
const CORD = "#221d18";
const PLASTER = "#e6dfd0";

/**
 * A printed line from a to c in the xz plane at height y, w wide: one flat strip facing up (two triangles; seen
 * only from above, lying on paper). `t` is unused, kept for the frame helper's signature.
 */
function bar(a: [number, number], c: [number, number], y: number, w: number, _t: number): THREE.BufferGeometry {
  const dx = c[0] - a[0];
  const dz = c[1] - a[1];
  const g = new THREE.PlaneGeometry(Math.hypot(dx, dz) + w, w).rotateX(-Math.PI / 2);
  g.rotateY(-Math.atan2(dz, dx));
  return g.translate((a[0] + c[0]) / 2, y, (a[1] + c[1]) / 2);
}

/** An outlined rectangle in the xz plane, centred (cx, cz), w by d, as four bars. */
function frame(cx: number, cz: number, w: number, d: number, y: number, lw: number, t: number): THREE.BufferGeometry[] {
  const [x0, x1, z0, z1] = [cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2];
  return [bar([x0, z0], [x1, z0], y, lw, t), bar([x0, z1], [x1, z1], y, lw, t), bar([x0, z0], [x0, z1], y, lw, t), bar([x1, z0], [x1, z1], y, lw, t)];
}

/** Parts built along x turned to lie along the box's longer plan side. */
function alongLonger(s: ShapeInput, build: (L: number, W: number, H: number) => Part[]): Part[] {
  const [X, Y, Z] = s.size;
  if (X >= Z) return build(X, Z, Y);
  const parts = build(Z, X, Y);
  for (const p of parts) p.geometry.rotateY(-Math.PI / 2);
  return parts;
}

/** A drum lampshade, radius R and height H about y, centred: fabric outside, a darker inside, wire rims, socket, bulb. */
function drum(s: ShapeInput, R: number, H: number): Part[] {
  const n = seg(s, 24, 12);
  const w = Math.max(0.004, R * 0.04);
  const h = H / 2;
  const outside = lathe([[R, -h], [R, h]], n);
  const inside = lathe([[R - w, h], [R - w, -h]], n);
  const rims = [-h, h].map((y) => torus(R - w / 2, w * 0.9, n, 5).rotateX(Math.PI / 2).translate(0, y, 0));
  const socketTop = h - Math.min(0.02, H * 0.1);
  const socket = rod(v3(0, socketTop + 0.02, 0), v3(0, socketTop - 0.05, 0), 0.016, 0.016, seg(s, 10, 6));
  const bulb = new THREE.SphereGeometry(1, seg(s, 10, 6), seg(s, 6, 4)).scale(0.03, 0.036, 0.03).translate(0, socketTop - 0.08, 0);
  const spider = [0, 1, 2].map((i) => {
    const a = (i / 3) * Math.PI * 2;
    return rod(v3(0, socketTop, 0), v3(Math.cos(a) * (R - w), h - 0.004, Math.sin(a) * (R - w)), 0.0025, 0.0025, 4);
  });
  return [
    part(s.color, outside),
    part(extra(s, 0, tone(s.color, 0.78)), inside),
    part(extra(s, 1, tone(s.color, 0.5)), ...rims),
    part("#3a3530", socket, ...spider),
    part("#fbf6e4", bulb),
  ];
}

/** An irregular lump, radii rx, ry, rz, its faces left flat (broken plaster, a crumb of something hard). */
function lump(rx: number, ry: number, rz: number, rand: () => number, low = false): THREE.BufferGeometry {
  const g = low ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, 0);
  const p = g.getAttribute("position");
  // Icosahedron vertices are repeated per face: move each distinct corner once, the same way everywhere.
  const moved = new Map<string, [number, number, number]>();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let q = moved.get(key);
    if (!q) {
      const k = 0.7 + rand() * 0.45;
      q = [p.getX(i) * k * rx, p.getY(i) * k * ry, p.getZ(i) * k * rz];
      moved.set(key, q);
    }
    p.setXYZ(i, ...q);
  }
  g.computeVertexNormals();
  return g;
}

export const TABLE: Record<string, Shape> = {
  /**
   * A blank character sheet lying flat (thin along y), its head at -z: the paper, and printed in pencil-grey the
   * frame of the name box across the head (the name itself is a lettered prop laid in it), a column of six small stat
   * boxes down the left, an empty portrait box at the right, and ruled lines below. Nothing filled in.
   */
  "char-sheet": (s) => {
    const [X, Y, Z] = s.size;
    const t = Math.max(0.001, Y * 0.5);
    const paper = block([X, t, Z]).translate(0, -Y / 2 + t / 2, 0);
    const y = -Y / 2 + t + 0.0004;
    const lw = 0.0018;
    const lt = 0.0008;
    const m = X * 0.04;
    const head = Z * 0.27;
    const lines: THREE.BufferGeometry[] = [];
    // The name box.
    lines.push(...frame(0, -Z / 2 + m + head / 2, X - 2 * m, head, y, lw * 1.4, lt));
    const top = -Z / 2 + m + head + Z * 0.035;
    // Six stat boxes down the left.
    const box = X * 0.11;
    const pitch = (Z / 2 - m - top) / 6;
    const sx = -X / 2 + m + box / 2;
    // (At low quality the stat boxes and the long ruled lines are left off: the name box and portrait still read.)
    const full = s.detail >= 1;
    for (let i = 0; full && i < 6; i++) lines.push(...frame(sx, top + pitch * (i + 0.5), box, box, y, lw, lt));
    // The portrait box, top right, empty.
    const pw = X * 0.38;
    const pd = Z * 0.28;
    const px = X / 2 - m - pw / 2;
    lines.push(...frame(px, top + pd / 2, pw, pd, y, lw, lt));
    // Short ruled lines left of the portrait (name, class, level), then long ones below it.
    const lx0 = sx + box / 2 + X * 0.06;
    for (let i = 0; i < 3; i++) {
      const z = top + pd * (0.25 + i * 0.3);
      lines.push(bar([lx0, z], [px - pw / 2 - X * 0.05, z], y, lw * 0.8, lt));
    }
    const below = top + pd + Z * 0.04;
    const n = Math.max(3, Math.floor((Z / 2 - m - below) / (Z * 0.055)));
    for (let i = 0; full && i <= n; i++) {
      const z = below + ((Z / 2 - m - below) * i) / n;
      lines.push(bar([lx0, z], [X / 2 - m, z], y, lw * 0.8, lt));
    }
    return [part(s.color, paper), barePart(extra(s, 0, FORM), ...lines)];
  },

  /**
   * One card panel of a game screen standing on edge (thin along z): the board in `color` with a darker painted
   * border on its outside (+z), the inside (-z) papered (colors[0]) for the DM's tables.
   */
  "screen-panel": (s) => {
    const [X, Y, Z] = s.size;
    const t = Z * 0.6;
    const board = block([X, Y, t]).translate(0, 0, Z / 2 - t / 2);
    const paper = block([X - 0.02, Y - 0.02, Z * 0.3]).translate(0, 0, -Z / 2 + Z * 0.15 + 0.0005);
    const b = 0.012;
    const y = Z / 2 + 0.0006;
    // Painted flat on the outside face: four strips facing +z.
    const border = [
      new THREE.PlaneGeometry(X - 0.01, b).translate(0, Y / 2 - 0.005 - b / 2, y),
      new THREE.PlaneGeometry(X - 0.01, b).translate(0, -Y / 2 + 0.005 + b / 2, y),
      new THREE.PlaneGeometry(b, Y - 0.01).translate(X / 2 - 0.005 - b / 2, 0, y),
      new THREE.PlaneGeometry(b, Y - 0.01).translate(-X / 2 + 0.005 + b / 2, 0, y),
    ];
    return [part(s.color, board), part(extra(s, 0, "#efe6d0"), paper), part(extra(s, 1, tone(s.color, 0.62)), ...border)];
  },

  /** A plain six-sided die, a cube with rounded edges, the pips of one face up (colors[0], default ink). */
  "dice-cube": (s) => {
    const [X, Y, Z] = s.size;
    const e = Math.min(X, Y, Z);
    const cube = s.detail < 1 ? block([e, e, e]) : roundBox([e, e, e], e * 0.16, 1);
    const face = 1 + Math.floor(s.rand() * 6);
    const spots: Record<number, [number, number][]> = {
      1: [[0, 0]],
      2: [[-1, -1], [1, 1]],
      3: [[-1, -1], [0, 0], [1, 1]],
      4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
      5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
      6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
    };
    if (s.detail < 1) return [part(s.color, cube)];
    const pips = spots[face].map(([u, w]) => ring(0, e * 0.09, 8).translate(u * e * 0.26, e / 2 + 0.0004, w * e * 0.26));
    return [part(s.color, cube), barePart(extra(s, 0, "#1f1b16"), ...pips)];
  },

  /** A pencil lying along the box's longer plan side: a six-sided painted body, bare wood cone, lead tip at +x, eraser. */
  "pencil-flat": (s) =>
    alongLonger(s, (L, W) => {
      const r = W / 2;
      const body = rod(v3(-L / 2 + L * 0.1, 0, 0), v3(L / 2 - L * 0.14, 0, 0), r, r, 6);
      const wood = rod(v3(L / 2 - L * 0.14, 0, 0), v3(L / 2 - L * 0.03, 0, 0), r * 0.95, r * 0.3, 6, true);
      const lead = rod(v3(L / 2 - L * 0.03, 0, 0), v3(L / 2, 0, 0), r * 0.3, 0.0003, 6, true);
      const ferrule = rod(v3(-L / 2 + L * 0.04, 0, 0), v3(-L / 2 + L * 0.1, 0, 0), r * 1.02, r * 1.02, 6, true);
      const eraser = rod(v3(-L / 2, 0, 0), v3(-L / 2 + L * 0.04, 0, 0), r * 0.95, r * 0.95, 6);
      const parts = [part(s.color, body), part(extra(s, 0, "#e2c49a"), wood), part(extra(s, 3, "#d98c8c"), eraser)];
      // The lead and the ferrule are too small to see at low quality.
      if (s.detail >= 1) parts.push(part(extra(s, 1, "#3a3633"), lead), part(extra(s, 2, "#b8b8b0"), ferrule));
      return parts;
    }),

  /**
   * The drum lampshade swung off plumb: its axis tipped 30 degrees, the top towards -z (where it hangs from). Fitted
   * to the box: radius half the box's x, the height what is left of y.
   */
  "shade-tilt": (s) => {
    const [X, Y] = s.size;
    const T = 30 * (Math.PI / 180);
    const R = X / 2;
    const H = Math.max(0.05, (Y - 2 * R * Math.sin(T)) / Math.cos(T));
    const parts = drum(s, R, H);
    for (const p of parts) p.geometry.rotateX(-T);
    return parts;
  },

  /**
   * A ceiling rose dragged half out of the plaster towards -z: the moulded disc hanging tipped steeply from its +z
   * edge, a ragged collar of plaster still stuck round its back, two wires running from it up into the hole, the flex
   * grip at its middle. The top of the box is the ceiling.
   */
  "rose-torn": (s) => {
    const [X, Y, Z] = s.size;
    const R = Math.min(X / 2, Z / 2) * 0.95;
    const tip = 48 * (Math.PI / 180);
    const d = Math.min(0.03, R * 0.4);
    const disc = lathe([
      [0, -d / 2], [0.011, -d / 2], [0.011, -d / 2 + d * 0.35], [R * 0.4, d / 2 - d * 0.3], [R * 0.8, d / 2 - d * 0.2],
      [R, d / 2 - d * 0.05], [R * 0.9, d / 2], [0, d / 2],
    ], seg(s, 18, 10));
    // Ragged plaster round the back of the disc.
    const n = seg(s, 14, 8);
    const collar: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const k = 1.05 + 0.3 * s.rand();
      collar.push([Math.cos(a) * R * k, Math.sin(a) * R * k]);
    }
    const shape = new THREE.Shape(collar.map(([x, z]) => new THREE.Vector2(x, z)));
    shape.holes.push(new THREE.Path(Array.from({ length: n }, (_, i) => {
      const a = (-i / n) * Math.PI * 2;
      return new THREE.Vector2(Math.cos(a) * R * 0.85, Math.sin(a) * R * 0.85);
    })));
    const plaster = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, d / 2, 0);
    // Still held at its -z edge in the ceiling; the +z edge prised down by `tip`, so the face turns to -z, the pull.
    const hinge = (g: THREE.BufferGeometry): THREE.BufferGeometry =>
      g.translate(0, -(d / 2 + 0.012), R).rotateX(tip).translate(0, Y / 2, -Z / 2 + 0.01);
    const discT = hinge(disc);
    const plasterT = hinge(plaster);
    // Where the disc's middle ended up, and its face down.
    const mid = v3(0, -(d / 2 + 0.012), R).applyAxisAngle(v3(1, 0, 0), tip).add(v3(0, Y / 2, -Z / 2 + 0.01));
    const down = v3(0, -1, 0).applyAxisAngle(v3(1, 0, 0), tip);
    const grip = rod(mid.clone().addScaledVector(down, d / 2), mid.clone().addScaledVector(down, d / 2 + 0.03), 0.012, 0.01, seg(s, 8, 6));
    const wires = [-1, 1].map((k) => tube([
      mid.clone().add(v3(k * 0.02, 0, 0)), mid.clone().add(v3(k * 0.035, (Y / 2 - mid.y) * 0.6, Z * 0.1)), v3(k * 0.03, Y / 2 + 0.01, Z * 0.15),
    ], 0.004, 5, 8));
    return [
      part(s.color, discT),
      part(extra(s, 0, PLASTER), plasterT),
      part("#2a2420", grip, wires[0]),
      part("#8a3020", wires[1]),
    ];
  },

  /** A chunk of broken ceiling plaster: a rough flat-faced lump. */
  "plaster-chunk": (s) => {
    const [X, Y, Z] = s.size;
    const g = lump(X / 2, Y / 2, Z / 2, s.rand, s.detail < 1);
    return [part(s.color, g)];
  },

  /** The flex wound round a raised wrist: two and a half turns of cord about y, the ends trailing off at -z and +z. */
  "cord-coil": (s) => {
    const [X, Y, Z] = s.size;
    const r = Math.min(X, Z) / 2 - 0.006;
    const turns = 2.5;
    const steps = seg(s, 30, 16);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const a = Math.PI / 2 + k * turns * Math.PI * 2;
      pts.push(v3(Math.cos(a) * r, -Y / 2 + 0.008 + k * (Y - 0.016), Math.sin(a) * r * 0.9));
    }
    return [part(extra(s, 0, CORD), tube(pts, 0.0075, 6, steps))];
  },

  /**
   * A wizard's staff along y (butt at -y, orb head at +y): gently tapered carved wooden shaft (`color`), dark leather
   * grip wrap around the upper-middle (~62% up), brass collar, four curved wooden prongs cradling a faceted crystal orb
   * (colors[0]) with a soft layer-1 glow aura.
   */
  "wizard-staff": (s) => {
    const [, Y] = s.size;
    const n = seg(s, 8, 6);
    const headBase = Y / 2 - 0.19;
    const orbY = Y / 2 - 0.075;
    const orbR = 0.058;
    // Slightly organic gnarled wooden shaft tapering gently from butt to collar.
    const shaftPts = [
      v3(0, -Y / 2, 0),
      v3(0.004, -Y * 0.22, -0.003),
      v3(-0.003, Y * 0.06, 0.004),
      v3(0.003, Y * 0.25, -0.002),
      v3(0, headBase, 0),
    ];
    const shaft = tube(shaftPts, 0.017, n, seg(s, 14, 8));
    const buttCap = rod(v3(0, -Y / 2 - 0.005, 0), v3(0, -Y / 2 + 0.03, 0), 0.015, 0.017, n);
    // Leather grip wrap around the upper-middle (~58%–70% up from butt) where a standing wizard holds a staff.
    const grip = rod(v3(0, Y * 0.05, 0), v3(0, Y * 0.21, 0), 0.021, 0.021, n);
    // Turned brass ferrule & ring below the wooden prongs.
    const collar = rod(v3(0, headBase - 0.025, 0), v3(0, headBase + 0.015, 0), 0.022, 0.026, n);
    const ringBand = torus(0.026, 0.005, n, 4).rotateX(Math.PI / 2).translate(0, headBase + 0.012, 0);
    // Four carved wooden claw prongs curving out around the crystal orb and curling slightly inward at the tips.
    const prongs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      prongs.push(tube([
        v3(ca * 0.018, headBase + 0.008, sa * 0.018),
        v3(ca * 0.064, orbY - 0.032, sa * 0.064),
        v3(ca * 0.074, orbY + 0.012, sa * 0.074),
        v3(ca * 0.052, orbY + 0.056, sa * 0.052),
      ], 0.009, 5, seg(s, 8, 5)));
    }
    const orb = new THREE.IcosahedronGeometry(orbR, s.detail < 1 ? 0 : 1).translate(0, orbY, 0);
    const aura = new THREE.IcosahedronGeometry(orbR * 1.48, 1).translate(0, orbY, 0);
    const orbColor = extra(s, 0, "#7cd8ec");
    return [
      part(s.color, shaft, ...prongs),
      part("#402818", grip, buttCap),
      part("#c9a54a", collar, ringBand),
      part(orbColor, orb),
      veilPart("#c2f2ff", 0.26, aura),
    ];
  },
};
