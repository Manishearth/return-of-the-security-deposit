import { GUEST, PET, type Face, type Game, type Moment, type Prop, type Vec3 } from "./types";
import {
  CREAM, FLOUR, GLASS, GROUND, INK, PAPER, PLANT, ROOMS, SKIN, SOIL, STEEL, WOOD,
  b, chain, chair, fig, hallFixtures, kitchenFixtures, post, sticker, toward, tread, vantages,
} from "./house";

// Playable slice of docs/design.md (draft 5): chapters 1 to 3, moments 1, 2,
// G1, G2, 3, 4 and 5, grey-boxed. Each moment shows its "Facts" list and
// nothing else beyond walls and plain furniture. Heights, colours and cues
// follow docs/art-brief.md (Margo = 1.82 m).

const PIP_GREY = "#8E8C88";
const OLIVE = "#585A20";
const WARDROBE = "#9b7b55";
const DEG = Math.PI / 180;

const faces: Face[] = [
  { id: "teal", person: "margo", color: "#1B6B72", height: 1.82, width: 0.5, cues: ["wrap", "ribs"] },
  { id: "rust", person: "bart", color: "#8C3B1B", height: 1.75, width: 0.66, cues: ["beard", "bib"] },
  { id: "mustard", person: "dev", color: "#CC9416", height: 1.73, width: 0.5, cues: ["bun", "glasses", "apron"] },
  { id: "stripes", person: "kemi", color: INK, accent: "#EFE3C8", height: 1.86, width: 0.5, cues: ["puff", "stripes", "clay"] },
  { id: "pink", person: "remi", color: "#F0A3C0", height: 1.58, width: 0.6, cues: ["cap", "round", "dots"] },
  { id: "violet", person: "tamsin", color: "#7B57B8", height: 1.53, width: 0.48, cues: ["buzz", "print"] },
  { id: "navy", person: "nacho", color: "#1D2A50", height: 1.78, width: 0.42, cues: ["shaggy", "headphones", "topstitch"] },
  { id: "olive", person: "fitz", color: OLIVE, height: 1.58, width: 0.54, cues: ["long", "cloak"] },
  { id: "red", person: "saoirse", color: "#D63B3B", height: 1.64, width: 0.48, cues: ["braid", "piping"] },
  { id: "sky", person: "hanne", color: "#93C6EE", height: 1.71, width: 0.48, cues: ["pillbox", "wings", "neckscarf"] },
  { id: "green", person: "wen", color: "#3E9A4A", height: 1.38, width: 0.54, cues: ["bob", "zigzag"] },
  { id: "yellow", person: "jules", color: "#F6D93F", height: 1.57, width: 0.46, cues: ["helmet", "toggles"] },
  { id: "grey", person: GUEST, color: PIP_GREY, height: 1.49, width: 0.44, cues: ["hood"] },
  { id: "cat", person: PET, color: INK, height: 0.44, width: 0.72, cues: [], cat: true },
  { id: "charcoal", person: "firefighter", color: "#3B3833", height: 1.76, width: 0.6, cues: ["firehelmet", "bands"] },
];

/** A point `[u, y, w]` in the frame of something centred on `c` and turned `deg` clockwise (as Prop.turn). */
const turned = (c: Vec3, deg: number, [u, y, w]: Vec3): Vec3 => {
  const t = deg * DEG;
  return [c[0] + u * Math.cos(t) - w * Math.sin(t), y, c[2] + u * Math.sin(t) + w * Math.cos(t)];
};

/** A box of `size` centred on `at`. */
const at = (id: string, p: Vec3, size: Vec3, color?: string, more: Partial<Prop> = {}): Prop =>
  ({ id, position: p, size, color, ...more });

// ---- Chapter 1: move-in. Front hall and pantry room. ----

const PANTRY_DOOR: Vec3 = [3, 0, 6.6];
const JULES: Vec3 = [3.75, 0, 5.6];
const MARGO: Vec3 = [4.25, 0, 6.75];

/** Margo's binder, held open in front of her: covers out (gold star on the front), pages towards her. */
const binder = (): Prop[] => {
  const t = toward(MARGO, JULES) - 180;
  const c: Vec3 = turned(MARGO, t, [0, 1.2, 0.3]);
  const leaf = (id: string, u: number, d: number, color: string, more: Partial<Prop> = {}): Prop =>
    at(`binder-${id}`, turned(c, t, [u, 1.2, d]), [0.25, 0.32, 0.02], color, { turn: t + (u > 0 ? -15 : u < 0 ? 15 : 0), ...more });
  return [leaf("front", 0.12, 0, CREAM, { mark: "star", oneSide: true }), leaf("back", -0.12, 0, CREAM), leaf("pages", 0, -0.04, PAPER)];
};

