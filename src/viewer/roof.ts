import * as THREE from "three";
import { growRect } from "../game/enlarge";
import { HATCH as PLAN_HATCH } from "../game/house";
import { rectsMinus, type Prop, type Rect } from "../game/types";
import { V, worldUV, type Batch, type Batches, type UV } from "./build";
import type { Kit } from "./card";
import { OUTSIDE } from "./facade";
import { TILE } from "./surfaces";

// The card look's roof. The game builds its pitched roofs as stacked,
// walkable courses (src/game/house.ts), which read as a pixel staircase. Here
// they are not drawn; smooth planes are drawn over them instead, with eaves,
// verges, fascia, soffits, barge boards, gutters, downpipes and ridge tiles.
//
// Each slope passes through the inner top corner of every course, so it is
// never above the course a figure stands on (feet float at most one course,
// 0.1 m, over it) and never more than a course below where a tap used to land.
// The slopes take taps as the courses did: they are walkable tops.

/** One pitched roof, read back from its courses. `a` is across the ridge, `b` along it. */
interface Pitch {
  name: string;
  ridge: "x" | "z";
  a0: number;
  a1: number;
  b0: number;
  b1: number;
  eaves: number;
  courses: number;
  /** Height of one course. */
  c: number;
  /** Rise per metre across. */
  k: number;
}

const COURSE_ID = /^roof-(\w+)-(\d+)-(\d+)$/;
// Nothing stands beyond the courses' footprint or above their tops (bar a hair of ridge tile and
// board), so the smooth roof hides nothing the stepped one did not; only the gutters stand a few
// centimetres out, below the eaves.
const EAVE = 0;
const VERGE = 0;
/** The gable wall stands this far inside the end of the courses (on the wall below). */
const GABLE_IN = 0.08;
/** Fascia and barge board depth below the roof surface. */
const BOARD = 0.16;
const LIFT = 0.012;
/** The loft hatch, where the house is built (src/game/enlarge.ts). */
const HATCH = growRect(PLAN_HATCH);

export const isRoofCourse = (p: Prop): boolean => COURSE_ID.test(p.id);

function pitches(props: Prop[]): Pitch[] {
  const by = new Map<string, Map<number, Rect & { y0: number; h: number }>>();
  for (const p of props) {
    const m = COURSE_ID.exec(p.id);
    if (!m) continue;
    const [name, k] = [m[1], Number(m[2])];
    const [x, y, z] = p.position;
    const [sx, sy, sz] = p.size;
    const courses = by.get(name) ?? new Map();
    by.set(name, courses);
    const r = courses.get(k);
    const box = { 0: x - sx / 2, 1: z - sz / 2, 2: x + sx / 2, 3: z + sz / 2 };
    if (!r) courses.set(k, Object.assign([box[0], box[1], box[2], box[3]] as Rect, { y0: y - sy / 2, h: sy }));
    else {
      r[0] = Math.min(r[0], box[0]);
      r[1] = Math.min(r[1], box[1]);
      r[2] = Math.max(r[2], box[2]);
      r[3] = Math.max(r[3], box[3]);
    }
  }
  const out: Pitch[] = [];
  for (const [name, courses] of by) {
    const c0 = courses.get(0);
    const c1 = courses.get(1);
    if (!c0 || !c1) continue;
    const n = Math.max(...courses.keys()) + 1;
    const ridge = c1[2] - c1[0] < c0[2] - c0[0] - 1e-3 ? "z" : "x";
    const [a0, a1, b0, b1] = ridge === "z" ? [c0[0], c0[2], c0[1], c0[3]] : [c0[1], c0[3], c0[0], c0[2]];
    out.push({ name, ridge, a0, a1, b0, b1, eaves: c0.y0, courses: n, c: c0.h, k: c0.h / ((a1 - a0) / 2 / n) });
  }
  return out;
}

