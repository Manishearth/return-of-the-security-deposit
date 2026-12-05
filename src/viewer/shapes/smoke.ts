import * as THREE from "three";
import { ball, barePart, block, extra, glowPart, lathe, loft, part, ring, rod, roundBox, seg, v3, type Part, type Shape, type ShapeInput, type V3 } from "./model";

// Shapes for the big night (chapter5.ts, and what it leaves behind in chapter6.ts and present.ts): the firework
// rocket's smoke trail from the roof ridge to the pergola, what launched it and what is left of it, smoke off the
// fire; and the truck reversing in through the side fence (the broken fence, the ruts, the lamps).
//
// Smoke is never inked (barePart): soft overlapping rounded forms with smooth normals, so it reads as one body of
// smoke and never as a string of lumps.

/** A colour a little darker (k < 1) or lighter. */
function tone(hex: string, k: number): string {
  return `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
}

/** A colour part of the way (k) towards another. */
function mix(a: string, b: string, k: number): string {
  return `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
}

/** A soft ball of smoke: smooth, a little squashed, never faceted. */
function blob(s: ShapeInput, c: V3, r: number, squash = 0.85, full = 10): THREE.BufferGeometry {
  const g = ball([r, r * squash, r * (0.9 + s.rand() * 0.2)], seg(s, full, 6));
  g.rotateY(s.rand() * Math.PI);
  return g.translate(c.x, c.y, c.z);
}

// ---------------------------------------------------------------- the rocket's trail

/**
 * Where a rocket trail's centreline runs in its box (chapter5.ts lays the box out by the same numbers): from the
 * old end (the launch, at -x, drifted `D` towards +z) up to a crest three tenths of the way along and down to the
 * fresh end (+x, at z = 0), clear of the box's sides by the margins.
 */
export const TRAIL = { crest: 0.34, old: 0.6, fresh: 0.15 };

interface TrailAge {
  /** Radius at the fresh end and at the old end. */
  r1: number;
  r0: number;
  /** How far along (from the old end) the tube itself starts and ends: beyond them only scattered puffs. */
  from: number;
  to: number;
  /** Soft puffs over the tube, and how far along they reach. */
  puffs: number;
  puffTo: number;
  /** Colours from the old end to the fresh end: pale grey to grey lit warm by the fire below. */
  bands: [number, string][];
}

const AGES: TrailAge[] = [
  // Just now: thin, tight and lit warm where the rocket went down; wider, paler and breaking up up by the ridge.
  {
    // (Cool greys: the night's warm light from the fire brings them back to grey.)
    r1: 0.03, r0: 0.3, from: 0.03, to: 1, puffs: 24, puffTo: 0.84,
    bands: [[0.3, "#b0c0da"], [0.55, "#aab6c8"], [0.76, "#bcbcc2"], [0.9, "#dccab8"], [1, "#f4dcb8"]],
  },
  // A minute on: everything wider and softer, the fresh end no longer a thread.
  {
    r1: 0.08, r0: 0.42, from: 0.06, to: 1, puffs: 24, puffTo: 0.9,
    bands: [[0.35, "#b0bfd8"], [0.62, "#aab5c6"], [0.85, "#bcbbc0"], [1, "#d6c4b2"]],
  },
  // Long after: a broad pale haze along the upper arc, broken into drifting wisps, the low end gone.
  {
    r1: 0.3, r0: 0.55, from: 0.12, to: 0.62, puffs: 7, puffTo: 0.72,
    bands: [[0.4, "#b0bdd4"], [1, "#a6b2c4"]],
  },
];

