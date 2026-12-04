# Art brief for image generation (for design draft 4)

Working notes for generating the art with an image model (ChatGPT). Work
through it top to bottom: the sections are in the order the images should be
made. Each section lists what to generate, the prompt to use, and what to
check before accepting a result.

The cast, the style and the props can be generated without knowing the
plot. The sections on the clothes swap, the scarf, the pose list and the
readable props (lettering and sticker placements) give parts of the solution
away and are marked.

Design draft 4 lists the "Facts" of every moment: the things the player can
see. Its rule is that anything not under Facts cannot be seen. Poses, props,
stickers and lettering follow those lists exactly. Where a figure is present
but the Facts do not describe it, its pose is invented and kept neutral (see
the pose list).

## What the game needs

The house is simple 3D built in code: rooms, walls, floors and furniture
are flat-coloured boxes and are not drawn. Everything drawn is a flat
paper-theatre cutout (a "card") standing in that space. The assets are:

1. Reference sheets: one per person, plus Pip, Veto and the firefighter.
2. Pose cutouts: one card per person per moment, in a fixed facing.
3. Identity props: the stickers (the central identity key), character sheets
   and roster, the bin rota, the chore wheel, the house agreements poster,
   post, the crew tag, the hospital badge on its lanyard, the gig poster and
   kick drum head, the ledger.
4. Scene props: small objects the scenes need (a griddle, a spade, a jar,
   a toolbox, moving boxes).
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
- Nothing that carries lettering or a sticker (badge, tag, sheets, rota,
  posters, boxes) is drawn with text or the sticker. It is drawn blank and
  the text or sticker is added as a separate decal, so it is not reversed
  when a card is mirrored.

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
| Firefighter | she | 94, broad in turnout gear | Charcoal #3B3833 | Turnout coat and trousers with two cream reflective bands, white helmet, boots | The white helmet |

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
direction in the scene, and in several moments (1, G2, 8, 10, 10a and 12)
the clue is who is turned towards whom. A card can be drawn in one of five views:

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

The house has one marking system: everyone marks their things with their
own sticker and uses it on the kitchen calendar. Most identity clues in the
game are a sticker on an object, so the stickers come first and get the
strictest test. The other identity props are below. Generate them blank;
lettering and stickers are added later as decals.

### Calendar stickers (one sheet)

Twelve stickers on one sheet so they match: star, acorn, mushroom, chilli,
ball of yarn, skull, lightning bolt, twenty-sided die, flame, aeroplane,
leaf, rainbow. They appear on the kitchen calendar, the game roster, the
bin rota and the chore wheel, and on personal props: a binder, a toolbox, a
wood-stain tin, a jar lid, a kick drum, a badge lanyard, a roller bag, a
cardboard box and the moving boxes. Which sticker goes where is under
"Readable props", after the spoiler line.

A sticker is only useful if the player can name it at the size it appears
in the 3D scene: a small patch on a prop, often at an angle, seen from the
spot where the player can also tell who is holding it. The shape alone has
to do it.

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

Shape rules:

- Every sticker must be told apart by its outline alone. Interior detail
  (veins, spots, wound lines, eye holes) disappears at scene size, so it may
  help but must never be the only difference between two stickers.
- The cream border is the same thickness on all twelve, about a twelfth of
  the sticker's width, so every sticker separates from whatever it is stuck
  on (navy drum, cream binder, cardboard).
- Each sticker is a single closed shape: no loose parts that break up at
  small size.

Pairs likely to be confused, and what to exaggerate in the outline:

- Flame, leaf, chilli (all teardrops): flame with three separate tongues
  notched into the top; leaf a symmetric almond with a pointed tip and a
  stalk sticking out of the base; chilli curved like a hook with a stem cap.
- Acorn and mushroom: acorn a pointed nut, longer than its cap, with a nub
  on top of the cap; mushroom a round dome at least twice the width of a
  short straight stem with a flat base.
- Skull and ball of yarn (both round): skull with a jaw step (the jaw
  clearly narrower than the cranium); yarn a circle with a loose tail
  trailing out to one side.
