// Observable evidence from docs/design.md (draft 5), encoded as data for the solver.
//
// Three layers, kept apart:
//   OBS   literal observations: what a "Facts" bullet says is visible, as tuples.
//         Never the Cause, Trap or Rule lines (the 10a Rule is visible and needs
//         no encoding: faces are told apart by body), the cast table's names,
//         "How identity works", "The truth", "Closing questions" or "Answer key".
//   RULES the design's "Intended inferences", one named, switchable rule each
//         (rules.ts). A rule reads OBS and emits constraints.
//   SOFT  readings a player must make that the Facts text does not state AND no
//         listed intended inference covers. Each carries `soft: '<why>'`.
// A few observations yield a constraint with no rule (literal.ts in rules.ts):
// a damage act names its doer; a rota or roster row pairs its label with its
// sticker; a name badge names its wearer; a sticker on an object marks it as
// its owner's (the house premise "everyone marks their things with their own
// sticker"); the calendar, photographs and vehicle contents are recorded as is.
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
//   lanky    lanky, shaggy hair           (Nacho)
//   longhair slight, hair past shoulders  (Fitz)
//   braid    waist-length braid           (Saoirse)
//   lowbun   upright, low blonde bun      (Hanne)
//   shortest shortest, bob                (Wen)
//   curly    slight, curly hair           (Jules)
//   teen     skinny teenager, curls       (Pip)
// plus 'cat' (Veto), which can only be a damage cause.
//
// REFERENCES are "space:token": face:<sketch>, lease:<line>, sticker:<name>,
// character:<NAME> (game night), nick:<NAME> (a name written on an object).
// lease, sticker, character and nick tokens are one person each.
//
// MODEL PREMISES (not facts, not rules; stated here so they can be argued with):
//   - The lease is twelve different people out of the thirteen faces.
//   - The twelve stickers belong to twelve different tenants ("Everyone marks
//     their things with their own sticker", How identity works).
//   - Schedule C has exactly thirteen blank rows, each a different pair of tenants
//     other than the pre-printed pair; only tenant-tenant relationships are rows.
//   - Section E3 ("breach of house agreement 7, two") is the set of tenants who
//     have a Schedule C row with the lessor, and it has exactly two members.
//   - Each vehicle in 13 is one household; tenants not leaving share the house.

export const FACES = [
  'tallest', 'widest', 'topbun', 'afro', 'round', 'buzzcut', 'lanky',
  'longhair', 'braid', 'lowbun', 'shortest', 'curly', 'teen',
];

// Designer-facing labels for output only. The solver never reads this.
export const FACE_LABEL: Record<string, string> = {
  tallest: 'Margo', widest: 'Bart', topbun: 'Dev', afro: 'Kemi', round: 'Remi', buzzcut: 'Tamsin',
  lanky: 'Nacho', longhair: 'Fitz', braid: 'Saoirse', lowbun: 'Hanne', shortest: 'Wen', curly: 'Jules',
  teen: 'Pip', cat: 'Veto',
};

export const LEASE = [
  'M. Okafor', 'B. Lindqvist', 'D. Raghunathan', 'K. Adeyemi', 'R. Adeyemi', 'T. Vale',
  'I. Beltrán', 'T. Marchetti', 'S. Quinn', 'J. Brandt', 'M. Zhao', 'J. Abernathy',
];
export const SURNAME: Record<string, string> = {
  OKAFOR: 'M. Okafor', RAGHUNATHAN: 'D. Raghunathan', VALE: 'T. Vale', ZHAO: 'M. Zhao',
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
  '9': 'Basement door off its hinges', '10': 'Pergola burnt', '10a': 'Shed door off its hinges',
  '11': 'Side fence flattened', '12': 'Cracked pane, dining room door', '13': 'Wardrobe abandoned, front lawn',
  '14': 'Drill holes, basement wall',
};

