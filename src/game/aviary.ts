import { CAT, type Bird, type Game, type Prop, type Vec3 } from "./types";

// First playable slice of docs/design.md: scenes 1, 3 and 7, grey-boxed.
// Positions are metres; see Vec3 in types.ts for axes.

const WOOD = "#8a6a4a";
const PAPER = "#fbf3dc";
const SOFA = "#8c7f70";

/** A straight flight of solid steps climbing north from `bottomZ`, plus a helper for tread height. */
function stairs(x0: number, x1: number, bottomZ: number, steps: number, rise: number, run: number) {
  const props: Prop[] = [];
  for (let i = 0; i < steps; i++) {
    const top = (i + 1) * rise;
    props.push({
      id: `step-${i}`,
      position: [(x0 + x1) / 2, top / 2, bottomZ - (i + 0.5) * run],
      size: [x1 - x0, top, run],
      color: WOOD,
    });
  }
  const tread = (z: number): number => (Math.min(steps - 1, Math.floor((bottomZ - z) / run)) + 1) * rise;
  return { props, tread };
}

/** A sofa facing `facing` ("s" = towards +z, "w" = towards -x): seat, back and arms. */
function sofa(id: string, x0: number, x1: number, z0: number, z1: number, facing: "s" | "w"): Prop[] {
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  if (facing === "s") {
    return [
      { id: `${id}-seat`, position: [cx, 0.22, (z0 + 0.2 + z1) / 2], size: [x1 - x0, 0.44, z1 - z0 - 0.2], color: SOFA },
      { id: `${id}-back`, position: [cx, 0.45, z0 + 0.1], size: [x1 - x0, 0.9, 0.2], color: SOFA },
      { id: `${id}-arm-w`, position: [x0 + 0.075, 0.31, cz], size: [0.15, 0.62, z1 - z0], color: SOFA },
      { id: `${id}-arm-e`, position: [x1 - 0.075, 0.31, cz], size: [0.15, 0.62, z1 - z0], color: SOFA },
    ];
  }
  return [
    { id: `${id}-seat`, position: [(x0 + x1 - 0.2) / 2, 0.22, cz], size: [x1 - x0 - 0.2, 0.44, z1 - z0], color: SOFA },
    { id: `${id}-back`, position: [x1 - 0.1, 0.45, cz], size: [0.2, 0.9, z1 - z0], color: SOFA },
    { id: `${id}-arm-n`, position: [cx, 0.31, z0 + 0.075], size: [x1 - x0, 0.62, 0.15], color: SOFA },
    { id: `${id}-arm-s`, position: [cx, 0.31, z1 - 0.075], size: [x1 - x0, 0.62, 0.15], color: SOFA },
  ];
}

// Scene 1: front hall, double height, stairs up the east wall to a landing.
const hallStairs = stairs(3.8, 5.0, 7, 14, 0.2, 5 / 14);
const t = hallStairs.tread;
const slotBirds: Bird[] = ["heron", "heron", "magpie", "owl", "nightjar", "kestrel", "wren", "cuckoo"];
const slotX = (i: number): number => 1.9 + i * 0.3;

// Scene 7: places round the table. [x, z, bird of that place].
const places: [number, number, Bird][] = [
  [2, 1.6, "heron"], [3, 1.6, "kestrel"], [4, 1.6, "owl"],
  [2, 3.6, "heron"], [3, 3.6, "wren"], [4, 3.6, "nightjar"],
  [1.0, 2.6, "magpie"], [5.0, 2.6, "cuckoo"],
];
const placeCard = ([x, z, bird]: [number, number, Bird], i: number): Prop => {
  const end = x < 1.5 || x > 4.5;
  const pos: Vec3 = end ? [x < 3 ? 1.65 : 4.35, 0.82, z] : [x, 0.82, z < 2.6 ? 2.2 : 3.0];
  return { id: `ring-${i}`, position: pos, size: end ? [0.03, 0.16, 0.22] : [0.22, 0.16, 0.03], color: PAPER, bird };
};

