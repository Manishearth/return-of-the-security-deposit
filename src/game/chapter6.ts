import type { BodyPart, Figure, Moment, Prop, Room, Vec3 } from "./types";
import { BASEMENT, CREAM, GLASS, HOUSE, INK, PAPER, ROOMS, SKIN, STEEL, WOOD, agreementsPoster, b, chain, fig, handOf, houseFixtures, limb, pergola, sticker, strung, vantages } from "./house";
import { LETTER, openPaddedDoor } from "./present";
import { fenceDown } from "./chapter5";
import { box, floorArea, seenIn, walkIn } from "./reach";

// Chapter 6 (moment 13, move-out, the front lawn, the drive and the street)
// and the epilogue (moment 14, the basement), from docs/design.md draft 6.
// Each moment shows its "Facts" and nothing else beyond the house and plain
// furniture. Lettering and stickers are only those the Facts list.
//
// 13. The estate car (Johanne at the wheel) has reversed down the drive over the
// wardrobe Jules has just pushed off the truck's tailgate, and into the west
// gatepost, whose top is still falling. The truck stands on the front lawn,
// nose west, tailgate to the drive. The hatchback, the small car and the camper
// van are at the kerb, on a stretch of street that is walkable in this moment
// only. Every vehicle stands with its doors open; there is no glass, so what is
// inside is seen through the door gaps and window openings.
//
// 14. The basement, two days after move-out: Ignacio drilling the brass plate
// to the south wall, where the drill holes are in the present day. A desk against the west wall carries the deposit
// envelopes, the instruction letter and the HOLD tray; the house agreements
// hang on the north wall. The padded door stands open as it does in the
// present day once the epilogue is open.

const DEG = Math.PI / 180;
const BRICK = "#9a6a52";
const WARDROBE = "#9b7b55";
const CHAR = "#2e2620";
const PIP_GREY = "#8E8C88";
const CARDBOARD = "#b89466";
const BRASS = "#e5bf58";
const TYRE = "#1f1f1f";
const TRIM = "#3a3a3a";
const SEAT = "#4a4a4a";
const TEAL = "#1B6B72";
const MUSTARD = "#CC9416";
const NAVY = "#1D2A50";
const PINK = "#F0A3C0";
const STREET = -0.148; // the street, a step down from the pavement

/** A point `[u, y, w]` in the frame of something centred on `c` and turned `deg` clockwise (as Prop.turn). */
const turned = (c: Vec3, deg: number, [u, y, w]: Vec3): Vec3 => {
  const t = deg * DEG;
  return [c[0] + u * Math.cos(t) - w * Math.sin(t), y, c[2] + u * Math.sin(t) + w * Math.cos(t)];
};

/** A point relative to a figure at `p` facing `heading`: `fwd` ahead, `y` up, `right` to its right. */
const near = (p: Vec3, heading: number, [fwd, y, right]: Vec3): Vec3 => turned(p, heading - 90, [fwd, y, right]);

/** A box of `size` centred on `p`. */
const at = (id: string, p: Vec3, size: Vec3, color?: string, more: Partial<Prop> = {}): Prop =>
  ({ id, position: p, size, color, ...more });

/** An arm: sleeve cubes from shoulder to wrist, and a hand. */
const arm = (id: string, from: Vec3, to: Vec3, color: string, n: number, hand: BodyPart): Prop[] => limb([
  ...chain(id, from, to, n, 0.07, [color]),
  b(`${id}-hand`, [to[0] - 0.04, to[1] - 0.04, to[2] - 0.04], [to[0] + 0.04, to[1] + 0.04, to[2] + 0.04], SKIN),
], hand);

// ---------------------------------------------------------------- vehicles

/**
 * A vehicle's own frame: `u` forward from its centre, `w` to its right, `y`
 * up from the ground it stands on. Parts are boxes in that frame.
 */
interface Frame {
  id: string;
  /** Centre in plan; [1] is the ground under it. */
  c: Vec3;
  /** Degrees clockwise from north that the nose points. */
  heading: number;
  L: number;
  W: number;
  color: string;
}

function framer(v: Frame) {
  const t = v.heading - 90;
  const P = (u: number, y: number, w: number): Vec3 => turned([v.c[0], 0, v.c[2]], t, [u, v.c[1] + y, w]);
  const part = (name: string, u0: number, u1: number, y0: number, y1: number, w0: number, w1: number, color = v.color, more: Partial<Prop> = {}): Prop =>
    at(`${v.id}-${name}`, P((u0 + u1) / 2, (y0 + y1) / 2, (w0 + w1) / 2), [Math.abs(u1 - u0), Math.abs(y1 - y0), Math.abs(w1 - w0)], color, { turn: t, ...more });
  /**
   * A door hinged at its front edge at `hinge` on one side (+1 right, -1
   * left), swung out by `open` degrees. Its outer face is the slab's
   * positive local z, so `oneSide` lettering lands on the outside.
   */
  const door = (name: string, hinge: number, side: 1 | -1, len: number, y0: number, y1: number, open: number, color = v.color, more: Partial<Prop> = {}): Prop => {
    const a = open * DEG;
    const u = hinge - (len / 2) * Math.cos(a);
    const w = side * (v.W / 2 + (len / 2) * Math.sin(a));
    return at(`${v.id}-${name}`, P(u, (y0 + y1) / 2, w), [len, y1 - y0, 0.05], color, { turn: t - side * open + (side < 0 ? 180 : 0), ...more });
  };
  return { P, part, door, t };
}

type DoorName = "fl" | "fr" | "rl" | "rr";

/**
 * A car with no glass: wheels, floor, bonnet, dashboard, roof on pillars,
 * seats, a low tailgate and a load space behind the rear seat. Doors in
 * `open` stand open; the rest are shut.
 */
function car(v: Frame & { H: number; open: DoorName[]; crushed?: boolean }): { props: Prop[]; P: (u: number, y: number, w: number) => Vec3; seat: { front: number; rear: number; top: number } } {
  const { part, door, P } = framer(v);
  const L2 = v.L / 2;
  const W2 = v.W / 2;
  const H = v.H;
  const out: Prop[] = [];
  for (const su of [1, -1]) {
    for (const sw of [1, -1]) {
      out.push(part(`wheel-${su}-${sw}`, su * (L2 - 0.95), su * (L2 - 0.35), 0, 0.6, sw * (W2 - 0.24), sw * (W2 - 0.02), TYRE, { shape: "wheel" }));
    }
  }
  out.push(
    part("floor", -L2 + 0.05, L2 - 0.05, 0.3, 0.42, -W2, W2, TRIM, { shape: "packed-board" }),
    part("bonnet", L2 - 0.95, L2, 0.42, 0.92, -W2, W2, v.color, { shape: "car-front" }),
    part("dash", L2 - 1.2, L2 - 0.95, 0.42, 1.0, -W2 + 0.05, W2 - 0.05, "#2e2e2e", { shape: "packed-board" }),
    part("roof", -L2 + 0.12, L2 - 1.1, H - 0.06, H, -W2, W2, v.color, { shape: "car-roof" }),
    part("tailgate", -L2, -L2 + 0.06, 0.42, 0.75, -W2, W2, v.color, { shape: v.crushed ? "car-tail-crushed" : "car-tail" }),
    // Front seats, the rear bench, their backs.
    part("seat-r", L2 - 2.0, L2 - 1.5, 0.42, 0.52, 0.12, W2 - 0.1, SEAT, { shape: "cushion" }),
    part("seat-l", L2 - 2.0, L2 - 1.5, 0.42, 0.52, -W2 + 0.1, -0.12, SEAT, { shape: "cushion" }),
    part("seatback-r", L2 - 2.12, L2 - 2.0, 0.52, 1.12, 0.12, W2 - 0.1, SEAT, { shape: "seat-back" }),
    part("seatback-l", L2 - 2.12, L2 - 2.0, 0.52, 1.12, -W2 + 0.1, -0.12, SEAT, { shape: "seat-back" }),
    part("bench", L2 - 2.9, L2 - 2.35, 0.42, 0.55, -W2 + 0.1, W2 - 0.1, SEAT, { shape: "cushion" }),
    part("bench-back", L2 - 3.02, L2 - 2.9, 0.55, 1.08, -W2 + 0.1, W2 - 0.1, SEAT, { shape: "seat-back" }),
  );
  for (const sw of [1, -1]) {
    const s = sw > 0 ? "r" : "l";
    out.push(
      part(`a-pillar-${s}`, L2 - 1.2, L2 - 1.1, 0.92, H, sw * (W2 - 0.06), sw * W2, v.color, { shape: "car-a-pillar" }),
      part(`b-pillar-${s}`, L2 - 2.15, L2 - 2.08, 0.42, H, sw * (W2 - 0.06), sw * W2, v.color, { shape: "packed-board" }),
      part(`c-pillar-${s}`, -L2 + 0.04, -L2 + 0.16, 0.42, H, sw * (W2 - 0.06), sw * W2, v.color, { shape: "pillar-raked-fwd" }),
      part(`rocker-${s}`, L2 - 3.1, L2 - 1.0, 0.3, 0.45, sw * (W2 - 0.06), sw * W2, v.color, { shape: "packed-board" }),
      // Behind the rear door: the rear quarter, low, so the load space shows through the side window.
      part(`quarter-${s}`, -L2 + 0.04, L2 - 3.05, 0.42, 0.75, sw * (W2 - 0.06), sw * W2, v.color, { shape: v.crushed && sw < 0 ? "car-quarter-crushed" : "car-quarter" }),
    );
    for (const [d, hinge, len] of [["f", L2 - 1.05, 0.95], ["r", L2 - 2.1, 0.9]] as const) {
      const name = `${d}${s}` as DoorName;
      if (v.open.includes(name)) out.push(door(`door-${name}`, hinge, sw as 1 | -1, len, 0.35, 1.0, sw > 0 ? 62 : 68, v.color, { shape: "car-door" }));
      else out.push(part(`door-${name}`, hinge - len, hinge, 0.35, 1.0, sw * (W2 - 0.05), sw * W2, v.color, { shape: "car-door" }));
    }
  }
  return { props: out, P, seat: { front: L2 - 1.75, rear: L2 - 2.62, top: 0.52 } };
}

