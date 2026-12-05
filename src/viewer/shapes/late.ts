import { glowPart as stagingGlow, block as stagingBlock } from "./model";
import * as THREE from "three";
import {
  alongAxis, axisOf, ball, block, extra, extrude, glowPart, lathe, loft, part, ribbon, ring, rod, roundBox, seg, torus, tube, v3, veilPart,
  type Part, type Shape, type ShapeInput, type V3,
} from "./model";

// Shapes for chapters 5 and 6 and the epilogue (chapter5.ts, chapter6.ts),
// the present-day house (present.ts) and the garden fixtures (house.ts): the
// big night, the move-out, the basement, the grounds.

// ---------------------------------------------------------------- helpers

/** A colour a little darker (k < 1) or lighter. */
function tone(hex: string, k: number): string {
  return `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
}

const TRIM = "#33302d";
const LAMP = "#f1ecdc";
const TAIL = "#b0372b";
const DARK = "#1c1b1a";
const GLAZE = "#2a3138";
const RIBBON = "#f2ece0";

/** Parts built with their length along x, height up y: turned to lie along z where the box is longer that way. */
function level(s: ShapeInput): { L: number; H: number; W: number; fit: (p: Part[]) => Part[] } {
  const [x, y, z] = s.size;
  if (x >= z) return { L: x, H: y, W: z, fit: (p) => p };
  return { L: z, H: y, W: x, fit: (p) => p.map((q) => ({ ...q, geometry: q.geometry.rotateY(-Math.PI / 2) })) };
}

/**
 * Parts built in a frame where x is the box's longest side, y the middle one and z the thinnest, then turned to
 * fit the box (keys, rings, doors lying or standing, whatever way up the data has them).
 */
function oriented(s: ShapeInput, build: (d: [number, number, number]) => Part[]): Part[] {
  const order = [0, 1, 2].sort((a, b) => s.size[b] - s.size[a] || a - b);
  const e = order.map((i) => v3(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0));
  if (e[0].clone().cross(e[1]).dot(e[2]) < 0) e[1].negate();
  const m = new THREE.Matrix4().makeBasis(e[0], e[1], e[2]);
  const parts = build([s.size[order[0]], s.size[order[1]], s.size[order[2]]]);
  for (const p of parts) p.geometry.applyMatrix4(m);
  return parts;
}

/** A repeatable -1..1 wobble for a point, the same for every vertex at that spot (so seams stay closed). */
function wobble(p: V3, salt = 0): V3 {
  const k = Math.round(p.x * 400) * 12.9898 + Math.round(p.y * 400) * 78.233 + Math.round(p.z * 400) * 37.719 + salt * 3.17;
  const h = (a: number): number => {
    const s = Math.sin(a) * 43758.5453;
    return (s - Math.floor(s)) * 2 - 1;
  };
  return v3(h(k), h(k + 1.7), h(k + 3.1));
}

/** Faceted normals: crushed metal, char, broken brick. */
function faceted(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const h = g.index ? g.toNonIndexed() : g;
  if (h !== g) g.dispose();
  h.deleteAttribute("normal");
  h.computeVertexNormals();
  return h;
}

/** Move each vertex by `f` (given its position), then facet. */
function bend(g: THREE.BufferGeometry, f: (p: V3) => V3 | void): THREE.BufferGeometry {
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const p = v3(pos.getX(i), pos.getY(i), pos.getZ(i));
    const q = f(p) ?? p;
    pos.setXYZ(i, q.x, q.y, q.z);
  }
  return faceted(g);
}

/** Pushed in round `at` (within `radius`), by `push` at the centre, crumpled by `jag`. */
function crumple(g: THREE.BufferGeometry, at: V3, radius: number, push: V3, jag: number): THREE.BufferGeometry {
  return bend(g, (p) => {
    const d = p.distanceTo(at) / radius;
    if (d >= 1) return;
    const k = (1 - d) * (1 - d);
    return p.clone().addScaledVector(push, k).addScaledVector(wobble(p), jag * k);
  });
}

/** A box with `n` steps along each side, so it can be bent. */
const fineBox = (size: [number, number, number], n: [number, number, number]): THREE.BufferGeometry =>
  new THREE.BoxGeometry(size[0], size[1], size[2], n[0], n[1], n[2]);

/** Extra points along each straight edge of an outline, no further apart than `step` (so it can be bent). */
function densify(outline: [number, number][], step: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

/**
 * The underside of a side panel from x0 to x1 at height yb, notched up round each wheel arch [cx, cy, r]: points from
 * x0 to x1 (sampled round the arches), ready to close with a top run from x1 back to x0.
 */
function underside(x0: number, x1: number, yb: number, arches: [number, number, number][], n: number): [number, number][] {
  const at = (x: number): number => {
    let y = yb;
    for (const [cx, cy, r] of arches) {
      const d = x - cx;
      if (Math.abs(d) < r) y = Math.max(y, cy + Math.sqrt(r * r - d * d));
    }
    return y;
  };
  const xs = new Set<number>([x0, x1]);
  for (const [cx, , r] of arches) {
    for (let i = 0; i <= n; i++) {
      const x = cx + r * Math.cos(Math.PI * (1 - i / n));
      if (x > x0 + 1e-3 && x < x1 - 1e-3) xs.add(x);
    }
  }
  return [...xs].sort((a, b) => a - b).map((x) => [x, at(x)]);
}

/** An outline in the xy plane pushed `depth` along z, centred, with a small bevel. */
const panel = (outline: [number, number][], depth: number, bevel = 0.012): THREE.BufferGeometry =>
  extrude(outline, depth, Math.min(bevel, depth * 0.3), 4);

// ---------------------------------------------------------------- vehicles

/** Car layout (chapter6.ts `car`): metres from the nose or tail. */
const CAR = { wheelR: 0.36, wheelIn: 0.65, archY: 0.3 };

/**
 * A car's front: bonnet, wings and nose in one, fitted to the bonnet's box (the nose at +x), sloping down to the
 * front; the wheel arch, a dark grille, headlamps and a bumper below the box (to 12 cm under it). colors: trim, lamp.
 */
function carFront(s: ShapeInput): Part[] {
  const [l, h, W] = s.size;
  const b = 0.025;
  const drop = 0.12; // the bumper and arch reach down to the sills
  const X0 = -l / 2 + b;
  const X1 = l / 2 - b;
  const Yt = h / 2 - b;
  const Yb = -h / 2 - drop + b;
  const wx = l / 2 - CAR.wheelIn;
  const wy = -h / 2 - drop;
  const r = CAR.wheelR;
  const n = seg(s, 12, 6);
  const out: [number, number][] = underside(X0, X1 - 0.07, Yb, [[wx, wy, r]], n);
  out.push([X1, Yb + 0.08], [X1, Yb + 0.36], [X1 - 0.05, Yt - 0.13], [X1 - 0.35, Yt - 0.04], [X0, Yt]);
  const body = panel(out, W - 0.02, b);
  const liner = block([Math.min(l, r * 2), r, W - 0.56]).translate(Math.max(X0, wx - r) / 2 + (wx + r) / 2 - Math.max(0, (wx - r) - X0) / 2, wy + r / 2, 0);
  const trim = extra(s, 0, TRIM);
  const lamps = [-1, 1].map((k) => roundBox([0.03, 0.09, W * 0.22], 0.012, 1).translate(l / 2 - 0.012, Yb + 0.29, k * (W / 2 - 0.1 - W * 0.11)));
  const grille = block([0.03, 0.11, W * 0.34]).translate(l / 2 - 0.012, Yb + 0.26, 0);
  const bumper = roundBox([0.13, 0.13, W], 0.03, 2).translate(l / 2 - 0.065, Yb + 0.06, 0);
  return [part(s.color, body), part(DARK, liner, grille), part(trim, bumper), part(extra(s, 1, LAMP), ...lamps)];
}

/** A car's tailgate (the box, low across the back), with a bumper under it and red lamps on its outer (-x) face. */
function carTail(s: ShapeInput, crushed: boolean): Part[] {
  const [t, h, W] = s.size;
  let gate = crushed ? fineBox([t, h, W], [1, 3, 10]) : roundBox([t, h, W], 0.02, 2);
  let bumper = crushed ? fineBox([0.14, 0.13, W], [1, 2, 10]) : roundBox([0.14, 0.13, W], 0.03, 2);
  bumper.translate(-0.02, -h / 2 - 0.05, 0);
  const lamps = [-1, 1].map((k) => roundBox([0.02, 0.13, 0.2], 0.008, 1).translate(-t / 2 - 0.006, h / 2 - 0.1, k * (W / 2 - 0.14)));
  if (crushed) {
    // The left (-z) corner, stove in against the gatepost.
    const at = v3(-t / 2, 0, -W / 2);
    gate = crumple(gate, at, 0.65, v3(0.16, -0.02, 0.1), 0.05);
    bumper = crumple(bumper, at, 0.65, v3(0.16, -0.04, 0.12), 0.05);
    lamps[0] = crumple(lamps[0], at, 0.65, v3(0.16, 0, 0.1), 0.03);
  }
  return [part(s.color, gate), part(extra(s, 0, TRIM), bumper), part(extra(s, 1, TAIL), ...lamps)];
}

/** A car's rear quarter panel (the box, low along one side behind the rear door), down to the sill, the rear arch in it. */
function carQuarter(s: ShapeInput, crushed: boolean): Part[] {
  const [l, h, t] = s.size;
  const drop = 0.12;
  const yb = -h / 2 - drop;
  // The rear wheel's centre is 0.61 m from the quarter's rear (-x) end.
  let outline: [number, number][] = underside(-l / 2, l / 2, yb, [[-l / 2 + CAR.wheelIn - 0.04, yb, CAR.wheelR]], seg(s, 12, 6));
  outline.push([l / 2, h / 2], [-l / 2 + 0.03, h / 2], [-l / 2, h / 2 - 0.05]);
  if (crushed) outline = densify(outline, s.detail < 1 ? 0.14 : 0.09);
  let g = panel(outline, t, 0.01);
  if (crushed) g = crumple(g, v3(-l / 2, 0, 0), 0.75, v3(0.18, -0.03, 0.12), 0.05);
  return [part(s.color, g)];
}

/** A bar raked back from the bottom of the box's +x end to the top of its -x end, reaching `over` further forward at the foot. */
function rakedBar(s: ShapeInput, over: number, forward = false): Part[] {
  const [l, h, t] = s.size;
  const w = Math.min(0.075, Math.max(0.04, l * 0.6));
  const k = forward ? -1 : 1;
  const xb = k * (l / 2 + over - w / 2);
  const xt = -k * (l / 2 - w / 2);
  const outline: [number, number][] = [[xb - w / 2, -h / 2], [xb + w / 2, -h / 2], [xt + w / 2, h / 2], [xt - w / 2, h / 2]];
  return [part(s.color, panel(outline, t, 0.012))];
}

/** A roof: a board with its edges well rounded; with `rails`, two roof bars on short feet just above it. */
function roof(s: ShapeInput, rails: boolean): Part[] {
  const { L, H, W, fit } = level(s);
  const parts = [part(s.color, roundBox([L, H, W], Math.min(0.04, H * 0.48), seg(s, 2, 1)))];
  if (rails) {
    const g: THREE.BufferGeometry[] = [];
    for (const k of [-1, 1]) {
      const z = k * (W / 2 - 0.12);
      g.push(rod(v3(-L / 2 + 0.15, H / 2 + 0.035, z), v3(L / 2 - 0.15, H / 2 + 0.035, z), 0.012, 0.012, seg(s, 8, 5)));
      for (const x of [-L / 2 + 0.17, L / 2 - 0.17]) g.push(block([0.05, 0.035, 0.03]).translate(x, H / 2 + 0.017, z));
    }
    parts.push(part(extra(s, 0, TRIM), ...g));
  }
  return fit(parts);
}

/** A seat's back: padded, its headrest(s) above with a gap; the back's thickness is across its thinnest side. */
function seatBack(s: ShapeInput): Part[] {
  const [x, h, z] = s.size;
  const thinX = x <= z;
  const t = thinX ? x : z;
  const W = thinX ? z : x;
  const back = roundBox([t, h * 0.76, W], Math.min(0.05, t * 0.45), 1).translate(0, -h / 2 + h * 0.38, 0);
  const rests = (W > 0.9 ? [-W / 4, W / 4] : [0]).map((zz) =>
    (s.detail < 1 ? block([t * 0.8, h * 0.18, Math.min(0.28, W * 0.5)]) : roundBox([t * 0.8, h * 0.18, Math.min(0.28, W * 0.5)], Math.min(0.04, t * 0.38), 1)).translate(0, h / 2 - h * 0.09, zz));
  // The headrests' posts: too thin to see at low detail.
  const posts = s.detail < 1 ? [] : (W > 0.9 ? [-W / 4, W / 4] : [0]).flatMap((zz) => [-0.06, 0.06].map((d) => rod(v3(0, -h / 2 + h * 0.76, zz + d), v3(0, h / 2 - h * 0.17, zz + d), 0.007, 0.007, 4, true)));
  const parts = [part(s.color, back, ...rests), ...(posts.length ? [part(extra(s, 0, "#8d8f90"), ...posts)] : [])];
  return thinX ? parts : parts.map((p) => ({ ...p, geometry: p.geometry.rotateY(Math.PI / 2) }));
}

/** A steering wheel: a rim, a hub and three spokes, its axle along the box's thinnest side. */
function steeringWheel(s: ShapeInput): Part[] {
  return oriented(s, ([a, b, t]) => {
    const R = Math.min(a, b) / 2;
    const tube = Math.min(0.018, R * 0.14, t / 2);
    const rim = torus(R - tube, tube, seg(s, 16, 10), seg(s, 6, 4));
    const hub = rod(v3(0, 0, -t / 2), v3(0, 0, t / 2), R * 0.24, R * 0.24, seg(s, 12, 6));
    const spokes = [0, 180, 270].map((deg) => {
      const r = (deg * Math.PI) / 180;
      return rod(v3(Math.cos(r) * R * 0.2, Math.sin(r) * R * 0.2, 0), v3(Math.cos(r) * (R - tube), Math.sin(r) * (R - tube), 0), tube * 0.6, tube * 0.6, 6);
    });
    return [part(s.color, rim, hub, ...spokes)];
  });
}

/**
 * The front panel of a cab (the nose at +x, the box only a hand deep): a dark grille with bright slats, round
 * lamps either side, and a bumper below the box. colors: trim, lamp, slats.
 */
function cabFront(s: ShapeInput): Part[] {
  const [d, h, W] = s.size;
  const face = roundBox([d, h, W], Math.min(0.045, d * 0.45), 2);
  const gy = -h / 2 + Math.min(0.3, h * 0.38);
  const grille = block([0.02, Math.min(0.22, h * 0.3), W * 0.46]).translate(d / 2, gy, 0);
  const slats = [-1, 0, 1].map((k) => block([0.014, 0.022, W * 0.44]).translate(d / 2 + 0.008, gy + k * Math.min(0.06, h * 0.08), 0));
  const lamps = [-1, 1].map((k) => alongAxis(rod(v3(0, 0, 0), v3(0, 0.03, 0), 0.075, 0.075, seg(s, 12, 8)), 0).translate(d / 2 - 0.006, gy, k * (W / 2 - 0.2)));
  const rims = [-1, 1].map((k) => alongAxis(rod(v3(0, 0, 0), v3(0, 0.022, 0), 0.09, 0.09, seg(s, 12, 8)), 0).translate(d / 2 - 0.012, gy, k * (W / 2 - 0.2)));
  const bumper = roundBox([d + 0.06, 0.16, W + 0.02], 0.035, 2).translate(0.03, -h / 2 - 0.07, 0);
  return [
    part(s.color, face),
    part(DARK, grille),
    part(extra(s, 2, "#c9ccd1"), ...slats, ...rims),
    part(extra(s, 0, TRIM), bumper),
    part(extra(s, 1, LAMP), ...lamps),
  ];
}

/** A cab's back wall: a panel with a dark rear window in its upper part, across the box's thinnest side. */
function cabBack(s: ShapeInput): Part[] {
  const [x, h, z] = s.size;
  const thinX = x <= z;
  const t = thinX ? x : z;
  const W = thinX ? z : x;
  const wh = Math.min(0.4, h * 0.3);
  const parts = [
    part(s.color, roundBox([t, h, W], Math.min(0.03, t * 0.45), 2)),
    part(GLAZE, roundBox([t + 0.012, wh, W * 0.62], 0.02, 1).translate(0, h / 2 - wh / 2 - 0.12, 0)),
  ];
  return thinX ? parts : parts.map((p) => ({ ...p, geometry: p.geometry.rotateY(Math.PI / 2) }));
}

/** The frame of a lorry: two dark rails along it and cross-members between. */
function chassis(s: ShapeInput): Part[] {
  const { L, H, W, fit } = level(s);
  const g: THREE.BufferGeometry[] = [-1, 1].map((k) => block([L, H * 0.7, 0.1]).translate(0, H * 0.15, k * W * 0.32));
  for (const x of [-0.4, 0, 0.4]) g.push(block([0.08, H * 0.45, W * 0.64]).translate(x * L, H * 0.1, 0));
  // A fuel tank on one side, a box under the cab.
  g.push(alongAxis(rod(v3(0, -0.3, 0), v3(0, 0.3, 0), H * 0.45, H * 0.45, seg(s, 12, 6)), 0).translate(L * 0.15, -H * 0.05, W * 0.18));
  return fit([part(s.color, ...g)]);
}

/** A lorry's tailgate, standing: a pressed panel, a rail along its top, red lamps low on its outer (-x) face. */
function tailgate(s: ShapeInput): Part[] {
  const [t, h, W] = s.size;
  const gate = roundBox([t, h, W], Math.min(0.02, t * 0.4), 1);
  const ribs = [-0.25, 0.25].map((k) => block([t + 0.01, h * 0.5, 0.03]).translate(0, 0, k * W));
  const lamps = [-1, 1].map((k) => roundBox([0.02, 0.1, 0.16], 0.008, 1).translate(-t / 2 - 0.006, -h / 2 + 0.08, k * (W / 2 - 0.12)));
  return [part(s.color, gate), part(tone(s.color, 0.88), ...ribs), part(extra(s, 0, TAIL), ...lamps)];
}

/** A headboard behind a lorry's cab: a frame of bars, a solid panel low down. Thin across x or z. */
function headboard(s: ShapeInput): Part[] {
  const [x, h, z] = s.size;
  const thinX = x <= z;
  const t = thinX ? x : z;
  const W = thinX ? z : x;
  const r = Math.min(0.022, t / 2);
  const sides = seg(s, 8, 5);
  const g: THREE.BufferGeometry[] = [
    rod(v3(0, h / 2 - r, -W / 2 + r), v3(0, h / 2 - r, W / 2 - r), r, r, sides),
    roundBox([t, h * 0.3, W], Math.min(0.015, t * 0.4), 1).translate(0, -h / 2 + h * 0.15, 0),
  ];
  const bars = 7;
  for (let i = 0; i < bars; i++) {
    const zz = -W / 2 + r + ((W - 2 * r) * i) / (bars - 1);
    g.push(rod(v3(0, -h / 2 + h * 0.3, zz), v3(0, h / 2 - r, zz), r * 0.7, r * 0.7, sides));
  }
  const parts = [part(s.color, ...g)];
  return thinX ? parts : parts.map((p) => ({ ...p, geometry: p.geometry.rotateY(Math.PI / 2) }));
}

/**
 * The fire engine, fitted to its body's box with its nose at -z: a tall red crew cab (a short sloping nose, a big
 * dark windscreen and side windows, mirrors out on arms), and behind it a lower silver body of lockers; the wheel
 * arches (the wheels are their own boxes), a dark bumper strip along the bottom. colors: glass, lockers, lamp.
 */
function fireEngine(s: ShapeInput): Part[] {
  const [W, H, L] = s.size; // across x, up, along z; built nose to +x, then turned to -z
  const b = 0.03;
  const yb = -H / 2;
  const f = L / 2;
  const n = seg(s, 14, 6);
  // The wheels stand on the ground 0.4 below the body, 0.45 round, 1.65 m behind the nose and 1.55 m ahead of the tail.
  const front: [number, number, number] = [f - 1.65 - 0.05, yb + 0.05, 0.53];
  const rear: [number, number, number] = [-f + 1.55 + 0.05, yb + 0.05, 0.53];
  const cab = 2.0;
  const xc = f - cab;
  const lockTop = yb + H - 0.32;
  // The cab: nose, windscreen, roof, its back wall flush with the lockers' front.
  const c: [number, number][] = underside(xc, f - b, yb + 0.18, [front], n);
  c.push([f - b, yb + 1.0], [f - 0.32, yb + 1.18], [f - 0.42, yb + H - 0.1], [f - 0.5, yb + H - b], [xc, yb + H - b]);
  const cabG = panel(c, W - 0.04, b);
  // The lockers' body, silver, lower.
  const r: [number, number][] = underside(-f + b, xc + 0.02, yb + 0.18, [rear], n);
  r.push([xc + 0.02, lockTop], [-f + b, lockTop]);
  const bodyG = panel(r, W - 0.12, 0.02);
  const seams: THREE.BufferGeometry[] = [];
  const bays = 4;
  for (let i = 1; i < bays; i++) {
    const x = -f + ((xc + f) * i) / bays;
    for (const k of [-1, 1]) seams.push(block([0.025, lockTop - yb - 0.45, 0.012]).translate(x, (lockTop + yb + 0.45) / 2 - 0.02, k * (W / 2 - 0.055)));
  }
  for (const k of [-1, 1]) seams.push(block([xc + f - 0.1, 0.03, 0.012]).translate((xc - f) / 2, lockTop - 0.12, k * (W / 2 - 0.055)));
  // Liners in the arches between the wheels; a dark strip along the bottom; the bumper is its own box.
  const liners = [front, rear].map(([cx, cy, rr]) => block([rr * 2, rr, W - 0.4]).translate(cx, cy + rr / 2, 0));
  const skirt = block([L - 0.1, 0.18, W - 0.06]).translate(0, yb + 0.09, 0);
  // Glass: the raked windscreen in two panes, the side windows (front door and crew door).
  const rake = Math.atan2(0.1, H - 1.28);
  const screens = [-1, 1].map((k) => block([0.02, H - 1.4, W / 2 - 0.2]).rotateZ(rake).translate(f - 0.375, yb + 1.18 + (H - 1.28) / 2, k * (W / 4 - 0.02)));
  const wins = [-1, 1].flatMap((k) => [
    block([0.75, 0.75, 0.02]).translate(f - 0.95, yb + H - 0.55, k * (W / 2 - 0.005)),
    block([0.55, 0.75, 0.02]).translate(xc + 0.42, yb + H - 0.55, k * (W / 2 - 0.005)),
  ]);
  // Grille and lamps on the nose; mirrors out on arms by the windscreen.
  const grille = block([0.02, 0.28, W * 0.42]).translate(f, yb + 0.62, 0);
  const slats = [-1, 0, 1].map((k) => block([0.014, 0.03, W * 0.4]).translate(f + 0.008, yb + 0.62 + k * 0.08, 0));
  const lamps = [-1, 1].map((k) => roundBox([0.03, 0.18, 0.3], 0.03, 1).translate(f - 0.005, yb + 0.6, k * (W / 2 - 0.34)));
  const mirrors = [-1, 1].flatMap((k) => [
    rod(v3(f - 0.45, yb + 1.3, k * (W / 2 - 0.05)), v3(f - 0.45, yb + 1.3, k * (W / 2 + 0.1)), 0.015, 0.015, 6),
    roundBox([0.05, 0.34, 0.12], 0.02, 1).translate(f - 0.45, yb + 1.45, k * (W / 2 + 0.12)),
  ]);
  const parts = [
    part(s.color, cabG),
    part(extra(s, 1, "#b9bcc0"), bodyG),
    part(tone(extra(s, 1, "#b9bcc0"), 0.72), ...seams),
    part(DARK, ...liners, skirt, grille, ...mirrors),
    part(extra(s, 0, GLAZE), ...screens, ...wins),
    part("#c9ccd1", ...slats),
    part(extra(s, 2, LAMP), ...lamps),
  ];
  return parts.map((p) => ({ ...p, geometry: p.geometry.rotateY(Math.PI / 2) }));
}

/** A light bar: a dark base, blue lenses at the ends and a clear one between. */
function lightBar(s: ShapeInput): Part[] {
  const { L, H, W, fit } = level(s);
  const base = roundBox([L, H * 0.35, W], Math.min(0.02, H * 0.15), 1).translate(0, -H / 2 + H * 0.175, 0);
  const lens = (x: number, w: number): THREE.BufferGeometry => roundBox([w, H * 0.65, W * 0.9], Math.min(0.04, H * 0.3), seg(s, 3, 2)).translate(x, H / 2 - H * 0.325, 0);
  return fit([
    part(extra(s, 0, TRIM), base),
    part(s.color, lens(-L * 0.33, L * 0.3), lens(L * 0.33, L * 0.3)),
    part(extra(s, 1, "#e6edf0"), lens(0, L * 0.3)),
  ]);
}

/**
 * The front of a van: a soft nose (the box), round lamps, a slot of grille, a bumper below the box.
 */
function vanFront(s: ShapeInput): Part[] {
  const [d, h, W] = s.size;
  const nose = roundBox([d, h, W], Math.min(0.1, d * 0.4, h * 0.3), seg(s, 4, 2));
  const lamps = [-1, 1].map((k) => alongAxis(rod(v3(0, 0, 0), v3(0, 0.03, 0), 0.085, 0.085, seg(s, 12, 8)), 0).translate(d / 2 - 0.02, 0.02, k * (W / 2 - 0.3)));
  const rims = [-1, 1].map((k) => alongAxis(rod(v3(0, 0, 0), v3(0, 0.02, 0), 0.1, 0.1, seg(s, 12, 8)), 0).translate(d / 2 - 0.028, 0.02, k * (W / 2 - 0.3)));
  const grille = block([0.03, 0.05, W * 0.3]).translate(d / 2 - 0.01, -h / 2 + 0.16, 0);
  const bumper = roundBox([0.16, 0.14, W + 0.02], 0.04, 2).translate(d / 2 - 0.07, -h / 2 - 0.05, 0);
  return [
    part(s.color, nose),
    part(DARK, grille),
    part(extra(s, 0, TRIM), bumper),
    part("#c9ccd1", ...rims),
    part(extra(s, 1, LAMP), ...lamps),
  ];
}

/**
 * A van's side wall (or its sliding door, with `door`): a panel with a trim line at the waist and dark windows in
 * its upper part, across the box's thinnest side.
 */
function vanSide(s: ShapeInput, door: boolean): Part[] {
  const [x, h, z] = s.size;
  const thinX = x <= z;
  const t = thinX ? x : z;
  const L = thinX ? z : x;
  const wall = roundBox([t, h, L], Math.min(0.03, t * 0.4), 1);
  const wins: THREE.BufferGeometry[] = [];
  const wy = h / 2 - 0.42;
  const count = Math.max(1, Math.floor(L / 1.0));
  const gap = 0.14;
  const ww = (L - gap * (count + 1)) / count;
  if (ww > 0.25) {
    for (let i = 0; i < count; i++) {
      const zz = -L / 2 + gap + ww / 2 + i * (ww + gap);
      wins.push(roundBox([t + 0.014, 0.46, ww], 0.05, seg(s, 2, 1)).translate(0, wy, zz));
    }
  }
  const belt = block([t + 0.01, 0.05, L]).translate(0, -h / 2 + Math.min(0.62, h * 0.38), 0);
  const parts = [part(s.color, wall), part(extra(s, 0, GLAZE), ...wins), part(extra(s, 1, tone(s.color, 0.72)), belt)];
  if (door) parts.push(part(TRIM, block([t + 0.03, 0.03, 0.16]).translate(0, -h / 2 + Math.min(0.8, h * 0.48), L / 2 - 0.15)));
  return thinX ? parts.map((p) => ({ ...p, geometry: p.geometry.rotateY(Math.PI / 2) })) : parts;
}

/** A car door: a panel, a dark seal along its top edge. */
function carDoor(s: ShapeInput): Part[] {
  return oriented(s, ([l, h, t]) => [
    part(s.color, roundBox([l, h, t], Math.min(0.02, t * 0.45), 1)),
    part(extra(s, 0, TRIM), block([l * 0.96, 0.022, t + 0.008]).translate(0, h / 2 - 0.011, 0)),
  ]);
}

/// ---- the pickup in 11 (chapter5.ts `truck`): its parts' boxes are fixed, so these shapes know where they sit.
// The cab's front panel is the box x1 - 0.1..x1, 0.55..1.4 m up; the cab is 1.5 m long, the front wheels 0.75 m
// behind the nose, the rear 0.7 m ahead of the tail; the bed's sides stand 0.7..1.0 m up.

/** Height above the ground `g` in the frame of a box whose bottom is `bottom` above the ground. */
const above = (s: ShapeInput, bottom: number, g: number): number => g - bottom - s.size[1] / 2;

/**
 * The pickup's bonnet and nose, on the cab's front panel: from the windscreen's foot (45 cm back) down to the bumper,
 * the front wheel's arch in its flank, grille, lamps. Reaches back half a metre and down to the bumper from the box.
 * colors: trim, lamp.
 */
function pickupNose(s: ShapeInput): Part[] {
  const [d, , W] = s.size;
  const y = (g: number): number => above(s, 0.55, g);
  const b = 0.025;
  const x1 = d / 2 - b;
  const x0 = d / 2 - 0.55;
  const wheel: [number, number, number] = [d / 2 - 0.75, y(0.35), 0.43];
  const out = underside(x0, x1 - 0.08, y(0.47), [wheel], seg(s, 12, 6));
  out.push([x1, y(0.56)], [x1, y(1.17)], [x1 - 0.05, y(1.24)], [d / 2 - 0.47, y(1.33)], [x0, y(1.33)]);
  const nose = panel(out, W - 0.02, b);
  const liner = block([0.5, 0.42, W - 0.56]).translate((x0 + wheel[0] + 0.43) / 2, y(0.35) + 0.21, 0);
  const grille = block([0.02, 0.24, W * 0.5]).translate(d / 2, y(0.84), 0);
  const slats = [-1, 0, 1].map((k) => block([0.014, 0.022, W * 0.48]).translate(d / 2 + 0.008, y(0.84) + k * 0.07, 0));
  const lamps = [-1, 1].map((k) => roundBox([0.03, 0.13, 0.26], 0.02, 1).translate(d / 2 - 0.01, y(1.02), k * (W / 2 - 0.24)));
  const bumper = roundBox([0.16, 0.17, W + 0.02], 0.04, 2).translate(d / 2 - 0.05, y(0.53), 0);
  return [
    part(s.color, nose),
    part(DARK, liner, grille),
    part("#c9ccd1", ...slats),
    part(extra(s, 0, TRIM), bumper),
    part(extra(s, 1, LAMP), ...lamps),
  ];
}

/**
 * The pickup's windscreen pillar, on its box (the cab's front corner, 1.4..2.05 m): raked from the bonnet's back
 * (45 cm behind the nose, 1.33 m up) to the roof (85 cm behind it), a mirror on an arm out to `side` (-1: -z).
 */
function pickupPillar(s: ShapeInput, side: 1 | -1): Part[] {
  const [d, , t] = s.size;
  const y = (g: number): number => above(s, 1.4, g);
  const w = 0.08;
  const [xb, yb0] = [d / 2 - 0.45, y(1.31)];
  const [xt, yt] = [d / 2 - 0.88, y(2.08)];
  const bar = panel([[xb - w / 2, yb0], [xb + w / 2, yb0], [xt + w / 2, yt], [xt - w / 2, yt]], t, 0.012);
  const arm = rod(v3(xb, y(1.36), 0), v3(xb + 0.02, y(1.36), side * 0.16), 0.012, 0.012, 6);
  const mirror = roundBox([0.04, 0.2, 0.12], 0.02, 1).translate(xb + 0.02, y(1.46), side * 0.2);
  return [part(s.color, bar), part(DARK, arm, mirror)];
}

/** The pickup's roof, on the cab roof's box: only over the back 64 cm of the cab (the windscreen rakes under the rest). */
function pickupRoof(s: ShapeInput): Part[] {
  const [L, h, W] = s.size;
  const l = 0.68;
  return [part(s.color, roundBox([l, h, W - 0.02], Math.min(0.04, h * 0.48), 2).translate(-L / 2 + l / 2, 0, 0))];
}

/**
 * One of the pickup bed's sides (the box: along x, 0.7..1.0 m up): a panel down to 45 cm, the rear wheel's arch in it
 * (0.7 m from the -x end), a rail along its top, a tall red lamp at its back corner.
 */
function pickupSide(s: ShapeInput): Part[] {
  const [L, h, t] = s.size;
  const y = (g: number): number => above(s, 0.7, g);
  const out = underside(-L / 2, L / 2, y(0.45), [[-L / 2 + 0.7, y(0.35), 0.43]], seg(s, 12, 6));
  out.push([L / 2, h / 2], [-L / 2, h / 2]);
  const side = panel(out, t, 0.012);
  const rail = roundBox([L, 0.045, t + 0.03], 0.015, 1).translate(0, h / 2 - 0.0225, 0);
  const lamp = roundBox([0.024, 0.24, Math.max(0.05, t)], 0.008, 1).translate(-L / 2 - 0.004, h / 2 - 0.17, 0);
  return [part(s.color, side), part(tone(s.color, 0.85), rail), part(extra(s, 0, TAIL), lamp)];
}

/** The pickup's tailgate, shut: a panel down to 45 cm (25 cm under its box), a rail along its top, a dark handle. */
function pickupTailgate(s: ShapeInput): Part[] {
  const [t, h, W] = s.size;
  const gate = roundBox([t, h + 0.25, W - 0.08], 0.02, 1).translate(0, -0.125, 0);
  const rail = roundBox([t + 0.02, 0.045, W - 0.06], 0.015, 1).translate(0, h / 2 - 0.0225, 0);
  const handle = block([0.02, 0.04, 0.22]).translate(-t / 2 - 0.006, h / 2 - 0.1, 0);
  return [part(s.color, gate), part(tone(s.color, 0.85), rail), part(DARK, handle)];
}

// ---------------------------------------------------------------- fire, smoke, timber

/** Tongues of flame rising from the box's floor: irregular, swaying, tapering to points. */
function flame(s: ShapeInput): Part[] {
  const [w, h, d] = s.size;
  const r0 = Math.min(w, d) / 2;
  const ratio = Math.min(w, d) / h;
  // A squat box holds a cluster of licks; a tall narrow one a single lick.
  const count = ratio > 0.75 ? 3 : ratio > 0.3 ? 2 : 1;
  const sides = seg(s, 5, 4);
  const rings = seg(s, 4, 2);
  const g: THREE.BufferGeometry[] = [];
  const core: THREE.BufferGeometry[] = [];
  for (let k = 0; k < count; k++) {
    const main = k === 0;
    const hi = h * (main ? 1 : 0.5 + s.rand() * 0.3);
    const rr = r0 * (main ? (count === 1 ? 0.95 : 0.75) : 0.45 + s.rand() * 0.15);
    const ang = s.rand() * Math.PI * 2;
    const off = main ? 0 : r0 - rr;
    const bx = Math.cos(ang) * off;
    const bz = Math.sin(ang) * off;
    // Each lick leans out from the middle and curls back once (an S), wider than a cone in its belly.
    const lean = main ? 0 : r0 * 0.5;
    const curl = r0 * (count === 1 ? 0.3 : 0.4);
    const thin = count === 1 ? 0.85 : 0.6;
    const phase = s.rand() * Math.PI * 2;
    const flat = s.rand() * Math.PI;
    const [fc, fs] = [Math.cos(flat), Math.sin(flat)];
    const lumps = Array.from({ length: sides }, () => 0.88 + s.rand() * 0.24);
    const loops: V3[][] = [];
    for (let j = 0; j <= rings; j++) {
      const t = j / rings;
      const y = -h / 2 + t * hi;
      const belly = t < 0.25 ? 0.4 + 0.6 * Math.sin((t / 0.25) * Math.PI / 2) : Math.pow((1 - t) / 0.75, count === 1 ? 1.15 : 1.6);
      const rad = rr * belly;
      const sway = curl * Math.sin(phase + t * 4.2) * t;
      const cx = bx + Math.cos(ang) * lean * t * t + Math.cos(phase) * sway;
      const cz = bz + Math.sin(ang) * lean * t * t + Math.sin(phase) * sway;
      const ring: V3[] = [];
      for (let i = 0; i < sides; i++) {
        const a = (-i / sides) * Math.PI * 2;
        const q = j === rings ? 0 : rad * lumps[(i + j) % sides];
        const u = Math.cos(a) * q;
        const v = Math.sin(a) * q * thin;
        ring.push(v3(cx + u * fc - v * fs, y, cz + u * fs + v * fc));
      }
      loops.push(ring);
    }
    // Keep it inside the box.
    for (const ring of loops) for (const p of ring) { p.x = Math.max(-w / 2, Math.min(w / 2, p.x)); p.z = Math.max(-d / 2, Math.min(d / 2, p.z)); }
    if (count === 1) {
      // A lone lick (a lighter's, a tip): a pale hot core at its root.
      const k = Math.max(1, Math.round(rings * 0.3));
      core.push(loft(loops.slice(0, k + 1), { start: true }));
      g.push(loft(loops.slice(k)));
    } else g.push(loft(loops, { start: true }));
  }
  const parts = [glowPart(s.color, ...g)];
  if (core.length) parts.push(glowPart(extra(s, 0, `#${new THREE.Color(s.color).lerp(new THREE.Color("#fffbe8"), 0.55).getHexString()}`), ...core));
  return parts;
}

