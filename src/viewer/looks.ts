import { growPoint } from "../game/enlarge";
import type { Scene, Vec3 } from "../game/types";

// How each scene is lit in the "card" look, keyed by scene id (the present-day
// house has no id and is "house"). Kept here, not in the game data: the
// puzzle never depends on any of it. Times and weather follow docs/design.md.
//
// Two states must never be confused: the present-day empty house is flat,
// cool, slightly washed-out grey daylight with no pooled light; a moment is
// warmer and has its own time of day and weather.

export type Weather = "present" | "day" | "low" | "night" | "rain" | "fire";

export interface Look {
  weather: Weather;
  /** Flat sky bands: zenith, horizon, and ground haze below the horizon. */
  sky: [top: string, horizon: string, below: string];
  /** The one directional light: colour, intensity, and the direction it shines from. */
  sun: { color: string; intensity: number; from: Vec3 };
  /** Ambient from above and from below (hemisphere). */
  hemi: { sky: string; ground: string; intensity: number };
  /** Multipliers on ambient for indoor and outdoor surfaces (rooms lit at night, rain-dark gardens). */
  indoor: Vec3;
  outdoor: Vec3;
  /** How bright a surface is in direct light (sun, lamp, fire): the lit tone. */
  lit: number;
  /** Sunlight falls through windows onto floors. */
  pools: boolean;
  /** Frozen rain in the air outside. */
  rain?: boolean;
  /** A fire's light: where, and its colour. */
  fire?: { at: Vec3; color: string };
  /** Colour grade on the house (figures are never graded): saturation 1 = as painted, and a multiply tint. */
  grade: { saturation: number; tint: string; lift: number };
  /** Multiply on the figures, so a cutout does not glow at night. */
  figures: Vec3;
  /** Backdrop cards (neighbouring roofs, hedges): near and far colour. */
  backdrop: [near: string, far: string];
}

const DAY: Look = {
  weather: "day",
  sky: ["#8fb8d8", "#e9e2cf", "#d9cfb8"],
  sun: { color: "#fff1d6", intensity: 1.35, from: [-5, 9, 6] },
  hemi: { sky: "#fff6e6", ground: "#b5a68e", intensity: 2.0 },
  indoor: [1, 0.98, 0.95],
  outdoor: [1, 1, 1],
  lit: 1.25,
  pools: true,
  grade: { saturation: 1.0, tint: "#fffaf0", lift: 0 },
  figures: [1, 1, 1],
  backdrop: ["#a9b3a2", "#c7cbc0"],
};

const LOW_SUN: Look = {
  ...DAY,
  weather: "low",
  sky: ["#8ea7c6", "#f2d7ae", "#d8c3a2"],
  sun: { color: "#ffd9a8", intensity: 1.45, from: [-8, 4, 3] },
  hemi: { sky: "#ffe9cf", ground: "#a8957a", intensity: 1.8 },
  // The rooms' shade a little cooler than the sun, so pale walls stay paint colours in the low light, not tan.
  indoor: [0.97, 0.98, 1.03],
  lit: 1.3,
  grade: { saturation: 1.02, tint: "#fff5e8", lift: 0 },
  backdrop: ["#a5a698", "#c9c2b0"],
};

const MORNING: Look = {
  ...LOW_SUN,
  sky: ["#9db9d6", "#f4e4c4", "#ddd0b6"],
  sun: { color: "#ffe6c0", intensity: 1.4, from: [9, 5, -4] },
};

const NIGHT: Look = {
  weather: "night",
  sky: ["#0d1428", "#26304c", "#1a1f2c"],
  // Moonlight stays below the lit step: outside is all one cool tone.
  sun: { color: "#9fb2e0", intensity: 0.12, from: [4, 9, -3] },
  // A light ground colour lifts the ceilings: lamplight bounced off the floor.
  hemi: { sky: "#d6dcec", ground: "#b4ab9a", intensity: 1.7 },
  // Rooms have their lights on: warm inside, moonlit blue outside.
  // Lamplight is warm but not brown: whites stay near white, painted colours stay true.
  indoor: [1.22, 1.13, 0.98],
  outdoor: [0.26, 0.31, 0.5],
  lit: 1.3,
  pools: false,
  grade: { saturation: 1.0, tint: "#fffaf2", lift: 0 },
  figures: [0.98, 0.95, 0.9],
  backdrop: ["#1c2336", "#262e46"],
};

