import { GUEST, PET, rectsMinus, type Face, type Figure, type Game, type BodyPart, type Moment, type Prop, type Vec3 } from "./types";
import {
  BASEMENT, CREAM, FLOUR, GLASS, HOUSE, INK, PAPER, PLANT, ROOMS, S, S2, SAWDUST, SKIN, SOIL, STEEL, WELL, WOOD,
  agreementsPoster, b, CALENDAR, CHAIRS, calendar as planner, chain, chair, fig, handOf, houseFixtures, knittedDie, limb, post, sticker, strung, toward, tread, vantages,
} from "./house";
import { BRIEFING, LETTER, present } from "./present";
import {
  MAIN_STAIR, UP_FLIGHT, box, calendarWall, flight, floorArea, frontHall, hallAtDining, hallAtKitchen,
  kitchenFromHall, opening, rect, seenIn, walkIn,
} from "./reach";
import { m10, m10a, m11, m12 } from "./chapter5";
import { m13, m14 } from "./chapter6";
import { K, growGame } from "./enlarge";

// docs/design.md (draft 6), grey-boxed. Chapters 1 to 4 (moments 1, 2, G1,
// G2, 3, 4, 5, 6, 7, 8 and 9) are staged here; chapter 5 in chapter5.ts
// (10, 11 and 12; 10a is not staged yet, so it stays a bare checklist line);
// chapter 6 and the epilogue (13, 14) in chapter6.ts. Each moment shows its
// "Facts" list and nothing else beyond walls and plain furniture. Heights,
// colours and cues follow docs/art-brief.md (Margo = 1.82 m).

const PIP_GREY = "#8E8C88";
const OLIVE = "#585A20";
const RUST = "#8C3B1B";
const YELLOW = "#F6D93F";
const NAVY = "#1D2A50";
const WARDROBE = "#9b7b55";
const DEG = Math.PI / 180;

const faces: Face[] = [
  { id: "teal", person: "margo", color: "#1B6B72", height: 1.82, width: 0.5, cues: ["wrap", "ribs"] },
  { id: "rust", person: "bart", color: RUST, height: 1.75, width: 0.66, cues: ["beard", "bib"] },
  { id: "mustard", person: "dev", color: "#CC9416", height: 1.73, width: 0.5, cues: ["bun", "glasses", "apron"] },
  // Kemi's clay is only drawn where a moment's Facts show it (see Figure.dress).
  { id: "stripes", person: "kemi", color: INK, accent: "#EFE3C8", height: 1.86, width: 0.5, cues: ["puff", "stripes"] },
  { id: "pink", person: "remi", color: "#F0A3C0", height: 1.58, width: 0.6, cues: ["cap", "round", "dots"] },
  { id: "violet", person: "tamsin", color: "#7B57B8", height: 1.53, width: 0.48, cues: ["buzz", "print"] },
  { id: "navy", person: "ignacio", color: NAVY, height: 1.78, width: 0.42, cues: ["shaggy", "headphones", "vest"] },
  { id: "olive", person: "theo", color: OLIVE, height: 1.58, width: 0.54, cues: ["long", "cloak"] },
  { id: "red", person: "saoirse", color: "#D63B3B", height: 1.64, width: 0.48, cues: ["braid", "piping"] },
  { id: "sky", person: "johanne", color: "#93C6EE", height: 1.71, width: 0.48, cues: ["pillbox", "wings", "neckscarf"] },
  { id: "green", person: "mei", color: "#3E9A4A", height: 1.38, width: 0.54, cues: ["bob", "zigzag"] },
  { id: "yellow", person: "jules", color: YELLOW, height: 1.57, width: 0.46, cues: ["helmet", "toggles", "curls"] },
  // Pip is ten: a child-sized body and rounder head, the same curls under a grey hood.
  { id: "grey", person: GUEST, color: PIP_GREY, height: 1.24, width: 0.4, cues: ["hood", "curls"] },
  { id: "cat", person: PET, color: INK, height: 0.44, width: 0.72, cues: [], cat: true },
  { id: "charcoal", person: "firefighter", color: "#3B3833", height: 1.76, width: 0.6, cues: ["firehelmet", "bands"] },
];

/** A point `[u, y, w]` in the frame of something centred on `c` and turned `deg` clockwise (as Prop.turn). */
const turned = (c: Vec3, deg: number, [u, y, w]: Vec3): Vec3 => {
  const t = deg * DEG;
  return [c[0] + u * Math.cos(t) - w * Math.sin(t), y, c[2] + u * Math.sin(t) + w * Math.cos(t)];
};

/** A point relative to a figure at `p` facing `heading`: `fwd` ahead, `y` up from the floor, `right` to its right. */
const near = (p: Vec3, heading: number, [fwd, y, right]: Vec3): Vec3 => turned(p, heading - 90, [fwd, y, right]);

/** A box of `size` centred on `at`. */
const at = (id: string, p: Vec3, size: Vec3, color?: string, more: Partial<Prop> = {}): Prop =>
  ({ id, position: p, size, color, ...more });

/** An arm: sleeve cubes from shoulder to wrist, and a hand (whose: see Prop.body). */
const arm = (id: string, from: Vec3, to: Vec3, color: string, n: number, hand: BodyPart): Prop[] => limb([
  ...chain(id, from, to, n, 0.07, [color]),
  b(`${id}-hand`, [to[0] - 0.04, to[1] - 0.04, to[2] - 0.04], [to[0] + 0.04, to[1] + 0.04, to[2] + 0.04], SKIN),
], hand);


// ---- Chapter 1: move-in. Front hall and pantry room. ----

const JULES: Vec3 = [3.75, 0, 5.6];
// Margo stands well clear of the carry, under the gallery's edge with the welcome party, both hands on the binder.
const MARGO: Vec3 = [4.2, 0, 4.45];
/**
 * The carried wardrobe: its centre and turn, and its pitch (degrees, its foot end down: the one at that end has let it
 * drop). Its rear west corner is in the hall wall, at the gouge.
 */
const WARDROBE_AT: Vec3 = [3.677, 0.88, 7.795];
/** The wardrobe is the same one wherever it is seen: this wide, deep and tall (and it stands on legs). */
const WARDROBE_SIZE = { wide: 1.0, deep: 0.55, tall: 1.9 };
const WARDROBE_TURN = 12;
/** (As WARDROBE_PITCH in shapes/fittings.ts, which draws it.) */
const WARDROBE_PITCH = 8;
/** A point on the wardrobe: `[u, y, w]` as `turned` takes them for it lying level, pitched with it about its centre. */
const onWardrobe = ([u, y, w]: Vec3): Vec3 => {
  const a = WARDROBE_PITCH * DEG;
  const dy = y - WARDROBE_AT[1];
  return turned(WARDROBE_AT, WARDROBE_TURN, [u, WARDROBE_AT[1] + dy * Math.cos(a) - w * Math.sin(a), dy * Math.sin(a) + w * Math.cos(a)]);
};
// Bart at the front end, facing back along it, walking it backwards to the pantry room door; Ignacio at the rear end.
const BART1: Vec3 = [3.98, 0, 6.62];
// (The front door is folded back flat against the outside wall for the move.)
const IGNACIO1: Vec3 = [3.98, 0, 9.0];

/** Margo's binder, held open in front of her: covers out (gold star on the front), pages towards her. */
const binder = (): Prop[] => {
  const t = toward(MARGO, JULES) - 180;
  const c: Vec3 = turned(MARGO, t, [0, 1.2, 0.3]);
  const leaf = (id: string, u: number, d: number, color: string, more: Partial<Prop> = {}): Prop =>
    at(`binder-${id}`, turned(c, t, [u, 1.2, d]), [0.25, 0.32, 0.02], color, { turn: t + (u > 0 ? -15 : u < 0 ? 15 : 0), shape: "slab", ...more });
  return [leaf("front", 0.12, 0, CREAM, { mark: "star", oneSide: true }), leaf("back", -0.12, 0, CREAM), leaf("pages", 0, -0.04, PAPER)];
};

/**
 * The wardrobe, carried on its back towards the pantry room; legs at the rear end, one splintered. The rear has swung
 * west and dropped as the one carrying it stumbles: its rear west corner is in the plaster at the gouge, plaster falling
 * from it. (What runs along it is turned to lie along it and canted with it.)
 */
const carriedWardrobe = (): Prop[] => {
  const c = WARDROBE_AT;
  const turn = WARDROBE_TURN;
  const along = { turn: turn - 90, cant: WARDROBE_PITCH };
  const leg = (i: number, u: number, y: number, broken = false): Prop =>
    at(`wardrobe-leg${i}`, onWardrobe([u, y, broken ? 0.97 : 1.0]), [broken ? 0.04 : 0.1, 0.07, 0.07], broken ? "#e0c898" : WARDROBE, { ...along, shape: "cylinder-x" });
  return [
    at("wardrobe", c, [WARDROBE_SIZE.wide, WARDROBE_SIZE.deep, WARDROBE_SIZE.tall], WARDROBE, { turn, shape: "wardrobe-tilted" }),
    at("wardrobe-seam", onWardrobe([-0.02, 1.135, 0]), [1.8, 0.01, 0.04], "#5a4636", { ...along, covered: true }),
    leg(0, -0.42, 0.65), leg(1, 0.42, 0.65), leg(2, 0.42, 1.06), leg(3, -0.42, 1.06, true),
    at("splinter-a", onWardrobe([-0.4, 1.08, 1.0]), [0.015, 0.015, 0.09], "#e0c898", { turn: turn + 25, shape: "stick" }),
    at("splinter-b", onWardrobe([-0.44, 1.04, 0.99]), [0.012, 0.012, 0.07], "#e0c898", { turn: turn - 30, shape: "stick" }),
    // A grey sock caught in the door.
    at("sock", onWardrobe([-0.07, 1.187, -0.25]), [0.3, 0.03, 0.18], PIP_GREY, { ...along, shape: "sock", enlarge: { with: "wardrobe" } }),
  ];
};

const m1: Moment = {
  id: "m1",
  item: "Gouge, front hall wall",
  cause: "ignacio",
  rooms: HOUSE,
  vantages: vantages([
    ["porch", [3.92, 1.6, 10.48], [3.65, 0.92, 8.65]],
    ["north", [4.5, 1.6, 2.3], [3.9, 1.1, 6.5]],
    ["landing", [4.6, S2(1.6), 4.95], [3.8, 0.6, 8.5]],
    ["stairs", [5.0, tread(8.0) + 1.6, 8.0], [3.05, 1.6, 7.85]],
    ["pantry", [1.3, 1.6, 6.6], [3.6, 1.1, 7.2]],
  ]),
  start: "porch",
  // The front hall: the stairwell, its stair and gallery, the porch, and the back hall as far as the dining room door
  // (where the last of the welcome party stands). The pantry room is only seen through its doorway.
  // Seen: the stairwell up to its roof, for the paper strip over the pantry door and the banner below the gallery.
  reach: { walk: [...frontHall(), ...walkIn(ROOMS.porch), ...hallAtDining()], seen: [seenIn(ROOMS.stairwell)] },
  figures: [
    // Steady at the front end, carrying it properly, mouth open at what has happened behind him.
    fig("rust", BART1, 180 + WARDROBE_TURN, { dress: ["beard", "bib", "agape"] }),
    // Mid-stumble at the rear end, still gripping it: his right foot caught under the rucked-up doormat behind him.
    fig("navy", IGNACIO1, 348, { height: 0.75 }),
    fig("yellow", JULES, 180),
    fig("mustard", [3.3, 0, 5.5], JULES),
    fig("teal", MARGO, JULES),
    fig("pink", [5.0, tread(7.1), 7.1], JULES, { sitting: true, scarf: 0.06 }),
    fig("olive", [5.0, tread(6.0), 6.0], JULES),
    // The two watching from the back hall stand over against its east wall, under the gallery: out of the line from the
    // porch down the hall to the pantry room door.
    fig("stripes", [4.9, 0, 3.0], JULES),
    fig("green", [4.75, 0, 3.8], JULES),
    fig("violet", [3.4, S2(0), 4.95], JULES),
    // Just outside the porch doorway at its west side, beside the open front door: clear of the line from the porch
    // to the wardrobe's corner in the plaster.
    fig("red", [3.28, 0, 10.32], JULES, { dress: ["braid", "harness", "rope"] }),
    fig("cat", [5.0, tread(8.65), 8.65], 270),
  ],
  props: [
    ...houseFixtures({ week: 0, dress: ["hall", "pantry", "dining"] }),
    b("banner", [3.08, 2.05, 5.21], [4.45, 2.55, 5.24], PAPER, { text: "WELCOME JULES" }),
    // The front door folded right back for the move: flat against the outside wall, west of the doorway.
    { id: "front-door", position: [2.98, 1.05, 10.08], size: [0.84, 2.1, 0.05], color: "#5f4a3a", turn: 180, enlarge: "built", shape: "panel-door" },
    b("gouge", [3.04, 0.72, 8.55], [3.07, 0.98, 8.95], "#5a4636"),
    ...carriedWardrobe(),
    // The gouge as the present day has it, painted through the wallpaper where the dropped corner goes in.
    { id: "mark-gouge-hall-0", position: [3.04, 0.96, 8.62], size: [0, 0.24, 0.96], solid: false, decal: { name: "gouge-hall", face: "+x" } },
    // Plaster knocked out of the wall by the corner: small pale chips flying off the gouge and falling past its end, a
    // little puff of dust, and dust and chunks on the floor.
    ...([[3.09, 1.08, 8.5], [3.14, 1.16, 8.58], [3.08, 1.22, 8.66], [3.18, 1.12, 8.46], [3.12, 1.04, 8.74], [3.2, 1.18, 8.54],
      [3.08, 0.66, 8.5], [3.12, 0.5, 8.76], [3.09, 0.36, 8.58], [3.15, 0.22, 8.84], [3.2, 0.12, 8.56]] as const).map(([x, y, z], i) =>
      at(`plaster-bit-${i}`, [x, y, z], [0.028, 0.024, 0.032], i % 2 ? "#f4efe4" : "#fbf7ee", { turn: i * 41, solid: false, shape: "rubble" })),
    ...([[3.11, 1.05, 8.6, 0.07], [3.15, 1.12, 8.52, 0.085], [3.1, 1.15, 8.7, 0.06]] as const).map(([x, y, z, s], i) =>
      at(`plaster-puff-${i}`, [x, y, z], [s, s, s], "#f6f2e8", { solid: false, shape: "puff" })),
    b("plaster-dust", [3.03, 0, 8.5], [3.32, 0.012, 9.0], "#ebe4d6", { shape: "heap" }),
    ...([[3.12, 8.58], [3.24, 8.84], [3.1, 8.96], [3.28, 8.68]] as const).map(([x, z], i) =>
      at(`plaster-chunk-${i}`, [x, 0.02, z], [0.04, 0.028, 0.036], "#f4efe4", { turn: i * 57, shape: "rubble" })),
    // The doormat, bunched up into a tall fold hooking over the toes of navy's caught back foot.
    b("doormat", [3.48, 0, 9.26], [4.38, 0.02, 9.96], "#6b5a3a", { shape: "mat" }),
    b("doormat-ruck", [3.54, 0, 9.04], [4.32, 0.105, 9.44], "#786440", { shape: "ruck", solid: false }),
    b("ignacio-foot", [3.8, 0, 9.28], [3.92, 0.08, 9.52], INK, { body: true }),
    // Jules points at the pantry room door; Dev's arm is round Jules.
    ...limb(chain("jules-arm", [3.6, 1.28, 5.62], [3.15, 1.38, 6.25], 6, 0.07, [YELLOW])),
    b("jules-hand", [3.30, 1.34, 6.03], [3.37, 1.41, 6.11], SKIN, { body: handOf("yellow", "right") }),
    ...limb(chain("dev-arm", [3.42, 1.32, 5.53], [3.95, 1.3, 5.53], 6, 0.07, ["#CC9416"]), handOf("mustard", "left")),
    // A tote bag on Jules's other shoulder, a sketchbook sticking out of it.
    ...strung(chain("tote-strap", [3.97, 1.36, 5.6], [4.05, 1.06, 5.6], 5, 0.03, ["#d8cdb0"]), { profile: "flat", width: 0.028, thick: 0.005, pair: 0.19 }),
    b("tote", [3.98, 0.68, 5.49], [4.13, 1.06, 5.72], "#d8cdb0", { shape: "tote" }),
    b("sketchbook", [4.0, 0.95, 5.52], [4.1, 1.26, 5.66], "#26303a", { shape: "sketchbook", shapeColors: [PAPER, STEEL] }),
    b("sketchbook-spiral", [4.0, 1.25, 5.52], [4.1, 1.27, 5.66], STEEL, { covered: true }),
    ...binder(),
    // Saoirse's climbing helmet, carried in her right hand by the front of its rim: crown out to the east, the strap
    // hanging below.
    at("climbing-helmet", [3.6, 0.695, 10.29], [0.22, 0.31, 0.15], "#3b4148", { turn: 270, shape: "climbing-helmet-held", heldBy: [{ figure: "red", side: "right" }] }),
    // The mover's mark: the owner's name in marker on a strip of masking tape across the wardrobe's side, and on the
    // two boxes stacked in the porch.
    // (Flat on the carcass's east side, lying along it and pitched with it.)
    at("wardrobe-label", onWardrobe([0.4865, 0.9, 0.42]), [0.2, 0.055, 0.003], "#e6dcb8", { turn: WARDROBE_TURN - 90, cant: WARDROBE_PITCH, text: "JULES", oneSide: true }),
    b("box-porch-a", [4.72, 0, 10.06], [5.22, 0.36, 10.46], "#c39a66", { shape: "packing-box" }),
    b("box-porch-a-name", [4.82, 0.13, 10.461], [5.12, 0.25, 10.463], "#c39a66", { text: "JULES", oneSide: true }),
    at("box-porch-b", [4.98, 0.52, 10.25], [0.44, 0.32, 0.36], "#b89a74", { turn: 8, shape: "packing-box" }),
    at("box-porch-b-name", turned([4.98, 0.52, 10.25], 8, [0, 0.52, 0.181]), [0.28, 0.1, 0.002], "#b89a74", { turn: 8, text: "JULES", oneSide: true }),    b("wedding-photo", [3.04, 1.4, 7.4], [3.07, 2.1, 8.25], WOOD, { wedding: ["teal", "rust"], oneSide: true }),
    // Post in piles at the foot of the stairs, against the front wall; the tallest is J. BRANDT's, a large letter from
    // an airline, its sender printed above the address. The other two are topped with junk mail for nobody in particular.
    ...post("post-a", 4.63, 0, 9.78, { pile: [0.36, 0.2, 0.3], turn: 6, pieces: [
      { id: "post-brandt", kind: "large", from: "NORDWIND AIRLINES", text: "J. BRANDT\n~~~~~~\n~~~~~", turn: 62 },
    ] }),
    ...post("post-b", 5.02, 0, 9.83, { pile: [0.3, 0.07, 0.28], turn: -8, rolls: [[0.0, 0.05, 78]], pieces: [
      { id: "post-b-junk", kind: "flyer", text: "CURRENT RESIDENT\n~~~~~~~~\n~~~~~~\n~~~~", at: [0.01, -0.03], turn: 20 },
    ] }),
    ...post("post-c", 5.34, 0, 9.84, { pile: [0.27, 0.045, 0.26], turn: 12, pieces: [
      { id: "post-c-junk", kind: "flyer", text: "TO THE\nRESIDENT\n~~~~~~~\n~~~~~", color: "#cfe0b8", turn: -15 },
    ] }),
  ],
};

