import { floorRects, type Area, type Room, type Scene } from "../game/types";

// Walking collision for one scene, in plan (x, z) with a height range per
// obstacle. Derived from the scene data: room footprints are the floor, room
// walls (minus their openings) are segments, and props are boxes. No three.js
// here, so it can be checked outside the browser.

/** Highest ledge the player steps onto without noticing: a stair is 0.2. */
export const STEP_UP = 0.22;
/** Player's half-width in plan. */
export const RADIUS = 0.2;
/** Half-width of the feet, against things that can be stood on. */
const TREAD_RADIUS = 0.1;
/** Top of the head above the eye. */
export const HEAD = 0.1;
export const DOOR_HEIGHT = 2.1;
export const WALL_THICKNESS = 0.08;
/** Props at least this wide (in plan) block walking unless marked otherwise. */
const SOLID_ACROSS = 0.3;
/** ...and reach higher than this above their floor. */
const LOW = 0.3;
const DEG = Math.PI / 180;

/** A prop as an oriented box: centre, half-extents, turn, height range. */
interface Block {
  x: number; z: number; hx: number; hz: number; cos: number; sin: number;
  y0: number; y1: number; walk: boolean;
}

/** A piece of wall: a segment in plan with a height range. */
interface Wall { ax: number; az: number; bx: number; bz: number; y0: number; y1: number }

interface Floor { x0: number; z0: number; x1: number; z1: number; y: number }

export interface Spot { x: number; z: number; foot: number }

export class Walkways {
  private blocks: Block[] = [];
  private walls: Wall[] = [];
  private floors: Floor[];
  /** Where a memory lets the player stand; null for everywhere. */
  private reach: Area[] | null;

  constructor(scene: Scene) {
    this.reach = scene.reach?.walk ?? null;
    this.floors = scene.rooms.flatMap((r) => floorRects(r).map(([x0, z0, x1, z1]) => ({ x0, z0, x1, z1, y: r.y ?? 0 })));
    for (const room of scene.rooms) this.walls.push(...roomWalls(room));
    for (const p of scene.props) {
      if (p.hit) continue;
      const [sx, sy, sz] = p.size;
      const [x, y, z] = p.position;
      const y0 = y - sy / 2;
      const y1 = y + sy / 2;
      // Clutter: small things, and anything that stays below the shins (post, a doormat, a toolbox), is walked over.
      const under = this.floors.filter((f) => f.y <= y0 + 0.01 && x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1).map((f) => f.y);
      const floor = under.length ? Math.max(...under) : y0;
      const big = Math.max(sx, sz) >= SOLID_ACROSS && y1 - floor > LOW;
      if (!(p.walk || (p.solid ?? big))) continue;
      const t = (p.turn ?? 0) * DEG;
      this.blocks.push({ x, z, hx: sx / 2, hz: sz / 2, cos: Math.cos(t), sin: Math.sin(t), y0, y1, walk: !!p.walk });
    }
  }

  /** Whether feet at this spot are inside the memory (always, where the scene has no reach). */
  within(x: number, foot: number, z: number): boolean {
    return !this.reach || this.reach.some((a) =>
      x >= a.min[0] && x <= a.max[0] && foot >= a.min[1] && foot <= a.max[1] && z >= a.min[2] && z <= a.max[2]);
  }

  /** Height of what the player would stand on at (x, z), stepping from `foot`; null off the edge of the world. */
  ground(x: number, z: number, foot: number): number | null {
    let best: number | null = null;
    const reach = foot + STEP_UP;
    for (const f of this.floors) {
      if (f.y <= reach && x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1 && (best === null || f.y > best)) best = f.y;
    }
    for (const b of this.blocks) {
      if (!b.walk || b.y1 > reach || (best !== null && b.y1 <= best)) continue;
      const [u, w] = local(b, x, z);
      if (Math.abs(u) <= b.hx && Math.abs(w) <= b.hz) best = b.y1;
    }
    return best;
  }

  /** Whether a body of radius RADIUS at (x, z) spanning heights lo..hi touches nothing (ignoring anything topping out at or below `skip`). */
  clear(x: number, z: number, lo: number, hi: number, skip = -Infinity): boolean {
    for (const b of this.blocks) {
      if (b.y1 <= lo || b.y0 >= hi || b.y1 <= skip) continue;
      const [u, w] = local(b, x, z);
      const du = u - clamp(u, -b.hx, b.hx);
      const dw = w - clamp(w, -b.hz, b.hz);
      // Treads only catch the feet, so a steep back stair's next-but-one step is not in the way.
      const r = b.walk ? TREAD_RADIUS : RADIUS;
      if (du * du + dw * dw < r * r) return false;
    }
    const reach = RADIUS + WALL_THICKNESS / 2;
    for (const s of this.walls) {
      if (s.y1 <= lo || s.y0 >= hi || s.y1 <= skip) continue;
      if (segmentDistance(x, z, s) < reach) return false;
    }
    return true;
  }

