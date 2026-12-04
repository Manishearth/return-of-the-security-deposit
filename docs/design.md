# Design: cast and puzzle (draft 1)

SPOILERS: this file is the full solution.

Status: first draft. Nothing here has been checked by a solver or playtested.

## Premise

You are the property manager's inspector doing the move-out walkthrough of
The Aviary, an eight-person group house that emptied out in one weekend. You
have two documents: the lease (eight names, move-in dates, signatures) and a
damage checklist. Touching a damage item shows the frozen moment it happened.

Your job is the paperwork for the security deposit:

1. Match each name on the lease to a person (8 answers).
2. Assign each damage item to whoever caused it (10 answers).
3. Group the tenants into forwarding households, i.e. who left with whom
   (8 answers).

Answers lock in three at a time. Nobody asks you to reconstruct the
relationships. You will have to anyway.

## What the game tells you

Almost nothing, on purpose.

- The lease: names, move-in order, signatures. No photos, no rooms.
- The checklist: terse landlord wording ("Dent, dining room, north wall").
- Faces, once seen, appear in the notebook as sketches with no caption.

There is no inspect text, no dialogue, no narration and no scene titles.
Anything written is written on an object in the room (a label, a parcel, a
calendar) and the player has to walk over and read it. This means the
prototype's description strip and scene heading have to go.

## The house system: birds

Rooms are named after birds and each resident uses their room's bird as a
mark: door plaque, mug, mail slot, towel hook, slippers, calendar stickers.
So there are three layers to connect, and no single object connects all three:

    name on the lease  <->  bird  <->  face

The kitchen wall calendar marks date nights with pairs of bird stickers. It
is visible in several scenes at different dates, so it is the relationship
graph over time, written in birds.

## Cast

| Name | Bird (room) | Moved in | Silhouette and signature colour | Habit you can see |
|---|---|---|---|---|
| Margo Okafor | Heron (big bedroom, shared) | 1st, same day as Bart | Tall, headwrap, long cardigan, glasses on a chain. Teal | Always holding the house binder or a marker |
| Bart Lindqvist | Heron (shared) | 1st | Broad, beard, overalls, pencil behind ear. Rust | Built half the furniture; runs a joinery truck |
| Dev Raghunathan | Magpie | 3rd | Bun, round glasses, floury apron. Mustard | Sourdough, jars of things fermenting |
| Tamsin Vale | Owl | 4th | Bleached buzzcut, tattoo sleeves, band tee. Violet | Owns Veto, the cat |
| Nacho Beltrán | Nightjar (basement) | 5th | Denim vest, headphones on neck, drumsticks in back pocket. Navy | Drums at all hours; basement is soundproofed |
| Saoirse Quinn | Kestrel | 6th | Long red braid, hospital scrubs or climbing gear. Red | Night-shift nurse; asleep at odd times |
| Wen Zhao | Wren (sunroom) | 7th | Small, bob, huge jumper, usually carrying a plant. Green | Plants in every common room |
| Jules Abernathy | Cuckoo (ex-pantry) | 8th | Yellow raincoat, bike helmet, tote bag. Yellow | Colour-codes everything; arrived with a wardrobe that does not fit |

Veto the cat can be named as the cause of a damage item.

## The truth

### Relationships

Before Jules, the polycule is a ring of seven:

    Margo - Bart - Wen - Saoirse - Nacho - Tamsin - Dev - Margo

Changes, in order:

| When | Change | Scene |
|---|---|---|
| Week 0 | Dev + Jules begins, openly (Dev brought Jules into the house) | 1 |
| Week 2 | Bart + Jules begins, in secret, in Nacho's soundproof basement. Nacho knows and covers | 3, 4 |
| Week 4 | Wen finds out | 4 |
| Week 5 | Saoirse and Nacho end (noise, and what she sees in the basement) | 5 |
| Week 5 | Wen and Bart end; Margo finds out | 6 |
| Week 6 | Margo and Bart end, at dinner, in front of everyone | 7 |
| Week 6 | Dev and Jules end | 7, 8 |
| Week 7 | Margo and Dev end (he vouched for Jules) | 8 |
| Week 7 | Tamsin and Nacho end (he covered for it) | 9 |
| Week 9 | Everyone moves out | 10 |