/**
 * The wardrobe stuck half through the pantry room doorway: the same one as in 1, upright on its legs, centred in the
 * doorway on the wall line. It is narrow enough for the doorway (a hand's breadth spare at each jamb) but too tall: its
 * top is wedged hard under the head of the frame. Its doors face the hall; the back panel, in the room, has a gap.
 */
const WARDROBE_DOOR = { x: 3, z: 6.6 };
/** The doorway's height (the house's default opening top, under the casing's head). */
const DOOR_TOP = 2.1;
const wardrobeInDoorway = (): Prop[] => {
  // Built with the house (it grows with the doorway), so it is authored at 1/K of its real size on plan: `at` takes
  // real metres from its middle, u across the wall (+: the hall), v along it (+: south).
  const { x, z } = WARDROBE_DOOR;
  const k = 1 / K;
  const at = (u: number, y: number, v: number): Vec3 => [x + u * k, y, z + v * k];
  const [D, W, legs, t] = [WARDROBE_SIZE.deep / 2, WARDROBE_SIZE.wide / 2, 0.1, 0.025];
  const w = (id: string, [u0, y0, v0]: Vec3, [u1, y1, v1]: Vec3, color = WARDROBE, shape?: string): Prop =>
    b(`wardrobe-${id}`, at(u0, y0, v0), at(u1, y1, v1), color, { enlarge: "built", ...(shape ? { shape } : {}) });
  // The gap in the back, where a board has sprung: level with Pip's head inside.
  const [g0, g1] = [-0.33, -0.05];
  return [
    // Legs, then the carcass up to the frame's head.
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([su, sv], i) =>
      w(`leg${i}`, [su * (D - 0.03) - 0.025, 0, sv * (W - 0.04) - 0.025], [su * (D - 0.03) + 0.025, legs, sv * (W - 0.04) + 0.025], WARDROBE, "cylinder-y")),
    w("n", [-D, legs, -W], [D, DOOR_TOP, -W + t]),
    w("s", [-D, legs, W - t], [D, DOOR_TOP, W]),
    w("top", [-D, DOOR_TOP - t, -W], [D, DOOR_TOP, W]),
    w("base", [-D, legs, -W], [D, legs + 0.03, W]),
    // Its doors on the hall side: Jules's hand is on the north one (b), which closes over the south one (a).
    w("door-b", [D - 0.025, legs + 0.01, -W + t], [D, DOOR_TOP - 0.02, 0.015], WARDROBE, "door-panel"),
    w("door-a", [D - 0.035, legs + 0.01, -0.015], [D - 0.01, DOOR_TOP - 0.02, W - t], WARDROBE, "door-panel"),
    w("back-a", [-D, legs + 0.03, -W], [-D + 0.02, DOOR_TOP - t, g0]),
    w("back-b", [-D, legs + 0.03, g1], [-D + 0.02, DOOR_TOP - t, W]),
    // The board from the gap, sprung loose and standing out into the room on its north edge: it hides the inside
    // from the dining room doorway.
    w("back-flap", [-D - 0.5, legs + 0.03, g0 - 0.02], [-D, DOOR_TOP - t, g0], "#6a5440", "slab"),
  ];
};

/**
 * Inside the wardrobe, seen only through the gap in its back: Pip (a figure) sitting sideways along it on a sleeping
 * bag, back to its north side, knees drawn up, and a torch stood on end beside Pip's hip at the gap. Loose, so real
 * size: `at` takes real metres from the wardrobe's middle (u across the wall, +: the hall; v along it, +: south). The
 * bag, in the middle, carries the rest with it as the house is enlarged.
 */
const inWardrobe = (u: number, y: number, v: number): Vec3 => [WARDROBE_DOOR.x + u, y, WARDROBE_DOOR.z + v];
const PIP2 = inWardrobe(0, 0.19, -0.29);
const wardrobeInside = (): Prop[] => [
  at("wardrobe-sleeping-bag", inWardrobe(0, 0.16, 0), [0.9, 0.06, 0.42], "#3f5a48", { turn: 90, shape: "sleeping-bag", enlarge: "anchor" }),
  b("wardrobe-torch", inWardrobe(-0.24, 0.19, -0.12), inWardrobe(-0.18, 0.44, -0.06), "#d8a030", { shape: "torch" }),
];

/**
 * Bart's cut, in the head of the frame above the gap south of the wardrobe: a kerf sawn up into the casing's underside
 * and showing on its hall face, the bare wood either side of it. The present-day house has it in the same place.
 */
const KERF: Vec3 = [3.075, 2.13, 7.09];
/**
 * What goes with the cut (the saw in it, what falls from it, the toolbox at Bart's feet): loose, so it keeps its real size
 * and moves with the cut, which keeps its place in the growing frame. `nearKerf` takes real metres from the cut.
 */
const nearKerf = ([dx, y, dz]: Vec3): Vec3 => [KERF[0] + dx, y, KERF[2] + dz];
const withKerf = { enlarge: { with: "saw-notch" } } as const;

const m2: Moment = {
  id: "m2",
  item: "Door frame sawn, pantry room",
  cause: "bart",
  rooms: HOUSE,
  vantages: vantages([
    // From the hall: full view of Jules holding the wardrobe shut, Bart uncropped sawing the head, and the acorn toolbox.
    ["hall", [4.38, 1.6, 4.95], [3.35, 1.44, 6.82]],
    ["north", [4.2, 1.6, 4.2], [3.3, 0.9, 6.0]],
    ["porch", [3.8, 1.6, 11.2], [3.6, 1.0, 6.6]],
    // Pip's face, through the gap in the wardrobe's back.
    ["pantry", [1.3, 1.6, 6.6], [3.0, 0.85, 6.38]],
  ]),
  start: "hall",
  // The stairwell (not its stair) and the pantry room, joined the only way open with the wardrobe in the door:
  // the back hall to the dining room door, and the east end of the dining room to the pantry room's back door.
  // The inside of the wardrobe is seen only from the pantry room.
  reach: {
    walk: [
      ...rectsMinus(rect(ROOMS.stairwell), [MAIN_STAIR]).map((r) => floorArea(r, 0)),
      ...hallAtDining(),
      ...walkIn(ROOMS.dining, [opening(ROOMS.pantry, "n").from, opening(ROOMS.hall, "w", 1).from, ROOMS.dining.max[0], ROOMS.dining.max[1]]),
      ...walkIn(ROOMS.pantry),
    ],
  },
  figures: [
    // In the hall south of the wardrobe, facing the wall, sawing up into the head of the frame over its shoulder.
    fig("rust", [3.64, 0, 7.09], 270),
    // North of it, a hand flat on its door (in the data), holding it shut.
    fig("yellow", [3.645, 0, 6.0], 220, { dress: ["helmet", "toggles", "curls", "rainbow"] }),
    // Pip, curled up in the wardrobe along its width, face turned to the gap in its back.
    fig("grey", PIP2, 180, { sitting: true }),
  ],
  props: [
    ...houseFixtures({ week: 0, dress: ["hall", "pantry", "dining", "eastBath", "eastBedroom"] }),
    ...wardrobeInDoorway(),
    ...wardrobeInside(),
    // (On the door's face, it keeps its distance from it; it moves with Jules and nothing else.)
    b("jules-hand", [3.2245, 1.05, 6.41], [3.2945, 1.13, 6.53], SKIN, { body: handOf("yellow", "right"), enlarge: { with: "yellow" } }),
    // The kerf, sawn up into the head's underside and showing on its hall face, a hair proud of it (it keeps its size
    // as the frame grows); the bare wood either side of it, through the casing's slate paint.
    at("saw-notch", KERF, [0.07, 0.064, 0.02], "#3a2a1e", { enlarge: "anchor" }),
    at("saw-notch-wood", nearKerf([0, 2.142, 0]), [0.066, 0.086, 0.09], "#d8c29a", withKerf),
    // The saw held overhead, level, pointing into the doorway, teeth up in the cut (canted over), its tip at the wall.
    at("saw-blade", nearKerf([0.231, 2.065, 0]), [0.03, 0.17, 0.55], "#b8c4cc", { turn: 90, cant: 180, shape: "saw-blade", ...withKerf }),
    at("saw-handle", nearKerf([0.576, 1.96, 0]), [0.09, 0.22, 0.18], WOOD, {
      turn: 90, cant: 180, shape: "saw-handle", heldBy: [{ figure: "rust", side: "left" }, { figure: "rust", side: "right" }], ...withKerf,
    }),
    // Chips falling from the cut, and sawdust on the floor under it, against the wardrobe's side.
    ...([[0.006, 1.93, 0.0175], [0.036, 1.55, -0.0225], [-0.014, 0.95, 0.0375]] as const).map(([dx, y, dz], i) =>
      at(`cut-chip-${i}`, nearKerf([dx, y, dz]), [0.035, 0.012, 0.06], SAWDUST, { turn: i * 31, shape: "slab", ...withKerf })),
    b("sawdust", nearKerf([-0.084, 0, -0.0975]), nearKerf([0.406, 0.03, 0.1275]), SAWDUST, { shape: "heap", ...withKerf }),
    // Bart's open toolbox at his feet, in front of the wardrobe, the acorn sticker on the inside of the raised lid,
    // towards the hall.
    b("toolbox", nearKerf([0.196, 0, -0.5325]), nearKerf([0.616, 0.22, -0.3025]), "#4f5a55", { shape: "round", ...withKerf }),
    b("toolbox-lid", nearKerf([0.196, 0.22, -0.3025]), nearKerf([0.616, 0.5, -0.2825]), "#4f5a55", {
      mark: "acorn", markAt: { face: "-z", at: [0.13, 0.06] }, shape: "slab", ...withKerf,
    }),
  ],
};

// ---- Chapter 2: game night. Dining room. ----

const TABLE = { x0: -0.7, x1: 1.7, z0: 2.25, z1: 3.25, top: 0.76 };
const NORTH = 2.09; // seat centres, chairs tucked under the long sides
const SOUTH = 3.41;
const WEST = -0.86;
const CENTRE: Vec3 = [0.5, 0, 2.75];
const JOHANNE: Vec3 = [3.3, 0, 2.45];
const LAMP_DOWN: Vec3 = [0.18, 0, 2.945];

const table = (): Prop[] => {
  const { x0, x1, z0, z1, top } = TABLE;
  return [
    b("table-top", [x0, top - 0.04, z0], [x1, top, z1], "#C5B9AE", { shape: "slab" }),
    ...[[x0 + 0.05, z0 + 0.05], [x1 - 0.09, z0 + 0.05], [x0 + 0.05, z1 - 0.09], [x1 - 0.09, z1 - 0.09]].map(([x, z], i) =>
      b(`table-leg${i}`, [x, 0, z], [x + 0.04, top - 0.04, z + 0.04], "#C5B9AE", { shape: "leg" })),
  ];
};

/** Seven chairs: Theo's at the north middle, then clockwise Remi, Kemi, Tamsin, Dev, Jules (west end), Mei. */
const gameRoom = (): Prop[] => [
  ...houseFixtures({ week: 2, dress: ["dining", "hall", "kitchen"] }),
  ...table(),
  ...chair("chair-mei", -0.2, NORTH, 0, CHAIRS[0]).map(p => p.id === "chair-mei-rung" ? {...p, position: [p.position[0],p.position[1],p.position[2]-.14] as Vec3} : p),
  ...chair("chair-theo", 0.5, NORTH, 0, CHAIRS[1]),
  ...chair("chair-remi", 1.2, NORTH, 0, CHAIRS[2]),
  ...chair("chair-dev", -0.2, SOUTH, 2, CHAIRS[3]),
  ...chair("chair-tamsin", 0.5, SOUTH, 2, CHAIRS[4]),
  ...chair("chair-kemi", 1.2, SOUTH, 2, CHAIRS[5]),
  ...chair("chair-jules", WEST, 2.75, 3, CHAIRS[6]),
];

/** The dining room over the game-night table, floor to ceiling (the lamp's rose is in the ceiling there). */
const overTable = () => seenIn(ROOMS.dining, [TABLE.x0, TABLE.z0, TABLE.x1, TABLE.z1]);

/**
 * A character sheet, A3 (the painted sheets' name box is only 7% of the sheet's height: at A3 the name is about 2 cm
 * high, read from standing at the table's edge).
 */
const SHEET = { w: 0.297, l: 0.42 };

/**
 * A character sheet lying flat on the table in front of a seat, turned `turn` (the heading of the one reading it, a
 * few degrees askew): the painted sheet for that character (public/paper/<paper>.webp: its portrait, stat boxes and
 * ruled lines) with the name printed in the box across its head, upright to the player. `lift` raises it onto
 * something lying on the table (the map); `k` lifts it a hair more, so sheets whose corners meet do not fight.
 */
const sheet = (id: string, x: number, z: number, name: string, paper: string, turn: number, lift = 0, k = 0): Prop =>
  at(`sheet-${id}`, [x, TABLE.top + lift + 0.001 + k * 0.0004, z], [SHEET.w, 0.001, SHEET.l], PAPER, {
    turn, oneSide: true, text: name, paper, print: { name },
  });

/** A plain six-sided die (never one of the many-sided kind) lying on the table, `lift` above it. */
const die = (id: string, x: number, z: number, turn: number, lift = 0): Prop =>
  at(id, [x, TABLE.top + lift + 0.008, z], [0.016, 0.016, 0.016], "#f4f1ea", { turn, shape: "dice-cube" });

/** A pencil lying on the table, its length along z before `turn`. */
const pencil = (id: string, x: number, z: number, turn: number, lift = 0, color = "#e0b23a"): Prop =>
  at(id, [x, TABLE.top + lift + 0.004, z], [0.008, 0.008, 0.175], color, { turn, shape: "pencil-flat" });

/**
 * The six players' sheets, each in front of its seat and turned to its player, with the pencils and dice by them. A3
 * fills the table's depth to its middle: each is in from the edge by a hair, and the west end's sheets are nudged
 * east of their seats to clear the one at the end.
 */
const sheets = (lift = 0): Prop[] => [
  sheet("remi", 1.27, 2.47, "SIR PURL", "sir-purl", 176, lift),
  sheet("kemi", 1.34, 3.03, "BRICK", "brick", 356, lift),
  sheet("tamsin", 0.5, 3.03, "GRAVEDIGGER GRANNY", "gravedigger-nan", 3, lift),
  sheet("dev", -0.12, 3.03, "BROTHER CRUMB", "brother-crumb", 7, lift, 1),
  sheet("jules", -0.485, 2.76, "POCKET", "pocket", 95, lift, 2),
  sheet("mei", -0.12, 2.47, "MOSS", "moss", 184, lift, 1),
  pencil("pencil-pink", 1.06, 2.43, 168, lift),
  pencil("pencil-violet", 0.33, 3.09, 10, lift, "#4f6f8a"),
  die("dice-mustard-a", 0.08, 3.13, 20, lift),
  die("dice-mustard-b", 0.1, 3.085, 52, lift),
  die("dice-yellow", -0.5, 2.56, 35, lift),
  die("dice-green-a", 0.08, 2.39, 12, lift),
  die("dice-green-b", 0.06, 2.43, 70, lift),
];

