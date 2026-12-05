import * as THREE from "three";
import { barePart, block, extra, lathe, part, ring, rod, roundBox, seg, torus, tube, v3, type Shape } from "./model";

// Shapes for the house itself (house.ts: the fixtures every scene shares,
// the present-day house, the grounds).
//
// Fittings stand with their backs to a wall: in the box's frame the back is
// -z and the front, towards the room, +z (house.ts `against` turns them).
//
// These are in every moment (eight beds, three bathrooms), so they are cheap:
// plain blocks wherever an edge is small, rounding only where it carries the
// read (a mattress, a cistern), and few sides on anything round. The whole
// set costs about 5k triangles a moment at full quality (see census.ts).

/** A colour lighter or darker by `k`. */
const tone = (c: string, k: number): string => "#" + new THREE.Color(c).multiplyScalar(k).getHexString();

/** A box from its two corners: x0..x1, y0..y1, z0..z1. */
const span = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry =>
  block([Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)]).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

/**
 * Glass, as the card look can paint it: no pane at all (whatever is behind shows), just two pale glints slanting
 * across where the pane is, facing out. `w` by `h` centred at `at`, the pane's outward normal along `out`
 * (+z or +x). Never inked: they are light on glass, not things.
 */
function glints(w: number, h: number, at: THREE.Vector3, out: "z" | "x"): THREE.BufferGeometry[] {
  const make = (wide: number, along: number, up: number): THREE.BufferGeometry => {
    // A parallelogram slanting up to the right, `wide` across, from (along - ...) at the foot.
    const rise = Math.min(h * 0.55, w * 1.1);
    const g = new THREE.BufferGeometry();
    const x0 = along - w * 0.18;
    const y0 = up - rise / 2;
    const p = [x0, y0, 0, x0 + wide, y0, 0, x0 + wide + w * 0.36, y0 + rise, 0, x0 + w * 0.36, y0 + rise, 0];
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
  };
  const gs = [make(w * 0.16, -w * 0.12, h * 0.12), make(w * 0.06, w * 0.12, h * 0.12)];
  for (const g of gs) {
    if (out === "x") g.rotateY(Math.PI / 2);
    g.translate(at.x, at.y, at.z);
  }
  return gs;
}
const GLINT = "#f4fafb";

