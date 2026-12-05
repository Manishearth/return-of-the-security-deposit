// CLI: node --experimental-strip-types scripts/enlarge-check.ts [scene-id ...] [-v]
//
// Looks for what the house's enlargement (src/game/enlarge.ts) got wrong, scene
// by scene, comparing each scene as authored (plan) with the scene as built
// (K bigger on plan): a figure that ends up in a wall or in something built, a
// loose thing that rested against something built and no longer does, a loose
// thing that now runs into something built or into another loose piece, and a
// figure whose feet changed room. Prints what it finds (nothing is a failure:
// a few centimetres are expected; read the list). With -v, also the pieces the
// enlargement formed and how each moved.

import { register } from "node:module";

const HOOK = `
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (e) {
    if (/^\\.{1,2}\\//.test(specifier) && !/\\.[cm]?[jt]s$/.test(specifier)) return next(specifier + ".ts", context);
    throw e;
  }
}`;
register("data:text/javascript," + encodeURIComponent(HOOK));

const { plan } = await import("../src/game/deposit.ts");
const E = await import("../src/game/enlarge.ts");
const T = await import("../src/game/types.ts");
type Game = import("../src/game/types.ts").Game;
type Scene = import("../src/game/types.ts").Scene;
type Prop = import("../src/game/types.ts").Prop;
type Figure = import("../src/game/types.ts").Figure;
type Room = import("../src/game/types.ts").Room;
type Report = import("../src/game/enlarge.ts").Report;

const args = process.argv.slice(2);
const verbose = args.includes("-v");
const only = args.filter((a) => a !== "-v");

const reports = new Map<string, Report>();
const world: Game = E.growGame(plan, E.K, reports);
const faces = new Map(plan.faces.map((f) => [f.id, f]));

interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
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
function figBox(f: Figure): Box {
  const face = faces.get(f.face);
  const tall = (face?.height ?? 1.7) * (f.height ?? (f.sitting ? 0.55 : 1));
  const r = face?.cat ? 0.12 : 0.12;
  const [x, y, z] = f.position;
  return { x0: x - r, x1: x + r, y0: y + 0.15, y1: y + Math.max(0.3, tall - 0.1), z0: z - r, z1: z + r };
}
/** Largest gap between two boxes over the axes (negative: overlap depth, the smallest over the axes). */
const gap = (a: Box, b: Box): number =>
  Math.max(b.x0 - a.x1, a.x0 - b.x1, b.y0 - a.y1, a.y0 - b.y1, b.z0 - a.z1, a.z0 - b.z1);

/** The walls as boxes, openings cut out. */
function walls(rooms: Room[], thick: number): { box: Box; id: string }[] {
  const out: { box: Box; id: string }[] = [];
  for (const r of rooms) {
    const y = r.y ?? 0;
    const sides: ["n" | "s" | "e" | "w", number, number, number][] = [["n", r.min[1], r.min[0], r.max[0]], ["s", r.max[1], r.min[0], r.max[0]], ["w", r.min[0], r.min[1], r.max[1]], ["e", r.max[0], r.min[1], r.max[1]]];
    for (const [w, fixed, a, b] of sides) {
      if (!(r.walls ?? "nsew").includes(w)) continue;
      const along = w === "n" || w === "s";
      const mk = (s0: number, s1: number, h0: number, h1: number): Box =>
        along ? { x0: s0, x1: s1, y0: h0, y1: h1, z0: fixed - thick / 2, z1: fixed + thick / 2 } : { x0: fixed - thick / 2, x1: fixed + thick / 2, y0: h0, y1: h1, z0: s0, z1: s1 };
      const ops = (r.openings ?? []).filter((o) => o.wall === w).sort((p, q) => p.from - q.from);
      let at = a;
      for (const o of ops) {
        if (o.from > at) out.push({ box: mk(at, o.from, y, y + r.height), id: `${r.id}.${w}` });
        if ((o.bottom ?? 0) > 0) out.push({ box: mk(o.from, o.to, y, y + (o.bottom ?? 0)), id: `${r.id}.${w} sill` });
        if ((o.top ?? 2.1) < r.height) out.push({ box: mk(o.from, o.to, y + (o.top ?? 2.1), y + r.height), id: `${r.id}.${w} lintel` });
        at = Math.max(at, o.to);
      }
      if (b > at) out.push({ box: mk(at, b, y, y + r.height), id: `${r.id}.${w}` });
    }
  }
  return out;
}
function roomOf(rooms: Room[], p: [number, number, number]): string {
  const r = rooms.find((q) => Math.abs((q.y ?? 0) - p[1]) < 1.0 && p[1] >= (q.y ?? 0) - 0.3 && T.floorRects(q).some(([x0, z0, x1, z1]) => p[0] >= x0 && p[0] <= x1 && p[2] >= z0 && p[2] <= z1));
  return r?.id ?? "outside";
}

const f2 = (v: number): string => v.toFixed(2);
let found = 0;