export const KINDS = ['married', 'partners', 'undeclared'];
export const NO_SUCH = 'no such relationship';
export const METHODS = [
  'returned their belongings in a box', 'dragged the mattress out', 'handed back something the other had made',
  'put their things in a bin bag', 'kicked a door in', 'took off the ring', 'gave away a gift meant for them',
  'changed the locks', 'left a note', 'moved out without a word',
];
export const M = {
  box: METHODS[0], mattress: METHODS[1], made: METHODS[2], binbag: METHODS[3], kick: METHODS[4],
  ring: METHODS[5], gift: METHODS[6],
};
export const VEHICLES = ['hatchback', 'truck', 'small car', 'estate', 'camper'];
export const CLOSING_KEYS = ['lessor', 'admitter', 'breach'];
export const CLOSING: Record<string, string> = {
  lessor: "Lessor or lessor's agent resident at the property",
  admitter: 'Unauthorised occupant admitted by',
  breach: 'Tenants in breach of house agreement 7 (two)',
};

// ---------------------------------------------------------------------------
// Literal observations
// ---------------------------------------------------------------------------

type B = { m: string; id: string };
export type Obs = B & (
  | { k: 'cause'; who: string }                                  // the damage act is visibly this figure's (or 'cat')
  | { k: 'holds'; who: string; obj: string; how: string }        // holds / wears / plays / pulls / kneels at
  | { k: 'mark'; obj: string; sticker: string }                  // a sticker on an object
  | { k: 'rota'; surname: string; sticker: string }              // bin rota row
  | { k: 'roster'; character: string; sticker: string }          // party roster row
  | { k: 'badge'; who: string; lease: string }                   // name badge on what the figure wears
  | { k: 'sheet'; who: string; character: string }               // character sheet in front of a seated player
  | { k: 'screen'; who: string }                                 // stands behind the game screen
  | { k: 'banner'; name: string }
  | { k: 'turnedTo'; who: string }                               // everyone not carrying is turned to
  | { k: 'calendar'; month: 'this' | 'next'; pairs: [string, string][]; crossed: [string, string][] }
  | { k: 'photo'; a: string; b: string }                         // framed wedding photograph of two figures
  | { k: 'heldOut'; who: string; obj: string; to: string }
  | { k: 'parcel'; lease: string; logo: string }
  | { k: 'does'; who: string; activity: string }
  | { k: 'wardrobeItem'; item: string }
  | { k: 'wearsItem'; who: string; item: string }
  | { k: 'kneels'; who: string; to: string; obj: string }
  | { k: 'carved'; obj: string; initials: string[] }
  | { k: 'company'; obj: string; who: string }                   // a PARADIDDLE object, and the figure with it
  | { k: 'inVehicle'; vehicle: string; obj: string }
  | { k: 'scene'; text: string }                                 // recorded for completeness; yields nothing
);

const cause = (m: string, who: string): Obs => ({ m, id: 'cause', k: 'cause', who });
const veh = (vehicle: string, obj: string): Obs => ({ m: '13', id: `${vehicle}-${obj}`, k: 'inVehicle', vehicle, obj });
const sheet = (who: string, character: string): Obs => ({ m: 'G1', id: 'sheet-' + character, k: 'sheet', who, character });
const roster = (character: string, sticker: string): Obs => ({ m: 'G1', id: 'roster-' + character, k: 'roster', character, sticker });
const rota = (surname: string, sticker: string): Obs => ({ m: '3', id: 'rota-' + surname, k: 'rota', surname, sticker });
const knits = (m: string): Obs => ({ m, id: 'knitting', k: 'does', who: 'face:round', activity: 'knitting' });

const PAGE3: [string, string][] = [
  ['gold star', 'acorn'], ['gold star', 'mushroom'], ['acorn', 'leaf'], ['mushroom', 'skull'], ['mushroom', 'rainbow'],
  ['skull', 'lightning'], ['lightning', 'flame'], ['flame', 'aeroplane'], ['aeroplane', 'chilli'], ['chilli', 'yarn'],
  ['yarn', 'die'],
];
const CROSSED12: [string, string][] = [
  ['gold star', 'acorn'], ['acorn', 'leaf'], ['mushroom', 'rainbow'], ['skull', 'lightning'], ['lightning', 'flame'],
];
const PAGE12: [string, string][] = [
  ...CROSSED12, ['gold star', 'mushroom'], ['mushroom', 'skull'], ['flame', 'aeroplane'], ['aeroplane', 'chilli'],
  ['chilli', 'yarn'], ['yarn', 'die'], ['gold star', 'leaf'],
];
const PAGE13: [string, string][] = [['gold star', 'mushroom'], ['mushroom', 'skull'], ['gold star', 'leaf'], ['flame', 'aeroplane']];

