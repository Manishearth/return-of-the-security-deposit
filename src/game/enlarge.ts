import { built, type Area, type DamageSpot, type Face, type Figure, type Game, type House, type Id, type Moment, type Opening, type Prop, type Rect, type Room, type Scene, type Vantage, type Vec3 } from "./types";
import { houseFixtures } from "./house";

// The house is built bigger on plan than it is authored. Every scene in this
// folder is written in plan metres, at the size of a real house; the game
// exports it enlarged by K on plan (x and z, about the plan origin), and
// nothing outside this folder sees the plan. Heights never change: people,
// ceilings, tables, worktops, doors and anything held keep their real size.
//
// Built things (rooms, walls, openings, the house's fixtures) grow: position
// and plan size scale by K. Loose things (figures, and everything a scene
// adds that is not built) keep their size and move as rigid pieces: a piece
// is everything that touches (a figure with its hands and what they hold),
// moved by (K - 1) times its anchor (its figure's feet, the middle of its
// figures, or its biggest prop). Where a piece touches a built surface (a hand
// on a door, a photograph on a wall, a saw in a door frame) it keeps its
// distance from that surface instead. Ropes strung between two pieces stretch.
// Prop.enlarge overrides all of this where it gets a scene wrong.
//
// With K = 1 the enlargement is exact identity (scripts/enlarge-identity.ts).

/** How much bigger the house is built on plan than it is authored. */
export const K = 1.25;

/** A plan coordinate (x or z), or a plan length, at the house's built size. */
export const grow = (v: number, k = K): number => v * k;
/** A plan point at the house's built size: x and z grow, y stays. */
export const growPoint = ([x, y, z]: Vec3, k = K): Vec3 => [x * k, y, z * k];
export const growRect = ([x0, z0, x1, z1]: Rect, k = K): Rect => [x0 * k, z0 * k, x1 * k, z1 * k];
export const growArea = (a: Area, k = K): Area => ({ min: growPoint(a.min, k), max: growPoint(a.max, k) });

const shifts = new Map<string, Vec3>();
/**
 * How far a figure of a moment was moved from its plan position (add it to a plan point that moves with the figure:
 * a pose's hand pinned to a point in plan metres). Zero for anything unknown.
 */
export const figureShift = (scene: Id, figure: Id): Vec3 => shifts.get(`${scene}/figure/${figure}`) ?? [0, 0, 0];
/** How far a prop of a moment was moved (its centre), or null. */
export const propShift = (scene: Id, prop: Id): Vec3 | null => shifts.get(`${scene}/prop/${prop}`) ?? null;
const follows = new Map<Id, (p: Vec3) => Vec3>();
/**
 * A plan point of a moment (somewhere looked at, or touched) where it is now: moved with the loose thing it is on or
 * next to (within 0.35 m), else grown with the house.
 */
export const growAt = (scene: Id, p: Vec3, k = K): Vec3 => follows.get(scene)?.(p) ?? growPoint(p, k);

// ---------------------------------------------------------------- rooms and areas

function growOpening(o: Opening, k: number): Opening {
  return { ...o, from: o.from * k, to: o.to * k };
}

export function growRoom(r: Room, k = K): Room {
  const out: Room = { ...r, min: [r.min[0] * k, r.min[1] * k], max: [r.max[0] * k, r.max[1] * k] };
  if (r.openings) out.openings = r.openings.map((o) => growOpening(o, k));
  if (r.floorHoles) out.floorHoles = r.floorHoles.map((h) => growRect(h, k));
  if (r.ceilingHoles) out.ceilingHoles = r.ceilingHoles.map((h) => growRect(h, k));
  return out;
}

// ---------------------------------------------------------------- what is built

/** Ids of everything houseFixtures builds, under any options: the house's own fixtures. */
const FIXTURES = new Set<string>(
  [{}, { hatch: true }, { garden: false }, { now: true }, { basementDoor: "none" as const }, { clock: "0:00" }]
    .flatMap((o) => houseFixtures(o).map((p) => p.id)),
);

/** Whether a prop is part of the house (grows) rather than loose. */
export const isBuilt = (p: Prop): boolean => p.enlarge === "built" || (p.enlarge === undefined && FIXTURES.has(p.id));

// ---------------------------------------------------------------- boxes

interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }

