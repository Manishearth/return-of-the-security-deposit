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
  /** Sky gradient: zenith, horizon, and the ground haze below the horizon. */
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
  house: PRESENT,
  m1: DAY, // move-in, an April afternoon
  m2: DAY,
  g1: NIGHT, // game night
  g2: NIGHT,
  m3: MORNING, // 6:40, daylight in the window
  m4: NIGHT, // 3:10, dark in the window
  m5: RAIN, // 8:15, an umbrella over Dev
  m6: NIGHT, // a Tuesday night
  m7: NIGHT, // the same night
  m8: LOW_SUN, // week 5, late in the day
  m9: LOW_SUN, // 7:05 by the wall clock
  m10: FIRE, // the big night: the pergola alight
  m10a: FIRE,
  m11: FIRE,
  m12: { ...FIRE, rain: true }, // everyone is wet
  m13: DAY, // move-out
  m14: NIGHT, // the basement, late
};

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