// ---- 13: the vehicles, and what is in each ----

const ESTATE: Frame & { H: number; open: DoorName[]; crushed?: boolean } = {
  id: "estate", c: [10.52, 0, 13.6], heading: 0, L: 4.7, W: 1.8, H: 1.6, color: "#5f6e7a", open: ["fl", "fr", "rl"], crushed: true,
};
const estate = car(ESTATE);
/** Johanne at the wheel (right-hand drive), in her cap, looking straight ahead. */
const JOHANNE13 = estate.P(estate.seat.front, estate.seat.top, 0.45);

/** The photo-booth strip: three frames of the braid figure and the low-bun figure, kissing. Drawn larger than life. */
function photoStrip(c: Vec3): Prop[] {
  // Faces south, into the car.
  const z = c[2] + 0.002;
  const out: Prop[] = [at("photo-strip", c, [0.16, 0.34, 0.004], "#f4f2ee")];
  const px = (id: string, x: number, y: number, w: number, h: number, color: string, dz = 0.004): Prop =>
    at(`photo-${id}`, [c[0] + x, c[1] + y, z + dz], [w, h, 0.002], color);
  [0.1, 0, -0.1].forEach((dy, i) => {
    out.push(
      px(`bg-${i}`, 0, dy, 0.086, 0.086, "#c9c4bc", 0.001),
      // Left: the braid figure, facing right.
      px(`a-shoulders-${i}`, -0.022, dy - 0.03, 0.04, 0.024, "#D63B3B"),
      px(`a-head-${i}`, -0.012, dy + 0.005, 0.022, 0.03, "#d9b38c"),
      px(`a-hair-${i}`, -0.016, dy + 0.024, 0.026, 0.012, "#2e221b"),
      px(`a-braid-${i}`, -0.028, dy - 0.012, 0.008, 0.05, "#2e221b"),
      // Right: the low-bun figure, facing left, kissing her.
      px(`b-shoulders-${i}`, 0.022, dy - 0.03, 0.04, 0.024, "#93C6EE"),
      px(`b-head-${i}`, 0.012, dy + 0.005, 0.022, 0.03, "#d9b38c"),
      px(`b-hair-${i}`, 0.016, dy + 0.024, 0.026, 0.012, "#d9c27a"),
      px(`b-bun-${i}`, 0.03, dy - 0.004, 0.012, 0.012, "#d9c27a"),
    );
  });
  // Swing the passenger visor towards the open door: the pictures face the driveway.
  return out.slice(0,1).map(p => ({ ...p, text: " ", position: [c[0] - (p.position[2]-c[2]), c[1]+(p.position[1]-c[1])*1.4, c[2]+(p.position[0]-c[0])*1.4], size: [p.size[0]*1.4,p.size[1]*1.4,p.size[2]], turn: 90 }));
}

/** The hospital shift rota hanging from the mirror: a ruled grid of unreadable shifts, one day ringed in red. */
function shiftRota(c: Vec3): Prop[] {
  const ring = (side: number): Prop[] => {
    // The middle column, second row of shifts (see the viewer's grid layout).
    const [x, y, z] = [c[0], c[1] + 0.08 - 0.0914, c[2] + side * 0.003];
    const r = (id: string, dx: number, dy: number, w: number, h: number): Prop =>
      at(`rota-ring-${side}-${id}`, [x + dx, y + dy, z], [w, h, 0.002], "#c8322a");
    return [r("t", 0, 0.025, 0.034, 0.004), r("b", 0, -0.025, 0.034, 0.004), r("l", -0.016, 0, 0.004, 0.05), r("r", 0.016, 0, 0.004, 0.05)];
  };
  return [
    ...strung(chain("rota-string", [c[0], c[1] + 0.08, c[2]], [c[0], c[1] + 0.2, c[2]], 3, 0.006, ["#d8d0c0"]), { profile: "round" }),
    at("shift-rota", c, [0.20, 0.24, 0.004], "#ffffff", { text: "HOSPITAL\nSHIFT SCHEDULE", turn: 90 }),
    ...[...ring(1), ...ring(-1)].map(p => ({...p, position: [c[0]-(p.position[2]-c[2]),p.position[1],c[2]+(p.position[0]-c[0])] as Vec3, turn:90})),
  ];
}

const estateLoad = (): Prop[] => {
  const { P } = estate;
  const L2 = ESTATE.L / 2;
  // West faces (towards the open rear door and the side window on the left) carry the stickers.
  const bag = P(-L2 + 0.32, 0.72, -0.5);
  // The knitting bag slumped on the bench, balls of wool and the new pink knitting on its needles out of the top.
  const knit = P(estate.seat.rear + 0.1, estate.seat.top + 0.23, -0.3);
  // The climbing helmet dropped on the bench behind it, rocked back on its rim against the seat back.
  const helmet = P(estate.seat.front, estate.seat.top + 0.1325, -0.54);
  return [
    at("roller-bag", bag, [0.22, 0.6, 0.36], "#4a3a2e", { shape: "suitcase" }),
    at("roller-bag-handle", [bag[0], bag[1] + 0.42, bag[2]], [0.03, 0.24, 0.2], INK, { shape: "trolley-handle" }),
    // High on the side, between two of the shell's ribs.
    sticker("roller-bag-sticker", [bag[0] - 0.111, bag[1] + 0.17, bag[2] + 0.045], "aeroplane", "x"),
    at("knitting-bag", knit, [0.17, 0.42, 0.32], "#c9b08a", { shape: "knitting-bag-stowed" }),
    // Low on its side towards the door, off to one end (the bag's side is 7.65 cm out from its middle there).
    sticker("knitting-bag-sticker", [knit[0] - 0.0775, knit[1] - 0.1, knit[2] - 0.06], "yarn", "x"),
    at("climbing-helmet", helmet, [0.30, 0.27, 0.35], "#dfddd5", { shape: "climbing-helmet-stowed" }),
    // On the side of the shell above the rim, leaning back with it (the shell's slope there is 14 degrees).
    at("helmet-sticker-paper", [helmet[0]-.15,helmet[1]+.025,helmet[2]], [.002,.13,.13], "#fff7df", {shape:"packed-board"}),
    sticker("climbing-helmet-sticker", [helmet[0]-.153,helmet[1]+.025,helmet[2]], "flame", "x", .115),
  ];
};

const estateCab = (): Prop[] => {
  const { P } = estate;
  const L2 = ESTATE.L / 2;
  const wheel = P(L2 - 1.32, 1.02, 0.45);
  return [
    at("steering-wheel", wheel, [0.3, 0.28, 0.04], INK, { shape: "steering-wheel" }),
    at("johanne-hand-a", [wheel[0] - 0.13, wheel[1], wheel[2] + 0.03], [0.07, 0.07, 0.07], SKIN, { body: handOf("sky", "left") }),
    at("johanne-hand-b", [wheel[0] + 0.13, wheel[1], wheel[2] + 0.03], [0.07, 0.07, 0.07], SKIN, { body: handOf("sky", "right") }),
    // The visor on the passenger side, flipped down, the strip tucked in it.
    at("visor-l", P(L2 - 1.17, ESTATE.H - 0.14, -0.42), [0.3, 0.14, 0.03], "#8a8478", { shape: "packed-board" }),
    ...photoStrip(P(L2 - 1.2, ESTATE.H - 0.36, -0.42)),
    at("visor-r", P(L2 - 1.14, ESTATE.H - 0.1, 0.42), [0.3, 0.03, 0.14], "#8a8478", { shape: "packed-board" }),
    // The mirror at the top of the windscreen, on the car's middle line, and the rota hanging from it.
    at("mirror", P(L2 - 1.22, ESTATE.H - 0.12, 0), [0.2, 0.06, 0.03], INK, { shape: "packed-board" }),
    ...shiftRota(P(L2 - 1.24, ESTATE.H - 0.42, 0)),
  ];
};

