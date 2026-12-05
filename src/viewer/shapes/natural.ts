import type { Vec3 } from "../../game/types";

// Dev only (the gallery, shapes.html, and CATALOGUE.md): the box each everyday shape was drawn for, its usual colour
// and where it belongs. A prop may use any box: these are the sizes the shapes look best at.

export interface Natural {
  size: Vec3;
  color: string;
  /** Prop.shapeColors, when the house sets them (otherwise the shape's own defaults). */
  colors?: string[];
  room: string;
}

export const NATURAL: Record<string, Natural> = {
  // home.ts: the house's own fixtures, at the sizes and colours house.ts gives them.
  bed: { size: [0.9, 0.95, 1.95], color: "#8a6a4a", colors: ["#ece6d8", "#f7f3ea"], room: "bedroom" },
  wardrobe: { size: [1, 2, 0.6], color: "#a88a66", room: "bedroom" },
  bath: { size: [1.7, 0.62, 0.7], color: "#f4f2ec", colors: ["#e3e9ea", "#c9ccd1"], room: "bathroom" },
  "bath-screen": { size: [0.75, 1.44, 0.03], color: "#cfe3e8", colors: ["#c9ccd1"], room: "bathroom" },
  "shower-riser": { size: [0.15, 1.2, 0.12], color: "#c9ccd1", room: "bathroom" },
  basin: { size: [0.55, 0.88, 0.45], color: "#f4f2ec", colors: ["#e3e9ea", "#c9ccd1"], room: "bathroom" },
  "mirror-cabinet": { size: [0.5, 0.6, 0.13], color: "#f4f2ec", colors: ["#b9c7cc"], room: "bathroom" },
  toilet: { size: [0.38, 0.8, 0.68], color: "#f4f2ec", colors: ["#c4d4d8", "#c9ccd1"], room: "bathroom" },
  "towel-rail": { size: [0.5, 1, 0.1], color: "#c9ccd1", room: "bathroom" },
  radiator: { size: [0.6, 0.6, 0.1], color: "#f4f2ec", colors: ["#c9ccd1"], room: "any room, on a wall" },
  "shower-cubicle": { size: [0.9, 2, 0.9], color: "#cfe3e8", colors: ["#f4f2ec", "#c9ccd1"], room: "bathroom" },

  // hall-clutter.ts
  bicycle: { size: [1.7, 1.05, 0.5], color: "#567b69", room: "hall, shed, garden" },
  "boot-rack": { size: [1, 0.75, 0.36], color: "#cfb184", room: "hall, porch, back door" },
  "plate-rack": { size: [1.3, 1.1, 0.3], color: "#bd943f", room: "kitchen, on a wall" },
  "pot-plant": { size: [0.3, 0.45, 0.3], color: "#55713d", room: "any room, sill, patio" },
  "drying-rack": { size: [1.3, 1.5, 0.65], color: "#ded4b6", room: "utility, bathroom, bedroom" },

  // kitchenware.ts
  mug: { size: [0.12, 0.1, 0.09], color: "#c5a16b", room: "kitchen, any table" },
  "mug-row": { size: [0.75, 0.11, 0.1], color: "#c5a16b", room: "kitchen shelf" },
  teapot: { size: [0.24, 0.16, 0.15], color: "#d7c39a", room: "kitchen, dining" },
  bottles: { size: [0.32, 0.3, 0.1], color: "#35472e", room: "kitchen, pantry" },
  "utensil-crock": { size: [0.2, 0.42, 0.2], color: "#eee2c3", room: "kitchen worktop" },
  "bowl-stack": { size: [0.3, 0.18, 0.3], color: "#354b62", room: "kitchen" },
  "chopping-boards": { size: [0.45, 0.4, 0.1], color: "#dfbf88", room: "kitchen worktop, against the wall" },
  "towel-on-rail": { size: [0.5, 0.45, 0.08], color: "#efe6d0", room: "kitchen (oven door, cupboard), bathroom" },
  "wash-bowl": { size: [0.38, 0.16, 0.32], color: "#536e8d", room: "kitchen sink, utility" },
  detergents: { size: [0.36, 0.34, 0.12], color: "#3f5149", room: "kitchen, utility, under the sink" },

  // soft-goods.ts
  "cushion-tower": { size: [0.6, 1.5, 0.6], color: "#53616f", room: "living room, bedroom corner" },
  "scatter-cushion": { size: [0.45, 0.16, 0.45], color: "#53616f", room: "sofa, bed, floor" },
  "folded-blanket": { size: [0.6, 0.14, 0.45], color: "#53616f", room: "bed foot, sofa, chest" },
  "laundry-basket": { size: [0.45, 0.45, 0.35], color: "#efe6d0", room: "bedroom, bathroom, landing" },
  "apron-rail": { size: [1.8, 1, 0.12], color: "#4a4f5a", room: "kitchen, workshop, studio wall" },
  "coat-hook": { size: [0.45, 1, 0.14], color: "#b6a18a", room: "hall, back of a door" },
  "shoulder-bag": { size: [0.35, 0.6, 0.12], color: "#bda78e", room: "hall hook, chair back, floor" },
  "shoe-pair": { size: [0.24, 0.12, 0.28], color: "#4a4f5a", room: "hall, bedroom (taller box: boots)" },
  "fabric-rolls": { size: [0.7, 0.26, 0.3], color: "#53616f", room: "sewing room, studio, shelf" },
  "towel-stack": { size: [0.35, 0.2, 0.25], color: "#53616f", room: "bathroom shelf, airing cupboard" },

  // room-things.ts
  "desk-lamp": { size: [0.22, 0.45, 0.3], color: "#64734b", room: "study, bedroom desk" },
  "book-row": { size: [0.4, 0.28, 0.2], color: "#d8bb78", room: "any shelf" },
  "book-pile": { size: [0.28, 0.16, 0.22], color: "#d8bb78", room: "table, floor, bedside" },
  "canvas-stack": { size: [1, 1.6, 0.35], color: "#efe6d0", room: "studio, against a wall" },
  easel: { size: [0.65, 1.65, 0.6], color: "#815939", room: "studio, sunroom" },
  "brush-crock": { size: [0.26, 0.42, 0.18], color: "#eee2c3", room: "studio, table" },
  "keyboard-stand": { size: [1.3, 0.9, 0.9], color: "#555c65", room: "music room, living room" },
  speaker: { size: [0.25, 0.4, 0.25], color: "#9eaa9a", room: "living room, music room" },
  amp: { size: [0.5, 0.55, 0.28], color: "#3c4545", room: "music room, garage" },
  "cable-coil": { size: [0.35, 0.06, 0.35], color: "#343333", room: "floor of a music room, garage" },
  "record-crate": { size: [0.4, 0.35, 0.35], color: "#c9b28b", room: "living room floor" },
  projector: { size: [0.35, 0.18, 0.25], color: "#d1d4c9", room: "living room table, study" },
  "ironing-board": { size: [1.3, 1.0, 0.4], color: "#566f94", room: "utility, bedroom, kitchen" },
  "step-stand": { size: [1.5, 1.5, 0.9], color: "#90a592", room: "plant stand: sunroom, patio" },

  // outdoor.ts
  "wheelie-bin": { size: [0.6, 1.1, 0.7], color: "#819889", room: "drive, side passage" },
  "recycling-crate": { size: [0.65, 0.55, 0.45], color: "#c8d2ba", room: "drive, back door" },
  "watering-can": { size: [0.45, 0.3, 0.18], color: "#8daaa1", room: "garden, patio, shed" },
  "garden-chair": { size: [0.55, 0.85, 0.55], color: "#c4b18d", room: "garden, patio" },
  barbecue: { size: [0.9, 1, 0.5], color: "#242c2b", room: "patio" },
  "compost-bin": { size: [0.75, 1, 0.75], color: "#9c805a", room: "garden" },
  bucket: { size: [0.3, 0.3, 0.3], color: "#557d86", room: "garden, shed, utility" },
  "bike-pump": { size: [0.25, 0.6, 0.12], color: "#b08a4e", room: "hall, shed" },
  dehumidifier: { size: [0.45, 0.95, 0.3], color: "#454e52", room: "basement, utility, bedroom" },
  "floor-fan": { size: [0.45, 0.55, 0.25], color: "#363d41", room: "bedroom, living room" },
  "empty-pots": { size: [0.6, 0.3, 0.35], color: "#b5673e", room: "patio, shed, greenhouse" },
  broom: { size: [0.35, 1.3, 0.25], color: "#66503b", room: "kitchen corner, porch, shed" },
};
