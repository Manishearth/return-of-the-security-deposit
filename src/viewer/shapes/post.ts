import * as THREE from "three";
import { barePart, block, extra, part, roundBox, rod, seg, type Part, type Shape, type ShapeInput } from "./model";

// Post: envelopes, padded envelopes, rolled magazines, parcels, piles of them. Real sizes: a letter is 22 x 11 cm, a
// large letter 32 x 23, a padded envelope about 27 x 19. Stamps and franking are plain blocks of colour (never
// lettering, numbers or a picture), laid on the top face; the address on a lettered piece is the game's lettering, on
// a prop of its own (house.ts post()).

const WHITE = "#f4f1ea";
const MANILA = "#d9bf8c";
const STAMP = ["#a8473f", "#3f5e8c", "#4f7a4f", "#8a5a8a"];
const FRANK = "#c0453a";
const GLASSINE = "#cdd6d8";
const LINE = "#8f8a82";

/** A flat quad facing up, w (x) by d (z), turned `deg` about y, at (x, y, z). Two triangles. */
function flat(w: number, d: number, x: number, y: number, z: number, deg = 0): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  if (deg) g.rotateY((deg * Math.PI) / 180);
  return g.translate(x, y, z);
}

/** A point on a piece's top, given in the piece's own frame (u across, v along z), the piece turned `deg` about y. */
function onPiece(cx: number, cz: number, deg: number, u: number, v: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  // Three's rotateY by a: x' = x cos a + z sin a, z' = -x sin a + z cos a.
  return [cx + u * Math.cos(a) + v * Math.sin(a), cz - u * Math.sin(a) + v * Math.cos(a)];
}

/** Bits laid on a piece's top: stamps, franking, a window. Collected by colour, drawn bare (no outline). */
class Marks {
  private by = new Map<string, THREE.BufferGeometry[]>();
  add(color: string, g: THREE.BufferGeometry): void {
    const list = this.by.get(color) ?? [];
    list.push(g);
    this.by.set(color, list);
  }
  /** A stamp at (u, v) on a piece: a white border round a block of colour. */
  stamp(cx: number, y: number, cz: number, deg: number, u: number, v: number, color: string): void {
    const [x, z] = onPiece(cx, cz, deg, u, v);
    this.add(WHITE, flat(0.024, 0.028, x, y + 0.0006, z, deg));
    this.add(color, flat(0.019, 0.023, x, y + 0.0012, z, deg));
  }
  /** A franking block at (u, v): a red frame and three red bars beside it, nothing printed in it. */
  frank(cx: number, y: number, cz: number, deg: number, u: number, v: number): void {
    const at = (du: number, dv: number, w: number, d: number): void => {
      const [x, z] = onPiece(cx, cz, deg, u + du, v + dv);
      this.add(FRANK, flat(w, d, x, y + 0.0008, z, deg));
    };
    const [w, d, t] = [0.034, 0.024, 0.0025];
    at(0, -d / 2, w, t);
    at(0, d / 2, w, t);
    at(-w / 2, 0, t, d);
    at(w / 2, 0, t, d);
    for (const dv of [-0.007, 0, 0.007]) at(-w / 2 - 0.022, dv, 0.03, 0.0022);
  }
  /** An address window at (u, v): glassine, two grey lines showing through it. */
  window(cx: number, y: number, cz: number, deg: number, u: number, v: number): void {
    const [x, z] = onPiece(cx, cz, deg, u, v);
    this.add(GLASSINE, flat(0.09, 0.036, x, y + 0.0006, z, deg));
    for (const [dv, w] of [[-0.006, 0.06], [0.007, 0.045]] as const) {
      const [lx, lz] = onPiece(cx, cz, deg, u - 0.01 - (0.06 - w) / 2, v + dv);
      this.add(LINE, flat(w, 0.004, lx, y + 0.0011, lz, deg));
    }
  }
  parts(): Part[] {
    return [...this.by].map(([c, gs]) => barePart(c, ...gs));
  }
}

/** The kinds of flat post in a pile: width, depth, thickness, and whether it is an envelope (a stamp or franking). */
const FLATS: { w: number; d: number; t: number; color: (s: ShapeInput) => string; envelope: boolean }[] = [
  { w: 0.22, d: 0.11, t: 0.004, color: (s) => s.color, envelope: true }, // a letter
  { w: 0.229, d: 0.162, t: 0.005, color: (s) => extra(s, 0, MANILA), envelope: true }, // a C5 envelope
  { w: 0.22, d: 0.11, t: 0.004, color: (s) => s.color, envelope: true },
  { w: 0.3, d: 0.21, t: 0.008, color: (s) => extra(s, 1, "#7f93a8"), envelope: false }, // a magazine, a catalogue
  { w: 0.32, d: 0.23, t: 0.006, color: (s) => extra(s, 0, MANILA), envelope: true }, // a large letter
  { w: 0.21, d: 0.1, t: 0.003, color: (s) => extra(s, 2, "#e6d3c6"), envelope: true }, // a card in a coloured envelope
];

/**
 * An untidy pile of flat post filling the box: letters, envelopes, a magazine, real size, askew and overlapping, as
 * many as the box is tall. The top few carry a stamp or franking, and one a window. Box about 0.40 x 0.03 x 0.34
 * for a handful; taller for more. `color` the white envelopes; colors[0] manila, [1] a magazine, [2] a card's envelope.
 */
