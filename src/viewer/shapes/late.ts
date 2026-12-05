import * as THREE from "three";
import { alongAxis, axisOf, block, part, rod, seg, v3, type Shape } from "./model";

// Shapes for chapters 5 and 6 and the epilogue (chapter5.ts, chapter6.ts):
// the big night, the move-out, the basement.

export const LATE: Record<string, Shape> = {
  /**
   * A ladder's rung: a round bar along the box's longest side, a collar at each end where it is fixed into the rail.
   * The rails are strands (Prop.strand, flat and upright).
   */
  rung: (s) => {
    const axis = axisOf(s.size);
    const len = s.size[axis];
    const r = Math.min(...s.size.filter((_, i) => i !== axis)) / 2;
    const sides = seg(s, 12, 6);
    const bar = rod(v3(0, -len / 2, 0), v3(0, len / 2, 0), r * 0.85, r * 0.85, sides);
    const collars = [-1, 1].map((k) => rod(v3(0, k * (len / 2 - 0.03), 0), v3(0, k * len / 2, 0), r, r, sides));
    return [part(s.color, ...[bar, ...collars].map((g) => alongAxis(g, axis)))];
  },

  /**
   * A whole ladder in one box: two rails up the box's height, rungs every 28 cm across its wider side. A box deeper
   * than 20 cm holds a ladder leaning across that depth, its foot at the +depth side.
   */
  ladder: (s) => {
    const [x, H, z] = s.size;
    const wideX = x >= z;
    const W = wideX ? x : z;
    const D = wideX ? z : x;
    const rail = { t: Math.min(0.035, W * 0.1), d: Math.min(0.08, Math.max(0.04, D)) };
    const lean = D > 0.2 ? Math.atan2(D - rail.d, H) : 0;
    const len = H / Math.cos(lean);
    const tilt = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateX(-lean);
    const parts: THREE.BufferGeometry[] = [];
    for (const k of [-1, 1]) parts.push(tilt(block([rail.t, len, rail.d])).translate(k * (W / 2 - rail.t / 2), 0, 0));
    const n = Math.max(1, Math.floor(len / 0.28));
    for (let i = 1; i <= n; i++) {
      const y = -len / 2 + (len * i) / (n + 1);
      parts.push(tilt(rod(v3(-W / 2 + rail.t, y, 0), v3(W / 2 - rail.t, y, 0), 0.016, 0.016, seg(s, 10, 6))));
    }
    return [part(s.color, ...parts.map((g) => (wideX ? g : g.rotateY(Math.PI / 2))))];
  },
};