/** Height of a pitch's smooth surface at (x, z), or null outside its courses' footprint (with `pad` round it). */
function height(p: Pitch, x: number, z: number, pad = 0): number | null {
  const [a, b] = p.ridge === "z" ? [x, z] : [z, x];
  if (a < p.a0 - pad || a > p.a1 + pad || b < p.b0 - pad || b > p.b1 + pad) return null;
  return p.eaves + Math.min(a - p.a0, p.a1 - a) * p.k;
}

export interface RoofParts {
  kit: Kit;
  batches: Batches;
}

export class Roof {
  private list: Pitch[];
  private hatch: boolean;

  constructor(props: Prop[]) {
    this.list = pitches(props);
    this.hatch = props.some((p) => p.id === "hatch-lid");
  }

  /** The smooth roof's height at (x, z) (the highest pitch there), or null. */
  at(x: number, z: number, except?: Pitch): number | null {
    let best: number | null = null;
    for (const p of this.list) {
      if (p === except) continue;
      const h = height(p, x, z);
      if (h !== null && (best === null || h > best)) best = h;
    }
    return best;
  }

  build({ kit, batches }: RoofParts): void {
    // Slate, the house's weatherboard on the gables, cream boards (OUTSIDE in facade.ts).
    const tiles = batches.get(kit.mat({ slot: "roof-slate", tint: OUTSIDE.roof, outdoor: true }), { pick: true, walk: true, cast: true });
    const ridgeTiles = batches.get(kit.mat({ color: "#4a4f55", outdoor: true }), { cast: true });
    // Seen from the roof too (from behind): both sides.
    const board = batches.get(kit.mat({ color: OUTSIDE.trim, outdoor: true, side: THREE.DoubleSide }), { pick: true, cast: true });
    const soffit = batches.get(kit.mat({ color: "#e3ddd0", outdoor: true }), { pick: true });
    const gable = batches.get(kit.mat({ slot: "wall-boards", tint: OUTSIDE.boards, outdoor: true }), { pick: true, cast: true });
    const gutter = batches.get(kit.mat({ color: OUTSIDE.gutter, outdoor: true }));
    const plain = worldUV(undefined);
    const render = worldUV("wall-boards");
    for (const p of this.list) this.pitch(p, batches, tiles, ridgeTiles, board, soffit, gable, gutter, plain, render);
    this.valleys(batches, batches.get(kit.mat({ color: OUTSIDE.lead, outdoor: true, offset: 2 })));
    if (this.hatch) this.hatchLining(batches, batches.get(kit.mat({ color: "#9a8466", outdoor: true }), { pick: true }), plain);
  }

