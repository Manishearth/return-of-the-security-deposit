// Observable evidence from docs/design.md (draft 3), encoded as data for the solver.
//
// RULE: one fact per thing the moment's "Shows" bullet says is physically there.
// Never the "Gives", "Trap", "Also" or "Present" lines, the cast table, or the
// "Intended routes" table. A fact that is a reading of the text rather than
// something it states outright carries `soft: '<why>'`. If a route needs a
// visible fact the text does not give, it is NOT added here: see MISSING below.
//
// ---------------------------------------------------------------------------
// PEOPLE ("faces"). The player sees uncaptioned sketches and can tell them
// apart by hair and height, so each sketch is a token. Names in the design's
// Shows text ("Bart", "Kemi") are just the designer's shorthand for a sketch;
// the solver does NOT know which lease line any sketch is.
//   headwrap  tallest, headwrap, long cardigan          (design: Margo)
//   beard     widest, beard, overalls, pencil           (Bart)
//   topbun    top bun, round glasses, apron             (Dev)
//   afro      tall afro puff, smock, clay               (Kemi)
//   cap       round, cycling cap, knitting              (Remi)
//   buzzcut   buzzcut, tattoo sleeves                   (Tamsin)
//   lanky     lanky, denim vest, headphones             (Nacho)
//   longhair  long hair, dressing gown, dice bag        (Fitz)
//   braid     waist-length braid                        (Saoirse)
//   crew      airline uniform, roller bag               (Hanne)
//   bob       shortest, bob, huge jumper, plant         (Wen)
//   raincoat  raincoat, bike helmet, tote               (Jules)
//   hoodie    grey hoodie, grey socks                   (Pip)
// plus 'cat' (Veto), 'firefighter' and the pseudo-person 'wear' (fair wear and tear),
// which can only be damage causes.
//
// TOKEN SPACES. A reference is "space:token".
//   face:<sketch>        a sketch above (a constant)
//   lease:<line>         a line on the lease, e.g. lease:W. Zhao          (one person each)
//   nick:<NICKNAME>      a nickname as written on an object (food label style)
//   initial:<letter>     a lone initial (chore wheel style; also carvings)
//   sticker:<name>       a calendar / personal-item sticker
//   character:<name>     a game-night character name (none are given yet)
//   role:<name>          a description that picks out one person
//                        ("the woodworker", "whoever owns the wardrobe")
//   cause:<moment>       whoever caused that moment's damage (filled in by `cause` facts)
// lease/nick/initial/sticker/character are one-token-per-person (two different
// tokens of the same space are never the same person). Rooms are not people:
// they are attached with `room` facts.
//
// FACT KINDS
//   same      a and b are the same person (e.g. a name tag on a sketch)
//   cause     this moment's damage was caused by `who`
//   room      `who` lives in this room
//   roomOnly  nobody lives in this room except the listed people
//   notTenant `who` is not on the lease
//   vehicle   `who` leaves in this vehicle (13). Solver rule: same vehicle =
//             same household, different vehicles = different households;
//             people seen in no vehicle can belong to any household.
//
// Damage answers: a lease line, 'pet' (the cat), 'guest' (any person not on
// the lease) or 'wear'. Closing answers: a lease line.
// ---------------------------------------------------------------------------

export const LEASE = [
  'M. Okafor', 'B. Lindqvist', 'D. Raghunathan', 'K. Adeyemi', 'R. Adeyemi', 'T. Vale',
  'I. Beltrán', 'F. Marchetti', 'S. Quinn', 'H. Brandt', 'W. Zhao', 'J. Abernathy',
];

export const RESIDENTS = [
  'headwrap', 'beard', 'topbun', 'afro', 'cap', 'buzzcut', 'lanky',
  'longhair', 'braid', 'crew', 'bob', 'raincoat', 'hoodie',
];

// Designer-facing labels for output only. The solver never reads this.
export const FACE_LABEL: Record<string, string> = {
  headwrap: 'Margo', beard: 'Bart', topbun: 'Dev', afro: 'Kemi', cap: 'Remi', buzzcut: 'Tamsin',
  lanky: 'Nacho', longhair: 'Fitz', braid: 'Saoirse', crew: 'Hanne', bob: 'Wen', raincoat: 'Jules',
  hoodie: 'Pip', cat: 'Veto', firefighter: 'firefighter', wear: 'wear and tear',
};

