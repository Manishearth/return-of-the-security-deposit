import { CLAP, FLUNG, HANG, HIP, KNIT, MOUTH, TABLE, type Arm, type PoseTable } from "./model";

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
    rust: { lean: 4, knees: 16, stride: 14, head: 10, reach: [[4.16, 0.72, 6.95], [3.58, 0.72, 6.83]] },
    // Mid-stumble at the rear end, still gripping it: the right foot caught behind him under the tall rucked-up mat fold,
    // that knee buckled sharply, torso pitched forward and over to his left toward the gouged wall.
    navy: { kneel: "right", lean: 18, spine: [{ bend: 12 }, { bend: 10 }], feet: [null, { at: [-.088, .02, -.37], toe: [0, 0, -1] }], tilt: { side: 18 }, head: 14, yaw: -12, reach: [[3.64, 0.54, 8.75], [3.93, 0.54, 8.82]] },
    // Pointing at the pantry room door (the hand is in the data), turned and looking where she points; the other hand
    // on the tote strap.
    yellow: { head: 8, twist: -25, yaw: -30, lean: 4, arms: [STRAP, HANG], handShape:["relaxed","point"] },
    // Arm round her (in the data); the other hand at her side, turned to her, head tipped.
    mustard: { twist: 10, yaw: 25, head: -10, roll: 10, lean:4 },
    // The binder held open in front of her, eyes on it.
    teal: { head: -22, arms: [BINDER, BINDER] },
    // On the stair, knitting, looking down at the newcomer; feet on the tread above.
    pink: { head: -20, yaw: 15, arms: [KNIT, KNIT], step: [0.2, 0.2] },
    // On the stair, clapping, one foot down a tread.
    olive: { head: -25, arms: [CLAP, CLAP], step: [0, 0.2], stride: 12, feet: [{ at: [.102, 0, .073] }, { at: [-.102, 0, -.073] }] },
    stripes: { head: 6, roll: -10, tilt: { side: -5 }, arms: [WAVE, HIP] },
    green: { head: 10, arms: [CLAP, CLAP] },
    // At the gallery edge, leaning to look down, clapping.
    violet: { lean: 0, head: -35, arms: [{ ...CLAP, fwd: 75 }, { ...CLAP, fwd: 75 }] },
    // Just outside the doorway, the climbing helmet carried in her right hand by its rim (data), fingers over the top.
    red: { head: 4, reach: [null, [3.54, 0.86, 10.29]], palm: [null, [0, -1, 0]] },
  },
  m2: {
    // Standing under the cut, arms up, both hands round the saw handle overhead, head back and eyes on the cut.
    rust: {
      kind: "stand", lean: -6, knees: 6, head: 32, stride: 10,
      pole: [[1, -0.7, -0.3], [-1, -0.7, -0.3]],
      grip: [{ prop: "saw-handle", offset: [0, 0.03, 0.07] }, { prop: "saw-handle", offset: [0, 0.03, -0.03] }],
    },
    // A hand on the wardrobe door (in the data), peering at it.
    yellow: { lean: 12, head: -10, roll: 8 },
    // Curled up inside along the wardrobe's width, knees drawn up and hugged, head turned to the gap in its back.
    grey: { floor: "up", lean: 14, head: -4, yaw: -70, roll: -6, arms: [HUG, HUG] },
  },
  g1: {
    // On his chair, knees slightly bent, caught mid-wizard-flourish: left hand raised forward gripping the wizard's
    // staff at its upper-middle leather wrap as its orb whacks the lamp sideways, right arm thrown wide in theatrical
    // casting; head tipped up in alarm at the swinging lamp and tearing ceiling rose.
    olive: {
      knees: 12, head: 34, yaw: -22, lean: 6, spine: [{ bend: 4 }, { bend: -6 }],
      arms: [FLUNG, { fwd: 38, out: 62, elbow: 22, turn: -15 }],
      reach: [[0.74, 2.02, 2.34], null], pole: [[0.8, -0.7, 0.2], null],
      handShape: ["grip", "open"],
    },
    pink: { head: 25, arms: [{...KNIT,fwd:60}, {...KNIT,fwd:60}] },
    stripes: { head: 30, lean: -12, arms: [TABLE, TABLE] },
    violet: { head: 30, lean: -14, arms: [RECOIL, RECOIL] },
    mustard: { head: 28, lean: -6, arms: [TABLE, TO_FACE] },
    yellow: { head: 30, arms: [TABLE, MOUTH] },
    green: { head: 34, lean: -10, arms: [TABLE, TABLE] },
  },
  g2: {
    olive: { head: -20, roll: 8, arms: [TABLE, TO_FACE] },
    // Close behind him, holding the knitting wide across his shoulders by its two ends to measure it on him, looking
    // down at it.
    pink: { lean: 14, knees: 8, head: -20, reach: [[0.78, 1.24, 1.84], [0.22, 1.24, 1.84]] },
    // Half out of her chair, leaning back from the ankles as she rises, arms open (in the data), looking up at the
    // newcomer.
    stripes: { head: 24, tilt: { back: 10 }, lean: 18, knees: 40,
      // Open arms now belong to the skeleton; these targets are authored on the plan.
      reach: [[1.4389360024916162, 1.2, 2.9828685195305398], [1.8344888523800524, 1.2, 3.714826129604467]], handShape: ["open", "open"], palm: [[0, 1, 0], [0, 1, 0]],
    },
    green: { head: -25, arms: [TABLE, TABLE] },
    mustard: { head: -28, lean: -10, arms: [RECOIL, TABLE] },
    violet: { head: -26, arms: [TABLE, {fwd:90,out:35,elbow:100}] },
    yellow: { head: -22, arms: [TABLE, TABLE] },
    // In the doorway, a hand back on the roller bag's handle, the other coming up in answer to the open arms.
    sky: { head: -4, yaw: 22, reach: [[3.61, 1.0, 2.8], [2.96, 1.44, 2.4]] },
    // The cat's right forepaw pressed down on the toppling candle (the cat has no other pose: only its paws reach).
    cat: { reach: [null, [1.0, 0.96, 2.91]] },
  },
  m3: {
    // Hands still open where the jar was (in the data), looking down at it falling.
    mustard: { lean: 10, head: -40, knees: 10, palm: [[0, -1, 0], [0, -1, 0]] },
    // Gloved (the gloves are her hands in the data), spraying the counter. Her hands are pinned only a hand's breadth
    // in front of her (the upper one round the spray bottle, the lower at her waist), so she stands up straight, the
    // chest turned a little left to give the bottle room, and both elbows go out and down to the sides: leaning in
    // put her chest through her own hands.
    teal: { lean: 2, head: -30, twist: 14, pole: [[1, -0.7, -0.1], [-1, -0.8, -0.2]] },
  },
  m4: {
    // Left hand turning the pancake with the spatula, right hand naturally forward holding a cooked pancake palm-up.
    grey: {
      lean: 12, head: -24,
      reach: [[-1.33, 0.99, -1.17], [-1.34, 1.04, -1.36]],
      pole: [[0.5, -1, -0.3], [-0.5, -1, -0.3]],
      palm: [null, [0, 1, 0]],
    },
    // In the doorway, both hands over the mouth (one box in the data), recoiling.
    yellow: { head: -10, tilt: { back: 6 }, reach: [[2.99, 1.36, 0.06], [2.99, 1.36, -0.06]] },
  },
};