/** A puff of smoke: a lumpy ball filling the box. */
function puff(s: ShapeInput): Part[] {
  const g = ball([s.size[0] / 2, s.size[1] / 2, s.size[2] / 2], seg(s, 10, 6));
  const salt = s.rand() * 100;
  return [part(s.color, bend(g, (p) => p.clone().multiplyScalar(0.86 + 0.14 * wobble(p.clone().normalize().multiplyScalar(3), salt).x)))];
}

/** A sawn timber (a post, a rail): its arrises taken off. */
function timber(s: ShapeInput): Part[] {
  const thin = Math.min(...s.size);
  return [part(s.color, roundBox(s.size, Math.min(0.02, thin * 0.14), 1))];
}

/** A timber burnt: alligatored, eaten at the ends, a little thinner where the fire had it longest. */
function timberBurnt(s: ShapeInput, ends = true): Part[] {
  const axis = axisOf(s.size);
  const len = s.size[axis];
  // Pitted at every corner of a step along it, one every 22 cm or so.
  const n: [number, number, number] = [1, 1, 1];
  n[axis] = seg(s, Math.max(4, Math.min(12, Math.round(len / 0.22))), 3);
  const salt = s.rand() * 100;
  const thin = Math.min(...s.size);
  const g = bend(fineBox(s.size as [number, number, number], n), (p) => {
    const u = p.getComponent(axis) / (len / 2); // -1..1 along
    const w = wobble(p, salt);
    const q = p.clone();
    // Shrink the section towards the ends, raggedly, and pit everything.
    const end = ends ? Math.max(0, Math.abs(u) - 0.7) / 0.3 : 0;
    for (const i of [0, 1, 2]) {
      if (i === axis) continue;
      q.setComponent(i, q.getComponent(i) * (1 - 0.35 * end * (0.6 + 0.4 * w.y)) + w.getComponent(i) * thin * 0.07);
    }
    q.setComponent(axis, q.getComponent(axis) + (Math.abs(u) > 0.99 ? -Math.sign(u) * Math.abs(w.x) * len * 0.04 : 0));
    return q;
  });
  return [part(s.color, g)];
}