const HATCH: Frame & { H: number; open: DoorName[] } = {
  id: "hatch", c: [3.6, STREET, 19.2], heading: 90, L: 4.0, W: 1.75, H: 1.45, color: "#b84a3a", open: ["fl", "rl", "fr"],
};
const hatch = car(HATCH);

/** Boxes with leaf stickers on the kerb side; the house binder, gold star up, on the dashboard. */
const hatchLoad = (): Prop[] => {
  const { P } = hatch;
  const L2 = HATCH.L / 2;
  const box = (i: number, p: Vec3, s: number): Prop[] => [
    at(`hatch-box-${i}`, p, [s, s * 0.85, s], CARDBOARD, { shape: "packing-box" }),
    // Heading east, the kerb side is north: the sticker on the north face, up towards one top corner.
    sticker(`hatch-box-sticker-${i}`, [p[0] + (i % 2 ? 0.24 : -0.24) * s, p[1] + 0.2 * s, p[2] - s / 2 - 0.001], "leaf", "z"),
  ];
  return [
    ...box(0, P(hatch.seat.rear, hatch.seat.top + 0.18, -0.38), 0.42),
    ...box(1, P(hatch.seat.rear + 0.05, hatch.seat.top + 0.15, 0.36), 0.36),
    ...box(2, P(-L2 + 0.4, 0.42 + 0.2, -0.4), 0.46),
    ...box(3, P(-L2 + 0.42, 0.42 + 0.56, -0.38), 0.34),
    at("binder", P(L2 - 1.07, 1.02, -0.38), [0.32, 0.04, 0.25], CREAM, { mark: "star", oneSide: true, shape: "ring-binder" }),
  ];
};

const SMALL: Frame & { H: number; open: DoorName[] } = {
  id: "small", c: [8.0, STREET, 19.15], heading: 90, L: 3.6, W: 1.65, H: 1.45, color: "#7a9a6a", open: ["fl", "rl", "fr", "rr"],
};
const small = car(SMALL);

/** A new jar belted snugly into the back seat, mushroom on the lid; a folded pale carrier blanket on the seat beside it with a skull sticker facing the open door. */
const smallLoad = (): Prop[] => {
  const { P } = small;
  const jar = P(small.seat.rear - 0.04, small.seat.top + 0.12, -0.38);
  const seatSurface = 0.552;
  const beltPts: Vec3[] = [
    P(small.seat.rear - 0.28, 1.02, -0.66),
    P(small.seat.rear + 0.06, small.seat.top + 0.16, -0.45),
    P(small.seat.rear + 0.06, small.seat.top + 0.08, -0.30),
    P(small.seat.rear + 0.02, seatSurface + 0.015, -0.06),
  ];
  // Folded carrier blanket/pad laid on the south half of the rear seat and propped up against its south side bolster,
  // facing north straight out the open rear door so the skull sticker reads face-on from the kerb.
  const pad = P(small.seat.rear + 0.04, seatSurface + 0.17, 0.50);
  return [
    at("new-jar", jar, [0.16, 0.22, 0.16], GLASS, { shape: "glass-jar" }),
    at("new-jar-lid", [jar[0], jar[1] + 0.125, jar[2]], [0.14, 0.03, 0.14], STEEL, { mark: "mushroom", oneSide: true, markAt: { at: [0.012, -0.01] }, shape: "disc" }),
    ...strung(beltPts.map((p, i) => ({ id: `seat-belt-${i}`, position: p, size: [0.035, 0.035, 0.035] as Vec3, color: INK })), { profile: "flat", width: 0.046, thick: 0.008 }),
    at("seat-belt-buckle", P(small.seat.rear + 0.02, seatSurface + 0.018, -0.05), [0.055, 0.028, 0.065], STEEL, { shape: "packed-board" }),
    at("seat-carrier-mat", P(small.seat.rear + 0.04, seatSurface + 0.01, 0.28), [0.46, 0.02, 0.52], "#e4dac2", { shape: "packed-board" }),
    at("seat-carrier-pad", pad, [0.42, 0.34, 0.045], "#e4dac2", { shape: "cushion" }),
    sticker("seat-skull", [pad[0], pad[1] + 0.02, pad[2] - 0.026], "skull", "z", 0.22),
  ];
};

/** Veto in his carrier on the kerb beside the small car's open rear door, peering north through the grille. */
const carrier = (): Prop[] => {
  const [x0, x1, z0, z1, h] = [6.88, 7.56, 17.40, 17.96, 0.50];
  const out: Prop[] = [
    b("carrier-base", [x0, 0, z0], [x1, 0.04, z1], "#efe3c8", { shape: "packed-board" }),
    b("carrier-top", [x0, h - 0.04, z0], [x1, h, z1], "#efe3c8", { shape: "packed-board" }),
    b("carrier-back", [x0, 0, z1 - 0.03], [x1, h, z1], "#efe3c8", { shape: "packed-board" }),
    b("carrier-end-w", [x0, 0, z0], [x0 + 0.03, h, z1], "#efe3c8", { shape: "packed-board" }),
    b("carrier-end-e", [x1 - 0.03, 0, z0], [x1, h, z1], "#efe3c8", { shape: "packed-board" }),
    b("carrier-handle", [7.17, h, 17.65], [7.27, h + 0.08, 17.73], INK, { shape: "packed-board" }),
  ];
  // Rectangular grille bars reserve triangles for the visible yarn and open bike spokes.
  for (let x = x0 + 0.08; x < x1 - 0.04; x += 0.085) out.push(b(`carrier-bar-${out.length}`, [x - 0.007, 0.04, z0], [x + 0.007, h - 0.04, z0 + 0.016], STEEL, { shape: "packed-board" }));
  return out;
};

// ---- 13: the truck ----

const TRUCK: Frame = { id: "truck", c: [5.8, 0, 13.95], heading: 270, L: 5.0, W: 2.0, color: "#e2ddd0" };
const truckF = framer(TRUCK);
/** Jules on the lowered tailgate, facing the drive. */
const JULES13 = truckF.P(-2.78, 0.85, 0);

/** The cab door, its old lettering, and "& ABERNATHY" in fresh paint over the middle line. */
function cabDoor(side: 1 | -1, open: number): Prop[] {
  const { door } = truckF;
  const name = side > 0 ? "r" : "l";
  const [hinge, len, y0, y1] = [2.35, 1.4, 0.8, 1.62];
  const slab = door(`cab-door-${name}`, hinge, side, len, y0, y1, open, TRUCK.color, { text: "LINDQVIST\n\nWOODWORKS", oneSide: true, shape: "round" });
  // The patch sits a few millimetres proud of the door's outer face.
  const t = (slab.turn ?? 0) * DEG;
  const n: [number, number] = [-Math.sin(t), Math.cos(t)];
  const patch: Prop = {
    id: `truck-cab-door-${name}-paint`,
    position: [slab.position[0] + n[0] * 0.03, (y0 + y1) / 2, slab.position[2] + n[1] * 0.03],
    size: [1.15, 0.2, 0.006],
    color: "#fdfdf8",
    turn: slab.turn,
    text: "& ABERNATHY",
    shape: "packed-board",
    oneSide: true,
  };
  return [slab, patch];
}

/**
 * An open sketchbook flat on the dashboard, read from the driver's door (the
 * truck faces west, so the reader looks south: the page's top is south and
 * its right is west). The right-hand page has a staircase drawn in pencil,
 * with a dimension line and two measurements. The truck is axis-aligned, so
 * this is laid out in world coordinates.
 */
function staircaseDrawing(): Prop[] {
  const y = 1.352;
  const [cx, cz] = [3.62, 13.55];
  const PENCIL = "#55504a";
  /** A point on the right-hand page: `a` to the reader's right, `bb` up the page. */
  const on = (a: number, bb: number, h = 0.004): Vec3 => [cx - 0.09 - a, y + h, cz + bb];
  const line = (id: string, a: number, bb: number, along: number, up: number): Prop => at(`stair-${id}`, on(a, bb), [along, 0.002, up], PENCIL);
  const out: Prop[] = [
    b("sketchbook-cover", [cx - 0.19, y - 0.004, cz - 0.125], [cx + 0.19, y, cz + 0.125], "#26303a"),
    b("sketchbook-left", [cx + 0.005, y, cz - 0.115], [cx + 0.18, y + 0.003, cz + 0.115], "#f7f1e1"),
    b("sketchbook-right", [cx - 0.18, y, cz - 0.115], [cx - 0.005, y + 0.003, cz + 0.115], "#f7f1e1"),
    b("sketchbook-spine", [cx - 0.004, y, cz - 0.12], [cx + 0.004, y + 0.006, cz + 0.12], STEEL, { shape: "cylinder-z" }),
  ];
  // Five steps rising to the reader's right.
  for (let i = 0; i < 5; i++) {
    const a = -0.07 + i * 0.026;
    const bb = -0.05 + i * 0.022;
    out.push(line(`tread-${i}`, a + 0.013, bb, 0.028, 0.003), line(`riser-${i}`, a, bb - 0.011, 0.003, 0.024));
  }
  out.push(
    // The going, dimensioned under the flight; the rise, beside it.
    line("dim", -0.005, -0.08, 0.13, 0.002),
    line("dim-a", -0.07, -0.08, 0.002, 0.012),
    line("dim-b", 0.06, -0.08, 0.002, 0.012),
    at("stair-going", on(-0.005, -0.098, 0.005), [0.05, 0.002, 0.018], "#f7f1e1", { text: "94\u00bd\"", turn: 180 }),
    at("stair-rise", on(-0.075, 0.02, 0.005), [0.035, 0.002, 0.016], "#f7f1e1", { text: "7\u00bd\"", turn: 180 }),
  );
  return out;
}