const pile: Shape = (s) => {
  const [W, H, D] = s.size;
  const r = s.rand;
  const n = Math.max(2, Math.min(22, Math.round(H / 0.0075)));
  const fits = FLATS.filter((f) => Math.min(f.w, f.d) <= Math.min(W, D) + 0.02);
  const picked = Array.from({ length: n }, (_, i) => fits[(Math.floor(r() * fits.length) + i) % fits.length]);
  const total = picked.reduce((t, f) => t + f.t, 0);
  const k = H / total;
  const body = new Map<string, THREE.BufferGeometry[]>();
  const marks = new Marks();
  let y = -H / 2;
  let windowed = false;
  picked.forEach((f, i) => {
    const t = f.t * k;
    // Askew: mostly within 35 degrees of the box's long way, now and then turned across it.
    const deg = (r() - 0.5) * 70 + (r() < 0.2 ? 90 : 0);
    const a = (deg * Math.PI) / 180;
    const ex = Math.abs(Math.cos(a)) * f.w + Math.abs(Math.sin(a)) * f.d;
    const ez = Math.abs(Math.sin(a)) * f.w + Math.abs(Math.cos(a)) * f.d;
    const cx = (r() - 0.5) * Math.max(0, W - ex);
    const cz = (r() - 0.5) * Math.max(0, D - ez);
    const color = f.color(s);
    const g = block([f.w, t, f.d]).rotateY(a).translate(cx, y + t / 2, cz);
    const list = body.get(color) ?? [];
    list.push(g);
    body.set(color, list);
    const top = y + t;
    // What shows: the top four.
    if (i >= n - 4 && f.envelope) {
      if (!windowed && f.w < 0.25 && i < n - 1) {
        marks.window(cx, top, cz, deg, -0.03, 0.012);
        marks.frank(cx, top, cz, deg, f.w / 2 - 0.03, -f.d / 2 + 0.022);
        windowed = true;
      } else if (f.w > 0.25) marks.frank(cx, top, cz, deg, f.w / 2 - 0.03, -f.d / 2 + 0.022);
      else marks.stamp(cx, top, cz, deg, f.w / 2 - 0.02, -f.d / 2 + 0.02, STAMP[Math.floor(r() * STAMP.length)]);
    }
    y = top;
  });
  return [...[...body].map(([c, gs]) => part(c, ...gs)), ...marks.parts()];
};

/**
 * One flat envelope, the box, with a stamp at its top right as the address reads (the -z edge is the top): for a
 * lettered piece the address is painted on the box's top and the stamp sits a hair above it. colors[0] the stamp.
 * Box 0.22 x 0.004 x 0.11.
 */
const envelope: Shape = (s) => {
  const [W, H, D] = s.size;
  const marks = new Marks();
  marks.stamp(0, H / 2 + 0.0015, 0, 0, W / 2 - 0.022, -D / 2 + 0.022, extra(s, 0, STAMP[0]));
  return [part(s.color, block(s.size)), ...marks.parts()];
};

/** As envelope, franked instead of stamped (a large letter, a mailshot). Box 0.32 x 0.005 x 0.23. */
const franked: Shape = (s) => {
  const [W, H, D] = s.size;
  const marks = new Marks();
  marks.frank(0, H / 2 + 0.0015, 0, 0, W / 2 - 0.03, -D / 2 + 0.024);
  return [part(s.color, block(s.size)), ...marks.parts()];
};

/**
 * A padded envelope lying flat, its top flat for a label: soft edges, the sealed flap a band across its -x end in
 * colors[0], franking at its top right (+x, -z). Box 0.27 x 0.022 x 0.19.
 */
const padded: Shape = (s) => {
  const [W, H, D] = s.size;
  const r = Math.min(H * 0.45, 0.01);
  const marks = new Marks();
  marks.frank(0, H / 2, 0, 0, W / 2 - 0.035, -D / 2 + 0.03);
  const flap = flat(0.045, D - 2 * r, -W / 2 + r + 0.0225, H / 2 + 0.0006, 0);
  return [part(s.color, roundBox(s.size, r, seg(s, 2, 1))), part(extra(s, 0, "#c9ad78"), flap), ...marks.parts()];
};

/**
 * A small parcel: a cardboard box, a strip of tape along its top and down both ends (colors[0]), franking at its top
 * right (+x, -z). Its top is flat for a label. Box 0.30 x 0.12 x 0.22.
 */
const parcel: Shape = (s) => {
  const [W, H, D] = s.size;
  const tape = 0.05;
  const e = 0.0008;
  const marks = new Marks();
  marks.frank(0, H / 2, 0, 0, W / 2 - 0.035, -D / 2 + 0.03);
  const strips = [
    flat(W, tape, 0, H / 2 + e, 0),
    new THREE.PlaneGeometry(tape, H).rotateY(Math.PI / 2).translate(W / 2 + e, 0, 0),
    new THREE.PlaneGeometry(tape, H).rotateY(-Math.PI / 2).translate(-W / 2 - e, 0, 0),
  ];
  return [part(s.color, roundBox(s.size, Math.min(0.004, H / 4), 1)), part(extra(s, 0, "#b48a52"), ...strips), ...marks.parts()];
};

/**
 * A magazine rolled up in its paper wrapper, lying along the box's x: the roll in `color`, the wrapper round its
 * middle in colors[0]. Box 0.30 x 0.07 x 0.07.
 */
const roll: Shape = (s) => {
  const [W, H, D] = s.size;
  const n = seg(s, 12, 6);
  const g = rod([-W / 2, 0, 0], [W / 2, 0, 0], 0.5, 0.5, n);
  g.scale(1, H, D);
  const band = rod([-W * 0.2, 0, 0], [W * 0.2, 0, 0], 0.5, 0.5, n, true);
  band.scale(1, H * 1.04, D * 1.04);
  return [part(s.color, g), part(extra(s, 0, "#efe8d8"), band)];
};

export const POST: Record<string, Shape> = {
  "post-pile": pile,
  envelope,
  "envelope-franked": franked,
  "padded-envelope": padded,
  "parcel-small": parcel,
  "post-roll": roll,
};
