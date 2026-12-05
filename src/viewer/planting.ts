import * as THREE from "three";
import type { Figure, Prop } from "../game/types";
import { V, worldUV, type Batch, type Batches } from "./build";
import type { Kit } from "./card";
import type { Garden } from "./looks";

// Planting and small life outside the house, as cut cards like everything
// else: blunt lobed outlines (never a leaf, never a flower shape: flowers are
// plain round dots), standing a few centimetres off a wall, fence or box, or
// lying flat on the ground (weeds in the present day's path, puddles). Nothing
// here takes taps or stands where it can be walked into: a card against a wall
// stands closer to it than the player ever gets (src/viewer/walk.ts RADIUS),
// and a flat one lies on the ground. Nothing is placed where a figure or a
// loose prop of the scene stands (`Clear`).

/** What the outside dressing knows about the scene. */
export interface Life {
  garden: Garden;
  /** Lamps on: night or the fire. */
  night: boolean;
  figures: Figure[];
  /** Inside the house (a point in a room), as card.ts tells it. */
  indoor: (x: number, y: number, z: number) => boolean;
  /** Lamplight added over glass and floors (card.ts glowMaterial). */
  glow: THREE.Material;
}

/** Seasonal tones: [back, front, flower dots] by how far the year has grown, or the vacant present. */
export function foliage(g: Garden): { back: string; front: string; dots: string[] } {
  if (g.vacant) return { back: "#67705a", front: "#7b8566", dots: [] };
  if (g.growth < 0.35) return { back: "#6f8463", front: "#93a67a", dots: ["#f1ebdc"] };
  if (g.growth < 0.75) return { back: "#5d7357", front: "#7f9770", dots: ["#f1ebdc", "#c9c0d3"] };
  return { back: "#56704f", front: "#78926a", dots: ["#f1ebdc", "#c9c0d3"] };
}

/** A painted, two-sided plant material (cards are seen from both sides). */
export function leafy(kit: Kit, color: string, ink = true): THREE.MeshLambertMaterial {
  return kit.mat({ color, outdoor: true, side: THREE.DoubleSide, noInk: !ink });
}

/**
 * A blunt, lobed outline `w` wide and about `h` tall, its base on y = 0 from x = 0 to w: the upper edge of a few
 * overlapping round lobes.
 */
export function lobes(w: number, h: number, rnd: () => number, n = 3): THREE.Shape {
  const ls = Array.from({ length: n }, (_, i) => {
    const r = (w / n) * (0.62 + rnd() * 0.3);
    return { cx: (w * (i + 0.5)) / n + (rnd() - 0.5) * (w / n) * 0.3, r, cy: h * (0.8 + rnd() * 0.25) - r };
  });
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  const k = 12;
  for (let i = 0; i <= k; i++) {
    const x = (w * i) / k;
    let y = h * 0.3 * Math.sin((Math.PI * i) / k);
    for (const l of ls) {
      const dx = x - l.cx;
      if (Math.abs(dx) < l.r) y = Math.max(y, l.cy + Math.sqrt(l.r * l.r - dx * dx));
    }
    s.lineTo(x, Math.max(0.02, Math.min(y, h * 1.1)));
  }
  s.lineTo(w, 0);
  s.lineTo(0, 0);
  return s;
}

/** A round dot (a flower, a leaf on the climber: never a leaf's shape), centre (x, y), radius r. */
export function dot(x: number, y: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(x, y, r, 0, Math.PI * 2, false);
  return s;
}

const UP = V(0, 1, 0);

/**
 * A card standing upright with its face toward `n` (horizontal): shape x runs along up x n from `at`, shape y up.
 */
export function upright(b: Batches, batch: Batch, shape: THREE.Shape | THREE.Shape[], at: THREE.Vector3, n: THREE.Vector3, seg = 3): void {
  const along = UP.clone().cross(n).normalize();
  const m = new THREE.Matrix4().makeBasis(along, UP, n.clone().normalize()).setPosition(at);
  const g = new THREE.ShapeGeometry(shape, seg);
  b.geometry(batch, g, m, worldUV(undefined));
  g.dispose();
}

/** A card lying flat, face up, at height y: shape (x, y) is world (x, -z) from (x, z). */
export function lying(b: Batches, batch: Batch, shape: THREE.Shape | THREE.Shape[], x: number, y: number, z: number, turn = 0, seg = 4): void {
  const m = new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, 0, -1), V(0, 1, 0));
  m.premultiply(new THREE.Matrix4().makeRotationY(turn)).setPosition(x, y, z);
  const g = new THREE.ShapeGeometry(shape, seg);
  b.geometry(batch, g, m, worldUV(undefined));
  g.dispose();
}

/** Built things that are not obstacles to planting (they are what it is planted against, or the ground). */
const BUILT = /^(wall-[nw]|front-wall-[ew]|fence-e|side-fence-[ns]|side-gate|path|kerb|road|road-line|paving|bed|herb-bed|herb-soil|planter|planter-soil|well-.*|roof-.*|porch-roof|chimney.*|hatch-lid|loft-.*|shed-.*)$/;

/**
 * Whether a patch of ground is clear of everything the scene places outside: every figure (with room round them) and
 * every loose or damaged prop. Planting and puddles go only where this says.
 */
export class Clear {
  private boxes: [number, number, number, number][] = [];
  private people: [number, number][] = [];

  constructor(props: Prop[], figures: Figure[], indoor: (x: number, y: number, z: number) => boolean) {
    for (const p of props) {
      if ((BUILT.test(p.id) && !p.damage) || indoor(...p.position)) continue;
      const [x, , z] = p.position;
      const [sx, , sz] = p.size;
      const t = Math.round(((p.turn ?? 0) % 180) / 90) % 2 === 1;
      const [hx, hz] = t ? [sz / 2, sx / 2] : [sx / 2, sz / 2];
      // Rooms' own fittings are inside; a huge prop is ground or building, not something set down.
      if (hx > 4 || hz > 4) continue;
      this.boxes.push([x - hx, z - hz, x + hx, z + hz]);
    }
    for (const f of figures) if (!indoor(f.position[0], f.position[1] + 0.5, f.position[2])) this.people.push([f.position[0], f.position[2]]);
  }

  /** The plan rectangle x0..x1, z0..z1 is at least `pad` from every prop and `people` metres from every figure. */
  ok(x0: number, z0: number, x1: number, z1: number, pad = 0.35, people = 1): boolean {
    const [a0, b0, a1, b1] = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)];
    for (const [p0, q0, p1, q1] of this.boxes) if (p1 > a0 - pad && p0 < a1 + pad && q1 > b0 - pad && q0 < b1 + pad) return false;
    for (const [x, z] of this.people) if (x > a0 - people && x < a1 + people && z > b0 - people && z < b1 + people) return false;
    return true;
  }
}
