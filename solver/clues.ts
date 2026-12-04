// Observable evidence from docs/design.md (draft 4), encoded as data for the solver.
//
// RULE: encode only the "Facts" bullets of each moment. Never the Cause, Trap or
// Rule lines (except the 10a Rule, which is visible), the cast table, "How
// identity works", "The truth", "Closing questions" or "Answer key": those are
// the intended solution and are used only in INTENDED below.
// A fact that the Facts text does not state outright, and that had to be
// inferred, carries `soft: '<why>'`. A visible fact that would only repeat a
// hard route is not added as an extra soft fact.
//
// "Present:" lines are NOT encoded: they are written with the answer key's
// vocabulary ("all twelve tenants, Pip"), and who is on the lease is exactly
// what the player has to work out. The 10a Rule (swapped clothes in 11 and 12)
// needs no encoding: faces below are told apart by body, so a clothes swap does
// not change which token a figure is.
//
// ---------------------------------------------------------------------------
// FACES. The player sees uncaptioned sketches and tells them apart by body.
// Names in the Facts text ("Bart", "Kemi") are the designer's shorthand for a
// sketch; the solver does NOT know which lease line any sketch is.
//   tallest   tallest                       (design: Margo)
//   widest    widest, beard                 (Bart)
//   topbun    top bun                       (Dev)
//   afro      tall afro puff                (Kemi)
//   round     round build                   (Remi)
//   buzzcut   buzzcut, tattoo sleeves       (Tamsin)
//   lanky     lanky                         (Nacho)
//   longhair  long hair                     (Fitz)
//   braid     waist-length braid            (Saoirse)
//   uniform   airline uniform  [cast table gives no body feature]   (Hanne)
//   shortest  shortest, bob                 (Wen)
//   raincoat  raincoat, helmet [cast table gives no body feature]   (Jules)
//   hoodie    grey hoodie, grey socks [no body feature]             (Pip)
// plus 'cat' (Veto), 'firefighter' and the pseudo-person 'wear' (fair wear and
// tear), which can only be damage causes.
//
// TOKEN SPACES. A reference is "space:token".
//   face:<sketch>        a sketch above (a constant)
//   lease:<line>         a lease line                                  (one person each)
//   sticker:<name>       a personal sticker (gold star, acorn, ...)    (one person each)
//   character:<NAME>     a game-night character name, incl. "DM"       (one person each)
//   nick:<NAME>          a name written on an object (banner)          (one person each)
//   role:<name>          a description picking out one person (closing questions)
//   cause:<moment>       whoever caused that moment's damage
//
// FACT KINDS
//   same      a and b are the same person
//   cause     this moment's damage was caused by `who`
//   notTenant `who` is not on the lease
//   vehicle   boxes with sticker `who` are in this vehicle (13). Model rule:
//             a tenant whose sticker's boxes are in vehicle V leaves in V's
//             household; different vehicles are different households.
//   noBox     no box anywhere has sticker `who`: its owner leaves in no vehicle
//             (may share a household only with others who leave in none).
//             Tenants with no known sticker/vehicle can be in any household.
//   shed      `who` is inside the shed (closing question 4)
//   verdict   a visible basis for answering a yes/no closing question
//
// Model rules (not facts): stickers, characters, nicknames and lease lines are
// one person each; the lease is twelve different people; a sticker on an item a
// person holds, wears or plays is that person's (the draft 4 convention; it is
// broken once by 8, see GAPS).
// ---------------------------------------------------------------------------

export const LEASE = [
  'M. Okafor', 'B. Lindqvist', 'D. Raghunathan', 'K. Adeyemi', 'R. Adeyemi', 'T. Vale',
  'I. Beltrán', 'T. Marchetti', 'S. Quinn', 'J. Brandt', 'M. Zhao', 'J. Abernathy',
];

export const RESIDENTS = [
  'tallest', 'widest', 'topbun', 'afro', 'round', 'buzzcut', 'lanky',
  'longhair', 'braid', 'uniform', 'shortest', 'raincoat', 'hoodie',
];

// Designer-facing labels for output only. The solver never reads this.
export const FACE_LABEL: Record<string, string> = {
  tallest: 'Margo', widest: 'Bart', topbun: 'Dev', afro: 'Kemi', round: 'Remi', buzzcut: 'Tamsin',
  lanky: 'Nacho', longhair: 'Fitz', braid: 'Saoirse', uniform: 'Hanne', shortest: 'Wen', raincoat: 'Jules',
  hoodie: 'Pip', cat: 'Veto', firefighter: 'firefighter', wear: 'wear and tear',
};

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

