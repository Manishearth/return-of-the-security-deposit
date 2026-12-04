import type { DamageSpot, House, Prop, Vec3 } from "./types";
import { BASEMENT, GLASS, HOUSE, PAPER, S, SAWDUST, SOIL, STEEL, WOOD, b, houseFixtures, pergola } from "./house";

// The house as the inspector finds it, a week after everyone left (docs/
// house-plan.md, "The empty house as evidence"). Nobody is in it. The
// seventeen damage items are where each happened, each with the inspector's
// paper tag. Safe to show: pale rectangles where the two wedding photographs
// hung, twelve empty hooks, the clean mattress-shaped patch, the scorched
// pergola, sawdust in the basement, the hole in the flowerbed with its lolly
// stick, one mug in the drying rack. Never shown: a sticker, a name, the
// calendar (four drawing-pin holes where it hung).

/** The instruction letter: three printed lines, and nothing else. */
export const LETTER = [
  "Re: 12 Halfpenny Lane, the whole house.",
  "Instruction: move-out inspection.",
  "Return of deposit is subject to Schedules A to E.",
];

const MANILA = "#e3cc96";
const CHAR = "#241c16";
const BRICK = "#9a6a52";

/** The inspector's tag: a manila label on a string, hanging from `top`, its face across `axis`. */
function tag(item: string, top: Vec3, axis: "x" | "z"): Prop[] {
  const [x, y, z] = top;
  const [hx, hz] = axis === "x" ? [0.003, 0.035] : [0.035, 0.003];
  return [
    b(`tag-string-${item}`, [x - 0.002, y - 0.07, z - 0.002], [x + 0.002, y, z + 0.002], "#d8d0c0", { damage: item }),
    b(`tag-${item}`, [x - hx, y - 0.16, z - hz], [x + hx, y - 0.07, z + hz], MANILA, { damage: item, tag: true }),
  ];
}

/** A tag lying flat on a floor or counter. */
const flatTag = (item: string, at: Vec3, turn = 0): Prop =>
  ({ id: `tag-${item}`, position: [at[0], at[1] + 0.002, at[2]], size: [0.07, 0.004, 0.1], color: MANILA, turn, damage: item, tag: true });

/** A touch area: invisible, never in the way. */
const hit = (item: string, centre: Vec3, size: Vec3): Prop =>
  ({ id: `hit-${item}`, position: centre, size, damage: item, hit: true, solid: false });

const dmg = (item: string, a: Vec3, c: Vec3, color: string, more: Partial<Prop> = {}): Prop =>
  b(`${item}-${Math.round(a[0] * 100)}-${Math.round(a[1] * 100)}-${Math.round(a[2] * 100)}`, a, c, color, { damage: item, ...more });

const y = (h: number): number => BASEMENT + h;

// ---- the damage, item by item ----

