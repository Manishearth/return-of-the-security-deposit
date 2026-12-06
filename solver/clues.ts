// Observable evidence from docs/design.md (draft 6), encoded as data for the solver.
//
// Three layers, kept apart:
//   OBS   literal observations: what a moment's "Facts" bullet says is visible, as
//         tuples. Never the Cause, Trap or Rule lines (the 10a Rule is visible and
//         needs no encoding: faces are told apart by body), the cast table's names,
//         "How identity works", "The truth", "Closing questions" or "Answer key".
//   RULES the design's "Intended inferences", one named, switchable rule per
//         sentence (rules.ts). A rule reads OBS and emits constraints.
//   SOFT  readings a player must make that the Facts text does not state AND no
//         listed intended inference covers. Each carries `soft: '<why>'`.
// A few observations yield a constraint with no rule (literal() in rules.ts): a
// damage act names its doer; a rota or roster row pairs its label with its
// sticker; a sticker on an object marks it as its owner's (the house premise
// "everyone marks their things with their own sticker"); the calendar,
// photographs and vehicle contents are recorded as is.
//
// GAME-GIVEN DATA (not Facts, but "What the game tells you"): the lease's move-in
// dates, and the checklist's chapter dates (chapter 1's date is the last move-in
// date, per "How identity works").
//
// VARIANTS: a few observations and rule readings are tagged with a variant name.
// They are off by default and exist to test a stricter or looser literal reading
// (check.ts runs each once). See VARIANTS below.
//
// FACES. The player sees uncaptioned sketches and tells them apart by the cast
// table's "Body" column. Names in the Facts text are the designer's shorthand for
// a sketch; the solver does NOT know which lease line any sketch is. Clothing
// colour is never used (after 10a two figures wear each other's clothes).
//   tallest  tallest, headwrap            (design: Margo)
//   widest   widest, full beard           (Bart)
//   topbun   top bun, round glasses       (Dev)
//   afro     tall afro puff               (Kemi)
//   round    round                        (Remi)
//   buzzcut  buzzcut, tattoo sleeves      (Tamsin)
//   lanky    lanky, shaggy hair           (Ignacio)
//   longhair slight, hair past shoulders  (Theo)
//   braid    waist-length braid           (Saoirse)
//   lowbun   upright, low blonde bun      (Johanne)
//   shortest shortest, bob                (Mei)
//   curly    slight, curly hair           (Jules)
//   teen     head shorter, curls, grey hood (Pip)
// plus 'cat' (Veto), which can only be a damage cause.
//
// REFERENCES are "space:token": face:<sketch>, lease:<line>, sticker:<name>,
// character:<NAME> (game night). lease, sticker and character tokens are one
// person each.
//
// MODEL PREMISES (not facts, not rules; stated here so they can be argued with):
//   - The lease is twelve different people out of the thirteen faces.
//   - The twelve stickers belong to twelve different tenants.
//   - Schedule C: a line joins two lease names; at most one line per pair. Any
//     of the 66 pairs may have a line. Nothing fixes the number of lines.
//   - Every visible act from the "how" list (Facts) is an ending of exactly one
//     line, and no line has two endings ("An ending is one frozen act").
//   - Section E3 ("breach of house agreement 7, two") is the set of tenants who
//     have a Schedule C line with the lessor, and it has exactly two members.
//   - Each vehicle in 13 is one household; tenants not leaving share the house.

export const FACES = [
  'tallest', 'widest', 'topbun', 'afro', 'round', 'buzzcut', 'lanky',
  'longhair', 'braid', 'lowbun', 'shortest', 'curly', 'teen',
];

// Designer-facing labels for output only. The solver never reads this.
export const FACE_LABEL: Record<string, string> = {
  tallest: 'Margo', widest: 'Bart', topbun: 'Dev', afro: 'Kemi', round: 'Remi', buzzcut: 'Tamsin',
  lanky: 'Ignacio', longhair: 'Theo', braid: 'Saoirse', lowbun: 'Johanne', shortest: 'Mei', curly: 'Jules',
  teen: 'Pip', cat: 'Veto',
};

export const LEASE = [
  'M. Okafor', 'B. Lindqvist', 'D. Raghunathan', 'K. Adeyemi', 'R. Adeyemi', 'T. Vale',
  'I. Beltrán', 'T. Marchetti', 'S. Quinn', 'J. Brandt', 'M. Zhao', 'J. Abernathy',
];
// Game-given: move-in dates printed on the lease, and the checklist's chapter 1 date.
export const LEASE_DATE: Record<string, number> = {
  'M. Okafor': 1, 'B. Lindqvist': 1, 'D. Raghunathan': 3, 'K. Adeyemi': 4, 'R. Adeyemi': 4, 'T. Vale': 6,
  'I. Beltrán': 7, 'T. Marchetti': 8, 'S. Quinn': 9, 'J. Brandt': 10, 'M. Zhao': 11, 'J. Abernathy': 12,
};
export const CH1_DATE = 12;
export const SURNAME: Record<string, string> = {
  OKAFOR: 'M. Okafor', RAGHUNATHAN: 'D. Raghunathan', VALE: 'T. Vale', ZHAO: 'M. Zhao', LINDQVIST: 'B. Lindqvist',
};

export const STICKERS = [
  'gold star', 'acorn', 'mushroom', 'chilli', 'yarn', 'skull',
  'lightning', 'die', 'flame', 'aeroplane', 'leaf', 'rainbow',
];