export const MOMENTS = ['1', '2', 'G1', 'G2', '3', '4', '5', '6', '7', '8', '9', '10', '10a', '11', '12', '13', '14'];

export const DAMAGE: Record<string, string> = {
  '1': 'Gouge, front hall wall', '2': 'Door frame sawn, pantry room', 'G1': 'Ceiling light pulled down',
  'G2': 'Burn, dining table', '3': 'Scorched counter', '4': 'Cracked floor tile', '5': 'Flowerbed dug up',
  '6': 'Torn screen, back door', '7': 'Wine stain, living room carpet', '8': 'Drag marks, upstairs hall floor',
  '9': 'Basement door off its hinges', '10': 'Pergola burnt', '10a': 'Shed door off its hinges',
  '11': 'Side fence flattened', '12': 'Gouges, dining room parquet', '13': 'Wardrobe abandoned, front lawn',
  '14': 'Drill holes, basement wall',
};

export const CLOSING: Record<string, string> = {
  lessor: "Lessor or lessor's agent resident at the property",
  admitter: 'Unauthorised occupant admitted by',
};

type Base = { m: string; id: string; soft?: string };
export type Fact = Base & (
  | { kind: 'same'; a: string; b: string }
  | { kind: 'cause'; who: string }
  | { kind: 'room'; who: string; room: string }
  | { kind: 'roomOnly'; room: string; who: string[] }
  | { kind: 'notTenant'; who: string }
  | { kind: 'vehicle'; who: string; vehicle: string }
);

const VEH = 'sharing a vehicle read as one household, separate vehicles as separate households';

