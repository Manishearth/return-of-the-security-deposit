import { GUEST, PET, type Face, type Game, type Moment, type Prop, type Vec3 } from "./types";
import {
  CREAM, FLOUR, GLASS, GROUND, INK, PAPER, PLANT, ROOMS, SKIN, SOIL, STEEL, WOOD,
  b, chain, chair, fig, hallFixtures, kitchenFixtures, post, tread, vantages,
} from "./house";

// First playable slice of docs/design.md (draft 3): chapters 1 to 3, moments
// 1, 2, G1, G2, 3, 4 and 5, grey-boxed. Heights, colours and cues follow
// docs/art-brief.md (Margo = 1.82 m).

const PIP_GREY = "#8E8C88";
const OLIVE = "#585A20";
const WARDROBE = "#9b7b55";

const faces: Face[] = [
  { id: "teal", person: "margo", color: "#1B6B72", height: 1.82, width: 0.5, cues: ["wrap", "ribs"] },
  { id: "rust", person: "bart", color: "#8C3B1B", height: 1.75, width: 0.66, cues: ["beard", "bib"] },
  { id: "mustard", person: "dev", color: "#CC9416", height: 1.73, width: 0.5, cues: ["bun", "glasses", "apron"] },
  { id: "stripes", person: "kemi", color: INK, accent: "#EFE3C8", height: 1.86, width: 0.5, cues: ["puff", "stripes"] },
  { id: "pink", person: "remi", color: "#F0A3C0", height: 1.58, width: 0.6, cues: ["cap", "round", "dots"] },
  { id: "violet", person: "tamsin", color: "#7B57B8", height: 1.53, width: 0.48, cues: ["buzz", "print"] },
  { id: "navy", person: "nacho", color: "#1D2A50", height: 1.78, width: 0.42, cues: ["shaggy", "headphones", "topstitch"] },
  { id: "olive", person: "fitz", color: OLIVE, height: 1.58, width: 0.54, cues: ["long", "cloak"] },
  { id: "red", person: "saoirse", color: "#D63B3B", height: 1.64, width: 0.48, cues: ["braid", "piping"] },
  { id: "sky", person: "hanne", color: "#93C6EE", height: 1.71, width: 0.48, cues: ["pillbox", "neckscarf"] },
  { id: "green", person: "wen", color: "#3E9A4A", height: 1.38, width: 0.54, cues: ["bob", "zigzag"] },
  { id: "yellow", person: "jules", color: "#F6D93F", height: 1.57, width: 0.46, cues: ["helmet", "toggles"] },
  { id: "grey", person: GUEST, color: PIP_GREY, height: 1.49, width: 0.44, cues: ["hood"] },
  { id: "cat", person: PET, color: INK, height: 0.44, width: 0.72, cues: [], cat: true },
  { id: "charcoal", person: "firefighter", color: "#3B3833", height: 1.76, width: 0.6, cues: ["firehelmet", "bands"] },
];

// Game night. Seven players, seven characters; the roster on the fridge maps
// character to food-label nickname and is signed by the DM.
const SHEETS: Record<string, string> = {
  green: "FERNWHISTLE", olive: "THE ABBOT", stripes: "VESPER",
  yellow: "MOTH", mustard: "SIR CRUMPET", pink: "TOBIAS", violet: "KRAGG",
};
const ROSTER = [
  "PARTY", "KRAGG - TAZ", "VESPER - KEMI", "SIR CRUMPET - DEV", "THE ABBOT - FITZ",
  "MOTH - JULES", "TOBIAS - REMI", "FERNWHISTLE - WEN", "", "DM: FITZ",
].join("\n");

// ---- Chapter 1: move-in. Front hall and pantry room. ----