Surviving: Wen + Saoirse, Tamsin + Dev, Bart + Jules.

### Forwarding households

- Bart and Jules (Bart's truck)
- Margo, Wen and Saoirse (Margo's hatchback, full of plants)
- Dev, Tamsin and Veto (small car; the starter jar has its own seatbelt)
- Nacho (on the kerb with a drum kit, waiting for a lift)

## Scenes

Ten damage items. All are available from the start; order of play is up to
the player. "Shows" is what is physically there. "Gives" is what a careful
player can conclude.

### 1. Gouge, stairwell wall (week 0, front hall and stairs)

Present: everyone, and Veto.

- Shows: Bart and Nacho carrying a wardrobe upstairs; Nacho, lower down, has
  slipped and his corner is in the wall. Jules in helmet and raincoat
  directing. A hand-painted WELCOME JULES banner. Dev with an arm round
  Jules. Margo holding the binder open at a signature page. Wen fixing a
  new cuckoo plaque to the pantry door. Mail slots by the front door: eight
  bird stickers, post sticking out of some.
- Gives: Jules's face (banner, everyone's attention, last name on the lease).
  Jules = Cuckoo. Dev + Jules. Nacho caused the gouge. The wardrobe is Jules's.
  Post in the Heron slot is addressed to two different surnames.

### 2. Permanent marker, kitchen whiteboard and wall (week 1, kitchen)

Present: everyone.

- Shows: house meeting. Agenda on the whiteboard written in bird icons.
  Jules, holding a fistful of markers, has "improved" the calendar key and
  run off the board onto the wall; the pens in their hand say PERMANENT.
  Everyone has their own bird mug. Saoirse in scrubs, asleep standing up,
  hospital badge readable from close by. Margo chairing. Calendar: sticker
  pairs for the whole ring, plus Magpie + Cuckoo.
- Gives: bird for most faces (mugs). Saoirse's name (badge) and so
  Kestrel = Quinn. Jules caused the marker. The full starting graph, in birds.

### 3. Wine stain, living room carpet (week 2, living room)

Present: everyone except Saoirse. Veto on Tamsin.

- Shows: film night. From the front: Margo and Bart, Dev and Jules, Tamsin
  and Nacho, each pair under a blanket; Wen on the floor against Bart's
  knees. A glass is in mid-air off the sofa arm by Bart's elbow. From the
  vantage behind the sofa only: Bart and Jules holding hands behind Dev's
  back. Calendar through the doorway: Kestrel marked NIGHTS.
- Gives: the couples as faces, which ties to the calendar's birds. Bart
  caused the stain. First sign of Bart + Jules, for players who walk round.

### 4. Torn window screen, back door (week 4, patio)

Present: Wen, Nacho, Veto; Bart and Jules partly visible.

- Shows: Veto in mid-leap through the screen. Wen behind, mid-step, a pot
  slipping from her hands, looking down at the basement window well. Nacho
  on the patio steps with a guitar, half-risen, looking at Wen in alarm.
  Through the basement window, from one vantage: rust overalls and a yellow
  raincoat on a hook, two people close together.
- Gives: Veto caused the tear. Wen finds out. Nacho is the lookout, so he
  already knew.

### 5. Basement door off its hinges (week 5, basement, 7 a.m.)

Present: Saoirse, Nacho; Tamsin and Veto at the top of the stairs.

- Shows: Saoirse in scrubs, boot still raised, door hanging. Nacho at the
  kit with headphones on, sticks up, only now noticing. A wall clock.
  On the amp: a Heron mug and a Cuckoo mug. Tamsin in pyjamas above.
- Gives: Saoirse caused the door. Saoirse and Nacho are in trouble (the
  next calendar has their stickers peeled off). Nacho = Nightjar; a gig
  poster on the door gives his full name. The two mugs do not belong there.

### 6. Soil trodden into upstairs hall carpet (week 5, upstairs hall)

Present: Wen, Margo; Bart inside the Heron room; Dev at the Magpie door.

- Shows: Wen has carried every plant out of the common rooms and is setting
  a handmade shelf, emptied, against the Heron door. Margo has just opened
  the door. Wen is holding her phone up to Margo. Bart behind, on the bed,
  hasn't looked up. A thesis draft visible in the Wren room: "Zhao, W."
- Gives: Wen caused the soil. Wen = Wren = Zhao. Wen is handing back
  something Bart made. Margo is finding out now.

### 7. Dent, dining room north wall (week 6, dining room)

Present: everyone.

- Shows: a sourdough loaf in mid-air between Margo's hand and Bart's head,
  on course for the wall. Jules half out of the chair, facing the door. Dev
  standing, looking at Jules, not at Margo. Tamsin staring at Nacho; Nacho
  staring at his plate. Saoirse with an arm round Wen. Place settings with
  bird napkin rings, though two people are not in their own seats.
- Gives: Margo caused the dent. Everyone's alignment in one frame. Seats
  tie more faces to birds, with a trap.

### 8. Scorch mark, kitchen counter (week 7, kitchen, 3 a.m.)

Present: Dev, Margo, Tamsin, Veto.

- Shows: a smoking Dutch oven set straight on the counter. Dev, oven gloves
  on, turned away from it towards Margo, who is peeling Magpie stickers off
  the calendar. Tamsin between them with the cat. A flour parcel addressed
  to D. Raghunathan beside a jar with a magpie sticker. By the pantry door,
  a cardboard box marked with a cuckoo, toothbrush on top.
- Gives: Dev caused the scorch. Dev = Magpie = Raghunathan. Margo and Dev
  end. Dev and Jules have ended. Tamsin stays with Dev.

### 9. Dent, upstairs hall, shaped like a cymbal (week 7, upstairs hall)

Present: Tamsin, Nacho, Saoirse, Wen.

- Shows: Tamsin in the Owl doorway, arm following through; a cymbal in the
  wall; drumsticks and a denim vest on the floor. Nacho on the stairs,
  ducking. Saoirse in the Kestrel doorway eating cereal, enjoying it, Wen
  beside her. A vet reminder on the Owl door: "Veto, c/o T. Vale".
- Gives: Tamsin caused the dent. Tamsin = Owl = Vale. Tamsin and Nacho end.
  Saoirse and Wen are fine.

### 10. Wardrobe abandoned on front lawn (week 9, driveway)

Present: everyone, and Veto.

- Shows: three vehicles and a kerb, as listed under forwarding households.
  The truck door reads LINDQVIST JOINERY. Jules in the truck's passenger
  seat; the wardrobe on the lawn behind. Cat carrier on Tamsin's lap.
  Nacho alone with the drum kit, on his phone.
- Gives: all four households. Bart = Lindqvist, and so Margo = Okafor by
  elimination from the shared Heron post. Jules left the wardrobe.

## Answer key

Damage: 1 Nacho, 2 Jules, 3 Bart, 4 Veto, 5 Saoirse, 6 Wen, 7 Margo, 8 Dev,
9 Tamsin, 10 Jules.

## How each name is meant to be found

| Name | Route | Difficulty |
|---|---|---|
| Jules | Banner in 1 | Free |
| Saoirse | Hospital badge in 2 | Easy |
| Nacho | Gig poster on basement door in 5 | Easy |
| Wen | Thesis in 6 (the Wen/Wren pun is a hint, not proof) | Easy |
| Dev | Parcel and jar in 8 | Medium |
| Tamsin | Vet card in 9 | Medium |
| Bart | Truck door in 10, plus knowing whose truck it is | Medium |
| Margo | Elimination: the other Heron | Hard, by design |

The lease's move-in order is a cross-check: the two Herons share the
earliest date, Jules has the latest.

## Known weaknesses

- Unverified. A solver should confirm one solution and flag any answer that
  is forced by a single clue (too easy) or by none (impossible).
- Probably too easy on names: six of eight have a direct label. Options:
  remove two labels and make them elimination-only, or damage a label.
- Art cost. The ten scenes need about 58 posed figures plus the cat. A first
  playable slice of scenes 1, 3 and 7 needs 23.
- The affair is the only real secret. A second, smaller mystery (the cat's
  custody, the missing rent) would give the back half more to find.
- Nacho ends up the loser of every thread. Decide whether that is the joke
  or whether he needs one win.