/** The wardrobe, carried on its back towards the pantry room; legs at the rear end, one splintered. */
const carriedWardrobe = (): Prop[] => {
  const c: Vec3 = [3.68, 0.855, 7.85];
  const turn = 8;
  const leg = (i: number, u: number, y: number, broken = false): Prop =>
    at(`wardrobe-leg${i}`, turned(c, turn, [u, y, broken ? 0.97 : 1.0]), [0.07, 0.07, broken ? 0.04 : 0.1], broken ? "#e0c898" : WARDROBE, { turn });
  return [
    at("wardrobe", c, [1.0, 0.55, 1.9], WARDROBE, { turn }),
    at("wardrobe-seam", turned(c, turn, [-0.02, 1.135, 0]), [0.04, 0.01, 1.8], "#5a4636", { turn }),
    leg(0, -0.42, 0.65), leg(1, 0.42, 0.65), leg(2, 0.42, 1.06), leg(3, -0.42, 1.06, true),
    at("splinter-a", turned(c, turn, [-0.4, 1.08, 1.0]), [0.015, 0.015, 0.09], "#e0c898", { turn: turn + 25 }),
    at("splinter-b", turned(c, turn, [-0.44, 1.04, 0.99]), [0.012, 0.012, 0.07], "#e0c898", { turn: turn - 30 }),
    // A grey sock caught in the door.
    at("sock", turned(c, turn, [-0.02, 1.16, -0.25]), [0.1, 0.05, 0.3], PIP_GREY, { turn }),
  ];
};

const m1: Moment = {
  id: "m1",
  item: "Gouge, front hall wall",
  cause: "nacho",
  rooms: GROUND,
  vantages: vantages([
    ["porch", [4.4, 1.6, 11.5], [3.9, 1.0, 7.0]],
    ["north", [4.5, 1.6, 2.3], [3.9, 1.1, 6.5]],
    ["landing", [4.6, S2(1.6), 4.95], [3.8, 0.6, 8.5]],
    ["stairs", [5.0, tread(8.0) + 1.6, 8.0], [3.05, 1.6, 7.85]],
    ["pantry", [1.3, 1.6, 6.6], [3.6, 1.1, 7.2]],
  ]),
  start: "porch",
  figures: [
    fig("rust", [3.75, 0, 6.45], [3.0, 0, 5.7]),
    fig("navy", [3.75, 0, 9.2], PANTRY_DOOR, { sitting: true }),
    fig("yellow", JULES, 180),
    fig("mustard", [3.3, 0, 5.5], JULES),
    fig("teal", MARGO, JULES),
    fig("pink", [5.0, tread(7.1), 7.1], JULES, { sitting: true, scarf: 0.06 }),
    fig("olive", [5.0, tread(6.0), 6.0], JULES),
    fig("stripes", [3.45, 0, 2.9], JULES),
    fig("green", [3.35, 0, 3.75], JULES),
    fig("violet", [3.4, S2(0), 4.95], JULES),
    fig("red", [3.78, 0, 10.1], JULES, { dress: ["braid", "harness", "rope"] }),
    fig("cat", [5.0, tread(8.65), 8.65], 270),
  ],
  props: [
    ...hallFixtures(),
    ...kitchenFixtures(),
    b("banner", [3.08, 2.05, 5.21], [4.45, 2.55, 5.24], PAPER, { text: "WELCOME JULES" }),
    b("gouge", [3.04, 0.72, 8.55], [3.07, 0.98, 8.95], "#5a4636"),
    ...carriedWardrobe(),
    // Nacho's foot caught under the rucked-up doormat.
    b("doormat", [3.4, 0, 8.95], [4.3, 0.02, 9.75], "#6b5a3a"),
    b("doormat-ruck", [3.4, 0, 9.05], [4.3, 0.1, 9.2], "#6b5a3a"),
    b("nacho-foot", [3.8, 0, 9.0], [3.95, 0.08, 9.28], INK),
    // Jules points at the pantry room door; Dev's arm is round Jules.
    ...chain("jules-arm", [3.6, 1.28, 5.62], [3.15, 1.38, 6.25], 6, 0.07, ["#F6D93F"]),
    b("jules-hand", [3.08, 1.34, 6.25], [3.15, 1.41, 6.33], SKIN),
    ...chain("dev-arm", [3.42, 1.32, 5.53], [3.95, 1.3, 5.53], 6, 0.07, ["#CC9416"]),
    ...binder(),
    // Saoirse's climbing helmet, in her hand.
    b("climbing-helmet", [3.95, 0.78, 9.82], [4.13, 0.9, 9.98], "#e8e1d0"),
    b("wedding-photo", [3.04, 1.4, 7.4], [3.07, 2.1, 8.25], WOOD, { wedding: ["teal", "rust"], oneSide: true }),
    // Post in piles at the foot of the stairs; the tallest is J. BRANDT's.
    ...post("post-a", 4.4, 0, 9.75, [], 8),
    b("post-brandt", [4.18, 0.24, 9.62], [4.62, 0.27, 9.88], "#ffffff", { text: "J. BRANDT", mark: "wings" }),
    ...post("post-b", 4.85, 0, 9.75, [], 3),
    ...post("post-c", 5.25, 0, 9.75, [], 2),
  ],
};

