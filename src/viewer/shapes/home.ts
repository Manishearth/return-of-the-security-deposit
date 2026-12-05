import * as THREE from "three";
import { block, extra, lathe, part, rod, roundBox, seg, torus, tube, v3, type Shape } from "./model";

// Shapes for the house itself (house.ts: the fixtures every scene shares,
// the present-day house, the grounds).
//
// Fittings stand with their backs to a wall: in the box's frame the back is
// -z and the front, towards the room, +z (house.ts `against` turns them).

/** A colour lighter or darker by `k`. */
const tone = (c: string, k: number): string => "#" + new THREE.Color(c).multiplyScalar(k).getHexString();

export const HOME: Record<string, Shape> = {
  /**
   * A bed, its head at the back: a wooden frame on short legs with a headboard and a low footboard (`color`), a bare
   * mattress (colors[0]) and a pillow, two side by side on a double (colors[1]).
   */
  bed: (s) => {
    const [X, Y, Z] = s.size;
    const b = -Y / 2;
    const leg = 0.12;
    const railTop = 0.36;
    const frame = roundBox([X, railTop - leg, Z - 0.06], 0.015, 1).translate(0, b + (leg + railTop) / 2, 0.03);
    const legs = [-1, 1].flatMap((i) => [-1, 1].map((k) => block([0.06, leg, 0.06]).translate(i * (X / 2 - 0.04), b + leg / 2, k * (Z / 2 - 0.05))));
    const head = roundBox([X, Y, 0.05], 0.015, 1).translate(0, 0, -Z / 2 + 0.025);
    const foot = roundBox([X, 0.5, 0.04], 0.012, 1).translate(0, b + 0.25, Z / 2 - 0.02);
    const mH = 0.18;
    const mattress = roundBox([X - 0.06, mH, Z - 0.14], 0.06, seg(s, 3, 2)).translate(0, b + railTop + mH / 2 - 0.02, 0.01);
    const top = b + railTop + mH - 0.02;
    const n = X > 1.1 ? 2 : 1;
    const pw = (X - 0.16) / n - (n > 1 ? 0.04 : 0);
    const pillows = Array.from({ length: n }, (_, i) =>
      roundBox([pw, 0.12, 0.36], 0.05, seg(s, 3, 2)).translate(n > 1 ? (i - 0.5) * (pw + 0.06) : 0, top + 0.05, -Z / 2 + 0.3));
    return [
      part(s.color, frame, head, foot, ...legs),
      part(extra(s, 0, "#ece6d8"), mattress),
      part(extra(s, 1, "#f7f3ea"), ...pillows),
    ];
  },

  /** A wardrobe: a carcass on a plinth with a cornice, two doors on the front with panels and knobs. */
  wardrobe: (s) => {
    const [X, Y, Z] = s.size;
    const carcass = roundBox([X * 0.98, Y - 0.1, Z - 0.03], 0.012, 1).translate(0, -0.01, -0.015);
    const cornice = roundBox([X, 0.06, Z], 0.01, 1).translate(0, Y / 2 - 0.03, 0);
    const plinth = block([X * 0.94, 0.08, Z * 0.9]).translate(0, -Y / 2 + 0.04, -0.01);
    const doors = [-1, 1].map((k) => roundBox([X / 2 - 0.02, Y - 0.2, 0.025], 0.006, 1).translate(k * X / 4, 0, Z / 2 - 0.0125));
    const panels = [-1, 1].flatMap((k) => [0.27, -0.18].map((f) =>
      roundBox([X / 2 - 0.14, (Y - 0.2) * (f > 0 ? 0.3 : 0.48), 0.012], 0.004, 1).translate(k * X / 4, f * (Y - 0.2), Z / 2 + 0.002)));
    const knobs = [-1, 1].map((k) => rod(v3(k * 0.05, 0, Z / 2), v3(k * 0.05, 0, Z / 2 + 0.025), 0.012, 0.016, 8));
    return [
      part(s.color, carcass, cornice, ...doors),
      part(tone(s.color, 0.85), plinth, ...panels),
      part("#c8a038", ...knobs),
    ];
  },

  /**
   * A bath, long along x: a tub with its rolled rim and front panel (`color`), the inside (colors[0]), and a mixer tap
   * at the -x end (colors[1]). The box's top 0.1 m is the tap's.
   */
  bath: (s) => {
    const [X, Y, Z] = s.size;
    const b = -Y / 2;
    const H = Y - 0.1;
    const t = 0.07;
    const walls = [
      block([X, H, t]).translate(0, b + H / 2, Z / 2 - t / 2),
      block([X, H, t]).translate(0, b + H / 2, -Z / 2 + t / 2),
      block([t, H, Z - 2 * t]).translate(X / 2 - t / 2, b + H / 2, 0),
      block([t, H, Z - 2 * t]).translate(-X / 2 + t / 2, b + H / 2, 0),
    ];
    const rim = [
      roundBox([X, 0.03, t + 0.01], 0.012, 1).translate(0, b + H, Z / 2 - t / 2),
      roundBox([X, 0.03, t + 0.01], 0.012, 1).translate(0, b + H, -Z / 2 + t / 2),
      roundBox([t + 0.01, 0.03, Z], 0.012, 1).translate(X / 2 - t / 2, b + H, 0),
      roundBox([t + 0.01, 0.03, Z], 0.012, 1).translate(-X / 2 + t / 2, b + H, 0),
    ];
    // The inside: a floor a hand above the bottom, and its walls lined, sloping at the head end.
    const inner = block([X - 2 * t, 0.02, Z - 2 * t]).translate(0, b + 0.14, 0);
    const slope = block([0.02, H * 0.9, Z - 2 * t - 0.01]).rotateZ(-0.35).translate(X / 2 - t - 0.12, b + 0.14 + H * 0.42, 0);
    const plug = lathe([[0, 0], [0.025, 0], [0.025, 0.006], [0, 0.006]], 12).translate(-X / 2 + t + 0.15, b + 0.15, 0);
    const tx = -X / 2 + t / 2;
    const tap = [
      rod(v3(tx, b + H, 0), v3(tx, b + H + 0.08, 0), 0.02, 0.018, 10),
      tube([v3(tx, b + H + 0.07, 0), v3(tx + 0.06, b + H + 0.09, 0), v3(tx + 0.11, b + H + 0.05, 0)], 0.011, 8, 8),
      ...[-1, 1].map((k) => rod(v3(tx, b + H, k * 0.08), v3(tx, b + H + 0.06, k * 0.08), 0.022, 0.022, 10)),
    ];
    return [
      part(s.color, ...walls, ...rim),
      part(extra(s, 0, "#e3e9ea"), inner, slope),
      part(extra(s, 1, "#c9ccd1"), ...tap, plug),
    ];
  },

  /** A bath's glass screen: a pane (`color`) in a thin metal frame (colors[0]), standing on the rim. */
  "bath-screen": (s) => {
    const [X, Y, Z] = s.size;
    const pane = block([X - 0.03, Y - 0.03, Math.min(Z, 0.008)]);
    const r = 0.01;
    const frame = [
      rod(v3(-X / 2 + r, -Y / 2, 0), v3(-X / 2 + r, Y / 2, 0), r, r, 6),
      rod(v3(X / 2 - r, -Y / 2, 0), v3(X / 2 - r, Y / 2, 0), r, r, 6),
      rod(v3(-X / 2, Y / 2 - r, 0), v3(X / 2, Y / 2 - r, 0), r, r, 6),
      rod(v3(-X / 2, -Y / 2 + r, 0), v3(X / 2, -Y / 2 + r, 0), r, r, 6),
    ];
    return [part(s.color, pane), part(extra(s, 0, "#c9ccd1"), ...frame)];
  },

  /** A shower on the wall: a riser rail, the head angled out from its top, the hose and the mixer valve at its foot. */
  "shower-riser": (s) => {
    const [X, Y, Z] = s.size;
    const b = -Y / 2;
    const zr = -Z / 2 + 0.03;
    const rail = rod(v3(0, b + 0.12, zr), v3(0, Y / 2 - 0.1, zr), 0.011, 0.011, 8);
    const brackets = [b + 0.12, Y / 2 - 0.1].map((y) => block([0.03, 0.03, 0.03]).translate(0, y, -Z / 2 + 0.015));
    const head = lathe([[0, 0], [X * 0.45, 0.005], [X * 0.48, 0.02], [0.012, 0.04]], seg(s, 14, 8)).rotateX(-Math.PI * 0.7).translate(0, Y / 2 - 0.08, Z * 0.15);
    const arm = rod(v3(0, Y / 2 - 0.1, zr), v3(0, Y / 2 - 0.07, Z * 0.1), 0.01, 0.01, 6);
    const valve = roundBox([X * 0.8, 0.08, 0.05], 0.01, 1).translate(0, b + 0.04, -Z / 2 + 0.025);
    const hose = tube([v3(0, b + 0.06, -Z / 2 + 0.05), v3(X * 0.3, b + 0.25, Z * 0.2), v3(X * 0.2, Y * 0.1, Z * 0.25), v3(0, Y / 2 - 0.12, Z * 0.15)], 0.008, 6, 14);
    return [part(s.color, rail, ...brackets, head, arm, valve, hose)];
  },

  /** A pedestal basin: a bowl (`color`, its inside colors[0]) on a tapering column, a pillar tap at the back (colors[1]). */
  basin: (s) => {
    const [X, Y, Z] = s.size;
    const b = -Y / 2;
    const topY = Y / 2 - 0.12;
    const bowlH = 0.17;
    const bowl = roundBox([X, bowlH, Z], 0.04, seg(s, 3, 2)).translate(0, topY - bowlH / 2, 0);
    // The basin's hollow, an oval just under the rim.
    const hollow = lathe([[0, 0], [1, 0.002]], seg(s, 20, 10)).scale((X / 2) * 0.78, 1, (Z / 2) * 0.68).translate(0, topY + 0.001, 0.02);
    const sides = seg(s, 14, 8);
    const column = lathe([[0.1, 0], [0.085, 0.05], [0.07, 0.4], [0.09, Y - 0.12 - bowlH]], sides).translate(0, b, -Z * 0.12);
    const tap = [
      rod(v3(0, topY, -Z / 2 + 0.06), v3(0, topY + 0.1, -Z / 2 + 0.06), 0.016, 0.014, 10),
      tube([v3(0, topY + 0.09, -Z / 2 + 0.06), v3(0, topY + 0.11, -Z / 2 + 0.12), v3(0, topY + 0.07, -Z / 2 + 0.17)], 0.009, 8, 8),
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
    const box = roundBox([X, Y, Z - 0.012], 0.01, 1).translate(0, 0, -0.006);
    const shelf = roundBox([X, 0.02, Z], 0.006, 1).translate(0, -Y / 2 + 0.01, 0);
    const mirror = block([X - 0.05, Y - 0.08, 0.008]).translate(0, 0.01, Z / 2 - 0.004);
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
    const cistern = roundBox([X, cH, cD], 0.025, 2).translate(0, Y / 2 - cH / 2, -Z / 2 + cD / 2);
    const sides = seg(s, 18, 10);
    const panLen = Z - cD + 0.04;
    const ez = panLen / X;
    const seatY = 0.4;
    const pan = lathe([[0.1, 0], [0.11, 0.06], [0.13, 0.2], [0.17, 0.33], [0.18, seatY - 0.03], [0, seatY - 0.03]], sides)
      .scale((X / 2) / 0.18, 1, (X / 2) / 0.18 * ez)
      .translate(0, b, -Z / 2 + cD - 0.04 + panLen / 2);
    const cz = -Z / 2 + cD - 0.04 + panLen / 2;
    const seat = torus(1, 0.12, sides, 6).rotateX(Math.PI / 2).scale((X / 2) * 0.86, 0.15, (X / 2) * 0.86 * ez).translate(0, b + seatY - 0.015, cz);
    const water = lathe([[0, 0], [1, 0.001]], sides).scale((X / 2) * 0.55, 1, (X / 2) * 0.55 * ez).translate(0, b + seatY - 0.02, cz + 0.02);
    // The lid, up against the cistern.
    const lid = roundBox([X * 0.86, 0.36, 0.025], 0.012, 1).rotateX(-0.12).translate(0, b + seatY + 0.17, -Z / 2 + cD + 0.02);
    const button = lathe([[0, 0], [0.025, 0], [0.025, 0.008], [0, 0.008]], 10).translate(0, Y / 2, -Z / 2 + cD / 2);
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
    const ups = [-1, 1].map((k) => rod(v3(k * (X / 2 - r), -Y / 2, zf), v3(k * (X / 2 - r), Y / 2, zf), r, r, 8));
    const n = 7;
    const bars = Array.from({ length: n }, (_, i) => {
      const y = -Y / 2 + 0.08 + ((Y - 0.16) * i) / (n - 1);
      return rod(v3(-X / 2 + r, y, zf), v3(X / 2 - r, y, zf), 0.009, 0.009, 6);
    });
    const brackets = [-1, 1].flatMap((k) => [-1, 1].map((j) => rod(v3(k * (X / 2 - r), j * (Y / 2 - 0.12), -Z / 2), v3(k * (X / 2 - r), j * (Y / 2 - 0.12), zf), 0.008, 0.008, 6)));
    return [part(s.color, ...ups, ...bars, ...brackets)];
  },

  /** A panel radiator: a ribbed panel (`color`) on the wall with a valve at each bottom corner (colors[0]). */
  radiator: (s) => {
    const [X, Y, Z] = s.size;
    const panel = roundBox([X, Y - 0.06, Z * 0.55], 0.012, 1).translate(0, 0.03, -Z * 0.2);
    const n = Math.max(4, Math.round(X / 0.05));
    const ribs = Array.from({ length: n }, (_, i) => block([0.014, Y - 0.12, 0.01]).translate(-X / 2 + 0.03 + ((X - 0.06) * i) / (n - 1), 0.03, Z * 0.08 + 0.005));
    const valves = [-1, 1].map((k) => rod(v3(k * (X / 2 - 0.03), -Y / 2, Z * 0.1), v3(k * (X / 2 - 0.03), -Y / 2 + 0.07, Z * 0.1), 0.015, 0.015, 8));
    return [part(s.color, panel, ...ribs), part(extra(s, 0, "#c9ccd1"), ...valves)];
  },

  /**
   * A corner shower cubicle, its walls at the back (-z) and the left (-x) being the room's: a tray (colors[0]), glass
   * on the front and right (`color`) in a metal frame with a door handle, and the head on the back wall (colors[1]).
   */
  "shower-cubicle": (s) => {
    const [X, Y, Z] = s.size;
    const b = -Y / 2;
    const trayH = 0.08;
    const tray = roundBox([X, trayH, Z], 0.02, 1).translate(0, b + trayH / 2, 0);
    const waste = lathe([[0, 0], [0.04, 0], [0.04, 0.004], [0, 0.004]], 10).translate(0, b + trayH, 0);
    const gH = Y - trayH - 0.02;
    const gy = b + trayH + gH / 2;
    const glass = [
      block([X - 0.03, gH, 0.008]).translate(-0.0, gy, Z / 2 - 0.015),
      block([0.008, gH, Z - 0.03]).translate(X / 2 - 0.015, gy, 0),
    ];
    const r = 0.012;
    const top = b + trayH + gH;
    const frame = [
      rod(v3(-X / 2, top, Z / 2 - 0.015), v3(X / 2, top, Z / 2 - 0.015), r, r, 6),
      rod(v3(X / 2 - 0.015, top, -Z / 2), v3(X / 2 - 0.015, top, Z / 2), r, r, 6),
      rod(v3(X / 2 - 0.015, b + trayH, Z / 2 - 0.015), v3(X / 2 - 0.015, top, Z / 2 - 0.015), r, r, 6),
      rod(v3(-X / 2 + 0.01, b + trayH, Z / 2 - 0.015), v3(-X / 2 + 0.01, top, Z / 2 - 0.015), r, r, 6),
      rod(v3(X / 2 - 0.015, b + trayH, -Z / 2 + 0.01), v3(X / 2 - 0.015, top, -Z / 2 + 0.01), r, r, 6),
      // The sliding door's meeting stile and handle on the front.
      rod(v3(0.02, b + trayH, Z / 2 - 0.01), v3(0.02, top, Z / 2 - 0.01), r * 0.8, r * 0.8, 6),
      rod(v3(0.06, b + 0.9, Z / 2), v3(0.06, b + 1.3, Z / 2), 0.01, 0.01, 6),
    ];
    const head = [
      rod(v3(0, top - 0.15, -Z / 2), v3(0, top - 0.1, -Z / 2 + 0.2), 0.01, 0.01, 6),
      lathe([[0, 0], [0.08, 0.004], [0.085, 0.02], [0.012, 0.035]], seg(s, 14, 8)).rotateX(Math.PI).translate(0, top - 0.08, -Z / 2 + 0.22),
      roundBox([0.16, 0.08, 0.05], 0.01, 1).translate(0, b + 1.0, -Z / 2 + 0.025),
    ];
    return [
      part(extra(s, 0, "#f4f2ec"), tray),
      part(s.color, ...glass),
      part(extra(s, 1, "#c9ccd1"), ...frame, ...head, waste),
    ];
  },
};