- Star and twenty-sided die: star with five sharp points; die a plain
  hexagon, no spikes, with an inner triangle as cream lines.
- Rainbow in one colour: three concentric arcs; at small size it may close
  into a solid arch, which is still unique.
- Lightning bolt: two sharp zigzags, clearly taller than wide.
- Aeroplane: seen from directly above, swept wings and tail, so it reads as
  a cross; not a side view.

Placing stickers in the scene:

- Make them bigger than real stickers: about palm-sized on hand-held props,
  larger on a drum head or a box side.
- Put the sticker on the face of the prop that looks at the vantage where
  it is meant to be read, never on a top or underside seen only at a steep
  angle. Keep that face within about 45 degrees of facing the camera.
- An object with a sticker that a figure holds (binder, jar, box, tin, bag)
  is a separate prop, not painted into the figure's card, so it can be
  angled to the vantage whatever the figure's facing.
- Stickers are flat-coloured decals with no lighting or shading on them.
- One sticker per object unless the Facts put several on it (the roster,
  rota, chore wheel and calendar).

Acceptance test, all three steps, before any sticker is used:

1. On the sheet: shrink each sticker to 16 px and fill it solid (no
   interior lines, no border). Someone who has seen the full sheet once must
   name all twelve. Then repeat at 24 px with the border.
2. Foreshortened: squash each to 70% width (about 45 degrees off face-on)
   and repeat step 1 at 24 px.
3. In the engine: for every sticker placement in the slice, take a
   screenshot from the vantage where it is meant to be read, at the lowest
   supported resolution. The sticker must cover at least 24 px across, and
   someone who has not seen the placement list must name it. If not,
   enlarge it, move it to a face-on surface, or redraw the shape.

If the star is gold, check it against Dev's mustard in greyscale and in the
colour-blindness simulator as well.

### Character sheets and roster (game night)

- Character sheet: one blank sheet of paper, portrait, with a large empty
  heading band at the top for the character name and some ink doodles of
  swords and shields below (no dice: the die is a sticker shape). The name
  is read from behind the player's chair, so the heading band must take up
  a quarter of the sheet and fit the longest name (15 characters) on two
  lines. One image, reused six times.
- Party roster: a lined sheet stuck to the fridge with a strip of tape,
  seven rows, each a wide space for a name and a square at the right end
  for a sticker. Nothing else on it: no heading, no columns, no signature
  line. It is read through the kitchen door from the dining room, so the
  rows are large. One image.
- Game screen: a folded three-panel cardboard screen, plain, with dragon
  and castle doodles. One image.

### Bin rota

A ruled sheet stuck to the fridge: rows of a wide name space and a square
for a sticker. The sheet is torn off below the fourth row with a ragged
edge, so exactly four rows survive. One image.

### Chore wheel

A cardboard disc on the kitchen wall with a paper pointer at the centre,
divided into equal segments, each with a space for a letter near the rim
and a square for a sticker. Half of it is hidden by the open fridge door,
and the visible half must show exactly four segments, so draw eight. The
hidden segments stay blank. One image.

### House agreements poster

A hand-lettered poster: a heading space and a numbered list of rules, each
a line of blank space. Only rules 4 and 7 are readable; draw the other rule
lines as wavy marker strokes that cannot be read as letters. Draw at least
eight rule lines. One image, used in the kitchen and the basement.

### Post

One sheet: a long envelope, a square envelope, a padded envelope, a small
parcel with a blank label, a bundle of envelopes with a rubber band. Piles
are assembled in code; J. BRANDT's pile in moment 1 is the tallest and
should include several parcels. Only the addresses the design gives are
readable; turn the other labels away or leave them blank.

### Crew tag and roller bag

An airline crew luggage tag on a short strap, clipped to the handle of
Hanne's roller bag: a cream card window in a sky-blue frame, with room for
two lines (the first is 14 characters). Blank. The bag is a separate prop
with a clear side panel for one sticker. Both must be large enough to read
from the dining room at game-scene distance.

