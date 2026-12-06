# Return of the Security Deposit: design (draft 6)

SPOILERS: this file is the full solution.

Status: sixth draft. Draft 5 was unique under the solver, but only with 31
readings the design never stated, and a cold read found that the form gave
the twist away (a pre-printed "alleged" row with its own answer), that
Schedule C could be confirmed one part at a time, that the calendar did
most of the work, and that two endings did not read as endings. Draft 6
turns Schedule C into a web the player draws, removes the pre-printed row,
thins the calendar, states every reading the puzzle relies on, and marks
belongings properly. Not yet re-checked.

Conventions:
- In each moment, "Facts" are things physically visible. If it is not
  under Facts, the player cannot see it.
- Facts use people's names as shorthand for "the figure with that body".
  The player sees only the figure.
- Some conclusions are meant to be inferred, not read. Those are listed
  under "Intended inferences" so they can be told apart from holes. If the
  solver needs a reading that is not listed there, that is a hole.

## Since draft 6 (what the game does that the rest of this file predates)

- **Overheard captions.** Before each moment the player overhears two to
  five lines in the dark (`src/game/said.ts`): no names, no speaker
  shown, never who did the damage. "No dialogue" below is no longer
  true; the rules for the lines are in `handoff/19-what-is-overheard.md`.
- **Tap to inspect.** A readable thing within 2.5 m can be tapped and is
  held up as it lies (covered parts stay covered).
- **Pencil notes.** A lease name can carry one pencilled sticker of the
  player's own choosing, shown wherever the name is. Never checked.
- **Schedule C.** "In secret" for the third kind; drawn, complete and
  filed counts; the total printed late. See "Schedule C".
- **Whose room.** The name strip over the pantry room door is gone; a
  pile of post at that door, addressed J. ABERNATHY, says whose room it
  is (post at a door with one named recipient gives that person the
  room).
- **Scene 10a.** Everyone is still in the garden; nine deal with the
  fire while four are at the shed.

## Premise

You are a property inspector sent by Backbeat Properties Ltd to do the
move-out walkthrough of a shared house that emptied in one weekend. You
have the lease, a damage checklist, and Schedule C. Touching a damage item
shows the frozen moment it happened. The damage is not tagged: the player
finds it by the marks themselves. The inspector carries the Tenanto Mori, a
company-issue pocket watch that shows a piece of damage as it happened (an
open nod to the watch in Return of the Obra Dinn). It comes up into a
corner of the view when the next item to inspect is within a few paces and
ticks faster the closer it is; a little dust also drifts in front of that
item (the motes hang still with reduced motion). Touching the damage uses
the watch: it swells, the view goes dark, and the overheard lines play.
Items out of turn get neither watch nor dust, and touching one only gives
the refusal slip. Once an item's moment has
been seen it carries the inspector's paper tag, with its number from the
damage schedule, from the next time the player is in the house. Damage items come in chapters: one
incident, several moments. On the damage schedule each chapter gets a
name once its first moment has been seen: 1 Move-in day, 2 Game night,
3 Rest in yeast, 4 His Tuesdays, 5 Twenty years, 6 Farewells; the last
is the Epilogue.

## The form

The form is the inspector's clipboard: five tabbed sheets. See
`mockups/notebook/` for the layout.

| Section | What the player fills in | Count |
|---|---|---|
| A. Lease | Which face is each of the twelve tenants | 12 |
| B. Damage | Who caused each item: a tenant, "pet", "guest or unauthorised occupant", or "fair wear and tear" | 17 |
| C. Schedule C, relationship disclosure | Every relationship between tenants during the lease: who, what kind, and what became of it | 13 lines; the count is printed only late (see below) |
| D. Forwarding | Which household each tenant left in | 12 |
| E. Closing questions | Three questions, one in two parts | 4 |

### Schedule C

The house agreements require tenants to keep a relationship disclosure
current. Nobody did. The inspector has to reconstruct it.

The sheet is a ring of the twelve lease names (each shows its face once
the player has affixed one). The player draws a line between two names
and describes it:

- Kind: married, partners, or in secret. (The sheet says "in secret": a
  word for how it was carried on, so it still fits once the house has
  found out. The code and the solver call that kind `undeclared`.)
- Outcome: continuing at move-out, or ended.
- If ended: ended by which of the two, and how.

"How" is chosen from a fixed list:

- returned their belongings in a box
- dragged the mattress out
- handed back something the other had made
- put their things in a bin bag
- took their sticker back
- took off the ring
- gave away a gift meant for them
- changed the locks (never correct)
- left a note (never correct)
- moved out without a word (never correct)

Nothing is pre-printed. The sheet does not say how many lines there are
until late: once sections A, B and D are all confirmed, or nine lines are
filed, the register and the tab show "n of 13 filed". Before that the
register counts only lines drawn, complete (every part entered) and
filed. A line with no outcome entered carries a pencil query on the ring.
The player can draw any of the 66 possible lines, including ones that are
wrong. The false affair is never offered as a question; the player draws
it because they believe it, and has to rub it out themselves.

### Confirmation

- A: any four unconfirmed lease lines that are right confirm together,
  without the player choosing a batch. Twelve lines confirm as three
  fours.
- B: a chapter's causes confirm together, only when every one is right.
- C: any three unconfirmed lines that are right in every part confirm
  together. The sheet as a whole is stamped only when it is exactly
  right: every real line drawn and right, and no line that should not be
  there. A wrong line never says it is wrong.
- D: the whole grouping confirms at once, only when every household is
  right. No household confirms alone.
- E: the three closing answers confirm together.

Thirteen lines confirm as four threes and one left over. When only one
real line is still unconfirmed, it confirms on its own as soon as it is
right. After that, anything still in pencil is a line that should not be
there, and the sheet says so only by refusing to stamp. The player's last
act on Schedule C is to erase Bart and Jules.

### Order