export const CLOSING_KEYS = ['lessor', 'admitter', 'notice', 'shed'];
export const CLOSING: Record<string, string> = {
  lessor: "Lessor or lessor's agent resident at the property",
  admitter: 'Unauthorised occupant admitted by',
  notice: "Notice's misconduct claim (B. Lindqvist, J. Abernathy) substantiated?",
  shed: 'Undeclared use of outbuilding by (two tenants)',
};

type Base = { m: string; id: string; soft?: string };
export type Fact = Base & (
  | { kind: 'same'; a: string; b: string }
  | { kind: 'cause'; who: string }
  | { kind: 'notTenant'; who: string }
  | { kind: 'vehicle'; who: string; vehicle: string }
  | { kind: 'noBox'; who: string }
  | { kind: 'shed'; who: string }
  | { kind: 'verdict'; q: string; value: string }
);

const same = (m: string, id: string, a: string, b: string, soft?: string): Fact =>
  soft ? { m, id, kind: 'same', a, b, soft } : { m, id, kind: 'same', a, b };
const cause = (m: string, id: string, who: string): Fact => ({ m, id, kind: 'cause', who });
const veh = (sticker: string, vehicle: string): Fact => ({ m: '13', id: `${vehicle}-${sticker}`, kind: 'vehicle', who: 'sticker:' + sticker, vehicle });