function rocketTrail(s: ShapeInput, age: number): Part[] {
  const A = AGES[age];
  const [sx, sy, sz] = s.size;
  const { crest, old, fresh } = TRAIL;
  const yTop = sy / 2 - old;
  const yEnd = -sy / 2 + fresh;
  const k = (yTop - yEnd) / ((1 - crest) * (1 - crest));
  const D = Math.max(0, sz / 2 - old);
  const salt = s.rand() * 10;
  /** The centreline, `u` from the old end (0) to the fresh end (1), with a little turbulence where it is old. */
  const at = (u: number): V3 => {
    const x = -sx / 2 + old + u * (sx - old - fresh);
    const y = yTop - k * (u - crest) * (u - crest);
    // Drifted downwind the more the older, but still rooted at the launch (smoke still coming off it there).
    const z = D * Math.pow(1 - u, 1.6) * Math.min(1, u / 0.18);
    const w = (1 - u) * (1 - u) * Math.min(1, u / 0.1);
    return v3(x, y + 0.09 * w * Math.sin(salt + u * 17), z + 0.12 * w * Math.sin(salt * 1.7 + u * 11));
  };
  // Narrowing again into the launch, where it is rooted at the bottle on the ridge.
  const radius = (u: number): number =>
    (A.r1 + (A.r0 - A.r1) * Math.pow(1 - u, 1.4)) * (0.35 + 0.65 * Math.min(1, Math.max(0, u - A.from) / 0.14));
  const colorAt = (u: number): string => A.bands.find(([end]) => u <= end + 1e-6)?.[1] ?? A.bands[A.bands.length - 1][1];

  const groups = new Map<string, THREE.BufferGeometry[]>();
  const add = (color: string, g: THREE.BufferGeometry): void => {
    const l = groups.get(color) ?? [];
    l.push(g);
    groups.set(color, l);
  };

  // The tube: rings along the centreline, cut at the colour bands (neighbouring stretches share their boundary ring).
  // (Long after, it is only haze: coarser all through, it is seen far off and is never the subject.)
  const n = seg(s, age === 2 ? 14 : 40, 10);
  const sides = seg(s, age === 2 ? 7 : 10, 6);
  const puffSeg = age === 2 ? 7 : 10;
  const up = v3(0, 1, 0);
  const ringAt = (u: number): V3[] => {
    const P = at(u);
    const T = at(Math.min(1, u + 0.01)).sub(at(Math.max(0, u - 0.01))).normalize();
    const W = up.clone().cross(T).normalize();
    const N = T.clone().cross(W).normalize();
    // Lumpy where old, smooth where fresh.
    const r = radius(u);
    const lump = 0.22 * Math.pow(1 - u, 1.5);
    const out: V3[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const q = r * (1 + lump * Math.sin(a * 2 + u * 23 + salt) * Math.cos(a * 3 - u * 13));
      out.push(P.clone().addScaledVector(W, Math.cos(a) * q).addScaledVector(N, Math.sin(a) * q));
    }
    return out;
  };
  const us: number[] = [];
  for (let i = 0; i <= n; i++) us.push(A.from + ((A.to - A.from) * i) / n);
  // Make sure every band edge inside the run is a ring, so the colours change at a shared ring.
  for (const [e] of A.bands) if (e > A.from && e < A.to) us.push(e);
  us.sort((a, b) => a - b);
  let run: number[] = [us[0]];
  const flush = (last: boolean): void => {
    if (run.length < 2) return;
    const mid = (run[0] + run[run.length - 1]) / 2;
    add(colorAt(mid), loft(run.map(ringAt), { start: run[0] === us[0], end: last }));
  };
  for (let i = 1; i < us.length; i++) {
    const u = us[i];
    run.push(u);
    const edge = A.bands.some(([e]) => Math.abs(e - u) < 1e-9);
    if (edge && i < us.length - 1) {
      flush(false);
      run = [u];
    }
  }
  flush(true);
  // The fresh end narrows to a point: the rocket's last metre was the brightest.
  if (A.to >= 1) {
    const P = at(1);
    const T = at(1).sub(at(0.99)).normalize();
    add(colorAt(1), rod(P, P.clone().addScaledVector(T, A.r1 * 3), A.r1 * 0.95, 0.002, sides, true));
  }

  // Soft puffs over the older part, overlapping so no sky shows through; scattered and drifting apart at the very end.
  for (let i = 0; i < A.puffs; i++) {
    const u = Math.min(A.puffTo, ((i + 0.3 + s.rand() * 0.4) / A.puffs) * A.puffTo);
    const P = at(u);
    const r = radius(u) * (0.9 + s.rand() * 0.5);
    // Billowing out to alternate sides of the line, more where it is older.
    const spread = 0.35 + 0.6 * (1 - u);
    const side = i % 2 ? 1 : -1;
    P.add(v3((s.rand() - 0.5) * r * spread, side * (0.2 + s.rand() * 0.3) * r * spread, (s.rand() - 0.25) * r * spread * 1.4));
    add(colorAt(u), blob(s, P, r, 0.85, puffSeg));
    // A second, smaller puff beside the first where the smoke is breaking up.
    if (u < 0.3) add(colorAt(u), blob(s, P.clone().add(v3((s.rand() - 0.5) * r * 1.6, s.rand() * r, (s.rand() + 0.3) * r)), r * (0.5 + s.rand() * 0.3), 0.85, puffSeg));
  }
  // Long after, the haze has drifted downwind of where the rocket went: wisps out to the side.
  if (age === 2) {
    for (let i = 0; i < 2; i++) {
      const u = 0.15 + i * 0.3;
      const P = at(u).add(v3((s.rand() - 0.5) * 0.4, -0.1 + s.rand() * 0.3, 0.3 + s.rand() * 0.25));
      add(colorAt(u), blob(s, P, 0.25 + s.rand() * 0.15, 0.6, puffSeg));
    }
  }
  return [...groups].map(([c, gs]) => barePart(c, ...gs));
}