  /**
   * Where the player ends up standing if they move to (x, z) from `from`
   * with a body `height` tall, or null if they cannot: no floor there, or
   * something in the way at the new spot or above them on the way down.
   */
  stand(from: Spot, x: number, z: number, height: number): number | null {
    const g = this.ground(x, z, from.foot);
    if (g === null) return null;
    // The edge of the memory stops the player like a wall (someone already outside it can still walk back in).
    if (!this.within(x, g, z) && this.within(from.x, from.foot, from.z)) return null;
    if (!this.clear(x, z, g + STEP_UP, g + height)) return null;
    // Stepping down off a ledge: nothing may be in the way between the old head height and the new one,
    // except the ledge itself and anything else under the old feet.
    if (from.foot > g + STEP_UP && !this.clear(x, z, g + height, from.foot + height, from.foot + STEP_UP)) return null;
    return g;
  }

  /** Whether the player can stand at the spot with a body this tall (for standing up from a crouch). */
  fits(at: Spot, height: number): boolean {
    return this.clear(at.x, at.z, at.foot + STEP_UP, at.foot + height);
  }

  /**
   * Move `at` by (dx, dz) in small steps, sliding along whatever is in the
   * way and glancing off corners (door frames). Mutates `at`; returns the
   * distance actually covered in plan.
   */
  move(at: Spot, dx: number, dz: number, height: number): number {
    const len = Math.hypot(dx, dz);
    const n = Math.max(1, Math.ceil(len / 0.05));
    const sx = dx / n;
    const sz = dz / n;
    const tries: [number, number][] = [[sx, sz]];
    for (const deg of [30, -30, 60, -60]) {
      const t = deg * DEG;
      const k = Math.cos(t);
      tries.push([(sx * Math.cos(t) - sz * Math.sin(t)) * k, (sx * Math.sin(t) + sz * Math.cos(t)) * k]);
    }
    tries.push([sx, 0], [0, sz]);
    let moved = 0;
    for (let i = 0; i < n; i++) {
      let ok = false;
      for (const [ax, az] of tries) {
        if (Math.abs(ax) + Math.abs(az) < 1e-6) continue;
        const g = this.stand(at, at.x + ax, at.z + az, height);
        if (g === null) continue;
        at.x += ax;
        at.z += az;
        at.foot = g;
        moved += Math.hypot(ax, az);
        ok = true;
        break;
      }
      if (!ok) break;
    }
    return moved;
  }
}

function local(b: Block, x: number, z: number): [number, number] {
  const dx = x - b.x;
  const dz = z - b.z;
  return [dx * b.cos + dz * b.sin, -dx * b.sin + dz * b.cos];
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

function segmentDistance(x: number, z: number, s: Wall): number {
  const vx = s.bx - s.ax;
  const vz = s.bz - s.az;
  const l2 = vx * vx + vz * vz;
  const t = l2 > 0 ? clamp(((x - s.ax) * vx + (z - s.az) * vz) / l2, 0, 1) : 0;
  return Math.hypot(x - (s.ax + t * vx), z - (s.az + t * vz));
}

/** The solid pieces of a room's walls, as the viewer builds them. */
function roomWalls(room: Room): Wall[] {
  const y = room.y ?? 0;
  const [x0, z0] = room.min;
  const [x1, z1] = room.max;
  const out: Wall[] = [];
  const sides: ["n" | "s" | "e" | "w", number, number, number][] = [["n", z0, x0, x1], ["s", z1, x0, x1], ["w", x0, z0, z1], ["e", x1, z0, z1]];
  for (const [wall, fixed, a, b] of sides) {
    if (!(room.walls ?? "nsew").includes(wall)) continue;
    const alongX = wall === "n" || wall === "s";
    const piece = (from: number, to: number, lo: number, hi: number): void => {
      if (to - from < 1e-3 || hi - lo < 1e-3) return;
      out.push(alongX
        ? { ax: from, az: fixed, bx: to, bz: fixed, y0: y + lo, y1: y + hi }
        : { ax: fixed, az: from, bx: fixed, bz: to, y0: y + lo, y1: y + hi });
    };
    const gaps = (room.openings ?? []).filter((o) => o.wall === wall).sort((p, q) => p.from - q.from);
    let cursor = a;
    for (const gap of gaps) {
      piece(cursor, gap.from, 0, room.height);
      piece(gap.from, gap.to, 0, gap.bottom ?? 0);
      piece(gap.from, gap.to, gap.top ?? DOOR_HEIGHT, room.height);
      cursor = gap.to;
    }
    piece(cursor, b, 0, room.height);
  }
  return out;
}
