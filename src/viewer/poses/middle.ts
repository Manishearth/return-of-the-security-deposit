import { KNIT, MOUTH, type Arm, type PoseTable } from "./model";

/** Hands clasped low in front. */
const CLASP: Arm = { fwd: 10, out: 8, elbow: 50, turn: 55 };
/** A hand pressed to the belly, laughing. */
const BELLY: Arm = { fwd: 10, out: 12, elbow: 85, turn: 60 };
/** Startled: hand half-raised, just let go of something. */
const STARTLED: Arm = { fwd: 40, out: 24, elbow: 60, turn: -25 };
/** Braced on the knee, stooping or half-risen. */
const KNEE: Arm = { fwd: 40, out: 8, elbow: 15 };
/** Slightly forward, loose. */
const EASY: Arm = { fwd: 10, out: 9, elbow: 25 };

/** Moments m5 to m9. */
export const MIDDLE: PoseTable = {
  m5: {
    // Umbrella shaft in the right hand held out over mustard, the lifted spade's handle in the left; eyes on the dug bed.
    violet: { head: -30, yaw: -15, lean: 10, reach: [[1.08, 0.95, -4.88], [1.0, 1.15, -4.85]] },
    // Standing over the hole and the lolly stick, head bowed, hands clasped.
    mustard: { head: -40, lean: 10, roll: 6, arms: [CLASP, CLASP] },
    // Upstairs at the sunroom window, palms on the glass (in the data), looking down at the garden.
    green: { head: -30, lean: 8 },
  },
  m6: {
    // Phone (right hand, from data) raised to the well, looking down at it; left hand open, the binder just dropped.
    teal: { head: -25, lean: 10, arms: [STARTLED, STARTLED] },
    // Half-risen from the back door step, feet on the patio below it, left hand out to teal (data), right braced on
    // the knee, looking up at her.
    navy: { head: 18, yaw: 10, lean: 30, knees: 60, step: [-0.2, -0.2], stride: 16, arms: [KNEE, KNEE] },
    // At the plank, left hand on it, head turned to the sketchbook.
    rust: { head: -20, twist: 15, yaw: 35, reach: [[0.95, -1.57, -1.95], null], arms: [EASY, EASY] },
    // On the crate, holding the sketchbook open over the plank (data), looking down at it.
    yellow: { head: -26, yaw: -20, lean: 6 },
  },
  m7: {
    // Phone held up and a hand on green's wrist (both from data); turned to look up at green.
    teal: { head: 14, twist: 15, yaw: 25 },
    // Stooped, left wrist held, the glass tipping in her right hand (data); twisted round to the phone held up behind
    // her, looking up at it.
    green: { twist: -35, yaw: -45, head: 20, roll: -8 },
    // Head in his hands (data).
    mustard: { head: -28, lean: 20 },
    // In the doorway with the pizza box, laughing towards yellow.
    rust: { head: 18, yaw: -30, tilt: { back: 5 }, reach: [[5.85, 0.97, -1.15], [5.85, 0.97, -0.92]] },
    // Laughing, a hand on her belly, the other at the box; turned to rust, bent with it.
    yellow: { head: 16, yaw: 30, lean: 12, arms: [BELLY, BELLY], reach: [[6.0, 1.04, -0.92], null] },
  },
  m8: {
    // Hauling the mattress behind her (hands from data), leaning into the pull, a long stride.
    teal: { lean: 22, knees: 18, head: 12, stride: 36 },
    // Holding the shelf out (hands from data), looking down the hall at rust.
    green: { head: 4, lean: 6, yaw: 10 },
    // Agape, palms up (data), leaning back.
    rust: { head: 12, tilt: { back: 6 } },
    // Holding the box out (data), looking at yellow.
    mustard: { head: -16, lean: 8, roll: 6 },
    // On the top stair, reaching up into the box to push a sock down (left hand from data), turned to it.
    yellow: { head: -10, twist: 25, yaw: 30, lean: 30, step: [0.2, 0], arms: [EASY, EASY] },
    // Outside the door, knitting, eyes up from the needles to teal and the mattress.
    pink: { head: -4, yaw: -30, arms: [KNIT, KNIT] },
    // On the stairs facing down, one foot a tread lower, looking down at the key navy holds up.
    violet: { head: -38, yaw: -10, arms: [{ fwd: 20, out: 10, elbow: 70, turn: 50 }, MOUTH], step: [0, -0.2], stride: 18 },
    // Holding up the key (data), looking at it, one foot a tread up.
    navy: { head: 18, yaw: 15, arms: [EASY, EASY], step: [0, 0.2], stride: -14 },
    // Coming up the stairs, the left foot on the next tread, looking up at the key.
    red: { head: 24, arms: [EASY, EASY], step: [0.2, 0], stride: 30, lean: 6 },
  },
  m9: {
    // Stooped to the kick drum, peeling the sticker (right hand from data), left braced on her knee.
    red: { lean: 50, knees: 34, head: -6, stride: 16, arms: [KNEE, EASY] },
    // Holding the bin bag out to navy, one hand from data and the other at its neck; looking at him.
    violet: { head: -12, lean: 6, reach: [[2.72, -1.62, 0.8], null] },
    // On the throne, sticks raised, looking up at the door.
    navy: { head: 10, yaw: 10, reach: [[0.515, -1.12, 0.315], [0.515, -1.12, 0.685]] },
  },
};
