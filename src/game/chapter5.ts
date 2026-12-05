import { GUEST, type Figure, type BodyPart, type Moment, type Prop, type Vec3 } from "./types";
import {
  CHIMNEY, CREAM, EAST_RIDGE, GLASS, HOUSE, HOUSE_HATCH, INK, PAPER, RIDGE, ROOF_NORTH, ROOMS, S, S2, SAWDUST, SKIN, STEEL, WOOD,
  b, CHAIRS, chain, chair, fig, handOf, houseFixtures, limb, pergola, roofAt, sticker, strung, toward, vantages,
} from "./house";
import {
  BACK_SHAFT, PERGOLA, STOREY, UP_FLIGHT, box, floorArea, flight, gardenBack, gardenFront, loftLadder, mainRoof, rect, seenIn,
  shedSeen, walkIn,
} from "./reach";

// Chapter 5 of docs/design.md (draft 6), the big night, week 7: moments 10,
// 10a, 11 and 12, grey-boxed in the shared house. Each shows its "Facts" list
// and nothing else.
//
// Sightlines, by design:
// - 10: the arch, the kneeling builder, the slip and the sketchbook are on the
//   lawn between the house and the pergola. Pip and the smoke trail are on the
//   north gable of the main roof, seen from anywhere in the garden (best from
//   the back of it); his card is read from the roof itself, up the loft ladder.
//   The kiss is two dark silhouettes against the lit back wall of the shed,
//   seen only through its window: the shed door is shut, so their clothes are
//   never seen.
// - 11: the truck sits in the gap where the side fence was; its door lettering
//   and Jules at the wheel are read from the drive on either side of it. The
//   card Nacho hands the firefighter is read from beside the firefighter, in
//   the drive. Saoirse and Pip are near the eaves of the east wing roof, seen
//   from the garden and the drive, the ladder short of them.
// - 12: the drama is at the north-east corner of the dining room; the cracked
//   pane is behind Kemi and is seen past her from the east. The calendar is
//   read through the glazed door's doorway from inside the kitchen, or through
//   the hall doorway.

const DEG = Math.PI / 180;

const TEAL = "#1B6B72";
const RUST = "#8C3B1B";
const MUSTARD = "#CC9416";
const PINK = "#F0A3C0";
const OLIVE = "#585A20";
const YELLOW = "#F6D93F";
const NAVY = "#1D2A50";
const RED = "#D63B3B";
const SKY = "#93C6EE";
const GREEN = "#3E9A4A";
const PIP_GREY = "#8E8C88";
const CHARCOAL = "#3B3833";
const CLAY = "#b0643c";
const ARCH_WOOD = "#b0814e";
const CHAR = "#2e2620";
const BRICK = "#9a6a52";
const CONCRETE = "#9d978c";
const FENCE = "#7a6248";
const BRASS = "#c8a038";
const SMOKE = ["#8f8a86", "#a7a29c", "#7d7874"];
const FIRE = ["#e8661c", "#f2a02c", "#f6d24a"];

// ---------------------------------------------------------------- helpers (as in deposit.ts)

/** A point `[u, y, w]` in the frame of something centred on `c` and turned `deg` clockwise (as Prop.turn). */
const turned = (c: Vec3, deg: number, [u, y, w]: Vec3): Vec3 => {
  const t = deg * DEG;
  return [c[0] + u * Math.cos(t) - w * Math.sin(t), y, c[2] + u * Math.sin(t) + w * Math.cos(t)];
};

/** A point relative to a figure at `p` facing `heading`: `fwd` ahead, `y` up from the floor, `right` to its right. */
const near = (p: Vec3, heading: number, [fwd, y, right]: Vec3): Vec3 => turned(p, heading - 90, [fwd, y, right]);

/** A box of `size` centred on `p`. */
const at = (id: string, p: Vec3, size: Vec3, color?: string, more: Partial<Prop> = {}): Prop =>
  ({ id, position: p, size, color, ...more });

/** An arm: sleeve cubes from shoulder to wrist, and a hand. */
const arm = (id: string, from: Vec3, to: Vec3, color: string, n: number, hand: BodyPart): Prop[] => limb([
  ...chain(id, from, to, n, 0.07, [color]),
  b(`${id}-hand`, [to[0] - 0.04, to[1] - 0.04, to[2] - 0.04], [to[0] + 0.04, to[1] + 0.04, to[2] + 0.04], SKIN),
], hand);

/** Something flat held up facing the way `heading` points (its lettered side, with `oneSide`, towards there). */
const facingTurn = (heading: number): number => heading + 180;

/** A figure wearing someone else's clothes: the garment colours to draw it in (the dress cues carry the shape). */
const wearing = (f: Figure, color: string, accent?: string): Figure => ({ ...f, color, ...(accent ? { accent } : {}) });

/** `n` cubes along a curve from `a` to `c` that bows up by `lift`, growing from `s0` to `s1`. */
function arc(id: string, a: Vec3, c: Vec3, lift: number, n: number, s0: number, s1: number, colors: string[]): Prop[] {
  const m: Vec3 = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + lift, (a[2] + c[2]) / 2];
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const p = [0, 1, 2].map((k) => (1 - t) * (1 - t) * a[k] + 2 * (1 - t) * t * m[k] + t * t * c[k]) as Vec3;
    const s = s0 + (s1 - s0) * t;
    return at(`${id}-${i}`, p, [s, s, s], colors[i % colors.length], { solid: false, shape: "puff" });
  });
}

/** A tongue of flame standing on `p`. */
const flame = (id: string, [x, y, z]: Vec3, h = 0.5, w = 0.3): Prop[] => [
  b(`${id}-a`, [x - w / 2, y, z - w / 2], [x + w / 2, y + h * 0.55, z + w / 2], FIRE[0], { solid: false, shape: "flame" }),
  b(`${id}-b`, [x - w * 0.32, y, z - w * 0.32], [x + w * 0.32, y + h, z + w * 0.32], FIRE[1], { solid: false, shape: "flame" }),
  b(`${id}-c`, [x - w * 0.14, y + h * 0.35, z - w * 0.14], [x + w * 0.14, y + h * 1.3, z + w * 0.14], FIRE[2], { solid: false, shape: "flame" }),
];

/** Knitting lying on the ground in a line from `a` to `c`, a pink band every forearm. */
const trailing = (id: string, a: Vec3, c: Vec3): Prop[] => {
  const n = Math.max(2, Math.round(Math.hypot(c[0] - a[0], c[2] - a[2]) / 0.11));
  return chain(id, a, c, n, 0.11, [OLIVE, OLIVE, OLIVE, PINK]).map((p) => ({ ...p, size: [0.13, 0.03, 0.13] as Vec3, solid: false, strand: { profile: "flat" as const, width: 0.11, thick: 0.025 } }));
};

// ---------------------------------------------------------------- the arch

interface ArchLook { carved?: boolean; scorched?: boolean }

/**
 * The arch: the size of a bed's headboard on two posts, 1.68 m wide and 2.05
 * high, its carved face towards local +z (south at turn 0). Carving: M & B on
 * the head, XX YEARS on the rail.
 */
function arch(id: string, c: Vec3, turn: number, look: ArchLook = {}): Prop[] {
  const p = (u: number, y: number): Vec3 => turned(c, turn, [u, c[1] + y, 0]);
  const wood = look.scorched ? CHAR : ARCH_WOOD;
  const piece = (part: string, u: number, y: number, size: Vec3, text?: string): Prop[] => {
    if (!look.scorched) return [at(`${id}-${part}`, p(u, y), size, wood, { turn, shape: part.startsWith("post") ? "arch-post" : "round", ...(text && look.carved ? { text, oneSide: true } : {}) })];
    // Scorched: charred flat on the carved side, the wood still showing on the other.
    const half: Vec3 = [size[0], size[1], size[2] / 2];
    return [
      at(`${id}-${part}-front`, turned(c, turn, [u, c[1] + y, size[2] / 4]), half, CHAR, { turn, shape: "timber-charred" }),
      at(`${id}-${part}-back`, turned(c, turn, [u, c[1] + y, -size[2] / 4]), half, "#7a5a3a", { turn, shape: "timber" }),
    ];
  };
  return [
    ...piece("post-w", -0.77, 1.0, [0.14, 2.0, 0.14]),
    ...piece("post-e", 0.77, 1.0, [0.14, 2.0, 0.14]),
    ...piece("head", 0, 1.825, [1.68, 0.45, 0.14], "M & B"),
    ...piece("rail", 0, 1.3, [1.4, 0.24, 0.12], "XX YEARS"),
    // The curved top over the head, as drawn in the sketchbook: drawn only, never in the way.
    at(`${id}-crest`, p(0, 2.05 + 0.16), [1.68, 0.32, 0.14], wood, { turn, solid: false, shape: look.scorched ? "arch-crest-burnt" : "arch-crest" }),
  ];
}

