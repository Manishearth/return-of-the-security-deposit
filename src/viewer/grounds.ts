import * as THREE from "three";
import { grow } from "../game/enlarge";
import type { Prop } from "../game/types";
import { V, seeded, worldUV, type Batch, type Batches } from "./build";
import type { Kit } from "./card";
import { Clear, dot, foliage, leafy, lobes, lying, upright, type Life } from "./planting";

// The grounds round the house, and the neighbourhood beyond them.
//
// Garden dressing is paint: copings on the brick walls, posts and capping on
// the fences, edging round the path and the bed, a grass verge by the kerb.
// Every piece lies flat on a surface that is already there, a hair proud of
// it, and takes no taps, so no wall grows and no sightline changes.
//
// The backdrop is flat cards: rows of houses (walls, roofs, chimneys) in two
// hazy tones at street distance, hedges and a few trees on the boundaries.

const LIFT = 0.006;

interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

function boxOf(p: Prop): Box {
  const [x, y, z] = p.position;
  const [sx, sy, sz] = p.size;
  const t = Math.round(((p.turn ?? 0) % 180) / 90) % 2 === 1;
  const [hx, hz] = t ? [sz / 2, sx / 2] : [sx / 2, sz / 2];
  return { x0: x - hx, x1: x + hx, y0: y - sy / 2, y1: y + sy / 2, z0: z - hz, z1: z + hz };
}

export interface GroundParts extends Life {
  kit: Kit;
  batches: Batches;
  props: Prop[];
}