/** Sparks falling from the fresh end of the trail: short glowing streaks, hot heads below, spread through the box. */
function sparks(s: ShapeInput): Part[] {
  const [sx, sy, sz] = s.size;
  const count = seg(s, 11, 6);
  const hot: THREE.BufferGeometry[] = [];
  const warm: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    // More of them near the top, where they came off.
    const t = Math.pow(s.rand(), 1.6);
    const c = v3((s.rand() - 0.5) * sx * 0.85, sy / 2 - t * sy * 0.9 - 0.02, (s.rand() - 0.5) * sz * 0.85);
    const len = 0.05 + s.rand() * 0.08;
    const dir = v3((s.rand() - 0.5) * 0.5, 1, (s.rand() - 0.5) * 0.5).normalize();
    // A streak trailing up behind a bright head.
    warm.push(rod(c, c.clone().addScaledVector(dir, len), 0.007, 0.002, 5, true));
    hot.push(ball(0.011, 6).translate(c.x, c.y, c.z));
  }
  return [glowPart(extra(s, 0, "#ffe7a3"), ...hot), glowPart(s.color, ...warm)];
}

/**
 * The rocket's stick and spent case, come down nose first: the case at the low +x end of the box, the stick rising
 * from it to the high -x end. The case is burnt open at the back, an ember still in it. colors: stick, char, ember.
 */
function rocketSpent(s: ShapeInput): Part[] {
  const [sx, sy, sz] = s.size;
  const r = Math.min(0.026, sz / 2);
  const len = 0.17;
  const nose = v3(sx / 2 - 0.01, -sy / 2 + r, 0);
  const back = v3(-sx / 2 + 0.01, sy / 2 - 0.01, 0);
  const dir = back.clone().sub(nose).normalize();
  const caseEnd = nose.clone().addScaledVector(dir, len);
  const side = v3(0, 0, 1).cross(dir).normalize().multiplyScalar(r + 0.004);
  const caseBody = rod(nose.clone().addScaledVector(dir, 0.035), caseEnd, r, r * 1.04, seg(s, 12, 8), true);
  const cone = rod(nose, nose.clone().addScaledVector(dir, 0.035), 0.003, r, seg(s, 12, 8), true);
  const stick = rod(nose.clone().addScaledVector(dir, 0.05).add(side), back.clone().add(side), 0.006, 0.006, 5);
  const charred = rod(caseEnd.clone().addScaledVector(dir, -0.04), caseEnd.clone().addScaledVector(dir, 0.012), r * 1.06, r * 0.8, seg(s, 12, 8), true);
  // The ember in the burnt-open back of the case, facing back along it (a ring faces +y: turn +y onto dir).
  const g = ring(r * 0.2, r * 0.75, seg(s, 10, 6));
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir));
  g.translate(caseEnd.x + dir.x * 0.006, caseEnd.y + dir.y * 0.006, caseEnd.z + dir.z * 0.006);
  return [
    part(s.color, caseBody, cone),
    part(extra(s, 0, "#c9a877"), stick),
    part(extra(s, 1, "#2a221c"), charred),
    glowPart(extra(s, 2, "#ff8a3a"), g),
  ];
}

