import { FRAY, painted, walkable } from "../game/reach";
import { floorRects, type Area, type Room, type Scene, type Vec3 } from "../game/types";

// Walking collision for one scene, in plan (x, z) with a height range per
// obstacle. Derived from the scene data: room footprints are the floor, room
// walls (minus their openings) are segments, props are boxes and people are
// posts. No three.js here, so it can be checked outside the browser.
//
// What stops the player is only ever something there: a wall, a shut door,
// furniture, a person, a fence, a drop too deep to step down, or the memory's
// fuzzy edge (src/game/reach.ts `walkable`, the same boxes post.ts fades from).
// Ladders made of rungs (a prop id ending "ladder-rung-N") are climbed: walk
// into the foot and the player goes up them; a ladder of treads (the loft
// ladder) is a steep stair and is simply walked.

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
/** The deepest drop the player steps down without a stair (off a roof's eaves, into the window well: no). */
export const MAX_DROP = 0.9;
/** A person, as an upright post: half-width in plan (figures are cards about 0.45 m across). */
const PERSON = 0.17;
/** Standing height drawn for a figure (mannequins are about this tall), and the fraction left when sitting. */
const PERSON_HEIGHT = 1.7;
const SITTING = 0.62;
/** On a ladder: the body stands this far out from the rungs, in plan. */
const LADDER_OUT = 0.32;
/** How near the foot of a ladder the player must be to step onto it, in plan. */
const LADDER_REACH = 0.5;
/** The highest the feet go on a ladder with nowhere to step off: this far below its top, hands on the rails. */
const LADDER_HANDS = 0.65;
const DEG = Math.PI / 180;

/** A ladder to climb: the middle of its foot on the ground, the middle of its top, and where the body stands on it. */
export interface Ladder {
  id: string;
  foot: Vec3;
  top: Vec3;
  /** Plan direction from the foot towards what it leans on (unit). */
  ux: number;
  uz: number;
  /** Length from foot to top. */
  length: number;
  /** The furthest the feet go up it, in metres along it. */
  reach: number;
}

/** On a ladder: which, and how far up it (metres along it from the foot). */
export interface Climb {
  ladder: number;
  s: number;
}

/** A prop as an oriented box: centre, half-extents, turn, height range. */
interface Block {
  x: number; z: number; hx: number; hz: number; cos: number; sin: number;
  y0: number; y1: number; walk: boolean;
}

/** A piece of wall: a segment in plan with a height range. */
interface Wall { ax: number; az: number; bx: number; bz: number; y0: number; y1: number }

interface Floor { x0: number; z0: number; x1: number; z1: number; y: number }

/** Where the player stands: plan position, the height under the feet, and the ladder they are on, if any. */
export interface Spot { x: number; z: number; foot: number; climb?: Climb | null }

/** A person in the scene, as an upright post. */
interface Person { x: number; z: number; y0: number; y1: number }

export class Walkways {
  private blocks: Block[] = [];
  private walls: Wall[] = [];
  private floors: Floor[];
  private people: Person[];
  readonly ladders: Ladder[];
  /** What the memory paints in full (feet may go a little way beyond it); null for everywhere. */
  private reach: Area[] | null;
  private fray: number;

  /** `fray`: how far past the painted boxes feet may go (src/game/reach.ts FRAY; 0 for inside them only). */
  constructor(scene: Scene, fray = FRAY) {
    this.fray = fray;
    this.reach = scene.reach ? painted(scene.reach) : null;
    // (The cat is stepped round, or over.)
    this.people = scene.figures.filter((f) => f.face !== "cat").map((f) => ({
      x: f.position[0], z: f.position[2], y0: f.position[1],
      y1: f.position[1] + PERSON_HEIGHT * (f.height ?? (f.sitting ? SITTING : 1)),
    }));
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
    this.ladders = findLadders(scene).map((l) => {
      // Up to where the feet are a hand's reach below the top, unless there is somewhere to step off at the top.
      const reach = this.exitAt(l) ? l.length : Math.max(0, l.length * (1 - LADDER_HANDS / Math.max(l.top[1] - l.foot[1], 1e-3)));
      return { ...l, reach };
    });
  }

