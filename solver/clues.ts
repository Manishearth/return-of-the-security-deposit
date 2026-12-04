// Observable evidence from docs/design.md, encoded as data for the solver.
//
// Rule of thumb: one entry per thing a player can SEE (the scene's "Shows"
// bullet), never the "Gives" conclusion. Entries with `soft` are a reading of
// a vague bullet; the text says what was assumed.
//
// Faces are identified by signature colour, which is how the player tells the
// unnamed sketches apart:
//   teal    tall, headwrap, long cardigan, glasses on a chain
//   rust    broad, beard, overalls, pencil behind ear
//   mustard bun, round glasses, floury apron
//   violet  bleached buzzcut, tattoo sleeves, band tee
//   navy    denim vest, headphones on neck, drumsticks
//   red     long red braid, scrubs or climbing gear
//   green   small, bob, huge jumper, carrying a plant
//   yellow  yellow raincoat, bike helmet, tote bag
//
// Fact kinds (what the solver does with each):
//   faceBird      the face uses an object that is theirs and bears this bird
//   nameBird      a written name sits on/with something bearing this bird
//   nameFace      a written name is tied directly to this face
//   sameBird      two lease names share a bird (room)
//   calendar      a snapshot of the date-night calendar: pairs of birds
//   couple        two faces are shown as a couple; their birds must be a pair
//                 on the referenced calendar (inert if that calendar is removed)
//   caused        the face (or the cat) is visibly doing the damaging act
//   owns          an object visibly belongs to a face
//   causedByOwner the damage was caused by whoever owns the object
//                 (inert if no `owns` fact for that object is active)
//   household     these faces leave together, and nobody else is with them

export const FACES = ['teal', 'rust', 'mustard', 'violet', 'navy', 'red', 'green', 'yellow'];
export const CAT = 'Veto (cat)';
export const NAMES = [
  'Margo Okafor', 'Bart Lindqvist', 'Dev Raghunathan', 'Tamsin Vale',
  'Nacho Beltrán', 'Saoirse Quinn', 'Wen Zhao', 'Jules Abernathy',
];
// How many people carry each bird. Exactly one bird is shared.
export const BIRD_COUNT: Record<string, number> = {
  Heron: 2, Magpie: 1, Owl: 1, Nightjar: 1, Kestrel: 1, Wren: 1, Cuckoo: 1,
};
export const DAMAGE: Record<string, string> = {
  gouge: '1 Gouge, stairwell wall',
  marker: '2 Permanent marker, kitchen whiteboard and wall',
  wine: '3 Wine stain, living room carpet',
  screen: '4 Torn window screen, back door',
  door: '5 Basement door off its hinges',
  soil: '6 Soil trodden into upstairs hall carpet',
  dentDining: '7 Dent, dining room north wall',
  scorch: '8 Scorch mark, kitchen counter',
  dentCymbal: '9 Dent, upstairs hall (cymbal)',
  wardrobe: '10 Wardrobe abandoned on front lawn',
};

export type Clue = { id: string; scene: number; soft?: string } & (
  | { kind: 'faceBird'; face: string; bird: string }
  | { kind: 'nameBird'; name: string; bird: string }
  | { kind: 'nameFace'; name: string; face: string }
  | { kind: 'sameBird'; names: [string, string] }
  | { kind: 'calendar'; pairs: [string, string][] }
  | { kind: 'couple'; faces: [string, string]; calendar: string }
  | { kind: 'caused'; item: string; by: string }
  | { kind: 'owns'; object: string; face: string }
  | { kind: 'causedByOwner'; item: string; object: string }
  | { kind: 'household'; faces: string[] }
);

