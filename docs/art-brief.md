# Art brief for image generation (for design draft 3)

Working notes for generating the art with an image model (ChatGPT). Work
through it top to bottom: the sections are in the order the images should be
made. Each section lists what to generate, the prompt to use, and what to
check before accepting a result.

The cast, the style and the props can be generated without knowing the
plot. The sections on the clothes swap, the scarf and the pose list give
parts of the solution away and are marked.

## What the game needs

The house is simple 3D built in code: rooms, walls, floors and furniture
are flat-coloured boxes and are not drawn. Everything drawn is a flat
paper-theatre cutout (a "card") standing in that space. The assets are:

1. Reference sheets: one per person, plus Pip, Veto and the firefighter.
2. Pose cutouts: one card per person per moment, in a fixed facing.
3. Identity props: calendar stickers, character sheets and roster, food-label
   tape, post, the crew tag, the hospital badge, the ledger.
4. Scene props: small objects the scenes need (a griddle, a spade, a jar).
5. Notebook sketches: one head-and-shoulders drawing per face, uncaptioned.

All lettering is added afterwards, in an editor or in code (see "Readable
props").

## Style, to paste at the top of every prompt

> Cut-paper gouache illustration. Flat shapes with slightly uneven hand-cut
> edges, visible paper grain, no outlines, no gradients, no shading beyond
> one darker flat tone per colour. Limited palette: warm cream paper
> (#FBF6EC), ink brown (#1F1B16), and one signature colour per character,
> with that character's garment pattern. Faces are minimal: two dots and a
> simple mouth, expression carried by posture. Adult proportions, about
> seven heads tall. Full figure, feet included, standing on nothing. Plain
> transparent background, no ground shadow, no text, no border.
> Orthographic view, eye level, no perspective distortion.

Deliberately not: pixel art, 1-bit dithering, monochrome, photorealism,
anime, 3D render.

For props, drop the sentences about faces, proportions and feet.

## Technical requirements

- Transparent PNG, figure tightly cropped, about 1024 px tall for a
  standing adult. If the model returns a background, remove it in an editor.
- Same scale for everyone: generate each person on a sheet with a height
  bar, then crop. Relative heights are in the cast table. Feet sit on the
  bottom edge of the crop, so every card can be placed on the floor at the
  same baseline.
- Seated poses sit on nothing at a standard seat height: hips at 26% of
  the person's standing height from the floor. The chair is a box in code.
- Every character must be recognisable as a black silhouette alone, from
  the front, the back and in profile. Check this before accepting a sheet.
- The signature colour is on the largest garment in every pose, including
  pyjamas and work clothes, and always carries that person's pattern (see
  below). It is how players track a person across scenes.
- Draw every "never without" item where it can be seen from the side the
  card is drawn on, so it survives mirroring (see "Facing").
- Nothing that carries lettering (badge, tag, sheets, labels) is drawn with
  text. It is drawn blank and the text is added as a separate decal, so it
  is not reversed when a card is mirrored.

## Cast

Generate a reference sheet for each person first, approve it, then attach
it to every later pose prompt for that person.

Heights are relative to Margo (100). Ages and skin tones are inventions and
can be changed, but keep them fixed once a sheet is approved.

### The twelve tenants

| Name | Pronoun | Height, build | Colour (hex) | Fixed features | Never without |
|---|---|---|---|---|---|
| Margo | she | 100, tallest | Teal #1B6B72 | Dark brown skin, fifties. Teal-and-cream zigzag headwrap, knee-length open cardigan, reading glasses on a neck chain | The glasses chain |
| Bart | he | 96, widest | Rust #8C3B1B | Pale, fifties, full grey-blond beard, bib overalls, rolled shirtsleeves | Pencil behind the visible ear |
| Dev | he | 88 (95 to the top of the bun), medium | Mustard #CC9416 | Brown skin, thirties, hair in a top bun, round wire glasses, apron over a cream tee | Flour on the apron |
| Kemi | she | 94 (102 to the top of the puff), tall, straight-backed | Black-and-cream stripes, ink #1F1B16 and cream #EFE3C8 | Dark brown skin, thirties, tall afro puff, loose striped smock to mid-thigh | Clay to the elbows: both forearms dull terracotta-grey |
| Remi | he | 85, round | Pink #F0A3C0 | Dark brown skin, thirties, cycling cap, buttoned cardigan | Knitting needles and the scarf (see "Remi's scarf") |
| Tamsin | she | 84, compact | Violet #7B57B8 | Pale, thirties, bleached buzzcut, full tattoo sleeves in flat ink-brown (abstract shapes only), loose band tee | The sleeves, even in pyjamas |
| Nacho | he | 98, lanky | Navy #1D2A50 | Tan skin, late twenties, shaggy black hair, sleeveless denim vest | Headphones round the neck; drumsticks in the back pocket |
| Fitz | he | 87, slight | Olive #585A20 | Light olive skin, thirties, long dark hair past the shoulders, floor-length dressing gown worn open like a cloak | Dice bag on a cord at the hip |
| Saoirse | she | 90, athletic | Red #D63B3B | Freckled, pale, thirties, auburn braid to the waist; scrubs or climbing trousers and top | The braid |
| Hanne | she | 92, upright | Sky blue #93C6EE | Pale, forties, blonde hair in a low bun, airline uniform jacket and skirt, small cap, neck scarf | Roller bag |
| Wen | she | 76, shortest | Green #3E9A4A | East Asian, twenties, chin-length bob, jumper three sizes too big, sleeves over the hands | A plant when her hands are free |
| Jules | they | 84, slight | Yellow #F6D93F | Light brown skin, twenties, curly hair, raincoat to mid-thigh with a hood, tote bag | Bike helmet (cream), on the head or clipped to the tote |

### Not on the lease

| Name | Pronoun | Height, build | Colour (hex) | Fixed features | Never without |
|---|---|---|---|---|---|
| Pip | he | 82, skinny teenager | Grey #8E8C88 | Jules's younger brother, late teens, same skin and curls as Jules, grey hoodie, grey socks, no shoes indoors | Grey socks; something to eat in one hand |
| Veto | he | 24 at the shoulder (knee-high) | Ink brown #1F1B16 | Lean black cat, permanently unimpressed | One torn ear (a notch out of the left ear; draw it on the visible side) |
| Firefighter | she | 94, broad in turnout gear | Charcoal #3B3833 | Turnout coat and trousers with two cream reflective bands, white helmet, boots | The white helmet (Pip wears it, borrowed, in moment 12) |

Pip's grey and the firefighter's charcoal are deliberately not signature
colours: neither is on the lease.

### Telling the twelve apart without colour

Twelve hues cannot all be told apart by players with colour-vision
deficiency, so each colour is paired with a pattern or a silhouette feature
that does the work on its own. The pattern is on the signature garment in
every pose.

| Name | Colour | Lightness (approx. L*) | Pattern on the signature garment | Silhouette feature |
|---|---|---|---|---|
| Margo | Teal | 41 | Thin cream vertical ribs on the cardigan | Tallest; headwrap; cardigan to the knee |
| Bart | Rust | 35 | None: the only plain garment. Two large brass buttons on the bib | Widest; beard; square bib |
| Dev | Mustard | 65 | Gingham check in the darker tone on the apron | Top bun |
| Kemi | Ink and cream | stripes | Wide horizontal stripes, ink and cream, equal width | Afro puff, tallest head shape in the house |
| Remi | Pink | 75 | Polka dots in the darker tone (#B5577B) on the cardigan | Round body; cycling cap; scarf |
| Tamsin | Violet | 45 | One large cream chest print on the tee: a circle crossed by three wavy lines (an invented band logo, no lettering) | Buzzcut: the smallest head outline |
| Nacho | Navy | 17 | Cream double topstitching along the vest's seams and pockets | Lanky; headphones; sleeveless arms |
| Fitz | Olive | 37 | Wide cream border on the gown's lapels, cuffs and hem | Gown to the floor; long hair |
| Saoirse | Red | 49 | Thin cream piping round the neckline, cuffs and hems | Braid to the waist |
| Hanne | Sky blue | 78 | Diagonal sky-and-cream stripes on the neck scarf; one row of brass buttons | Cap; roller bag |
| Wen | Green | 57 | Cream zigzag band across the chest of the jumper | Shortest; bob; oversized jumper |
| Jules | Yellow | 87 | A row of large ink-brown toggle buttons down the raincoat | Bike helmet |

Confusable pairs, and how they are separated:

- Rust, red and pink (red-green deficiency): pushed apart in lightness
  (35, 49, 75), plus plain / piping / dots, plus beard and bib / braid / cap.
- Teal, sky blue and green (red-green and blue-yellow deficiency): pushed
  apart in lightness (41, 78, 57), plus vertical ribs / diagonal scarf
  stripes / zigzag band.
- Olive, mustard and yellow: pushed apart in lightness (37, 65, 87), plus
  gown border / gingham / toggles.
- Rust and olive: the worst remaining pair. Both are dark and read as the
  same brown to red-green deficient players, at nearly the same lightness.
  They are separated by shape: Bart's wide square bib against Fitz's
  floor-length gown with its cream border. Do not change either silhouette.
- Navy and violet (violet reads as blue to some players): lightness 17
  against 45, plus topstitching against the large chest print.
- Pink and sky blue (both read as pale grey-blue to some players): dots
  against diagonal stripes, and Remi's round shape against Hanne's upright
  one with the bag.

Before generating poses, check the twelve approved reference sheets side by
side three ways: in greyscale, through a colour-blindness simulator (Chrome
DevTools, Rendering panel, "Emulate vision deficiencies", covers the three
common types), and as black silhouettes. Every person must be
identifiable in all three.

Two rules to keep the puzzle intact:

- No clothing pattern, tattoo, logo or badge may use any of the twelve
  calendar sticker shapes (star, acorn, mushroom, chilli, ball of yarn,
  skull, lightning bolt, twenty-sided die, flame, aeroplane, leaf,
  rainbow). In particular: no skulls in Tamsin's tattoos or tee, no
  aeroplane or wings badge on Hanne's uniform. Objects a person naturally
  carries (Wen's plants, Remi's yarn, Fitz's dice) are fine; the design
  uses those as hints.
- Props and furniture never use a signature colour unless they belong to
  that person. Margo's rubber gloves, the house binder and Jules's helmet
  are cream or ink, not yellow.

### Reference sheet prompt template

> [STYLE BLOCK]
> Character reference sheet for one person, three full-length views side by
> side: front, back, and right profile (exactly side-on, facing right).
> Neutral standing pose, arms relaxed. [FIXED FEATURES]. Largest garment
> in [COLOUR NAME, HEX] with [PATTERN]. Always has [NEVER WITHOUT]. A thin
> height bar on the left edge.

For Veto: front, back and right profile, standing on four legs, the torn
ear on the left ear (visible in the right profile once mirrored, see below).

## Facing

Cards do not turn to face the camera. Each card is placed with a fixed
direction in the scene, and in several moments (G2, 6, 7, 10, 12) the clue
is who is turned towards whom. A card can be drawn in one of five views:

| View | What the player sees from the other side of the card | Images per pose |
|---|---|---|
| Right profile | The same figure, now facing left: still facing the same way in the room | 1 (mirror it) |
| Left profile | Same as above; just a mirrored right profile | 0 (never draw it) |
| Front | The back view | 2 (front + matched back) |
| Back | The front view | 0 (the other half of a front/back pair) |
| Three-quarter | The opposite three-quarter back | 2, and hard to match |

The rules that follow from this:

- **Profile is the default, and the cheapest set that still carries gaze.**
  One image per pose. Always draw right profile; the engine mirrors it for
  the other side of the card, and the figure still faces the same direction
  in the room. Use it for every figure who is turned towards another person
  or object.
- **Front/back pairs** are for figures who face into or away from the main
  vantage, figures seated round a table (seen from across it and from
  behind their chairs), and figures whose front carries a clue (a badge, an
  open binder). The back must be the exact horizontal mirror of the front's
  outline, because it is the same piece of paper seen from behind.
- **Three-quarter views: none in the first slice.** Use one only when a
  figure must read as turned towards someone from a vantage that sees a
  profile card edge-on. If you do, the back three-quarter is made by the
  same mirror-and-repaint method below.
- A card is unreadable edge-on. Choose each card's view by the vantage that
  carries its clue, not by the vantage the player starts at.

How to make a matched back view:

1. Generate and approve the front.
2. In an editor, flip it horizontally and fill the whole shape with flat
   mid-grey. This is the back's outline.
3. Give ChatGPT the grey silhouette and the reference sheet: "Paint the back
   view of this character inside this exact silhouette. Do not change the
   outline. Hair covers the head; no face."
4. Clip the result to the grey silhouette in the editor so the outline is
   exact, and overlay it on the flipped front to check.

Mirroring a profile reverses handed details. Draw handed items (Bart's
pencil, Veto's torn ear, the dice bag, the crew tag) on the side facing the
viewer, so they stay visible on both sides; nobody will notice which ear.

### Pose prompt templates

Profile:

> [STYLE BLOCK]
> Same character as the attached reference sheet, same clothes, colours and
> pattern. Seen exactly side-on, facing right. Pose: [POSE]. Frozen
> mid-action, like a single film frame.

Front (the back is made afterwards from it):

> [STYLE BLOCK]
> Same character as the attached reference sheet, same clothes, colours and
> pattern. Seen from directly in front. Pose: [POSE]. Frozen mid-action,
> like a single film frame.

Write poses as body positions, not as story: "leaning back, right arm fully
extended after throwing, weight on the front foot", not "furious at her
husband". The model draws posture better than motive, and it keeps the
prompts free of spoilers.

## Identity props

The design has no house-wide marking system, only several small ones. The
ones that need art are below. Generate them blank; lettering comes later.

### Calendar stickers (one sheet)

Twelve stickers on one sheet so they match: star, acorn, mushroom, chilli,
ball of yarn, skull, lightning bolt, twenty-sided die, flame, aeroplane,
leaf, rainbow. They appear on the kitchen calendar and on one or two
personal items each (the starter jar lid, a box, a stack of moving boxes).

They must not be in signature colours: there is no key to the stickers
anywhere, and a sticker coloured like its owner would be one. Natural
colours would also leak some (acorn brown near Bart's rust, flame near
Saoirse's red, leaf near Wen's green). Draw all twelve as ink-brown
die-cut shapes with a thin cream border. The design calls the star "gold";
if you want it gold, use a dull foil gold (#B89B4E) and check it against
Dev's mustard first.

> [STYLE BLOCK, minus the figure sentences]
> A sheet of twelve die-cut stickers in a 4 by 3 grid, each a single flat
> ink-brown paper shape with a thin cream border, simplified to the fewest
> shapes that still read: star, acorn, mushroom, chilli, ball of yarn,
> skull, lightning bolt, twenty-sided die, flame, aeroplane, leaf, rainbow.
> Same size, evenly spaced, front-on.

Shrink each to 24 px in the editor before accepting. Pairs likely to be
confused at that size, and what to exaggerate:

- Flame, leaf, chilli (all teardrops): flame with three separate tongues,
  leaf with a centre vein and a stalk, chilli curved like a hook with a
  stem cap.
- Acorn and mushroom: acorn pointed at the bottom with a cross-hatched cup;
  mushroom a wide dome with three spots on a thick stem.
- Skull and ball of yarn (both round): skull with two big eye holes and a
  jaw step; yarn with crossing wound lines and a loose tail.
- Star and twenty-sided die: die drawn as a hexagon with an inner
  triangle, no spikes.
- Rainbow in one colour: three concentric arcs with gaps between them.

### Character sheets and roster (game night)

- Character sheet: one blank sheet of paper, portrait, with a large empty
  heading band at the top for the character name and some ink doodles of
  dice and swords below. The name is read from behind the player's chair,
  so the heading band must take up a quarter of the sheet. One image,
  reused six times.
- Party roster: a lined sheet stuck to the fridge with a strip of tape, a
  two-column table with six rows, and a blank line at the bottom for the
  signature. One image.
- Game screen: a folded three-panel cardboard screen, plain, with dragon
  and castle doodles. One image.

### Food-label tape

Strips of beige masking tape (#E3D3AE) with torn ends, in three lengths
(for two-, four- and five-letter names). One sheet. The names are written on
in code in a marker hand.

### Post

One sheet: a long envelope, a square envelope, a padded envelope, a small
parcel with a blank label, a bundle of envelopes with a rubber band. Piles
are assembled in code; H. BRANDT's pile in moment 1 is the biggest and
should include several parcels.

### Crew tag

An airline crew luggage tag on a short strap, clipped to the handle of
Hanne's roller bag: a cream card window in a sky-blue frame. Blank. It must
be large enough to read from the hall doorway at game-scene distance.

### Hospital badge

A clip-on ID card on a short reel, worn on the chest of the scrubs: a small
square portrait of Saoirse in the same flat style, and a blank space for the
name. One image.

### Ledger

The house binder (cream cover, ring-bound) and one open double page of the
rent ledger: surname rows down the left, monthly columns across. Draw the
binder only; the page is best drawn in code from the puzzle data, with
marker ticks as thick ink strokes and pencil ticks as thin grey strokes
(Abernathy's row is pencil).

### Notebook sketches

One head-and-shoulders drawing per face, front view, same style, for the
twelve tenants and Pip. Uncaptioned. Do these after the reference sheets,
from them.

---

SPOILERS from here on: the swap, the scarf and the pose list give parts of
the solution away.

## The clothes swap

From moment 10a, Kemi and Fitz have swapped outer layers: Kemi wears Fitz's
olive dressing gown and Fitz wears Kemi's striped smock. This holds for
10a, 11 and 12. Colour now points at the wrong person, on purpose; hair,
height and build must still identify them.

Generate two extra reference sheets (front, back, right profile) for this:

- **Kemi in the gown.** Afro puff, clay-grey forearms, her height. The gown
  is too short for her: it ends at mid-shin, showing ankles and the cream
  border well above the floor, and the sleeves stop short of her wrists so
  the clay shows. Under it, a plain cream top and ink trousers.
- **Fitz in the smock.** Long hair loose over the stripes, his dice bag
  still at his hip, his height. The smock is too big for him: it hangs to
  his knees and the sleeves cover his hands. Under it, a plain cream tee
  and ink trousers.

Check them side by side with the normal sheets as black silhouettes: the
puff against the long hair, and Kemi a head-top clearly above Fitz, must
read before anyone looks at colour. In moment 13 both are back in their
own clothes (the design does not say; see the end of this file).

## Remi's scarf

The scarf is a clock: it is longer every time Remi is seen across the
weeks. Draw it cream, with a pink (#F0A3C0) band knitted in every
forearm-length, so the length can be counted. Until moment 12 it hangs from
the needles. It is a separate cutout layered on Remi's card, so one pose can
take different lengths.

| Moment | Week | Design says | Draw |
|---|---|---|---|
| 1 | 0 | A few rows long | A hand-width of knitting under the needles; no band yet |
| G1 | 2 | A forearm long | One forearm-length, ending at the first band |
| G2 | 2, seconds later | Not stated | Same as G1 (same cutout) |
| 8 | 5 | Reaches the floor | From the needles at his chest to the floor and pooling slightly: about four bands |
| 10 | 7 | Trailing behind him | About one and a half times his height, lying on the ground behind him: about eight bands |
| 10a | 7, minutes later | Not stated; needles still in his fist | Same as 10 |
| 11 | 7, same night | Not stated | Same as 10 |
| 12 | 7, same night | Finished; wound round Hanne's neck over her uniform scarf | Cast off, no needles, tasselled ends: about nine bands, two loops round her neck, ends to her knees |
| 13 | 9 | Not stated | Finished length, worn by Hanne in the driving seat |

## Pose list for the first playable slice

SPOILER WARNING: these poses describe what happens in chapters 1 to 3.

Moments 1, 2, G1, G2, 3, 4 and 5. One line per figure per moment, as body
position and facing. P is a right-profile card (one image); F/B is a
front/back pair (two images). "Reuse" marks a card that can be the same
image as the previous moment. Lines marked "invented" fill in people the
design lists as present but does not describe.

### 1. Front hall (11 figures; Pip is only a grey sock caught in the wardrobe door)

| Figure | View, facing | Pose |
|---|---|---|
| Bart | P, towards the pantry room | Walking forward, knees bent, torso pitched forward, both arms reaching back behind his hips gripping the wardrobe's front edge, head down, shoulders hunched |
| Nacho | P, towards the pantry room | Stumbling: front knee buckling towards the floor, back leg trailing, torso twisted towards the wall, both hands braced under the wardrobe's rear corner at shoulder height, head thrown back |
| Jules | P, towards the carriers | Standing, helmet on, one arm fully extended pointing past them, other hand raised palm-out |
| Dev | P, same way as Jules, half a step behind | Standing, near arm across Jules's shoulders, other hand in his pocket, chin up |
| Margo | F/B, into the hall | Standing tall, binder open in both hands at chest height, glasses on, head tipped down to read |
| Remi | P, down the stairs | Sitting on a step, knees together and raised, needles at chest height; scarf: a few rows |
| Kemi | F/B, into the hall, at one end | Standing, arms folded high, weight on one hip |
| Fitz | F/B, into the hall, at the other end | Leaning back against the wall, one foot flat on it behind him, gown hanging open, dice bag dangling from one hand |
| Tamsin (invented) | P, towards the stairs | Walking, a cardboard box on one hip under one arm |
| Saoirse (invented) | P, up the stairs | One foot on the bottom step, coil of rope over one shoulder, a box in both arms |
| Wen (invented) | F/B, into the hall | Standing, hugging a potted plant as tall as her torso, peering round one side of it |

### 2. Pantry room (2 figures and one prop)

| Figure | View, facing | Pose |
|---|---|---|
| Bart | P, towards the door frame | Kneeling on one knee, left hand bracing the frame, right arm drawn back at the end of a saw stroke, handsaw in hand |
| Jules | P, towards Bart | Standing side-on, one arm straight out with the palm flat on the wardrobe door, other hand gripping the tote strap, body leaning into the door, helmet on |
| Sleeping bag (prop) | Front, seen from inside the room through the wardrobe's back | A bundled sleeping bag with a grey hood showing at the top, no face; a torch beside it |

### G1. Dining room, game night (7 figures)

| Figure | View, facing | Pose |
|---|---|---|
| Fitz | F/B, towards the players | Standing on his chair seat, knees slightly bent, both arms flung up and out, head thrown back, gown flying open with the hem swept up over one arm towards the ceiling (the hem round the lamp can be a separate piece) |
| Kemi | P, towards Fitz's chair | Seated sideways on her chair at the corner next to Fitz, leaning back, arms folded, one leg stretched straight out with the foot resting on the seat of Fitz's chair. This card carries the low-vantage clue: place it so the low vantage at the table end sees it side-on, or redraw as a three-quarter if that vantage is on the table's axis |
| Remi | F/B, towards the table centre | Seated upright, knitting at chest height; scarf: one forearm, draped over the table edge |
| Tamsin | F/B, towards the table centre | Seated, leaning back, both hands braced on the table edge, elbows locked, head tilted up |
| Dev | F/B, towards the table centre | Seated, leaning back, head tipped up, a pencil in one raised hand |
| Jules | F/B, towards the table centre | Seated, leaning back, both palms raised at shoulder height, helmet on |
| Wen | F/B, towards the table centre | Seated, shoulders hunched, sleeves over her hands, hands clasped under her chin, looking up |

The seated players are F/B because their character sheets are read from
behind their chairs: each must be identifiable from the back by hair and
headgear alone (cap, buzzcut, bun, helmet, bob).

### G2. Same room, seconds later (9 figures)

| Figure | View, facing | Pose |
|---|---|---|
| Fitz | F/B, towards the table | Crouched on his chair seat, both hands reaching down towards the table, gown fallen back to the floor |
| Kemi | P, towards the hall doorway (Hanne) | Standing a full pace from Fitz's chair, arms at her sides, chin raised, weight on the back foot |
| Remi | P, towards Fitz | Seated, torso twisted round to Fitz, needles frozen mid-stitch at chest height; scarf: same as G1 |
| Hanne | F/B, into the room | Standing in the doorway, roller bag handle in one hand behind her (crew tag on the handle), other hand halfway to lifting her cap off |
| Veto | P, away from the lamp | Full-stretch running leap, tail straight out, ears flat |
| Tamsin | Reuse G1 | |
| Dev | Reuse G1 | |
| Jules | Reuse G1 | |
| Wen | Reuse G1 | |

### 3. Kitchen, 3:10 (2 figures)

| Figure | View, facing | Pose |
|---|---|---|
| Pip | P, towards the counter | Standing in hoodie and grey socks, hood down, right arm raised with a spatula mid-flip, left hand holding a pancake at his mouth with a bite out of it |
| Jules | F/B, into the kitchen towards Pip | Standing in the doorway, both hands pressed flat over the mouth, elbows up, knees locked; helmet clipped to the tote |

### 4. Kitchen, 6:40 (3 figures)

| Figure | View, facing | Pose |
|---|---|---|
| Dev | F/B, into the kitchen | Standing, head bowed looking at his feet, arms hanging slightly away from his sides, palms open, fingers spread |
| Margo | P, towards the counter, behind Dev | Standing, cream rubber gloves, spray bottle raised at shoulder height in one hand and aimed forward, other hand on hip |
| Veto | P, towards the fruit bowl | Sitting upright on the counter, one forepaw raised; paws white with flour (paint the paw tips cream on a copy of the card) |

### 5. Garden, 8:15, raining (3 figures)

| Figure | View, facing | Pose |
|---|---|---|
| Tamsin | P, towards Dev | Standing, one foot on the shoulder of a spade planted in the soil, one hand on the spade handle, the other arm extended up and forward holding an open umbrella over Dev; her own head uncovered |
| Dev | Reuse 4 (F/B) | Same pose reads as standing over the hole |
| Wen | F/B, out of the sunroom window towards the garden | Standing, both palms flat on the glass at head height, face close to the glass (only the upper half shows through the window, but draw the full figure) |

### Count for the slice

37 figure placements, 32 unique poses (G2 reuses four, moment 5 reuses
one). 17 are profiles (17 images) and 15 are front/back pairs (30 images),
plus the sleeping-bag prop: about 48 accepted images.

Scene props for the slice (blank, one sheet per moment where possible): the
WELCOME JULES banner, the house binder, a handsaw, a torch, the pendant
lamp, the game screen, character sheets, a candle, a map, a cardboard box,
a coil of rope, a griddle, a pancake stack as tall as an arm, a spatula, the
starter jar (whole, and in pieces) with its lid, a spray bottle, a fruit
bowl, a flour sack, a spade, an umbrella, a lolly stick with a mushroom
drawn on it, a seed tray. The wardrobe, table, chairs and counter are boxes
in code.

## Readable props

Text on props is how the game gives out names, so it has to be exact and
legible. Image models are unreliable at lettering. Generate every one of
these blank and add the lettering in an editor, or draw it in code. Clocks
are lettering too.

Fixtures, visible wherever their room is shown:

| Object | Where | Exact text |
|---|---|---|
| Lease | Clipboard; the binder in 1 | M. Okafor, B. Lindqvist, D. Raghunathan, K. Adeyemi, R. Adeyemi, T. Vale, I. Beltrán, F. Marchetti, S. Quinn, H. Brandt, W. Zhao, J. Abernathy, in that order, and the lessor's looped countersignature |
| Chore wheel | Kitchen | M B D K R T N F S H W J |
| Food labels | Fridge, shelves | MARGS, BEAR, DEV, KEMI, REMI, TAZ, NACH, FITZ, SQ, HANNE, WEN, JULES |
| Rent ledger | House binder | Surname rows and monthly ticks; Abernathy's ticks in pencil |
| Calendar | Kitchen | Sticker entries per day; captions as below in 7 |

By moment:

| Moment | Object | Exact text |
|---|---|---|
| 1 | Banner, hand-painted | WELCOME JULES |
| 1 | Post, biggest pile at the foot of the stairs | H. BRANDT |
| G1 | Character sheets, six | One character name each (not given in the design) |
| G1 | Roster on the fridge | Character name against nickname for six players, signed DM: FITZ |
| G2 | Crew tag | H. BRANDT, CABIN CREW |
| 3 | Oven clock | 3:10 |
| 4 | Oven clock | 6:40 |
| 4 | Flour sack | D. RAGHUNATHAN |
| 5 | Clock, through the window | 8:15 |
| 6 | Rent ledger, binder splayed open | As fixture above |
| 7 | Calendar, every Tuesday | TIMBER YARD (with the acorn), LIFE DRAWING (with the rainbow) |
| 7 | Calendar, every Thursday | GAME PREP (with the die), KILN (with the chilli) |
| 8 | Post outside the sunroom | W. ZHAO |
| 8 | Post outside another door, one pile | K. ADEYEMI, R. ADEYEMI |
| 9 | Wall clock | 7:05 |
| 9 | Hospital badge | S. QUINN RN |
| 9 | Gig poster on the door | IGNACIO BELTRÁN TRIO |
| 9 | Tutor book on the music stand | PARADIDDLES |
| 9 | Carving, seen from behind the sheet | & B, XX |
| 10 | The arch, carved | M & B, XX YEARS |
| 10 | Envelope in Margo's hand | PARADIDDLE PROPERTIES LTD, with a stamp: NOTICE RECEIVED |
| 10 | Cue card on the roof | LIGHT WHEN SHE SAYS YES |
| 11 | Truck door | LINDQVIST JOINERY |
| 11 | Business card Nacho hands over | Not given in the design |
| 12 | Envelope, face-down | None visible |
| 14 | Brass plate | PARADIDDLE PROPERTIES LTD, REGISTERED OFFICE |
| 14 | Deposit envelopes, twelve | A pencilled deduction on each; Nacho's reads: less front hall gouge |
| 14 | Instruction letter | Signed with the same looped signature as the lease |
| 14 | House agreements, pinned up | Rule 7: NOBODY DATES THE LANDLORD |

The carved letters (9, 10) can be cut into a flat card as shapes rather than
added as text; check them at the vantage distance.

## Order of work

| Stage | What | Accepted images | Expect to generate |
|---|---|---|---|
| 1 | Style test: Margo's reference sheet. Adjust the style block until it is right, then freeze it | 1 | 5 |
| 2 | The other eleven tenants, Pip and Veto as reference sheets | 13 | 30 |
| 3 | Line-up checks: silhouette, greyscale, colour-blindness simulation. Fix hex values or patterns and regenerate the failures | 0 to 3 | 5 |
| 4 | Sticker sheet, then the blank identity props (character sheet, roster, game screen, tape, post, crew tag, badge, binder) | 9 | 20 |
| 5 | Scene props for the slice | about 8 sheets | 15 |
| 6 | Slice poses, moment by moment in the order 1, 2, G1, G2, 3, 4, 5; backs made by the mirror-and-repaint method | about 48 | 90 |
| 7 | Notebook sketches | 13 | 20 |
| 8 | After playtesting the slice with these: the firefighter's sheet, the two swap sheets, scarf lengths, and chapters 4 to 6 and the epilogue (about 75 more placements) | about 110 | 200 |

Stages 1 to 7 are about 95 accepted images and give a complete first
playable slice. Lettering for the slice (banner, post, sheets, roster, crew
tag, clocks, flour sack, labels, chore wheel, lease) is done in code
alongside stage 6.

## Gaps in the design that affect the art

Decisions taken in this brief where design.md is silent or inconsistent:

- The scarf is "longer in every moment he is in", but G1 and G2 are seconds
  apart, 10 to 12 are one night, and it is finished in 12 before 13. This
  brief keeps it equal within a night and grows it only between weeks.
- The swap is "for three moments" after 10a. This brief takes that as 10a,
  11 and 12, with own clothes in 10 and 13.
- Game-night character names, the business card in 11, the other post piles
  in 1, the other deposit deductions, the other house rules and the
  instruction letter's text are not given.
- The ledger has "surname rows", but two tenants share a surname and one is
  the landlord: one Adeyemi row or two, and whether Beltrán has a row, is
  open.
- Moment 1 says "everyone except Hanne"; Veto is not mentioned, and Pip is
  only a sock. Tamsin, Saoirse and Wen have invented poses.