const truck = (): Prop[] => {
  const { part } = truckF;
  const out: Prop[] = [];
  for (const [u0, u1] of [[1.55, 2.25], [-2.25, -1.55]]) {
    for (const sw of [1, -1]) out.push(part(`wheel-${u0}-${sw}`, u0, u1, 0, 0.75, sw * 0.76, sw * 0.99, TYRE, { shape: "wheel" }));
  }
  out.push(
    part("chassis", -2.5, 2.5, 0.45, 0.75, -0.9, 0.9, TRIM, { shape: "chassis" }),
    // The cab: front panel and dashboard under an open windscreen, a roof, the back wall, a bench seat.
    part("cab-front", 2.4, 2.5, 0.75, 1.35, -1.0, 1.0, TRUCK.color, { shape: "cab-front" }),
    part("cab-dash", 1.95, 2.4, 0.75, 1.35, -0.95, 0.95, "#2e2e2e", { shape: "packed-board" }),
    part("cab-pillar-r", 2.4, 2.5, 1.35, 2.25, 0.92, 1.0, TRUCK.color, { shape: "pillar-raked" }),
    part("cab-pillar-l", 2.4, 2.5, 1.35, 2.25, -1.0, -0.92, TRUCK.color, { shape: "pillar-raked" }),
    part("cab-roof", 0.6, 2.5, 2.2, 2.3, -1.0, 1.0, TRUCK.color, { shape: "car-roof" }),
    part("cab-back", 0.6, 0.7, 0.75, 2.2, -1.0, 1.0, TRUCK.color, { shape: "cab-back" }),
    part("cab-bench", 1.1, 1.65, 0.75, 1.2, -0.92, 0.92, SEAT, { shape: "cushion" }),
    part("cab-bench-back", 0.7, 0.85, 1.2, 1.85, -0.92, 0.92, SEAT, { shape: "seat-back" }),
    part("cab-step-r", 0.95, 2.35, 0.45, 0.75, 0.9, 1.0, TRIM, { shape: "packed-board" }),
    part("cab-step-l", 0.95, 2.35, 0.45, 0.75, -1.0, -0.9, TRIM, { shape: "packed-board" }),
    // The bed: a flat deck with low drop sides, the headboard behind the cab, the tailgate down.
    part("bed", -2.5, 0.55, 0.75, 0.85, -1.0, 1.0, "#8a7458", { shape: "packed-board" }),
    part("bed-side-r", -2.5, 0.55, 0.85, 1.0, 0.95, 1.0, TRUCK.color, { shape: "packed-board" }),
    part("bed-side-l", -2.5, 0.55, 0.85, 1.0, -1.0, -0.95, TRUCK.color, { shape: "packed-board" }),
    part("bed-head", 0.5, 0.55, 0.85, 1.45, -1.0, 1.0, TRUCK.color, { shape: "headboard" }),
    part("tailgate", -3.05, -2.5, 0.8, 0.85, -1.0, 1.0, TRUCK.color, { shape: "packed-board" }),
    ...cabDoor(1, 65),
    ...cabDoor(-1, 45),
    ...staircaseDrawing(),
  );
  return out;
};

/** In the back: the scorched arch roped down on its back, a bicycle on it, the toolbox, the bike helmet, a grey sleeping bag. */
const truckLoad = (): Prop[] => {
  const { part, P } = truckF;
  const y = 0.85;
  const out: Prop[] = [
    // The surviving arch lying on its back, carved face down; its low rail burnt away.
    part("arch-post-a", -2.35, -0.25, y, y + 0.14, -0.78, -0.64, CHAR, { shape: "timber-charred" }),
    part("arch-post-b", -2.35, -0.25, y, y + 0.14, 0.64, 0.78, "#4a3a2c", { shape: "timber-charred" }),
    part("arch-head", -0.41, -0.25, y + 0.02, y + 0.16, -0.64, 0.64, "#3a2c22", { shape: "timber-charred" }),
    part("arch-wood", -0.40, -0.28, y + 0.161, y + 0.165, -0.3, 0.1, "#b0814e", { shape: "packed-board" }),
    // Two ropes over it, tied to the sides.
    part("rope-a", -1.85, -1.8, y + 0.14, y + 0.18, -1.0, 1.0, "#d8c8a0", { shape: "cylinder" }),
    part("rope-b", -0.55, -0.5, y + 0.16, y + 0.2, -1.0, 1.0, "#d8c8a0", { shape: "cylinder" }),
    // The toolbox, acorn on its lid by a corner (the lid's box takes in its carry handle, 5 cm over the lid).
    part("toolbox", -0.15, 0.4, y, y + 0.22, -0.55, -0.25, "#4f5a55", { shape: "round" }),
    part("toolbox-lid", -0.15, 0.4, y + 0.22, y + 0.29, -0.55, -0.25, "#4f5a55", { mark: "acorn", oneSide: true, markAt: { lift: -0.05 }, shape: "toolbox-lid" }),
    // The sleeping bag, rolled.
    part("sleeping-bag", -0.15, 0.4, y, y + 0.26, 0.2, 0.55, PIP_GREY, { shape: "capsule" }),
    // The bike helmet on the sleeping bag, rainbow on its side towards the lawn (local +z is north): on the shell's
    // slope 18 degrees up from its widest, where bike-helmet draws it 1 cm in from the box and leaning back 20 degrees.
    at("bike-helmet", P(-0.05, y + 0.325, 0.38), [0.28, 0.15, 0.22], "#f3eab6", {
      mark: "rainbow", oneSide: true, markAt: { face: "+z", at: [0.03, 0.006], lift: -0.0102, tilt: 20 }, turn: TRUCK.heading - 90, shape: "bike-helmet-stowed",
    }),
  ];
  // A bicycle laid on its side on the arch: two 3D spoked wheels, slim red diamond frame, crank, saddle and handlebars.
  const by = y + 0.21;
  const bikeTube = (id: string, u0: number, w0: number, u1: number, w1: number, color = "#c8322a", r = 0.032): Prop => {
    const a = P(u0, by + 0.052, w0);
    const c = P(u1, by + 0.052, w1);
    const len = Math.hypot(c[0] - a[0], c[2] - a[2]);
    const turn = Math.atan2(c[0] - a[0], c[2] - a[2]) / DEG;
    return at(`truck-${id}`, [(a[0] + c[0]) / 2, a[1], (a[2] + c[2]) / 2], [r, r, len], color, { turn, shape: "cylinder-z" });
  };
  for (const [i, u] of [[0, -1.96], [1, -0.94]] as const) {
    out.push(part(`bike-wheel-${i}`, u - 0.33, u + 0.33, by, by + 0.048, -0.33, 0.33, INK, { shape: "bicycle-wheel" }));
    out.push(part(`bike-hub-${i}`, u - 0.04, u + 0.04, by + 0.01, by + 0.05, -0.04, 0.04, STEEL, { shape: "disc" }));
  }
  out.push(
    // Rear stay, seat tube, top tube, down tube, front fork.
    bikeTube("bike-chainstay", -1.96, 0, -1.52, -0.05),
    bikeTube("bike-seatstay", -1.96, 0, -1.64, 0.24),
    bikeTube("bike-seat-tube", -1.52, -0.05, -1.66, 0.31),
    bikeTube("bike-top-tube", -1.64, 0.24, -1.08, 0.24),
    bikeTube("bike-down-tube", -1.52, -0.05, -1.08, 0.24),
    bikeTube("bike-fork", -0.94, 0, -1.10, 0.28),
    // Chainring, saddle, and slim upright handlebar & grip sticking off the side of the laid-down frame.
    part("bike-crank", -1.60, -1.44, by + 0.04, by + 0.068, -0.13, 0.03, STEEL, { shape: "disc" }),
    part("bike-saddle", -1.78, -1.56, by + 0.035, by + 0.085, 0.29, 0.39, "#2a2320", { shape: "cushion" }),
    part("bike-bars", -1.113, -1.087, by + 0.05, by + 0.28, 0.287, 0.313, STEEL, { shape: "cylinder-y" }),
    part("bike-grip", -1.116, -1.084, by + 0.23, by + 0.31, 0.284, 0.316, INK, { shape: "cylinder-y" }),
  );
  return out;
};