const damage: Prop[] = [
  // 1. The gouge in the hall wall, just inside the front door; plaster dust under it.
  dmg("m1", [3.04, 0.72, 8.55], [3.07, 0.98, 8.95], "#5a4636"),
  dmg("m1", [3.05, 0.78, 8.6], [3.075, 0.92, 8.9], "#3e3026"),
  dmg("m1", [3.05, 0, 8.55], [3.25, 0.008, 8.95], "#e8e0d0"),
  ...tag("m1", [3.08, 1.12, 8.75], "x"),
  hit("m1", [3.15, 0.85, 8.75], [0.3, 0.7, 0.75]),
  // 2. The pantry room's door frame, sawn through near the bottom.
  dmg("m2", [3.03, 0.66, 5.9], [3.11, 0.72, 6.0], "#3a2a1e"),
  dmg("m2", [3.1, 0, 5.75], [3.35, 0.006, 6.05], SAWDUST),
  ...tag("m2", [3.12, 0.95, 5.95], "x"),
  hit("m2", [3.12, 0.6, 5.95], [0.3, 1.2, 0.4]),
  // G1. The dining room ceiling: the rose torn out, wires hanging.
  dmg("g1", [0.36, 2.79, 2.61], [0.64, 2.797, 2.89], "#3a2e26"),
  dmg("g1", [0.3, 2.792, 2.58], [0.7, 2.796, 2.92], "#7a6a5a"),
  dmg("g1", [0.49, 2.45, 2.74], [0.51, 2.79, 2.76], "#2a2420"),
  dmg("g1", [0.52, 2.55, 2.71], [0.54, 2.79, 2.73], "#8a3020"),
  ...tag("g1", [0.5, 2.45, 2.75], "z"),
  hit("g1", [0.5, 2.5, 2.75], [0.6, 0.6, 0.6]),
  // G2. The table, two doors on trestles, with a burn on its top.
  b("table-top-a", [-0.7, 0.72, 2.25], [0.5, 0.76, 3.25], "#e8e0cc"),
  b("table-top-b", [0.5, 0.72, 2.25], [1.7, 0.76, 3.25], "#e4dcc6"),
  ...[-0.5, 0.5, 1.5].flatMap((x, i) => [
    b(`trestle-a-${i}`, [x - 0.03, 0, 2.3], [x + 0.03, 0.72, 2.36], WOOD),
    b(`trestle-b-${i}`, [x - 0.03, 0, 3.14], [x + 0.03, 0.72, 3.2], WOOD),
    b(`trestle-top-${i}`, [x - 0.05, 0.68, 2.3], [x + 0.05, 0.72, 3.2], WOOD, { solid: true }),
  ]),
  dmg("g2", [0.85, 0.761, 2.72], [1.2, 0.764, 3.05], "#2a2018"),
  dmg("g2", [0.92, 0.762, 2.78], [1.12, 0.766, 2.98], "#14100c"),
  ...tag("g2", [1.25, 0.76, 3.27], "z"),
  hit("g2", [1.02, 0.82, 2.9], [0.55, 0.15, 0.55]),
  // 3. A cracked floor tile in the kitchen.
  dmg("m3", [-0.14, 0, -1.6], [0.46, 0.003, -1.0], "#d8d2c4"),
  dmg("m3", [-0.1, 0.003, -1.32], [0.42, 0.006, -1.29], "#2a2420"),
  { id: "m3-crack-b", position: [0.12, 0.0045, -1.22], size: [0.28, 0.003, 0.025], color: "#2a2420", turn: 40, damage: "m3" },
  { id: "m3-crack-c", position: [0.26, 0.0045, -1.42], size: [0.2, 0.003, 0.025], color: "#2a2420", turn: -35, damage: "m3" },
  flatTag("m3", [0.55, 0, -1.05], 20),
  hit("m3", [0.16, 0.1, -1.3], [0.75, 0.2, 0.75]),
  // 4. The scorched counter.
  dmg("m4", [-1.98, 0.9, -1.5], [-1.45, 0.904, -0.9], "#2a2018"),
  dmg("m4", [-1.9, 0.9, -1.42], [-1.55, 0.907, -1.0], "#120e0a"),
  ...tag("m4", [-1.43, 0.9, -1.2], "x"),
  hit("m4", [-1.7, 0.95, -1.2], [0.6, 0.2, 0.75]),
  // 5. The flowerbed dug up: a jar-sized hole, a plain lolly stick, a few dead seedlings.
  dmg("m5", [0.3, 0.1, -4.9], [0.6, 0.125, -4.6], "#1e140c"),
  dmg("m5", [0.62, 0.12, -4.6], [0.92, 0.2, -4.35], SOIL),
  dmg("m5", [0.41, 0.1, -4.57], [0.49, 0.38, -4.56], "#e8d3a0"),
  ...[[-1.3, -4.4], [-0.7, -4.9], [-0.1, -4.65], [1.3, -4.4], [1.6, -4.9]].map(([x, z], i) =>
    b(`dead-seedling-${i}`, [x - 0.04, 0.12, z - 0.04], [x + 0.04, 0.2, z + 0.04], "#7a6a3a")),
  ...tag("m5", [0.45, 0.38, -4.565], "z"),
  hit("m5", [0.45, 0.2, -4.75], [0.8, 0.4, 0.6]),
  // 6. The screen door, propped open flat against the wall beside the back door, its lower mesh torn.
  ...screenNow(),
  ...tag("m6", [5.95, 1.0, -3.17], "z"),
  hit("m6", [5.95, 0.85, -3.25], [0.7, 0.8, 0.3]),
  // 7. The wine stain in the living room carpet.
  dmg("m7", [7.55, 0, 1.0], [8.1, 0.004, 1.4], "#5a1424"),
  dmg("m7", [7.7, 0, 0.9], [7.85, 0.005, 1.05], "#5a1424"),
  flatTag("m7", [7.45, 0, 0.85], -15),
  hit("m7", [7.8, 0.1, 1.15], [0.8, 0.2, 0.7]),
  // 8. Drag marks from the big bedroom out along the upstairs hall.
  ...[1.85, 2.2].flatMap((z, i) => [
    dmg("m8", [2.4, S, z - 0.03], [3.3, S + 0.004, z + 0.03], "#6a5238"),
    dmg("m8", [3.3, S, z - 0.03 - 0.35], [3.36 + i * 0.3, S + 0.004, z + 0.03], "#6a5238"),
    dmg("m8", [3.3 + i * 0.3, S, 0.9], [3.36 + i * 0.3, S + 0.004, z - 0.35], "#6a5238"),
  ]),
  flatTag("m8", [3.9, S, 1.6], 10),
  hit("m8", [3.4, S + 0.1, 1.6], [1.3, 0.2, 1.4]),
  // 9. The basement door, rehung and shut, with a boot print on it and the jamb splintered.
  dmg("m9", [3.076, y(0.95), 0.5], [3.081, y(1.2), 0.72], "#5a3a3a", { mark: "boot" }),
  dmg("m9", [3.06, y(0.2), 1.1], [3.12, y(0.5), 1.16], "#e0c898"),
  dmg("m9", [3.06, y(1.75), 0.14], [3.1, y(1.95), 0.2], "#6a6a6a"),
  ...tag("m9", [3.13, y(1.08), 0.99], "x"),
  hit("m9", [3.12, y(1.0), 0.65], [0.25, 1.8, 0.95]),
  // 10. The pergola, burnt; a fallen slat in the grass.
  ...pergola(true, "m10"),
  dmg("m10", [3.9, 0, -7.6], [4.0, 0.06, -6.0], "#1e1814", { turn: 25 }),
  ...tag("m10", [2.6, 1.4, -6.53], "z"),
  // 10a. The shed door, off its hinges, flat on the grass.
  dmg("m10a", [-3.4, 0, -9.3], [-2.5, 0.05, -7.3], "#6f5a3e"),
  dmg("m10a", [-3.24, 1.6, -9.62], [-3.18, 1.72, -9.56], "#6a6a6a"),
  flatTag("m10a", [-2.4, 0.05, -7.6], 30),
  hit("m10a", [-2.95, 0.15, -8.3], [1.0, 0.3, 2.1]),
  // 11. The side fence, flattened into the garden.
  dmg("m11", [7.7, 0, -9], [9.5, 0.06, -7], "#7a6248"),
  ...[-8.7, -7.3].map((z, i) => dmg("m11", [8.0, 0.06, z - 0.12], [9.6, 0.07, z + 0.12], "#4a3a2a", { turn: i ? 4 : -3 })),
  dmg("m11", [9.45, 0, -9.05], [9.55, 0.5, -8.95], "#6a5238"),
  flatTag("m11", [7.9, 0.06, -8.0], 70),
  hit("m11", [8.6, 0.15, -8], [1.9, 0.3, 2.0]),
  // 12. The glazed door to the dining room, swung back against the wall; one pane cracked.
  ...glazedDoor(),
  ...tag("m12", [2.32, 1.35, 0.6], "z"),
  // 13. On the lawn: the crushed wardrobe; at the drive, the snapped gatepost and its top in the road.
  dmg("m13", [9.35, 0, 15.85], [9.65, 0.45, 16.15], BRICK, { solid: true }),
  { id: "m13-top", position: [9.9, 0.15, 16.6], size: [0.3, 0.3, 0.75], color: BRICK, turn: 70, damage: "m13" },
  { id: "m13-cap", position: [10.4, 0.05, 16.9], size: [0.4, 0.1, 0.4], color: "#9d978c", turn: 20, damage: "m13" },
  { id: "m13-wardrobe", position: [6.6, 0.16, 13.6], size: [1.9, 0.32, 1.0], color: "#9b7b55", turn: 15, damage: "m13", solid: true },
  { id: "m13-wardrobe-door", position: [5.8, 0.36, 12.95], size: [0.9, 0.04, 0.5], color: "#8b6b45", turn: 40, damage: "m13" },
  { id: "m13-splinters", position: [7.5, 0.33, 14.0], size: [0.5, 0.06, 0.2], color: "#e0c898", turn: -20, damage: "m13" },
  flatTag("m13", [6.4, 0.32, 13.7], 25),
  // 14. Drill holes in the basement wall, behind the padded door.
  ...[[0.6, 1.4], [1.2, 1.4], [0.6, 1.62], [1.2, 1.62]].map(([x, h]) => dmg("m14", [x - 0.008, y(h) - 0.008, 1.455], [x + 0.008, y(h) + 0.008, 1.46], "#1a1612")),
  ...tag("m14", [0.9, y(1.75), 1.44], "z"),
  hit("m14", [0.9, y(1.5), 1.35], [0.9, 0.5, 0.2]),
];