// ---------------------------------------------------------------- the garden that night

interface GardenState {
  pergola: "lit" | "ablaze" | "burnt";
  /** In its frame; lifted out of it (10a: the door itself is placed by the moment); lying on the grass. */
  shed: "shut" | "held" | "off";
  fence: "whole" | "flat";
}

/** The pergola, shed door, side fence and gatepost as they are at each point in the night. */
function gardenThen(g: GardenState): Prop[] {
  const out: Prop[] = [...pergola(g.pergola === "burnt")];
  if (g.pergola === "lit") {
    // Where the trail comes down: the middle slats and the beam beside them have caught.
    out.push(
      ...flame("fire-slat", [4.05, 2.62, -7.5], 0.55, 0.45),
      ...flame("fire-slat-b", [3.7, 2.62, -7.1], 0.35, 0.3),
      ...flame("fire-beam", [4.3, 2.55, -8.4], 0.4, 0.3),
    );
  } else if (g.pergola === "ablaze") {
    for (const [i, x] of [2.7, 3.35, 4.0, 4.65, 5.3].entries()) {
      out.push(...flame(`fire-n-${i}`, [x, 2.55, -8.4], 0.6, 0.35), ...flame(`fire-s-${i}`, [x, 2.55, -6.6], 0.55, 0.35));
      out.push(...flame(`fire-mid-${i}`, [x, 2.65, -7.5], 0.7, 0.4));
    }
    for (const [i, [x, z]] of [[2.6, -8.4], [5.4, -8.4], [2.6, -6.6], [5.4, -6.6]].entries()) {
      out.push(...flame(`fire-post-${i}`, [x, 0.9, z], 0.8, 0.22));
    }
  } else {
    out.push(...arc("smoulder", [4.0, 2.7, -7.5], [3.6, 4.6, -7.9], 0.2, 8, 0.12, 0.3, SMOKE).map((p): Prop => ({ ...p, enlarge: "stretch" })));
  }
  if (g.shed === "shut") {
    out.push(b("shed-door", [-3.2, 0, -9.63], [-2.4, 2.08, -9.57], "#6f5a3e", { solid: true, shape: "shed-door" }));
  } else {
    // (Off its hinges it is a thing on the grass, at its own size.)
    if (g.shed === "off") out.push(b("shed-door", [-3.4, 0, -9.3], [-2.5, 0.05, -7.3], "#6f5a3e", { enlarge: "loose", shape: "shed-door" }));
    out.push(b("shed-hinge", [-3.24, 1.6, -9.62], [-3.18, 1.72, -9.56], "#6a6a6a", { shape: "slab" }));
  }
  if (g.fence === "whole") {
    out.push(b("side-fence-mid", [9.45, 0, -9], [9.55, 1.8, -7], FENCE, { solid: true }));
  } else {
    out.push(
      // (The fence panel as built, lying flat: it grows with the house.)
      b("side-fence-flat", [7.7, 0, -9], [9.5, 0.06, -7], FENCE, { enlarge: "built", shape: "fence-panel" }),
      ...[-8.7, -7.3].map((z, i) => at(`side-fence-rail-${i}`, [8.8, 0.065, z], [1.6, 0.01, 0.24], "#4a3a2a", { turn: i ? 4 : -3, enlarge: "built", shape: "slab" })),
      b("side-fence-stump", [9.45, 0, -9.05], [9.55, 0.5, -8.95], "#6a5238", { enlarge: "built", shape: "post-snapped" }),
    );
  }
  out.push(
    b("gatepost", [9.35, 0, 15.85], [9.65, 1.2, 16.15], BRICK, { solid: true, shape: "pier" }),
    b("gatepost-cap", [9.3, 1.2, 15.8], [9.7, 1.3, 16.2], CONCRETE, { shape: "pier-cap" }),
  );
  return out;
}

// ---------------------------------------------------------------- 10. Pergola burnt

const ARCH10: Vec3 = [4.0, 0, -7.5];
const BART10: Vec3 = [3.75, 0, -6.75];
const MARGO10: Vec3 = [3.85, 0, -5.65];
const WEN10: Vec3 = [3.3, 0, -5.6];
const JULES10: Vec3 = [5.1, 0, -7.0];
const REMI10: Vec3 = [0.6, 0, -7.6];
const SHED_WINDOW: Vec3 = [-1.25, 1.35, -9.6];
const PIP10: Vec3 = [RIDGE.x, RIDGE.y, ROOF_NORTH + 0.4];

const BART10_H = toward(BART10, MARGO10);
const MARGO10_H = toward(MARGO10, BART10);
const WEN10_H = toward(WEN10, ARCH10);
const JULES10_H = toward(JULES10, MARGO10);
const REMI10_H = toward(REMI10, SHED_WINDOW);

const SLIP10 = near(MARGO10, MARGO10_H, [0.32, 1.3, 0.14]);
const CARD10: Vec3 = [PIP10[0] - 0.42, PIP10[1] + 0.62, PIP10[2] - 0.2];
const LIGHTER10: Vec3 = [PIP10[0] + 0.24, PIP10[1] + 0.5, PIP10[2] - 0.28];

/** Bart on one knee, holding the ring box open towards Margo. */
const proposal = (): Prop[] => {
  const h = BART10_H;
  const box = near(BART10, h, [0.42, 0.8, 0]);
  return [
    ...arm("bart10-arm-a", near(BART10, h, [0.02, 0.92, -0.24]), near(BART10, h, [0.38, 0.8, -0.07]), RUST, 5, handOf("rust", "left")),
    ...arm("bart10-arm-b", near(BART10, h, [0.02, 0.92, 0.24]), near(BART10, h, [0.38, 0.8, 0.07]), RUST, 5, handOf("rust", "right")),
    at("ring-box", box, [0.09, 0.05, 0.08], "#8a1c2a", { turn: h, shape: "jewel-box" }),
    at("ring-box-lid", near(BART10, h, [0.38, 0.86, 0]), [0.012, 0.07, 0.09], "#8a1c2a", { turn: h, shape: "slab" }),
    at("ring-box-cushion", near(BART10, h, [0.43, 0.826, 0]), [0.06, 0.006, 0.06], CREAM, { turn: h, shape: "cushion" }),
    at("ring", near(BART10, h, [0.43, 0.845, 0]), [0.035, 0.035, 0.012], BRASS, { turn: h + 90, shape: "band" }),
  ];
};

/** Margo: her left hand holding Wen's, her right holding the slip up towards Bart. */
const margoAndWen = (): Prop[] => {
  const clasp: Vec3 = [(MARGO10[0] + WEN10[0]) / 2, 0.88, (MARGO10[2] + WEN10[2]) / 2 + 0.05];
  return [
    ...arm("margo10-left", near(MARGO10, MARGO10_H, [0.0, 1.38, -0.22]), clasp, TEAL, 5, handOf("teal", "left")),
    ...limb(chain("wen10-right", near(WEN10, WEN10_H, [0.0, 1.05, 0.22]), clasp, 4, 0.07, [GREEN]), handOf("green", "right")),
    ...arm("margo10-right", near(MARGO10, MARGO10_H, [0.0, 1.38, 0.22]), near(MARGO10, MARGO10_H, [0.28, 1.25, 0.14]), TEAL, 5, handOf("teal", "right")),
    at("notice-slip", SLIP10, [0.21, 0.29, 0.006], PAPER, {
      turn: facingTurn(MARGO10_H), oneSide: true, shape: "slab",
      text: "NOTICE TO QUIT\nRECEIVED\nBACKBEAT\nPROPERTIES LTD\nREASON FOR LEAVING:\nTUESDAYS",
    }),
  ];
};

/** Jules beside the arch, the sketchbook held open at the arch drawing, the page towards the lawn. */
const sketchbook10 = (): Prop[] => {
  const h = JULES10_H;
  const t = facingTurn(h);
  return [
    at("sketchbook-cover", near(JULES10, h, [0.37, 1.15, 0]), [0.44, 0.29, 0.012], "#26303a", { turn: t, shape: "slab" }),
    at("sketchbook-left", near(JULES10, h, [0.38, 1.15, -0.11]), [0.2, 0.26, 0.01], PAPER, { turn: t, shape: "slab" }),
    at("sketchbook-page", near(JULES10, h, [0.38, 1.15, 0.11]), [0.2, 0.26, 0.01], PAPER, { turn: t, mark: "arch", oneSide: true, shape: "slab" }),
    ...arm("jules10-arm-a", near(JULES10, h, [0.02, 1.22, -0.19]), near(JULES10, h, [0.36, 1.12, -0.2]), YELLOW, 4, handOf("yellow", "left")),
    ...arm("jules10-arm-b", near(JULES10, h, [0.02, 1.22, 0.19]), near(JULES10, h, [0.36, 1.12, 0.2]), YELLOW, 4, handOf("yellow", "right")),
  ];
};