/**
 * The game screen, across the table in front of the DM's chair: a middle panel (front, +z, to the players) from x0 to
 * x1 with its front at z, and a wing hinged at each end swung back `wing` degrees towards the DM.
 */
const SCREEN = { x0: 0.32, x1: 0.82, z: 2.73, wing: 70, wingW: 0.4, t: 0.02, h: 0.32 };

/**
 * The game screen with its die sticker, and behind it, on the DM's own side and to his right (clear of him, inside
 * the east wing), his party notes lying on a pad: the party list, a character name and its sticker a line, read only
 * by coming round to his side of the screen.
 */
const screenAndNotes = (lift = 0): Prop[] => {
  const y = TABLE.top + lift;
  const notes: Vec3 = [0.66, 0, 2.46];
  const turn = 183;
  const { x0, x1, z, wing, wingW, t, h } = SCREEN;
  const mid = z - t / 2;
  const [c, s] = [Math.cos(wing * DEG), Math.sin(wing * DEG)];
  const westAt: Vec3 = [x0 - (wingW / 2) * c, TABLE.top + h / 2, mid - (wingW / 2) * s];
  const eastAt: Vec3 = [x1 + (wingW / 2) * c, TABLE.top + h / 2, mid - (wingW / 2) * s];
  /**
   * The painted inside of a panel turned `a` (its inside is its -z face): a sheet a hair in front of it, turned to face
   * the DM, showing the part `crop` of the screen's painted inside (left to right as he sees it: the east wing, the
   * middle, the west wing).
   */
  const inside = (id: string, at_: Vec3, a: number, w: number, crop: [number, number, number, number]): Prop => {
    const k = t / 2 + 0.0015;
    return at(id, [at_[0] + k * Math.sin(a * DEG), at_[1], at_[2] - k * Math.cos(a * DEG)], [w - 0.02, h - 0.02, 0.001], "#efe6d0", {
      turn: a + 180, oneSide: true, paper: "screen-inside", paperCrop: crop, enlarge: { with: "game-screen" },
    });
  };
  return [
    b("game-screen", [x0 - 1.5 * t, TABLE.top, z - t], [x1 + 1.5 * t, TABLE.top + h, z], "#a8845a", { shape: "screen-panel" }),
    at("game-screen-wing-w", westAt, [wingW, h, t], "#a8845a", { turn: wing, shape: "screen-panel" }),
    at("game-screen-wing-e", eastAt, [wingW, h, t], "#a8845a", { turn: -wing, shape: "screen-panel" }),
    inside("game-screen-inside", [(x0 + x1) / 2, TABLE.top + h / 2, mid], 0, x1 - x0 + 3 * t, [0.336, 0, 0.664, 1]),
    inside("game-screen-inside-e", eastAt, -wing, wingW, [0, 0, 0.336, 1]),
    inside("game-screen-inside-w", westAt, wing, wingW, [0.664, 0, 1, 1]),
    // The die sticker on the outside of the screen, towards the players.
    sticker("screen-sticker", [(x0 + x1) / 2, TABLE.top + 0.2, z + 0.002], "die", "z"),
    at("roster-pad", [notes[0], y + 0.003, notes[2]], [0.3, 0.006, 0.41], "#8c7a5e", { turn }),
    // The party list on a spiral pad, upright to the DM, its head towards the screen: seven rows, a character's name
    // and its sticker each, under THE PARTY. 0.28 by 0.40 m: the names about 1.7 cm high.
    at("roster", turned(notes, turn, [0, y + 0.0065, 0]), [0.28, 0.001, 0.396], PAPER, {
      turn, oneSide: true, paper: "party-list",
      text: "THE PARTY\nSIR PURL {yarn}\nBRICK {chilli}\nGRAVEDIGGER GRANNY {skull}\nBROTHER CRUMB {mushroom}\nPOCKET {rainbow}\nMOSS {leaf}\nDM {die}",
      print: {
        heading: "THE PARTY",
        rows: "SIR PURL {yarn}\nBRICK {chilli}\nGRAVEDIGGER GRANNY {skull}\nBROTHER CRUMB {mushroom}\nPOCKET {rainbow}\nMOSS {leaf}\nDM {die}",
      },
    }),
    pencil("notes-pencil", 1.06, 2.36, 194, lift, "#2f5a3a"),
  ];
};

/** Plaster down on the table from the ceiling over it (G1 and after), and with `dust` the dust round it. */
const plasterOnTable = (lift = 0, dust = true): Prop[] => [
  ...([[0.7, 2.8, 0.07, 0.03, 0.055], [0.47, 2.85, 0.05, 0.024, 0.04], [1.05, 2.62, 0.045, 0.02, 0.05], [0.47, 3.02, 0.04, 0.018, 0.034],
    [1.17, 2.48, 0.035, 0.016, 0.03], [-0.16, 3.13, 0.03, 0.014, 0.026], [0.6, 2.82, 0.026, 0.012, 0.024], [0.8, 3.1, 0.03, 0.014, 0.03]] as const)
    .map(([x, z, w, h, d], i) => at(`plaster-${i}`, [x, TABLE.top + lift + 0.003 + h / 2, z], [w, h, d], "#e6dfd0", { turn: i * 37, shape: "plaster-chunk" })),
  ...(dust ? [at("plaster-dust", [0.62, TABLE.top + lift + 0.004, 2.86], [0.22, 0.008, 0.16], "#ece6da", { shape: "heap", solid: false })] : []),
];

/** Seated players who stay put across G1 and G2, turned to `look`. */
const players = (look: Vec3) => [
  fig("green", [-0.2, 0.46, NORTH], look, { sitting: true }),
  fig("mustard", [-0.2, 0.46, SOUTH], look, { sitting: true }),
  fig("violet", [0.5, 0.46, SOUTH], look, { sitting: true }),
  fig("yellow", [WEST, 0.46, 2.75], look, { sitting: true }),
];

// Only the vantage behind the game screen sees Theo's back: the kitchen one is placed so the wall hides him.
const gameVantages = vantages([
  ["door", [4.4, 1.6, 3.3], [0.5, 1.0, 2.75]],
  ["screen", [1.05, 1.6, 0.95], [0.5, 1.2, 2.1]],
  ["kitchen", [0.1, 1.6, -1.2], [1.1, 1.1, -2.3]],
  ["south", [0.6, 1.6, 4.4], [0.5, 0.8, 2.9]],
  ["west", [-1.75, 1.6, 3.3], [0.5, 0.8, 2.6]],
  ["east", [2.4, 1.6, 2.4], [0.3, 0.8, 2.75]],
]);

/**
 * G1's lamp and wizard staff: Theo stands on his chair mid-flourish, gripping his orb-topped wizard's staff at its
 * upper-middle leather wrap; the glowing orb head has whacked the pendant drum shade hard sideways (+x), snapping
 * the black flex dead-taut diagonally from the torn ceiling rose to the swinging shade.
 */
const G1_LAMP: { grip: Vec3; top: Vec3; at: Vec3; staff: Vec3 } = {
  grip: [0.54, 2.695, 2.75],
  top: [1.10, 2.30, 2.84],
  at: [1.20, 2.16, 2.84],
  staff: [0.672, 1.934, 2.217],
};

const g1: Moment = {
  id: "g1",
  item: "Ceiling light pulled down",
  cause: "theo",
  rooms: HOUSE,
  vantages: gameVantages,
  start: "west",
  // The dining room and the hall outside its door. Seen: the ceiling over the table, where the lamp is coming away.
  reach: { walk: [...walkIn(ROOMS.dining), ...hallAtDining()], seen: [overTable()] },
  figures: [
    // Standing on his chair, arms flung up, the lamp's flex caught round his raised left wrist (the hand is pinned in
    // poses/early.ts); a clay handprint between the shoulders of his gown.
    fig("olive", [0.5, 0.46, 2.05], 180, { dress: ["long", "cloak", "handprint"] }),
    fig("pink", [1.2, 0.46, NORTH], CENTRE, { sitting: true, scarf: 0.3 }),
    fig("stripes", [1.2, 0.46, SOUTH], CENTRE, { sitting: true, dress: ["puff", "stripes", "clay"] }),
    ...players(CENTRE),
  ],
  props: [
    ...gameRoom(),
    ...screenAndNotes(),
    ...sheets(),
    ...plasterOnTable(),
    // The ceiling over the table: the rose torn half out of a ragged hole the size of a dinner plate (lath showing),
    // cracks running out from it across the plaster. (Both just under the ceiling, which sits a hair below 2.8.)
    b("ceiling-hole", [0.28, 2.785, 2.53], [0.72, 2.793, 2.97], "#2a221c", { shape: "hole" }),
    b("ceiling-crack", [0.0, 2.789, 2.35], [1.0, 2.792, 3.15], "#7a6a5a", { shape: "crack" }),
    b("ceiling-rose", [0.415, 2.64, 2.665], [0.585, 2.8, 2.835], "#ddd6c8", { shape: "rose-torn", turn: -90 }),
    // Theo's carved wizard's staff with glowing crystal orb head, held comfortably around its upper-middle leather wrap
    // by his left hand as his sweeping flourish whacks the pendant lamp shade hard to the east (+x).
    at("game-staff", G1_LAMP.staff, [0.16, 1.40, 0.16], "#7d5432", {
      shape: "wizard-staff", shapeColors: ["#7cd8ec"], turn: 61, cant: -58.5,
      solid: false, enlarge: { with: "olive" }, heldBy: [{ figure: "olive", side: "left" }],
    }),
    // Taut black pendant flex yanked diagonally from the torn ceiling rose straight to the top of the swinging shade.
    ...strung(chain("lamp-cord", G1_LAMP.grip, G1_LAMP.top, 8, 0.016, [INK]), { profile: "round", width: 0.015 }).map((p): Prop => ({ ...p, enlarge: "stretch" })),
    // The candle the game is lit by, standing where the cat will find it in the next moment.
    b("candle-holder", [1.07, TABLE.top, 2.84], [1.21, TABLE.top + 0.02, 2.98], "#8d8f8c", { shape: "candle-holder" }),
    b("candle-stick", [1.115, TABLE.top + 0.02, 2.885], [1.165, TABLE.top + 0.22, 2.935], "#faf6ec", { shape: "candle-upright" }),
    b("candle-lit", [1.125, TABLE.top + 0.225, 2.895], [1.155, TABLE.top + 0.29, 2.925], "#f2a02c", { shape: "flame", solid: false }),
    at("lamp", G1_LAMP.at, [0.26, 0.2, 0.26], "#e6d7a8", { covered: true, enlarge: { with: "olive" } }),
    // The knocked-sideways cream drum shade, its top yanked back towards the rose and its bottom flying east (+x).
    at("lamp-drum", G1_LAMP.at, [0.34, 0.343, 0.394], "#f3e7c4", { shape: "shade-tilt", turn: -90, solid: false, enlarge: { with: "olive" } }),
    // Plaster falling from the hole on to the table.
    ...([[0.46, 2.62, 2.8, 0.07], [0.58, 2.42, 2.7, 0.05], [0.4, 2.2, 2.86, 0.08], [0.55, 1.95, 2.76, 0.045], [0.62, 1.62, 2.84, 0.06], [0.44, 1.38, 2.92, 0.05], [0.56, 1.12, 2.86, 0.04], [0.38, 2.5, 2.7, 0.035]] as const)
      .map(([x, y, z, s], i) => at(`plaster-fall-${i}`, [x, y, z], [s, s * 0.6, s * 0.8], "#e6dfd0", { turn: i * 50, shape: "plaster-chunk", solid: false, enlarge: { with: "olive" } })),
  ],
};

/** Kemi, half out of her chair towards Johanne. */
const KEMI_G2: Vec3 = [1.32, 0, 3.52];
const KEMI_FACING = toward(KEMI_G2, JOHANNE);

const g2: Moment = {
  id: "g2",
  item: "Burn, dining table",
  cause: PET,
  rooms: HOUSE,
  vantages: gameVantages,
  start: "west",
  // The dining room and the hall outside its door, where the latecomer stands with her bag. Seen: the ceiling over the
  // table, where the lamp cord still hangs from the hole.
  reach: { walk: [...walkIn(ROOMS.dining), ...hallAtDining()], seen: [overTable()] },
  figures: [
    fig("olive", [0.5, 0.46, NORTH], 180, { sitting: true }),
    // Remi stands close behind Theo holding the knitting up across his shoulders, to measure it on him.
    fig("pink", [0.54, 0, 1.56], [0.5, 0, NORTH]),
    fig("stripes", KEMI_G2, KEMI_FACING, { height: 0.8 }),
    ...players(LAMP_DOWN),
    fig("sky", JOHANNE, 270),
    fig("cat", [0.7, TABLE.top, 2.9], 90),
  ],
  props: [
    ...gameRoom(),
    // Held up wide right across his shoulders, a needle out at each end, just clear of his back; it goes where he
    // goes when the room is enlarged. (Narrower and lower, behind him, it read as a stick.)
    b("knitting", [0.22, 1.12, 1.84], [0.78, 1.38, 2.16], OLIVE, { shape: "knit", enlarge: { with: "olive" }, heldBy: [{ figure: "pink", side: "left" }, { figure: "pink", side: "right" }] }),
    // Knitted into it, low in the middle where it hangs across his back, Theo's own die in pale wool.
    knittedDie("knitting-die", [0.5, 1.137, 1.872], [0.12, 0.004, 0.12], 0.1, { face: "+y", enlarge: { with: "olive" } }),
    b("needle-a", [0.76, 1.24, 1.83], [0.98, 1.26, 1.86], STEEL, { shape: "stick", enlarge: { with: "olive" } }),
    b("needle-b", [0.04, 1.21, 1.83], [0.24, 1.23, 1.86], STEEL, { shape: "stick", enlarge: { with: "olive" } }),
    at("yarn-ball", [.84,.065,1.45], [.12,.12,.12], OLIVE, {shape:"yarn-ball",solid:false,enlarge:{with:"pink"}}),
    ...strung(chain("yarn-feed", [.78,1.24,1.84], [.84,.10,1.45], 4,.006,[OLIVE]),{profile:"round",width:.003}).map(p=>({...p,solid:false,enlarge:"stretch" as const})),
    // The screen, the party notes behind it and the players' sheets where they were (lifted where the map is under
    // them), and the plaster that came down with the lamp.
    ...screenAndNotes(0.005),
    ...sheets(0.005),
    // (No dust drawn: the map and the cat are over where it fell.)
    ...plasterOnTable(0.005, false),
    // The rose gone from the ceiling: the hole, a wire, and the flex still hanging from it down to the lamp.
    b("ceiling-hole", [0.28, 2.785, 2.53], [0.72, 2.793, 2.97], "#2a221c", { shape: "hole" }),
    b("ceiling-wire", [0.53, 2.6, 2.7], [0.545, 2.79, 2.715], "#8a3020", { shape: "cylinder-y" }),
    ...strung(chain("lamp-cord", [0.5, 2.76, 2.75], [0.60, 2.16, 2.75], 12, 0.025, [INK]), { profile: "round", width: 0.016 }).map((p, i): Prop => ({ ...p, position: [p.position[0] + 0.12 * Math.sin(i / 11 * Math.PI * 1.5), p.position[1], p.position[2] + 0.04 * Math.sin(i / 11 * Math.PI)], enlarge: "stretch" })),
    b("lamp", [-1.52, 0.01, 1.72], [-1.18, 0.21, 2.07], "#e6d7a8", { turn: 25, covered: true }),
    // The lamp drawn as a fabric drum shade a third of a metre across, fallen on its side, in place of the box.
    b("lamp-drum", [-1.50, 0.01, 1.725], [-1.20, 0.33, 2.065], "#f3e7c4", { turn: 25, shape: "shade-fallen", solid: false, enlarge: { with: "lamp" } }),
    // Veto's paw on the toppling candle; the map under it alight.
    // The painted dungeon map, its sheet's own proportions (the candle and the burn on its east half).
    b("map", [0.38, TABLE.top, 2.5], [1.23, TABLE.top + 0.005, 3.1], "#e8d9a8", { paper: "map", oneSide: true }),
    // The candle cubes and the paw cube are drawn by the candle's shape and the cat's own raised foreleg (poses/early.ts).
    // (A little larger than life, and going where the cat goes, so the paw stays on it.)
    ...chain("candle", [1.14, TABLE.top + 0.03, 2.91], [0.98, TABLE.top + 0.21, 2.89], 5, 0.05, ["#faf6ec"]).map((p) => ({ ...p, covered: true as const, enlarge: { with: "cat" } })),
    b("candle-flame", [0.92, TABLE.top + 0.2, 2.86], [0.98, TABLE.top + 0.29, 2.92], "#f2a02c", { covered: true, enlarge: { with: "cat" } }),
    b("candle-body", [0.9, TABLE.top, 2.86], [1.18, TABLE.top + 0.31, 2.95], "#faf6ec", { shape: "candle-tipped", solid: false, enlarge: { with: "cat" } }),
    b("paw", [0.88, TABLE.top + 0.17, 2.88], [1.0, TABLE.top + 0.22, 2.94], INK, { covered: true, enlarge: { with: "cat" } }),
    b("map-burn", [0.85, TABLE.top + 0.005, 2.72], [1.2, TABLE.top + 0.008, 3.05], "#3a2a1e", { shape: "char", shapeColors: ["#5a3a22", "#9a7448"] }),
    ...[[0.9, 2.78], [1.02, 2.85], [1.12, 2.76], [0.95, 3.0], [1.1, 2.98]].map(([x, z], i) =>
      b(`map-flame-${i}`, [x - 0.03, TABLE.top + 0.008, z - 0.03], [x + 0.03, TABLE.top + 0.08 + (i % 2) * 0.05, z + 0.03], i % 2 ? "#f2a02c" : "#f6d24a", { covered: true })),
    // The flames drawn as one fire licking round the burn, in place of the cubes.
    b("map-fire", [0.85, TABLE.top + 0.008, 2.72], [1.2, TABLE.top + 0.15, 3.05], "#f2a02c", { shape: "fire-patch", solid: false }),
    // Johanne's roller bag behind her in the doorway, aeroplane sticker on its side.
    b("roller-bag", [3.5, 0, 2.62], [3.72, 0.55, 2.98], "#4a4f5a", { mark: "aeroplane", markAt: { face: "-x", at: [0.08, 0.12] }, shape: "round" }),
    b("bag-handle", [3.59, 0.55, 2.76], [3.63, 0.98, 2.84], INK, { shape: "pull-handle" }),
  ],
};