  private pitch(
    p: Pitch, batches: Batches, tiles: Batch, ridgeTiles: Batch, board: Batch, soffit: Batch, gable: Batch, gutter: Batch, plain: UV, render: UV,
  ): void {
    const { a0, a1, b0, b1, eaves, k } = p;
    const ac = (a0 + a1) / 2;
    const top = eaves + (ac - a0) * k;
    /** A world point from across, height, along. */
    const P = (a: number, y: number, b: number): THREE.Vector3 => (p.ridge === "z" ? V(a, y, b) : V(b, y, a));
    const D = (da: number, dy: number, db: number): THREE.Vector3 => (p.ridge === "z" ? V(da, dy, db) : V(db, dy, da));
    /** A plan rectangle from across and along ranges. */
    const R = (aa: number, ab: number, ba: number, bb: number): Rect => (p.ridge === "z" ? [aa, ba, ab, bb] : [ba, aa, bb, ab]);
    const unR = ([x0, z0, x1, z1]: Rect): [number, number, number, number] => (p.ridge === "z" ? [x0, x1, z0, z1] : [z0, z1, x0, x1]);
    const tile = TILE["roof-tiles"];
    const slant = Math.hypot(1, k);

    // A gable end is drawn only where no other roof stands over it.
    const open = (b: number): boolean => {
      const o = this.at(...(p.ridge === "z" ? ([ac, b] as const) : ([b, ac] as const)), p);
      return o === null || o < top - 0.05;
    };
    const openLo = open(b0);
    const openHi = open(b1);
    const L0 = openLo ? b0 - VERGE : b0;
    const L1 = openHi ? b1 + VERGE : b1;
    const G0 = b0 + GABLE_IN;
    const G1 = b1 - GABLE_IN;
    const e0 = a0 - EAVE;
    const e1 = a1 + EAVE;
    const he = eaves - EAVE * k;

    // Slopes: low side at e0 rising to the ridge, and its mirror. Cut round the loft hatch when it is open.
    for (const side of [0, 1] as const) {
      const [lo, hi] = side === 0 ? [e0, ac] : [ac, e1];
      const h = (a: number): number => eaves + (side === 0 ? a - a0 : a1 - a) * k;
      const n = side === 0 ? D(-k, 1, 0) : D(k, 1, 0);
      // Courses run along the eaves; v counts up the slope from the eave.
      const uv: UV = (q) => {
        const [qa, qb] = p.ridge === "z" ? [q.x, q.z] : [q.z, q.x];
        const up = (side === 0 ? qa - e0 : e1 - qa) * slant;
        return [qb / tile, up / tile];
      };
      const holes = this.hatch ? [HATCH] : [];
      for (const r of rectsMinus(R(lo, hi, L0, L1), holes)) {
        const [ra, rb, sa, sb] = unR(r);
        batches.quad4(tiles, P(ra, h(ra), sa), P(rb, h(rb), sa), P(rb, h(rb), sb), P(ra, h(ra), sb), n, uv);
      }
      // Ridge tiles: a band each side of the ridge, a hair proud.
      const rw = 0.13;
      const [qa, qb] = side === 0 ? [ac - rw, ac] : [ac, ac + rw];
      const lift = n.clone().normalize().multiplyScalar(LIFT);
      const c = [P(qa, h(qa), L0 - 0.02), P(qb, h(qb), L0 - 0.02), P(qb, h(qb), L1 + 0.02), P(qa, h(qa), L1 + 0.02)].map((v) => v.add(lift));
      batches.quad4(ridgeTiles, c[0], c[1], c[2], c[3], n, plain);
      // The verges' undersides, from the gable wall out to the barge board.
      for (const [open, from, to] of [[openLo, L0, G0], [openHi, G1, L1]] as const) {
        if (!open) continue;
        const dn = V(0, -BOARD, 0);
        batches.quad4(soffit, P(lo, h(lo), from).add(dn), P(hi, h(hi), from).add(dn), P(hi, h(hi), to).add(dn), P(lo, h(lo), to).add(dn), n.clone().negate(), plain);
      }
    }

    // Eaves: fascia, soffit and gutter, wherever no other roof covers them.
    for (const side of [0, 1] as const) {
      const ea = side === 0 ? e0 : e1;
      const out = side === 0 ? -1 : 1;
      const wallIn = side === 0 ? a0 + 0.12 : a1 - 0.12;
      for (const [s0, s1] of this.exposed(p, ea + out * 0.06, he, L0, L1)) {
        // Up to the top of the first course, so the eave hides what its edge hid.
        batches.quad(board, P(ea, he - BOARD, s0), D(0, 0, s1 - s0), D(0, BOARD + p.c, 0), D(out, 0, 0), plain);
        batches.quad(soffit, P(Math.min(ea, wallIn), he - BOARD, s0), D(Math.abs(wallIn - ea), 0, 0), D(0, 0, s1 - s0), V(0, -1, 0), plain);
        // The gutter: on the fascia's lower half, standing only 3 cm out.
        const g0 = P(ea + out * 0.03, he - 0.085, s0 + 0.01);
        const g1 = P(ea - out * 0.03, he - 0.02, s1 - 0.01);
        batches.box(gutter, g0.clone().min(g1), g0.clone().max(g1), plain);
      }
    }

    // Gable ends: a rendered triangle on the wall below, and barge boards along the verge.
    for (const [open, G, L, dir] of [[openLo, G0, L0, -1], [openHi, G1, L1, 1]] as const) {
      if (!open) continue;
      batches.tri(gable, P(a0, eaves - 0.06, G), P(a1, eaves - 0.06, G), P(ac, top, G), D(0, 0, dir), render);
      // A continuous cream tie at the gable foot relates the addition to the
      // main block without changing either pitch, hatch or walkable course.
      batches.quad(board, P(a0, eaves - 0.055, G + dir * 0.009), D(a1 - a0, 0, 0), D(0, 0.10, 0), D(0, 0, dir), plain);
      // The gable's foot: the eave line carried across it (the wall top below meets it).
      for (const side of [0, 1] as const) {
        const [lo, hi] = side === 0 ? [e0, ac] : [ac, e1];
        const h = (a: number): number => eaves + (side === 0 ? a - a0 : a1 - a) * k;
        // The courses' ends step between the slope and a course above it; the board's top runs half way
        // between (never above the ridge), so it hides and shows at most half a course more than they did.
        const up = (a: number): number => Math.min(h(a) + p.c / 2, top);
        const mid = side === 0 ? ac - p.c / 2 / k : ac + p.c / 2 / k;
        batches.quad4(board, P(lo, h(lo) - BOARD, L), P(mid, h(mid) - BOARD, L), P(mid, up(mid), L), P(lo, up(lo), L), D(0, 0, dir), plain);
        batches.quad4(board, P(mid, h(mid) - BOARD, L), P(hi, h(hi) - BOARD, L), P(hi, up(hi), L), P(mid, up(mid), L), D(0, 0, dir), plain);
      }
    }
  }