export const HOME: Record<string, Shape> = {
  /**
   * A bed, its head at the back: a wooden frame with a headboard and a low footboard, both down to the floor as legs
   * (`color`), a mattress (colors[0]) and a pillow, two side by side on a double (colors[1]).
   */
  bed: (s) => {
    const [X, Y, Z] = s.size;
    const b = -Y / 2;
    const railTop = 0.34;
    const frame = span(-X / 2 + 0.01, X / 2 - 0.01, b + 0.14, b + railTop, -Z / 2 + 0.05, Z / 2 - 0.04);
    const head = span(-X / 2, X / 2, b, Y / 2, -Z / 2, -Z / 2 + 0.05);
    const foot = span(-X / 2, X / 2, b, b + 0.5, Z / 2 - 0.04, Z / 2);
    const mH = 0.18;
    // The mattress's soft edge is what says bed: two steps round at full quality, one at low.
    const mattress = roundBox([X - 0.06, mH, Z - 0.12], 0.06, seg(s, 2, 1)).translate(0, b + railTop + mH / 2 - 0.02, 0.005);
    const top = b + railTop + mH - 0.02;
    const n = X > 1.1 ? 2 : 1;
    const pw = (X - 0.16) / n - (n > 1 ? 0.04 : 0);
    const pillows = Array.from({ length: n }, (_, i) =>
      (s.detail < 1 ? block([pw, 0.12, 0.34]) : roundBox([pw, 0.12, 0.34], 0.05, 1)).translate(n > 1 ? (i - 0.5) * (pw + 0.06) : 0, top + 0.05, -Z / 2 + 0.25));
    return [
      part(s.color, frame, head, foot),
      part(extra(s, 0, "#ece6d8"), mattress),
      part(extra(s, 1, "#f7f3ea"), ...pillows),
    ];
  },

  /** A wardrobe: a carcass on a plinth with a cornice, two doors on the front with panels and knobs. */
  wardrobe: (s) => {
    const [X, Y, Z] = s.size;
    const fz = Z / 2 - 0.03; // the doors' face
    const carcass = span(-X / 2 + 0.01, X / 2 - 0.01, -Y / 2 + 0.08, Y / 2 - 0.06, -Z / 2, fz - 0.022);
    const cornice = span(-X / 2, X / 2, Y / 2 - 0.06, Y / 2, -Z / 2, fz + 0.012);
    const plinth = span(-X / 2 + 0.03, X / 2 - 0.03, -Y / 2, -Y / 2 + 0.08, -Z / 2, fz - 0.04);
    const dH = Y - 0.2;
    const dy = -Y / 2 + 0.09 + dH / 2;
    const doors = [-1, 1].map((k) => span(k > 0 ? 0.004 : -X / 2 + 0.02, k > 0 ? X / 2 - 0.02 : -0.004, dy - dH / 2, dy + dH / 2, fz - 0.022, fz));
    const panels = [-1, 1].flatMap((k) => [0.27, -0.18].map((f) =>
      block([X / 2 - 0.14, dH * (f > 0 ? 0.3 : 0.48), 0.01]).translate(k * X / 4, dy + f * dH, fz + 0.005)));
    const knobs = [-1, 1].map((k) => block([0.022, 0.05, 0.02]).translate(k * 0.04, dy, fz + 0.01));
    return [
      part(s.color, carcass, cornice, ...doors),
      part(tone(s.color, 0.85), plinth, ...panels),
      part("#c8a038", ...knobs),
    ];
  },

  /**
   * A bath, long along x: a tub with its rim and front panel (`color`), the inside (colors[0]), and a mixer tap at the
   * -x end (colors[1]). The box's top 0.1 m is the tap's.
   */
  bath: (s) => {
    const [X, Y, Z] = s.size;
    const b = -Y / 2;
    const H = Y - 0.1;
    const t = 0.07;
    // Four walls, their tops a lipped rim a little proud of them.
    const walls = [
      span(-X / 2, X / 2, b, b + H - 0.03, Z / 2 - t, Z / 2 - 0.008),
      span(-X / 2, X / 2, b, b + H - 0.03, -Z / 2, -Z / 2 + t),
      span(X / 2 - t, X / 2 - 0.008, b, b + H - 0.03, -Z / 2 + t, Z / 2 - t),
      span(-X / 2 + 0.008, -X / 2 + t, b, b + H - 0.03, -Z / 2 + t, Z / 2 - t),
    ];
    const rim = [
      span(-X / 2, X / 2, b + H - 0.03, b + H, Z / 2 - t - 0.01, Z / 2),
      span(-X / 2, X / 2, b + H - 0.03, b + H, -Z / 2, -Z / 2 + t + 0.01),
      span(X / 2 - t - 0.01, X / 2, b + H - 0.03, b + H, -Z / 2 + t + 0.01, Z / 2 - t - 0.01),
      span(-X / 2, -X / 2 + t + 0.01, b + H - 0.03, b + H, -Z / 2 + t + 0.01, Z / 2 - t - 0.01),
    ];
    // The inside: a floor a hand above the bottom, and the sloping back at the head end.
    const inner = span(-X / 2 + t, X / 2 - t, b + 0.13, b + 0.15, -Z / 2 + t, Z / 2 - t);
    const slope = block([0.02, H * 0.8, Z - 2 * t - 0.01]).rotateZ(-0.35).translate(X / 2 - t - 0.12, b + 0.14 + H * 0.4, 0);
    const plug = ring(0, 0.025, 8).translate(-X / 2 + t + 0.15, b + 0.152, 0);
    const tx = -X / 2 + t / 2;
    const tap = [
      span(tx - 0.02, tx + 0.02, b + H, b + H + 0.08, -0.02, 0.02),
      span(tx, tx + 0.11, b + H + 0.065, b + H + 0.09, -0.014, 0.014),
      ...[-1, 1].map((k) => span(tx - 0.02, tx + 0.02, b + H, b + H + 0.05, k * 0.08 - 0.02, k * 0.08 + 0.02)),
    ];
    return [
      part(s.color, ...walls, ...rim),
      part(extra(s, 0, "#e3e9ea"), inner, slope),
      part(extra(s, 1, "#c9ccd1"), ...tap, plug),
    ];
  },

  /**
   * A bath's glass screen standing on the rim: a thin metal frame (colors[0]) round clear glass, shown by two pale
   * glints across it (`color` is the glass's tint, used for the glints' edge strip).
   */
  "bath-screen": (s) => {
    const [X, Y, Z] = s.size;
    const r = 0.012;
    const d = Math.min(Z, 0.02);
    const frame = [
      span(-X / 2, -X / 2 + r, -Y / 2, Y / 2, -d / 2, d / 2),
      span(X / 2 - r, X / 2, -Y / 2, Y / 2, -d / 2, d / 2),
      span(-X / 2, X / 2, Y / 2 - r, Y / 2, -d / 2, d / 2),
      span(-X / 2, X / 2, -Y / 2, -Y / 2 + r, -d / 2, d / 2),
    ];
    // The glass's edge, a pale line just inside the frame on the side away from the hinge.
    const edge = span(X / 2 - r - 0.012, X / 2 - r, -Y / 2 + r, Y / 2 - r, -0.003, 0.003);
    const shine = [
      ...glints(X - 2 * r, Y - 2 * r, v3(0, 0, 0.004), "z"),
      ...glints(X - 2 * r, Y - 2 * r, v3(0, 0, 0), "z").map((g) => g.rotateY(Math.PI).translate(0, 0, -0.004)),
    ];
    return [part(extra(s, 0, "#c9ccd1"), ...frame), part(s.color, edge), barePart(GLINT, ...shine)];
  },

  /** A shower on the wall: a riser rail, the head angled out from its top, the hose and the mixer valve at its foot. */
  "shower-riser": (s) => {
    const [X, Y, Z] = s.size;
    const b = -Y / 2;
    const zr = -Z / 2 + 0.03;
    const rail = rod(v3(0, b + 0.12, zr), v3(0, Y / 2 - 0.1, zr), 0.011, 0.011, 6, true);
    const brackets = [b + 0.12, Y / 2 - 0.1].map((y) => block([0.03, 0.03, 0.03]).translate(0, y, -Z / 2 + 0.015));
    const head = lathe([[0, 0], [X * 0.45, 0.006], [X * 0.48, 0.02], [0.012, 0.035]], seg(s, 10, 6)).rotateX(-Math.PI * 0.7).translate(0, Y / 2 - 0.08, Z * 0.15);
    const arm = rod(v3(0, Y / 2 - 0.1, zr), v3(0, Y / 2 - 0.07, Z * 0.1), 0.01, 0.01, 5, true);
    const valve = block([X * 0.8, 0.08, 0.05]).translate(0, b + 0.04, -Z / 2 + 0.025);
    const hose = tube([v3(0, b + 0.06, -Z / 2 + 0.05), v3(X * 0.3, b + 0.25, Z * 0.2), v3(X * 0.2, Y * 0.1, Z * 0.25), v3(0, Y / 2 - 0.12, Z * 0.15)], 0.008, 4, seg(s, 8, 5));
    return [part(s.color, rail, ...brackets, head, arm, valve, hose)];
  },

  /** A pedestal basin: a bowl (`color`, its inside colors[0]) on a tapering column, a pillar tap at the back (colors[1]). */
  basin: (s) => {
    const [X, Y, Z] = s.size;
    const b = -Y / 2;
    const topY = Y / 2 - 0.12;
    const bowlH = 0.17;
    const bowl = roundBox([X, bowlH, Z], 0.04, 1).translate(0, topY - bowlH / 2, 0);
    // The basin's hollow, an oval just under the rim.
    const hollow = ring(0, 1, seg(s, 12, 8)).scale((X / 2) * 0.78, 1, (Z / 2) * 0.68).translate(0, topY + 0.002, 0.02);
    const column = lathe([[0.1, 0], [0.07, 0.4], [0.09, Y - 0.12 - bowlH]], seg(s, 10, 6)).translate(0, b, -Z * 0.12);
    const tz = -Z / 2 + 0.06;
    const tap = [
      rod(v3(0, topY, tz), v3(0, topY + 0.1, tz), 0.016, 0.014, 6),
      rod(v3(0, topY + 0.09, tz), v3(0, topY + 0.07, tz + 0.11), 0.009, 0.009, 5, true),
    ];
    return [
      part(s.color, bowl, column),
      part(extra(s, 0, "#e3e9ea"), hollow),
      part(extra(s, 1, "#c9ccd1"), ...tap),
    ];
  },

  /** A mirror cabinet on the wall: a white box (`color`) with a mirror door (colors[0]) and a little shelf under it. */
  "mirror-cabinet": (s) => {
    const [X, Y, Z] = s.size;
    const box = span(-X / 2 + 0.005, X / 2 - 0.005, -Y / 2 + 0.02, Y / 2, -Z / 2, Z / 2 - 0.012);
    const shelf = span(-X / 2, X / 2, -Y / 2, -Y / 2 + 0.02, -Z / 2, Z / 2);
    const mirror = block([X - 0.05, Y - 0.08, 0.008]).translate(0, 0.01, Z / 2 - 0.008);
    return [part(s.color, box, shelf), part(extra(s, 0, "#b9c7cc"), mirror)];
  },

  /**
   * A close-coupled WC, its cistern at the back: pan and cistern (`color`), the seat and raised lid, the water in the
   * pan (colors[0]) and the flush button (colors[1]).
   */
  toilet: (s) => {
    const [X, Y, Z] = s.size;
    const b = -Y / 2;
    const cD = 0.18;
    const cH = 0.36;
    const cistern = roundBox([X, cH, cD], 0.025, 1).translate(0, Y / 2 - cH / 2, -Z / 2 + cD / 2);
    const sides = seg(s, 12, 8);
    const panLen = Z - cD + 0.03;
    const ez = panLen / X;
    const seatY = 0.4;
    const cz = -Z / 2 + cD - 0.03 + panLen / 2;
    const pan = lathe([[0.1, 0], [0.11, 0.07], [0.15, 0.24], [0.18, seatY - 0.03], [0, seatY - 0.03]], sides)
      .scale((X / 2) / 0.18 * 0.98, 1, (X / 2) / 0.18 * ez * 0.98)
      .translate(0, b, cz);
    const seat = torus(1, 0.12, sides, 3).rotateX(Math.PI / 2).scale((X / 2) * 0.86, 0.15, (X / 2) * 0.86 * ez).translate(0, b + seatY - 0.015, cz);
    const water = ring(0, 1, sides).scale((X / 2) * 0.55, 1, (X / 2) * 0.55 * ez).translate(0, b + seatY - 0.02, cz + 0.02);
    // The lid, up against the cistern.
    const lid = block([X * 0.86, 0.34, 0.025]).rotateX(-0.12).translate(0, b + seatY + 0.17, -Z / 2 + cD + 0.035);
    const button = ring(0, 0.025, 8).translate(0, Y / 2 + 0.002, -Z / 2 + cD / 2);
    return [
      part(s.color, cistern, pan, seat, lid),
      part(extra(s, 0, "#c4d4d8"), water),
      part(extra(s, 1, "#c9ccd1"), button),
    ];
  },

  /** A heated towel rail: two uprights and a ladder of bars, on brackets off the wall. */
  "towel-rail": (s) => {
    const [X, Y, Z] = s.size;
    const zf = Z / 2 - 0.02;
    const r = 0.014;
    const ups = [-1, 1].map((k) => rod(v3(k * (X / 2 - r), -Y / 2, zf), v3(k * (X / 2 - r), Y / 2, zf), r, r, seg(s, 6, 4), true));
    const n = seg(s, Math.max(4, Math.min(7, Math.round(Y / 0.16))), 4);
    const bars = Array.from({ length: n }, (_, i) => {
      const y = -Y / 2 + 0.08 + ((Y - 0.16) * i) / (n - 1);
      return span(-X / 2 + r, X / 2 - r, y - 0.009, y + 0.009, zf - 0.009, zf + 0.009);
    });
    const brackets = [-1, 1].map((j) => span(-X / 2 + 0.005, -X / 2 + 2 * r - 0.005, j * (Y / 2 - 0.12) - 0.01, j * (Y / 2 - 0.12) + 0.01, -Z / 2, zf))
      .concat([-1, 1].map((j) => span(X / 2 - 2 * r + 0.005, X / 2 - 0.005, j * (Y / 2 - 0.12) - 0.01, j * (Y / 2 - 0.12) + 0.01, -Z / 2, zf)));
    return [part(s.color, ...ups, ...bars, ...brackets)];
  },

  /** A panel radiator: a ribbed panel (`color`) on the wall with a valve at each bottom corner (colors[0]). */
  radiator: (s) => {
    const [X, Y, Z] = s.size;
    const panel = span(-X / 2, X / 2, -Y / 2 + 0.06, Y / 2, -Z / 2 + 0.02, Z * 0.08);
    const n = seg(s, Math.max(4, Math.round(X / 0.1)), 3);
    const ribs = Array.from({ length: n }, (_, i) =>
      block([0.03, Y - 0.12, 0.012]).translate(-X / 2 + 0.06 + ((X - 0.12) * i) / (n - 1), 0.03, Z * 0.08 + 0.006));
    const valves = [-1, 1].map((k) => span(k * (X / 2 - 0.03) - 0.015, k * (X / 2 - 0.03) + 0.015, -Y / 2, -Y / 2 + 0.07, Z * 0.1 - 0.015, Z * 0.1 + 0.015));
    return [part(s.color, panel, ...ribs), part(extra(s, 0, "#c9ccd1"), ...valves)];
  },

  /**
   * A corner shower cubicle, its walls at the back (-z) and the left (-x) being the room's: a deep tray (colors[0]),
   * clear glass on the front and right in a metal frame with a sliding door and its handle, and the head and mixer on
   * the back wall (colors[1]). The glass is not drawn as a pane: what is inside shows through it, and pale glints
   * across each side say glass; `color` (the glass's tint) is the sliding door's edge.
   */
  "shower-cubicle": (s) => {
    const [X, Y, Z] = s.size;
    const b = -Y / 2;
    const trayH = 0.1;
    const tray = (s.detail < 1 ? block([X, trayH, Z]) : roundBox([X, trayH, Z], 0.02, 1)).translate(0, b + trayH / 2, 0);
    const waste = ring(0, 0.04, 8).translate(0, b + trayH + 0.002, 0);
    const top = Y / 2 - 0.02;
    const f = 0.025; // frame section
    const fz = Z / 2 - f / 2 - 0.022; // the front's line, the handle standing out from it
    const fx = X / 2 - f / 2; // the right side's line
    const post = (x: number, z: number): THREE.BufferGeometry => span(x - f / 2, x + f / 2, b + trayH, top, z - f / 2, z + f / 2);
    const frame = [
      // Head rails along the front and the right, and the bottom track on both.
      span(-X / 2, X / 2, top - f * 1.6, top, fz - f / 2, fz + f / 2),
      span(fx - f / 2, fx + f / 2, top - f * 1.6, top, -Z / 2, fz + f / 2),
      span(-X / 2, X / 2, b + trayH, b + trayH + f, fz - f / 2, fz + f / 2),
      span(fx - f / 2, fx + f / 2, b + trayH, b + trayH + f, -Z / 2, fz + f / 2),
      post(fx, fz), post(-X / 2 + f / 2, fz), post(fx, -Z / 2 + f / 2),
      // The sliding door's stile, mid-front, and its upright handle.
      post(0.02, fz + 0.004),
      span(0.05, 0.07, b + 0.95, b + 1.35, fz + f / 2, fz + f / 2 + 0.02),
    ];
    const head = [
      span(-0.01, 0.01, top - 0.2, top - 0.18, -Z / 2, -Z / 2 + 0.2),
      lathe([[0, 0], [0.095, 0.006], [0.012, 0.035]], seg(s, 10, 6)).rotateX(Math.PI).translate(0, top - 0.2, -Z / 2 + 0.2),
      span(-0.08, 0.08, b + 0.95, b + 1.05, -Z / 2, -Z / 2 + 0.05),
    ];
    const gh = top - f * 1.6 - (b + trayH + f);
    const gy = b + trayH + f + gh / 2;
    const shine = [
      // On the fixed half of the front (the left), clear of the door's stile.
      ...glints(X / 2 - 2 * f, gh, v3(-X / 4, gy, fz + 0.004), "z"),
      ...glints(Z - 2 * f, gh, v3(fx + 0.004, gy, 0), "x"),
    ];
    // The door's glass edge, a pale line beside the stile.
    const edge = span(0.02 + f / 2, 0.02 + f / 2 + 0.012, b + trayH + f, top - f * 1.6, fz - 0.003, fz + 0.003);
    return [
      part(extra(s, 0, "#f4f2ec"), tray),
      part(extra(s, 1, "#c9ccd1"), ...frame, ...head, waste),
      part(s.color, edge),
      barePart(GLINT, ...shine),
    ];
  },
};