/** The screen door from 6, propped open flat against the house east of the back door, mesh torn. */
function screenNow(): Prop[] {
  const MESH = "#8b9196";
  const FRAME = "#e8e4da";
  const z: [number, number] = [-3.14, -3.11];
  const f = (id: string, x0: number, y0: number, x1: number, y1: number, color = FRAME): Prop =>
    b(`screen-${id}`, [x0, y0, z[0]], [x1, y1, z[1]], color, { damage: "m6" });
  const x = 5.48; // its hinge side, now at the west
  return [
    f("frame-w", x, 0.05, x + 0.06, 1.75), f("frame-e", x + 0.94, 0.05, x + 1.0, 1.75), f("frame-top", x, 1.69, x + 1.0, 1.75),
    f("frame-mid", x, 0.83, x + 1.0, 0.89), f("frame-low", x, 0.05, x + 1.0, 0.13),
    f("mesh-upper", x + 0.06, 0.89, x + 0.94, 1.69, MESH),
    f("mesh-w", x + 0.06, 0.13, x + 0.3, 0.83, MESH), f("mesh-e", x + 0.72, 0.13, x + 0.94, 0.83, MESH),
    f("mesh-top", x + 0.3, 0.67, x + 0.72, 0.83, MESH), f("mesh-bottom", x + 0.3, 0.13, x + 0.72, 0.23, MESH),
    b("screen-flap", [x + 0.32, 0.27, -3.24], [x + 0.4, 0.63, -3.14], MESH, { damage: "m6" }),
  ];
}