/** The bottle it went up from, wedged upright on the ridge: green glass, the neck blackened, soot down one side. */
function launchBottle(s: ShapeInput): Part[] {
  const [sx, h, sz] = s.size;
  const r = Math.min(sx, sz) / 2;
  const sides = seg(s, 12, 8);
  const body = lathe([[0, 0], [r * 0.9, 0], [r, 0.03], [r, h * 0.55], [r * 0.45, h * 0.75], [r * 0.32, h * 0.8], [r * 0.32, h * 0.9]], sides).translate(0, -h / 2, 0);
  const neck = lathe([[r * 0.32, h * 0.9], [r * 0.36, h * 0.96], [r * 0.3, h], [r * 0.22, h * 0.99]], sides).translate(0, -h / 2, 0);
  // Soot: the top of the neck, and a smear down the downhill side.
  const smear = block([0.004, h * 0.3, r * 0.7]).translate(r * 0.92, h * 0.12, 0);
  return [part(s.color, body), part(extra(s, 0, "#1d1a18"), neck), barePart(extra(s, 0, "#1d1a18"), smear)];
}

/** A scorch on the tiles where the rocket went up: a ragged black blot, browner round its edge. */
function scorch(s: ShapeInput): Part[] {
  const [sx, sy, sz] = s.size;
  const n = seg(s, 16, 10);
  const salt = s.rand() * 10;
  const blot = (k: number, y: number): THREE.BufferGeometry => {
    const pos: number[] = [0, y, 0];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const q = k * (0.75 + 0.25 * Math.sin(a * 3 + salt) * Math.cos(a * 5 - salt));
      pos.push(Math.cos(a) * q * sx / 2, y, Math.sin(a) * q * sz / 2);
    }
    const idx: number[] = [];
    for (let i = 1; i <= n; i++) idx.push(0, i + 1, i);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  return [barePart(extra(s, 0, "#4a3a30"), blot(1, -sy / 2 + 0.002)), barePart(s.color, blot(0.65, -sy / 2 + 0.004))];
}

/**
 * Smoke rising off a fire: a column of soft overlapping puffs from the box's floor, widening as it rises and leaning
 * downwind (+x) to the top of the box; lit warm low down. colors: low, middle, high.
 */
