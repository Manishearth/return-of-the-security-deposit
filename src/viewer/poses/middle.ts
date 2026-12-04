import { KNIT, type Arm, type PoseTable } from "./model";

/** Hands clasped low in front. */
const CLASP: Arm = { fwd: 4, out: -14, elbow: 32 };
/** A hand pressed to the belly, laughing. */
const BELLY: Arm = { fwd: 20, out: -12, elbow: 75 };
/** Startled: hand half-raised, just let go of something. */
const STARTLED: Arm = { fwd: 30, out: 18, elbow: 55 };
/** Braced on the knee, stooping or half-risen. */
const KNEE: Arm = { fwd: 40, out: 8, elbow: 15 };
/** Slightly forward, loose. */
const EASY: Arm = { fwd: 10, out: 9, elbow: 25 };

/** Moments m5 to m9. */
export const MIDDLE: PoseTable = {
  m5: {
    // Umbrella shaft in the right hand held out over mustard, the lifted spade's handle in the left; eyes on the dug bed.
    violet: { head: -24, yaw: -10, lean: 6, reach: [[1.08, 0.95, -4.88], [1.0, 1.15, -4.85]] },
    // Standing over the hole and the lolly stick, head bowed, hands clasped.
    mustard: { head: -32, lean: 8, arms: [CLASP, CLASP] },
    // Upstairs at the sunroom window, palms on the glass, looking down at the garden.
    green: { head: -22, lean: 4, reach: [[0.17, 4.04, -2.96], [0.63, 4.04, -2.96]] },
  },
  m6: {
    // Phone (right hand, from data) raised to the well, looking down at it; left hand open, the binder just dropped.
    teal: { head: -18, lean: 6, arms: [STARTLED, STARTLED] },
    // Half-risen on the steps, left hand out to teal (data), right braced on the knee, looking up at her.
    // (The data's arm is claimed by the cat beside him, so the reach is repeated here.)
    navy: { head: 12, arms: [KNEE, KNEE], reach: [[4.325, 1.4, -3.455], null] },
    // At the plank, left hand on it, head turned to the sketchbook.
    rust: { head: -14, yaw: 40, reach: [[0.95, -1.57, -1.95], null], arms: [EASY, EASY] },
    // On the crate, holding the sketchbook open over the plank to her right, looking down at it.
    yellow: { head: -22, yaw: -35, reach: [[0.84, -1.5, -1.99], [1.19, -1.5, -1.99]] },
  },
  m7: {
    // Phone held up and a hand on green's wrist (both from data); turned to look up at green.
    // (Both data arms start on her left; the phone arm is repeated here on the right.)
    teal: { head: 10, yaw: 30, reach: [null, [7.12, 1.3, 1.88]] },
    // Stooped, left wrist held, the glass tipping in her right hand; looking down at the spill.
    green: { head: -20, yaw: -10, reach: [[7.12, 0.82, 1.6], [7.56, 0.84, 1.54]] },
    // Head in his hands.
    mustard: { head: -18, lean: 14, reach: [[8.215, 1.27, 1.89], [8.485, 1.27, 1.89]] },
    // In the doorway with the pizza box, laughing towards yellow.
    rust: { head: 14, yaw: -30, reach: [[5.85, 0.97, -1.15], [5.85, 0.97, -0.92]] },
    // Laughing, a hand on her belly, the other at the box; turned to rust.
    yellow: { head: 14, yaw: 30, arms: [BELLY, BELLY], reach: [[6.0, 1.04, -0.92], null] },
  },
  m8: {
    // Hauling the mattress behind her (arms from data), leaning into the pull.
    // (The data's arms start below the upstairs floor, so they are not picked up; the hands are repeated here.)
    teal: { lean: 18, knees: 16, head: 10, reach: [[3.3, 3.42, 0.85], [3.85, 3.42, 0.85]] },
    // Holding the shelf out (arms from data), looking down the hall at rust.
    green: { head: 0, lean: 4 },
    // Agape, palms up.
    rust: { head: 6, reach: [[4.67, 3.815, 4.68], [5.43, 3.815, 4.68]] },
    // Holding the box out (data), looking at yellow.
    mustard: { head: -12, lean: 6 },
    // Pushing a sock down into the box (left hand from data), turned to it.
    yellow: { head: -22, yaw: 45, lean: 10, arms: [EASY, EASY] },
    // Outside the door, knitting, eyes up from the needles to teal and the mattress.
    pink: { head: -6, yaw: -16, arms: [KNIT, KNIT] },
    // On the stairs facing down, looking at the key navy holds up.
    violet: { head: -35, yaw: -8, arms: [EASY, EASY] },
    // Holding up the key (data), looking at it.
    navy: { head: 10, yaw: 10, arms: [EASY, EASY] },
    // Coming up the stairs, looking up at the key.
    red: { head: 10, arms: [EASY, EASY] },
  },
  m9: {
    // Stooped to the kick drum, peeling the sticker (right hand from data), left braced on her knee.
    red: { lean: 45, knees: 30, head: -10, arms: [{ fwd: 0, out: 10, elbow: 30 }, KNEE] },
    // Holding the bin bag out to navy, one hand from data and the other at its neck; looking at him.
    violet: { head: -8, reach: [[2.72, -1.62, 0.8], null] },
    // On the throne, sticks raised, looking up at the door.
    navy: { head: 4, reach: [[0.515, -1.12, 0.315], [0.515, -1.12, 0.685]] },
  },
};
