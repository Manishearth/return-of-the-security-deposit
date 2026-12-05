import * as THREE from "three";
import { block, capRing, extra, extrude, lathe, loft, part, place, rod, roundRect, seg, torus, v3, type Part, type Shape, type ShapeInput } from "./model";

/** Fit the composed unit design once; proportions within it remain coherent. */
function sfFit(parts: Part[], s: ShapeInput): Part[] {
  const box = new THREE.Box3();
  for (const p of parts) { p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox!); }
  const centre = box.getCenter(new THREE.Vector3());
  const extent = box.getSize(new THREE.Vector3());
  for (const p of parts) p.geometry.translate(-centre.x, -centre.y, -centre.z).scale(s.size[0] / extent.x, s.size[1] / extent.y, s.size[2] / extent.z);
  return parts;
}

/** Three squarish rings make a plump cushion, with thin pinched edge corners. */
function sfPad(s: ShapeInput, w: number, h: number, d: number): THREE.BufferGeometry {
  const n = seg(s, 12, 6);
  return loft([
    roundRect(w * .43, d * .43, -h / 2, n, 3),
    roundRect(w / 2, d / 2, 0, n, 5),
    roundRect(w * .43, d * .43, h / 2, n, 3),
  ], { start: true, end: true });
}

const sfPalette = (s: ShapeInput): string[] => [s.color, extra(s, 0, "#efe6d0"), extra(s, 1, "#7a8450"), extra(s, 2, "#d0a38f"), extra(s, 3, "#293147")];

export const cushionTower: Shape = (s) => {
  const colors = sfPalette(s);
  const parts: Part[] = [];
  for (let i = 0; i < 7; i++) {
    const x = .05 * Math.sin(i * .8) + (s.rand() - .5) * .025;
    parts.push(part(colors[i % colors.length], place(sfPad(s, .85 - i * .025, .14, .83), { at: [x, -.42 + i * .14, 0], turn: [0, (i % 2 ? 1 : -1) * 7, i === 0 ? 0 : (i % 2 ? 3 : -3)] })));
  }
  return sfFit(parts, s);
};

export const cushion: Shape = (s) => {
  const n = seg(s, 12, 6);
  const piping = loft([roundRect(.498, .498, -.035, n, 5), roundRect(.498, .498, .035, n, 5)]);
  return sfFit([part(s.color, sfPad(s, 1, 1, 1)), part(extra(s, 0, "#efe6d0"), piping)], s);
};

export const foldedBlanket: Shape = (s) => {
  const cloth: THREE.BufferGeometry[] = [];
  const edges: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    cloth.push(place(sfPad(s, .96, .26, .91), { at: [(i % 2) * .025, -.33 + i * .32, 0] }));
    edges.push(place(block([.78, .055, .035]), { at: [0, -.30 + i * .32, .452] }));
  }
  return sfFit([part(s.color, ...cloth), part(extra(s, 0, "#efe6d0"), ...edges)], s);
};

export const laundryBasket: Shape = (s) => {
  const basket: THREE.BufferGeometry[] = [place(block([.9, .07, .8]), { at: [0, -.46, 0] })];
  // Slotted walls are actual gaps, not dark painted lines.
  for (const y of [-.25, .08]) {
    for (const z of [-.40, .40]) basket.push(place(block([.96, .07, .06]), { at: [0, y, z] }));
    for (const x of [-.45, .45]) basket.push(place(block([.06, .07, .8]), { at: [x, y, 0] }));
  }
  for (const z of [-.40, .40]) for (const x of [-.42, -.21, 0, .21, .42]) basket.push(place(block([.045, .53, .055]), { at: [x, -.17, z] }));
  for (const x of [-.45, .45]) for (const z of [-.30, 0, .30]) basket.push(place(block([.05, .53, .045]), { at: [x, -.17, z] }));
  const clothA = [place(sfPad(s, .72, .20, .63), { at: [-.03, .15, 0] }), place(sfPad(s, .59, .18, .56), { at: [.05, .35, -.02], turn: [0, 5, 0] })];
  const clothB = [place(sfPad(s, .67, .18, .60), { at: [.025, .25, .02], turn: [0, -4, 0] })];
  return sfFit([part(s.color, ...basket), part(extra(s, 0, "#4a4f5a"), ...clothA), part(extra(s, 1, "#929c73"), ...clothB)], s);
};