export const FACTS: Fact[] = [
  // ---- 1. Gouge, front hall wall ----
  cause('1', 'corner', 'face:lanky'), // his foot caught, knee buckled, the corner he holds is in the plaster
  same('1', 'binder', 'sticker:gold star', 'face:tallest'), // holds the binder, gold star on its cover
  same('1', 'banner-face', 'nick:JULES', 'face:raincoat',
    'WELCOME JULES names nobody; read as the person everyone is turned towards'),
  same('1', 'banner-lease', 'nick:JULES', 'lease:J. Abernathy',
    'WELCOME read as "newest arrival" = latest move-in date (J. Abernathy, 12th); the J alone leaves two lines'),
  // Not encoded: grey sock in the wardrobe door (no face); J. BRANDT post pile (no face).

  // ---- 2. Door frame sawn, pantry room ----
  cause('2', 'saw', 'face:widest'),
  // Acorn on the toolbox he kneels at: not held/worn/played, and 8 gives acorn by holding, so not added.
  { m: '2', id: 'hideout', kind: 'notTenant', who: 'face:hoodie',
    soft: 'sleeping bag, torch, grey hoodie in the wardrobe read as the grey-hooded figure living there off the lease; nothing visible says who is on the lease' },
  same('2', 'door-shut', 'role:admitter', 'face:raincoat',
    'holding the wardrobe door shut over the hideout read as having let its occupant in'),

  // ---- G1. Ceiling light pulled down ----
  cause('G1', 'lamp', 'face:longhair'), // gown hem round the pendant lamp, which is leaving the ceiling
  same('G1', 'sheet-purl', 'character:SIR PURL', 'face:round'),
  same('G1', 'sheet-brick', 'character:BRICK', 'face:afro'),
  same('G1', 'sheet-nan', 'character:GRAVEDIGGER NAN', 'face:buzzcut'),
  same('G1', 'sheet-crumb', 'character:BROTHER CRUMB', 'face:topbun'),
  same('G1', 'sheet-pocket', 'character:POCKET', 'face:raincoat'),
  same('G1', 'sheet-moss', 'character:MOSS', 'face:shortest'),
  same('G1', 'roster-purl', 'character:SIR PURL', 'sticker:yarn'),
  same('G1', 'roster-brick', 'character:BRICK', 'sticker:chilli'),
  same('G1', 'roster-nan', 'character:GRAVEDIGGER NAN', 'sticker:skull'),
  same('G1', 'roster-crumb', 'character:BROTHER CRUMB', 'sticker:mushroom'),
  same('G1', 'roster-pocket', 'character:POCKET', 'sticker:rainbow'),
  same('G1', 'roster-moss', 'character:MOSS', 'sticker:leaf'),
  same('G1', 'roster-dm', 'character:DM', 'sticker:die'),
  same('G1', 'screen', 'character:DM', 'face:longhair',
    'standing behind the game screen read as being the roster\'s "DM"; no sheet or label says so'),
  // Not encoded: clay handprint on the gown (vantage); points at the shed, used by no answer directly.

  // ---- G2. Burn, dining table ----
  cause('G2', 'candle', 'face:cat'),
  same('G2', 'bag-sticker', 'sticker:aeroplane', 'face:uniform'), // the roller bag she is pulling
  same('G2', 'bag-tag', 'lease:J. Brandt', 'face:uniform'), // JOHANNE BRANDT tag on the bag she is pulling

  // ---- 3. Cracked floor tile ----
  cause('3', 'jar', 'face:topbun'), // jar in mid-air below his open hands
  // Mushroom on that jar's lid: the jar is no longer held; 12 gives mushroom by holding, so not added.
  same('3', 'rota-okafor', 'sticker:gold star', 'lease:M. Okafor'),
  same('3', 'rota-raghunathan', 'sticker:mushroom', 'lease:D. Raghunathan'),
  same('3', 'rota-vale', 'sticker:skull', 'lease:T. Vale'),
  same('3', 'rota-zhao', 'sticker:leaf', 'lease:M. Zhao'),
  same('3', 'wheel-K', 'sticker:chilli', 'lease:K. Adeyemi',
    'chore-wheel "K" read as the lease initial, though N and F on the same wheel are not lease initials'),
  same('3', 'wheel-R', 'sticker:yarn', 'lease:R. Adeyemi',
    'chore-wheel "R" read as the lease initial (same objection as K)'),
  // Not encoded: wheel N/lightning and F/die (no lease line, no face); flour sack D. RAGHUNATHAN (no face holds it).

  // ---- 4. Scorched counter ----
  cause('4', 'griddle', 'face:hoodie'), // at a griddle set straight on the counter

  // ---- 5. Flowerbed dug up ----
  cause('5', 'spade', 'face:buzzcut'), // in the flowerbed with a spade beside the hole
  // Not encoded: shed kiln, die on sill, clay handprints (no face).

  // ---- 6. Torn screen, back door ----
  cause('6', 'leap', 'face:cat'),
  { m: '6', id: 'plank', kind: 'verdict', q: 'notice', value: 'No',
    soft: 'plank, tape measure, sawdust (with 9\'s carving and 10\'s arch) read as woodwork, not an affair: no visible fact can show a negative' },
  // Not encoded: rent ledger (surnames, no faces); colours on the hook.

  // ---- 7. Wine stain, living room carpet ----
  cause('7', 'glass', 'face:shortest'), // glass in her own right hand is tipping
  // Not encoded: calendar (stickers with activities, no faces).

  // ---- 8. Drag marks, upstairs hall floor ----
  cause('8', 'mattress', 'face:tallest'),
  same('8', 'stain-tin', 'sticker:acorn', 'face:widest'), // open tin with acorn, held
  // Not encoded: M. ZHAO post at Wen's feet (would repeat the hard rota+G1 route);
  // rainbow box held by Dev (breaks the holding convention, see GAPS); Adeyemi post (no face).

  // ---- 9. Basement door off its hinges ----
  cause('9', 'boot', 'face:braid'),
  same('9', 'badge', 'lease:S. Quinn', 'face:braid'), // S. QUINN RN on her lanyard
  same('9', 'lanyard', 'sticker:flame', 'face:braid'),
  same('9', 'kick-sticker', 'sticker:lightning', 'face:lanky'), // the drum he is playing
  same('9', 'kick-name', 'lease:I. Beltrán', 'face:lanky',
    'band name IGNACIO BELTRÁN TRIO on the kick drum read as the drummer\'s own name (it is a trio)'),

  // ---- 10. Pergola burnt ----
  cause('10', 'roof', 'face:hoodie'), // on the roof with a lighter where the smoke trail starts
  same('10', 'arch-B', 'lease:B. Lindqvist', 'face:widest',
    'kneeling with a ring before "M & B" read as being B, and that carved B as the lease\'s only B'),
  { m: '10', id: 'window-afro', kind: 'shed', who: 'face:afro' },
  { m: '10', id: 'window-longhair', kind: 'shed', who: 'face:longhair' },

  // ---- 10a. Shed door off its hinges ----
  cause('10a', 'door', 'face:round'),
  { m: '10a', id: 'inside-afro', kind: 'shed', who: 'face:afro' },
  { m: '10a', id: 'inside-longhair', kind: 'shed', who: 'face:longhair' },

  // ---- 11. Side fence flattened ----
  cause('11', 'wheel', 'face:raincoat'),
  same('11', 'truck', 'lease:B. Lindqvist', 'face:widest',
    'running after the LINDQVIST JOINERY truck read as owning it, and the name on it as his lease surname'),
  same('11', 'card', 'role:lessor', 'face:lanky',
    'handing out a PARADIDDLE PROPERTIES LTD card read as being the lessor or its agent'),

  // ---- 12. Cracked pane, dining room door ----
  cause('12', 'pane', 'face:afro'), // afro-puff figure in the olive gown, elbow through the pane
  same('12', 'lid', 'sticker:mushroom', 'face:topbun'), // holds up the mushroom jar lid

  // ---- 13. Wardrobe abandoned, front lawn ----
  cause('13', 'tailgate', 'face:raincoat'),
  veh('gold star', 'hatchback'), veh('leaf', 'hatchback'),
  veh('acorn', 'truck'), veh('rainbow', 'truck'),
  veh('mushroom', 'small car'), veh('skull', 'small car'),
  veh('aeroplane', 'estate'), veh('yarn', 'estate'), veh('flame', 'estate'),
  veh('die', 'camper'), veh('chilli', 'camper'),
  { m: '13', id: 'no-lightning', kind: 'noBox', who: 'sticker:lightning' },

  // ---- 14. Drill holes, basement wall ----
  cause('14', 'drill', 'face:lanky'),
  same('14', 'plate', 'role:lessor', 'face:lanky',
    'drilling the REGISTERED OFFICE plate into the basement read as being the resident lessor'),
  same('14', 'envelope', 'lease:I. Beltrán', 'cause:1',
    'deduction LESS FRONT HALL GOUGE on BELTRÁN\'s envelope read as Beltrán having caused it (a deduction shows liability, not agency)'),
];