export const MOMENTS = ['1', '2', 'G1', 'G2', '3', '4', '5', '6', '7', '8', '9', '10', '10a', '11', '12', '13', '14'];
export const CHAPTERS: [string, string[]][] = [
  ['ch1', ['1', '2']], ['ch2', ['G1', 'G2']], ['ch3', ['3', '4', '5']], ['ch4', ['6', '7', '8', '9']],
  ['ch5', ['10', '10a', '11', '12']], ['ch6', ['13']], ['epilogue', ['14']],
];
export const DAMAGE: Record<string, string> = {
  '1': 'Gouge, front hall wall', '2': 'Door frame sawn, pantry room', 'G1': 'Ceiling light pulled down',
  'G2': 'Burn, dining table', '3': 'Cracked floor tile', '4': 'Scorched counter', '5': 'Flowerbed dug up',
  '6': 'Torn screen, back door', '7': 'Wine stain, living room carpet', '8': 'Drag marks, upstairs hall floor',
  '9': 'Basement door off its hinges', '10': 'Pergola burned', '10a': 'Shed door off its hinges',
  '11': 'Side fence flattened', '12': 'Cracked pane, dining room door', '13': 'Gatepost snapped, driveway',
  '14': 'Drill holes, basement wall',
};

export const KINDS = ['married', 'partners', 'undeclared'];
export const METHODS = [
  'returned their belongings in a box', 'dragged the mattress out', 'handed back something the other had made',
  'put their things in a trash bag', 'took their sticker back', 'took off the ring', 'gave away a gift meant for them',
  'changed the locks', 'left a note', 'moved out without a word',
];
export const M = {
  box: METHODS[0], mattress: METHODS[1], made: METHODS[2], binbag: METHODS[3], sticker: METHODS[4],
  ring: METHODS[5], gift: METHODS[6],
};
export const VEHICLES = ['hatchback', 'truck', 'small car', 'estate', 'camper'];
export const CLOSING: Record<string, string> = {
  lessor: "Landlord or landlord's agent residing at the property",
  admitter: 'Unauthorized occupant admitted by',
  breach: 'Tenants in breach of house agreement 7 (two)',
};

// Variants: stricter/looser literal readings, each tested once by check.ts.
export const VARIANTS: Record<string, string> = {
  'peeled-flame': 'the flame sticker Saoirse is peeling (9) is still on the kick drum the lanky figure plays',
  'strong-not-relationship': '"Standing close, sharing a vehicle ... is not evidence of a relationship" misread as: such a pair has no line',
  'single-entries-no-line': '"Two single entries on one day are not a declared couple" misread as: no line at all',
  'scarf-aimed-at-johanne': 'the scarf act (12) is aimed at the person it is wound round (and the gift rule is not applied)',
};

// ---------------------------------------------------------------------------
// Literal observations
// ---------------------------------------------------------------------------

type B = { m: string; id: string; variant?: string };
export type Aim = 'direct' | 'held-out' | 'none';
export type Obs = B & (
  | { k: 'cause'; who: string }                                  // the damage act is visibly this figure's (or 'cat')
  | { k: 'holds'; who: string; obj: string; how: string }        // holds / wears / plays / pulls / presses / stands at / at feet
  | { k: 'heldOut'; who: string; obj: string; to: string }       // holds an object out towards someone
  | { k: 'putOut'; act: string; who: string; obj: string; to?: string } // belongings put down and let go of: kicked or dropped towards someone (to), or left at a door or a place
  | { k: 'mark'; obj: string; sticker: string }                  // a sticker on an object
  | { k: 'rota'; surname: string; sticker: string }              // bin rota row
  | { k: 'stamp'; surname: string; sticker: string }             // a maker's stamp: a surname lettered round a sticker's shape
  | { k: 'roster'; character: string; sticker: string }          // a row of the DM's party notes, behind the game screen
  | { k: 'nameBadge'; who: string; text: string }                // name badge on what the figure wears
  | { k: 'sheet'; who: string; character: string }               // character sheet in front of a seated player
  | { k: 'screen'; who: string }                                 // stands behind the game screen
  | { k: 'banner'; name: string }
  | { k: 'turnedTo'; who: string }                               // everyone not carrying is turned to
  | { k: 'postAt'; lease: string; room: string }                 // post lying at / inside a room's door
  | { k: 'kitIn'; who: string; room: string }                    // the figure's kit fills the room
  | { k: 'atDoor'; who: string; room: string }                   // the figure stands at the room's door
  | { k: 'envelopeSender'; lease: string; sender: string }       // an envelope addressed to the line, its sender printed on it
  | { k: 'uniform'; who: string; of: string }                    // the figure wears that kind of employer's uniform
  | { k: 'parcel'; lease: string; logo: string }
  | { k: 'clayArms'; who: string }
  | { k: 'knits'; who: string }
  | { k: 'kneels'; who: string; to: string; obj: string }
  | { k: 'carved'; obj: string; initials: string[] }
  | { k: 'hides'; who: string; place: string }                   // the figure seen hiding inside
  | { k: 'carries'; who: string; obj: string }                   // carries (brings) an object into the house
  | { k: 'holdsShut'; who: string; obj: string }
  | { k: 'calendar'; week: number; pairs: [string, string][]; singles: [string, string, string][] } // singles: day, sticker, text
  | { k: 'photo'; a: string; b: string }                         // framed wedding photograph of two figures
  | { k: 'kiss'; a: string; b: string }
  | { k: 'act'; who: string; to: string | null; aim: Aim; method: string }  // a visible act from the how list
  | { k: 'measure'; who: string; obj: string; on: string }       // holds a made thing up against someone, as if measuring
  | { k: 'handed'; who: string; obj: string; to: string }        // gives a made thing to someone
  | { k: 'together'; a: string; b: string; how: 'touching' | 'key' | 'photo' } // at move-out
  | { k: 'close'; a: string; b: string; why: string }            // standing close or sharing a vehicle
  | { k: 'company'; obj: string; who: string }                   // a BACKBEAT object, and the figure with it
  | { k: 'inVehicle'; vehicle: string; obj: string }
  | { k: 'aimHint'; act: string; to: string }                    // variant only: a literal target for an untargeted act
  | { k: 'poster'; room: string; name: string }                  // a name on a poster on the room's door
  | { k: 'carriedTowards'; obj: string; room: string }           // furniture carried towards a room
  | { k: 'throughDoor'; obj: string; room: string }              // furniture half through a room's doorway
  | { k: 'doorName'; room: string; name: string }                // a name painted on a room's door
  | { k: 'pointsAt'; who: string; room: string }
  | { k: 'mattressFrom'; act: string; room: string }             // the room the mattress comes out of
  | { k: 'roomPhoto'; room: string; a: string; b: string }       // a wedding photograph in or at a room
  | { k: 'scene'; text: string }                                 // recorded for completeness; yields nothing
);