Moments open one at a time, in schedule order (chapters in order, items in
order): the tags go on in sequence, so an item opens once every item before
it has been viewed. Only chapter 1 is open at the start, and the schedule
names only the next item; chapters not yet reached say "Explore earlier
chapters first." The epilogue is the one sealed thing: item 17 is "under
separate cover" until every earlier item has been viewed and Schedule A is
fully confirmed (the solver has all twelve names forced by the end of
chapter 5). Seen moments can be revisited from the file in any order.
Section E becomes readable when sections A and B are fully confirmed.
`?admin` waives both gates.

## What the game tells you

- The lease: twelve lines, each an initial, a surname and a move-in date,
  with the lessor's countersignature at the foot.
- The checklist: terse wording and a date for each chapter.
- Schedule C and its lists, blank.
- Faces you have looked at, as uncaptioned sketches.

Nothing else. No inspect text, dialogue, narration or scene titles. Words
exist only on objects, and have to be walked up to and read.

## The plot in one paragraph

Everyone, including the player, comes to believe that Bart and Jules are
having an affair in the basement on Tuesdays. They are not. Bart is
building an arch to surprise Margo for their twentieth anniversary, Jules
is drawing the design, and Ignacio, whose basement it is, is sworn to
secrecy. Margo sees enough through a window to assume the worst and tells
the people it hurts, but never tells Bart what she saw, so he never knows
there is anything to explain; he thinks the surprise will mend whatever
is wrong. The house breaks up over something that never happened. By the
night Bart unveils the arch, Margo is holding someone else's hand and has
already given notice. The affair the house was looking for is real, but it
is two other people, in the shed, on Thursdays. There is also a thirteenth
person in the house who is not on the lease, a dead sourdough starter, and
a landlord nobody has met.

## Cast

In lease order. The lease shows legal initials, not the names people use.

| Lease line | Moved in | Known as | Pronoun | Colour | Body (never changes) | Usual clothes | Sticker |
|---|---|---|---|---|---|---|---|
| M. Okafor | 1st (same day as next) | Margo | she | Teal | Tallest; headwrap | Knee-length cardigan, glasses on a chain | Gold star |
| B. Lindqvist | 1st | Bart | he | Rust | Widest; full beard | Bib overalls, pencil behind ear | Acorn |
| D. Raghunathan | 3rd | Dev | he | Mustard | Top bun, round glasses | Apron | Mushroom |
| K. Adeyemi | 4th (same day as next) | Kemi | she | Black-and-cream stripes | Tall afro puff | Striped smock, dried clay to the elbows | Chilli |
| R. Adeyemi | 4th | Remi | he | Pink | Round | Cycling cap, cardigan, always knitting | Ball of yarn |
| T. Vale | 6th | Tamsin | she | Violet | Buzzcut, tattoo sleeves | Band tee | Skull |
| I. Beltrán | 7th | Ignacio | he | Navy | Lanky, shaggy hair | Denim vest, headphones on neck | Lightning bolt |
| T. Marchetti | 8th | Theo | he | Olive | Slight, hair past the shoulders | Floor-length dressing gown as a cloak | Twenty-sided die |
| S. Quinn | 9th | Saoirse | she | Red | Waist-length braid | Scrubs, or climbing gear | Flame |
| J. Brandt | 10th | Johanne | she | Sky blue | Upright, low blonde bun | Airline uniform, cap with silver wings | Aeroplane |
| M. Zhao | 11th | Mei | she | Green | Shortest adult; bob | Huge jumper, usually a plant | Leaf |
| J. Abernathy | 12th | Jules | they | Yellow | Slight, curly hair | Raincoat, bike helmet, tote bag with a sketchbook in it | Rainbow |

