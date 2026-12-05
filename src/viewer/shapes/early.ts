import { softRibbon } from "./soft-ribbon";
import * as THREE from "three";
import type { Vec3 } from "../../game/types";
import {
  alongAxis, alongDir, axisOf, ball, barePart, block, capRing, dome, extra, extrude, glowPart, lathe, loft, part, ribbon, ring, rod,
  roundBox, roundRect, seg, sheet, torus, tube, v3,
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

/** Parts turned about y, in place. */
function spin(parts: Part[], rad: number): Part[] {
  if (rad) for (const p of parts) p.geometry.rotateY(rad);
  return parts;
}

/** Smooth wobble round a loop (about 0, within ±1): a few sines with random phases. */
function loopNoise(rand: () => number, waves = 3): (a: number) => number {
  const w = Array.from({ length: waves }, (_, i) => ({ k: i + 2, p: rand() * Math.PI * 2, a: 0.4 + rand() / (i + 1) }));
  const tot = w.reduce((s, x) => s + x.a, 0);
  return (a) => w.reduce((s, x) => s + x.a * Math.sin(x.k * a + x.p), 0) / tot;
}

/** An irregular closed outline in the xz plane: radii rx, rz, a smooth wobble `soft` and a per-point ragged `jag` (fractions). */
function blobPts(rx: number, rz: number, rand: () => number, n: number, soft = 0.16, jag = 0, cx = 0, cz = 0): [number, number][] {
  const noise = loopNoise(rand);
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 - soft + soft * noise(a) - jag * rand();
    out.push([cx + Math.cos(a) * rx * k, cz + Math.sin(a) * rz * k]);
  }
  return out;
}

/** A flat plate of an outline of [x, z] points, `t` thick, its underside at y0. */
function plate(pts: [number, number][], t: number, y0: number): THREE.BufferGeometry {
  const g = extrude(pts.map(([x, z]) => [x, -z] as [number, number]), t);
  g.rotateX(-Math.PI / 2);
  return g.translate(0, y0 + t / 2, 0);
}