export const OBS: Obs[] = [
  // ---- 1. Gouge, front hall wall ----
  cause('1', 'face:lanky'), // his foot caught, knee buckled, the wardrobe corner he holds is in the plaster
  { m: '1', id: 'binder', k: 'holds', who: 'face:tallest', obj: 'binder', how: 'holds' },
  { m: '1', id: 'binder-star', k: 'mark', obj: 'binder', sticker: 'gold star' },
  { m: '1', id: 'banner', k: 'banner', name: 'JULES' },
  { m: '1', id: 'turned', k: 'turnedTo', who: 'face:curly' },
  { m: '1', id: 'photo', k: 'photo', a: 'face:tallest', b: 'face:widest' },
  { m: '1', id: 'sock', k: 'wardrobeItem', item: 'grey sock' },
  knits('1'),
  { m: '1', id: 'arm', k: 'scene', text: "Dev's arm is round Jules" },
  { m: '1', id: 'post', k: 'scene', text: 'tallest post pile addressed J. BRANDT; top envelope bears a winged badge' },

  // ---- 2. Door frame sawn, pantry room ----
  cause('2', 'face:widest'),
  { m: '2', id: 'toolbox', k: 'holds', who: 'face:widest', obj: 'toolbox', how: 'kneels at' },
  { m: '2', id: 'toolbox-acorn', k: 'mark', obj: 'toolbox', sticker: 'acorn' },
  { m: '2', id: 'hideout', k: 'wardrobeItem', item: 'grey hoodie' }, // vantage: sleeping bag, torch, grey hoodie
  { m: '2', id: 'door-shut', k: 'scene', text: 'Jules holds the wardrobe door shut' },

  // ---- G1. Ceiling light pulled down ----
  cause('G1', 'face:longhair'),
  sheet('face:round', 'SIR PURL'), sheet('face:afro', 'BRICK'), sheet('face:buzzcut', 'GRAVEDIGGER NAN'),
  sheet('face:topbun', 'BROTHER CRUMB'), sheet('face:curly', 'POCKET'), sheet('face:shortest', 'MOSS'),
  roster('SIR PURL', 'yarn'), roster('BRICK', 'chilli'), roster('GRAVEDIGGER NAN', 'skull'),
  roster('BROTHER CRUMB', 'mushroom'), roster('POCKET', 'rainbow'), roster('MOSS', 'leaf'), roster('DM', 'die'),
  { m: 'G1', id: 'screen', k: 'screen', who: 'face:longhair' },
  knits('G1'),
  { m: 'G1', id: 'handprint', k: 'scene', text: "vantage: clay handprint on the back of Fitz's gown" },

  // ---- G2. Burn, dining table ----
  cause('G2', 'cat'),
  { m: 'G2', id: 'bag', k: 'holds', who: 'face:lowbun', obj: 'roller bag', how: 'pulls' },
  { m: 'G2', id: 'bag-plane', k: 'mark', obj: 'roller bag', sticker: 'aeroplane' },
  { m: 'G2', id: 'cap', k: 'scene', text: 'a winged badge on her cap' },
  { m: 'G2', id: 'measure', k: 'scene', text: "Remi holds the knitting up against Fitz's shoulders" },

  // ---- 3. Cracked floor tile ----
  cause('3', 'face:topbun'), // jar in mid-air below his open hands
  { m: '3', id: 'jar', k: 'scene', text: 'mushroom-lidded jar falling below Dev\'s open hands (not held)' },
  rota('OKAFOR', 'gold star'), rota('RAGHUNATHAN', 'mushroom'), rota('VALE', 'skull'), rota('ZHAO', 'leaf'),
  { m: '3', id: 'calendar', k: 'calendar', month: 'this', pairs: PAGE3, crossed: [] },
  { m: '3', id: 'singles', k: 'scene', text: 'every Thursday: a die, GAME PREP; a chilli, KILN' },

  // ---- 4. Scorched counter ----
  cause('4', 'face:teen'),
  { m: '4', id: 'socks', k: 'wearsItem', who: 'face:teen', item: 'grey sock' },

  // ---- 5. Flowerbed dug up ----
  cause('5', 'face:buzzcut'),

  // ---- 6. Torn screen, back door ----
  cause('6', 'cat'),
  { m: '6', id: 'plank', k: 'scene', text: 'low vantage: plank, tape measure, sawdust, pencil behind the broad one\'s ear' },

  // ---- 7. Wine stain ----
  cause('7', 'face:shortest'),
  { m: '7', id: 'singles', k: 'scene', text: 'every Tuesday: an acorn, OUT; a rainbow, LIFE DRAWING' },

  // ---- 8. Drag marks ----
  cause('8', 'face:tallest'),
  { m: '8', id: 'tin', k: 'holds', who: 'face:widest', obj: 'stain tin', how: 'holds' },
  { m: '8', id: 'tin-acorn', k: 'mark', obj: 'stain tin', sticker: 'acorn' },
  { m: '8', id: 'shelf', k: 'heldOut', who: 'face:shortest', obj: 'handmade shelf', to: 'face:widest' },
  { m: '8', id: 'box', k: 'heldOut', who: 'face:topbun', obj: 'box', to: 'face:curly' },
  { m: '8', id: 'photo', k: 'photo', a: 'face:afro', b: 'face:round' },
  { m: '8', id: 'parcel-K', k: 'parcel', lease: 'K. Adeyemi', logo: "potter's wheel" },
  { m: '8', id: 'parcel-R', k: 'parcel', lease: 'R. Adeyemi', logo: 'ball of wool' },
  knits('8'),
  { m: '8', id: 'zhao-post', k: 'scene', text: 'post at Wen\'s feet: M. ZHAO' },

  // ---- 9. Basement door off its hinges ----
  cause('9', 'face:braid'),
  { m: '9', id: 'badge', k: 'badge', who: 'face:braid', lease: 'S. Quinn' }, // S. QUINN RN on her lanyard
  { m: '9', id: 'lanyard', k: 'holds', who: 'face:braid', obj: 'lanyard', how: 'wears' },
  { m: '9', id: 'lanyard-flame', k: 'mark', obj: 'lanyard', sticker: 'flame' },
  { m: '9', id: 'kick', k: 'holds', who: 'face:lanky', obj: 'kick drum', how: 'plays' },
  { m: '9', id: 'kick-lightning', k: 'mark', obj: 'kick drum', sticker: 'lightning' },
  { m: '9', id: 'bin-bag', k: 'heldOut', who: 'face:buzzcut', obj: 'bin bag', to: 'face:lanky' },
  { m: '9', id: 'tutor', k: 'company', obj: 'tutor book', who: 'face:lanky' }, // PARADIDDLES, on his music stand
  { m: '9', id: 'post', k: 'scene', text: 'post on the floor inside the door: I. BELTRÁN; poster IGNACIO BELTRÁN TRIO' },

  // ---- 10. Pergola burnt ----
  cause('10', 'face:teen'),
  { m: '10', id: 'kneel', k: 'kneels', who: 'face:widest', to: 'face:tallest', obj: 'arch' },
  { m: '10', id: 'carving', k: 'carved', obj: 'arch', initials: ['M', 'B'] },
  knits('10'),
  { m: '10', id: 'kiss', k: 'scene', text: 'shed window: afro-puff figure and long-haired figure kissing' },

  // ---- 10a. Shed door off its hinges ----
  cause('10a', 'face:round'),
  { m: '10a', id: 'clothes', k: 'scene', text: 'afro-puff figure in the olive gown; long-haired figure in the striped smock' },

  // ---- 11. Side fence flattened ----
  cause('11', 'face:curly'),
  { m: '11', id: 'card', k: 'company', obj: 'card', who: 'face:lanky' },
  { m: '11', id: 'truck', k: 'scene', text: 'LINDQVIST JOINERY truck, Jules at the wheel, Bart holding the arch' },

  // ---- 12. Cracked pane ----
  cause('12', 'face:afro'),
  { m: '12', id: 'lid', k: 'holds', who: 'face:topbun', obj: 'jar lid', how: 'holds' },
  { m: '12', id: 'lid-mushroom', k: 'mark', obj: 'jar lid', sticker: 'mushroom' },
  { m: '12', id: 'calendar', k: 'calendar', month: 'this', pairs: PAGE12, crossed: CROSSED12 },
  knits('12'),
  { m: '12', id: 'table', k: 'scene', text: 'wedding ring and clay-bead necklace before the afro figure; Remi\'s left hand bare; Hanne\'s hand open over the necklace' },

  // ---- 13. Wardrobe abandoned ----
  cause('13', 'face:curly'),
  veh('hatchback', 'leaf boxes'), veh('hatchback', 'binder'),
  { m: '13', id: 'boxes-leaf', k: 'mark', obj: 'leaf boxes', sticker: 'leaf' },
  veh('truck', 'toolbox'), veh('truck', 'bike helmet'), veh('truck', 'sleeping bag'), veh('truck', 'arch'),
  { m: '13', id: 'toolbox-acorn', k: 'mark', obj: 'toolbox', sticker: 'acorn' },
  veh('small car', 'new jar'), veh('small car', 'carrier seat'),
  { m: '13', id: 'jar-mushroom', k: 'mark', obj: 'new jar', sticker: 'mushroom' },
  { m: '13', id: 'seat-skull', k: 'mark', obj: 'carrier seat', sticker: 'skull' },
  veh('estate', 'roller bag'), veh('estate', 'knitting bag'), veh('estate', 'climbing helmet'),
  { m: '13', id: 'helmet-flame', k: 'mark', obj: 'climbing helmet', sticker: 'flame' },
  veh('camper', 'game screen'), veh('camper', "potter's wheel"),
  { m: '13', id: 'calendar', k: 'calendar', month: 'next', pairs: PAGE13, crossed: [] },

  // ---- 14. Drill holes ----
  cause('14', 'face:lanky'),
  { m: '14', id: 'plate', k: 'company', obj: 'plate', who: 'face:lanky' },
  { m: '14', id: 'letter', k: 'company', obj: 'instruction letter', who: 'face:lanky' }, // on his desk; he is alone
  { m: '14', id: 'envelopes', k: 'scene', text: "twelve deposit envelopes; I. BELTRÁN's reads LESS FRONT HALL GOUGE" },
];