/** The wardrobe stuck half through the pantry room doorway. The back panel, in the room, has a gap. */
const wardrobeInDoorway = (): Prop[] => {
  const [x0, x1, z0, z1, h] = [2.55, 3.45, 5.95, 7.25, 1.95];
  const w = (id: string, a: Vec3, c: Vec3, color = WARDROBE): Prop => b(`wardrobe-${id}`, a, c, color);
  return [
    w("n", [x0, 0, z0], [x1, h, z0 + 0.03]),
    w("s", [x0, 0, z1 - 0.03], [x1, h, z1]),
    w("top", [x0, h - 0.03, z0], [x1, h, z1]),
    w("base", [x0, 0, z0], [x1, 0.08, z1]),
    w("door-a", [x1 - 0.03, 0.05, z0 + 0.03], [x1, h - 0.05, 6.62]),
    w("door-b", [x1 - 0.04, 0.05, 6.58], [x1 - 0.01, h - 0.05, z1 - 0.03]),
    w("back-a", [x0, 0.08, z0], [x0 + 0.02, h - 0.03, 6.48]),
    w("back-b", [x0, 0.08, 6.72], [x0 + 0.02, h - 0.03, z1]),
    // Inside, seen only through the gap in the back: a sleeping bag, a torch, a grey hoodie.
    w("sleeping-bag", [2.7, 0.08, 6.3], [3.1, 0.5, 6.95], "#3f5a48"),
    w("hoodie", [2.65, 0.5, 6.45], [2.95, 1.0, 6.78], PIP_GREY),
    w("hood", [2.68, 1.0, 6.52], [2.9, 1.18, 6.72], PIP_GREY),
    w("torch", [2.62, 0.08, 6.5], [2.7, 0.16, 6.75], "#d8a030"),
  ];
};

const m2: Moment = {
  id: "m2",
  item: "Door frame sawn, pantry room",
  cause: "bart",
  rooms: GROUND,
  vantages: vantages([
    ["hall", [3.7, 1.6, 9.3], [3.6, 0.7, 5.8]],
    ["north", [4.2, 1.6, 4.2], [3.3, 0.9, 6.0]],
    ["porch", [3.8, 1.6, 11.2], [3.6, 1.0, 6.6]],
    ["pantry", [1.3, 1.6, 6.6], [2.55, 1.0, 6.6]],
  ]),
  start: "hall",
  figures: [
    fig("rust", [3.6, 0, 5.45], [3.05, 0, 5.95], { sitting: true }),
    fig("yellow", [4.1, 0, 7.0], 270),
  ],
  props: [
    ...hallFixtures(),
    ...kitchenFixtures(),
    ...wardrobeInDoorway(),
    b("jules-hand", [3.45, 1.05, 6.85], [3.51, 1.13, 6.97], SKIN),
    b("saw-notch", [3.03, 0.66, 5.9], [3.11, 0.72, 6.0], "#3a2a1e"),
    b("saw-blade", [3.06, 0.62, 5.62], [3.08, 0.74, 6.0], STEEL),
    b("saw-handle", [3.04, 0.6, 5.48], [3.11, 0.78, 5.62], WOOD),
    b("sawdust", [3.1, 0, 5.6], [3.45, 0.03, 5.95], "#e2cf9e"),
    // Bart's open toolbox, the acorn sticker on the inside of the raised lid, towards the hall.
    b("toolbox", [3.5, 0, 5.62], [3.95, 0.22, 5.87], "#4f5a55"),
    b("toolbox-lid", [3.5, 0.22, 5.6], [3.95, 0.5, 5.62], "#4f5a55", { mark: "acorn" }),
  ],
};

// ---- Chapter 2: game night. Dining room, with the fridge through the kitchen door. ----

const TABLE = { x0: -0.7, x1: 1.7, z0: 2.25, z1: 3.25, top: 0.76 };
const NORTH = 2.09; // seat centres, chairs tucked under the long sides
const SOUTH = 3.41;
const WEST = -0.86;
const CENTRE: Vec3 = [0.5, 0, 2.75];
const HANNE: Vec3 = [3.3, 0, 2.45];
const LAMP_DOWN: Vec3 = [0.38, 0, 2.72];