/** Pip crouched on the north end of the main ridge: a lit lighter, the card, and the smoke trail down to the pergola. */
const pipOnTheRoof = (): Prop[] => [
  ...arm("pip10-arm-a", [PIP10[0] + 0.15, PIP10[1] + 0.55, PIP10[2] - 0.05], LIGHTER10, PIP_GREY, 4, handOf("grey", "right")),
  ...arm("pip10-arm-b", [PIP10[0] - 0.15, PIP10[1] + 0.55, PIP10[2] - 0.05], [CARD10[0] + 0.07, CARD10[1] - 0.1, CARD10[2] - 0.02], PIP_GREY, 4, handOf("grey", "left")),
  at("lighter", [LIGHTER10[0], LIGHTER10[1] + 0.06, LIGHTER10[2]], [0.03, 0.08, 0.02], "#c8322a", { shape: "lighter" }),
  at("lighter-flame", [LIGHTER10[0], LIGHTER10[1] + 0.14, LIGHTER10[2]], [0.025, 0.07, 0.025], FIRE[2], { shape: "flame" }),
  at("roof-card", CARD10, [0.22, 0.14, 0.006], PAPER, { text: "LIGHT WHEN\nSHE SAYS YES", oneSide: true, shape: "slab" }),
  ...arc("smoke-trail", [LIGHTER10[0] + 0.05, LIGHTER10[1] + 0.2, LIGHTER10[2] - 0.1], [4.0, 2.8, -7.4], 1.8, 34, 0.07, 0.22, SMOKE).map((p): Prop => ({ ...p, enlarge: "stretch" })),
];

/**
 * The kiss, through the shed window: two flat dark shapes in profile against
 * the lit back wall. The taller one, on the west, has an afro puff and bends
 * her head down; the other has hair past the shoulders.
 */
const kissInTheShed = (): Prop[] => {
  const z: [number, number] = [-10.07, -10.03];
  const s = (id: string, x0: number, y0: number, x1: number, y1: number): Prop => b(`kiss-${id}`, [x0, y0, z[0]], [x1, y1, z[1]], INK);
  return [
    // The flash on the back wall.
    b("shed-flash", [-1.95, 0.7, -11.56], [-0.6, 2.0, -11.53], "#f8ecc0"),
    // Afro puff, the taller, stooping to kiss: body, neck, head, and the round puff, much wider than the head.
    s("a-body", -1.78, 0, -1.48, 1.22), s("a-neck", -1.6, 1.18, -1.48, 1.3),
    s("a-head", -1.52, 1.24, -1.28, 1.44), s("a-chin", -1.32, 1.26, -1.26, 1.34),
    s("a-puff-1", -1.74, 1.38, -1.36, 1.66), s("a-puff-2", -1.79, 1.44, -1.31, 1.6), s("a-puff-3", -1.7, 1.34, -1.42, 1.7),
    // Hair past the shoulders: body, head tipped up, and the hair down its back to below the shoulder line.
    s("b-body", -1.06, 0, -0.8, 1.2), s("b-neck", -1.08, 1.16, -0.98, 1.28),
    s("b-head", -1.26, 1.26, -1.04, 1.47), s("b-hair-top", -1.18, 1.43, -0.94, 1.52),
    s("b-hair", -1.04, 0.92, -0.86, 1.5),
  ];
};

export const m10: Moment = {
  id: "m10",
  item: "Pergola burnt",
  cause: GUEST,
  outside: "night",
  rooms: HOUSE_HATCH,
  vantages: vantages([
    ["lawn", [5.4, 1.6, -4.5], [4.0, 2.1, -7.5]],
    ["slip", [4.35, 1.6, -7.1], SLIP10],
    ["arch", [4.7, 1.6, -4.3], [4.2, 1.5, -7.5]],
    ["shed", [-1.1, 1.6, -8.3], SHED_WINDOW],
    ["back", [2.1, 1.6, -10.6], [PIP10[0], PIP10[1] - 0.6, PIP10[2]]],
    ["roof", [1.62, RIDGE.y + 1.6, -1.85], CARD10],
    ["loft", [4.9, S2(1.6), 0.6], [4.9, 5.7, 2.6]],
  ]),
  start: "lawn",
  // The garden, all of it but the strip behind the shed, and the patio; then the one way up to the card on the ridge:
  // in at the back door, along the back hall, up the back stair, along the upstairs hall, up the loft ladder and onto
  // the main roof. Seen: the shed (the kiss, through its window), and the air from the ridge to the pergola (the smoke
  // trail and the fire).
  reach: {
    walk: [
      ...gardenFront(),
      ...gardenBack(),
      ...walkIn(ROOMS.patio),
      // The back hall from the back door to a pace past the foot of the up flight.
      ...walkIn(ROOMS.hall, [ROOMS.hall.min[0], ROOMS.hall.min[1], ROOMS.hall.max[0], BACK_SHAFT[3] + 0.6]),
      flight(UP_FLIGHT, 0, S),
      floorArea(rect(ROOMS.upHall), S),
      loftLadder(),
      mainRoof(),
    ],
    seen: [
      shedSeen(),
      // From the north end of the ridge down to the pergola, which is alight.
      box(RIDGE.x - 0.25, 0, PERGOLA[1], PERGOLA[2], RIDGE.y + STOREY, ROOF_NORTH),
    ],
  },
  figures: [
    fig("rust", BART10, BART10_H, { height: 0.68, dress: ["beard", "bib", "knees"] }),
    fig("teal", MARGO10, MARGO10_H),
    fig("green", WEN10, WEN10_H),
    fig("yellow", JULES10, JULES10_H),
    fig("pink", REMI10, REMI10_H, { scarf: 1.0 }),
    fig("mustard", [2.2, 0, -5.6], ARCH10),
    fig("violet", [5.7, 0, -5.4], ARCH10),
    fig("sky", [2.5, 0, -4.6], ARCH10),
    fig("red", [6.6, 0, -6.9], ARCH10),
    fig("navy", [7.1, 0, -4.8], ARCH10),
    fig("grey", PIP10, 0, { sitting: true }),
  ],
  props: [
    ...houseFixtures({ garden: false, hatch: true, week: 7, dress: ["garden"] }),
    ...gardenThen({ pergola: "lit", shed: "shut", fence: "whole" }),
    ...arch("arch", ARCH10, 0, { carved: true }),
    ...proposal(),
    ...margoAndWen(),
    ...sketchbook10(),
    ...pipOnTheRoof(),
    ...kissInTheShed(),
    // Remi's knitting, trailing three paces behind him on the grass.
    ...trailing("knitting-trail", near(REMI10, REMI10_H, [-0.12, 0.015, 0]), near(REMI10, REMI10_H, [-2.1, 0.015, 0.15])),
    // Sawdust where the arch was set up.
    b("sawdust", [3.4, 0, -7.2], [4.6, 0.01, -6.9], SAWDUST),
  ],
  lamps: [[4.0, 2.2, -7.5], [-1.25, 1.7, -10.8], [3.8, 1.8, -5.8]],
};

// ---------------------------------------------------------------- 10a. Shed door off its hinges

const SHED_DOORWAY: Vec3 = [-2.8, 0, -9.6];
const REMI10A: Vec3 = [-1.75, 0, -8.35];
const REMI10A_H = toward(REMI10A, SHED_DOORWAY);
const KEMI10A: Vec3 = [-3.3, 0, -9.05];
const FITZ10A: Vec3 = [-2.15, 0, -9.1];
const HANNE10A = near(REMI10A, REMI10A_H, [-0.45, 0, 0.12]);
const HANNE10A_H = toward(HANNE10A, KEMI10A);
/** Where Remi holds the door: in front of him, its width across his arms, a hand's breadth off the grass. */
const DOOR10A = near(REMI10A, REMI10A_H, [0.42, 1.16, 0]);

/** Remi, arms out wide, the shed door held clear of its frame; Hanne's hand on his shoulder. */
const doorHeld = (): Prop[] => {
  const h = REMI10A_H;
  return [
    at("shed-door", DOOR10A, [0.8, 2.08, 0.05], "#6f5a3e", { turn: h, solid: true, enlarge: "loose", shape: "shed-door" }),
    ...arm("remi10a-arm-l", near(REMI10A, h, [0.02, 1.36, -0.2]), near(REMI10A, h, [0.38, 1.1, -0.42]), PINK, 5, handOf("pink", "left")),
    ...arm("remi10a-arm-r", near(REMI10A, h, [0.02, 1.36, 0.2]), near(REMI10A, h, [0.38, 1.1, 0.42]), PINK, 5, handOf("pink", "right")),
    ...arm("hanne10a-arm", near(HANNE10A, HANNE10A_H, [0.02, 1.38, 0.2]), near(REMI10A, h, [0.0, 1.4, 0.2]), SKY, 5, handOf("sky", "right")),
  ];
};