/**
 * A pergola rafter or beam along the box's long side: sawn square, each end cut away underneath in a curve (the
 * pergola's own look). With `burnt`, charred and pitted, the ends ragged.
 */
function rafter(s: ShapeInput, burnt: boolean): Part[] {
  const { L, H, W, fit } = level(s);
  const cut = Math.min(H * 0.55, L * 0.06);
  const run = Math.min(L * 0.08, H * 1.6);
  const steps = seg(s, 6, 3);
  const outline: [number, number][] = [];
  // Underside: from the left end's tip, curving down to the full depth, along, and up to the right end's tip.
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    outline.push([-L / 2 + run * t, -H / 2 + cut * (1 - Math.sin((t * Math.PI) / 2))]);
  }
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    outline.push([L / 2 - run + run * t, -H / 2 + cut * (1 - Math.cos((t * Math.PI) / 2))]);
  }
  outline.push([L / 2, H / 2], [-L / 2, H / 2]);
  // Burnt, its edges are pitted and ragged anyway: no bevel to round them (a third of the triangles).
  let g = burnt ? extrude(densify(outline, s.detail < 1 ? 0.6 : 0.35), W, 0) : panel(outline, W, Math.min(0.01, W * 0.12));
  if (burnt) {
    const salt = s.rand() * 100;
    g = bend(g, (p) => {
      const w = wobble(p, salt);
      const end = Math.max(0, Math.abs(p.x) / (L / 2) - 0.75) / 0.25;
      return v3(p.x - Math.sign(p.x) * end * Math.abs(w.x) * 0.12, p.y * (1 - 0.25 * end) + w.y * H * 0.06, p.z * (1 - 0.2 * end) + w.z * W * 0.08);
    });
  }
  return fit([part(s.color, g)]);
}

