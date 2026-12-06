import { GUEST, type Figure, type BodyPart, type Moment, type Prop, type Vec3 } from "./types";
import {
  CHIMNEY, CREAM, EAST_RIDGE, GLASS, HOUSE, HOUSE_HATCH, INK, PAPER, RIDGE, ROOF_NORTH, ROOMS, S, S2, SAWDUST, SKIN, STEEL, WOOD,
  b, CALENDAR, CHAIRS, calendar, chain, chair, fig, handOf, houseFixtures, knittedDie, limb, pergola, roofAt, sticker, strung, toward, vantages,
} from "./house";
import {
  BACK_SHAFT, PERGOLA, STOREY, UP_FLIGHT, box, floorArea, flight, gardenBack, gardenFront, loftLadder, mainRoof, rect, seenIn,
  shedSeen, walkIn,
} from "./reach";
import { K } from "./enlarge";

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
//   card Ignacio hands the firefighter is read from beside the firefighter, in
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

// ---------------------------------------------------------------- the rocket

/** Where the rocket went up from: a bottle wedged on the north end of the main ridge, by the guest's lighter hand. */
const LAUNCH: Vec3 = [1.93, RIDGE.y, -3.0];
/** Its trail starts at the bottle's mouth... */
const TRAIL_FROM: Vec3 = [LAUNCH[0], LAUNCH[1] + 0.3, LAUNCH[2]];
/** ...and ends where it came down, nose first, among the middle slats of the pergola. */
const TRAIL_TO: Vec3 = [3.95, 2.72, -7.35];
/** How the trail's centreline runs in its box (src/viewer/shapes/smoke.ts, TRAIL): crest along, margins old and fresh. */
const TRAIL = { crest: 0.34, old: 0.6, fresh: 0.15 };

/**
 * The rocket's smoke trail as one box (shape "rocket-trail", or its older looks), from `from` (the launch) to `to`
 * (where it came down), over a crest; its oldest smoke drifted `drift` metres downwind, to the right of its flight.
 * Part of the air over the garden: it grows with the house, so its ends stay on the ridge and in the pergola.
 */
function rocketTrail(id: string, from: Vec3, to: Vec3, drift: number, shape: string): Prop {
  const { crest, old, fresh } = TRAIL;
  const dx = to[0] - from[0];
  const dz = to[2] - from[2];
  const h = Math.hypot(dx, dz);
  const t = Math.atan2(dz, dx);
  const sx = h + old + fresh;
  const k = (from[1] - to[1]) / (1 - 2 * crest);
  const top = to[1] + k * (1 - crest) * (1 - crest) + old;
  const bottom = to[1] - fresh;
  const along = sx / 2 - old;
  // (The flight runs along the box's middle, local z = 0; the old end has drifted towards +z, inside the box's depth.)
  return at(id, [from[0] + along * Math.cos(t), (top + bottom) / 2, from[2] + along * Math.sin(t)],
    [sx, top - bottom, 2 * (drift + old)], undefined, { turn: (t * 180) / Math.PI, shape, solid: false, enlarge: "built" });
}

/** The bottle on the ridge it went up from (sooted), and the scorch on the ridge tiles round it. */
const launchSite = (): Prop[] => [
  at("launch-bottle", [LAUNCH[0], LAUNCH[1] + 0.13, LAUNCH[2]], [0.075, 0.26, 0.075], "#4d7148", { solid: false, shape: "launch-bottle" }),
  at("launch-scorch", [LAUNCH[0] - 0.02, LAUNCH[1] + 0.012, LAUNCH[2] - 0.06], [0.16, 0.01, 0.42], "#191513", { solid: false, shape: "launch-scorch" }),
];

/**
 * The rocket come down nose first among the pergola's middle slats, its stick standing up out of them back the way it
 * came; sparks still falling from the last of the trail.
 */
function rocketDown(sparks: boolean): Prop[] {
  const dx = TRAIL_TO[0] - TRAIL_FROM[0];
  const dz = TRAIL_TO[2] - TRAIL_FROM[2];
  const t = Math.atan2(dz, dx);
  const h = Math.hypot(dx, dz);
  const [ux, uz] = [dx / h, dz / h];
  const [sx, sy] = [0.5, 0.42];
  // The case's nose (the box's low +x end) is at TRAIL_TO, just down among the slats.
  const out: Prop[] = [
    at("rocket-stick", [TRAIL_TO[0] - ux * sx / 2, TRAIL_TO[1] - 0.12 + sy / 2, TRAIL_TO[2] - uz * sx / 2], [sx, sy, 0.06], "#b5322a",
      { turn: (t * 180) / Math.PI, solid: false, shape: "rocket-spent" }),
  ];
  if (sparks) {
    out.push(at("rocket-sparks", [TRAIL_TO[0] - ux * 0.3, TRAIL_TO[1] + 0.35, TRAIL_TO[2] - uz * 0.3], [0.55, 0.8, 0.55], "#ff9a3c",
      { solid: false, shape: "rocket-sparks" }));
  }
  return out;
}