// ---- The kitchen calendar: a week-to-view wall planner over the counter, in line with the hall doorway. ----

/**
 * One week of the planner (house.ts CALENDAR: the page and its pins), a row a day. Date nights are two stickers side
 * by side; single entries are one sticker and a word.
 */
const calendar = (title: string, days: string[]): Prop[] => planner({ text: title, cols: 1, cells: ["", ...days] });

const THURSDAY = "{die} GAME PREP   {chilli} KILN";
const WEEK3 = calendar("WEEK OF APRIL 29", [
  "MON 29   {star}{acorn}", "TUE 30   {acorn}{leaf}", "WED 1   {mushroom}{rainbow}", `THU 2   ${THURSDAY}`,
  "FRI 3   {skull}{lightning}", "SAT 4   {chilli}{yarn}", "SUN 5",
]);
const WEEK4 = calendar("WEEK OF MAY 6", [
  "MON 6   {star}{mushroom}", "TUE 7   {acorn} OUT   {rainbow} LIFE DRAWING", "WED 8   {mushroom}{skull}", `THU 9   ${THURSDAY}`,
  "FRI 10   {lightning}{flame}", "SAT 11   {flame}{aeroplane}", "SUN 12",
]);

// ---- Chapter 3: the starter. Kitchen, then garden; the oven clock is in view. ----

/** The storage jar's glass: pale blue-grey. */
const JAR_GLASS = "#b2cde0";
const RUBBER_GLOVE = "#e6ca4e";
const TEAL3: Vec3 = [-1.25, 0, -1.35];

/**
 * The jar of 3, dropped: tipped 24 degrees towards the window as it tumbles, its lid still clipped on, the sticker
 * on the lid, the scrape marks down its glass; all of it turned about the jar's middle and moving with mustard.
 */
const fallingJar3 = (): Prop[] => {
  const c: Vec3 = [0.16, 0.62, -1.3];
  const tip = 24;
  const s = Math.sin(tip * DEG);
  const k = Math.cos(tip * DEG);
  // A point of the upright jar, `[x, y, z]` from its middle (y up, z south), where it is tipped: the tip is about
  // the east-west line, the top going north. (Turned 90, the box's own x runs south, so its cant tips it the same way.)
  const p = ([x, y, z]: Vec3): Vec3 => [c[0] + x, c[1] + z * s + y * k, c[2] + z * k - y * s];
  const more = { turn: 90, cant: tip, enlarge: { with: "mustard" } } as const;
  return [
    at("jar", c, [0.18, 0.23, 0.18], JAR_GLASS, { shape: "jar", ...more }),
    ...[-0.06, 0, 0.06].map((x, i) => at(`jar-scrape-${i}`, p([x, -0.01, 0.09]), [0.012, 0.19, 0.004], "#b4cad0", { covered: true, ...more })),
    at("jar-lid", p([0, 0.145, 0]), [0.2, 0.06, 0.2], JAR_GLASS, { shape: "clip-lid", ...more }),
    // On top of the lid's crown, a little off its middle.
    { ...sticker("jar-sticker", p([0.012, 0.1755, 0.008]), "mushroom", "y"), ...more },
  ];
};

const kitchenVantages = vantages([
  ["door", [0.9, 1.6, 0.2], [-1.0, 1.0, -1.3]],
  ["counter", [-0.6, 1.6, -0.3], [-1.7, 0.95, -1.8]],
  ["calendar", [-0.9, 1.6, CALENDAR.z], [CALENDAR.x, CALENDAR.y, CALENDAR.z]],
  ["window", [0.5, 1.6, -2.1], [-1.0, 1.05, 0.4]],
  ["hall", [4.4, 1.6, 0.0], [-1.0, 1.0, -1.6]],
]);

/** Words and sheets on the kitchen walls in 3: the bin rota, the calendar, the house agreements. */
const kitchenPapers = (): Prop[] => [
  b("bin-rota", [0.72, 1.1, -2.3], [1.48, 1.62, -2.29], PAPER, {
    text: "OKAFOR {star}\nRAGHUNATHAN {mushroom}\nVALE {skull}\nZHAO {leaf}", torn: true,
  }),
  ...WEEK3,
  // On the south wall east of the glazed door, at eye height.
  agreementsPoster("agreements", 2.3, 1.55, 0.46, "n"),
];

const m3: Moment = {
  id: "m3",
  item: "Cracked floor tile",
  cause: "dev",
  outside: "day",
  rooms: HOUSE,
  vantages: kitchenVantages.map(v => v.id === "door" ? {...v, lookAt: [0, .6, -1.3] as Vec3} : v),
  start: "door",
  // The kitchen. Seen: the hall just outside its door, where the floury sock prints go.
  reach: { walk: walkIn(ROOMS.kitchen), seen: [hallAtKitchen()] },
  figures: [
    fig("mustard", [-0.2, 0, -1.3], 90),
    // Off the line from the kitchen door through mustard, so he does not hide her; turned south-west along the counter,
    // so her raised bottle hand and the spray are side-on from the door.
    fig("teal", TEAL3, 225),
    fig("cat", [2.2, 0, -2.55], 0),
  ],
  props: [
    ...houseFixtures({ clock: "6:40", week: 3, dress: ["kitchen", "hall"] }),
    ...kitchenPapers(),
    // The jar in mid-air a hand's breadth below Dev's open hands, tumbling as it falls: lid on, empty, scraped to the
    // glass. (It goes where he goes when the house is enlarged.)
    ...fallingJar3(),
    b("dev-hand-a", [0.04, 0.92, -1.52], [0.14, 0.97, -1.4], SKIN, { body: handOf("mustard", "left") }),
    b("dev-hand-b", [0.04, 0.92, -1.2], [0.14, 0.97, -1.08], SKIN, { body: handOf("mustard", "right") }),
    // Margo, in yellow rubber gloves, spraying bleach on the paw prints. (Worn: a figure with hands of its own wears them.)
    at("glove-a", near(TEAL3, 225, [0.32, 1.12, -0.12]), [0.06, 0.12, 0.06], RUBBER_GLOVE, { body: handOf("teal", "left") }),
    at("glove-b", near(TEAL3, 225, [0.14, 1.01, 0.15]), [0.06, 0.12, 0.06], RUBBER_GLOVE, { body: handOf("teal", "right") }),
    // The bottle, the jet and the mist all go where she goes.
    at("spray-bottle", near(TEAL3, 225, [0.28, 1.16, -0.11]), [0.07, 0.24, 0.12], "#f2f2f2", { turn: 315, shape: "spray-bottle", enlarge: { with: "teal" }, heldBy: [{ figure: "teal", side: "left" }] }),
    ...chain("spray", near(TEAL3, 225, [0.36, 1.24, -0.11]), near(TEAL3, 225, [0.72, 0.93, 0]), 5, 0.04, ["#e8f2f4"]).map((p) => ({ ...p, covered: true as const, enlarge: { with: "teal" } })),
    // The spray drawn as a jet widening into a mist, in place of the cubes, onto the paw prints on the counter.
    at("spray-mist", near(TEAL3, 225, [0.56, 1.09, -0.05]), [0.36, 0.33, 0.2], "#e8f2f4", { turn: 315, shape: "mist", solid: false, enlarge: { with: "teal" } }),
    b("flour-sack", [1.95, 0, -2.2], [2.45, 0.55, -1.95], "#efe9dc", { shape: "sack" }),
    b("fruit-bowl", [-1.85, 0.9, -2.65], [-1.55, 1.0, -2.35], "#b07a4a", { shape: "bowl" }),
    ...([[-1.78, -2.55, "#e07a2a"], [-1.62, -2.45, "#c8322a"], [-1.7, -2.4, "#9bbf3a"]] as const).map(([x, z, c], i) =>
      b(`fruit-${i}`, [x - 0.04, 1.0, z - 0.04], [x + 0.04, 1.08, z + 0.04], c, { shape: "fruit" })),
    // Floury paw prints along the counter to the fruit bowl; floury sock prints from the counter out to the hall.
    ...Array.from({ length: 10 }, (_, i) => {
      const z = -0.3 - i * 0.2;
      const x = -1.7 + (i % 2 ? 0.05 : -0.05);
      return b(`paw-print-${i}`, [x - 0.025, 0.9, z - 0.025], [x + 0.025, 0.903, z + 0.025], FLOUR, { shape: "paw-print" });
    }),
    ...Array.from({ length: 10 }, (_, i) => {
      const x = -1.2 + i * 0.5;
      const z = -1.0 + i * 0.1 + (i % 2 ? 0.09 : -0.09);
      return b(`sock-print-${i}`, [x - 0.12, 0, z - 0.045], [x + 0.12, 0.004, z + 0.045], FLOUR, { shape: i % 2 ? "sock-r" : "sock-l" });
    }),
  ],
};

const m4: Moment = {
  id: "m4",
  item: "Scorched counter",
  cause: GUEST,
  outside: "night",
  rooms: HOUSE,
  vantages: kitchenVantages,
  start: "counter",
  // The kitchen. Seen: the hall just outside its door, where the one who walked in on it stands.
  reach: { walk: walkIn(ROOMS.kitchen), seen: [hallAtKitchen()] },
  figures: [
    fig("grey", [-1.05, 0, -1.2], 270, { dress: ["hood", "curls", "flour"] }),
    fig("yellow", [3.15, 0, 0.0], [-1.05, 0, -1.2]),
  ],
  props: [
    ...houseFixtures({ clock: "3:10", week: 3, dress: ["kitchen", "hall"] }),
    // Ink-free charred scorch halo seared into the worktop under the bare griddle, with thin translucent smoke veils curling off the burnt rim.
    { id: "mark-scorch-counter-m4", position: [-1.72, 0.9035, -1.2], size: [0.58, 0, 0.72], solid: false, decal: { name: "scorch-counter", face: "+y" }, enlarge: { with: "griddle" } },
    b("scorch", [-1.99, 0.9005, -1.62], [-1.41, 0.9028, -0.78], "#120e0b", { shape: "char", shapeColors: ["#2b1a10", "#724e30"], solid: false, enlarge: { with: "griddle" } }),
    ...([[-1.48, 1.12, -0.94, 0.22, 0.42], [-1.54, 1.10, -1.46, 0.20, 0.38], [-1.66, 1.14, -0.88, 0.24, 0.44]] as const).map(([x, y, z, w, h], i) =>
      at(`scorch-smoke-${i}`, [x, y, z], [w, h, w], "#c8c2ba", {
        solid: false, shape: "cooking-smoke", shapeColors: ["#c8c2ba", "#dedad3", "#f0eee9"], turn: i * 58, enlarge: { with: "griddle" },
      })),
    b("griddle", [-1.95, 0.904, -1.45], [-1.5, 0.94, -0.95], INK, { shape: "griddle" }),
    b("cooking-pancake", [-1.85, 0.94, -1.36], [-1.63, 0.967, -1.14], "#e6b965", { shape: "pancakes", enlarge: { with: "griddle" } }),
    b("turner-blade", [-1.7, 0.97, -1.26], [-1.55, 0.985, -1.12], STEEL, { shape: "slab", enlarge: { with: "griddle" } }),
    b("turner-grip", [-1.58, 0.975, -1.2], [-1.27, 1.005, -1.16], WOOD, { shape: "stick", enlarge: { with: "griddle" }, heldBy: [{figure:"grey",side:"left"}] }),
    b("pancake-in-hand", [-1.42, 1.04, -1.46], [-1.26, 1.07, -1.3], "#e6b965", { shape: "pancakes", enlarge: { with: "grey" }, heldBy: [{figure:"grey",side:"right"}] }),
    b("pancakes", [-1.92, 0.9, -0.85], [-1.66, 1.45, -0.6], "#d9a95a", { shape: "pancakes" }),
    // The same jar, scraped out, a crusted spatula in it; its lid lying flat beside it on the counter.
    b("jar", [-1.86, 0.9, -1.8], [-1.66, 1.15, -1.6], JAR_GLASS, { shape: "jar" }),
    b("jar-crust", [-1.84, 0.91, -1.78], [-1.68, 0.95, -1.62], "#a88a5a", { shape: "disc" }),
    b("spatula", [-1.78, 0.95, -1.72], [-1.75, 1.38, -1.69], WOOD, { shape: "cylinder" }),
    b("spatula-blade", [-1.8, 0.95, -1.74], [-1.73, 1.06, -1.67], "#a88a5a", { shape: "round" }),
    b("jar-lid", [-1.84, 0.9, -2.2], [-1.62, 0.93, -1.98], STEEL, { mark: "mushroom", markAt: { face: "+y", at: [0.015, 0.01] }, shape: "disc" }),
    // Both hands over the mouth, one box (a figure with hands of its own puts them there: poses/early.ts).
    b("jules-hands", [2.96, 1.3, -0.09], [3.02, 1.42, 0.09], SKIN, { body: true }),
  ],
};

/** Mei's neat flowerbed: rows of seedlings with leaf-sticker plant markers, except where the hole is. */
const flowerbed = (): Prop[] => {
  const rows: Prop[] = [];
  for (let x = -1.3; x < 1.7; x += 0.3) {
    for (const z of [-4.4, -4.65, -4.9]) {
      if (x > 0.15 && x < 1.0) continue;
      rows.push(b(`seedling-${rows.length}`, [x - 0.05, 0.12, z - 0.05], [x + 0.05, 0.28, z + 0.05], PLANT, { shape: "sprig" }));
    }
  }
  const markers = [[-1.45, -4.4], [-1.45, -4.65], [-1.45, -4.9], [1.65, -4.4], [1.65, -4.65], [1.65, -4.9]].flatMap(([x, z], i) => [
    b(`marker-stick-${i}`, [x - 0.008, 0.12, z - 0.008], [x + 0.008, 0.3, z + 0.008], "#e8d3a0", { shape: "slab" }),
    // The marker's label, the leaf sticker on both its faces.
    b(`marker-${i}`, [x - 0.0325, 0.29, z - 0.002], [x + 0.0325, 0.375, z + 0.002], "#f4f1e8", { mark: "leaf", markAt: { size: 0.055 }, shape: "slab" }),
  ]);
  return [...rows, ...markers];
};

/** Tamsin's spade, lifted: a clod on the blade with uprooted seedlings and a plant marker. */
const spade = (): Prop[] => [
  b("spade-blade", [0.62, 0.36, -5.0], [0.86, 0.38, -4.78], STEEL, { shape: "spade-blade" }),
  ...strung(chain("spade-shaft", [0.88, 0.4, -4.9], [1.08, 0.95, -4.88], 6, 0.035, [WOOD]), { profile: "round", width: 0.03 }),
  b("spade-clod", [0.65, 0.38, -4.97], [0.83, 0.45, -4.8], SOIL, { shape: "heap" }),
  ...[[0.68, -4.93], [0.75, -4.84], [0.8, -4.92]].flatMap(([x, z], i) => [
    b(`uprooted-${i}`, [x - 0.04, 0.45, z - 0.04], [x + 0.04, 0.55, z + 0.04], PLANT, { shape: "sprig" }),
    b(`uprooted-root-${i}`, [x - 0.01, 0.43, z - 0.01], [x + 0.01, 0.47, z + 0.06], "#e9dcc0", { shape: "stick" }),
  ]),
  b("uprooted-marker-stick", [0.72, 0.45, -4.89], [0.735, 0.6, -4.875], "#e8d3a0", { shape: "slab" }),
  b("uprooted-marker", [0.6945, 0.59, -4.882], [0.7595, 0.675, -4.878], "#f4f1e8", { mark: "leaf", markAt: { size: 0.055 }, shape: "slab" }),
];