// ---------------------------------------------------------------- the arch

/** A squarish helix round a bar of half-widths (rx, rz) from y0 to y1, `turns` times: points for a ribbon. */
function helix(rx: number, rz: number, y0: number, y1: number, turns: number, per: number): V3[] {
  const pts: V3[] = [];
  for (let i = 0; i <= turns * per; i++) {
    const a = (i / per) * Math.PI * 2;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    pts.push(v3(rx * Math.sign(c) * Math.pow(Math.abs(c), 0.35), y0 + ((y1 - y0) * i) / (turns * per), rz * Math.sign(sn) * Math.pow(Math.abs(sn), 0.35)));
  }
  return pts;
}

/** One of the arch's posts: a chamfered shaft between a plinth and a capital, wound with ribbon (unless bare). */
function archPost(s: ShapeInput, wound: boolean): Part[] {
  const [w, h, d] = s.size;
  const pl = 0.12;
  const cap = 0.09;
  const shaft = roundBox([w * 0.84, h - pl - cap, d * 0.84], Math.min(0.012, w * 0.1), 1).translate(0, (pl - cap) / 2, 0);
  const plinth = roundBox([w, pl, d], 0.012, 1).translate(0, -h / 2 + pl / 2, 0);
  const capital = roundBox([w, cap, d], 0.012, 1).translate(0, h / 2 - cap / 2, 0);
  const parts = [part(s.color, shaft, plinth, capital)];
  if (wound) {
    const per = seg(s, 14, 8);
    const pts = helix((w * 0.84) / 2 + 0.005, (d * 0.84) / 2 + 0.005, -h / 2 + 0.3, h / 2 - cap - 0.02, 4, per);
    parts.push(part(extra(s, 0, RIBBON), ribbon(pts, 0.07, 0.005, 4 * per, v3(0, 1, 0))));
  }
  return parts;
}