const table = (): Prop[] => {
  const { x0, x1, z0, z1, top } = TABLE;
  return [
    b("table-top", [x0, top - 0.04, z0], [x1, top, z1], "#e8e0cc"),
    ...[[x0 + 0.05, z0 + 0.05], [x1 - 0.09, z0 + 0.05], [x0 + 0.05, z1 - 0.09], [x1 - 0.09, z1 - 0.09]].map(([x, z], i) =>
      b(`table-leg${i}`, [x, 0, z], [x + 0.04, top - 0.04, z + 0.04], WOOD)),
  ];
};

/** Seven chairs: Fitz's at the north middle, then clockwise Remi, Kemi, Tamsin, Dev, Jules (west end), Wen. */
const gameRoom = (): Prop[] => [
  ...hallFixtures(),
  ...table(),
  ...chair("chair-wen", -0.2, NORTH, 0),
  ...chair("chair-fitz", 0.5, NORTH, 0),
  ...chair("chair-remi", 1.2, NORTH, 0),
  ...chair("chair-dev", -0.2, SOUTH, 2),
  ...chair("chair-tamsin", 0.5, SOUTH, 2),
  ...chair("chair-kemi", 1.2, SOUTH, 2),
  ...chair("chair-jules", WEST, 2.75, 3),
];

/** A character sheet standing on the table in front of a seat, one name in large letters. */
const sheet = (id: string, x: number, z: number, name: string, alongZ = false): Prop =>
  at(`sheet-${id}`, [x, TABLE.top + 0.13, z], alongZ ? [0.01, 0.26, 0.4] : [0.4, 0.26, 0.01], PAPER, { text: name });

/** Seated players who stay put across G1 and G2, turned to `look`. */
const players = (look: Vec3) => [
  fig("green", [-0.2, 0.46, NORTH], look, { sitting: true }),
  fig("mustard", [-0.2, 0.46, SOUTH], look, { sitting: true }),
  fig("violet", [0.5, 0.46, SOUTH], look, { sitting: true }),
  fig("yellow", [WEST, 0.46, 2.75], look, { sitting: true }),
];

// Only the vantage behind the game screen sees Fitz's back: the kitchen one is placed so the wall hides him.
const gameVantages = vantages([
  ["door", [4.4, 1.6, 3.3], [0.5, 1.0, 2.75]],
  ["screen", [1.05, 1.6, 0.95], [0.5, 1.2, 2.1]],
  ["kitchen", [0.1, 1.6, -1.2], [1.1, 1.1, -2.3]],
  ["south", [0.5, 1.6, 4.55], [0.5, 0.8, 2.9]],
  ["west", [-1.75, 1.6, 3.3], [0.5, 0.8, 2.6]],
  ["east", [2.4, 1.6, 2.4], [0.3, 0.8, 2.75]],
]);

const g1: Moment = {
  id: "g1",
  item: "Ceiling light pulled down",
  cause: "fitz",
  rooms: GROUND,
  vantages: gameVantages,
  start: "door",
  figures: [
    // Standing on his chair; a clay handprint between the shoulders of his gown.
    fig("olive", [0.5, 0.46, 2.05], 180, { dress: ["long", "cloak", "handprint"] }),
    fig("pink", [1.2, 0.46, NORTH], CENTRE, { sitting: true, scarf: 0.3 }),
    fig("stripes", [1.2, 0.46, SOUTH], CENTRE, { sitting: true }),
    ...players(CENTRE),
  ],
  props: [
    ...gameRoom(),
    ...kitchenFixtures(),
    b("roster", [0.66, 0.4, -2.3], [1.54, 1.8, -2.29], PAPER, {
      text: "SIR PURL {yarn}\nBRICK {chilli}\nGRAVEDIGGER NAN {skull}\nBROTHER CRUMB {mushroom}\nPOCKET {rainbow}\nMOSS {leaf}\nDM {die}",
    }),
    b("game-screen", [0.15, TABLE.top, 2.32], [0.85, TABLE.top + 0.3, 2.35], "#a8845a"),
    sheet("remi", 1.25, 2.45, "SIR PURL"),
    sheet("kemi", 1.25, 3.05, "BRICK"),
    sheet("tamsin", 0.5, 3.05, "GRAVEDIGGER\nNAN"),
    sheet("dev", -0.2, 3.05, "BROTHER\nCRUMB"),
    sheet("jules", -0.5, 2.75, "POCKET", true),
    sheet("wen", -0.25, 2.45, "MOSS"),
    // The pendant lamp, dragged towards Fitz by the hem of his gown, coming out of the ceiling.
    b("ceiling-crack", [0.3, 2.792, 2.58], [0.7, 2.797, 2.92], "#7a6a5a"),
    b("ceiling-rose", [0.42, 2.72, 2.67], [0.58, 2.8, 2.83], "#ddd6c8"),
    ...chain("lamp-cord", [0.5, 2.72, 2.72], [0.5, 2.12, 2.42], 7, 0.025, [INK]),
    b("lamp", [0.36, 1.92, 2.28], [0.64, 2.12, 2.52], "#e6d7a8"),
    ...chain("fitz-hem", [0.62, 1.55, 2.1], [0.56, 1.95, 2.3], 5, 0.07, [OLIVE, OLIVE, CREAM]),
    ...chain("fitz-arm", [0.75, 1.75, 2.06], [0.95, 2.15, 2.12], 4, 0.06, [OLIVE]),
  ],
};