  /**
   * Lead in the valleys: wherever two pitches' slopes meet (the addition's roof running into the east wing's slope,
   * and its west slope meeting the front roof's east slope at their shared eave), a lead strip along the line where
   * they are level, a hair above both, only where they are the top of the roof. Two boxes touching become one roof.
   */
  private valleys(batches: Batches, lead: Batch): void {
    // Each slope as a plane h = c + bx x + bz z over its half of its pitch's footprint.
    const planes = this.list.flatMap((p) => {
      const ac = (p.a0 + p.a1) / 2;
      return ([0, 1] as const).map((side) => {
        const s = side === 0 ? p.k : -p.k;
        const c = p.eaves + (side === 0 ? -p.a0 * p.k : p.a1 * p.k);
        const [bx, bz] = p.ridge === "z" ? [s, 0] : [0, s];
        const [lo, hi] = side === 0 ? [p.a0, ac] : [ac, p.a1];
        const inside = (x: number, z: number, e = 0.03): boolean => {
          const [a, b] = p.ridge === "z" ? [x, z] : [z, x];
          return a >= lo - e && a <= hi + e && b >= p.b0 - e && b <= p.b1 + e;
        };
        return { p, c, bx, bz, inside };
      });
    });
    const step = 0.05;
    for (let i = 0; i < planes.length; i++) {
      for (let j = i + 1; j < planes.length; j++) {
        const [P, Q] = [planes[i], planes[j]];
        if (P.p === Q.p) continue;
        // The line where the two are level: dc + dx x + dz z = 0.
        const [dc, dx, dz] = [P.c - Q.c, P.bx - Q.bx, P.bz - Q.bz];
        const len = Math.hypot(dx, dz);
        if (len < 1e-6) continue;
        const nx = dx / len;
        const nz = dz / len;
        const o = V((-dc / len) * nx, 0, (-dc / len) * nz);
        const t = V(-nz, 0, nx);
        let run: THREE.Vector3[] = [];
        const flush = (): void => {
          if (run.length > 2) {
            const [a, c] = [run[0], run[run.length - 1]];
            const w = V(nx, 0, nz).multiplyScalar(0.09);
            const h = (v: THREE.Vector3): THREE.Vector3 => V(v.x, P.c + P.bx * v.x + P.bz * v.z + LIFT * 1.5, v.z);
            batches.quad4(lead, h(a.clone().sub(w)), h(c.clone().sub(w)), h(c.clone().add(w)), h(a.clone().add(w)), V(0, 1, 0), worldUV(undefined));
          }
          run = [];
        };
        for (let s = -40; s <= 40; s += step) {
          const q = o.clone().add(t.clone().multiplyScalar(s));
          const y = P.c + P.bx * q.x + P.bz * q.z;
          const top = this.at(q.x, q.z);
          const ok = P.inside(q.x, q.z) && Q.inside(q.x, q.z) && (top === null || top < y + 0.03);
          if (ok) run.push(q);
          else flush();
        }
        flush();
      }
    }
  }