/** WELCOME JULES, the post at the foot of the stairs, and the gouge (from moment 1 on). */
const moveInDressing = (): Prop[] => [
  ...hallFixtures(),
  ...kitchenFixtures("11:20"),
  b("banner", [3.08, 2.05, 5.21], [4.45, 2.55, 5.24], PAPER, { text: "WELCOME JULES" }),
  ...post("post-brandt", 4.45, 0, 9.55, ["H. BRANDT"], 7),
  ...post("post-adeyemi", 4.85, 0, 9.55, ["K. ADEYEMI", "R. ADEYEMI"]),
  ...post("post-abernathy", 4.05, 0, 9.8, ["J. ABERNATHY"], 1),
  b("gouge", [3.04, 0.72, 8.55], [3.07, 0.98, 8.95], "#5a4636"),
];

const PANTRY_DOOR: Vec3 = [3, 0, 6.6];

const m1: Moment = {
  id: "m1",
  item: "Gouge, front hall wall",
  cause: "nacho",
  rooms: GROUND,
  vantages: vantages([
    ["porch", [4.1, 1.6, 11.0], [3.9, 1.0, 7.0]],
    ["north", [4.7, 1.6, 0.8], [3.9, 1.0, 7.0]],
    ["landing", [4.6, S2(1.6), 4.95], [3.8, 0.6, 8.5]],
    ["pantry", [1.3, 1.6, 6.6], [3.6, 1.1, 7.2]],
  ]),
  start: "porch",
  figures: [
    fig("rust", [3.75, 0, 6.5], [3.0, 0, 5.7]),
    fig("navy", [3.75, 0, 9.2], PANTRY_DOOR, { sitting: true }),
    fig("yellow", [3.5, 0, 5.45], [3.7, 0, 7.8]),
    fig("mustard", [4.15, 0, 5.25], [4.0, 0, 7.8]),
    fig("teal", [4.2, 0, 3.9], 180),
    fig("pink", [5.0, tread(7.7), 7.7], 180, { sitting: true, scarf: 0.06 }),
    fig("stripes", [3.75, 0, -2.2], 180),
    fig("olive", [3.25, 0, 9.85], 0),
    fig("violet", [3.3, S2(0), 4.85], 90),
    fig("red", [3.9, S2(0), 3.75], 160),
    fig("green", [3.3, 0, 2.6], 90),
  ],
  props: [
    ...moveInDressing(),
    // Carried on its back, front end towards the pantry room door; the rear corner is in the plaster.
    b("wardrobe", [3.18, 0.58, 6.9], [4.18, 1.13, 8.8], WARDROBE, { turn: 8 }),
    b("wardrobe-seam", [3.66, 1.13, 6.95], [3.7, 1.14, 8.75], "#5a4636", { turn: 8 }),
    b("sock", [3.62, 1.13, 7.55], [3.72, 1.18, 7.85], PIP_GREY),
    b("dev-arm", [3.55, 1.3, 5.3], [4.1, 1.38, 5.36], "#CC9416"),
    b("binder", [4.0, 1.12, 3.95], [4.42, 1.15, 4.25], CREAM, { text: "LEASE" }),
    b("tamsin-box", [3.35, S2(0.7), 4.55], [3.6, S2(1.0), 4.85], "#b58a5a"),
    b("saoirse-box", [3.75, S2(0.8), 3.8], [4.05, S2(1.05), 4.05], "#b58a5a"),
    b("wen-pot", [3.45, 0.75, 2.45], [3.65, 0.95, 2.75], "#a0522d"),
    b("wen-plant", [3.4, 0.95, 2.35], [3.7, 1.45, 2.85], PLANT),
  ],
};