/**
 * The arch's curved top: a band rising from the box's ends (over the posts) to its middle, wound with ribbon. With
 * `burnt`, charred and ragged, the ribbon gone.
 */
function archCrest(s: ShapeInput, burnt: boolean): Part[] {
  const { L, H, W, fit } = level(s);
  const band = Math.min(0.12, H * 0.45);
  const n = seg(s, 18, 8);
  const top = (x: number): number => -H / 2 + band + (H - band) * (1 - Math.pow((2 * x) / L, 2));
  const outline: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const x = L / 2 - (L * i) / n;
    outline.push([x, top(x)]);
  }
  for (let i = 0; i <= n; i++) {
    const x = -L / 2 + (L * i) / n;
    outline.push([x, top(x) - band]);
  }
  let g = panel(outline, W * 0.8, 0.012);
  if (burnt) {
    const salt = s.rand() * 100;
    g = bend(g, (p) => p.clone().add(wobble(p, salt).multiplyScalar(0.012)));
    return fit([part(s.color, g)]);
  }
  // Ribbon: a flat tube wound round the band's middle line, five turns end to end.
  const turns = 5;
  const per = seg(s, 12, 6);
  const pts: V3[] = [];
  for (let i = 0; i <= turns * per; i++) {
    const t = i / (turns * per);
    const x = -L / 2 + 0.05 + (L - 0.1) * t;
    const y = top(x) - band / 2;
    const slope = (-(H - band) * 8 * x) / (L * L);
    const nrm = v3(-slope, 1, 0).normalize();
    const a = (i / per) * Math.PI * 2;
    pts.push(v3(x, y, 0).addScaledVector(nrm, Math.cos(a) * (band / 2 + 0.008)).add(v3(0, 0, Math.sin(a) * (W * 0.4 + 0.008))));
  }
  const rib = tube(pts, 0.012, 5, turns * per);

  return fit([part(s.color, g), part(extra(s, 0, RIBBON), rib)]);
}

// ---------------------------------------------------------------- brick, stone, chimney

/** A brick pier on a plinth (the brick is painted on by colour). */
function pier(s: ShapeInput): Part[] {
  const [w, h, d] = s.size;
  const pl = Math.min(0.1, h * 0.12);
  return [
    part(s.color, roundBox([w - 0.03, h - pl, d - 0.03], 0.012, 1).translate(0, pl / 2, 0)),
    part(s.color, roundBox([w, pl, d], 0.01, 1).translate(0, -h / 2 + pl / 2, 0)),
  ];
}

/** A pier snapped off: its top broken jagged. */
function pierSnapped(s: ShapeInput): Part[] {
  const [w, h, d] = s.size;
  const salt = s.rand() * 100;
  const g = bend(fineBox([w, h, d], [3, 3, 3]), (p) => {
    if (p.y < h / 2 - 1e-4) return;
    const q = wobble(p, salt);
    return v3(p.x + q.x * 0.02, p.y - 0.04 - Math.abs(q.y) * 0.08, p.z + q.z * 0.02);
  });
  return [part(s.color, g)];
}

/** A length of brick pier broken off at both ends, lying along the box's longest side. */
function pierFallen(s: ShapeInput): Part[] {
  const axis = axisOf(s.size);
  const len = s.size[axis];
  const n: [number, number, number] = [2, 2, 2];
  n[axis] = 5;
  const salt = s.rand() * 100;
  const g = bend(fineBox(s.size as [number, number, number], n), (p) => {
    const u = Math.abs(p.getComponent(axis)) / (len / 2);
    if (u < 0.99) return;
    const q = wobble(p, salt);
    const r = p.clone();
    r.setComponent(axis, p.getComponent(axis) - Math.sign(p.getComponent(axis)) * Math.abs(q.x) * 0.09);
    return r;
  });
  return [part(s.color, g)];
}

/** A stone (concrete) cap: a slab with a drip edge, weathered up to a low point. */
function pierCap(s: ShapeInput): Part[] {
  const { L, H, W, fit } = level(s);
  const slab = roundBox([L, H * 0.5, W], 0.008, 1).translate(0, -H / 2 + H * 0.25, 0);
  const g = faceted(lathe([[Math.SQRT1_2, 0], [Math.SQRT1_2, 0.06], [0, 1]], 4).rotateY(Math.PI / 4));
  g.scale((L - 0.03), H * 0.5, (W - 0.03)).translate(0, 0, 0);
  return fit([part(s.color, slab, g)]);
}

/** A chimney pot: a flared foot, a tapering body, a rolled rim, dark inside. */
function chimneyPot(s: ShapeInput): Part[] {
  const [w, h, d] = s.size;
  // Up on the roof, seen from the garden: ten round.
  const n = seg(s, 10, 8);
  const body = lathe([[0.5, 0], [0.5, 0.07], [0.4, 0.16], [0.35, 0.82], [0.43, 0.87], [0.43, 0.97], [0.34, 0.97], [0.34, 0.8]], n);
  const inside = lathe([[0, 0.8], [0.34, 0.8]].reverse() as [number, number][], n);
  for (const g of [body, inside]) g.scale(w, h, d).translate(0, -h / 2, 0);
  return [part(s.color, body), part(DARK, inside)];
}

// ---------------------------------------------------------------- small things

/** A ring: a band round the box's thinnest side. */
function band(s: ShapeInput): Part[] {
  return oriented(s, ([a, b, t]) => {
    const R = Math.min(a, b) / 2;
    const tube = Math.min(t / 2, R * 0.28);
    // A finger's width across: a dozen round is plenty.
    const g = torus(R - tube, tube, seg(s, 12, 8), 5);
    g.scale(1, 1, t / 2 / tube);
    return [part(s.color, g)];
  });
}

/** A key: a round bow with a hole, a blade with teeth along one edge, in the plane of the box's two larger sides. */
function key(s: ShapeInput): Part[] {
  return oriented(s, ([L, M, T]) => {
    const R = Math.min(M / 2, L * 0.28);
    // A key is a few centimetres: an eight-sided bow and a toothed blade are plenty (about 60 triangles).
    const bow = torus(R * 0.62, R * 0.38, s.detail < 1 ? 5 : 6, 3).scale(1, 1, T / 2 / (R * 0.38)).translate(-L / 2 + R, 0, 0);
    const bl = L - 2 * R;
    const blade = block([bl, M * 0.32, T * 0.8]).translate(-L / 2 + 2 * R + bl / 2 - 0.002, M * 0.08, 0);
    // One tooth at low quality.
    const teeth = (s.detail < 1 ? [0.4] : [0.2, 0.6]).map((k, i) => block([bl * 0.2, M * (0.12 + 0.08 * (i % 2)), T * 0.8]).translate(-L / 2 + 2 * R + bl * k, M * 0.08 - M * 0.16 - M * 0.05, 0));
    return [part(s.color, bow, blade, ...teeth)];
  });
}

/** A mug (the box, upright): a cylinder with a rolled rim, its inside darker, tea in it. */
function mug(s: ShapeInput): Part[] {
  const [w, h, d] = s.size;
  const n = seg(s, 18, 8);
  const outer = lathe([[0, 0], [0.47, 0], [0.5, 0.04], [0.5, 1], [0.44, 1], [0.44, 0.25]], n);
  const tea = lathe([[0.44, 0.78], [0, 0.78]], n);
  for (const g of [outer, tea]) g.scale(w, h, d).translate(0, -h / 2, 0);
  return [part(s.color, outer), part(extra(s, 0, "#5a3a26"), tea)];
}

