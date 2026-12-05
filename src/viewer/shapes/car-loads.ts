import * as THREE from "three";
import {
  ball, block, extra, loft, part, ribbon, rod, roundBox, roundRect, seg, torus, tube, v3,
  type Part, type Shape, type ShapeInput, type V3,
} from "./model";

// Things packed into the cars and the truck on moving-out day (chapter 6, m13), and a few of the same things
// elsewhere: a knitting bag, a climbing helmet and a bike helmet that cannot be taken for each other, a toolbox lid
// with its carry handle, a ring binder lying shut.

/** A colour a little darker (k < 1) or lighter. */
function tone(hex: string, k: number): string {
  return `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
}

/** The same surface seen from the other side (an inside lining): winding and normals reversed, in place. */
function inward(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const idx = g.index!;
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i + 1);
    idx.setX(i + 1, idx.getX(i + 2));
    idx.setX(i + 2, a);
  }
  const n = g.getAttribute("normal");
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}

/** Parts built with their thin side along x, turned to a box whose thin side is z. Sizes to build at: [thin, up, wide]. */
function thinX(s: ShapeInput): { dims: [number, number, number]; fit: (p: Part[]) => Part[] } {
  const [x, y, z] = s.size;
  if (x <= z) return { dims: [x, y, z], fit: (p) => p };
  return { dims: [z, y, x], fit: (p) => p.map((q) => ({ ...q, geometry: q.geometry.rotateY(Math.PI / 2) })) };
}

/** A point on an ellipsoid shell of radii r, `lat` degrees above its equator, `lon` round from +x towards +z. */
const onShell = (r: [number, number, number], lat: number, lon: number): V3 => {
  const [la, lo] = [(lat * Math.PI) / 180, (lon * Math.PI) / 180];
  return v3(r[0] * Math.cos(la) * Math.cos(lo), r[1] * Math.sin(la), r[2] * Math.cos(la) * Math.sin(lo));
};

/** The outward normal of that shell at that point. */
const shellNormal = (r: [number, number, number], p: V3): V3 => v3(p.x / (r[0] * r[0]), p.y / (r[1] * r[1]), p.z / (r[2] * r[2])).normalize();

/** A slot (a vent) on a shell: a dark pill `len` long along `along`, sunk a little into the surface at `p`. */
function slot(p: V3, n: V3, along: V3, len: number, w: number): THREE.BufferGeometry {
  const g = roundBox([len, 0.006, w], Math.min(w, 0.006) * 0.45, 1);
  const x = along.clone().addScaledVector(n, -along.dot(n)).normalize();
  const z = x.clone().cross(n).normalize();
  g.applyMatrix4(new THREE.Matrix4().makeBasis(x, n, z).setPosition(p.clone().addScaledVector(n, -0.0015)));
  return g;
}

/**
 * Wool: a ball of yarn, `r` across, with three strands wound round it in a deeper shade so it reads as wound and
 * not as a ball.
 */
function woolBall(c: V3, r: number, sides: number, rand: () => number): { ball: THREE.BufferGeometry; wraps: THREE.BufferGeometry[] } {
  const b = ball(r, sides).translate(c.x, c.y, c.z);
  const wraps = [0, 1, 2].map((i) => {
    const t = torus(r * 1.005, r * 0.07, sides, 3);
    t.rotateX(Math.PI / 2 + (rand() - 0.5) * 1.2).rotateZ(i * 1.05 + rand() * 0.4).rotateY(rand() * Math.PI);
    return t.translate(c.x, c.y, c.z);
  });
  return { ball: b, wraps };
}

export const CAR_LOADS: Record<string, Shape> = {
  "knitting-bag-stowed": knittingBagStowed,
  "climbing-helmet-stowed": s => climbingHelmet(s,false,true),
  "bike-helmet-stowed": s => bikeHelmet(s,true),
  "packed-board": s => [part(s.color,block(s.size))],
  /**
   * A knitting bag: a soft open-topped canvas tote slumped on its bottom (broad sides across the box's thinner side,
   * flat enough low down for a sticker), its mouth sagging, one handle up and the other flopped over the back (+x).
   * Out of the top: three balls of wool and a pair of needles with a strip of knitting on one of them, a strand
   * running from it down to its ball. The bag is the lower 62% of the box. colors: [0] inside, [1] handles,
   * [2] the knitting and its ball (#F0A3C0), [3] [4] the other balls, [5] needles.
   */
  "knitting-bag": (s) => {
    const { dims, fit } = thinX(s);
    const [D, H, W] = dims;
    const Hb = H * 0.62;
    const y0 = -H / 2;
    const n = seg(s, 20, 12);
    const levels = seg(s, 7, 4);
    const sag = Hb * 0.1;
    const ringAt = (t: number): V3[] => {
      // Flat-sided (a pillow, not a tube) from a fifth of the way up to near the mouth; a fold at the bottom, the mouth
      // drawn in a little and leaning back (+x) as the bag slumps.
      const hd = (D / 2) * 0.9 * (t < 0.15 ? 0.82 + 1.2 * t : 1) * (1 - 0.12 * Math.max(0, t - 0.75) / 0.25);
      const hw = (W / 2) * 0.96 * (1 - 0.06 * t);
      return roundRect(hd, hw, 0, n, 3.2).map((p) => {
        const across = p.z / hw;
        // The mouth sags in the middle of each broad side, more at the back.
        const dip = t > 0.6 ? sag * ((t - 0.6) / 0.4) ** 2 * (1 - across * across) * (p.x > 0 ? 1.2 : 0.7) : 0;
        const lean = t > 0.5 ? D * 0.25 * (t - 0.5) ** 2 : 0;
        return v3(p.x + lean, y0 + 0.004 + (Hb - 0.004) * t - dip, p.z * (1 + (s.rand() - 0.5) * 0.02 * t));
      });
    };
    const rings: V3[][] = [];
    for (let j = 0; j <= levels; j++) rings.push(ringAt(j / levels));
    const body = loft(rings, { start: true });
    const top = rings[rings.length - 1];
    const deep = top.map((p) => v3(p.x * 0.8, p.y - Hb * 0.45, p.z * 0.88));
    const inside = inward(loft([top.map((p) => v3(p.x * 0.97, p.y, p.z * 0.98)), deep], { end: true }));
    const hem = loft([0.03, 0].map((dy) => top.map((p) => v3(p.x * 1.03, p.y - dy, p.z * 1.015))));
    // Handles: webbing loops from the mouth of each broad side, the front one standing up, the back one flopped over.
    const mouth = y0 + Hb - sag * 0.3;
    const hz = W * 0.22;
    const up = ribbon([v3(-D * 0.42, mouth - 0.02, -hz), v3(-D * 0.45, mouth + H * 0.2, -hz * 0.6), v3(-D * 0.42, mouth + H * 0.27, 0), v3(-D * 0.45, mouth + H * 0.2, hz * 0.6), v3(-D * 0.42, mouth - 0.02, hz)],
      0.022, 0.004, seg(s, 14, 8), v3(1, 0, 0));
    const flop = ribbon([v3(D * 0.4, mouth - 0.02, -hz), v3(D * 0.47, mouth + 0.01, -hz * 0.7), v3(D * 0.5, mouth - H * 0.08, 0), v3(D * 0.47, mouth + 0.01, hz * 0.7), v3(D * 0.4, mouth - 0.02, hz)],
      0.022, 0.004, seg(s, 14, 8), v3(0, 1, 0));
    // The wool: three balls in the mouth, tops showing.
    const r = Math.min(D * 0.42, W * 0.2, 0.05);
    const sides = seg(s, 12, 8);
    const pinkC = v3(-D * 0.08, mouth + r * 0.15, W * 0.2);
    const pink = woolBall(pinkC, r, sides, s.rand);
    const cream = woolBall(v3(D * 0.1, mouth - r * 0.05, -W * 0.08), r * 0.95, sides, s.rand);
    const blue = woolBall(v3(-D * 0.05, mouth - r * 0.3, -W * 0.3), r * 0.9, sides, s.rand);
    // The needles: a pair crossing, up out of the bag towards -z, knobs on their ends; the knitting on the first.
    const a0 = v3(0, mouth - 0.08, W * 0.05);
    const a1 = v3(-D * 0.1, H / 2 - 0.012, -W * 0.36);
    const b0 = v3(D * 0.05, mouth - 0.08, -W * 0.02);
    const b1 = v3(D * 0.12, H / 2 - 0.03, -W * 0.06);
    const nr = 0.0035;
    const needles = [rod(a0, a1, nr, nr, 6), rod(b0, b1, nr, nr, 6)];
    const knobs = [a1, b1].map((p) => ball(0.008, 8).translate(p.x, p.y, p.z));
    // The knitting: rows of stitches hanging from the upper part of needle a, each row a soft rib parallel to it.
    const dir = a1.clone().sub(a0);
    const s0 = a0.clone().addScaledVector(dir, 0.5);
    const s1 = a0.clone().addScaledVector(dir, 0.84);
    const rows = 7;
    const rr = 0.0055;
    const ribs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < rows; i++) {
      const dy = -rr * 1.1 - i * rr * 1.75;
      // Each row hangs a little forward (-x) of the one above, the strip curling as knitting does.
      const dx = -0.004 * i;
      ribs.push(rod(s0.clone().add(v3(dx, dy, 0)), s1.clone().add(v3(dx, dy, 0)), rr, rr, 6));
    }
    const last = s0.clone().add(v3(-0.004 * rows, -rr * 1.75 * rows, 0));
    const strand = tube([last, last.clone().add(v3(0.01, -0.03, 0.03)), pinkC.clone().add(v3(0, r * 0.9, -r * 0.3))], 0.0025, 4, 8);
    const pinkC2 = extra(s, 2, "#F0A3C0");
    const c3 = extra(s, 3, "#efe6d0");
    const c4 = extra(s, 4, "#7f8fae");
    return fit([
      part(s.color, body, hem),
      part(extra(s, 0, tone(s.color, 0.55)), inside),
      part(extra(s, 1, tone(s.color, 0.72)), up, flop),
      part(pinkC2, pink.ball, ...ribs, strand),
      part(tone(pinkC2, 0.82), ...pink.wraps),
      part(c3, cream.ball),
      part(tone(c3, 0.84), ...cream.wraps),
      part(c4, blue.ball),
      part(tone(c4, 0.8), ...blue.wraps),
      part(extra(s, 5, "#c9ccd1"), ...needles, ...knobs),
    ]);
  },

  /**
   * A climbing helmet, left on a seat: a round hard shell (`color`, best dark) coming a little below its equator, a
   * thick pale rim round its edge, six vents showing the pale foam liner through them, four pale headlamp clips (two
   * at the front, two at the back), the liner showing inside, the chin strap and buckle slumped beside it. Pitched
   * back 18 degrees, as if dropped resting on its back edge; its front towards -z. It fills the box across x, and its
   * sides are flat enough at the equator for a sticker (for the natural box, 0.22 x 0.21 x 0.30: 2.6 cm below the
   * box's middle and 2.4 cm behind it, on the box's -x face). colors: [0] rim and clips, [1] liner and vents,
   * [2] strap.
   */
  "climbing-helmet": (s) => climbingHelmet(s, false),
  /**
   * The same helmet carried in one hand by the front of its rim: hanging on its side, the crown out towards +z, the
   * opening towards -z (against the carrier's leg), the front rim along the top of the box where the fingers close on
   * it, the chin strap hanging below. Natural box 0.22 x 0.31 x 0.15. colors as "climbing-helmet".
   */
  "climbing-helmet-held": (s) => climbingHelmet(s, true),

  /**
   * A bike helmet lying the right way up: a long teardrop shell (`color`), its tail drawn out and down at -x, six long
   * vents front to back over the top, a short peak at the front (+x), the straps and buckle lying under the sides. It
   * fills the box across z, its sides upright enough there for a sticker. colors: [0] vents and straps, [1] peak.
   */
  "bike-helmet": (s) => bikeHelmet(s),

  /**
   * A toolbox's lid with its carry handle: the lid a board 2 cm thick along the bottom of the box, the handle (two
   * posts and a grip, colors[0]) along its longer side up to the top of the box.
   */
  "toolbox-lid": (s) => {
    const [X, Y, Z] = s.size;
    const t = Math.min(0.02, Y * 0.35);
    const lid = roundBox([X, t, Z], Math.min(t * 0.45, 0.008), 1).translate(0, -Y / 2 + t / 2, 0);
    const along = X >= Z;
    const L = (along ? X : Z) * 0.45;
    const top = Y / 2 - 0.012;
    const posts = [-1, 1].map((k) => roundBox([0.03, Y - t - 0.01, 0.025], 0.008, 1).translate(k * L / 2, -Y / 2 + t + (Y - t - 0.01) / 2, 0));
    const grip = roundBox([L + 0.03, 0.024, 0.03], 0.011, 2).translate(0, top, 0);
    const handle = [...posts, grip].map((g) => (along ? g : g.rotateY(Math.PI / 2)));
    return [part(s.color, lid), part(extra(s, 0, "#2a2a2a"), ...handle)];
  },

  /**
   * A ring binder lying shut (thin along y): two stiff covers, the edge of the pages between them on three sides
   * (colors[0]), the round spine along one of its longer sides with a label in a holder (colors[1]) and a finger hole.
   */
  "ring-binder": (s) => {
    const [X, Y, Z] = s.size;
    const along = X >= Z;
    const [L, B] = along ? [X, Z] : [Z, X];
    const t = Math.min(0.004, Y * 0.12);
    const r = Y / 2;
    const covers = [-1, 1].map((k) => roundBox([L, t, B - r], 0.002, 1).translate(0, k * (Y / 2 - t / 2), r / 2));
    const spine = rod(v3(-L / 2, 0, 0), v3(L / 2, 0, 0), r, r, seg(s, 12, 6)).translate(0, 0, -B / 2 + r);
    const pages = block([L - 0.012, Y - 2 * t - 0.004, B - r - 0.008]).translate(0, 0, r / 2 - 0.004);
    const label = roundBox([L * 0.35, r * 0.9, 0.006], 0.002, 1).translate(-L * 0.12, 0, -B / 2 + 0.002);
    const hole = torus(r * 0.32, r * 0.1, 10, 4).rotateY(0).translate(L * 0.3, 0, -B / 2 + 0.001);
    const parts = [part(s.color, ...covers, spine), part(extra(s, 0, "#f7f3ea"), pages), part(extra(s, 1, "#ffffff"), label), part("#3a3530", hole)];
    return along ? parts : parts.map((p) => ({ ...p, geometry: p.geometry.rotateY(Math.PI / 2) }));
  },
};

const PITCH = 18;

function climbingHelmet(s: ShapeInput, held: boolean, stowed = false): Part[] {
  const [X, Y, Z] = s.size;
  if (held) {
    // Built as for the seat, at the width the box gives across x, then hung by its front rim.
    const out = climbingHelmetParts(s, X, true);
    const turn = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    const bb = new THREE.Box3();
    for (const p of out) {
      p.geometry.applyMatrix4(turn);
      p.geometry.computeBoundingBox();
      bb.union(p.geometry.boundingBox!);
    }
    // Front rim at the top of the box; centred across x and z (a hair inside the box's depth).
    const shift = v3(-(bb.min.x + bb.max.x) / 2, Y / 2 - bb.max.y, -(bb.min.z + bb.max.z) / 2);
    const k = Math.min(1, Z / Math.max(1e-6, bb.max.z - bb.min.z));
    for (const p of out) p.geometry.translate(shift.x, shift.y, shift.z).scale(1, 1, k);
    return out;
  }
  const parts = stowed ? climbingHelmetStowed(s,X) : climbingHelmetParts(s, X, false);
  // Pitch it back (top towards +z), then rest it on the box's floor, centred along z.
  const tilt = new THREE.Matrix4().makeRotationX((PITCH * Math.PI) / 180);
  const bb = new THREE.Box3();
  for (const p of parts) {
    p.geometry.applyMatrix4(tilt);
    p.geometry.computeBoundingBox();
    bb.union(p.geometry.boundingBox!);
  }
  const shift = v3(0, -Y / 2 - bb.min.y, -(bb.min.z + bb.max.z) / 2);
  for (const p of parts) p.geometry.translate(shift.x, shift.y, shift.z);
  return parts;
}

/** The helmet's pieces, upright, crown up, front towards -z, centred on its rim's middle; `hang`: the strap hangs back (+z). */
function climbingHelmetParts(s: ShapeInput, X: number, hang: boolean): Part[] {
  const n = seg(s, 20, 12);
  // Shell radii: as wide as the box, a little longer than wide, a domed height; down to 12 degrees below the equator.
  const a = X / 2 - 0.004;
  const R: [number, number, number] = [a, a * 1.05, a * 1.2];
  const low = 12;
  const cap = (k: number) => {
    const g = new THREE.SphereGeometry(1, n, Math.max(6, Math.round(n * 0.4)), 0, Math.PI * 2, 0, ((90 + low) * Math.PI) / 180);
    g.scale(R[0] * k, R[1] * k, R[2] * k);
    return g;
  };
  const shell = cap(1);
  const liner = inward(cap(0.9));
  const edge = onShell(R, -low, 0).y;
  // A thick rim, pale against the dark shell, so the edge reads as a helmet's and not a bowl's lip.
  const rim = torus(1, 0.085, n, 6).rotateX(Math.PI / 2);
  rim.scale(R[0] * Math.cos((low * Math.PI) / 180), 0.15, R[2] * Math.cos((low * Math.PI) / 180)).translate(0, edge, 0);
  // Six vents showing the pale liner: two each side of the crown, front and back, and one each at the top front and
  // back. None on the sides at the equator (lon 0 and 180), where a sticker goes.
  const vents = [[38, -55], [38, -125], [38, 55], [38, 125], [64, -90], [64, 90]].map(([lat, lon]) => {
    const p = onShell(R, lat, lon);
    return slot(p, shellNormal(R, p), v3(0, 0, 1), 0.042, 0.017);
  });
  // Headlamp clips: small pale hooks standing off the shell just above the rim, two at the front (-z), two at the back.
  const clips = [-130, -50, 50, 130].map((lon) => {
    const p = onShell(R, -2, lon);
    const nn = shellNormal(R, p);
    const g = roundBox([0.026, 0.016, 0.009], 0.003, 1);
    const x = v3(0, 1, 0).cross(nn).normalize();
    g.applyMatrix4(new THREE.Matrix4().makeBasis(x, v3(0, 1, 0), nn).setPosition(p.clone().addScaledVector(nn, 0.005)));
    return g;
  });
  // The chin strap: from inside each side down under the shell to a buckle, slumped; or, carried, hanging out behind.
  const R2 = R[2];
  const strapSide = (k: 1 | -1) => ribbon(hang
    ? [v3(k * a * 0.85, edge + 0.01, 0.0), v3(k * a * 0.75, edge - 0.004, R2 * 0.7), v3(k * a * 0.4, edge - 0.01, R2 * 1.2), v3(k * 0.02, edge - 0.012, R2 * 1.4)]
    : [v3(k * a * 0.85, edge + 0.01, 0.01), v3(k * a * 0.8, edge - 0.03, 0.03), v3(k * a * 0.45, edge - 0.055, 0.06), v3(k * 0.02, edge - 0.06, 0.07)],
  0.017, 0.003, seg(s, 10, 6), hang ? v3(0, 1, 0) : v3(0, 0, 1));
  const buckle = roundBox([0.035, 0.012, 0.025], 0.004, 1).translate(0, hang ? edge - 0.012 : edge - 0.06, hang ? R2 * 1.4 : 0.07);
  return [
    part(s.color, shell),
    part(extra(s, 1, "#d6cfbf"), liner, ...vents),
    part(extra(s, 0, "#b5bac0"), rim, ...clips),
    part(extra(s, 2, "#5d646c"), strapSide(1), strapSide(-1), buckle),
  ];
}

function bikeHelmet(s: ShapeInput, stowed = false): Part[] {
  const [X, Y, Z] = s.size;
  const n = stowed ? 8 : seg(s, 22, 12);
  const rows = stowed ? 3 : Math.max(6, Math.round(n * 0.4));
  // A cap of an ellipsoid down to 15 degrees below its equator, then drawn out into a tail at -x and pinched there.
  const c = Z / 2 - 0.004;
  const R: [number, number, number] = [X * 0.42, Y * 0.62, c];
  const low = 15;
  const g = new THREE.SphereGeometry(1, n, rows, 0, Math.PI * 2, 0, ((90 + low) * Math.PI) / 180);
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * R[0];
    let y = pos.getY(i) * R[1];
    let z = pos.getZ(i) * R[2];
    if (x < 0) {
      const t = -x / R[0];
      x *= 1 + 0.35 * t * t; // the tail drawn out
      z *= 1 - 0.3 * t * t; // and pinched
      y -= R[1] * 0.18 * t * t; // and drooping
    }
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  // Six long vents, front to back over the top: dark strips laid on the shell, from 40 degrees behind the crown to 35
  // in front of it, at these fractions across.
  const vents = [-0.62, -0.36, -0.12, 0.12, 0.36, 0.62].map((across) => {
    const z = across * c;
    const rr = Math.sqrt(Math.max(0, 1 - across * across));
    const pts = [-40, -15, 10, 35].map((deg) => {
      const t = (deg * Math.PI) / 180;
      const p = v3(Math.sin(t) * R[0] * rr, Math.cos(t) * R[1] * rr, z);
      const nn = shellNormal(R, p);
      if (p.x < 0) {
        const k = -p.x / R[0];
        p.set(p.x * (1 + 0.35 * k * k), p.y - R[1] * 0.18 * k * k, p.z * (1 - 0.3 * k * k));
      }
      return p.addScaledVector(nn, 0.0015);
    });
    return stowed ? flatStrip(pts,0.018*(1-Math.abs(across)*.4),v3(0,0,1)) : ribbon(pts, 0.018 * (1 - Math.abs(across) * 0.4), 0.004, seg(s, 10, 6), v3(0, 0, 1));
  });
  // A short peak over the front.
  const peak = new THREE.CylinderGeometry(R[0] * 1.12, R[0] * 1.12, 0.004, stowed ? 4 : 14, 1, false, -Math.PI / 2.6, (Math.PI * 2) / 2.6);
  peak.rotateY(Math.PI / 2).scale(1, 1, c / R[0]).rotateZ(-0.25).translate(0, R[1] * 0.12, 0);
  // Straps: from inside each side, down to the floor and under it to a buckle.
  const edge = -R[1] * Math.sin((low * Math.PI) / 180);
  const strap = (k: 1 | -1) => ribbon([v3(R[0] * 0.2, edge + 0.01, k * c * 0.9), v3(R[0] * 0.1, edge - 0.02, k * c * 0.85), v3(R[0] * 0.3, edge - 0.025, k * c * 0.3), v3(R[0] * 0.35, edge - 0.025, 0)],
    0.016, 0.003, stowed ? 2 : seg(s, 10, 6), v3(0, 1, 0));
  const buckle = (stowed ? block([0.03,0.01,0.035]) : roundBox([0.03, 0.01, 0.035], 0.004, 1)).translate(R[0] * 0.38, edge - 0.024, 0);
  const straps = [strap(1), strap(-1)];
  const all = [g, ...vents, peak, ...straps, buckle];
  const bb = new THREE.Box3();
  for (const q of all) {
    q.computeBoundingBox();
    bb.union(q.boundingBox!);
  }
  const shift = v3(-(bb.min.x + bb.max.x) / 2, -Y / 2 - bb.min.y, 0);
  for (const q of all) q.translate(shift.x, shift.y, shift.z);
  return [part(s.color, g), part(extra(s, 0, "#2a2a2a"), ...vents, ...straps, buckle), part(extra(s, 1, tone(s.color, 0.8)), peak)];
}

/** Flat fabric or painted vents, with two faces and no invisible thickness. */
function flatStrip(points: V3[],width:number,side:V3):THREE.BufferGeometry {
  const p:number[]=[],idx:number[]=[];
  for(const q of points)for(const k of [-1,1])p.push(...q.clone().addScaledVector(side,k*width/2).toArray());
  for(let i=0;i+1<points.length;i++){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3,a+1,a+2,a,a+3,a+2,a+1);}
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);const faces=g.toNonIndexed();g.dispose();faces.computeVertexNormals();return faces;
}
/** The packed tote keeps its mouth, handles, three yarn balls and needles; hidden lining/stitches cost nothing. */
function knittingBagStowed(s:ShapeInput):Part[]{
  const {dims:[D,H,W],fit}=thinX(s),bottom=-H/2,mouth=bottom+H*.59;
  const rings=[0,.5,1].map(t=>roundRect(D*.45*(t===0?.85:1),W*.46,0,8,3.2).map(p=>v3(p.x,bottom+H*.59*t-(t===1?.018*(1-Math.abs(p.z)/(W*.46)):0),p.z)));
  const body=loft(rings,{start:true});
  const opening=block([D*.75,.004,W*.8]).translate(0,mouth-.02,0);
  const handles=[-1,1].map(k=>flatStrip([v3(k*D*.43,mouth,-W*.22),v3(k*D*.43,mouth+H*(k<0?.25:.07),0),v3(k*D*.43,mouth,W*.22)],.022,v3(1,0,0)));
  const yarn=[-.25,0,.25].map((z,i)=>part(extra(s,i+2,["#F0A3C0","#efe6d0","#7f8fae"][i]),ball(Math.min(D*.35,.047),6).translate(0,mouth,W*z)));
  const needles=[-.06,.1].map(x=>rod(v3(D*x,mouth-.04,-W*.06),v3(D*x,H/2-.01,-W*.34),.003,.003,3));
  const knitting=flatStrip([v3(-D*.1,H*.22,-W*.27),v3(-D*.2,H*.05,-W*.18)],W*.26,v3(0,0,1));
  return fit([part(s.color,body),part(tone(s.color,.55),opening),part(tone(s.color,.72),...handles),...yarn,part("#c9ccd1",...needles),part("#F0A3C0",knitting)]);
}
function climbingHelmetStowed(s:ShapeInput,X:number):Part[]{
  const a=X/2-.004,R:[number,number,number]=[a,a*1.05,a*1.2],edge=-R[1]*Math.sin(12*Math.PI/180);
  const n=seg(s,16,8);
  const shell=new THREE.SphereGeometry(1,n,5,0,Math.PI*2,0,102*Math.PI/180).scale(...R);
  const rim=loft([edge-.008,edge+.008].map(y=>Array.from({length:n},(_,i)=>v3(Math.cos(i*Math.PI*2/n)*a*.978,y,Math.sin(i*Math.PI*2/n)*R[2]*.978))));
  const vents=[[-55,38],[-125,38],[55,38],[125,38],[-90,64],[90,64]].map(([lon,lat])=>{
    const p=onShell(R,lat,lon),n=shellNormal(R,p),g=new THREE.PlaneGeometry(.035,.014);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(v3(0,1,0).cross(n).normalize(),n.clone().cross(v3(0,1,0).cross(n).normalize()),n).setPosition(p.clone().addScaledVector(n,.002)));return g;
  });
  const straps=[-1,1].map(k=>flatStrip([v3(k*a*.85,edge,0),v3(k*a*.4,edge-.055,.06),v3(0,edge-.06,.07)],.017,v3(1,0,0)));
  return [part(s.color,shell),part(extra(s,0,"#b5bac0"),rim),part(extra(s,1,"#343a3b"),...vents),part(extra(s,2,"#5d646c"),...straps)];
}
