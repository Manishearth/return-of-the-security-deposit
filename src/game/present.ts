import type { DamageSpot, Decal, House, Id, Prop, Scene, Vec3 } from "./types";
import { BASEMENT, CALENDAR, CALENDAR_PINS, GLASS, HOUSE, PAPER, S, SAWDUST, SOIL, STEEL, b, houseFixtures, pergola } from "./house";
import { fenceDown } from "./chapter5";
import { K } from "./enlarge";

// The house as the inspector finds it, a week after everyone left (docs/
// house-plan.md, "The empty house as evidence"). Nobody is in it. The
// seventeen damage items are where each happened, untagged: the inspector
// tags each once its moment has been seen. Every tag is here, but the viewer
// shows only those of the items seen, each numbered as on the damage
// schedule (src/main.ts, markHouse); unseen damage that can be opened glows
// instead as the player comes near. Safe to show: pale rectangles where the
// two wedding photographs hung, twelve empty hooks, the clean mattress-shaped patch, the scorched
// pergola, sawdust in the basement, the hole in the flowerbed with its lolly
// stick, one mug in the drying rack. Never shown: a sticker, a name, the
// calendar (four drawing-pin holes where it hung).
//
// Gating (docs/house-plan.md, "Gating, in the house"). The present-day scene
// comes in three stages, one Scene object each (the viewer caches built
// scenes per object):
// - Until chapter 5 opens, the garden proper (pergola, shed, side fence) is
//   behind a line of temporary mesh fencing across the garden and the drive,
//   just beyond the patio and the flowerbed (chapters 3 and 4 happen there,
//   so they stay reachable through the back door); the French windows and
//   the glazed door from the living room to the patio are shut. The garden
//   is seen through the mesh and the glazing.
// - Once chapter 5 opens the fencing is gone and those doors stand open.
// - The basement's padded door is shut until the epilogue opens; then it
//   stands open into the basement.
// The lawn item (13) is always in view; it only rattles until it opens.

/** The instruction letter: three printed lines, and nothing else. */
export const LETTER = [
  "Re: 12 Halfpenny Lane, the whole house.",
  "Instruction: move-out inspection.",
  "Return of deposit is subject to Schedules A to E.",
];

/**
 * The rest of the letter as the inspector reads it at the start: what the job
 * is, and nothing about who anyone is. It goes between the instruction and the
 * closing line.
 */
export const BRIEFING = [
  "Dear Inspector,",
  "The twelve tenants of the above left in a single weekend. They left seventeen items of damage and no forwarding addresses.",
  "The items have not been tagged. Please tag them in the order they occurred. The enclosed Tenanto Mori will show you each as it happened; it stirs when the next one is near. Nothing there can be moved. Note who is present and anything written down.",
  "The enclosed file requires: who each tenant is, who caused each item, and where each of them has gone. The house agreements also oblige us to complete Schedule C. We apologise in advance.",
  "The company has not had the pleasure of meeting the tenants.",
];

const MANILA = "#e3cc96";
const CHAR = "#241c16";
const BRICK = "#9a6a52";

/**
 * The inspector's tag: a manila label on a string, hanging from `top`, its face across `axis`. Both are the tag
 * (`tag: true`): shown only once the item's moment has been seen, the label then carrying the item's number.
 */
function tag(item: string, top: Vec3, axis: "x" | "z"): Prop[] {
  const [x, y, z] = top;
  const [hx, hz] = axis === "x" ? [0.003, 0.035] : [0.035, 0.003];
  return [
    b(`tag-string-${item}`, [x - 0.002, y - 0.07, z - 0.002], [x + 0.002, y, z + 0.002], "#d8d0c0", { damage: item, tag: true }),
    b(`tag-${item}`, [x - hx, y - 0.16, z - hz], [x + hx, y - 0.07, z + hz], MANILA, { damage: item, tag: true }),
  ];
}

/** A tag lying flat on a floor or counter (shown and numbered as a hanging one is). */
const flatTag = (item: string, at: Vec3, turn = 0): Prop =>
  ({ id: `tag-${item}`, position: [at[0], at[1] + 0.002, at[2]], size: [0.07, 0.004, 0.1], color: MANILA, turn, damage: item, tag: true });

/** A touch area: invisible, never in the way. It is what makes a small mark easy to tap with no tag beside it. */
const hit = (item: string, centre: Vec3, size: Vec3): Prop =>
  ({ id: `hit-${item}`, position: centre, size, damage: item, hit: true, solid: false });

/** Bare wood where the saw went through the painted jamb. */
const SAWN = "#d8c29a";

const dmg = (item: string, a: Vec3, c: Vec3, color: string, more: Partial<Prop> = {}): Prop =>
  b(`${item}-${Math.round(a[0] * 100)}-${Math.round(a[1] * 100)}-${Math.round(a[2] * 100)}`, a, c, color, { damage: item, ...more });

const y = (h: number): number => BASEMENT + h;

/**
 * A painted damage mark (public/marks/<name>.webp) lying on a surface: centred at `at`, `w` by `h` metres as the
 * painting is seen, facing `face`. Never solid. The boxes it replaces stay as its stand-ins (`standIn: name`).
 */