// ---------------------------------------------------------------------------
// Constraints (emitted by literal observations, rules and soft readings)
// ---------------------------------------------------------------------------

export type Con =
  | { c: 'same'; a: string; b: string }
  | { c: 'notTenant'; who: string }
  | { c: 'cause'; m: string; who: string }
  | { c: 'initials'; who: string; to: string; initials: string[] } // their lease initials are these two, either way round
  | { c: 'parcelFor'; lease: string; activity: string }            // the line's face does this activity
  | { c: 'activity'; who: string; activity: string }
  | { c: 'rel'; a: string; b: string }                             // a relationship existed between them
  | { c: 'married'; a: string; b: string }
  | { c: 'declared'; a: string; b: string }
  | { c: 'ended'; a: string; b: string }
  | { c: 'continuing'; a: string; b: string }
  | { c: 'ending'; who: string; to: string | null; method: string } // `who` ended it (with `to`, or with one of theirs) this way
  | { c: 'noSuch' }                                                // pre-printed row: no such relationship
  | { c: 'lessor'; who: string }
  | { c: 'admitter'; who: string }
  | { c: 'owns'; obj: string; who: string }
  | { c: 'ownsByActivity'; obj: string; activity: string }
  | { c: 'given'; who: string; obj: string; to: string }
  | { c: 'flag'; name: 'vehLeaves' | 'staysWithout' | 'noOtherPhotos' | 'neverOnCalendar' | 'absentNextMonth' }
  | { c: 'calendar'; month: 'this' | 'next'; pairs: [string, string][]; crossed: [string, string][] }
  | { c: 'photo'; a: string; b: string }
  | { c: 'inVehicle'; vehicle: string; obj: string };

