import { CLAP, FLUNG, FOLD, HANG, HIP, KNIT, MOUTH, TABLE, type Arm, type PoseTable } from "./model";

// Local arm presets for these moments.
/** Hugging the drawn-up knees. */
const HUG: Arm = { fwd: 40, out: 10, elbow: 70, turn: 60, withBody: true };
/** Holding something open at chest height in front (a binder). */
const BINDER: Arm = { fwd: 15, out: 10, elbow: 105 };
/** One arm up, waving. */
const WAVE: Arm = { fwd: 15, out: 150, elbow: 30 };
/** A hand up by the face (shock). */
const TO_FACE: Arm = { fwd: 25, out: 8, elbow: 140, turn: 30 };
/** A hand on a shoulder strap: forearm up across the chest. */
const STRAP: Arm = { fwd: 6, out: 10, elbow: 110, turn: 30 };
/** Hands thrown up, recoiling. */
const RECOIL: Arm = { fwd: 70, out: 24, elbow: 80, turn: -20 };

/** Moments m1 to m4 and the two game nights. */
export const EARLY: PoseTable = {
  m1: {
    // Steady at the front end, facing back along the wardrobe and walking it backwards: both hands under its end, body
    // upright, looking along it at the rear end, mouth open.
    rust: { lean: 8, knees: 12, stride: 10, head: 8, reach: [[4.19, 0.56, 6.91], [3.57, 0.56, 6.78]] },
    // Mid-stumble at the rear end, still gripping it: the right foot caught behind him under the ruck in the mat, that
    // knee buckled to the floor, pitched forward and over to his left (the wall), head up at the corner in the plaster.
    navy: { kneel: "right", lean: 22, tilt: { side: 7 }, head: 16, yaw: 10, reach: [[3.12, 0.62, 8.67], [3.67, 0.6, 8.79]] },
    // Pointing at the pantry room door (the hand is in the data), turned and looking where she points; the other hand
    // on the tote strap.
    yellow: { head: 8, twist: -25, yaw: -30, lean: 4, arms: [STRAP, HANG] },
    // Arm round her (in the data); the other hand at her side, turned to her, head tipped.
    mustard: { twist: 10, yaw: 25, head: -10, roll: 10 },
    // The binder held open in front of her, eyes on it.
    teal: { head: -22, arms: [BINDER, BINDER] },
    // On the stair, knitting, looking down at the newcomer; feet on the tread above.
    pink: { head: -20, yaw: 15, arms: [KNIT, KNIT], step: [0.2, 0.2] },
    // On the stair, clapping, one foot down a tread.
    olive: { head: -25, arms: [CLAP, CLAP], step: [0, 0.2], stride: 12 },
    stripes: { head: 6, roll: -10, tilt: { side: -5 }, arms: [WAVE, HIP] },
    green: { head: 10, arms: [CLAP, CLAP] },
    // At the gallery edge, leaning to look down, clapping.
    violet: { lean: 14, head: -35, arms: [{ ...CLAP, withBody: true }, { ...CLAP, withBody: true }] },
    // Just outside the doorway, the climbing helmet carried in her right hand by its rim (data), fingers over the top.
    red: { head: 4, reach: [null, [3.54, 0.86, 10.29]], palm: [null, [0, -1, 0]] },
  },
  m2: {
    // Down on one knee, both hands around the saw handle, eyes on the cut.
    rust: { kind: "stand", kneel: "both", lean: 15, head: -20, reach: [[3.075, 0.77, 5.44], [3.075, 0.68, 5.39]] },
    // A hand on the wardrobe door (in the data), peering at it.
    yellow: { lean: 12, head: -10, roll: 8 },
    // Curled up inside on the floor, knees drawn up and hugged, head down on them.
    grey: { floor: "up", lean: 22, head: -30, arms: [HUG, HUG] },
  },
  g1: {
    // On his chair, knees bent, both arms flung up: the left straight up a little forward, the lamp's flex wound round
    // that wrist (in the data), the right up and out; head thrown back and turned up to the lamp and the torn rose.
    olive: {
      knees: 16, head: 40, yaw: 18, lean: -6, tilt: { back: 5 }, arms: [FLUNG, FLUNG],
      reach: [[0.74, 2.22, 2.22], null], pole: [[1, -0.4, 0.2], null],
    },
    pink: { head: 25, arms: [KNIT, KNIT] },
    stripes: { head: 30, lean: -12, arms: [TABLE, TABLE] },
    violet: { head: 30, lean: -14, arms: [RECOIL, RECOIL] },
    mustard: { head: 28, lean: -6, arms: [TABLE, TO_FACE] },
    yellow: { head: 30, arms: [TABLE, MOUTH] },
    green: { head: 34, lean: -10, arms: [TABLE, TABLE] },
  },
  g2: {
    olive: { head: -20, roll: 8, arms: [TABLE, TABLE] },
    // Behind him, holding the knitting up across his shoulders, looking down at it. He sits most of a metre in front
    // of her (the house enlarged round them), so she leans well in over the chair back, the chest turned to bring
    // the far (right) hand round to it, the head turned back to look down at it.
    pink: { lean: 34, knees: 14, twist: 28, yaw: -20, head: -22, reach: [[0.83, 1.16, 1.85], [0.42, 1.15, 1.86]] },
    // Half out of her chair, leaning back from the ankles as she rises, arms open (in the data), looking up at the
    // newcomer.
    stripes: { head: 24, tilt: { back: 10 }, lean: 18, knees: 40 },
    green: { head: -25, arms: [TABLE, TABLE] },
    mustard: { head: -28, lean: -10, arms: [RECOIL, TABLE] },
    violet: { head: -26, arms: [TABLE, FOLD] },
    yellow: { head: -22, arms: [TABLE, TABLE] },
    // In the doorway, a hand back on the roller bag's handle.
    sky: { head: -8, yaw: 12, reach: [[3.61, 1.0, 2.8], null] },
    // The cat's right forepaw on the toppling candle (the cat has no other pose: only its paws reach).
    cat: { reach: [null, [1.0, 0.915, 2.945]] },
  },
  m3: {
    // Hands still open where the jar was (in the data), looking down at it falling.
    mustard: { lean: 10, head: -40, knees: 10 },
    // Gloved (the gloves are her hands in the data), spraying the counter. Her hands are pinned only a hand's breadth
    // in front of her (the upper one round the spray bottle, the lower at her waist), so she stands up straight, the
    // chest turned a little left to give the bottle room, and both elbows go out and down to the sides: leaning in
    // put her chest through her own hands.
    teal: { lean: 2, head: -30, twist: 14, pole: [[1, -0.7, -0.1], [-1, -0.8, -0.2]] },
  },
  m4: {
    // Turning a pancake on the griddle, another pancake visible in the other hand.
    grey: { lean: 12, head: -24, reach: [[-1.31, 0.99, -1.18], [-1.15, 1.08, -1.38]] },
    // In the doorway, both hands over the mouth (one box in the data), recoiling.
    yellow: { head: -10, tilt: { back: 6 }, reach: [[2.99, 1.36, 0.06], [2.99, 1.36, -0.06]] },
  },
};