const RAIN: Look = {
  weather: "rain",
  sky: ["#8c959c", "#b9bdbb", "#a3a49c"],
  sun: { color: "#e6eaee", intensity: 0.15, from: [-2, 9, 3] },
  hemi: { sky: "#eef0ee", ground: "#8f8a7e", intensity: 2.1 },
  indoor: [0.98, 0.94, 0.88],
  outdoor: [0.78, 0.8, 0.8],
  lit: 1.1,
  pools: false,
  rain: true,
  grade: { saturation: 0.9, tint: "#f6f4ee", lift: 0 },
  figures: [0.95, 0.95, 0.94],
  backdrop: ["#8e958f", "#acb0aa"],
};

const FIRE: Look = {
  ...NIGHT,
  weather: "fire",
  sky: ["#120f1e", "#3a2630", "#1e1a20"],
  // The pergola, where the house is built (src/game/enlarge.ts).
  fire: { at: growPoint([4, 1.8, -7.5]), color: "#ff9a4a" },
  outdoor: [0.3, 0.28, 0.4],
  backdrop: ["#231c28", "#2e2432"],
};

/** The empty house: flat, cool, slightly washed-out grey daylight; no pooled light. */
const PRESENT: Look = {
  weather: "present",
  sky: ["#b8c0c6", "#d7dadb", "#c4c4bf"],
  sun: { color: "#eef2f6", intensity: 0.5, from: [-3, 9, 4] },
  hemi: { sky: "#eef1f3", ground: "#a6a49d", intensity: 2.3 },
  indoor: [0.97, 0.99, 1.02],
  outdoor: [0.97, 0.99, 1.02],
  lit: 0.45,
  pools: false,
  grade: { saturation: 0.78, tint: "#eef2f4", lift: 0.02 },
  figures: [1, 1, 1],
  backdrop: ["#aab0b0", "#c6caca"],
};

/** Per scene id. Unbuilt moments are listed so they get the right weather when built. */
export const LOOKS: Record<string, Look> = {
  // Not dated (visit after departures); Not specified; overcast daytime.
  house: { ...PRESENT, sky: ["#B8BEC0","#D1D0C8","#C5C2B7"], sun: {"from":[-3,9,4],"color":"#EEF2F4","intensity":0.35} },
  // 12 Apr 2024; Not specified; afternoon is an art choice.
  m1: { ...DAY, sky: ["#A9BDC4","#E5DDCB","#C5C2B7"], sun: {"from":[-5,9,6],"color":"#FFF1D6","intensity":1.25} },
  // 12 Apr 2024; Not specified; same afternoon.
  m2: { ...DAY, sky: ["#AFBEC2","#E5DECE","#C5C2B7"], sun: {"from":[-6,8,6],"color":"#FFF0D2","intensity":1.2} },
  // 26 Apr 2024; Not specified; game-night lighting.
  g1: { ...NIGHT, sky: ["#252734","#494854","#2E2C36"], sun: {"from":[4,9,-3],"color":"#B9C2D0","intensity":0.16} },
  // 26 Apr 2024; Not specified; later same game night.
  g2: { ...NIGHT, sky: ["#232530","#43434E","#2E2C36"], sun: {"from":[5,9,-3],"color":"#BEC3CE","intensity":0.14} },
  // 1 May 2024; 6:40 clock; morning from daylight context.
  m3: { ...MORNING, sky: ["#B9C6C8","#ECE2C8","#C5C2B7"], sun: {"from":[9,5,-4],"color":"#FFE6C0","intensity":1.35} },
  // 1 May 2024; 3:10 clock; night explicit.
  m4: { ...NIGHT, sky: ["#232432","#44424E","#2E2C36"], sun: {"from":[4,9,-3],"color":"#B7BFD0","intensity":0.12} },
  // 1 May 2024; 8:15 clock; rainy morning art choice.
  m5: { ...RAIN, sky: ["#9CA6AA","#CBCBC2","#C5C2B7"], sun: {"from":[-2,9,3],"color":"#E6EAEE","intensity":0.15} },
  // 7–21 May 2024 (week 4 suggests 7 May); Not specified; night explicit.
  m6: { ...NIGHT, sky: ["#292B38","#4A4A56","#2E2C36"], sun: {"from":[4,9,-3],"color":"#BDC5D2","intensity":0.16} },
  // 7–21 May 2024 (week 4 suggests 7 May); Not specified; same night.
  m7: { ...NIGHT, sky: ["#2E303C","#50505A","#2E2C36"], sun: {"from":[4,8,-2],"color":"#C0C6D0","intensity":0.16} },
  // 7–21 May 2024 (week 5 suggests 14 May); Not specified; late afternoon art choice.
  m8: { ...LOW_SUN, sky: ["#BCC1BF","#E8D8BC","#C5C2B7"], sun: {"from":[-8,4,3],"color":"#FFE0BA","intensity":1.35} },
  // 7–21 May 2024 (week 6 suggests 21 May); 7:05 clock; daylight explicit, AM art choice.
  m9: { ...MORNING, sky: ["#B5C3C7","#E7DDC7","#C5C2B7"], sun: {"from":[8,4,-3],"color":"#FFE5C2","intensity":1.25} },
  // 28 May 2024; Not specified; night explicit.
  m10: { ...FIRE, sky: ["#29232E","#564047","#2E2C36"], sun: {"from":[4,9,-3],"color":"#C1B8C9","intensity":0.12} },
  // 28 May 2024; Not specified; same night.
  m10a: { ...FIRE, sky: ["#2D2630","#59444A","#2E2C36"], sun: {"from":[4,9,-3],"color":"#C4BDCB","intensity":0.12} },
  // 28 May 2024; Not specified; same night.
  m11: { ...FIRE, sky: ["#302832","#5B454B","#2E2C36"], sun: {"from":[4,9,-3],"color":"#C5BFCD","intensity":0.12} },
  // 28 May 2024; Not specified; same wet night.
  m12: { ...FIRE, sky: ["#34323C","#5B5258","#2E2C36"], sun: {"from":[4,9,-3],"color":"#C7C5CF","intensity":0.1}, rain: true },
  // 15 Jun 2024; Not specified; daytime explicit.
  m13: { ...DAY, sky: ["#BCC7C8","#E8E3D3","#C5C2B7"], sun: {"from":[-3,11,5],"color":"#FFF2D8","intensity":1.3} },
  // 17 Jun 2024; Not specified; daytime explicit.
  m14: { ...DAY, sky: ["#C4CACC","#E5E3D9","#C5C2B7"], sun: {"from":[5,10,4],"color":"#F6F1E4","intensity":0.8} },
};