export function dressGrounds(life: GroundParts): void {
  const { kit, batches, props, garden } = life;
  const mat = (color: string, extra: { slot?: "wall-brick"; bright?: number } = {}): Batch =>
    batches.get(kit.mat({ color, outdoor: true, offset: 2, ...extra }));
  const uv = worldUV(undefined);
  const find = (id: string): Box | null => {
    const p = props.find((q) => q.id === id && !q.turn);
    return p ? boxOf(p) : null;
  };

  /** Flat paint on the top of a box and a band down each long side under it. */
  const cap = (b: Box, batch: Batch, band: number): void => {
    const y = b.y1 + LIFT;
    const [x0, x1, z0, z1] = [b.x0 - LIFT, b.x1 + LIFT, b.z0 - LIFT, b.z1 + LIFT];
    batches.quad(batch, V(x0, y, z0), V(0, 0, z1 - z0), V(x1 - x0, 0, 0), V(0, 1, 0), uv);
    const along = b.x1 - b.x0 > b.z1 - b.z0;
    if (along) {
      batches.quad(batch, V(x0, b.y1 - band, z1), V(x1 - x0, 0, 0), V(0, band + LIFT, 0), V(0, 0, 1), uv);
      batches.quad(batch, V(x1, b.y1 - band, z0), V(x0 - x1, 0, 0), V(0, band + LIFT, 0), V(0, 0, -1), uv);
    } else {
      batches.quad(batch, V(x1, b.y1 - band, z1), V(0, 0, z0 - z1), V(0, band + LIFT, 0), V(1, 0, 0), uv);
      batches.quad(batch, V(x0, b.y1 - band, z0), V(0, 0, z1 - z0), V(0, band + LIFT, 0), V(-1, 0, 0), uv);
    }
  };

  // ---- copings on the brick walls ----
  const coping = mat("#bdb6a8");
  for (const id of ["wall-n", "wall-w", "front-wall-w", "front-wall-e"]) {
    const b = find(id);
    if (b) cap(b, coping, 0.05);
  }

  // ---- fences: a post every couple of metres, and a capping rail ----
  const post = mat("#827f74");
  const capping = mat("#989589");
  for (const id of ["fence-e", "side-fence-n", "side-fence-s", "side-gate"]) {
    const b = find(id);
    if (!b) continue;
    cap(b, capping, 0.045);
    if (id === "side-gate") continue;
    const len = b.z1 - b.z0;
    const n = Math.max(1, Math.round(len / 1.8));
    for (let i = 0; i <= n; i++) {
      const z = Math.min(b.z1 - 0.05, Math.max(b.z0 + 0.05, b.z0 + (len * i) / n));
      for (const [x, s] of [[b.x0 - LIFT, -1], [b.x1 + LIFT, 1]] as const) {
        batches.quad(post, V(x, b.y0, z - s * 0.05), V(0, 0, s * 0.1), V(0, b.y1 - 0.045 - b.y0, 0), V(s, 0, 0), uv);
      }
    }
  }

  // ---- the front path's edging, in rope-top tiles on the lawn either side ----
  const edge = mat("#a6a397");
  const path = find("path");
  if (path) {
    const y = path.y1 + LIFT;
    for (const x of [path.x0 - 0.06, path.x1]) batches.quad(edge, V(x, y, path.z0), V(0, 0, path.z1 - path.z0), V(0.06, 0, 0), V(0, 1, 0), uv);
  }

  // ---- the flowerbed: a brick edge round its top, and a cut edge in the lawn ----
  const bed = find("bed");
  if (bed) {
    const y = bed.y1 + LIFT;
    const w = 0.07;
    const { x0, x1, z0, z1 } = bed;
    batches.quad(edge, V(x0, y, z0), V(0, 0, w), V(x1 - x0, 0, 0), V(0, 1, 0), uv);
    batches.quad(edge, V(x0, y, z1 - w), V(0, 0, w), V(x1 - x0, 0, 0), V(0, 1, 0), uv);
    batches.quad(edge, V(x0, y, z0), V(0, 0, z1 - z0), V(w, 0, 0), V(0, 1, 0), uv);
    batches.quad(edge, V(x1 - w, y, z0), V(0, 0, z1 - z0), V(w, 0, 0), V(0, 1, 0), uv);
    const side = mat("#7d5444");
    batches.quad(side, V(x0, bed.y0, z1 + LIFT), V(x1 - x0, 0, 0), V(0, bed.y1 - bed.y0, 0), V(0, 0, 1), uv);
    batches.quad(side, V(x1, bed.y0, z0 - LIFT), V(x0 - x1, 0, 0), V(0, bed.y1 - bed.y0, 0), V(0, 0, -1), uv);
    batches.quad(side, V(x1 + LIFT, bed.y0, z1), V(0, 0, z0 - z1), V(0, bed.y1 - bed.y0, 0), V(1, 0, 0), uv);
    batches.quad(side, V(x0 - LIFT, bed.y0, z0), V(0, 0, z1 - z0), V(0, bed.y1 - bed.y0, 0), V(-1, 0, 0), uv);
  }

  // ---- planting against the boundary walls and the blank house walls round the nook ----
  // Shrubs as cut cards in two or three layers, the nearest 14 cm off the wall (closer than the player gets: they are
  // never walked into), sized and coloured by the season, flowering (round dots) from mid-May; scruffy and grey in
  // the vacant present. Never where a figure or a loose prop of the scene stands, never in the flowerbed, never on
  // the side fence or the drive (the fire night's truck comes through there).
  const clear = new Clear(props, life.figures, life.indoor);
  const tone = foliage(garden);
  const back = batches.get(leafy(kit, tone.back));
  const fore = batches.get(leafy(kit, tone.front));
  const rnd = seeded(31);
  const g = (v: number): number => grow(v);
  /** A run of shrubs along a wall face from (ax, az) to (bx, bz), facing n (into the garden). */
  const shrubs = (ax: number, az: number, bx: number, bz: number, n: THREE.Vector3, tall = 1): void => {
    const len = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / len;
    const uz = (bz - az) / len;
    // Cards run along up x n; start each at the end of its span in that direction.
    const along = V(0, 1, 0).cross(n);
    const flip = along.x * ux + along.z * uz < 0;
    for (let s = rnd() * 0.6; s < len - 0.6; ) {
      const w = Math.min(len - s, 0.8 + rnd() * 0.8);
      const gap = 0.15 + rnd() * (garden.vacant ? 1.4 : 0.9);
      const [x0, z0] = [ax + ux * s, az + uz * s];
      const [x1, z1] = [ax + ux * (s + w), az + uz * (s + w)];
      s += w + gap;
      if (!clear.ok(x0 + n.x * 0.05, z0 + n.z * 0.05, x1 + n.x * 0.3, z1 + n.z * 0.3)) continue;
      const h = tall * (garden.vacant ? 0.45 + rnd() * 0.25 : (0.45 + 0.5 * garden.growth) * (0.8 + rnd() * 0.4));
      const [sx, sz] = flip ? [x1, z1] : [x0, z0];
      const at = (d: number, inset: number): THREE.Vector3 => V(sx + (flip ? -ux : ux) * inset + n.x * d, 0, sz + (flip ? -uz : uz) * inset + n.z * d);
      // Several lobes to a card, so a bush reads as a mound of growth rather than one rounded slab.
      upright(batches, back, lobes(w, h, rnd, Math.max(3, Math.round(w / 0.28))), at(0.035, 0), n);
      const fw = w * (0.55 + rnd() * 0.2);
      upright(batches, fore, lobes(fw, h * 0.68, rnd, Math.max(2, Math.round(fw / 0.25))), at(0.1, (w - fw) * rnd()), n);
      if (w > 1.1) upright(batches, back, lobes(w * 0.35, h * 0.45, rnd, 2), at(0.14, w * 0.6), n);
      // Flowers: a few pale dots in April's blossom, more from mid-May, most in June.
      const k = tone.dots.length ? Math.round((garden.growth < 0.35 ? 2 : 2 + 10 * garden.growth) * w) : 0;
      for (let i = 0; i < k; i++) {
        const d = batches.get(leafy(kit, tone.dots[i % tone.dots.length], false));
        upright(batches, d, dot(0, 0, 0.03 + rnd() * 0.015), at(0.105 + (i % 3) * 0.004, 0.08 + rnd() * (fw - 0.16)).add(V(0, h * (0.2 + rnd() * 0.42), 0)), n, 2);
      }
    }
  };
  const fw = find("front-wall-w");
  if (fw) shrubs(fw.x0 + 0.4, fw.z0 - LIFT, fw.x1 - 0.3, fw.z0 - LIFT, V(0, 0, -1));
  const fe = find("front-wall-e");
  if (fe) shrubs(fe.x0 + 0.3, fe.z0 - LIFT, fe.x1 - 0.5, fe.z0 - LIFT, V(0, 0, -1));
  const ww = find("wall-w");
  if (ww) shrubs(ww.x1 + LIFT, g(15.4), ww.x1 + LIFT, g(-3), V(1, 0, 0), 1.15);
  const wn = find("wall-n");
  // Along the back wall: east of the shed (and of what is left behind it), well short of the side fence and the drive.
  if (wn) shrubs(g(0.5), wn.z1 + LIFT, g(8.2), wn.z1 + LIFT, V(0, 0, 1), 1.2);
  // The nook west of the pantry room: its blank west wall, and the dining room's front beside it.
  shrubs(g(0) - 0.05 - LIFT, g(5) + 0.4, g(0) - 0.05 - LIFT, g(10) - 0.3, V(-1, 0, 0), 0.9);
  shrubs(g(-2) + 0.3, g(5) + 0.05 + LIFT, g(0) - 0.35, g(5) + 0.05 + LIFT, V(0, 0, 1), 0.9);

  // ---- the vacant present: weeds come up along the front path's edges, small low tufts ----
  if (garden.vacant && path) {
    for (let i = 0; i < 18; i++) {
      const west = i % 2 === 0;
      const x = west ? path.x0 + 0.03 : path.x1 - 0.03;
      const z = path.z0 + 0.2 + rnd() * (path.z1 - path.z0 - 0.4);
      const w = 0.12 + rnd() * 0.14;
      const tuft = lobes(w, w * (0.6 + rnd() * 0.5), rnd, 3);
      // Two crossed cards, so a tuft has body from any side; each stands on the slab's top.
      upright(batches, fore, tuft, V(x, path.y1, z - w / 2), V(west ? 1 : -1, 0, 0));
      upright(batches, back, tuft, V(x - w / 2, path.y1, z), V(0, 0, 1));
    }
  }

  // ---- after rain: puddles in the low spots, flat, a little of the sky in them ----
  if (garden.wet) {
    const water = batches.get(kit.mat({ color: "#66727a", outdoor: true, offset: 2 }));
    const sheen = batches.get(kit.mat({ color: "#9aa6ac", outdoor: true, offset: 2 }));
    const spots: [number, number, number][] = [
      [g(6.4), g(-3.6), 0.5], [g(8.6), g(-3.4), 0.4], [g(1.0), g(-6.0), 0.45], [g(3.6), g(-5.2), 0.4],
      [g(-3.6), g(-6.5), 0.5], [g(6.8), g(-8.6), 0.55], [g(-3.4), g(2.4), 0.45], [g(-3.0), g(7.6), 0.4],
      [g(4.1), g(13.2), 0.35], [g(4.0), g(15.1), 0.3],
    ];
    for (const [x, z, r] of spots) {
      if (!clear.ok(x - r, z - r, x + r, z + r, 0.5, 2)) continue;
      const shape = [dot(0, 0, r), dot(r * 0.9, r * 0.2, r * 0.75), dot(-r * 0.7, -r * 0.3, r * 0.65)];
      const turn = rnd() * 6;
      lying(batches, water, shape, x, 0.016, z, turn);
      lying(batches, sheen, [dot(r * 0.25, r * 0.15, r * 0.35)], x, 0.0175, z, turn);
    }
  }

  // ---- the street: a grass verge along the kerb, and the kerb's top dressed ----
  const kerb = find("kerb");
  if (kerb) {
    const verge = batches.get(kit.mat({ slot: "ground-lawn", outdoor: true, offset: 2, bright: 0.92 }));
    const lawnUV = worldUV("ground-lawn");
    const y = LIFT;
    // Broken where the drive crosses to the road.
    const runs = [[kerb.x0, grow(9.4)], [grow(12.6), kerb.x1]];
    for (const [a, b] of runs) batches.quad(verge, V(a, y, kerb.z0 - 0.62), V(0, 0, 0.6), V(b - a, 0, 0), V(0, 1, 0), lawnUV);
    batches.quad(mat("#c3beb2"), V(kerb.x0, kerb.y1 + LIFT, kerb.z0), V(0, 0, kerb.z1 - kerb.z0), V(kerb.x1 - kerb.x0, 0, 0), V(0, 1, 0), uv);
  }
}