/** The glazed door between the dining room and the kitchen, swung back flat against the dining room wall. Six panes; one cracked. */
function glazedDoor(): Prop[] {
  const [x0, x1, z0, z1] = [1.62, 2.52, 0.54, 0.58];
  const F = "#c9b08a";
  const f = (id: string, a: number, ya: number, c: number, yc: number, color = F): Prop =>
    b(`glazed-${id}`, [a, ya, z0], [c, yc, z1], color, { damage: "m12" });
  const out: Prop[] = [
    f("stile-w", x0, 0, x0 + 0.08, 2.05), f("stile-e", x1 - 0.08, 0, x1, 2.05), f("stile-mid", 2.03, 0.9, 2.11, 2.0),
    f("rail-bottom", x0, 0, x1, 0.9), f("rail-top", x0, 1.97, x1, 2.05), f("rail-a", x0, 1.25, x1, 1.31), f("rail-b", x0, 1.62, x1, 1.68),
  ];
  const panes = [[x0 + 0.08, 2.03], [2.11, x1 - 0.08]];
  const rows = [[0.9, 1.25], [1.31, 1.62], [1.68, 1.97]];
  panes.forEach(([a, c], i) => rows.forEach(([ya, yc], j) => out.push(f(`pane-${i}-${j}`, a, ya, c, yc, GLASS))));
  // The crack, on the near face of the lower east pane: a star of dark lines.
  const crack = (k: number, a: Vec3, c: Vec3): Prop => b(`glazed-crack-${k}`, a, c, "#2e3a3e", { damage: "m12" });
  const zc = z1 + 0.004;
  out.push(
    crack(0, [2.13, 1.06, z1], [2.42, 1.075, zc]),
    crack(1, [2.27, 0.92, z1], [2.285, 1.23, zc]),
    crack(2, [2.2, 1.12, z1], [2.27, 1.13, zc]),
    crack(3, [2.29, 0.98, z1], [2.4, 0.99, zc]),
  );
  out.push(hit("m12", [2.07, 1.3, 0.62], [0.95, 1.0, 0.2]));
  return out;
}

// ---- the rest of the empty house ----