/** The wardrobe standing in the hall against the pantry room doorway, wider than it. The back has a gap. */
const wardrobeInDoorway = (): Prop[] => {
  const [x0, x1, z0, z1, h] = [3.12, 3.72, 5.95, 7.25, 1.95];
  const w = (id: string, a: Vec3, c: Vec3, color = WARDROBE): Prop => b(`wardrobe-${id}`, a, c, color);
  return [
    w("n", [x0, 0, z0], [x1, h, z0 + 0.03]),
    w("s", [x0, 0, z1 - 0.03], [x1, h, z1]),
    w("top", [x0, h - 0.03, z0], [x1, h, z1]),
    w("base", [x0, 0, z0], [x1, 0.08, z1]),
    w("door-a", [x1 - 0.03, 0.05, z0 + 0.03], [x1, h - 0.05, 6.59]),
    w("door-b", [x1 - 0.03, 0.05, 6.61], [x1, h - 0.05, z1 - 0.03]),
    w("back-a", [x0, 0.08, z0], [x0 + 0.02, h - 0.03, 6.5]),
    w("back-b", [x0, 0.08, 6.7], [x0 + 0.02, h - 0.03, z1]),
    // Inside, seen only through the gap in the back: a bundled sleeping bag with a grey hood, and a torch.
    w("sleeping-bag", [3.25, 0.08, 6.4], [3.6, 1.15, 6.8], "#3f5a48"),
    w("hood", [3.28, 1.15, 6.47], [3.52, 1.36, 6.73], PIP_GREY),
    w("torch", [3.15, 0.08, 6.48], [3.24, 0.16, 6.72], "#d8a030"),
  ];
};

const m2: Moment = {
  id: "m2",
  item: "Door frame sawn, pantry room",
  cause: "bart",
  rooms: GROUND,
  vantages: vantages([
    ["hall", [4.7, 1.6, 8.7], [3.5, 1.0, 6.4]],
    ["north", [4.0, 1.6, 4.3], [3.3, 0.9, 6.0]],
    ["porch", [4.1, 1.6, 11.0], [3.6, 1.0, 6.6]],
    ["pantry", [1.3, 1.6, 6.6], [3.12, 1.0, 6.6]],
  ]),
  start: "hall",
  figures: [
    fig("rust", [3.55, 0, 5.5], [3.05, 0, 5.98], { sitting: true }),
    fig("yellow", [4.2, 0, 6.6], [3.55, 0, 5.5]),
  ],
  props: [
    ...moveInDressing(),
    ...wardrobeInDoorway(),
    b("jules-hand", [3.72, 1.05, 6.5], [3.78, 1.13, 6.62], SKIN),
    b("saw-notch", [3.03, 0.66, 5.9], [3.11, 0.72, 6.0], "#3a2a1e"),
    b("saw-blade", [3.06, 0.62, 5.62], [3.08, 0.74, 6.0], STEEL),
    b("saw-handle", [3.04, 0.6, 5.48], [3.11, 0.78, 5.62], WOOD),
    b("sawdust", [3.1, 0, 5.7], [3.45, 0.03, 6.0], "#e2cf9e"),
  ],
};

// ---- Chapter 2: game night. Dining room, with the fridge through the kitchen door. ----

const TABLE = { x0: -0.7, x1: 1.7, z0: 2.25, z1: 3.25, top: 0.76 };
const NORTH = 2.09; // seat centres, chairs tucked under the long sides
const SOUTH = 3.41;
const WEST = -0.86;
const CENTRE: Vec3 = [0.5, 0, 2.75];
const HANNE: Vec3 = [3.3, 0, 2.45];

/**
 * Cloth to the floor on three sides; the east end drop stops at knee height,
 * so only a crouch at that end sees under the table.
 */
const table = (): Prop[] => {
  const { x0, x1, z0, z1, top } = TABLE;
  const cloth = "#e8e0cc";
  return [
    b("table-top", [x0, top - 0.04, z0], [x1, top, z1], cloth),
    b("cloth-n", [x0, 0.05, z0 - 0.02], [x1, top - 0.04, z0], cloth),
    b("cloth-s", [x0, 0.05, z1], [x1, top - 0.04, z1 + 0.02], cloth),
    b("cloth-w", [x0 - 0.02, 0.05, z0 - 0.02], [x0, top - 0.04, z1 + 0.02], cloth),
    b("cloth-e", [x1, 0.4, z0 - 0.02], [x1 + 0.02, top - 0.04, z1 + 0.02], cloth),
    ...[[x0 + 0.05, z0 + 0.05], [x1 - 0.09, z0 + 0.05], [x0 + 0.05, z1 - 0.09], [x1 - 0.09, z1 - 0.09]].map(([x, z], i) =>
      b(`table-leg${i}`, [x, 0, z], [x + 0.04, top - 0.04, z + 0.04], WOOD)),
    b("map", [-0.05, top, 2.5], [1.25, top + 0.005, 3.1], "#e8d9a8"),
    b("game-screen", [0.15, top, 2.32], [0.85, top + 0.3, 2.35], "#a8845a"),
  ];
};

