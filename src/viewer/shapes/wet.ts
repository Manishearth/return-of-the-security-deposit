import * as THREE from "three";
import { barePart, extra, lathe, loft, part, rod, roundBox, seg, torus, tube, v3, type Part, type Shape, type ShapeInput } from "./model";

// Water: drips, streaks, puddles, wet footprints; and things made for the m8 landing (the dropped tin of stain, its
// lid and brush, the run of stain across the boards; what is in the box of returned belongings).

/** A colour a little darker (k < 1) or lighter. */
const tone = (hex: string, k: number): string => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;

/** A smooth wobble round a loop (-1..1), seeded. */
function wobble(rand: () => number, waves = 3): (a: number) => number {
  const w = Array.from({ length: waves }, (_, i) => ({ k: i + 2, p: rand() * Math.PI * 2, a: 0.4 + rand() / (i + 1) }));
  const tot = w.reduce((s, x) => s + x.a, 0);
  return (a) => w.reduce((s, x) => s + x.a * Math.sin(x.k * a + x.p), 0) / tot;
}

/** An irregular closed outline in the xz plane about (cx, cz), radii rx and rz, wobbling by `soft` (a fraction). */
function blob(rx: number, rz: number, rand: () => number, n: number, soft = 0.2, cx = 0, cz = 0, spin = 0): [number, number][] {
  const w = wobble(rand);
  const [c, s] = [Math.cos(spin), Math.sin(spin)];
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k = 1 - soft + soft * w(a);
    const [x, z] = [Math.cos(a) * rx * k, Math.sin(a) * rz * k];
    return [cx + x * c - z * s, cz + x * s + z * c] as [number, number];
  });
}

/** A flat outline of [x, z] points lying at height y, facing up: its top only (it lies on something). Any outline. */
function film(pts: [number, number][], y: number): THREE.BufferGeometry {
  const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(sh, 1);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  // Face up whichever way round the outline ran.
  const n = g.getAttribute("normal");
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  const idx = g.getIndex();
  const p = g.getAttribute("position");
  if (idx && idx.count >= 3) {
    const a = v3(p.getX(idx.getX(0)), p.getY(idx.getX(0)), p.getZ(idx.getX(0)));
    const b = v3(p.getX(idx.getX(1)), p.getY(idx.getX(1)), p.getZ(idx.getX(1))).sub(a);
    const c = v3(p.getX(idx.getX(2)), p.getY(idx.getX(2)), p.getZ(idx.getX(2))).sub(a);
    if (b.cross(c).y < 0) {
      for (let i = 0; i < idx.count; i += 3) {
        const t = idx.getX(i + 1);
        idx.setX(i + 1, idx.getX(i + 2));
        idx.setX(i + 2, t);
      }
    }
  }
  return g;
}

/** A drop of water `len` long and `r` round, pointed at the top (as one hangs, or falls), centred on (x, y, z). */
function drop(s: ShapeInput, x: number, y: number, z: number, r: number, len: number): THREE.BufferGeometry {
  // Too small for roundness to show: a few sides, one ring at its fullest.
  // Lit as if from above all over, so that the underside seen from standing height is as pale as the top: water
  // catching the light, not a dark speck.
  const h = len / 2;
  const g = lathe([[0, -h], [r, -h + r * 1.1], [0, h]], seg(s, 4, 3));
  const p = g.getAttribute("position");
  const n = g.getAttribute("normal");
  for (let i = 0; i < p.count; i++) {
    const d = v3(p.getX(i), 0, p.getZ(i)).normalize().multiplyScalar(0.5);
    d.y = 0.85;
    d.normalize();
    n.setXYZ(i, d.x, d.y, d.z);
  }
  return g.translate(x, y, z);
}