const dressing: Prop[] = [
  // The front door, open into the hall, hinged on the east.
  { id: "front-door", position: [4.176, 1.05, 9.576], size: [1.2, 2.1, 0.05], color: "#5f4a3a", turn: 45 },
  // Pale rectangles where the two wedding photographs hung.
  b("pale-hall", [3.041, 1.4, 7.4], [3.045, 2.1, 8.25], "#fdfaf3"),
  b("pale-upstairs", [5.455, S + 1.25, 2.35], [5.459, S + 1.85, 2.95], "#fdfaf3"),
  // Four drawing-pin holes where the calendar was.
  ...[[0.95, -2.1], [0.95, 0.42], [2.45, -2.1], [2.45, 0.42]].map(([h, z], i) =>
    b(`pin-hole-${i}`, [-1.959, h - 0.008, z - 0.008], [-1.955, h + 0.008, z + 0.008], "#3a3026")),
  // A drying rack on the counter, one mug in it.
  b("drying-rack", [-1.95, 0.9, -0.62], [-1.5, 0.93, -0.22], STEEL),
  ...[0, 1, 2, 3].map((i) => b(`drying-rack-wire-${i}`, [-1.93, 0.93, -0.58 + i * 0.11], [-1.52, 1.05, -0.57 + i * 0.11], STEEL)),
  b("mug", [-1.82, 0.93, -0.44], [-1.72, 1.04, -0.34], "#f4f1ea"),
  b("mug-handle", [-1.72, 0.96, -0.4], [-1.69, 1.02, -0.38], "#f4f1ea"),
  // The clean patch where the mattress lay in the big bedroom.
  b("clean-patch", [-1.45, S, 1.35], [0.15, S + 0.004, 3.15], "#ddd0b8"),
  // Sawdust on the basement floor under the window.
  b("sawdust-now", [0.5, BASEMENT, -2.4], [1.7, BASEMENT + 0.012, -1.6], SAWDUST),
  b("sawdust-drift", [1.8, BASEMENT, -1.2], [2.4, BASEMENT + 0.01, -0.7], SAWDUST),
  // The flowerbed's remaining plain markers' sticks, no labels.
  ...[[-1.45, -4.4], [1.65, -4.9]].map(([x, z], i) => b(`bare-stick-${i}`, [x - 0.008, 0.12, z - 0.008], [x + 0.008, 0.3, z + 0.008], "#e8d3a0")),
  b("paper-scrap", [6.2, 0, 1.9], [6.32, 0.003, 2.0], PAPER),
  b("char", [2.5, 0, -8.6], [5.5, 0.004, -6.4], CHAR),
];

/** Where each item is, where to look on arriving in its moment, and where to stand when arriving from the clipboard. */
const spots: DamageSpot[] = [
  { item: "m1", focus: [3.06, 0.85, 8.75], stand: [3.95, 0, 8.6] },
  { item: "m2", focus: [3.07, 0.69, 5.95], stand: [4.05, 0, 5.8] },
  { item: "g1", focus: [0.5, 2.6, 2.75], stand: [2.2, 0, 4.1] },
  { item: "g2", focus: [1.0, 0.76, 2.9], stand: [2.3, 0, 3.7] },
  { item: "m3", focus: [0.16, 0.0, -1.3], stand: [1.15, 0, -0.45] },
  { item: "m4", focus: [-1.7, 0.9, -1.2], stand: [-0.45, 0, -0.75] },
  { item: "m5", focus: [0.45, 0.15, -4.75], stand: [0.5, 0, -6.1] },
  { item: "m6", focus: [5.95, 0.85, -3.12], look: [4.9, 0.85, -3.08], stand: [5.6, 0, -4.6] },
  { item: "m7", focus: [7.8, 0.0, 1.2], stand: [7.7, 0, -0.3] },
  { item: "m8", focus: [3.4, S, 1.9], stand: [4.7, S, 3.0] },
  { item: "m9", focus: [3.07, y(1.0), 0.65], look: [2.6, y(1.0), 0.4], stand: [3.8, BASEMENT, 1.05] },
  { item: "m10", focus: [4.0, 2.0, -7.5], stand: [4.0, 0, -5.0] },
  { item: "m10a", focus: [-2.95, 0.05, -8.3], stand: [-2.0, 0, -6.8] },
  { item: "m11", focus: [8.6, 0.05, -8.0], stand: [7.0, 0, -8.0] },
  { item: "m12", focus: [2.07, 1.3, 0.56], stand: [2.1, 0, 1.8] },
  { item: "m13", focus: [6.6, 0.3, 13.6], stand: [6.0, 0, 15.2] },
  { item: "m14", focus: [0.9, y(1.5), 1.45], stand: [0.9, BASEMENT, 0.2] },
];

export const present: House = {
  scene: {
    outside: "grey",
    rooms: HOUSE,
    vantages: [{ id: "pavement", position: [6.2, 1.6, 17.3], lookAt: [3.7, 1.2, 9], links: [] }],
    start: "pavement",
    markers: false,
    figures: [],
    props: [...houseFixtures({ now: true }), ...dressing, ...damage],
    damage: spots.map((s) => ({ item: s.item, focus: s.focus })),
    // Daylight through the open front door, on the gouge.
    lamps: [[3.75, 1.5, 9.5]],
  },
  spots,
};