/** A box from a to b (any two opposite corners). */
function slabAB(a: Vec3, c: Vec3): THREE.BufferGeometry {
  return block([Math.abs(c[0] - a[0]), Math.abs(c[1] - a[1]), Math.abs(c[2] - a[2])])
    .translate((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2);
}

/** A thin straight bar from a to b in the xz plane at height y: w wide, t thick (cracks, creases, slats seen from above). */
function bar(a: [number, number], c: [number, number], y: number, w: number, t: number): THREE.BufferGeometry {
  const dx = c[0] - a[0];
  const dz = c[1] - a[1];
  const g = block([Math.hypot(dx, dz) + w * 0.5, t, w]);
  g.rotateY(-Math.atan2(dz, dx));
  return g.translate((a[0] + c[0]) / 2, y, (a[1] + c[1]) / 2);
}

type Build = (s: ShapeInput, size: Vec3) => Part[];

/**
 * One shape built with its front towards +z, in four versions by the way the front faces: `name-s` (+z), `-n` (-z),
 * `-e` (+x), `-w` (-x). The box's own sizes are fitted (a front towards x is built across the box's z).
 */
function fronted(name: string, build: Build): Record<string, Shape> {
  const to = (rad: number, swap: boolean): Shape => (s) => {
    const [x, y, z] = s.size;
    return spin(build(s, swap ? [z, y, x] : [x, y, z]), rad);
  };
  return {
    [`${name}-s`]: to(0, false),
    [`${name}-n`]: to(Math.PI, false),
    [`${name}-e`]: to(Math.PI / 2, true),
    [`${name}-w`]: to(-Math.PI / 2, true),
  };
}

/**
 * A tongue of flame standing on `at`: rings narrowing to a point, swaying as it rises; the lower part in one
 * colour (the hot base) and the upper in another. Returns both parts' geometry.
 */
function tongue(at: V3, h: number, r: number, lean: [number, number], rand: () => number, sides: number, split = 0.42) {
  const n = 8;
  const ph = rand() * Math.PI * 2;
  const amp = r * (0.45 + rand() * 0.35);
  // A blade, not a cone: flattened across a random direction, a round belly low down, then a long curling lick
  // drawn in to a fine point (concave), swaying one way then the other as it rises.
  const flat = rand() * Math.PI;
  const [fc, fs] = [Math.cos(flat), Math.sin(flat)];
  const rings: V3[][] = [];
  for (let j = 0; j <= n; j++) {
    const t = j / n;
    const belly = t < 0.22 ? 0.45 + 0.55 * Math.sin((t / 0.22) * Math.PI / 2) : Math.pow((1 - t) / 0.78, 1.7);
    const rr = j === n ? 0.0001 : r * belly;
    const cx = at.x + lean[0] * t * t + amp * Math.sin(4.4 * t + ph) * t * t;
    const cz = at.z + lean[1] * t * t + amp * Math.cos(3.6 * t + ph) * t * t * 0.7;
    const ringPts: V3[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (-i / sides) * Math.PI * 2;
      const k = 1 + (rand() - 0.5) * 0.1;
      const u = Math.cos(a) * rr * k;
      const w = Math.sin(a) * rr * k * 0.55;
      ringPts.push(v3(cx + u * fc - w * fs, at.y + h * t, cz + u * fs + w * fc));
    }
    rings.push(ringPts);
  }
  const k = Math.max(1, Math.round(n * split));
  return { low: loft(rings.slice(0, k + 1), { start: true }), high: loft(rings.slice(k)) };
}

/** A drum lampshade along y: fabric outside, its lit inside, a binding round each rim; a socket and bulb on a spider. */
function shadeParts(s: ShapeInput, R: number, H: number): Part[] {
  const n = seg(s, 24, 12);
  const w = Math.max(0.004, R * 0.04);
  const h = H / 2;
  const outside = lathe([[R, -h], [R, h]], n);
  const inside = lathe([[R - w, h], [R - w, -h]], n);
  const rims = [-h, h].map((y) => torus(R - w / 2, w * 0.9, n, 5).rotateX(Math.PI / 2).translate(0, y, 0));
  const socketTop = h - Math.min(0.02, H * 0.1);
  const socket = rod(v3(0, socketTop, 0), v3(0, socketTop - 0.05, 0), 0.016, 0.016, seg(s, 10, 6));
  const bulb = ball([0.03, 0.036, 0.03], seg(s, 10, 6)).translate(0, socketTop - 0.08, 0);
  const spider = [0, 1, 2].map((i) => {
    const a = (i / 3) * Math.PI * 2;
    return rod(v3(0, socketTop, 0), v3(Math.cos(a) * (R - w), h - 0.004, Math.sin(a) * (R - w)), 0.0025, 0.0025, 4);
  });
  return [
    part(s.color, outside),
    part(extra(s, 0, tone(s.color, 0.78)), inside),
    part(extra(s, 1, tone(s.color, 0.5)), ...rims),
    part("#3a3530", socket, ...spider),
    part("#fbf6e4", bulb),
  ];
}

export const EARLY: Record<string, Shape> = {
  /** Broad cloth gathered upward into a hooked hem, with width visible from either side. */
  "caught-gown": (s) => {
    const [X, Y, Z] = s.size;
    const rows = [[0, 0.0, 0.95], [0.3, 0.22, 1], [0.67, 0.48, 0.65], [0.91, 0.72, 0.42], [1, 0.92, 0.36], [0.94, 1, 0.36]];
    const rings = rows.map(([h, z, w]) => {
      const cy = -Y / 2 + h * Y;
      const cz = -Z / 2 + z * Z;
      return [v3(-X * w / 2, cy, cz - 0.012), v3(X * w / 2, cy + 0.025, cz - 0.012), v3(X * w / 2, cy + 0.025, cz + 0.012), v3(-X * w / 2, cy, cz + 0.012)];
    });
    return [part(s.color, loft(rings, { start: true, end: true }))];
  },
  /** A single soft mattress bends up at its leading end; ticking follows the same curve. */
  "dragged-mattress": (s) => {
    const [X, Y, Z] = s.size;
    const path = [v3(0, Y / 2 - 0.08, -Z / 2 + 0.05), v3(0, Y * 0.08, -Z * 0.26), v3(0, -Y / 2 + 0.09, Z * 0.08), v3(0, -Y / 2 + 0.09, Z / 2 - 0.05)];
    const body = ribbon(path, X * 0.97, 0.16, 16, v3(1, 0, 0));
    const stripes = [-0.38, -0.19, 0, 0.19, 0.38].map((x) => ribbon(path.map((p) => p.clone().add(v3(x * X, 0.083, 0))), X * 0.055, 0.003, 16, v3(1, 0, 0)));
    return [part(s.color, body), barePart("#b8c4d8", ...stripes)];
  },
  /** Open metal stain can, liquid surface and brush built in one frame so the brush stays inside. */
  "stain-can-brush": (s) => {
    const [X, Y, Z] = s.size;
    const r = Math.min(X, Z) * 0.46;
    const y0 = -Y / 2;
    const top = y0 + Y * 0.55;
    const n = seg(s, 16, 10);
    const shell = lathe([[0, y0], [r, y0], [r, top], [r * 0.88, top], [r * 0.88, y0 + 0.02]], n);
    const liquid = rod(v3(0, top - 0.015, 0), v3(0, top - 0.01, 0), r * 0.87, r * 0.87, n);
    const handle = roundBox([X * 0.13, Y * 0.4, Z * 0.13], 0.007, 1).translate(0, Y * 0.28, 0);
    const ferrule = block([X * 0.42, Y * 0.09, Z * 0.21]).translate(0, top + Y * 0.05, 0);
    return [part(s.color, shell, ferrule), barePart("#4a2e18", liquid), part("#b88b58", handle)];
  },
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

  // ---------------------------------------------------------------- the game nights

  /**
   * A tapered wax candle caught toppling: its foot at the box's low +x corner, leaning over towards -x, a run of wax
   * down its upper side, the wick, and a flame that still burns straight up from the tip. Wax in `color`; the flame
   * colors[0] (its hot base) and colors[1] (the tip).
   */
  "candle-upright": (s) => {
    const [X,Y,Z]=s.size,r=Math.min(X,Z)*.48;
    return [part(s.color,rod(v3(0,-Y/2,0),v3(0,Y*.44,0),r,r*.9,seg(s,12,8))),part("#38302b",rod(v3(0,Y*.4,0),v3(0,Y/2,0),.003,.002,4))];
  },
  "candle-holder": (s) => {
    const [X,Y,Z]=s.size,r=Math.min(X,Z)/2;
    return [part(s.color,lathe([[0,0],[r*.7,0],[r,Y*.2],[r,Y*.7],[r*.8,Y],[r*.65,Y*.6],[0,Y*.6]],seg(s,14,8)).translate(0,-Y/2,0))];
  },
  "candle-tipped": (s) => {
    const [X, Y, Z] = s.size;
    const r = Math.min((Z / 2) * 0.85, 0.022);
    const fh = Y * 0.32;
    const foot = v3(X / 2 - r * 1.1, -Y / 2 + r * 0.75, 0);
    const tip = v3(-X / 2 + X * 0.2, Y / 2 - fh - 0.008, 0);
    const dir = tip.clone().sub(foot);
    const L = dir.length();
    const prof: [number, number][] = [[0, 0], [r, 0], [r * 0.95, L * 0.45], [r * 0.82, L * 0.9], [r * 0.6, L * 0.98], [r * 0.25, L], [0, L]];
    const body = lathe(prof, seg(s, 16, 8));
    alongDir(body, dir).translate(foot.x, foot.y, foot.z);
    const radAt = (t: number): number => {
      const y = t * L;
      for (let i = 1; i < prof.length; i++) {
        const [r0, y0] = prof[i - 1];
        const [r1, y1] = prof[i];
        if (y <= y1 && y1 > y0) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
      }
      return 0;
    };
    const u = dir.clone().normalize();
    const up = v3(u.y, -u.x, 0);
    const drip = tube([0.95, 0.8, 0.66, 0.58].map((t) => foot.clone().addScaledVector(u, L * t).addScaledVector(up, radAt(t) + r * 0.05)), r * 0.2, 6, 10);
    const wickEnd = tip.clone().addScaledVector(u, 0.008).add(v3(0, 0.006, 0));
    const wick = rod(tip.clone().addScaledVector(u, -0.003), wickEnd, 0.0018, 0.0014, 5);
    const f = tongue(wickEnd.clone().add(v3(0, -0.003, 0)), fh, Math.min(0.017, X * 0.08), [0.004, 0], s.rand, seg(s, 7, 5), 0.38);
    return [
      part(s.color, body, drip),
      part("#2a2420", wick),
      glowPart(extra(s, 0, "#ffc61a"), f.low),
      glowPart(extra(s, 1, "#ff5e14"), f.high),
    ];
  },

  /**
   * Fire licking up off a surface: one tall tongue and two lower ones leaning out, a hot yellow base
   * (colors[0]) and orange tips (colors[1]). Never the same twice (seeded by the prop).
   */
  fire: (s) => {
    const [X, Y, Z] = s.size;
    const R = Math.min(X, Z) / 2;
    const sides = seg(s, 7, 5);
    const lo: THREE.BufferGeometry[] = [];
    const hi: THREE.BufferGeometry[] = [];
    const add = (t: ReturnType<typeof tongue>): void => {
      lo.push(t.low);
      hi.push(t.high);
    };
    const base = -Y / 2;
    const r = s.rand;
    add(tongue(v3((r() - 0.5) * R * 0.2, base, (r() - 0.5) * R * 0.2), Y, R * 0.78, [(r() - 0.5) * R * 0.7, (r() - 0.5) * R * 0.7], r, sides));
    const a0 = r() * Math.PI * 2;
    for (let i = 0; i < 2; i++) {
      const a = a0 + i * Math.PI * 0.9 + (r() - 0.5) * 0.6;
      const d = R * (0.42 + r() * 0.15);
      add(tongue(v3(Math.cos(a) * d, base, Math.sin(a) * d), Y * (0.36 + r() * 0.3), R * (0.34 + r() * 0.1),
        [Math.cos(a) * R * 0.4, Math.sin(a) * R * 0.4], r, sides, 0.5));
    }
    return [glowPart(extra(s, 0, "#ffc61a"), ...lo), glowPart(extra(s, 1, "#ff5e14"), ...hi)];
  },

  /**
   * Fire spreading over a flat thing (a map alight): tongues of flame standing round a ragged ring inside the box's
   * floor plan, taller towards the middle and leaning out, a few low ones inside it; colours as `fire`.
   */
  "fire-patch": (s) => {
    const [X, Y, Z] = s.size;
    const sides = seg(s, 7, 5);
    const lo: THREE.BufferGeometry[] = [];
    const hi: THREE.BufferGeometry[] = [];
    const r = s.rand;
    // Shoulder to shoulder, so they read as one burning sheet and not a ring of candle flames: an outer ring of
    // low broad licks leaning out, a middle ring taller, and a tall heart, each overlapping its neighbours.
    const outer = s.detail < 1 ? 6 : 8;
    const middle = s.detail < 1 ? 3 : 5;
    const R = Math.min(X, Z) * 0.13;
    const ring0 = r() * Math.PI * 2;
    const tongues: { a: number; d: number; h: number; w: number }[] = [];
    for (let i = 0; i < outer; i++) tongues.push({ a: ring0 + (i / outer) * Math.PI * 2 + (r() - 0.5) * 0.4, d: 0.62 + r() * 0.15, h: 0.3 + r() * 0.25, w: 1.1 + r() * 0.3 });
    for (let i = 0; i < middle; i++) tongues.push({ a: ring0 + ((i + 0.5) / middle) * Math.PI * 2 + (r() - 0.5) * 0.5, d: 0.3 + r() * 0.12, h: 0.6 + r() * 0.25, w: 1.05 + r() * 0.25 });
    tongues.push({ a: r() * Math.PI * 2, d: 0.05, h: 0.98, w: 1.35 });
    for (const q of tongues) {
      const at = v3(Math.cos(q.a) * (X / 2 - R) * q.d, -Y / 2, Math.sin(q.a) * (Z / 2 - R) * q.d);
      const t = tongue(at, Y * q.h, R * q.w, [Math.cos(q.a) * R * 0.9 * q.d, Math.sin(q.a) * R * 0.9 * q.d], r, sides, 0.45);
      lo.push(t.low);
      hi.push(t.high);
    }
    return [glowPart(extra(s, 0, "#ffc61a"), ...lo), glowPart(extra(s, 1, "#ff5e14"), ...hi)];
  },

  /**
   * A burn or a stain lying on a surface (thin along y): an irregular soft-edged patch in three rings, darkest in the
   * middle (`color`), then colors[0] (default scorched brown), then a faint outer edge colors[1] (default tan).
   */
  char: (s) => {
    const [X, Y, Z] = s.size;
    const n = seg(s, 32, 14);
    const t = Y / 3;
    const outer = plate(blobPts(X / 2, Z / 2, s.rand, n, 0.14, 0.03), t, -Y / 2);
    const mid = plate(blobPts(X * 0.4, Z * 0.4, s.rand, n, 0.2, 0.05), t, -Y / 2 + t);
    const ox = (s.rand() - 0.5) * X * 0.1;
    const oz = (s.rand() - 0.5) * Z * 0.1;
    const core = plate(blobPts(X * 0.26, Z * 0.26, s.rand, n, 0.25, 0.08, ox, oz), t, -Y / 2 + 2 * t);
    return [barePart(extra(s, 1, "#a07a50"), outer), barePart(extra(s, 0, "#5e3e26"), mid), barePart(s.color, core)];
  },

  /**
   * A ragged hole broken through a ceiling (thin along y, seen from below): the dark gap (`color`) in a broken
   * plaster edge (colors[0]) with stubs of lath (colors[1]) across it.
   */
  hole: (s) => {
    const [X, Y, Z] = s.size;
    const n = seg(s, 24, 12);
    const edge = plate(blobPts(X / 2, Z / 2, s.rand, n, 0.12, 0.1), Y * 0.4, Y * 0.1);
    const gap = plate(blobPts(X * 0.38, Z * 0.38, s.rand, n, 0.15, 0.28), Y * 0.4, -Y / 2 + Y * 0.1);
    const laths = [-0.45, 0.1, 0.55].map((k, i) => {
      const z = k * Z * 0.4;
      const from = (i % 2 ? 1 : -1) * X * 0.42;
      // The middle lath still runs right across the gap; the others are broken off part way.
      const to = i === 1 ? -from : from * (0.15 + s.rand() * 0.4);
      return bar([from, z], [to, z + (s.rand() - 0.5) * 0.02], -Y / 2 + Y * 0.05, 0.022, Y * 0.12);
    });
    return [part(extra(s, 0, "#ded6c6"), edge), part(s.color, gap), part(extra(s, 1, "#9a7a52"), ...laths)];
  },

  /**
   * A folded paper map laid flat (thin along y): the sheet in `color` with the creases of its folds, a sea in
   * colors[0] on its west side behind a wavy coast, a dashed track (colors[1]); its -x -z corner dog-eared up.
   */
  map: (s) => {
    const [X, Y, Z] = s.size;
    const t = Math.max(0.0015, Y * 0.6);
    const y0 = -Y / 2;
    const top = y0 + t;
    const c = Math.min(X, Z) * 0.32;
    const m = Math.min(X, Z) * 0.05; // margin
    const body = plate([[-X / 2 + c, -Z / 2], [X / 2, -Z / 2], [X / 2, Z / 2], [-X / 2, Z / 2], [-X / 2, -Z / 2 + c]], t, y0);
    // The dog-ear: the corner triangle folded up about the diagonal, its plain back showing.
    const flap = plate([[0, 0], [c, 0], [0, c]], t * 0.8, 0);
    const hinge = new THREE.Matrix4().makeTranslation(c, 0, 0)
      .multiply(new THREE.Matrix4().makeRotationAxis(v3(-1, 0, 1).normalize(), -128 * (Math.PI / 180)))
      .multiply(new THREE.Matrix4().makeTranslation(-c, 0, 0));
    flap.applyMatrix4(hinge).translate(-X / 2, top, -Z / 2);
    // The coast: from the north margin to the south, wandering.
    const coast: [number, number][] = [];
    const steps = seg(s, 14, 8);
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const z = -Z / 2 + m + (Z - 2 * m) * k;
      coast.push([-X * 0.14 + Math.sin(k * 7.3 + 1) * X * 0.04 + Math.sin(k * 17) * X * 0.012, z]);
    }
    const sea = plate(([
      ...coast,
      [-X / 2 + m, Z / 2 - m],
      [-X / 2 + m, -Z / 2 + c + m],
      [-X / 2 + c + m, -Z / 2 + m],
    ] as [number, number][]).reverse(), 0.0006, top);
    const fold = tone(s.color, 0.82);
    const creases = [
      bar([-X / 2 + 0.002, 0], [X / 2 - 0.002, 0], top + 0.0004, 0.003, 0.0009),
      ...[-1, 1].map((k) => bar([(k * X) / 6, -Z / 2 + (k < 0 ? c : 0) + 0.002], [(k * X) / 6, Z / 2 - 0.002], top + 0.0004, 0.003, 0.0009)),
    ];
    const track: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 7; i++) {
      const k = i / 7;
      const a: [number, number] = [-X * 0.05 + X * 0.38 * k, Z * 0.25 - Z * 0.5 * k * k];
      const k2 = k + 0.07;
      const b2: [number, number] = [-X * 0.05 + X * 0.38 * k2, Z * 0.25 - Z * 0.5 * k2 * k2];
      track.push(bar(a, b2, top + 0.0004, 0.005, 0.0008));
    }
    return [
      part(s.color, body),
      part(tone(s.color, 0.9), flap),
      part(extra(s, 0, "#9fbcc4"), sea),
      part(fold, ...creases),
      part(extra(s, 1, "#a0482c"), ...track),
    ];
  },

  /** A drum lampshade hanging upright: fabric in `color`, its lit inside colors[0], the rim bindings colors[1]. */
  shade: (s) => {
    const [X, Y, Z] = s.size;
    return shadeParts(s, Math.min(X, Z) / 2, Y * 0.9);
  },

  /**
   * The same drum shade fallen on its side, its axis along x (the socket end at +x), with the end of its flex
   * out of the socket and up over the rim to the top of the box (where a cord strand comes down to it).
   */
  "shade-fallen": (s) => {
    const [X, Y, Z] = s.size;
    const R = Math.min(Y, Z) / 2;
    const H = Math.min(X * 0.8, R * 1.6);
    const parts = shadeParts(s, R, H);
    for (const p of parts) p.geometry.rotateZ(-Math.PI / 2);
    const flex = tube([v3(H / 2 - 0.05, 0, 0), v3(H / 2 + 0.01, 0.005, 0.01), v3(H / 2 + 0.03, R * 0.7, 0.01), v3(H / 2 - 0.02, Y / 2 + 0.005, 0)], 0.008, 6, 12);
    return [...parts, part(INK_DARK, flex)];
  },

  /** A ceiling rose pulled half out of the plaster: a moulded disc and the flex grip under it, tipped over. */
  rose: (s) => {
    const [X, Y, Z] = s.size;
    const R = Math.min(X, Z) / 2;
    const g = lathe([
      [0, -Y / 2], [0.011, -Y / 2], [0.011, -Y / 2 + Y * 0.45], [R * 0.4, Y / 2 - 0.024], [R * 0.75, Y / 2 - 0.016],
      [R * 0.95, Y / 2 - 0.01], [R, Y / 2 - 0.003], [R * 0.9, Y / 2], [0, Y / 2],
    ], seg(s, 18, 10));
    g.rotateX(14 * (Math.PI / 180));
    return [part(s.color, g)];
  },

  /** Cracks in plaster running from near a point (thin along y): three uneven jagged dark lines. */
  crack: (s) => {
    const [X, Y, Z] = s.size;
    const bars: THREE.BufferGeometry[] = [];
    // A few uneven branches off to one side, never an even burst.
    const branches = 3;
    const a0 = s.rand() * Math.PI * 2;
    for (let i = 0; i < branches; i++) {
      let a = a0 + i * (0.9 + s.rand() * 0.8);
      // From two fifths of the way out (clear of a ceiling rose or fitting at the middle) to the edge of the box.
      let p: [number, number] = [Math.cos(a) * X * 0.2, Math.sin(a) * Z * 0.2];
      const len = [1.0, 0.75, 0.5][i] * (0.8 + s.rand() * 0.2);
      for (let k = 0; k < 5; k++) {
        a += (s.rand() - 0.5) * 0.9;
        const step = (len * 0.75) / 5;
        const q: [number, number] = [p[0] + Math.cos(a) * step * (X / 2), p[1] + Math.sin(a) * step * (Z / 2)];
        bars.push(bar(p, q, 0, 0.012 * (1 - k * 0.14), Y));
        p = q;
      }
    }
    // Darker than the paint it is drawn in (colors[0]), so a hairline still reads across a room against a pale ceiling.
    return [part(extra(s, 0, tone(s.color, 0.6)), ...bars)];
  },

  /**
   * A game master's screen standing on a table: three card panels, the middle one along the box's +z face (its front,
   * towards the players) and the two wings angled back; the inner faces papered (colors[0]).
   */
  "gm-screen": (s) => {
    const [X, Y, Z] = s.size;
    const w = X / 3;
    const t = Math.min(Z * 0.4, 0.008);
    const a = 18 * (Math.PI / 180);
    const front: THREE.BufferGeometry[] = [];
    const back: THREE.BufferGeometry[] = [];
    const panel = (k: -1 | 0 | 1): void => {
      const outer = block([w - 0.004, Y, t]).translate(0, 0, Z / 2 - t / 2);
      const inner = block([w - 0.03, Y - 0.03, 0.002]).translate(0, 0, Z / 2 - t - 0.001);
      for (const g of [outer, inner]) {
        if (k) {
          // Hinged at the middle panel's edge, swung back.
          g.translate(k * (w / 2), 0, -(Z / 2)).rotateY(k * a).translate(k * (w / 2), 0, Z / 2);
        }
      }
      front.push(outer);
      back.push(inner);
    };
    panel(0);
    panel(-1);
    panel(1);
    return [part(s.color, ...front), part(extra(s, 0, "#efe6d0"), ...back)];
  },

  // ---------------------------------------------------------------- the kitchen

  /**
   * A footprint in a floury sock lying on the floor (thin along y), its length along x, toe towards +x: a rounded
   * toe, a narrower heel, the arch drawn in on the inside; a little loose flour round it. `sock-l` and `sock-r`.
   */
  ...(() => {
    const print = (side: 1 | -1): Shape => (s) => {
      const [X, Y, Z] = s.size;
      const L = X * 0.92;
      const W = Z * 0.85;
      const n = seg(s, 28, 16);
      const pts: [number, number][] = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const u = (1 - Math.cos(a)) / 2; // 0 heel, 1 toe
        const sn = Math.sin(a);
        const outerSide = sn * side > 0;
        let hw = (W / 2) * (0.64 + 0.36 * THREE.MathUtils.smoothstep(u, 0.3, 0.72));
        if (!outerSide) hw *= 1 - 0.42 * Math.exp(-(((u - 0.47) / 0.15) ** 2));
        // The toe end leans to the big toe's side (inside).
        const skew = -side * (W * 0.08) * THREE.MathUtils.smoothstep(u, 0.7, 1);
        const rough = 1 + (s.rand() - 0.5) * 0.12;
        pts.push([-Math.cos(a) * (L / 2) * (u > 0.5 ? 1 : 0.97), skew + Math.sign(sn) * hw * Math.pow(Math.abs(sn), 0.55) * rough]);
      }
      const dust: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 3; i++) {
        const x = (s.rand() - 0.5) * X;
        const z = (s.rand() > 0.5 ? 1 : -1) * (W / 2 + 0.004 + s.rand() * 0.012);
        dust.push(plate(blobPts(0.003 + s.rand() * 0.005, 0.003 + s.rand() * 0.004, s.rand, 7, 0.2, 0.2, x, z), Y * 0.7, -Y / 2));
      }
      return [part(s.color, plate(pts, Y, -Y / 2), ...dust)];
    };
    return { "sock-l": print(-1), "sock-r": print(1) };
  })(),

  /** A cat's floury paw print (thin along y): a broad pad and four toe pads ahead of it, towards -z. */
  "paw-print": (s) => {
    const [X, Y, Z] = s.size;
    const k = (Math.min(X, Z) / 0.05) * 1.28;
    const n = seg(s, 14, 8);
    const pad = plate(blobPts(0.011 * k, 0.0085 * k, s.rand, Math.min(n, 12), 0.08, 0.04, 0, 0.006 * k), Y, -Y / 2);
    const toes = [[-0.0145, -0.004], [-0.0055, -0.0125], [0.0055, -0.0125], [0.0145, -0.004]].map(([x, z]): THREE.BufferGeometry =>
      plate(blobPts(0.0042 * k, 0.0052 * k, s.rand, 8, 0.06, 0.05, x * k, z * k), Y, -Y / 2));
    // Uninked: at five centimetres an outline would swallow the flour and leave a grey ring.
    return [barePart(s.color, pad, ...toes)];
  },

  /**
   * A glass storage jar (a clip-top kilner) standing up the box: a straight body to a broad, rounded shoulder, a short
   * neck with a thick glass bead round its mouth (where the clip lid seats), open at the top so the inside shows;
   * scraped streaks down its side (colors[0]) and two bright highlights down the glass (colors[1]), so it reads as
   * glass and not as a tin.
   */
  jar: (s) => {
    const [X, Y, Z] = s.size;
    const R = Math.min(X, Z) / 2 * 0.97;
    const h = Y / 2;
    const n = seg(s, 20, 10);
    const wall = Math.max(0.003, R * 0.05);
    const neck = R * 0.7;
    const outside = lathe([
      [0, -h], [R * 0.9, -h], [R, -h + 0.01], [R, h - Y * 0.42], [R * 0.96, h - Y * 0.3], [R * 0.85, h - Y * 0.2],
      [neck * 1.04, h - Y * 0.14], [neck, h - Y * 0.11], [neck * 1.13, h - Y * 0.085], [neck * 1.13, h - Y * 0.02], [neck, h],
    ], n);
    const inside = lathe([[neck - wall, h], [neck - wall, h - Y * 0.11], [R - wall, h - Y * 0.34], [R - wall, -h + 0.012], [0, -h + 0.01]], n);
    const lip = ring(neck - wall, neck, n).translate(0, h, 0);
    const streaks: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI / 2 + (i - 1.5) * 0.5 + (s.rand() - 0.5) * 0.2;
      const y0 = -h + Y * (0.15 + s.rand() * 0.15);
      const y1 = h - Y * (0.28 + s.rand() * 0.08);
      streaks.push(ribbon([v3(Math.cos(a) * R, y0, Math.sin(a) * R), v3(Math.cos(a + 0.1) * R, (y0 + y1) / 2, Math.sin(a + 0.1) * R), v3(Math.cos(a) * R, y1, Math.sin(a) * R)],
        R * 0.12, 0.002, 6, v3(-Math.sin(a), 0, Math.cos(a))));
    }
    const shine = [0.75, 2.35].map((a) => ribbon([v3(Math.cos(a) * R * 1.01, -h + Y * 0.14, Math.sin(a) * R * 1.01), v3(Math.cos(a) * R * 1.01, h - Y * 0.46, Math.sin(a) * R * 1.01)],
      R * 0.2, 0.002, 2, v3(-Math.sin(a), 0, Math.cos(a))));
    return [part(s.color, outside, lip), barePart(tone(s.color, 0.92), inside), barePart(extra(s, 0, "#a9bfc6"), ...streaks), barePart(extra(s, 1, "#f6fafb"), ...shine)];
  },

  /**
   * A jar's clip-top lid: a thick flat glass lid with a broad rim standing proud of the jar's neck, a low crown on top,
   * a thin rubber seal under it (colors[0]); at -x its hinge and a small wire clip down the side with its lever. No
   * wire arches over the top (that reads as a pail's handle).
   */
  "clip-lid": (s) => {
    const [X, Y, Z] = s.size;
    const R = Math.min(X, Z) / 2 * 0.9;
    const n = seg(s, 20, 10);
    const y0 = -Y / 2;
    const seal = rod(v3(0, y0, 0), v3(0, y0 + Y * 0.2, 0), R * 0.9, R * 0.9, n);
    const rim = rod(v3(0, y0 + Y * 0.2, 0), v3(0, y0 + Y * 0.72, 0), R, R, n);
    const crown = dome([R * 0.8, Y * 0.28, R * 0.8], n).translate(0, y0 + Y * 0.72, 0);
    const hinge = block([0.012, Y * 0.36, R * 0.5]).translate(-R - 0.004, y0 + Y * 0.5, 0);
    const clip = [-1, 1].map((k) => block([0.006, Y * 1.1, 0.006]).translate(-R - 0.012, y0 + Y * 0.3, k * R * 0.22));
    const lever = block([0.012, Y * 0.22, R * 0.6]).translate(-R - 0.018, y0 + Y * 0.02, 0);
    return [part(tone(s.color, 0.9), rim), part(s.color, crown), part(extra(s, 0, "#d0784a"), seal), part("#5d6166", hinge, ...clip, lever)];
  },

  /**
   * A trigger spray bottle, its nozzle towards -x: a round bottle (`color`) with a shoulder, the trigger head and
   * its trigger (colors[0]).
   */
  "spray-bottle": (s) => {
    const [X, Y, Z] = s.size;
    const r = Math.min(X * 0.4, Z / 2);
    const cx = X / 2 - r;
    const hb = Y * 0.66;
    const y0 = -Y / 2;
    const n = seg(s, 16, 8);
    const bottle = lathe([[0, 0], [r * 0.92, 0], [r, 0.008], [r, hb * 0.8], [r * 0.55, hb * 0.95], [r * 0.42, hb], [0, hb]], n).translate(cx, y0, 0);
    const collar = rod(v3(cx, y0 + hb, 0), v3(cx, y0 + hb + Y * 0.07, 0), r * 0.5, r * 0.5, n);
    const headY = y0 + hb + Y * 0.07;
    const head = roundBox([X - 0.004, Y * 0.12, r * 0.9], 0.008, 2).translate(0, headY + Y * 0.06, 0);
    const nozzle = rod(v3(-X / 2 + 0.012, headY + Y * 0.08, 0), v3(-X / 2, headY + Y * 0.085, 0), 0.007, 0.006, 8);
    const trigger = tube([v3(-X / 2 + 0.02, headY + 0.004, 0), v3(-X / 2 + 0.006, headY - Y * 0.08, 0), v3(-X / 2 + 0.014, headY - Y * 0.16, 0)], 0.006, 6, 8);
    return [part(s.color, bottle), part(extra(s, 0, "#6c7a86"), collar, head, nozzle, trigger)];
  },

  /**
   * A spray in the air: a fine jet from the box's +x +y +z corner widening into a cloud of drops towards the opposite
   * corner, pale (`color`).
   */
  mist: (s) => {
    const [X, Y, Z] = s.size;
    const a = v3(X / 2 - 0.005, Y / 2 - 0.005, Z / 2 - 0.005);
    const b2 = v3(-X / 2, -Y / 2, -Z / 2);
    const R = Math.min(X, Y, Z) * 0.45;
    const end = a.clone().lerp(b2, 0.82);
    const jet = rod(a, a.clone().lerp(b2, 0.18), 0.002, R * 0.08, seg(s, 8, 5));
    const drops: THREE.BufferGeometry[] = [];
    const count = Math.round(18 * s.detail) + 4;
    for (let i = 0; i < count; i++) {
      const t = 0.15 + Math.pow(s.rand(), 0.8) * 0.85;
      const c = a.clone().lerp(end, t);
      const spread = R * t;
      const off = v3(s.rand() - 0.5, s.rand() - 0.5, s.rand() - 0.5).multiplyScalar(2 * spread);
      drops.push(ball(0.004 + s.rand() * 0.008 * t, 6).translate(c.x + off.x, c.y + off.y, c.z + off.z));
    }
    // The drops uninked: outlined, a fine spray reads as flies or grit.
    return [part(s.color, jet), barePart(s.color, ...drops)];
  },

  /**
   * A full paper sack standing on the floor, slumped: wider and soft at the bottom, its top folded over and down the
   * front (+z), a band of colour round it (colors[0]).
   */
  sack: (s) => {
    const { dims, fit } = thinFrame(s);
    const [D, H, W] = dims;
    const n = seg(s, 20, 10);
    const levels = seg(s, 8, 5);
    const ringAt = (t: number, y: number, k = 1): V3[] => {
      const hw = (W / 2) * (0.9 + 0.1 * Math.sin(Math.PI * Math.min(1, t * 1.6))) * (1 - 0.08 * t) * k;
      const hd = (D / 2) * (0.8 + 0.2 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 1.2))) * (1 - 0.35 * t * t) * k;
      const out: V3[] = [];
      for (let i = 0; i < n; i++) {
        const a = (-i / n) * Math.PI * 2;
        const c = Math.cos(a);
        const sn = Math.sin(a);
        out.push(v3(hd * Math.sign(c) * Math.pow(Math.abs(c), 0.7), y, hw * Math.sign(sn) * Math.pow(Math.abs(sn), 0.5) * (1 + (s.rand() - 0.5) * 0.03)));
      }
      return out;
    };
    const rings: V3[][] = [ringAt(0, -H / 2, 0.9)];
    const topY = H / 2 - H * 0.08;
    for (let j = 0; j <= levels; j++) {
      const t = j / levels;
      rings.push(ringAt(t, -H / 2 + 0.01 + (topY - 0.01 + H / 2) * t));
    }
    // The top pinched flat across the width.
    const last = rings[rings.length - 1];
    rings.push(last.map((p) => v3(p.x * 0.25, topY + H * 0.05, p.z * 1.0)));
    const body = loft(rings, { start: true, end: true });
    // The folded-over top: a flap down the +x face (the sack's front once fitted).
    const flap = sheet(W * 0.86, H * 0.2, 0.006, 0.012).rotateY(Math.PI / 2);
    flap.rotateZ(-0.2).translate(D * 0.3, topY - H * 0.05, 0);
    const bandRings = [0.36, 0.5].map((t) => ringAt(t, -H / 2 + 0.01 + (topY - 0.01 + H / 2) * t, 1.012));
    const band = loft(bandRings);
    return fit([part(s.color, body, flap), part(extra(s, 0, "#8a9aab"), band)]);
  },

  /** A round bowl: a foot, a curved outside, a rim, and its inside a little lighter. */
  bowl: (s) => {
    const [X, Y, Z] = s.size;
    const R = Math.min(X, Z) / 2;
    const h = Y / 2;
    const n = seg(s, 22, 12);
    const outside = lathe([[0, -h], [R * 0.42, -h], [R * 0.46, -h + Y * 0.1], [R * 0.78, -h + Y * 0.42], [R * 0.96, h - Y * 0.12], [R, h]], n);
    const inside = lathe([[R, h], [R * 0.92, h], [R * 0.86, h - Y * 0.2], [R * 0.62, -h + Y * 0.35], [R * 0.3, -h + Y * 0.2], [0, -h + Y * 0.18]], n);
    return [part(s.color, outside), part(tone(s.color, 1.15), inside)];
  },

  /** A piece of round fruit: a ball a touch flattened, its stalk (colors[0]). */
  fruit: (s) => {
    const [X, Y, Z] = s.size;
    const g = ball([X / 2, Y / 2 * 0.92, Z / 2], seg(s, 12, 8)).translate(0, -Y * 0.04, 0);
    const stalk = rod(v3(0, Y / 2 - Y * 0.12, 0), v3(Y * 0.04, Y / 2 + Y * 0.04, 0), Math.max(0.002, X * 0.03), Math.max(0.0015, X * 0.025), 5);
    return [part(s.color, g), part(extra(s, 0, "#5a4030"), stalk)];
  },

  ...fronted("counter", (s, [W, H, D]) => {
    // A run of kitchen units, front towards +z: worktop (colors[0]), the doors and a drawer line (`color`), a recessed
    // plinth (colors[1]), steel handles.
    const top = 0.04;
    const plinth = 0.1;
    const worktop = roundBox([W, top, D], 0.006, 1).translate(0, H / 2 - top / 2, 0);
    const carcass = block([W, H - top - plinth, D - 0.03]).translate(0, (plinth - top) / 2, -0.015);
    const kick = block([W, plinth, D - 0.08]).translate(0, -H / 2 + plinth / 2, -0.04);
    const n = Math.max(1, Math.round(W / 0.6));
    const w = W / n;
    const fronts: THREE.BufferGeometry[] = [];
    const handles: THREE.BufferGeometry[] = [];
    const doorH = H - top - plinth - 0.17;
    for (let i = 0; i < n; i++) {
      const x = -W / 2 + w * (i + 0.5);
      fronts.push(roundBox([w - 0.008, doorH, 0.02], 0.004, 1).translate(x, -H / 2 + plinth + doorH / 2 + 0.004, D / 2 - 0.01));
      fronts.push(roundBox([w - 0.008, 0.14, 0.02], 0.004, 1).translate(x, H / 2 - top - 0.075, D / 2 - 0.01));
      handles.push(rod(v3(x - 0.06, H / 2 - top - 0.06, D / 2 + 0.008), v3(x + 0.06, H / 2 - top - 0.06, D / 2 + 0.008), 0.006, 0.006, 6));
      const hx = x + (i % 2 ? -1 : 1) * (w / 2 - 0.05);
      handles.push(rod(v3(hx, -H / 2 + plinth + doorH - 0.12, D / 2 + 0.008), v3(hx, -H / 2 + plinth + doorH - 0.02, D / 2 + 0.008), 0.006, 0.006, 6));
    }
    return [
      part(extra(s, 0, "#8f857a"), worktop),
      part(s.color, ...fronts),
      part(tone(s.color, 0.8), carcass),
      part(extra(s, 1, "#5e5850"), kick),
      part("#9aa0a6", ...handles),
    ];
  }),

  ...fronted("oven", (s, [W, H, D]) => {
    // A freestanding cooker, front towards +z: white body, the glass door with its handle, the knobs, a hob of four
    // rings on top (colors[0]).
    const body = roundBox([W, H, D], 0.01, 1);
    const door = roundBox([W - 0.06, H * 0.55, 0.02], 0.006, 1).translate(0, -H / 2 + 0.08 + H * 0.275, D / 2);
    const glass = block([W - 0.16, H * 0.32, 0.004]).translate(0, -H / 2 + 0.08 + H * 0.3, D / 2 + 0.011);
    const handle = rod(v3(-W / 2 + 0.07, -H / 2 + 0.08 + H * 0.53, D / 2 + 0.035), v3(W / 2 - 0.07, -H / 2 + 0.08 + H * 0.53, D / 2 + 0.035), 0.01, 0.01, 8);
    const posts = [-1, 1].map((k) => rod(v3(k * (W / 2 - 0.09), -H / 2 + 0.08 + H * 0.53, D / 2), v3(k * (W / 2 - 0.09), -H / 2 + 0.08 + H * 0.53, D / 2 + 0.035), 0.007, 0.007, 6));
    const knobs = [-1.5, -0.5, 0.5, 1.5].map((k) => rod(v3(k * W * 0.2, H / 2 - 0.08, D / 2), v3(k * W * 0.2, H / 2 - 0.08, D / 2 + 0.025), 0.018, 0.016, seg(s, 8, 6)));
    const hob = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) =>
      torus(0.06 + (i * j > 0 ? 0.015 : 0), 0.008, seg(s, 12, 8), 3).rotateX(Math.PI / 2).translate(i * W * 0.23, H / 2 + 0.004, j * D * 0.22));
    const burners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => rod(v3(i * W * 0.23, H / 2, j * D * 0.22), v3(i * W * 0.23, H / 2 + 0.008, j * D * 0.22), 0.025, 0.025, seg(s, 10, 6)));
    return [
      part(s.color, body, door),
      part(extra(s, 0, "#2c2c2e"), glass, ...hob, ...burners),
      part("#9aa0a6", handle, ...posts),
      part("#3a3a3c", ...knobs),
    ];
  }),

  ...fronted("fridge", (s, [W, H, D]) => {
    // A tall fridge, front towards +z: rounded body, the door and a freezer drawer at the foot (the door split at a
    // fifth of its height), a long handle on the drawer, a dark kick plate.
    const body = roundBox([W, H, D - 0.03], 0.03, 2).translate(0, 0, -0.015);
    const split = H * 0.2;
    const door = roundBox([W - 0.01, H - split - 0.06, 0.03], 0.012, 1).translate(0, -H / 2 + split + 0.01 + (H - split - 0.06) / 2, D / 2 - 0.015);
    const drawer = roundBox([W - 0.01, split - 0.05, 0.03], 0.012, 1).translate(0, -H / 2 + 0.05 + (split - 0.05) / 2 - 0.005, D / 2 - 0.015);
    const handle = rod(v3(-W * 0.3, -H / 2 + split - 0.05, D / 2 + 0.02), v3(W * 0.3, -H / 2 + split - 0.05, D / 2 + 0.02), 0.012, 0.012, 8);
    const kick = block([W - 0.04, 0.045, 0.02]).translate(0, -H / 2 + 0.0225, D / 2 - 0.03);
    return [part(s.color, body, door, drawer), part("#a8adb3", handle), part("#3a3a3c", kick)];
  }),

  /**
   * An electric griddle on the counter: a dark cooking plate (`color`) on a grey base (colors[0]) with a thermostat
   * knob on its +z side, four stubby feet, and the flex trailing off the +x end.
   */
  griddle: (s) => {
    const [X, Y, Z] = s.size;
    const W = X * 0.86;
    const plate = roundBox([W, Y * 0.36, Z * 0.96], Math.min(0.012, Y * 0.17), 2).translate(-X * 0.07, Y / 2 - Y * 0.18, 0);
    const base = roundBox([W * 0.97, Y * 0.42, Z * 0.92], 0.004, 1).translate(-X * 0.07, -Y / 2 + Y * 0.13 + Y * 0.21, 0);
    const feet = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) =>
      rod(v3(-X * 0.07 + i * W * 0.4, -Y / 2, j * Z * 0.38), v3(-X * 0.07 + i * W * 0.4, -Y / 2 + Y * 0.14, j * Z * 0.38), 0.012, 0.012, 8));
    const knob = rod(v3(-X * 0.07, -Y / 2 + Y * 0.34, Z * 0.46), v3(-X * 0.07, -Y / 2 + Y * 0.34, Z / 2 + 0.01), Y * 0.2, Y * 0.18, 12);
    const flex = tube([v3(W / 2 - X * 0.07, -Y / 2 + Y * 0.3, -Z * 0.2), v3(X / 2 - 0.02, -Y / 2 + 0.008, -Z * 0.28), v3(X / 2, -Y / 2 + 0.005, -Z * 0.42)], 0.005, 6, 10);
    const thermostat = roundBox([0.05, Y * 0.5, 0.07], 0.006, 1).translate(W / 2 - X * 0.07 + 0.02, -Y / 2 + Y * 0.32, -Z * 0.2);
    return [part(s.color, plate), part(extra(s, 0, "#8e8c88"), base), part("#2a2724", ...feet, knob, flex), part(extra(s, 1, "#c9a54a"), thermostat)];
  },

  /** A tall stack of pancakes: discs a little uneven and off-centre, golden (`color`) with darker edges every other one. */
  pancakes: (s) => {
    const [X, Y, Z] = s.size;
    const R = Math.min(X, Z) / 2 * 0.9;
    const t = 0.035;
    const n = Math.max(1, Math.floor(Y / t));
    const sides = seg(s, 14, 8);
    const a: THREE.BufferGeometry[] = [];
    const b2: THREE.BufferGeometry[] = [];
    for (let i = 0; i < n; i++) {
      const r = R * (0.88 + s.rand() * 0.12);
      const g = lathe([[0, 0], [r * 0.94, 0], [r, t * 0.45], [r * 0.95, t * 0.95], [0, t]], sides);
      g.translate((s.rand() - 0.5) * (R * 0.1), -Y / 2 + i * (Y / n), (s.rand() - 0.5) * (R * 0.1));
      (i % 2 ? a : b2).push(g);
    }
    return [...(a.length ? [barePart(s.color, ...a)] : []), ...(b2.length ? [barePart(tone(s.color, 0.93), ...b2)] : [])];
  },

  /** A low soft heap (sawdust, a clod, spoil, crumbs): a mound with a wandering edge, on the box's floor. */
  heap: (s) => {
    const [X, Y, Z] = s.size;
    const g = dome([X / 2, Y, Z / 2], seg(s, 16, 8));
    const noise = loopNoise(s.rand);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const k = 0.86 + 0.14 * noise(Math.atan2(z, x));
      p.setXYZ(i, x * k, p.getY(i) * (0.8 + 0.2 * k), z * k);
    }
    g.deleteAttribute("normal");
    g.computeVertexNormals();
    return [part(s.color, g.translate(0, -Y / 2, 0))];
  },

  /**
   * A puffy quilted sleeping bag lying flat: a row of fat baffles along x across the box, a zip down one side
   * (colors[0]) and the hood end gathered at -x.
   */
  "sleeping-bag": (s) => {
    const [X, Y, Z] = s.size;
    const n = 6;
    const r = Math.min(Y / 2, Z / n / 2 + 0.01);
    const tubes: THREE.BufferGeometry[] = [];
    for (let i = 0; i < n; i++) {
      const z = -Z / 2 + r + ((Z - 2 * r) * i) / (n - 1);
      const lift = (s.rand() - 0.5) * 0.01;
      const g = rod(v3(-X / 2 + r, 0, 0), v3(X / 2 - r, 0, 0), 1, 1, seg(s, 10, 6));
      g.scale(1, (Y / 2) / 1 * 0.95, r * 1.05).translate(0, lift - 0.002, z);
      tubes.push(g);
    }
    const ends = [-1, 1].map((k) => capsuleAcross(Z * 0.98, Y * 0.95, seg(s, 10, 6)).translate(k * (X / 2 - Y * 0.48), 0, 0));
    const zip = block([X * 0.9, 0.008, 0.012]).translate(0, Y / 2 - 0.004, Z / 2 - r * 0.4);
    return [part(s.color, ...tubes, ...ends), part(extra(s, 0, "#2a3a30"), zip)];
  },

  /** A torch along the box's longest side: a ridged grip, a flared head at the + end, its lens (colors[0]), a switch. */
  torch: (s) => {
    const axis = axisOf(s.size);
    const L = s.size[axis];
    const r = Math.min(...s.size.filter((_, i) => i !== axis)) / 2;
    const n = seg(s, 14, 8);
    const body = lathe([[0, -L / 2], [r * 0.7, -L / 2], [r * 0.72, L / 2 - L * 0.32], [r, L / 2 - L * 0.16], [r, L / 2], [0, L / 2]], n);
    const lens = ring(0, r * 0.8, n).translate(0, L / 2 + 0.002, 0);
    const grips = [0.2, 0.32, 0.44].map((t) => torus(r * 0.72, r * 0.08, n, 4).rotateX(Math.PI / 2).translate(0, -L / 2 + L * t, 0));
    const button = block([r * 0.5, r * 0.5, r * 0.4]).translate(r * 0.72, L / 2 - L * 0.42, 0);
    const parts = [part(s.color, body, ...grips), part(extra(s, 0, "#fbf1c0"), lens), part("#2a2724", button)];
    for (const p of parts) alongAxis(p.geometry, axis);
    return parts;
  },

  /**
   * A handsaw's blade, thin along x, its heel at -z (where the handle is) and its tip at +z: the back edge sloping
   * down to the tip, the teeth along the bottom.
   */
  "saw-blade": (s) => {
    const [X, Y, Z] = s.size;
    const pts: [number, number][] = [];
    // Outline in (u, y) with u = -z: heel at u = +Z/2, tip at u = -Z/2.
    pts.push([Z / 2, Y / 2], [-Z / 2, Y / 2 - Y * 0.42], [-Z / 2, -Y / 2 + 0.012]);
    const pitch = s.detail < 1 ? 0.024 : 0.016;
    const teeth = Math.floor(Z / pitch);
    for (let i = 0; i < teeth; i++) {
      const u = -Z / 2 + i * pitch;
      pts.push([u + pitch * 0.7, -Y / 2], [u + pitch, -Y / 2 + 0.011]);
    }
    pts.push([Z / 2, -Y / 2 + 0.012]);
    const thick = Math.min(X, 0.008);
    const g = extrude(pts, thick).rotateY(Math.PI / 2);
    const glint = extrude([[Z / 2, Y / 2], [-Z / 2, Y / 2 - Y * 0.42], [-Z / 2, Y / 2 - Y * 0.42 - 0.014], [Z / 2, Y / 2 - 0.014]], thick + 0.002).rotateY(Math.PI / 2);
    return [part(s.color, g), barePart("#f1f5f7", glint)];
  },

  /** A handsaw's wooden handle, thin along x: a closed grip with its finger hole, two brass screws (colors[0]). */
  "saw-handle": (s) => {
    const [X, Y, Z] = s.size;
    const shp = new THREE.Shape();
    const [w, h] = [Z / 2, Y / 2];
    shp.moveTo(-w, h * 0.6);
    shp.quadraticCurveTo(-w, h, -w * 0.4, h);
    shp.lineTo(w * 0.6, h);
    shp.quadraticCurveTo(w, h, w, h * 0.5);
    shp.lineTo(w * 0.9, -h * 0.7);
    shp.quadraticCurveTo(w * 0.8, -h, w * 0.3, -h);
    shp.lineTo(-w * 0.6, -h);
    shp.quadraticCurveTo(-w, -h, -w, -h * 0.5);
    shp.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-w * 0.35, h * 0.45);
    hole.lineTo(w * 0.35, h * 0.45);
    hole.quadraticCurveTo(w * 0.55, h * 0.45, w * 0.5, 0);
    hole.lineTo(w * 0.42, -h * 0.5);
    hole.quadraticCurveTo(w * 0.35, -h * 0.65, w * 0.1, -h * 0.65);
    hole.lineTo(-w * 0.35, -h * 0.65);
    hole.quadraticCurveTo(-w * 0.5, -h * 0.65, -w * 0.5, -h * 0.4);
    hole.lineTo(-w * 0.5, h * 0.3);
    hole.quadraticCurveTo(-w * 0.5, h * 0.45, -w * 0.35, h * 0.45);
    shp.holes.push(hole);
    const t = X * 0.7;
    const g = new THREE.ExtrudeGeometry(shp, { depth: t - 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: seg(s, 6, 3) });
    g.translate(0, 0, -(t - 0.008) / 2);
    // Its x is the saw's -z (the blade runs off its +z end).
    g.rotateY(Math.PI / 2);
    const screws = [h * 0.72, h * 0.55].map((y, i) => rod(v3(-t / 2 - 0.002, y - (i ? 0 : 0.02), (i ? -0.02 : 0.02) + w * 0.62), v3(t / 2 + 0.002, y - (i ? 0 : 0.02), (i ? -0.02 : 0.02) + w * 0.62), 0.007, 0.007, 8));
    return [part(s.color, g), part(extra(s, 0, "#c8a038"), ...screws)];
  },

  /**
   * A spade's blade lying almost flat (thin along y), its socket and treads at +x where the shaft goes in, a squared
   * cutting edge at -x.
   */
  "spade-blade": (s) => {
    const [X, Y, Z] = s.size;
    const sock = X * 0.22;
    const w = Z / 2;
    const blade = plate([[-X / 2, -w * 0.92], [X / 2 - sock, -w], [X / 2 - sock, w], [-X / 2, w * 0.92]], Y * 0.4, -Y * 0.2);
    const treads = plate([[X / 2 - sock - 0.02, -w], [X / 2 - sock, -w], [X / 2 - sock, w], [X / 2 - sock - 0.02, w]], Y * 0.9, -Y / 2);
    const socket = rod(v3(X / 2 - sock - 0.01, 0, 0), v3(X / 2, Y * 0.3, 0), w * 0.28, w * 0.16, seg(s, 10, 6));
    return [part(s.color, blade, treads, socket)];
  },

  /** A seedling: a little tuft of narrow green shoots fanning up from the box's floor. */
  sprig: (s) => {
    const [X, Y, Z] = s.size;
    const shoots: THREE.BufferGeometry[] = [];
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + s.rand();
      const tilt = i === 0 ? 0.05 : 0.25 + s.rand() * 0.3;
      const h = Y * (i === 0 ? 1 : 0.6 + s.rand() * 0.35);
      const top = v3(Math.cos(a) * Math.sin(tilt) * h, -Y / 2 + Math.cos(tilt) * h, Math.sin(a) * Math.sin(tilt) * h);
      top.x = Math.max(-X / 2, Math.min(X / 2, top.x));
      top.z = Math.max(-Z / 2, Math.min(Z / 2, top.z));
      shoots.push(rod(v3(0, -Y / 2, 0), top, Math.min(X, Z) * 0.13, 0.002, 4));
    }
    // A low clump at the foot of the shoots.
    const clump = [0, 1].map((i) => {
      const a = i * Math.PI + s.rand();
      const r = Math.min(X, Z) * (0.2 + s.rand() * 0.08);
      return ball([r, Y * 0.28, r], 6).translate(Math.cos(a) * r * 0.7, -Y / 2 + Y * 0.12, Math.sin(a) * r * 0.7);
    });
    return [part(s.color, ...shoots), part(tone(s.color, 1.15), ...clump)];
  },

  /**
   * An umbrella's canopy, open, seen from anywhere: eight scalloped panels on ribs (shaft at the centre, top at +y),
   * the ferrule on top and a tip at each rib; its underside a little lighter (colors[0]). It hangs a hand's breadth
   * below its thin box.
   */
  umbrella: (s) => {
    const [X, Y, Z] = s.size;
    const R = Math.min(X, Z) / 2;
    const depth = Y + 0.12;
    const levels = seg(s, 5, 3);
    const around = seg(s, 32, 16);
    const ringsOut: V3[][] = [];
    for (let j = 1; j <= levels; j++) {
      const t = j / levels;
      const ringPts: V3[] = [];
      for (let i = 0; i < around; i++) {
        const a = (-i / around) * Math.PI * 2;
        const sc = 1 - 0.09 * Math.pow(Math.sin(4 * a), 2) * t;
        const r = R * t * sc;
        ringPts.push(v3(Math.cos(a) * r, Y / 2 - depth * Math.pow(t, 1.8) * (1 + 0.15 * (1 - sc)), Math.sin(a) * r));
      }
      ringsOut.push(ringPts);
    }
    const apex = Array.from({ length: around }, () => v3(0, Y / 2, 0));
    const top = loft([apex, ...ringsOut]);
    const under = loft([apex, ...ringsOut].map((r) => r.map((p) => v3(p.x, p.y - 0.004, p.z))).map((r) => [...r].reverse()));
    const ferrule = rod(v3(0, Y / 2 - 0.01, 0), v3(0, Y / 2 + 0.05, 0), 0.008, 0.004, 6);
    const tips = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return ball(0.008, 6).translate(Math.cos(a) * R, Y / 2 - depth, -Math.sin(a) * R);
    });
    const ribs = Array.from({ length: 8 }, (_, i) => {
      const a = i / 8 * Math.PI * 2;
      return tube(Array.from({length: 6}, (_, j): Vec3 => {
        const t = j / 5;
        return [Math.cos(a) * R * t, Y / 2 - depth * t ** 1.8 + 0.006, Math.sin(a) * R * t];
      }), 0.006, 4, 5);
    });
    return [part(s.color, top, ferrule), part(extra(s, 0, tone(s.color, 1.6)), under), part("#a8b5c3", ...tips, ...ribs)];
  },

  "umbrella-crook": (s) => {
    const [X,Y,Z] = s.size;
    return [part(s.color, tube([[0,Y/2,0],[0,-Y*.15,0],[X*.15,-Y*.38,0],[X*.48,-Y*.4,0],[X*.7,-Y*.2,0],[X*.7,0,0]], Z/2, 6, 12))];
  },

  /** A loose page of a book (thin along its thinnest side), bowed gently out from its spine edge. */
  page: (s) => {
    const thin = axisOf(s.size, true);
    const [W, H] = thin === 2 ? [s.size[0], s.size[1]] : [s.size[2], s.size[1]];
    const T = Math.min(s.size[thin], 0.004);
    const g = sheet(W, H, T, s.size[thin] * 0.8, 10).translate(0, 0, -s.size[thin] * 0.4);
    if (thin === 0) g.rotateY(Math.PI / 2);
    return [part(s.color, g)];
  },

  /** A wire spiral binding along the box's longest side: coils round it every 13 mm (steel). */
  coils: (s) => {
    const axis = axisOf(s.size);
    const L = s.size[axis];
    const r = Math.min(...s.size.filter((_, i) => i !== axis)) / 2 * 0.9;
    const count = Math.max(3, Math.round(L / (s.detail < 1 ? 0.02 : 0.013)));
    const coils: THREE.BufferGeometry[] = [];
    for (let i = 0; i < count; i++) {
      const y = -L / 2 + 0.006 + ((L - 0.012) * i) / (count - 1);
      coils.push(torus(r, 0.0016, seg(s, 8, 6), 3).rotateX(Math.PI / 2).translate(0, y, 0));
    }
    return [part(s.color, ...coils.map((g) => alongAxis(g, axis)))];
  },

  /** A slatted wooden crate, open at the top: corner posts, slats with gaps, a darker inside. */
  crate: (s) => crate(s, false),
  /** The same crate turned upside down to stand on: its slatted bottom on top. */
  "crate-upturned": (s) => crate(s, true),

  /** Dungarees hanging flat (thin along z): two legs, the seat, a bib at the top (front +z). */
  overalls: (s) => {
    const [X, Y, Z] = s.size;
    const [w, h] = [X / 2, Y / 2];
    const crotch = -h + Y * 0.5;
    const outline: [number, number][] = [
      [-w, -h], [-w * 0.1, -h], [-w * 0.04, crotch], [w * 0.04, crotch], [w * 0.1, -h], [w, -h],
      [w * 0.95, crotch + Y * 0.22], [w * 0.92, h - Y * 0.22], [w * 0.55, h - Y * 0.2], [w * 0.55, h], [-w * 0.55, h],
      [-w * 0.55, h - Y * 0.2], [-w * 0.92, h - Y * 0.22], [-w * 0.95, crotch + Y * 0.22],
    ];
    const g = extrude(outline, Z * 0.8, Math.min(0.006, Z * 0.2));
    const hems = [-1, 1].map((k) => block([w * 0.86, 0.04, Z * 0.85]).translate(k * w * 0.55, -h + 0.02, 0));
    return [part(s.color, g), part(tone(s.color, 0.8), ...hems)];
  },

  /** A raincoat hanging flat (thin along z): shoulders, the sleeves down its sides, a flared hem, toggles (colors[0]). */
  raincoat: (s) => {
    const [X, Y, Z] = s.size;
    const [w, h] = [X / 2, Y / 2];
    const body = extrude([
      [-w * 0.78, -h], [w * 0.78, -h], [w * 0.6, h - Y * 0.12], [w * 0.25, h], [-w * 0.25, h], [-w * 0.6, h - Y * 0.12],
    ], Z * 0.6, Math.min(0.005, Z * 0.15));
    const sleeves = [-1, 1].map((k) => extrude([
      [k * w * 0.62, h - Y * 0.1], [k * w, h - Y * 0.3], [k * w * 0.98, -h + Y * 0.38], [k * w * 0.72, -h + Y * 0.36], [k * w * 0.64, h - Y * 0.34],
    ].map(([x, y]) => [x, y] as [number, number]), Z * 0.8, 0.003));
    const toggles = [0.3, 0.5, 0.7].map((t) => block([0.012, 0.03, 0.01]).translate(w * 0.1, -h + Y * t, Z * 0.36));
    return [part(s.color, body, ...sleeves), part(extra(s, 0, "#6a4a2a"), ...toggles)];
  },

  /** A coat's hood hanging behind its collar: a soft rounded peak (thin along z). */
  hood: (s) => {
    const [X, Y, Z] = s.size;
    const g = ball([X / 2, Y / 2, Z / 2], seg(s, 12, 8));
    return [part(s.color, g)];
  },

  /**
   * A phone, thin across its thinnest side: a rounded slab in `color` with a pale bevel round its edge (colors[1]) and
   * a light blank screen (colors[0]) on the side away from +thin unless the box has a screen of its own (`phone-back`).
   */
  phone: (s) => phoneParts(s, true),
  "phone-back": (s) => phoneParts(s, false),

  /** A rug laid flat: the field in `color`, a border band (colors[0]), and a fringe along the two ends across x. */
  rug: (s) => {
    const [X, Y, Z] = s.size;
    const f = 0.05;
    const field = block([X - 2 * f, Y * 0.8, Z]).translate(0, -Y * 0.1, 0);
    const bw = Math.min(X, Z) * 0.07;
    const inset = Math.min(X, Z) * 0.05;
    const bx = X / 2 - f - inset - bw / 2;
    const bz = Z / 2 - inset - bw / 2;
    const border = [
      slabAB([-bx - bw / 2, Y * 0.3, -bz - bw / 2], [bx + bw / 2, Y / 2, -bz + bw / 2]),
      slabAB([-bx - bw / 2, Y * 0.3, bz - bw / 2], [bx + bw / 2, Y / 2, bz + bw / 2]),
      slabAB([-bx - bw / 2, Y * 0.3, -bz + bw / 2], [-bx + bw / 2, Y / 2, bz - bw / 2]),
      slabAB([bx - bw / 2, Y * 0.3, -bz + bw / 2], [bx + bw / 2, Y / 2, bz - bw / 2]),
    ];
    const fringe: THREE.BufferGeometry[] = [];
    const gap = s.detail < 1 ? 0.1 : 0.06;
    for (let z = -Z / 2 + gap / 2; z < Z / 2; z += gap) {
      for (const k of [-1, 1]) fringe.push(block([f, Y * 0.3, 0.012]).translate(k * (X / 2 - f / 2), -Y / 2 + Y * 0.15, z));
    }
    return [part(s.color, field), part(extra(s, 0, "#6e3a30"), ...border), part(extra(s, 1, "#e6dcc6"), ...fringe)];
  },

  /**
   * A wine glass tipping over towards +x: a foot, a stem, a round bowl open at the top, the wine (colors[0]) at
   * its lip about to pour.
   */
  "wine-glass": (s) => {
    const [X, Y, Z] = s.size;
    const R = Math.min(X, Z) / 2 * 0.95;
    const h = Y / 2;
    const n = seg(s, 16, 8);
    const outside = lathe([[0, -h], [R * 0.85, -h], [R * 0.85, -h + 0.003], [R * 0.1, -h + 0.006], [R * 0.1, -h + Y * 0.42],
      [R * 0.7, -h + Y * 0.52], [R, -h + Y * 0.72], [R * 0.85, h]], n);
    const inside = lathe([[R * 0.8, h], [R * 0.95, -h + Y * 0.72], [R * 0.6, -h + Y * 0.55], [0, -h + Y * 0.5]], n);
    const wineTop = -h + Y * 0.72;
    const wine = lathe([[R * 0.62, -h + Y * 0.58], [R * 0.9, wineTop], [0, wineTop]], n);
    const tip = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateZ(-62 * (Math.PI / 180));
    return [part(s.color, tip(outside)), part(tone(s.color, 0.85), tip(inside)), part(extra(s, 0, "#6a1028"), tip(wine))];
  },

  /**
   * An open pizza box, held tipped a little towards +x so the pizza shows: the shallow tray (`color`, cardboard) at
   * the bottom of the box, square in z, its -x edge at the box's -x side plus the lid's lean; the lid hinged up off
   * that edge, standing a touch past upright, its inside grease-spotted. In the tray the pizza (crust colors[0], cheese
   * colors[1], tomato colors[2], pepperoni colors[3]) cut in eight, two slices gone, the tray showing where they were,
   * a grease ring there too. Plain cardboard: no lettering.
   */
  "pizza-box": (s) => {
    const [X, Y, Z] = s.size;
    const W = Z;
    const lean = 12 * (Math.PI / 180);
    const tip = -10 * (Math.PI / 180);
    const tH = 0.04;
    const t = 0.004;
    // The tray, open-topped, its -x edge (the hinge) at x0, its floor at y0.
    const x0 = X / 2 - W;
    const y0 = -Y / 2 + 0.03;
    const cx = x0 + W / 2;
    const card = s.color;
    const inner = tone(card, 1.08);
    const grease = tone(card, 0.72);
    const tray = [
      block([W, t, W]).translate(cx, y0 + t / 2, 0),
      block([t, tH, W]).translate(x0 + t / 2, y0 + tH / 2, 0),
      block([t, tH, W]).translate(x0 + W - t / 2, y0 + tH / 2, 0),
      block([W, tH, t]).translate(cx, y0 + tH / 2, -W / 2 + t / 2),
      block([W, tH, t]).translate(cx, y0 + tH / 2, W / 2 - t / 2),
    ];
    // The lid: from the hinge up, leaning back (towards -x) by `lean` past upright, its inside towards +x.
    const L = W;
    const lid = block([t, L, W]).translate(0, L / 2, 0).rotateZ(lean).translate(x0, y0 + tH, 0);
    // Grease on the lid's inside: a few soft blots, flat on it just proud of the card.
    const spots: THREE.BufferGeometry[] = [];
    for (const [u, v, r] of [[0.3, -0.18, 0.035], [0.55, 0.12, 0.05], [0.72, -0.05, 0.028], [0.2, 0.25, 0.03], [0.45, 0.3, 0.022]] as Vec3[]) {
      const g = ring(0, r, seg(s, 10, 6)).scale(1, 1, 0.75 + 0.3 * Math.abs(v));
      g.rotateZ(-Math.PI / 2).translate(t / 2 + 0.0015, u * L, v * W).rotateZ(lean).translate(x0, y0 + tH, 0);
      spots.push(g);
    }
    // The pizza: eight slices, two gone (between angles a0 and a0 + 270 degrees it is there).
    const R = W / 2 - 0.02;
    const pc = v3(cx, y0 + t, 0);
    const a0 = Math.PI * 0.25;
    const arc = Math.PI * 1.5;
    const n = seg(s, 18, 9);
    const base = new THREE.CylinderGeometry(R - 0.01, R - 0.01, 0.008, n, 1, false, a0, arc).translate(pc.x, pc.y + 0.004, pc.z);
    const cheese = new THREE.CylinderGeometry(R - 0.022, R - 0.022, 0.004, n, 1, false, a0, arc).translate(pc.x, pc.y + 0.01, pc.z);
    const crust = new THREE.TorusGeometry(R - 0.012, 0.011, 6, n, arc).rotateX(-Math.PI / 2).rotateY(a0 - Math.PI / 2).translate(pc.x, pc.y + 0.01, pc.z);
    // The cuts, and the bare cut faces where the slices were taken.
    const cuts: THREE.BufferGeometry[] = [];
    for (let k = 0; k <= 6; k++) {
      const a = a0 + (k * Math.PI) / 4;
      const end = k === 0 || k === 6;
      // (three's cylinder angle runs from +z towards +x.)
      const d = v3(Math.sin(a), 0, Math.cos(a));
      cuts.push(block([end ? 0.004 : 0.003, end ? 0.012 : 0.003, R - 0.02]).rotateY(a).translate(pc.x + d.x * (R - 0.02) / 2, pc.y + (end ? 0.007 : 0.0125), pc.z + d.z * (R - 0.02) / 2));
    }
    // Pepperoni, a few to a slice.
    const pep: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 6; k++) {
      for (const [f, da] of [[0.62, 0.35], [0.35, 0.6]] as [number, number][]) {
        const a = a0 + (k + da) * (Math.PI / 4);
        pep.push(new THREE.CylinderGeometry(0.019, 0.019, 0.003, seg(s, 10, 6)).translate(pc.x + Math.sin(a) * R * f, pc.y + 0.0135, pc.z + Math.cos(a) * R * f));
      }
    }
    // Where the two slices were: a grease ring on the tray floor.
    const gone = a0 - Math.PI / 4;
    const blot = ring(0, 0.05, seg(s, 12, 6)).scale(1.2, 1, 0.9).translate(pc.x + Math.sin(gone) * R * 0.5, pc.y + 0.0012, pc.z + Math.cos(gone) * R * 0.5);
    const parts = [
      part(card, ...tray, lid),
      barePart(inner, block([W - 0.012, 0.001, W - 0.012]).translate(cx, y0 + t + 0.0006, 0)),
      barePart(grease, ...spots, blot),
      part(extra(s, 0, "#c9873a"), base, crust),
      part(extra(s, 1, "#f2cf6a"), cheese),
      part(extra(s, 2, "#c0452e"), ...cuts),
      part(extra(s, 3, "#a3302a"), ...pep),
    ];
    // Tipped towards +x about the tray's middle.
    for (const p of parts) p.geometry.translate(-cx, -y0, 0).rotateZ(tip).translate(cx, y0, 0);
    return parts;
  },

  /**
   * One slice of pizza held up by its crust, on its way to a mouth: the crust across the low -x end (colors[0]), the
   * slice rising to its point at the top of the +x end and drooping a little on the way, cheese on top (colors[1]), a
   * pepperoni or two (colors[2]). The box is the slice's run (x), its rise (y) and its width at the crust (z).
   */
  "pizza-slice": (s) => {
    const [X, Y, Z] = s.size;
    const n = 6;
    const droop = 0.02;
    const rise = Math.max(0, Y - 0.032);
    const yAt = (f: number): number => -Y / 2 + 0.016 + (rise + droop) * f - droop * f * f;
    const slope = (f: number): number => Math.atan2(rise + droop - 2 * droop * f, X - 0.014);
    const rings: V3[][] = [];
    const top: V3[][] = [];
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const x = -X / 2 + 0.012 + (X - 0.014) * f;
      const a = Math.max(0.003, (Z / 2) * (1 - f));
      const y = yAt(f);
      const k = 10;
      rings.push(Array.from({ length: k }, (_, j) => {
        const th = (-j / k) * Math.PI * 2;
        return v3(x, y + 0.005 * Math.sin(th), a * Math.cos(th));
      }));
      top.push(Array.from({ length: k }, (_, j) => {
        const th = (-j / k) * Math.PI * 2;
        return v3(x, y + 0.0055 + 0.0012 * Math.sin(th), a * 0.86 * Math.cos(th));
      }));
    }
    const dough = loft(rings, { start: true, end: true });
    const cheese = loft(top.slice(0, n), { start: true, end: true });
    const crust = rod(v3(-X / 2 + 0.012, yAt(0), -Z / 2), v3(-X / 2 + 0.012, yAt(0), Z / 2), 0.012, 0.012, seg(s, 8, 5));
    const pep = [[0.25, 0.25], [0.55, -0.15]].map(([f, w]) =>
      new THREE.CylinderGeometry(0.017, 0.017, 0.003, seg(s, 10, 6)).translate(0, 0.009, 0).rotateZ(slope(f)).translate(-X / 2 + 0.012 + (X - 0.014) * f, yAt(f), w * Z * (1 - f)));
    return [part(extra(s, 0, "#c9873a"), dough, crust), part(extra(s, 1, "#f2cf6a"), cheese), part(extra(s, 2, "#a3302a"), ...pep)];
  },

  /**
   * Something soft and upholstered (a mattress, a cushion, a sofa arm, a padded seat): the box with its edges rounded
   * fat, and a piped seam round its middle (colors[0]).
   */
  soft: (s) => {
    const [X, Y, Z] = s.size;
    const r = Math.min(0.07, 0.3 * Math.min(X, Y, Z));
    const body = roundBox(s.size, r, seg(s, 3, 2));
    const pipe: THREE.BufferGeometry[] = [];
    const thin = axisOf(s.size, true);
    if (thin === 1) {
      const ringPts = roundRect(X / 2 + 0.002, Z / 2 + 0.002, 0, seg(s, 24, 12), 8);
      pipe.push(tube([...ringPts, ringPts[0]], 0.006, 5, ringPts.length * 2));
    }
    return [part(s.color, body), ...(pipe.length ? [part(extra(s, 0, tone(s.color, 0.8)), ...pipe)] : [])];
  },

  /**
   * A sofa's seat or back: a row of three fat cushions along the box's longest side (`color`), on a darker frame
   * (colors[0]) along the bottom of a seat (a box wider than it is tall).
   */
  cushions: (s) => {
    const alongX = s.size[0] >= s.size[2];
    const [L, H, D] = alongX ? s.size : [s.size[2], s.size[1], s.size[0]];
    const seat = D > H;
    const frameH = seat ? H * 0.42 : 0;
    const n = 3;
    const w = L / n;
    const cushions: THREE.BufferGeometry[] = [];
    for (let i = 0; i < n; i++) {
      const ch = H - frameH;
      cushions.push(roundBox([w - 0.012, ch, D - 0.01], Math.min(0.07, ch * 0.4, w * 0.3), seg(s, 3, 2)).translate(-L / 2 + w * (i + 0.5), H / 2 - ch / 2, 0));
    }
    const parts = [part(s.color, ...cushions)];
    if (frameH) parts.push(part(extra(s, 0, tone(s.color, 0.78)), roundBox([L, frameH, D], 0.02, 1).translate(0, -H / 2 + frameH / 2, 0)));
    if (!alongX) for (const p of parts) p.geometry.rotateY(Math.PI / 2);
    return parts;
  },

  /** Mattress ticking lying on top of a mattress (thin along y): stripes along z in `color` and colors[0]. */
  ticking: (s) => {
    const [X, Y, Z] = s.size;
    const n = Math.max(3, Math.round(X / 0.06));
    const w = X / n;
    const a: THREE.BufferGeometry[] = [];
    const b2: THREE.BufferGeometry[] = [];
    for (let i = 0; i < n; i++) (i % 2 ? a : b2).push(block([w, Y, Z]).translate(-X / 2 + w * (i + 0.5), 0, 0));
    return [part(s.color, ...a), part(extra(s, 0, "#eae6dc"), ...b2)];
  },

  /** A row of mattress buttons along the box's longest side: little tufted domes. */
  buttons: (s) => {
    const axis = axisOf(s.size);
    const L = s.size[axis];
    const n = Math.max(2, Math.round(L / 0.2));
    const r = Math.min(0.012, Math.min(...s.size.filter((_, i) => i !== axis && i !== 1)) / 2);
    const bs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < n; i++) {
      const u = -L / 2 + (L * (i + 0.5)) / n;
      const g = dome([r, s.size[1], r], seg(s, 10, 6)).translate(0, -s.size[1] / 2, 0);
      bs.push(axis === 0 ? g.translate(u, 0, 0) : g.translate(0, 0, u));
    }
    return [part(s.color, ...bs)];
  },

  /**
   * An open cardboard moving box (x along it, z across): four walls a hand lower than its box, the flaps standing above
   * them. The -x and +z flaps splay open, the +x flap is pushed half shut inwards, the -z flap has flopped right down
   * outside its wall. A strip of brown parcel tape (colors[1]) down the middle of the -z side, over the folded flap too;
   * the inside darker. In it a coat folded in the bottom (colors[0]) filling it to just under the rim, one sleeve of it
   * out over the -z rim near the +x end and hanging a short way down the side, flat and limp, with its cuff.
   */
  carton: (s) => {
    const [X, Y, Z] = s.size;
    const t = 0.007;
    const H = Y * 0.76;
    const y0 = -Y / 2;
    const rim = y0 + H;
    const fl = Math.min(X, Z) * 0.4;
    const walls = [
      block([X, H, t]).translate(0, y0 + H / 2, Z / 2 - t / 2), block([X, H, t]).translate(0, y0 + H / 2, -Z / 2 + t / 2),
      block([t, H, Z - 2 * t]).translate(X / 2 - t / 2, y0 + H / 2, 0), block([t, H, Z - 2 * t]).translate(-X / 2 + t / 2, y0 + H / 2, 0),
    ];
    const floor = block([X - 2 * t, 0.004, Z - 2 * t]).translate(0, y0 + t, 0);
    const insides = [
      block([X - 2 * t, H - 0.01, 0.002]).translate(0, y0 + H / 2, Z / 2 - t - 0.001), block([X - 2 * t, H - 0.01, 0.002]).translate(0, y0 + H / 2, -Z / 2 + t + 0.001),
      block([0.002, H - 0.01, Z - 2 * t]).translate(X / 2 - t - 0.001, y0 + H / 2, 0), block([0.002, H - 0.01, Z - 2 * t]).translate(-X / 2 + t + 0.001, y0 + H / 2, 0),
    ];
    // A flap hinged on the rim of the wall at k (+1, -1) along z (`alongX`: the flap runs along x) or along x, `a`
    // radians open from standing straight up: positive outwards, negative in over the box.
    const flapAt = (k: number, alongX: boolean, a: number): THREE.BufferGeometry => {
      const g = block(alongX ? [X * 0.97, fl, t] : [t, fl, Z * 0.97]).translate(0, fl / 2, 0);
      return alongX ? g.rotateX(k * a).translate(0, rim, k * (Z / 2 - t / 2)) : g.rotateZ(-k * a).translate(k * (X / 2 - t / 2), rim, 0);
    };
    // The -z flap, flopped over and down outside its wall, with the tape over its middle (on what is now its outside).
    const flop = 3.0;
    const tapeW = Math.min(0.05, X * 0.14);
    const flopped = block([X * 0.97, fl, t]).translate(0, fl / 2, 0).rotateX(-flop).translate(0, rim, -Z / 2 - t / 2);
    const flopTape = block([tapeW, fl * 0.96, 0.002]).translate(0, fl / 2, t / 2 + 0.001).rotateX(-flop).translate(0, rim, -Z / 2 - t / 2);
    const flaps = [flapAt(-1, false, 0.5), flapAt(1, false, -1.25), flapAt(1, true, 0.55), flopped];
    const flopTip = rim + fl * Math.cos(flop);
    const tape = [flopTape, block([tapeW, flopTip - y0, 0.002]).translate(0, (y0 + flopTip) / 2, -Z / 2 - 0.001)];
    // The coat, folded in the bottom with two wooden toggles; one tapered tubular sleeve draped diagonally over the -z rim with an open hollow cuff.
    const coatTop = rim - 0.045;
    const coat = roundBox([X - 2 * t - 0.01, coatTop - y0 - t, Z - 2 * t - 0.01], 0.03, 1).translate(0, (coatTop + y0 + t) / 2, 0);
    const xs = X * 0.2;
    const side = -Z / 2;
    const sn = seg(s, 8, 6);
    const sPts: [number, number, number, number, number][] = [
      // [x, y, z, rx, rz] tapering from upper arm over the box rim diagonally down to a limp wrist.
      [xs - 0.03, coatTop + 0.005, -Z * 0.18, 0.058, 0.032],
      [xs - 0.005, rim + 0.028, side + 0.016, 0.055, 0.030],
      [xs + 0.012, rim + 0.012, side - 0.034, 0.050, 0.028],
      [xs + 0.028, rim - 0.068, side - 0.054, 0.044, 0.025],
      [xs + 0.046, rim - 0.145, side - 0.058, 0.039, 0.023],
    ];
    const sRings = sPts.map(([cx, cy, cz, rx, rz], idx) => {
      const next = sPts[Math.min(sPts.length - 1, idx + 1)];
      const prev = sPts[Math.max(0, idx - 1)];
      const tan = v3(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]).normalize();
      // Keep a consistent sleeve-width axis along +x so the fabric drapes smoothly over the rim without twisting.
      const up = v3(1, 0, 0).cross(tan).normalize();
      const right = tan.clone().cross(up).normalize();
      return Array.from({ length: sn }, (_, i) => {
        const a = (i / sn) * Math.PI * 2;
        return v3(cx, cy, cz).addScaledVector(right, Math.cos(a) * rx).addScaledVector(up, Math.sin(a) * rz);
      });
    });
    const sleeve = loft(sRings, { start: true, end: true });
    // Turned-back cuff band and dark hollow sleeve mouth at the hanging wrist end.
    const [ex, ey, ez] = sPts[sPts.length - 1];
    const cuff = rod(v3(ex, ey + 0.012, ez), v3(ex + 0.008, ey - 0.028, ez - 0.002), 0.043, 0.041, sn);
    cuff.scale(1, 1, 0.62).translate(0, 0, ez * 0.38);
    const cuffHole = ring(0, 0.032, sn).rotateX(Math.PI).scale(1, 1, 0.58).translate(ex + 0.008, ey - 0.029, ez - 0.002);
    // Signature wooden raincoat toggles peeking on the folded coat inside the box.
    const toggles = [-0.04, 0.05].map((dx, i) =>
      rod(v3(dx - 0.018, coatTop + 0.012, -0.02 + i * 0.06), v3(dx + 0.018, coatTop + 0.012, -0.01 + i * 0.06), 0.007, 0.007, 6),
    );
    const yellow = extra(s, 0, "#e2c234");
    return [
      part(s.color, ...walls, ...flaps), part(tone(s.color, 0.6), floor, ...insides), part(extra(s, 1, "#9a6a34"), ...tape),
      part(yellow, coat, sleeve), part(tone(yellow, 0.8), cuff), part("#2b2620", cuffHole), part("#6a4a2a", ...toggles),
    ];
  },

  /**
   * A handmade wall shelf (x along it, front +z): a back board with a shaped crest, the shelf board across it, two
   * scrolled brackets under it, the dowel ends showing on the shelf board over them (colors[0]). The back board's front
   * face is where a maker's mark goes (markAt face +z, lift in by the depth less the board, 0.022).
   */
  "wall-shelf": (s) => {
    const [X, Y, Z] = s.size;
    const L = X / 2;
    const Hh = Y / 2;
    const tb = 0.022;
    const ys = -Hh + 0.13;
    const yb = -Hh + 0.045;
    const yc = Hh - 0.1;
    const crest: [number, number][] = [[L, yb], [L, yc], [L * 0.86, yc + 0.012], [L * 0.62, yc + 0.006], [L * 0.42, yc + 0.045], [L * 0.2, Hh - 0.012], [0, Hh]];
    const back = extrude([[-L, yb], ...crest, ...crest.slice(1, -1).reverse().map(([x, y]): [number, number] => [-x, y])], tb)
      .translate(0, 0, -Z / 2 + tb / 2);
    const board = roundBox([X, 0.024, Z - tb], 0.007, 1).translate(0, ys - 0.012, tb / 2);
    const zb = -Z / 2 + tb;
    const zf = Z / 2 - 0.03;
    const yt = ys - 0.024;
    // The brackets' outline in (z, y), extruded across x.
    const brackets = [-1, 1].map((k) => extrude([
      [zb, -Hh + 0.01], [zb + 0.018, -Hh], [zb + 0.045, -Hh + 0.012], [zb + 0.07, -Hh + 0.045], [zf - 0.03, yt - 0.05],
      [zf - 0.004, yt - 0.026], [zf, yt], [zb, yt],
    ], 0.02).rotateY(-Math.PI / 2).translate(k * L * 0.74, 0, 0));
    const pegs = [-1, 1].map((k) => ring(0, 0.009, 6).translate(k * L * 0.74, ys + 0.0015, (zb + zf) / 2));
    return [part(s.color, back, board, ...brackets), part(extra(s, 0, tone(s.color, 0.62)), ...pegs)];
  },

  /**
   * A handmade three-legged stool standing seat up: a round seat, three splayed legs, the legs' wedged ends showing as
   * dark rounds on the seat (colors[0]). A maker's mark goes on the seat (markAt face +y).
   */
  "milking-stool": (s) => {
    const [X, Y, Z] = s.size;
    const R = Math.min(X, Z) / 2;
    const st = Math.min(0.035, Y * 0.12);
    const top = Y / 2;
    const seat = rod(v3(0, top - st, 0), v3(0, top, 0), R * 0.86, R * 0.84, seg(s, 14, 8));
    const ends: THREE.BufferGeometry[] = [];
    const legs = [0, 1, 2].map((i) => {
      const a = (i * 2 * Math.PI) / 3 + Math.PI / 2;
      const [c, sn] = [Math.cos(a), Math.sin(a)];
      ends.push(ring(0, 0.014, 6).translate(c * R * 0.5, top + 0.001, sn * R * 0.5));
      return rod(v3(c * R * 0.5, top - st / 2, sn * R * 0.5), v3(c * R * 0.96, -Y / 2, sn * R * 0.96), 0.017, 0.012, seg(s, 6, 4));
    });
    return [part(s.color, seat, ...legs), part(extra(s, 0, tone(s.color, 0.6)), ...ends)];
  },

  /**
   * A handmade bird box (front +z): a little house with a pitched roof overhanging it (colors[0]), a round entrance
   * hole, a perch under it. A maker's mark goes on its front below the hole (markAt face +z, lift in 0.08 of the depth).
   */
  "bird-box": (s) => {
    const [X, Y, Z] = s.size;
    const w = X * 0.4;
    const d = Z * 0.84;
    const eave = Y / 2 - Y * 0.26;
    const peak = Y / 2 - 0.02;
    const house = extrude([[-w, -Y / 2], [w, -Y / 2], [w, eave], [0, peak], [-w, eave]], d).translate(0, 0, -Z / 2 + d / 2);
    const slope = Math.atan2(peak - eave, w);
    const len = Math.hypot(w, peak - eave) + 0.03;
    const roof = [-1, 1].map((k) => block([len, 0.014, Z]).rotateZ(-k * slope)
      .translate(k * (len / 2 - 0.012) * Math.cos(slope), peak + 0.008 - (len / 2 - 0.012) * Math.sin(slope), 0));
    const front = -Z / 2 + d;
    const hy = eave - Y * 0.12;
    const hole = ring(0, Math.min(w * 0.42, 0.024), seg(s, 10, 6)).rotateX(Math.PI / 2).translate(0, hy, front + 0.001);
    const perch = rod(v3(0, hy - 0.042, front), v3(0, hy - 0.042, front + 0.035), 0.005, 0.005, 4);
    return [part(s.color, house, perch), part(extra(s, 0, tone(s.color, 0.78)), ...roof), part("#24170e", hole)];
  },

  /**
   * A sock lying flat and limp (thin along y), seen from above as a sock: the leg along the box's longer side from its
   * ribbed cuff, the heel at the far corner, the foot turned across the end to a round toe; cuff, heel and toe in a
   * second tone (colors[0]).
   */
  sock: (s) => {
    const [X, Y, Z] = s.size;
    const alongX = X >= Z;
    const L = Math.max(X, Z);
    const W = Math.min(X, Z);
    // The leg's width; the foot is as long as the box is wide.
    const w = Math.min(W * 0.55, L * 0.3);
    const [x0, x1, z0, z1] = [-L / 2, L / 2, -W / 2, W / 2];
    const t = Math.min(Y * 0.7, 0.012);
    // Flat outlines in (x, z), laid down on y = 0 and lifted to lie on the box's floor.
    const flat = (pts: [number, number][], thick: number, lift = 0) =>
      extrude(pts.map(([x, z]) => [x, -z] as [number, number]), thick).rotateX(-Math.PI / 2).translate(0, -Y / 2 + thick / 2 + lift, 0);
    const body = flat([
      [x0, z0], [x1 - w * 0.35, z0], [x1 - w * 0.08, z0 + w * 0.1], [x1, z0 + w * 0.4],
      [x1, z1 - w * 0.45], [x1 - w * 0.12, z1 - w * 0.12], [x1 - w * 0.4, z1], [x1 - w * 0.65, z1], [x1 - w * 0.92, z1 - w * 0.14], [x1 - w, z1 - w * 0.45],
      [x1 - w, z0 + w * 1.15], [x1 - w * 1.2, z0 + w], [x0, z0 + w],
    ], t);
    const cuff = flat([[x0, z0 - w * 0.03], [x0 + w * 0.42, z0 - w * 0.03], [x0 + w * 0.42, z0 + w * 1.03], [x0, z0 + w * 1.03]], t * 1.25);
    const heel = flat([[x1 - w * 0.5, z0], [x1 - w * 0.35, z0], [x1 - w * 0.08, z0 + w * 0.1], [x1, z0 + w * 0.4], [x1, z0 + w * 0.55]], t, t * 0.2);
    const toe = flat([[x1, z1 - w * 0.5], [x1, z1 - w * 0.45], [x1 - w * 0.12, z1 - w * 0.12], [x1 - w * 0.4, z1], [x1 - w * 0.65, z1], [x1 - w * 0.92, z1 - w * 0.14], [x1 - w, z1 - w * 0.45], [x1 - w, z1 - w * 0.5]], t, t * 0.2);
    const parts = [part(s.color, body), part(extra(s, 0, tone(s.color, 0.72)), cuff, heel, toe)];
    if (!alongX) for (const p of parts) p.geometry.rotateY(-Math.PI / 2);
    return parts;
  },

  /** A door key hanging bow up (thin along x): a round bow with its hole, the shank, the bit's teeth. */
  key: (s) => {
    const [X, Y, Z] = s.size;
    const R = Math.min(Z / 2, Y * 0.28);
    const shp = new THREE.Shape();
    const cy = Y / 2 - R;
    shp.absarc(0, cy, R, -Math.PI / 2 + 0.35, Math.PI * 1.5 - 0.35, false);
    const sw = R * 0.32;
    shp.lineTo(-sw, -Y / 2);
    shp.lineTo(sw * 1.2, -Y / 2);
    shp.lineTo(sw * 1.2 + R * 0.5, -Y / 2 + Y * 0.08);
    shp.lineTo(sw, -Y / 2 + Y * 0.12);
    shp.lineTo(sw + R * 0.45, -Y / 2 + Y * 0.2);
    shp.lineTo(sw, -Y / 2 + Y * 0.26);
    shp.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, cy, R * 0.45, 0, Math.PI * 2, true);
    shp.holes.push(hole);
    const t = Math.min(X * 0.5, 0.003);
    const g = new THREE.ExtrudeGeometry(shp, { depth: t, bevelEnabled: false, curveSegments: seg(s, 8, 4) }).translate(0, 0, -t / 2).rotateY(Math.PI / 2);
    return [part(s.color, g)];
  },

  /** A drum with its shell along x (a kick drum on its side): see `drumParts`. */
  "drum-x": (s) => drumParts(s, 0),
  /** A drum standing up (a snare, a floor tom on legs when the box is tall for it). */
  "drum-y": (s) => drumParts(s, 1),

  /** A drum throne: a round padded seat (`color`) on a column and three splayed chrome legs (colors[0]). */
  throne: (s) => {
    const [X, Y, Z] = s.size;
    const R = Math.min(X, Z) / 2;
    const n = seg(s, 16, 8);
    const seat = lathe([[0, -0.045], [R * 0.9, -0.045], [R, -0.02], [R * 0.97, 0.02], [R * 0.8, 0.045], [0, 0.05]], n).translate(0, Y / 2 - 0.05, 0);
    const chrome = extra(s, 0, "#c9ccd1");
    const col = rod(v3(0, -Y / 2 + 0.12, 0), v3(0, Y / 2 - 0.09, 0), 0.016, 0.016, 8);
    const legs = [0, 1, 2].map((i) => {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      return rod(v3(0, -Y / 2 + 0.16, 0), v3(Math.cos(a) * R * 0.95, -Y / 2 + 0.01, Math.sin(a) * R * 0.95), 0.009, 0.009, 6);
    });
    return [part(s.color, seat), part(chrome, col, ...legs)];
  },

  /** A cymbal (thin along y): a shallow bronze dish with the bell in its middle. */
  cymbal: (s) => cymbalParts(s, false),
  /** A pair of hi-hat cymbals, one over the other. */
  hihat: (s) => cymbalParts(s, true),

  /** A stand (chrome): a pole up the box with a clamp near the top and three short splayed feet. */
  stand: (s) => {
    const [X, Y, Z] = s.size;
    const r = Math.min(X, Z) * 0.3;
    const pole = rod(v3(0, -Y / 2 + 0.1, 0), v3(0, Y / 2, 0), r, r * 0.8, 8);
    const clamp = rod(v3(0, Y / 2 - Y * 0.35, 0), v3(0, Y / 2 - Y * 0.3, 0), r * 1.8, r * 1.8, 8);
    const feet = [0, 1, 2].map((i) => {
      const a = (i / 3) * Math.PI * 2 + 0.3;
      return rod(v3(0, -Y / 2 + 0.12, 0), v3(Math.cos(a) * 0.14, -Y / 2 + 0.008, Math.sin(a) * 0.14), r * 0.8, r * 0.7, 6);
    });
    return [part(s.color, pole, clamp, ...feet)];
  },

  /** A drumstick (or any slim turned stick) along the box's longest side: tapering to a bead at its + end. */
  stick: (s) => {
    const axis = axisOf(s.size);
    const L = s.size[axis];
    const r = Math.min(...s.size.filter((_, i) => i !== axis)) / 2;
    const n = seg(s, 10, 6);
    const g = lathe([[0, -L / 2], [r * 0.9, -L / 2], [r, -L / 2 + 0.01], [r * 0.95, L / 2 - L * 0.3], [r * 0.4, L / 2 - r * 2.2],
      [r * 0.65, L / 2 - r * 1.2], [r * 0.5, L / 2 - r * 0.3], [0, L / 2]], n);
    return [part(s.color, alongAxis(g, axis))];
  },

  /**
   * A full black refuse sack set down on the floor, its mouth open at the top (+y): the body slumped and spread where
   * it sits, bulging and lumpy with what is in it, drawn in to a gathered, crumpled neck, then a ruffled mouth flaring
   * open, dark inside. Its two tie handles flop out either side of the mouth (along x). A few long glossy highlights
   * (colors[0]) run down the plastic where it is stretched over the lumps.
   */
  binbag: (s) => {
    const [X, Y, Z] = s.size;
    const n = seg(s, 22, 12);
    const levels = seg(s, 10, 6);
    const noise = loopNoise(s.rand, 4);
    const y0 = -Y / 2;
    const neckY = Y / 2 - Y * 0.17;
    // Lumps pushing the plastic out: [angle, height 0..1, strength, spread].
    const lumps: [number, number, number, number][] = [[0.5, 0.4, 0.2, 0.45], [1.5, 0.2, 0.14, 0.4], [2.3, 0.6, 0.18, 0.4], [3.9, 0.35, 0.2, 0.55], [5.2, 0.66, 0.16, 0.4]];
    const bump = (a: number, t: number): number => lumps.reduce((sum, [la, lt, k, w]) => {
      const da = Math.atan2(Math.sin(a - la), Math.cos(a - la));
      return sum + k * Math.exp(-(da * da) / (w * w) - ((t - lt) * (t - lt)) / 0.03);
    }, 0);
    const rings: V3[][] = [];
    for (let j = 0; j <= levels; j++) {
      const t = j / levels;
      const y = y0 + 0.004 + (neckY - y0) * t;
      // Spread wide at the floor, fullest a third of the way up, drawn in hard to the neck.
      const fat = (j === 0 ? 0.88 : 1) * (0.9 + 0.08 * Math.sin(Math.PI * t * 1.6)) * (1 - 0.8 * Math.pow(t, 3.4));
      const ring: V3[] = [];
      for (let i = 0; i < n; i++) {
        const a = (-i / n) * Math.PI * 2;
        const k = fat * (1 + 0.14 * noise(a * 1.0 + t * 4) + (j ? bump(-a, t) : 0));
        // Sagging: the lower half leans out over the floor.
        ring.push(v3(Math.cos(a) * (X / 2) * k, y - (j === 1 ? 0.01 : 0), Math.sin(a) * (Z / 2) * k));
      }
      rings.push(ring);
    }
    const body = loft(rings, { start: true });
    // The neck: gathered in tight and crumpled, then the mouth ruffling open above it.
    const neck = rings[rings.length - 1];
    const frill = (r: number, y: number, amp: number, inset = 1): V3[] =>
      Array.from({ length: n }, (_, i) => {
        const a = (-i / n) * Math.PI * 2;
        const k = r * inset * (1 + amp * Math.sin(a * 7 + 1.3) + 0.5 * amp * Math.sin(a * 3));
        return v3(Math.cos(a) * (X / 2) * k, y + amp * 0.25 * Y * Math.sin(a * 5), Math.sin(a) * (Z / 2) * k);
      });
    const gathered = frill(0.17, neckY + Y * 0.05, 0.25);
    const lips = [frill(0.24, neckY + Y * 0.12, 0.3), frill(0.36, Y / 2 - 0.01, 0.34)];
    const mouth = loft([neck, gathered, ...lips]);
    // Its inside, dark: the same frill a little in, wound the other way, and the hole at the neck.
    const inner = loft([frill(0.34, Y / 2 - 0.012, 0.34, 0.92), frill(0.22, neckY + Y * 0.12, 0.3, 0.9), frill(0.15, neckY + Y * 0.06, 0.25, 0.9)].map((r) => [...r].reverse()));
    const hole = capRing(frill(0.15, neckY + Y * 0.06, 0.25, 0.9), v3(0, 1, 0));
    // The tie handles, flopped out over the rim either side.
    const handles = [-1, 1].map((k) => ribbon([
      [k * X * 0.12, Y / 2 - 0.02, 0], [k * X * 0.24, Y / 2 + 0.01, Z * 0.03], [k * X * 0.33, Y / 2 - 0.03, Z * 0.02], [k * X * 0.36, Y / 2 - 0.08, -Z * 0.02],
    ], Math.min(0.07, Z * 0.18), 0.005, seg(s, 8, 4), v3(0, 0, 1)));
    // Glossy creases down the stretched plastic: along the body at a few angles, lifted off it.
    const shine = [0.55, 1.65, 2.7, 4.4].flatMap((a0, h) => {
      // The ring point at angle a0 (x towards z) round the bag.
      const i = Math.round(n * (1 - a0 / (Math.PI * 2))) % n;
      const pts = rings.slice(2 + (h % 2), rings.length - 2 - (h % 2)).map((r) => { const q = r[i].clone(); const out = v3(q.x, 0, q.z).normalize(); return q.addScaledVector(out, 0.006); });
      // At low detail the shorter creases have too few rings to run along: leave them out.
      if (pts.length < 2) return [];
      const p = pts[0];
      return [ribbon(pts, 0.026 - (h % 2) * 0.008, 0.004, seg(s, 8, 4), v3(-p.z, 0, p.x).normalize())];
    });
    return [part(s.color, body, mouth, ...handles), part(tone(s.color, 0.35), inner, hole), part(extra(s, 0, "#8d939c"), ...shine)];
  },

  /**
   * Cloth hanging in folds (a dust sheet), thin across its thinnest horizontal side: the face rippling in soft vertical
   * folds that deepen towards the floor.
   */
  drape: (s) => {
    const thinX = s.size[0] < s.size[2];
    const [D, H, W] = thinX ? [s.size[0], s.size[1], s.size[2]] : [s.size[2], s.size[1], s.size[0]];
    const folds = Math.max(2, Math.round(W / 0.22));
    const t = Math.min(0.012, D * 0.3);
    const g = new THREE.BoxGeometry(t, H, W, 1, 2, seg(s, folds * 4, folds * 3));
    const p = g.getAttribute("position");
    const ph = s.rand() * Math.PI * 2;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const z = p.getZ(i);
      const deep = 0.45 + 0.55 * (0.5 - y / H);
      p.setX(i, p.getX(i) + ((D - t) / 2) * deep * Math.sin((z / W) * folds * Math.PI * 2 + ph));
    }
    g.deleteAttribute("normal");
    g.computeVertexNormals();
    if (!thinX) g.rotateY(Math.PI / 2);
    return [part(s.color, g)];
  },

  /** A piece of knitting on its needles (thin along z): rows of stitches as soft ribs across x. */
  "knit-swatch": (s) => {
    const [X,Y,Z]=s.size;
    return softRibbon(s,[[0,Y/2,0],[X*.12,0,Z*.2],[0,-Y/2,Z*.35]],X,.006,s.color,{steps:4,side:[1,0,0]});
  },
  knit: (s) => {
    const [X,Y,Z]=s.size;
    const path:[number,number,number][]=[[-X/2,-.01,-Z/2],[-X*.31,-Y*.40,-Z*.45],[0,-Y*.48,-Z*.40],[X*.31,-Y*.40,-Z*.45],[X/2,-.01,-Z/2]];
    const pieces=softRibbon(s,path,.13,.018,s.color,{steps:12,side:[0,0,1]});
    // A coloured band is printed on the same curved skin, not a separate slab.
    const out:Part[]=[];
    for(const p of pieces){const idx=p.geometry.index!,pos=p.geometry.attributes.position;const plain:number[]=[],band:number[]=[];
      for(let i=0;i<idx.count;i+=3){const ids=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)];const x=ids.reduce((n,j)=>n+pos.getX(j),0)/3;(Math.abs(x)<.055?band:plain).push(...ids);}
      for(const [ids,color] of [[plain,s.color],[band,"#F0A3C0"]] as [number[],string][]){if(ids.length){const geometry=p.geometry.clone();geometry.setIndex(ids);out.push({...p,geometry,color});}}
      p.geometry.dispose();
    }
    // Broad V stitches follow the soft surface and distinguish yarn from a measuring board.
    const curve=new THREE.CatmullRomCurve3(path.map(p=>v3(...p))),stitches:THREE.BufferGeometry[]=[];
    for(let i=1;i<=6;i++){
      const t=i/7,p=curve.getPoint(t),along=curve.getTangent(t);p.y+=.012;
      const a=p.clone().addScaledVector(along,-.012).add(v3(0,0,-.035));
      const b=p.clone().addScaledVector(along,.012);
      const c=p.clone().addScaledVector(along,-.012).add(v3(0,0,.035));
      stitches.push(rod(a,b,.002,.002,3),rod(b,c,.002,.002,3));
    }
    out.push(barePart("#b7b987",...stitches));
    return out;
  },

  /** A roller bag's telescopic handle: two tubes up the box and the grip across their tops (along z). */
  "pull-handle": (s) => {
    const [X, Y, Z] = s.size;
    const r = Math.min(X, Z) * 0.2;
    const tubes = [-1, 1].map((k) => rod(v3(0, -Y / 2, k * (Z / 2 - r)), v3(0, Y / 2 - 0.03, k * (Z / 2 - r)), r, r * 0.9, 8));
    const grip = roundBox([X * 0.9, 0.03, Z], 0.012, 2).translate(0, Y / 2 - 0.015, 0);
    return [part("#8d9196", ...tubes), part(s.color, grip)];
  },

  /**
   * A wardrobe lying on its back (doors up, +y), its top end at -z and its foot at +z: the carcass, a cornice and a
   * plinth, two raised doors with their panels, and the knobs by the meeting edge (colors[0]).
   */
  "wardrobe-lying": (s) => {
    const [X, Y, Z] = s.size;
    const carcass = roundBox([X * 0.97, Y * 0.94, Z * 0.94], 0.012, 1).translate(0, -Y * 0.03, 0);
    const cornice = roundBox([X, Y, 0.07], 0.01, 1).translate(0, 0, -Z / 2 + 0.035);
    const plinth = block([X * 0.95, Y * 0.92, 0.08]).translate(0, -Y * 0.04, Z / 2 - 0.04);
    const dz = Z * 0.82;
    const doors = [-1, 1].map((k) => roundBox([X / 2 - 0.035, 0.03, dz], 0.006, 1).translate(k * X / 4, Y / 2 - 0.015, -0.02));
    const panels = [-1, 1].flatMap((k) => [-0.24, 0.16].map((f) =>
      roundBox([X / 2 - 0.14, 0.012, dz * (f < 0 ? 0.36 : 0.5)], 0.004, 1).translate(k * X / 4, Y / 2 + 0.004, f * dz)));
    const knobs = [-1, 1].map((k) => ball([0.016, 0.02, 0.016], 10).translate(k * 0.05, Y / 2 + 0.012, -0.05));
    return [
      part(s.color, carcass, cornice, ...doors),
      part(tone(s.color, 0.82), plinth, ...panels),
      part(extra(s, 0, "#c8a038"), ...knobs),
    ];
  },

  /** A climbing helmet: a domed shell (`color`) with a rim band, vent slots and the chin strap hanging (colors[0]). */
  helmet: (s) => {
    const [X, Y, Z] = s.size;
    const n = seg(s, 18, 10);
    const base = -Y / 2 + Y * 0.25;
    const shell = dome([X / 2 * 0.96, Y * 0.75, Z / 2 * 0.96], n).translate(0, base, 0);
    const rim = torus(1, 0.08, n, 5).rotateX(Math.PI / 2).scale(X / 2 * 0.97, 1, Z / 2 * 0.97).scale(1, Y * 0.15 / 0.16, 1).translate(0, base, 0);
    const vents = [-1, 1].map((k) => block([0.012, 0.01, Z * 0.3]).rotateZ(k * 0.5).translate(k * X * 0.18, base + Y * 0.6, 0));
    const strap = tube([v3(-X * 0.4, base, 0), v3(-X * 0.25, -Y / 2 + 0.01, Z * 0.05), v3(X * 0.25, -Y / 2 + 0.01, Z * 0.05), v3(X * 0.4, base, 0)], 0.005, 5, 12);
    return [part(s.color, shell, rim), part(extra(s, 0, "#3a3a3a"), strap, ...vents)];
  },

  /** A rucked-up doormat (a fold standing up across x): a hump of mat. */
  ruck: (s) => {
    const [X, Y, Z] = s.size;
    const pts: [number, number][] = [];
    const n = seg(s, 12, 6);
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      pts.push([-Z / 2 + Z * u, -Y / 2 + Y * Math.pow(Math.sin(Math.PI * u), 0.9)]);
    }
    for (let i = n; i >= 0; i--) {
      const u = i / n;
      pts.push([-Z / 2 + Z * (0.15 + 0.7 * u), -Y / 2 + Math.max(0.001, (Y - 0.025) * Math.pow(Math.sin(Math.PI * u), 0.9))]);
    }
    const g = extrude(pts, X * 0.99).rotateY(Math.PI / 2);
    return [part(s.color, g)];
  },

  /** A coir doormat (thin along y): a bristly field (`color`) inside a dark rubber border (colors[0]). */
  mat: (s) => {
    const [X, Y, Z] = s.size;
    const border = roundBox([X, Y * 0.6, Z], Math.min(0.01, Y * 0.29), 1).translate(0, -Y * 0.2, 0);
    const field = block([X - 0.07, Y * 0.4, Z - 0.07]).translate(0, Y * 0.3, 0);
    return [part(extra(s, 0, "#3a342c"), border), part(s.color, field)];
  },

  /** A turned leg (a chair's, a table's): tapering down the box's longest side to a small foot, a collar at the top. */
  leg: (s) => {
    const axis = axisOf(s.size);
    const L = s.size[axis];
    const r = Math.min(...s.size.filter((_, i) => i !== axis)) / 2;
    const g = lathe([[0, -L / 2], [r * 0.65, -L / 2], [r * 0.95, L / 2 - 0.06], [r, L / 2], [0, L / 2]], seg(s, 8, 6));
    return [part(s.color, alongAxis(g, axis))];
  },

  /**
   * A chair's back (thin across one horizontal side): two posts, a curved top rail, a lower rail and three slats.
   */
  "chair-back": (s) => {
    const { dims, fit } = thinFrame(s);
    const [D, H, W] = dims;
    const post = Math.min(0.04, W * 0.1);
    const posts = [-1, 1].map((k) => block([D, H, post]).translate(0, 0, k * (W / 2 - post / 2)));
    const top = sheet(W - 2 * post + 0.01, H * 0.2, D * 0.9, -D * 0.4).rotateY(Math.PI / 2).translate(0, H / 2 - H * 0.12, 0);
    const low = block([D * 0.8, 0.03, W - 2 * post]).translate(0, -H / 2 + H * 0.3, 0);
    const slats = [-1, 0, 1].map((k) => block([D * 0.6, H * 0.5, 0.022]).translate(0, -H / 2 + H * 0.3 + H * 0.25, k * (W - 2 * post) * 0.27));
    return fit([part(s.color, ...posts, top, low, ...slats)]);
  },

  /**
   * One step's length of a stair banister (thin along x, running along z, the stair climbing towards -z at 2 in 3):
   * the handrail sloping up across the top (`color`) and two painted spindles under it (colors[0]).
   */
  "stair-rail": (s) => banister(s, 2 / 3),
  /** The same on a steep back stair (about 3 in 2). */
  "steep-rail": (s) => banister(s, 1.53),

  /**
   * A level balustrade along the box's longer horizontal side: a handrail on top (`color`), a bottom rail, and
   * spindles every 12 cm (colors[0]).
   */
  balustrade: (s) => {
    const alongX = s.size[0] >= s.size[2];
    const [L, H, T] = alongX ? s.size : [s.size[2], s.size[1], s.size[0]];
    const rr = Math.min(T / 2 + 0.008, 0.03);
    const rail = roundBox([L, 0.05, rr * 2], 0.012, 1).translate(0, H / 2 - 0.025, 0);
    const bottom = block([L, 0.04, T * 0.8]).translate(0, -H / 2 + 0.06, 0);
    const n = Math.max(1, Math.floor(L / 0.14));
    const spindles: THREE.BufferGeometry[] = [];
    for (let i = 0; i < n; i++) {
      const x = -L / 2 + (L * (i + 0.5)) / n;
      spindles.push(rod(v3(x, -H / 2 + 0.08, 0), v3(x, H / 2 - 0.05, 0), 0.013, 0.013, seg(s, 6, 4), true));
    }
    const parts = [part(s.color, rail, bottom), part(extra(s, 0, "#ece4d4"), ...spindles)];
    if (!alongX) for (const p of parts) p.geometry.rotateY(Math.PI / 2);
    return parts;
  },

  /** A newel post: a square post (`color`) with a moulded collar and a capped top. */
  newel: (s) => {
    const [X, Y, Z] = s.size;
    const post = roundBox([X * 0.8, Y - 0.08, Z * 0.8], 0.006, 1).translate(0, -0.04, 0);
    const collar = roundBox([X, 0.03, Z], 0.006, 1).translate(0, Y / 2 - 0.1, 0);
    const cap = roundBox([X, 0.05, Z], 0.01, 2).translate(0, Y / 2 - 0.025, 0);
    const knob = ball([X * 0.35, 0.04, Z * 0.35], 10).translate(0, Y / 2 + 0.01, 0);
    return [part(s.color, post, collar, cap, knob)];
  },

  /**
   * A panelled door (thin across its thinnest side): the slab, four raised panels on each face, a round knob each side
   * near one edge (colors[0]).
   */
  "door-panel": (s) => {
    const thinX = s.size[0] < s.size[2];
    const [T, H, W] = thinX ? s.size : [s.size[2], s.size[1], s.size[0]];
    const slab = block([T, H, W]);
    const panels: THREE.BufferGeometry[] = [];
    for (const k of [-1, 1]) {
      for (const [y0, y1] of [[0.08, 0.42], [0.5, 0.92]]) {
        for (const z of [-1, 1]) {
          panels.push(block([0.008, H * (y1 - y0), W * 0.34]).translate(k * (T / 2), -H / 2 + H * (y0 + y1) / 2, z * W * 0.21));
        }
      }
    }
    // At low quality the knobs are little blocks standing on the face, with no stems: from a doorway away they are a
    // dot of brass either way.
    const kh = -H / 2 + 1.0 - (H < 1.5 ? H * 0.35 : 0);
    const low = s.detail < 1;
    const knobs = [-1, 1].map((k) => (low ? block([0.05, 0.04, 0.04]).translate(k * (T / 2 + 0.025), kh, W / 2 - 0.07) : ball(0.028, 6).translate(k * (T / 2 + 0.03), kh, W / 2 - 0.07)));
    const stems = low ? [] : [-1, 1].map((k) => rod(v3(0, kh, W / 2 - 0.07), v3(k * (T / 2 + 0.03), kh, W / 2 - 0.07), 0.01, 0.01, 4));
    const parts = [part(s.color, slab), part(tone(s.color, 0.9), ...panels), part(extra(s, 0, "#c8a038"), ...knobs, ...stems)];
    if (!thinX) for (const p of parts) p.geometry.rotateY(Math.PI / 2);
    return parts;
  },

  /**
   * A plain flush door leaf (thin across its thinnest side), the cheap one for the many bedroom and bathroom doors: the
   * slab, and at full quality one square knob through it, near the edge at local +z (+x if thin along z).
   */
  "door-leaf": (s) => {
    const thinX = s.size[0] < s.size[2];
    const [T, H, W] = thinX ? s.size : [s.size[2], s.size[1], s.size[0]];
    const parts = [part(s.color, block([T, H, W]))];
    if (s.detail >= 1) parts.push(part(extra(s, 0, "#c8a038"), block([T + 0.1, 0.035, 0.035]).translate(0, -H / 2 + 1.0, W / 2 - 0.07)));
    if (!thinX) for (const p of parts) p.geometry.rotateY(Math.PI / 2);
    return parts;
  },

  /** A coat hook sticking out towards +x from a rail: a short arm turning up at its end. */
  hook: (s) => {
    const [X, Y] = s.size;
    const g = tube([v3(-X / 2, Y * 0.2, 0), v3(X * 0.1, -Y * 0.1, 0), v3(X / 2 - 0.006, Y * 0.05, 0), v3(X / 2 - 0.004, Y / 2 - 0.004, 0)], 0.005, s.detail < 1 ? 3 : 4, seg(s, 5, 3));
    return [part(s.color, g)];
  },
};