export const aviary: Game = {
  title: "The Aviary",
  people: [
    { id: "margo", name: "Margo Okafor", movedIn: 1 },
    { id: "bart", name: "Bart Lindqvist", movedIn: 1 },
    { id: "dev", name: "Dev Raghunathan", movedIn: 3 },
    { id: "tamsin", name: "Tamsin Vale", movedIn: 4 },
    { id: "nacho", name: "Nacho Beltrán", movedIn: 5 },
    { id: "saoirse", name: "Saoirse Quinn", movedIn: 6 },
    { id: "wen", name: "Wen Zhao", movedIn: 7 },
    { id: "jules", name: "Jules Abernathy", movedIn: 8 },
  ],
  // Heights and colours from docs/art-brief.md.
  faces: [
    { id: "teal", person: "margo", color: "#1F7A7A", height: 1.86, width: 0.52 },
    { id: "rust", person: "bart", color: "#B5532A", height: 1.81, width: 0.66 },
    { id: "mustard", person: "dev", color: "#D2A12C", height: 1.72, width: 0.52 },
    { id: "violet", person: "tamsin", color: "#6E4BA3", height: 1.63, width: 0.5 },
    { id: "navy", person: "nacho", color: "#2B3F6B", height: 1.78, width: 0.42 },
    { id: "red", person: "saoirse", color: "#C23B3B", height: 1.7, width: 0.52 },
    { id: "green", person: "wen", color: "#4E8B4A", height: 1.54, width: 0.52 },
    { id: "yellow", person: "jules", color: "#E5C33A", height: 1.64, width: 0.52 },
    { id: "ink", person: CAT, color: "#1F1B16", height: 0.4, width: 0.5, cat: true },
  ],
  households: [["bart", "jules"], ["margo", "wen", "saoirse"], ["dev", "tamsin"], ["nacho"]],
  scenes: [
    {
      id: "gouge",
      damage: "Gouge, stairwell wall",
      cause: "nacho",
      rooms: [{ id: "hall", min: [0, 0], max: [5, 8], height: 5.2 }],
      vantages: [
        { id: "door", position: [2.1, 1.6, 7.4], lookAt: [3.6, 1.8, 2], links: ["hall", "landing"] },
        { id: "hall", position: [1.6, 1.6, 4.3], lookAt: [4.5, 1.8, 5], links: ["door", "landing"] },
        { id: "landing", position: [3.3, 4.4, 1.0], lookAt: [4.3, 1.4, 6.5], links: ["door", "hall"] },
      ],
      start: "door",
      figures: [
        { id: "bart", face: "rust", position: [4.4, t(3.6), 3.6], facing: 180 },
        // Slipped: down on one knee, two steps from the bottom.
        { id: "nacho", face: "navy", position: [4.35, t(6.0), 6.0], facing: 0, sitting: true },
        { id: "jules", face: "yellow", position: [3.3, 0, 5.9], facing: 45 },
        { id: "dev", face: "mustard", position: [2.85, 0, 6.05], facing: 60 },
        { id: "margo", face: "teal", position: [1.4, 0, 5.2], facing: 90 },
        { id: "wen", face: "green", position: [0.65, 0, 3.4], facing: 270 },
        { id: "tamsin", face: "violet", position: [2.0, 0, 2.9], facing: 120 },
        { id: "saoirse", face: "red", position: [2.6, 0, 3.6], facing: 100 },
        { id: "veto", face: "ink", position: [1.0, 0, 6.3], facing: 90 },
      ],
      props: [
        ...hallStairs.props,
        { id: "landing", position: [3.8, 2.7, 1.0], size: [2.4, 0.2, 2.0], color: WOOD },
        // Carried level-ish between Bart (above) and Nacho (below); the lower end is in the wall.
        { id: "wardrobe", position: [4.68, 2.25, 4.8], size: [0.56, 0.8, 1.4], color: "#9b7b55" },
        { id: "gouge", position: [4.955, 1.95, 5.55], size: [0.02, 0.14, 0.32], color: "#5a4636" },
        { id: "banner", position: [1.3, 3.0, 0.07], size: [2.3, 0.55, 0.03], color: PAPER, text: "WELCOME JULES" },
        { id: "binder", position: [1.45, 1.15, 5.45], size: [0.32, 0.04, 0.25], color: "#e9e1cf" },
        { id: "pantry-door", position: [0.06, 1.0, 3.4], size: [0.05, 2.0, 0.85], color: "#b49a78" },
        { id: "cuckoo-plaque", position: [0.1, 1.55, 3.4], size: [0.03, 0.24, 0.24], color: PAPER, bird: "cuckoo" },
        { id: "front-door", position: [1.0, 1.05, 7.95], size: [0.95, 2.1, 0.06], color: "#7b5a3c" },
        ...slotBirds.map((bird, i): Prop => ({
          id: `slot-${i}`, position: [slotX(i), 1.25, 7.94], size: [0.27, 0.27, 0.05], color: PAPER, bird,
        })),
        // Post: two surnames in the first Heron slot, blank envelopes in a few others.
        { id: "post-okafor", position: [slotX(0), 1.47, 7.91], size: [0.27, 0.12, 0.015], color: "#ffffff", text: "OKAFOR" },
        { id: "post-lindqvist", position: [slotX(0), 1.61, 7.9], size: [0.27, 0.12, 0.015], color: "#ffffff", text: "LINDQVIST" },
        { id: "post-2", position: [slotX(2), 1.45, 7.91], size: [0.22, 0.1, 0.015], color: "#ffffff" },
        { id: "post-5", position: [slotX(5), 1.45, 7.91], size: [0.22, 0.1, 0.015], color: "#ffffff" },
        { id: "post-6", position: [slotX(6), 1.45, 7.91], size: [0.22, 0.1, 0.015], color: "#ffffff" },
      ],
    },
    {
      id: "wine",
      damage: "Wine stain, living room carpet",
      cause: "bart",
      rooms: [
        { id: "living", min: [0, 0], max: [6, 6], height: 2.6, openings: [{ wall: "n", from: 3.2, to: 4.6 }] },
        { id: "kitchen", min: [3, -3], max: [6, 0], height: 2.6, openings: [{ wall: "s", from: 3.2, to: 4.6 }] },
      ],
      vantages: [
        { id: "front", position: [2.6, 1.6, 5.2], lookAt: [2.8, 0.8, 2.5], links: ["corner", "behind"] },
        { id: "corner", position: [0.6, 1.6, 5.4], lookAt: [2.8, 0.8, 2.5], links: ["front"] },
        // The only spot that sees behind the sofa backs.
        { id: "behind", position: [5.0, 1.6, 1.3], lookAt: [2.9, 0.6, 2.0], links: ["front"] },
      ],
      start: "front",
      figures: [
        { id: "margo", face: "teal", position: [1.4, 0.44, 2.55], facing: 180, sitting: true },
        { id: "bart", face: "rust", position: [2.05, 0.44, 2.55], facing: 180, sitting: true },
        { id: "dev", face: "mustard", position: [2.95, 0.44, 2.55], facing: 180, sitting: true },
        { id: "jules", face: "yellow", position: [3.6, 0.44, 2.55], facing: 180, sitting: true },
        { id: "wen", face: "green", position: [2.05, 0, 3.3], facing: 180, sitting: true },
        { id: "tamsin", face: "violet", position: [5.25, 0.44, 3.45], facing: 270, sitting: true },
        { id: "nacho", face: "navy", position: [5.25, 0.44, 4.3], facing: 270, sitting: true },
        { id: "veto", face: "ink", position: [5.05, 0.5, 3.45], facing: 270 },
      ],
      props: [
        // Two sofas pushed together, Margo+Bart and Dev+Jules; a third for Tamsin+Nacho.
        ...sofa("sofa-a", 0.9, 2.5, 2.0, 3.0, "s"),
        ...sofa("sofa-b", 2.5, 4.1, 2.0, 3.0, "s"),
        ...sofa("sofa-c", 4.9, 5.8, 3.0, 4.8, "w"),
        { id: "blanket-a", position: [1.7, 0.5, 2.75], size: [1.2, 0.06, 0.5], color: "#cdbfa6" },
        { id: "blanket-b", position: [3.3, 0.5, 2.75], size: [1.2, 0.06, 0.5], color: "#b9c2b0" },
        { id: "blanket-c", position: [5.1, 0.5, 3.9], size: [0.5, 0.06, 1.4], color: "#c7b3a8" },
        // Stand-in for the held hands: Bart's (rust) and Jules's (yellow) arms meet
        // behind Dev, below the top of the sofa backs, so the backs hide them from the front.
        { id: "hand-bart", position: [2.6, 0.68, 1.93], size: [0.6, 0.07, 0.07], color: "#B5532A" },
        { id: "hand-jules", position: [3.2, 0.68, 1.93], size: [0.6, 0.07, 0.07], color: "#E5C33A" },
        { id: "glass", position: [2.48, 0.85, 3.2], size: [0.07, 0.13, 0.07], color: "#6b1e2a" },
        { id: "tv", position: [2.6, 1.0, 5.92], size: [1.3, 0.75, 0.08], color: "#2a2622" },
        { id: "tv-stand", position: [2.6, 0.25, 5.78], size: [1.6, 0.5, 0.35], color: WOOD },
        // Through the kitchen doorway, on the far wall.
        { id: "calendar", position: [4.0, 1.45, -2.95], size: [0.8, 1.0, 0.03], color: "#ffffff", bird: "kestrel", text: "NIGHTS" },
      ],
    },
    {
      id: "dent",
      damage: "Dent, dining room, north wall",
      cause: "margo",
      rooms: [
        { id: "dining", min: [0, 0], max: [6, 5], height: 2.6, openings: [{ wall: "e", from: 2.1, to: 3.1 }] },
        { id: "hall", min: [6, 1], max: [8, 4], height: 2.6, openings: [{ wall: "w", from: 2.1, to: 3.1 }] },
      ],
      vantages: [
        { id: "door", position: [5.5, 1.6, 4.4], lookAt: [2.8, 1, 2.4], links: ["ne", "sw"] },
        { id: "sw", position: [0.6, 1.6, 4.5], lookAt: [3, 1, 2.4], links: ["door", "nw"] },
        { id: "nw", position: [0.6, 1.6, 0.6], lookAt: [3, 1, 3], links: ["sw", "ne"] },
        { id: "ne", position: [5.4, 1.6, 0.6], lookAt: [2.5, 1, 3], links: ["nw", "door"] },
      ],
      start: "door",
      figures: [
        // Seats: Nacho and Saoirse have swapped (he is at the Kestrel place, she at the Nightjar one).
        { id: "bart", face: "rust", position: [2, 0.45, 1.6], facing: 180, sitting: true },
        { id: "nacho", face: "navy", position: [3, 0.45, 1.6], facing: 180, sitting: true },
        { id: "tamsin", face: "violet", position: [4, 0.45, 1.6], facing: 270, sitting: true },
        { id: "margo", face: "teal", position: [2, 0, 3.95], facing: 0 },
        { id: "wen", face: "green", position: [3, 0.45, 3.6], facing: 0, sitting: true },
        { id: "saoirse", face: "red", position: [3.7, 0.45, 3.6], facing: 270, sitting: true },
        { id: "dev", face: "mustard", position: [0.7, 0, 2.6], facing: 90 },
        { id: "jules", face: "yellow", position: [5.3, 0, 2.6], facing: 90 },
      ],
      props: [
        { id: "table", position: [3, 0.375, 2.6], size: [3.0, 0.75, 1.1], color: WOOD },
        ...places.map(([x, z], i): Prop => ({
          id: `chair-${i}`, position: [x, 0.225, z], size: [0.45, 0.45, 0.45], color: "#9b7b55",
        })),
        ...places.map(placeCard),
        // Mid-air, just past Bart's head, heading for the north wall.
        { id: "loaf", position: [2.05, 1.3, 1.95], size: [0.28, 0.14, 0.18], color: "#a8743a" },
      ],
    },
  ],
};