const m5: Moment = {
  id: "m5",
  item: "Flowerbed dug up",
  cause: "tamsin",
  rooms: HOUSE,
  vantages: vantages([
    ["lawn", [0.5, 1.6, -8.2], [0.5, 2.2, -3.5]],
    ["bed", [0.2, 0.7, -5.5], [0.45, 0.25, -4.6], 0.7],
    ["window", [-0.85, 1.6, -4.3], [-1.0, 1.05, 0.4]],
  ]),
  start: "lawn",
  // The lawn under the back of the house, round the flowerbed and out past the spot the whole scene is taken in from.
  // Seen: the sunroom's window bay (who is at the window above) and the kitchen through its window to the oven clock.
  reach: {
    walk: walkIn(ROOMS.garden, [ROOMS.kitchen.min[0] - 0.5, -8.8, ROOMS.kitchen.max[0] + 0.5, ROOMS.garden.max[1]]),
    seen: [
      seenIn(ROOMS.sunroom, [ROOMS.sunroom.min[0], ROOMS.sunroom.min[1], ROOMS.sunroom.max[0], ROOMS.sunroom.min[1] + 1]),
      box(opening(ROOMS.kitchen, "n").from, 0, ROOMS.garden.max[1], opening(ROOMS.kitchen, "n").to, S, ROOMS.kitchen.max[1]),
    ],
  },
  figures: [
    fig("violet", [1.2, 0.12, -4.72], 270),
    fig("mustard", [0.45, 0, -5.45], 180),
    fig("green", [0.4, S2(0), -2.72], 0),
    // Veto sits beside the lolly stick.
    fig("cat", [0.0, 0.12, -4.52], 90),
  ],
  props: [
    ...houseFixtures({ clock: "8:15", week: 3, dress: ["garden", "patio", "sunroom", "kitchen"] }),
    ...flowerbed(),
    // (The spade and the umbrella are in Tamsin's hands: they move with her.)
    ...spade().map((p) => ({ ...p, enlarge: { with: "violet" } })),
    b("hole", [0.26, 0.1, -4.94], [0.64, 0.128, -4.58], "#1e140c", { shape: "char", shapeColors: ["#3a2a1e", SOIL] }),
    b("spoil", [0.62, 0.12, -4.6], [0.94, 0.24, -4.34], SOIL, { shape: "heap" }),
    // A lolly stick stood in the soil like a headstone, a mushroom drawn on it.
    b("lolly-stick", [0.432, 0.1, -4.57], [0.468, 0.35, -4.56], "#e8d3a0", { mark: "mushroom", markAt: { at: [0, 0.07], size: 0.045 }, shape: "slab" }),
    // Violet holds the umbrella low over mustard's head, not her own.
    b("umbrella", [-0.04, 1.91, -5.96], [0.98, 2.13, -4.94], "#26313d", { shape: "umbrella", shapeColors: ["#617184"], cant: 14, enlarge: { with: "violet" } }),
    ...strung(chain("umbrella-shaft", [0.92, 1.45, -5.02], [0.47, 2.06, -5.45], 7, 0.022, ["#a7a9ac"]), { profile: "round", width: 0.015 }).map((p) => ({ ...p, enlarge: { with: "violet" } })),
    at("umbrella-crook", [0.94, 1.39, -5.015], [0.13, 0.19, 0.035], "#68482f", { shape: "umbrella-crook", enlarge: { with: "violet" }, solid: false }),
    // Upstairs: Mei at the sunroom window, palms on the glass.
    b("mei-hand-a", [0.12, S2(1.18), -2.98], [0.22, S2(1.3), -2.94], SKIN, { body: handOf("green", "left") }),
    b("mei-hand-b", [0.58, S2(1.18), -2.98], [0.68, S2(1.3), -2.94], SKIN, { body: handOf("green", "right") }),
  ],
};

// ---- Chapter 4: Tuesdays. ----

/** Height above the basement floor. */
const B = (y: number): number => BASEMENT + y;

// In 6, Bart and Jules stand at the far side of a plank on trestles, 1.3 m in from the window wall.
const BART6: Vec3 = [0.70, BASEMENT, -1.7];
// Jules is on an upturned crate to see over the plank, her head beside Bart's.
const JULES6: Vec3 = [1.17, BASEMENT + 0.18, -1.7];
const HEM = -0.9; // bottom of the clothes on the hook

/**
 * The basement as seen through its window in 6. Sightlines (see
 * basementWindow): from the patio only the clear upper pane can be seen
 * through, and only at a slope, so the shelf under the transom hides
 * everything low and near; the plank, tape, sawdust and sketchbook are
 * there. Through the missing corner, from down in the well, the view is
 * level and passes under the shelf and over the crate. The clothes on the
 * hook hang just in front of Bart's head, low enough to hide his ear (and
 * the pencil) from the patio but not his beard, and high enough that the
 * level view from the well passes under them.
 */
const basementWork = (): Prop[] => [
  // Trestles and the plank.
  ...[0.4, 1.55].flatMap((x, i) => [
    b(`trestle-${i}-a`, [x - 0.03, B(0), -2.3], [x + 0.03, B(0.9), -2.26], WOOD, { shape: "round" }),
    b(`trestle-${i}-b`, [x - 0.03, B(0), -1.94], [x + 0.03, B(0.9), -1.9], WOOD, { shape: "round" }),
    b(`trestle-${i}-top`, [x - 0.06, B(0.9), -2.3], [x + 0.06, B(0.95), -1.9], WOOD, { shape: "round" }),
  ]),
  b("plank", [0.25, B(0.95), -2.3], [1.75, B(1.0), -1.9], "#c8a878", { shape: "slab" }),
  // A tape measure, its tape run out along the plank.
  b("tape-case", [0.30, B(1.0), -2.2], [0.40, B(1.08), -2.12], "#e8c020", { shape: "round" }),
  b("tape", [0.52, B(1.0), -2.17], [1.25, B(1.005), -2.15], "#f2e070", { shape: "slab" }),
  // Sawdust on the plank and on the floor under it.
  b("sawdust-plank", [1.3, B(1.0), -2.25], [1.6, B(1.02), -1.95], SAWDUST, { shape: "heap" }),
  b("sawdust-floor", [0.7, B(0), -2.4], [1.6, B(0.015), -1.75], SAWDUST, { shape: "heap" }),
  // Jules holds the sketchbook open over the plank, the arch drawing towards the window.
  b("sketchbook-cover", [0.82, -1.63, -1.99], [1.2, -1.37, -1.97], "#26303a", { shape: "slab" }),
  at("sketchbook-page", [1.08, -1.5, -2.0], [0.2, 0.24, 0.012], PAPER, { mark: "arch", oneSide: true, turn: 180, shape: "slab" }),
  at("sketchbook-left", [0.88, -1.5, -2.0], [0.15, 0.24, 0.012], PAPER, { turn: 180, shape: "page" }),
  b("sketchbook-coils", [0.958, -1.62, -2.012], [0.976, -1.38, -1.994], STEEL, { shape: "coils", solid: false }),
  b("jules-crate", [1.0, B(0), -1.88], [1.36, B(0.18), -1.52], "#7e6248", { shape: "crate-upturned" }),
  ...arm("jules-hand-6a", near(JULES6, 270, [0, JULES6[1] + 1.12, 0.18]), [0.84, -1.5, -1.99], "#f3eab6", 4, handOf("yellow", "right")),
  ...arm("jules-hand-6b", near(JULES6, 270, [0, JULES6[1] + 1.12, -0.18]), [1.19, -1.5, -1.99], "#f3eab6", 4, handOf("yellow", "left")),
  // A pencil behind Bart's ear: he faces east, so it sticks out behind his head to the west.
  b("pencil", [0.66, -0.975, -1.735], [0.8, -0.955, -1.715], "#e8b020", { shape: "stick" }),
  b("pencil-tip", [0.64, -0.97, -1.732], [0.66, -0.96, -1.718], "#3a2a1e", { shape: "round" }),
  // A joist across the ceiling with one hook, and on it rust overalls and a yellow raincoat.
  b("joist", [-2, B(2.48), -1.99], [3, B(2.6), -1.93], WOOD, { enlarge: "built", shape: "round" }),
  b("hook", [0.76, -0.2, -1.97], [0.8, -0.12, -1.95], STEEL, { shape: "hook" }),
  b("overalls", [0.6, HEM, -1.99], [0.96, -0.24, -1.96], RUST, { shape: "overalls" }),
  b("overalls-bib", [0.68, -0.4, -2.0], [0.88, -0.24, -1.99], "#6e2e15", { shape: "slab" }),
  ...strung(chain("overalls-strap", [0.66, -0.24, -1.975], [0.78, -0.16, -1.975], 3, 0.03, ["#6e2e15"]), { profile: "flat", width: 0.03, thick: 0.006, upright: true }),
  b("raincoat", [0.7, HEM, -1.955], [1.0, -0.2, -1.92], YELLOW, { shape: "raincoat" }),
  b("raincoat-hood", [0.74, -0.24, -1.96], [0.92, -0.14, -1.92], YELLOW, { shape: "hood" }),
];

/** The screen door, shut across the back doorway (x 4.4 to 5.4), its mesh torn where Veto goes through. */
const screenDoor = (): Prop[] => {
  const MESH = "#8b9196";
  const z: [number, number] = [-3.09, -3.06];
  const dx = 0.5; // drawn for a doorway at x 3.9, and moved to the back door's place
  const f = (id: string, x0: number, y0: number, x1: number, y1: number, color = "#e8e4da"): Prop =>
    b(`screen-${id}`, [x0 + dx, y0, z[0]], [x1 + dx, y1, z[1]], color, { enlarge: "built" });
  return [
    f("frame-w", 3.9, 0.4, 3.96, 2.1), f("frame-e", 4.84, 0.4, 4.9, 2.1), f("frame-top", 3.9, 2.04, 4.9, 2.1),
    f("frame-mid", 3.9, 1.18, 4.9, 1.24), f("frame-low", 3.9, 0.4, 4.9, 0.48),
    f("mesh-upper", 3.96, 1.24, 4.84, 2.04, MESH),
    // The lower mesh, round a ragged hole, its torn flaps bent out round the edges where the cat went through.
    f("mesh-w", 3.96, 0.48, 4.2, 1.18, MESH), f("mesh-e", 4.62, 0.48, 4.84, 1.18, MESH),
    f("mesh-top", 4.2, 1.02, 4.62, 1.18, MESH), f("mesh-bottom", 4.2, 0.48, 4.62, 0.58, MESH),
    b("mesh-flap-a", [4.66, 0.6, -3.22], [4.84, 1.02, -3.08], MESH, { enlarge: "built", shape: "screen-flap", solid: false }),
    at("mesh-flap-b", [5.06, 0.91, -3.15], [0.16, 0.26, 0.14], MESH, { enlarge: "built", shape: "screen-flap", cant: 180, solid: false }),
    at("mesh-flap-c", [4.9, 0.615, -3.14], [0.13, 0.28, 0.12], MESH, { enlarge: "built", shape: "screen-flap", cant: 90, solid: false }),
  ];
};

// At the lip of the window well, on the paving, leaning over it.
const MARGO6: Vec3 = [2.02, 0, -4.48];
const MARGO6_FACING = toward(MARGO6, [1.0, 0, -2.5]);
// At the west end of the low step (towards teal), clear of the hole in the screen: the cat comes out past him, not at
// his feet, in plain view from the paving east of the steps.
const IGNACIO6: Vec3 = [4.5, 0.2, -3.55];
const IGNACIO6_FACING = toward(IGNACIO6, MARGO6);

const m6: Moment = {
  id: "m6",
  item: "Torn screen, back door",
  cause: PET,
  outside: "night",
  rooms: HOUSE,
  vantages: vantages([
    ["patio", [7.04, 1.6, -6], [3.44, .85, -3.36]],
    ["lip", [1.2, 1.6, -4.25], [0.9, -1.2, -3.0]],
    ["steps", [4.9, 1.6, -5.2], [3.5, 0.6, -3.5]],
    // Down in the well, crouched at the broken corner of the frosted pane.
    ["well", [1.4, WELL + 0.8, -3.3], [1.0, -1.25, -2.0], 0.8],
    ["lawn", [-0.5, 1.6, -8.5], [1.5, 0.2, -3.0]],
  ]),
  start: "patio",
  // Outside the back door: the patio and the paving out to a pace past its edge, the window well and the steps down
  // into it. The basement is seen, never entered: its upper pane from the paving, its broken corner from the well.
  reach: {
    walk: [
      floorArea([ROOMS.sideWest.max[0] - 0.5, -7.0, ROOMS.patio.max[0], ROOMS.patio.max[1]], 0),
      ...walkIn(ROOMS.well),
      flight(rect(ROOMS.trench), WELL, 0),
    ],
    seen: [seenIn(ROOMS.basement, [-0.2, ROOMS.basement.min[1], 2.0, -1.3])],
  },
  figures: [
    fig("teal", MARGO6, MARGO6_FACING),
    fig("navy", IGNACIO6, IGNACIO6_FACING, { height: 0.82 }),
    fig("cat", [4.92, 0.72, -3.22], 0),
    // Through the window: in shirtsleeves, their overalls and raincoat on the hook.
    fig("rust", BART6, 90, { dress: ["beard", "tee"] }),
    fig("yellow", JULES6, 270, { dress: ["curls", "tee"] }),
  ],
  props: [
    ...houseFixtures({ week: 4, dress: ["garden", "patio", "basement", "hall"] }),
    ...basementWork(),
    ...screenDoor(),
    // Teal's phone held out and down over the window well; the binder dropped at her feet.
    at("margo6-phone", near(MARGO6, MARGO6_FACING, [0.56, 0.86, 0.14]), [0.08, 0.15, 0.012], INK, { turn: MARGO6_FACING, shape: "phone", enlarge: { with: "teal" } }),
    ...arm("margo6-arm", near(MARGO6, MARGO6_FACING, [0.06, 1.24, 0.18]), near(MARGO6, MARGO6_FACING, [0.54, 0.9, 0.14]), "#1B6B72", 5, handOf("teal", "right")),
    at("binder-dropped", near(MARGO6, MARGO6_FACING, [0.24, 0.025, -0.34]), [0.25, 0.05, 0.32], CREAM, { mark: "star", oneSide: true, turn: MARGO6_FACING + 20, shape: "ring-binder", enlarge: { with: "teal" } }),
    // Navy, half-risen on the steps, one hand out towards teal.
    ...arm("ignacio6-arm", near(IGNACIO6, IGNACIO6_FACING, [0.03, IGNACIO6[1] + 1.12, -0.17]), near(IGNACIO6, IGNACIO6_FACING, [0.6, IGNACIO6[1] + 1.2, -0.2]), NAVY, 6, handOf("navy", "left")),
  ],
};

// 7: the living room, east of the hall, the same night. The kitchen calendar is straight through two doorways, and
// read by walking across the hall into the kitchen.

const MARGO7: Vec3 = [6.75, 0.45, 1.95];
const MEI7: Vec3 = [7.3, 0, 1.55];
const DEV7: Vec3 = [8.35, 0.45, 1.95];
/** Green starting up from the sofa, turned a little west, to the phone. */
const MEI7_FACING = 330;
/** The phone teal thrusts at green: at green's eye level in front of her face, its screen (+x) turned south-east. */
const PHONE7: Vec3 = [7.22, 1.12, 1.27];
const PHONE7_TURN = 40;
/** The rim of the tipped glass in green's hand, low out at her right side, where the wine leaves it: over the stain. */
const WINE7_RIM: Vec3 = near(MEI7, MEI7_FACING, [0.11, 0.78, 0.54]);
const RUST7: Vec3 = [5.45, 0, -0.95];
const YELLOW7: Vec3 = [5.62, 0, -0.38];

const sofa = (): Prop[] => [
  b("sofa-seat", [6.3, 0, 1.6], [8.9, 0.45, 2.45], "#7E8D88", { shape: "cushions" }),
  b("sofa-back", [6.3, 0.45, 2.25], [8.9, 0.95, 2.45], "#6E7D78", { shape: "cushions" }),
  b("sofa-arm-w", [6.15, 0, 1.6], [6.3, 0.65, 2.45], "#6E7D78", { shape: "soft" }),
  b("sofa-arm-e", [8.9, 0, 1.6], [9.05, 0.65, 2.45], "#6E7D78", { shape: "soft" }),
];