// ---- 13: the camper van ----

const CAMPER: Frame = { id: "camper", c: [-1.9, STREET, 19.35], heading: 270, L: 5.0, W: 2.0, color: "#e6d9b8" };
const camperF = framer(CAMPER);

/** Game screen in the back window, die out; the potter's wheel inside, chilli towards the sliding door. */
const camper = (): Prop[] => {
  const { part, door, P } = camperF;
  const out: Prop[] = [];
  for (const [u0, u1] of [[1.4, 2.0], [-2.1, -1.5]]) {
    for (const sw of [1, -1]) out.push(part(`wheel-${u0}-${sw}`, u0, u1, 0, 0.65, sw * 0.76, sw * 0.99, TYRE, { shape: "wheel" }));
  }
  out.push(
    part("floor", -2.5, 2.5, 0.35, 0.5, -1.0, 1.0, TRIM, { shape: "packed-board" }),
    part("front", 2.2, 2.5, 0.5, 1.1, -1.0, 1.0, CAMPER.color, { shape: "van-front" }),
    part("dash", 1.95, 2.2, 0.5, 1.15, -0.95, 0.95, "#2e2e2e", { shape: "packed-board" }),
    part("pillar-r", 2.1, 2.2, 1.1, 2.3, 0.92, 1.0, CAMPER.color, { shape: "pillar-raked" }),
    part("pillar-l", 2.1, 2.2, 1.1, 2.3, -1.0, -0.92, CAMPER.color, { shape: "pillar-raked" }),
    part("roof", -2.55, 2.2, 2.3, 2.4, -1.0, 1.0, CAMPER.color, { shape: "car-roof" }),
    part("seat-r", 1.2, 1.65, 0.5, 0.95, 0.15, 0.85, SEAT, { shape: "cushion" }),
    part("seat-l", 1.2, 1.65, 0.5, 0.95, -0.85, -0.15, SEAT, { shape: "cushion" }),
    // Street side: one long wall. Kerb side: the sliding door's opening, the door slid back outside.
    part("wall-l", -2.5, 1.1, 0.5, 2.3, -1.0, -0.94, CAMPER.color, { shape: "van-side" }),
    part("wall-r-rear", -2.5, -0.9, 0.5, 2.3, 0.94, 1.0, CAMPER.color, { shape: "van-side" }),
    part("wall-r-front", 0.45, 1.1, 0.5, 2.3, 0.94, 1.0, CAMPER.color, { shape: "van-side" }),
    part("sliding-door", -2.35, -0.95, 0.55, 2.2, 1.02, 1.08, CAMPER.color, { shape: "van-door" }),
    // The back: a window in the middle.
    part("back-low", -2.55, -2.5, 0.5, 1.3, -1.0, 1.0, CAMPER.color, { shape: "packed-board" }),
    part("back-high", -2.55, -2.5, 1.9, 2.3, -1.0, 1.0, CAMPER.color, { shape: "packed-board" }),
    part("back-side-r", -2.55, -2.5, 1.3, 1.9, 0.6, 1.0, CAMPER.color, { shape: "packed-board" }),
    part("back-side-l", -2.55, -2.5, 1.3, 1.9, -1.0, -0.6, CAMPER.color, { shape: "packed-board" }),
    // Cab doors, open.
    door("cab-door-r", 2.0, 1, 0.85, 0.5, 1.2, 60, CAMPER.color, { shape: "car-door" }),
    door("cab-door-l", 2.0, -1, 0.85, 0.5, 1.2, 60, CAMPER.color, { shape: "car-door" }),
  );
  // The game screen, standing just inside the back window, the die sticker out through it.
  const screen = P(-2.42, 1.5, 0);
  out.push(
    at("game-screen", screen, [0.03, 0.34, 0.74], "#a8845a", { shape: "packed-board" }),
    at("game-screen-wing-a", P(-2.32, 1.5, 0.45), [0.2, 0.34, 0.03], "#a8845a", { turn: CAMPER.heading - 90 + 30, shape: "packed-board" }),
    at("game-screen-wing-b", P(-2.32, 1.5, -0.45), [0.2, 0.34, 0.03], "#a8845a", { turn: CAMPER.heading - 90 - 30, shape: "packed-board" }),
    // Up in the corner of the screen's back towards the pavement (north, -z).
    sticker("game-screen-sticker", [screen[0] + 0.016, screen[1] + 0.08, screen[2] - 0.22], "die", "x"),
  );
  // The potter's wheel, on the floor inside the sliding door (same pale body as the shed's, with splash pan, wet clay pot and foot pedal).
  const wheel = P(0.15, 0.5 + 0.22, 0.62);
  out.push(
    at("potters-wheel", wheel, [0.42, 0.44, 0.42], "#cfcac0", { shape: "round" }),
    at("potters-wheel-tray", [wheel[0], wheel[1] + 0.26, wheel[2]], [0.58, 0.08, 0.58], "#a9a49a", { shape: "splash-pan" }),
    at("potters-wheel-head", [wheel[0], wheel[1] + 0.26, wheel[2]], [0.34, 0.03, 0.34], STEEL, { shape: "disc" }),
    at("potters-clay-pot", [wheel[0], wheel[1] + 0.40, wheel[2]], [0.23, 0.26, 0.23], "#b8633e", { shape: "clay-pot" }),
    at("potters-wheel-pedal", P(-0.24, 0.545, 0.68), [0.15, 0.07, 0.22], "#36383a", { cant: -16, shape: "packed-board" }),
    // Kerb side is north: sticker flush on the front of the body.
    sticker("potters-wheel-sticker", [wheel[0] + 0.08, wheel[1] + 0.06, wheel[2] - 0.212], "chilli", "z", 0.095),
  );
  return out;
};

// ---- 13: the lawn, the doorway, the drive ----

const DEV13: Vec3 = [1.0, 0, 13.2];
const MARGO13: Vec3 = [0.12, 0, 13.2];
const TAMSIN13: Vec3 = [1.22, 0, 13.0];
const MEI13: Vec3 = [-0.05, 0, 13.85];
const MEI13_FACING = 15;
const BART13: Vec3 = [6.2, 0, 12.4];
const REMI13: Vec3 = [12.1, 0, 14.6];
const KEMI13: Vec3 = [-2.0, 0, 17.45];
const THEO13: Vec3 = [-1.38, 0, 17.45];
const IGNACIO13: Vec3 = [4.0, 0, 9.82];
const PIP13: Vec3 = [11.0, 0, 8.6];
/** How far back up the side of the house the memory of 13 reaches: a little behind the boy in the hood, in the drive. */
const SIDE = PIP13[2] - 1.6;

/**
 * The key Dev sets into Margo's hand: lying in her upturned palm, its bow towards him, his thumb and fingers still on
 * it from above; a ring through the bow and a leather tag hanging from it, the mushroom sticker on the tag.
 */
const KEY: Vec3 = [0.55, 0.985, 13.12];

const lawn = (): Prop[] => [
  // Dev's hand palm down over the key's bow, Margo's palm up under the key (the poses turn the hands).
  ...arm("dev13-arm", near(DEV13, 270, [0.02, 1.25, 0.2]), [KEY[0] + 0.05, KEY[1] + 0.022, KEY[2]], MUSTARD, 6, handOf("mustard", "right")),
  ...arm("margo13-arm", near(MARGO13, 90, [0.02, 1.2, -0.2]), [KEY[0] - 0.02, KEY[1] - 0.028, KEY[2]], "#9ed0d4", 6, handOf("teal", "left")),
  b("margo13-palm", [KEY[0] - 0.09, KEY[1] - 0.055, KEY[2] - 0.05], [KEY[0] + 0.01, KEY[1] - 0.035, KEY[2] + 0.05], SKIN, { body: true }),
  b("door-key", [KEY[0] - 0.04, KEY[1] - 0.007, KEY[2] - 0.012], [KEY[0] + 0.04, KEY[1] + 0.007, KEY[2] + 0.012], BRASS, { shape: "brass-key", heldBy: [{ figure: "mustard", side: "right" }, { figure: "teal", side: "left" }] }),
  at("key-ring", [KEY[0] + 0.048, KEY[1] - 0.017, KEY[2]], [0.026, 0.026, 0.004], STEEL, { shape: "band" }),
  at("key-fob", [KEY[0] + 0.055, KEY[1] - 0.065, KEY[2]], [0.055, 0.07, 0.006], "#7a4a2a", { mark: "mushroom", markAt: { size: 0.05 }, shape: "packed-board" }),
  // Margo's other hand holds Mei's, whose cardigan sleeve is teal.
  ...arm("margo13-hold", near(MARGO13, 90, [0.02, 1.15, 0.2]), [0.05, 0.86, 13.55], "#9ed0d4", 4, handOf("teal", "right")),
  ...limb(chain("mei13-arm", near(MEI13, MEI13_FACING, [0.02, 1.0, 0.2]), [0.02, 0.86, 13.6], 4, 0.08, [TEAL]), handOf("green", "right")),
  // Mei in Margo's teal cardigan: open fronts down to her ankles, the back the same.
  at("mei13-cardigan-l", near(MEI13, MEI13_FACING, [0.016, 0.6, -0.2]), [0.012, 1.02, 0.15], TEAL, { turn: MEI13_FACING - 90, body: true }),
  at("mei13-cardigan-r", near(MEI13, MEI13_FACING, [0.016, 0.6, 0.2]), [0.012, 1.02, 0.15], TEAL, { turn: MEI13_FACING - 90, body: true }),
  at("mei13-cardigan-back", near(MEI13, MEI13_FACING, [-0.016, 0.6, 0]), [0.012, 1.02, 0.56], TEAL, { turn: MEI13_FACING - 90, body: true }),
];