### Hospital badge

A clip-on ID card on a lanyard round the neck, worn on the chest of the
scrubs: a small square portrait of Saoirse in the same flat style, and a
blank space for the name. A flat sticker space on the lanyard just above
the badge, as large as the badge's portrait. One image.

### Gig poster and kick drum head

A band poster for a door: a large blank title band and a flat abstract
graphic (no sticker shapes, no instruments shaped like them). The kick
drum's front head: a round cream skin with a blank band-name area and a
sticker space below it. One image each.

### Ledger

The house binder (cream cover, ring-bound, a clear patch on the front cover
for a sticker) and one open double page of the rent ledger: surname rows
down the left, monthly columns across. Draw the binder closed and open; the
page is best drawn in code from the puzzle data, with marker ticks as thick
ink strokes and pencil ticks as thin grey strokes (the ABERNATHY row is
pencil).

### Notebook sketches

One head-and-shoulders drawing per face, front view, same style, for the
twelve tenants and Pip. Uncaptioned. Do these after the reference sheets,
from them.

---

SPOILERS from here on: the swap, the scarf, the pose list and the readable
props (lettering and sticker placements) give parts of the solution away.

## The clothes swap

In moment 10a, Kemi and Fitz have swapped outer layers: Kemi wears Fitz's
olive dressing gown and Fitz wears Kemi's striped smock. This holds for
10a, 11 and 12 only. Colour now points at the wrong person, on purpose;
hair, height and build must still identify them. In 12 the figure in the
olive gown, with the afro puff, is backing away with her elbow through a
pane of the glazed dining-room door, and causes that damage: she must read
as Kemi by puff and height alone.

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
read before anyone looks at colour. In moment 10 (before the swap) and in
13 both are in their own clothes; the design states this.

The G1 clay handprint on the back of Fitz's gown (see the pose list) is
not drawn on the swap sheets or on any card outside G1.

## Remi's scarf