const m7: Moment = {
  id: "m7",
  item: "Wine stain, living room carpet",
  cause: "mei",
  outside: "night",
  rooms: HOUSE,
  vantages: vantages([
    ["sofa", [8.56, 1.6, -.56], [7.5333333333, 1.1, 1.775]],
    ["hall", [4.2, 1.6, -0.1], [7.5, 1.0, 1.5]],
    ["phone", [8.24, 1.6, 1.6], [7.0333333333, 1.15, 1.475]],
    ["through", [8.6, 1.6, -0.1], [CALENDAR.x, CALENDAR.y, CALENDAR.z]],
    // In the hall, at the kitchen doorway.
    ["kitchen door", [3.6, 1.6, -0.05], [CALENDAR.x, CALENDAR.y, CALENDAR.z]],
    // Up close in the kitchen, at the counter under it.
    ["calendar", [-0.9, 1.6, CALENDAR.z], [CALENDAR.x, CALENDAR.y, CALENDAR.z]],
  ]),
  start: "sofa",
  // The living room, the hall across from its doors, and through the kitchen door the kitchen, up to the calendar.
  // Seen: the kitchen in line with that door and the calendar's wall at the far end of it, the long way from the
  // living room (from there it is seen, not read).
  reach: {
    walk: [
      ...walkIn(ROOMS.living),
      ...walkIn(ROOMS.hall),
      ...walkIn(ROOMS.stairwell,[3,3.4,4.4,10]),
      ...walkIn(ROOMS.kitchen),
    ],
    seen: [kitchenFromHall(), calendarWall()],
  },
  figures: [
    // Teal on the end of the sofa nearest the door, her back to it, leaning in to green and mustard.
    fig("teal", MARGO7, 90, { sitting: true }),
    // Green half up off the cushion in shock, mouth open.
    fig("green", MEI7, MEI7_FACING, { height: 0.85, dress: ["bob", "zigzag", "agape"] }),
    fig("mustard", DEV7, 0, { sitting: true }),
    // Behind, in the open doorway (rust on the threshold, yellow a step in): laughing at each other over an open pizza
    // box, turned to each other and half to the room, clear of the line to the kitchen and of the door leaves.
    fig("rust", RUST7, 115, { dress: ["beard", "bib", "laugh", "knees"] }),
    fig("yellow", YELLOW7, 55, { dress: ["helmet", "toggles", "curls", "laugh"] }),
  ],
  props: [
    ...post("pantry-post",3.2,0,6.65,{pile:[.28,.018,.2],pieces:[{id:"pantry-post-address",kind:"letter",text:"J. ABERNATHY\n~~~~~~",size:[.229,.004,.162],turn:90}]}),
    ...houseFixtures({ week: 4, dress: ["living", "hall", "kitchen", "counter"] }),
    ...WEEK4,
    ...sofa(),
    b("rug", [6.0, 0, -1.2], [9.0, 0.01, 1.55], "#79708B", { shape: "rug", shapeColors: ["#565068", "#e6dcc6"] }),
    // Teal's phone thrust out at arm's length in her left hand, at green's eye level just in front of her face, the
    // screen turned to green and mustard (south-east), its back to the doorway.
    at("phone", PHONE7, [0.012, 0.11, 0.15], INK, { turn: PHONE7_TURN, shape: "phone-back", heldBy: [{ figure: "teal", side: "left" }] }),
    at("phone-screen", turned(PHONE7, PHONE7_TURN, [0.008, PHONE7[1], 0]), [0.004, 0.105, 0.145], INK, { mark: "patio", turn: PHONE7_TURN }),
    ...limb(chain("margo7-arm", [6.9, 1.05, 1.8], turned(PHONE7, PHONE7_TURN, [-0.05, PHONE7[1] - 0.04, 0]), 4, 0.07, ["#1B6B72"]), handOf("teal", "left")),
    // Teal's right hand gripping green's left wrist, green's hand hanging just past it.
    ...arm("margo7-hold", [6.85, 1.0, 2.0], near(MEI7, MEI7_FACING, [0.08, 0.8, -0.2]), "#1B6B72", 4, handOf("teal", "right")),
    at("mei-wrist", near(MEI7, MEI7_FACING, [0.11, 0.74, -0.25]), [0.08, 0.08, 0.08], SKIN, { body: handOf("green", "left"), heldBy: [{ figure: "teal", side: "right" }] }),
    // Green's right hand flung up and out as she starts up, the glass in it tipped right over, the wine leaving it in an
    // arc and landing on the carpet straight below: the first splash, where the stain is.
    // (Low and out to her side, well off level, not at her face: up by her face it read as a phone call.)
    at("mei-hand-r", near(MEI7, MEI7_FACING, [0.1, 0.8, 0.42]), [0.08, 0.08, 0.08], SKIN, { body: handOf("green", "right") }),
    // The glass tipped past upside down, its mouth out to her right; it goes where she goes.
    at("wine-glass", near(MEI7, MEI7_FACING, [0.11, 0.8, 0.47]), [0.08, 0.14, 0.08], GLASS, {
      turn: MEI7_FACING, cant: -95, shape: "wine-glass", enlarge: { with: "green" }, heldBy: [{ figure: "green", side: "right" }],
    }),
    // The wine: a short pour off the rim breaking into drops, falling straight down onto the stain; the first splash.
    at("wine-pour", [WINE7_RIM[0], (WINE7_RIM[1] + 0.06) / 2, WINE7_RIM[2]], [0.1, WINE7_RIM[1] - 0.06, 0.1], "#8e1a36", { shape: "drip-fall", solid: false, shapeColors: ["#b04060"], enlarge: { with: "green" } }),
    ...([[0.015, 0.34, -0.012, 0.044], [-0.018, 0.19, 0.014, 0.038]] as const).map(([dx, y, dz, r], i) =>
      at(`wine-drop-${i}`, [WINE7_RIM[0] + dx, y, WINE7_RIM[2] + dz], [r, r * 1.4, r], "#8e1a36", { shape: "bead", solid: false, enlarge: { with: "green" } })),
    at("wine-splash", [WINE7_RIM[0] + 0.03, 0.016, WINE7_RIM[2]], [0.26, 0.006, 0.22], "#6a1028", { shape: "puddle", shapeColors: ["#8e2a44"], enlarge: { with: "green" } }),
    b("wine-stain", [7.55, 0.01, 1.0], [8.1, 0.013, 1.4], "#5a1424", { shape: "char", shapeColors: ["#6a1a2c", "#7e3a46"] }),
    // Mustard hunched over, elbows on his knees, his head in both hands.
    at("dev-hand-a", near(DEV7, 0, [0.47, 0.85, -0.105]), [0.06, 0.12, 0.08], SKIN, { body: handOf("mustard", "left"), heldBy: [{ figure: "mustard", part: "head" }] }),
    at("dev-hand-b", near(DEV7, 0, [0.47, 0.85, 0.105]), [0.06, 0.12, 0.08], SKIN, { body: handOf("mustard", "right"), heldBy: [{ figure: "mustard", part: "head" }] }),
    at("dev-elbow-a", near(DEV7, 0, [0.46, 0.53, -0.14]), [0.06, 0.06, 0.06], "#CC9416", { body: handOf("mustard", "left", "elbow") }),
    at("dev-elbow-b", near(DEV7, 0, [0.46, 0.53, 0.14]), [0.06, 0.06, 0.06], "#CC9416", { body: handOf("mustard", "right", "elbow") }),
    // The pizza box rust and yellow share: open, rust's right hand under it, tipped to the room, the lid up on their side.
    at("pizza-box", [5.91, 1.195, -0.72], [0.42, 0.45, 0.34], "#d7b98a", { shape: "pizza-box", enlarge: { with: "rust" }, heldBy: [{ figure: "rust", side: "right" }] }),
    // A slice each: rust's in his left hand over the box, a string of cheese still running from its point down into the
    // box; yellow's in her right hand on its way to her mouth.
    at("pizza-slice-rust", [5.838, 1.3, -1.045], [0.15, 0.13, 0.12], "#c9873a", { turn: 153, shape: "pizza-slice", enlarge: { with: "rust" } }),
    ...strung([[5.84, 1.27, -1.03], [5.855, 1.17, -0.96], [5.87, 1.08, -0.88], [5.88, 1.035, -0.83]].map((p, i): Prop =>
      ({ id: `cheese-string-${i}`, position: p as Vec3, size: [0.008, 0.008, 0.008], color: "#f2cf6a", enlarge: { with: "rust" } })), { profile: "round", width: 0.005 }),
    at("pizza-slice-yellow", [5.872, 1.249, -0.451], [0.15, 0.13, 0.12], "#c9873a", { turn: 177, shape: "pizza-slice", enlarge: { with: "yellow" } }),
    // Their hands: rust's right under the box, his left at the crust of his slice; yellow's right at the crust of hers.
    at("rust7-hand-r", [5.9, 0.925, -0.8], [0.08, 0.08, 0.08], SKIN, { body: handOf("rust", "right") }),
    at("rust7-hand-l", [5.894, 1.25, -1.074], [0.08, 0.08, 0.08], SKIN, { body: handOf("rust", "left") }),
    at("yellow7-hand-r", [5.935, 1.2, -0.454], [0.08, 0.08, 0.08], SKIN, { body: handOf("yellow", "right") }),
  ],
};

// 8: the upstairs hall, a week later. Doors: Mei's sunroom (west, north end), the big bedroom (west),
// Dev (west, by the stairs), the Adeyemis (east). The stairs come up from the south.

const BART8: Vec3 = [4.94, S, 3.55];
// At the head of the stairs, behind rust, crouched over the box as it reaches her.
const JULES8: Vec3 = [4.42, S, 4.62];
// A step out of his doorway, the kick just landed.
const DEV8: Vec3 = [3.34, S, 4.45];
// In her doorway, stooped over the pile of his things at her feet.
// At the north end of the hall, past her door, turned to the corner north of it where the pile is (off to its east
// side, so that the pile is seen past her from down the hall).
const MEI8: Vec3 = [3.82, S, -2.52];
/** The pile of things rust made her, in the corner of the hall north of her door (M. ZHAO's post is south of it). */
const PILE8: Vec3 = [3.25, S, -2.78];
const MARGO8: Vec3 = [3.68, S, 0.68];
const REMI8: Vec3 = [5.1, S, 0.85];
const IGNACIO8: Vec3 = [5.0, tread(7.85), 7.85];

/**
 * Ignacio's key in 8: his right hand at his side, chest high, a little ahead of him (towards nobody); the key pinched
 * cleanly by the top of its bow under his thumb and forefinger so its notched blade angles clearly out below his hand;
 * through the bow a short loop of string and a small paper tag hanging plumb clear of the blade and banister,
 * BASEMENT on both faces (east and west, the way the front hall and the gallery see it), legible held up close.
 */
const keyTag8 = (): Prop[] => {
  const hand = near(IGNACIO8, 270, [0.22, IGNACIO8[1] + 1.18, 0.25]);
  const KEY = { len: 0.072, wide: 0.028 };
  const TAG = { wide: 0.045, tall: 0.028 };
  const LOOP = 0.022;
  // Pinch at the top edge of the bow directly between thumb and forefinger tips, with the notched blade hanging
  // straight down in open air (clear of fingers and forearm) and the small tag hanging plumb right beside/below it.
  const pinch = near(hand, 270, [0.032, hand[1] + 0.022, 0.015]);
  const keyAt: Vec3 = [pinch[0], pinch[1] - KEY.len * 0.42, pinch[2] - 0.022];
  const bowHole: Vec3 = [pinch[0], pinch[1] - 0.016, pinch[2] + 0.006];
  const tagTop = bowHole[1] - LOOP;
  return [
    at("key", keyAt, [0.006, KEY.len, KEY.wide], STEEL, { shape: "key" }),
    at("key-tag-string", [bowHole[0], bowHole[1] - LOOP / 2, bowHole[2]], [0.0015, LOOP + 0.004, 0.0015], "#d9d2c0"),
    at("key-tag", [bowHole[0], tagTop - TAG.tall / 2, bowHole[2]], [0.003, TAG.tall, TAG.wide], PAPER, { text: "BASEMENT" }),
    ...arm("ignacio8-arm", near(IGNACIO8, 270, [0.02, IGNACIO8[1] + 1.24, 0.19]), hand, NAVY, 3, handOf("navy", "right")),
  ];
};

/** A point in the frame of something centred on `c`, turned `turn` and canted `cant` (as Prop.turn, Prop.cant). */
const canted = (c: Vec3, turn: number, cant: number, [u, v, w]: Vec3): Vec3 => {
  const a = cant * DEG;
  return turned(c, turn, [u * Math.cos(a) - v * Math.sin(a), c[1] + u * Math.sin(a) + v * Math.cos(a), w]);
};

/**
 * The box, kicked out of mustard's doorway along the landing to yellow at the stair head: on the floor, `fwd` (its x)
 * towards her, tipping on its front edge (its back end lifting) as it skids.
 */
const BOX_FROM_DEV = 0.69;
const BOX_H = toward(DEV8, JULES8);
const BOX_TURN = BOX_H - 90;
const BOX_CANT = -8;
const BOX_SIZE: Vec3 = [0.38, 0.46, 0.46];
const BOX: Vec3 = (() => {
  const [x, , z] = near(DEV8, BOX_H, [BOX_FROM_DEV, 0, 0]);
  const a = -BOX_CANT * DEG;
  return [x, S2(BOX_SIZE[0] / 2 * Math.sin(a) + BOX_SIZE[1] / 2 * Math.cos(a)), z];
})();
const JULES8_H = toward(JULES8, BOX);
/** A point in the box's frame: `fwd` towards yellow, `up` from its centre, `right` (as `near`), tipped with it. */
const inBox = (fwd: number, up: number, right: number): Vec3 => canted(BOX, BOX_TURN, BOX_CANT, [fwd, up, right]);

/**
 * The shelf green has just let go of, falling onto the pile in the corner: in the air in front of her, a hand's breadth
 * below her open hands, across her front and tipped (the end at her right higher), its front (with the stamp on the
 * back board) towards her and down the hall.
 */
const MEI8_H = toward(MEI8, PILE8);
const SHELF_C: Vec3 = near(MEI8, MEI8_H, [0.4, S2(0.6), 0]);
const SHELF_TURN = MEI8_H;
const SHELF_CANT = 22;
/** Her hands, open, a hand's breadth above the shelf's two top corners: [right, left]. */
const MEI8_HANDS = ([0.24, -0.24] as const).map((u) => {
  const [x, y, z] = canted(SHELF_C, SHELF_TURN, SHELF_CANT, [u, 0.17, 0.04]);
  return [x, y + 0.1, z] as Vec3;
});

/**
 * The dropped tin of wood stain, at rust's feet: on its side, its mouth to the north-east (its side, and the sticker, to the landing),
 * the stain run out of it across the boards, the brush still in it, the lid rolled off the other way.
 */
const TIN8: Vec3 = [4.68, S2(0.08), 3.16];
const TIN8_TURN = 301;
const tinAlong = (d: number, y: number): Vec3 => [TIN8[0] + d * Math.cos(TIN8_TURN * DEG), y, TIN8[2] + d * Math.sin(TIN8_TURN * DEG)];
const stainTin = (): Prop[] => {
  const withRust = { enlarge: { with: "rust" } } as const;
  // The tin is 0.22 long with its handle, its mouth 0.04 out from the box's middle.
  return [
    at("stain-tin", TIN8, [0.22, 0.16, 0.16], "#a8acb0", {
      ...withRust, turn: TIN8_TURN, shape: "paint-tin", shapeColors: ["#e4d6b0", "#4a2a14"],
    }),
    // His acorn, branded on the label band (as on everything he makes), on top as it lies.
    { ...sticker("stain-tin-acorn", tinAlong(-0.035, S2(0.154)), "acorn", "y", 0.05), markAt: { alone: true, brand: true }, ...withRust },
    at("stain-spill", tinAlong(0.38, S2(0.001)), [0.7, 0.002, 0.38], "#4a2a14", { ...withRust, turn: TIN8_TURN, shape: "spill", shapeColors: ["#9a6a40"] }),
    at("brush-handle", tinAlong(0.11, S2(0.017)), [0.26, 0.026, 0.06], WOOD, { ...withRust, turn: TIN8_TURN + 180, shape: "paintbrush" }),
    at("stain-lid", [5.36, S2(0.08), 3.14], [0.012, 0.16, 0.16], "#a8acb0", { ...withRust, turn: 240, shape: "tin-lid" }),
  ];
};

/** The mattress, dragged behind teal: flat on the boards, its front end curving up into her hands. */
const mattress = (): Prop[] => {
  const x: [number, number] = [3.12, 4.02];
  return [
    // One soft piece, ticking stripes along it, the front end bent up into teal's hands.
    // (It and teal move as the mattress's middle does, to stay over the drag marks, which grow with the floor.)
    b("mattress", [x[0], S2(0), 0.86], [x[1], S2(0.68), 2.25], "#ece6d8", {
      solid: true, enlarge: "anchor", shape: "mattress-dragged", shapeColors: ["#9eb2c8"],
      heldBy: [{ figure: "teal", side: "left" }, { figure: "teal", side: "right" }],
    }),
    // Drag marks from inside the bedroom, through the door, to the mattress.
    ...[1.85, 2.2].flatMap((z, i) => [
      b(`drag-${i}-a`, [2.2, S2(0), z - 0.03], [3.0, S2(0.004), z + 0.03], "#6a5238", { enlarge: "built" }),
      b(`drag-${i}-b`, [3.0, S2(0), z - 0.03], [3.5, S2(0.004), z - 0.2], "#6a5238", { enlarge: "built" }),
    ]),
    ...arm("margo8-arm-a", near(MARGO8, 340, [0.0, S2(1.24), -0.2]), [3.36, S2(0.69), 0.91], "#1B6B72", 6, handOf("teal", "left")),
    ...arm("margo8-arm-b", near(MARGO8, 340, [0.0, S2(1.24), 0.2]), [3.91, S2(0.72), 0.89], "#1B6B72", 6, handOf("teal", "right")),
    // Her phone, in her cardigan pocket.
    b("margo8-phone", [4.06, S2(0.82), 0.56], [4.1, S2(0.98), 0.64], INK, { shape: "phone", solid: false, enlarge: { with: "teal" } }),
  ];
};

