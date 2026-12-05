import * as THREE from "three";
import { softRibbon } from "./soft-ribbon";
import { EARLY } from "./early";
import { barePart, block, extra, extrude, part, rod, seg, v3, type Shape, type ShapeInput } from "./model";

// Door hardware: hinges (whole, single leaf, torn out), burst strike plates, the padded basement door.

const STEEL = "#9aa0a6";
const TORN_WOOD = "#e8d3a6";

/** A colour a little darker (k < 1) or lighter. */
function tone(hex: string, k: number): string {
  return `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
}

/**
 * A boot's print in the xy plane, toe up (+y), `len` long, its face towards +z standing `t` proud of z = 0: the
 * smear of the sole and, darker, the lugs of the tread (chevrons across the forefoot, blocks on the heel). Centred.
 */
function printParts(s: ShapeInput, len: number, t: number): { smear: THREE.BufferGeometry[]; lugs: THREE.BufferGeometry[] } {
  const k = len / 0.3;
  const n = seg(s, 14, 8);
  const oval = (cx: number, cy: number, rx: number, ry: number): THREE.BufferGeometry => {
    const pts: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    return extrude(pts, t * 0.5).translate(0, 0, t * 0.25);
  };
  const smear = [oval(0, 0.055 * k, 0.05 * k, 0.088 * k), oval(0, -0.098 * k, 0.04 * k, 0.046 * k)];
  const lugs: THREE.BufferGeometry[] = [];
  // Forefoot: rows of chevrons, each two blocks meeting at the middle.
  for (let r = 0; r < 5; r++) {
    const y = (-0.012 + r * 0.03) * k;
    const half = (0.038 - Math.abs(r - 2) * 0.006) * k;
    for (const sd of [-1, 1]) {
      lugs.push(block([half, 0.016 * k, t]).rotateZ(sd * 0.45).translate(sd * half * 0.5, y, t / 2));
    }
  }
  // Heel: four square blocks.
  for (const [x, y] of [[-0.016, -0.08], [0.016, -0.08], [-0.016, -0.114], [0.016, -0.114]]) {
    lugs.push(block([0.022 * k, 0.022 * k, t]).translate(x * k, y * k, t / 2));
  }
  return { smear, lugs };
}

/** The mud a print is made of: the smear (the prop's colour) and the lugs, darker. Neither inked (a line would ring them). */
function printColors(s: ShapeInput): [string, string] {
  return [s.color, extra(s, 0, tone(s.color, 0.55))];
}

/**
 * A butt hinge, its pin along y at the origin: two leaves `leaf` wide, the first along -x from the pin, the second
 * that turned `open` degrees about the pin (as Object3D.rotateY; 180: laid flat along +x); knuckles up the pin, a pin
 * head top and bottom.
 */
function butt(H: number, leaf: number, open: number, sides: number): THREE.BufferGeometry[] {
  const T = 0.003;
  const r = 0.007;
  const a = block([leaf, H, T]).translate(-leaf / 2 - r * 0.6, 0, 0);
  const b = block([leaf, H, T]).translate(-leaf / 2 - r * 0.6, 0, 0).rotateY((open * Math.PI) / 180);
  const knuckles: THREE.BufferGeometry[] = [];
  const kn = 5;
  for (let i = 0; i < kn; i++) {
    const y0 = -H / 2 + (i * H) / kn + 0.001;
    const y1 = -H / 2 + ((i + 1) * H) / kn - 0.001;
    knuckles.push(rod(v3(0, y0, 0), v3(0, y1, 0), r, r, sides));
  }
  const pin = [H / 2 + 0.004, -H / 2 - 0.004].map((y) => rod(v3(0, y - 0.003, 0), v3(0, y + 0.003, 0), r * 0.8, r * 0.8, sides));
  return [a, b, ...knuckles, ...pin];
}

/** Screws: little domed heads at the given [x, y] on a face at z, facing +z. */
function screws(at: [number, number][], z: number, sides: number): THREE.BufferGeometry[] {
  return at.map(([x, y]) => rod(v3(x, y, z), v3(x, y, z + 0.003), 0.004, 0.003, sides));
}

/**
 * Splinters: thin pale slivers torn up off a face at z = 0 (facing +z), from around [x, y], `len` long, curling out.
 */
function slivers(s: ShapeInput, x: number, y: number, len: number, count: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const l = len * (0.5 + s.rand() * 0.6);
    const g = block([0.006 + s.rand() * 0.008, l, 0.003]).translate(0, l / 2, 0);
    g.rotateX(-0.35 - s.rand() * 0.6);
    g.rotateZ((s.rand() - 0.5) * 1.6);
    out.push(g.translate(x + (s.rand() - 0.5) * 0.04, y + (s.rand() - 0.5) * len, 0.002));
  }
  return out;
}

/** Degrees the tilted wardrobe is pitched (as WARDROBE_PITCH in deposit.ts). */
const WARDROBE_PITCH = 8;

export const FITTINGS: Record<string, Shape> = {
  /**
   * A muddy boot print lying flat (thin in y), toe towards -z: the smear of the sole and the darker lugs of its tread
   * (colors[0]). Turn the prop to point the toe. Never inked.
   */
  "boot-print": (s) => {
    const [X, Y, Z] = s.size;
    const { smear, lugs } = printParts(s, Z, Math.max(0.001, Y));
    const [mud, dark] = printColors(s);
    const lay = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateX(-Math.PI / 2).translate(0, -Y / 2, 0).scale(X / (0.1 * (Z / 0.3)), 1, 1);
    return [barePart(mud, ...smear.map(lay)), barePart(dark, ...lugs.map(lay))];
  },

  /**
   * A panelled door off its lower hinge (thin along z; its width along x, the hinge edge at -x, the knob at +x): the
   * door itself (as "door-panel"), on its hinge edge the leaf of the top hinge, and at the bottom the whole lower hinge
   * still screwed to the door, its other leaf wrenched open with the screws that tore out of the frame sticking up from
   * it and splinters of the frame still on them; on its -z face, a muddy boot print with a lug tread (colors[1]). The
   * prop's `cant` tilts all of it in its own plane.
   */
  "door-hung": (s) => {
    const [W, H, T] = s.size;
    const door = EARLY["door-panel"]({ ...s, size: [W, H, T], colors: s.colors.slice(0, 1) });
    const sides = seg(s, 8, 5);
    const edge = -W / 2;
    // Top hinge: the door's leaf on the -z face by the edge; the knuckles stand just off the edge (the rest is on the frame).
    const top = block([0.045, 0.1, 0.003]).translate(edge + 0.024, H / 2 - 0.17, -T / 2 - 0.0015);
    const topScrews = screws([[edge + 0.014, H / 2 - 0.2], [edge + 0.03, H / 2 - 0.14]], 0, sides).map((g) => g.rotateY(Math.PI).translate(0, 0, -T / 2 - 0.003));
    // Lower hinge: whole, its frame leaf wrenched out towards -x and -z, screws in it.
    const low = butt(0.1, 0.045, 125, sides).map((g) => g.rotateY(Math.PI).translate(edge - 0.004, -H / 2 + 0.26, -T / 2 + 0.002));
    const tornScrews = [0.02, -0.02].map((dy) => rod(v3(0, 0, 0), v3(0, 0, -0.03), 0.0025, 0.0025, 4)
      .translate(-0.03, dy, 0).rotateY(-0.95).translate(edge - 0.004, -H / 2 + 0.26, -T / 2 - 0.01));
    const wood = slivers(s, 0, 0, 0.05, 3).map((g) => g.rotateY(-0.95 + Math.PI / 2).translate(edge - 0.04, -H / 2 + 0.26, -T / 2 - 0.03));
    // The boot print, on the -z face, a little below the middle, toe up and a little askew.
    const { smear, lugs } = printParts(s, 0.34, 0.002);
    const onFace = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateZ(0.12).rotateY(Math.PI).translate(0.03, -0.08, -T / 2 - 0.0035);
    const [mud, dark] = printColors({ ...s, color: extra(s, 1, "#5a4632"), colors: s.colors.slice(2) });
    return [
      ...door,
      part(STEEL, top, ...topScrews, ...low, ...tornScrews),
      part(TORN_WOOD, ...wood),
      barePart(mud, ...smear.map(onFace)),
      barePart(dark, ...lugs.map(onFace)),
    ];
  },

  /**
   * A butt hinge on a frame, whole (the door still on it): the frame's leaf flat on the box's +z face, running +x from
   * the knuckles and pin at the box's -x edge; the door's leaf going off towards -x, a little out from the face. Thin
   * in z; tall in y.
   */
  hinge: (s) => {
    const [X, Y, Z] = s.size;
    const sides = seg(s, 8, 5);
    const leaf = Math.min(0.045, X * 0.45);
    const g = butt(Y * 0.9, leaf, 200, sides).map((q) => q.rotateY(Math.PI).translate(-X / 2 + 0.008, 0, Z / 2 - 0.004));
    return [part(s.color, ...g, ...screws([[-X / 2 + 0.03, Y * 0.25], [-X / 2 + 0.03, -Y * 0.25]], Z / 2 - 0.004, sides))];
  },

  /**
   * Where a hinge was torn out of a frame (the box's +z face): the bare rebate it sat in, darker, its screw holes, and
   * splinters of the frame (colors[0]) curling out of the face round it. Thin in z.
   */
  "hinge-torn": (s) => {
    const [X, Y, Z] = s.size;
    const rebate = block([X * 0.55, Y * 0.5, 0.004]).translate(0, 0, Z / 2 - 0.004);
    const holes = [-1, 1].map((k) => rod(v3(0, 0, Z / 2 - 0.001), v3(0, 0, Z / 2 + 0.001), 0.005, 0.005, seg(s, 8, 5)).translate(0, k * Y * 0.15, 0));
    const wood = slivers(s, 0, 0, Y * 0.35, 6).map((g) => g.translate(0, 0, Z / 2));
    return [part(tone(s.color, 0.62), rebate), barePart("#2a221a", ...holes), part(extra(s, 0, TORN_WOOD), ...wood)];
  },

  /**
   * A strike plate burst out of a frame's face (the box's +z): the plate bent out of its rebate, hanging on one screw,
   * a pale torn gouge where the latch went through, and splinters (colors[0]). Thin in z.
   */
  "strike-burst": (s) => {
    const [X, Y, Z] = s.size;
    const gouge = block([X * 0.45, Y * 0.55, 0.004]).translate(0, 0, Z / 2 - 0.003);
    const plate = block([X * 0.4, Y * 0.7, 0.003]).translate(0, -Y * 0.35, 0).rotateX(0.55).rotateZ(0.25).translate(X * 0.1, Y * 0.3, Z / 2 + 0.004);
    const wood = slivers(s, 0, 0, Y * 0.3, 5).map((g) => g.translate(0, 0, Z / 2));
    return [part(extra(s, 0, TORN_WOOD), gouge, ...wood), part(s.color, plate)];
  },

  /**
   * The lying wardrobe pitched about its middle, its foot end (+z) dropped and its top end (-z) up: one carrier has
   * let his end fall. (The game places what is fixed to it by the same pitch: WARDROBE_PITCH in deposit.ts.)
   */
  "wardrobe-tilted": (s) => {
    const parts = EARLY["wardrobe-lying"](s);
    for (const p of parts) p.geometry.rotateX(WARDROBE_PITCH * (Math.PI / 180));
    return parts;
  },

  /**
   * A flap of torn insect screen bent out from the edge of a hole: a thin ragged sheet hinged at the box's -x edge and
   * swung out towards -z, with loose torn strands along its free edge.
   */
  "screen-flap": (s) => {
    const [X, Y, Z] = s.size;
    const w = Math.hypot(X, Z) * 0.9;
    const open = Math.atan2(Z, X) * 0.9;
    const outline: [number, number][] = [
      [0, -Y / 2], [w * 0.8, -Y * 0.42], [w * 0.62, -Y * 0.18], [w, 0], [w * 0.7, Y * 0.2], [w * 0.86, Y * 0.44], [0, Y / 2],
    ];
    const g = extrude(outline, 0.003).rotateY(open).translate(-X / 2, 0, Z / 2);
    const strands = [-0.3, 0.05, 0.32].map((f, i) =>
      block([w * (0.18 + i * 0.05), 0.004, 0.003]).translate(w * (0.95 + i * 0.03), Y * f, 0).rotateY(open).translate(-X / 2, 0, Z / 2));
    return [part(s.color, g), part(tone(s.color, 0.78), ...strands)];
  },

  /**
   * A mattress being dragged: flat on the floor at its +z end, its -z end bent up in one soft curve (into the hands of
   * whoever hauls it), with ticking stripes along it (colors[0]). The box's height is the lifted end's height.
   */
  "mattress-dragged": (s) => {
    const [X, Y, Z] = s.size;
    const thick = Math.min(0.18, Y * 0.36);
    const rise = Y - thick;
    // The middle line's height at z (0 on the floor), and its slope: flat for the back half, then curving up.
    const lift = (z: number) => {
      const k = Math.max(0, ((Z / 2 - z) / Z - 0.45) / 0.55);
      return [rise * k * k, (rise * 2 * k) / (0.55 * Z)] as const;
    };
    // A box laid along z, bent along that line: each point moved up with it and turned with its slope.
    const bent = (g: THREE.BufferGeometry) => {
      const pos = g.getAttribute("position");
      for (let i = 0; i < pos.count; i++) {
        const [h, slope] = lift(pos.getZ(i));
        const a = Math.atan(slope);
        const y = pos.getY(i);
        pos.setXYZ(i, pos.getX(i), -Y / 2 + thick / 2 + h + y * Math.cos(a), pos.getZ(i) + y * Math.sin(a));
      }
      g.computeVertexNormals();
      return g;
    };
    const steps = seg(s, 20, 10);
    const path: [number,number,number][] = [0,.2,.45,.7,1].map(t=>{const z=(t-.5)*(Z-.02);return [0,-Y/2+thick/2+lift(z)[0],z];});
    const body = softRibbon(s,path,X-.02,thick,s.color,{steps:16});
    const stripes = [-3, -2, -1, 0, 1, 2, 3].map((j) =>
      bent(new THREE.BoxGeometry(0.03, 0.004, Z - 0.06, 1, 1, steps).translate(j * (X / 8.5), thick / 2 + 0.001, 0)));
    return [...body, barePart(extra(s, 0, "#9fb4cc"), ...stripes)];
  },
};