const decal = (item: string, name: string, k: number, at: Vec3, face: Decal["face"], w: number, h: number, more: Partial<Prop & Decal> = {}): Prop => {
  const { spin, crop, tint, ...rest } = more;
  const size: Vec3 = face[1] === "x" ? [0, h, w] : face[1] === "y" ? [w, 0, h] : [w, h, 0];
  return {
    id: `mark-${name}-${k}`, position: at, size, damage: item, solid: false,
    decal: { name, face, ...(spin ? { spin } : {}), ...(crop ? { crop } : {}), ...(tint ? { tint } : {}) }, ...rest,
  };
};
const standIn = (name: string): Partial<Prop> => ({ standIn: name });

// ---- the damage, item by item ----

const damage: Prop[] = [
  // 1. The gouge in the hall wall, just inside the front door; plaster dust under it.
  dmg("m1", [3.04, 0.72, 8.55], [3.07, 0.98, 8.95], "#5a4636", standIn("gouge-hall")),
  dmg("m1", [3.05, 0.78, 8.6], [3.075, 0.92, 8.9], "#3e3026", standIn("gouge-hall")),
  dmg("m1", [3.05, 0, 8.55], [3.25, 0.008, 8.95], "#e8e0d0"),
  // Through the wallpaper just above the dado rail (the rail stands proud of the wall below it).
  decal("m1", "gouge-hall", 0, [3.04, 1.0, 8.75], "+x", 0.9, 0.207),
  ...tag("m1", [3.08, 1.12, 8.75], "x"),
  hit("m1", [3.15, 0.85, 8.75], [0.3, 0.7, 0.75]),
  // 2. The pantry room's door frame, sawn through near the bottom.
  // (No painted mark: sawn-wood on the jamb's face read as a pale smudge, not a cut; the dark kerf reads as one.) On the
  // slate-painted jamb the kerf has the bare wood either side of it, so it still shows. Both stand a little proud of
  // the jamb's hall and doorway faces: they keep their size as the jamb grows (src/game/enlarge.ts).
  dmg("m2", [3.025, 0.66, 5.9], [3.115, 0.72, 6.025], "#3a2a1e"),
  dmg("m2", [3.03, 0.635, 5.9], [3.11, 0.745, 6.02], SAWN),
  dmg("m2", [3.1, 0, 5.75], [3.35, 0.006, 6.05], SAWDUST),
  ...tag("m2", [3.12, 0.95, 5.95], "x"),
  hit("m2", [3.12, 0.6, 5.95], [0.3, 1.2, 0.4]),
  // G1. The dining room ceiling: the rose torn out, wires hanging.
  dmg("g1", [0.36, 2.79, 2.61], [0.64, 2.797, 2.89], "#3a2e26", standIn("plaster-ceiling")),
  dmg("g1", [0.3, 2.792, 2.58], [0.7, 2.796, 2.92], "#7a6a5a", standIn("plaster-ceiling")),
  decal("g1", "plaster-ceiling", 0, [0.5, 2.8, 2.75], "-y", 0.3, 0.26),
  dmg("g1", [0.49, 2.45, 2.74], [0.51, 2.79, 2.76], "#2a2420", { shape: "cylinder-y" }),
  dmg("g1", [0.52, 2.55, 2.71], [0.54, 2.79, 2.73], "#8a3020", { shape: "cylinder-y" }),
  ...tag("g1", [0.5, 2.45, 2.75], "z"),
  hit("g1", [0.5, 2.5, 2.75], [0.6, 0.6, 0.6]),
  // G2. The table, two doors on trestles, with a burn on its top. (Where it stood on game night: it moves as it did in g2.)
  b("table-top-a", [-0.7, 0.72, 2.25], [0.5, 0.76, 3.25], "#C5B9AE", { enlarge: { as: "g2/table-top" }, shape: "slab" }),
  b("table-top-b", [0.5, 0.72, 2.25], [1.7, 0.76, 3.25], "#BFB3A8", { shape: "slab" }),
  ...[-0.5, 0.5, 1.5].flatMap((x, i) => [
    b(`trestle-a-${i}`, [x - 0.03, 0, 2.3], [x + 0.03, 0.72, 2.36], "#C5B9AE", { shape: "timber" }),
    b(`trestle-b-${i}`, [x - 0.03, 0, 3.14], [x + 0.03, 0.72, 3.2], "#C5B9AE", { shape: "timber" }),
    b(`trestle-top-${i}`, [x - 0.05, 0.68, 2.3], [x + 0.05, 0.72, 3.2], "#C5B9AE", { solid: true, shape: "timber" }),
  ]),
  dmg("g2", [0.85, 0.761, 2.72], [1.2, 0.764, 3.05], "#2a2018", standIn("burn-table")),
  dmg("g2", [0.92, 0.762, 2.78], [1.12, 0.766, 2.98], "#14100c", standIn("burn-table")),
  decal("g2", "burn-table", 0, [1.02, 0.76, 2.88], "+y", 0.25, 0.25),
  ...tag("g2", [1.25, 0.76, 3.27], "z"),
  hit("g2", [1.02, 0.82, 2.9], [0.55, 0.15, 0.55]),
  // 3. A cracked floor tile in the kitchen.
  dmg("m3", [-0.14, 0, -1.6], [0.46, 0.003, -1.0], "#d8d2c4", standIn("crack-tile")),
  dmg("m3", [-0.1, 0.003, -1.32], [0.42, 0.006, -1.29], "#2a2420", standIn("crack-tile")),
  { id: "m3-crack-b", position: [0.12, 0.0045, -1.22], size: [0.28, 0.003, 0.025], color: "#2a2420", turn: 40, damage: "m3", standIn: "crack-tile" },
  { id: "m3-crack-c", position: [0.26, 0.0045, -1.42], size: [0.2, 0.003, 0.025], color: "#2a2420", turn: -35, damage: "m3", standIn: "crack-tile" },
  decal("m3", "crack-tile", 0, [0.16, 0, -1.3], "+y", 0.6, 0.44),
  flatTag("m3", [0.55, 0, -1.05], 20),
  hit("m3", [0.16, 0.1, -1.3], [0.75, 0.2, 0.75]),
  // 4. The scorched counter.
  dmg("m4", [-1.98, 0.9, -1.5], [-1.45, 0.904, -0.9], "#2a2018", standIn("scorch-counter")),
  dmg("m4", [-1.9, 0.9, -1.42], [-1.55, 0.907, -1.0], "#120e0a", standIn("scorch-counter")),
  // Its long side along the counter.
  decal("m4", "scorch-counter", 0, [-1.7, 0.9, -1.2], "+y", 0.55, 0.3, { turn: 90 }),
  ...tag("m4", [-1.38, 0.9, -1.2], "x"),
  hit("m4", [-1.7, 0.95, -1.2], [0.6, 0.2, 0.75]),
  // 5. The flowerbed dug up: a jar-sized hole, a plain lolly stick, a few dead seedlings.
  dmg("m5", [0.3, 0.1, -4.9], [0.6, 0.125, -4.6], "#1e140c", standIn("dug-bed")),
  decal("m5", "dug-bed", 0, [0.45, 0.12, -4.7], "+y", 0.8, 0.8),
  dmg("m5", [0.62, 0.12, -4.6], [0.92, 0.2, -4.35], SOIL, { shape: "dome" }),
  dmg("m5", [0.41, 0.1, -4.57], [0.49, 0.38, -4.56], "#e8d3a0", { shape: "slab" }),
  ...[[-1.3, -4.4], [-0.7, -4.9], [-0.1, -4.65], [1.3, -4.4], [1.6, -4.9]].map(([x, z], i) =>
    b(`dead-seedling-${i}`, [x - 0.04, 0.12, z - 0.04], [x + 0.04, 0.2, z + 0.04], "#7a6a3a", { shape: "dome" })),
  ...tag("m5", [0.45, 0.38, -4.565], "z"),
  hit("m5", [0.45, 0.2, -4.75], [0.8, 0.4, 0.6]),
  // 6. The screen door, propped open flat against the wall beside the back door, its lower mesh torn.
  ...screenNow(),
  ...tag("m6", [5.95, 1.0, -3.17], "z"),
  hit("m6", [5.95, 0.85, -3.25], [0.7, 0.8, 0.3]),
  // 7. The wine stain in the living room carpet.
  dmg("m7", [7.55, 0, 1.0], [8.1, 0.004, 1.4], "#5a1424", standIn("stain-carpet")),
  dmg("m7", [7.7, 0, 0.9], [7.85, 0.005, 1.05], "#5a1424", standIn("stain-carpet")),
  // The pool to the south, the splash trailing north as the boxes had it.
  decal("m7", "stain-carpet", 0, [7.82, 0, 1.04], "+y", 0.7, 0.45, { turn: -90 }),
  flatTag("m7", [7.45, 0, 0.85], -15),
  hit("m7", [7.8, 0.1, 1.15], [0.8, 0.2, 0.7]),
  // 8. Drag marks from the big bedroom out along the upstairs hall.
  // (Marks on the boards from room to room: they grow with the floor.)
  ...[1.85, 2.2].flatMap((z, i) => [
    dmg("m8", [2.4, S, z - 0.03], [3.3, S + 0.004, z + 0.03], "#6a5238", { ...standIn("drag-boards"), enlarge: "built" }),
    dmg("m8", [3.3, S, z - 0.03 - 0.35], [3.36 + i * 0.3, S + 0.004, z + 0.03], "#6a5238", { ...standIn("drag-boards"), enlarge: "built" }),
    dmg("m8", [3.3 + i * 0.3, S, 0.9], [3.36 + i * 0.3, S + 0.004, z - 0.35], "#6a5238", { ...standIn("drag-boards"), enlarge: "built" }),
  ]),
  // The same two lines, each leg one of the painting's scratches (590 x 1024 px, 2 m long) squeezed to its length,
  // east out of the bedroom door, then north up the hall; cut short at the corner, so the legs meet full width there
  // instead of in two points.
  ...([[1.85, 3.33, 0, 115], [2.2, 3.63, 486, 590]] as const).flatMap(([z, x, left, right], i) => {
    const w = (right - left) / 512;
    const [l, r] = [left / 590, right / 590];
    return [
      decal("m8", "drag-boards", i * 2, [(2.4 + x) / 2, S, z], "+y", w, x - 2.4, { turn: 90, crop: [l, 0.2, r, 1], enlarge: "built" }),
      decal("m8", "drag-boards", i * 2 + 1, [x, S, (0.9 + z) / 2], "+y", w, z - 0.9, { crop: [l, 0, r, 0.8], enlarge: "built" }),
    ];
  }),
  flatTag("m8", [3.9, S, 1.6], 10),
  hit("m8", [3.4, S + 0.1, 1.6], [1.3, 0.2, 1.4]),
  // 9. The basement door: see basementDoor(), it is shut or open with the gating.
  // 10. The pergola, burnt; a fallen slat in the grass, and beside it the rocket's charred stick and spent case.
  ...pergola(true, "m10"),
  dmg("m10", [3.9, 0, -7.6], [4.0, 0.06, -6.0], "#1e1814", { turn: 25, shape: "rafter-burnt" }),
  dmg("m10", [4.15, 0, -7.0], [4.6, 0.05, -6.95], "#7a6a58", { turn: -35, shape: "rocket-spent", shapeColors: ["#6a5440", "#2a221c", "#3a2a22"] }),
  ...tag("m10", [2.6, 1.4, -6.53], "z"),
  // 10a. The shed door, off its hinges, flat on the grass.
  dmg("m10a", [-3.4, 0, -9.3], [-2.5, 0.05, -7.3], "#6f5a3e", { shape: "shed-door" }),
  dmg("m10a", [-3.24, 1.6, -9.62], [-3.18, 1.72, -9.56], "#6a6a6a", { shape: "slab" }),
  // The hinge seats torn out of the doorway's west jamb (hinge-frame: 341 x 1024 px, 0.2 x 0.6 m, one seat to each
  // half), narrowed to the jamb's 8 cm: the lower one bare, the upper one round the hinge leaf still screwed on.
  decal("m10a", "hinge-frame", 0, [-3.2, 0.34, -9.6], "+x", 0.07, 0.253, { crop: [80 / 341, 5 / 1024, 259 / 341, 437 / 1024] }),
  decal("m10a", "hinge-frame", 1, [-3.2, 1.66, -9.6], "+x", 0.07, 0.23, { crop: [96 / 341, 627 / 1024, 258 / 341, 1020 / 1024] }),
  flatTag("m10a", [-2.4, 0.05, -7.6], 30),
  hit("m10a", [-2.95, 0.15, -8.3], [1.0, 0.3, 2.1]),
  // 11. The side fence, flattened into the garden: the posts either side of the gap snapped and leaning in, the panel
  // pressed flat into the lawn with the tyres' mud across it, two boards, the ruts in the lawn (as the truck left it in
  // 11; those in the gravel were driven over at the move-out).
  ...fenceDown({ damage: "m11" }, "m11-fence", false),
  flatTag("m11", [8.0, 0.06, -7.3], 70),
  hit("m11", [9.0, 0.15, -7.9], [2.2, 0.3, 2.3]),
  // 12. The glazed door to the dining room, swung back against the wall; one pane cracked.
  ...glazedDoor(),
  ...tag("m12", [2.32, 1.35, 0.6], "z"),
  // 13. Where the lawn meets the drive: the crushed wardrobe, its door off beside it, tyre marks
  // across it; at the mouth of the drive the snapped gatepost, its top and cap on the pavement.
  dmg("m13", [9.35, 0, 15.85], [9.65, 0.45, 16.15], BRICK, { solid: true, enlarge: "built", shape: "pier-snapped" }),
  { id: "m13-top", position: [9.9, 0.15, 16.6], size: [0.3, 0.3, 0.75], color: BRICK, turn: 70, damage: "m13", shape: "pier-fallen" },
  { id: "m13-cap", position: [10.4, 0.05, 16.9], size: [0.4, 0.1, 0.4], color: "#9d978c", turn: 20, damage: "m13", shape: "pier-cap" },
  // (The wardrobe, its door and the tyre marks each where they were left in 13.)
  { id: "m13-wardrobe", position: [9.3, 0.16, 13.9], size: [1.9, 0.32, 1.0], color: "#9b7b55", turn: 8, damage: "m13", solid: true, enlarge: { as: "m13/wardrobe-crushed" }, shape: "wardrobe-crushed" },
  { id: "m13-wardrobe-split", position: [9.35, 0.321, 13.9], size: [1.7, 0.004, 0.05], color: "#3a2a1e", turn: 14, damage: "m13", standIn: "split-wood", enlarge: { as: "m13/wardrobe-crushed" } },
  decal("m13", "split-wood", 0, [9.35, 0.32, 13.9], "+y", 1.7, 0.12, { turn: 14, enlarge: { as: "m13/wardrobe-crushed" } }),
  // (No brick-break on the gatepost's stump: its bricks are a third the size of the house's, and the plain stump
  // left a flat band above the painted break.)
  { id: "m13-wardrobe-door", position: [8.75, 0.03, 15.05], size: [0.9, 0.04, 0.5], color: "#8b6b45", turn: -25, damage: "m13", enlarge: { as: "m13/wardrobe-door-off" }, shape: "panel-door" },
  { id: "m13-splinters", position: [8.6, 0.33, 13.7], size: [0.4, 0.05, 0.12], color: "#e0c898", turn: -20, damage: "m13", enlarge: { as: "m13/wardrobe-crushed" }, shape: "splinters" },
  // (No tyre-lawn: these tracks are on the gravel of the drive, where one painted track read as a faint dotted line.)
  { id: "m13-tyre-a", position: [9.75, 0.004, 12.9], size: [0.2, 0.004, 1.4], color: "#3a3026", damage: "m13", enlarge: { as: "m13/tyre-mark-a" } },
  { id: "m13-tyre-b", position: [9.75, 0.004, 15.3], size: [0.2, 0.004, 1.0], color: "#3a3026", damage: "m13", enlarge: { as: "m13/tyre-mark-b" } },
  { ...flatTag("m13", [8.9, 0.32, 14.0], 25), enlarge: { as: "m13/wardrobe-crushed" } },
  // 14. Drill holes in the basement wall, behind the padded door.
  // (All of it moves as the brass plate did in 14, so the holes are at its corners.)
  ...[
    ...[[0.6, 1.4], [1.2, 1.4], [0.6, 1.62], [1.2, 1.62]].map(([x, h]) => dmg("m14", [x - 0.008, y(h) - 0.008, 1.455], [x + 0.008, y(h) + 0.008, 1.46], "#1a1612", standIn("drill-wall"))),
    // Each hole and its dust streak cut from the painting (1024 x 848 px, 0.746 m across), set where the boxes were.
    ...([[1.2, 1.62, 99.7, 108.5], [0.6, 1.62, 924, 108], [1.2, 1.4, 99.8, 657.8], [0.6, 1.4, 923.7, 657.7]] as const).map(([x, h, px, py], k) =>
      decal("m14", "drill-wall", k, [x, y(h) - 0.0495, 1.46], "-z", 0.035, 0.1311, {
        crop: [(px - 24) / 1024, (py - 22) / 848, (px + 24) / 1024, (py + 158) / 848],
      })),
    ...tag("m14", [0.9, y(1.75), 1.44], "z"),
    hit("m14", [0.9, y(1.5), 1.35], [0.9, 0.5, 0.2]),
  ].map((p): Prop => ({ ...p, enlarge: { as: "m14/brass-plate" } })),
];