Not on the lease: Pip (Jules's younger brother; a head shorter than Jules,
skinny, the same curls under a grey hood; always in the grey hoodie and
socks, never shoes; lives in Jules's wardrobe; "guest or unauthorised
occupant" on the form). Veto (Tamsin's cat; black, one torn ear; "pet").
One firefighter.

Rooms: front hall, kitchen, dining room, living room and the pantry room
(Jules) downstairs; bedrooms and a sunroom (Mei) upstairs; Ignacio in the
soundproofed basement; garden with a pergola and a shed; driveway.

## How identity works

Everyone marks their things with their own sticker and uses it on the
kitchen calendar. There is no key. Tying a sticker to a face and to a lease
line takes different objects in different moments.

| Lease line | Route | Steps |
|---|---|---|
| J. Abernathy | The banner names the newcomer; chapter 1's date on the checklist is the last move-in date on the lease | 2 |
| S. Quinn | Hospital staff ID on her lanyard (9): photo, ST BRIDE'S HOSPITAL, S. QUINN RN; no sticker on it | 1 |
| M. Okafor | Bin rota: OKAFOR, gold star (3). Gold star on the binder she holds (1) | 2 |
| D. Raghunathan | Bin rota: RAGHUNATHAN, mushroom (3). Roster (the DM's party notes): BROTHER CRUMB, mushroom; that sheet is at his seat (G1) | 3 |
| T. Vale | Bin rota: VALE, skull. Roster and seat, as above | 3 |
| M. Zhao | Bin rota: ZHAO, leaf. Roster and seat, as above. Post at the sunroom door confirms (8) | 3 |
| J. Brandt | The envelope on the tallest post pile is from an airline's crew rostering (1); she is the one in airline uniform (G2) | 2 |
| I. Beltrán | Post inside the basement door: I. BELTRÁN (9); he is the one whose kit is down there. The poster gives the first name | 2 |
| K. Adeyemi, R. Adeyemi | One post pile, two parcels (8): K. ADEYEMI's has a potter's-wheel logo, R. ADEYEMI's a ball-of-wool logo. One of that room's two occupants has clay to the elbows (G1); the other knits | 2 |
| B. Lindqvist | The arch is carved M & B; its builder kneels in front of it (10); only one B on the lease. The truck confirms (11, 13) | 2 |
| T. Marchetti | Elimination only. He is never named on anything before the epilogue's deposit envelopes | 11 others |

## The truth

### Schedule C, completed

| # | Pair | Kind | Outcome | Ended by | How | Existence | Outcome shown in |
|---|---|---|---|---|---|---|---|
| 1 | Margo, Bart | Married | Ended | Margo | Dragged the mattress out | Wedding photo (1); calendar (3) | 8 |
| 2 | Margo, Dev | Partners | Continuing | | | Calendar (7, 12) | 13 (the key) |
| 3 | Bart, Mei | Partners | Ended | Mei | Handed back something he made | Calendar (3) | 8 |
| 4 | Dev, Tamsin | Partners | Continuing | | | Calendar (7); 5 | 13 |
| 5 | Dev, Jules | Partners | Ended | Dev | Returned their belongings in a box | Calendar (3); 1 | 8 |
| 6 | Tamsin, Ignacio | Partners | Ended | Tamsin | Put his things in a bin bag | Calendar (3) | 9 |
| 7 | Ignacio, Saoirse | Partners | Ended | Saoirse | Took her sticker back | Calendar (7) | 9 |
| 8 | Saoirse, Johanne | Partners | Continuing | | | Calendar (7) | 13 (photo strip) |
| 9 | Johanne, Kemi | Partners | Ended | Johanne | Handed back something she made | Calendar (12); G2 | 12 |
| 10 | Kemi, Remi | Married | Ended | Remi | Took off the ring | Wedding photo (8); calendar (3) | 12 |
| 11 | Remi, Theo | Partners | Ended | Remi | Gave away a gift meant for him | Calendar (12); G2 | 12 |
| 12 | Kemi, Theo | Undeclared | Continuing | | | The kiss (10); 10a. Never on the calendar as a pair | 13 |
| 13 | Margo, Mei | Partners | Continuing | | | Calendar (12); 10 | 13 |

Not relationships, though they look like it: Bart and Jules (the hook, the
Tuesdays, the truck at move-out). Remi and Johanne (he winds the scarf round
her neck; they share a car).

### Timeline

| When | What |
|---|---|
| Week 0 | Jules moves in as Dev's new partner, with Pip hidden in the wardrobe |
| Week 2 | Game night. Kemi and Theo have been undeclared since before the lease |
| Week 3 | Pip eats the starter |
| Week 4 | Margo sees the basement, believes Bart and Jules, tells Dev (her partner since before the lease) and Mei, but not Bart. Margo and Mei begin |
| Week 5 | Margo ends it with Bart; Mei ends it with Bart; Dev ends it with Jules. None of them says why |
| Week 6 | Saoirse and Tamsin end it with Ignacio for covering. Margo gives notice |
| Week 7 | The arch is unveiled. Pip sets it alight. Kemi and Theo are found. Remi ends it with both; Johanne ends it with Kemi |
| Week 9 | Everyone but Ignacio moves out |

House agreements, on a poster in the kitchen (3) and the same poster in
the basement (14), every rule written out and none picked out:

1. DISHES DONE THE SAME DAY
2. QUIET AFTER ELEVEN
3. LABEL YOUR FOOD
4. NEW CONNECTIONS ARE ANNOUNCED AT HOUSE MEETING
5. KEEP THE CALENDAR UP TO DATE
6. NO DRUMS BEFORE NINE
7. NOBODY DATES THE LANDLORD (WHOEVER THAT IS)
8. BINS BY THE ROTA
9. THE CAT DOES NOT GET A VOTE

Rules 4 and 7 are the clues; the rest are colour. Rule 7 is the tenants' own joke: none of them has met the
landlord, and the one who is the landlord sat through the house meeting that wrote it and said nothing. The
company's form asks about it because the house agreements bind the company too.

### Households at move-out

- Margo, Mei
- Bart, Jules (and Pip)
- Dev, Tamsin (and Veto)
- Johanne, Remi, Saoirse
- Kemi, Theo
- Ignacio, alone; he is not leaving.

## The calendar

A week-to-view wall planner, about 1.2 m by 0.8 m, pinned at eye height
on the kitchen wall over the counter, in line with the kitchen door. It
is seen from the hall and the living room, and read by walking up to it.
Date nights are two stickers
side by side on a day with a small red heart drawn between them (a pen
mark, not a sticker); two single entries on one evening have none. It shows one week, so no single sighting lists the
polycule; the three sightings between them cover the twelve declared
couples, and nothing is ever crossed out.

| Seen in | Week | Pairs | Single entries |
|---|---|---|---|
| 3 | 3 | Star and acorn. Acorn and leaf. Mushroom and rainbow. Skull and lightning. Chilli and yarn | Thursday: a die, GAME PREP; a chilli, KILN |
| 7 | 4 | Star and mushroom. Mushroom and skull. Lightning and flame. Flame and aeroplane | Tuesday: an acorn, OUT; a rainbow, LIFE DRAWING. Thursday: as before |
| 12 | 7 | Star and leaf. Star and mushroom. Aeroplane and chilli. Chilli and yarn. Yarn and die | Tuesday: an acorn, OUT; a rainbow, LIFE DRAWING. Thursday: as before |

The week-7 page has none of the pairs that ended in weeks 5 and 6. That
is consistent with the endings but is not how the player is meant to learn
them.

## Chapters and moments

### Chapter 1: Move-in (week 0)

**1. Gouge, front hall wall.** Cause: Ignacio.
Facts:
- Present: every tenant except Johanne. Veto on the stairs.
- Bart (front) and Ignacio (rear, in his denim vest) carry a wardrobe from
  the porch towards the pantry room. Ignacio's foot is caught in the
  doormat, his knee is buckled, and the wardrobe corner he holds is in the
  plaster.
- One of the wardrobe's legs has splintered. A grey sock is caught in its
  door.
- Jules stands in the middle of the hall in helmet and raincoat, one arm
  pointing at the pantry door, a tote bag on the other shoulder with a
  sketchbook sticking out of it. A hand-painted banner reads WELCOME
  JULES. Everyone not carrying is turned towards Jules. Dev's arm is round
  Jules.
- Margo holds the house binder, open. Gold star sticker on its cover.
- Saoirse in the porch doorway in climbing gear, a rope over her shoulder,
  a climbing helmet in her hand.
- Remi on the stairs, knitting in olive wool; a few rows.
- On the wall, a framed wedding photograph: the tallest figure in a
  headwrap and the widest figure with a beard.
- Post in piles at the foot of the stairs. The tallest pile is addressed
  J. BRANDT; its top envelope is a large letter from an airline, the
  sender printed small in its top left corner: NORDWIND AIRWAYS, PAYROLL
  (who it is from, never what it is about; no emblem, no sticker). The two smaller piles
  are topped with junk mail, one to THE OCCUPIER, one TO THE HOUSEHOLDER.
Trap: blaming the wardrobe's owner, or whatever is inside it.

**2. Door frame sawn, pantry room.** Cause: Bart.
Facts:
- Present: Bart, Jules. Pip, hidden in the wardrobe.
- Bart stands at an open toolbox, arms up, a handsaw in both hands sawing
  into the head of the door frame: the wardrobe fits between the jambs but
  is too tall, wedged under the head. Acorn sticker on the toolbox lid.
- The wardrobe is half through the doorway. Jules holds its door shut.
  Rainbow sticker on the bike helmet.
- From inside the room only, through a gap in the wardrobe's back panel:
  a sleeping bag, a torch, and a curly-haired face in a grey hood.

### Chapter 2: Game night (week 2, dining room)

**G1. Ceiling light pulled down.** Cause: Theo.
Facts:
- Present: Theo, Remi, Kemi, Tamsin, Dev, Jules, Mei.
- Theo is up off his chair behind a three-sided cardboard game screen, both
  arms up, head turned up. He has swung a wizard's staff (a wooden shaft
  with an orb at its tip, gripped above the middle) and whacked the
  pendant lamp: the shade is knocked out sideways on a taut flex, with the ceiling rose torn half out of a ragged
  hole (lath showing, two wires). Plaster falls in mid-air and lies on the
  table and the sheets. Die sticker on the outside of the screen.
- Six players sit round the table. In front of each, a character sheet
  lies flat, a little askew: a header band with one name in large letters,
  facing that player (readable from behind that chair), and blank form
  boxes and lines below; dice and pencils on some. No stickers on them.
  Clockwise from Theo: Remi, SIR PURL. Kemi, BRICK. Tamsin, GRAVEDIGGER
  NAN. Dev, BROTHER CRUMB. Jules, POCKET. Mei, MOSS.
- Kemi's forearms are grey with dried clay to the elbows.
- Lying flat on the table behind the game screen, facing the DM's side
  (readable only from that side): the DM's party notes, a pad headed
  THE PARTY. Each line is a character name and a sticker, no other words.
  SIR PURL, yarn. BRICK, chilli. GRAVEDIGGER NAN, skull. BROTHER CRUMB,
  mushroom. POCKET, rainbow. MOSS, leaf. Last line: DM, die.
- Remi's knitting is a forearm long, a twenty-sided die knitted into it
  in pale stitches (the die is in the olive knitting in every scene long
  enough to hold it: G1, G2, 8, 10, 11, 12).
- From behind the game screen only: on the back of Theo's olive gown,
  between the shoulders, a clay handprint.
Trap: nothing here looks like a secret yet.

**G2. Burn, dining table (the lamp cord is still swinging).** Cause: pet.
Facts:
- Present: the same seven, Johanne, Veto.
- The broken lamp has been put on the floor by the wall; a short slack
  flex hangs from the ceiling hole. Veto is on the table with one paw on a
  toppling candle; the map under it is alight.
- As in G1, still on the table: the game screen with the party notes
  behind it, the character sheets, and plaster. A wire hangs from the
  ragged hole where the rose was.
- Johanne in the hall doorway in airline uniform and cap, pulling a roller
  bag. Silver wings on the cap (a uniform badge, not a sticker, and not
  gold). An aeroplane sticker on the bag.
- Kemi is half out of her chair towards Johanne, arms open. Remi is turned
  towards Theo, holding the knitting up against Theo's shoulders as if
  measuring; the knitted die faces out.

### Chapter 3: The starter (week 3, one morning, kitchen and garden)

The checklist order is not the clock order.

**3. Cracked floor tile (oven clock 6:40; daylight in the window).**
Cause: Dev.
Facts:
- Present: Dev, Margo, Veto.
- A jar in mid-air below Dev's open hands, lid on. Mushroom sticker on
  the lid. The jar is empty, scraped to the glass.
- Margo, in rubber gloves, sprays bleach on floury paw prints on the
  counter. The paw prints lead to the fruit bowl.
- Veto sits behind a sack of flour, facing the wall.
- Floury sock prints lead from the counter out to the hall.
- On the fridge: the bin rota. Four rows survive, each a surname and a
  sticker: OKAFOR, gold star. RAGHUNATHAN, mushroom. VALE, skull. ZHAO,
  leaf. The sheet is torn off below.
- The kitchen calendar, week 3 (see "The calendar").
- The house agreements poster, all nine rules readable (see "House
  agreements"); rules 4 and 7 are the ones that matter.
Trap: the bleach; the paws. Neither touched the jar.

**4. Scorched counter (oven clock 3:10; dark in the window).** Cause:
guest.
Facts:
- Present: Pip, Jules.
- Pip, in the grey hoodie, at a griddle set straight on the counter, a
  stack of pancakes as tall as his arm, flour to the elbows and on his
  grey socks.
- Beside him, the same jar, scraped out, a crusted spatula in it, its lid
  (mushroom sticker) beside it.
- Jules in the doorway, both hands over their mouth.

**5. Flowerbed dug up (oven clock through the window 8:15).** Cause:
Tamsin.
Facts:
- Present: Dev, Tamsin, Mei.
- Tamsin stands in a flowerbed with a spade, beside a jar-sized hole. A
  lolly stick in the soil, stood up like a headstone, has a mushroom
  drawn on it. Veto sits beside it.
- The bed is full of seedlings with leaf-sticker plant markers; several
  are uprooted on the spade.
- She holds an umbrella over Dev, not herself.
- Mei at the sunroom window above, both hands on the glass.

### Chapter 4: Tuesdays (weeks 4 to 6)

**6. Torn screen, back door (week 4).** Cause: pet.
Facts:
- Present: Margo, Ignacio, Veto. Two more figures seen through a window.
- Veto in mid-leap through the screen door.
- Margo on the patio, phone raised, looking down into the basement window
  well. The binder lies dropped at her feet.
- Ignacio on the steps, half-risen, one hand out towards Margo.
- The basement window sits below the patio in a well. Its lower pane is
  frosted; its upper pane is clear. Standing on the patio, through the
  upper pane: rust overalls and a yellow raincoat on one hook, and two
  heads close together, one bearded, one curly.
- Only from down in the window well, through a missing corner of the
  frosted pane: the two are bent over a plank on trestles; a tape
  measure; sawdust; the bearded one has a pencil behind his ear; the
  curly one holds the sketchbook open at a drawing of an arch.
Trap: the hook. Nothing prompts the player to climb down.

**7. Wine stain, living room carpet (same night).** Cause: Mei.
Facts:
- Present: Margo, Dev, Mei on the sofa; Bart and Jules in the hall doorway.
- Margo holds her phone out to Mei and Dev, her back to the doorway; its
  screen shows the patio view from 6.
- Mei is half-risen; the glass in her right hand is tipping. Margo's hand
  is on Mei's left wrist. Dev's head is in his hands.
- Bart and Jules, behind, share a pizza box, heads thrown back. Sawdust on
  Bart's knees. They cannot see the phone.
- A pile of post at the pantry room door is addressed J. ABERNATHY. The hall is walkable to read it; the post-at-door rule identifies the room's resident.
- The kitchen calendar, week 4 (see "The calendar"): seen on its wall
  straight through the two doorways from the living room, and read by
  crossing the hall into the kitchen.
Trap: two single entries on the same night. On Tuesdays it is a cover
story for something innocent. On Thursdays it is exactly what it looks
like, it has been on the calendar since before the player started looking,
and nobody in the house has noticed.

**8. Drag marks, upstairs hall floor (week 5).** Cause: Margo.
Facts:
- Present: Margo, Mei, Bart, Dev, Jules, Remi, Tamsin, Saoirse, Ignacio.
- Margo drags a mattress out of the big bedroom, her back to Bart; the
  marks follow it. Her phone is in her cardigan pocket. Post at that
  bedroom's door, in one pile: M. OKAFOR and B. LINDQVIST (under them, a
  mailshot TO THE HOUSEHOLDER).
- Mei, beside the sunroom door, stooped, has just let a handmade wall
  shelf drop (it is in the air, her open hands still over it) onto a pile
  of handmade things in the corner of the hall north of her door: a
  three-legged stool on its side, a chopping board, a bird box. Every one
  of them, the shelf too, has the maker's stamp burnt into it: a roundel,
  LINDQVIST above an acorn, WOODWORKS below. Post at her door: M. ZHAO, a
  parcel (under it, a mailshot to THE OCCUPIER).
- Dev, in his doorway, has kicked a cardboard box out of it along the
  landing to Jules at the head of the stairs, one fist raised; a yellow
  raincoat is folded in it, a sleeve over the side, and a trainer has
  tumbled out. Jules, crouched over it, has her hand on the box flap,
  pushing down a grey sock.
- Bart at the top of the stairs, both palms up, mouth open. At his feet a
  dropped tin of wood stain (his acorn branded on its label), brush still
  in it. The corner
  of a ring box shows in his bib pocket. Jules behind him.
- Outside another door: a framed wedding photograph of the afro-puff
  figure and the round figure in a cap, and one pile of post. Two parcels:
  K. ADEYEMI, from KILN & CLAY SUPPLY CO (printed, with a small
  potter's-wheel logo); R. ADEYEMI, from THE WOOL BARN (printed, with a
  small ball-of-wool logo). Neither logo is sticker art. Half under the parcels, an older, yellowed letter to R. OYELARAN,
  the surname struck through and ADEYEMI typed under it (colour only:
  see the note on post under Intended inferences).
- Remi on the landing by that door, knitting; the olive knitting reaches
  the floor, the knitted die in it.
- On the stairs below: Tamsin and Saoirse, both turned to Ignacio, who
  stands between them with a key in his hand at his side, a small paper
  tag marked BASEMENT hanging from it (legible close to, or tapped).

**9. Basement door off its hinges (week 6; wall clock 7:05).** Cause:
Saoirse.
Facts:
- Present: Saoirse, Tamsin, Ignacio.
- The door hangs from one hinge, still swinging, a boot print in the
  middle of it. Saoirse, in scrubs and boots, is two strides inside,
  peeling a flame sticker off the kick drum, where it sat beside a
  lightning sticker. On her lanyard: a hospital staff ID on a clip, a
  photo, ST BRIDE'S HOSPITAL and S. QUINN RN (no sticker on it).
- Tamsin a step short of the doorway in trainers, has just dropped a
  full bin bag at her feet, her hands open over it; she is looking at
  Ignacio. Out of its neck: his drumsticks, a rolled IGNACIO BELTRÁN TRIO
  poster, and his denim vest.
- Ignacio sits behind the drum kit in a T-shirt, sticks raised, headphones
  on.
- Post on the floor inside the door: I. BELTRÁN, a padded envelope; with
  it a rolled magazine and a mailshot to THE OCCUPIER.
- Gig poster on the door: IGNACIO BELTRÁN TRIO.
- A tutor book on the music stand: BACKBEAT.
- Behind the kit, something tall under a dust sheet.
- From behind the sheet only: carved wood, "& B" and "20".
Trap: it looks like a bed under the sheet.

### Chapter 5: The big night (week 7)

**10. Pergola burnt.** Cause: guest.
Facts:
- Present: all twelve tenants, Pip.
- An arch in the garden, the size of a bed's headboard on two posts,
  carved M & B and 20 YEARS. Bart on one knee in
  front of it, ring box open, sawdust on his knees. Jules beside the arch,
  holding the sketchbook open at the same drawing.
- Margo faces him. Her left hand holds Mei's. Her right holds a slip:
  NOTICE TO QUIT, RECEIVED, BACKBEAT PROPERTIES LTD. REASON FOR
  LEAVING, in handwriting: HIS TUESDAYS.
- A smoke trail from the roof ridge to the pergola, which is alight: a
  firework rocket's, gone up from a bottle on the ridge by Pip (a scorch
  on the tiles round it) and come down in an arc into the pergola, where
  its stick and spent case are lodged in the slats, sparks still falling.
  The trail is thin and lit warm by the fire where it came down, wider,
  paler and breaking up back towards the ridge. In 10a it is a minute
  older and softer; in 11 only a broken haze high up.