/** Inside the shed, seen through the empty doorway: the kiln, the potter's wheel (chilli sticker), a shelf of dice. */
const shedInside = (): Prop[] => {
  const dice = ["#f4f1e8", RED, "#2b6cb0", GREEN, MUSTARD, INK, "#f4f1e8", RED];
  return [
    // The kiln in the back west corner: a squat box on legs, lid and a flue.
    b("kiln-body", [-3.45, 0.18, -11.55], [-2.85, 0.92, -10.95], "#7c7670", { solid: true, shape: "round" }),
    ...[[-3.42, -11.52], [-2.88, -11.52], [-3.42, -10.98], [-2.88, -10.98]].map(([x, z], i) => b(`kiln-leg-${i}`, [x, 0, z], [x + 0.03, 0.18, z + 0.03], STEEL, { shape: "cylinder-y" })),
    b("kiln-lid", [-3.47, 0.92, -11.57], [-2.83, 0.98, -10.93], "#5e5954", { shape: "slab" }),
    b("kiln-flue", [-3.2, 0.98, -11.3], [-3.1, 1.2, -11.2], STEEL, { shape: "cylinder-y" }),
    b("kiln-dial", [-3.2, 0.62, -10.95], [-3.1, 0.72, -10.93], INK, { shape: "disc" }),
    // The potter's wheel in the middle of the floor, the sticker on the front of its body.
    at("wheel-body", [-2.8, 0.22, -10.3], [0.42, 0.44, 0.42], "#cfcac0", { solid: true, shape: "round" }),
    sticker("wheel-sticker", [-2.8, 0.26, -10.085], "chilli", "z", 0.13),
    b("wheel-tray", [-3.06, 0.44, -10.56], [-2.54, 0.5, -10.04], "#a9a49a", { shape: "disc" }),
    b("wheel-head", [-2.94, 0.5, -10.44], [-2.66, 0.53, -10.16], STEEL, { shape: "disc" }),
    b("wheel-clay", [-2.86, 0.53, -10.36], [-2.74, 0.66, -10.24], CLAY, { shape: "dome" }),
    b("wheel-stool", [-2.3, 0, -10.44], [-2.06, 0.42, -10.16], WOOD, { shape: "cylinder-y" }),
    // The shelf of dice on the back wall.
    ...[0.95, 1.35].flatMap((y, k) => [
      b(`dice-shelf-${k}`, [-2.75, y - 0.03, -11.58], [-1.85, y, -11.36], WOOD, { solid: true, shape: "slab" }),
      ...dice.map((c, i) => b(`die-${k}-${i}`, [-2.7 + i * 0.105, y, -11.5], [-2.64 + i * 0.105, y + 0.06, -11.44], c, { shape: "round" })),
    ]),
    b("dice-shelf-bracket-w", [-2.72, 0.8, -11.58], [-2.69, 1.35, -11.5], STEEL, { shape: "slab" }),
    b("dice-shelf-bracket-e", [-1.91, 0.8, -11.58], [-1.88, 1.35, -11.5], STEEL, { shape: "slab" }),
  ];
};

export const m10a: Moment = {
  id: "m10a",
  item: "Shed door off its hinges",
  cause: "remi",
  outside: "night",
  rooms: HOUSE_HATCH,
  vantages: vantages([
    ["yard", [-2.7, 1.6, -6.3], [-2.5, 1.1, -9.2]],
    ["doorway", [-2.8, 1.6, -7.0], [-2.75, 0.8, -11.0]],
    ["west", [-4.3, 1.6, -7.8], [-2.5, 1.2, -9.0]],
    ["east", [-0.6, 1.6, -9.1], [-1.75, 1.35, -8.35]],
    ["lawn", [-1.0, 1.6, -6.6], [-2.2, 1.2, -8.8]],
  ]),
  start: "yard",
  // The west corner of the garden in front of the shed, from the garden wall to a little east of the shed. Seen: the
  // shed, through its empty doorway (the kiln, the wheel, the dice).
  reach: {
    walk: walkIn(ROOMS.garden, [ROOMS.garden.min[0], ROOMS.shed.max[1], ROOMS.shed.max[0] + 1, -5.6]),
    seen: [shedSeen()],
  },
  figures: [
    fig("pink", REMI10A, REMI10A_H),
    fig("sky", HANNE10A, HANNE10A_H),
    wearing(fig("stripes", KEMI10A, toward(KEMI10A, DOOR10A), { dress: ["puff", "cloak", "clay"] }), OLIVE),
    wearing(fig("olive", FITZ10A, toward(FITZ10A, DOOR10A), { dress: ["long", "stripes"] }), INK, CREAM),
  ],
  props: [
    ...houseFixtures({ garden: false, hatch: true, week: 7, dress: ["garden"] }),
    ...gardenThen({ pergola: "lit", shed: "held", fence: "whole" }),
    ...arch("arch", ARCH10, 0, { carved: true }),
    b("sawdust", [3.4, 0, -7.2], [4.6, 0.01, -6.9], SAWDUST),
    ...doorHeld(),
    ...shedInside(),
  ],
  lamps: [[-2.3, 2.0, -10.7], [-1.6, 2.2, -7.6], [4.0, 2.2, -7.5]],
};

// ---------------------------------------------------------------- 11. Side fence flattened

const TRUCK = { x0: 8.3, cab: 10.9, x1: 12.4, z0: -8.9, z1: -7.1 };
const ARCH11: Vec3 = [6.95, 0, -7.95];
const BART11: Vec3 = [6.45, 0, -7.95];
const JULES11: Vec3 = [11.32, 0.98, -8.0];
const FIREFIGHTER: Vec3 = [10.95, 0, -3.75];
const NACHO11: Vec3 = [11.75, 0, -4.55];
const NACHO11_H = toward(NACHO11, FIREFIGHTER);
const FIREFIGHTER_H = toward(FIREFIGHTER, NACHO11);
const CARD11 = near(NACHO11, NACHO11_H, [0.44, 1.22, 0.08]);
const SAOIRSE11: Vec3 = [9.12, roofAt(9.12, -2.25) ?? 5.8, -2.25];
const PIP11: Vec3 = [9.3, roofAt(9.3, -2.5) ?? 5.7, -2.5];
const FIRE_AT: Vec3 = [4.0, 0, -7.5];
const REMI11: Vec3 = [0.8, 0, -6.3];
const REMI11_H = toward(REMI11, FIRE_AT);