/** The screen door from 6, propped open flat against the house east of the back door, mesh torn. */
function screenNow(): Prop[] {
  const MESH = "#8b9196";
  const FRAME = "#e8e4da";
  const z: [number, number] = [-3.14, -3.11];
  const f = (id: string, x0: number, y0: number, x1: number, y1: number, color = FRAME): Prop =>
    b(`screen-${id}`, [x0, y0, z[0]], [x1, y1, z[1]], color, { damage: "m6", shape: "slab" });
  const x = 5.48; // its hinge side, now at the west
  return [
    f("frame-w", x, 0.05, x + 0.06, 1.75), f("frame-e", x + 0.94, 0.05, x + 1.0, 1.75), f("frame-top", x, 1.69, x + 1.0, 1.75),
    f("frame-mid", x, 0.83, x + 1.0, 0.89), f("frame-low", x, 0.05, x + 1.0, 0.13),
    f("mesh-upper", x + 0.06, 0.89, x + 0.94, 1.69, MESH),
    f("mesh-w", x + 0.06, 0.13, x + 0.3, 0.83, MESH), f("mesh-e", x + 0.72, 0.13, x + 0.94, 0.83, MESH),
    f("mesh-top", x + 0.3, 0.67, x + 0.72, 0.83, MESH), f("mesh-bottom", x + 0.3, 0.13, x + 0.72, 0.23, MESH),
    b("screen-flap", [x + 0.32, 0.27, -3.24], [x + 0.4, 0.63, -3.14], MESH, { damage: "m6", shape: "slab" }),
    // (No painted mark: tear-mesh's half-transparent weave vanished over these flat mesh panels and only fogged the hole.)
  ];
}