const g2: Moment = {
  id: "g2",
  item: "Burn, dining table",
  cause: PET,
  rooms: GROUND,
  vantages: gameVantages,
  start: "door",
  figures: [
    fig("olive", [0.5, 0.46, NORTH], 180, { sitting: true }),
    // Remi stands behind Fitz holding the knitting up across his shoulders.
    fig("pink", [0.95, 0, 1.62], [0.5, 0, NORTH]),
    fig("stripes", [1.2, 0.46, SOUTH], HANNE, { sitting: true }),
    ...players(LAMP_DOWN),
    fig("sky", HANNE, 270),
    fig("cat", [0.62, TABLE.top, 2.95], 90),
  ],
  props: [
    ...gameRoom(),
    ...kitchenFixtures(),
    b("knitting", [0.28, 1.1, 1.99], [0.74, 1.2, 2.02], OLIVE),
    b("knitting-band", [0.5, 1.1, 1.985], [0.53, 1.2, 2.025], "#F0A3C0"),
    b("needle-a", [0.74, 1.15, 1.98], [0.92, 1.17, 2.0], STEEL),
    b("needle-b", [0.74, 1.12, 1.98], [0.92, 1.14, 2.0], STEEL),
    b("ceiling-hole", [0.36, 2.79, 2.61], [0.64, 2.797, 2.89], "#3a2e26"),
    ...chain("lamp-cord", [0.5, 2.78, 2.75], [0.42, 0.98, 2.72], 12, 0.025, [INK]),
    b("lamp", [0.22, TABLE.top, 2.55], [0.54, TABLE.top + 0.2, 2.9], "#e6d7a8", { turn: 25 }),
    // Veto's paw on the toppling candle; the map under it alight.
    b("map", [-0.05, TABLE.top, 2.5], [1.25, TABLE.top + 0.005, 3.1], "#e8d9a8"),
    ...chain("candle", [1.12, TABLE.top + 0.03, 2.95], [0.98, TABLE.top + 0.17, 2.93], 5, 0.045, ["#f4efe2"]),
    b("candle-flame", [0.92, TABLE.top + 0.17, 2.9], [0.97, TABLE.top + 0.24, 2.95], "#f2a02c"),
    b("paw", [0.88, TABLE.top + 0.17, 2.92], [1.0, TABLE.top + 0.22, 2.97], INK),
    b("map-burn", [0.85, TABLE.top + 0.005, 2.72], [1.2, TABLE.top + 0.008, 3.05], "#3a2a1e"),
    ...[[0.9, 2.78], [1.02, 2.85], [1.12, 2.76], [0.95, 3.0], [1.1, 2.98]].map(([x, z], i) =>
      b(`map-flame-${i}`, [x - 0.03, TABLE.top + 0.008, z - 0.03], [x + 0.03, TABLE.top + 0.08 + (i % 2) * 0.05, z + 0.03], i % 2 ? "#f2a02c" : "#f6d24a")),
    // Hanne's roller bag behind her in the doorway, aeroplane sticker on its side.
    b("roller-bag", [3.5, 0, 2.62], [3.72, 0.55, 2.98], "#4a4f5a", { mark: "aeroplane" }),
    b("bag-handle", [3.59, 0.55, 2.76], [3.63, 0.98, 2.84], INK),
  ],
};

// ---- Chapter 3: the starter. Kitchen, then garden; the oven clock is in view. ----

const kitchenVantages = vantages([
  ["door", [0.9, 1.6, 0.2], [-1.0, 1.0, -1.3]],
  ["counter", [-0.6, 1.6, -0.3], [-1.7, 0.95, -1.8]],
  ["calendar", [1.5, 1.6, -1.75], [3.0, 1.4, -1.8]],
  ["window", [0.5, 1.6, -2.1], [-1.0, 1.05, 0.4]],
  ["hall", [4.4, 1.6, 0.0], [-1.0, 1.0, -1.6]],
]);