function sfApron(s: ShapeInput): THREE.BufferGeometry {
  return extrude([[-.28, -.5], [.28, -.5], [.22, .05], [.12, .18], [.12, .39], [-.12, .39], [-.12, .18], [-.22, .05]], .18, 0, seg(s, 12));
}

export const apronRail: Shape = (s) => {
  const rail = rod([-.49, .48, -.25], [.49, .48, -.25], .018, .018, seg(s, 12));
  const colors = [extra(s, 0, "#efe6d0"), extra(s, 1, "#aeb98b"), extra(s, 2, "#c99079")];
  const parts: Part[] = [part(s.color, rail)];
  for (let i = 0; i < 5; i++) {
    const x = -.40 + i * .16;
    const body = sfApron(s).scale(.25, .89, 1).translate(x, -.02, .05);
    const loop = torus(.035, .008, seg(s, 12), seg(s, 3)).scale(.65, 1.7, 1).translate(x, .38, .05);
    const hook = rod([x, .43, .05], [x, .48, -.25], .008, .008, seg(s, 12), true);
    parts.push(part(colors[i % 3], body, loop));
    parts[0].geometry = part(s.color, parts[0].geometry, hook).geometry;
  }
  const bag = place(sfPad(s, .15, .28, .20), { at: [.43, -.22, .025] });
  const strap = torus(.075, .012, seg(s, 12), seg(s, 3)).scale(.6, 3.2, .8).translate(.43, .13, .025);
  parts.push(part(colors[0], bag, strap));
  return sfFit(parts, s);
};

export const coatHook: Shape = (s) => {
  const body = extrude([[-.26, -.5], [.26, -.5], [.29, .03], [.40, -.20], [.49, -.16], [.43, .18], [.30, .32], [.10, .38], [.07, .29], [-.07, .29], [-.10, .38], [-.30, .32], [-.43, .18], [-.49, -.16], [-.40, -.20], [-.29, .03]], .30, 0, seg(s, 12));
  const lining = place(block([.055, .79, .035]), { at: [0, -.06, .166] });
  const hook = torus(.045, .012, seg(s, 12), seg(s, 3), 250).translate(0, .45, 0);
  return sfFit([part(s.color, body), part(extra(s, 0, "#4a4f5a"), lining, hook)], s);
};

export const shoulderBag: Shape = (s) => {
  const body = place(sfPad(s, .90, .49, .78), { at: [0, -.24, 0], turn: [0, 0, -4] });
  const strap = torus(.235, .026, seg(s, 12), seg(s, 3)).scale(1.35, 1.4, .65).translate(0, .17, -.08);
  return sfFit([part(s.color, body), part(extra(s, 0, "#4a3a2e"), strap)], s);
};

/**
 * A level ring round a shoe, `y` above the sole's top, from the back of the heel at x = xb to the tip of the toe at
 * x = xf, `a` half wide across z. `foot` (0..1) makes it foot-shaped rather than oval: the heel end narrower and the
 * toe turned in towards the inner side. `tilt` lifts the heel end of the ring (a collar higher at the back), `dip`
 * lowers its two sides (a collar cut lower under the ankle bones).
 */
interface ShoeRing { y: number; xb: number; xf: number; a: number; foot?: number; tilt?: number; dip?: number }

/** A ShoeRing's points, `k` of them anticlockwise from above starting at the toe; `side` (+1 / -1) is the inner side's z. */
function sgRing(r: ShoeRing, k: number, side: number): THREE.Vector3[] {
  const xc = (r.xb + r.xf) / 2;
  const hl = (r.xf - r.xb) / 2;
  const foot = r.foot ?? 0;
  const tilt = r.tilt ?? 0;
  const dip = r.dip ?? 0;
  const pw = 2 / 2.4; // a superellipse just squarer than an ellipse: round toe and heel, fuller sides
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < k; i++) {
    const t = (-i / k) * Math.PI * 2;
    const c = Math.cos(t);
    const sn = Math.sin(t);
    const u = Math.sign(c) * Math.abs(c) ** pw;
    const w = Math.sign(sn) * Math.abs(sn) ** pw;
    const z = r.a * w * (1 - foot * 0.16 * (1 - u) / 2) + side * foot * 0.2 * r.a * Math.max(0, u) ** 2;
    out.push(new THREE.Vector3(xc + hl * u, r.y + tilt * (1 - u) / 2 - dip * w * w, z));
  }
  return out;
}

export type Footwear = "shoe" | "ankle" | "welly";