const cause = (m: string, who: string): Obs => ({ m, id: 'cause', k: 'cause', who });
const veh = (vehicle: string, obj: string, sticker: string): Obs[] => [
  { m: '13', id: `${vehicle}-${obj}`, k: 'inVehicle', vehicle, obj },
  { m: '13', id: `${obj}-mark`, k: 'mark', obj, sticker },
];
const sheet = (who: string, character: string): Obs => ({ m: 'G1', id: 'sheet-' + character, k: 'sheet', who, character });
const roster = (character: string, sticker: string): Obs => ({ m: 'G1', id: 'roster-' + character, k: 'roster', character, sticker });
const rota = (surname: string, sticker: string): Obs => ({ m: '3', id: 'rota-' + surname, k: 'rota', surname, sticker });
const knits = (m: string): Obs => ({ m, id: 'knitting', k: 'knits', who: 'face:round' });
const close = (m: string, a: string, b: string, why: string): Obs => ({ m, id: `close-${a}-${b}`, k: 'close', a: 'face:' + a, b: 'face:' + b, why });

const THU: [string, string, string][] = [['Thu', 'die', 'GAME PREP'], ['Thu', 'chilli', 'KILN']];
const TUE: [string, string, string][] = [['Tue', 'acorn', 'OUT'], ['Tue', 'rainbow', 'LIFE DRAWING']];
export const PAGES: Record<number, [string, string][]> = {
  3: [['gold star', 'acorn'], ['acorn', 'leaf'], ['mushroom', 'rainbow'], ['skull', 'lightning'], ['chilli', 'yarn']],
  4: [['gold star', 'mushroom'], ['mushroom', 'skull'], ['lightning', 'flame'], ['flame', 'aeroplane']],
  7: [['gold star', 'leaf'], ['gold star', 'mushroom'], ['aeroplane', 'chilli'], ['chilli', 'yarn'], ['yarn', 'die']],
};