/** Bart still wears his wedding ring: a gold band snug around the fingers of his open left hand at waist height. */
const bartRing = (): Prop[] => {
  const h = near(BART13, 90, [0.24, 0.96, -0.32]);
  return [
    at("bart13-hand", h, [0.08, 0.1, 0.08], SKIN, { body: handOf("rust", "left") }),
    at("bart13-ring", [h[0] + 0.028, h[1] + 0.002, h[2] - 0.014], [0.028, 0.048, 0.056], "#f5d35c", { shape: "band", enlarge: { with: "rust" } }),
  ];
};

/** Remi knitting something new: a hand-width of pink on the needles at his chest. */
const remiKnitting = (): Prop[] => {
  const c = near(REMI13, 270, [0.30, 1.02, 0]);
  return [
    at("remi13-knitting", c, [0.13, 0.16, 0.02], PINK, { turn: 90, shape: "knit-swatch" }),
    ...strung(chain("remi13-needle-a", near(REMI13, 270, [0.31, 1.12, -0.12]), near(REMI13, 270, [0.31, 1.04, 0.06]), 5, 0.012, [STEEL]), { profile: "round", width: 0.008 }),
    ...strung(chain("remi13-needle-b", near(REMI13, 270, [0.31, 1.12, 0.12]), near(REMI13, 270, [0.31, 1.04, -0.06]), 5, 0.012, [STEEL]), { profile: "round", width: 0.008 }),
  ];
};

/** Kemi and Theo, in their own clothes, hand in hand by the camper van. */
const kemiTheo = (): Prop[] => [
  ...arm("kemi13-arm", near(KEMI13, 90, [0.02, 1.15, 0.2]), [-1.69, 0.84, 17.63], INK, 5, handOf("stripes", "right")),
  ...limb(chain("theo13-arm", near(THEO13, 270, [0.02, 1.0, -0.2]), [-1.66, 0.84, 17.63], 4, 0.07, ["#585A20"]), handOf("olive", "left")),
];

/** Ignacio in the front doorway: slippers, a mug in one hand, a ring of eleven keys on numbered tags in the other. */
const ignacioDoorway = (): Prop[] => {
  const h = 180;
  const mug = near(IGNACIO13, h, [0.14, 0.95, 0.25]);
  // The key ring: a steel hoop a hand across, hanging from the fingers of his left hand in front of his hip.
  const ring = near(IGNACIO13, h, [0.18, 0.835, -0.24]);
  const R = 0.052;
  // The whole bunch moves with him (src/game/enlarge.ts), not with whatever else it happens to touch.
  const his = { enlarge: { with: "navy" } } as const;
  const out: Prop[] = [
    // The front door, open into the hall.
    { id: "front-door", position: [3.43, 1.05, 9.58], size: [0.84, 2.1, 0.05], color: "#5f4a3a", turn: 90, shape: "panel-door" },
    ...arm("ignacio13-arm-mug", near(IGNACIO13, h, [0.02, 1.32, 0.2]), [mug[0], mug[1] - 0.02, mug[2] - 0.04], NAVY, 5, handOf("navy", "right")),
    at("ignacio13-mug", mug, [0.09, 0.1, 0.09], "#f4f1ea", { shape: "mug-body" }),
    at("ignacio13-mug-handle", [mug[0] - 0.06, mug[1], mug[2]], [0.03, 0.06, 0.02], "#f4f1ea", { shape: "cup-handle-w" }),
    // The hand closed round the top of the hoop.
    ...arm("ignacio13-arm-keys", near(IGNACIO13, h, [0.02, 1.32, -0.2]), [ring[0], ring[1] + R + 0.012, ring[2]], NAVY, 5, handOf("navy", "left")),
    at("key-ring", ring, [2 * R, 2 * R, 0.008], STEEL, { shape: "band", ...his, heldBy: [{figure:"navy",side:"left"}] }),
  ];
  // Eleven identical keys threaded on the ring, fanned round its lower half, each with a plain tag numbered 1 to 11
  // hanging from it on a cord. The tags face out of the door in two staggered rows (1-6 above, 7-11 below and between),
  // spread just far enough that no tag covers another's number; the cords splay out from the ring to reach them.
  for (let i = 0; i < 11; i++) {
    // Round the bottom of the hoop, in order from the viewer's left (west) to right.
    const a = ((i - 5) / 5) * 70 * (Math.PI / 180);
    const kx = ring[0] + Math.sin(a) * R;
    const ky = ring[1] - Math.cos(a) * R - 0.025;
    const kz = ring[2] + (i % 2 ? 0.004 : -0.004);
    const row = i < 6 ? 0 : 1;
    const k = row ? i - 6 : i;
    const tx = ring[0] + (row ? k - 2 : k - 2.5) * 0.066;
    const ty = ring[1] - 0.17 - row * 0.088;
    // The upper row hangs in front, so the lower row's cords pass behind its numbers.
    const tz = ring[2] + (row ? 0.002 : 0.016);
    out.push(
      at(`house-key-${i + 1}`, [kx, ky, kz], [0.02, 0.05, 0.006], BRASS, { shape: "key-hanging", ...his }),
      at(`key-tag-${i + 1}`, [tx, ty, tz], [0.062, 0.08, 0.004], PAPER, { text: `${i + 1}`, ...his }),
      // The tag's cord, from the key's bow down to the top of the tag.
      ...strung(chain(`key-cord-${i + 1}`, [kx, ky + 0.018, Math.min(kz + 0.002, tz)], [tx, ty + 0.038, tz], 2, 0.006, ["#4a4038"]), { profile: "round", width: 0.0035 })
        .map((p) => ({ ...p, ...his })),
    );
  }
  // Slippers.
  for (const s of [-1, 1]) out.push(at(`ignacio13-slipper-${s}`, near(IGNACIO13, h, [0.08, 0.04, s * 0.09]), [0.27, 0.08, 0.11], "#7b4a5e", { turn: h - 90, shape: "cushion", solid: false }));
  return out;
};

/** The gatepost, snapped at the bumper: the stump, the top still falling towards the pavement, the cap off it, brick dust. */
const gatepostBreaking = (): Prop[] => [
  // (What is left standing is the gatepost as built: it grows with the house.)
  b("gatepost-stump", [9.35, 0, 15.85], [9.65, 0.45, 16.15], BRICK, { solid: true, enlarge: "built", shape: "pier-snapped" }),
  b("gatepost-break", [9.35, 0.45, 15.85], [9.65, 0.47, 16.15], "#c89a7a", { enlarge: "built", shape: "rubble" }),
  ...strung(chain("gatepost-falling", [9.52, 0.68, 16.08], [9.86, 1.0, 16.5], 5, 0.3, [BRICK]), { profile: "flat", width: 0.3, thick: 0.3 }),
  at("gatepost-cap-falling", [10.02, 1.28, 16.72], [0.4, 0.1, 0.4], "#9d978c", { turn: 28, shape: "pier-cap" }),
  ...[[9.7, 0.55, 15.98], [9.78, 0.7, 15.92], [9.44, 0.62, 16.25], [9.9, 0.48, 16.2], [9.62, 0.82, 16.32]].map(([x, y, z], i) =>
    at(`brick-dust-${i}`, [x, y, z], [0.05, 0.05, 0.05], i % 2 ? "#c89a7a" : BRICK, { turn: i * 37, shape: "rubble" })),
];