/** Bart's truck, backed in through the fence and now pulling forward over it, its cab in the drive. */
function truck(): Prop[] {
  const { x0, cab, x1, z0, z1 } = TRUCK;
  const BODY = "#3f5a6a";
  const out: Prop[] = [
    b("truck-chassis", [x0 + 0.2, 0.35, z0 + 0.3], [x1 - 0.2, 0.55, z1 - 0.3], INK, { solid: true, shape: "chassis" }),
    b("truck-bed", [x0, 0.55, z0], [cab - 0.05, 0.7, z1], BODY, { solid: true, shape: "slab" }),
    b("truck-bed-side-n", [x0, 0.7, z0], [cab - 0.05, 1.0, z0 + 0.06], BODY, { shape: "pickup-side" }),
    b("truck-bed-side-s", [x0, 0.7, z1 - 0.06], [cab - 0.05, 1.0, z1], BODY, { shape: "pickup-side" }),
    b("truck-tailgate", [x0, 0.7, z0], [x0 + 0.06, 1.0, z1], BODY, { shape: "pickup-tailgate" }),
    b("truck-hook", [x0 - 0.12, 0.5, -8.04], [x0, 0.6, -7.96], STEEL, { shape: "cylinder-x" }),
    // The cab: solid below the windows, open side windows, a back wall, pillars and a roof.
    b("cab-floor", [cab, 0.55, z0], [x1, 0.62, z1], BODY, { solid: true, shape: "slab" }),
    b("cab-front", [x1 - 0.1, 0.55, z0], [x1, 1.4, z1], BODY, { shape: "pickup-nose" }),
    b("cab-side-n", [cab, 0.55, z0], [x1, 0.62, z0 + 0.05], BODY, { shape: "slab" }),
    b("cab-side-s", [cab, 0.55, z1 - 0.05], [x1, 0.62, z1], BODY, { shape: "slab" }),
    b("cab-back", [cab, 0.62, z0], [cab + 0.07, 2.05, z1], BODY, { shape: "cab-back" }),
    ...[z0, z1 - 0.08].map((z, i) => b(`cab-pillar-${i}`, [x1 - 0.1, 1.4, z], [x1, 2.05, z + 0.08], BODY, { shape: i ? "pickup-pillar-r" : "pickup-pillar-l" })),
    b("cab-roof", [cab, 2.05, z0], [x1, 2.13, z1], BODY, { shape: "pickup-roof" }),
    b("seat", [11.05, 0.62, -8.6], [11.5, 0.98, -7.4], "#2a2a2a", { shape: "cushion" }),
    b("seat-back", [10.98, 0.98, -8.6], [11.06, 1.6, -7.4], "#2a2a2a", { shape: "seat-back" }),
    b("dashboard", [12.0, 1.1, -8.85], [12.3, 1.3, -7.15], "#2a2a2a", { shape: "round" }),
    b("steering-wheel", [11.86, 1.18, -8.17], [11.9, 1.5, -7.85], INK, { shape: "steering-wheel" }),
    b("jules11-hand-a", [11.8, 1.44, -8.14], [11.86, 1.5, -8.06], SKIN, { body: handOf("yellow", "left") }),
    b("jules11-hand-b", [11.8, 1.44, -7.94], [11.86, 1.5, -7.86], SKIN, { body: handOf("yellow", "right") }),
    ...limb(chain("jules11-arm-a", [11.42, 1.55, -8.15], [11.8, 1.47, -8.1], 4, 0.07, [YELLOW])),
    ...limb(chain("jules11-arm-b", [11.42, 1.55, -7.85], [11.8, 1.47, -7.9], 4, 0.07, [YELLOW])),
    // The doors, both sides: a painted sign panel each.
    ...[[z0 - 0.03, z0], [z1, z1 + 0.03]].map(([za, zb], i) =>
      b(`truck-door-${i}`, [11.0, 0.66, za], [11.85, 1.36, zb], "#e8e1d0", { text: "LINDQVIST\nJOINERY", shape: "round" })),
  ];
  // Wheels; the back pair up on the flattened fence.
  for (const [x, y] of [[9.0, 0.06], [11.65, 0]]) {
    for (const [i, z] of [z0 - 0.02, z1 + 0.02].entries()) {
      // The back wheels place the truck when the house is enlarged: they stay up on the flattened fence.
      out.push(b(`truck-wheel-${x}-${i}`, [x - 0.35, y, z - 0.13], [x + 0.35, y + 0.7, z + 0.13], "#1e1e1e", { shape: "wheel", ...(y ? { enlarge: "anchor" as const } : {}) }));
    }
  }
  return out;
}

/** The fire engine's nose in the drive, beside the house, and its ladder against the east wing, short of the roof. */
function fireEngine(): Prop[] {
  const ENGINE = "#b8241c";
  const out: Prop[] = [
    b("engine-body", [9.8, 0.4, -2.3], [12.4, 2.7, 2.4], ENGINE, { solid: true, shape: "fire-engine" }),
    b("engine-bumper", [9.75, 0.3, -2.42], [12.45, 0.62, -2.28], STEEL, { shape: "round" }),
    b("engine-windscreen", [10.0, 1.55, -2.32], [12.2, 2.5, -2.3], "#2a3440", { covered: true }),
    b("engine-light-a", [10.05, 0.8, -2.33], [10.4, 1.0, -2.3], "#f4f1e8", { covered: true }),
    b("engine-light-b", [11.8, 0.8, -2.33], [12.15, 1.0, -2.3], "#f4f1e8", { covered: true }),
    b("engine-beacon", [10.6, 2.7, -2.1], [11.6, 2.85, -1.9], "#3a7ad8", { shape: "light-bar" }),
    ...[-1.6, 1.6].flatMap((z, i) => [
      b(`engine-wheel-${i}-w`, [9.72, 0, z - 0.45], [9.85, 0.9, z + 0.45], "#1e1e1e", { shape: "wheel" }),
      b(`engine-wheel-${i}-e`, [12.35, 0, z - 0.45], [12.48, 0.9, z + 0.45], "#1e1e1e", { shape: "wheel" }),
    ]),
  ];
  // The ladder, leaning on the north end of the east wing's wall, its top well short of the eaves.
  const foot: Vec3 = [10.45, 0, -2.95];
  const top: Vec3 = [9.62, 4.55, -2.95];
  for (const [i, dz] of [-0.2, 0.2].entries()) {
    const rail = chain(`fire-ladder-rail-${i}`, [foot[0], foot[1] + 0.03, foot[2] + dz], [top[0], top[1], top[2] + dz], 24, 0.05, [STEEL]);
    out.push(...strung(rail, { profile: "flat", upright: true, width: 0.085, thick: 0.03 }).map((p) => ({ ...p, solid: false })));
    // A rubber foot on each rail.
    out.push(at(`fire-ladder-foot-${i}`, [foot[0] + 0.01, 0.035, foot[2] + dz], [0.1, 0.07, 0.07], "#2a2826", { solid: false, shape: "ladder-foot" }));
  }
  for (let k = 1; k < 15; k++) {
    const t = k / 15;
    const p: Vec3 = [foot[0] + (top[0] - foot[0]) * t, foot[1] + (top[1] - foot[1]) * t, foot[2]];
    out.push(at(`fire-ladder-rung-${k}`, p, [0.04, 0.04, 0.4], STEEL, { solid: false, shape: "rung" }));
  }
  // (The ladder is one rigid thing, its top against the wall.)
  return out.map((p): Prop => (p.id.startsWith("fire-ladder") ? { ...p, enlarge: { with: "fire-ladder" } } : p));
}

/** Saoirse in a harness, roped to the chimney, leaning back on the slope with an arm round Pip. */
const roofRescue = (): Prop[] => {
  const harness: Vec3 = [SAOIRSE11[0], SAOIRSE11[1] + 0.95, SAOIRSE11[2] - 0.05];
  return [
    ...strung(chain("rescue-rope", [CHIMNEY[0] + 0.05, EAST_RIDGE.y + 0.3, CHIMNEY[2] - 0.27], harness, 16, 0.035, ["#d8c8a0", "#c8322a"]), { profile: "round", width: 0.028 }).map((p): Prop => ({ ...p, enlarge: "stretch" })),
    ...arm("saoirse11-arm", near(SAOIRSE11, 0, [0.0, 1.32, 0.2]), [PIP11[0] + 0.18, PIP11[1] + 0.62, PIP11[2] + 0.05], RED, 5, handOf("red", "right")),
    b("pip11-hand", [PIP11[0] - 0.26, PIP11[1], PIP11[2] - 0.05], [PIP11[0] - 0.18, PIP11[1] + 0.05, PIP11[2] + 0.05], SKIN, { body: handOf("grey", "left") }),
  ];
};

