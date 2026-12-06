import * as THREE from "three";
import { ball, barePart, block, extra, glowPart, lathe, part, ring, rod, roundBox, seg, v3, veilPart, type Part, type Shape, type ShapeInput, type V3 } from "./model";

// Shapes for the big night (chapter5.ts, and what it leaves behind in chapter6.ts and present.ts): the firework
// rocket's smoke trail from the roof ridge to the pergola, what launched it and what is left of it, smoke off the
// fire; and the truck reversing in through the side fence (the broken fence, the ruts, the lamps).
//
// Smoke is drawn as crossed, tapered layer-1 translucent veils (veilPart): drawn after the ink pass with no depth
// write, so it never takes outlines, never turns solid under local lamps, and reads as drifting vapour.

/** A colour a little darker (k < 1) or lighter. */
function tone(hex: string, k: number): string {
  return `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
}

/** A colour part of the way (k) towards another. */
function mix(a: string, b: string, k: number): string {
  return `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
}

/**
 * A tapered translucent ribbon swept along a 3D curve `pts(t)` (`t` in 0..1), pinching cleanly to zero width at both
 * ends so overlapping bands blend seamlessly without hard edges.
 */
function veilRibbon(pts: (t: number) => V3, width: (t: number) => number, steps: number, angle: number, twist = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const P = pts(t);
    const T = pts(Math.min(1, t + 0.01)).sub(pts(Math.max(0, t - 0.01)));
    if (T.lengthSq() < 1e-8) T.set(1, 0, 0);
    else T.normalize();
    const ref = Math.abs(T.z) < 0.85 ? v3(0, 0, 1) : v3(0, 1, 0);
    const U = ref.cross(T).normalize();
    const V = T.clone().cross(U).normalize();
    const a = angle + twist * t;
    const dir = U.multiplyScalar(Math.cos(a)).addScaledVector(V, Math.sin(a));
    const env = Math.sin(Math.pow(t, 0.78) * Math.PI);
    const hw = Math.max(0, width(t) * env);
    pos.push(P.x - dir.x * hw, P.y - dir.y * hw, P.z - dir.z * hw, P.x + dir.x * hw, P.y + dir.y * hw, P.z + dir.z * hw);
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

  /** Two crossed translucent ribbons along `[u0, u1]` with gentle curl undulation (no sharp twists). */
  const band = (u0: number, u1: number, scale: number, steps: number, phase: number, drift = 0): THREE.BufferGeometry[] => {
    const pts = (t: number): V3 => {
      const u = u0 + (u1 - u0) * t;
      const p = at(u);
      const s0 = Math.sin(t * Math.PI);
      const curl = 0.035 + drift;
      p.y += curl * s0 * Math.sin(phase + u * 18);
      p.z += curl * s0 * Math.cos(phase * 1.3 + u * 15);
      return p;
    };
    const w = (t: number): number => Math.max(0.06, radius(u0 + (u1 - u0) * t)) * scale;
    return [
      veilRibbon(pts, w, steps, phase, 0.25),
      veilRibbon(pts, w, steps, phase + Math.PI / 2, -0.25),
    ];
  };

  const parts: Part[] = [];
  if (age === 0) {
    // Just now: thin warm-lit tail curling into the pergola, continuous moonlit arc overhead, softer dispersing wisps
    // back to the launch bottle on the roof ridge.
    const sLow = seg(s, 14, 8);
    const sMid = seg(s, 18, 10);
    const sTop = seg(s, 14, 8);
    parts.push(
      veilPart("#f4d0a4", 0.26, ...band(0.66, 1.0, 1.35, sLow, salt, 0.02)),
      veilPart("#d8b99a", 0.16, ...band(0.62, 1.0, 2.3, sLow, salt + 0.75, 0.07)),
      veilPart("#c6d2e2", 0.23, ...band(0.24, 0.80, 1.15, sMid, salt + 0.3, 0.04)),
      veilPart("#98acc4", 0.14, ...band(0.20, 0.82, 1.85, sMid, salt + 1.1, 0.14)),
      veilPart("#b2c2d8", 0.18, ...band(0.0, 0.38, 1.05, sTop, salt + 0.6, 0.08)),
      veilPart("#8c9fb8", 0.12, ...band(0.02, 0.26, 1.75, seg(s, 10, 6), salt + 1.4, 0.20), ...band(0.16, 0.42, 1.7, seg(s, 10, 6), salt + 2.3, 0.18)),
    );
  } else if (age === 1) {
    // A minute on: wider, softer, more drifted, breaking gently along the upper arc.
    const sLow = seg(s, 12, 7);
    const sMid = seg(s, 16, 9);
    const sTop = seg(s, 12, 7);
    parts.push(
      veilPart("#dfbfa0", 0.19, ...band(0.66, 0.98, 1.4, sLow, salt, 0.06)),
      veilPart("#c0a894", 0.12, ...band(0.62, 0.98, 2.2, sLow, salt + 0.8, 0.12)),
      veilPart("#b6c4d8", 0.17, ...band(0.26, 0.78, 1.25, sMid, salt + 0.35, 0.12)),
      veilPart("#8e9fb8", 0.11, ...band(0.22, 0.80, 1.95, sMid, salt + 1.15, 0.20)),
      veilPart("#9eb0c8", 0.13, ...band(0.05, 0.34, 1.25, sTop, salt + 0.7, 0.18)),
      veilPart("#7f92ac", 0.09, ...band(0.08, 0.28, 1.9, seg(s, 10, 6), salt + 1.7, 0.24), ...band(0.20, 0.44, 1.85, seg(s, 10, 6), salt + 2.5, 0.22)),
    );
  } else {
    // Long after (m11): only a broad pale broken haze high along the upper arc, the low end gone.
    const sHaze = seg(s, 10, 6);
    parts.push(
      veilPart("#a4b4cc", 0.11, ...band(0.12, 0.38, 1.15, sHaze, salt + 0.2, 0.18), ...band(0.32, 0.60, 1.1, sHaze, salt + 1.3, 0.20)),
      veilPart("#8294ae", 0.07, ...band(0.10, 0.44, 1.8, sHaze, salt + 0.9, 0.26), ...band(0.36, 0.64, 1.75, sHaze, salt + 2.1, 0.24)),
    );
  }
  return parts;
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
 * Smoke rising off a fire: layered translucent crossed smoke veils rising from the box's floor, widening and bending
 * downwind (+x) as they lift; lit warm low down, grading to pale drifting haze above. colors: low, middle, high.
 */
function plume(s: ShapeInput, count: number): Part[] {
  const [sx, sy, sz] = s.size;
  const cols = [
    mix(extra(s, 0, "#9a7462"), "#e0a87e", 0.35),
    mix(extra(s, 1, s.color), "#c2beb8", 0.25),
    extra(s, 2, mix(s.color, "#d0ccc6", 0.45)),
  ];
  const rMax = Math.min(sz / 2, sx / 4.2);
  const salt = s.rand() * 10;
  const at = (t: number): V3 =>
    v3(-sx / 2 + rMax + (sx - 2 * rMax) * Math.pow(t, 1.75), -sy / 2 + rMax * 0.2 + (sy - rMax * 0.8) * Math.pow(t, 0.78), 0.18 * rMax * Math.sin(salt + t * 6.5));
  const radius = (t: number): number => rMax * (0.38 + 0.72 * t);
  const steps = seg(s, Math.max(10, count), 7);
  const ribbon = (t0: number, t1: number, scale: number, phase: number, drift = 0): THREE.BufferGeometry[] => {
    const pts = (u: number): V3 => {
      const t = t0 + (t1 - t0) * u;
      const p = at(t);
      if (drift) {
        const s0 = Math.sin(u * Math.PI);
        p.x += drift * s0 * Math.cos(phase + u * 2.4);
        p.z += drift * s0 * Math.sin(phase * 1.4 + u * 2.6);
      }
      return p;
    };
    const w = (u: number): number => radius(t0 + (t1 - t0) * u) * scale;
    // Aligned orthogonal planes (like cooking-smoke) keep a soft silhouette from every viewing angle.
    return [
      veilRibbon(pts, w, steps, salt, 0),
      veilRibbon(pts, w, steps, salt + Math.PI / 2, 0),
    ];
  };
  return [
    veilPart(cols[0], 0.24, ...ribbon(0.0, 0.48, 0.9, salt)),
    veilPart(cols[0], 0.12, ...ribbon(0.02, 0.54, 1.3, salt + 0.7, rMax * 0.08)),
    veilPart(cols[1], 0.20, ...ribbon(0.20, 0.82, 1.0, salt + 0.4, rMax * 0.06)),
    veilPart(cols[1], 0.11, ...ribbon(0.24, 0.86, 1.4, salt + 1.1, rMax * 0.11)),
    veilPart(cols[2], 0.14, ...ribbon(0.46, 0.96, 1.05, salt + 0.8, rMax * 0.09)),
    veilPart(cols[2], 0.08, ...ribbon(0.52, 0.98, 1.4, salt + 1.8, rMax * 0.13)),
  ];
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