/** The wardrobe, crushed and splintered under the estate car between its axles; its door burst off on the drive. */
const crushedWardrobe = (): Prop[] => [
  at("wardrobe-crushed", [9.3, 0.16, 13.9], [1.9, 0.32, 1.0], WARDROBE, { turn: 8, shape: "wardrobe-crushed" }),
  at("wardrobe-split", [9.35, 0.321, 13.9], [1.7, 0.004, 0.05], "#3a2a1e", { turn: 14, shape: "packed-board" }),
  at("wardrobe-door-off", [8.75, 0.03, 15.05], [0.9, 0.04, 0.5], "#8b6b45", { turn: -25, shape: "panel-door" }),
  // Splinters off the split top, and more burst out on the drive by the door.
  at("wardrobe-splinters", [8.62, 0.34, 13.72], [0.46, 0.06, 0.16], "#e0c898", { turn: -20, shape: "splinters" }),
  at("wardrobe-splinters-b", [9.2, 0.06, 14.62], [0.38, 0.05, 0.12], "#e0c898", { turn: 28, shape: "splinters" }),
  // Tyre marks across the lawn edge (flat, darker than the lawn).
  at("tyre-mark-a", [9.75, 0.004, 12.9], [0.22, 0.004, 1.4], "#4a433c", { solid: false }),
  at("tyre-mark-b", [9.75, 0.004, 15.3], [0.22, 0.004, 1.0], "#4a433c", { solid: false }),
];

/** Jules on the tailgate, both arms straight out forward and down, as after a push. */
const julesPush = (): Prop[] => {
  const h = 90;
  return [
    ...arm("jules13-arm-a", near(JULES13, h, [0.02, JULES13[1] + 1.15, -0.18]), near(JULES13, h, [0.55, JULES13[1] + 0.85, -0.2]), "#F6D93F", 5, handOf("yellow", "left")),
    ...arm("jules13-arm-b", near(JULES13, h, [0.02, JULES13[1] + 1.15, 0.18]), near(JULES13, h, [0.55, JULES13[1] + 0.85, 0.2]), "#F6D93F", 5, handOf("yellow", "right")),
  ];
};

/** The garden behind the house, as it is after the big night (seen only by walking up the drive). */
const gardenAfter = (): Prop[] => [
  ...pergola(true),
  // The side fence as the truck left it in 11 (the posts leaning, the panel pressed flat, the ruts in the lawn).
  ...fenceDown({}, "fence-down", false),
];

/** The street in front of the house, walkable in this moment so the vehicles at the kerb can be walked round. */
const street: Room = { id: "street", min: [-4.5, 18], max: [12.5, 23.8], height: 1.2, walls: "", sky: true, floor: "#4a4846", y: STREET };

/** Props that move with a vehicle as one rigid thing when the house is enlarged (Prop.enlarge). */
const vehicle = (key: string, props: Prop[]): Prop[] => props.map((p) => ({ ...p, enlarge: { with: key } }));

const figures13: Figure[] = [
  fig("sky", JOHANNE13, 0, { sitting: true }),
  fig("yellow", JULES13, 90, { dress: ["toggles", "curls"] }),
  fig("mustard", DEV13, 270),
  fig("violet", TAMSIN13, 270),
  fig("teal", MARGO13, 90, { dress: ["wrap", "tee"] }),
  fig("green", MEI13, MEI13_FACING, { dress: ["bob", "zigzag", "ribs"] }),
  fig("rust", BART13, 90),
  fig("stripes", KEMI13, 90),
  fig("olive", THEO13, 270),
  fig("pink", REMI13, 270),
  fig("navy", IGNACIO13, 180),
  fig("grey", PIP13, 180),
  fig("cat", [7.22, 0.04, 17.73], 0),
];

export const m13: Moment = {
  id: "m13",
  item: "Gatepost snapped, driveway",
  cause: "johanne",
  outside: "day",
  rooms: [...HOUSE, street],
  vantages: vantages([
    ["gate", [7.1, 1.6, 15.95], [9.6, 0.95, 14.2]],
    ["lawn", [0.55, 1.6, 14.3], [0.55, 1.0, 13.12]],
    ["cab", [4.35, 1.6, 12.05], [3.55, 1.3, 13.7]],
    ["estate", [9.05, 1.6, 13.0], [10.1, 1.05, 12.95]],
    ["kerb", [5.9, 1.6, 17.6], [5.4, 0.5, 19.0]],
    ["camper", [-1.6, 1.6, 16.15], [-1.7, 0.95, 18.3]],
    ["camper-screen", [1.15, STREET + 1.6, 19.3], [0.4, 1.3, 19.35]],
    ["bart", [6.2, 1.6, 11.1], [6.2, 1.0, 12.4]],
    ["small-car", [7.32, 1.5, 16.5], [7.62, 0.58, 18.7]],
    ["door", [4.0, 1.6, 11.45], [4.0, 1.0, 9.9]],
  ]),
  start: "gate",
  // The front of the house: the front lawn and porch, the pavement and the street with the cars at the kerb, and the
  // drive and the strip of lawn beside it as far back as where the boy in the hood stands. Seen: just inside the front
  // door (who stands in it, and the numbered keys), and the truck with the one standing on its tailgate.
  reach: {
    walk: [
      ...walkIn(ROOMS.frontLawn),
      ...walkIn(ROOMS.lawnWest),
      ...walkIn(ROOMS.porch),
      ...walkIn(ROOMS.lawnEast, [ROOMS.lawnEast.min[0], SIDE, ROOMS.lawnEast.max[0], ROOMS.lawnEast.max[1]]),
      ...walkIn(ROOMS.drive, [ROOMS.drive.min[0], SIDE, ROOMS.drive.max[0], ROOMS.pavement.min[1]]),
      // The pavement, out over the kerb to the street.
      floorArea([ROOMS.pavement.min[0], ROOMS.pavement.min[1], ROOMS.pavement.max[0], street.min[1]], 0),
      ...walkIn(street),
    ],
    seen: [
      seenIn(ROOMS.stairwell, [ROOMS.stairwell.min[0], IGNACIO13[2] - 0.8, ROOMS.stairwell.max[0], ROOMS.stairwell.max[1]], 2.8),
      box(TRUCK.c[0] - TRUCK.L / 2, 0, TRUCK.c[2] - TRUCK.W / 2, TRUCK.c[0] + TRUCK.L / 2 + 0.6, 2.6, TRUCK.c[2] + TRUCK.W / 2),
    ],
  },
  figures: figures13,
  props: [
    // Moving day, all of it outside: the bedrooms already cleared (and out of sight), and the bathrooms' and kitchen's
    // interior fittings left out behind shut doors and solid walls (geometrically unseen from lawn/drive/street; frees triangle budget).
    ...houseFixtures({ now: true, furnished: false }).filter((p) => !/^(eastBath|upBath|cellarShower)-|^(counter|oven|oven-back|oven-clock|fridge)$/.test(p.id)),
    ...gardenAfter(),
    ...gatepostBreaking(),
    // (Each vehicle moves as one thing with what is in it, and not with the one it touches; the wardrobe is under the
    // estate, Jules on the truck's tailgate.)
    ...vehicle("estate", [...crushedWardrobe(), ...estate.props, ...estateCab(), ...estateLoad()]),
    ...vehicle("truck", [...truck(), ...truckLoad(), ...julesPush()]),
    ...vehicle("hatch", [...hatch.props, ...hatchLoad()]),
    ...vehicle("small", [...small.props, ...smallLoad()]),
    ...carrier(),
    ...vehicle("camper", camper()),
    ...lawn(),
    ...bartRing(),
    ...remiKnitting(),
    ...kemiTheo(),
    ...ignacioDoorway(),
  ],
};

// ---------------------------------------------------------------- 14

const B = (h: number): number => BASEMENT + h;
const IGNACIO14: Vec3 = [0.25, BASEMENT, 1.0];
const IGNACIO14_FACING = 135;
/** The hole being drilled: the plate's lower west screw. */
const BIT: Vec3 = [0.6, B(1.4), 1.455];
const DESK = { x0: -1.95, x1: -0.95, z0: -1.6, z1: 1.4, top: B(0.76) };
/** Flat paper on the desk reads from the room side (east): lines run north, their tops to the wall. */
const READ = -90;

/** The brass plate on the south wall, three screws in and the fourth being drilled. */
const plate = (): Prop[] => [
  b("brass-plate", [0.55, B(1.35), 1.44], [1.25, B(1.67), 1.455], BRASS, { text: "BACKBEAT PROPERTIES LLC\nCORPORATE HEADQUARTERS", shape: "round" }),
  ...[[1.2, 1.4], [0.6, 1.62], [1.2, 1.62]].map(([x, h], i) => b(`plate-screw-${i}`, [x - 0.012, B(h) - 0.012, 1.432], [x + 0.012, B(h) + 0.012, 1.44], STEEL, { shape: "disc" })),
];