const m8: Moment = {
  id: "m8",
  item: "Drag marks, upstairs hall floor",
  cause: "margo",
  rooms: HOUSE,
  vantages: vantages([
    ["landing", [4.1, S2(1.6), 3.9], [3.8, S2(0.9), -1.5]],
    ["north", [5.0, S2(1.6), -2.4], [4.6, S2(0.9), 4.8]],
    ["bedroom", [2.2, S2(1.6), 2.0], [4.6, S2(1.0), 2.0]],
    // Down in the front hall, beside the stairs.
    ["stairs", [3.45, 1.6, 8.0], [5.0, tread(7.85) + 1.3, 7.85]],
    ["sunroom", [2.2, S2(1.6), -2.0], [4.5, S2(0.9), 3.0]],
    // At the north end of the hall, on the pile in the corner and the shelf in her hands.
    ["pile", [3.0, S2(1.6), -1.3], [3.5, S2(0.8), -2.75]],
  ]),
  start: "landing",
  // The upstairs hall and everything that looks onto it: the gallery, the main stair and the front hall at its foot,
  // and the back stair's up flight. Seen: the big bedroom, where the drag marks start.
  reach: {
    walk: [
      floorArea(rect(ROOMS.upHall), S),
      ...frontHall(),
      flight(UP_FLIGHT, 0, S),
    ],
    seen: [seenIn(ROOMS.bigBedroom)],
  },
  figures: [
    fig("teal", MARGO8, 340),
    fig("green", MEI8, MEI8_H),
    fig("rust", BART8, 0, { dress: ["beard", "bib", "agape"] }),
    fig("mustard", DEV8, BOX_H),
    fig("yellow", JULES8, JULES8_H, { dress: ["helmet", "curls", "tee"] }),
    fig("pink", REMI8, 270, { scarf: 3 }),
    fig("violet", [5.0, tread(7.25), 7.25], 180),
    fig("navy", IGNACIO8, 270),
    fig("red", [5.0, tread(8.45), 8.45], 0),
  ],
  props: [
    ...houseFixtures({ week: 5, dress: ["hall", "bigBedroom", "devRoom", "adeyemiRoom", "tamsinRoom", "sunroom", "upBath", "upBedroom"] }),
    ...mattress(),
    // In the corner north of her door, a pile of the things rust made her, each with his maker's stamp burnt into it
    // (LINDQVIST WOODWORKS round an acorn): a three-legged stool on its side (its seat to the hall), a chopping board stood
    // against it, a bird box tipped over in front. The last of them, a wall shelf, she has just let fall onto the pile.
    at("pile-stool", [PILE8[0], S2(0.15), PILE8[2]], [0.3, 0.3, 0.3], "#b5874f", {
      turn: 255, cant: 90, shape: "milking-stool", mark: "acorn", markAt: { face: "+y", size: 0.12, brand: true },
    }),
    at("pile-board", [PILE8[0] + 0.21, S2(0.165), PILE8[2] + 0.05], [0.22, 0.34, 0.024], "#c9a36c", {
      turn: -12, cant: -18, mark: "acorn", markAt: { face: "+z", at: [0, 0.04], size: 0.12, brand: true },
    }),
    at("pile-birdbox", [PILE8[0] - 0.04, S2(0.125), PILE8[2] + 0.25], [0.15, 0.24, 0.16], "#c49a62", {
      turn: 20, cant: 16, shape: "bird-box", shapeColors: ["#8a6438"], mark: "acorn", markAt: { face: "+z", at: [0, -0.055], size: 0.07, lift: -0.026, brand: true },
    }),
    // The shelf: a back board with a shaped crest, the shelf board, scrolled brackets, the stamp on the back board, its
    // face down the hall. Falling: nobody holds it.
    at("shelf", SHELF_C, [0.48, 0.34, 0.18], "#b08850", {
      turn: SHELF_TURN, cant: SHELF_CANT, shape: "wall-shelf", enlarge: { with: "green" },
      mark: "acorn", markAt: { face: "+z", at: [0, 0.07], size: 0.11, lift: -0.158, brand: true },
    }),
    // Her arms out over it, the hands open where she let go.
    ...arm("mei8-arm-a", near(MEI8, MEI8_H, [0.05, S2(1.2), -0.19]), MEI8_HANDS[1], "#3E9A4A", 4, handOf("green", "left")),
    ...arm("mei8-arm-b", near(MEI8, MEI8_H, [0.05, S2(1.2), 0.19]), MEI8_HANDS[0], "#3E9A4A", 4, handOf("green", "right")),
    // Post at her feet, against the skirting beside the sunroom door: a parcel for M. ZHAO on top, junk under it.
    ...post("post-sunroom", 3.22, S, -1.28, { pile: [0.36, 0.02, 0.36], turn: 8, pieces: [
      { id: "post-sunroom-junk", kind: "flyer", text: "CURRENT RESIDENT\n~~~~~~~~\n~~~~~~\n~~~~", at: [0.03, 0.08], turn: 280 },
      { id: "post-zhao-0", kind: "parcel", text: "M. ZHAO\n~~~~~", size: [0.26, 0.09, 0.19], label: [0.165, 0.095], at: [0.01, -0.07], turn: 285 },
    ] }),
    // Mustard has kicked a cardboard box of yellow's things out of his doorway; it skids along the landing to her at the
    // stair head, tipping, a trainer tumbling out of it. Her yellow raincoat folded in the bottom, a sleeve over the
    // side; a toothbrush in its mug, two books; a grey sock under the front flap, her hand pushing it back down.
    at("box", BOX, BOX_SIZE, "#b89466", {
      turn: BOX_TURN, cant: BOX_CANT, shape: "carton", shapeColors: [YELLOW, "#9a6a34"], heldBy: [{ figure: "yellow", side: "left" }],
    }),
    at("box-mug", inBox(-0.1, 0.17, 0.13), [0.08, 0.17, 0.08], "#c9d6cf", { turn: BOX_TURN, cant: BOX_CANT, shape: "tooth-mug", shapeColors: ["#d8534a"] }),
    at("box-books", inBox(-0.08, 0.105, -0.1), [0.2, 0.06, 0.15], "#3d6b8f", { turn: BOX_TURN + 20, cant: BOX_CANT, shape: "book-pile", shapeColors: ["#b0553a", "#d8bb78", "#7b969d", "#efe6d0"] }),
    at("box-sock", inBox(0.04, 0.089, 0.05), [0.2, 0.028, 0.08], PIP_GREY, { turn: BOX_TURN + 180, cant: -BOX_CANT, shape: "sock" }),
    at("box-trainer", [...turned(BOX, BOX_TURN, [0.36, 0, -0.3])].map((v, i) => (i === 1 ? S2(0.075) : v)) as Vec3, [0.26, 0.09, 0.1], "#c8463a", { turn: 10, cant: 20, shape: "trainer", shapeColors: ["#f4f1ea", "#30343c"] }),
    // His kicking foot, just landed on the back of the box.
    at("dev8-shoe", inBox(-0.31, -0.09, 0), [0.24, 0.09, 0.1], "#2a2420", { turn: BOX_H - 90, body: handOf("mustard", "right", "foot") }),
    ...arm("jules8-arm", near(JULES8, JULES8_H, [0.2, S2(0.78), -0.18]), inBox(0.11, 0.17, 0.07), "#f3eab6", 6, handOf("yellow", "left")),
    // Bart: recoiling, palms up in front of him, a ring box's corner in his bib pocket; the dropped tin of wood stain.
    b("bart-palm-a", [4.63, S2(1.16), 3.18], [4.73, S2(1.19), 3.30], SKIN, { body: handOf("rust", "left") }),
    b("bart-palm-b", [5.15, S2(1.16), 3.18], [5.25, S2(1.19), 3.30], SKIN, { body: handOf("rust", "right") }),
    b("ring-box", [4.97, S2(1.22), 3.48], [5.03, S2(1.27), 3.52], "#8a1c2a", { shape: "round" }),
    ...stainTin(),
    // The big bedroom: post at its door, one pile.
    ...post("post-bigbed", 3.22, S, 2.86, { pile: [0.34, 0.025, 0.56], turn: -4, pieces: [
      { id: "post-bigbed-junk", kind: "flyer", text: "TO THE RESIDENT", at: [0.05, 0.04], turn: 75 },
      { id: "post-bigbed-0", kind: "letter", text: "M. OKAFOR\n~~~~~~", size: [0.229, 0.004, 0.162], at: [-0.02, -0.16], turn: 263 },
      { id: "post-bigbed-1", kind: "padded", text: "B. LINDQVIST\n~~~~~~", size: [0.3, 0.022, 0.22], label: [0.24, 0.095], at: [0.0, 0.135], turn: 273 },
    ] }),
    b("bedframe", [-1.5, S, 1.3], [0.2, S2(0.35), 3.2], "#737B67", { shape: "round" }),
    // The Adeyemis' door: their wedding photograph, and one pile of post with two parcels.
    b("adeyemi-photo", [5.43, S2(1.25), 2.35], [5.46, S2(1.85), 2.95], WOOD, { wedding: ["stripes", "pink"], oneSide: false, shape: "slab" }),
    // Under the parcels, an old letter for R. OYELARAN, struck through and ADEYEMI typed on a label beside it: colour,
    // not a clue (docs/design.md, 8).
    ...post("post-eastdoor", 5.2, S, 1.62, { pile: [0.5, 0.014, 0.44], turn: -8, pieces: [
      { id: "post-eastdoor-old", kind: "old", text: "R. OYELARAN", redirect: "ADEYEMI", size: [0.229, 0.004, 0.162], at: [-0.04, 0.0], turn: 93 },
      { id: "parcel-kemi", kind: "parcel", from: "KILN & CLAY SUPPLY CO.", text: "K. ADEYEMI\n~~~~~~", logo: "wheel", size: [0.36, 0.12, 0.25], label: [0.19, 0.095], at: [0.12, -0.19], turn: 93 },
      { id: "parcel-remi", kind: "parcel", from: "THE WOOL BARN", text: "R. ADEYEMI\n~~~~~~", logo: "wool", size: [0.34, 0.1, 0.24], label: [0.19, 0.095], at: [0.12, 0.18], turn: 86 },
    ] }),
    // Ignacio, on the stairs between Tamsin and Saoirse, a key in his right hand at his side, chest high: pinched by
    // the blade, bow down, a small paper tag on a loop of string hanging plumb under it (BASEMENT, read close to).
    ...keyTag8(),
  ],
};

// 9: the basement, a week later. The door is on the east wall, off the cellarway at the foot of the back stair; the kit faces it.

const IGNACIO9: Vec3 = [0.35, B(0.5), 0.5];
// Just inside the door, north of the boot prints, so that from the doorway the bag she has dropped shows past her (and
// the way in past her and round the hanging door stays clear).
const TAMSIN9: Vec3 = [3.1, BASEMENT, 0.5];
/** Crouched at the kick drum's front head, by its south rim, turned in to the sticker (the way round the hanging door kept clear). */
const RED9: Vec3 = [1.80, BASEMENT, 0.94];
/** The bin bag Tamsin has dropped inside the door, north of her and of the boot prints: its box, and the middle of it. */
const BAG9 = { min: [2.02, B(0), 0.2] as Vec3, max: [2.58, B(0.66), 0.58] as Vec3, c: [2.3, B(0.33), 0.39] as Vec3 };

/** The drum kit, facing the door; stickers on the kick drum's front head. */
const kit = (): Prop[] => [
  b("throne", [0.2, B(0), 0.35], [0.5, B(0.5), 0.65], INK, { shape: "throne" }),
  b("kick", [0.95, B(0), 0.2], [1.35, B(0.56), 0.8], "#7a1f2a", { shape: "drum-x" }),
  b("kick-head", [1.35, B(0.03), 0.23], [1.37, B(0.53), 0.77], "#efe9dc", { shape: "disc" }),
  sticker("kick-lightning", [1.371, B(0.36), 0.62], "lightning", "x"),
  // Where the flame sat: an ink-free pale clean patch exposed on the drum head behind the lifted upper half of the sticker.
  b("kick-patch", [1.371, B(0.25), 0.365], [1.375, B(0.40), 0.515], "#fbf7ee", { shape: "sticker-ghost", solid: false }),
  // Half-lifted sticker: lower third stuck flat on the head, upper two-thirds curling smoothly forward (+x) behind the flame decal.
  at("kick-sticker-backing", [1.384, B(0.308), 0.435], [0.028, 0.145, 0.145], "#fffdf4", { shape: "peeled-sticker", solid: false }),
  { ...sticker("kick-flame", [1.412, B(0.322), 0.435], "flame", "x", 0.155, 10), heldBy: [{ figure: "red", side: "right" }] },
  b("snare", [0.65, B(0.55), -0.05], [0.95, B(0.68), 0.25], "#c9ccd1", { shape: "drum-y" }),
  b("snare-stand", [0.78, B(0), 0.08], [0.82, B(0.55), 0.12], STEEL, { shape: "stand" }),
  b("floor-tom", [0.6, B(0), 0.85], [0.95, B(0.5), 1.2], "#7a1f2a", { shape: "drum-y" }),
  b("hihat-stand", [0.66, B(0), -0.42], [0.7, B(0.95), -0.38], STEEL, { shape: "stand" }),
  b("hihat", [0.5, B(0.95), -0.56], [0.86, B(0.98), -0.24], "#c8a038", { shape: "hihat" }),
  b("cymbal-stand", [1.1, B(0), 1.25], [1.14, B(1.3), 1.29], STEEL, { shape: "stand" }),
  b("cymbal", [0.9, B(1.3), 1.07], [1.34, B(1.32), 1.47], "#c8a038", { shape: "cymbal" }),
  // The tutor book on the music stand, open towards the drummer.
  b("music-stand", [0.98, B(0), -0.72], [1.01, B(1.05), -0.69], STEEL, { shape: "stand" }),
  at("tutor-book", [0.96, B(1.15), -0.7], [0.02, 0.28, 0.34], "#f0e6cc", { text: "BACKBEAT", oneSide: true, turn: 180, shape: "slab" }),
  // Mid-beat: the left stick coming down on the snare, the right raised high; headphones over his ears.
  b("stick-a", [0.6, B(0.745), 0.105], [0.98, B(0.775), 0.135], "#d8c098", { shape: "stick", heldBy: [{ figure: "navy", side: "left" }] }),
  b("stick-b", [0.645, B(1.31), 0.845], [0.675, B(1.71), 0.875], "#d8c098", { shape: "stick", heldBy: [{ figure: "navy", side: "right" }] }),
  b("phones-a", [0.3, B(1.4), 0.38], [0.4, B(1.52), 0.42], "#333", { shape: "disc", body: true }),
  b("phones-b", [0.3, B(1.4), 0.58], [0.4, B(1.52), 0.62], "#333", { shape: "disc", body: true }),
];

/**
 * Behind the kit, the arch under a dust sheet. Its carved face is towards
 * the west wall; the sheet covers the side towards the room and the top, and
 * hangs in folds over the "M" and the "YEARS", so only from behind it, between
 * it and the wall, can "& B" and "20" be read.
 */
const shrouded = (): Prop[] => {
  const SHEET = "#e9e4d8";
  const x0 = -1.0; // carved face, a metre out from the west wall
  return [
    b("arch-post-n", [x0, B(0), -0.55], [x0 + 0.14, B(2.0), -0.41], "#b0814e", { shape: "round" }),
    b("arch-post-s", [x0, B(0), 0.99], [x0 + 0.14, B(2.0), 1.13], "#b0814e", { shape: "round" }),
    b("arch-head-n", [x0, B(1.6), -0.41], [x0 + 0.14, B(2.05), 0.2], "#b0814e", { shape: "round" }),
    at("arch-head-s", [x0 + 0.07, B(1.825), 0.6], [0.14, 0.45, 0.78], "#b0814e", { text: "& B", oneSide: true, turn: 180, shape: "slab" }),
    at("arch-rail-n", [x0 + 0.07, B(1.3), -0.06], [0.14, 0.24, 0.7], "#b0814e", { text: "20", oneSide: true, turn: 180, shape: "slab" }),
    b("arch-rail-s", [x0, B(1.18), 0.29], [x0 + 0.14, B(1.42), 0.99], "#b0814e", { shape: "round" }),
    // The sheet: down the room side to the floor, over the top, and folds down the back.
    b("sheet-front", [x0 + 0.16, B(0), -0.65], [x0 + 0.28, B(2.12), 1.23], SHEET, { shape: "drape" }),
    b("sheet-top", [x0 - 0.06, B(2.05), -0.65], [x0 + 0.28, B(2.14), 1.23], SHEET, { shape: "slab" }),
    b("sheet-fold-m", [x0 - 0.07, B(1.5), -0.65], [x0 - 0.01, B(2.12), 0.22], SHEET, { solid: false, shape: "drape" }),
    b("sheet-fold-years", [x0 - 0.07, B(1.12), 0.28], [x0 - 0.01, B(1.5), 1.23], SHEET, { solid: false, shape: "drape" }),
    b("sheet-end-n", [x0 - 0.07, B(0), -0.69], [x0 + 0.28, B(2.12), -0.63], SHEET, { shape: "drape" }),
    b("sheet-end-s", [x0 - 0.07, B(0), 1.21], [x0 + 0.28, B(2.12), 1.27], SHEET, { shape: "drape" }),
  ];
};

