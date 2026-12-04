# Return of the Security Deposit: design (draft 4)

SPOILERS: this file is the full solution.

Status: fourth draft. Draft 3 failed both checks: the solver found 42
consistent solutions, and a cold read found one object that solved most of
the lease. Draft 4 rebuilds the identity clues around one key (the calendar
stickers), states every visible fact explicitly, and puts both secrets on
the form. Not yet re-checked.

Convention: in each moment, "Facts" are things physically visible, written
so they can be encoded without interpretation. If it is not under Facts, the
player cannot see it.

## Premise

You are a property inspector sent by Paradiddle Properties Ltd to do the
move-out walkthrough of a shared house that emptied in one weekend. You have
the lease and a damage checklist. Touching a damage item shows the frozen
moment it happened. Damage items come in chapters: one incident, several
moments.

The form (45 answers):

1. Lease: match each of the twelve tenants to a face. (12)
2. Damage: for each item, who caused it. Options: any tenant, "pet",
   "guest or unauthorised occupant", "fair wear and tear". (17)
3. Forwarding: group the tenants into the households they left as. (12)
4. Four closing questions. (4)

Answers lock in three at a time; the final batch may be smaller.

Order: chapters 1 to 4 are open from the start. Chapter 5 opens when every
moment in 1 to 4 has been viewed, chapter 6 after 5. Inside a chapter,
moments open in checklist order. The closing questions and the epilogue open
when everything in sections 1 to 3 is confirmed.

## What the game tells you

- The lease: twelve lines, each an initial, a surname and a move-in date,
  with the lessor's countersignature at the foot.
- The checklist: terse wording, grouped by chapter.
- Faces you have looked at, as uncaptioned sketches.

Nothing else. No inspect text, dialogue, narration or scene titles. Words
exist only on objects, and have to be walked up to and read.

## The plot in one paragraph

Everyone, including the player, comes to believe that Bart and Jules are
having an affair in the basement on Tuesdays. They are not. Bart is building
an arch to surprise Margo for their twentieth anniversary, Jules is helping
with the design, and Nacho, whose basement it is, is sworn to secrecy.
Margo sees enough through a window to assume the worst, tells the people it
hurts, and the house breaks up over something that never happened. By the
night Bart unveils the arch, Margo is holding someone else's hand and has
already given notice. While the whole house watches the basement, an actual
undisclosed affair is going on in the garden shed on Thursdays. There is
also a thirteenth person in the house who is not on the lease, a dead
sourdough starter, and a landlord nobody has met.

## Cast

In lease order. The lease shows legal initials, which are not always the
name people use.

| Lease line | Moved in | Known as | Pronoun | Colour | Silhouette | Sticker |
|---|---|---|---|---|---|---|
| M. Okafor | 1st (same day as next) | Margo | she | Teal | Tallest; headwrap, knee-length cardigan, glasses on a chain | Gold star |
| B. Lindqvist | 1st | Bart | he | Rust | Widest; beard, bib overalls, pencil behind ear | Acorn |
| D. Raghunathan | 3rd | Dev | he | Mustard | Top bun, round glasses, apron | Mushroom |
| K. Adeyemi | 4th (same day as next) | Kemi | she | Black-and-cream stripes | Tall afro puff, striped smock, clay to the elbows | Chilli |
| R. Adeyemi | 4th | Remi | he | Pink | Round; cycling cap, cardigan, always knitting one scarf | Ball of yarn |
| T. Vale | 6th | Tamsin | she | Violet | Buzzcut, tattoo sleeves, band tee | Skull |
| I. Beltrán | 7th | Nacho (Ignacio) | he | Navy | Lanky; denim vest, headphones on neck | Lightning bolt |
| T. Marchetti | 8th | Fitz (Tobias Fitzgerald) | he | Olive | Long hair, floor-length dressing gown as a cloak, dice bag | Twenty-sided die |
| S. Quinn | 9th | Saoirse | she | Red | Waist-length braid; scrubs or climbing gear | Flame |
| J. Brandt | 10th | Hanne (Johanne) | she | Sky blue | Airline uniform, neck scarf, roller bag; rarely home | Aeroplane |
| M. Zhao | 11th | Wen (Mei-Wen) | she | Green | Shortest; bob, huge jumper, usually a plant | Leaf |
| J. Abernathy | 12th | Jules | they | Yellow | Raincoat, bike helmet, tote bag | Rainbow |