export const WET: Record<string, Shape> = {
  /**
   * Water falling from one point (a hem, a cuff, an elbow, the ends of hair): a drop still hanging at the top of the
   * box, and one or two more falling below it at different heights, each smaller than a centimetre across and
   * pointed at the top. Pale blue-grey, never inked. Two drops in a box under 0.6 m tall, three over.
   */
  drips: (s) => {
    const [X, Y, Z] = s.size;
    const r = s.rand;
    const gs: THREE.BufferGeometry[] = [];
    // The one still hanging, at the top.
    const len0 = 0.014 + r() * 0.006;
    gs.push(drop(s, 0, Y / 2 - len0 / 2, 0, 0.0032 + r() * 0.0008, len0));
    // Falling: spread down the box, drifting a little.
    const n = Y > 0.6 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.3 + r() * 0.5) / (n + 0.2);
      const len = 0.01 + r() * 0.008;
      const y = Y / 2 - len0 - t * (Y - len0 - len);
      gs.push(drop(s, (r() - 0.5) * X * 0.5, y, (r() - 0.5) * Z * 0.5, 0.0024 + r() * 0.0014, len));
    }
    return [barePart(s.color, ...gs)];
  },

  /**
   * A puddle (thin along y): an irregular dark film of water filling the box, a paler sheen across it (colors[0]),
   * and a few small splashes round its edge. Never inked.
   */
  puddle: (s) => {
    const [X, Y, Z] = s.size;
    const r = s.rand;
    const top = Y / 2 - 0.0001;
    const main = film(blob(X * 0.4, Z * 0.4, r, seg(s, 12, 8), 0.3), top - 0.0005);
    const sheen = film(blob(X * 0.16, Z * 0.05, r, 6, 0.25, X * 0.06, -Z * 0.08, 0.4), top);
    const splashes = [0, 1].map(() => {
      const a = r() * Math.PI * 2;
      const rr = 0.008 + r() * 0.012;
      return film(blob(rr, rr * 0.8, r, 5, 0.3, Math.cos(a) * (X / 2 - rr), Math.sin(a) * (Z / 2 - rr)), top - 0.0005);
    });
    return [barePart(s.color, main, ...splashes), barePart(extra(s, 0, tone(s.color, 1.6)), sheen)];
  },

  /**
   * Wet footprints (thin along y) walked along +x towards the box's +x end: a print for each 0.3 m, left and right in
   * turn, each a shoe sole's outline; the newest half in `color`, the older half drying paler (colors[0]). Never inked.
   */
  prints: (s) => {
    const [X, Y, Z] = s.size;
    const r = s.rand;
    const n = Math.max(2, Math.round(X / 0.3));
    const fl = Math.min(0.25, (X / n) * 0.85);
    const fw = Math.min(0.09, Z * 0.4);
    const y = Y / 2 - 0.0003;
    const fresh: THREE.BufferGeometry[] = [];
    const old: THREE.BufferGeometry[] = [];
    // A shoe's sole, heel (t = 0) to toe (t = 1): its half-width along it, pinched at the instep.
    const k = seg(s, 4, 3);
    const half = (t: number): number => (fw / 2) * (t < 0.3 ? 0.78 : t < 0.55 ? 0.62 + (0.3 - Math.abs(t - 0.42)) * 0.4 : 1);
    for (let i = 0; i < n; i++) {
      const x = -X / 2 + ((i + 0.5) * X) / n;
      const z = (i % 2 ? 1 : -1) * Z * 0.22 + (r() - 0.5) * 0.02;
      const turn = (i % 2 ? -1 : 1) * 0.12 + (r() - 0.5) * 0.06;
      const one = fl * (0.92 + r() * 0.08);
      const left: [number, number][] = [];
      const right: [number, number][] = [];
      for (let j = 0; j <= k; j++) {
        const t = 0.06 + (0.88 * j) / k;
        left.push([(t - 0.5) * one, -half(t)]);
        right.push([(t - 0.5) * one, half(t)]);
      }
      // Round the toe and the heel.
      const toe: [number, number][] = [[0.47 * one, -fw * 0.3], [0.5 * one, 0], [0.47 * one, fw * 0.3]];
      const heel: [number, number][] = [[-0.47 * one, fw * 0.25], [-0.5 * one, 0], [-0.47 * one, -fw * 0.25]];
      const outline = [...left, ...toe, ...right.reverse(), ...heel].map(([u, w]): [number, number] =>
        [x + u * Math.cos(turn) - w * Math.sin(turn), z + u * Math.sin(turn) + w * Math.cos(turn)]);
      (i >= n / 2 ? fresh : old).push(film(outline, y));
    }
    const out: Part[] = [];
    if (fresh.length) out.push(barePart(s.color, ...fresh));
    if (old.length) out.push(barePart(extra(s, 0, tone(s.color, 1.25)), ...old));
    return out;
  },

  /**
   * A paint tin lying on its side along x, its open mouth towards +x (the lid off), resting on the box's floor: the
   * metal body (`color`), a label band round its middle (colors[0]), the stain inside the mouth (colors[1]), a rolled
   * rim round the mouth, and its wire handle flopped out past the mouth onto the floor.
   */
  "paint-tin": (s) => {
    const [X, Y, Z] = s.size;
    const R = Math.min(Y, Z) / 2 - 0.004;
    const yc = -Y / 2 + R;
    const x0 = -X / 2;
    const x1 = X / 2 - R * 0.9;
    const L = x1 - x0;
    const xm = (x0 + x1) / 2;
    const n = seg(s, 14, 8);
    const body = rod(v3(x0, yc, 0), v3(x1, yc, 0), R, R, n, true);
    const base = new THREE.CircleGeometry(R, n).rotateY(-Math.PI / 2).translate(x0, yc, 0);
    const bead = rod(v3(x0 + 0.006, yc, 0), v3(x0 + 0.012, yc, 0), R * 1.015, R * 1.015, n, true);
    const rim = torus(R * 0.99, 0.0035, n, 3).rotateY(Math.PI / 2).translate(x1, yc, 0);
    const band = rod(v3(xm - L * 0.3, yc, 0), v3(xm + L * 0.25, yc, 0), R * 1.012, R * 1.012, n, true);
    const inside = new THREE.CircleGeometry(R * 0.97, n).rotateY(Math.PI / 2).translate(x1 - 0.01, yc, 0);
    const xe = x1 - 0.012;
    const handle = tube([
      v3(xe, yc, -R * 1.03), v3(xe + R * 0.45, yc * 0.55, -R * 0.85), v3(X / 2 - 0.004, -Y / 2 + 0.003, 0),
      v3(xe + R * 0.45, yc * 0.55, R * 0.85), v3(xe, yc, R * 1.03),
    ], 0.0018, 4, seg(s, 12, 6));
    const metal = s.color;
    return [
      part(metal, body, base, bead, rim, handle),
      part(extra(s, 0, "#d9c9a0"), band),
      part(extra(s, 1, "#4a2a14"), inside),
    ];
  },

  /** A tin's lid standing on its edge (thin along x), rolling: the metal disc (`color`), its inside smeared (colors[0]) on +x. */
  "tin-lid": (s) => {
    const [X, Y, Z] = s.size;
    const R = Math.min(Y, Z) / 2;
    const n = seg(s, 14, 8);
    const disc = rod(v3(-X / 2, 0, 0), v3(X / 2 - 0.001, 0, 0), R, R, n);
    const smear = new THREE.CircleGeometry(R * 0.8, n).rotateY(Math.PI / 2).translate(X / 2, 0, 0);
    return [part(s.color, disc), barePart(extra(s, 0, "#4a2a14"), smear)];
  },

  /**
   * Spilt liquid run out across a floor (thin along y), from a narrow mouth at -x to a pool at +x: one glossy tongue
   * (`color`), a paler sheen along it (colors[0]), and splashes thrown ahead and to the sides. Never inked.
   */
  spill: (s) => {
    const [X, Y, Z] = s.size;
    const r = s.rand;
    const y = Y / 2 - 0.0008;
    const w = wobble(r);
    const k = seg(s, 10, 6);
    // The run: narrow at the mouth, widening, its far end a lobed pool.
    const half = (t: number): number => (Z / 2) * (0.16 + 0.5 * Math.pow(t, 0.8)) * (1 + 0.18 * w(t * 7));
    const xa = -X / 2;
    const xb = X / 2 - Z * 0.36;
    const top: [number, number][] = [];
    const bot: [number, number][] = [];
    for (let i = 0; i <= k; i++) {
      const t = i / k;
      const x = xa + t * (xb - xa);
      const bend = Math.sin(t * 2.4) * Z * 0.08;
      top.push([x, bend - half(t)]);
      bot.push([x, bend + half(t) * (0.9 + 0.2 * r())]);
    }
    const bendEnd = Math.sin(2.4) * Z * 0.08;
    const pool = blob(Z * 0.36, Z * 0.4, r, seg(s, 12, 7), 0.28, xb, bendEnd);
    const run = film([...top, ...bot.reverse()], y - 0.0004);
    const poolG = film(pool, y - 0.0004);
    const sheen = film(blob((xb - xa) * 0.3, Z * 0.035, r, 6, 0.2, xa + (xb - xa) * 0.55, Math.sin(1.3) * Z * 0.08 - Z * 0.04), y);
    const poolSheen = film(blob(Z * 0.12, Z * 0.05, r, 6, 0.2, xb - Z * 0.05, bendEnd - Z * 0.12, 0.5), y);
    const splashes: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      // Thrown ahead of the pool and off to its sides, elongated away from it.
      const a = (r() - 0.5) * Math.PI * 1.4;
      const d = Z * (0.42 + r() * 0.12);
      const rr = 0.006 + r() * 0.01;
      const cx = Math.min(X / 2 - rr * 2, xb + Math.cos(a) * d);
      const cz = Math.max(-Z / 2 + rr, Math.min(Z / 2 - rr, bendEnd + Math.sin(a) * d));
      splashes.push(film(blob(rr * 1.8, rr, r, 5, 0.2, cx, cz, a), y - 0.0004));
    }
    return [barePart(s.color, run, poolG, ...splashes), barePart(extra(s, 0, tone(s.color, 1.9)), sheen, poolSheen)];
  },

  /**
   * A flat paintbrush lying along x, bristles at +x: the paddle handle (`color`), the steel ferrule (colors[0]), the
   * bristles soaked dark (colors[1]).
   */
  paintbrush: (s) => {
    const [X, Y, Z] = s.size;
    const hx = X * 0.55;
    const fx = X * 0.13;
    const bx = X - hx - fx;
    const handle = roundBox([hx, Y * 0.45, Z * 0.42], Math.min(Y * 0.2, 0.005), 1).translate(-X / 2 + hx / 2, -Y / 2 + Y * 0.225, 0);
    const ferrule = roundBox([fx, Y * 0.75, Z], 0.002, 1).translate(-X / 2 + hx + fx / 2, -Y / 2 + Y * 0.375, 0);
    const bristle = roundBox([bx, Y * 0.6, Z * 0.94], Math.min(Y * 0.25, 0.006), 1).translate(X / 2 - bx / 2, -Y / 2 + Y * 0.3, 0);
    return [part(s.color, handle), part(extra(s, 0, "#b8bcc0"), ferrule), part(extra(s, 1, "#3a2414"), bristle)];
  },

  /**
   * A toothbrush mug: a plain mug (`color`), no handle, taking the lower part of the box, a toothbrush (colors[0])
   * leaning out of it with its white head up at the top of the box.
   */
  "tooth-mug": (s) => {
    const [X, Y, Z] = s.size;
    const R = Math.min(X, Z) / 2 - 0.002;
    const H = Y * 0.58;
    const n = seg(s, 12, 8);
    const cup = lathe([[0, 0], [R * 0.92, 0], [R, 0.006], [R, H], [R * 0.9, H], [R * 0.9, 0.008], [0, 0.008]], n).translate(0, -Y / 2, 0);
    const a = v3(-R * 0.3, -Y / 2 + 0.02, 0);
    const b = v3(R * 0.65, Y / 2 - 0.012, R * 0.2);
    const stem = rod(a, b, 0.0035, 0.003, 5);
    const head = roundBox([0.012, 0.022, 0.01], 0.003, 1).translate(b.x - 0.004, b.y - 0.004, b.z);
    return [part(s.color, cup), part(extra(s, 0, "#3f7fbf"), stem), part(extra(s, 1, "#f2f2ee"), head)];
  },

  /** One trainer, toe towards +x: rounded white sole and toe cap (colors[0]), sculpted upper (`color`), laces, side stripes, and recessed dark ankle opening (colors[1]). */
  trainer: (s) => {
    const [X, Y, Z] = s.size;
    const sh = Y * 0.26;
    const y0 = -Y / 2;
    const yb = y0 + sh * 0.85;
    const U = Y - sh;
    const n = seg(s, 14, 8);
    // Shoe-shaped horizontal oval in (x, z), anticlockwise from +y (-sin for z) so loft normals face outward.
    const ringAt = (rx: number, rz: number, cx: number, y: number, pinch = 0.08): THREE.Vector3[] =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const taper = ca > 0 ? 1 - 0.14 * ca : 1 - 0.06 * -ca;
        const arch = 1 - pinch * Math.exp(-Math.pow((ca - 0.05) / 0.35, 2));
        return new THREE.Vector3(cx + ca * rx, y, -sa * rz * taper * arch);
      });
    // White vulcanised midsole (lofted shoe footprint) + classic curved white rubber toe cap.
    const sole = loft([ringAt(X * 0.5, Z * 0.5, 0, y0), ringAt(X * 0.495, Z * 0.495, 0, y0 + sh)], { start: true, end: true });
    const toeCap = loft([
      ringAt(X * 0.14, Z * 0.44, X * 0.35, yb, 0),
      ringAt(X * 0.125, Z * 0.39, X * 0.355, yb + U * 0.24, 0),
      ringAt(X * 0.08, Z * 0.25, X * 0.36, yb + U * 0.36, 0),
    ], { end: true });
    // Sculpted canvas upper: full footprint at sole, sloping down over vamp and rising around the heel collar.
    const upperFoot = ringAt(X * 0.46, Z * 0.46, -X * 0.015, yb);
    const upperMid = ringAt(X * 0.39, Z * 0.42, -X * 0.07, yb + U * 0.44);
    // Collar dips slightly at the sides and rises at the tongue (+x side of opening) and heel tab (-x).
    const collar = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const lift = ca > 0.2 ? U * 0.96 : ca < -0.5 ? U * 0.90 : U * 0.78;
      return new THREE.Vector3(-X * 0.18 + ca * X * 0.24, yb + lift, -sa * Z * 0.36);
    });
    // Fold collar inward so the shoe has a real rim framing the recessed dark ankle opening.
    const collarLip = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const lift = ca > 0.2 ? U * 0.90 : ca < -0.5 ? U * 0.85 : U * 0.74;
      return new THREE.Vector3(-X * 0.18 + ca * X * 0.18, yb + lift, -sa * Z * 0.27);
    });
    const upper = loft([upperFoot, upperMid, collar, collarLip], { end: false });
    // Recessed dark ankle opening sitting inside the folded collar rim.
    const opening = new THREE.CircleGeometry(1, seg(s, 10, 6))
      .rotateX(-Math.PI / 2)
      .scale(X * 0.19, 1, Z * 0.28)
      .translate(-X * 0.18, yb + U * 0.75, 0);
    // Four crisp white laces stepping down the sloped vamp (sitting proud of the upperMid→collar slope).
    const vampTilt = -Math.atan2(U * 0.52, X * 0.26);
    const laces = [0, 1, 2, 3].map((i) => {
      const t = i / 3;
      const lx = X * (0.09 + t * 0.19);
      const ly = yb + U * (0.93 - t * 0.38) + 0.005;
      const lw = Z * (0.44 - t * 0.08);
      return new THREE.BoxGeometry(X * 0.036, 0.009, lw).rotateZ(vampTilt).translate(lx, ly, 0);
    });
    const stripes = [-1, 1].map((k) =>
      new THREE.BoxGeometry(X * 0.34, U * 0.16, 0.006).rotateZ(0.24).translate(-X * 0.04, yb + U * 0.32, k * Z * 0.435),
    );
    const white = extra(s, 0, "#f4f1ea");
    return [
      part(white, sole, toeCap),
      part(s.color, upper),
      barePart(white, ...laces, ...stripes),
      part(extra(s, 1, "#26282e"), opening),
    ];
  },
};
