import type { Moment, Vec3 } from "../../game/types";
import { m11 } from "../../game/chapter5";
import { FOLD, HANG, HIP, KNIT, LAP, MOUTH, type Arm, type PoseTable } from "./model";

// A point the pose pins a hand to that is an object, not a hand, in the data (a rope): looked up from the moment so it
// follows the data.
const spot = (m: Moment, id: string): Vec3 | null => m.props.find((p) => p.id === id)?.position ?? null;

/** Both hands clasped in front of the chest. */
const CLASP: Arm = { fwd: 30, out: 10, elbow: 80, turn: 60 };
/** A forearm raised before the face against heat or light. */
const SHIELD: Arm = { fwd: 100, out: 8, elbow: 115, turn: 78 };
/** Hands in the front pocket of a hoodie. */
const POCKET: Arm = { fwd: 10, out: 10, elbow: 70, turn: 70 };
/** An arm up overhead, waving someone on. */
const WAVE: Arm = { fwd: 150, out: 35, elbow: 25 };
/** A hand flat on the tiles beside the hip. */
const DOWN: Arm = { fwd: 0, out: 22, elbow: 0 };

/** Moments m10 to m14. */
export const LATE: PoseTable = {
  // The proposal under the arch, the pergola catching overhead; the guest on the ridge with the lighter.
  m10: {
    // On one knee, the ring box held up in both hands (data), looking up at her.
    rust: { kind: "stand", kneel: "left", lean: 8, head: 32 },
    // Left hand holding Mei's (data); right hand pinching the top edge of the notice slip.
    teal: { head: 14, yaw: -30, lean: -3, roll: -6, arms: [HANG, HANG], grip: [null, { prop: "notice-slip", offset: [0, 0.135, 0] }], pole: [null, [0.2, -1, 0.4]], handShape: ["relaxed", "pinch"] },
    // One hand in Margo's (data), looking up at the carved arch.
    green: { head: 14, yaw: 0 },
    // The sketchbook held open (data); eyes on the couple.
    yellow: { head: -14, lean: 6, yaw: -10 },
    // Walking off towards the shed window, knitting as he goes.
    pink: { head: -18, lean: 8, knees: 12, stride: 34, arms: [KNIT, KNIT] },
    // Onlookers: hands clasped, a hand to the mouth, arms folded, the rest watching. (One hand to a mouth only: a
    // second read as drinking.)
    mustard: { head: -8, roll: 8, arms: [CLASP, CLASP] },
    violet: { head: -10, arms: [FOLD, MOUTH] },
    sky: { head: -12, arms: [CLASP, CLASP], lean: 6 },
    red: { head: -6, yaw: -15, arms: [HIP, HANG] },
    navy: { head: -8, arms: [FOLD, FOLD] },
    // Sitting on the ridge, lighter and card in hand (data), head bent over them.
    grey: { head: -30, lean: 18 },
  },
  // The shed door lifted off; the two inside caught in each other's clothes.
  m10a: {
    rust: {lean:12, knees:18, grip:[{prop:"arch-post-e",offset:[.06,.2,0]},{prop:"arch-post-e",offset:[.06,-.1,0]}],handShape:["grip","grip"]},
    teal: {arms:[SHIELD,HANG],head:18,handShape:["open","relaxed"]},
    green: {lean:16,knees:20,grip:[{prop:"clear-chair-back",offset:[-.16,.19,0]},{prop:"clear-chair-back",offset:[.16,.19,0]}]},
    yellow: {arms:[WAVE,HANG],head:12,twist:-20},
    mustard: {lean:10,stride:32,knees:20,grip:[null,{prop:"fire-bucket",offset:[0,.18,0]}],arms:[WAVE,HANG]},
    violet: {head:8,grip:[null,{prop:"fire-phone",offset:[0,0,0]}],arms:[WAVE,HANG]},
    navy: {head:15,arms:[SHIELD,HANG]},
    red: {head:42,arms:[WAVE,HANG]},
    grey: {head:-25,arms:[SHIELD,HANG]},
    // Leaning back from the ankles under the weight of the door (hands from data), knees bent, one foot forward.
    pink: { handShape: ["edge", "edge"], grip: [{ prop: "shed-door", offset: [-0.4, -0.06, 0.025] }, { prop: "shed-door", offset: [0.4, -0.06, 0.025] }], tilt: { back: 10 }, knees: 22, stride: 24, lean: 6, head: 8 },
    // A hand on his shoulder (data), leaning in.
    sky: { lean: 8, head: -6, pole: [null, [-1,-1,0]] },
    // Startled in the doorway: a hand to the mouth, the other flung up.
    stripes: { tilt: { back: 6 }, knees: 12, head: 6, arms: [MOUTH, { fwd: 42, out: 24, elbow: 75, turn: -20 }] },
    olive: { tilt: { back: 6 }, knees: 10, head: 4, arms: [{ fwd: 42, out: 24, elbow: 75, turn: -20 }, MOUTH] },
  },
  // The pergola ablaze; the truck reversed through the fence out of the fire engine's way; the arch dragged clear; the
  // roof rescue; the card handed over.
  m11: {
    // At the wheel, right hand flung up off it and left arm over the bench back (data), twisted round to look back over
    // the left shoulder through the rear window.
    yellow: { twist: 55, yaw: 70, head: 10, lean: 4 },
    // Dragging the arch by its post (hands from data): leaning back from the ankles, knees bent, one foot back, bent to
    // the weight, head turned round to the crash at the fence.
    rust: { tilt: { back: 14 }, knees: 34, stride: -40, lean: 10, twist: -15, yaw: -55, head: 8 },
    // In each other's clothes by the shed, looking at the fire.
    stripes: { head: 16, arms: [HANG, MOUTH] },
    olive: { head: 14, arms: [FOLD, FOLD] },
    // Walking off still knitting, glancing back at the fire.
    pink: { head: 16, twist: -20, yaw: -30, stride: 30, arms: [KNIT, KNIT] },
    // Watching the fire: up at the flames, one shielding the face.
    mustard: {lean:10,stride:32,knees:20,grip:[null,{prop:"fire-bucket",offset:[0,.18,0]}],arms:[WAVE,HANG],head:24},
    violet: {head:8,grip:[null,{prop:"fire-phone",offset:[0,0,0]}],arms:[WAVE,HANG]},
    sky: { head: 22, arms: [CLASP, CLASP] },
    teal: { head: 18, arms: [FOLD, FOLD] },
    green: {lean:16,knees:20,grip:[{prop:"clear-chair-back",offset:[-.16,.19,0]},{prop:"clear-chair-back",offset:[.16,.19,0]}],head:22},
    // Roped to the chimney, leaning back on the slope from the ankles, an arm round the child (data), the other on
    // the rope, looking down at the child.
    red: {
      tilt: { back: 14, side: -6 }, knees: 30, lean: 10, twist: -25, head: -30, yaw: -20,
      slope: { ahead: -24 }, feet: [{ at: [.102, .048, 0], normal: [0, .913545, .406737] }, { at: [-.102, .048, 0], normal: [0, .913545, .406737] }], reach: [spot(m11, "rescue-rope-14"), null],
    },
    // Sitting on the roof, one hand down on the tiles (data), hugging in, looking up at the rescuer.
    grey: { floor: ["up", "up"], head: 28, yaw: 20, roll: 10, arms: [DOWN, LAP] },
    // Taking the card (data) in one hand, the other arm up waving the truck back, looking round at it.
    charcoal: { head: 4, yaw: -45, arms: [WAVE, WAVE] },
    // Handing the card over (data).
    navy: { head: -10, lean: 8 },
  },
  // The north-east corner of the dining room, everyone wet.
  m12: {
    // Backing into the glazed door from the offered ring and beads, left elbow thrust back through the pane (data);
    // right hand up warding them off; eyes fixed on the offered ring and beads, not on the scarf.
    stripes: {
      tilt: { back: 3 }, head: -12, yaw: -16, knees: 8, stride: -20, twist: 0,
      // Keep the hand just forward of the shoulder so the folded elbow meets the broken pane.
      grip: [{ prop: "glazed-pane-1-0-w", offset: [0.10, -0.10, 0.38] }, null],
      pole: [[.6,-.7,-1.6],null],
      arms: [HANG, { fwd: 42, out: 52, elbow: 82, turn: -28 }],
    },
    // At Johanne's south-east side, a fist closed on the top of the scarf's knitted-die end (data), holding it up
    // between them; looking at the one who knitted it.
    olive: { lean: 6, head: 0, yaw: -35, stride: 12, grip: [{ prop: "scarf-end", offset: [0, 0.12, 0] }, null], handShape: ["grip", "relaxed"], pole: [[-0.2, -1, 0.4], null] },
    // Right hand on Johanne's shoulder, bare left hand extended with the ring toward Kemi (data).
    pink: { head: -6, roll: -4, lean: 6, handShape: ["pinch", "relaxed"] },
    // Facing Kemi beside Remi's right shoulder, bare neck under the scarf, left hand extended holding the undone beads toward Kemi (data).
    sky: { head: -8, yaw: 0, lean: 6, arms: [HANG, HANG], handShape: ["pinch", "relaxed"], pole: [[-0.4, -1, 0.2], null] },
    // In the garden doorway with the scorched arch (data), braced under it.
    rust: { tilt: { back: 8 }, knees: 20, stride: 24, head: -4 },
    // The plate held out (data), looking up at the one with the lid.
    grey: { head: 24, lean: 6 },
    // Pinch the lower rim of the tilted lid; gaze down toward it and the offered pancakes.
    mustard: { head: -32, yaw: 10, roll: 3, grip: [null,{prop:"jar-lid",offset:[0,-.055,.012]}], pole: [null,[.3,-1,.5]] },
    // Arms folded, wet, turned to the corner, weight on one hip.
    yellow: { twist: -30, yaw: -25, head: -6, roll: -6, tilt: { side: 4 }, arms: [FOLD, FOLD] },
    // Hand flat on the slip (data), looking out to the arch at the garden door.
    teal: { lean: 10, head: -8, twist: 20, yaw: 30 },
    green: { head: -6, arms: [FOLD, FOLD] },
    // On the chair, twisted round to the corner.
    violet: { twist: -35, yaw: -60, head: 8, arms: [{ fwd: 30, out: 10, elbow: 40 }, { fwd: 40, out: 20, elbow: 30 }] },
    // Behind the one with the necklace, a hand to the mouth.
    red: { head: -6, arms: [HANG, MOUTH] },
    // Watching from the south end of the room.
    navy: { head: -8, arms: [FOLD, FOLD] },
  },
  // Move-out: the estate car into the gatepost, the wardrobe off the tailgate, the key handed over.
  m13: {
    // At the wheel, hands on it (data), looking straight ahead.
    sky: { head: 4, lean: 6 },
    // On the tailgate, arms out after the push (data), looking down at the wardrobe.
    yellow: { lean: 22, head: -26, knees: 16 },
    // Setting the key into her palm (data), his hand palm down on its bow, looking down at it.
    mustard: { lean: 10, head: -28, roll: 6, knees: 8, palm: [null, [0, -1, 0]], handShape: ["relaxed", "pinch"] },
    // Pressed up behind him, her head at his right shoulder, one arm round his waist and a hand on his arm, looking
    // past it at the key.
    violet: {
      lean: 12, head: -16, yaw: 12, roll: 12,
      reach: [[0.95, 1.0, 13.33], [0.97, 1.2, 13.0]], pole: [[0.7, -0.4, -0.5], [-0.6, -0.6, -0.4]],
    },
    // Her hand held out palm up under the key (data); the other down at her side in the cardigan one's hand (data).
    teal: { head: -26, lean: 6, palm: [[0, 1, 0], null], handShape: ["open", "relaxed"], pole: [null, [-0.3, -1, 0.1]] },
    green: { head: -14, yaw: 15 },
    // Left hand raised slightly forward at waist height, open so the wedding ring sits clearly on his fingers (data).
    rust: { head: -8, pole: [[0.15, -1, -0.5], null], handShape: ["open", "relaxed"], palm: [[0, -0.4, 0.9], null] },
    // Hand in hand (data), looking at each other.
    stripes: { head: -12, roll: 8 },
    olive: { head: 8, roll: -8 },
    // Knitting at the chest, head bent over it.
    pink: { head: -30, lean: 8, arms: [KNIT, KNIT] },
    // In the doorway, mug and keys (data), twisted round to look out towards the gate. Both elbows hang down by his
    // sides: the mug held at the hip with the forearm forward, the key ring hanging from the other hand.
    navy: { twist: 30, yaw: 45, head: -4, pole: [[0.35, -1, -0.1], [-0.35, -1, -0.1]] },
    // The boy in the hood, hands in its pocket, turned towards the noise at the gate.
    grey: { yaw: -30, twist: -10, head: -2, arms: [POCKET, POCKET] },
  },
  // The basement: the drill to the wall (data).
  m14: {
    navy: { lean: 10, head: -8, knees: 12, stride: 20 },
  },
};

