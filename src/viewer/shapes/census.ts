import type { Prop, Scene } from "../../game/types";
import { Shaper } from "./index";
import { triangles } from "./model";

// Dev only, never imported by the game: counts what shapes cost and lists what is still a box. From the browser
// console on the dev server:
//   const c = await import("/src/viewer/shapes/census.ts");
//   c.census([...deposit.game.chapters.flatMap((c) => c.items), deposit.game.house]);
//   c.boxes(deposit.game.house);

type Named = Scene & { id?: string };

/** Triangles a scene's shapes and strands cost at a detail (1 full, 0.5 low). */
export function cost(scene: Named, detail = 1): { total: number; byShape: Map<string, { n: number; tris: number }> } {
  const shaper = new Shaper(scene.props, detail);
  const byShape = new Map<string, { n: number; tris: number }>();
  let total = 0;
  for (const p of scene.props) {
    if (p.decal) continue;
    const role = shaper.role(p);
    let tris = 0;
    let name = p.shape ?? "";
    if (role.kind === "shape") tris = triangles(role.parts);
    else if (role.kind === "strand") {
      tris = role.pieces.reduce((n, q) => n + (q.geometry.index ? q.geometry.index.count : q.geometry.getAttribute("position").count) / 3, 0);
      name = `strand:${p.strand ?? "?"}`;
    }
    if (role.kind === "shape") for (const q of role.parts) q.geometry.dispose();
    if (role.kind === "strand") for (const q of role.pieces) q.geometry.dispose();
    if (!tris) continue;
    total += tris;
    const e = byShape.get(name) ?? { n: 0, tris: 0 };
    e.n++;
    e.tris += tris;
    byShape.set(name, e);
  }
  return { total, byShape };
}

/** Per scene: full and low totals, and the top shapes by triangles at full detail. Logged and returned. */
export function census(scenes: Named[], top = 15): string {
  const lines: string[] = [];
  const all = new Map<string, { n: number; tris: number }>();
  for (const sc of scenes) {
    const full = cost(sc, 1);
    const low = cost(sc, 0.5);
    lines.push(`${(sc.id ?? "house").padEnd(6)} full ${String(Math.round(full.total)).padStart(6)}  low ${String(Math.round(low.total)).padStart(6)}`);
    for (const [k, v] of full.byShape) {
      const e = all.get(k) ?? { n: 0, tris: 0 };
      e.n += v.n;
      e.tris += v.tris;
      all.set(k, e);
    }
    const best = [...full.byShape].sort((a, b) => b[1].tris - a[1].tris).slice(0, top);
    lines.push(`    ${best.map(([k, v]) => `${k} ${v.n}x${Math.round(v.tris / v.n)}=${Math.round(v.tris)}`).join(", ")}`);
  }
  const out = lines.join("\n");
  console.log(out);
  return out;
}

/** What a scene still draws as a bare box: no shape, strand or cover, and not a mark, tag, touch area or body. */
export function boxes(scene: Named): string {
  const shaper = new Shaper(scene.props, 1);
  const bare = scene.props.filter((p: Prop) => {
    if (p.decal || p.tag || p.hit || p.body || p.standIn || p.covered || p.strand) return false;
    const role = shaper.role(p);
    if (role.kind === "shape") for (const q of role.parts) q.geometry.dispose();
    if (role.kind === "strand") for (const q of role.pieces) q.geometry.dispose();
    return role.kind === "box";
  });
  bare.sort((a, b) => b.size[0] * b.size[1] * b.size[2] - a.size[0] * a.size[1] * a.size[2]);
  const out = bare
    .map((p) => `${p.id.padEnd(28)} ${p.size.map((v) => v.toFixed(2)).join("x").padEnd(18)} ${p.color ?? ""}${p.text || p.mark || p.cells || p.wedding ? " [lettered]" : ""}${p.shape ? ` [shape ${p.shape} missing]` : ""}`)
    .join("\n");
  console.log(`${scene.id ?? "house"}: ${bare.length} boxes\n${out}`);
  return `${scene.id ?? "house"}: ${bare.length} boxes\n${out}`;
}