- On the roof: Pip, a lighter, a card reading LIGHT WHEN SHE SAYS YES.
- The flash lights the shed window: two figures kissing, one with an afro
  puff, one with hair past the shoulders.
- Every tenant in the garden is turned to the arch except Remi, who is
  turned to the shed, the olive knitting (the die in it) trailing three
  paces behind him.
Trap: who is angriest; who the affair was.

**10a. Shed door off its hinges.** Cause: Remi.
Facts:
- Present: all twelve tenants and Pip. Remi, Kemi, Theo and Johanne are at the shed; the other nine respond to the garden fire, with Pip still on the roof.
- Remi holds the shed door in both hands, clear of its frame.
- Inside the shed: a kiln, a potter's wheel with a chilli sticker, a shelf
  of dice.
- The afro-puff figure wears the olive gown, its hem at her shins. The
  figure with hair past the shoulders wears the striped smock, hanging
  off one shoulder.
- Johanne behind Remi, a hand on his shoulder, turned to the afro-puff
  figure.
Rule: in 11 and 12 those two are still in each other's clothes. In 13
they are back in their own.
Trap: a door off its hinges is not how anything ended.

**11. Side fence flattened.** Cause: Jules.
Facts:
- Present: all twelve tenants, Pip, a firefighter.
- A fire engine has just pulled into the drive; the truck, LINDQVIST
  WOODWORKS on the door, was parked in its way. Jules has jumped in to move
  it and reversed it, wheels hard over, straight through the side fence:
  its bed and tailgate in the garden, its cab and front wheels still on
  the drive, the engine's nose where it stood, reversing lights on. Seen
  along the drive, in a line: the engine, the gap, the truck, the fence.