/** A mug's handle: a loop bulging out along -x (`side` -1) or +x (1), filling the box's height. */
function cupHandle(s: ShapeInput, side: 1 | -1): Part[] {
  const [w, h, d] = s.size;
  const r = Math.min(d / 2, w * 0.25, 0.008);
  const R = Math.min(h / 2 - r, w - r);
  const g = torus(R, r, seg(s, 12, 6), 6, 180).rotateZ(side > 0 ? -Math.PI / 2 : Math.PI / 2);
  // Its open side against the box's mug-side face, its outer edge at the far face.
  const pos = g.getAttribute("position");
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    lo = Math.min(lo, pos.getX(i));
    hi = Math.max(hi, pos.getX(i));
  }
  g.translate(side > 0 ? -w / 2 - lo : w / 2 - hi, 0, 0);
  return [part(s.color, g)];
}

/** A plate (thin along y): a foot, a shallow well and a broad rim. */
function plate(s: ShapeInput): Part[] {
  const [w, h, d] = s.size;
  const n = seg(s, 24, 10);
  const g = lathe([[0, 0], [0.3, 0], [0.32, 0.12], [0.5, 0.85], [0.5, 1], [0.47, 1], [0.34, 0.5], [0, 0.5]], n);
  g.scale(w, h, d).translate(0, -h / 2, 0);
  return [part(s.color, g)];
}

/** A stack of pancakes, a little skew, filling the box. */
function pancakes(s: ShapeInput): Part[] {
  const [w, h, d] = s.size;
  const count = Math.max(2, Math.round(h / 0.022));
  const t = h / count;
  const n = seg(s, 16, 8);
  const g: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const r = 0.44 + s.rand() * 0.06;
    const p = lathe([[0, 0], [r - 0.04, 0], [r, 0.35], [r, 0.65], [r - 0.04, 1], [0, 1]], n);
    p.scale(w, t * 0.96, d).translate((s.rand() - 0.5) * w * 0.05, -h / 2 + i * t, (s.rand() - 0.5) * d * 0.05);
    g.push(p);
  }
  return [part(s.color, ...g)];
}

/** A shard of glass: an irregular sliver in the plane of the box's two larger sides. */
function shard(s: ShapeInput): Part[] {
  return oriented(s, ([L, M, T]) => {
    const j = (): number => (s.rand() - 0.5) * 0.3;
    const outline: [number, number][] = [[-L / 2, -M / 2 * (0.6 + j())], [L / 2 * (0.7 + j()), -M / 2], [L / 2, M / 2 * (0.2 + j())], [-L / 2 * (0.2 + j()), M / 2]];
    return [part(s.color, extrude(outline, T, 0))];
  });
}

/** A lighter (upright): a plastic body, a steel hood at the top, the striking wheel. */
function lighter(s: ShapeInput): Part[] {
  const [w, h, d] = s.size;
  const bodyH = h * 0.74;
  const bodyG = roundBox([w, bodyH, d], Math.min(0.006, d * 0.3), 2).translate(0, -h / 2 + bodyH / 2, 0);
  const hood = roundBox([w * 0.92, h - bodyH, d * 0.92], 0.002, 1).translate(0, h / 2 - (h - bodyH) / 2, 0);
  const wheel = rod(v3(w * 0.15, h / 2 - (h - bodyH) * 0.3, -d * 0.3), v3(w * 0.15, h / 2 - (h - bodyH) * 0.3, d * 0.3), Math.min(w, h) * 0.12, Math.min(w, h) * 0.12, 10);
  return [part(s.color, bodyG), part(extra(s, 0, "#c9ccd1"), hood, wheel)];
}

/** A cardboard box: the box itself, softened, the flaps' seam across the top and a strip of tape over it. */
function carton(s: ShapeInput): Part[] {
  const [w, h, d] = s.size;
  const g = roundBox([w, h, d], Math.min(0.01, Math.min(w, h, d) * 0.08), 1);
  const along = w >= d;
  const tape = block(along ? [w * 1.004, 0.004, Math.min(0.06, d * 0.2)] : [Math.min(0.06, w * 0.2), 0.004, d * 1.004]).translate(0, h / 2, 0);
  const down = [-1, 1].map((k) => block(along ? [0.004, h * 0.3, Math.min(0.06, d * 0.2)] : [Math.min(0.06, w * 0.2), h * 0.3, 0.004])
    .translate(along ? k * (w / 2) : 0, h / 2 - h * 0.15, along ? 0 : k * (d / 2)));
  return [part(s.color, g), part(extra(s, 0, tone(s.color, 1.18)), tape, ...down)];
}

/**
 * The crushed wardrobe, lying flat: its top split along the middle and pushed up in a ridge, its sides splayed out,
 * its back flat under it, splinters at the break. colors: inside, raw wood.
 */
function wardrobeCrushed(s: ShapeInput): Part[] {
  const { L, H, W, fit } = level(s);
  const t = 0.025;
  const back = roundBox([L, t, W], 0.006, 1).translate(0, -H / 2 + t / 2, 0);
  const inside = block([L * 0.96, H * 0.5, W * 0.9]).translate(0, -H / 2 + H * 0.25, 0);
  const halves = [-1, 1].map((k) => {
    const g = roundBox([L * 0.97, t, W / 2 - 0.02], 0.006, 1);
    g.rotateX(k * 0.06).translate((s.rand() - 0.5) * 0.04, H / 2 - t / 2 - 0.012, k * (W / 4 + 0.006));
    return g;
  });
  const sides = [-1, 1].map((k) => roundBox([L * 0.98, H * 0.95, t], 0.006, 1).rotateX(k * 0.35).translate(0, -H * 0.03, k * (W / 2 - 0.06)));
  const ends = [-1, 1].map((k) => roundBox([t, H * 0.9, W * 0.92], 0.006, 1).rotateZ(-k * 0.3).translate(k * (L / 2 - 0.05), -H * 0.04, 0));
  const splinters = Array.from({ length: 5 }, (_, i) => {
    const len = 0.12 + s.rand() * 0.2;
    return block([len, 0.012, 0.02]).rotateY((s.rand() - 0.5) * 1.2).rotateZ(0.3 + s.rand() * 0.5)
      .translate(-L * 0.3 + i * L * 0.15, H / 2 - 0.01, (s.rand() - 0.5) * 0.04);
  });
  return fit([
    part(s.color, back, ...halves, ...sides, ...ends),
    part(extra(s, 0, tone(s.color, 0.55)), inside),
    part(extra(s, 1, "#e0c898"), ...splinters),
  ]);
}

/** A panelled door (a cupboard's, a wardrobe's): a raised panel each face, a knob. */
function panelDoor(s: ShapeInput): Part[] {
  return oriented(s, ([L, M, T]) => {
    const leaf = roundBox([L, M, T * 0.7], Math.min(0.01, T * 0.3), 1);
    const raised = [-1, 1].map((k) => roundBox([L * 0.74, M * 0.6, T * 0.3], Math.min(0.01, T * 0.14), 1).translate(0, 0, k * T * 0.25));
    const knob = ball(Math.min(0.02, T * 0.6), 10).translate(L * 0.1, M / 2 - 0.06, T * 0.35);
    return [part(s.color, leaf), part(tone(s.color, 1.08), ...raised), part(extra(s, 0, "#c8a64a"), knob)];
  });
}

/** Splinters: long thin slivers of raw wood lying every way in the box. */
function splinters(s: ShapeInput): Part[] {
  const { L, H, W, fit } = level(s);
  const g = Array.from({ length: 5 }, () => {
    const len = L * (0.5 + s.rand() * 0.45);
    return block([len, Math.min(0.012, H * 0.4), Math.min(0.02, W * 0.3)])
      .rotateY((s.rand() - 0.5) * 0.6).rotateZ((s.rand() - 0.5) * 0.5)
      .translate((s.rand() - 0.5) * (L - len) * 0.5, (s.rand() - 0.5) * H * 0.4, (s.rand() - 0.5) * W * 0.5);
  });
  return fit([part(s.color, ...g)]);
}

/**
 * A ledged and braced shed door: vertical boards, three ledges and the diagonal brace across one face. Standing
 * or lying, its boards run along the box's longest side.
 */
function shedDoor(s: ShapeInput): Part[] {
  return oriented(s, ([L, M, T]) => {
    const count = Math.max(4, Math.round(M / 0.13));
    const bw = M / count;
    const boards = Array.from({ length: count }, (_, i) => roundBox([L, bw - 0.008, T * 0.55], 0.004, 1).translate(0, -M / 2 + bw * (i + 0.5), T * 0.2));
    const ledges = [-0.4, 0, 0.4].map((k) => roundBox([0.11, M * 0.94, T * 0.45], 0.006, 1).translate(k * L, 0, -T * 0.25));
    const diag = Math.hypot(L * 0.4, M * 0.8);
    const braces = [-1, 1].map((k) => roundBox([diag, 0.1, T * 0.4], 0.006, 1).rotateZ(Math.atan2(M * 0.8, L * 0.4) * -1).translate(k * L * 0.2, 0, -T * 0.25));
    // Strap hinges on both faces, with barrels projecting at the long edge.
    // Their asymmetry distinguishes a detached door from a loose fence board.
    const iron = [-0.34, 0.34].flatMap(k => [
      ...[-1, 1].map(side => block([0.085, M * 0.42, 0.008]).translate(k * L, M * 0.29, side * (T / 2 + 0.003))),
      rod(v3(k * L - 0.075, M / 2, 0), v3(k * L + 0.075, M / 2, 0), 0.019, 0.019, 8),
    ]);
    // Hardware on both faces remains visible whichever side the carried leaf shows.
    const handles = [-1,1].map(side => ring(0.053, 0.077, 12).rotateX(side*Math.PI/2).translate(0, -M * 0.32, side * (T / 2 + 0.025)));
    const plates = [-1,1].map(side => block([.16,.1,.008]).translate(0,-M*.32,side*(T/2+.008)));
    return [part(s.color, ...boards), part(tone(s.color, 0.88), ...ledges, ...braces), part("#32383e", ...iron, ...plates),part("#c2a15d",...handles)];
  });
}

/** A fence panel (standing or flattened): boards side by side along the box's longest side, two rails behind them. */
function fencePanel(s: ShapeInput): Part[] {
  return oriented(s, ([L, M, T]) => {
    const count = Math.max(4, Math.round(L / 0.12));
    const bw = L / count;
    const boards = Array.from({ length: count }, (_, i) => {
      const len = M * (0.97 + s.rand() * 0.03);
      // Sawn boards: square edges (a rounding of 4 mm cannot be seen across a garden, and there are many boards).
      return block([bw - 0.012, len, T * 0.45]).translate(-L / 2 + bw * (i + 0.5), (len - M) / 2, T * 0.25);
    });
    const rails = [-0.3, 0.3].map((k) => block([L, 0.09, T * 0.5]).translate(0, k * M, -T * 0.22));
    return [part(s.color, ...boards), part(tone(s.color, 0.8), ...rails)];
  });
}