export const FACTS: Fact[] = [
  // ---- 1. Gouge, front hall wall ----
  { m: '1', id: 'corner', kind: 'cause', who: 'face:lanky' },
  { m: '1', id: 'banner-lease', kind: 'same', a: 'nick:JULES', b: 'lease:J. Abernathy', soft: 'WELCOME JULES read as the newest tenant = last lease line (and J matches)' },
  { m: '1', id: 'banner-face', kind: 'same', a: 'nick:JULES', b: 'face:raincoat', soft: 'banner points at nobody; read as the one directing their own wardrobe in' },
  { m: '1', id: 'directing', kind: 'same', a: 'role:wardrobeOwner', b: 'face:raincoat', soft: 'directing the carry read as owning the wardrobe' },
  { m: '1', id: 'sock', kind: 'same', a: 'role:wardrobeOccupant', b: 'face:hoodie', soft: 'grey sock in the wardrobe door read as the grey-socked figure inside' },
  // Not encoded: H. BRANDT post pile (at the stairs, not a door; no face), Margo holding the lease.

  // ---- 2. Door frame sawn, pantry room ----
  { m: '2', id: 'saw', kind: 'cause', who: 'face:beard' },
  { m: '2', id: 'saw-trade', kind: 'same', a: 'role:woodworker', b: 'face:beard', soft: 'sawing a door frame read as being the house woodworker' },
  { m: '2', id: 'hoodie', kind: 'same', a: 'role:wardrobeOccupant', b: 'face:hoodie', soft: 'grey hoodie with the sleeping bag read as the grey-hooded figure living there' },
  { m: '2', id: 'camping', kind: 'notTenant', who: 'role:wardrobeOccupant', soft: 'someone camping in a wardrobe read as not on the lease' },
  { m: '2', id: 'door-shut', kind: 'same', a: 'role:admitter', b: 'face:raincoat', soft: 'holding the door shut on the occupant read as having let him in (Bart is sawing for it too)' },

  // ---- G1. Ceiling light pulled down ----
  { m: 'G1', id: 'lamp', kind: 'cause', who: 'face:longhair' },
  { m: 'G1', id: 'screen', kind: 'same', a: 'role:DM', b: 'face:longhair', soft: 'the one behind the game screen read as the DM' },
  { m: 'G1', id: 'roster-sig', kind: 'same', a: 'role:DM', b: 'nick:FITZ' },
  { m: 'G1', id: 'fitz-initial', kind: 'same', a: 'nick:FITZ', b: 'lease:F. Marchetti', soft: 'FITZ matched to the only F on the lease' },
  // Character names at the seats and the roster's lines are not given: see MISSING.

  // ---- G2. Burn, dining table ----
  { m: 'G2', id: 'candle', kind: 'cause', who: 'face:cat' },
  { m: 'G2', id: 'crew-tag', kind: 'same', a: 'lease:H. Brandt', b: 'face:crew' },

  // ---- 3. Scorched counter ----
  { m: '3', id: 'griddle', kind: 'cause', who: 'face:hoodie', soft: 'the one at the griddle read as having set it on the counter' },
  { m: '3', id: 'jar-sticker', kind: 'same', a: 'sticker:mushroom', b: 'role:starterOwner', soft: 'sticker on a jar read as its owner\'s' },

  // ---- 4. Cracked floor tile ----
  { m: '4', id: 'jar', kind: 'cause', who: 'face:topbun', soft: 'jar in pieces at his feet read as him dropping it' },
  { m: '4', id: 'sack-label', kind: 'same', a: 'role:flourOwner', b: 'lease:D. Raghunathan' },
  { m: '4', id: 'sack-baker', kind: 'same', a: 'role:flourOwner', b: 'face:topbun', soft: 'sack is only "on the counter"; read as the aproned baker\'s' },

  // ---- 5. Flowerbed dug up ----
  { m: '5', id: 'spade', kind: 'cause', who: 'face:buzzcut', soft: 'holding a spade by a fresh hole read as having dug it' },
  { m: '5', id: 'window', kind: 'room', who: 'face:bob', room: 'sunroom', soft: 'at the sunroom window read as her room' },

  // ---- 6. Torn screen, back door ----
  { m: '6', id: 'leap', kind: 'cause', who: 'face:cat' },
  // Not encoded: two figures at a plank (does not single out one woodworker); the pencil
  // ticks are in the "Also" line, not "Shows".

  // ---- 7. Wine stain ----
  { m: '7', id: 'glass', kind: 'cause', who: 'face:bob' },
  { m: '7', id: 'offcut', kind: 'same', a: 'role:woodworker', b: 'face:beard', soft: 'carrying a timber offcut read as being the woodworker' },
  { m: '7', id: 'cal-acorn', kind: 'same', a: 'sticker:acorn', b: 'role:woodworker', soft: 'acorn marked TIMBER YARD read as the woodworker\'s sticker' },
  { m: '7', id: 'cal-die', kind: 'same', a: 'sticker:die', b: 'role:DM', soft: 'die marked GAME PREP read as the DM\'s sticker' },
  // Rainbow LIFE DRAWING and chilli KILN: nothing visible ties either to a person here.

  // ---- 8. Drag marks, upstairs hall ----
  { m: '8', id: 'mattress', kind: 'cause', who: 'face:headwrap' },
  { m: '8', id: 'big-bedroom', kind: 'room', who: 'face:headwrap', room: 'big bedroom', soft: 'dragging her mattress out of it read as her room' },
  { m: '8', id: 'shelf', kind: 'room', who: 'face:bob', room: 'sunroom', soft: 'at the sunroom door moving her shelf out read as her room' },
  { m: '8', id: 'dev-door', kind: 'room', who: 'face:topbun', room: "Dev's door", soft: '"at his door" read as his room' },
  { m: '8', id: 'rainbow-box', kind: 'same', a: 'sticker:rainbow', b: 'face:raincoat', soft: 'reaching for the rainbow-stickered box read as it being theirs' },
  { m: '8', id: 'stain', kind: 'same', a: 'role:woodworker', b: 'face:beard', soft: 'holding wood stain read as being the woodworker' },
  { m: '8', id: 'post-zhao', kind: 'room', who: 'lease:W. Zhao', room: 'sunroom' },
  { m: '8', id: 'post-zhao-only', kind: 'roomOnly', room: 'sunroom', who: ['lease:W. Zhao'], soft: 'a pile with one name read as the room having one occupant' },
  { m: '8', id: 'post-k', kind: 'room', who: 'lease:K. Adeyemi', room: 'Adeyemi door' },
  { m: '8', id: 'post-r', kind: 'room', who: 'lease:R. Adeyemi', room: 'Adeyemi door' },
  { m: '8', id: 'post-kr-only', kind: 'roomOnly', room: 'Adeyemi door', who: ['lease:K. Adeyemi', 'lease:R. Adeyemi'], soft: 'the pile read as listing everyone in that room' },
  // Nobody is shown at the Adeyemi door: see MISSING.

  // ---- 9. Basement door off its hinges ----
  { m: '9', id: 'boot', kind: 'cause', who: 'face:braid' },
  { m: '9', id: 'badge', kind: 'same', a: 'lease:S. Quinn', b: 'face:braid' },
  { m: '9', id: 'poster', kind: 'room', who: 'lease:I. Beltrán', room: 'basement', soft: 'IGNACIO BELTRÁN TRIO gig poster on the door read like post (names the occupant)' },
  { m: '9', id: 'poster-only', kind: 'roomOnly', room: 'basement', who: ['lease:I. Beltrán'], soft: 'one name on the door read as one occupant' },
  { m: '9', id: 'guarding', kind: 'room', who: 'face:lanky', room: 'basement', soft: 'guarding the basement, arms spread, read as his room' },

  // ---- 10. Pergola burnt ----
  { m: '10', id: 'firework', kind: 'cause', who: 'face:hoodie', soft: 'on the roof with a lighter at the smoke trail\'s end read as having lit it' },
  { m: '10', id: 'arch-B', kind: 'same', a: 'initial:B', b: 'face:beard', soft: 'kneeling with a ring before "M & B" read as being B' },
  { m: '10', id: 'arch-M', kind: 'same', a: 'initial:M', b: 'face:headwrap', soft: 'the one he kneels to read as M' },
  { m: '10', id: 'M-lease', kind: 'same', a: 'initial:M', b: 'lease:M. Okafor', soft: 'M matched to the only M on the lease' },
  { m: '10', id: 'B-lease', kind: 'same', a: 'initial:B', b: 'lease:B. Lindqvist', soft: 'B matched to the only B on the lease' },

  // ---- 10a. Shed door off its hinges ----
  { m: '10a', id: 'shed-door', kind: 'cause', who: 'face:cap' },

  // ---- 11. Side fence flattened ----
  { m: '11', id: 'wheel', kind: 'cause', who: 'face:raincoat' },
  { m: '11', id: 'joinery', kind: 'same', a: 'lease:B. Lindqvist', b: 'role:woodworker', soft: 'LINDQVIST JOINERY on the truck read as: the woodworker is the lease\'s Lindqvist' },

  // ---- 12. Gouges, dining room parquet ----
  { m: '12', id: 'arch', kind: 'cause', who: 'face:beard' },
  { m: '12', id: 'haul', kind: 'same', a: 'role:woodworker', b: 'face:beard', soft: 'hauling the arch read as being the one who built it' },
  { m: '12', id: 'lid', kind: 'same', a: 'role:starterOwner', b: 'face:topbun', soft: 'holding up the empty starter lid read as its owner' },

  // ---- 13. Wardrobe abandoned, front lawn ----
  { m: '13', id: 'lawn', kind: 'cause', who: 'role:wardrobeOwner', soft: 'nobody is shown leaving it; charged to its owner' },
  { m: '13', id: 'hatch-headwrap', kind: 'vehicle', who: 'face:headwrap', vehicle: 'hatchback', soft: VEH },
  { m: '13', id: 'hatch-bob', kind: 'vehicle', who: 'face:bob', vehicle: 'hatchback', soft: VEH },
  { m: '13', id: 'truck-beard', kind: 'vehicle', who: 'face:beard', vehicle: 'truck', soft: VEH },
  { m: '13', id: 'truck-raincoat', kind: 'vehicle', who: 'face:raincoat', vehicle: 'truck', soft: VEH },
  { m: '13', id: 'truck-hoodie', kind: 'vehicle', who: 'face:hoodie', vehicle: 'truck', soft: VEH },
  { m: '13', id: 'small-topbun', kind: 'vehicle', who: 'face:topbun', vehicle: 'small car', soft: VEH },
  { m: '13', id: 'small-buzzcut', kind: 'vehicle', who: 'face:buzzcut', vehicle: 'small car', soft: VEH },
  { m: '13', id: 'estate-crew', kind: 'vehicle', who: 'face:crew', vehicle: 'estate', soft: VEH },
  { m: '13', id: 'estate-cap', kind: 'vehicle', who: 'face:cap', vehicle: 'estate', soft: VEH },
  { m: '13', id: 'estate-flame', kind: 'vehicle', who: 'sticker:flame', vehicle: 'estate', soft: 'flame-stickered boxes in the boot read as their owner leaving in that car' },
  { m: '13', id: 'camper-longhair', kind: 'vehicle', who: 'face:longhair', vehicle: 'camper', soft: VEH },
  { m: '13', id: 'camper-afro', kind: 'vehicle', who: 'face:afro', vehicle: 'camper', soft: VEH },
  { m: '13', id: 'stays-lanky', kind: 'vehicle', who: 'face:lanky', vehicle: '(staying)', soft: 'in slippers, nothing packed, read as staying (a household of its own vehicle)' },

  // ---- 14. Drill holes, basement wall ----
  { m: '14', id: 'drill', kind: 'cause', who: 'face:lanky' },
  { m: '14', id: 'plate', kind: 'same', a: 'role:lessor', b: 'face:lanky', soft: 'fixing the landlord company\'s REGISTERED OFFICE plate read as the resident lessor' },
  { m: '14', id: 'kit', kind: 'room', who: 'face:lanky', room: 'basement', soft: 'drilling his wall with his kit set up read as his room' },
];