/** The glazed door between the dining room and the kitchen, swung back flat against the dining room wall. Six panes; one cracked. */
function glazedDoor(): Prop[] {
  const [x0, x1, z0, z1] = [1.62, 2.52, 0.54, 0.58];
  const F = "#c9b08a";
  const f = (id: string, a: number, ya: number, c: number, yc: number, color = F): Prop =>
    b(`glazed-${id}`, [a, ya, z0], [c, yc, z1], color, { damage: "m12", shape: "slab" });
  const out: Prop[] = [
    f("stile-w", x0, 0, x0 + 0.08, 2.05), f("stile-e", x1 - 0.08, 0, x1, 2.05), f("stile-mid", 2.03, 0.9, 2.11, 2.0),
    f("rail-bottom", x0, 0, x1, 0.9), f("rail-top", x0, 1.97, x1, 2.05), f("rail-a", x0, 1.25, x1, 1.31), f("rail-b", x0, 1.62, x1, 1.68),
  ];
  const panes = [[x0 + 0.08, 2.03], [2.11, x1 - 0.08]];
  const rows = [[0.9, 1.25], [1.31, 1.62], [1.68, 1.97]];
  panes.forEach(([a, c], i) => rows.forEach(([ya, yc], j) => out.push(f(`pane-${i}-${j}`, a, ya, c, yc, GLASS))));
  // The crack, on the near face of the lower east pane: a star of dark lines.
  const crack = (k: number, a: Vec3, c: Vec3): Prop => b(`glazed-crack-${k}`, a, c, "#2e3a3e", { damage: "m12", standIn: "crack-pane" });
  // Its pale lines (painted for dark glass) darkened for this pale pane, and squeezed to the pane (35 x 50 cm painted).
  out.push(decal("m12", "crack-pane", 0, [2.275, 1.075, z1], "+z", 0.33, 0.35, { tint: "#3e484c" }));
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
  { id: "front-door", position: [3.43, 1.05, 9.4], size: [1.2, 2.1, 0.05], color: "#5f4a3a", turn: 90, enlarge: "built", shape: "panel-door" },
  // Pale rectangles where the two wedding photographs hung.
  b("pale-hall", [3.041, 1.4, 7.4], [3.045, 2.1, 8.25], "#fdfaf3"),
  b("pale-upstairs", [5.455, S + 1.25, 2.35], [5.459, S + 1.85, 2.95], "#fdfaf3"),
  // Four drawing-pin holes where the calendar's pins were (house.ts CALENDAR_PINS). The planner moved as one piece
  // with its middle when the house was enlarged and each hole moves with its own, so their offsets are authored 1/K.
  ...CALENDAR_PINS.map(([dy, dz], i) => {
    const [h, z] = [CALENDAR.y + dy, CALENDAR.z + dz / K];
    return b(`pin-hole-${i}`, [CALENDAR.x - 0.004, h - 0.004, z - 0.004], [CALENDAR.x, h + 0.004, z + 0.004], "#3a3026");
  }),
  // A drying rack on the counter, one mug in it.
  b("drying-rack", [-1.95, 0.9, -0.62], [-1.5, 0.93, -0.22], STEEL, { shape: "slab" }),
  ...[0, 1, 2, 3].map((i) => b(`drying-rack-wire-${i}`, [-1.93, 0.93, -0.58 + i * 0.11], [-1.52, 1.05, -0.57 + i * 0.11], STEEL, { shape: "slab" })),
  b("mug", [-1.82, 0.93, -0.44], [-1.72, 1.04, -0.34], "#f4f1ea", { shape: "mug-body" }),
  b("mug-handle", [-1.72, 0.96, -0.4], [-1.69, 1.02, -0.38], "#f4f1ea", { shape: "cup-handle-e" }),
  // The clean patch where the mattress lay in the big bedroom.
  b("clean-patch", [-1.45, S, 1.35], [0.15, S + 0.004, 3.15], "#ddd0b8"),
  // Sawdust on the basement floor under the window.
  b("sawdust-now", [0.5, BASEMENT, -2.4], [1.7, BASEMENT + 0.012, -1.6], SAWDUST),
  b("sawdust-drift", [1.8, BASEMENT, -1.2], [2.4, BASEMENT + 0.01, -0.7], SAWDUST),
  // The flowerbed's remaining plain markers' sticks, no labels.
  ...[[-1.45, -4.4], [1.65, -4.9]].map(([x, z], i) => b(`bare-stick-${i}`, [x - 0.008, 0.12, z - 0.008], [x + 0.008, 0.3, z + 0.008], "#e8d3a0", { shape: "cylinder-y" })),
  b("paper-scrap", [6.2, 0, 1.9], [6.32, 0.003, 2.0], PAPER),
  b("char", [2.5, 0, -8.6], [5.5, 0.004, -6.4], CHAR, { enlarge: "built" }),
];