/**
 * One piece of footwear, side on: its toe along +x, the back of its heel near x = 0, standing on y = 0, centred
 * across z, `side` (+1 / -1) the z of its inner side (so a pair is a left and a right), `k` points round each ring.
 * A low shoe (about 0.26 m long, 0.09 high: a toe cap, a vamp, a collar cut low at the sides, a thin wedge sole, lace
 * bars), an ankle boot (0.27 m, 0.2 high: the shaft leans a little forward, a low heel block, a lace bar) or a short
 * welly (0.27 m, 0.32 high: a round toe, a slim shaft flaring a little to a rolled rim). Cheap on purpose (a hall has
 * a dozen of these under a tight triangle cap): the upper is one loft of four to six level rings, the sole a band
 * sharing the upper's bottom ring, and the opening a dark cap across the collar (`trim`, with the lace bars) rather
 * than a modelled inside; the undersides, which sit on a floor or a shelf, are left open.
 */
export function footwear(s: ShapeInput, kind: Footwear, side: number, k: number): { upper: THREE.BufferGeometry; sole: THREE.BufferGeometry[]; trim: THREE.BufferGeometry[] } {
  const full = s.detail >= 1;
  let rings: ShoeRing[];
  let soleT = 0.01; // the sole's thickness at the toe
  let heelH = 0; // a heel block under the heel
  let wedge = 0; // or the sole thickening towards the heel
  // Lace bars across the front, between the front points of two rings (at these fractions of the way), this wide.
  let laces: { lo: ShoeRing; hi: ShoeRing; at: number[]; w: number } | null = null;
  if (kind === "shoe") {
    const L = 0.26;
    wedge = 0.012;
    // The collar: high at the throat and the heel tab, cut low at the sides.
    const collar: ShoeRing = { y: 0.074, xb: 0.004, xf: 0.15, a: 0.034, foot: 0.5, tilt: 0.006, dip: 0.02 };
    const vamp: ShoeRing = { y: 0.064, xb: 0.003, xf: 0.2, a: 0.039, foot: 0.8, tilt: 0.004, dip: 0.016 };
    laces = { lo: vamp, hi: collar, at: full ? [0.35, 0.7] : [0.5], w: 0.032 };
    rings = [
      { y: 0, xb: 0.004, xf: L - 0.003, a: 0.043, foot: 1 },
      { y: 0.036, xb: 0, xf: L - 0.024, a: 0.043, foot: 1 }, // the toe cap
      vamp, collar,
    ];
  } else if (kind === "ankle") {
    const L = 0.27;
    const lean = 0.02;
    heelH = 0.022;
    const top: ShoeRing = { y: 0.165, xb: 0.012 + lean, xf: 0.118 + lean, a: 0.041, tilt: 0.008 };
    const instep: ShoeRing = { y: 0.105, xb: 0.008, xf: 0.14, a: 0.039, foot: 0.3 }; // into the shaft
    if (full) laces = { lo: instep, hi: top, at: [0.45], w: 0.046 };
    rings = [
      { y: 0, xb: 0.002, xf: L - 0.003, a: 0.045, foot: 1 },
      { y: 0.046, xb: 0, xf: L - 0.016, a: 0.045, foot: 1 }, // the toe cap
      { y: 0.08, xb: 0.004, xf: 0.21, a: 0.042, foot: 0.7 }, // the vamp
      instep, top,
    ];
  } else {
    const L = 0.27;
    soleT = 0.012;
    wedge = 0.01;
    const top: ShoeRing = { y: 0.285, xb: 0.01, xf: 0.132, a: 0.048 };
    rings = [
      { y: 0, xb: 0.004, xf: L - 0.003, a: 0.046, foot: 1 },
      { y: 0.045, xb: 0, xf: L - 0.014, a: 0.047, foot: 1 }, // a tall round toe
      { y: 0.085, xb: 0.002, xf: 0.2, a: 0.044, foot: 0.6 },
      { y: 0.135, xb: 0.008, xf: 0.125, a: 0.041 }, // the ankle, narrowest
      top, { ...top, y: top.y + 0.012, xb: top.xb - 0.006, xf: top.xf + 0.006, a: top.a + 0.006 }, // the rolled rim
    ];
  }
  // The heel is lifted by the heel block (or the wedge): everything over the heel rises, nothing over the ball does.
  const lift = (x: number): number => Math.min(1, Math.max(0, (0.17 - x) / 0.085));
  const raise = (g: THREE.BufferGeometry, by: (x: number, y: number) => number): THREE.BufferGeometry => {
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + by(p.getX(i), p.getY(i)));
    g.computeVertexNormals();
    return g;
  };
  const up = (x: number) => (heelH + wedge) * lift(x);
  const pts = rings.map((r) => sgRing({ ...r, y: r.y + soleT }, k, side));
  const upper = raise(loft(pts), up);
  // The sole: a band from a tread a little proud of the upper up to the upper's own bottom ring (no seam to see into).
  const foot0 = rings[0];
  const tread: ShoeRing = { y: 0, xb: foot0.xb - 0.005, xf: foot0.xf + 0.004, a: foot0.a + 0.004, foot: 1 };
  const soles = [raise(loft([sgRing(tread, k, side), pts[0].map((p) => p.clone())]), (x, y) => heelH * lift(x) + (y > soleT / 2 ? wedge * lift(x) : 0))];
  if (heelH) {
    // The heel block: four sides of a box under the heel, its top inside the sole.
    const [x0, x1, z] = [tread.xb + 0.01, 0.075, tread.a * 0.62];
    const rect = (y: number) => [v3(x1, y, z), v3(x1, y, -z), v3(x0, y, -z), v3(x0, y, z)];
    soles.push(loft([rect(0), rect(heelH + 0.002)]));
  }
  // The opening: a cap across the collar in the trim's dark, read as the inside.
  const trim: THREE.BufferGeometry[] = [raise(capRing(pts[pts.length - 1].map((p) => p.clone()), v3(0, 1, 0)), up)];
  if (laces) {
    // Bars centred on the line down the front, so they stand half proud of it.
    const { lo, hi, at, w } = laces;
    for (const f of at) {
      const x = lo.xf + (hi.xf - lo.xf) * f;
      const y = lo.y + (hi.y - lo.y) * f;
      trim.push(raise(block([0.012, 0.007, w]).translate(x, y + soleT - 0.001, 0), up));
    }
  }
  return { upper, sole: soles, trim };
}