export const OBS: Obs[] = [
  // ---- 1. Gouge, front hall wall ----
  cause('1', 'face:lanky'), // his foot caught, knee buckled, the wardrobe corner he holds is in the plaster
  { m: '1', id: 'carry-b', k: 'carries', who: 'face:widest', obj: 'wardrobe' },
  { m: '1', id: 'carry-n', k: 'carries', who: 'face:lanky', obj: 'wardrobe' },
  { m: '1', id: 'binder', k: 'holds', who: 'face:tallest', obj: 'binder', how: 'holds' },
  { m: '1', id: 'binder-star', k: 'mark', obj: 'binder', sticker: 'gold star' },
  { m: '1', id: 'banner', k: 'banner', name: 'JULES' },
  { m: '1', id: 'turned', k: 'turnedTo', who: 'face:curly' },
  { m: '1', id: 'photo', k: 'photo', a: 'face:tallest', b: 'face:widest' },
  { m: '1', id: 'photo-room', k: 'roomPhoto', room: 'front hall', a: 'face:tallest', b: 'face:widest' }, // "On the wall" of the hall
  { m: '1', id: 'towards', k: 'carriedTowards', obj: 'wardrobe', room: 'pantry room' },
  { m: '1', id: 'points', k: 'pointsAt', who: 'face:curly', room: 'pantry room' },
  { m: '1', id: 'climbing-helmet', k: 'holds', who: 'face:braid', obj: 'climbing helmet', how: 'holds' }, // "a climbing helmet in her hand"; its flame sticker is seen in 13
  // The large letter on top of the tallest pile: J. BRANDT, from NORDWIND AIRLINES, PAYROLL (printed small in the corner, as the sender).
  { m: '1', id: 'envelope', k: 'envelopeSender', lease: 'J. Brandt', sender: 'airline' },
  knits('1'),
  { m: '1', id: 'arm', k: 'scene', text: "Dev's arm is round Jules" },
  { m: '1', id: 'sock', k: 'scene', text: 'a grey sock caught in the wardrobe door; Jules points at the pantry door; Ignacio "in his denim vest"' },

  // ---- 2. Door frame sawn, pantry room ----
  cause('2', 'face:widest'),
  { m: '2', id: 'toolbox', k: 'holds', who: 'face:widest', obj: 'toolbox', how: 'stands at' },
  { m: '2', id: 'toolbox-acorn', k: 'mark', obj: 'toolbox', sticker: 'acorn' },
  { m: '2', id: 'in-doorway', k: 'throughDoor', obj: 'wardrobe', room: 'pantry room' }, // "half through the doorway"
  { m: '2', id: 'shut', k: 'holdsShut', who: 'face:curly', obj: 'wardrobe' },
  { m: '2', id: 'helmet-rainbow', k: 'mark', obj: 'bike helmet', sticker: 'rainbow' }, // worn by nobody stated
  // vantage: a curly-haired face in a grey hood inside the wardrobe; the curly adult is outside holding
  // the door, so by body this is the teen.
  { m: '2', id: 'hideout', k: 'hides', who: 'face:teen', place: 'wardrobe' }, // Present line also lists "Pip, hidden in the wardrobe"

  // ---- G1. Ceiling light pulled down ----
  cause('G1', 'face:longhair'),
  sheet('face:round', 'SIR PURL'), sheet('face:afro', 'BRICK'), sheet('face:buzzcut', 'GRAVEDIGGER GRANNY'),
  sheet('face:topbun', 'BROTHER CRUMB'), sheet('face:curly', 'POCKET'), sheet('face:shortest', 'MOSS'),
  roster('SIR PURL', 'yarn'), roster('BRICK', 'chilli'), roster('GRAVEDIGGER GRANNY', 'skull'),
  roster('BROTHER CRUMB', 'mushroom'), roster('POCKET', 'rainbow'), roster('MOSS', 'leaf'), roster('DM', 'die'),
  { m: 'G1', id: 'screen', k: 'screen', who: 'face:longhair' },
  { m: 'G1', id: 'screen-die', k: 'mark', obj: 'game screen', sticker: 'die' },
  { m: 'G1', id: 'clay', k: 'clayArms', who: 'face:afro' },
  knits('G1'),
  { m: 'G1', id: 'handprint', k: 'scene', text: "vantage: clay handprint on the back of the long-haired figure's gown" },

  // ---- G2. Burn, dining table ----
  cause('G2', 'cat'),
  { m: 'G2', id: 'bag', k: 'holds', who: 'face:lowbun', obj: 'roller bag', how: 'pulls' },
  { m: 'G2', id: 'bag-plane', k: 'mark', obj: 'roller bag', sticker: 'aeroplane' },
  // Airline uniform: jacket, neck scarf, cap with silver wings (a uniform badge, not a sticker); the roller bag.
  { m: 'G2', id: 'uniform', k: 'uniform', who: 'face:lowbun', of: 'airline' },
  { m: 'G2', id: 'measure', k: 'measure', who: 'face:round', obj: 'olive knitting', on: 'face:longhair' },
  { m: 'G2', id: 'knit-die', k: 'mark', obj: 'olive knitting', sticker: 'die' }, // knitted into the cast-on end, in pale wool
  { m: 'G2', id: 'arms', k: 'scene', text: 'Kemi half out of her chair towards Johanne, arms open' },

  // ---- 3. Cracked floor tile ----
  cause('3', 'face:topbun'), // jar in mid-air below his open hands
  { m: '3', id: 'jar-mushroom', k: 'mark', obj: 'jar', sticker: 'mushroom' }, // falling, not held
  rota('OKAFOR', 'gold star'), rota('RAGHUNATHAN', 'mushroom'), rota('VALE', 'skull'), rota('ZHAO', 'leaf'),
  { m: '3', id: 'calendar', k: 'calendar', week: 3, pairs: PAGES[3], singles: THU },
  { m: '3', id: 'poster', k: 'scene', text: 'house agreements poster, all nine rules readable; rules 4 and 7 are the clues' },

  // ---- 4. Scorched counter ----
  cause('4', 'face:teen'),

  // ---- 5. Flowerbed dug up ----
  cause('5', 'face:buzzcut'),
  { m: '5', id: 'umbrella', k: 'scene', text: 'Tamsin holds an umbrella over Dev; Mei at the sunroom window; Veto by the lolly stick' },
  { m: '5', id: 'markers', k: 'mark', obj: 'seedlings', sticker: 'leaf' }, // plant markers; no one holds them

  // ---- 6. Torn screen, back door ----
  cause('6', 'cat'),
  close('6', 'widest', 'curly', 'two heads close together through the basement window'),
  { m: '6', id: 'binder', k: 'holds', who: 'face:tallest', obj: 'binder', how: 'dropped at feet' },
  { m: '6', id: 'plank', k: 'scene', text: 'low vantage: plank, tape measure, sawdust, sketchbook open at an arch' },

  // ---- 7. Wine stain ----
  cause('7', 'face:shortest'),
  { m: '7', id: 'pantry-post', k: 'postAt', lease: 'J. Abernathy', room: 'pantry room' },
  close('7', 'widest', 'curly', 'share a pizza box in the doorway'),
  { m: '7', id: 'calendar', k: 'calendar', week: 4, pairs: PAGES[4], singles: [...TUE, ...THU] },

  // ---- 8. Drag marks ----
  cause('8', 'face:tallest'),
  { m: '8', id: 'mattress', k: 'act', who: 'face:tallest', to: null, aim: 'none', method: M.mattress }, // her back to Bart
  { m: '8', id: 'mattress-room', k: 'mattressFrom', act: 'mattress', room: 'big bedroom' },
  // "Post at that bedroom's door, in one pile: M. OKAFOR and B. LINDQVIST."
  { m: '8', id: 'okafor-post', k: 'postAt', lease: 'M. Okafor', room: 'big bedroom' },
  { m: '8', id: 'lindqvist-post', k: 'postAt', lease: 'B. Lindqvist', room: 'big bedroom' },
  // "one pile of post. Two parcels: K. ADEYEMI ...; R. ADEYEMI ..."
  { m: '8', id: 'k-post', k: 'postAt', lease: 'K. Adeyemi', room: 'adeyemi door' },
  { m: '8', id: 'r-post', k: 'postAt', lease: 'R. Adeyemi', room: 'adeyemi door' },
  { m: '8', id: 'photo-room', k: 'roomPhoto', room: 'adeyemi door', a: 'face:afro', b: 'face:round' }, // "outside another door"
  // The shelf is dropped on a pile of handmade things outside her own door, held out to no one (his back is to her):
  // whose it is comes from the acorn burnt into it, as into everything on the pile.
  { m: '8', id: 'shelf', k: 'act', who: 'face:shortest', to: null, aim: 'none', method: M.made },
  { m: '8', id: 'shelf-out', k: 'putOut', act: 'shelf', who: 'face:shortest', obj: 'shelf' },
  { m: '8', id: 'shelf-acorn', k: 'mark', obj: 'shelf', sticker: 'acorn' }, // a maker's brand, burnt in
  { m: '8', id: 'pile', k: 'scene', text: 'in the corner by the sunroom door a pile of handmade things, a stool, a chopping board and a bird box, each branded with an acorn' },
  // The brand is a round maker's stamp: LINDQVIST over the acorn, WOODWORKS under it (as on the truck in 11 and 13).
  { m: '8', id: 'stamp', k: 'stamp', surname: 'LINDQVIST', sticker: 'acorn' },
  // The box is kicked out of his doorway along the landing to the curly figure; her yellow raincoat is in it.
  { m: '8', id: 'box', k: 'act', who: 'face:topbun', to: null, aim: 'none', method: M.box },
  { m: '8', id: 'box-out', k: 'putOut', act: 'box', who: 'face:topbun', obj: 'box', to: 'face:curly' },
  { m: '8', id: 'sock', k: 'scene', text: "the curly figure's hand on the box flap, pushing down a grey sock" },
  { m: '8', id: 'tin', k: 'holds', who: 'face:widest', obj: 'stain tin', how: 'dropped at feet' },
  { m: '8', id: 'tin-acorn', k: 'mark', obj: 'stain tin', sticker: 'acorn' },
  { m: '8', id: 'photo', k: 'photo', a: 'face:afro', b: 'face:round' },
  // Printed senders on the boxes, in words with a small picture: KILN & CLAY SUPPLY CO. (a wheel), THE WOOL BARN (wool).
  { m: '8', id: 'parcel-K', k: 'parcel', lease: 'K. Adeyemi', logo: "potter's wheel" },
  { m: '8', id: 'parcel-R', k: 'parcel', lease: 'R. Adeyemi', logo: 'ball of wool' },
  { m: '8', id: 'zhao-post', k: 'postAt', lease: 'M. Zhao', room: 'sunroom' },
  { m: '8', id: 'mei-door', k: 'atDoor', who: 'face:shortest', room: 'sunroom' },
  knits('8'),
  close('8', 'buzzcut', 'braid', 'together on the stairs'),
  { m: '8', id: 'ringbox', k: 'scene', text: "ring box in the widest figure's bib pocket; phone in the tallest's pocket" },

  // ---- 9. Basement door off its hinges ----
  cause('9', 'face:braid'), // boot print on the swinging door; she is inside, in boots
  // Her hospital staff ID on its lanyard: photo, ST. BRIGID'S HOSPITAL, then the name. No sticker on it.
  { m: '9', id: 'badge', k: 'nameBadge', who: 'face:braid', text: 'S. QUINN RN' },
  { m: '9', id: 'lanyard', k: 'holds', who: 'face:braid', obj: 'lanyard', how: 'wears' },
  { m: '9', id: 'kick', k: 'holds', who: 'face:lanky', obj: 'kick drum', how: 'plays' },
  { m: '9', id: 'kick-lightning', k: 'mark', obj: 'kick drum', sticker: 'lightning' },
  { m: '9', id: 'kick-flame', k: 'mark', obj: 'kick drum', sticker: 'flame', variant: 'peeled-flame' },
  { m: '9', id: 'sticker-back', k: 'act', who: 'face:braid', to: 'face:lanky', aim: 'direct', method: M.sticker }, // off the drum he plays
  { m: '9', id: 'kicked', k: 'scene', text: 'the basement door kicked in: a boot print on it, still swinging' }, // damage, on no list
  { m: '9', id: 'poster-name', k: 'poster', room: 'basement', name: 'IGNACIO BELTRÁN' },
  // The bin bag is dropped on the floor inside his door, her hand just open above it, her other hand pointing at him.
  { m: '9', id: 'bin-bag', k: 'act', who: 'face:buzzcut', to: null, aim: 'none', method: M.binbag },
  { m: '9', id: 'bin-bag-out', k: 'putOut', act: 'bin-bag', who: 'face:buzzcut', obj: 'bin bag', to: 'face:lanky' },
  { m: '9', id: 'bin-bag-things', k: 'scene', text: 'out of the bin bag: a pair of drumsticks, a rolled gig poster IGNACIO BELTRÁN TRIO, and the denim vest the lanky figure wore in 1' },
  { m: '9', id: 'tutor', k: 'company', obj: 'tutor book', who: 'face:lanky' }, // BACKBEAT, on his music stand
  { m: '9', id: 'post', k: 'postAt', lease: 'I. Beltrán', room: 'basement' },
  { m: '9', id: 'kit', k: 'kitIn', who: 'face:lanky', room: 'basement' },
  { m: '9', id: 'poster', k: 'scene', text: 'gig poster on the door: IGNACIO BELTRÁN TRIO' },
  { m: '9', id: 'dust-sheet', k: 'scene', text: 'something tall under a dust sheet; from behind it only: carved "& B" and "20"' },

  // ---- 10. Pergola burnt ----
  cause('10', 'face:teen'),
  { m: '10', id: 'kneel', k: 'kneels', who: 'face:widest', to: 'face:tallest', obj: 'arch' },
  { m: '10', id: 'carving', k: 'carved', obj: 'arch', initials: ['M', 'B'] },
  { m: '10', id: 'kiss', k: 'kiss', a: 'face:afro', b: 'face:longhair' },
  knits('10'),
  { m: '10', id: 'hands', k: 'scene', text: "the tallest figure's left hand holds the shortest's; notice slip HIS TUESDAYS" },

  // ---- 10a. Shed door off its hinges ----
  {m:'10a',id:'garden-cast',k:'scene',text:'All twelve tenant faces and the teen remain present: four at the shed; the other nine respond to the garden fire, with the teen still on the roof.'},
  cause('10a', 'face:round'),
  { m: '10a', id: 'shed-door', k: 'scene', text: 'the round figure holds the shed door clear of its frame' }, // damage, on no list
  close('10a', 'lowbun', 'round', 'her hand on his shoulder'),
  { m: '10a', id: 'wheel-chilli', k: 'mark', obj: "potter's wheel", sticker: 'chilli' }, // shed: kiln, wheel, shelf of dice
  { m: '10a', id: 'clothes', k: 'scene', text: 'afro-puff figure in the olive gown; long-haired figure in the striped smock' },

  // ---- 11. Side fence flattened ----
  cause('11', 'face:curly'),
  { m: '11', id: 'card', k: 'company', obj: 'card', who: 'face:lanky' },
  { m: '11', id: 'truck', k: 'scene', text: 'LINDQVIST WOODWORKS truck reversed through the side fence out of the fire engine\'s way, the curly figure in the bike helmet at the wheel looking back, mouth open; the widest drags the scorched arch clear of the pergola by hand; the braid figure in a harness brings the teen down the roof' },

  // ---- 12. Cracked pane ----
  cause('12', 'face:afro'),
  { m: '12', id: 'ring', k: 'act', who: 'face:round', to: 'face:afro', aim: 'direct', method: M.ring },
  // The necklace is left lying open on the table at the corner by the afro-puff figure, held out to no one (Johanne has
  // turned away from it): whose it is comes from the chilli pressed into its clay tag, as into the two pots beside it.
  { m: '12', id: 'necklace', k: 'act', who: 'face:lowbun', to: null, aim: 'none', method: M.made },
  { m: '12', id: 'necklace-out', k: 'putOut', act: 'necklace', who: 'face:lowbun', obj: 'clay-bead necklace' },
  { m: '12', id: 'necklace-chilli', k: 'mark', obj: 'clay-bead necklace', sticker: 'chilli' }, // pressed into the clay tag
  { m: '12', id: 'necklace-left', k: 'scene', text: 'the clay-bead necklace lies open on the table at the corner nearest the afro-puff figure, beside two pots glazed like its beads, each with a chilli pressed in; the low-bun figure has turned away from it, her neck bare of it under the scarf' },
  { m: '12', id: 'scarf', k: 'act', who: 'face:round', to: null, aim: 'none', method: M.gift },
  { m: '12', id: 'scarf-aim', k: 'aimHint', act: 'scarf', to: 'face:lowbun', variant: 'scarf-aimed-at-johanne' },
  { m: '12', id: 'scarf-hand', k: 'handed', who: 'face:round', obj: 'olive knitting', to: 'face:lowbun' },
  { m: '12', id: 'scarf-die', k: 'mark', obj: 'olive knitting', sticker: 'die' }, // knitted into its finished end
  { m: '12', id: 'lid', k: 'holds', who: 'face:topbun', obj: 'jar lid', how: 'holds' },
  { m: '12', id: 'lid-mushroom', k: 'mark', obj: 'jar lid', sticker: 'mushroom' },
  { m: '12', id: 'calendar', k: 'calendar', week: 7, pairs: PAGES[7], singles: [...TUE, ...THU] },
  close('12', 'lowbun', 'round', 'at his right shoulder'),
  close('12', 'braid', 'lowbun', 'stands behind her'),
  close('12', 'buzzcut', 'topbun', 'sits beside him'),
  knits('12'),
  { m: '12', id: 'reach', k: 'scene', text: "the long-haired figure's hand is out towards the scarf" },

  // ---- 13. Gatepost snapped ----
  cause('13', 'face:lowbun'),
  ...veh('hatchback', 'leaf boxes', 'leaf'), ...veh('hatchback', 'binder', 'gold star'),
  ...veh('truck', 'toolbox', 'acorn'), ...veh('truck', 'bike helmet', 'rainbow'),
  ...veh('small car', 'new jar', 'mushroom'), ...veh('small car', 'carrier seat', 'skull'),
  ...veh('estate', 'roller bag', 'aeroplane'), ...veh('estate', 'knitting bag', 'yarn'), ...veh('estate', 'climbing helmet', 'flame'),
  ...veh('camper', 'game screen', 'die'), ...veh('camper', "potter's wheel", 'chilli'),
  { m: '13', id: 'fob', k: 'heldOut', who: 'face:topbun', obj: 'key fob', to: 'face:tallest' }, // presses into her hand
  { m: '13', id: 'fob-mushroom', k: 'mark', obj: 'key fob', sticker: 'mushroom' },
  { m: '13', id: 'keyring', k: 'scene', text: 'the lanky figure holds a mug and a ring of eleven identical house keys on plain numbered tags; the mushroom key "is not a house key"' },
  { m: '13', id: 'truck', k: 'scene', text: 'truck door LINDQVIST & ABERNATHY WOODWORKS (last two words fresh); sketchbook on the dashboard' },
  { m: '13', id: 'ring', k: 'scene', text: 'the widest figure, by the truck, still wears his wedding ring' },
  { m: '13', id: 'shift', k: 'scene', text: 'hospital shift rota with today ringed, in the estate car' },
  { m: '13', id: 'pink', k: 'scene', text: 'the round figure alone by the estate car, knitting in pink' },
  { m: '13', id: 'key', k: 'together', a: 'face:topbun', b: 'face:tallest', how: 'key' },
  { m: '13', id: 'chin', k: 'together', a: 'face:buzzcut', b: 'face:topbun', how: 'touching' },
  { m: '13', id: 'hand', k: 'together', a: 'face:shortest', b: 'face:tallest', how: 'touching' },
  { m: '13', id: 'kf-hands', k: 'together', a: 'face:afro', b: 'face:longhair', how: 'touching' },
  { m: '13', id: 'strip', k: 'together', a: 'face:braid', b: 'face:lowbun', how: 'photo' },
  { m: '13', id: 'strip-kiss', k: 'kiss', a: 'face:braid', b: 'face:lowbun' },
  close('13', 'widest', 'curly', 'truck'), close('13', 'lowbun', 'round', 'estate car'),
  close('13', 'lowbun', 'braid', 'estate car'), close('13', 'round', 'braid', 'estate car'),
  close('13', 'afro', 'longhair', 'camper van'), close('13', 'tallest', 'shortest', 'hatchback'),
  close('13', 'topbun', 'buzzcut', 'small car'),
  { m: '13', id: 'stays', k: 'scene', text: 'the lanky figure in the doorway in slippers; nothing of his in any vehicle' },
  { m: '13', id: 'knit13', k: 'knits', who: 'face:round' },

  // ---- 14. Drill holes ----
  cause('14', 'face:lanky'),
  { m: '14', id: 'plate', k: 'company', obj: 'plate', who: 'face:lanky' },
  { m: '14', id: 'letter', k: 'company', obj: 'instruction letter', who: 'face:lanky' }, // on his desk; he is alone
  { m: '14', id: 'envelopes', k: 'scene', text: "twelve deposit envelopes; I. BELTRÁN's reads LESS FRONT HALL GOUGE" },
  { m: '14', id: 'hold', k: 'scene', text: 'HOLD tray: NOTICE TO VACATE, M. OKAFOR, REASON FOR LEAVING: HIS TUESDAYS, week 6, never countersigned' },
];