  /** Stretches of an eave (along it, from l0 to l1) that no other roof covers. */
  private exposed(p: Pitch, a: number, he: number, l0: number, l1: number): [number, number][] {
    const out: [number, number][] = [];
    const step = 0.05;
    let start: number | null = null;
    for (let b = l0; b <= l1 + 1e-6; b += step) {
      const [x, z] = p.ridge === "z" ? [a, b] : [b, a];
      const o = this.at(x, z, p);
      const covered = o !== null && o > he - 0.3;
      if (!covered && start === null) start = b;
      if ((covered || b + step > l1 + 1e-6) && start !== null) {
        const end = covered ? b - step / 2 : l1;
        if (end - start > 0.05) out.push([start, end]);
        start = null;
      }
    }
    return out;
  }

  /** The sides of the open loft hatch, from the ceiling up to the roof surface. */
  private hatchLining(batches: Batches, b: Batch, uv: UV): void {
    const [x0, z0, x1, z1] = HATCH;
    const floor = 5.4;
    const edges: [number, number, number, number, THREE.Vector3][] = [
      [x0, z0, x1, z0, V(0, 0, 1)],
      [x1, z0, x1, z1, V(-1, 0, 0)],
      [x1, z1, x0, z1, V(0, 0, -1)],
      [x0, z1, x0, z0, V(1, 0, 0)],
    ];
    const n = 8;
    for (const [ax, az, bx, bz, inward] of edges) {
      for (let i = 0; i < n; i++) {
        const [t0, t1] = [i / n, (i + 1) / n];
        const p0 = [ax + (bx - ax) * t0, az + (bz - az) * t0] as const;
        const p1 = [ax + (bx - ax) * t1, az + (bz - az) * t1] as const;
        const h0 = (this.at(p0[0], p0[1]) ?? floor) + 0.01;
        const h1 = (this.at(p1[0], p1[1]) ?? floor) + 0.01;
        batches.quad4(b, V(p0[0], floor, p0[1]), V(p1[0], floor, p1[1]), V(p1[0], h1, p1[1]), V(p0[0], h0, p0[1]), inward, uv);
      }
    }
  }

  /** Downpipes: from an eave's gutter to the ground, on a solid stretch of wall. `at` is the pipe's centre in plan. */
  downpipe(batches: Batches, kit: Kit, x: number, z: number, top: number): void {
    const b = batches.get(kit.mat({ color: OUTSIDE.gutter, outdoor: true }), { cast: true });
    const r = 0.035;
    batches.box(b, V(x - r, 0, z - r), V(x + r, top, z + r), worldUV(undefined));
    // Brackets round it, a hair thicker.
    for (let y = 0.6; y < top - 0.3; y += 1.4) batches.box(b, V(x - r - 0.008, y, z - r - 0.008), V(x + r + 0.008, y + 0.05, z + r + 0.008), worldUV(undefined));
  }

  /** The eave height (underside of the gutter) of the roof over (x, z) near an eave, for downpipes. */
  gutterAt(x: number, z: number): number | null {
    for (const p of this.list) {
      const h = height(p, x, z, EAVE + 0.15);
      if (h !== null) return p.eaves - EAVE * p.k - 0.1;
    }
    return null;
  }
}
