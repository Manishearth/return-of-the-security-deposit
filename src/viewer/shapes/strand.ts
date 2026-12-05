import * as THREE from "three";
import { softRibbon } from "./soft-ribbon";
import type { Prop } from "../../game/types";
import { sweep, v3, type Section, type V3 } from "./model";

// Strands: a chain of little boxes (house.ts `chain`: `name-0`, `name-1`, ...)
// whose links carry Prop.strand, drawn as one smooth rope, cord, strap or rail
// through the links' centres. Each link's stretch is its own piece (in its own
// colour, painted as that link would be), and the ends reach the outer faces
// of the end links, as the boxes did.

/** Whether a prop can be a strand's link (or a covered piece): plain, nothing lettered, touchable or worn. */
export const plainLink = (p: Prop): boolean =>
  !(p.text || p.mark || p.cells || p.wedding || p.damage || p.tag || p.hit || p.decal || p.standIn || p.body);

const LINK = /^(.*)-(\d+)$/;

/**
 * The strands among some props: each a run of consecutive plain links of one chain (two or more). A link that is
 * not plain breaks the run and is drawn as a box.
 */
export function findStrands(props: Prop[]): Prop[][] {
  const chains = new Map<string, Map<number, Prop>>();
  for (const p of props) {
    if (!p.strand) continue;
    const m = LINK.exec(p.id);
    if (!m) continue;
    if (!plainLink(p)) {
      console.warn(`strand link "${p.id}" is not a plain prop: drawn as a box`);
      continue;
    }
    if (!chains.has(m[1])) chains.set(m[1], new Map());
    chains.get(m[1])!.set(Number(m[2]), p);
  }
  const out: Prop[][] = [];
  for (const links of chains.values()) {
    const order = [...links.keys()].sort((a, b) => a - b);
    let run: Prop[] = [];
    let last = -2;
    for (const i of order) {
      if (i !== last + 1 && run.length) {
        if (run.length > 1) out.push(run);
        run = [];
      }
      run.push(links.get(i)!);
      last = i;
    }
    if (run.length > 1) out.push(run);
  }
  return out;
}

/** The pieces of one strand, in world coordinates: one per link, in the link's colour. */
export function strandPieces(links: Prop[], detail: number): { link: Prop; geometry: THREE.BufferGeometry; bare?: true }[] {
  const s = links[0].strand!;
  const n = links.length;
  const C = links.map((p) => v3(...p.position));
  const link = Math.min(...links[0].size);
  const width = s.width ?? link;
  const sec: Section = s.profile === "flat" ? { flat: [width, s.thick ?? width / 4], upright: s.upright } : { round: width / 2 };
  // Out to the far faces of the end links.
  const head = C[0].clone().add(C[0].clone().sub(C[1]).setLength(link / 2));
  const tail = C[n - 1].clone().add(C[n - 1].clone().sub(C[n - 2]).setLength(link / 2));
  const points = [head, ...C, tail];
  // Link i's stretch: from half way back to the link before to half way on to the next (control point i + 1).
  const k = n + 1;
  const cuts = [0, ...links.slice(0, -1).map((_, i) => (i + 1.5) / k), 1];
  // A step per link, and more where the strand bends (one per 6 degrees of turn); a straight rail needs no more.
  let turn = 0;
  for (let i = 1; i + 1 < points.length; i++) turn += points[i].clone().sub(points[i - 1]).angleTo(points[i + 1].clone().sub(points[i]));
  const along = Math.max(n, Math.round(Math.min(96, n + (turn * 180) / Math.PI / 6) * detail));
  // A cord of a few millimetres goes down to four sides at low quality (a key's cord, a necklace's).
  const sides = s.profile === "flat" ? 4 : Math.max(width < 0.008 && detail < 1 ? 4 : 5, Math.round((width > 0.02 ? 8 : 6) * Math.max(detail, 0.7)));
  const paths: V3[][] = [];
  if (s.pair) {
    // Two strands, together at the first link and spread across the width to `pair` apart at the last.
    const up = v3(0, 1, 0);
    for (const sign of [-1, 1]) {
      paths.push(points.map((p, i) => {
        const T = points[Math.min(points.length - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize();
        let W = s.upright ? up.clone().sub(T.clone().multiplyScalar(up.dot(T))) : up.clone().cross(T);
        if (W.lengthSq() < 1e-8) W = v3(1, 0, 0);
        const f = Math.max(0, (i - 1) / (n - 1));
        return p.clone().addScaledVector(W.normalize(), (sign * s.pair! * f) / 2);
      }));
    }
  } else {
    paths.push(points);
  }
  const out: { link: Prop; geometry: THREE.BufferGeometry; bare?: true }[] = [];
  const soft = /scarf|knit|rope|hose|flex|cord|yarn/.test(links[0].id);
  if (soft && s.profile === "flat") {
    for (const path of paths) {
      const parts = softRibbon({size:[1,1,1],color:links[0].color ?? "#a89a87",colors:[],rand:()=>.5,detail}, path.map(p=>p.toArray() as [number,number,number]), width, s.thick ?? width/4, undefined,
        {steps:Math.min(48,Math.max(14,n*2)),side:s.upright?[0,1,0]:[1,0,0]});
      const skin=parts[0].geometry;
      // Split only the indices, keeping the same transported normals at colour boundaries.
      const index=skin.index!; const count=index.count/6;
      const sideCount=Math.round(Math.max(8,12*detail));
      const stations=count/sideCount;
      for(let i=0;i<n;i++) {
        const first=Math.round(cuts[i]*stations)*sideCount*6;
        const last=Math.round(cuts[i+1]*stations)*sideCount*6;
        const geometry=skin.clone(); geometry.setIndex(Array.from(index.array.slice(first,last)));
        out.push({link:links[i],geometry,bare:true});
      }
      skin.dispose();
      out.push({link:links[0],geometry:parts[1].geometry});
    }
    return out;
  }

  for (const path of paths) {
    sweep(path, sec, sides, along, cuts).forEach((g, i) => out.push({ link: links[i], geometry: g, ...(soft ? {bare:true as const} : {}) }));
  }
  return out;
}