- The fence has just broken: the posts either side snapped and leaning
  in, a rail still on each, one panel folded flat under the rear wheels,
  the next shoved along and riding up the tailgate, boards in the bed,
  splinters in the air. Ruts behind the wheels only, back down the drive.
- Jules at the wheel in her bike helmet, the driver's door ajar, twisted
  round to look back over her shoulder through the rear window, mouth
  open, one hand flung up off the wheel.
- Bart, on his own, drags the scorched arch clear of the burning pergola
  by its post, leaning back under its weight, looking round at the crash.
  Its low crossrail has burnt through, leaving the posts and arched crown.
  The grass is scored from where it stood. The same surviving frame is
  carried through the door in 12 and packed on the truck in 13.
- The firefighter waves the truck back with one arm; Ignacio hands the
  firefighter a card: BACKBEAT PROPERTIES LTD.
- Saoirse, in a climbing harness, roped to the chimney, is bringing Pip
  down the roof. The firefighter's ladder has not reached them yet.
Trap: the name on the truck is not the driver.

**12. Cracked pane, dining room door.** Cause: Kemi.
Facts:
- Present: all twelve tenants, Pip. Everyone is wet.
- The afro-puff figure in the olive gown is backing away from Remi; her
  elbow is through a pane of the glazed door. The long-haired figure in
  the striped smock stands beside her.