/** April, as the kitchen calendar shows it in week 3. Date nights are two stickers; Thursdays two single entries. */
const APRIL: Record<number, string> = {
  1: "{star}{acorn}", 2: "{yarn}{chilli}", 5: "{star}{mushroom}", 8: "{acorn}{leaf}", 9: "{skull}{lightning}",
  12: "{mushroom}{rainbow}", 15: "{lightning}{flame}", 16: "{flame}{aeroplane}", 19: "{mushroom}{skull}",
  22: "{aeroplane}{chilli}", 23: "{die}{yarn}",
};
const calendar = (): Prop => {
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = i + 1;
    return d % 7 === 4 ? `${d}\n{die} GAME PREP\n{chilli} KILN` : APRIL[d] ? `${d}\n${APRIL[d]}` : `${d}`;
  });
  return b("calendar", [2.95, 0.7, -2.95], [2.97, 2.15, -0.6], PAPER, {
    text: "APRIL 2024", cols: 7, cells: ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN", ...days],
  });
};

/** Words and sheets on the kitchen walls in 3: the bin rota, the calendar, the house agreements. */
const kitchenPapers = (): Prop[] => [
  b("bin-rota", [0.72, 1.1, -2.3], [1.48, 1.62, -2.29], PAPER, {
    text: "OKAFOR {star}\nRAGHUNATHAN {mushroom}\nVALE {skull}\nZHAO {leaf}", torn: true,
  }),
  calendar(),
  b("agreements", [1.7, 0.85, 0.44], [2.9, 2.15, 0.46], PAPER, {
    text: "HOUSE AGREEMENTS\n~~~~~~~~~~~~~~~~~\n~~~~~~~~~~~~~~\n~~~~~~~~~~~~~~~~~~~\n4. NEW CONNECTIONS ARE\nANNOUNCED AT HOUSE MEETING\n~~~~~~~~~~~~~~~~\n~~~~~~~~~~~~~~~~~~~\n7. NOBODY DATES THE LANDLORD\n~~~~~~~~~~~~~~~",
  }),
];

const m3: Moment = {
  id: "m3",
  item: "Cracked floor tile",
  cause: "dev",
  outside: "day",
  rooms: GROUND,
  vantages: kitchenVantages,
  start: "door",
  figures: [
    fig("mustard", [-0.2, 0, -1.3], 90),
    fig("teal", [-1.0, 0, -1.9], 270),
    fig("cat", [2.2, 0, -2.55], 0),
  ],
  props: [
    ...hallFixtures(),
    ...kitchenFixtures("6:40"),
    ...kitchenPapers(),
    // The jar in mid-air below Dev's open hands: lid on, empty, dry.
    b("jar", [0.07, 0.45, -1.39], [0.25, 0.68, -1.21], GLASS),
    b("jar-lid", [0.06, 0.68, -1.4], [0.26, 0.74, -1.2], STEEL),
    sticker("jar-sticker", [0.265, 0.71, -1.3], "mushroom", "x", 0.08),
    b("dev-hand-a", [0.04, 0.92, -1.52], [0.14, 0.97, -1.4], SKIN),
    b("dev-hand-b", [0.04, 0.92, -1.2], [0.14, 0.97, -1.08], SKIN),
    // Margo, in cream rubber gloves, spraying bleach on the paw prints.
    b("glove-a", [-1.17, 1.2, -1.8], [-1.11, 1.32, -1.7], CREAM),
    b("glove-b", [-1.17, 0.95, -2.1], [-1.11, 1.07, -2.0], CREAM),
    b("spray-bottle", [-1.24, 1.26, -1.8], [-1.17, 1.5, -1.68], "#f2f2f2"),
    ...chain("spray", [-1.3, 1.42, -1.75], [-1.68, 0.95, -1.9], 5, 0.04, ["#e8f2f4"]),
    b("flour-sack", [1.95, 0, -2.2], [2.45, 0.55, -1.95], "#efe9dc"),
    b("fruit-bowl", [-1.85, 0.9, -2.65], [-1.55, 1.0, -2.35], "#b07a4a"),
    ...([[-1.78, -2.55, "#e07a2a"], [-1.62, -2.45, "#c8322a"], [-1.7, -2.4, "#9bbf3a"]] as const).map(([x, z, c], i) =>
      b(`fruit-${i}`, [x - 0.04, 1.0, z - 0.04], [x + 0.04, 1.08, z + 0.04], c)),
    // Floury paw prints along the counter to the fruit bowl; floury sock prints from the counter out to the hall.
    ...Array.from({ length: 10 }, (_, i) => {
      const z = -0.3 - i * 0.2;
      const x = -1.7 + (i % 2 ? 0.05 : -0.05);
      return b(`paw-print-${i}`, [x - 0.025, 0.9, z - 0.025], [x + 0.025, 0.903, z + 0.025], FLOUR);
    }),
    ...Array.from({ length: 10 }, (_, i) => {
      const x = -1.2 + i * 0.5;
      const z = -1.0 + i * 0.1 + (i % 2 ? 0.09 : -0.09);
      return b(`sock-print-${i}`, [x - 0.12, 0, z - 0.045], [x + 0.12, 0.004, z + 0.045], FLOUR);
    }),
  ],
};