export const m11: Moment = {
  id: "m11",
  item: "Side fence flattened",
  cause: "jules",
  outside: "night",
  rooms: HOUSE_HATCH,
  vantages: vantages([
    ["garden", [6.7, 1.6, -5.4], [8.9, 0.4, -8.1]],
    ["cab", [11.6, 1.6, -6.0], [11.4, 1.2, -7.1]],
    ["drive north", [11.5, 1.6, -11.2], [11.4, 1.1, -8.9]],
    ["card", [11.2, 1.6, -3.25], CARD11],
    ["lawn", [5.0, 1.6, -10.8], [9.0, 6.4, -2.3]],
    ["roof", [8.1, (roofAt(8.1, -0.9) ?? 6.4) + 1.6, -0.9], [9.1, 6.3, -2.4]],
    ["loft", [4.9, S2(1.6), 0.6], [4.9, 5.7, 2.6]],
  ]),
  start: "garden",
  // The garden east of the shed and the drive north of the fire engine, the truck straddling the two. Seen: the corner
  // by the shed (the two in each other's clothes), the truck with its driver, the burning pergola, and the corner of
  // the east wing from the ladder's foot to the chimney (the rescue on the roof).
  reach: {
    walk: [
      ...walkIn(ROOMS.garden, [ROOMS.shed.max[0], ROOMS.garden.min[1], ROOMS.garden.max[0], ROOMS.garden.max[1]]),
      // The fire engine's nose is at z -2.3 (fireEngine below).
      ...walkIn(ROOMS.drive, [ROOMS.drive.min[0], ROOMS.drive.min[1], ROOMS.drive.max[0], -2.3]),
    ],
    seen: [
      // The two by the shed, and the far end of the knitting trailing behind the one turned to the fire.
      seenIn(ROOMS.garden, [ROOMS.shed.min[0] + 0.5, ROOMS.shed.max[1], ROOMS.shed.max[0], -5.3], 2.6),
      // Jules at the wheel, the door lettering.
      box(TRUCK.x0, 0, TRUCK.z0, TRUCK.x1, 2.6, TRUCK.z1),
      // The pergola ablaze.
      box(PERGOLA[0], 0, PERGOLA[1], PERGOLA[2], 3.6, PERGOLA[3]),
      // The ladder short of the eaves, Saoirse roped to the chimney, Pip.
      box(7.5, 0, ROOF_NORTH, 10.6, EAST_RIDGE.y + 1.1, CHIMNEY[2] + 0.45),
    ],
  },
  figures: [
    fig("yellow", JULES11, 90, { sitting: true }),
    fig("rust", BART11, 90),
    wearing(fig("stripes", [-2.3, 0, -8.15], FIRE_AT, { dress: ["puff", "cloak", "clay"] }), OLIVE),
    wearing(fig("olive", [-1.45, 0, -8.55], FIRE_AT, { dress: ["long", "stripes"] }), INK, CREAM),
    fig("pink", REMI11, REMI11_H, { scarf: 1.0 }),
    fig("mustard", [2.0, 0, -5.0], FIRE_AT),
    fig("violet", [4.1, 0, -4.6], FIRE_AT),
    fig("sky", [7.6, 0, -4.4], FIRE_AT),
    fig("teal", [1.1, 0, -8.1], FIRE_AT),
    fig("green", [5.9, 0, -4.5], FIRE_AT),
    fig("red", SAOIRSE11, 0, { dress: ["braid", "harness"] }),
    fig("grey", PIP11, 0, { sitting: true }),
    fig("charcoal", FIREFIGHTER, FIREFIGHTER_H),
    fig("navy", NACHO11, NACHO11_H),
  ],
  props: [
    ...houseFixtures({ garden: false, hatch: true, week: 7 }),
    ...gardenThen({ pergola: "ablaze", shed: "off", fence: "flat" }),
    ...truck(),
    // The taut tow rope from the truck's hook to the arch, and Bart at the other end holding it up.
    ...arch("arch", ARCH11, 90, { carved: true }),
    ...strung(chain("tow-rope", [TRUCK.x0 - 0.12, 0.56, -8.0], [ARCH11[0] + 0.08, 1.25, -7.98], 14, 0.035, ["#d8c8a0"]), { profile: "round", width: 0.03 }).map((p): Prop => ({ ...p, enlarge: "stretch" })),
    ...arm("bart11-arm-a", near(BART11, 90, [0.02, 1.35, -0.28]), [ARCH11[0] - 0.08, 1.3, -8.62], RUST, 6, handOf("rust", "left")),
    ...arm("bart11-arm-b", near(BART11, 90, [0.02, 1.35, 0.28]), [ARCH11[0] - 0.08, 1.3, -7.28], RUST, 6, handOf("rust", "right")),
    ...fireEngine(),
    // Nacho hands the firefighter a card.
    ...arm("nacho11-arm", near(NACHO11, NACHO11_H, [0.02, 1.38, 0.2]), near(NACHO11, NACHO11_H, [0.38, 1.22, 0.1]), NAVY, 5, handOf("navy", "right")),
    at("company-card", CARD11, [0.15, 0.09, 0.004], "#f4f1e8", { text: "BACKBEAT\nPROPERTIES LTD", oneSide: true, turn: facingTurn(NACHO11_H) }),
    // (The two keep their distance when the house is enlarged: the card is between them.)
    ...arm("firefighter-arm", near(FIREFIGHTER, FIREFIGHTER_H, [0.02, 1.38, -0.24]), near(FIREFIGHTER, FIREFIGHTER_H, [0.42, 1.2, -0.06]), CHARCOAL, 5, handOf("charcoal", "left")).map((p): Prop => ({ ...p, enlarge: { with: "navy" } })),
    ...roofRescue(),
    // Remi's knitting, as in 10.
    ...trailing("knitting-trail", near(REMI11, REMI11_H, [-0.12, 0.015, 0]), near(REMI11, REMI11_H, [-2.1, 0.015, 0.15])),
  ],
  lamps: [[4.0, 2.4, -7.5], [8.0, 2.0, -7.0], [9.0, 6.6, -2.0]],
};

// ---------------------------------------------------------------- 12. Cracked pane, dining room door

/** The table (two doors on trestles), dragged north towards the kitchen door that night. */
const TABLE12 = { x0: -0.6, x1: 1.8, z0: 1.4, z1: 2.4, top: 0.76 };
// Backed up to the door, an upper arm's length from the pane, so her elbow goes through it and no further.
const KEMI12: Vec3 = [2.22, 0, 0.82];
const REMI12: Vec3 = [2.15, 0, 1.85];
const REMI12_H = toward(REMI12, KEMI12);
const HANNE12 = near(REMI12, REMI12_H, [-0.05, 0, 0.42]);
const HANNE12_H = toward(HANNE12, KEMI12);
const FITZ12: Vec3 = [1.72, 0, 1.0];
const MARGO12: Vec3 = [-0.9, 0, 1.9];
const ARCH12: Vec3 = [-2.0, 0.03, 4.1];
const MARGO12_H = toward(MARGO12, ARCH12);
const WEN12: Vec3 = [-1.25, 0, 1.3];
const DEV12: Vec3 = [-0.45, 0, 2.95];
const PIP12: Vec3 = [1.35, 0, 3.05];
const DEV12_H = toward(DEV12, PIP12);
const PIP12_H = toward(PIP12, DEV12);
const TAMSIN12: Vec3 = [0.15, 0.46, 2.62];
const JULES12: Vec3 = [0.55, 0, 3.4];
const SAOIRSE12 = near(HANNE12, HANNE12_H, [-0.55, 0, 0.05]);
const NACHO12: Vec3 = [2.5, 0, 4.4];
const BART12: Vec3 = [-3.25, 0, 4.1];
const KEMI12_H = toward(KEMI12, REMI12);
const FITZ_REACH: Vec3 = [2.42, 1.15, 1.62];
const FITZ12_H = toward(FITZ12, FITZ_REACH);
const SCARF_NECK: Vec3 = [HANNE12[0], 1.44, HANNE12[2]];
const REMI_RIGHT_HAND = near(REMI12, REMI12_H, [0.18, 1.38, 0.28]);
const REMI_LEFT_HAND = near(REMI12, REMI12_H, [0.36, 1.0, -0.2]);
const RING12: Vec3 = [1.88, 0.88, 1.45];

/** The table in 12: the burn from game night on it. */
const table12 = (): Prop[] => {
  const { x0, x1, z0, z1, top } = TABLE12;
  const xm = (x0 + x1) / 2;
  return [
    b("table-top-a", [x0, top - 0.04, z0], [xm, top, z1], "#C5B9AE", { shape: "slab" }),
    b("table-top-b", [xm, top - 0.04, z0], [x1, top, z1], "#BFB3A8", { shape: "slab" }),
    ...[x0 + 0.2, xm, x1 - 0.2].flatMap((x, i) => [
      b(`trestle-a-${i}`, [x - 0.03, 0, z0 + 0.05], [x + 0.03, top - 0.04, z0 + 0.11], "#C5B9AE", { shape: "timber" }),
      b(`trestle-b-${i}`, [x - 0.03, 0, z1 - 0.11], [x + 0.03, top - 0.04, z1 - 0.05], "#C5B9AE", { shape: "timber" }),
      b(`trestle-top-${i}`, [x - 0.05, top - 0.08, z0 + 0.05], [x + 0.05, top - 0.04, z1 - 0.05], "#C5B9AE", { solid: true, shape: "timber" }),
    ]),
    b("table-burn", [x1 - 0.85, top + 0.001, z0 + 0.47], [x1 - 0.5, top + 0.004, z0 + 0.8], "#2a2018"),
  ];
};

/**
 * The glazed door, swung back flat against the dining room wall east of its
 * doorway (where it is in the present day), Kemi's elbow through its lower
 * east pane: the glass cracked round it, shards in the air.
 */