- Remi holds a wedding ring out at the fingertips of his left hand, which
  is bare, towards the afro-puff figure.
- Johanne holds a necklace of clay beads out to the afro-puff figure in
  her left hand, the clasp undone, both ends hanging; a small clay tag on
  it carries a chilli stamp. On the table corner below it, two of the
  afro-puff figure's pots, each with the same chilli stamp. Her own neck
  is bare. The ring and the necklace are offered side by side; the
  afro-puff figure leans away from both.
- The finished olive scarf is round Johanne's neck, and Remi's right hand
  rests on her shoulder. The long-haired figure, a pace to her south, has
  the scarf's other end in his fist at his chest, pulled out taut from her
  neck; the end hanging from his fist has the knitted die on it.
- Layout: Remi stands at one corner of the table, Johanne at his right
  shoulder, the afro-puff figure across the corner from them.
- Bart stands in the garden doorway, tilting the scorched arch through it.
- Pip, in a foil blanket, holds out a plate of pancakes to Dev. Dev holds
  the mushroom jar lid. Jules stands between them.
- Margo at the head of the table, the notice slip face-down under her
  hand, turned to the arch. Mei beside her.
- Tamsin sits beside Dev. Saoirse stands behind Johanne. Ignacio is alone at
  the far end.
- The kitchen calendar, week 7 (see "The calendar"): seen through the
  glazed door, and read by going through into the kitchen.