const m4: Moment = {
  id: "m4",
  item: "Scorched counter",
  cause: GUEST,
  outside: "night",
  rooms: GROUND,
  vantages: kitchenVantages,
  start: "door",
  figures: [
    fig("grey", [-1.05, 0, -1.2], 270, { dress: ["hood", "flour"] }),
    fig("yellow", [3.15, 0, 0.0], [-1.05, 0, -1.2]),
  ],
  props: [
    ...hallFixtures(),
    ...kitchenFixtures("3:10"),
    b("scorch", [-1.98, 0.9, -1.5], [-1.45, 0.904, -0.9], "#2a2018"),
    b("griddle", [-1.95, 0.904, -1.45], [-1.5, 0.94, -0.95], INK),
    b("pancakes", [-1.92, 0.9, -0.85], [-1.66, 1.55, -0.6], "#d9a95a"),
    // The same jar, scraped out, a crusted spatula in it; its lid beside it.
    b("jar", [-1.86, 0.9, -1.8], [-1.66, 1.15, -1.6], GLASS),
    b("jar-crust", [-1.84, 0.91, -1.78], [-1.68, 0.95, -1.62], "#a88a5a"),
    b("spatula", [-1.78, 0.95, -1.72], [-1.75, 1.38, -1.69], WOOD),
    b("spatula-blade", [-1.8, 0.95, -1.74], [-1.73, 1.06, -1.67], "#a88a5a"),
    b("jar-lid", [-1.66, 0.9, -2.26], [-1.63, 1.12, -2.04], STEEL, { mark: "mushroom" }),
    b("jules-hands", [2.96, 1.3, -0.09], [3.02, 1.42, 0.09], SKIN),
  ],
};

/** Wen's neat flowerbed: rows of seedlings, except where the hole is. */
const flowerbed = (): Prop[] => {
  const rows: Prop[] = [];
  for (let x = -1.3; x < 1.7; x += 0.3) {
    for (const z of [-4.4, -4.65, -4.9]) {
      if (x > 0.15 && x < 0.9) continue;
      rows.push(b(`seedling-${rows.length}`, [x - 0.05, 0.12, z - 0.05], [x + 0.05, 0.28, z + 0.05], PLANT));
    }
  }
  return [b("bed", [-1.5, 0, -5.1], [1.8, 0.12, -4.2], SOIL), ...rows];
};

const m5: Moment = {
  id: "m5",
  item: "Flowerbed dug up",
  cause: "tamsin",
  rooms: [...GROUND, ROOMS.garden, ROOMS.sunroom],
  vantages: vantages([
    ["lawn", [0.5, 1.6, -8.2], [0.5, 2.2, -3.5]],
    ["bed", [0.75, 0.7, -4.05], [0.45, 0.28, -4.6], 0.7],
    ["window", [-0.85, 1.6, -3.6], [-1.0, 1.05, 0.4]],
  ]),
  start: "lawn",
  figures: [
    fig("violet", [1.15, 0, -5.45], 270),
    fig("mustard", [0.45, 0, -5.45], 180),
    fig("green", [0.4, S2(0), -2.72], 0),
  ],
  props: [
    ...hallFixtures(),
    ...kitchenFixtures("8:15"),
    ...flowerbed(),
    b("hole", [0.3, 0.1, -4.9], [0.6, 0.125, -4.6], "#1e140c"),
    b("spoil", [0.62, 0.12, -4.95], [0.85, 0.22, -4.7], SOIL),
    // A lolly stick in the soil with a mushroom drawn on it.
    b("lolly-stick", [0.41, 0.1, -4.57], [0.49, 0.38, -4.56], "#e8d3a0", { mark: "mushroom" }),
    b("spade-handle", [1.2, 0.1, -4.86], [1.24, 1.0, -4.82], WOOD),
    b("spade-blade", [1.12, 0, -4.88], [1.32, 0.25, -4.84], STEEL),
    // Tamsin holds the umbrella over Dev, not herself.
    b("umbrella", [0.0, 1.95, -5.9], [0.9, 2.02, -5.0], INK),
    ...chain("umbrella-shaft", [0.98, 1.2, -5.45], [0.48, 1.95, -5.45], 7, 0.03, [INK]),
    // Upstairs: Wen at the sunroom window, palms on the glass.
    b("sunroom-sill", [-0.6, S2(0.75), -2.98], [1.6, S2(0.8), -2.75], WOOD),
    b("wen-hand-a", [0.12, S2(1.18), -2.98], [0.22, S2(1.3), -2.94], SKIN),
    b("wen-hand-b", [0.58, S2(1.18), -2.98], [0.68, S2(1.3), -2.94], SKIN),
  ],
};