// Visible facts the intended routes need but the Shows text does not give.
// Listed for the designer; deliberately NOT encoded above.
export const MISSING = [
  'G1: which character name is on the sheet at each seat (needed for T. Vale, K./R. Adeyemi)',
  'G1: the roster\'s lines, character name -> nickname (only the "DM: FITZ" signature is given)',
  'Anywhere: a nickname -> lease link. Chore wheel and food labels appear in no Shows bullet',
  'Food labels (the alternative K./R. Adeyemi route): no label is shown on or near anyone',
  '8: who is at the door with the K./R. ADEYEMI pile (pile gives a room, no face)',
  '13: anything tying the flame sticker to Saoirse / S. Quinn (flame appears only on the boxes)',
  '7: anything tying the chilli (KILN) or rainbow (LIFE DRAWING) sticker to a person',
];

// The intended solution, from design.md.
export const INTENDED = {
  lease: {
    'M. Okafor': 'headwrap', 'B. Lindqvist': 'beard', 'D. Raghunathan': 'topbun', 'K. Adeyemi': 'afro',
    'R. Adeyemi': 'cap', 'T. Vale': 'buzzcut', 'I. Beltrán': 'lanky', 'F. Marchetti': 'longhair',
    'S. Quinn': 'braid', 'H. Brandt': 'crew', 'W. Zhao': 'bob', 'J. Abernathy': 'raincoat',
  } as Record<string, string>,
  cause: {
    '1': 'I. Beltrán', '2': 'B. Lindqvist', 'G1': 'F. Marchetti', 'G2': 'pet', '3': 'guest',
    '4': 'D. Raghunathan', '5': 'T. Vale', '6': 'pet', '7': 'W. Zhao', '8': 'M. Okafor', '9': 'S. Quinn',
    '10': 'guest', '10a': 'R. Adeyemi', '11': 'J. Abernathy', '12': 'B. Lindqvist', '13': 'J. Abernathy',
    '14': 'I. Beltrán',
  } as Record<string, string>,
  households: [
    ['M. Okafor', 'W. Zhao'], ['B. Lindqvist', 'J. Abernathy'], ['D. Raghunathan', 'T. Vale'],
    ['H. Brandt', 'R. Adeyemi', 'S. Quinn'], ['K. Adeyemi', 'F. Marchetti'], ['I. Beltrán'],
  ],
  closing: { lessor: 'I. Beltrán', admitter: 'J. Abernathy' } as Record<string, string>,
};