/** Seven chairs with character sheets on their backs; Kemi's, opposite Fitz's, can be pushed back. */
const gameChairs = (kemiZ: number): Prop[] => [
  ...chair("chair-wen", -0.2, NORTH, 0, SHEETS.green),
  ...chair("chair-fitz", 0.5, NORTH, 0, SHEETS.olive),
  ...chair("chair-dev", 1.2, NORTH, 0, SHEETS.mustard),
  ...chair("chair-jules", -0.2, SOUTH, 2, SHEETS.yellow),
  ...chair("chair-kemi", 0.5, kemiZ, 2, SHEETS.stripes),
  ...chair("chair-remi", 1.2, SOUTH, 2, SHEETS.pink),
  ...chair("chair-tamsin", WEST, 2.75, 3, SHEETS.violet),
];

const gameNight = (kemiZ: number): Prop[] => [
  ...hallFixtures(),
  ...kitchenFixtures("9:47", ROSTER),
  ...table(),
  ...gameChairs(kemiZ),
];

const gameVantages = vantages([
  ["door", [4.2, 1.6, 3.0], [0.5, 1.0, 2.75]],
  ["north", [0.5, 1.6, 1.0], [0.5, 0.8, 2.6]],
  ["south", [0.5, 1.6, 4.55], [0.5, 0.8, 2.9]],
  ["west", [-1.75, 1.6, 2.75], [0.5, 0.3, 2.75]],
  ["east", [2.3, 1.6, 3.5], [3.2, 0.7, 2.95]],
  ["kitchen", [1.1, 1.6, 0.35], [1.1, 1.1, -2.3]],
  // Crouched at the table end: the only place that sees under the cloth.
  ["low", [2.5, 0.3, 2.75], [0.5, 0.3, 2.75], 0.3],
]);

/** Seated players who stay put across G1 and G2, turned to `look` (the table centre, then the fallen lamp). */
const players = (look: Vec3) => [
  fig("green", [-0.2, 0.46, NORTH], look, { sitting: true }),
  fig("yellow", [-0.2, 0.46, SOUTH], look, { sitting: true }),
  fig("mustard", [1.2, 0.46, NORTH], look, { sitting: true }),
  fig("violet", [WEST, 0.46, 2.75], look, { sitting: true }),
];

const g1: Moment = {
  id: "g1",
  item: "Ceiling light pulled down, dining room",
  cause: "fitz",
  rooms: GROUND,
  vantages: gameVantages,
  start: "door",
  figures: [
    fig("olive", [0.5, 0.46, 2.05], 180),
    fig("stripes", [0.5, 0.46, SOUTH], [0.5, 0, NORTH], { sitting: true }),
    fig("pink", [1.2, 0.46, SOUTH], CENTRE, { sitting: true, scarf: 0.3 }),
    ...players(CENTRE),
  ],
  props: [
    ...gameNight(SOUTH),
    b("candle", [1.3, TABLE.top, 2.7], [1.36, TABLE.top + 0.2, 2.76], "#f4efe2"),
    b("candle-flame", [1.31, TABLE.top + 0.2, 2.71], [1.35, TABLE.top + 0.27, 2.75], "#f2a02c"),
    // The pendant lamp, dragged towards Fitz by the hem of his gown, coming out of the ceiling.
    b("ceiling-crack", [0.3, 2.792, 2.58], [0.7, 2.797, 2.92], "#7a6a5a"),
    b("ceiling-rose", [0.42, 2.72, 2.67], [0.58, 2.8, 2.83], "#ddd6c8"),
    ...chain("lamp-cord", [0.5, 2.72, 2.72], [0.5, 2.12, 2.42], 7, 0.025, [INK]),
    b("lamp", [0.36, 1.92, 2.28], [0.64, 2.12, 2.52], "#e6d7a8"),
    ...chain("fitz-hem", [0.62, 1.55, 2.1], [0.56, 1.95, 2.3], 5, 0.07, [OLIVE, OLIVE, CREAM]),
    ...chain("fitz-arm", [0.75, 1.75, 2.06], [0.95, 2.15, 2.12], 4, 0.06, [OLIVE]),
    // Under the table, seen only from the low vantage: Kemi's striped leg reaching across to Fitz's chair rung.
    b("kemi-leg", [0.46, 0.26, 2.27], [0.54, 0.34, 3.2], INK),
    ...chain("kemi-stripe", [0.5, 0.3, 2.45], [0.5, 0.3, 3.05], 4, 0.1, [CREAM]),
  ],
};