/** A prop's axis-aligned bounds (a turned prop's footprint is bounded by its turned corners). */
function boxOf(p: Prop): Box {
  const [x, y, z] = p.position;
  const [sx, sy, sz] = p.size;
  const t = ((p.turn ?? 0) * Math.PI) / 180;
  const c = Math.abs(Math.cos(t));
  const s = Math.abs(Math.sin(t));
  const hx = (c * sx + s * sz) / 2;
  const hz = (s * sx + c * sz) / 2;
  return { x0: x - hx, x1: x + hx, y0: y - sy / 2, y1: y + sy / 2, z0: z - hz, z1: z + hz };
}

/** How far apart two intervals are (negative: how deeply they overlap). */
const gap = (a0: number, a1: number, b0: number, b1: number): number => Math.max(b0 - a1, a0 - b1);
const touching = (a: Box, b: Box, m: number): boolean =>
  gap(a.x0, a.x1, b.x0, b.x1) <= m && gap(a.y0, a.y1, b.y0, b.y1) <= m && gap(a.z0, a.z1, b.z0, b.z1) <= m;

/** Loose things this close are one piece. */
const GLUE = 0.02;
/** Loose things this close to a built surface keep their distance from it. */
const PIN = 0.05;
/** A figure's body, for touching: this far round its feet. */
const BODY = 0.2;

function figureBox(f: Figure, faces: Map<Id, Face>): Box {
  const face = faces.get(f.face);
  const tall = (face?.height ?? 1.7) * (f.height ?? (f.sitting ? 0.55 : 1));
  const r = face?.cat ? 0.3 : BODY;
  const [x, y, z] = f.position;
  return { x0: x - r, x1: x + r, y0: y, y1: y + tall, z0: z - r, z1: z + r };
}

// ---------------------------------------------------------------- built surfaces a loose piece can rest against

/**
 * A vertical face of the house, as a box to test against: facing along `axis` (0 x, 2 z) at plan coordinate `at`,
 * where it pins; `slack` is how far the face stands out from `at` (half a wall's thickness).
 */
interface Surface { box: Box; axis: 0 | 2; at: number; slack: number; id: string }

const WALL = 0.08;

function wallSurfaces(rooms: Room[]): Surface[] {
  const out: Surface[] = [];
  for (const r of rooms) {
    const y = r.y ?? 0;
    const [x0, z0] = r.min;
    const [x1, z1] = r.max;
    const sides: ["n" | "s" | "e" | "w", number, number, number][] = [["n", z0, x0, x1], ["s", z1, x0, x1], ["w", x0, z0, z1], ["e", x1, z0, z1]];
    for (const [wall, fixed, a, b] of sides) {
      if (!(r.walls ?? "nsew").includes(wall)) continue;
      const alongX = wall === "n" || wall === "s";
      const normal: 0 | 2 = alongX ? 2 : 0;
      const along: 0 | 2 = alongX ? 0 : 2;
      const mk = (s0: number, s1: number, n0: number, n1: number): Box =>
        alongX ? { x0: s0, x1: s1, y0: y, y1: y + r.height, z0: n0, z1: n1 } : { x0: n0, x1: n1, y0: y, y1: y + r.height, z0: s0, z1: s1 };
      // The wall's face, the whole side (a window's glass, a doorway's plane too): pins across the wall.
      out.push({ box: mk(a, b, fixed - WALL / 2, fixed + WALL / 2), axis: normal, at: fixed, slack: WALL / 2, id: `${r.id}-${wall}` });
      // The jambs: each opening's edges pin along the wall.
      for (const o of (r.openings ?? []).filter((q) => q.wall === wall)) {
        for (const e of [o.from, o.to]) {
          if (e <= a + 1e-6 || e >= b - 1e-6) continue;
          const lo = y + (o.bottom ?? 0);
          const hi = y + (o.top ?? 2.1);
          const bx = mk(e, e, fixed - WALL / 2, fixed + WALL / 2);
          out.push({ box: { ...bx, y0: lo, y1: hi }, axis: along, at: e, slack: 0, id: `${r.id}-${wall}-jamb` });
        }
      }
    }
  }
  return out;
}