/** A tongue of flame standing on `p`. */
const flame = (id: string, [x, y, z]: Vec3, h = 0.5, w = 0.3): Prop[] => [
  b(`${id}-a`, [x - w / 2, y, z - w / 2], [x + w / 2, y + h * 0.55, z + w / 2], FIRE[0], { solid: false, shape: "flame" }),
  b(`${id}-b`, [x - w * 0.48, y, z - w * 0.48], [x + w * 0.48, y + h * 0.85, z + w * 0.48], FIRE[1], { solid: false, shape: "flame" }),
  b(`${id}-c`, [x - w * 0.28, y + h * 0.12, z - w * 0.28], [x + w * 0.28, y + h * 0.72, z + w * 0.28], FIRE[2], { solid: false, shape: "flame" }),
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
 * the head, 20 YEARS on the rail.
 */
function arch(id: string, c: Vec3, turn: number, look: ArchLook = {}): Prop[] {
  const p = (u: number, y: number): Vec3 => turned(c, turn, [u, c[1] + y, 0]);
  const wood = look.scorched ? CHAR : ARCH_WOOD;
  const piece = (part: string, u: number, y: number, size: Vec3, text?: string): Prop[] => {
    if (!look.scorched) return [at(`${id}-${part}`, p(u, y), size, wood, { turn, shape: part.startsWith("post") ? "arch-post" : "round", ...(text && look.carved ? { text, oneSide: true } : {}) })];
    // Scorched: charred flat on the carved side, the wood still showing on the other.
    const half: Vec3 = [size[0], size[1], size[2] / 2];
    return [
      at(`${id}-${part}-front`, turned(c, turn, [u, c[1] + y, size[2] / 4]), half, "#62503b", { turn, shape: "timber-charred" }),
      at(`${id}-${part}-back`, turned(c, turn, [u, c[1] + y, -size[2] / 4]), half, "#7a5a3a", { turn, shape: "timber" }),
    ];
  };
  return [
    ...piece("post-w", -0.77, 1.0, [0.14, 2.0, 0.14]),
    ...piece("post-e", 0.77, 1.0, [0.14, 2.0, 0.14]),
    ...piece("head", 0, look.scorched ? 2.0 : 1.825, [1.68, look.scorched ? 0.16 : 0.45, 0.14], "M & B"),
    // The low crossrail has burnt through: the surviving two posts and arched
    // crown form a clear opening instead of reading as a carried headboard.
    ...(look.scorched ? [] : piece("rail", 0, 1.3, [1.4, 0.24, 0.12], "20 YEARS")),
    // The curved top over the head, as drawn in the sketchbook: drawn only, never in the way.
    at(`${id}-crest`, p(0, 2.05 + 0.16), [1.68, 0.32, 0.14], wood, { turn, solid: false, shape: look.scorched ? "arch-crest-burnt" : "arch-crest" }),
  ];
}

// ---------------------------------------------------------------- the garden that night

interface GardenState {
  pergola: "lit" | "ablaze" | "burnt";
  /** In its frame; lifted out of it (10a: the door itself is placed by the moment); lying on the grass. */
  shed: "shut" | "held" | "off";
  /** Standing; being broken (11 builds it with the truck); broken and left (fenceDown). */
  fence: "whole" | "breaking" | "down";
}

/** The pergola, shed door, side fence and gatepost as they are at each point in the night. */
function gardenThen(g: GardenState): Prop[] {
  const out: Prop[] = [...pergola(g.pergola === "burnt")];
  if (g.pergola === "lit") {
    // Where the trail comes down: the middle slats and the beam beside them have caught.
    out.push(
      ...flame("fire-slat", [4.05, 2.62, -7.5], 0.55, 0.45),
      ...flame("fire-slat-b", [3.7, 2.62, -6.65], 0.85, 0.65),
      ...flame("fire-beam", [4.3, 2.55, -8.4], 0.4, 0.3),
    );
  } else if (g.pergola === "ablaze") {
    // (The south and middle rows and the posts without the wide low layer: within the triangle budget of 11, census.ts.)
    const core = (l: Prop[]): Prop[] => l.filter((p) => !p.id.endsWith("-a"));
    for (const [i, x] of [2.75, 3.6, 4.4, 5.25].entries()) {
      out.push(...flame(`fire-n-${i}`, [x, 2.55, -8.4], 0.85, 0.48), ...core(flame(`fire-s-${i}`, [x, 2.55, -6.6], 0.8, 0.5)));
    }
    for (const [i, x] of [3.15, 4.0, 4.85].entries()) out.push(...core(flame(`fire-mid-${i}`, [x, 2.65, -7.5], 1.15, 0.6)));
    for (const [i, [x, z]] of [[2.6, -6.6], [5.4, -6.6]].entries()) {
      out.push(...core(flame(`fire-post-${i}`, [x, 0.9, z], 0.8, 0.22)));
    }
  } else {
    // A thin wisp off the charred middle slats, leaning downwind.
    out.push(at("smoulder", [4.25, 3.75, -7.4], [0.9, 2.2, 0.5], SMOKE[1], { turn: 25, solid: false, enlarge: "built", shape: "smoke-wisp", shapeColors: ["#8a6a5a", SMOKE[1], "#b4afa9"] }));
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
  } else if (g.fence === "down") {
    out.push(...fenceDown());
  }
  out.push(
    b("gatepost", [9.35, 0, 15.85], [9.65, 1.2, 16.15], BRICK, { solid: true, shape: "pier" }),
    b("gatepost-cap", [9.3, 1.2, 15.8], [9.7, 1.3, 16.2], CONCRETE, { shape: "pier-cap" }),
  );
  return out;
}

// ---------------------------------------------------------------- 10. Pergola burnt

const ARCH10: Vec3 = [4.0, 0, -7.5];
// Opened out into profile from the lawn: rust kneeling to the east of the arch's front, teal and green standing to the
// west facing him, so the tall one no longer hides the kneeling one.
const BART10: Vec3 = [4.32, 0, -6.55];
const MARGO10: Vec3 = [3.26, 0, -6.1];
const MEI10: Vec3 = [2.72, 0, -6.15];
const JULES10: Vec3 = [4.8, 0, -7.2];
const REMI10: Vec3 = [1.2, 0, -7.5];
const SHED_WINDOW: Vec3 = [-1.25, 1.35, -9.6];
const PIP10: Vec3 = [RIDGE.x, RIDGE.y, ROOF_NORTH + 0.4];

const BART10_H = toward(BART10, MARGO10);
const MARGO10_H = toward(MARGO10, BART10);
const MEI10_H = toward(MEI10, ARCH10);
const JULES10_H = toward(JULES10, [5.4,0,-3.5]);
const REMI10_H = toward(REMI10, SHED_WINDOW);

const SLIP10 = near(MARGO10, MARGO10_H, [0.43, 1.15, 0.14]);
const CARD10: Vec3 = [PIP10[0] - 0.42, PIP10[1] + 0.62, PIP10[2] - 0.2];
const LIGHTER10: Vec3 = [PIP10[0] + 0.24, PIP10[1] + 0.5, PIP10[2] - 0.28];

/** Bart on one knee, holding the ring box open towards Margo. */
const proposal = (): Prop[] => {
  const h = BART10_H;
  // Held up at arm's length towards her face, a little larger than life so that it reads at the lawn's distance;
  // the box goes where he goes when the garden is enlarged.
  const box = near(BART10, h, [0.5, 1.0, 0]);
  const his = { enlarge: { with: "rust" } } as const;
  return [
    ...arm("bart10-arm-a", near(BART10, h, [0.02, 0.92, -0.24]), near(BART10, h, [0.45, 0.98, -0.09]), RUST, 5, handOf("rust", "left")),
    ...arm("bart10-arm-b", near(BART10, h, [0.02, 0.92, 0.24]), near(BART10, h, [0.45, 0.98, 0.09]), RUST, 5, handOf("rust", "right")),
    at("ring-box", box, [0.12, 0.07, 0.11], "#8a1c2a", { turn: h, shape: "jewel-box", ...his, heldBy: [{ figure: "rust", side: "left" }, { figure: "rust", side: "right" }] }),
    at("ring-box-lid", near(BART10, h, [0.445, 1.09, 0]), [0.016, 0.1, 0.12], "#8a1c2a", { turn: h, shape: "slab", ...his }),
    at("ring-box-cushion", near(BART10, h, [0.51, 1.037, 0]), [0.08, 0.008, 0.08], CREAM, { turn: h, shape: "cushion", ...his }),
    at("ring", near(BART10, h, [0.51, 1.064, 0]), [0.05, 0.05, 0.016], BRASS, { turn: h + 90, shape: "band", ...his }),
  ];
};

/** Where Margo's left hand and Mei's nearer hand meet, low between them. */
const MARGO10_LEFT = near(MARGO10, MARGO10_H, [0, 1.38, -0.22]);
const MEI10_SIDE = ([-1, 1] as const).map((s) => ({ s, p: near(MEI10, MEI10_H, [0, 1.16, s * 0.2]) }))
  .sort((a, c) => Math.hypot(a.p[0] - MARGO10[0], a.p[2] - MARGO10[2]) - Math.hypot(c.p[0] - MARGO10[0], c.p[2] - MARGO10[2]))[0];
const HELD10: Vec3 = [(MARGO10_LEFT[0] + MEI10_SIDE.p[0]) / 2, 0.86, (MARGO10_LEFT[2] + MEI10_SIDE.p[2]) / 2];

/** Teal holds the notice slip in her right hand by its top edge; her left hand holds Mei's. */
const margoAndMei = (): Prop[] => [
  ...arm("teal-hold", MARGO10_LEFT, [HELD10[0], HELD10[1] + 0.02, HELD10[2]], TEAL, 5, handOf("teal", "left")),
  ...arm("mei10-hold", MEI10_SIDE.p, [HELD10[0], HELD10[1] - 0.02, HELD10[2]], GREEN, 4, handOf("green", MEI10_SIDE.s < 0 ? "left" : "right")),
  ...arm("margo10-right", near(MARGO10, MARGO10_H, [0.0, 1.38, 0.22]), near(MARGO10, MARGO10_H, [0.43, 1.29, 0.14]), TEAL, 5, handOf("teal", "right")),
  at("notice-slip", SLIP10, [0.21, 0.29, 0.006], PAPER, {
    turn: 26, cant: 8, oneSide: true, shape: "slab", enlarge: { with: "teal" },
    heldBy: [{ figure: "teal", side: "right" }],
    text: "NOTICE TO VACATE\nRECEIVED\nBACKBEAT\nPROPERTIES LLC\nREASON FOR LEAVING:\nHIS TUESDAYS",
  }),
];

/** Jules beside the arch, the sketchbook held open at the arch drawing, the page towards the lawn. */
const sketchbook10 = (): Prop[] => {
  const h = JULES10_H;
  const t = facingTurn(h);
  return [
    at("sketchbook-cover", near(JULES10, h, [0.37, 1.15, 0]), [0.44, 0.29, 0.012], "#26303a", { turn: t, shape: "slab", enlarge:{with:"yellow"}, heldBy:[{figure:"yellow",side:"left"},{figure:"yellow",side:"right"}] }),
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
  at("lighter", [LIGHTER10[0], LIGHTER10[1] + 0.06, LIGHTER10[2]], [0.03, 0.08, 0.02], "#c8322a", { shape: "lighter", heldBy:[{figure:"grey",side:"right"}] }),
  at("lighter-flame", [LIGHTER10[0], LIGHTER10[1] + 0.14, LIGHTER10[2]], [0.025, 0.07, 0.025], FIRE[2], { shape: "flame" }),
  at("roof-card", CARD10, [0.22, 0.14, 0.006], PAPER, { text: "LIGHT WHEN\nSHE SAYS YES", oneSide: true, shape: "slab", heldBy:[{figure:"grey",side:"left"}] }),
  ...launchSite(),
  rocketTrail("smoke-trail", TRAIL_FROM, TRAIL_TO, 0.35, "rocket-trail"),
  ...rocketDown(true),
];

/**
 * The kiss, through the shed window: two flat dark shapes in profile against
 * the lit back wall. The taller one, on the west, has an afro puff and bends
 * her head down; the other has hair past the shoulders.
 */
const kissInTheShed = (): Prop[] => {
  const z: [number, number] = [-10.07, -10.03];
  const s = (id: string, x0: number, y0: number, x1: number, y1: number, shape = "ball"): Prop =>
    b(`kiss-${id}`, [x0, y0, z[0]], [x1, y1, z[1]], INK, { shape });
  return [
    // The flash on the back wall.
    b("shed-flash", [-1.95, 0.7, -10.12], [-0.6, 2.0, -10.10], "#fff2bc", {shape:"flash-panel"}),
    // Afro puff, the taller, stooping to kiss: rounded shoulders, neck, a round head tipped down, and the puff, much
    // wider than the head. (Rounded shapes, not boxes: as boxes they read as blocks, not heads.)
    s("a-body", -1.78, 0, -1.48, 1.22), s("a-neck", -1.6, 1.16, -1.48, 1.3, "cylinder-y"),
    s("a-head", -1.52, 1.22, -1.28, 1.46, "ball"), s("a-chin", -1.33, 1.25, -1.24, 1.36),
    s("a-puff", -1.8, 1.36, -1.38, 1.74, "ball"),
    // Hair past the shoulders: body, head tipped up, and the hair down its back to below the shoulder line.
    s("b-body", -1.06, 0, -0.8, 1.18), s("b-neck", -1.08, 1.14, -0.98, 1.28, "cylinder-y"),
    s("b-head", -1.26, 1.25, -1.03, 1.49, "ball"), s("b-chin", -1.28, 1.27, -1.19, 1.37),
    s("b-hair-top", -1.18, 1.4, -0.92, 1.54, "ball"), s("b-hair", -1.04, 0.9, -0.86, 1.48),
  ];
};

export const m10: Moment = {
  id: "m10",
  item: "Pergola burned",
  cause: GUEST,
  outside: "night",
  rooms: HOUSE_HATCH,
  vantages: vantages([
    ["lawn", [5.4, 1.6, -3.5], [2.8, 1.65, -8.3]],
    ["slip", [4.15, 1.48, -5.2], SLIP10],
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
    fig("green", MEI10, MEI10_H),
    fig("yellow", JULES10, JULES10_H),
    fig("pink", REMI10, REMI10_H, { scarf: 1.0, trail: true }),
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
    ...margoAndMei(),
    ...sketchbook10(),
    ...pipOnTheRoof(),
    ...kissInTheShed(),
    // Remi's knitting, trailing three paces behind him on the grass.
    ...trailing("knitting-trail", near(REMI10, REMI10_H, [-0.12, 0.015, 0]), near(REMI10, REMI10_H, [-2.1, 0.015, 0.15])),
    // Its cast-on end, Theo's die knitted into it in pale wool.
    knittedDie("knitting-die", near(REMI10, REMI10_H, [-1.98, 0.032, 0.14]), [0.13, 0.006, 0.13], 0.11, { face: "+y", turn: REMI10_H, shape: "slab" }),
    // Sawdust where the arch was set up.
    b("sawdust", [3.4, 0, -7.2], [4.6, 0.01, -6.9], SAWDUST),
  ],
  lamps: [[4.0, 2.2, -7.5], [-1.25, 1.7, -10.8], [3.8, 1.8, -5.8]],
};

// ---------------------------------------------------------------- 10a. Shed door off its hinges

const SHED_DOORWAY: Vec3 = [-2.8, 0, -9.6];
const REMI10A: Vec3 = [-1.85, 0, -8.35];
const REMI10A_H = toward(REMI10A, SHED_DOORWAY);
// The two caught in the shed doorway, one at each side of it.
const KEMI10A: Vec3 = [-3.08, 0, -9.17];
const THEO10A: Vec3 = [-2.42, 0, -9.52];
const JOHANNE10A = near(REMI10A, REMI10A_H, [-0.62, 0, 0.04]);
const JOHANNE10A_H = toward(JOHANNE10A, KEMI10A);
/** Where pink holds the door: in front of him, its width across his arms, lifted clear of the grass. */
const DOOR10A = near(REMI10A, REMI10A_H, [0.38, 1.35, 0]);

/** Pink, arms out wide, the shed door lifted clear of its frame; sky's hand on his shoulder. The lower hinge torn out of the jamb. */
const doorHeld = (): Prop[] => {
  const h = REMI10A_H;
  return [
    at("shed-door", DOOR10A, [0.8, 2.08, 0.05], "#6f5a3e", { turn: h, cant: 24, solid: true, enlarge: { with: "pink" }, shape: "shed-door", heldBy: [{ figure: "pink", side: "left" }, { figure: "pink", side: "right" }] }),
    ...arm("remi10a-arm-l", near(REMI10A, h, [0.02, 1.32, -0.22]), near(REMI10A, h, [0.4, 1.28, -0.41]), PINK, 5, handOf("pink", "left")),
    ...arm("remi10a-arm-r", near(REMI10A, h, [0.02, 1.32, 0.22]), near(REMI10A, h, [0.4, 1.28, 0.41]), PINK, 5, handOf("pink", "right")),
    ...arm("johanne10a-arm", near(JOHANNE10A, JOHANNE10A_H, [0.02, 1.38, 0.2]), near(REMI10A, h, [-0.02, 1.40, 0.30]), SKY, 5, handOf("sky", "right")), // on the shoulder surface
    // Where the lower hinge was: torn out of the jamb, screw holes and splinters.
    b("shed-hinge-torn", [-3.24, 0.26, -9.62], [-3.18, 0.42, -9.56], "#d6b98b", { shape: "hinge-torn" }),
    b("shed-upper-hinge-torn", [-3.24, 1.58, -9.62], [-3.18, 1.76, -9.56], "#d6b98b", { shape: "hinge-torn" }),
    b("shed-upper-hinge-leaf", [-3.26, 1.62, -9.57], [-3.12, 1.73, -9.55], "#656d75", { shape: "hinge", turn: 22 }),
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
    sticker("wheel-sticker", [-2.69, 0.33, -10.089], "chilli", "z"),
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
    ["lawn", [-3.05, 1.6, -5.15], [-2.20, 1.15, -8.80]],
    ["doorway", [-2.8, 1.6, -7.0], [-2.75, 0.8, -11.0]],
    ["west", [-4.3, 1.6, -7.8], [-2.5, 1.2, -9.0]],
    ["east", [-0.6, 1.6, -9.1], [-1.75, 1.35, -8.35]],
    ["yard", [6.8, 1.6, -4.4], [-1, 1.45, -8.3]],
  ]),
  start: "lawn",
  // The west corner of the garden in front of the shed, from the garden wall to a little east of the shed. Seen: the
  // shed, through its empty doorway (the kiln, the wheel, the dice).
  reach: {
    walk: [...gardenFront(), ...gardenBack(), ...walkIn(ROOMS.patio)],
    // The shed; and, overhead, the air from the ridge to the pergola (the rocket's trail, a minute old, and the fire).
    seen: [shedSeen(), box(RIDGE.x - 0.25, 0, PERGOLA[1], PERGOLA[2], RIDGE.y + STOREY, ROOF_NORTH + 0.8)],
  },
  figures: [
    fig("rust", [5.1,0,-7.5], [4,0,-7.5]),
    fig("teal", [1.1,0,-8.1], ARCH10),
    fig("green", [4.9,0,-5.2], ARCH10),
    fig("yellow", [8.3,0,-6.8], ARCH10),
    fig("mustard", [2,0,-5], ARCH10),
    fig("violet", [4.1,0,-4.6], ARCH10),
    fig("navy", [7.8,0,-3.9], ARCH10),
    fig("red", [7.0,0,-4], PIP10),
    fig("grey", PIP10, ARCH10, {sitting:true}),
    fig("pink", REMI10A, REMI10A_H),
    fig("sky", JOHANNE10A, JOHANNE10A_H),
    wearing(fig("stripes", KEMI10A, toward(KEMI10A, DOOR10A), { dress: ["puff", "cloak", "clay"] }), OLIVE),
    wearing(fig("olive", THEO10A, toward(THEO10A, DOOR10A), { dress: ["long", "stripes"] }), INK, CREAM),
  ],
  props: [
    at("fire-bucket",[2.1,.62,-5.35],[.28,.38,.28],"#84949c",{shape:"bucket",enlarge:{with:"mustard"},heldBy:[{figure:"mustard",side:"right"}]}),
    at("fire-phone",[4.24,1.48,-4.66],[.07,.14,.018],"#26303a",{shape:"phone",enlarge:{with:"violet"},heldBy:[{figure:"violet",side:"right"}]}),
    ...chair("clear-chair",4.9,-5.55,0).map((p):Prop=>({...p,enlarge:{with:"green"},...(p.id==="clear-chair-back"?{heldBy:[{figure:"green",side:"left"},{figure:"green",side:"right"}]}:{})})),
    ...houseFixtures({ garden: false, hatch: true, week: 7, dress: ["garden"] }),
    ...gardenThen({ pergola: "ablaze", shed: "held", fence: "whole" }),
    ...arch("arch", ARCH10, 0, { carved: true }).map((p):Prop=>({...p,...(p.id==="arch-post-e"?{heldBy:[{figure:"rust",side:"left"},{figure:"rust",side:"right"}]}:{})})),
    b("sawdust", [3.4, 0, -7.2], [4.6, 0.01, -6.9], SAWDUST),
    // The rocket's trail a minute on, wider and softer; the bottle it went up from, left on the ridge.
    ...launchSite(),
    rocketTrail("smoke-trail", TRAIL_FROM, TRAIL_TO, 0.6, "rocket-trail-older"),
    ...rocketDown(false),
    ...doorHeld(),
    ...shedInside(),
  ],
  lamps: [[-2.3, 2.0, -10.7], [-1.6, 2.2, -7.6], [4.0, 2.2, -7.5]],
};

// ---------------------------------------------------------------- 11. Side fence flattened

const FIREFIGHTER: Vec3 = [10.95, 0, -3.75];
const IGNACIO11: Vec3 = [11.75, 0, -4.55];
const IGNACIO11_H = toward(IGNACIO11, FIREFIGHTER);
const FIREFIGHTER_H = toward(FIREFIGHTER, IGNACIO11);
const CARD11 = near(IGNACIO11, IGNACIO11_H, [0.44, 1.22, 0.08]);
const SAOIRSE11: Vec3 = [8.94, roofAt(8.94, -2.25) ?? 5.8, -2.25];
const PIP11: Vec3 = [9.3, roofAt(9.3, -2.5) ?? 5.7, -2.5];
const FIRE_AT: Vec3 = [4.0, 0, -7.5];
const REMI11: Vec3 = [0.8, 0, -6.3];
const REMI11_H = toward(REMI11, FIRE_AT);

// The fire engine has just pulled into the drive and the woodworks truck was parked in its way. The one in the bike
// helmet jumped in to move it and has reversed it, wheels hard over, straight through the side fence into the garden:
// its bed and tailgate through the flattened panels, its cab and front wheels still on the drive, the engine's nose
// where it stood. On the lawn the one who made the arch drags it clear of the burning pergola by hand.
//
// 11 is laid out at the house's built size (K, enlarge.ts), where the truck's width against the gap in the fence is
// what is seen, and put back into plan metres piece by piece: enlarge.ts moves a loose piece by (K - 1) times its
// anchor's plan position, so a point `p` of the piece anchored at `a` (both at built size) is authored at
// p - (K - 1) / K * a. Built things, vantages and points looked at are simply divided by K.
const PULL = (K - 1) / K;
const inPiece = (p: Vec3, a: Vec3): Vec3 => [p[0] - PULL * a[0], p[1], p[2] - PULL * a[2]];
const builtAt = (p: Vec3): Vec3 => [p[0] / K, p[1], p[2] / K];
/** A built box at built size, in plan metres (its plan size grows back with the house). */
const builtBox = (id: string, p: Vec3, size: Vec3, color: string, more: Partial<Prop> = {}): Prop =>
  at(id, builtAt(p), [size[0] / K, size[1], size[2] / K], color, { enlarge: "built", ...more });

/** The fence line between the garden and the drive (built size), and the gap the broken panel stood in. */
const FENCE_X = 9.5 * K;
const GAP_N = -9 * K;
const GAP_S = -7 * K;

/**
 * The truck (the same one as in 13), at built size: its centre, and its nose east-south-east, swung round from facing
 * down the drive as it backed up the drive and through the fence.
 */
const TRUCK11 = { c: [12.0, 0, -9.94] as Vec3, heading: 115 };
const TRUCK_TURN = TRUCK11.heading - 90;
/** A point in the truck's own frame at built size: `u` forward (to the nose), `y` up, `w` to its right. */
const tE = (u: number, y: number, w: number): Vec3 => turned(TRUCK11.c, TRUCK_TURN, [u, y, w]);
/** Forward, along the truck: the way it is NOT going (it is reversing). */
const FWD = tE(1, 0, 0).map((v, i) => v - TRUCK11.c[i]) as Vec3;
/** The truck's piece is anchored on its bench seat, the driver on it. */
const SEAT_E = tE(1.375, 0.975, 0);
/** Everything that goes with the truck is one rigid piece (enlarge.ts): the truck, its load, what is under its wheels. */
const WITH_TRUCK = { enlarge: { with: "truck" } } as const;
/** A part of the truck, as a box from u0 to u1, y0 to y1, w0 to w1 in its frame. */
const tPart = (name: string, u0: number, u1: number, y0: number, y1: number, w0: number, w1: number, color: string, more: Partial<Prop> = {}): Prop =>
  at(`truck-${name}`, inPiece(tE((u0 + u1) / 2, (y0 + y1) / 2, (w0 + w1) / 2), SEAT_E), [Math.abs(u1 - u0), Math.abs(y1 - y0), Math.abs(w1 - w0)], color,
    { turn: TRUCK_TURN, ...WITH_TRUCK, ...more });
/** Something lying on or by the truck, centred at `p` (built size) with its own turn. */
const withTruck = (id: string, p: Vec3, size: Vec3, color: string, turn: number, more: Partial<Prop> = {}): Prop =>
  at(id, inPiece(p, SEAT_E), size, color, { turn, solid: false, ...WITH_TRUCK, ...more });

const CREAM_TRUCK = "#e2ddd0";
const TYRE = "#1f1f1f";
const TRIM = "#3a3a3a";
const BENCH = "#4a4a4a";
/** The driver, sitting on the right of the bench. */
const JULES_E = tE(1.375, 1.2, 0.45);
/** Where the arch stood (a pace out from the burning pergola's east end), and where it has been dragged to. */
const ARCH_WAS: Vec3 = [7.45, 0, -9.45];
const ARCH_E: Vec3 = [8.3, 0, -7.3];
/** Dragging it by its south post, facing it, walking backwards away from the fire. */
const RUST_E: Vec3 = [8.3, 0, -6.12];
const RUST_H = toward(RUST_E, ARCH_E);

/** The truck, reversing: tail and bed through the fence, cab on the drive, front wheels hard over, reversing lights on. */
function truck11(): Prop[] {
  const out: Prop[] = [];
  for (const [u0, u1] of [[1.55, 2.25], [-2.25, -1.55]]) {
    // (The front wheels turned hard over, as she swung it.)
    const steer = u0 > 0 ? { turn: TRUCK_TURN + 24 } : {};
    for (const sw of [1, -1]) out.push(tPart(`wheel-${u0}-${sw}`, u0, u1, 0, 0.75, sw * 0.76, sw * 0.99, TYRE, { shape: "wheel", ...steer }));
  }
  out.push(
    tPart("chassis", -2.5, 2.5, 0.45, 0.75, -0.9, 0.9, TRIM, { solid: true, shape: "chassis" }),
    // The cab: front panel and dashboard, raked pillars, a roof, the back wall with its window open, the bench.
    tPart("cab-front", 2.4, 2.5, 0.75, 1.35, -1.0, 1.0, CREAM_TRUCK, { shape: "cab-front" }),
    tPart("cab-dash", 1.95, 2.4, 0.75, 1.35, -0.95, 0.95, "#2e2e2e", { shape: "slab" }),
    tPart("cab-pillar-r", 2.4, 2.5, 1.35, 2.25, 0.92, 1.0, CREAM_TRUCK, { shape: "pillar-raked" }),
    tPart("cab-pillar-l", 2.4, 2.5, 1.35, 2.25, -1.0, -0.92, CREAM_TRUCK, { shape: "pillar-raked" }),
    tPart("cab-roof", 0.6, 2.5, 2.2, 2.3, -1.0, 1.0, CREAM_TRUCK, { shape: "car-roof" }),
    tPart("cab-back", 0.6, 0.7, 0.75, 2.2, -1.0, 1.0, CREAM_TRUCK, { shape: "cab-back-open" }),
    // (The bench is what the truck's piece is anchored on: see SEAT_E.)
    tPart("cab-bench", 1.1, 1.65, 0.75, 1.2, -0.92, 0.92, BENCH, { enlarge: "anchor", shape: "cushion" }),
    tPart("cab-bench-back", 0.7, 0.85, 1.2, 1.85, -0.92, 0.92, BENCH, { shape: "seat-back" }),
    tPart("steering-wheel", 1.86, 1.9, 1.23, 1.61, 0.26, 0.64, INK, { shape: "steering-wheel" }),
    tPart("cab-step-r", 0.95, 2.35, 0.45, 0.75, 0.9, 1.0, TRIM, { shape: "slab" }),
    tPart("cab-step-l", 0.95, 2.35, 0.45, 0.75, -1.0, -0.9, TRIM, { shape: "slab" }),
    // The bed: a flat deck with low drop sides, the headboard behind the cab, the tailgate up.
    tPart("bed", -2.5, 0.55, 0.75, 0.85, -1.0, 1.0, "#8a7458", { solid: true, shape: "slab" }),
    tPart("bed-side-r", -2.5, 0.55, 0.85, 1.0, 0.95, 1.0, CREAM_TRUCK, { shape: "slab" }),
    tPart("bed-side-l", -2.5, 0.55, 0.85, 1.0, -1.0, -0.95, CREAM_TRUCK, { shape: "slab" }),
    tPart("bed-head", 0.5, 0.55, 0.85, 1.45, -1.0, 1.0, CREAM_TRUCK, { shape: "headboard" }),
    tPart("tailgate", -2.56, -2.5, 0.75, 1.0, -1.0, 1.0, CREAM_TRUCK, { shape: "lorry-tailgate" }),
    // Lit at the back, under the tailgate: red tail lights outboard, white reversing lights inboard.
    ...[1, -1].flatMap((k) => [
      tPart(`lamp-tail-${k > 0 ? "r" : "l"}`, -2.54, -2.5, 0.55, 0.67, k * 0.72, k * 0.9, "#ff3a26", { shape: "lamp-lit" }),
      tPart(`lamp-reverse-${k > 0 ? "r" : "l"}`, -2.54, -2.5, 0.55, 0.67, k * 0.48, k * 0.64, "#fff4d8", { shape: "lamp-lit" }),
    ]),
  );
  // The doors: LINDQVIST WOODWORKS on each. The driver's (right) hangs ajar on its front hinge, as she jumped in.
  const AJAR = 28;
  const a = (AJAR * Math.PI) / 180;
  out.push(at("truck-door-r", inPiece(tE(2.35 - 0.7 * Math.cos(a), 1.21, 1.025 + 0.7 * Math.sin(a)), SEAT_E), [1.4, 0.82, 0.05], CREAM_TRUCK, {
    turn: TRUCK_TURN - AJAR, text: "LINDQVIST\n\nWOODWORKS", oneSide: true, shape: "round", ...WITH_TRUCK,
  }));
  out.push(at("truck-door-l", inPiece(tE(1.65, 1.21, -1.025), SEAT_E), [1.4, 0.82, 0.05], CREAM_TRUCK, {
    turn: TRUCK_TURN + 180, text: "LINDQVIST\n\nWOODWORKS", oneSide: true, shape: "round", ...WITH_TRUCK,
  }));
  return out;
}

/**
 * The driver at the wheel in her bike helmet, twisted round to look back over her left shoulder through the open rear
 * window, mouth open: her right hand flung up off the wheel, her left arm over the back of the bench.
 */
function driver11(): Prop[] {
  const h = TRUCK11.heading;
  const p = (fwd: number, y: number, right: number): Vec3 => inPiece(near(JULES_E, h, [fwd, y, right]), SEAT_E);
  const back = inPiece(tE(0.86, 1.8, 0.08), SEAT_E);
  return [
    ...arm("jules11-arm-r", p(0.0, 0.57, 0.18), p(0.3, 1.65, 0.36), YELLOW, 4, handOf("yellow", "right")),
    // (Her hand on the bench back holds her in the truck's piece.)
    ...arm("jules11-arm-l", p(0.0, 0.57, -0.18), back, YELLOW, 4, handOf("yellow", "left")).map((q) => (q.body && q.body !== true ? { ...q, ...WITH_TRUCK } : q)),
  ];
}

/** The fence where the truck is going through it: what the tail broke, what is under the wheels, what flew. */
function fenceBreaking(): Prop[] {
  const out: Prop[] = [...fencePosts()];
  // The panel, knocked flat into the garden and driven onto: the rear wheels on its far half, the near half kinked up
  // where it tore off its posts at the fence line.
  out.push(withTruck("fence-panel-down", tE(-1.05, 0.21, 0), [1.8, 0.42, 1.9], FENCE, TRUCK_TURN, { shape: "panel-folded", shapeColors: ["#5e4a36", "#3b2f24"] }));
  // The next panel, shoved along ahead of the tail: flat on the lawn behind it and riding up against the tailgate.
  out.push(withTruck("fence-panel-up", tE(-3.15, 0.52, 0.1), [1.3, 1.04, 1.85], "#6f5840", TRUCK_TURN, { shape: "panel-folded", shapeColors: ["#5e4a36", "#3b2f24"] }));
  // Boards: two flat in the bed across each other, two over the tailgate sticking out behind, a rail.
  out.push(
    withTruck("fence-board-0", tE(-1.4, 0.864, -0.25), [1.6, 0.018, 0.1], FENCE, TRUCK_TURN + 14, { shape: "fence-board" }),
    withTruck("fence-board-1", tE(-0.95, 0.884, 0.3), [1.5, 0.018, 0.1], "#6f5840", TRUCK_TURN - 22, { shape: "fence-board" }),
    withTruck("fence-board-2", tE(-2.3, 0.985, -0.45), [1.5, 0.26, 0.1], FENCE, TRUCK_TURN + 188, { shape: "fence-board" }),
    withTruck("fence-board-3", tE(-2.25, 0.99, 0.55), [1.3, 0.28, 0.1], "#6f5840", TRUCK_TURN + 171, { shape: "fence-board" }),
    withTruck("fence-rail-loose", tE(-0.4, 0.92, -0.05), [1.3, 0.07, 0.045], "#5e4a36", TRUCK_TURN + 33, { shape: "rail-snapped" }),
    // Splinters in the air on the garden side: off the tailgate's corners and the posts.
    withTruck("fence-splinters-0", tE(-3.35, 1.4, -0.75), [0.6, 0.6, 0.7], "#e0c898", TRUCK_TURN, { shape: "splinter-burst" }),
    withTruck("fence-splinters-1", tE(-3.25, 0.7, 0.75), [0.5, 0.5, 0.6], "#e0c898", TRUCK_TURN + 40, { shape: "splinter-burst" }),
    withTruck("fence-splinters-2", tE(-0.9, 1.35, 1.3), [0.5, 0.45, 0.5], "#e0c898", TRUCK_TURN, { shape: "splinter-burst" }),
  );
  out.push(...ruts());
  return out;
}

/**
 * The posts either side of the gap, snapped at the foot and leaning over the way the truck is going, each with a rail
 * still nailed to it: part of the fence as built (they grow with the house, so the gap stays the truck's width).
 */
function fencePosts(more: Partial<Prop> = {}, id = "fence-post"): Prop[] {
  const out: Prop[] = [];
  const back: Vec3 = [-FWD[0], 0, -FWD[2]];
  const lean = 0.71 / 1.56;
  for (const [i, z] of [GAP_N, GAP_S].entries()) {
    const base: Vec3 = [FENCE_X, 0, z];
    const [sx, sy, w] = [0.8, 1.8, 0.09];
    const off = sx / 2 - w / 2;
    out.push(builtBox(`${id}-${i}`, [base[0] + back[0] * off, sy / 2, base[2] + back[2] * off], [sx, sy, w], "#6a5238",
      { turn: TRUCK_TURN, shape: "post-leaning", ...more }));
    // The rails, torn off the other post, still nailed to this one and swung back along the truck's side.
    for (const [j, y] of [0.38, 1.42].entries()) {
      const d = y * lean;
      const len = 0.42 - j * 0.12;
      const c: Vec3 = [base[0] + back[0] * (d + len / 2), y, base[2] + back[2] * (d + len / 2)];
      out.push(builtBox(`${id}-${i}-rail-${j}`, c, [len, 0.08, 0.04], "#5e4a36", { turn: TRUCK_TURN + 180, shape: "rail-snapped", ...more }));
    }
  }
  return out;
}

/**
 * Tyre ruts behind the wheels only (the truck is going backwards, tail first, so they are on the drive side): from the
 * rear wheels back under the truck, through the gap and round on the drive towards where it was parked, down the
 * drive where the engine's nose is now; from the front wheels back down the drive. Churned mud in the lawn, pressed
 * gravel on the drive.
 */
function ruts(make: (id: string, p: Vec3, size: Vec3, turn: number, lawn: boolean) => Prop = (id, p, size, turn, lawn) =>
  withTruck(id, p, size, lawn ? "#3b2f24" : "#5f5850", turn, { shape: "rut", shapeColors: lawn ? ["#56663a", "#2a211a"] : ["#8c867c", "#4e4842"] })): Prop[] {
  const paths: [number, number][][] = [
    // Rear wheels: from the far end of the panel they are on, back along the truck, out through the gap, round south.
    [[-1.2, 0.875], [-0.4, 0.86], [0.4, 0.95], [1.1, 1.3], [1.6, 1.85]],
    [[-1.2, -0.875], [-0.4, -0.86], [0.4, -0.78], [1.0, -0.45], [1.45, 0.05]],
    // Front wheels: back the way they came, down the drive.
    [[1.9, 0.875], [2.15, 1.3], [2.4, 1.75], [2.6, 2.15]],
    [[1.9, -0.875], [2.1, -0.45], [2.3, 0.0], [2.5, 0.5]],
  ];
  const out: Prop[] = [];
  paths.forEach((path, k) => {
    for (let i = 0; i + 1 < path.length; i++) {
      const a = tE(path[i][0], 0, path[i][1]);
      const c = tE(path[i + 1][0], 0, path[i + 1][1]);
      const len = Math.hypot(c[0] - a[0], c[2] - a[2]);
      const mid: Vec3 = [(a[0] + c[0]) / 2, 0.012, (a[2] + c[2]) / 2];
      out.push(make(`truck-rut-${k}-${i}`, mid, [len + 0.06, 0.024, 0.24], (Math.atan2(c[2] - a[2], c[0] - a[0]) * 180) / Math.PI, mid[0] < FENCE_X));
    }
  });
  return out;
}

/**
 * The side fence after the truck has been driven back out (12, the move-out and the present day): the
 * leaning posts and their rails, the panel pressed flat into the lawn with the tyres' mud on it, two boards dropped
 * off the tailgate, the ruts. `more` is added to each (the present day marks them as damage). From the move-out on
 * (`drive: false`) the ruts in the gravel have been driven over and only those in the lawn are left.
 */
export function fenceDown(more: Partial<Prop> = {}, id = "fence-down", drive = true): Prop[] {
  const as = (m11id: string): Partial<Prop> => ({ enlarge: { as: `m11/${m11id}` } });
  return [
    ...fencePosts(more, `${id}-post`),
    at(`${id}-panel`, inPiece(tE(-1.05, 0.04, 0), SEAT_E), [1.8, 0.08, 1.9], FENCE, { turn: TRUCK_TURN, solid: false, shape: "panel-folded", shapeColors: ["#5e4a36", "#3b2f24"], ...more, ...as("fence-panel-down") }),
    builtBox(`${id}-board-0`, [10.3, 0.01, -9.4], [1.6, 0.018, 0.1], FENCE, { turn: 128, solid: false, shape: "fence-board", ...more }),
    builtBox(`${id}-board-1`, [11.1, 0.01, -8.0], [1.4, 0.018, 0.1], "#6f5840", { turn: 196, solid: false, shape: "fence-board", ...more }),
    ...ruts((rid, p, size, turn, lawn) => at(`${id}-${rid.slice("truck-".length)}`, inPiece(p, SEAT_E), size, lawn ? "#3b2f24" : "#5f5850", {
      turn, solid: false, shape: "rut", shapeColors: lawn ? ["#56663a", "#2a211a"] : ["#8c867c", "#4e4842"], ...more, ...as(rid),
    })).filter((p) => drive || p.color === "#3b2f24"),
  ];
}

/**
 * The one who made the arch, dragging it clear of the burning pergola on his own: facing it, both hands on its south
 * post, leaning back and walking backwards, looking round at the crash; the grass scored where its two feet came
 * across the lawn from where it stood.
 */
function archDragged(): Prop[] {
  const inRust = (p: Vec3): Vec3 => inPiece(p, RUST_E);
  // (Turned 90, its posts are 0.77 either side of it along z; the south one is nearest him.)
  const grip = ARCH_E[2] + 0.77 + 0.08;
  const out: Prop[] = [
    ...arm("bart11-arm-r", inRust(near(RUST_E, RUST_H, [0.02, 1.35, 0.24])), inRust([ARCH_E[0] + 0.04, 1.08, grip]), RUST, 6, handOf("rust", "right")),
    ...arm("bart11-arm-l", inRust(near(RUST_E, RUST_H, [0.02, 1.35, -0.24])), inRust([ARCH_E[0] - 0.04, 0.84, grip]), RUST, 6, handOf("rust", "left")),
  ];
  // The tracks of its two feet, from where it stood a pace from the pergola.
  for (const [i, dz] of [-0.77, 0.77].entries()) {
    const a: Vec3 = [ARCH_WAS[0], 0, ARCH_WAS[2] + dz];
    const c: Vec3 = [ARCH_E[0], 0, ARCH_E[2] + dz];
    const len = Math.hypot(c[0] - a[0], c[2] - a[2]);
    out.push(builtBox(`arch-drag-${i}`, [(a[0] + c[0]) / 2, 0.008, (a[2] + c[2]) / 2], [len, 0.016, 0.12], "#3b2f24", {
      turn: (Math.atan2(c[2] - a[2], c[0] - a[0]) * 180) / Math.PI, solid: false, shape: "rut", shapeColors: ["#56663a"],
    }));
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
    ...arm("saoirse11-arm", near(SAOIRSE11, 0, [0.0, 1.32, 0.2]), [PIP11[0] + 0.02, PIP11[1] + 0.90, PIP11[2] + 0.05], RED, 5, handOf("red", "right")),
    b("pip11-hand", [PIP11[0] - 0.26, PIP11[1], PIP11[2] - 0.35], [PIP11[0] - 0.18, PIP11[1] + 0.05, PIP11[2] - 0.25], SKIN, { body: handOf("grey", "left") }),
  ];
};

export const m11: Moment = {
  id: "m11",
  item: "Side fence flattened",
  cause: "jules",
  outside: "night",
  rooms: HOUSE_HATCH,
  vantages: vantages([
    // From the lawn: the arch being dragged clear, and beyond it the truck's tail through the fence, its lights on.
    ["garden", builtAt([6.6, 1.6, -12.5]), builtAt([11.5, 1.4, -10.2])],
    // From the drive, square to the driver's open door: the lettering, and the driver beyond it.
    ["cab", builtAt([12.6, 1.6, -5.0]), builtAt([13.0, 1.3, -8.0])],
    // From behind the tail, on the lawn: through the rear window, the driver looking back this way.
    ["tail", builtAt([6.6, 1.6, -12.5]), builtAt([11.5, 1.7, -10.2])],
    // From the top of the drive: the truck through the fence, and down the drive where it stood, the engine's nose.
    ["drive north", builtAt([13.0, 1.6, -14.2]), builtAt([13.4, 1.2, -5.0])],
    // From the patio, looking west past the burning pergola: the rest of them spread over the lawn watching it.
    ["onlookers", builtAt([6.9, 1.6, -5.4]), builtAt([0.0, 1.1, -8.0])],
    ["card", [11.2, 1.6, -3.25], CARD11],
    ["lawn", [5.0, 1.6, -10.8], [9.0, 6.4, -2.3]],
    ["roof", [8.1, (roofAt(8.1, -0.9) ?? 6.4) + 1.6, -0.9], [9.1, 6.3, -2.4]],
    ["loft", [4.9, S2(1.6), 0.6], [4.9, 5.7, 2.6]],
  ]),
  start: "garden",
  // The garden east of the shed, the patio and the drive north of the fire engine; through the open side gate between
  // the patio and the drive (the truck fills the gap in the fence). Seen: the corner by the shed (the two in each
  // other's clothes), the truck with its driver, the burning pergola, the air over the garden (the old rocket trail),
  // and the corner of the east wing from the ladder's foot to the chimney (the rescue on the roof).
  reach: {
    walk: [
      ...walkIn(ROOMS.garden, [ROOMS.shed.max[0], ROOMS.garden.min[1], ROOMS.garden.max[0], ROOMS.garden.max[1]]),
      ...walkIn(ROOMS.patio),
      // The fire engine's nose is at z -2.3 (fireEngine below).
      ...walkIn(ROOMS.drive, [ROOMS.drive.min[0], ROOMS.drive.min[1], ROOMS.drive.max[0], -2.3]),
    ],
    seen: [
      // The two by the shed, and the far end of the knitting trailing behind the one turned to the fire.
      seenIn(ROOMS.garden, [ROOMS.shed.min[0] + 0.5, ROOMS.shed.max[1], ROOMS.shed.max[0], -5.3], 2.6),
      // The truck, its driver, the door lettering, the panel shoved up against its tailgate.
      box(6.4, 0, -10.0, 11.85, 3.0, -6.35),
      // The pergola ablaze, and the air from the ridge to it.
      box(PERGOLA[0], 0, PERGOLA[1], PERGOLA[2], 3.6, PERGOLA[3]),
      box(RIDGE.x - 0.25, 0, PERGOLA[1], PERGOLA[2], RIDGE.y + STOREY, ROOF_NORTH),
      // The fire engine's nose, where the truck stood.
      box(9.7, 0, -2.3, 12.5, 2.9, -1.6),
      // The ladder short of the eaves, Saoirse roped to the chimney, Pip.
      box(7.5, 0, ROOF_NORTH, 10.6, EAST_RIDGE.y + 1.1, CHIMNEY[2] + 0.45),
    ],
  },
  figures: [
    fig("yellow", inPiece(JULES_E, SEAT_E), TRUCK11.heading, { sitting: true, dress: ["helmet", "toggles", "curls", "agape"] }),
    fig("rust", inPiece(RUST_E, RUST_E), RUST_H),
    wearing(fig("stripes", [-2.3, 0, -8.15], FIRE_AT, { dress: ["puff", "cloak", "clay"] }), OLIVE),
    wearing(fig("olive", [-1.45, 0, -8.55], FIRE_AT, { dress: ["long", "stripes"] }), INK, CREAM),
    fig("pink", REMI11, REMI11_H, { scarf: 1.0, trail: true }),
    fig("mustard", [2.0, 0, -5.0], FIRE_AT),
    fig("violet", [4.1, 0, -4.6], FIRE_AT),
    fig("sky", [-1.2, 0, -7.6], FIRE_AT),
    fig("teal", [1.1, 0, -8.1], FIRE_AT),
    fig("green", [4.9, 0, -5.2], FIRE_AT),
    fig("red", SAOIRSE11, 0, { dress: ["braid", "harness"] }),
    fig("grey", PIP11, 0, { sitting: true }),
    fig("charcoal", FIREFIGHTER, FIREFIGHTER_H),
    fig("navy", IGNACIO11, IGNACIO11_H),
  ],
  props: [
    // (The side gate stands open: the firefighters came through it.)
    ...houseFixtures({ garden: false, hatch: true, week: 7 }).filter((p) => p.id !== "side-gate"),
    b("side-gate", [8.5, 0, -4.07], [9.45, 1.6, -4.0], "#8c7354", { solid: true }),
    ...gardenThen({ pergola: "ablaze", shed: "off", fence: "breaking" }),
    ...truck11(),
    at("fire-bucket",[2.1,.62,-5.35],[.28,.38,.28],"#84949c",{shape:"bucket",enlarge:{with:"mustard"},heldBy:[{figure:"mustard",side:"right"}]}),
    at("fire-phone",[4.24,1.48,-4.66],[.07,.14,.018],"#26303a",{shape:"phone",enlarge:{with:"violet"},heldBy:[{figure:"violet",side:"right"}]}),
    ...chair("clear-chair",4.9,-5.55,0).map((p):Prop=>({...p,enlarge:{with:"green"},...(p.id==="clear-chair-back"?{heldBy:[{figure:"green",side:"left"},{figure:"green",side:"right"}]}:{})})),
    ...driver11(),
    ...fenceBreaking(),
    // The arch, dragged a few paces clear of the burning pergola, scorched on the side that was towards it.
    ...arch("arch", inPiece(ARCH_E, ARCH_E), 90, { scorched: true }).map((p): Prop => ({ ...p, enlarge: { with: "arch" } })),
    ...archDragged(),
    // Smoke off the fire, leaning downwind; what is left of the rocket's trail, high up and broken; the bottle on the ridge.
    at("fire-plume", [4.55, 5.0, -7.3], [3.2, 4.6, 2.2], "#8d8681", { turn: 25, solid: false, enlarge: "built", shape: "smoke-plume", shapeColors: ["#a5735a", "#8d8681", "#a29d97"] }),
    rocketTrail("smoke-trail", TRAIL_FROM, TRAIL_TO, 1.1, "rocket-trail-faded"),
    ...launchSite(),
    ...fireEngine(),
    // Ignacio hands the firefighter a card.
    ...arm("ignacio11-arm", near(IGNACIO11, IGNACIO11_H, [0.02, 1.38, 0.2]), near(IGNACIO11, IGNACIO11_H, [0.38, 1.22, 0.1]), NAVY, 5, handOf("navy", "right")),
    at("company-card", CARD11, [0.15, 0.09, 0.004], "#f4f1e8", { text: "BACKBEAT\nPROPERTIES LLC", oneSide: true, turn: facingTurn(IGNACIO11_H) }),
    // (The two keep their distance when the house is enlarged: the card is between them.)
    ...arm("firefighter-arm", near(FIREFIGHTER, FIREFIGHTER_H, [0.02, 1.38, -0.24]), near(FIREFIGHTER, FIREFIGHTER_H, [0.42, 1.2, -0.06]), CHARCOAL, 5, handOf("charcoal", "left")).map((p): Prop => ({ ...p, enlarge: { with: "navy" } })),
    ...roofRescue(),
    // Remi's knitting, as in 10.
    ...trailing("knitting-trail", near(REMI11, REMI11_H, [-0.12, 0.015, 0]), near(REMI11, REMI11_H, [-2.1, 0.015, 0.15])),
    knittedDie("knitting-die", near(REMI11, REMI11_H, [-1.98, 0.032, 0.14]), [0.13, 0.006, 0.13], 0.11, { face: "+y", turn: REMI11_H, shape: "slab" }),
  ],
  // The fire; the reversing lights on the grass behind the tail; the roof.
  lamps: [[4.0, 2.4, -7.5], builtAt(tE(-3.6, 0.5, 0)), [9.0, 6.6, -2.0]],
};

// ---------------------------------------------------------------- 12. Cracked pane, dining room door

/** The table (two doors on trestles), dragged north towards the kitchen door that night. */
const TABLE12 = { x0: -0.6, x1: 1.2, z0: 1.4, z1: 2.4, top: 0.76 };
// Backed up to the door, an upper arm's length from the pane, so her elbow goes through it and no further.
const KEMI12: Vec3 = [2.06, 0, 0.91];
// Remi and Johanne stand side by side facing Kemi: Johanne north-east and Remi south-west so both faces, both extended
// left hands (his bare ring hand and her undone clay-bead necklace hand), and both groups stay completely unobstructed
// from the table corner; on their east side Remi's right hand winds the olive scarf round Johanne's bare neck while
// Theo reaches in for its knitted-die loose end.
const REMI12: Vec3 = [1.56, 0, 1.94];
const REMI12_H = toward(REMI12, KEMI12);
const JOHANNE12: Vec3 = [2.24, 0, 1.96];
const JOHANNE12_H = toward(JOHANNE12, KEMI12);
// On Johanne's south-east side, cleanly visible to the right of Remi and within natural reach of the scarf's loose end.
const THEO12: Vec3 = [2.42, 0, 2.98];
const MARGO12: Vec3 = [-0.9, 0, 1.9];
const ARCH12: Vec3 = [-2.0, 0.03, 4.1];
const MARGO12_H = toward(MARGO12, ARCH12);
const MEI12: Vec3 = [-1.25, 0, 1.3];
const DEV12: Vec3 = [-0.45, 0, 2.95];
const PIP12: Vec3 = [1.35, 0, 3.05];
const DEV12_H = toward(DEV12, PIP12);
const PIP12_H = toward(PIP12, DEV12);
const TAMSIN12: Vec3 = [0.15, 0.46, 2.62];
// Off to the west side of the pancakes, so that nobody stands between the plate and the lid it is held out to.
const JULES12: Vec3 = [-1.0, 0, 3.55];
const SAOIRSE12: Vec3 = [1.90, 0, 3.30];
const IGNACIO12: Vec3 = [2.45, 0, 3.75];
const BART12: Vec3 = [-3.25, 0, 4.1];
// Keep torso heading aligned to the glazed door so Kemi's left elbow stays seated in the cracked pane; her head turns toward the ring and beads.
const KEMI12_H = toward(KEMI12, [2.0, 0, 2.6]);
/** Johanne faces Kemi, offering the undone clay-bead necklace forward in her left hand. */
const JOHANNE12_FACE = JOHANNE12_H;
/** Johanne's extended left hand holding the clay-bead necklace out toward Kemi, clearly above and left of Remi's ring hand. */
const JOHANNE_LEFT_HAND = near(JOHANNE12, JOHANNE12_FACE, [0.54, 1.30, -0.16]);
/** The finished end of the scarf, pulled out south of Johanne to where it shows past Remi from the corner. */
const SCARF_TAIL: Vec3 = [2.0, 1.0, 2.8];
/** Theo's fist, closed on the top of the scarf's knitted-die end, holding it up at chest height. */
const SCARF_FOOT = 0.84;
const SCARF_PANEL = 0.3;
const THEO_REACH: Vec3 = [SCARF_TAIL[0] + 0.01, SCARF_FOOT + SCARF_PANEL - 0.03, SCARF_TAIL[2] + 0.03];
const THEO12_H = toward(THEO12, THEO_REACH);
const SCARF_NECK: Vec3 = [JOHANNE12[0], 1.34, JOHANNE12[2]];
/** Remi's right hand, resting on Johanne's near shoulder. */
const REMI_RIGHT_HAND: Vec3 = [JOHANNE12[0] - 0.2, 1.43, JOHANNE12[2] + 0.02];
const REMI_LEFT_HAND = near(REMI12, REMI12_H, [0.38, 0.96, -0.24]);
/** The ring, pinched at the tips of Remi's held-out bare left hand. */
const RING12: Vec3 = near(REMI_LEFT_HAND, REMI12_H, [0.07, REMI_LEFT_HAND[1] + 0.03, 0]);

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
  out.push({...g("w", 2.11, 0.9, 2.28, 1.25),shape:"pane-broken-side"}, g("top", 2.28, 1.24, 2.44, 1.25), { ...g("bottom", 2.28, 0.9, 2.44, 1.04), shape:"pane-broken-bottom", heldBy: [{ figure: "stripes", side: "left", part: "elbow" }] });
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
  const elbow: Vec3 = [2.37, 1.15, 0.55];
  const hand = near(KEMI12, KEMI12_H, [-0.08, 1.28, -0.19]);
  return [
    ...limb(chain("kemi12-upper", shoulder, elbow, 5, 0.075, [OLIVE]), handOf("stripes", "left", "elbow")),
    ...arm("kemi12-fore", elbow, hand, OLIVE, 4, handOf("stripes", "left")),
  ];
};

/**
 * Remi: the ring held out at the fingertips of his bare left hand, his right hand on Johanne's shoulder. The scarf he
 * has just finished is already round her neck. Theo has hold of its other end, the one with his die knitted into it,
 * and is holding it up between them.
 */
const ringAndScarf = (): Prop[] => {
  // Once round the neck, then a short end down her front.
  const points: Vec3[] = Array.from({length:11}, (_,i) => {
    const t = Math.PI + i / 10 * Math.PI * 2;
    return [SCARF_NECK[0] + Math.cos(t)*.135, SCARF_NECK[1]-.055+i*.002, SCARF_NECK[2]+Math.sin(t)*.135];
  });
  const end: Vec3 = [SCARF_NECK[0] - 0.07, 0.94, SCARF_NECK[2] - 0.2];
  points.push([SCARF_NECK[0] - 0.11, 1.25, SCARF_NECK[2] - 0.13], [end[0], 1.12, end[2]], end);
  const cloth = points.map((p,i):Prop => at(`scarf-${i}`,p,[.07,.045,.07],OLIVE,{
    solid:false, enlarge:{with:"sky"},
    strand:{profile:"flat",upright:true,width:.085,thick:.018},
  }));
  // The other end, the finished one, pulled out from her neck to Theo's fist. One ribbon, lying flat across its run:
  // off the neck loop level, drooping a little as it goes, and turning straight down at his fist into the hanging end,
  // a flat panel with the die knitted in pale wool and three tassels on its hem.
  const foot = SCARF_FOOT;
  const PANEL = SCARF_PANEL;
  const WIDE = 0.105;
  const yNeck = SCARF_NECK[1] - 0.05;
  const yJoin = foot + PANEL;
  const reach = Math.hypot(SCARF_TAIL[0] - SCARF_NECK[0], SCARF_TAIL[2] - SCARF_NECK[2]);
  const N = 8;
  // Pulled nearly taut, on edge, with a little sag; it ends bunched in his fist, and the panel hangs from the fist with
  // its die turned to the corner the scene is first seen from.
  const turn = 90;
  const across: Vec3 = [Math.cos(turn * DEG), 0, Math.sin(turn * DEG)];
  const run = Array.from({ length: N + 1 }, (_, n): Prop => {
    const t = n / N;
    const d = (0.12 + (reach - 0.12) * t) / reach;
    return at(`scarf-run-${n}`, [SCARF_NECK[0] + (SCARF_TAIL[0] - SCARF_NECK[0]) * d, yNeck + (yJoin - 0.03 - yNeck) * t - Math.sin(Math.PI * t) * 0.07, SCARF_NECK[2] + (SCARF_TAIL[2] - SCARF_NECK[2]) * d],
      [0.07, 0.045, 0.07], OLIVE, { solid: false, enlarge: { with: n > N / 2 ? "olive" : "sky" }, strand: { profile: "flat", upright: true, width: 0.09, thick: 0.018 } });
  });
  // The panel hangs plumb from his fist.
  const tail = knittedDie("scarf-end", [SCARF_TAIL[0], foot + PANEL / 2, SCARF_TAIL[2]], [WIDE, PANEL, 0.02], 0.095, { face: "+z", at: [0, -PANEL / 2 + 0.095], turn, shape: "slab", enlarge: { with: "olive" }, heldBy: [{ figure: "olive", side: "left" }] });
  return [
    ...cloth,
    ...run,
    tail,
    ...[-0.036, 0, 0.036].map((d, i) => at(`scarf-end-tassel-${i}`, [SCARF_TAIL[0] + across[0] * d, foot - 0.045, SCARF_TAIL[2] + across[2] * d], [0.014, 0.1, 0.014], OLIVE, { turn, enlarge: { with: "olive" } })),
    ...[-0.03,0,.03].map((dx,i)=>b(`scarf-tassel-${i}`,[end[0]+dx-.006,end[1]-.11,end[2]-.006],[end[0]+dx+.006,end[1],end[2]+.006],OLIVE,{enlarge:{with:"sky"}})),
    // His right hand on her near shoulder.
    ...arm("remi12-right", near(REMI12, REMI12_H, [0.0, 1.22, 0.27]), REMI_RIGHT_HAND, PINK, 5, handOf("pink", "right")),
    // The left hand, held out, bare, the ring at its fingertips.
    ...limb(chain("remi12-left", near(REMI12, REMI12_H, [0.0, 1.22, -0.27]), REMI_LEFT_HAND, 5, 0.07, [PINK])),
    at("remi12-palm", REMI_LEFT_HAND, [0.09, 0.03, 0.09], SKIN, { turn: REMI12_H, body: handOf("pink", "left") }),
    ...[-0.04, -0.013, 0.013, 0.04].map((d, i) => at(`remi12-finger-${i}`, near(REMI_LEFT_HAND, REMI12_H, [0.07, REMI_LEFT_HAND[1], d * 1.4]), [0.06, 0.015, 0.015], SKIN, { turn: REMI12_H - 90 + d * 400, body: true })),
    // The ring, held out to Kemi between his bare left fingertips, angled 3/4 so the gold band reads clearly on phone.
    at("wedding-ring", RING12, [0.065, 0.065, 0.012], "#f2cf62", { turn: REMI12_H + 65, shape: "band", enlarge: { with: "pink" }, heldBy: [{ figure: "pink", side: "left" }] }),
    at("wedding-ring-hole", RING12, [0.026, 0.026, 0.014], "#3a3026", { turn: REMI12_H + 65, covered: true, enlarge: { with: "pink" } }),
  ];
};

/** Kemi's two glazes: terracotta and cream slip. Her beads are in them, and so are the pots she made. */
const GLAZES12 = ["#c87950", CREAM];
/** Her mark, pressed into the clay. */
const KEMI_MARK = { mark: "chilli", oneSide: true } as const;

/**
 * Johanne holds Kemi's clay-bead necklace out toward Kemi in her extended left hand: the clasp is visibly undone (the
 * brass ring beside her pinched fingers, the hook dangling free at the open lower end), the ten terracotta and cream
 * clay beads drape in a hanging loop, and the flat cream clay tag with Kemi's chili stamp hangs face-out at the bottom
 * of the loop so it matches the two stamped pots staying on the table corner below.
 */
const necklace = (): Prop[] => {
  const top = TABLE12.top;
  const H = JOHANNE_LEFT_HAND;
  const hers = { enlarge: { with: "sky" } } as const;
  // Hanging undone strand pinched near its middle by Johanne's left fingers: both halves hang straight down under
  // gravity with a gentle parting so the ten terracotta/cream beads, both open clasp ends (brass ring on one bottom
  // tip, brass hook on the other), and the chili-stamped clay tag read naturally at phone size.
  const uDir: Vec3 = [0.42, 0, -0.91]; // along the hanging plane (SW-NE)
  const nDir: Vec3 = [-0.91, 0, -0.42]; // face-out toward the west/north-west viewer
  const drape = (t: number, out = 0): Vec3 => {
    // t = 0 at the bottom of the north-side hanging end (brass ring); t = 0.5 pinched in Johanne's left fingers at H;
    // t = 1 at the bottom of the south-side hanging end (brass hook, slightly longer).
    const s = (t - 0.5) * 2; // -1..+1
    const abs = Math.abs(s);
    const spread = s * (0.045 + 0.045 * Math.sin(abs * Math.PI * 0.7));
    const drop = abs * (s < 0 ? 0.25 : 0.29);
    const bow = abs * 0.015 + out;
    return [H[0] + uDir[0] * spread + nDir[0] * bow, H[1] - drop, H[2] + uDir[2] * spread + nDir[2] * bow];
  };
  const N = 160;
  const lens: number[] = [0];
  for (let i = 1; i <= N; i++) {
    const p = drape((i - 1) / N), q = drape(i / N);
    lens.push(lens[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]));
  }
  const total = lens[N];
  const tAt = (d: number): number => {
    let i = 1;
    while (i < N && lens[i] < d) i++;
    return (i - 1 + (d - lens[i - 1]) / (lens[i] - lens[i - 1])) / N;
  };
  const sizes = Array.from({ length: 10 }, (_, i) => 0.044 * (0.9 + 0.2 * ((i * 7) % 5) / 4));
  const run = sizes.reduce((sum, d) => sum + d, 0) + 0.005 * 9;
  let d = Math.max(0.03, (total - run) / 2);
  const beads: Prop[] = sizes.map((size, i) => {
    const c = d + size / 2;
    d += size + 0.005;
    return at(`bead-${i}`, drape(tAt(c)), [size, size, size], GLAZES12[i % 2], {
      solid: false, shape: "bead", ...hers,
      ...(i === 4 ? { heldBy: [{ figure: "sky", side: "left" }] } : {}),
    });
  });
  const bare = (end: string, a: number, b: number): Prop[] => [0, 1, 2].map((i) =>
    at(`necklace-cord-${end}-${i}`, drape(tAt(a + ((b - a) * i) / 2)), [0.004, 0.004, 0.004], "#4a3a2c", {
      solid: false, strand: { profile: "round", width: 0.003 }, ...hers,
    }));
  const first = Math.max(0.03, (total - run) / 2);
  const cord: Prop[] = [...bare("a", 0, first + 0.01), ...bare("b", Math.min(total - 0.02, first + run - 0.01), total)];
  const ends = [drape(0), drape(1)];
  // Flat cream clay tag hanging cleanly between the two dangling bead strands, chili mark turned out toward viewer & Kemi.
  const tagPos = drape(0.16, 0.024);
  tagPos[1] -= 0.02;
  return [
    ...arm("johanne12-left", near(JOHANNE12, JOHANNE12_FACE, [0.0, 1.34, -0.20]), H, SKY, 5, handOf("sky", "left")),
    ...beads,
    ...cord,
    at("necklace-tag", tagPos, [0.072, 0.072, 0.012], CREAM, {
      solid: false, turn: 112, shape: "cylinder-z", ...hers,
      ...KEMI_MARK, markAt: { face: "+z", size: 0.06, brand: true },
    }),
    at("clasp-a", ends[0], [0.024, 0.014, 0.024], BRASS, { shape: "clasp-ring", ...hers }),
    at("clasp-b", ends[1], [0.024, 0.014, 0.024], BRASS, { shape: "clasp-hook", ...hers }),
    // Two of her pots, staying on the table corner: a tall one in terracotta, a squat one in cream. Her chili stamp on
    // the side of each, turned towards the room so it can be matched to the tag in Johanne's hand.
    at("kemi-pot", [0.83, top + 0.085, 1.5], [0.13, 0.17, 0.13], GLAZES12[0], { turn: 14, shape: "clay-pot", shapeColors: ["#5c2e1c"], ...KEMI_MARK, markAt: { face: "+z", at: [0, 0.0], size: 0.075, lift: -0.003, brand: true } }),
    at("kemi-pot-squat", [1.06, top + 0.055, 1.5], [0.15, 0.11, 0.15], GLAZES12[1], { turn: 14, shape: "clay-pot", shapeColors: ["#5c2e1c"], ...KEMI_MARK, markAt: { face: "+z", at: [0, 0], size: 0.07, lift: -0.003, brand: true } }),
  ];
};