function plume(s: ShapeInput, count: number): Part[] {
  const [sx, sy, sz] = s.size;
  const n = seg(s, count, Math.max(4, Math.round(count / 2)));
  const cols = [extra(s, 0, "#9a7462"), extra(s, 1, s.color), extra(s, 2, mix(s.color, "#c8c4be", 0.4))];
  const groups: THREE.BufferGeometry[][] = [[], [], []];
  // One soft lumpy column (no seams between puffs to ink), rising and bending over downwind, widening as it goes, with
  // a few puffs breaking off its sides: a sheared column, never a cap.
  const rMax = Math.min(sz / 2, sx / 4.5);
  const salt = s.rand() * 10;
  const at = (t: number): V3 =>
    v3(-sx / 2 + rMax + (sx - 2 * rMax) * Math.pow(t, 1.8), -sy / 2 + rMax * 0.4 + (sy - rMax * 1.4) * Math.pow(t, 0.75), 0.15 * rMax * Math.sin(salt + t * 7));
  const radius = (t: number): number => rMax * (0.3 + 0.6 * t);
  const sides = seg(s, 9, 6);
  const ringAt = (t: number): V3[] => {
    const P = at(t);
    const T = at(Math.min(1, t + 0.01)).sub(at(Math.max(0, t - 0.01))).normalize();
    const W = v3(0, 0, 1).cross(T).normalize();
    const N = T.clone().cross(W).normalize();
    const r = radius(t);
    return Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      const q = r * (1 + 0.2 * Math.sin(a * 2 + t * 19 + salt) * Math.cos(a * 3 - t * 11));
      return P.clone().addScaledVector(W, Math.cos(a) * q).addScaledVector(N, Math.sin(a) * q);
    });
  };
  const rings = seg(s, 13, 7);
  const cuts = [0, 0.3, 0.7, 1];
  for (let b = 0; b < 3; b++) {
    const len = Math.max(2, Math.round(rings * (cuts[b + 1] - cuts[b])) + 1);
    const ts = Array.from({ length: len }, (_, i) => cuts[b] + ((cuts[b + 1] - cuts[b]) * i) / (len - 1));
    groups[b].push(loft(ts.map(ringAt), { start: b === 0, end: b === 2 }));
  }
  // Puffs breaking off: fewer low down, more up where it bends over, on the outside of the bend and downwind.
  const puffs = Math.round(n / 2.5);
  for (let i = 0; i < puffs; i++) {
    const t = 0.25 + 0.75 * Math.pow((i + 0.5) / puffs, 0.8);
    const r = radius(t) * (0.45 + s.rand() * 0.3);
    const c = at(t).add(v3((s.rand() - 0.2) * radius(t) * 0.9, (s.rand() - 0.3) * radius(t) * 0.8, (s.rand() - 0.5) * radius(t) * 1.2));
    groups[t < 0.3 ? 0 : t < 0.7 ? 1 : 2].push(blob(s, c, r, 0.8, 8));
  }
  return groups.flatMap((g, i) => (g.length ? [barePart(cols[i], ...g)] : []));
}

// ---------------------------------------------------------------- the truck through the fence

/** A fence post snapped at the foot and leaning over: the stump upright at the +x end, the post lying back to -x. */
function postLeaning(s: ShapeInput): Part[] {
  const [sx, sy, sz] = s.size;
  const w = Math.min(0.09, sz);
  const stumpH = Math.min(0.28, sy * 0.2);
  const base = v3(sx / 2 - w / 2, -sy / 2 + stumpH * 0.7, 0);
  const top = v3(-sx / 2 + w / 2, sy / 2 - w / 2, 0);
  const len = base.distanceTo(top);
  const post = roundBox([w, len, w], 0.008, 1);
  post.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), top.clone().sub(base).normalize()));
  post.translate((base.x + top.x) / 2, (base.y + top.y) / 2, 0);
  const stump = roundBox([w, stumpH, w], 0.006, 1).translate(sx / 2 - w / 2, -sy / 2 + stumpH / 2, 0);
  const slivers = Array.from({ length: 4 }, (_, i) =>
    block([0.012, 0.09 + s.rand() * 0.08, 0.014]).rotateZ(0.5 + s.rand() * 0.6).rotateY(s.rand() * 3)
      .translate(base.x - 0.02 + (s.rand() - 0.5) * 0.04, base.y + 0.02, (i - 1.5) * w * 0.3));
  return [part(s.color, post, stump), part(extra(s, 0, "#e0c898"), ...slivers)];
}

/** A fence rail broken off: a length along x, its +x end splintered. */
function railSnapped(s: ShapeInput): Part[] {
  const [sx, sy, sz] = s.size;
  const rail = block([sx * 0.88, sy, sz]).translate(-sx * 0.06, 0, 0);
  const slivers = Array.from({ length: 4 }, (_, i) =>
    block([sx * (0.1 + s.rand() * 0.08), sy * 0.22, sz * 0.3]).translate(sx * 0.44, (i - 1.5) * sy * 0.22, (s.rand() - 0.5) * sz * 0.4));
  return [part(s.color, rail), part(extra(s, 0, "#e0c898"), ...slivers)];
}

