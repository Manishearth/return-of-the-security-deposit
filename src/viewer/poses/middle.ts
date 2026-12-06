import { HANG, KNIT, MOUTH, type Arm, type PoseTable } from "./model";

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
/** A clenched fist down at the side, the arm held stiff a little out and back. */
const FIST: Arm = { fwd: -12, out: 14, elbow: 20 };

/** Moments m5 to m9. */
export const MIDDLE: PoseTable = {
  m5: {
    // Umbrella shaft in the right hand held out over mustard, the lifted spade's handle in the left; eyes on the dug bed.
    violet: { head: -28, yaw: -18, lean: 12, reach: [[1.08, 0.95, -4.88], [0.92, 1.45, -5.02]], pole: [[1,-1,1], [-0.5, -0.7, -0.3]] },
    // Standing over the hole and the lolly stick, head bowed, hands clasped.
    mustard: { head: -40, lean: 10, roll: 6, arms: [CLASP, CLASP] },
    // Upstairs at the sunroom window, palms on the glass (in the data), looking down at the garden.
    green: { head: -30, lean: 8 },
  },
  m6: {
    // Leaning over the window well, the phone (right hand, from data) held out and down into it, looking down at it;
    // left hand open, the binder just dropped.
    teal: { head: -42, lean: 26, knees: 10, arms: [STARTLED, STARTLED] },
    // Half-risen from the back door step, feet on the patio below it, left hand out to teal (data), right braced on
    // the knee, looking up at her.
    navy: { head: 18, yaw: 10, lean: 30, knees: 60, step: [-0.2, -0.2], stride: 16, feet: [{ at: [.0935, 0, .095] }, { at: [-.0935, 0, -.095] }], arms: [KNEE, KNEE] },
    // Mid-leap through the screen.
    cat: { leap: true },
    // At the plank, left hand on it, head turned to the sketchbook.
    rust: { head: -20, twist: 15, yaw: 35, reach: [[0.62, -1.57, -1.95], null], arms: [EASY, EASY] },
    // On the crate, holding the sketchbook open over the plank (data), looking down at it.
    yellow: { head: -26, yaw: -20, lean: 6, pole: [[1,0,-1],[-1,-1,0]] },
  },
  m7: {
    // Accusing: leaning right in, the phone thrust out at arm's length in her left hand at green's face, her right
    // gripping green's wrist (both from data); chin down, head turned to them, away from the door.
    teal: { lean: 8, head: -10, yaw: 38, roll: -4 },
    // Caught starting up off the cushion: hips just off it, knees still bent, shoulders thrown back, head jerked up to
    // the phone in front of her face, mouth open; the glass hand flung out low to her side (data), her left wrist held.
    // (Knees less deep and the weight back on her heels: deeper, she read as hopping.)
    green: { knees: 54, lean: -10, tilt: { back: 7 }, head: 8, yaw: -10, pole: [null, [1, -0.4, -0.2]] },
    // "I don't want to know": hunched right over, elbows on his knees, his head in both hands (from data).
    mustard: { head: -6, lean: 50, spine: [{ bend: -15 }, { bend: 25 }], neck: { bend: 10 }, seat: 0, palm: [[-1, 0, 0], [1, 0, 0]] },
    // On the threshold, head thrown back laughing, turned to yellow: the open pizza box on his right palm, a slice up
    // in his left hand (both hands from data).
    rust: { head: 16, yaw: -40, lean:12, palm: [[0, 1, 0], [0, 1, 0]], pole: [[0.8, -1, -0.2], [-1,-1,.5]] },
    // A step into the room, head back laughing, turned to rust: her left hand pressed to her belly, the slice in her
    // right (from data) on its way to her mouth.
    yellow: { head: 26, yaw: 42, twist: 12, lean: -4, arms: [BELLY, BELLY], pole: [null, [-0.6, -1, -0.3]] },
  },
  m8: {
    // Hauling the mattress behind her (hands from data), leaning into the pull, a long stride.
    teal: { lean: 10, spine: [{ bend: 6 }, { bend: 4 }], knees: 80, head: 12, stride: 36,
      hipShift: [-.09, -.1], feet: [{ at: [.11, 0, .22] }, { at: [-.11, 0, -.22] }], handShape: ["edge", "edge"],
    },
    // Stooped over the pile in the corner by her door, having just let the shelf fall onto it: both hands still out
    // over it, open, where she let go (data); looking down at it.
    green: { head: -26, lean: 20, knees: 18, spine: [{ bend: 6 }, { bend: 8 }], pole: [[0.5, -1, -0.2], [-0.5, -1, -0.2]], palm: [[0, -1, 0.3], [0, -1, 0.3]], handShape: ["open", "open"] },
    // Recoiling from the dropped tin: agape, head back, leaning back from the hips; the right foot stepped back, both
    // feet on the floor; elbows bent, open palms up in front of him (data), elbows down and out.
    rust: { head: 14, lean: -14, spine: [{ bend: 4 }, { bend: -12 }], shoulders: [.025, .015], tilt: { back: 3 }, stride: 16, knees: 8, pole: [[0.6, -1, -0.3], [-0.6, -1, -0.3]] },
    // Kicking the box out of his doorway: the right foot just landed on it (in the air), weight back on the left,
    // shoulders hunched forward into it, glaring after it at yellow: a fist shaken at her, the other clenched at his side.
    mustard: { head: -4, lean: 14, spine: [{ bend: -4 }, { bend: 10 }], shoulders: [.03, .03], knees: 14,
      feet: [{ at: [.1, 0, -.1] }, { at: [-.06, .16, .36], air: true, pitch: -15 }],
      arms: [{ fwd: 55, out: 18, elbow: 100, turn: 15 }, FIST], handShape: ["fist", "fist"] },
    // Crouched at the stair head over the box as it reaches her, pushing the grey sock back under its flap (left hand
    // from data), the right hand on her knee.
    yellow: { kind: "crouch", head: -18, lean: 14, spine: [{ bend: 8 }, { bend: 12 }], arms: [EASY, { fwd: 30, out: 14, elbow: 75, turn: 25 }] },
    // Outside the door, knitting, eyes up from the needles to teal and the mattress.
    pink: { head: -4, yaw: -30, arms: [KNIT, KNIT] },
    // On the stairs facing down, one foot a tread lower, looking down at the key navy holds at his side (left arm pulled back at her hip, not reaching).
    violet: { head: -38, yaw: -10, arms: [{ fwd: -18, out: 14, elbow: 25 }, MOUTH], step: [0, -0.2], stride: 18, feet: [{ at: [.102, -.2, .14] }, { at: [-.102, 0, -.106] }] },
    // The key pinched in his right hand at his side, chest high (data), looking down at it, one foot a tread up.
    navy: { head: -30, yaw: -35, arms: [EASY, EASY], step: [0, 0.2], stride: -14, feet: [{ at: [.13, -.2, -.096] }, { at: [-.0935, 0, .096] }],
      pole: [null, [-0.3, -1, -0.4]], handShape: ["relaxed", "pinch"] },
    // Coming up the stairs, the left foot on the next tread, looking up at the key.
    red: { head: 24, arms: [EASY, EASY], step: [0.2, 0], stride: 30, lean: 6, feet: [{ at: [.102, 0, .188] }, { at: [-.102, -.2, -.188] }] },
  },
  m9: {
    // Crouched on her heels at the kick drum, pinching the lifted top-right corner of the flame sticker (leaving the flame legible).
    red: { kind: "crouch", lean: 6, spine: [{ bend: 8 }, { bend: 8 }], head: -12, arms: [{fwd:0,out:35,elbow:65}, EASY],
      grip: [null, { prop: "kick-flame", offset: [.02, .055, .048] }], handShape: ["relaxed", "pinch"],
    },
    // A step short of the threshold, having just dropped the bin bag at her feet: the right hand open above its neck
    // where she let go, the left still out where it held the bag; looking at him, not the door.
    violet: { head: -10, lean: 26, spine: [{ bend: 6 }, { bend: 12 }], arms: [{ fwd: 38, out: 14, elbow: 45 }, HANG], reach: [null, [2.6, -1.62, 0.4]], handShape: ["open", "open"] },
    // On the throne, playing on: head down to the snare, the left stick coming down on it, the right up high mid-beat.
    navy: { head: -14, yaw: 6, reach: [[0.62, -1.84, 0.12], [0.66, -1.3, 0.86]] },
  },
};