// ---------------------------------------------------------------------------
// Constraints (emitted by literal observations, rules and soft readings)
// ---------------------------------------------------------------------------

export type Con =
  | { c: 'same'; a: string; b: string }
  | { c: 'notTenant'; who: string }
  | { c: 'cause'; m: string; who: string }
  | { c: 'initials'; who: string; whoLetter: string; to: string; toLetter: string }
  | { c: 'parcelFor'; lease: string; activity: string }            // the line's face does this activity
  | { c: 'activity'; who: string; activity: string }
  | { c: 'livesIn'; who: string; room: string }
  | { c: 'oneOccupant'; room: string }
  | { c: 'rel'; a: string; b: string }                             // a line exists between them
  | { c: 'married'; a: string; b: string }
  | { c: 'declared'; a: string; b: string }
  | { c: 'notDeclared'; a: string; b: string }
  | { c: 'kiss'; a: string; b: string }                            // undeclared line if never side by side on a calendar
  | { c: 'continuing'; a: string; b: string }                      // if they have a line, it is continuing
  | { c: 'noLine'; a: string; b: string }
  | { c: 'ending'; id: string; who: string; to: string | null; method: string }
  | { c: 'aim'; id: string; to: string }
  | { c: 'aimOther'; id: string; among: string[] }                 // the act's doer is one of these; it is aimed at the other
  | { c: 'roomOf'; room: string; who: string }                     // the room is this person's
  | { c: 'furnitureIn'; obj: string; room: string }                // carried into the room on move-in day: the room owner's
  | { c: 'notEnding'; id: string }
  | { c: 'shutter'; who: string }                                  // holds the hiding place shut
  | { c: 'hideOwner'; who: string }                                // owns the hiding place
  | { c: 'lessor'; who: string }
  | { c: 'admitter'; who: string }
  | { c: 'owns'; obj: string; who: string }
  | { c: 'flag'; name: 'vehLeaves' | 'staysWithout' | 'noPhotoPartners' | 'enderIsActor' | 'endingAct' | 'cw' | 'evidenceOnly' | 'everyShown' | 'contTouch' }
  | { c: 'calendar'; week: number; pairs: [string, string][] }
  | { c: 'photo'; a: string; b: string }
  | { c: 'inVehicle'; vehicle: string; obj: string };