/**
 * A loose fence board, its +x end snapped off ragged. Flat when the box is no taller than a board is thick;
 * otherwise sloping up from the -x end on the floor of the box to the +x end at its top.
 */
function fenceBoard(s: ShapeInput): Part[] {
  const [sx, sy, sz] = s.size;
  const t = Math.min(0.018, sy);
  const a = v3(-sx / 2, -sy / 2 + t / 2, 0);
  const b = v3(sx / 2, sy / 2 - t / 2, 0);
  const len = a.distanceTo(b);
  const tilt = Math.atan2(b.y - a.y, b.x - a.x);
  const board = block([len * 0.94, t, sz]).translate(-len * 0.03, 0, 0);
  const teeth = Array.from({ length: 3 }, (_, i) => block([len * (0.04 + s.rand() * 0.05), t * 0.9, sz * 0.3]).translate(len * 0.47, 0, (i - 1) * sz * 0.32));
  const m = new THREE.Matrix4().makeRotationZ(tilt).setPosition(0, 0, 0);
  board.applyMatrix4(m);
  for (const g of teeth) g.applyMatrix4(m);
  return [part(s.color, board), part(extra(s, 0, "#d9c194"), ...teeth)];
}

/**
 * A fence panel knocked flat and driven over: its boards along x, the -x half pressed flat on the ground with tyre
 * mud across it, the +x half broken at the middle rail and kinked up to the top of the box. colors: rails, mud.
 */
function panelFolded(s: ShapeInput): Part[] {
  const [L, H, W] = s.size;
  const t = 0.02;
  const count = Math.max(6, Math.round(W / 0.17));
  const bw = W / count;
  const half = L / 2;
  const rise = Math.atan2(H - t * 2, half);
  const kinked = new THREE.Matrix4().makeRotationZ(rise);
  const flat: THREE.BufferGeometry[] = [];
  const up: THREE.BufferGeometry[] = [];
  const teeth: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const z = -W / 2 + bw * (i + 0.5);
    // Not quite in line: each board a little out of true, one or two short where they split.
    const j = (s.rand() - 0.5) * 0.04;
    flat.push(block([half * (0.96 + s.rand() * 0.04), t, bw - 0.014]).translate(-half / 2 + j, -H / 2 + t / 2, z));
    const l2 = (half / Math.cos(rise)) * (0.8 + s.rand() * 0.2);
    const g = block([l2, t, bw - 0.014]).translate(l2 / 2, 0, 0);
    g.applyMatrix4(kinked);
    up.push(g.translate(0.01, -H / 2 + t, z));
    if (i % 2 === 0) teeth.push(block([0.06, t * 0.8, bw * 0.4]).rotateZ(0.6).translate(0.02, -H / 2 + t * 2, z));
  }
  const rail = (x: number, k: THREE.Matrix4 | null): THREE.BufferGeometry => {
    const g = block([0.09, 0.04, W * 0.98]).translate(x, t + 0.02, 0);
    if (k) g.applyMatrix4(k);
    return g.translate(0, -H / 2, 0);
  };
  // Under the wheels (the truck's track is nearly the panel's width).
  const mud = [-0.44, 0.44].map((k) => block([half * 0.9, 0.004, 0.2]).translate(-half / 2, -H / 2 + t + 0.002, k * W));
  return [
    part(s.color, ...flat, ...up),
    part(extra(s, 0, tone(s.color, 0.78)), rail(-half * 0.6, null), rail(half * 0.6, kinked)),
    part(extra(s, 2, "#e0c898"), ...teeth),
    barePart(extra(s, 1, "#3b2f24"), ...mud),
  ];
}

/** Splinters and chips of fence board flung into the air, every way, through the box. colors: weathered wood. */
function splinterBurst(s: ShapeInput): Part[] {
  const [sx, sy, sz] = s.size;
  const raw: THREE.BufferGeometry[] = [];
  const old: THREE.BufferGeometry[] = [];
  const n = seg(s, 9, 6);
  for (let i = 0; i < n; i++) {
    const l = 0.05 + s.rand() * 0.14;
    const g = block([l, 0.008 + s.rand() * 0.006, 0.012 + s.rand() * 0.02]);
    g.rotateX(s.rand() * 3).rotateY(s.rand() * 3).rotateZ(s.rand() * 3);
    g.translate((s.rand() - 0.5) * (sx - l), (s.rand() - 0.5) * (sy - l), (s.rand() - 0.5) * (sz - l));
    (i % 3 === 0 ? old : raw).push(g);
  }
  return [part(s.color, ...raw), part(extra(s, 0, "#7a6248"), ...old)];
}