Trap: answering by colour gives Theo. The scarf round Johanne's neck is the
end of something, not the start of something.

### Chapter 6: Move-out (week 9)

**13. Gatepost snapped, driveway.** Cause: Johanne.
Facts:
- Present: every tenant except Saoirse. Pip. Veto in a carrier.
- The estate car has reversed over a wardrobe lying in the drive and into
  the gatepost, which is snapped. Johanne is at the wheel in her cap,
  looking straight ahead. Nobody else is in a vehicle.
- Jules stands on the truck's tailgate, arms still out; the wardrobe has
  just come off it.
- Five vehicles, doors open:
  - Hatchback: boxes with leaf stickers; the house binder (gold star) on
    the dashboard.
  - Truck, the door now reading LINDQVIST & ABERNATHY WOODWORKS, the last
    two words in fresh paint: on the dashboard the sketchbook, open at a
    drawing of a staircase with measurements; the toolbox with the acorn sticker; a bicycle
    and the bike helmet with the rainbow sticker; a grey sleeping bag; the
    arch roped down.
  - Small car: a new jar belted into the back seat, mushroom sticker on
    the lid; the cat carrier's place marked by a skull sticker on the seat.
  - Estate car: the roller bag with the aeroplane sticker; a knitting bag
    with a yarn sticker; a climbing helmet with a flame sticker. Tucked in
    the sun visor, a photo-booth strip: the braid figure and the low-bun
    figure, kissing. Hanging from the mirror, a hospital shift rota with
    today ringed.
  - Camper van: the game screen with the die sticker in the back window;
    the potter's wheel with the chilli sticker.
- On the lawn, Dev presses a door key on a mushroom-sticker fob into
  Margo's hand. It is not a house key: see Ignacio, below. Tamsin's chin is on Dev's shoulder. Mei, in Margo's teal
  cardigan, holds Margo's other hand.
- Bart, by the truck, still wears his wedding ring.
- Kemi and Theo, in their own clothes, hold hands by the camper van.
- Remi stands alone by the estate car, knitting something new in pink.
- Ignacio in the front doorway in slippers, holding a mug in one hand and,
  in the other, a ring of eleven identical house keys, each on a plain
  numbered tag. Nothing of his is in any vehicle.
Trap: the wardrobe's owner put it there but did not hit it. Sharing a
vehicle is not a relationship, twice. Leaving in different vehicles is not
a breakup, once.

### Epilogue

**14. Drill holes, basement wall.** Cause: Ignacio.
Facts:
- Present: Ignacio.
- Ignacio drills a brass plate to the wall: BACKBEAT PROPERTIES LTD,
  REGISTERED OFFICE.
- On the desk: twelve deposit envelopes, each with an initial and
  surname and a pencilled deduction (every tenant is docked; the envelopes
  overlap so that only one note can be read). I. BELTRÁN's reads LESS FRONT HALL
  GOUGE.
- The inspector's instruction letter, signed in the same hand as the
  lessor's line on the lease.
- The house agreements poster, the same as the kitchen's: all nine rules
  readable, rule 7 among them.
- A desk tray labelled HOLD. In it, one sheet: NOTICE TO QUIT, M. OKAFOR,
  REASON FOR LEAVING: HIS TUESDAYS, dated week 6 and never countersigned.
  He sat on it, betting the arch would save his house.

### Closing questions

| Question on the form | Answer | Rests on |
|---|---|---|
| Lessor or lessor's agent resident at the property | I. Beltrán | 9 (BACKBEAT), 11 (card), 14 |
| Unauthorised occupant (a box for a likeness: a sketch only, as the occupant has no lease name) | Pip's sketch | 2, 4 |
| ...admitted by (the second part of the same entry) | J. Abernathy | 1, 2, 4 |
| Tenants in breach of house agreement 7 (two) | T. Vale, S. Quinn | Schedule C lines 6 and 7, and the answer above |

## Answer key

Causes: 1 Ignacio, 2 Bart, G1 Theo, G2 pet, 3 Dev, 4 guest, 5 Tamsin, 6 pet,
7 Mei, 8 Margo, 9 Saoirse, 10 guest, 10a Remi, 11 Jules, 12 Kemi, 13 Johanne,
14 Ignacio. "Fair wear and tear" is never correct. Ignacio causes two; every
other tenant causes exactly one.

## Intended inferences

Things the player is meant to conclude without being shown outright. The
solver treats each as a named rule, and should need nothing beyond these
and the Facts.

Identity:
- The banner names the person everyone is turned towards, and that person
  moved in on the day of chapter 1.
- A sticker on something a person holds as their own, wears, plays or is
  packing is that person's sticker. A sticker on something being held out
  to someone else marks who made or owns it, not who is holding it.
- A character sheet in front of a seated player is that player's. The
  person behind the game screen is the one the roster calls DM.
- A name badge names the person wearing it.
- A name painted over a room's door names who lives in that room.
- Post lying at a room's door is addressed to someone who lives in that
  room. A room with one person's kit set up in it, and one name on its
  post and its poster, is that one person's room.
  (Not a rule, a note on how post is drawn: a small untidy pile of real
  size, plain envelopes underneath and the named piece on top, its name
  typed on a pale label or on the envelope. Some piles also hold junk
  mail addressed THE OCCUPIER or TO THE HOUSEHOLDER: it names nobody, is
  never the top piece of a pile whose name is a clue, and puts no one in
  a room. One letter in the Adeyemis' pile (8) is addressed R. OYELARAN,
  the surname struck through and ADEYEMI typed under it: post
  redirected after a marriage, the same person as the lease's R. Adeyemi.
  It is colour only; no deduction needs it, and it is not a thirteenth
  name.)
- A letter from an airline's crew office is for the one person in that
  airline's uniform. (Post and ID cards are printed by outside bodies:
  they carry words, never a house sticker.)