/** A capsule across z (rounded both sides), d long and `h` tall, its round end facing x: a sleeping bag's end. */
function capsuleAcross(d: number, h: number, sides: number): THREE.BufferGeometry {
  return rod(v3(0, 0, -d / 2 + h / 2), v3(0, 0, d / 2 - h / 2), h / 2, h / 2, sides);
}

/** A crate of slats: posts at the corners, three slats a side with gaps, a slatted bottom (on top if upturned). */
function crate(s: ShapeInput, upturned: boolean): Part[] {
  const [X, Y, Z] = s.size;
  const t = Math.min(0.015, Math.min(X, Z) * 0.05);
  const post = Math.min(0.04, Math.min(X, Z) * 0.12);
  const wood: THREE.BufferGeometry[] = [];
  for (const i of [-1, 1]) for (const j of [-1, 1]) wood.push(block([post, Y, post]).translate(i * (X / 2 - post / 2), 0, j * (Z / 2 - post / 2)));
  const rows = 3;
  const sh = (Y / rows) * 0.62;
  for (let r = 0; r < rows; r++) {
    const y = -Y / 2 + (Y / rows) * (r + 0.5);
    for (const k of [-1, 1]) {
      wood.push(block([X - 2 * post + 0.002, sh, t]).translate(0, y, k * (Z / 2 - t / 2)));
      wood.push(block([t, sh, Z - 2 * post + 0.002]).translate(k * (X / 2 - t / 2), y, 0));
    }
  }
  const slats = 4;
  const bottom: THREE.BufferGeometry[] = [];
  for (let i = 0; i < slats; i++) {
    const z = -Z / 2 + post + ((Z - 2 * post) * (i + 0.5)) / slats;
    bottom.push(block([X - 0.004, t, (Z - 2 * post) / slats * 0.7]).translate(0, upturned ? Y / 2 - t / 2 : -Y / 2 + t / 2 + 0.01, z));
  }
  return upturned ? [part(s.color, ...wood, ...bottom)] : [part(s.color, ...wood), part(tone(s.color, 0.7), ...bottom)];
}