const LAMP_DOWN: Vec3 = [0.38, 0, 2.72];

const g2: Moment = {
  id: "g2",
  item: "Burn, dining table",
  cause: PET,
  rooms: GROUND,
  vantages: gameVantages,
  start: "door",
  figures: [
    fig("olive", [0.5, 0.46, 2.05], 180, { sitting: true }),
    fig("stripes", [1.65, 0, 1.6], HANNE),
    fig("pink", [1.2, 0.46, SOUTH], [0.5, 0, 2.05], { sitting: true, scarf: 0.3 }),
    ...players(LAMP_DOWN),
    fig("sky", HANNE, 270),
    fig("cat", [1.5, TABLE.top, 2.95], 100),
  ],
  props: [
    ...gameNight(SOUTH + 0.3),
    b("ceiling-hole", [0.36, 2.79, 2.61], [0.64, 2.797, 2.89], "#3a2e26"),
    ...chain("lamp-cord", [0.5, 2.78, 2.75], [0.42, 0.98, 2.72], 12, 0.025, [INK]),
    b("lamp", [0.22, TABLE.top, 2.55], [0.54, TABLE.top + 0.2, 2.9], "#e6d7a8", { turn: 25 }),
    b("candle", [0.95, TABLE.top + 0.005, 2.72], [1.17, TABLE.top + 0.065, 2.78], "#f4efe2"),
    b("candle-flame", [0.9, TABLE.top + 0.01, 2.72], [0.95, TABLE.top + 0.08, 2.78], "#f2a02c"),
    b("burn", [0.95, TABLE.top + 0.005, 2.62], [1.25, TABLE.top + 0.008, 2.95], "#3a2a1e"),
    // Hanne's roller bag behind her in the doorway, crew tag on the handle facing into the room.
    b("roller-bag", [3.22, 0, 2.72], [3.56, 0.55, 3.04], "#93C6EE"),
    b("bag-handle", [3.37, 0.55, 2.76], [3.41, 0.98, 3.0], INK),
    b("crew-tag", [3.17, 0.58, 2.74], [3.18, 0.9, 3.08], CREAM, { text: "H. BRANDT\nCABIN CREW" }),
  ],
};

// ---- Chapter 3: the starter. Kitchen, then garden; the oven clock is in view. ----

const kitchenVantages = vantages([
  ["door", [0.9, 1.6, 0.2], [-1.0, 1.0, -1.3]],
  ["counter", [-0.9, 1.6, -2.7], [-1.7, 0.95, -1.6]],
  ["window", [0.5, 1.6, -2.1], [-1.0, 1.05, 0.4]],
  ["hall", [4.6, 1.6, -0.2], [-1.0, 1.0, -1.6]],
]);

const SCORCH = b("scorch", [-1.98, 0.9, -1.8], [-1.45, 0.904, -1.2], "#2a2018");