/** Ignacio with the drill to the wall at chest height, the bit in the plate's last corner, dust coming off it. */
const drilling = (): Prop[] => {
  const body = near(IGNACIO14, IGNACIO14_FACING, [0.3, B(1.36), 0.05]);
  return [
    ...strung(chain("drill-body", body, [BIT[0] - 0.05, BIT[1] - 0.02, BIT[2] - 0.12], 3, 0.09, ["#2a6a8a"]), { profile: "round", width: 0.075 })
      .map((p): Prop => (p.id === "drill-body-0" ? { ...p, heldBy: [{ figure: "navy", side: "right" }] } : p)),
    b("drill-grip", [body[0] - 0.03, body[1] - 0.2, body[2] - 0.03], [body[0] + 0.03, body[1] - 0.02, body[2] + 0.03], INK, { shape: "drill-grip", heldBy: [{ figure: "navy", side: "left" }] }),
    at("drill-battery", [body[0], body[1] - 0.225, body[2]], [0.08, 0.05, 0.09], "#2a6a8a", { solid: false, shape: "drill-battery" }),
    ...strung(chain("drill-bit", [BIT[0] - 0.03, BIT[1] - 0.01, BIT[2] - 0.09], BIT, 4, 0.012, [STEEL]), { profile: "round", width: 0.01 }),
    ...arm("ignacio14-arm-a", near(IGNACIO14, IGNACIO14_FACING, [0.02, B(1.4), -0.18]), [body[0] - 0.02, body[1] - 0.1, body[2]], NAVY, 5, handOf("navy", "left")),
    ...arm("ignacio14-arm-b", near(IGNACIO14, IGNACIO14_FACING, [0.02, B(1.4), 0.18]), [body[0] + 0.05, body[1] + 0.03, body[2] + 0.05], NAVY, 5, handOf("navy", "right")),
    ...[[0.03, 0.02, -0.02], [-0.03, 0.04, -0.03], [0.05, -0.03, -0.04], [-0.02, -0.05, -0.02], [0.0, 0.06, -0.05]].map(([dx, dy, dz], i) =>
      at(`drill-dust-${i}`, [BIT[0] + dx, BIT[1] + dy, BIT[2] + dz], [0.015, 0.015, 0.015], "#e8e2d4", { shape: "puff" })),
  ];
};

const ENVELOPES: [string, string][] = [
  ["M. OKAFOR", ""], ["B. LINDQVIST", ""], ["D. RAGHUNATHAN", ""], ["K. ADEYEMI", ""], ["R. ADEYEMI", ""], ["T. VALE", ""],
  ["I. BELTRÁN", "LESS FRONT HALL GOUGE"], ["T. MARCHETTI", ""], ["S. QUINN", ""], ["J. BRANDT", ""], ["M. ZHAO", ""], ["J. ABERNATHY", ""],
];

/** The desk against the west wall: twelve deposit envelopes, the instruction letter, the HOLD tray with the notice in it. */
const desk = (): Prop[] => {
  const { x0, x1, z0, z1, top } = DESK;
  const out: Prop[] = [
    b("desk-top", [x0, top - 0.04, z0], [x1, top, z1], WOOD, { shape: "packed-board" }),
    ...[[x0 + 0.03, z0 + 0.03], [x1 - 0.07, z0 + 0.03], [x0 + 0.03, z1 - 0.07], [x1 - 0.07, z1 - 0.07]].map(([x, z], i) =>
      b(`desk-leg-${i}`, [x, BASEMENT, z], [x + 0.04, top - 0.04, z + 0.04], WOOD, { shape: "timber" })),
  ];
  // Two overlapping rows. Each successor covers the pencil note on the sheet beneath it.
  // The final sheet in the first row is covered by the cheque book; the other ends in the one legible deduction.
  const order=[0,1,2,3,4,5,7,8,9,10,11,6];
  order.forEach((i,n)=>{
    const col=n<6?0:1,row=n%6,[name,less]=ENVELOPES[i];
    const p:Vec3=[-1.85+row*.116,top+.004+row*.003,-1.05+col*.43];
    out.push(at(`envelope-${i}`,p,[.36,.003,.18],"#f3eee2",{
      text:["DEPOSIT REFUND", "BACKBEAT PROPERTIES LLC",name,less].filter(Boolean).join("\n"),oneSide:true,turn:READ,
      paper:"refund-window",print:{sender:"DEPOSIT REFUND\nBACKBEAT PROPERTIES LLC",address:name,pencil:less?"LESS FRONT\nHALL GOUGE":""},
      enlarge:n===0?"anchor":{with:"envelope-0"},
    }));
  });
  out.push(at("cheque-book",[-1.15,top+.035,-1.05],[.36,.03,.19],"#728c7a",{turn:READ,shape:"cheque-book",enlarge:{with:"envelope-0"}}));
  out.push(at("refund-batch-label",[-1.55,top+.018,-1.32],[.62,.003,.18],"#f3eee2",{
    text:"DEPOSIT REFUNDS",oneSide:true,turn:READ,shape:"packed-board",enlarge:{with:"envelope-0"}
  }));
  out.push(at("refund-pencil",[-1.27,top+.026,-.72],[.19,.008,.008],"#b59a68",{turn:READ+22,shape:"pencil",enlarge:{with:"envelope-0"}}));
  // The instruction letter: the company, the three printed lines, a signature.
  const lx = -1.53;
  const lz = 0.75;
  out.push(
    at("instruction-letter", [lx, top + 0.003, lz], [0.21, 0.004, 0.297], PAPER, { turn: READ, shape: "packed-board" }),
    at("instruction-letter-text", [lx - 0.03, top + 0.0055, lz], [0.2, 0.002, 0.2], PAPER, {
      text: ["BACKBEAT PROPERTIES LLC", "", ...LETTER].join("\n"), oneSide: true, turn: READ, shape: "packed-board",
    }),
    ...signature(lx + 0.09, top + 0.0065, lz),
  );
  // The HOLD tray, its label to the room; one sheet in it, never countersigned.
  const tz = 1.12;
  out.push(
    b("hold-tray", [-1.72, top, tz - 0.17], [-1.4, top + 0.015, tz + 0.17], "#6a6a6a", { shape: "packed-board" }),
    b("hold-tray-lip-w", [-1.72, top, tz - 0.17], [-1.7, top + 0.05, tz + 0.17], "#6a6a6a", { shape: "packed-board" }),
    b("hold-tray-lip-n", [-1.72, top, tz - 0.17], [-1.4, top + 0.05, tz - 0.15], "#6a6a6a", { shape: "packed-board" }),
    b("hold-tray-lip-s", [-1.72, top, tz + 0.15], [-1.4, top + 0.05, tz + 0.17], "#6a6a6a", { shape: "packed-board" }),
    b("hold-tray-label", [-1.4, top, tz - 0.12], [-1.39, top + 0.055, tz + 0.12], CREAM, { text: "HOLD", shape: "packed-board" }),
    at("hold-notice", [-1.56, top + 0.018, tz], [0.28, 0.003, 0.25], PAPER, {
      text: "NOTICE TO VACATE\nM. OKAFOR\nREASON FOR LEAVING: HIS TUESDAYS\nMAY 22, 2024\n______________", oneSide: true, turn: READ, shape: "packed-board",
    }),
  );
  return out;
};

/** The signature at the foot of the letter: the lessor's scribble, as on the lease. */
function signature(x: number, y: number, z: number): Prop[] {
  // Read from the east, the signature runs north; the scribble's wave is across the page.
  const pts: [number, number][] = [[0.0, 0.0], [0.012, 0.012], [-0.006, 0.024], [0.01, 0.036], [0.0, 0.048], [-0.01, 0.06], [0.008, 0.072], [0.012, 0.084], [-0.004, 0.096], [0.006, 0.108]];
  return pts.map(([dx, dz], i) => at(`letter-signature-${i}`, [x + dx, y, z + 0.06 - dz], [0.014, 0.002, 0.014], INK, { turn: 30 + i * 25 }));
}

/** The house agreements on the north wall, at eye height: the same poster as the kitchen's in 3, every rule written. */
const agreements = (): Prop => agreementsPoster("agreements-basement", -1.25, B(1.55), -2.94, "s");

export const m14: Moment = {
  id: "m14",
  item: "Drill holes, basement wall",
  cause: "ignacio",
  outside: "day",
  rooms: HOUSE,
  vantages: vantages([
    ["wall", [1.7, B(1.6), 0.15], [0.7, B(1.45), 1.45]],
    ["desk", [-0.55, B(1.6), -0.6], [-1.6, B(0.76), -0.6]],
    ["tray", [-0.7, B(1.6), 0.95], [-1.56, B(0.78), 1.0]],
    ["poster", [-1.25, B(1.6), -2.25], [-1.25, B(1.55), -2.95]],
    ["door", [3.7, B(1.6), 0.65], [0.6, B(1.3), 1.2]],
  ]),
  start: "wall",
  // The basement, and only the basement: the padded door stands open into it.
  reach: { walk: walkIn(ROOMS.basement) },
  figures: [fig("navy", IGNACIO14, IGNACIO14_FACING)],
  props: [
    ...houseFixtures({ now: true, basementDoor: "none" }),
    ...pergola(true),
    ...openPaddedDoor(),
    ...plate(),
    ...drilling(),
    ...desk(),
    agreements(),
  ],
};