// ---------------------------------------------------------------------------
// The backdrop

/** A card standing on the line from (ax, az) to (bx, bz): local x along it, y up. */
function card(b: Batches, batch: Batch, shape: THREE.Shape, ax: number, az: number, bx: number, bz: number): void {
  const len = Math.hypot(bx - ax, bz - az);
  const dx = (bx - ax) / len;
  const dz = (bz - az) / len;
  const m = new THREE.Matrix4().set(dx, 0, -dz, ax, 0, 1, 0, 0, dz, 0, dx, az, 0, 0, 0, 1);
  const g = new THREE.ShapeGeometry(shape, 2);
  b.geometry(batch, g, m, worldUV(undefined));
  g.dispose();
}

function rect(x0: number, y0: number, x1: number, y1: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(x0, y0);
  s.lineTo(x1, y0);
  s.lineTo(x1, y1);
  s.lineTo(x0, y1);
  s.lineTo(x0, y0);
  return s;
}

interface Row {
  /** From (ax, az) to (bx, bz); houses are laid along it. */
  a: [number, number];
  b: [number, number];
  /** Seen front-on (ridge along the row) or end-on (gables to the street). */
  gables: boolean;
  /** Stretches of the row left empty (a road running through), as distances along it. */
  gaps?: [number, number][];
}