// ---------------------------------------------------------------------------
// Soft readings. ms: moments that must be in scope ('cast' = always).
// needs: rules that must be on for the reading to apply.
// ---------------------------------------------------------------------------

// obs: observations ("<moment>.<id>") the reading reads; dropping one switches the reading off.
export type Soft = { id: string; ms: string[]; soft: string; needs?: string[]; obs?: string[]; c: Con[]; group: 'identity' | 'C' | 'closing' };

export const SOFT: Soft[] = [
  // ---- identity ----
  { id: '8.sunroom-hers', group: 'identity', ms: ['8'], needs: ['post-at-door'],
    c: [{ c: 'livesIn', who: 'face:shortest', room: 'sunroom' }, { c: 'oneOccupant', room: 'sunroom' }],
    soft: 'the shortest figure standing at the sunroom door read as its only occupant (no kit of hers is shown in it)' },
  { id: '14.deduction', group: 'identity', ms: ['1', '14'], c: [{ c: 'same', a: 'lease:I. Beltrán', b: 'face:lanky' }],
    soft: 'LESS FRONT HALL GOUGE on BELTRÁN\'s envelope read as Beltrán having caused 1 (a deduction shows liability, not agency)' },
  { id: '11.truck', group: 'identity', ms: ['11'], c: [{ c: 'same', a: 'lease:B. Lindqvist', b: 'face:widest' }],
    soft: 'LINDQVIST WOODWORKS on the truck read as the surname of the man dragging the arch (the driver is someone else)' },
  { id: '14.hold-notice', group: 'identity', ms: ['10', '14'], c: [{ c: 'same', a: 'lease:M. Okafor', b: 'face:tallest' }],
    soft: 'the NOTICE TO VACATE, M. OKAFOR, HIS TUESDAYS in the HOLD tray (14) read as the slip the tallest figure holds in 10' },
  { id: '3.kiln', group: 'identity', ms: ['3'], c: [{ c: 'activity', who: 'sticker:chilli', activity: 'pottery' }],
    soft: 'the chilli\'s Thursday entry KILN read as the chilli owner doing pottery' },
  { id: '2.helmet-worn', group: 'identity', ms: ['1', '2'], c: [{ c: 'same', a: 'sticker:rainbow', b: 'face:curly' }],
    soft: '"Rainbow sticker on the bike helmet" (2) read as the helmet the curly figure wears in 1; 2 does not say anyone wears it' },

  // ---- closing ----
  // ---- Schedule C ----
  { id: '6.woodwork', group: 'C', ms: ['6'], c: [{ c: 'noLine', a: 'face:widest', b: 'face:curly' }],
    soft: 'plank, tape measure, sawdust and the arch drawing (6, low vantage) read as proving there is no relationship; no visible fact shows a negative' },
];