/** Where each item is, where to look on arriving in its moment, and where to stand when arriving from the clipboard. */
const spots: DamageSpot[] = [
  // Back by the stair foot: in the moment, the rear end of the wardrobe in the wall and the stumble behind it in one view.
  { item: "m1", focus: [3.06, 0.85, 8.75], look: [3.6, 1.0, 8.4], stand: [4.64, 0, 10.4] },
  { item: "m2", focus: [3.07, 0.69, 5.95], stand: [4.28, 0, 5.76], look: [3.12, .7, 5.52] },
  { item: "g1", focus: [0.5, 2.6, 2.75], stand: [-1.75, 0, 3.3], look: [.5,.8,2.6] },
  { item: "g2", focus: [1.0, 0.76, 2.9], stand: [-1.75, 0, 3.3], look: [.5,.8,2.6] },
  { item: "m3", focus: [0.16, 0.0, -1.3], stand: [.9, 0, .2], look: [-.04,.6,-1.3] },
  { item: "m4", focus: [-1.7, 0.9, -1.2], stand: [-.6,0,-.3], look: [-1.712,.95,-1.78] },
  // Off to the east of the bed: in the moment, the one with the spade, the hole and the cat by it, clear of the one
  // under the umbrella (who stands between the old stand and the hole).
  { item: "m5", focus: [0.45, 0.15, -4.75], stand: [1.28, 0, -6.0] },
  { item: "m6", focus: [5.95, 0.85, -3.12], look: [3.44, .85, -3.36], stand: [7.04, 0, -6] },
  { item: "m7", focus: [7.8, 0.0, 1.2], stand: [8.56, 0, -.56], look: [7.52,1.1,1.92] },
  { item: "m8", focus: [3.4, S, 1.9], stand: [4.7, S, 3.0] },
  { item: "m9", focus: [3.07, y(1.0), 0.65], look: [.71, y(.9), .42], stand: [3.75, BASEMENT, 1.05] },
  { item: "m10", focus: [4.0, 2.0, -7.5], stand: [5.4, 0, -3.5], look: [2.8, 1.65, -8.3] },
  // Back on the lawn: in the moment, the one holding the door off its frame is in the same view as the doorway.
  { item: "m10a", focus: [-2.95, 0.05, -8.3], stand: [6.8, 0, -4.4], look: [-1, 1.45, -8.3] },
  // Out on the lawn, south-west of the gap: in the moment, the arch being dragged clear and, beyond it, the truck's
  // tail through the fence, in one view.
  { item: "m11", focus: [8.8, 0.05, -7.7], stand: [5.28, 0, -10], look: [9.2, 1.4, -8.16] },
  // West of the table corner, looking across it: in the moment, the hand out for the scarf, the necklace held out and
  // the scarf going round her neck in one view, the glazed door behind them. (The elbow through the pane is a turn left.)
  { item: "m12", focus: [2.07, 1.3, 0.56], look: [2.28, 1.15, 1.64], stand: [0.8, 0, 2.72] },
  { item: "m13", focus: [9.3, 0.3, 13.9], look: [9.6, 0.8, 16.2], stand: [7.9, 0, 15.3] },
  { item: "m14", focus: [0.9, y(1.5), 1.45], stand: [0.9, BASEMENT, 0.2] },
];