function propSurfaces(props: Prop[]): Surface[] {
  const out: Surface[] = [];
  for (const p of props) {
    // (Not something flat on the ground, a path or a fallen panel: a wheel or a foot beside it is not held by it.)
    if (p.walk || p.hit || p.decal || p.size[1] < 0.06) continue;
    const b = boxOf(p);
    // Each of its four sides, as a face to rest against; the face itself grows with the prop.
    out.push({ box: { ...b, x1: b.x0 }, axis: 0, at: b.x0, slack: 0, id: p.id });
    out.push({ box: { ...b, x0: b.x1 }, axis: 0, at: b.x1, slack: 0, id: p.id });
    out.push({ box: { ...b, z1: b.z0 }, axis: 2, at: b.z0, slack: 0, id: p.id });
    out.push({ box: { ...b, z0: b.z1 }, axis: 2, at: b.z1, slack: 0, id: p.id });
  }
  return out;
}

/** Where a loose box is pinned on each axis by the surfaces it rests against or is set into: plan coordinates. */
function pinsOf(b: Box, faces: Surface[], solids: Box[]): [number[], number[]] {
  const pins: [number[], number[]] = [[], []];
  for (const s of faces) {
    const o = s.box;
    if (gap(b.y0, b.y1, o.y0, o.y1) > -0.005) continue;
    const other = s.axis === 0 ? gap(b.z0, b.z1, o.z0, o.z1) : gap(b.x0, b.x1, o.x0, o.x1);
    if (other > -0.002) continue;
    const g = s.axis === 0 ? gap(b.x0, b.x1, o.x0, o.x1) : gap(b.z0, b.z1, o.z0, o.z1);
    // Against the face, or through it a little (a hand on a door, an elbow through a pane, a hook in a wall); not a
    // big thing that merely stands across it.
    const lo = s.axis === 0 ? b.x0 : b.z0;
    const hi = s.axis === 0 ? b.x1 : b.z1;
    if (g <= PIN && Math.min(Math.abs(lo - s.at), Math.abs(hi - s.at)) <= PIN + s.slack) pins[s.axis === 0 ? 0 : 1].push(s.at);
  }
  // Set into a built thing (a notch in a jamb, a hole in a bed): it keeps its own place on it.
  for (const o of solids) {
    // Within its height (a notch in a jamb), not standing on it and rising out of it (a wheel on a lawn).
    if (gap(b.y0, b.y1, o.y0, o.y1) > -0.008 || b.y0 < o.y0 - 0.005 || b.y1 > o.y1 + 0.005) continue;
    const cx = (b.x0 + b.x1) / 2;
    const cz = (b.z0 + b.z1) / 2;
    if (cx > o.x0 && cx < o.x1 && cz > o.z0 && cz < o.z1) {
      pins[0].push(cx);
      pins[1].push(cz);
    }
  }
  return pins;
}

// ---------------------------------------------------------------- pieces

class Union {
  private up: number[] = [];
  add(): number {
    this.up.push(this.up.length);
    return this.up.length - 1;
  }
  find(i: number): number {
    while (this.up[i] !== i) i = this.up[i] = this.up[this.up[i]];
    return i;
  }
  join(a: number, b: number): void {
    this.up[this.find(a)] = this.find(b);
  }
}

const chainName = (id: string): string | null => /^(.*)-(\d+)$/.exec(id)?.[1] ?? null;
const chainIndex = (id: string): number => Number(/-(\d+)$/.exec(id)?.[1] ?? 0);

/** What the enlargement did to one scene, for checking it (scripts/enlarge-check.ts). */
export interface Report {
  pieces: { figures: Id[]; props: Id[]; anchor: string; shift: Vec3; pins: [number[], number[]]; pinnedBy: string[] }[];
}

interface Ctx {
  /** This scene's id, for the shift registry; the present day's stages share "house". */
  id: Id;
  k: number;
  faces: Map<Id, Face>;
  report?: Report;
}