// Contradictions and gaps found in design.md while encoding. Printed by check.ts.
export const GAPS = [
  'Cast table gives no body feature for Hanne, Jules or Pip (only clothes); harmless today because neither is in the 10a swap.',
  'T. Marchetti "by elimination" needs Pip off the lease; no Facts bullet shows that (only the Present lines, which use answer-key words).',
  'Fitz = DM rests on "behind the game screen"; nothing labels him. Without it the die (and Fitz\'s household) can go to Pip.',
  'Chore wheel K/R are the only things that tell K. Adeyemi from R. Adeyemi, and the same wheel shows N and F, which are not lease initials.',
  'Holding convention broken in 8: Dev holds out a rainbow-sticker box (Jules\'s). Encoded literally, it makes rainbow Dev\'s and contradicts G1+12.',
  'Hub table cites the toolbox Bart kneels at (2) and the jar that has left Dev\'s hands (3); neither is held. Hard routes come from 8 (stain tin) and 12 (lid).',
  'I. Beltrán is tied only by a band name on a drum (9) or a deposit deduction (14, epilogue); both are readings.',
  '14: "twelve deposit envelopes, one per surname", but the lease has eleven surnames (two ADEYEMI).',
  '1: Present line omits Pip, whose sock is caught in the wardrobe door.',
  'Closing question 3 can only be a judgement: nothing visible can prove the affair did not happen.',
];

// The intended solution, from design.md (cast table, answer key, closing questions).
export const INTENDED = {
  lease: {
    'M. Okafor': 'tallest', 'B. Lindqvist': 'widest', 'D. Raghunathan': 'topbun', 'K. Adeyemi': 'afro',
    'R. Adeyemi': 'round', 'T. Vale': 'buzzcut', 'I. Beltrán': 'lanky', 'T. Marchetti': 'longhair',
    'S. Quinn': 'braid', 'J. Brandt': 'uniform', 'M. Zhao': 'shortest', 'J. Abernathy': 'raincoat',
  } as Record<string, string>,
  cause: {
    '1': 'I. Beltrán', '2': 'B. Lindqvist', 'G1': 'T. Marchetti', 'G2': 'pet', '3': 'D. Raghunathan',
    '4': 'guest', '5': 'T. Vale', '6': 'pet', '7': 'M. Zhao', '8': 'M. Okafor', '9': 'S. Quinn',
    '10': 'guest', '10a': 'R. Adeyemi', '11': 'J. Abernathy', '12': 'K. Adeyemi', '13': 'J. Abernathy',
    '14': 'I. Beltrán',
  } as Record<string, string>,
  households: [
    ['M. Okafor', 'M. Zhao'], ['B. Lindqvist', 'J. Abernathy'], ['D. Raghunathan', 'T. Vale'],
    ['R. Adeyemi', 'S. Quinn', 'J. Brandt'], ['K. Adeyemi', 'T. Marchetti'], ['I. Beltrán'],
  ],
  closing: {
    lessor: 'I. Beltrán', admitter: 'J. Abernathy', notice: 'No', shed: 'K. Adeyemi + T. Marchetti',
  } as Record<string, string>,
};