// ---------------------------------------------------------------------------
// Soft readings. ms: moments that must be in scope ('cast' = always).
// needs: rules that must be on for the reading to apply.
// ---------------------------------------------------------------------------

export type Soft = { id: string; ms: string[]; soft: string; needs?: string[]; c: Con[] };
const NOT_LISTED = 'no listed inference says an act like this ends a relationship, or that the actor is the ender (only "Where the trickiness is" does)';

export const SOFT: Soft[] = [
  // ---- identity ----
  { id: '1.banner-lease', ms: ['1'], c: [{ c: 'same', a: 'nick:JULES', b: 'lease:J. Abernathy' }],
    soft: 'WELCOME JULES tied to J. Abernathy because chapter 1\'s checklist date is the last move-in date; no listed inference says the banner names the tenant moving in that day (and lease initials are "not the names people use")' },
  { id: '1.winged-badge', ms: ['1', 'G2'], c: [{ c: 'same', a: 'lease:J. Brandt', b: 'face:lowbun' }],
    soft: 'a winged badge on an envelope in the J. BRANDT pile read as the emblem on the low-bun figure\'s cap; no listed inference covers badges' },
  { id: '9.basement-post', ms: ['9'], c: [{ c: 'same', a: 'lease:I. Beltrán', b: 'face:lanky' }],
    soft: 'post inside the basement door read as the basement occupant\'s; "post at a door is for whoever lives behind it" is not listed' },
  { id: '14.deduction', ms: ['1', '14'], c: [{ c: 'same', a: 'lease:I. Beltrán', b: 'face:lanky' }],
    soft: 'LESS FRONT HALL GOUGE on BELTRÁN\'s envelope read as Beltrán having caused 1 (a deduction shows liability, not agency)' },
  { id: '11.truck', ms: ['11'], c: [{ c: 'same', a: 'lease:B. Lindqvist', b: 'face:widest' }],
    soft: 'LINDQVIST JOINERY on the truck read as the surname of the man holding the arch (the driver is someone else)' },
  { id: '8.zhao-post', ms: ['8'], c: [{ c: 'same', a: 'lease:M. Zhao', b: 'face:shortest' }],
    soft: 'M. ZHAO post at the shortest figure\'s feet read as hers (post-at-door, not listed)' },
  { id: 'cast.clay', ms: ['cast'], c: [{ c: 'activity', who: 'face:afro', activity: 'pottery' }],
    soft: '"clay to the elbows" is in the cast table and the identity table only; no moment\'s Facts says the afro-puff figure is a potter' },
  { id: '3.kiln', ms: ['3'], c: [{ c: 'activity', who: 'sticker:chilli', activity: 'pottery' }],
    soft: 'the chilli\'s Thursday entry KILN read as the chilli owner doing pottery' },

  // ---- households (belongings without a sticker) ----
  { id: '13.knitting-bag', ms: ['13'], c: [{ c: 'ownsByActivity', obj: 'knitting bag', activity: 'knitting' }],
    soft: 'a knitting bag with needles read as the knitter\'s; nothing marks it' },
  { id: '13.potters-wheel', ms: ['13'], c: [{ c: 'ownsByActivity', obj: "potter's wheel", activity: 'pottery' }],
    soft: 'a potter\'s wheel read as the potter\'s; nothing marks it' },
  { id: '13.game-screen', ms: ['G1', '13'], c: [{ c: 'owns', obj: 'game screen', who: 'face:longhair' }],
    soft: 'the game screen read as belonging to the figure who stood behind it in G1 (standing behind is not holding)' },
  { id: '13.bike-helmet', ms: ['13'], c: [{ c: 'owns', obj: 'bike helmet', who: 'face:curly' }],
    soft: 'the bike helmet read as the curly figure\'s; Facts give them only "helmet" (1, 11), and Saoirse also carries a helmet' },

  // ---- closing ----
  { id: '2.door-shut', ms: ['2'], c: [{ c: 'admitter', who: 'face:curly' }],
    soft: 'holding the wardrobe door shut over the hideout read as having let its occupant in' },

  // ---- Schedule C: existence ----
  { id: '6.plank', ms: ['6'], c: [{ c: 'noSuch' }],
    soft: 'plank, tape measure, sawdust (and 9\'s carving, 10\'s arch) read as woodwork, so the alleged relationship never existed; no visible fact shows a negative' },
  { id: '10.kiss', ms: ['10'], c: [{ c: 'rel', a: 'face:afro', b: 'face:longhair' }],
    soft: 'two figures kissing read as a relationship; no listed inference' },
  { id: 'G1.handprint', ms: ['G1'], c: [{ c: 'rel', a: 'face:afro', b: 'face:longhair' }],
    soft: 'vantage-only clay handprint on the long-haired figure\'s back read as the potter\'s and as intimacy' },
  { id: '10a.clothes', ms: ['10a'], c: [{ c: 'rel', a: 'face:afro', b: 'face:longhair' }],
    soft: 'wearing each other\'s clothes read as a relationship' },
  { id: '1.arm', ms: ['1'], c: [{ c: 'rel', a: 'face:topbun', b: 'face:curly' }],
    soft: 'an arm round someone read as a relationship' },
  { id: '10.hands', ms: ['10'], c: [{ c: 'rel', a: 'face:tallest', b: 'face:shortest' }],
    soft: 'holding hands read as a relationship' },

  // ---- Schedule C: closed-world readings of the listed rules ----
  { id: 'cw.no-other-photos', ms: ['1', '8'], c: [{ c: 'flag', name: 'noOtherPhotos' }],
    soft: 'a couple with no wedding photograph is not married ("kind from a photograph or its absence" is only in Where the trickiness is; the listed rule is one-way)' },
  { id: 'cw.never-on-calendar', ms: ['3', '12', '13'], c: [{ c: 'flag', name: 'neverOnCalendar' }],
    soft: 'a relationship never side by side on any calendar page is undeclared (the listed rule is one-way)' },
  { id: 'cw.absent-next-month', ms: ['13'], c: [{ c: 'flag', name: 'absentNextMonth' }],
    soft: 'a declared pair missing from next month\'s calendar (13, "Nothing else") has ended; not listed, and the listed rule only covers crossing-through' },
  { id: '13.camper', ms: ['13'], c: [{ c: 'continuing', a: 'face:afro', b: 'face:longhair' }],
    soft: 'potter\'s wheel and game screen in one camper read as the pair still together, though 13\'s own Trap says sharing a vehicle is not a relationship' },

  // ---- Schedule C: endings (ender and method) ----
  { id: '8.mattress', ms: ['8'], c: [{ c: 'ending', who: 'face:tallest', to: null, method: M.mattress }],
    soft: NOT_LISTED + '; the mattress names no partner (the solver resolves which of hers ended)' },
  { id: '8.shelf', ms: ['8'], c: [{ c: 'ending', who: 'face:shortest', to: 'face:widest', method: M.made }],
    soft: NOT_LISTED + '; also, nothing visible says the widest figure made the shelf' },
  { id: '8.box', ms: ['8'], needs: ['box-given'], c: [{ c: 'ending', who: 'face:topbun', to: 'face:curly', method: M.box }],
    soft: NOT_LISTED + ' (the box being given is listed; that it ends the relationship is not)' },
  { id: '9.bin-bag', ms: ['9'], c: [{ c: 'ending', who: 'face:buzzcut', to: 'face:lanky', method: M.binbag }],
    soft: NOT_LISTED + '; Facts never show the lanky figure in the denim vest that hangs out of the bag' },
  { id: '9.kick', ms: ['9'], c: [{ c: 'ending', who: 'face:braid', to: 'face:lanky', method: M.kick }],
    soft: NOT_LISTED + '; the door is the basement\'s, read as kicking in on its occupant' },
  { id: '12.ring', ms: ['12'], c: [{ c: 'ending', who: 'face:round', to: 'face:afro', method: M.ring }],
    soft: NOT_LISTED + '; a ring on the table and a bare left hand read as his ring, taken off' },
  { id: '12.necklace', ms: ['12'], c: [{ c: 'ending', who: 'face:lowbun', to: 'face:afro', method: M.made }],
    soft: NOT_LISTED + '; clay beads read as made by the afro figure (needs her to be the potter)' },
  { id: '12.scarf', ms: ['G2', '12'], c: [{ c: 'ending', who: 'face:round', to: 'face:longhair', method: M.gift }],
    soft: NOT_LISTED + '; the scarf read as meant for the long-haired figure because it was measured on him in G2' },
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
    '10': 'guest', '10a': 'R. Adeyemi', '11': 'J. Abernathy', '12': 'K. Adeyemi', '13': 'J. Abernathy',
    '14': 'I. Beltrán',
  } as Record<string, string>,
  rows: [
    { pair: ['M. Okafor', 'B. Lindqvist'], kind: 'married', outcome: 'ended', ender: 'M. Okafor', method: M.mattress },
    { pair: ['M. Okafor', 'D. Raghunathan'], kind: 'partners', outcome: 'continuing' },
    { pair: ['B. Lindqvist', 'M. Zhao'], kind: 'partners', outcome: 'ended', ender: 'M. Zhao', method: M.made },
    { pair: ['D. Raghunathan', 'T. Vale'], kind: 'partners', outcome: 'continuing' },
    { pair: ['D. Raghunathan', 'J. Abernathy'], kind: 'partners', outcome: 'ended', ender: 'D. Raghunathan', method: M.box },
    { pair: ['T. Vale', 'I. Beltrán'], kind: 'partners', outcome: 'ended', ender: 'T. Vale', method: M.binbag },
    { pair: ['I. Beltrán', 'S. Quinn'], kind: 'partners', outcome: 'ended', ender: 'S. Quinn', method: M.kick },
    { pair: ['S. Quinn', 'J. Brandt'], kind: 'partners', outcome: 'continuing' },
    { pair: ['J. Brandt', 'K. Adeyemi'], kind: 'partners', outcome: 'ended', ender: 'J. Brandt', method: M.made },
    { pair: ['K. Adeyemi', 'R. Adeyemi'], kind: 'married', outcome: 'ended', ender: 'R. Adeyemi', method: M.ring },
    { pair: ['R. Adeyemi', 'T. Marchetti'], kind: 'partners', outcome: 'ended', ender: 'R. Adeyemi', method: M.gift },
    { pair: ['K. Adeyemi', 'T. Marchetti'], kind: 'undeclared', outcome: 'continuing' },
    { pair: ['M. Okafor', 'M. Zhao'], kind: 'partners', outcome: 'continuing' },
  ] as Row[],
  prePair: ['B. Lindqvist', 'J. Abernathy'] as [string, string],
  pre: NO_SUCH,
  households: [
    ['M. Okafor', 'M. Zhao'], ['B. Lindqvist', 'J. Abernathy'], ['D. Raghunathan', 'T. Vale'],
    ['R. Adeyemi', 'S. Quinn', 'J. Brandt'], ['K. Adeyemi', 'T. Marchetti'], ['I. Beltrán'],
  ],
  closing: { lessor: 'I. Beltrán', admitter: 'J. Abernathy', breach: 'T. Vale + S. Quinn' } as Record<string, string>,
};