// ---- gating ----

const PADDED = "#5a3a3a";
const PADDED_BUTTON = "#3e2626";

/**
 * The padded door standing open into the basement, swung on its north hinge
 * to lie along the room's east end; its outer face (the buttons, the handle)
 * now faces south. Shared with moment 14.
 */
export function openPaddedDoor(more: Partial<Prop> = {}): Prop[] {
  // Hinge at (3.0, 0.2). A point `d` along the shut door from the hinge, `o` out from its middle, lands at (3.0 - d, 0.2 + o).
  const p = (d0: number, d1: number, o0: number, o1: number, h0: number, h1: number): [Vec3, Vec3] =>
    [[3.0 - d1, y(h0), 0.2 + o0], [3.0 - d0, y(h1), 0.2 + o1]];
  return [
    b("padded-door-open", ...p(0, 0.9, -0.05, 0.05, 0, 2.05), PADDED, { shape: "round", ...more }),
    ...[0.45, 0.85, 1.25, 1.65].map((h, i) => b(`padded-button-open-${i}`, ...p(0.1, 0.8, 0.05, 0.065, h, h + 0.03), PADDED_BUTTON, { shape: "round", ...more })),
    b("padded-handle-open", ...p(0.75, 0.84, 0.05, 0.1, 1.0, 1.06), STEEL, { shape: "round", ...more }),
  ];
}