The scarf orders the chapters: it is longer each week Remi is seen, but
does not change within one night. The design lists the lengths at its end.
Draw it cream, with a pink (#F0A3C0) band knitted in every
forearm-length, so the length can be counted. Until moment 12 it hangs from
the needles. It is a separate cutout layered on Remi's card, so one pose can
take different lengths.

| Moment | Week | Design says | Draw |
|---|---|---|---|
| 1 | 0 | A few rows long | A hand-width of knitting under the needles; no band yet |
| G1 | 2 | A forearm long | One forearm-length, ending at the first band |
| G2 | 2, seconds later | A forearm long (end of design) | Same as G1 (same cutout) |
| 8 | 5 | Reaches the floor | From the needles at his chest to the floor and pooling slightly: about four bands |
| 10 | 7 | Trails three paces behind him | Three of Remi's paces, lying on the ground behind him: about eight bands |
| 10a | 7, minutes later | Three paces (end of design); both his hands are on the shed door | Same length as 10, trailing from the needles tucked in his cardigan pocket |
| 11 | 7, same night | Not stated | Same as 10 |
| 12 | 7, same night | Finished; Remi is winding it round Hanne's neck | Cast off, no needles, tasselled ends: about nine bands; one loop round her neck over her uniform scarf, the rest in Remi's hands |
| 13 | 9 | Not stated | Not shown: no scarf and no knitting on anyone |

## Pose list for the first playable slice

SPOILER WARNING: these poses describe what happens in chapters 1 to 3.

Moments 1, 2, G1, G2, 3, 4 and 5. One line per figure per moment, as body
position and facing. P is a right-profile card (one image); F/B is a
front/back pair (two images). "Reuse" marks a card that can be the same
image as the previous moment. Lines marked "invented" fill in people the
design lists as present but does not describe. Invented poses stay
neutral, because the player reads everything on screen as a clue: no
touching, no gaze or gesture towards a particular person unless the Facts
give one, no prop carrying a sticker or lettering, and no grouping of
people by the solution's couples or households.

### 1. Front hall (12 figures: eleven tenants and Veto; Pip is only a grey sock caught in the wardrobe door; Hanne is absent)

Everyone not carrying the wardrobe is turned towards Jules, so every card
here is a profile; place each one pointing at Jules.

| Figure | View, facing | Pose |
|---|---|---|
| Bart | P, towards the pantry room (front carrier) | Walking forward, knees bent, torso pitched forward, both arms reaching back behind his hips gripping the wardrobe's front edge, head down, shoulders hunched |
| Nacho | P, towards the pantry room (rear carrier) | Stumbling: front knee buckled towards the floor, back foot caught under the edge of the doormat, torso twisted towards the wall, both hands braced under the wardrobe's rear corner at shoulder height (that corner is in the plaster), head thrown back |
| Jules | P, towards the pantry door | Standing in the middle of the hall, helmet on, raincoat, one arm fully extended pointing at the pantry door, other arm at their side |
| Dev | P, towards Jules, at Jules's side | Standing close, near arm round Jules's shoulders, other hand in his pocket, head turned to Jules |
| Margo | P, towards Jules | Standing tall, glasses on, holding the binder open at chest height in both hands, head turned to Jules. The binder is a separate prop, its front cover (gold star) angled to the main vantage |
| Remi | P, towards Jules (on the stairs) | Sitting on a step, knees together and raised, needles at chest height, head up; scarf: a few rows |
| Kemi (invented) | P, towards Jules | Standing, hands loosely clasped in front |
| Fitz (invented) | P, towards Jules | Standing, gown hanging open, dice bag at his hip, hands at his sides |
| Tamsin (invented) | P, towards Jules | Standing, an unmarked cardboard box on one hip under one arm |
| Saoirse (invented) | P, towards Jules | Standing at the foot of the stairs, coil of rope over one shoulder, an unmarked box in both arms |
| Wen (invented) | P, towards Jules | Standing, hugging a potted plant as tall as her torso, peering round one side of it |
| Veto (invented facing) | P, down the stairs | Sitting upright on a stair, tail curled round his feet |

Kemi and Fitz stand at opposite ends of the hall.

### 2. Pantry room (2 figures and one prop)

| Figure | View, facing | Pose |
|---|---|---|
| Bart | P, towards the door frame | Kneeling on one knee beside an open toolbox (prop, acorn sticker on the lid, on the face the main vantage sees), left hand bracing the frame, right arm drawn back mid-stroke, handsaw halfway through the frame |
| Jules | P, towards Bart | Standing side-on, one arm straight out with the palm flat on the wardrobe door holding it shut, other hand gripping the tote strap, body leaning into the door, helmet on |
| Wardrobe contents (prop) | Front, seen from inside the room through the gap in the wardrobe's back panel only | An unrolled grey sleeping bag, empty; a torch; a crumpled grey hoodie. No person |

### G1. Dining room, game night (7 figures)

Seats clockwise from Fitz: Remi, Kemi, Tamsin, Dev, Jules, Wen. Each
player has a character sheet in front of them (see "Readable props").

| Figure | View, facing | Pose |
|---|---|---|
| Fitz | F/B, towards the players, behind the game screen | Standing on his chair seat, knees slightly bent, both arms flung up and out, gown flying open with the hem swept up over one arm and wrapped round the pendant lamp (the hem round the lamp can be a separate piece). Long hair falls forward over one shoulder so the upper back is clear. Back image only: a clay handprint (terracotta-grey, Kemi's clay colour) between the shoulders. Place the card so only the vantage behind the game screen sees its back |
| Remi | F/B, towards the table centre | Seated upright, knitting at chest height; scarf: one forearm, hanging from the needles |
| Kemi (invented) | F/B, towards the table centre | Seated upright, clay forearms resting on the table either side of her sheet, head tipped up |
| Tamsin (invented) | F/B, towards the table centre | Seated, leaning back, both hands braced on the table edge, elbows locked, head tilted up |
| Dev (invented) | F/B, towards the table centre | Seated, leaning back, head tipped up, a pencil in one raised hand |
| Jules (invented) | F/B, towards the table centre | Seated, leaning back, both palms raised at shoulder height, helmet on |
| Wen (invented) | F/B, towards the table centre | Seated, shoulders hunched, sleeves over her hands, hands clasped under her chin, looking up |

The seated players are F/B because their character sheets are read from
behind their chairs: each must be identifiable from the back by hair and
headgear alone (cap, puff, buzzcut, bun, helmet, bob). The invented
reactions all look up at the lamp, at nobody.

### G2. Same room, seconds later (9 figures)

| Figure | View, facing | Pose |
|---|---|---|
| Fitz (invented) | P, towards the table | Standing on his chair seat, arms dropped, gown fallen back to hang straight. Profile, so the handprint (not in G2's Facts) is not seen |
| Kemi | P, towards the hall doorway (Hanne) | Seated, torso and head twisted round towards the doorway, hands on the table |
| Remi | P, towards Fitz | Seated, torso twisted round to Fitz, needles frozen mid-stitch at chest height; scarf: same as G1 |
| Hanne | F/B, into the room | Standing in the hall doorway in uniform, mid-step, one hand behind her pulling the roller bag. The bag is a separate prop beside her, its side panel (aeroplane sticker) and the crew tag on its handle turned to the main vantage |
| Veto | P, towards the candle | Standing on the table, one forepaw on a toppling candle (prop); the map under it alight |
| Tamsin | Reuse G1 | |
| Dev | Reuse G1 | |
| Jules | Reuse G1 | |
| Wen | Reuse G1 | |

The pendant lamp lies on the table.

### 3. Kitchen, 6:40 (3 figures)

| Figure | View, facing | Pose |
|---|---|---|
| Dev | F/B, into the kitchen | Standing, head bowed, both hands just opened at waist height, palms down, fingers spread. The jar (prop, lid on, empty and dry, mushroom sticker on the lid turned to the main vantage) hangs in mid-air below his hands; the cracked tile is a floor decal under it |
| Margo | P, towards the counter, behind Dev | Standing, cream rubber gloves, spray bottle in one hand aimed down at floury paw prints on the counter, other arm at her side |
| Veto | P, facing away from Dev and the counter | Sitting upright on the floor behind the flour sack (prop), tail wrapped round his feet; head and back show over the sack. Paws not floured |

Decals: floury paw prints on the counter leading to the fruit bowl; floury
sock prints on the floor from the counter out to the hall. On the fridge,
the bin rota; on the wall, the chore wheel, half hidden by the open fridge
door; the house agreements poster.

### 4. Kitchen, 3:10 (2 figures)

| Figure | View, facing | Pose |
|---|---|---|
| Pip | P, towards the counter | Standing at a griddle set on the counter, hood down, sleeves pushed up, forearms white with flour to the elbows, grey socks floured, one hand holding a pancake at his mouth with a bite out of it, other hand resting on the counter. A pancake stack as tall as his arm beside the griddle |
| Jules | F/B, into the kitchen towards Pip | Standing in the doorway, both hands pressed flat over the mouth, elbows up, knees locked; helmet clipped to the tote |

Beside Pip: the same jar, open, scraped out, a crusted spatula standing in
it. The lid is not in the Facts and is not shown, so the jar's shape must
match moment 3 exactly. Scorch decal on the counter under the griddle.

### 5. Garden, 8:15, raining (3 figures)

| Figure | View, facing | Pose |
|---|---|---|
| Tamsin | P, towards Dev | Standing in the flowerbed beside a jar-sized hole, one foot on the shoulder of a spade planted in the soil, one hand on the spade handle, the other arm extended up and forward holding an open umbrella over Dev; her own head uncovered |
| Dev | Reuse 3 (F/B) | Same pose reads as standing over the hole |
| Wen | F/B, out of the sunroom window towards the garden | Standing, both palms flat on the glass at head height, face close to the glass (only the upper half shows through the window, but draw the full figure) |

In the soil by the hole: a lolly stick with a mushroom drawn on it in
marker (the sticker's outline, hand-drawn). At the end of the garden, the
shed: through its window a kiln, a twenty-sided die on the sill; clay
handprints (decals) on the door.

### Count for the slice

38 figure placements, 33 unique poses (G2 reuses four, moment 5 reuses
one). 22 are profiles (22 images) and 11 are front/back pairs (22 images),
plus the wardrobe-contents prop: about 45 accepted images. Fitz's G1 back
carries the handprint, painted on after the mirror-and-repaint step.

Scene props for the slice (blank, one sheet per moment where possible): the
WELCOME JULES banner, the house binder, bowed wardrobe feet, a grey sock,
an open toolbox, a handsaw, a grey sleeping bag, a torch, a grey hoodie,
the pendant lamp, the game screen, character sheets, a roller bag, a
candle, a map, unmarked cardboard boxes, a coil of rope, a potted plant, a
griddle, a pancake stack as tall as an arm, a crusted spatula, the starter
jar (closed with its lid, and open without it), a spray bottle, a fruit
bowl, a flour sack, a spade, an umbrella, a lolly stick, a kiln, a
twenty-sided die. Decals: cracked tile, scorch, floury paw prints, floury
sock prints, clay handprints. The wardrobe, doormat, table, chairs, counter,
fridge and shed are boxes in code.

## Readable props

Text on props is how the game gives out names, so it has to be exact and
legible. Image models are unreliable at lettering. Generate every one of
these blank and add the lettering in an editor, or draw it in code. Clocks
are lettering too.

There are no fixtures. An object with lettering or a sticker appears only
in the moments whose Facts list it; in every other moment the fridge, walls
and surfaces are bare. The one exception is the lease, which is part of the
game's interface, not the scene:

| Object | Where | Exact text |
|---|---|---|
| Lease | Interface (clipboard) | Twelve lines, in this order, each an initial, a surname and a move-in date: M. Okafor 1st, B. Lindqvist 1st, D. Raghunathan 3rd, K. Adeyemi 4th, R. Adeyemi 4th, T. Vale 6th, I. Beltrán 7th, T. Marchetti 8th, S. Quinn 9th, J. Brandt 10th, M. Zhao 11th, J. Abernathy 12th; the lessor's looped countersignature at the foot |

Lettering by moment, verbatim from the Facts:

| Moment | Object | Exact text |
|---|---|---|
| 1 | Banner over the hall, hand-painted | WELCOME JULES |
| 1 | Post, tallest pile at the foot of the stairs | J. BRANDT |
| G1 | Character sheets, clockwise from Fitz | SIR PURL (Remi), BRICK (Kemi), GRAVEDIGGER NAN (Tamsin), BROTHER CRUMB (Dev), POCKET (Jules), MOSS (Wen) |
| G1 | Party roster on the fridge, seven lines, each a name and a sticker, no other words | SIR PURL / BRICK / GRAVEDIGGER NAN / BROTHER CRUMB / POCKET / MOSS / DM |
| G2 | Luggage tag on the roller bag | JOHANNE BRANDT, CABIN CREW |
| 3 | Oven clock | 6:40 |
| 3 | Flour sack | D. RAGHUNATHAN |
| 3 | Bin rota on the fridge, four rows, torn below | OKAFOR / RAGHUNATHAN / VALE / ZHAO |
| 3 | Chore wheel, four visible segments | K / R / N / F |
| 3 | House agreements poster, readable rules only | 4. NEW CONNECTIONS ARE ANNOUNCED AT HOUSE MEETING / 7. NOBODY DATES THE LANDLORD |
| 4 | Oven clock | 3:10 |
| 5 | Kitchen clock, through the window | 8:15 |
| 6 | Rent ledger, binder dropped open | Surname rows with monthly ticks in marker; the ABERNATHY row's ticks in pencil |
| 7 | Calendar, one Friday | DINNER (with mushroom and skull) |
| 7 | Calendar, every Tuesday | TIMBER YARD (with the acorn); separately LIFE DRAWING (with the rainbow) |
| 7 | Calendar, every Thursday | GAME PREP (with the die); separately KILN (with the chilli) |
| 8 | Post at Wen's feet, outside the sunroom | M. ZHAO |
| 8 | Post outside another door, one pile | K. ADEYEMI, POTTERY SUPPLIES / R. ADEYEMI, WOOL WAREHOUSE |
| 8 | Key tag in Nacho's hand | BASEMENT |
| 9 | Wall clock | 7:05 |
| 9 | Hospital badge on the lanyard | S. QUINN RN |
| 9 | Kick drum head | IGNACIO BELTRÁN TRIO |
| 9 | Gig poster on the door | IGNACIO BELTRÁN TRIO |
| 9 | Tutor book on the music stand | PARADIDDLES |
| 9 | Carving, seen from behind the sheet only | & B / XX |
| 10 | The arch, carved | M & B / XX YEARS |
| 10 | Slip in Margo's right hand | NOTICE TO QUIT, RECEIVED, PARADIDDLE PROPERTIES LTD |
| 10 | Card on the roof | LIGHT WHEN SHE SAYS YES |
| 11 | Truck door | LINDQVIST JOINERY |
| 11 | Card Nacho hands the firefighter | PARADIDDLE PROPERTIES LTD |
| 12 | Notice slip, face-down | None visible |
| 13 | Truck door | LINDQVIST JOINERY |
| 14 | Brass plate | PARADIDDLE PROPERTIES LTD, REGISTERED OFFICE |
| 14 | Deposit envelopes on the desk, twelve | One surname each, with a pencilled deduction; BELTRÁN's reads LESS FRONT HALL GOUGE |
| 14 | Instruction letter | Signed in the same looped hand as the lessor's line on the lease |
| 14 | House agreements poster | Same poster as 3 |

The carved letters (9, 10) can be cut into a flat card as shapes rather than
added as text; check them at the vantage distance.

### Sticker placements

Stickers are decals, like lettering, and follow the Facts exactly. Every
placement must pass the in-engine step of the sticker acceptance test.

| Moment | Object | Sticker |
|---|---|---|
| 1 | Cover of the house binder in Margo's hands | Gold star |
| 2 | Lid of the toolbox Bart kneels at | Acorn |
| G1 | Party roster, one per line, in line order | Yarn, chilli, skull, mushroom, rainbow, leaf, die (DM) |
| G2 | Hanne's roller bag | Aeroplane |
| 3 | Lid of the jar below Dev's hands | Mushroom |
| 3 | Bin rota, one per row | Gold star (OKAFOR), mushroom (RAGHUNATHAN), skull (VALE), leaf (ZHAO) |
| 3 | Chore wheel, one per visible segment | Chilli (K), yarn (R), lightning (N), die (F) |
| 5 | Lolly stick in the soil | Mushroom, hand-drawn in marker, not a sticker |
| 7 | Calendar | One Friday: mushroom and skull together. Every Tuesday: acorn; separately rainbow. Every Thursday: die; separately chilli |
| 8 | Box Dev holds out | Rainbow |
| 8 | Bart's open tin of wood stain | Acorn |
| 9 | Saoirse's lanyard | Flame |
| 9 | Nacho's kick drum | Lightning |
| 12 | Jar lid Dev holds up, turned towards Pip | Mushroom |
| 13 | Moving boxes, one sticker per box, by vehicle | Hatchback: gold star, leaf. Truck: acorn, rainbow. Small car: mushroom, skull. Estate car: aeroplane, yarn, flame. Camper van: die, chilli. No lightning sticker on any box |

The twenty-sided die on the shed sill in 5 is a real die, drawn as an
object in the window, not as a sticker.

## Order of work

| Stage | What | Accepted images | Expect to generate |
|---|---|---|---|
| 1 | Style test: Margo's reference sheet. Adjust the style block until it is right, then freeze it | 1 | 5 |
| 2 | The other eleven tenants, Pip and Veto as reference sheets | 13 | 30 |
| 3 | Line-up checks: silhouette, greyscale, colour-blindness simulation. Fix hex values or patterns and regenerate the failures | 0 to 3 | 5 |
| 4 | Sticker sheet and its acceptance test (steps 1 and 2), then the blank identity props (character sheet, roster, game screen, bin rota, chore wheel, agreements poster, post, crew tag, roller bag, badge and lanyard, gig poster, kick drum head, binder) | 14 | 30 |
| 5 | Scene props for the slice | about 8 sheets | 15 |
| 6 | Slice poses, moment by moment in the order 1, 2, G1, G2, 3, 4, 5; backs made by the mirror-and-repaint method | about 45 | 85 |
| 7 | Notebook sketches | 13 | 20 |
| 8 | After playtesting the slice with these: the firefighter's sheet, the two swap sheets, scarf lengths, and chapters 4 to 6 and the epilogue (about 80 more placements) | about 110 | 200 |

Stages 1 to 7 are about 95 accepted images and give a complete first
playable slice. Lettering and sticker decals for the slice (banner, post,
character sheets, roster, crew tag, clocks, flour sack, bin rota, chore
wheel, agreements poster, lease, and the stickers on the binder, toolbox,
roller bag and jar lid) are done in code alongside stage 6, followed by the
in-engine step of the sticker acceptance test.

## Gaps in the design that affect the art

Decisions taken in this brief where design.md is silent or inconsistent:

- The scarf list at the end of the design skips 11 and 13. This brief
  keeps 11 equal to 10 (same night) and shows no scarf in 13, where the
  Facts do not mention it. The list gives 10a "three paces", but the 10a
  Facts put both of Remi's hands on the shed door; the needles go in his
  pocket.
- The other post piles in 1, the other deposit deductions, the other house
  rules and the instruction letter's text are not given. The month of the
  move-in dates is not given.
- The ledger has "surname rows", but two tenants share a surname and one is
  the landlord: one Adeyemi row or two, and whether Beltrán has a row, is
  open. The same problem in 14: "twelve deposit envelopes, one per surname",
  but the lease has eleven surnames. This brief assumes one envelope per
  lease line, so two read ADEYEMI.
- The chore wheel's segment count and the number of house rules are not
  given. This brief draws eight segments (so half shows four) and at least
  eight rule lines.
- Moment 14 lists "The house agreements poster" without saying which rules
  are readable; this brief reuses the moment-3 poster (rules 4 and 7).
- Many present figures have no pose in the Facts (in the slice: Kemi, Fitz,
  Tamsin, Saoirse, Wen and Veto in 1; Kemi, Tamsin, Dev, Jules and Wen in
  G1; Fitz in G2). Their poses are invented and kept neutral.
- G2 is seconds after G1, but its Facts do not include the handprint on
  Fitz's back. This brief draws Fitz in profile in G2 so it is not seen.
- In 3, Veto "sits behind a sack of flour, facing away": away from what is
  not said. This brief faces him away from Dev and the counter. His paws
  are not floured, though the paw prints are.
- In 4 the jar is "open"; the lid (and so the mushroom sticker) is not in
  the Facts, so the jar is recognised by shape only.
- In 12, Dev holds the lid "turned towards Pip", which may turn the sticker
  away from the vantage the player reads it from. Check when staging.
- In 13 everyone is "standing on the lawn or in the doorway; nobody is in a
  vehicle", but Jules is "on the truck's tailgate". This brief will stage
  Jules standing on the tailgate, which needs confirming.
- Gaze: the design's open problems name 1, G2, 8, 10 and 12, but the 10a
  Facts also turn Hanne "to the afro-puff figure", and in 6 Nacho reaches
  towards Margo.
- Draft 3 had Pip wearing the firefighter's helmet in 12; the draft 4 Facts
  give him a foil blanket only, so the helmet is dropped. His "something to
  eat" is drawn only in 4, where the Facts have pancakes.
- The cast gives Fitz as "Tobias Fitzgerald" but his lease line is
  T. Marchetti. No art depends on it (Fitz is never named on anything), but
  the design should say which is his legal surname.
