import type { Moment, Vec3 } from "../../game/types";
import { m10, m11, m12 } from "../../game/chapter5";
import { m13 } from "../../game/chapter6";
import { HANG, KNIT, LAP, type Arm, type PoseTable } from "./model";

// Hands the data draws as stand-in props whose ids the derived reaches do not pick up (no `-arm`/`-hold` in the id):
// the pose pins them to the same world points, looked up from the moment so they follow the data.
const spot = (m: Moment, id: string): Vec3 | null => m.props.find((p) => p.id === id)?.position ?? null;

/** Both hands clasped in front of the chest. */
const CLASP: Arm = { fwd: 38, out: -12, elbow: 85 };
/** A hand up at the mouth or chin. */
const MOUTH: Arm = { fwd: 68, out: -16, elbow: 140 };
/** Arms folded across the body (cold, wet, or waiting). */
const FOLD: Arm = { fwd: 30, out: -22, elbow: 105 };
/** A forearm raised before the face against heat or light. */
const SHIELD: Arm = { fwd: 70, out: -10, elbow: 95 };
/** Hands in the front pocket of a hoodie. */
const POCKET: Arm = { fwd: 14, out: -8, elbow: 72 };

/** Moments m10 to m14. */
export const LATE: PoseTable = {
  // The proposal under the arch, the pergola catching overhead; Pip on the ridge with the lighter.
  m10: {
    // On one knee (crouch from height), the ring box held up in both hands (data), looking up at her.
    rust: { lean: 12, head: 30 },
    // Left hand in the other's, right holding the slip up; looking down at the one kneeling.
    teal: { head: -24, reach: [spot(m10, "margo10-left-hand"), spot(m10, "margo10-right-hand")] },
    // Right hand in hers; watching the kneeling one.
    green: { head: -16, yaw: 6, reach: [null, spot(m10, "wen10-right-3")] },
    // The sketchbook held open (data); eyes on the couple.
    yellow: { head: -10, lean: 4 },
    // Walking off towards the shed window, knitting as he goes.
    pink: { head: -14, lean: 6, knees: 10, arms: [KNIT, KNIT] },
    // Onlookers: hands clasped, a hand to the mouth, the rest watching.
    mustard: { head: -6, arms: [CLASP, CLASP] },
    violet: { head: -8, arms: [HANG, MOUTH] },
    sky: { head: -10, arms: [CLASP, CLASP], lean: 4 },
    red: { head: -4, yaw: -8 },
    navy: { head: -6, arms: [HANG, MOUTH] },
    // Sitting on the ridge, lighter and card in hand (data), head bent over them.
    grey: { head: -22, lean: 14 },
  },
  // The pergola ablaze; the truck over the fence, the tow rope to the arch; the roof rescue; the card handed over.
  m11: {
    // At the wheel (hands from data), leaning into it.
    yellow: { lean: 8, head: 0 },
    // Holding the arch against the rope's pull (hands from data), leaning back.
    rust: { lean: -8, knees: 16, head: -4 },
    // In each other's clothes by the shed, looking at the fire.
    stripes: { head: 12, arms: [HANG, MOUTH] },
    olive: { head: 12, arms: [FOLD, FOLD] },
    pink: { head: 14, arms: [KNIT, KNIT] },
    // Watching the fire: up at the flames, one shielding the face.
    mustard: { head: 18, arms: [HANG, SHIELD], lean: -4 },
    violet: { head: 16, arms: [MOUTH, HANG] },
    sky: { head: 18, arms: [CLASP, CLASP] },
    teal: { head: 14, arms: [FOLD, FOLD] },
    green: { head: 16, lean: -3 },
    // Roped to the chimney, leaning back on the slope, an arm round the child (data), the other on the rope.
    red: { lean: -14, knees: 24, head: -24, yaw: -30, reach: [spot(m11, "rescue-rope-14"), null] },
    // Sitting on the roof, one hand down on the tiles, hugging in, looking up at the rescuer.
    grey: { head: 18, yaw: 25, arms: [HANG, LAP], reach: [spot(m11, "pip11-hand"), null] },
    // Taking the card (data), looking at it.
    charcoal: { head: -14, lean: 4 },
    // Handing the card over (data).
    navy: { head: -8, lean: 4 },
  },
  // The north-east corner of the dining room, everyone wet.
  m12: {
    // Backing into the glazed door, the left elbow thrust back through the pane; the right hand up, warding off.
    stripes: {
      lean: -10, head: -6, knees: 10,
      arms: [{ fwd: -48, out: 4, elbow: 125 }, { fwd: 40, out: 4, elbow: 75 }],
    },
    // Reaching in at the corner (data), leaning after it.
    olive: { lean: 12, head: -10 },
    // Right hand winding the scarf round the other's neck, left hand open where the ring left it; eyes on her.
    pink: { head: -6, reach: [spot(m12, "remi12-palm"), spot(m12, "remi12-right-hand")] },
    // Holding the necklace out to her (data).
    sky: { head: -6, lean: 4 },
    // In the garden doorway with the scorched arch (data), braced under it.
    rust: { lean: -6, knees: 14, head: 0 },
    // The plate held out (data), looking up at the one with the lid.
    grey: { head: 18, lean: 6 },
    // The jar lid held up (data), looking down at the child.
    mustard: { head: -16 },
    // Arms folded, wet; watching the corner.
    yellow: { yaw: -30, head: -4, arms: [FOLD, FOLD] },
    // Hand flat on the slip (data), looking out to the arch at the garden door.
    teal: { lean: 8, head: -6 },
    green: { head: -4, arms: [FOLD, FOLD] },
    // On the chair, turned to the corner.
    violet: { yaw: -45, head: 0 },
    // Behind the one with the necklace, a hand to the mouth.
    red: { head: -4, arms: [HANG, MOUTH] },
    // Watching from the south end of the room.
    navy: { head: -6, arms: [FOLD, FOLD] },
  },
  // Move-out: the estate car into the gatepost, the wardrobe off the tailgate, the key handed over.
  m13: {
    // At the wheel, hands on it, looking straight ahead.
    sky: { reach: [spot(m13, "hanne-hand-a"), spot(m13, "hanne-hand-b")] },
    // On the tailgate, arms out after the push (data), looking down at the wardrobe.
    yellow: { lean: 16, head: -22, knees: 12 },
    // Pressing the key into her palm (data).
    mustard: { lean: 6, head: -22 },
    violet: { lean: 6, head: -16, yaw: -10, arms: [CLASP, CLASP] },
    teal: { head: -22, lean: 4 },
    green: { head: -10 },
    // The hand with the ring hanging at the side.
    rust: { head: -4, reach: [spot(m13, "bart13-hand"), null] },
    // Hand in hand (data), looking at each other.
    stripes: { head: -8 },
    olive: { head: 4 },
    // Knitting at the chest, head bent over it.
    pink: { head: -24, lean: 6, arms: [KNIT, KNIT] },
    // In the doorway, mug and keys (data), looking out towards the gate.
    navy: { yaw: 30, head: -4 },
    // The boy in the hood, hands in its pocket, turned towards the noise at the gate.
    grey: { yaw: -12, head: -2, arms: [POCKET, POCKET] },
  },
  // The basement: the drill to the wall (data).
  m14: {
    navy: { lean: 8, head: -8, knees: 10 },
  },
};