export function backdrop(kit: Kit, batches: Batches, tones: [near: string, far: string]): void {
  const rnd = seeded(11);
  const side = THREE.DoubleSide;
  const tone = (c: string, k: number): string => "#" + new THREE.Color(c).multiplyScalar(k).getHexString();
  const [nearC, farC] = tones;
  const walls = [batches.get(kit.mat({ color: nearC, outdoor: true, side })), batches.get(kit.mat({ color: farC, outdoor: true, side }))];
  const roofs = [batches.get(kit.mat({ color: tone(nearC, 0.8), outdoor: true, side })), batches.get(kit.mat({ color: tone(farC, 0.88), outdoor: true, side }))];
  const green = batches.get(kit.mat({ color: tone(nearC, 0.86), outdoor: true, side }));

  /** One row of houses: pairs of semis with gaps between, wall and roof as separate cards. */
  const row = (r: Row, depth: 0 | 1): void => {
    // The lines are on the plan, grown with the house (src/game/enlarge.ts); the houses on them keep their size.
    const [ax, az] = r.a.map((v) => grow(v));
    const [bx, bz] = r.b.map((v) => grow(v));
    const len = Math.hypot(bx - ax, bz - az);
    let x = rnd() * 3;
    while (x < len) {
      const w = r.gables ? 6.5 + rnd() * 1.5 : 9.5 + rnd() * 2.5;
      const x1 = x + w;
      if (x1 > len) break;
      if (r.gaps?.some(([g0, g1]) => x1 > grow(g0) && x < grow(g1))) {
        x += 2;
        continue;
      }
      const eave = 5 + rnd() * 0.6;
      const rise = r.gables ? w * (0.38 + rnd() * 0.08) : 2.4 + rnd() * 0.8;
      const ridge = eave + rise;
      card(batches, walls[depth], rect(x, 0, x1, eave), ax, az, bx, bz);
      const roof = new THREE.Shape();
      const o = 0.25;
      roof.moveTo(x - o, eave);
      roof.lineTo(x1 + o, eave);
      if (r.gables) {
        // A gable end: the roof is a triangle, with the chimney stack on the slope near the apex.
        roof.lineTo(x + w / 2, ridge + 0.1);
        roof.lineTo(x - o, eave);
        card(batches, roofs[depth], roof, ax, az, bx, bz);
        const cx = x + w * 0.62;
        const cy = eave + (rise * (x1 - cx)) / (w / 2) - 0.4;
        card(batches, roofs[depth], rect(cx, cy, cx + 0.6, ridge + 0.9), ax, az, bx, bz);
      } else {
        // Front-on: hipped or plain, a stack at each end of the ridge and one on the party wall.
        const hip = rnd() < 0.5 ? rise * 0.9 : 0;
        roof.lineTo(x1 - hip, ridge);
        roof.lineTo(x + hip, ridge);
        roof.lineTo(x - o, eave);
        card(batches, roofs[depth], roof, ax, az, bx, bz);
        const stacks = hip ? [x + w / 2 - 0.35] : [x + 0.35, x + w / 2 - 0.35, x1 - 1.05];
        for (const c of stacks) card(batches, roofs[depth], rect(c, ridge - 0.3, c + 0.7, ridge + 1.0), ax, az, bx, bz);
      }
      x = x1 + 2.5 + rnd() * 3;
    }
  };

  // Near rows: the backs of the next street, the neighbours either side, the houses across the road.
  // Far rows: the same again a street further on, showing in the gaps.
  row({ a: [-30, -27], b: [40, -27], gables: false }, 0);
  row({ a: [-34, -42], b: [44, -42], gables: false }, 1);
  row({ a: [40, 34], b: [-30, 34], gables: false }, 0);
  row({ a: [44, 48], b: [-34, 48], gables: false }, 1);
  // West and east: end-on, broken where the road runs through (z 16..31).
  row({ a: [-17, 15], b: [-17, -24], gables: true }, 0);
  row({ a: [-31, 44], b: [-31, -38], gables: true, gaps: [[13, 28]] }, 1);
  row({ a: [25, -24], b: [25, 15], gables: true }, 0);
  row({ a: [39, -38], b: [39, 44], gables: true, gaps: [[54, 69]] }, 1);
  // Where the road ends in a T, both ways: the houses of the street across its end.
  row({ a: [62, 6], b: [62, 44], gables: false }, 1);
  row({ a: [-48, 44], b: [-48, 6], gables: false }, 1);

  // Hedges just beyond the boundaries, gently rounded, and a few trees.
  const hedge = (len: number, h: number): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(0, h);
    for (let x = 0; x < len; ) {
      const x1 = Math.min(len, x + 2.2 + rnd() * 1.8);
      s.quadraticCurveTo((x + x1) / 2, h + 0.18 + rnd() * 0.12, x1, h + (rnd() - 0.5) * 0.08);
      x = x1;
    }
    s.lineTo(len, 0);
    s.lineTo(0, 0);
    return s;
  };
  const g = (v: number): number => grow(v);
  card(batches, green, hedge(g(17.6), 2.25), g(-4.8), g(-12.5), g(12.8), g(-12.5));
  card(batches, green, hedge(g(28), 2.1), g(-4.95), g(16), g(-4.95), g(-12.5));
  card(batches, green, hedge(g(28), 2.0), g(12.95), g(-12.5), g(12.95), g(15.5));
  const tree = (x: number, h: number, r: number): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(x - 0.15, 0);
    s.lineTo(x - 0.15, h - r);
    s.absarc(x, h, r, -Math.PI / 2 - 0.1, (3 * Math.PI) / 2 + 0.1, false);
    s.lineTo(x + 0.15, h - r);
    s.lineTo(x + 0.15, 0);
    s.lineTo(x - 0.15, 0);
    return s;
  };
  for (const [pax, paz, pbx, pbz, n] of [[-12, -18, 26, -18, 3], [-9, 12, -9, -14, 2], [18, -14, 18, 12, 2], [26, 31, -14, 31, 3]] as const) {
    const [ax, az, bx, bz] = [g(pax), g(paz), g(pbx), g(pbz)];
    const len = Math.hypot(bx - ax, bz - az);
    for (let i = 0; i < n; i++) card(batches, green, tree(((i + 0.3 + rnd() * 0.4) / n) * len, 5 + rnd() * 2, 1.6 + rnd() * 1.0), ax, az, bx, bz);
  }
}