  /** Whether feet at this spot are inside the memory (always, where the scene has no reach). */
  within(x: number, foot: number, z: number): boolean {
    return !this.reach || walkable(this.reach, x, foot, z, this.fray);
  }

  // ---------------------------------------------------------------- ladders

  /** Where the body is at `s` metres up ladder `i`: in front of the rungs, feet on them. */
  onLadder(i: number, s: number): Spot {
    const l = this.ladders[i];
    const t = l.length > 0 ? s / l.length : 0;
    return {
      x: l.foot[0] + (l.top[0] - l.foot[0]) * t - l.ux * LADDER_OUT,
      z: l.foot[2] + (l.top[2] - l.foot[2]) * t - l.uz * LADDER_OUT,
      foot: l.foot[1] + (l.top[1] - l.foot[1]) * t,
      climb: { ladder: i, s },
    };
  }

  /** Where the top of a ladder lets the player off onto something to stand on, if anywhere. */
  private exitAt(l: Omit<Ladder, "reach">): Spot | null {
    const x = l.top[0] + l.ux * 0.35;
    const z = l.top[2] + l.uz * 0.35;
    const g = this.ground(x, z, l.top[1]);
    if (g === null || Math.abs(g - l.top[1]) > STEP_UP || !this.within(x, g, z)) return null;
    return this.clear(x, z, g + STEP_UP, g + 1.7) ? { x, z, foot: g } : null;
  }

  /** The ladder whose foot the player at `at`, stepping by (dx, dz), walks into; or -1. */
  ladderAhead(at: Spot, dx: number, dz: number): number {
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) return -1;
    for (const [i, l] of this.ladders.entries()) {
      if (Math.abs(at.foot - l.foot[1]) > STEP_UP + 0.05) continue;
      const base = this.onLadder(i, 0);
      if (Math.hypot(at.x - base.x, at.z - base.z) > LADDER_REACH) continue;
      // Facing into it, not glancing past.
      if ((dx * l.ux + dz * l.uz) / len < 0.5) continue;
      if (!this.within(base.x, base.foot, base.z)) continue;
      return i;
    }
    return -1;
  }

  /** Step onto ladder `i` at its foot. Mutates `at`. */
  mount(at: Spot, i: number): void {
    at.climb = { ladder: i, s: 0 };
    at.foot = this.ladders[i].foot[1];
  }

  /**
   * Climb `ds` metres along the ladder the player is on (up if positive). The body eases across to the rungs as it
   * climbs. Off the bottom, the player stands at its foot; off the top, onto whatever is there to stand on, if
   * anything (otherwise they stop with their hands at the top). Mutates `at`; returns how far it went.
   */
  climb(at: Spot, ds: number): number {
    const c = at.climb;
    if (!c) return 0;
    const l = this.ladders[c.ladder];
    const want = c.s + ds;
    if (want > l.reach && l.reach >= l.length) {
      const exit = this.exitAt(l);
      if (exit) {
        Object.assign(at, exit, { climb: null });
        return Math.abs(ds);
      }
    }
    let s = Math.min(l.reach, Math.max(0, want));
    // Not up out of the memory.
    const inside = (v: number): boolean => {
      const q = this.onLadder(c.ladder, v);
      return this.within(q.x, q.foot, q.z);
    };
    while (s > c.s && !inside(s)) s = Math.max(c.s, s - 0.05);
    const moved = Math.abs(s - c.s);
    const p = this.onLadder(c.ladder, s);
    // Into place over the first steps, not in one jump.
    const k = Math.min(1, (moved * 3) / Math.max(1e-6, Math.hypot(p.x - at.x, p.z - at.z)));
    at.x += (p.x - at.x) * k;
    at.z += (p.z - at.z) * k;
    at.foot = p.foot;
    c.s = s;
    if (s <= 0 && ds < 0) {
      // Down at the bottom: standing on the ground again.
      at.x = p.x;
      at.z = p.z;
      at.climb = null;
    }
    return moved;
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
    // Nobody steps off a roof, or down into the window well but by its steps.
    if (from.foot - g > MAX_DROP) return null;
    // The edge of the memory stops the player like a wall (someone already outside it can still walk back in).
    if (!this.within(x, g, z) && this.within(from.x, from.foot, from.z)) return null;
    if (!this.clear(x, z, g + STEP_UP, g + height)) return null;
    if (this.bumps(from, x, z, g, height)) return null;
    // Stepping down off a ledge: nothing may be in the way between the old head height and the new one,
    // except the ledge itself and anything else under the old feet.
    if (from.foot > g + STEP_UP && !this.clear(x, z, g + height, from.foot + height, from.foot + STEP_UP)) return null;
    return g;
  }

  /**
   * Whether a body at (x, z) on a floor at `g` would walk into someone. Someone the player already overlaps (they
   * arrived on top of them) does not hold them: only a step that brings them nearer does.
   */
  private bumps(from: Spot, x: number, z: number, g: number, height: number): boolean {
    const r = RADIUS + PERSON;
    for (const p of this.people) {
      if (p.y1 <= g + STEP_UP || p.y0 >= g + height) continue;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < r && d < Math.hypot(from.x - p.x, from.z - p.z) - 1e-9) return true;
    }
    return false;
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
    // On a ladder, walking into it climbs and walking back comes down.
    if (at.climb) {
      const l = this.ladders[at.climb.ladder];
      return this.climb(at, dx * l.ux + dz * l.uz);
    }
    const onto = this.ladderAhead(at, dx, dz);
    if (onto >= 0) {
      this.mount(at, onto);
      return this.climb(at, len);
    }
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