/** A phone: a rounded slab, a pale bevel, and a light screen on the -thin face (unless the box has its own). */
function phoneParts(s: ShapeInput, screen: boolean): Part[] {
  const thin = axisOf(s.size, true);
  // Built thin along z: w across, h up (the longest of the other two).
  const others = [0, 1, 2].filter((i) => i !== thin).map((i) => s.size[i]);
  const [w, h] = others[0] <= others[1] ? others : [others[1], others[0]];
  const T = s.size[thin];
  const r = Math.min(w, h) * 0.18;
  const shp = new THREE.Shape();
  shp.moveTo(-w / 2 + r, -h / 2);
  shp.lineTo(w / 2 - r, -h / 2);
  shp.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  shp.lineTo(w / 2, h / 2 - r);
  shp.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  shp.lineTo(-w / 2 + r, h / 2);
  shp.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  shp.lineTo(-w / 2, -h / 2 + r);
  shp.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const bev = Math.min(0.0015, T * 0.15);
  const body = new THREE.ExtrudeGeometry(shp, { depth: T * 0.7 - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 1, curveSegments: 3 })
    .translate(0, 0, -(T * 0.7 - 2 * bev) / 2);
  const band = new THREE.ExtrudeGeometry(shp, { depth: T * 0.25, bevelEnabled: false, curveSegments: 3 }).scale(1.03, 1.02, 1).translate(0, 0, -T * 0.125);
  const parts: Part[] = [part(s.color, body), part(extra(s, 1, "#c9c4b8"), band)];
  if (screen) parts.push(part(extra(s, 0, "#a9b9c6"), block([w * 0.84, h * 0.86, 0.001]).translate(0, 0, -T * 0.35 - 0.0012)));
  const fitTo = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    // Height along the axis that is longest of the other two.
    const upAxis = [0, 1, 2].filter((i) => i !== thin).reduce((a, i) => (s.size[i] >= s.size[a] ? i : a), thin === 0 ? 1 : 0);
    if (thin === 2) return upAxis === 1 ? g : g.rotateZ(Math.PI / 2);
    if (thin === 0) return upAxis === 1 ? g.rotateY(Math.PI / 2) : g.rotateY(Math.PI / 2).rotateX(Math.PI / 2);
    // thin along y: lying flat.
    return upAxis === 2 ? g.rotateX(-Math.PI / 2) : g.rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
  };
  return parts.map((p) => ({ ...p, geometry: fitTo(p.geometry) }));
}