/**
 * The garden and the house's outside life in a scene, by scene id: how far the year has grown (0 mid-April, 1 mid-June;
 * dates from the chapters, src/game/deposit.ts), whether the ground is wet (rain), and the vacant present day (no
 * growth counted: cut back, weeds in the path, an empty window box, no lights). Decoration only: none of it is placed
 * where a figure or a prop of the scene stands (see facade.ts and grounds.ts).
 */
export interface Garden {
  growth: number;
  vacant?: boolean;
  wet?: boolean;
}

export const GARDENS: Record<string, Garden> = {
  house: { growth: 0.9, vacant: true },
  m1: { growth: 0.08 }, // 12 April
  m2: { growth: 0.08 },
  g1: { growth: 0.3 }, // 26 April
  g2: { growth: 0.3 },
  m3: { growth: 0.38 }, // 1 May
  m4: { growth: 0.38 },
  m5: { growth: 0.38, wet: true }, // the rainy morning
  m6: { growth: 0.5 }, // week 4
  m7: { growth: 0.5 },
  m8: { growth: 0.62 }, // week 5
  m9: { growth: 0.72 }, // week 6
  m10: { growth: 0.8 }, // 28 May
  m10a: { growth: 0.8 },
  m11: { growth: 0.8 },
  m12: { growth: 0.8, wet: true }, // the same night, raining
  m13: { growth: 1 }, // 15 June
  m14: { growth: 1 },
};

export function gardenFor(scene: Scene): Garden {
  const id = (scene as { id?: string }).id;
  if (id && GARDENS[id]) return GARDENS[id];
  if (!id || scene.outside === "grey") return GARDENS.house;
  return { growth: 0.6 };
}

export function lookFor(scene: Scene): Look {
  const id = (scene as { id?: string }).id;
  if (id && LOOKS[id]) return LOOKS[id];
  if (scene.outside === "grey") return PRESENT;
  if (scene.outside === "night") return NIGHT;
  return DAY;
}

// ---------------------------------------------------------------- switches

export type Quality = "low" | "med" | "high";

export interface Switches {
  /** "plain": exactly the grey-box rendering; "card": the painted card model. */
  look: "plain" | "card";
  /** Ink lines on architecture and props. */
  line: boolean;
  /** A thin paper-white rim round each figure. */
  rim: boolean;
  /** Props drawn as their shapes (Prop.shape, Prop.strand) in the card look; `?shape=0` draws every box. */
  shape: boolean;
  /** Forced quality, or null to choose from measured frame time. */
  quality: Quality | null;
}

export function readSwitches(search = location.search): Switches {
  const p = new URLSearchParams(search);
  const q = p.get("q");
  return {
    look: p.get("look") === "plain" ? "plain" : "card",
    line: p.get("line") !== "0",
    rim: p.get("rim") !== "0",
    shape: p.get("shape") !== "0",
    quality: q === "low" || q === "med" || q === "high" ? q : null,
  };
}