/** One scene at the house's built size. Pure: the plan scene is not touched. */
export function growScene<S extends Scene>(scene: S, ctx: Ctx): S {
  const { k } = ctx;
  const f = k - 1;
  const rooms = scene.rooms.map((r) => growRoom(r, k));
  const props = scene.props;
  const figures = scene.figures;

  const builtProps = props.filter(isBuilt);
  const faces = [...wallSurfaces(scene.rooms), ...propSurfaces(builtProps)];
  const solids = builtProps.filter((p) => !p.walk && !p.hit && !p.decal).map(boxOf);

  // Nodes: figures first, then props (built ones never join), then keys named by { with }.
  const u = new Union();
  const figNode = figures.map(() => u.add());
  const propNode = props.map(() => u.add());
  const keys = new Map<string, number>();
  const key = (k: string): number => keys.get(k) ?? (keys.set(k, u.add()), keys.get(k)!);
  const boxes = props.map(boxOf);
  const figBoxes = figures.map((g) => figureBox(g, ctx.faces));
  const loose = (i: number): boolean => !isBuilt(props[i]);
  const stretch = (i: number): boolean => props[i].enlarge === "stretch";
  /** Props that join pieces by touching. */
  const sticky = (i: number): boolean => loose(i) && !stretch(i) && !props[i].hit && !props[i].decal && props[i].enlarge !== "loose";

  // A body part belongs to its figure (the nearest, if it does not say).
  props.forEach((p, i) => {
    if (!p.body || !loose(i)) return;
    let j = p.body === true ? -1 : figures.findIndex((g) => g.id === (p.body as { figure: Id }).figure);
    if (j < 0) {
      let best = Infinity;
      figures.forEach((g, n) => {
        const d = Math.hypot(g.position[0] - p.position[0], g.position[2] - p.position[2]);
        if (d < best) [best, j] = [d, n];
      });
    }
    if (j >= 0) u.join(propNode[i], figNode[j]);
  });
  // Named groupings.
  props.forEach((p, i) => {
    const e = p.enlarge;
    if (!e || typeof e !== "object" || !("with" in e)) return;
    const fig = figures.findIndex((g) => g.id === e.with);
    if (fig >= 0) u.join(propNode[i], figNode[fig]);
    const other = props.findIndex((q) => q.id === e.with);
    if (other >= 0) u.join(propNode[i], propNode[other]);
    u.join(propNode[i], key(e.with));
  });
  // Touching (a prop that names its piece joins that piece only).
  const named = (i: number): boolean => typeof props[i].enlarge === "object" && "with" in (props[i].enlarge as object);
  for (let i = 0; i < props.length; i++) {
    if (!sticky(i) || named(i)) continue;
    for (let j = i + 1; j < props.length; j++) if (sticky(j) && !named(j) && touching(boxes[i], boxes[j], GLUE)) u.join(propNode[i], propNode[j]);
    figures.forEach((g, n) => {
      const b = boxes[i];
      if (!touching(b, figBoxes[n], GLUE)) return;
      // Flat on the floor (a rug, a puddle, a doormat): only under the feet.
      if (b.y1 <= g.position[1] + 0.03) {
        const [x, , z] = g.position;
        if (x < b.x0 - GLUE || x > b.x1 + GLUE || z < b.z0 - GLUE || z > b.z1 + GLUE) return;
      }
      u.join(propNode[i], figNode[n]);
    });
  }
  // A painted mark goes with its stand-in.
  props.forEach((p, i) => {
    if (!p.decal || !loose(i)) return;
    let best = Infinity;
    let j = -1;
    props.forEach((q, n) => {
      if (q.standIn !== p.decal!.name || !loose(n)) return;
      const d = Math.hypot(q.position[0] - p.position[0], q.position[1] - p.position[1], q.position[2] - p.position[2]);
      if (d < best) [best, j] = [d, n];
    });
    if (j >= 0) u.join(propNode[i], propNode[j]);
  });

  // Each piece's shift.
  interface Piece { figs: number[]; props: number[] }
  const pieces = new Map<number, Piece>();
  const pieceOf = (node: number): Piece => {
    const r = u.find(node);
    let p = pieces.get(r);
    if (!p) pieces.set(r, (p = { figs: [], props: [] }));
    return p;
  };
  figures.forEach((_, n) => pieceOf(figNode[n]).figs.push(n));
  props.forEach((_, i) => {
    if (loose(i) && !stretch(i)) pieceOf(propNode[i]).props.push(i);
  });
  const shiftOf = new Map<number, Vec3>();
  for (const [root, piece] of pieces) {
    let shift: Vec3 | null = null;
    let anchor = "";
    const pins: [number[], number[]] = [[], []];
    const pinnedBy: string[] = [];
    const as = piece.props.map((i) => props[i].enlarge).find((e): e is { as: string } => typeof e === "object" && "as" in e);
    const pinned = piece.props.find((i) => props[i].enlarge === "anchor");
    if (as) {
      const [m, id] = as.as.split("/");
      shift = propShift(m, id);
      if (!shift) throw new Error(`enlarge: ${as.as} has not been enlarged (or does not exist)`);
      anchor = `as ${as.as}`;
    } else if (pinned !== undefined) {
      const c = props[pinned].position;
      shift = [f * c[0], 0, f * c[2]];
      anchor = props[pinned].id;
    } else {
      let ax = 0;
      let az = 0;
      if (piece.figs.length) {
        for (const n of piece.figs) {
          ax += figures[n].position[0] / piece.figs.length;
          az += figures[n].position[2] / piece.figs.length;
        }
        anchor = piece.figs.map((n) => figures[n].id).join("+");
      } else {
        let big = -1;
        let best = -Infinity;
        for (const i of piece.props) {
          const b = boxes[i];
          const area = (b.x1 - b.x0) * (b.z1 - b.z0) + 1e-9 * (b.y1 - b.y0);
          if (area > best) [best, big] = [area, i];
        }
        [ax, , az] = props[big].position;
        anchor = props[big].id;
      }
      for (const i of piece.props) {
        const [px, pz] = pinsOf(boxes[i], faces, solids);
        pins[0].push(...px);
        pins[1].push(...pz);
        if (ctx.report && px.length + pz.length) pinnedBy.push(`${props[i].id} x[${px.join(" ")}] z[${pz.join(" ")}]`);
      }
      const mean = (l: number[]): number => l.reduce((s, v) => s + v, 0) / l.length;
      shift = [f * (pins[0].length ? mean(pins[0]) : ax), 0, f * (pins[1].length ? mean(pins[1]) : az)];
    }
    shiftOf.set(root, shift);
    ctx.report?.pieces.push({ figures: piece.figs.map((n) => figures[n].id), props: piece.props.map((i) => props[i].id), anchor, shift, pins, pinnedBy });
  }

  // Ropes: each end moves with what it touches; the links between are spread along.
  const linkShift = new Map<number, Vec3>();
  const chains = new Map<string, number[]>();
  props.forEach((p, i) => {
    if (!stretch(i)) return;
    const name = chainName(p.id) ?? p.id;
    chains.set(name, [...(chains.get(name) ?? []), i]);
  });
  for (const links of chains.values()) {
    links.sort((a, b) => chainIndex(props[a].id) - chainIndex(props[b].id));
    const endShift = (i: number): Vec3 => {
      const b = boxes[i];
      let best = Infinity;
      let s: Vec3 | null = null;
      props.forEach((_q, j) => {
        if (!sticky(j)) return;
        const d = Math.max(gap(b.x0, b.x1, boxes[j].x0, boxes[j].x1), gap(b.y0, b.y1, boxes[j].y0, boxes[j].y1), gap(b.z0, b.z1, boxes[j].z0, boxes[j].z1));
        if (d <= PIN && d < best) [best, s] = [d, shiftOf.get(u.find(propNode[j]))!];
      });
      figures.forEach((_g, n) => {
        const fb = figBoxes[n];
        const d = Math.max(gap(b.x0, b.x1, fb.x0, fb.x1), gap(b.y0, b.y1, fb.y0, fb.y1), gap(b.z0, b.z1, fb.z0, fb.z1));
        if (d <= GLUE && d < best) [best, s] = [d, shiftOf.get(u.find(figNode[n]))!];
      });
      const c = props[i].position;
      return s ?? [f * c[0], 0, f * c[2]];
    };
    const a = endShift(links[0]);
    const c = endShift(links[links.length - 1]);
    links.forEach((i, n) => {
      const t = links.length === 1 ? 0.5 : n / (links.length - 1);
      linkShift.set(i, [a[0] + (c[0] - a[0]) * t, 0, a[2] + (c[2] - a[2]) * t]);
    });
  }

  const shiftAt = (i: number): Vec3 => linkShift.get(i) ?? shiftOf.get(u.find(propNode[i]))!;
  const moved = (p: Vec3, s: Vec3): Vec3 => [p[0] + s[0], p[1], p[2] + s[2]];

  const outProps: Prop[] = props.map((p, i) => {
    const { enlarge: _, ...rest } = p;
    if (!loose(i)) return { ...rest, position: growPoint(p.position, k), size: [p.size[0] * k, p.size[1], p.size[2] * k] };
    const s = shiftAt(i);
    shifts.set(`${ctx.id}/prop/${p.id}`, s);
    return { ...rest, position: moved(p.position, s) };
  });
  const outFigures: Figure[] = figures.map((g, n) => {
    const s = shiftOf.get(u.find(figNode[n]))!;
    shifts.set(`${ctx.id}/figure/${g.id}`, s);
    return { ...g, position: moved(g.position, s) };
  });

  /** A point that is looked at or touched: moved with the loose thing it is on, if any, else with the house. */
  const follow = (p: Vec3): Vec3 => {
    let best = 0.35;
    let s: Vec3 | null = null;
    props.forEach((q, i) => {
      if (!loose(i) || q.hit) return;
      const b = boxes[i];
      const d = Math.hypot(Math.max(0, b.x0 - p[0], p[0] - b.x1), Math.max(0, b.y0 - p[1], p[1] - b.y1), Math.max(0, b.z0 - p[2], p[2] - b.z1));
      if (d < best) [best, s] = [d, shiftAt(i)];
    });
    figures.forEach((_, n) => {
      const b = figBoxes[n];
      const d = Math.hypot(Math.max(0, b.x0 - p[0], p[0] - b.x1), Math.max(0, b.y0 - p[1], p[1] - b.y1 - 0.3), Math.max(0, b.z0 - p[2], p[2] - b.z1));
      if (d < best) [best, s] = [d, shiftOf.get(u.find(figNode[n]))!];
    });
    return s ? moved(p, s) : growPoint(p, k);
  };
  follows.set(ctx.id, follow);

  const out: S = {
    ...scene,
    rooms,
    vantages: scene.vantages.map((v): Vantage => ({ ...v, position: growPoint(v.position, k), lookAt: follow(v.lookAt) })),
    figures: outFigures,
    props: outProps,
  };
  if (scene.reach) out.reach = { ...scene.reach, walk: scene.reach.walk.map((a) => growArea(a, k)), ...(scene.reach.seen ? { seen: scene.reach.seen.map((a) => growArea(a, k)) } : {}) };
  if (scene.damage) out.damage = scene.damage.map((d) => ({ ...d, focus: follow(d.focus) }));
  if (scene.lamps) out.lamps = scene.lamps.map((l) => growPoint(l, k));
  return out;
}