/** A tyre rut along x: a groove of churned mud with torn turf (or pushed-up gravel) lips either side. colors: lips. */
function rut(s: ShapeInput): Part[] {
  const [sx, sy, sz] = s.size;
  const groove = block([sx, 0.004, sz * 0.62]).translate(0, -sy / 2 + 0.003, 0);
  // (Plain blocks: a dozen of these lie in the lawn and the drive, and they are seen from standing height.)
  const lips = [-1, 1].map((k) => block([sx * 0.98, Math.max(0.008, sy * 0.8), sz * 0.2]).translate(0, -sy / 2 + Math.max(0.008, sy * 0.8) / 2, k * sz * 0.38));
  return [barePart(s.color, groove), barePart(extra(s, 0, "#56663a"), ...lips)];
}

/** A cab's back wall with the rear window open (no glass): a panel below, posts each side, a band above. Thin across x. */
function cabBackOpen(s: ShapeInput): Part[] {
  const [t, h, W] = s.size;
  const wh = Math.min(0.42, h * 0.3);
  const ww = W * 0.62;
  const wy = h / 2 - wh / 2 - 0.12;
  const below = h / 2 + wy - wh / 2;
  const r = Math.min(0.02, t * 0.4);
  const panel = roundBox([t, below, W], r, 1).translate(0, -h / 2 + below / 2, 0);
  const band = roundBox([t, h / 2 - (wy + wh / 2), W], r, 1).translate(0, (h / 2 + wy + wh / 2) / 2, 0);
  const posts = [-1, 1].map((k) => roundBox([t, wh + 0.02, (W - ww) / 2], r, 1).translate(0, wy, k * (W / 2 - (W - ww) / 4)));
  const seal = [-1, 1].flatMap((k) => [
    block([t + 0.012, 0.025, ww]).translate(0, wy + k * (wh / 2 - 0.012), 0),
    block([t + 0.012, wh, 0.025]).translate(0, wy, k * (ww / 2 - 0.012)),
  ]);
  return [part(s.color, panel, band, ...posts), part(extra(s, 0, "#1c1b1a"), ...seal)];
}

/** A lamp lens lit (a tail light, a reversing light): a rounded block of its own light. */
function lampLit(s: ShapeInput): Part[] {
  return [glowPart(s.color, roundBox(s.size, Math.min(0.015, Math.min(...s.size) * 0.4), 1))];
}

/**
 * Water running off a soaked hem or cuff, drawn as a picture-book draws it: a fat drop swelling at the top of the box,
 * two drawn-out drops falling below it, each longer than it is wide and fattest at its lower end (the rings where it
 * lands are the "ripples" shape). Blue, not white, so it is water and not a bead or a pill. Four-sided: too small for
 * roundness to show. colors: the light catching the top drop's front.
 */
function dripFall(s: ShapeInput): Part[] {
  const [, Y] = s.size;
  const r = s.rand;
  const sides = 4;
  const body: THREE.BufferGeometry[] = [];
  const glint: THREE.BufferGeometry[] = [];
  /** A drop pointed at the top and round below, `len` long, `w` across, its middle at height y. */
  const drop = (x: number, y: number, z: number, w: number, len: number): void => {
    const h = len / 2;
    body.push(lathe([[0, -h], [w, -h + w * 0.9], [w * 0.4, -h + len * 0.6], [0, h]], sides).translate(x, y, z));
    if (!glint.length) glint.push(ball([w * 0.28, w * 0.5, w * 0.2], 3).translate(x - w * 0.3, y - h + w * 1.1, z + w * 0.75));
  };
  const top = Y / 2;
  // Swelling at the hem.
  drop(0, top - 0.02, 0, 0.011, 0.04);
  // The stream: drops drawn out by the fall, longer the further they have fallen.
  const n = 2;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.55 + (r() - 0.5) * 0.3) / (n + 0.3);
    const len = 0.03 + t * 0.05;
    drop((r() - 0.5) * 0.01, top - 0.05 - t * (Y - 0.1), (r() - 0.5) * 0.01, 0.008 + 0.002 * t, len);
  }
  return [barePart(s.color, ...body), barePart(extra(s, 0, "#eef6fb"), ...glint)];
}