/** Damage 9 on the padded door: shut (until the epilogue), or standing open with the door. */
function basementDoor(open: boolean): Prop[] {
  const jamb = [
    dmg("m9", [3.06, y(0.2), 1.1], [3.12, y(0.5), 1.16], "#e0c898", { shape: "splinters" }),
    // The old door's hinges, at the edge of the opening: the top one still on the frame (its door leaf bent out), the
    // lower one's seat torn out, as in the moment. (Turned to face the cellarway, the pin at the opening's edge.)
    dmg("m9", [3.037, y(1.8), 0.163], [3.097, y(1.9), 0.177], STEEL, { turn: 270, shape: "hinge" }),
    dmg("m9", [3.037, y(0.19), 0.164], [3.097, y(0.37), 0.176], "#e6dcc8", { turn: 270, shape: "hinge-torn" }),
  ];
  if (!open) {
    return [
      ...jamb,
      dmg("m9", [3.076, y(0.95), 0.5], [3.081, y(1.2), 0.72], "#5a3a3a", { mark: "boot" }),
      ...tag("m9", [3.13, y(1.08), 0.99], "x"),
      hit("m9", [3.12, y(1.0), 0.65], [0.25, 1.8, 0.95]),
    ];
  }
  // The boot print moves with the door: 0.3 to 0.52 from the hinge, on what is now its south face.
  return [
    ...jamb,
    ...openPaddedDoor({ damage: "m9" }),
    dmg("m9", [2.48, y(0.95), 0.255], [2.7, y(1.2), 0.26], "#5a3a3a", { mark: "boot" }),
    ...tag("m9", [2.2, y(1.08), 0.27], "z"),
  ];
}

const FENCE = "#a9adb0";
const FENCE_Z = -6.35;

/**
 * Temporary mesh fencing on concrete feet, right across the garden and the
 * drive beyond the patio: the garden proper is shut off but seen through it.
 */
function siteFence(): Prop[] {
  const out: Prop[] = [];
  const [x0, x1] = [-4.5, 12.5];
  const n = Math.ceil((x1 - x0) / 3.4);
  const w = (x1 - x0) / n;
  const z = FENCE_Z;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w;
    const c = a + w;
    const f = (id: string, p: Vec3, q: Vec3, more: Partial<Prop> = {}): Prop => b(`site-fence-${i}-${id}`, p, q, FENCE, more);
    out.push(
      f("post-a", [a + 0.02, 0.1, z - 0.02], [a + 0.06, 2.0, z + 0.02], { solid: true, shape: "cylinder-y" }),
      f("post-b", [c - 0.06, 0.1, z - 0.02], [c - 0.02, 2.0, z + 0.02], { solid: true, shape: "cylinder-y" }),
      f("top", [a + 0.02, 1.96, z - 0.02], [c - 0.02, 2.0, z + 0.02], { shape: "cylinder-x" }),
      f("mid", [a + 0.02, 0.98, z - 0.015], [c - 0.02, 1.02, z + 0.015], { solid: true, shape: "cylinder-x" }),
      f("low", [a + 0.02, 0.1, z - 0.015], [c - 0.02, 0.14, z + 0.015], { solid: true, shape: "cylinder-x" }),
      b(`site-fence-${i}-foot`, [a - 0.12, 0, z - 0.16], [a + 0.12, 0.12, z + 0.16], "#8f8a80", { shape: "round" }),
    );
    for (let x = a + 0.2; x < c - 0.1; x += 0.2) out.push(f(`bar-${Math.round(x * 100)}`, [x - 0.006, 0.14, z - 0.006], [x + 0.006, 1.96, z + 0.006], { shape: "cylinder-y" }));
    for (const h of [0.55, 1.5]) out.push(f(`wire-${h}`, [a + 0.06, h - 0.006, z - 0.006], [c - 0.06, h + 0.006, z + 0.006], { shape: "cylinder-x" }));
  }
  out.push(b("site-fence-foot-end", [x1 - 0.12, 0, z - 0.16], [x1 + 0.0, 0.12, z + 0.16], "#8f8a80", { shape: "round" }));
  // Fence to fence across the garden: it grows with the house.
  return out.map((p) => ({ ...p, enlarge: "built" }));
}