const glazedDoor12 = (): Prop[] => {
  const [x0, x1, z0, z1] = [1.62, 2.52, 0.54, 0.58];
  const F = "#c9b08a";
  const f = (id: string, a: number, ya: number, c: number, yc: number, color = F): Prop => b(`glazed-${id}`, [a, ya, z0], [c, yc, z1], color, { shape: "slab" });
  const out: Prop[] = [
    f("stile-w", x0, 0, x0 + 0.08, 2.05), f("stile-e", x1 - 0.08, 0, x1, 2.05), f("stile-mid", 2.03, 0.9, 2.11, 2.0),
    f("rail-bottom", x0, 0, x1, 0.9), f("rail-top", x0, 1.97, x1, 2.05), f("rail-a", x0, 1.25, x1, 1.31), f("rail-b", x0, 1.62, x1, 1.68),
  ];
  const panes = [[x0 + 0.08, 2.03], [2.11, x1 - 0.08]];
  const rows = [[0.9, 1.25], [1.31, 1.62], [1.68, 1.97]];
  panes.forEach(([a, c], i) => rows.forEach(([ya, yc], j) => {
    if (i === 1 && j === 0) return;
    out.push(f(`pane-${i}-${j}`, a, ya, c, yc, GLASS));
  }));
  // The broken pane: glass round a hole where the elbow is, cracks running out from it.
  const g = (id: string, a: number, ya: number, c: number, yc: number): Prop => f(`pane-1-0-${id}`, a, ya, c, yc, GLASS);
  out.push(g("w", 2.11, 0.9, 2.3, 1.25), g("top", 2.3, 1.2, 2.44, 1.25), g("bottom", 2.3, 0.9, 2.44, 1.03));
  const crack = (k: number, a: Vec3, c: Vec3): Prop => b(`glazed-crack-${k}`, a, c, "#2e3a3e");
  const zc = z1 + 0.004;
  out.push(
    crack(0, [2.13, 1.06, z1], [2.3, 1.075, zc]),
    crack(1, [2.27, 1.15, z1], [2.285, 1.24, zc]),
    crack(2, [2.2, 1.12, z1], [2.3, 1.13, zc]),
    crack(3, [2.29, 0.92, z1], [2.3, 0.98, zc]),
    crack(4, [2.3, 1.2, z1], [2.42, 1.21, zc]),
  );
  // Shards in the air below the elbow, between the door and her back (the wall is close behind the door).
  for (const [i, [x, y, z]] of [[2.36, 0.88, 0.62], [2.44, 0.74, 0.64], [2.3, 0.6, 0.62], [2.47, 0.46, 0.65], [2.38, 0.32, 0.63]].entries()) {
    out.push(at(`shard-${i}`, [x, y, z], [0.05, 0.035, 0.008], GLASS, { turn: i * 37, shape: "shard" }));
  }
  return out;
};

/**
 * Kemi, backing into the door: her left elbow thrust back through the pane, the hand forward at her hip. The elbow is
 * within an upper arm's length of her shoulder (the figure's arm points at it and is no longer), just past the glass.
 */
const kemiElbow = (): Prop[] => {
  const shoulder = near(KEMI12, KEMI12_H, [-0.02, 1.4, -0.12]);
  const elbow: Vec3 = [2.37, 1.1, 0.57];
  const hand = near(KEMI12, KEMI12_H, [0.16, 0.92, -0.05]);
  return [
    ...limb(chain("kemi12-upper", shoulder, elbow, 5, 0.075, [OLIVE]), handOf("stripes", "left", "elbow")),
    ...arm("kemi12-fore", elbow, hand, OLIVE, 4, handOf("stripes", "left")),
  ];
};

/** Remi: the ring just let go of from his bare left hand; his right hand winding the finished scarf round Hanne's neck. */
const ringAndScarf = (): Prop[] => {
  const loop: Prop[] = Array.from({ length: 10 }, (_, i) => {
    const t = (i / 10) * Math.PI * 2;
    return at(`scarf-loop-${i}`, [SCARF_NECK[0] + Math.cos(t) * 0.13, SCARF_NECK[1] + (i % 2) * 0.03, SCARF_NECK[2] + Math.sin(t) * 0.13], [0.09, 0.09, 0.09], i === 3 ? PINK : OLIVE, { solid: false, strand: { profile: "flat", upright: true, width: 0.09, thick: 0.03 } });
  });
  const end: Vec3 = [REMI_RIGHT_HAND[0] - 0.04, 0.55, REMI_RIGHT_HAND[2] + 0.06];
  return [
    ...loop,
    ...strung(chain("scarf-run", [SCARF_NECK[0] - 0.12, SCARF_NECK[1], SCARF_NECK[2] + 0.02], REMI_RIGHT_HAND, 4, 0.09, [OLIVE]), { profile: "flat", upright: true, width: 0.09, thick: 0.03 }),
    ...strung(chain("scarf-hang", REMI_RIGHT_HAND, end, 7, 0.09, [OLIVE, OLIVE, PINK]), { profile: "flat", width: 0.09, thick: 0.03 }),
    ...[-0.03, 0.0, 0.03].map((dx, i) => b(`scarf-tassel-${i}`, [end[0] + dx - 0.008, end[1] - 0.14, end[2] - 0.008], [end[0] + dx + 0.008, end[1] - 0.04, end[2] + 0.008], OLIVE, { shape: "cylinder-y" })),
    ...arm("remi12-right", near(REMI12, REMI12_H, [0.0, 1.22, 0.27]), REMI_RIGHT_HAND, PINK, 5, handOf("pink", "right")),
    // The left hand, open, fingers spread, bare.
    ...limb(chain("remi12-left", near(REMI12, REMI12_H, [0.0, 1.22, -0.27]), REMI_LEFT_HAND, 5, 0.07, [PINK])),
    at("remi12-palm", REMI_LEFT_HAND, [0.09, 0.03, 0.09], SKIN, { turn: REMI12_H, body: handOf("pink", "left") }),
    ...[-0.04, -0.013, 0.013, 0.04].map((d, i) => at(`remi12-finger-${i}`, near(REMI_LEFT_HAND, REMI12_H, [0.07, REMI_LEFT_HAND[1], d * 1.4]), [0.06, 0.015, 0.015], SKIN, { turn: REMI12_H - 90 + d * 400, body: true })),
    // The ring, in mid-air, on its way to the table in front of Kemi.
    at("wedding-ring", RING12, [0.05, 0.05, 0.012], BRASS, { turn: 30, shape: "band" }),
    at("wedding-ring-hole", RING12, [0.026, 0.026, 0.014], "#3a3026", { turn: 30, covered: true }),
  ];
};

/**
 * Hanne holds out a necklace of clay beads to Kemi by its two ends, the clasp undone: a cord hanging in a deep loop
 * between her pinching fingers, the beads strung close together round the bottom of it, a few centimetres of bare
 * cord and half a clasp at each end.
 */
const necklace = (): Prop[] => {
  const h = HANNE12_H;
  const handA = near(HANNE12, h, [0.48, 1.2, -0.1]);
  const handB = near(HANNE12, h, [0.48, 1.2, 0.1]);
  // The cord hangs as a catenary from the clasps (just under the fingers), 0.2 m apart, half a metre of cord.
  const half = 0.1;
  const len = 0.25; // half the cord
  let lo = 0.01;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const a = (lo + hi) / 2;
    if (a * Math.sinh(half / a) > len) lo = a;
    else hi = a;
  }
  const a = (lo + hi) / 2;
  const top = 1.18; // the bottom of each clasp, the ring tucked up into her fingers
  const sag = a * (Math.cosh(half / a) - 1);
  // A point on the cord by its distance along from the middle (negative towards hand A).
  const along = (d: number): Vec3 => {
    const x = a * Math.asinh(d / a);
    const y = top - sag + a * (Math.cosh(x / a) - 1);
    return near(HANNE12, h, [0.48, y, x]);
  };
  // Eleven beads, a little uneven in size, threaded close round the bottom of the loop.
  // All of it moves with her as one piece (the loop hangs free of her arms, so would otherwise stay put).
  const hers = { enlarge: { with: "sky" } } as const;
  const sizes = Array.from({ length: 11 }, (_, i) => 0.035 * (0.88 + 0.24 * ((i * 7) % 5) / 4));
  const run = sizes.reduce((t, d) => t + d, 0) + 0.002 * 10;
  let d = -run / 2;
  const beads: Prop[] = sizes.map((size, i) => {
    const c = d + size / 2;
    d += size + 0.002;
    return at(`bead-${i}`, along(c), [size, size, size], i % 3 ? CLAY : CREAM, { solid: false, shape: "ball", ...hers });
  });
  // The cord through them, clasp to clasp.
  const cord: Prop[] = Array.from({ length: 15 }, (_, i) => at(`necklace-cord-${i}`, along(-len + (2 * len * i) / 14), [0.004, 0.004, 0.004], "#4a3a2c", { solid: false, strand: { profile: "round", width: 0.003 }, ...hers }));
  return [
    ...arm("hanne12-arm-a", near(HANNE12, h, [0.0, 1.38, -0.2]), handA, SKY, 5, handOf("sky", "left")),
    ...arm("hanne12-arm-b", near(HANNE12, h, [0.0, 1.38, 0.2]), handB, SKY, 5, handOf("sky", "right")),
    ...beads,
    ...cord,
    // The two halves of the undone clasp on the cord's ends, pinched in her fingers: a ring, and a hook.
    at("clasp-a", [handA[0], 1.19, handA[2]], [0.024, 0.02, 0.024], BRASS, { shape: "clasp-ring", ...hers }),
    at("clasp-b", [handB[0], 1.19, handB[2]], [0.024, 0.02, 0.024], BRASS, { shape: "clasp-hook", ...hers }),
  ];
};

