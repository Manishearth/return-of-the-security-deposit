import { FLUNG, HANG, KNIT, TABLE, type Arm, type PoseTable } from "./model";

// Local arm presets for these moments.
/** Hands back on the floor, propping up a body that has just sat down hard. */
const PROP_BACK: Arm = { fwd: -35, out: 22, elbow: 0 };
/** Hugging the knees, curled up. */
const HUG: Arm = { fwd: 50, out: -12, elbow: 75 };
/** Holding something open at chest height in front (a binder). */
const BINDER: Arm = { fwd: 15, out: 10, elbow: 105 };
/** Clapping: forearms meeting in front of the chest. */
const CLAP: Arm = { fwd: 25, out: -6, elbow: 100 };
/** One arm up, waving. */
const WAVE: Arm = { fwd: 15, out: 150, elbow: 30 };
/** A hand up by the face (shock, or a hand to the mouth). */
const TO_FACE: Arm = { fwd: 25, out: -10, elbow: 140 };
/** A hand on the hip, near enough: elbow out, forearm back in. */
const HIP: Arm = { fwd: -10, out: 40, elbow: -20 };
/** A hand on a shoulder strap: forearm up across the chest. */
const STRAP: Arm = { fwd: 6, out: 10, elbow: 110 };
/** Hands thrown up, recoiling. */
const RECOIL: Arm = { fwd: 60, out: 18, elbow: 70 };

/** Moments m1 to m4 and the two game nights. */
export const EARLY: PoseTable = {
  m1: {
    // Front end of the wardrobe, which is behind him: both hands back on its end, leaning forward to haul.
    rust: { lean: 12, knees: 18, head: 0, yaw: 0, reach: [[3.45, 1.0, 6.92], [3.95, 1.0, 6.92]] },
    // Tripped on the mat and sat down hard: propped on his hands, looking up at the wardrobe.
    navy: { lean: -12, head: 12, arms: [PROP_BACK, PROP_BACK] },
    // Pointing at the pantry room door (the arm is in the data); looking where she points; tote strap in the other hand.
    yellow: { head: 6, yaw: -35, arms: [STRAP, HANG] },
    // Arm round her (in the data); the other hand at her side, looking at her.
    mustard: { yaw: 10, head: -4 },
    // The binder held open in front of her, eyes on it.
    teal: { head: -14, arms: [BINDER, BINDER] },
    // On the stair, knitting, looking down at the newcomer.
    pink: { head: -12, arms: [KNIT, KNIT] },
    olive: { head: -18, arms: [CLAP, CLAP] },
    stripes: { arms: [WAVE, HIP] },
    green: { head: 6, arms: [CLAP, CLAP] },
    // At the gallery edge, leaning to look down, clapping.
    violet: { lean: 8, head: -28, arms: [CLAP, CLAP] },
    // Just in from the porch, climbing helmet in her hand.
    red: { reach: [null, [4.04, 0.86, 9.9]] },
  },
  m2: {
    // Down on his haunches at the door frame, sawing: right hand on the saw, left steadying the frame.
    rust: { kind: "crouch", lean: 25, head: -10, reach: [[3.06, 0.9, 5.93], [3.075, 0.69, 5.55]] },
    // A hand on the wardrobe door, peering at it.
    yellow: { lean: 8, head: -6, reach: [null, [3.48, 1.09, 6.91]] },
    // Curled up inside, hugging the knees, head down.
    grey: { lean: 30, head: -20, arms: [HUG, HUG] },
  },
  g1: {
    // On his chair, knees bent, both arms flung up and out (the left is the arm reaching for the lamp in the data).
    olive: { knees: 14, head: 18, arms: [FLUNG, FLUNG] },
    pink: { head: 22, arms: [KNIT, KNIT] },
    stripes: { head: 28, lean: -8, arms: [TABLE, TABLE] },
    violet: { head: 30, lean: -10, arms: [RECOIL, RECOIL] },
    mustard: { head: 28, arms: [TABLE, TO_FACE] },
    yellow: { head: 28, arms: [TABLE, TABLE] },
    green: { head: 32, lean: -6, arms: [TABLE, TABLE] },
  },
  g2: {
    olive: { head: -8, arms: [TABLE, TABLE] },
    // Behind him, holding the knitting up across his shoulders, looking down at it.
    pink: { lean: 8, head: -22, reach: [[0.83, 1.16, 1.99], [0.42, 1.15, 2.0]] },
    // Half out of her chair, arms open (in the data), looking up at the newcomer.
    stripes: { head: 18 },
    green: { head: -20, arms: [TABLE, TABLE] },
    mustard: { head: -24, lean: -6, arms: [RECOIL, TABLE] },
    violet: { head: -24, arms: [TABLE, TABLE] },
    yellow: { head: -20, arms: [TABLE, TABLE] },
    // In the doorway, a hand back on the roller bag's handle.
    sky: { head: -4, reach: [[3.61, 1.0, 2.8], null] },
  },
  m3: {
    // Hands still open where the jar was, looking down at it falling.
    mustard: { lean: 6, head: -35, reach: [[0.09, 0.95, -1.46], [0.09, 0.95, -1.14]] },
    // Gloved, spraying the counter: bottle in the left, the right flat on the counter edge.
    teal: { lean: 10, head: -30, reach: [[-1.14, 1.26, -1.75], [-1.14, 1.01, -2.05]] },
  },
  m4: {
    // At the counter over the griddle: one hand on the counter by it, the other up at the mouth, eating.
    grey: { lean: 10, head: -14, reach: [[-1.48, 0.96, -1.0], null], arms: [TABLE, TO_FACE] },
    // In the doorway, both hands over the mouth.
    yellow: { head: -6, reach: [[2.99, 1.36, 0.06], [2.99, 1.36, -0.06]] },
  },
};