// ---------------------------------------------------------------------------
// The painted backdrop: hand-painted cutouts (public/backdrop/<name>.webp) in place of the cards above, on the
// same lines, all beyond anywhere the player can walk. Tinted per look by the kit (see Kit.backdrop), so night and
// rain still read; the far rows are hazed toward the far tone.

/** Each cutout: its world width and height in metres (the images are cropped tight, base flat on the ground). */
const CUTOUTS = {
  "terrace-a": [15, 15 / (1024 / 583)],
  "terrace-b": [14.5, 14.5 / (1024 / 615)],
  "house-back-a": [10, 10 / (1024 / 800)],
  "house-back-b": [8, 8 / (1024 / 957)],
  hedge: [2.2 * (1024 / 235), 2.2],
  "tree-a": [6.8 * (704 / 1024), 6.8],
  "tree-b": [6.4 * (882 / 1024), 6.4],
  "lamp-post": [4.6 * (272 / 1024), 4.6],
} as const;
export type Cutout = keyof typeof CUTOUTS;

/** A cutout standing on the line from (ax, az) to (bx, bz), from `x` along it, `w` wide and `h` tall; `u` repeats across. */
function cutout(b: Batches, batch: Batch, x: number, w: number, h: number, ax: number, az: number, bx: number, bz: number, u = 1): void {
  const len = Math.hypot(bx - ax, bz - az);
  const dx = (bx - ax) / len;
  const dz = (bz - az) / len;
  const m = new THREE.Matrix4().set(dx, 0, -dz, ax, 0, 1, 0, 0, dz, 0, dx, az, 0, 0, 0, 1);
  const g = new THREE.PlaneGeometry(w, h).translate(x + w / 2, h / 2, 0);
  if (u !== 1) {
    const uv = g.getAttribute("uv");
    for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * u);
  }
  b.geometry(batch, g, m);
  g.dispose();
}