/** Rings spreading on a puddle where drops land (thin along y): two or three pale rings, lying flat at the bottom. */
function ripples(s: ShapeInput): Part[] {
  const [X, Y, Z] = s.size;
  const n = Math.min(3, Math.max(2, Math.round(X / 0.12)));
  const gs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const k = (i + 1) / n;
    const w = 0.006 + 0.003 * (1 - k);
    gs.push(ring(1 - w / ((X / 2) * k), 1, seg(s, 10, 8)).scale((X / 2) * k, 1, (Z / 2) * k).translate(0, -Y / 2 + 0.0008 + i * 0.0002, 0));
  }
  return [barePart(s.color, ...gs)];
}

export const SMOKE: Record<string, Shape> = {
  /** Water running off a soaked hem: a swelling drop, a broken stream, a splash at the floor. colors: glints. */
  "drip-fall": dripFall,
  /** Rings spreading on a puddle (thin along y). */
  ripples,
  /**
   * A firework rocket's smoke trail, just after it came down: one continuous swept tube along an arc from the old end
   * (-x, high, drifted towards +z) over a crest to the fresh end (+x, low), thin and warm-lit there, wide, pale and
   * breaking into puffs towards the old end. Never inked. The box is laid out by TRAIL (above).
   */
  "rocket-trail": (s) => rocketTrail(s, 0),
  /** The same, a minute later: wider and softer all along. */
  "rocket-trail-older": (s) => rocketTrail(s, 1),
  /** The same, long after: a broad broken haze along the upper arc only. */
  "rocket-trail-faded": (s) => rocketTrail(s, 2),
  /** Sparks falling: glowing streaks, hot heads, through the box. colors: heads. */
  "rocket-sparks": sparks,
  /** The rocket's stick and spent case, come down nose first (case at the low +x end). colors: stick, char, ember. */
  "rocket-spent": rocketSpent,
  /** A glass bottle a rocket was launched from, its neck sooted. colors: soot. */
  "launch-bottle": launchBottle,
  /** A ragged scorch lying flat at the bottom of the box. colors: brown edge. */
  "launch-scorch": scorch,
  /** A column of smoke off a fire, leaning to +x as it rises. colors: low (lit), middle, high. */
  "smoke-plume": (s) => plume(s, 14),
  /** A thin wisp of smoke off something smouldering. colors: low, middle, high. */
  "smoke-wisp": (s) => plume(s, 6),
  /** A fence post snapped at the foot, leaning from the stump (+x) back to its top (-x). colors: splinters. */
  "post-leaning": postLeaning,
  /** A fence rail broken off, its +x end splintered. colors: splinters. */
  "rail-snapped": railSnapped,
  /** A loose fence board, the +x end snapped; sloping up to +x if the box is taller than a board. colors: raw wood. */
  "fence-board": fenceBoard,
  /** A fence panel flattened and driven over, its +x half kinked up. colors: rails, mud, splinters. */
  "panel-folded": panelFolded,
  /** Splinters and chips flying through the air. colors: weathered wood. */
  "splinter-burst": splinterBurst,
  /** A tyre rut along x in a lawn: mud groove, turf lips, tread bars. colors: turf, tread. */
  rut,
  /** A cab's back wall, the rear window open. Thin across x. colors: seal. */
  "cab-back-open": cabBackOpen,
  /** A lamp lit: a rounded block of its own light. */
  "lamp-lit": lampLit,
};