Initials collide on purpose: two M, two T, two J. Kemi and Remi are married.

Not on the lease: Pip (Jules's younger brother; grey hoodie and socks;
lives in Jules's wardrobe; "guest or unauthorised occupant" on the form),
Veto (Tamsin's cat; black, one torn ear; "pet"), one firefighter.

Rooms: front hall, kitchen, dining room, living room and the pantry room
(Jules) downstairs; bedrooms and a sunroom (Wen) upstairs; Nacho in the
soundproofed basement; garden with a pergola and a shed; driveway.

## How identity works

Everyone in the house marks their things with their own sticker, and uses it
on the kitchen calendar. There is no key. The stickers are the hub; the
puzzle is tying each sticker to a face at one end and a lease line at the
other, from different objects in different moments.

Sticker to face (each needs the sticker on something that person is holding,
wearing or playing):

| Sticker | Seen on | Moment |
|---|---|---|
| Gold star | The binder in Margo's hands | 1, 6 |
| Acorn | The toolbox Bart is kneeling at; his stain tin | 2, 8 |
| Mushroom | The jar leaving Dev's hands | 3 |
| Lightning | The kick drum Nacho sits behind | 9 |
| Flame | Saoirse's badge lanyard | 9 |
| Aeroplane | The roller bag Hanne is pulling | G2 |
| Chilli, yarn, skull, leaf, rainbow, and mushroom again | The game roster: seat, then character sheet, then roster line | G1 |
| Die | The roster's "DM" line; Fitz is behind the screen | G1 |

Sticker or face to lease line:

| Lease line | Link | Moment |
|---|---|---|
| M. Okafor, D. Raghunathan, T. Vale, M. Zhao | Bin rota on the fridge: surname beside sticker, four rows, torn off below | 3 |
| K. Adeyemi, R. Adeyemi | Chore wheel, half hidden: segments "K" with chilli and "R" with yarn | 3 |
| S. Quinn | Badge on the same lanyard as the flame | 9 |
| J. Brandt | Luggage tag on the same bag as the aeroplane: JOHANNE BRANDT | G2 |
| I. Beltrán | Gig poster IGNACIO BELTRÁN TRIO, with the same lettering on the kick drum | 9 |
| J. Abernathy | The newcomer in 1 is the banner's subject and the last date on the lease | 1 |
| B. Lindqvist | The arch reads "M & B, XX YEARS"; its builder kneels to the gold-star face; only one B on the lease | 10 |
| T. Marchetti | Elimination only | none |

Deliberate difficulties:

- The roster uses stickers, not names, so game night gives stickers for
  seven faces and no lease lines at all.
- Post outside the sunroom is addressed M. ZHAO and the person standing
  there is not Margo.
- The chore wheel also shows "N" with a lightning bolt and "F" with a die.
  Neither letter is on the lease.
- The banner says JULES; the lease has two J lines.
- "M & B" has two candidate Ms. Only one moved in on the same day as B.
- Fitz is never named on anything.

## The truth

### Relationships

At move-in:

    Margo - Bart (founders, married)     Margo - Dev
    Bart - Wen                           Dev - Tamsin
    Tamsin - Nacho                       Nacho - Saoirse
    Kemi - Remi (married)                Remi - Fitz
    Kemi - Hanne                         Hanne - Saoirse
    Dev - Jules (new, announced)

Never true: Bart - Jules.
True and undisclosed, from before move-in: Kemi - Fitz.

| When | Change | Seen in |
|---|---|---|
| Week 4 | Margo believes Bart - Jules. Tells Dev and Wen | 6, 7 |
| Week 4 on | Margo - Wen begins | 7, 8, 10 |
| Week 5 | Margo ends it with Bart. Wen ends it with Bart. Dev ends it with Jules | 8 |
| Week 5 to 6 | Saoirse and Tamsin end it with Nacho, for covering | 8, 9 |
| Week 6 | Margo gives notice | 10 (receipt), 14 |
| Week 7 | The truth about the basement comes out, too late | 10 to 12 |
| Week 7 | Kemi - Fitz comes out the same night. Remi ends it with both. Hanne ends it with Kemi | 10, 10a, 12 |
| Week 9 | Everyone but Nacho moves out | 13 |

Still together at the end: Dev - Tamsin, Margo - Wen, Hanne - Saoirse,
Kemi - Fitz.

House agreements, on a poster in the kitchen (3) and the basement (14).
Rule 4: NEW CONNECTIONS ARE ANNOUNCED AT HOUSE MEETING. Rule 7: NOBODY
DATES THE LANDLORD. Kemi and Fitz broke rule 4 knowingly. Tamsin and Saoirse
broke rule 7 without knowing.

### Households at move-out

- Margo, Wen
- Bart, Jules (and Pip). They leave together and were never a couple.
- Dev, Tamsin (and Veto)
- Hanne, Remi, Saoirse
- Kemi, Fitz
- Nacho, alone; he is not leaving.

## Chapters and moments

### Chapter 1: Move-in (week 0)

**1. Gouge, front hall wall.** Cause: Nacho.
Facts:
- Present: all tenants except Hanne. Veto on the stairs.
- Bart (front) and Nacho (rear) carry a wardrobe from the porch towards the
  pantry room. Nacho's foot is caught in the doormat, his knee is buckled,
  and the wardrobe corner he holds is in the plaster.
- The wardrobe's feet are bowing. A grey sock is caught in its door.
- Jules stands in the middle of the hall in helmet and raincoat, one arm
  pointing at the pantry door. A hand-painted banner over the hall reads
  WELCOME JULES. Everyone not carrying is turned towards Jules.
- Dev's arm is round Jules.
- Margo holds the house binder, open. Gold star sticker on its cover.
- Remi on the stairs, knitting; the scarf is a few rows long.
- Post in piles at the foot of the stairs. The tallest pile is addressed
  J. BRANDT.
Trap: blaming the wardrobe's owner, or whatever is inside it.

**2. Door frame sawn, pantry room.** Cause: Bart.
Facts:
- Present: Bart, Jules.
- Bart kneels at an open toolbox, handsaw halfway through the door frame.
  Acorn sticker on the toolbox lid.
- The wardrobe is half through the doorway. Jules holds its door shut.
- From the vantage inside the room only, through a gap in the wardrobe's
  back panel: a sleeping bag, a torch, a grey hoodie.

### Chapter 2: Game night (week 2, dining room)

**G1. Ceiling light pulled down.** Cause: Fitz.
Facts:
- Present: Fitz, Remi, Kemi, Tamsin, Dev, Jules, Wen.
- Fitz stands on his chair behind a cardboard game screen, the hem of his
  gown wrapped round the pendant lamp, which is leaving the ceiling.
- Six players sit round the table. In front of each, a character sheet
  with one name in large letters, readable from behind that chair.
  Clockwise from Fitz: Remi, SIR PURL. Kemi, BRICK. Tamsin, GRAVEDIGGER
  NAN. Dev, BROTHER CRUMB. Jules, POCKET. Wen, MOSS.
- Through the kitchen door, on the fridge: the party roster. Each line is
  a character name and a sticker, no other words. SIR PURL, yarn. BRICK,
  chilli. GRAVEDIGGER NAN, skull. BROTHER CRUMB, mushroom. POCKET,
  rainbow. MOSS, leaf. Last line: DM, die.
- Remi's scarf is a forearm long.
- From the vantage behind the game screen only: on the back of Fitz's
  olive gown, between the shoulders, a clay handprint.
Trap: nothing here looks like a secret yet.

**G2. Burn, dining table (the lamp cord is still swinging).** Cause: pet.
Facts:
- Present: the same seven, Hanne, Veto.
- The lamp is on the table. Veto is on the table with one paw on a
  toppling candle; the map under it is alight.
- Hanne in the hall doorway in uniform, pulling a roller bag. On the bag:
  an aeroplane sticker and a luggage tag reading JOHANNE BRANDT, CABIN CREW.
- Kemi is turned towards Hanne. Remi is turned towards Fitz.

### Chapter 3: The starter (week 3, one morning, kitchen and garden)

The checklist order is not the clock order.

**3. Cracked floor tile (oven clock: 6:40).** Cause: Dev.
Facts:
- Present: Dev, Margo, Veto.
- A jar in mid-air below Dev's open hands, lid still on. Mushroom sticker
  on the lid. The jar is empty and dry.
- Margo, in rubber gloves, is spraying bleach on floury paw prints on the
  counter. The paw prints lead to the fruit bowl.
- Veto sits behind a sack of flour, facing away. The sack is labelled
  D. RAGHUNATHAN.
- Floury sock prints lead from the counter out to the hall.
- On the fridge: the bin rota. Four rows survive, each a surname and a
  sticker: OKAFOR, gold star. RAGHUNATHAN, mushroom. VALE, skull. ZHAO,
  leaf. The sheet is torn off below.
- On the wall, the chore wheel, half hidden by the open fridge door.
  Visible segments, each a letter and a sticker: K, chilli. R, yarn. N,
  lightning. F, die.
- The house agreements poster. Rule 4 and rule 7 are readable.
Trap: the bleach; the paws. Neither touched the jar.

**4. Scorched counter (oven clock: 3:10).** Cause: guest.
Facts:
- Present: Pip, Jules.
- Pip at a griddle set straight on the counter, a stack of pancakes as
  tall as his arm, flour to the elbows and on his grey socks.
- Beside him, the same jar, open, scraped out, a crusted spatula in it.
- Jules in the doorway, both hands over their mouth.

**5. Flowerbed dug up (kitchen clock through the window: 8:15).** Cause:
Tamsin.
Facts:
- Present: Dev, Tamsin, Wen.
- Tamsin stands in a flowerbed with a spade, beside a jar-sized hole. A
  lolly stick in the soil has a mushroom drawn on it.
- She holds an umbrella over Dev, not herself.
- Wen at the sunroom window above, both hands on the glass.
- The shed, at the end of the garden: through its window, a kiln. A
  twenty-sided die on the sill. Clay handprints on the door.

### Chapter 4: Tuesdays (weeks 4 to 6)

**6. Torn screen, back door (week 4).** Cause: pet.
Facts:
- Present: Margo, Nacho, Veto. Two more figures seen through a window.
- Veto in mid-leap through the screen door.
- Margo on the patio, phone raised to the basement window well. The
  binder lies dropped and open at the rent ledger: surname rows, monthly
  ticks in marker, except ABERNATHY's, which are in pencil.
- Nacho on the steps, half-risen, one hand out towards Margo.
- Through the basement window from the patio: rust overalls and a yellow
  raincoat on one hook; two figures bent close together.
- From the low vantage at the window well only: the two are bent over a
  plank; a tape measure; sawdust; the broad one has a pencil behind his ear.
Trap: the hook.

**7. Wine stain, living room carpet (same night).** Cause: Wen.
Facts:
- Present: Margo, Dev, Wen on the sofa; Bart and Jules in the hall doorway.
- Margo holds her phone out; its screen shows the view from 6.
- Wen is half-risen; the glass in her right hand is tipping. Margo's hand
  is on Wen's left wrist. Dev's head is in his hands.
- Bart, behind, carries a timber offcut. He and Jules are mid-laugh.
- Kitchen calendar through the doorway. One Friday: mushroom and skull
  together, DINNER. Every Tuesday: an acorn, TIMBER YARD, and separately a
  rainbow, LIFE DRAWING. Every Thursday: a die, GAME PREP, and separately
  a chilli, KILN.
Trap: two solo entries on the same night looks like a cover story. On
Tuesdays it is one, for something else. On Thursdays it is exactly what it
looks like, and nobody in the house has noticed.

**8. Drag marks, upstairs hall floor (week 5).** Cause: Margo.
Facts:
- Present: Margo, Wen, Bart, Dev, Jules, Remi, Tamsin, Saoirse, Nacho.
- Margo drags a mattress out of the big bedroom; the marks follow it.
- Wen, at the sunroom door, sets down a handmade shelf with no plants on
  it. Post at her feet: M. ZHAO.
- Dev, at his door, holds out a box with a rainbow sticker.
- Bart at the top of the stairs with an open tin of wood stain (acorn
  sticker), brush dripping. Jules behind him, reaching for the box.
- Outside another door, one pile of post: K. ADEYEMI, POTTERY SUPPLIES
  and R. ADEYEMI, WOOL WAREHOUSE.
- Remi on the landing, knitting; the scarf reaches the floor.
- On the stairs below: Tamsin and Saoirse, both turned to Nacho, who
  stands between them holding a key on a tag marked BASEMENT.

**9. Basement door off its hinges (week 6; wall clock 7:05).** Cause:
Saoirse.
Facts:
- Present: Saoirse, Tamsin, Nacho.
- Saoirse in scrubs, boot raised, door hanging from one hinge. On her
  lanyard: a hospital badge, S. QUINN RN, and a flame sticker.
- Tamsin behind her with a bin bag; a denim vest hangs out of it.
- Nacho sits behind a drum kit, sticks raised, headphones on. The kick
  drum reads IGNACIO BELTRÁN TRIO and has a lightning sticker.
- Gig poster on the door: IGNACIO BELTRÁN TRIO.
- A tutor book on the music stand: PARADIDDLES.
- Behind the kit, something tall under a dust sheet.
- From the vantage behind the sheet only: carved wood, "& B" and "XX".
Trap: it looks like a bed under the sheet.

### Chapter 5: The big night (week 7)

**10. Pergola burnt.** Cause: guest.
Facts:
- Present: all twelve tenants, Pip.
- An arch in the garden, carved M & B and XX YEARS. Bart on one knee in
  front of it, ring box open, sawdust on his knees.
- Margo faces him. Her left hand holds Wen's. Her right holds a slip:
  NOTICE TO QUIT, RECEIVED, PARADIDDLE PROPERTIES LTD.
- A smoke trail from the roof ridge to the pergola, which is alight.
- On the roof: Pip, a lighter, a card reading LIGHT WHEN SHE SAYS YES.
- The flash lights the shed window: two figures kissing, one with an afro
  puff, one with long hair.
- Every tenant in the garden is turned to the arch except Remi, who is
  turned to the shed. His scarf trails three paces behind him.
Trap: who is angriest; who the affair was.

**10a. Shed door off its hinges.** Cause: Remi.
Facts:
- Present: Remi, Kemi, Fitz, Hanne.
- Remi holds the shed door in both hands, clear of its frame.
- Inside: the afro-puff figure wears the olive gown, too short on her;
  the long-haired figure wears the striped smock, too big on him.
- Hanne behind Remi, a hand on his shoulder, turned to the afro-puff
  figure.
Rule: in 11 and 12 those two are still in each other's clothes. In 13 they
are back in their own.

**11. Side fence flattened.** Cause: Jules.
Facts:
- Present: all twelve tenants, Pip, a firefighter.
- A truck, LINDQVIST JOINERY on the door, reversed through the fence.
  Jules at the wheel, helmet on. Bart running after it.
- A fire engine's nose in the drive.
- Nacho hands the firefighter a card: PARADIDDLE PROPERTIES LTD.
- Pip on a ladder, a firefighter's hand on his back.
Trap: the name on the truck is not the driver.

**12. Cracked pane, dining room door.** Cause: Kemi.
Facts:
- Present: all twelve tenants, Pip. Everyone is wet.
- The figure in the olive gown, afro puff, is backing away from Remi; her
  elbow is through a pane of the glazed door.
- The long-haired figure in the striped smock stands beside her.
- Remi is winding the finished scarf round Hanne's neck.
- Bart carries the scorched arch on his shoulder.
- Pip in a foil blanket; his grey socks are white with flour. Dev holds
  up the mushroom jar lid, turned towards Pip. Jules stands between them.
- Margo at the head of the table, the notice slip face-down under her
  hand, turned to the arch. Wen beside her.
- Saoirse and Tamsin on one side of the table. Nacho alone on the other.
Trap: answering by colour gives Fitz.

### Chapter 6: Move-out (week 9)

**13. Wardrobe abandoned, front lawn.** Cause: Jules.
Facts:
- Present: all tenants except Saoirse, all standing on the lawn or in the
  doorway; nobody is in a vehicle. Pip. Veto in a carrier.
- Jules on the truck's tailgate, tipping the wardrobe off onto the lawn.
- Five vehicles, each loaded with boxes marked with stickers:
  hatchback, gold star and leaf. Truck (LINDQVIST JOINERY), acorn and
  rainbow, a grey sleeping bag, the arch roped down. Small car, mushroom
  and skull, a new jar belted into the back seat. Estate car, aeroplane,
  yarn and flame. Camper van, die and chilli.
- No box anywhere has a lightning sticker.
- Nacho in the front doorway in slippers, holding a mug.
- Through the basement window: the drum kit, set up.
Trap: Bart and Jules leave together. Still not a couple.

### Epilogue

**14. Drill holes, basement wall.** Cause: Nacho.
Facts:
- Present: Nacho.
- Nacho drills a brass plate to the wall: PARADIDDLE PROPERTIES LTD,
  REGISTERED OFFICE.
- On the desk: twelve deposit envelopes, one per surname, a deduction
  pencilled on each. BELTRÁN's reads LESS FRONT HALL GOUGE.
- The inspector's instruction letter, signed in the same hand as the
  lessor's line on the lease.
- The house agreements poster.

### Closing questions

| Question on the form | Answer | Rests on |
|---|---|---|
| Lessor or lessor's agent resident at the property | I. Beltrán | 9 (PARADIDDLES), 11 (card), 14 |
| Unauthorised occupant admitted by | J. Abernathy | 1, 2, 4 |
| Tenant's notice cites misconduct by B. Lindqvist and J. Abernathy. Substantiated? | No | 6 (low vantage), 9 (behind the sheet), 10 |
| Undeclared use of outbuilding by (two tenants) | K. Adeyemi, T. Marchetti | G1 (handprint), 5 (shed), 7 (Thursdays), 10, 10a |

## Answer key

Causes: 1 Nacho, 2 Bart, G1 Fitz, G2 pet, 3 Dev, 4 guest, 5 Tamsin, 6 pet,
7 Wen, 8 Margo, 9 Saoirse, 10 guest, 10a Remi, 11 Jules, 12 Kemi, 13 Jules,
14 Nacho. "Fair wear and tear" is never correct. Hanne causes nothing;
Nacho and Jules cause two each.

## Where the trickiness is

- The central belief is false and is never corrected in words; the form
  asks about it directly at the end.
- A second secret with the same shape as the false one, visible from week
  2, which the player is primed to overlook; the form asks about that too.
- One hub (stickers), and no object that links a face to a lease line for
  more than one person at a time, except the torn rota, which gives four
  surnames to people whose stickers must be found elsewhere.
- Colliding initials on the lease; nicknames that are not the lease
  initial; one tenant never named anywhere.
- Four vantage-only facts: 2 (wardrobe), G1 (handprint), 6 (plank), 9
  (carving).
- Chapter 3 is seen out of clock order.
- After 10a, colour stops identifying two people, and one of them causes
  the next damage item.
- Ownership is not agency: the wardrobe (1), the truck (11), the jar (3).
- Households come from stickers on boxes, not from who sits where, and
  one tenant is not present at all.

## Open problems

- Unverified. Re-encode the solver from the Facts lists and re-run it.
- Is the sticker hub now too central? If one moment leaks several
  sticker-to-face links (G1 does, by design), check what that unlocks.
- Art: about 115 posed figures across 17 moments, twelve reference sheets,
  plus Pip, the cat and a firefighter. A first slice is chapters 1 to 3:
  seven moments, about 35 figures.
- Gaze matters in 1, G2, 8, 10 and 12. Cutouts hold a fixed facing.
- Tone: Margo is wrong, not a villain; 12 should read as regret. Kemi and
  Fitz broke the one rule that mattered and leave happy; decide whether
  that is the joke.
- The scarf: lengths are 1 (a few rows), G1 and G2 (forearm), 8 (to the
  floor), 10 and 10a (three paces), 12 (finished). It orders chapters; it
  is not a clock within one.