/**
 * The ladders of rungs in a scene: props "<name>ladder-rung-<n>", their foot found by carrying the line of the rungs
 * down to the floor, their top at the top of their rails ("<name>ladder-rail-*") or a rung's spacing over the last.
 */
function findLadders(scene: Scene): Omit<Ladder, "reach">[] {
  const groups = new Map<string, Vec3[]>();
  for (const p of scene.props) {
    const m = /^(.*ladder)-rung-\d+$/.exec(p.id);
    if (!m) continue;
    if (!groups.has(m[1])) groups.set(m[1], []);
    groups.get(m[1])!.push(p.position);
  }
  const out: Omit<Ladder, "reach">[] = [];
  for (const [id, rungs] of groups) {
    if (rungs.length < 2) continue;
    rungs.sort((a, b) => a[1] - b[1]);
    const lo = rungs[0];
    const hi = rungs[rungs.length - 1];
    const rise = hi[1] - lo[1];
    if (rise < 0.5) continue;
    // Along the ladder per metre of height.
    const along = (y: number): Vec3 => {
      const t = (y - lo[1]) / rise;
      return [lo[0] + (hi[0] - lo[0]) * t, y, lo[2] + (hi[2] - lo[2]) * t];
    };
    const rails = scene.props.filter((p) => p.id.startsWith(`${id}-rail-`));
    const topY = rails.length ? Math.max(...rails.map((p) => p.position[1] + p.size[1] / 2)) : hi[1] + rise / (rungs.length - 1);
    const floors = scene.rooms
      .filter((r) => (r.y ?? 0) <= lo[1] && floorRects(r).some(([x0, z0, x1, z1]) => lo[0] >= x0 && lo[0] <= x1 && lo[2] >= z0 && lo[2] <= z1))
      .map((r) => r.y ?? 0);
    const floorY = floors.length ? Math.max(...floors) : 0;
    const foot = along(floorY);
    const top = along(topY);
    const run = Math.hypot(top[0] - foot[0], top[2] - foot[2]);
    if (run < 1e-3) continue;
    out.push({
      id, foot, top,
      ux: (top[0] - foot[0]) / run, uz: (top[2] - foot[2]) / run,
      length: Math.hypot(run, top[1] - foot[1]),
    });
  }
  return out;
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
