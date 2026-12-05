import * as THREE from "three";
import {
  axisOf, block, capRing, extra, loft, part, seg, torus, v3,
  type Part, type Shape, type ShapeInput, type V3,
} from "./model";

// Shapes for chapters 1 to 4 (deposit.ts): the move-in, game night, the
// mornings after.

/** A colour a little darker (k < 1) or lighter. */
function tone(hex: string, k: number): string {
  return `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
}

/**
 * Turn parts built with their thin side along x (and their "top" up) to fit a box whose thin side is z instead.
 * Returns the canonical sizes to build at: [thin, up, wide].
 */
function thinFrame(s: ShapeInput): { dims: [number, number, number]; fit: (parts: Part[]) => Part[] } {
  const [x, y, z] = s.size;
  if (x <= z) return { dims: [x, y, z], fit: (p) => p };
  return { dims: [z, y, x], fit: (p) => p.map((q) => ({ ...q, geometry: q.geometry.rotateY(Math.PI / 2) })) };
}

export const EARLY: Record<string, Shape> = {
  /**
   * A soft canvas tote hanging full: its broad sides face across the box's thinner side, a little fuller low down
   * and pinched in at the open mouth, the inside of the mouth in shadow (colors[0], default a darker canvas). The
   * handles are a strand (Prop.strand with `pair`) down to the middle of the box's top.
   */
  tote: (s) => {
    const { dims, fit } = thinFrame(s);
    const [D, H, W] = dims; // depth (x), height, width (z)
    const n = seg(s, 20, 10);
    const levels = seg(s, 9, 5);
    const rings: V3[][] = [];
    const ringAt = (t: number, y: number, inset = 1): V3[] => {
      // Width a touch narrower at the mouth; depth full in the lower middle, drawn in at the bottom fold and the mouth.
      const hw = (W / 2) * (1 - 0.07 * t) * inset;
      const full = 0.62 + 0.38 * Math.sin(Math.PI * (0.12 + 0.78 * t));
      const hd = (D / 2) * full * (1 - 0.4 * Math.pow(t, 5)) * inset;
      const out: V3[] = [];
      for (let i = 0; i < n; i++) {
        const a = (-i / n) * Math.PI * 2;
        const c = Math.cos(a);
        const sn = Math.sin(a);
        // Rounded, but squarer across the width than through the depth (a pillow, not a tube).
        const px = hd * Math.sign(c) * Math.pow(Math.abs(c), 0.75);
        const pz = hw * Math.sign(sn) * Math.pow(Math.abs(sn), 0.4);
        // Canvas is never quite straight: a millimetre or two of give.
        const wob = 1 + (s.rand() - 0.5) * 0.04 * t;
        out.push(v3(px * wob, y, pz));
      }
      return out;
    };
    // The bottom fold, then up the sides.
    rings.push(ringAt(0, -H / 2, 0.86));
    for (let j = 0; j <= levels; j++) {
      const t = j / levels;
      rings.push(ringAt(t, -H / 2 + 0.012 + (H - 0.012) * t));
    }
    const body = loft(rings, { start: true });
    // The mouth: a narrow rim, then the inside down a way, closed at the bottom of what shows.
    const top = rings[rings.length - 1];
    const lip = top.map((p) => v3(p.x * 0.9, p.y - 0.004, p.z * 0.96));
    const deep = top.map((p) => v3(p.x * 0.8, p.y - Math.min(0.12, H * 0.4), p.z * 0.9));
    const inside = loft([top, lip, deep]);
    const floor = capRing(deep, v3(0, 1, 0));
    // A hem round the mouth: a band a hair proud of the body, so the ink draws its edge.
    const hemRings = [0.06, 0].map((dy) => top.map((p) => v3(p.x * 1.02, p.y - dy, p.z * 1.01)));
    const hem = loft(hemRings);
    return fit([
      part(s.color, body, hem),
      part(extra(s, 0, tone(s.color, 0.62)), inside, floor),
    ]);
  },

  /**
   * A spiral-bound sketchbook, closed: card covers in `color`, the page block between them (colors[0], default
   * cream), the wire spiral along its top edge (colors[1], default steel). Its thickness is across the box's thinnest
   * side (at most a few centimetres: a fat box holds a thin book, centred); standing up, the spiral is along the top;
   * lying flat, along the -x edge.
   */
  sketchbook: (s) => {
    const thin = axisOf(s.size, true);
    // Built with the thickness along x and the spiral along the top edge (along z), then turned to fit.
    const [X, Y, Z] = thin === 0 ? s.size : thin === 2 ? [s.size[2], s.size[1], s.size[0]] : [s.size[1], s.size[0], s.size[2]];
    const T = Math.min(X, Math.max(0.012, Math.max(Y, Z) * 0.1));
    const cover = Math.min(0.003, T * 0.15);
    const rc = Math.max(0.005, T * 0.42); // the spiral's radius
    const yTop = Y / 2 - rc; // the coils' axis
    const bodyTop = yTop + rc * 0.35;
    const h = bodyTop + Y / 2;
    const yMid = -Y / 2 + h / 2;
    const covers = [-1, 1].map((k) => block([cover, h, Z]).translate(k * (T / 2 - cover / 2), yMid, 0));
    const pages = block([T - 2 * cover, h - 0.006, Z - 0.006]).translate(0, yMid - 0.002, 0);
    const coils: THREE.BufferGeometry[] = [];
    const count = Math.max(4, Math.round((Z - 0.01) / (s.detail < 1 ? 0.02 : 0.013)));
    for (let i = 0; i < count; i++) {
      const z = -Z / 2 + 0.008 + ((Z - 0.016) * i) / (count - 1);
      coils.push(torus(rc, Math.min(0.0016, rc * 0.25), seg(s, 8, 6), 3).translate(0, yTop, z));
    }
    const parts = [part(s.color, ...covers), part(extra(s, 0, "#f4eee0"), pages), part(extra(s, 1, "#9aa0a6"), ...coils)];
    if (thin === 0) return parts;
    return parts.map((p) => ({
      ...p,
      geometry: thin === 2 ? p.geometry.rotateY(Math.PI / 2) : p.geometry.rotateZ(Math.PI / 2),
    }));
  },
};