/** A post snapped off near the ground: square, its top splintered. */
function postSnapped(s: ShapeInput): Part[] {
  const [w, h, d] = s.size;
  const salt = s.rand() * 100;
  const g = bend(fineBox([w, h, d], [3, 4, 3]), (p) => {
    if (p.y < h / 2 - 1e-4) return;
    const q = wobble(p, salt);
    return v3(p.x, p.y - Math.abs(q.y) * Math.min(0.15, h * 0.3), p.z);
  });
  return [part(s.color, g)];
}

/** A drill's grip: a handle leaning back, a trigger at the top of its front. */
function drillGrip(s: ShapeInput): Part[] {
  const [w, h, d] = s.size;
  const grip = roundBox([w * 0.8, h, d * 0.8], Math.min(0.02, w * 0.35), 2).rotateZ(0.12);
  const trigger = roundBox([w * 0.3, h * 0.18, d * 0.4], 0.004, 1).translate(w * 0.42, h * 0.3, 0);
  return [part(s.color, grip), part(extra(s, 0, "#c8322a"), trigger)];
}

/** A drill's battery: a slab, a little wider than the grip it clips under, with a ridge where it clips. */
function drillBattery(s: ShapeInput): Part[] {
  const [w, h, d] = s.size;
  return [
    part(s.color, roundBox([w, h * 0.8, d], Math.min(0.012, h * 0.3), 2).translate(0, -h * 0.1, 0)),
    part(extra(s, 0, "#2a6a8a"), roundBox([w * 0.7, h * 0.2, d * 0.7], 0.005, 1).translate(0, h * 0.4, 0)),
  ];
}

/** A jar: a glass body with rounded shoulders and a short neck. */
function jar(s: ShapeInput): Part[] {
  const [w, h, d] = s.size;
  const g = lathe([[0, 0], [0.46, 0], [0.5, 0.06], [0.5, 0.8], [0.42, 0.93], [0.38, 0.95], [0.38, 1], [0, 1]], seg(s, 18, 8));
  g.scale(w, h, d).translate(0, -h / 2, 0);
  return [part(s.color, g)];
}

/** A cushion (a seat, a bench): soft, well rounded. */
function cushion(s: ShapeInput): Part[] {
  return [part(s.color, roundBox(s.size, Math.min(0.06, Math.min(...s.size) * 0.42), 1))];
}

/** A small jewellery box: a velvet-covered box, a dark seam round it. */
function jewelBox(s: ShapeInput): Part[] {
  const [w, h, d] = s.size;
  return [
    part(s.color, roundBox([w, h, d], Math.min(0.012, h * 0.3), 2)),
    part(tone(s.color, 0.6), block([w * 1.01, 0.004, d * 1.01]).translate(0, h / 2 - 0.006, 0)),
  ];
}