// Contradictions and gaps found in design.md while encoding. Printed by check.ts.
export const GAPS = [
  'Most identity routes rest on readings no "Intended inference" covers: the winged badge (J. Brandt), post at a door (I. Beltrán, M. Zhao), the banner-to-move-in-date link (J. Abernathy), and "clay to the elbows" (K. Adeyemi), which is in the cast table but under no moment\'s Facts.',
  'Ender and method in Schedule C rest on "the ending from one frozen act, and the ender from who is holding the object" ("Where the trickiness is"), which is not in "Intended inferences".',
  '"Kind from a photograph or its absence" and "existence from the calendar" are two-way in "Where the trickiness is" but one-way in "Intended inferences" ("A framed wedding photograph means married").',
  'Row 12 (Kemi, Fitz) "Continuing" cites 13, but 13\'s Trap says "sharing a vehicle is not a relationship, twice"; nothing else visible shows the pair still together at move-out.',
  'Rows 9-11 end in moment 12, where page 12 leaves them uncrossed; "ended" comes only from the frozen acts or from absence on page 13 (neither is a listed inference).',
  '"Belongings in a vehicle" needs owners for the knitting bag, potter\'s wheel, game screen and bike helmet; none is stickered, and the listed rule "A person with no belongings in any vehicle is not leaving" then actively keeps Remi, Kemi, Fitz and Jules at the house.',
  '8: "handed back something the other had made" needs the widest figure to have made the shelf; no Facts bullet says so.',
  '9: the bin bag holds "a denim vest", but no Facts bullet ever shows the lanky figure wearing one (cast table only).',
  'R_thirteen ("the one who hides in a wardrobe") reaches Pip only through the grey sock (1) and his grey socks (4); the grey hoodie (2) is never on Pip in any Facts bullet.',
  'Jules ("Slight, curly hair") and Pip ("skinny teenager with Jules\'s curls") differ in body only by age; Fitz is also "Slight".',
  'The arch rule says the maker "is one of its two initials", not which; it pins B. Lindqvist only together with gold star = M. Okafor (two Ms on the lease).',
  'Closing question 3 "(two)" is treated as a form constraint; the rule-7 poster says "dates", and the solver counts every Schedule C row with the lessor, ended or not.',
];