- A parcel's printed sender says what is in it. Clay on the arms means the potter;
  knitting in the hands means the knitter.
- The person who made the arch is the B of its two initials, and is
  kneeling to the other.
- Thirteen faces and twelve lease lines: the one who hides in a wardrobe
  and appears on no rota, roster or calendar is not a tenant.

Schedule C:
- Two stickers side by side on a calendar day are a declared couple. Two
  single entries on one day are not a declared couple, whatever else
  they may be.
- A framed wedding photograph means married. A declared couple with no
  wedding photograph anywhere in the house are partners.
- Two people kissing who are never side by side on the calendar are
  in secret (`undeclared` in the solver).
- A line needs evidence: a calendar pair or a kiss. With neither, there
  is no line, however it looks.
- An ending is one frozen act from the "how" list, done by one person to
  a partner or to that partner's things. The one doing it ended it.
  Something held out towards a person is being handed to them.
  Belongings kicked or pushed out of a room towards a person are being
  given back to that person. Something one person made, put out of
  another's room, is going back to the one whose mark is burnt into it.
- A mattress dragged out of a shared bedroom ends it with the other
  person whose post lies at that bedroom's door.
- A gift is "meant for" the person it was measured against, not the
  person who ends up with it.
- Every ending is shown. A couple with no ending act is continuing; at
  move-out each such couple is touching, or passing a key, or keeping
  the other's photograph.
- Standing close, sharing a vehicle, or being handed something that was
  made for someone else is not evidence of a relationship.

Households and closing:
- Stickered belongings in a vehicle mean that person is leaving in it.
  The person with nothing in any vehicle is not leaving.
- Furniture carried into the newcomer's room on the day they move in is
  the newcomer's. Whoever owns the hiding place, and holds it shut,
  admitted the person inside it.
- The company on the instruction letter, the card, the plate and the
  tutor book is one company, and the person with all four runs it.

## Where the trickiness is

- The central belief is false and is never corrected in words. The form
  never asks about it. The player draws the line themselves, and the
  sheet will not stamp until they rub it out.
- The real affair has been on the calendar since its first page in the same shape
  as the false one.
- Each Schedule C line needs parts from different chapters: existence
  from one calendar week, kind from a photograph, the ending from one
  frozen act.
- The "how" list has three decoys. A door kicked in (9) and a door off
  its hinges (10a) are damage the player watches happen, and the list has
  no line for either: damage to the house is never how something ended.
  (Draft 6 had "kicked a door in" on the list as a fourth decoy; it made
  9 look like two candidate methods for one ending, and was taken off.)
- Two non-relationships that look like relationships, and one
  relationship that looks ended and is not.
- One hub (stickers) with no key; most lease lines take two or three steps.
- One tenant never named anywhere before the epilogue.
- Four vantage-only facts: 2 (wardrobe), G1 (handprint), 6 (plank and
  sketchbook), 9 (carving).
- Chapter 3 is seen out of clock order.
- After 10a, colour stops identifying two people, and one of them causes
  the next damage item.
- Ownership is not agency: the wardrobe (1, 13), the truck (11), the jar
  (3).

## Changes from draft 5

- Schedule C is a web the player draws. No pre-printed row, no "no such
  relationship" option, no stated number of lines.
- Schedule C confirms three complete lines at a time, and stamps only
  when exact.
- The calendar is a week to view, seen three times, never crossed out,
  and there is no next-month page.
- Line 7 ends with a sticker taken back; "kicked a door in" is now a
  decoy. Line 10's ring is being held out. Line 9's necklace is being held
  out.
- Continuing relationships have something to see at move-out: a key, a
  photo strip, held hands.
- Jules carries the sketchbook from chapter 1; the low vantage in 6 and
  the unveiling in 10 both show the arch drawing.
- Margo keeps the phone from Bart (7, 8). Bart has the ring box in his
  pocket in 8.
- The basement window in 6 has a frosted lower pane with a missing corner.
- Item 13 is now a snapped gatepost, caused by Johanne.
- Belongings in vehicles all carry stickers. Kemi's clay, Pip's hoodie,
  Ignacio's vest and the shelf's maker are in the Facts.
- Every reading the draft 5 solver needed is now a listed inference.

## Open problems

- The solver forces 113 of 114 answers from the listed inferences. The
  last (E2) needed "a name over a door names who lives there", now
  listed above; re-run to confirm.
- Decided: the lease confirms in fours (blind guessing at random now
  takes about 490 submissions, up from 69) and section D confirms only
  as a whole (blind guessing was about 11 submissions; it is now half
  the 4.2 million ways to group twelve people). Neither costs an honest
  player anything.
- Schedule C is safe from blind guessing (about 97,000 submissions).
- The lease rests on single facts in two places: S. Quinn on the name
  badge alone (9), and J. Brandt on the airline's envelope (1) and the
  airline uniform (G2).
- The relationship web is cramped at sidebar width in the mockup.
- "Casual" as a fourth kind was suggested and left out for now; nothing
  in the plot needs it.
- Margo moves on the same night she tells Mei, which can read as
  opportunism.
- The landlord reveal changes little for the others beyond lines 6 and 7.
- Tamsin still has no beat of her own beyond the flowerbed.
- Art: about 115 posed figures across 17 moments, twelve reference sheets,
  two wedding photographs, three calendar pages. A first slice is chapters
  1 to 3: seven moments, about 35 figures.


### Epilogue desk staging

The twelve refunds use windowed envelopes with BACKBEAT PROPERTIES LTD as sender and the existing twelve names in their address windows. Two overlapping rows cover all but the tops of eleven pencilled deductions. These covered marks are strokes, never encoded damage words. I. BELTRÁN is last and fully exposed with LESS FRONT HALL GOUGE in pencil and a pencil lying on the envelope; a cheque book covers the other row's final deduction. Inspection must retain the physical occlusion.