/**
 * A pair of shoes side by side, toes along +z, the left and right mirrored and toed out a little: low shoes, or
 * ankle boots when the box is taller than 0.2 m. The upper is `color`, the soles and lace bars colors[0].
 */
export const shoePair: Shape = (s) => {
  const boots = s.size[1] > .20;
  const upper: THREE.BufferGeometry[] = [];
  const soles: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1; // the left shoe's inner side faces +x
    const f = footwear(s, boots ? "ankle" : "shoe", side, boots ? seg(s, 10, 5) : seg(s, 12, 6));
    const L = boots ? .27 : .26;
    const out = side * (.10 + (s.rand() - .5) * .04);
    const nudge = (s.rand() - .5) * .01;
    // Toe to +z, centred on its length, toed out, and set either side of the middle.
    for (const g of [f.upper, ...f.sole, ...f.trim]) g.translate(-L / 2, 0, 0).rotateY(-Math.PI / 2 + out).translate(side * .056, 0, nudge);
    upper.push(f.upper);
    soles.push(...f.sole, ...f.trim);
  }
  return sfFit([part(s.color, ...upper), part(extra(s, 0, "#efe6d0"), ...soles)], s);
};

export const fabricRolls: Shape = (s) => {
  const colors = [s.color, extra(s, 0, "#efe6d0")];
  const parts: Part[] = [];
  for (let i = 0; i < 2; i++) {
    const r = i === 0 ? .22 : .19;
    const roll = lathe([[r * .15, -.45], [r, -.45], [r, .45], [r * .15, .45], [r * .15, -.45]], seg(s, 12));
    roll.rotateZ(Math.PI / 2).translate(0, i === 0 ? -.03 : -.06, i === 0 ? -.23 : .23);
    parts.push(part(colors[i], roll));
  }
  return sfFit(parts, s);
};

export const towelStack: Shape = (s) => {
  const colors = [s.color, extra(s, 0, "#efe6d0"), extra(s, 1, "#929c73")];
  return sfFit(colors.map((color, i) => part(color, place(sfPad(s, .92 - i * .035, .25, .86), { at: [(i - 1) * .025, -.32 + i * .31, 0] }))), s);
};

export const SOFT_GOODS: Record<string, Shape> = {
  "cushion-tower": cushionTower,
  "scatter-cushion": cushion,
  "folded-blanket": foldedBlanket,
  "laundry-basket": laundryBasket,
  "apron-rail": apronRail,
  "coat-hook": coatHook,
  "shoulder-bag": shoulderBag,
  "shoe-pair": shoePair,
  "fabric-rolls": fabricRolls,
  "towel-stack": towelStack,
};