const DOOR = "#c9b08a";

/**
 * A glazed door, shut, across a doorway in the plane `fixed` (x for a
 * west/east wall, z for a north/south wall): a solid lower panel and an
 * upper part of glazing bars with no panes, so what is beyond can be seen.
 */
function glazedLeaf(id: string, wall: "x" | "z", fixed: number, from: number, to: number): Prop[] {
  const box = (part: string, a: number, c: number, y0: number, y1: number, t = 0.025): Prop =>
    wall === "x"
      ? b(`${id}-${part}`, [fixed - t, y0, a], [fixed + t, y1, c], DOOR, { solid: true, shape: "slab" })
      : b(`${id}-${part}`, [a, y0, fixed - t], [c, y1, fixed + t], DOOR, { solid: true, shape: "slab" });
  const mid = (from + to) / 2;
  return [
    box("panel", from, to, 0, 0.9),
    box("stile-a", from, from + 0.06, 0.9, 2.08),
    box("stile-b", to - 0.06, to, 0.9, 2.08),
    box("top", from, to, 2.02, 2.08),
    box("bar-v", mid - 0.015, mid + 0.015, 0.9, 2.02, 0.012),
    box("bar-h1", from, to, 1.27, 1.3, 0.012),
    box("bar-h2", from, to, 1.65, 1.68, 0.012),
    wall === "x"
      ? b(`${id}-handle`, [fixed - 0.06, 1.0, to - 0.1], [fixed + 0.06, 1.04, to - 0.06], STEEL, { shape: "round" })
      : b(`${id}-handle`, [to - 0.1, 1.0, fixed - 0.06], [to - 0.06, 1.04, fixed + 0.06], STEEL, { shape: "round" }),
  ];
}

/** A glazed leaf standing open at right angles to its wall: `out` is +1 or -1 along the wall's normal. */
function openLeaf(id: string, wall: "x" | "z", fixed: number, hinge: number, out: number, len: number): Prop[] {
  const [a, c] = out > 0 ? [fixed, fixed + len] : [fixed - len, fixed];
  return wall === "x"
    ? [b(`${id}-open`, [a, 0, hinge - 0.025], [c, 2.08, hinge + 0.025], DOOR, { shape: "slab" })]
    : [b(`${id}-open`, [hinge - 0.025, 0, a], [hinge + 0.025, 2.08, c], DOOR, { shape: "slab" })];
}

/** The French windows (dining room, west wall) and the glazed door from the living room to the patio. */
function backDoors(open: boolean): Prop[] {
  // Doors in their doorways: they grow with the house.
  return backDoorLeaves(open).map((p) => ({ ...p, enlarge: "built" }));
}
function backDoorLeaves(open: boolean): Prop[] {
  if (open) {
    return [
      ...openLeaf("french-a", "x", -2, 3.62, -1, 0.5),
      ...openLeaf("french-b", "x", -2, 4.58, -1, 0.5),
      ...openLeaf("patio-door", "z", -3, 7.42, -1, 1.0),
    ];
  }
  return [
    ...glazedLeaf("french-a", "x", -2, 3.6, 4.1),
    ...glazedLeaf("french-b", "x", -2, 4.1, 4.6),
    ...glazedLeaf("patio-door", "z", -3, 7.4, 8.4),
  ];
}

/** What the gating has opened: the garden (chapter 5) and the basement (the epilogue). */
export interface Gates {
  garden: boolean;
  basement: boolean;
}

const stages = new Map<string, Scene>();

/** The present-day house at a stage of the gating: one Scene object per stage, so the viewer can cache each. */
export function presentScene(gates: Gates): Scene {
  const key = `${gates.garden ? "G" : "g"}${gates.basement ? "B" : "b"}`;
  const old = stages.get(key);
  if (old) return old;
  const focus = (s: DamageSpot): Vec3 => (s.item === "m9" && gates.basement ? [2.55, y(1.0), 0.26] : s.focus);
  const scene: Scene = {
    outside: "grey",
    rooms: HOUSE,
    // The open front door and the wardrobe on the lawn are both in view from the first second.
    vantages: [{ id: "pavement", position: [5.6, 1.6, 17.6], lookAt: [5.3, 1.2, 10], links: [] }],
    start: "pavement",
    figures: [],
    props: [
      // Emptied for the inspection: no beds or wardrobes, only what is built in.
      ...houseFixtures({ now: true, basementDoor: gates.basement ? "none" : "shut", addition: "open", furnished: false }),
      ...dressing,
      ...damage,
      ...basementDoor(gates.basement),
      ...backDoors(gates.garden),
      ...(gates.garden ? [] : siteFence()),
    ],
    damage: spots.map((s) => ({ item: s.item, focus: focus(s) })),
    // Daylight through the open front door, on the gouge.
    lamps: [[3.75, 1.5, 9.5]],
  };
  stages.set(key, scene);
  return scene;
}

export const present: House = {
  scene: presentScene({ garden: false, basement: false }),
  spots,
  staged: (open: (chapter: Id) => boolean) => presentScene({ garden: open("c5"), basement: open("ep") }),
};