/**
 * The basement door, kicked in: swung 68 degrees into the room and hanging from its top hinge alone, canted in its own
 * plane about that hinge (the bottom by the frame swung clear of it, the far end lifted), the lower hinge still on the
 * door with the screws it tore out of the frame; a muddy boot print (part of the door's shape) and the gig poster on
 * its outer face. On the frame: the top hinge, the torn seat of the lower one, and the strike plate burst out.
 */
// The leaf has pulled clear of the hinge pins and leans into the room, leaving
// the doorway passable. The torn hardware remains on the original jamb.
const DOOR9 = { turn: 160, cant: 18, hinge: [2.78, 0, -0.25] as Vec3, pivot: 1.85 };
/** A point of the hung door: `u` along it from its hinge edge, `h` up from the floor as if it hung square, `w` out from its middle (its outer face is -w). */
const hung9 = (u: number, h: number, w: number): Vec3 => {
  const c = DOOR9.cant * DEG;
  const dh = h - DOOR9.pivot;
  return turned(DOOR9.hinge, DOOR9.turn, [u * Math.cos(c) - dh * Math.sin(c), B(DOOR9.pivot + u * Math.sin(c) + dh * Math.cos(c)), w]);
};
// (The leaf is loose, so it is written at its real width: the 0.9 m doorway on plan is built 1.125 m wide.)
const brokenDoor = (): Prop[] => {
  const { turn: t, cant } = DOOR9;
  return [
    at("door", hung9(0.5725, 1.02, 0), [1.125, 2.0, 0.045], "#c9b08a", { turn: t, cant, shape: "door-hung", shapeColors: ["#c8a038", "#a48a68", "#3a2a1c"] }),
    // (Turned the other way round to read from outside, so canted the other way.)
    at("door-poster", hung9(0.52, 1.55, -0.026), [0.5, 0.6, 0.004], PAPER, { text: "IGNACIO\nBELTRÁN\nTRIO", turn: t + 180, cant: -cant }),
    b("hinge-top", [2.935, B(1.8), 0.2], [3.0, B(1.9), 0.214], STEEL, { shape: "hinge" }),
    b("hinge-torn", [2.94, B(0.19), 0.2], [3.0, B(0.37), 0.212], "#e6dcc8", { shape: "hinge-torn" }),
    b("strike-burst", [2.94, B(0.94), 1.088], [3.0, B(1.1), 1.1], STEEL, { turn: 180, shape: "strike-burst" }),
  ];
};

/** Muddy prints of red's boots, from the threshold to where she crouches, the mud thinning with each step. */
const bootTrail9 = (): Prop[] =>
  ([[2.82, 0.8, 0], [2.52, 0.66, 1], [2.22, 0.88, 2], [1.96, 0.76, 3]] as const).map(([x, z, i]) =>
    at(`boot-print-${i}`, [x, B(0.002), z], [0.11, 0.003, 0.3], ["#4a3826", "#56432f", "#66543f", "#71614e"][i], {
      turn: 266 + (i % 2 ? 6 : -4), shape: "boot-print", solid: false, shapeColors: [["#2b2016", "#33271b", "#3f3224", "#4a3d2f"][i]],
    }));

const m9: Moment = {
  id: "m9",
  item: "Basement door off its hinges",
  cause: "saoirse",
  outside: "day",
  rooms: HOUSE,
  vantages: vantages([
    ["door", [3.75, B(1.6), 1.05], [0.8, B(0.9), 0.4]],
    ["room", [2.22, B(1.6), 0.42], [1.35, B(0.42), 0.52]],
    ["window", [1.6, B(1.6), -2.3], [0.5, B(0.9), 0.8]],
    ["behind", [-1.8, B(1.6), 0.3], [-1.0, B(1.55), 0.3]],
  ]),
  start: "door",
  // The basement and the cellarway outside its door, where the second visitor stands. Not the stair down to it.
  reach: { walk: [...walkIn(ROOMS.basement), ...walkIn(ROOMS.cellarway)] },
  figures: [
    fig("red", RED9, 320, { dress: ["braid", "piping", "scrubs"] }),
    fig("violet", TAMSIN9, 270),
    fig("navy", IGNACIO9, 90, { sitting: true, dress: ["shaggy", "headphones", "tee"] }),
  ],
  props: [
    ...houseFixtures({ basementDoor: "none", week: 6, dress: ["basement", "cellarShower"] }),
    ...kit(),
    ...shrouded(),
    ...brokenDoor(),
    // Post on the floor inside the door: a padded envelope for I. BELTRÁN on top, a mailshot and a magazine.
    ...post("post-basement", 2.55, BASEMENT, 0.95, { pile: [0.36, 0.02, 0.28], turn: -12, rolls: [[0.05, -0.15, 8]], pieces: [
      { id: "post-basement-junk", kind: "flyer", text: "CURRENT RESIDENT\n~~~~~~~~\n~~~~~~\n~~~~", color: "#f0c4b0", at: [0.05, 0.07], turn: 70 },
      { id: "post-ignacio-0", kind: "padded", text: "I. BELTRÁN\n~~~~~~", label: [0.2, 0.095], at: [-0.02, 0.02], turn: 96 },
    ] }),
    b("wall-clock", [-0.75, B(1.85), 1.45], [-0.45, B(2.15), 1.48], "#f4f1e8", { text: "7:05", shape: "round" }),
    // Saoirse peels the flame sticker; her lanyard and hospital staff ID (photo, hospital, name; no sticker), on a clip.
    // Crouched on her heels at the kick drum, peeling the flame sticker off its head with her right hand.
    ...arm("saoirse-arm", [1.64, B(0.95), 0.61], [1.385, B(0.33), 0.42], "#D63B3B", 5, handOf("red", "right")),
    // Her lanyard round her neck, anchored to her crouched chest so the hospital ID hangs naturally in front of her.
    ...strung(chain("lanyard", near(RED9, 320, [0.16, B(0.94), 0.0]), near(RED9, 320, [0.24, B(0.75), 0.0]), 4, 0.02, ["#2a4a8a"]), { profile: "flat", width: 0.02, thick: 0.003 }).map((p) => ({ ...p, enlarge: { with: "red" } })),
    at("badge", near(RED9, 320, [0.25, B(0.70), 0.0]), [0.1, 0.07, 0.006], "#ffffff", { text: "ST. BRIGID'S\nHOSPITAL\nS. QUINN\nRN", mark: "idphoto", turn: 140, shape: "slab", enlarge: { with: "red" } }),
    at("badge-clip", near(RED9, 320, [0.248, B(0.746), 0.0]), [0.018, 0.024, 0.008], STEEL, { turn: 140, shape: "slab", enlarge: { with: "red" } }),
    // Saoirse's boots, muddy (her prints lead back to the door); Tamsin's clean white trainers.
    b("saoirse-boot-a", [1.646, B(0), 0.727], [1.826, B(0.18), 0.847], "#2a2420", { body: handOf("red", "right", "foot") }),
    b("saoirse-boot-b", [1.478, B(0), 0.869], [1.658, B(0.18), 0.989], "#2a2420", { body: handOf("red", "left", "foot") }),
    ...bootTrail9(),
    b("tamsin-shoe-a", [2.9, B(0), 0.38], [3.1, B(0.07), 0.46], "#f4f4f0", { body: handOf("violet", "right", "foot") }),
    b("tamsin-shoe-b", [2.9, B(0), 0.54], [3.1, B(0.07), 0.62], "#f4f4f0", { body: handOf("violet", "left", "foot") }),
    // Tamsin has just dropped a bin bag of Ignacio's things on the floor in front of her, inside the door: her hands
    // still out and open above it where she let go of its neck. Out of its mouth: his drumsticks, his gig
    // poster (the one on the door) half unrolled, and his denim vest over the rim and down its side onto the floor.
    b("bin-bag", BAG9.min, BAG9.max, "#232428", { solid: false, shape: "binbag", shapeColors: ["#8d939c"] }),
    at("bag-stick-a", [BAG9.c[0] + 0.05, B(0.78), BAG9.c[2] + 0.05], [0.02, 0.44, 0.02], "#d8c098", { shape: "stick", turn: 0, cant: -22, enlarge: { with: "bin-bag" } }),
    at("bag-stick-b", [BAG9.c[0] + 0.03, B(0.78), BAG9.c[2] + 0.08], [0.02, 0.44, 0.02], "#d8c098", { shape: "stick", turn: 90, cant: 24, enlarge: { with: "bin-bag" } }),
    // The poster: half unrolled up out of the mouth, facing the doorway, its lettering as on the door; the roll below.
    at("bag-poster", [BAG9.c[0] - 0.03, B(0.84), BAG9.c[2] - 0.07], [0.3, 0.36, 0.004], PAPER, { text: "IGNACIO\nBELTRÁN\nTRIO", turn: 270, cant: -14, shape: "slab", solid: false, enlarge: { with: "bin-bag" } }),
    at("bag-poster-roll", [BAG9.c[0] - 0.02, B(0.67), BAG9.c[2] - 0.07], [0.06, 0.06, 0.32], PAPER, { shape: "cylinder-z", solid: false, enlarge: { with: "bin-bag" } }),
    // The vest: out of the mouth, over the rim on the side towards him, down the bag and flopped on the floor.
    ...strung(([[0.0, 0.6, 0.02], [-0.08, 0.7, 0.05], [-0.16, 0.6, 0.07], [-0.21, 0.42, 0.08], [-0.23, 0.22, 0.1], [-0.3, 0.03, 0.14]] as Vec3[])
      .map(([dx, y, dz], i): Prop => ({ id: `vest-${i}`, position: [BAG9.c[0] + dx, B(y), BAG9.c[2] + dz], size: [0.06, 0.06, 0.06], color: NAVY, enlarge: { with: "bin-bag" } })),
      { profile: "flat", width: 0.24, thick: 0.02 }),
  ],
};

/** The game as authored, in plan metres (src/game/enlarge.ts). Only the enlargement's own checks read this. */
export const plan: Game = {
  title:"Return of the Security Deposit",
  // Twelve move-in days in one month, in lease order; Jules is the last.
  people: [
    { id: "margo", name: "M. Okafor", movedIn: "Apr 1, 2024" },
    { id: "bart", name: "B. Lindqvist", movedIn: "Apr 1, 2024" },
    { id: "dev", name: "D. Raghunathan", movedIn: "Apr 3, 2024" },
    { id: "kemi", name: "K. Adeyemi", movedIn: "Apr 4, 2024" },
    { id: "remi", name: "R. Adeyemi", movedIn: "Apr 4, 2024" },
    { id: "tamsin", name: "T. Vale", movedIn: "Apr 6, 2024" },
    { id: "ignacio", name: "I. Beltrán", movedIn: "Apr 7, 2024" },
    { id: "theo", name: "T. Marchetti", movedIn: "Apr 8, 2024" },
    { id: "saoirse", name: "S. Quinn", movedIn: "Apr 9, 2024" },
    { id: "johanne", name: "J. Brandt", movedIn: "Apr 10, 2024" },
    { id: "mei", name: "M. Zhao", movedIn: "Apr 11, 2024" },
    { id: "jules", name: "J. Abernathy", movedIn: "Apr 12, 2024" },
  ],
  faces,
  // Week 0 is Jules's move-in, Friday 12 April 2024; weeks run Monday to Sunday (the planner's weeks).
  chapters: [
    { id: "c1", date: "Apr 12, 2024", items: [m1, m2] },
    { id: "c2", date: "Apr 26, 2024", items: [g1, g2] },
    { id: "c3", date: "May 1, 2024", items: [m3, m4, m5] },
    { id: "c4", date: "May 7–21, 2024", items: [m6, m7, m8, m9] },
    { id: "c5", date: "May 28, 2024", items: [m10, m10a, m11, m12] },
    { id: "c6", date: "Jun 15, 2024", items: [m13] },
    { id: "ep", date: "Jun 17, 2024", epilogue: true, items: [m14] },
  ],
  // Schedule C, completed (docs/design.md, draft 6): thirteen lines.
  scheduleC: {
    // HOWS: 0 box, 1 mattress, 2 handed back, 3 bin bag, 4 sticker back, 5 ring, 6 gift; 7 to 9 (locks, note, moved out) are never right.
    truth: [
      { pair: ["margo", "bart"], kind: "married", endedBy: "margo", how: 1 },
      { pair: ["margo", "dev"], kind: "partners" },
      { pair: ["bart", "mei"], kind: "partners", endedBy: "mei", how: 2 },
      { pair: ["dev", "tamsin"], kind: "partners" },
      { pair: ["dev", "jules"], kind: "partners", endedBy: "dev", how: 0 },
      { pair: ["tamsin", "ignacio"], kind: "partners", endedBy: "tamsin", how: 3 },
      { pair: ["ignacio", "saoirse"], kind: "partners", endedBy: "saoirse", how: 4 },
      { pair: ["saoirse", "johanne"], kind: "partners" },
      { pair: ["johanne", "kemi"], kind: "partners", endedBy: "johanne", how: 2 },
      { pair: ["kemi", "remi"], kind: "married", endedBy: "remi", how: 5 },
      { pair: ["remi", "theo"], kind: "partners", endedBy: "remi", how: 6 },
      { pair: ["kemi", "theo"], kind: "undeclared" },
      { pair: ["margo", "mei"], kind: "partners" },
    ],
  },
  households: [["margo", "mei"], ["bart", "jules"], ["dev", "tamsin"], ["johanne", "remi", "saoirse"], ["kemi", "theo"], ["ignacio"]],
  closing: [
    { id: "lessor", question: "Landlord or landlord's agent residing at the property", answer: ["ignacio"] },
    // Pip ("grey"): the one person in the house on no lease line, so a sketch is the only way to name him.
    { id: "occupant", question: "Unauthorized occupant", answer: [GUEST], likeness: true },
    { id: "admitted", question: "admitted by", answer: ["jules"], part: true },
    { id: "breach", question: "Tenants in breach of house agreement 7 (two)", answer: ["tamsin", "saoirse"] },
  ],
  house: present,
  letter: [LETTER[0], LETTER[1], ...BRIEFING, LETTER[2]],
};

// Contact inventory for existing scene props. Keeping these declarations beside the
// assembled moments also covers props returned by shared furniture/load builders.
// Released objects (the jar, notice, ring and wardrobe in flight, the shelf falling in 8, the bin bag dropped in 9) are
// not holds.
const holds: [Moment, string, string, "left" | "right"][] = [
  [m1, "wardrobe", "rust", "left"], [m1, "wardrobe", "rust", "right"],
  [m1, "wardrobe", "navy", "left"], [m1, "wardrobe-leg1", "navy", "right"],
  [m2, "wardrobe-door-b", "yellow", "right"],
  [g2, "bag-handle", "sky", "left"],
  [m5, "spade-shaft-5", "violet", "left"], [m5, "umbrella-shaft-0", "violet", "right"],
  [m6, "margo6-phone", "teal", "right"], [m6, "plank", "rust", "left"],
  [m6, "sketchbook-cover", "yellow", "left"], [m6, "sketchbook-cover", "yellow", "right"],
  [m7, "pizza-slice-rust", "rust", "left"], [m7, "pizza-slice-yellow", "yellow", "right"],
  [m8, "key", "navy", "right"],
  [m11, "arch-post-e-front", "rust", "left"], [m11, "arch-post-e-back", "rust", "right"],
  [m11, "rescue-rope-14", "red", "left"], [m11, "company-card", "navy", "right"],
  [m12, "plate", "grey", "left"], [m12, "plate", "grey", "right"],
  [m12, "notice-slip", "teal", "left"],
  [m13, "steering-wheel", "sky", "left"], [m13, "steering-wheel", "sky", "right"],
  [m13, "bart13-ring", "rust", "left"],
  [m13, "ignacio13-mug", "navy", "right"],
  [m13, "kemi13-arm-hand", "olive", "left"],
];
for (const [moment, id, figure, side] of holds) {
  const prop = moment.props.find(p => p.id === id);
  if (!prop) throw new Error(`Missing held prop ${moment.id}/${id}`);
  (prop.heldBy ??= []).push({ figure, side });
}

/** The game: everything in it at the house's built size. */
export const deposit: Game = growGame(plan);

export type { Figure };