const m3: Moment = {
  id: "m3",
  item: "Scorched counter, kitchen",
  cause: GUEST,
  rooms: GROUND,
  vantages: kitchenVantages,
  start: "door",
  figures: [
    fig("grey", [-1.05, 0, -1.2], 300),
    fig("yellow", [3.15, 0, -1.1], [-1.05, 0, -1.2]),
  ],
  props: [
    ...hallFixtures(),
    ...kitchenFixtures("3:10", ROSTER),
    SCORCH,
    b("griddle", [-1.95, 0.904, -1.75], [-1.5, 0.94, -1.25], INK),
    b("pancakes", [-1.92, 0.9, -1.15], [-1.66, 1.5, -0.9], "#d9a95a"),
    b("jar", [-1.86, 0.9, -2.35], [-1.68, 1.08, -2.17], GLASS),
    b("jar-lid", [-1.88, 1.08, -2.37], [-1.66, 1.1, -2.15], STEEL, { mark: "mushroom" }),
    b("jules-hands", [3.0, 1.3, -1.2], [3.07, 1.4, -1.0], SKIN),
  ],
};

/** Floor tile cracked by the jar (from 4 on). */
const crackedTile = (): Prop[] => [
  b("tile", [-0.55, 0, -1.4], [-0.15, 0.003, -1.0], "#bfae90"),
  b("crack-a", [-0.5, 0.003, -1.22], [-0.2, 0.005, -1.2], INK),
  b("crack-b", [-0.36, 0.003, -1.38], [-0.34, 0.005, -1.05], INK),
];