export function paintedBackdrop(kit: Kit, batches: Batches): void {
  const rnd = seeded(11);
  const get = (name: Cutout, far: boolean): Batch => batches.get(kit.backdrop(name, far));

  /** A row of houses along a line: cutouts of the given kinds in turn, a gap of a few metres between. */
  // The lines are on the plan, grown with the house (src/game/enlarge.ts); what stands on them keeps its size.
  const g = (v: number): number => grow(v);
  const row = (pa: [number, number], pb: [number, number], kinds: Cutout[], far: boolean, pgaps: [number, number][] = []): void => {
    const a = [g(pa[0]), g(pa[1])];
    const b = [g(pb[0]), g(pb[1])];
    const gaps = pgaps.map(([g0, g1]) => [g(g0), g(g1)]);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let x = rnd() * 3;
    let i = Math.floor(rnd() * kinds.length);
    while (x < len) {
      const kind = kinds[i++ % kinds.length];
      const [w, h] = CUTOUTS[kind];
      const s = 0.94 + rnd() * 0.12;
      if (x + w * s > len) break;
      if (gaps.some(([g0, g1]) => x + w * s > g0 && x < g1)) {
        x += 2;
        continue;
      }
      cutout(batches, get(kind, far), x, w * s, h * s, a[0], a[1], b[0], b[1]);
      x += w * s + 1.5 + rnd() * 3;
    }
  };
  const terraces: Cutout[] = ["terrace-a", "terrace-b"];
  const backs: Cutout[] = ["house-back-a", "house-back-b"];
  // Near: the backs of the next street (north), the houses across the road (south), the neighbours either side
  // (their gable ends). Far: a street further on, showing in the gaps, and the street across the end of the road.
  row([-30, -27], [40, -27], backs, false);
  row([40, 34], [-30, 34], terraces, false);
  row([-17, 15], [-17, -24], backs, false);
  row([25, -24], [25, 15], backs, false);
  row([-34, -42], [44, -42], terraces, true);
  row([44, 48], [-34, 48], terraces, true);
  row([-31, 44], [-31, -38], backs, true, [[13, 28]]);
  row([39, -38], [39, 44], backs, true, [[54, 69]]);
  row([62, 6], [62, 44], terraces, true);
  row([-48, 44], [-48, 6], terraces, true);

  // Hedges just beyond the boundaries: one cutout, repeated along.
  const [hw, hh] = CUTOUTS.hedge;
  const hedge = (pax: number, paz: number, pbx: number, pbz: number, h: number): void => {
    const [ax, az, bx, bz] = [g(pax), g(paz), g(pbx), g(pbz)];
    const len = Math.hypot(bx - ax, bz - az);
    cutout(batches, get("hedge", false), 0, len, h, ax, az, bx, bz, len / (hw * (h / hh)));
  };
  hedge(-4.8, -12.5, 12.8, -12.5, 2.25);
  hedge(-4.95, 16, -4.95, -12.5, 2.1);
  hedge(12.95, -12.5, 12.95, 15.5, 2.0);

  // Trees on the lines between the hedges and the rows, and street lamps beyond the far kerb of the road.
  for (const [pax, paz, pbx, pbz, n] of [[-12, -18, 26, -18, 3], [-9, 12, -9, -14, 2], [18, -14, 18, 12, 2], [26, 31.6, -14, 31.6, 3]] as const) {
    const [ax, az, bx, bz] = [g(pax), g(paz), g(pbx), g(pbz)];
    const len = Math.hypot(bx - ax, bz - az);
    for (let i = 0; i < n; i++) {
      const kind: Cutout = rnd() < 0.5 ? "tree-a" : "tree-b";
      const s = 0.85 + rnd() * 0.3;
      const [w, h] = CUTOUTS[kind];
      cutout(batches, get(kind, false), ((i + 0.3 + rnd() * 0.4) / n) * len - (w * s) / 2, w * s, h * s, ax, az, bx, bz);
    }
  }
  const [lw, lh] = CUTOUTS["lamp-post"];
  for (const x of [-9, 5, 19]) cutout(batches, get("lamp-post", false), g(40 - x) - lw / 2, lw, lh, g(40), g(31.2), g(-30), g(31.2));
}