/** Pip in a foil blanket, holding out a plate of pancakes to Dev, who holds up the jar lid. */
const pancakes = (): Prop[] => {
  const plate = near(PIP12, PIP12_H, [0.42, 0.98, 0]);
  const lid = near(DEV12, DEV12_H, [0.33, 1.32, 0.12]);
  return [
    at("foil-blanket", [PIP12[0], 0.92, PIP12[2]], [0.52, 0.5, 0.36], "#c8ccd0", { turn: PIP12_H - 90, solid: false, body: true }),
    at("foil-blanket-fold", near(PIP12, PIP12_H, [0.19, 0.95, 0.12]), [0.02, 0.46, 0.14], "#a3a8ad", { turn: PIP12_H - 90, solid: false, body: true }),
    ...arm("pip12-arm-a", near(PIP12, PIP12_H, [0.12, 0.98, -0.17]), near(PIP12, PIP12_H, [0.36, 0.96, -0.12]), PIP_GREY, 4, handOf("grey", "left")),
    ...arm("pip12-arm-b", near(PIP12, PIP12_H, [0.12, 0.98, 0.17]), near(PIP12, PIP12_H, [0.36, 0.96, 0.12]), PIP_GREY, 4, handOf("grey", "right")),
    at("plate", plate, [0.26, 0.02, 0.26], "#f4f1ea", { turn: PIP12_H, shape: "plate" }),
    at("pancakes", [plate[0], plate[1] + 0.07, plate[2]], [0.17, 0.12, 0.17], "#d9a95a", { turn: PIP12_H, shape: "pancake-stack" }),
    ...arm("dev12-arm", near(DEV12, DEV12_H, [0.02, 1.38, 0.22]), [lid[0], lid[1] - 0.06, lid[2]], MUSTARD, 5, handOf("mustard", "right")),
    at("jar-lid", lid, [0.1, 0.1, 0.02], STEEL, { mark: "mushroom", turn: facingTurn(DEV12_H), shape: "round" }),
  ];
};

/** Margo's hand flat on the slip, face down at the head of the table; Bart in the garden doorway with the scorched arch. */
const headOfTable = (): Prop[] => {
  const slip: Vec3 = [TABLE12.x0 + 0.22, TABLE12.top + 0.003, 1.86];
  return [
    at("notice-slip", slip, [0.21, 0.004, 0.29], PAPER, { turn: 10, shape: "slab" }),
    ...arm("margo12-arm", near(MARGO12, MARGO12_H, [0.0, 1.38, -0.22]), [slip[0] + 0.02, TABLE12.top + 0.04, slip[2] + 0.02], TEAL, 6, handOf("teal", "left")),
    // (Bart moves with the arch, which keeps its place in the French windows.)
    ...arch("arch", ARCH12, 90, { scorched: true }).map((p) => ({ ...p, enlarge: { with: "rust" } })),
    ...arm("bart12-arm-a", near(BART12, 90, [0.02, 1.35, -0.28]), [ARCH12[0] - 0.84, 1.25, ARCH12[2] - 0.1], RUST, 6, handOf("rust", "left")),
    ...arm("bart12-arm-b", near(BART12, 90, [0.02, 1.35, 0.28]), [ARCH12[0] - 0.84, 0.95, ARCH12[2] + 0.1], RUST, 6, handOf("rust", "right")),
  ];
};

/** Everyone is wet: a puddle under each, and drops falling from hems. */
const wet = (figures: Figure[]): Prop[] =>
  figures.flatMap((f, i) => {
    const [x, , z] = f.position;
    return [
      b(`puddle-${i}`, [x - 0.28, 0, z - 0.22], [x + 0.28, 0.004, z + 0.22], "#8d8577"),
      b(`drop-${i}-a`, [x + 0.12, 0.32, z + 0.05], [x + 0.14, 0.35, z + 0.07], "#dfe8ea", { body: true }),
      b(`drop-${i}-b`, [x - 0.1, 0.16, z - 0.04], [x - 0.08, 0.19, z - 0.02], "#dfe8ea", { body: true }),
    ];
  });

/** The kitchen calendar, week 7: the planner page on the kitchen wall, as in 3 and 7. */
const WEEK7 = b("calendar", [-1.955, 0.95, -2.1], [-1.93, 2.45, 0.42], PAPER, {
  shape: "slab", text: "WEEK OF 27 MAY", cols: 1, cells: [
    "", "MON 27   {star}{leaf}", "TUE 28   {acorn} OUT   {rainbow} LIFE DRAWING", "WED 29   {star}{mushroom}",
    "THU 30   {die} GAME PREP   {chilli} KILN", "FRI 31   {aeroplane}{chilli}", "SAT 1   {chilli}{yarn}", "SUN 2   {yarn}{die}",
  ],
});

const figures12: Figure[] = [
  wearing(fig("stripes", KEMI12, KEMI12_H, { dress: ["puff", "cloak", "clay"] }), OLIVE),
  wearing(fig("olive", FITZ12, FITZ12_H, { dress: ["long", "stripes"] }), INK, CREAM),
  fig("pink", REMI12, REMI12_H),
  fig("sky", HANNE12, HANNE12_H, { dress: ["pillbox", "wings"] }),
  fig("rust", BART12, 90),
  fig("grey", PIP12, PIP12_H),
  fig("mustard", DEV12, DEV12_H),
  fig("yellow", JULES12, 0),
  fig("teal", MARGO12, MARGO12_H),
  fig("green", WEN12, MARGO12_H),
  fig("violet", TAMSIN12, 0, { sitting: true }),
  fig("red", SAOIRSE12, HANNE12_H),
  fig("navy", NACHO12, 0),
];

export const m12: Moment = {
  id: "m12",
  item: "Cracked pane, dining room door",
  cause: "kemi",
  outside: "night",
  rooms: HOUSE,
  vantages: vantages([
    ["door", [0.95, 1.6, 3.45], [2.2, 1.15, 0.7]],
    ["pane", [2.88, 1.6, 1.3], [2.33, 1.08, 0.6]],
    ["corner", [1.1, 1.6, 0.95], [2.0, 0.95, 1.55]],
    ["kitchen", [0.9, 1.6, -0.25], [-1.94, 1.7, -0.84]],
    ["hall", [4.4, 1.6, -0.05], [-1.94, 1.7, -0.84]],
    ["south", [0.3, 1.6, 4.55], [0.3, 1.0, 2.6]],
    ["windows", [-0.7, 1.6, 4.1], [-2.6, 1.2, 4.1]],
  ]),
  start: "door",
  // The dining room and the kitchen, the glazed door between them (the calendar is read from the kitchen side of it).
  // Seen: the side path outside the French windows, where the arch is being tilted in.
  reach: {
    walk: [...walkIn(ROOMS.dining), ...walkIn(ROOMS.kitchen)],
    seen: [seenIn(ROOMS.sideWest, [ROOMS.sideWest.min[0], 3.2, ROOMS.sideWest.max[0], 5.0], 2.6)],
  },
  figures: figures12,
  props: [
    ...houseFixtures({ garden: false, week: 7, dress: ["dining", "kitchen", "hall"] }),
    ...gardenThen({ pergola: "burnt", shed: "off", fence: "flat" }),
    WEEK7,
    ...table12(),
    ...chair("chair-tamsin", TAMSIN12[0], TAMSIN12[2], 2, CHAIRS[4]),
    ...glazedDoor12(),
    ...kemiElbow(),
    ...arm("fitz12-arm", near(FITZ12, FITZ12_H, [0.0, 1.22, -0.2]), near(FITZ12, FITZ12_H, [0.58, 1.15, -0.08]), "#2b2722", 5, handOf("olive", "left")),
    ...ringAndScarf(),
    ...necklace(),
    ...pancakes(),
    ...headOfTable(),
    ...wet(figures12),
    // A wet trail in from the garden door; the ceiling still holed where the lamp came down on game night.
    b("wet-trail", [-1.95, 0, 3.7], [-0.6, 0.004, 4.5], "#8d8577"),
    b("ceiling-hole", [0.36, 2.79, 2.61], [0.64, 2.797, 2.89], "#3a2e26"),
  ],
  lamps: [[0.6, 2.4, 2.4], [2.3, 2.2, 1.2], [-0.6, 2.2, -1.0]],
};

/** Chapter 5 as staged here, in checklist order (10a is not among them). */
export const chapter5: Moment[] = [m10, m10a, m11, m12];