// scene 0 = the lease itself
export const CLUES: Clue[] = [
  // Lease
  { id: 'lease.sameday', scene: 0, kind: 'sameBird', names: ['Margo Okafor', 'Bart Lindqvist'],
    soft: 'two names with the same move-in date are read as sharing a room' },
  { id: 'lease.last', scene: 0, kind: 'nameFace', name: 'Jules Abernathy', face: 'yellow',
    soft: 'latest move-in date + yellow is the one arriving in scene 1 (helmet, wardrobe, attention)' },

  // 1. Gouge, stairwell wall (week 0)
  { id: 's1.gouge', scene: 1, kind: 'caused', item: 'gouge', by: 'navy' },
  { id: 's1.banner', scene: 1, kind: 'nameFace', name: 'Jules Abernathy', face: 'yellow',
    soft: 'WELCOME JULES banner is read as naming the face being welcomed' },
  { id: 's1.wardrobe', scene: 1, kind: 'owns', object: 'wardrobe', face: 'yellow',
    soft: 'yellow directing the carry is read as owning the wardrobe' },
  { id: 's1.arm', scene: 1, kind: 'couple', faces: ['mustard', 'yellow'], calendar: 's2.calendar',
    soft: 'arm round = couple; checked against the week-1 calendar' },
  { id: 's1.plaque', scene: 1, kind: 'faceBird', face: 'yellow', bird: 'Cuckoo',
    soft: 'new plaque fixed on move-in day belongs to the newcomer (green is only fixing it)' },
  { id: 's1.post.okafor', scene: 1, kind: 'nameBird', name: 'Margo Okafor', bird: 'Heron',
    soft: 'surnames on the Heron-slot post appear only in "Gives", not "Shows"' },
  { id: 's1.post.lindqvist', scene: 1, kind: 'nameBird', name: 'Bart Lindqvist', bird: 'Heron',
    soft: 'as above' },

  // 2. Permanent marker (week 1)
  { id: 's2.marker', scene: 2, kind: 'caused', item: 'marker', by: 'yellow' },
  { id: 's2.mug.teal', scene: 2, kind: 'faceBird', face: 'teal', bird: 'Heron',
    soft: '"Everyone has their own bird mug" read literally (Gives says only "most faces")' },
  { id: 's2.mug.rust', scene: 2, kind: 'faceBird', face: 'rust', bird: 'Heron', soft: 'as above' },
  { id: 's2.mug.mustard', scene: 2, kind: 'faceBird', face: 'mustard', bird: 'Magpie', soft: 'as above' },
  { id: 's2.mug.violet', scene: 2, kind: 'faceBird', face: 'violet', bird: 'Owl', soft: 'as above' },
  { id: 's2.mug.navy', scene: 2, kind: 'faceBird', face: 'navy', bird: 'Nightjar', soft: 'as above' },
  { id: 's2.mug.red', scene: 2, kind: 'faceBird', face: 'red', bird: 'Kestrel', soft: 'as above' },
  { id: 's2.mug.green', scene: 2, kind: 'faceBird', face: 'green', bird: 'Wren', soft: 'as above' },
  { id: 's2.mug.yellow', scene: 2, kind: 'faceBird', face: 'yellow', bird: 'Cuckoo', soft: 'as above' },
  { id: 's2.badge', scene: 2, kind: 'nameFace', name: 'Saoirse Quinn', face: 'red' },
  { id: 's2.calendar', scene: 2, kind: 'calendar', pairs: [
    ['Heron', 'Heron'], ['Heron', 'Wren'], ['Wren', 'Kestrel'], ['Kestrel', 'Nightjar'],
    ['Nightjar', 'Owl'], ['Owl', 'Magpie'], ['Magpie', 'Heron'], ['Magpie', 'Cuckoo'],
  ] },

  // 3. Wine stain (week 2)
  { id: 's3.glass', scene: 3, kind: 'caused', item: 'wine', by: 'rust',
    soft: 'glass mid-air "by Bart\'s elbow" read as Bart knocking it' },
  { id: 's3.blanket.1', scene: 3, kind: 'couple', faces: ['teal', 'rust'], calendar: 's2.calendar' },
  { id: 's3.blanket.2', scene: 3, kind: 'couple', faces: ['mustard', 'yellow'], calendar: 's2.calendar' },
  { id: 's3.blanket.3', scene: 3, kind: 'couple', faces: ['violet', 'navy'], calendar: 's2.calendar' },
  { id: 's3.knees', scene: 3, kind: 'couple', faces: ['green', 'rust'], calendar: 's2.calendar',
    soft: 'against his knees = couple' },
  // Bart and Jules holding hands is the secret, deliberately NOT on the calendar: not encoded.
  { id: 's3.nights', scene: 3, kind: 'faceBird', face: 'red', bird: 'Kestrel',
    soft: 'Kestrel marked NIGHTS + red is the only one absent (and wears scrubs elsewhere)' },

  // 4. Torn window screen (week 4)
  { id: 's4.leap', scene: 4, kind: 'caused', item: 'screen', by: CAT },

  // 5. Basement door (week 5)
  { id: 's5.boot', scene: 5, kind: 'caused', item: 'door', by: 'red' },
  { id: 's5.poster', scene: 5, kind: 'nameFace', name: 'Nacho Beltrán', face: 'navy',
    soft: 'gig poster (from "Gives") names the drummer; navy is the one at the kit' },
  // Heron and Cuckoo mugs on the amp: no owner shown, not encoded.

  // 6. Soil in upstairs hall (week 5)
  { id: 's6.plants', scene: 6, kind: 'caused', item: 'soil', by: 'green',
    soft: 'green carrying every plant out is read as treading the soil' },
  { id: 's6.thesis', scene: 6, kind: 'nameBird', name: 'Wen Zhao', bird: 'Wren' },
  { id: 's6.bed', scene: 6, kind: 'faceBird', face: 'rust', bird: 'Heron',
    soft: 'on the bed in the Heron room = his room' },
  { id: 's6.opens', scene: 6, kind: 'faceBird', face: 'teal', bird: 'Heron',
    soft: 'opening the Heron door = her room' },
  { id: 's6.magpieDoor', scene: 6, kind: 'faceBird', face: 'mustard', bird: 'Magpie',
    soft: 'standing at the Magpie door = his room' },

  // 7. Dent, dining room (week 6)
  { id: 's7.loaf', scene: 7, kind: 'caused', item: 'dentDining', by: 'teal' },
  // Napkin rings: "two people are not in their own seats" but nobody/which ring is specified.

  // 8. Scorch (week 7)
  { id: 's8.pot', scene: 8, kind: 'caused', item: 'scorch', by: 'mustard',
    soft: 'oven gloves on, pot just set down' },
  { id: 's8.parcel', scene: 8, kind: 'nameBird', name: 'Dev Raghunathan', bird: 'Magpie',
    soft: 'parcel and magpie jar side by side are read as belonging to one person' },

  // 9. Cymbal dent (week 7)
  { id: 's9.throw', scene: 9, kind: 'caused', item: 'dentCymbal', by: 'violet' },
  { id: 's9.owlDoor', scene: 9, kind: 'faceBird', face: 'violet', bird: 'Owl',
    soft: 'throwing from the Owl doorway = her room' },
  { id: 's9.kestrelDoor', scene: 9, kind: 'faceBird', face: 'red', bird: 'Kestrel',
    soft: 'eating cereal in the Kestrel doorway = her room (green beside her is not)' },
  { id: 's9.vet', scene: 9, kind: 'nameBird', name: 'Tamsin Vale', bird: 'Owl' },

  // 10. Driveway (week 9)
  { id: 's10.truck', scene: 10, kind: 'household', faces: ['rust', 'yellow'] },
  { id: 's10.hatchback', scene: 10, kind: 'household', faces: ['teal', 'green', 'red'] },
  { id: 's10.smallCar', scene: 10, kind: 'household', faces: ['mustard', 'violet'] },
  { id: 's10.kerb', scene: 10, kind: 'household', faces: ['navy'] },
  { id: 's10.truckDoor', scene: 10, kind: 'nameFace', name: 'Bart Lindqvist', face: 'rust',
    soft: 'LINDQVIST JOINERY + rust in the truck (driver not stated; Jules is passenger)' },
  { id: 's10.lawn', scene: 10, kind: 'causedByOwner', item: 'wardrobe', object: 'wardrobe' },
];

// The intended solution, from design.md.
export const INTENDED = {
  nameFace: {
    'Margo Okafor': 'teal', 'Bart Lindqvist': 'rust', 'Dev Raghunathan': 'mustard',
    'Tamsin Vale': 'violet', 'Nacho Beltrán': 'navy', 'Saoirse Quinn': 'red',
    'Wen Zhao': 'green', 'Jules Abernathy': 'yellow',
  } as Record<string, string>,
  faceBird: {
    teal: 'Heron', rust: 'Heron', mustard: 'Magpie', violet: 'Owl',
    navy: 'Nightjar', red: 'Kestrel', green: 'Wren', yellow: 'Cuckoo',
  } as Record<string, string>,
  damage: {
    gouge: 'navy', marker: 'yellow', wine: 'rust', screen: CAT, door: 'red',
    soil: 'green', dentDining: 'teal', scorch: 'mustard', dentCymbal: 'violet', wardrobe: 'yellow',
  } as Record<string, string>,
  households: [['rust', 'yellow'], ['teal', 'green', 'red'], ['mustard', 'violet'], ['navy']],
};