export const LATE: Record<string, Shape> = {
  "pane-broken-bottom": s => {
    const [X,Y,Z]=s.size;
    return [part(s.color,extrude([[-X/2,-Y/2],[X/2,-Y/2],[X/2,-Y*.1],[X*.2,-Y*.24],[0,Y/2],[-X*.22,-Y*.2],[-X/2,0]],Z))];
  },
  "pane-broken-side": s => {
    const [X,Y,Z]=s.size;
    return [part(s.color,extrude([[-X/2,-Y/2],[X*.1,-Y/2],[-X*.2,-Y*.16],[X/2,0],[-X*.2,Y*.2],[0,Y/2],[-X/2,Y/2]],Z))];
  },
  // A hollow metal screw lid, face along +x; the folded lip and thread remain visible in profile.
  "jar-screw-lid": (s) => {
    const [D,H,W]=s.size, R=Math.min(H,W)/2, n=seg(s,20,12);
    const shell=lathe([[R-.004,-D/2],[R,-D/2],[R,D/2-.003],[R-.003,D/2],[0,D/2],[0,D/2-.004],[R-.004,D/2-.004],[R-.004,-D/2]],n).rotateZ(-Math.PI/2);
    const lip=torus(R-.002,.002,n,4).rotateY(Math.PI/2).translate(-D/2+.002,0,0);
    const thread=Array.from({length:2},(_,i)=>torus(R-.004,.0015,n,3,300).rotateY(Math.PI/2).translate(-D/2+.009+i*.009,0,0));
    return [part(s.color,shell,lip),part("#686d70",...thread)];
  },

  "flash-panel": s => [stagingGlow(s.color,stagingBlock(s.size))],
  /**
   * A ladder's rung: a round bar along the box's longest side, its ends in the rails (Prop.strand, flat and upright).
   * Open-ended: the rails hide its ends.
   */
  rung: (s) => {
    const axis = axisOf(s.size);
    const len = s.size[axis];
    const r = Math.min(...s.size.filter((_, i) => i !== axis)) / 2;
    const bar = rod(v3(0, -len / 2, 0), v3(0, len / 2, 0), r * 0.9, r * 0.9, seg(s, 8, 5), true);
    return [part(s.color, alongAxis(bar, axis))];
  },

  /**
   * A whole ladder in one box: two rails up the box's height, rungs every 28 cm across its wider side. A box deeper
   * than 20 cm holds a ladder leaning across that depth, its foot at the +depth side.
   */
  ladder: (s) => {
    const [x, H, z] = s.size;
    const wideX = x >= z;
    const W = wideX ? x : z;
    const D = wideX ? z : x;
    const rail = { t: Math.min(0.035, W * 0.1), d: Math.min(0.08, Math.max(0.04, D)) };
    const lean = D > 0.2 ? Math.atan2(D - rail.d, H) : 0;
    const len = H / Math.cos(lean);
    const tilt = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateX(-lean);
    const parts: THREE.BufferGeometry[] = [];
    for (const k of [-1, 1]) parts.push(tilt(block([rail.t, len, rail.d])).translate(k * (W / 2 - rail.t / 2), 0, 0));
    const n = Math.max(1, Math.floor(len / 0.28));
    for (let i = 1; i <= n; i++) {
      const y = -len / 2 + (len * i) / (n + 1);
      parts.push(tilt(rod(v3(-W / 2 + rail.t, y, 0), v3(W / 2 - rail.t, y, 0), 0.016, 0.016, seg(s, 10, 6))));
    }
    return [part(s.color, ...parts.map((g) => (wideX ? g : g.rotateY(Math.PI / 2))))];
  },

  /** A ladder's rubber foot: a dark shoe, its sole wider than its top. */
  "ladder-foot": (s) => {
    const [w, h, d] = s.size;
    const g = lathe([[0, 0], [0.5, 0], [0.5, 0.3], [0.36, 1], [0, 1]], 4).rotateY(Math.PI / 4);
    g.scale(w * Math.SQRT2, h, d * Math.SQRT2).translate(0, -h / 2, 0);
    return [part(s.color, faceted(g))];
  },

  // ---- vehicles
  /** A car's bonnet, wings and nose, fitted to the bonnet's box (nose at +x); reaches 12 cm under it. colors: trim, lamp. */
  "car-front": carFront,
  /** A car's low tailgate, its bumper below and red lamps on its outer (-x) face. colors: trim, lamp. */
  "car-tail": (s) => carTail(s, false),
  /** The same, its left (-z) corner stove in. */
  "car-tail-crushed": (s) => carTail(s, true),
  /** A car's rear quarter panel, the rear wheel arch in it (the wheel 0.61 m from its -x end), down to sill height. */
  "car-quarter": (s) => carQuarter(s, false),
  /** The same, its rear (-x) end crumpled inwards. */
  "car-quarter-crushed": (s) => carQuarter(s, true),
  /** A windscreen pillar: raked back from the foot (at +x, reaching 15 cm past the box) to the top (at -x). */
  "car-a-pillar": (s) => rakedBar(s, 0.15),
  /** A pillar raked back from +x at its foot to -x at its top, inside the box. */
  "pillar-raked": (s) => rakedBar(s, 0),
  /** A pillar raked forward: from -x at its foot to +x at its top (a hatch's or estate's rear pillar). */
  "pillar-raked-fwd": (s) => rakedBar(s, 0, true),
  /** A car's or a cab's roof, its edges well rounded. */
  "car-roof": (s) => roof(s, false),
  /** A roof with two roof bars on short feet, a few centimetres above the box. colors: bars. */
  "car-roof-rails": (s) => roof(s, true),
  /** A car door: a panel with a dark seal along its top. colors: seal. */
  "car-door": carDoor,
  /** A seat's back with its headrest(s) on two posts (two on a bench wider than 90 cm). colors: posts. */
  "seat-back": seatBack,
  /** A seat cushion, soft and well rounded. */
  cushion,
  /** A steering wheel: rim, hub, three spokes; its axle along the box's thinnest side. */
  "steering-wheel": steeringWheel,
  /** A cab's front panel (nose at +x): grille, round lamps, bumper below the box. colors: trim, lamp, slats. */
  "cab-front": cabFront,
  /** A cab's back wall with a dark rear window. */
  "cab-back": cabBack,
  /** A lorry's frame: two dark rails, cross-members, a fuel tank. */
  chassis,
  /** A lorry's standing tailgate: pressed ribs, red lamps low on its outer (-x) face. colors: lamp. */
  "lorry-tailgate": tailgate,
  /** A lorry's headboard (behind the cab): a frame of bars over a low panel. */
  headboard,
  /** The fire engine's body (nose at -z): a red crew cab, silver lockers behind. colors: glass, lockers, lamp. */
  "fire-engine": fireEngine,
  /** The pickup's bonnet and nose (on its cab's front panel, 11). colors: trim, lamp. */
  "pickup-nose": pickupNose,
  /** The pickup's windscreen pillar, its mirror out to -z. */
  "pickup-pillar-l": (s) => pickupPillar(s, -1),
  /** The pickup's windscreen pillar, its mirror out to +z. */
  "pickup-pillar-r": (s) => pickupPillar(s, 1),
  /** The pickup's roof, over the back of its cab. */
  "pickup-roof": pickupRoof,
  /** One of the pickup bed's sides, down to the arch. colors: lamp. */
  "pickup-side": pickupSide,
  /** The pickup's tailgate, shut. */
  "pickup-tailgate": pickupTailgate,
  /**
   * A hard-shell suitcase standing on its end: well rounded, ribs down its broad faces (across the box's thinnest
   * side), two small wheels at the bottom of one narrow edge. colors: wheels.
   */
  suitcase: (s) => {
    const [x, h, z] = s.size;
    const thinX = x <= z;
    const t = thinX ? x : z;
    const W = thinX ? z : x;
    const shell = roundBox([t, h - 0.04, W], Math.min(0.05, t * 0.3), seg(s, 3, 2)).translate(0, 0.02, 0);
    const ribs = [-0.25, 0, 0.25].map((k) => roundBox([t + 0.012, h * 0.82, 0.03], 0.01, 1).translate(0, 0.02, k * W));
    const wheels = [-1, 1].map((k) => alongAxis(rod(v3(0, -0.012, 0), v3(0, 0.012, 0), 0.025, 0.025, 10), 2).translate(k * (t / 2 - 0.03), -h / 2 + 0.025, -W / 2 + 0.04));
    const parts = [part(s.color, shell), part(tone(s.color, 0.85), ...ribs), part(extra(s, 0, DARK), ...wheels)];
    return thinX ? parts : parts.map((p) => ({ ...p, geometry: p.geometry.rotateY(Math.PI / 2) }));
  },
  /** A suitcase's pulled-up handle: two bars and a grip across their tops, in the plane of the box's larger sides. */
  "trolley-handle": (s) => oriented(s, ([L, M]) => {
    const r = 0.008;
    const bars = [-1, 1].map((k) => rod(v3(-L / 2, k * (M / 2 - 0.02), 0), v3(L / 2 - 0.02, k * (M / 2 - 0.02), 0), r, r, 6));
    const grip = roundBox([0.03, M, 0.025], 0.01, 1).translate(L / 2 - 0.015, 0, 0);
    return [part(s.color, ...bars, grip)];
  }),
  /** A broken lump of brick or stone. */
  rubble: (s) => {
    const salt = s.rand() * 100;
    const m = Math.min(...s.size);
    return [part(s.color, bend(fineBox(s.size as [number, number, number], [2, 2, 2]), (p) => p.clone().add(wobble(p, salt).multiplyScalar(m * 0.18))))];
  },
  /** A light bar: blue lenses at the ends (the prop's colour), a clear one between, on a dark base. colors: base, clear. */
  "light-bar": lightBar,
  /** A van's soft nose: round lamps, grille slot, bumper below the box. colors: trim, lamp. */
  "van-front": vanFront,
  /** A van's side wall: waist trim, dark windows above. colors: glass, trim. */
  "van-side": (s) => vanSide(s, false),
  /** A van's sliding door: as a side wall, with a handle. */
  "van-door": (s) => vanSide(s, true),

  // ---- fire, smoke, timber
  /** Flames: one to three tongues rising from the box's floor, swaying, tapering, irregular. */
  flame,
  /** A puff of smoke: a lumpy ball. */
  puff,
  /** Translucent curling smoke ribbon rising off a scorched surface: seamless tapered S-veils drawn on layer 1 without ink. */
  "cooking-smoke": (s) => {
    const [X, Y, Z] = s.size;
    const salt = s.rand() * 6.28;
    const steps = seg(s, 14, 8);
    const colOuter = extra(s, 1, "#dcd8d2");
    const colCore = extra(s, 0, "#c8c2ba");
    const veil = (tMax: number, wScale: number, angle: number): THREE.BufferGeometry => {
      const pos: number[] = [];
      const idx: number[] = [];
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const t = u * tMax;
        const cx = Math.sin(t * 4.8 + salt) * X * 0.28 * (0.2 + 0.8 * t);
        const cy = -Y * 0.5 + Y * t;
        const cz = Math.cos(t * 3.8 + salt) * Z * 0.24 * (0.2 + 0.8 * t);
        // Taper smoothly from 0 at the base through a soft S-belly to 0 at the wispy tip (zero squared edges).
        const env = Math.sin(Math.pow(u, 0.78) * Math.PI);
        const hw = Math.min(X, Z) * 0.44 * env * wScale;
        pos.push(cx - ca * hw, cy, cz - sa * hw, cx + ca * hw, cy, cz + sa * hw);
        if (i < steps) {
          const k = i * 2;
          idx.push(k, k + 1, k + 3, k, k + 3, k + 2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };
    return [
      veilPart(colOuter, 0.22, veil(1.0, 1.0, salt), veil(0.92, 0.82, salt + Math.PI / 2)),
      veilPart(colCore, 0.16, veil(0.58, 0.62, salt + 0.5)),
    ];
  },
  /** A sawn timber, its arrises eased. */
  timber,
  /** A timber charred: pitted, thinned and ragged at the ends. */
  "timber-burnt": (s) => timberBurnt(s),
  /** A timber charred all along but whole (a post still standing). */
  "timber-charred": (s) => timberBurnt(s, false),
  /** A pergola rafter or beam: square, each end cut away underneath in a curve. */
  rafter: (s) => rafter(s, false),
  /** The same, burnt. */
  "rafter-burnt": (s) => rafter(s, true),
  /** One of the arch's posts on its plinth, wound with ribbon. colors: ribbon. */
  "arch-post": (s) => archPost(s, true),
  /** The same, bare (scorched, the ribbon burnt off). */
  "arch-post-bare": (s) => archPost(s, false),
  /** The arch's curved top: a band rising from the box's ends to its middle. */
  "arch-crest": (s) => archCrest(s, false),
  /** The same, charred. */
  "arch-crest-burnt": (s) => archCrest(s, true),

  // ---- brick and stone
  /** A brick pier (a gatepost, a chimney stack) on a plinth. */
  pier,
  /** A pier snapped off, its top jagged. */
  "pier-snapped": pierSnapped,
  /** A length of pier lying broken along the box's longest side. */
  "pier-fallen": pierFallen,
  /** A stone cap weathered to a low point. */
  "pier-cap": pierCap,
  /** A chimney pot: flared foot, tapering body, rolled rim. */
  "chimney-pot": chimneyPot,

  // ---- small things
  /** A ring (a wedding band, a key ring): a band round the box's thinnest side. */
  band,
  /** A key in the plane of the box's two larger sides: bow, blade, teeth. */
  "brass-key": key,
  /** Half a necklace's clasp: a small brass ring standing upright (across x), the cord tied to its foot. */
  "clasp-ring": (s) => {
    const [w, h] = s.size;
    const R = Math.min(w, h) / 2 - 0.002;
    return [part(s.color, torus(R, Math.min(0.0018, R * 0.3), seg(s, 12, 8), 5).translate(0, 0.002, 0))];
  },
  /** The other half: a hook, a wire bent into a J with a little barrel below where the cord goes in. */
  "clasp-hook": (s) => {
    const [w, h] = s.size;
    const r = Math.min(0.0016, w * 0.08);
    const R = Math.min(w, h) * 0.22;
    const wire = tube([v3(0, -h * 0.2, 0), v3(0, h * 0.25, 0), v3(R, h / 2 - r, 0), v3(2 * R, h * 0.25, 0), v3(2 * R * 0.9, h * 0.08, 0)].map((p) => p.clone().add(v3(-R, 0, 0))), r, 5, 10);
    const barrel = rod(v3(-R, -h / 2, 0), v3(-R, -h * 0.2, 0), r * 2.2, r * 2.2, 8);
    return [part(s.color, wire, barrel)];
  },
  /** A key hanging from a ring: the same, its bow at the top of the box and the blade pointing down. */
  "key-hanging": (s) => key(s).map((q) => ({ ...q, geometry: q.geometry.rotateZ(Math.PI) })),
  /** A mug, upright, tea inside. colors: tea. */
  "mug-body": mug,
  /** A mug's handle bulging out along -x. */
  "cup-handle-w": (s) => cupHandle(s, -1),
  /** A mug's handle bulging out along +x. */
  "cup-handle-e": (s) => cupHandle(s, 1),
  /** A plate: foot, shallow well, broad rim. */
  plate,
  /** A stack of pancakes. */
  "pancake-stack": pancakes,
  /** A sliver of broken glass. */
  shard,
  /** A lighter: body, steel hood, striking wheel. colors: hood. */
  lighter,
  /** A cardboard box, taped across its top. colors: tape. */
  "packing-box": carton,
  /** The crushed wardrobe lying flat: top split in a ridge, sides splayed, splinters. colors: inside, raw wood. */
  "wardrobe-crushed": wardrobeCrushed,
  /** A panelled door with a knob. colors: knob. */
  "panel-door": panelDoor,
  /** Splinters of raw wood. */
  splinters,
  /** A ledged and braced shed door. */
  "shed-door": shedDoor,
  "pencil": s => {
    const [L,D]=s.size;
    return [part(s.color,rod(v3(-L/2,0,0),v3(L/2-.018,0,0),D/2,D/2,6)),part("#cab991",rod(v3(L/2-.018,0,0),v3(L/2,0,0),D/2,0,6)),part("#3e3b35",rod(v3(L/2-.004,0,0),v3(L/2+.001,0,0),.0015,0,4))];
  },
  "cheque-book": s => {
    const [X,Y,Z]=s.size;
    const lines=[-.18,0,.18].map(f=>block([X*.62,.001,.0015]).translate(X*.08,Y/2+.001,Z*f));
    const perforation=Array.from({length:9},(_,i)=>block([.0015,.001,.008]).translate(-X*.3,Y/2+.001,-Z*.4+i*Z*.1));
    return [part(s.color,block([X,Y*.25,Z]).translate(0,-Y*.375,0)),part("#e6ecdf",block([X*.96,Y*.75,Z*.94]).translate(0,Y*.125,0)),part("#8b9c91",...lines,...perforation)];
  },
  /** A fence panel of boards on two rails. */
  "fence-panel": fencePanel,
  /** A post snapped off, its top splintered. */
  "post-snapped": postSnapped,
  /** A drill's grip with its trigger. colors: trigger. */
  "drill-grip": drillGrip,
  /** A drill's battery pack. colors: clip. */
  "drill-battery": drillBattery,
  /** A glass jar with shoulders and a neck. */
  "glass-jar": jar,
  /** A small velvet box. */
  "jewel-box": jewelBox,
};