/**
 * A drum: the shell (`color`) along x or y, a hoop at each end (colors[1], chrome), the batter head (colors[0]) at the
 * -x end or on top (a kick drum's front head is its own prop), lugs round the middle; a kick drum gets two spurs, and
 * a standing drum in a box much taller than it is wide stands on three legs.
 */
function drumParts(s: ShapeInput, axis: 0 | 1): Part[] {
  const [X, Y, Z] = s.size;
  const R = axis === 0 ? Math.min(Y, Z) / 2 : Math.min(X, Z) / 2;
  const L = axis === 0 ? X : Y;
  const legs = axis === 1 && L > R * 2.4;
  const depth = legs ? Math.min(L * 0.62, R * 2.2) : L;
  const top = L / 2;
  const n = seg(s, 20, 10);
  const shellLo = top - depth;
  const shell = lathe([[R * 0.97, shellLo + 0.01], [R * 0.97, top - 0.01]], n);
  const hoops = [shellLo + 0.012, top - 0.012].map((y) => torus(R * 0.985, Math.max(0.006, R * 0.035), n, 5).rotateX(Math.PI / 2).translate(0, y, 0));
  const heads = [ring(0, R * 0.96, n).translate(0, top - 0.008, 0)];
  if (axis === 1) heads.push(ring(0, R * 0.96, n).rotateX(Math.PI).translate(0, shellLo + 0.008, 0));
  else heads.push(ring(0, R * 0.96, n).rotateX(Math.PI).translate(0, shellLo + 0.008, 0));
  const lugs: THREE.BufferGeometry[] = [];
  const k = 8;
  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2;
    lugs.push(block([0.02, Math.min(0.06, depth * 0.3), 0.02]).translate(Math.cos(a) * R, shellLo + depth / 2, Math.sin(a) * R));
  }
  const chrome = extra(s, 1, "#c9ccd1");
  const extras: THREE.BufferGeometry[] = [];
  if (legs) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      extras.push(rod(v3(Math.cos(a) * (R + 0.015), shellLo + depth * 0.6, Math.sin(a) * (R + 0.015)), v3(Math.cos(a) * (R + 0.04), -L / 2, Math.sin(a) * (R + 0.04)), 0.008, 0.008, 6));
    }
  }
  const parts: Part[] = [part(s.color, shell), part(chrome, ...hoops, ...lugs, ...extras), part(extra(s, 0, "#efe9dc"), ...heads)];
  if (axis === 0) {
    // Built along y with its top towards +x... turn y to x (top at +x), so the batter head is at -x.
    for (const p of parts) p.geometry.rotateZ(-Math.PI / 2);
    // Its front head is its own prop: drop the head at +x.
    const spurs = [-1, 1].map((sg) => rod(v3(L * 0.3, -R * 0.4, sg * R * 0.9), v3(L * 0.42, -Y / 2, sg * (R + 0.06)), 0.008, 0.008, 6));
    parts.push(part(chrome, ...spurs));
  }
  return parts;
}