/** Height on the upper storey. */
function S2(y: number): number {
  return ROOMS.sunroom.y + y;
}

export const deposit: Game = {
  title: "Return of the Security Deposit",
  people: [
    { id: "margo", name: "M. Okafor", movedIn: "1 Aug 2015" },
    { id: "bart", name: "B. Lindqvist", movedIn: "1 Aug 2015" },
    { id: "dev", name: "D. Raghunathan", movedIn: "14 Mar 2017" },
    { id: "kemi", name: "K. Adeyemi", movedIn: "9 Sep 2018" },
    { id: "remi", name: "R. Adeyemi", movedIn: "9 Sep 2018" },
    { id: "tamsin", name: "T. Vale", movedIn: "2 Feb 2020" },
    { id: "nacho", name: "I. Beltrán", movedIn: "15 Aug 2020" },
    { id: "fitz", name: "T. Marchetti", movedIn: "3 Jan 2021" },
    { id: "saoirse", name: "S. Quinn", movedIn: "12 Sep 2022" },
    { id: "hanne", name: "J. Brandt", movedIn: "5 Jun 2023" },
    { id: "wen", name: "M. Zhao", movedIn: "20 Jan 2024" },
    { id: "jules", name: "J. Abernathy", movedIn: "6 Apr 2024" },
  ],
  faces,
  // Week 0 is the weekend of 6 April 2024; the later chapters are on the checklist but not yet built.
  chapters: [
    { id: "c1", date: "6 Apr 2024", items: [m1, m2] },
    { id: "c2", date: "20 Apr 2024", items: [g1, g2] },
    { id: "c3", date: "29 Apr 2024", items: [m3, m4, m5] },
    {
      id: "c4", date: "4 to 24 May 2024", items: [
        { id: "m6", item: "Torn screen, back door", cause: PET },
        { id: "m7", item: "Wine stain, living room carpet", cause: "wen" },
        { id: "m8", item: "Drag marks, upstairs hall floor", cause: "margo" },
        { id: "m9", item: "Basement door off its hinges", cause: "saoirse" },
      ],
    },
    {
      id: "c5", date: "25 May 2024", items: [
        { id: "m10", item: "Pergola burnt", cause: GUEST },
        { id: "m10a", item: "Shed door off its hinges", cause: "remi" },
        { id: "m11", item: "Side fence flattened", cause: "jules" },
        { id: "m12", item: "Cracked pane, dining room door", cause: "kemi" },
      ],
    },
    { id: "c6", date: "8 Jun 2024", items: [{ id: "m13", item: "Wardrobe abandoned, front lawn", cause: "jules" }] },
    { id: "ep", date: "10 Jun 2024", epilogue: true, items: [{ id: "m14", item: "Drill holes, basement wall", cause: "nacho" }] },
  ],
  scheduleC: {
    rows: 14,
    alleged: { pair: ["bart", "jules"], note: "alleged in tenant's notice to quit" },
    // HOWS: 0 box, 1 mattress, 2 handed back, 3 bin bag, 4 kicked door, 5 ring, 6 gift.
    truth: [
      { pair: ["margo", "bart"], kind: "married", endedBy: "margo", how: 1 },
      { pair: ["margo", "dev"], kind: "partners" },
      { pair: ["bart", "wen"], kind: "partners", endedBy: "wen", how: 2 },
      { pair: ["dev", "tamsin"], kind: "partners" },
      { pair: ["dev", "jules"], kind: "partners", endedBy: "dev", how: 0 },
      { pair: ["tamsin", "nacho"], kind: "partners", endedBy: "tamsin", how: 3 },
      { pair: ["nacho", "saoirse"], kind: "partners", endedBy: "saoirse", how: 4 },
      { pair: ["saoirse", "hanne"], kind: "partners" },
      { pair: ["hanne", "kemi"], kind: "partners", endedBy: "hanne", how: 2 },
      { pair: ["kemi", "remi"], kind: "married", endedBy: "remi", how: 5 },
      { pair: ["remi", "fitz"], kind: "partners", endedBy: "remi", how: 6 },
      { pair: ["kemi", "fitz"], kind: "undeclared" },
      { pair: ["margo", "wen"], kind: "partners" },
    ],
  },
  households: [["margo", "wen"], ["bart", "jules"], ["dev", "tamsin"], ["hanne", "remi", "saoirse"], ["kemi", "fitz"], ["nacho"]],
  closing: [
    { id: "lessor", question: "Lessor or lessor's agent resident at the property", answer: ["nacho"] },
    { id: "admitted", question: "Unauthorised occupant admitted by", answer: ["jules"] },
    { id: "breach", question: "Tenants in breach of house agreement 7 (two)", answer: ["tamsin", "saoirse"] },
  ],
};