/** Pip in a foil blanket, holding out a plate of pancakes to Dev, who holds up the jar lid. */
const pancakes = (): Prop[] => {
  const plate = near(PIP12, PIP12_H, [0.42, 0.98, 0]);
  // Held at chest height by the lower rim, tilted up so its mushroom remains visible.
  const lid = near(DEV12, DEV12_H, [0.38, 1.18, 0.19]);
  return [
    at("foil-blanket", [PIP12[0], 0.92, PIP12[2]], [0.52, 0.5, 0.36], "#c8ccd0", { turn: PIP12_H - 90, solid: false, body: true }),
    at("foil-blanket-fold", near(PIP12, PIP12_H, [0.19, 0.95, 0.12]), [0.02, 0.46, 0.14], "#a3a8ad", { turn: PIP12_H - 90, solid: false, body: true }),
    ...arm("pip12-arm-a", near(PIP12, PIP12_H, [0.12, 0.98, -0.17]), near(PIP12, PIP12_H, [0.36, 0.96, -0.12]), PIP_GREY, 4, handOf("grey", "left")),
    ...arm("pip12-arm-b", near(PIP12, PIP12_H, [0.12, 0.98, 0.17]), near(PIP12, PIP12_H, [0.36, 0.96, 0.12]), PIP_GREY, 4, handOf("grey", "right")),
    at("plate", plate, [0.26, 0.02, 0.26], "#f4f1ea", { turn: PIP12_H, shape: "plate" }),
    at("pancakes", [plate[0], plate[1] + 0.07, plate[2]], [0.17, 0.12, 0.17], "#d9a95a", { turn: PIP12_H, shape: "pancake-stack" }),
    ...arm("dev12-arm", near(DEV12, DEV12_H, [0.02, 1.38, 0.22]), [lid[0], lid[1] - 0.06, lid[2]], MUSTARD, 5, handOf("mustard", "right")),
    at("jar-lid", lid, [0.035, 0.13, 0.13], STEEL, { mark: "mushroom", oneSide: true, markAt: { face: "+x", at: [0, 0], size: .085 }, turn: DEV12_H, cant: 25, shape: "jar-screw-lid", enlarge: {with:"mustard"}, heldBy: [{figure:"mustard",side:"right"}] }),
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

/** Where everyone came in from the garden: the French windows. */
const GARDEN12: Vec3 = [-1.9, 0, 4.1];
const WATER = "#7fb0d2";
const POOL = "#3c4652";
/** The lamp caught on the water: the drops' glints, the puddles' sheen, the rings. */
const GLINT = "#d8ecf7";
const PRINTS = "#77707a";
/** How high each one's outermost hem is, where it is not about the hips (a gown to the shins). */
const HEM12: Record<string, number> = { stripes: 0.45 };
/** How far ahead of them each one's puddle spreads, where not about their feet (on the hall doorway's sill, it runs into the room). */
const POOL12_AHEAD: Record<string, number> = { red: 0.24 };

/**
 * Everyone is wet, from the hose: water still running off each one's hem in a broken stream of drops that splashes on
 * the floor, rings spreading where it lands in the dark, glossy puddle under them, and wet prints behind them back
 * towards the French windows. Each one's water moves with them. (The ids are not the
 * mannequin's `puddle-` and `drop-`, so it adds no water of its own.)
 */
const wet = (figures: Figure[]): Prop[] =>
  figures.flatMap((f, i) => {
    const p: Vec3 = [f.position[0], 0, f.position[2]];
    const h = f.facing;
    const more = (x: Partial<Prop>): Partial<Prop> => ({ enlarge: { with: f.id }, ...x });
    const side = i % 2 ? 1 : -1;
    /** Water running from `top` at a point beside the body to the floor, and the rings where it lands. */
    // (No rings for the one on the hall doorway's sill: her water runs off into the room, under the puddle.)
    const drips = (k: string, fwd: number, right: number, top: number): Prop[] => [
      at(`wet-drips-${i}-${k}`, near(p, h, [fwd, top / 2, right]), [0.08, top, 0.08], WATER, more({ shape: "drip-fall", shapeColors: [GLINT] })),
      ...(f.id in POOL12_AHEAD ? [] : [at(`wet-rings-${i}-${k}`, near(p, h, [fwd, 0.0035, right]), [0.2, 0.001, 0.17], GLINT, more({ turn: h, shape: "ripples" }))]),
    ];
    const pool = (x: Partial<Prop>): Partial<Prop> => more({ shape: "puddle", shapeColors: [GLINT], ...x });
    const out: Prop[] = [];
    if (f.sitting) {
      // Off the front of the seat.
      out.push(...drips("a", 0.24, 0.14 * side, 0.42));
      out.push(at(`wet-pool-${i}`, near(p, h, [0.2, 0.001, 0]), [0.5, 0.002, 0.44], POOL, pool({ turn: h - 90 })));
      return out;
    }
    const hem = HEM12[f.id] ?? 0.84;
    // Off the front corner of the hem, so that it is seen against the body rather than behind it.
    out.push(...drips("a", 0.14, 0.2 * side, hem));
    out.push(at(`wet-pool-${i}`, near(p, h, [POOL12_AHEAD[f.id] ?? 0.04, 0.001, 0.02 * side]), [0.8, 0.002, 0.66], POOL, pool({ turn: h - 90 + 25 * side })));
    // The prints they left coming in, back towards the garden (none for the one still in the doorway).
    if (Math.hypot(p[0] - GARDEN12[0], p[2] - GARDEN12[2]) > 1.4) {
      const hg = toward(GARDEN12, p);
      out.push(at(`wet-prints-${i}`, near(p, hg, [-0.7, 0.001, 0]), [0.9, 0.002, 0.34], PRINTS, more({ turn: hg - 90, shape: "prints" })));
    }
    return out;
  });

/** The kitchen calendar, week 7: the planner page on the kitchen wall, as in 3 and 7. */
const WEEK7 = calendar({
  text: "WEEK OF MAY 27", cols: 1, cells: [
    "", "MON 27   {star}{leaf}", "TUE 28   {acorn} OUT   {rainbow} LIFE DRAWING", "WED 29   {star}{mushroom}",
    "THU 30   {die} GAME PREP   {chilli} KILN", "FRI 31   {aeroplane}{chilli}", "SAT 1   {chilli}{yarn}", "SUN 2   {yarn}{die}",
  ],
});

const figures12: Figure[] = [
  wearing(fig("stripes", KEMI12, KEMI12_H, { dress: ["puff", "cloak", "clay"] }), OLIVE),
  wearing(fig("olive", THEO12, THEO12_H, { dress: ["long", "stripes"] }), INK, CREAM),
  fig("pink", REMI12, REMI12_H),
  fig("sky", JOHANNE12, JOHANNE12_FACE, { dress: ["pillbox", "wings"] }),
  fig("rust", BART12, 90),
  fig("grey", PIP12, PIP12_H),
  fig("mustard", DEV12, DEV12_H),
  fig("yellow", JULES12, 0),
  fig("teal", MARGO12, MARGO12_H),
  fig("green", MEI12, MARGO12_H),
  fig("violet", TAMSIN12, 0, { sitting: true }),
  fig("red", SAOIRSE12, JOHANNE12_H),
  fig("navy", IGNACIO12, 0),
];

export const m12: Moment = {
  id: "m12",
  item: "Cracked pane, dining room door",
  cause: "kemi",
  outside: "night",
  rooms: HOUSE,
  vantages: vantages([
    ["door", [2.72,1.6,1.52], [2.1925,1.15,.575]],
    ["pane", [2.88, 1.6, 1.3], [2.33, 1.08, 0.6]],
    ["corner", [0.42, 1.46, 1.18], [1.94, 1.08, 1.76]],
    ["kitchen", [-0.9, 1.6, CALENDAR.z], [CALENDAR.x, CALENDAR.y, CALENDAR.z]],
    ["hall", [4.4, 1.6, -0.05], [CALENDAR.x, CALENDAR.y, CALENDAR.z]],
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
    ...gardenThen({ pergola: "burnt", shed: "off", fence: "down" }),
    ...WEEK7,
    ...table12(),
    ...chair("chair-tamsin", TAMSIN12[0], TAMSIN12[2], 2, CHAIRS[4]),
    ...glazedDoor12(),
    ...kemiElbow(),
    // Theo's left arm out and down, the hand open just under the end of the scarf with the die in it.
    ...arm("theo12-arm", near(THEO12, THEO12_H, [0.0, 1.3, -0.19]), THEO_REACH, "#2b2722", 5, handOf("olive", "left")),
    ...ringAndScarf(),
    ...necklace(),
    ...pancakes(),
    ...headOfTable(),
    ...wet(figures12),
    // A wet trail in from the garden door; the ceiling still holed where the lamp came down on game night.
    b("wet-trail", [-1.95, 0, 3.75], [-0.6, 0.002, 4.45], PRINTS, { shape: "prints" }),
    b("ceiling-hole", [0.36, 2.79, 2.61], [0.64, 2.797, 2.89], "#3a2e26"),
  ],
  lamps: [[0.6, 2.4, 2.4], [2.3, 2.2, 1.2], [-0.6, 2.2, -1.0]],
};

/** Chapter 5 as staged here, in checklist order (10a is not among them). */
export const chapter5: Moment[] = [m10, m10a, m11, m12];