function check(id: string, P: Scene, W: Scene, report: Report | undefined): void {
  if (only.length && !only.includes(id)) return;
  const lines: string[] = [];
  const say = (s: string): void => {
    lines.push(s);
    found++;
  };
  const built = P.props.map(E.isBuilt);
  const solidBuilt = (s: Scene): { box: Box; id: string }[] => [
    ...walls(s.rooms, 0.08),
    ...s.props.filter((p, i) => built[i] && !p.hit && !p.decal && p.solid !== false && p.size[1] > 0.02).map((p) => ({ box: boxOf(p), id: p.id })),
  ];
  const sp = solidBuilt(P);
  const sw = solidBuilt(W);
  const pieceOf = new Map<string, number>();
  report?.pieces.forEach((pc, n) => {
    pc.props.forEach((p) => pieceOf.set(`p:${p}`, n));
    pc.figures.forEach((f) => pieceOf.set(`f:${f}`, n));
  });

  // Figures: in something built, or in another room.
  P.figures.forEach((fp, i) => {
    const fw = W.figures[i];
    const bp = figBox(fp);
    const bw = figBox(fw);
    sw.forEach((s, j) => {
      const d = gap(bw, s.box);
      if (d < -0.03 && gap(bp, sp[j].box) >= -0.03) say(`figure ${fp.id} now ${f2(-d)} into ${s.id}`);
    });
    const rp = roomOf(P.rooms, fp.position);
    const rw = roomOf(W.rooms, fw.position);
    if (rp !== rw) say(`figure ${fp.id} was in ${rp}, now in ${rw}`);
  });
  // Loose props.
  const lp = P.props.map((p, i) => ({ p, i })).filter(({ p, i }) => !built[i] && !p.hit && !p.decal);
  for (const { p, i } of lp) {
    const bp = boxOf(p);
    const bw = boxOf(W.props[i]);
    let worst = 0;
    let what = "";
    let lost = "";
    sw.forEach((s, j) => {
      const before = gap(bp, sp[j].box);
      const after = gap(bw, s.box);
      if (after < -0.03 && before >= -0.01 && after < worst) [worst, what] = [after, s.id];
      if (before <= 0.01 && before >= -0.05 && after > 0.06 && !lost) lost = `${s.id} (${f2(before)} -> ${f2(after)})`;
    });
    if (what) say(`prop ${p.id} now ${f2(-worst)} into ${what}`);
    if (lost) say(`prop ${p.id} no longer against ${lost}`);
  }
  // Loose against loose of another piece.
  const things = [
    ...lp.map(({ p, i }) => ({ key: `p:${p.id}`, bp: boxOf(p), bw: boxOf(W.props[i]), name: p.id })),
    ...P.figures.map((f, i) => ({ key: `f:${f.id}`, bp: figBox(f), bw: figBox(W.figures[i]), name: `figure ${f.id}` })),
  ];
  for (let a = 0; a < things.length; a++) {
    for (let b = a + 1; b < things.length; b++) {
      const A = things[a];
      const B = things[b];
      const pa = pieceOf.get(A.key);
      const pb = pieceOf.get(B.key);
      if (pa === undefined || pa === pb) continue;
      const before = gap(A.bp, B.bp);
      const after = gap(A.bw, B.bw);
      if (after < -0.04 && before > -0.01) say(`${A.name} now ${f2(-after)} into ${B.name}`);
      if (before <= 0.01 && after > 0.06 && (A.key.startsWith("f") || B.key.startsWith("f"))) say(`${A.name} and ${B.name} came apart (${f2(after)})`);
    }
  }
  // A chain of links (a rope, a shaft, an arm) whose links moved apart: a kink.
  const chains = new Map<string, number[]>();
  P.props.forEach((p, i) => {
    const m = /^(.*)-(\d+)$/.exec(p.id);
    if (m && !built[i]) chains.set(m[1], [...(chains.get(m[1]) ?? []), i]);
  });
  for (const [name, links] of chains) {
    if (links.length < 2) continue;
    links.sort((a, b) => Number(/-(\d+)$/.exec(P.props[a].id)![1]) - Number(/-(\d+)$/.exec(P.props[b].id)![1]));
    const moved = (i: number): [number, number] => [W.props[i].position[0] - P.props[i].position[0], W.props[i].position[2] - P.props[i].position[2]];
    let worst = 0;
    for (let n = 1; n < links.length; n++) {
      const a = moved(links[n - 1]);
      const c = moved(links[n]);
      worst = Math.max(worst, Math.hypot(a[0] - c[0], a[1] - c[1]));
    }
    if (worst > 0.03) say(`chain ${name} (${links.length} links) kinks ${f2(worst)} between links`);
  }
  if (lines.length || verbose) {
    console.log(`== ${id}`);
    for (const l of lines) console.log(`  ${l}`);
    if (verbose) {
      for (const pc of report?.pieces ?? []) {
        if (pc.props.length + pc.figures.length < 2 && !pc.pins[0].length && !pc.pins[1].length) continue;
        console.log(`  piece [${pc.figures.join(" ")}] ${pc.props.length} props (${pc.props.slice(0, 6).join(" ")}${pc.props.length > 6 ? " ..." : ""}) by ${pc.anchor} shift ${f2(pc.shift[0])},${f2(pc.shift[2])} pins x[${pc.pins[0].map(f2).join(" ")}] z[${pc.pins[1].map(f2).join(" ")}]`);
        for (const by of pc.pinnedBy) console.log(`      pinned: ${by}`);
      }
    }
  }
}

for (let c = 0; c < plan.chapters.length; c++) {
  plan.chapters[c].items.forEach((item, n) => {
    if (!T.built(item)) return;
    check(item.id, item, world.chapters[c].items[n] as Scene, reports.get(item.id));
  });
}
const stage = (g: Game, a: boolean, b: boolean): Scene => g.house.staged!((c) => (c === "c5" ? a : c === "ep" ? b : false));
for (const [a, b] of [[false, false], [true, false], [true, true]] as const) check(`house${a ? "G" : "g"}${b ? "B" : "b"}`, stage(plan, a, b), stage(world, a, b), reports.get("house"));
console.log(`${found} things to look at`);