const m4: Moment = {
  id: "m4",
  item: "Cracked floor tile, kitchen",
  cause: "dev",
  rooms: GROUND,
  vantages: kitchenVantages,
  start: "door",
  figures: [
    fig("mustard", [-0.3, 0, -1.2], 90),
    fig("teal", [-0.95, 0, -1.55], 270),
    fig("cat", [-1.7, 0.9, -0.7], 0),
  ],
  props: [
    ...hallFixtures(),
    ...kitchenFixtures("6:40", ROSTER),
    SCORCH,
    ...crackedTile(),
    // The jar in pieces, clean inside; nothing spilled.
    ...[[-0.1, -1.35], [0.05, -1.1], [-0.15, -0.95], [0.1, -1.4], [-0.05, -1.2]].map(([x, z], i) =>
      b(`shard-${i}`, [x, 0, z], [x + 0.05 + (i % 2) * 0.03, 0.03, z + 0.06], GLASS, { turn: i * 37 })),
    b("jar-lid", [-0.12, 0, -0.85], [0.1, 0.02, -0.63], STEEL, { mark: "mushroom" }),
    // Margo: cream rubber gloves, bleach raised.
    b("glove-a", [-1.02, 1.28, -1.72], [-0.97, 1.4, -1.62], CREAM),
    b("glove-b", [-1.02, 0.95, -1.42], [-0.97, 1.07, -1.32], CREAM),
    b("bleach", [-1.09, 1.3, -1.72], [-1.03, 1.56, -1.58], "#f2f2f2", { text: "BLEACH" }),
    b("flour-sack", [-1.95, 0.9, -0.5], [-1.65, 1.45, 0.05], "#efe9dc", { text: "D. RAGHUNATHAN" }),
    b("flour-spill", [-1.65, 0.9, -0.5], [-1.45, 0.903, -0.2], FLOUR),
    b("paw-a", [-1.78, 0.9, -0.62], [-1.73, 0.93, -0.57], FLOUR),
    b("paw-b", [-1.67, 0.9, -0.62], [-1.62, 0.93, -0.57], FLOUR),
    b("fruit-bowl", [-1.85, 0.9, -2.65], [-1.55, 1.0, -2.35], "#b07a4a"),
    ...([[-1.78, -2.55, "#e07a2a"], [-1.62, -2.45, "#c8322a"], [-1.7, -2.4, "#9bbf3a"]] as const).map(([x, z, c], i) =>
      b(`fruit-${i}`, [x - 0.04, 1.0, z - 0.04], [x + 0.04, 1.08, z + 0.04], c)),
    // Floury paw prints along the counter to the fruit bowl; floury sock prints across the floor to the hall.
    ...Array.from({ length: 8 }, (_, i) => {
      const z = -0.85 - i * 0.19;
      const x = -1.7 + (i % 2 ? 0.05 : -0.05);
      return b(`paw-print-${i}`, [x - 0.025, 0.9, z - 0.025], [x + 0.025, 0.902, z + 0.025], FLOUR);
    }),
    ...Array.from({ length: 9 }, (_, i) => {
      const x = -1.1 + i * 0.5;
      const z = -1.75 + i * 0.07 + (i % 2 ? 0.09 : -0.09);
      return b(`sock-print-${i}`, [x - 0.12, 0, z - 0.045], [x + 0.12, 0.004, z + 0.045], FLOUR);
    }),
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
  item: "Flowerbed dug up, garden",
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
    ...kitchenFixtures("8:15", ROSTER),
    SCORCH,
    ...crackedTile(),
    ...flowerbed(),
    b("hole", [0.3, 0.1, -4.9], [0.6, 0.125, -4.6], "#1e140c"),
    b("spoil", [0.62, 0.12, -4.95], [0.85, 0.22, -4.7], SOIL),
    b("headstone", [0.37, 0.12, -4.57], [0.53, 0.44, -4.55], "#e8d3a0", { mark: "mushroom" }),
    b("spade-handle", [1.2, 0.1, -4.86], [1.24, 1.0, -4.82], WOOD),
    b("spade-blade", [1.12, 0, -4.88], [1.32, 0.25, -4.84], STEEL),
    // Tamsin holds the umbrella over Dev, not herself.
    b("umbrella", [0.0, 1.95, -5.9], [0.9, 2.02, -5.0], INK),
    ...chain("umbrella-shaft", [0.98, 1.2, -5.45], [0.48, 1.95, -5.45], 7, 0.03, [INK]),
    // Upstairs: Wen at the sunroom window, palms on the glass, a seed tray on the sill.
    b("sunroom-sill", [-0.6, S2(0.75), -2.98], [1.6, S2(0.8), -2.75], WOOD),
    b("seed-tray", [0.8, S2(0.8), -2.95], [1.3, S2(0.86), -2.75], "#7a5a3a"),
    ...[0.9, 1.05, 1.2].map((x, i) => b(`seed-${i}`, [x - 0.03, S2(0.86), -2.88], [x + 0.03, S2(0.94), -2.82], PLANT)),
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
    { id: "margo", name: "M. Okafor", movedIn: 1 },
    { id: "bart", name: "B. Lindqvist", movedIn: 1 },
    { id: "dev", name: "D. Raghunathan", movedIn: 3 },
    { id: "kemi", name: "K. Adeyemi", movedIn: 4 },
    { id: "remi", name: "R. Adeyemi", movedIn: 4 },
    { id: "tamsin", name: "T. Vale", movedIn: 6 },
    { id: "nacho", name: "I. Beltrán", movedIn: 7 },
    { id: "fitz", name: "F. Marchetti", movedIn: 8 },
    { id: "saoirse", name: "S. Quinn", movedIn: 9 },
    { id: "hanne", name: "H. Brandt", movedIn: 10 },
    { id: "wen", name: "W. Zhao", movedIn: 11 },
    { id: "jules", name: "J. Abernathy", movedIn: 12 },
  ],
  faces,
  chapters: [
    { id: "c1", moments: [m1, m2] },
    { id: "c2", moments: [g1, g2] },
    { id: "c3", moments: [m3, m4, m5] },
  ],
  households: [["margo", "wen"], ["bart", "jules"], ["dev", "tamsin"], ["hanne", "remi", "saoirse"], ["kemi", "fitz"], ["nacho"]],
  closing: [
    { id: "lessor", question: "Lessor or lessor's agent resident at the property", answer: "nacho" },
    { id: "admitted", question: "Unauthorised occupant admitted by", answer: "jules" },
  ],
};