// ---------------------------------------------------------------------------
// The intended solution, from design.md (cast table, The truth, answer key).
// ---------------------------------------------------------------------------

export type Row = { pair: [string, string]; kind: string; outcome: string; ender?: string; method?: string };
export const INTENDED = {
  lease: {
    'M. Okafor': 'tallest', 'B. Lindqvist': 'widest', 'D. Raghunathan': 'topbun', 'K. Adeyemi': 'afro',
    'R. Adeyemi': 'round', 'T. Vale': 'buzzcut', 'I. Beltrán': 'lanky', 'T. Marchetti': 'longhair',
    'S. Quinn': 'braid', 'J. Brandt': 'lowbun', 'M. Zhao': 'shortest', 'J. Abernathy': 'curly',
  } as Record<string, string>,
  cause: {
    '1': 'I. Beltrán', '2': 'B. Lindqvist', 'G1': 'T. Marchetti', 'G2': 'pet', '3': 'D. Raghunathan',
    '4': 'guest', '5': 'T. Vale', '6': 'pet', '7': 'M. Zhao', '8': 'M. Okafor', '9': 'S. Quinn',
    '10': 'guest', '10a': 'R. Adeyemi', '11': 'J. Abernathy', '12': 'K. Adeyemi', '13': 'J. Brandt',
    '14': 'I. Beltrán',
  } as Record<string, string>,
  rows: [
    { pair: ['M. Okafor', 'B. Lindqvist'], kind: 'married', outcome: 'ended', ender: 'M. Okafor', method: M.mattress },
    { pair: ['M. Okafor', 'D. Raghunathan'], kind: 'partners', outcome: 'continuing' },
    { pair: ['B. Lindqvist', 'M. Zhao'], kind: 'partners', outcome: 'ended', ender: 'M. Zhao', method: M.made },
    { pair: ['D. Raghunathan', 'T. Vale'], kind: 'partners', outcome: 'continuing' },
    { pair: ['D. Raghunathan', 'J. Abernathy'], kind: 'partners', outcome: 'ended', ender: 'D. Raghunathan', method: M.box },
    { pair: ['T. Vale', 'I. Beltrán'], kind: 'partners', outcome: 'ended', ender: 'T. Vale', method: M.binbag },
    { pair: ['I. Beltrán', 'S. Quinn'], kind: 'partners', outcome: 'ended', ender: 'S. Quinn', method: M.sticker },
    { pair: ['S. Quinn', 'J. Brandt'], kind: 'partners', outcome: 'continuing' },
    { pair: ['J. Brandt', 'K. Adeyemi'], kind: 'partners', outcome: 'ended', ender: 'J. Brandt', method: M.made },
    { pair: ['K. Adeyemi', 'R. Adeyemi'], kind: 'married', outcome: 'ended', ender: 'R. Adeyemi', method: M.ring },
    { pair: ['R. Adeyemi', 'T. Marchetti'], kind: 'partners', outcome: 'ended', ender: 'R. Adeyemi', method: M.gift },
    { pair: ['K. Adeyemi', 'T. Marchetti'], kind: 'undeclared', outcome: 'continuing' },
    { pair: ['M. Okafor', 'M. Zhao'], kind: 'partners', outcome: 'continuing' },
  ] as Row[],
  // Pairs that look like relationships and are not; reported individually.
  nonRel: [
    ['B. Lindqvist', 'J. Abernathy'], ['R. Adeyemi', 'J. Brandt'], ['T. Vale', 'S. Quinn'], ['R. Adeyemi', 'S. Quinn'],
  ] as [string, string][],
  households: [
    ['M. Okafor', 'M. Zhao'], ['B. Lindqvist', 'J. Abernathy'], ['D. Raghunathan', 'T. Vale'],
    ['R. Adeyemi', 'S. Quinn', 'J. Brandt'], ['K. Adeyemi', 'T. Marchetti'], ['I. Beltrán'],
  ],
  closing: { lessor: 'I. Beltrán', admitter: 'J. Abernathy', breach: 'T. Vale + S. Quinn' } as Record<string, string>,
};

// Contradictions and gaps found in design.md while encoding. Printed by check.ts.
export const GAPS: string[] = [
  '9: if the flame sticker being peeled still counts as on the drum the lanky figure plays, held-sticker makes flame his: contradiction (variant peeled-flame).',
  'Variants single-entries-no-line and strong-not-relationship test readings the design now rules out in words ("not a declared couple, whatever else they may be"; "not evidence of a relationship"). Both still empty the solution set if misread.',
  'Partial scopes: "continuing couples touch at move-out" and "a line needs evidence" only make sense once 13 (and every calendar page) has been seen; applied earlier they contradict the form\'s E3 "(two)". The solver gates them.',
  '13: "Bart, by the truck, still wears his wedding ring" invites reading line 1 as continuing; no listed inference addresses it.',
];