/** One or two cymbals in a thin box: a bronze dish (`color`) with its bell. */
function cymbalParts(s: ShapeInput, pair: boolean): Part[] {
  const [X, Y, Z] = s.size;
  const R = Math.min(X, Z) / 2;
  const n = seg(s, 24, 12);
  const one = (y: number, flip: boolean): THREE.BufferGeometry => {
    const h = pair ? Y * 0.35 : Y * 0.8;
    const g = lathe([[0, h * 0.4], [R * 0.2, h * 0.4], [R * 0.26, 0], [R, -h * 0.6], [R * 0.99, -h * 0.6 - 0.002], [R * 0.25, -0.003], [0, -0.003]].reverse() as [number, number][], n);
    if (flip) g.rotateX(Math.PI);
    return g.translate(0, y, 0);
  };
  const gs = pair ? [one(Y / 2 - Y * 0.22, false), one(-Y / 2 + Y * 0.22, true)] : [one(Y * 0.1, false)];
  return [part(s.color, ...gs)];
}

/** A banister's length over one step: see "stair-rail". */
function banister(s: ShapeInput, slope: number): Part[] {
  const [X, Y, Z] = s.size;
  const drop = Z * slope;
  const rr = Math.min(0.03, X / 2 + 0.006);
  const railAt = (z: number): number => Y / 2 - rr - drop * (z + Z / 2) / Z;
  const rail = rod(v3(0, railAt(-Z / 2), -Z / 2 - 0.002), v3(0, railAt(Z / 2), Z / 2 + 0.002), rr, rr, seg(s, 8, 5), true);
  const spindles = (Z > 0.2 ? [-0.25, 0.25] : [0]).map((f) => {
    const z = f * Z;
    return rod(v3(0, -Y / 2, z), v3(0, railAt(z), z), 0.013, 0.013, seg(s, 6, 4), true);
  });
  return [part(s.color, rail), part(extra(s, 0, "#ece4d4"), ...spindles)];
}

const INK_DARK = "#2a2420";