// ---------------------------------------------------------------- the game

function growHouse(house: House, ctx: Omit<Ctx, "id">): House {
  const cache = new Map<Scene, Scene>();
  const stage = (s: Scene): Scene => {
    let g = cache.get(s);
    if (!g) cache.set(s, (g = growScene(s, { ...ctx, id: "house" })));
    return g;
  };
  const scene = stage(house.scene);
  const spots = house.spots.map((s): DamageSpot => {
    // Where the damage is: as the scene moved it (on something loose, it moved with that).
    const n = house.scene.damage?.findIndex((d) => d.item === s.item && d.focus.every((v, i) => v === s.focus[i])) ?? -1;
    const focus = n >= 0 ? scene.damage![n].focus : growPoint(s.focus, ctx.k);
    return { ...s, focus, stand: growPoint(s.stand, ctx.k), ...(s.look ? { look: growPoint(s.look, ctx.k) } : {}) };
  });
  const staged = house.staged;
  return { ...house, scene, spots, ...(staged ? { staged: (open: (chapter: Id) => boolean) => stage(staged(open)) } : {}) };
}

/** The game at the house's built size (K): what every consumer sees. */
export function growGame(game: Game, k = K, report?: Map<Id, Report>): Game {
  const faces = new Map(game.faces.map((f) => [f.id, f]));
  const chapters = game.chapters.map((c) => ({
    ...c,
    items: c.items.map((item) => {
      if (!built(item)) return item;
      const r: Report | undefined = report ? { pieces: [] } : undefined;
      if (r) report!.set(item.id, r);
      return growScene(item as Moment, { id: item.id, k, faces, report: r });
    }),
  }));
  // After the moments: the present day's damage can follow how its moment moved (Enlarge { as }).
  const r: Report | undefined = report ? { pieces: [] } : undefined;
  if (r) report!.set("house", r);
  return { ...game, chapters, house: growHouse(game.house, { k, faces, report: r }) };
}
