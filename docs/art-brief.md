# Art brief (for design draft 6)

Working notes for making the art with an image model. The first half (up
to the spoiler line) can be used without knowing the plot: what the game
needs, the style block, the technical rules, the cast and the blank props.
The second half lists every pose, prop, piece of lettering and sticker
placement in the game, moment by moment, and gives parts of the solution
away.

Design draft 6 (`docs/design.md`) lists the "Facts" of every moment: the
things the player can see. Its rule is that anything not under Facts
cannot be seen. Poses, props, stickers and lettering follow those lists
exactly. Where a figure is present but the Facts do not describe it, its
pose is invented and kept neutral (see "Pose list").

The image agent works from `handoff/README.md` (style block and rules) and
the task files in `handoff/`. This brief is the source those files are
written from. Where a `handoff/` task file is older than draft 6, this
brief wins; the known differences are listed under "Handoff files that
need updating".

## What the game needs

The house is simple 3D built in code: rooms, walls, floors and large
furniture are flat-coloured boxes and are not drawn. Everything drawn is a
flat paper-theatre cutout (a "card") standing in that space. The assets
are:

1. Reference sheets: one per tenant, plus Pip, Veto and the firefighter
   (15), and three costume sheets (Kemi in the gown, Theo in the smock,
   Saoirse in scrubs).
2. Pose cutouts: one card per figure per moment, in a fixed facing. 120
   placements across 17 moments, about 106 distinct drawings.
3. Stickers: one sheet of twelve, already made and accepted.
4. Props: blank objects, some carrying stickers or lettering added in
   code. 93 entries, about 115 drawings once states are counted.
5. Notebook sketches: one head-and-shoulders drawing per face (twelve
   tenants and Pip), uncaptioned.

All lettering is added in code, never drawn (see "Lettering").

## What the experiments showed

An image agent ran three small tests from `handoff/` (Margo's reference
sheet, the sticker sheet, two Margo poses and one Mei pose). Its full
report, with exact prompts and colour samples, is `handoff/out/NOTES.md`;
the images are under `handoff/out/`. Experiment 4 (the other thirteen
reference sheets, `handoff/04-cast-sheets.md`) has not been run yet.

- The style holds. Margo's sheet took four attempts, the stickers one, each
  pose one or two. Mei, drawn with no reference image, matched Margo's edge
  quality and grain. No image was repainted by hand.
- Colour drift was small: Margo's teal in two poses stayed within 3 and 6
  RGB units of her sheet. All samples came out somewhat muted (about 20 to
  27 units from the target hex).
- Stickers: 12 of 12 named cold at 24 px. Weakest were the ball of yarn
  (wound lines blur), the die (fine facet lines) and the rainbow (reads as
  an arch without colour). The 16 px solid-fill and foreshortened steps of
  the sticker test have not been run yet.
- Transparency: asking for it gets a painted checkerboard. A flat grey
  background cut out by script worked every time.
- "No outlines" and "minimal face" were ignored until spelled out (the
  wording now in the style block). Mei still got a small eyebrow.
- A hex code needs a descriptive colour name beside it, or it drifts.
- A four-view sheet attached to a pose prompt flipped the pose's facing.
- Poses inherit the sheet's upright stance.
- The word "hands" beat "sleeves covering her hands" on both tries.
- Proportions: the image agent reported about 7 heads on the 16:9 sheet
  against about 5.5 in the 2:3 poses. Measured at the same height, Margo's
  sheet profile and her phone pose match (chin at 22% from the top, same
  head width at 1024 px); the sheet probably looks smaller-headed because
  the wide sheet is viewed shrunk. Neither is seven heads: the rule is now
  about six (see "Technical requirements").
- Margo's sheet has two flaws to live with: the back view's cardigan ribs
  are dark teal, not cream, and the headwrap shows two zigzag bands on the
  sheet but three in the poses. Neither is worth a regeneration; repaint
  the back's ribs when her back cards are made.
- Experiment 3's `margo-binder-right.png` is close to Margo's pose in
  moment 1 and may serve as that card. Its Mei (`wen-plant-left.png`) has
  knit dashes instead of the chest zigzag band and cannot be used.

## Style, to paste at the top of every prompt

This is the wording that worked in the experiments. Fill in the two
bracketed parts and change nothing else.

> Cut-paper gouache illustration. Completely lineless flat paper cutouts
> with slightly uneven hand-cut edges, visible matte paper grain, strictly
> NO outlines or dark strokes anywhere, no gradients, no shading beyond one
> darker flat tone per colour. Every shape is defined purely by flat colour
> blocks meeting edge-to-edge with zero linework. Limited palette: warm
> cream paper (#FBF6EC), ink brown (#1F1B16), and [COLOUR NAME] ([HEX])
> with one darker flat tone of it for folds. Faces are ultra-minimal
> geometric shapes: ONLY two tiny ink-brown dots for eyes and one tiny
> simple mouth line — NO nose, NO eyebrows, NO wrinkles, NO facial contour
> lines. Adult proportions, about seven heads tall. Full figure, feet
> included, standing on nothing. Solid flat uniform [BACKGROUND] background,
> completely plain, no checkerboard, no texture on the background, no
> ground shadow, no text, no border. Orthographic view, eye level, no
> perspective distortion.
> Strictly forbidden: checkerboard background, outlines, ink lines around
> edges, detailed noses or eyebrows, gradients, soft shadows, pixel art,
> anime, 3D render, text.

- [COLOUR NAME] ([HEX]): always a descriptive name and the hex together,
  as in the cast table ("medium-dark petrol teal (#1B6B72)"). A hex code
  with only "teal" beside it drifted light; "deep dark petrol teal"
  drifted dark.
- [BACKGROUND]: "medium grey (#969696)" for everyone except figures with a
  grey or greyish colour of their own (Pip's grey, Bart's grey-blond
  beard, Kemi's clay-grey forearms), which use "cobalt blue (#2F6FD0)".
  See "Technical requirements".
- For a profile, replace the face sentence with: "in profile ONLY one tiny
  ink-brown dot for the eye and one tiny simple mouth — NO nose lines, NO
  eyebrows, NO wrinkles, NO facial contour lines." The profile outline
  itself still shows a nose and lips; that is fine.
- "About seven heads" stays as written, although the figures come out at
  about six (see the proportion rule below). The model draws heads larger
  than asked, and this is the wording that produced the accepted look.
  Check the measurement, not the words.

Deliberately not: pixel art, 1-bit dithering, monochrome, photorealism,
anime, 3D render.

For props, drop the sentences about faces, proportions and feet, and use
the plainer clause from the sticker test: "Flat shapes with slightly
uneven hand-cut edges, visible matte paper grain, no outlines, no
gradients, no shading." The stickers passed with it.

## Technical requirements

- Never ask the model for a transparent background: it paints a
  grey-and-white checkerboard. Generate on a flat background (medium grey
  #969696; cobalt blue #2F6FD0 for figures with grey in them) and cut it
  out by script: flood-fill from the border, remove enclosed background
  pockets, feather the edge by 1 px. No hand repainting. The background
  must be at least 60 RGB units from every colour in the figure; Pip's
  hoodie (#8E8C88) is 19 units from #969696 and would be cut away. The
  cobalt choice is reasoned, not yet tested.
- Deliver transparent PNG, figure tightly cropped, about 1024 px tall for a
  standing adult (Margo's full outline is 1024 px).
- Same scale for everyone: generate each person on a sheet with a height
  bar, then crop. Relative heights are in the cast table, measured to the
  top of the outline as drawn on the sheet (hair, headwrap, cap, hood or
  helmet included); where two numbers are given, the larger one is the
  outline. Feet sit on the bottom edge of the crop, so every card can be
  placed on the floor at the same baseline.
- Proportions: about six heads tall, the head measured from chin to crown
  of the skull (not counting a headwrap, bun, puff, cap, hood or helmet
  above it). This is what the model draws for a single figure in a 2:3
  image (Mei's pose measures 6.2), and there are about a hundred pose
  images against fifteen sheets, so the sheets follow the poses rather
  than every pose fighting the model. Margo's accepted sheet already
  matches. Check every new sheet and pose by measurement against Margo's:
  chin to crown is 15 to 18% of crown to sole.
- Colour: name every colour in words beside its hex (cast table). Sample
  the signature colour on every accepted image and record it. Accept
  within about 30 RGB units of the target, and within about 10 of that
  character's own sheet (Margo's poses held at 3 to 6). Light and dark
  order inside each confusable group (see below) must survive sampling.
- Seated poses sit on nothing at a standard seat height: hips at 26% of
  the person's standing height from the floor. The chair, sofa, stool or
  car seat is a box in code.
- Every character must be recognisable as a black silhouette alone, from
  the front, the back and in profile. Check this before accepting a sheet.
- The signature colour is on the largest garment in every pose, and always
  carries that person's pattern (see below). It is how players track a
  person across scenes. The pattern keeps its colours in every view: on
  Margo's sheet the back view's ribs came out dark teal instead of cream,
  so say "cream ribs in every view, including the back" (or the
  equivalent) in the prompt and check it. The exceptions are the costume
  variants the Facts call for (see "Costume variants"); there, colour is
  meant to change and silhouette has to carry the person.
- Describe what is visible, not what is hidden. Naming a body part draws
  it: "both sleeve-covered hands cradling a pot" gave Mei fingers on both
  attempts. Write "the pot rests in the crook of her folded green
  sleeves", without the word "hands".
- Draw every "never without" item where it can be seen from the side the
  card is drawn on, so it survives mirroring (see "Facing").
- Nothing that carries lettering or a sticker (badge, tag, sheets, rota,
  posters, boxes, truck door) is drawn with text or the sticker. It is
  drawn blank and the text or sticker is added in code as a separate
  decal, so it is not reversed when a card is mirrored.
- An object a figure holds that carries a sticker, lettering or a drawing
  (binder, jar lid, shelf, box, tin, slip, card, sketchbook, key, ring box,
  necklace, badge) is a separate prop, not painted into the card, so it can
  be angled to the vantage whatever the figure's facing.

## Cast

Generate a reference sheet for each person first, approve it, then attach
the matching view cropped from it (not the whole sheet) to every later pose
prompt for that person; see "Facing".

The colour names beside each hex are part of the prompt: use them as
written. Heights are relative to Margo (100). Ages and skin tones are
inventions and can be changed, but keep them fixed once a sheet is
approved.

### The twelve tenants

In lease order. Each tenant's sticker is listed because it goes on their
belongings; it is never drawn on the figure.

| Name (lease line) | Pronoun | Height, build | Colour (hex) | Body (never changes) | Usual clothes | Never without | Sticker |
|---|---|---|---|---|---|---|---|
| Margo (M. Okafor) | she | 100, tallest | Teal: medium-dark petrol teal #1B6B72 | Dark brown skin, fifties. Tall headwrap, teal with cream zigzag bands | Knee-length open cardigan with cream ribs, cream top, ink trousers, flat ink shoes | Reading glasses on a neck chain | Gold star |
| Bart (B. Lindqvist) | he | 96, widest | Rust: dark rust orange-brown #8C3B1B | Pale, fifties, short grey-blond hair, full grey-blond beard | Plain bib overalls with two brass buttons, cream shirt with rolled sleeves, ink boots | Pencil behind the visible ear | Acorn |
| Dev (D. Raghunathan) | he | 88 (95 to the top of the bun), medium | Mustard: deep golden mustard yellow #CC9416 | Brown skin, thirties, top bun, round wire glasses | Gingham bib apron over a cream T-shirt, ink trousers | Flour on the apron | Mushroom |
| Kemi (K. Adeyemi) | she | 94 (102 to the top of the puff), tall, straight-backed | Black-and-cream stripes: near-black ink brown #1F1B16 and pale oatmeal cream #EFE3C8 | Dark brown skin, thirties, tall afro puff | Loose striped smock to mid-thigh, sleeves pushed above the elbows, ink trousers, clogs | Dried clay to the elbows: both forearms flat dull terracotta-grey | Chilli |
| Remi (R. Adeyemi) | he | 85, round | Pink: soft candy pink #F0A3C0, dots in dusky raspberry pink #B5577B | Dark brown skin, thirties, round body | Pink cycling cap with an ink peak, buttoned dotted cardigan, cream shirt, ink trousers | Knitting needles with knitting on them (see "Remi's knitting") | Ball of yarn |
| Tamsin (T. Vale) | she | 84, compact | Violet: medium blue-violet purple #7B57B8 | Pale, thirties, bleached buzzcut, full tattoo sleeves in flat ink, abstract shapes only | Loose band tee with one cream chest print, ink trousers, trainers | The tattoo sleeves | Skull |
| Ignacio (I. Beltrán) | he | 98, lanky | Navy: very dark midnight navy blue #1D2A50 | Tan skin, late twenties, shaggy black hair | Sleeveless denim vest with cream topstitching over a short-sleeved T-shirt, ink jeans, boots | Headphones round the neck; drumsticks in the back pocket | Lightning bolt |
| Theo (T. Marchetti) | he | 87, slight | Olive: dark khaki olive green #585A20 | Light olive skin, thirties, dark hair past the shoulders | Floor-length olive dressing gown worn open like a cloak, cream T-shirt, ink trousers, slippers | Plain dice bag on a cord at the hip | Twenty-sided die |
| Saoirse (S. Quinn) | she | 90, athletic | Red: bright warm tomato red #D63B3B | Pale, freckled, thirties, auburn braid to the waist | Climbing gear (fitted red top and trousers with cream piping, climbing shoes), or scrubs (see "Costume variants") | The braid | Flame |
| Johanne (J. Brandt) | she | 92, upright | Sky blue: light pale sky blue #93C6EE | Pale, forties, blonde hair in a low bun | Airline-style uniform: jacket with one row of brass buttons, knee-length skirt, small cap with silver wings, neck scarf with diagonal stripes | Roller bag (when travelling) | Aeroplane |
| Mei (M. Zhao) | she | 76, shortest adult | Green: medium leaf green #3E9A4A | East Asian, twenties, chin-length black bob with a fringe | Jumper three sizes too big with a cream chest zigzag band, sleeves past the ends of her arms, ink leggings, cream socks | A potted plant when her arms are free | Leaf |
| Jules (J. Abernathy) | they | 84, slight | Yellow: bright sunny lemon yellow #F6D93F | Light brown skin, twenties, short curly hair | Raincoat to mid-thigh with large ink toggles, cream bike helmet, cream tote bag on the left shoulder with a sketchbook sticking out of it, ink trousers, trainers | Helmet and tote | Rainbow |

Johanne's cap wings are a decal (see "Props"), not drawn on the figure:
draw the cap with a plain front where the badge goes. They are a uniform
badge, not a sticker: silver with navy lines, a clear pair of wings
either side of a small roundel, never gold, never with a cream border.

### Not on the lease

| Name | Pronoun | Height, build | Colour (hex) | Body and clothes | Never without |
|---|---|---|---|---|---|
| Pip | he | 70 (a head shorter than Jules), skinny teenager | Grey: warm mid grey #8E8C88 | Jules's younger brother, late teens, same skin and curls as Jules. Plain grey hoodie, hood up, the curls showing under its front edge; ink track trousers; grey socks, never shoes | The hood and the grey socks |
| Veto | he | 24 at the shoulder (knee-high) | Ink brown: near-black ink brown #1F1B16 | Lean black cat, half-lidded cream eyes | One torn ear (a notch out of the left ear; draw it on the visible side) |
| Firefighter | she | 94, broad in turnout gear | Charcoal: dark warm charcoal grey #3B3833 | Turnout coat and trousers with two cream reflective bands, white helmet, boots | The white helmet |

Pip's grey and the firefighter's charcoal are deliberately not signature
colours: neither is on the lease. Pip is one head shorter than Jules: at
Jules's 84 and six heads, a head is 14, so Pip stands at 70 (717 px at
Margo = 1024), shorter than Mei.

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
| Remi | Pink | 75 | Polka dots in dusky raspberry pink (#B5577B) on the cardigan | Round body; cycling cap |
| Tamsin | Violet | 45 | One large cream chest print on the tee: a circle crossed by three wavy lines (an invented band logo, no lettering) | Buzzcut: the smallest head outline |
| Ignacio | Navy | 17 | Cream double topstitching along the vest's seams and pockets | Lanky; headphones; vest |
| Theo | Olive | 37 | Wide cream border on the gown's lapels, cuffs and hem | Gown to the floor; long hair |
| Saoirse | Red | 49 | Thin cream piping round the neckline, cuffs and hems | Braid to the waist |
| Johanne | Sky blue | 78 | Diagonal sky-and-cream stripes on the neck scarf; one row of brass buttons | Cap; upright |
| Mei | Green | 57 | Cream zigzag band across the chest of the jumper | Shortest adult; bob; oversized jumper |
| Jules | Yellow | 87 | A row of large ink-brown toggle buttons down the raincoat | Bike helmet; tote |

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
  They are separated by shape: Bart's wide square bib against Theo's
  floor-length gown with its cream border. Do not change either silhouette.
- Navy and violet (violet reads as blue to some players): lightness 17
  against 45, plus topstitching against the large chest print.
- Pink and sky blue (both read as pale grey-blue to some players): dots
  against diagonal stripes, and Remi's round shape against Johanne's upright
  one.
- Jules and Pip: helmet, raincoat and tote against hood and socks, and Pip
  a full head shorter.

Before generating poses, check the approved reference sheets side by side
three ways: in greyscale, through a colour-blindness simulator (Chrome
DevTools, Rendering panel, "Emulate vision deficiencies", covers the three
common types), and as black silhouettes. Every person must be
identifiable in all three.

Two rules to keep the puzzle intact:

- No clothing pattern, tattoo, logo or badge may use any of the twelve
  sticker shapes (star, acorn, mushroom, chilli, ball of yarn, skull,
  lightning bolt, twenty-sided die, flame, aeroplane, leaf, rainbow). In
  particular: no skulls in Tamsin's tattoos or tee. Three things the Facts
  require come close and must be drawn so they cannot be taken for a
  sticker: Johanne's cap wings (silver, a pair of spread wings either side
  of a small navy roundel, no fuselage, no tail: not the aeroplane, and
  not gold like the star), the ball-of-wool logo on one parcel (small,
  above the printed words THE WOOL BARN; two crossed needles through it:
  not the round ball with a tail), and the mushroom drawn on the lolly stick (a hand-drawn marker
  outline on wood, not a die-cut sticker). Anything printed by an outside
  body (post, parcels, ID cards, lanyards) carries words and never a house
  sticker or anything like one. Objects a person naturally
  carries (Mei's plants, Remi's knitting, Theo's dice) are fine.
- Props and furniture never use a signature colour unless they belong to
  that person or the Facts give the colour. Margo's rubber gloves, the
  house binder, Jules's helmet and tote, the sketchbook, the climbing
  helmet and the cat carrier are cream or ink. The Facts make Remi's
  knitting olive until moment 12 and pink in moment 13, and put Mei in
  Margo's teal cardigan in moment 13; those stand.

### Reference sheet prompt template

16:9 landscape, four views. Margo's accepted prompt (in
`handoff/out/NOTES.md`, experiment 1, attempt 4) is the worked example, and
`handoff/04-cast-sheets.md` has a filled-in prompt for every other
character.

> [STYLE BLOCK]
> Character reference sheet for one person, four full-length views side by
> side at the exact same height and scale: front view, back view, and two
> mirror-image side profiles facing each other (one facing right, one
> facing left). Neutral standing pose, arms relaxed at the sides.
> [FIXED FEATURES, each colour as "name (hex)"]. [LARGEST GARMENT] in
> [COLOUR NAME] ([HEX]) with [PATTERN] in every view, including the back.
> Always has [NEVER WITHOUT], visible in every view. A thin solid ink-brown
> vertical height bar down the far left edge of the sheet.

Notes on the wording:

- "Front, back, left profile, right profile" in a list gave two
  left-facing profiles. "Two mirror-image side profiles facing each other"
  fixed it; the result puts the right profile third and the left profile
  fourth. Numbering the views made it worse.
- Repeat in words anything the model drops between views: Margo's sleeve
  ribs, the back-view pattern colours, "completely flat shoes with no
  heels", "bold sharp zigzags, not straight stripes".
- Sheets stay neutral and upright. That is right for a reference, but the
  model copies the stance into poses (see "Pose prompt templates").

For Veto: the same four views, standing on four legs, with a notch out of
his left ear. In the right profile (facing right) the viewer sees his left
side, so the notch is on the near ear and shows as drawn; mirrored, it
still shows.

## Facing

Cards do not turn to face the camera. Each card is placed with a fixed
direction in the scene, and in many moments the Facts say who is turned
towards whom. A card can be drawn in one of five views:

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
  behind their chairs), and figures whose front carries a clue (a pocket,
  an open binder). The back must be the exact horizontal mirror of the
  front's outline, because it is the same piece of paper seen from behind.
- **Three-quarter views: avoid.** Use one only when a figure must read as
  turned towards someone from a vantage that sees a profile card edge-on.
  If you do, the back three-quarter is made by the same mirror-and-repaint
  method below.
- A card is unreadable edge-on. Choose each card's view by the vantage that
  carries its clue, not by the vantage the player starts at.

Reference sheets have four views (front, back, right profile, left
profile) so each can be checked and cropped, but poses are only ever drawn
in right profile or front. The experiments showed how facing goes wrong
and how to hold it:

- **Attach one view, not the whole sheet.** With Margo's four-view sheet
  attached, her first right-profile pose came back facing left, copying
  the last figure on the sheet. Crop the right profile (for profile poses)
  or the front (for front poses) from the sheet and attach only that.
- **Say which edge the nose points to.** "Right profile: her body and nose
  point toward the right-hand edge of the image" held where "right
  profile" alone did not.
- **A profile that comes back facing left is not a failure.** Profiles are
  mirrored in the engine anyway, and handed items are on the visible side,
  so flip it in code and accept it. Only fronts must be redone.

How to make a matched back view:

1. Generate and approve the front.
2. In an editor, flip it horizontally and fill the whole shape with flat
   white, on the flat background colour used for that character. This is
   the back's outline. (Not mid-grey: it would vanish into the #969696
   background.)
3. Give the image model the white silhouette and the back view cropped
   from the reference sheet: "Paint the back view of this character inside
   this exact silhouette. Do not change the outline. Hair covers the head;
   no face." Name the pattern and its colours again ("thin cream vertical
   ribs"): the back is where Margo's sheet lost them.
4. Clip the result to the silhouette by script so the outline is exact,
   and overlay it on the flipped front to check.

Mirroring a profile reverses handed details. Draw handed items (Bart's
pencil, Veto's torn ear, the dice bag, Jules's tote, a ring) on the side
facing the viewer, so they stay visible on both sides; nobody will notice
which ear or which hand.

### Pose prompt templates

2:3 portrait, one figure. Use the profile form of the face sentence in the
style block for profiles.

Profile (attach the right profile cropped from the sheet):

> [STYLE BLOCK]
> Same character as the attached reference image, exact same clothes and
> exact same colours: [the two or three core anchors, each colour as
> "name (hex)": e.g. headwrap, largest garment with pattern, never-without
> item]. Use the reference for identity only; the pose comes from this
> description. Strict right profile: body and nose pointing toward the
> RIGHT-HAND edge of the image. Full length. Pose: [POSE]. Frozen
> mid-action, like a single film frame, no motion blur or speed lines.
> Strictly forbidden: facing left, checkerboard background, outlines, ink
> lines around edges, detailed facial features, gradients, soft shadows,
> motion lines, text, lettering, extra views.

Front (attach the front cropped from the sheet; the back is made
afterwards from it):

> [STYLE BLOCK]
> Same character as the attached reference image, exact same clothes and
> exact same colours: [core anchors]. Use the reference for identity only;
> the pose comes from this description. Seen from directly in front, full
> length. Pose: [POSE]. Frozen mid-action, like a single film frame, no
> motion blur or speed lines.
> Strictly forbidden: checkerboard background, outlines, ink lines around
> edges, detailed facial features, gradients, soft shadows, motion lines,
> text, lettering, extra views.

Write poses as body positions, not as story: "leaning back, right arm fully
extended after throwing, weight on the front foot", not "furious at her
husband". The model draws posture better than motive, and it keeps the
prompts free of spoilers. The pose list below is written that way and can
be pasted into [POSE].

Two more things the poses showed:

- Upright reference sheets make stiff poses. "Weight on the back foot" and
  "head tilted down" came back as straight overlapped legs and a level
  head. Exaggerate: "feet a full stride apart, back knee bent, front leg
  straight", "chin down on her chest". If a pose still will not move,
  accept the stiffer version or try a rough pose sketch as a second
  attachment.
- Name only what should be seen (see "Technical requirements"): describe
  the sleeve, the cuff or the object, not the hand inside it.

## Stickers

The house has one marking system: everyone marks their things with their
own sticker and uses it on the kitchen calendar. Most identity clues in the
game are a sticker on an object, so the stickers have the strictest test.

The sheet is done (`handoff/out/02-stickers/`): twelve ink-brown die-cut
shapes with a thin cream border, 12 of 12 named cold at 24 px. They appear
on the kitchen calendar, the party roster, the bin rota, and on personal
belongings: a binder, a toolbox, a bike helmet, a game screen, a roller
bag, a jar lid, plant markers, a shelf, a wood-stain tin, a kick drum, a
lanyard, a potter's wheel, a key fob, a knitting bag, a climbing helmet, a
car seat and moving boxes. Which sticker goes where is under "Sticker
placements", after the spoiler line.

A sticker is only useful if the player can name it at the size it appears
in the 3D scene: a small patch on a prop, often at an angle, seen from the
spot where the player can also tell who is holding it. The shape alone has
to do it.

They are never in signature colours: there is no key to the stickers
anywhere, and a sticker coloured like its owner would be one. The design
calls the star "gold"; if you want it gold, use a dull foil gold (#B89B4E)
and check it against Dev's mustard in greyscale and in the colour-blindness
simulator first.

Shape rules (already met by the accepted sheet; keep them for any redraw):

- Every sticker must be told apart by its outline alone. Interior detail
  disappears at scene size, so it may help but must never be the only
  difference between two stickers.
- The cream border is the same thickness on all twelve, about a twelfth of
  the sticker's width, so every sticker separates from whatever it is stuck
  on.
- Each sticker is a single closed shape: no loose parts.
- Weak spots from the blind test: the ball of yarn (wound lines blur: fewer,
  thicker lines), the die (thicken the facet cutouts), the rainbow (fine
  as is, but check it in the engine).

Placing stickers in the scene:

- Make them bigger than real stickers: about palm-sized on hand-held props,
  larger on a drum head, a box side or a calendar.
- Put the sticker on the face of the prop that looks at the vantage where
  it is meant to be read, never on a top or underside seen only at a steep
  angle. Keep that face within about 45 degrees of facing the camera.
- Stickers are flat-coloured decals with no lighting or shading on them.
- A sticker appears only where the Facts put it. On every other appearance
  of the same object, turn the stickered face away or leave it off.

Acceptance test, all three steps, before any sticker is used:

1. On the sheet: shrink each sticker to 16 px and fill it solid (no
   interior lines, no border). Someone who has seen the full sheet once must
   name all twelve. Then repeat at 24 px with the border. (24 px with the
   border is done; 16 px solid is not.)
2. Foreshortened: squash each to 70% width (about 45 degrees off face-on)
   and repeat step 1 at 24 px. (Not done.)
3. In the engine: for every sticker placement, take a screenshot from the
   vantage where it is meant to be read, at the lowest supported
   resolution. The sticker must cover at least 24 px across, and someone
   who has not seen the placement list must name it. If not, enlarge it,
   move it to a face-on surface, or redraw the shape.

## Blank props: drawing notes

Everything here is drawn blank: no letters, no numbers, no stickers. The
full list, with which moments use what, is under "Props" after the spoiler
line.

- **Paper with lettering** (banner, name strip, character sheet, roster,
  bin rota, calendar page, agreements poster, post, tags, cards, slips,
  envelopes, letter, plate): draw the paper shape, its edges, tape or pins,
  and empty space where the text goes, sized so the longest text given
  fits at a readable size from the vantage. Text that must not be readable
  (other house rules, other post) is wavy marker strokes that cannot be
  read as letters.
- **Character sheet**: one blank portrait sheet with a large empty heading
  band, a quarter of the sheet, to fit the longest name (GRAVEDIGGER NAN,
  15 characters) on two lines, read from behind the player's chair; ink
  doodles of swords and shields below (no dice). One image, used six times.
- **Party roster and bin rota**: ruled sheets, each row a wide name space
  and a square at the right end for a sticker. The roster has seven rows
  and nothing else. The bin rota is torn off below its fourth row with a
  ragged edge.
- **Calendar**: a week-to-view planner page, seven day columns side by
  side, each with a heading space and a tall empty box. One blank page,
  used three times; stickers and words go on in code (see "The calendar").
- **House agreements poster**: under A1 (about 48 x 68 cm), a heading and
  nine numbered rules, all lettered in code and all readable, none
  emphasised (the wording is in docs/design.md, "House agreements"). The
  basement copy is the same poster.
- **Drawings inside the sketchbook** (an arch; a staircase) are the only
  line drawings in the game: thin ink lines on the cream page, as a sketch
  would be. Measurement numbers on the staircase drawing are lettering,
  added in code.
- **Photographs** (two wedding photographs, the photo-booth strip, the
  phone screen) are pictures inside a frame: draw the people in them in
  the same cut-paper style, by body features first (headwrap, beard; afro
  puff, cap; braid, low bun).

### Notebook sketches

One head-and-shoulders drawing per face, front view, same style, for the
twelve tenants and Pip (Pip with his hood up). Uncaptioned. Do these after
the reference sheets, from them.

---

SPOILERS from here on: costume variants, the pose list, props, lettering,
sticker placements and the calendar give parts of the solution away.

## Costume variants

Where the Facts change what someone wears, the change is drawn on that
moment's card. Three variants recur and get their own reference sheets
(front, back, right profile); the rest are described per pose.

**With their own sheets:**

- **Kemi in Theo's gown** (10a, 11, 12). Afro puff, clay-grey forearms, her
  height. The olive gown is too short for her: its cream-bordered hem ends
  at her shins, and the sleeves stop short of her wrists so the clay
  shows. Under it a plain cream top and ink trousers.
- **Theo in Kemi's smock** (10a, 11, 12). Long hair loose over the
  stripes, dice bag at the hip, his height. The striped smock is too big
  for him: it hangs to his knees, slips off one shoulder and the sleeves
  cover his hands. Under it his cream T-shirt and ink trousers.
  Check both swap sheets beside the normal sheets as black silhouettes: the
  puff against the long hair, and Kemi a head-top clearly above Theo, must
  read before anyone looks at colour. In 13 both are back in their own
  clothes. The G1 clay handprint is not on any card outside G1.
- **Saoirse in scrubs** (9). Red scrub top and trousers with the cream
  piping, ink boots, a lanyard round the neck (the lanyard and badge are a
  separate prop). Same braid.

**Per pose:**

- **Ignacio without his vest** (9): the short-sleeved T-shirt that is
  normally under the vest, headphones on his ears. Draw the T-shirt navy
  (default; see "Open questions") so his colour survives; the vest itself
  is a separate prop hanging out of a bin bag.
- **Bart without overalls** (6): cream shirt with rolled sleeves, ink
  trousers, beard, pencil behind the ear. The overalls hang on a hook.
- **Jules without raincoat and helmet** (6): cream top, ink trousers,
  curly hair showing. The raincoat hangs on the same hook as Bart's
  overalls.
- **Jules without raincoat** (8, default): her yellow raincoat is folded
  in the box Dev has kicked out, a sleeve over its side, so Jules is not
  wearing one; helmet on.
- **Jules without helmet** (13): the helmet is in the truck.
- **Margo without her cardigan** (13, default): headwrap, glasses chain,
  cream top, ink trousers. Mei wears the cardigan.
- **Mei in Margo's cardigan** (13): the teal ribbed cardigan, open, over
  her green jumper; on her it reaches her ankles and the sleeves bunch
  over the ends of the jumper sleeves. The chest zigzag band shows between
  the open fronts.
- **Johanne without her neck scarf** (12, default): the Facts say her neck is
  bare; the olive scarf is being wound round it.
- **Pip in a foil blanket** (12): a crinkled silver-grey sheet round his
  shoulders over the hoodie, drawn in two flat tones, no gradient.
- **Everyone wet** (12, all 13 figures): hair flattened and darker (Kemi's
  puff smaller, Theo's hair in strands, Saoirse's braid dark), clothes
  clinging, the darker flat tone of each colour over more of the garment,
  a few cream drop shapes falling from hems and fingers. Patterns stay
  visible. No gradients, no shine.
- **Flour** (3, 4): cream patches. On Dev's apron always; on Pip's
  forearms to the elbows and on his socks in 4.
- **Sawdust** (7, 10): small cream-brown flecks on Bart's knees.
- **Tamsin's trainers**: the Facts give her trainers in 9. Draw her in
  trainers everywhere, so this is not a variant at all.

## Remi's knitting

Olive wool (dark khaki olive green #585A20, Theo's colour) on ink-brown
needles, until it is finished in 12. In 13 he knits something new in pink.
It is a separate cutout layered on Remi's card, so one pose can take
different lengths.

| Moment | Facts | Draw |
|---|---|---|
| 1 | Knitting in olive wool; a few rows | A hand-width of olive under the needles |
| G1, G2 | A forearm long (G2: held up against Theo's shoulders) | One forearm-length |
| 8 | Reaches the floor | From the needles at his chest to the floor, pooling slightly |
| 10 | Trails three paces behind him | Lying on the ground three of Remi's paces behind him |
| 10a, 11 | Not mentioned | Not shown in 10a (both hands on the door); in 11 as in 10 if Remi's 10 card is reused |
| 12 | The finished olive scarf, wound round Johanne's neck | Cast off, no needles, tasselled ends; one loop round Johanne's neck, the rest in Remi's right hand |
| 13 | Knitting something new in pink | A hand-width of soft candy pink (#F0A3C0) on the needles |

## Pose list

One line per figure per moment, as body position and facing. **View**: P
is a right-profile card (one image), F/B a front/back pair (two images).
**Holds** lists hand-held props; each is a separate prop. **Costume** is
"usual" unless a variant applies.

"Invented" marks a figure the design lists as present without describing.
Invented poses stay neutral, because the player reads everything on screen
as a clue: no touching, no gaze or gesture towards a particular person
unless the Facts give one, no prop carrying a sticker or lettering, and no
grouping of people by couples or households. Turning towards a shared
event (the lamp, the arch) is allowed where the Facts give it.

**Reuse** marks a card that can be the same drawing as an earlier one.

### 1. Front hall, week 0 (12 figures)

Every tenant except Johanne, and Veto. Pip is not a figure here: only a grey
sock caught in the wardrobe door. Everyone not carrying the wardrobe is
turned towards Jules.

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Bart | P, towards the pantry room | Front carrier: walking forward, knees bent, torso pitched forward, both arms reaching back behind his hips gripping the wardrobe's front edge, head down | Wardrobe front edge | Usual |
| Ignacio | P, towards the pantry room | Rear carrier, stumbling: front knee buckled towards the floor, back foot caught under the doormat's edge, torso twisted towards the wall, both arms braced under the wardrobe's rear corner at shoulder height, head thrown back | Wardrobe rear corner (in the plaster) | Usual, vest clearly visible |
| Jules | P, towards the pantry door | Standing in the middle of the hall, one arm fully extended pointing ahead, the other arm down with the tote on that shoulder, sketchbook sticking out of the tote | Tote with sketchbook | Usual, helmet on |
| Dev | P, towards Jules | Standing close beside Jules, near arm round Jules's shoulders, other arm at his side, head turned to Jules | | Usual |
| Margo | P, towards Jules | Standing tall, both forearms raised holding the binder open at chest height, head turned to Jules. Experiment 3's `margo-binder-right.png` may serve | House binder, open | Usual |
| Saoirse | P, towards Jules | Standing in the porch doorway, a coil of rope over one shoulder, climbing helmet hanging from the other hand by its strap | Rope; climbing helmet | Climbing gear |
| Remi | P, towards Jules | Sitting on a stair, knees together and raised, needles at chest height, head up | Knitting (a few rows) | Usual |
| Kemi (invented) | P, towards Jules | Standing, arms relaxed at her sides, clay forearms visible | | Usual |
| Tamsin (invented) | P, towards Jules | Standing, arms relaxed at her sides | | Usual |
| Theo (invented) | P, towards Jules | Standing, gown hanging open, arms at his sides, dice bag at the hip | | Usual |
| Mei (invented) | P, towards Jules | Standing, a potted plant resting in the crook of her folded sleeves against her chest | Potted plant | Usual |
| Veto | P, facing not given | Sitting upright on a stair, tail curled round his feet | | |

### 2. Pantry room (3: two figures and Pip's face)

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Bart | P, towards the door frame | Standing beside the open toolbox, both arms up, both hands on the saw handle overhead, the blade biting up into the head of the frame beside the wardrobe's top, head back watching the cut | Handsaw | Usual |
| Jules | P, towards Bart and the doorway | Standing side-on, leaning in, one arm straight out with the palm flat on the wardrobe door holding it shut | | Usual, helmet on (rainbow sticker on the helmet) |
| Pip, face only | Front, seen only from inside the room through the gap in the wardrobe's back panel | Head and shoulders, hood up, curls showing, curled up on the sleeping bag along the wardrobe's width, knees drawn up, head turned to the gap, eyes open, looking out. A head-and-shoulders card; may be cut from his notebook sketch if that matches | | Hoodie |

### G1. Dining room, game night, week 2 (7 figures)

Seats clockwise from Theo: Remi, Kemi, Tamsin, Dev, Jules, Mei. A
character sheet lies in front of each seated player. Seated players are
F/B because their sheets are read from behind their chairs: each must be
identifiable from the back by hair and headgear (cap, puff, buzzcut, bun,
helmet, bob).

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Theo | F/B, towards the players, behind the game screen | Standing on his chair seat, knees slightly bent, both arms flung up and out, gown flying open, its hem swept up and wrapped round the pendant lamp (the hem round the lamp can be a separate piece). Long hair falls forward over one shoulder so the upper back is clear | | Usual. Back image only: a clay handprint (Kemi's terracotta-grey) between the shoulders. Only the vantage behind the game screen sees the back |
| Remi | F/B, towards the table centre | Seated upright, knitting at chest height | Knitting (a forearm) | Usual |
| Kemi (invented) | F/B, towards the table centre | Seated upright, clay forearms resting on the table either side of her sheet, head tipped up | | Usual |
| Tamsin (invented) | F/B, towards the table centre | Seated, hands on the table edge, head tipped up | | Usual |
| Dev (invented) | F/B, towards the table centre | Seated, hands on the table, head tipped up | | Usual |
| Jules (invented) | F/B, towards the table centre | Seated, hands on the table, head tipped up | | Usual, helmet on |
| Mei (invented) | F/B, towards the table centre | Seated, sleeve ends resting on the table, head tipped up | | Usual |

The invented reactions look up at the lamp, at nobody.

### G2. Same room, seconds later (9 figures)

The lamp lies on the table.

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Theo (pose not given) | P, towards Remi | Standing on the floor beside his chair, arms held slightly out from his sides, gown hanging straight (default; see "Open questions") | | Usual |
| Remi | P, towards Theo | Standing facing Theo at arm's length, both arms raised to Theo's shoulder height holding the knitting's two ends against Theo's shoulders, as if measuring | Knitting (a forearm) | Usual |
| Kemi | P, towards the hall doorway | Half out of her chair: hips off the seat, knees bent, torso leaning forward, both arms open wide | | Usual |
| Johanne | F/B, into the room from the hall doorway | Mid-step forward, one arm back pulling the roller bag behind her | Roller bag (separate prop, aeroplane sticker to the vantage) | Uniform and cap, silver wings on the cap |
| Veto | P, towards the candle | Standing on the table, one forepaw on the toppling candle | | |
| Tamsin | Reuse G1 | | | |
| Dev | Reuse G1 | | | |
| Jules | Reuse G1 | | | |
| Mei | Reuse G1 | | | |

### 3. Kitchen, 6:40, daylight, week 3 (3 figures)

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Dev | F/B, into the kitchen | Standing, head bowed, both hands just opened at waist height, palms down, fingers spread; the jar hangs in mid-air below them | (Jar in mid-air, lid on, empty, mushroom sticker on the lid) | Usual |
| Margo | P, towards the counter | Standing, one arm extended aiming a spray bottle down at the counter, other arm at her side | Spray bottle | Usual, cream rubber gloves |
| Veto | P, towards the wall | Sitting upright behind the flour sack, tail round his feet; head and back show over the sack | | Reuse 1 |

### 4. Kitchen, 3:10, dark (2 figures)

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Pip | P, towards the counter | Standing at the griddle on the counter, sleeves pushed up, one forearm resting on the counter, the other hand holding a pancake; the pancake stack beside him as tall as his arm | Pancake | Hoodie, hood up; cream flour to the elbows and on his socks |
| Jules | F/B, in the doorway, towards Pip | Standing, both hands pressed flat over the mouth, elbows up, knees locked | | Usual |

### 5. Garden, 8:15, week 3 (4 figures)

The Facts list Dev, Tamsin and Mei as present, and also put Veto beside
the lolly stick.

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Tamsin | P, towards Dev | Standing in the flowerbed beside a jar-sized hole, one foot on the shoulder of a spade planted in the soil (uprooted seedlings on its blade), the other arm extended up and forward holding an open umbrella over Dev; her own head uncovered | Spade; umbrella | Usual |
| Dev (pose not given) | F/B, facing the hole | Standing under the umbrella, head bowed, arms at his sides | | Usual. Could reuse 3 without the jar |
| Mei | F/B, behind the sunroom window, facing the garden | Standing, both sleeve ends flat on the glass at head height, face close to the glass (only the upper half shows; draw the full figure) | | Usual |
| Veto | P, facing not given | Sitting beside the lolly stick | | Reuse 1 |

### 6. Patio and basement window, week 4 (5 figures)

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Veto | P, out into the garden | Mid-leap through the screen door, body stretched long, forelegs reaching forward | | |
| Margo | P, towards the window well | Standing at the patio edge, head and shoulders bent forward looking down, one arm extended down and forward holding the phone over the well, other arm at her side; the binder lies dropped at her feet | Phone | Usual |
| Ignacio | P, towards Margo | Half-risen from sitting on the steps: one foot on a higher step, knee up, one hand pushing off the step, the other arm reaching out towards Margo | | Usual |
| Bart (through the window) | P, towards Jules | Standing bent forward over a plank on trestles, head close to Jules's, pencil behind the ear | | Without overalls |
| Jules (through the window) | P, towards Bart | Standing bent forward over the plank, head close to Bart's, holding the sketchbook open at the arch drawing | Sketchbook, open (arch) | Without raincoat and helmet |

Bart's and Jules's cards serve both views: through the clear upper pane
only their heads and the hook show; through the missing corner of the
frosted lower pane, their bent bodies, the plank, a tape measure and
sawdust.

### 7. Living room, same night (5 figures)

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Margo | P, towards Mei and Dev, back to the doorway | Seated on the sofa, turned, one arm holding the phone out with its screen towards them, the other hand on Mei's wrist | Phone (screen shows the patio view from 6) | Usual |
| Mei | P, towards Margo | Half-risen from the sofa, one wrist held by Margo, the glass at the end of the other sleeve tipping, wine leaving it | Wine glass | Usual |
| Dev | P, facing into the room | Seated, elbows on knees, head in both hands | | Usual |
| Bart | P, towards Jules, in the hall doorway | Standing, head thrown back, holding one side of an open pizza box | Pizza box (shared) | Usual, sawdust on the knees |
| Jules | P, towards Bart | Standing, head thrown back, holding the other side of the box | | Usual |

### 8. Upstairs hall, week 5 (9 figures)

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Margo | P, away from Bart, out of the big bedroom | Leaning forward, feet a stride apart, both arms reaching back behind her gripping a mattress corner, dragging it | Mattress | Usual; the phone in her cardigan pocket (a visible rectangle) |
| Mei | P, down the hall, at the sunroom door | Stooped over a pile of handmade things at her feet (a stool on its side, a chopping board, a bird box), letting the handmade wall shelf fall onto it, one end dropping first | Shelf (acorn branded on its back board) | Usual |
| Dev | P, towards Jules, in his doorway | Mid-kick: the right foot just off the back of a cardboard box he has kicked along the landing, the left fist raised, the right clenched at his side, glaring after it | | Usual |
| Bart | F/B, at the top of the stairs, facing along the hall | Standing, both palms up at waist height, mouth open; the dropped tin of wood stain at his feet | | Usual; the corner of a ring box shows in the bib pocket (front image) |
| Jules | P, towards Dev, behind Bart at the head of the stairs | Crouched over the box as it reaches her, one hand on the box's flap pressing a grey sock down into it | | Without raincoat (default), helmet on |
| Remi (facing not given) | P, on the landing by the Adeyemi door | Standing, knitting at chest height | Knitting (reaches the floor) | Usual |
| Tamsin | P, towards Ignacio | Standing on a stair, turned to Ignacio | | Usual |
| Saoirse | P, towards Ignacio | Standing on a stair on Ignacio's other side, turned to him | | Climbing gear (default) |
| Ignacio | F/B, between them, facing down the stairs | Standing, one hand raised holding a key up by its tag | Key on a BASEMENT tag | Usual |

### 9. Basement, 7:05, week 6 (3 figures)

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Saoirse | P, towards the drum kit | Two strides inside the door, leaning over the kick drum, one hand peeling a sticker off its head | Flame sticker, half peeled | Scrubs and boots; lanyard with hospital staff ID, no sticker (separate prop) |
| Tamsin | P, towards Ignacio, in the doorway | Standing, one arm extended holding a bin bag out towards Ignacio | Bin bag, the denim vest hanging out | Usual, trainers |
| Ignacio | F/B, behind the kit, facing the door | Seated on the drum stool, both sticks raised above his head | Drumsticks | T-shirt, no vest; headphones on his ears |

### 10. Garden, the big night, week 7 (13 figures)

Every tenant in the garden is turned to the arch except Remi, who is
turned to the shed.

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Bart | P, towards Margo | Kneeling on one knee in front of the arch, both hands holding the open ring box out | Ring box, open | Usual, sawdust on the knees |
| Jules | P, towards Margo | Standing beside the arch, holding the sketchbook open with the page towards the vantage | Sketchbook, open (arch) | Usual |
| Margo | P, towards Bart | Standing, one hand holding Mei's hand, the other holding a slip of paper at chest height | Notice slip | Usual |
| Mei | P, towards the arch | Standing beside Margo, one sleeve end joined to Margo's hand | | Usual |
| Pip | P, along the roof ridge | Crouching on the roof ridge, one arm out holding a lit lighter, the other hand holding a card | Lighter; card | Hoodie |
| Kemi and Theo | P, one card, in the shed window | Two figures facing each other, kissing: one with an afro puff, one with hair past the shoulders. Drawn as two flat dark silhouettes against the lit window (default; see "Open questions") | | |
| Remi | P, towards the shed | Standing, knitting at chest height, the knitting trailing three paces behind him on the ground | Knitting | Usual |
| Dev (invented) | P, towards the arch | Standing, arms at his sides | | Usual |
| Tamsin (invented) | P, towards the arch | Standing, arms at her sides | | Usual. Reuse 1 |
| Johanne (invented) | P, towards the arch | Standing, arms at her sides | | Usual |
| Saoirse (invented) | P, towards the arch | Standing, arms at her sides | | Climbing gear (default) |
| Ignacio (invented) | P, towards the arch | Standing, arms at his sides | | Usual |

The Kemi-and-Theo card counts as two figures.

### 10a. Shed door, minutes later (4 figures)

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Remi | P, towards the shed | Standing, feet apart, arms out wide, holding the shed door in both hands clear of its frame | Shed door | Usual, no knitting shown |
| Johanne | P, towards Kemi, behind Remi | Standing, one arm forward with the hand on Remi's shoulder, head turned to Kemi | | Usual |
| Kemi (invented) | P, out of the shed towards the door | Standing, arms at her sides | | In Theo's gown |
| Theo (invented) | P, out of the shed towards the door | Standing, arms at his sides | | In Kemi's smock, off one shoulder |

### 11. Side fence, same night (14 figures)

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Jules | P, facing forward in the cab | Seated, both hands on the steering wheel (seen through the truck's side window) | | Usual, helmet on |
| Bart | P, towards the truck | Standing, feet braced, bent to the weight, both arms dragging the scorched arch clear of the pergola by hand, head turned to the crash | Arch | Usual |
| Saoirse | P, down the roof slope | On the roof, leaning back against a rope tied to the chimney, feet braced on the slope, one arm round Pip | Rope | Climbing gear with a climbing harness |
| Pip | P, down the roof slope | Half-sitting on the roof slope beside Saoirse, one hand on the roof | | Hoodie |
| Firefighter | P, towards Ignacio | Standing, one hand out taking a card | | Turnout gear, white helmet |
| Ignacio | P, towards the firefighter | Standing, one arm out holding a card | Company card | Usual |
| Kemi | Reuse 10a | | | In Theo's gown |
| Theo | Reuse 10a | | | In Kemi's smock |
| Remi (invented) | Reuse 10 | | | |
| Dev (invented) | Reuse 10 | | | |
| Tamsin (invented) | Reuse 1 | | | |
| Johanne (invented) | Reuse 10 | | | |
| Margo (invented) | P, towards the fire | Standing, arms at her sides | | Usual |
| Mei (invented) | P, towards the fire | Standing, sleeves hanging at her sides | | Usual |

### 12. Dining room, same night, everyone wet (13 figures)

Layout from the Facts: Remi at one corner of the table, Johanne at his right
shoulder, Kemi across the corner from them, her back to the glazed door.
All thirteen cards are wet (see "Costume variants"); no card from earlier
can be reused.

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Kemi | P, towards Remi | Stepping backwards, weight on the back foot, one elbow thrust back through a pane of the glazed door behind her | | In Theo's gown, wet |
| Theo | P, towards Remi | Standing beside Kemi, one arm reaching out towards the scarf | | In Kemi's smock, wet |
| Remi | P, towards Kemi | Standing at the table corner, left arm forward with the hand open and empty, fingers spread, just let go; right arm raised to Johanne's neck winding the scarf | Finished olive scarf. (The ring falls through the air between his hand and the table: a separate prop) | Usual, wet, no needles |
| Johanne | P, towards Kemi | Standing at Remi's right shoulder, one arm stretched out towards Kemi holding a necklace of clay beads by its two ends, clasp undone | Necklace | Uniform and cap without the neck scarf (default), wet |
| Bart | P, into the room, in the garden doorway | Leaning back, both arms tilting the scorched arch through the doorway | Arch, scorched | Usual, wet |
| Pip | P, towards Dev | Standing, both arms out holding a plate of pancakes | Plate of pancakes | Hoodie under a foil blanket, wet |
| Dev | P, towards Pip | Standing, one hand holding the jar lid up | Jar lid (mushroom sticker) | Usual, wet |
| Jules (invented) | F/B, between Pip and Dev | Standing, arms at their sides | | Usual, wet |
| Margo | P, towards the arch, at the head of the table | Standing, one hand flat on the table on a face-down slip, head turned to the garden doorway | (Slip, face down on the table) | Usual, wet |
| Mei (invented) | P, at Margo's side | Standing, sleeves hanging at her sides | | Usual, wet |
| Tamsin (invented) | F/B, beside Dev | Seated, hands on the table | | Usual, wet |
| Saoirse (invented) | P, behind Johanne | Standing, arms at her sides | | Climbing gear (default), wet |
| Ignacio (invented) | F/B, alone at the far end | Standing, arms at his sides | | Usual, wet |

### 13. Driveway, move-out, week 9 (13 figures)

Every tenant except Saoirse, Pip, and Veto in a carrier. Nobody but Johanne
is in a vehicle.

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Johanne | P, facing forward in the estate car | Seated at the wheel, both hands on it, looking straight ahead | | Uniform and cap (silver wings) |
| Jules | F/B, standing on the truck's tailgate, facing the drive | Standing, both arms still straight out forward and down, as after a push | | Usual, no helmet |
| Dev | P, towards Margo | Standing, one arm out pressing a key into Margo's hand | Door key on a mushroom-sticker fob | Usual |
| Tamsin | P, towards Margo, behind Dev | Standing close behind Dev, chin resting on his shoulder | | Usual |
| Margo | P, towards Dev | Standing, one hand out palm up receiving the key, the other hand holding Mei's | | Without cardigan (default) |
| Mei | P, towards Margo | Standing, one sleeve end joined to Margo's hand | | In Margo's teal cardigan over her jumper |
| Bart (invented) | P, by the truck | Standing, arms at his sides, the wedding ring on the visible hand | | Usual |
| Kemi | P, towards Theo, by the camper van | Standing, holding Theo's hand | | Usual (own clothes) |
| Theo | P, towards Kemi | Standing, holding Kemi's hand | | Usual (own clothes) |
| Remi | P, by the estate car | Standing alone, knitting at chest height | Pink knitting | Usual |
| Ignacio | F/B, in the front doorway, facing the drive | Standing, a mug in one hand, a ring of eleven keys hanging from the other | Mug; key ring | Usual, slippers |
| Pip (invented) | P, facing the drive | Standing, arms at his sides | | Hoodie |
| Veto | Front, inside the carrier | Sitting, face behind the carrier's grille; drawn into the carrier prop | (Carrier) | |

### 14. Basement, epilogue (1 figure)

| Figure | View, facing | Pose | Holds | Costume |
|---|---|---|---|---|
| Ignacio | P, towards the wall | Standing, both hands holding a drill to the wall at chest height, the brass plate against the wall | Drill | Usual |

### Counts

| Moment | Figures | Of which reuse |
|---|---|---|
| 1 | 12 | 0 |
| 2 | 3 (two figures and Pip's face) | 0 |
| G1 | 7 | 0 |
| G2 | 9 | 4 (Tamsin, Dev, Jules, Mei) |
| 3 | 3 | 1 (Veto) |
| 4 | 2 | 0 |
| 5 | 4 | 1 (Veto); 2 if Dev reuses 3 |
| 6 | 5 | 0 |
| 7 | 5 | 0 |
| 8 | 9 | 0 |
| 9 | 3 | 0 |
| 10 | 13 (Kemi and Theo on one card) | 1 (Tamsin) |
| 10a | 4 | 0 |
| 11 | 14 | 6 (Kemi, Theo, Remi, Dev, Tamsin, Johanne) |
| 12 | 13 | 0 |
| 13 | 13 | 0 |
| 14 | 1 | 0 |
| **Total** | **120 placements** | **13 (14 with Dev in 5)** |

About 106 distinct pose drawings (105 if Dev reuses 3 in 5): 120
placements, less 13 reuses, less one because the shed-window card in 10
is two figures on one drawing. Three are partial cards (the face in the
wardrobe, the shed window, Veto in the carrier). About 86 are single
images (profiles, plus the three partial cards) and 20 are front/back
pairs: about 126 accepted images, before reference sheets.

## Props

Every object the Facts name, drawn blank. Large furniture, walls, doors,
windows, the counter, the table and the sofa are boxes in code unless
listed. "Sticker" and "Lettering" mean a decal added in code.

### Paper, cards and identity

| # | Prop | Moments | States and notes |
|---|---|---|---|
| 1 | Sticker sheet (twelve) | Throughout | Done |
| 2 | Cap wings | G2, 10, 10a, 12, 13 (on Johanne's cap) | One decal: a uniform badge, silver spread wings round a small navy roundel, no cream border. Not gold (not the star), not the aeroplane. Not on any post |
| 3 | House binder | 1 (open, Margo), 6 (dropped at her feet), 13 (on the hatchback's dashboard) | Cream, ring-bound. Closed and open. Sticker: gold star (1, 13) |
| 4 | Wedding photograph, Margo and Bart | 1 | Framed, on the hall wall: the tallest figure in a headwrap and the widest figure with a beard, in wedding clothes |
| 5 | Wedding photograph, Kemi and Remi | 8 | Framed, outside their door: the afro-puff figure and the round figure in a cap |
| 6 | Banner | 1 | Hand-painted paper banner across the hall. Lettering |
| 7 | Name strip | 1 | A strip of the same painted paper on the pantry door. Lettering |
| 8 | Post | 1 (piles at the foot of the stairs; the tallest pile has several parcels), 8 (two door piles; two parcels), 9 (on the basement floor) | One sheet of envelopes, padded envelopes and small parcels with blank labels. Lettering on named items only; the others turned away or blank |
| 9 | Parcel senders | 8 | Two printed sender marks, words first: KILN & CLAY SUPPLY CO under a small potter's wheel; THE WOOL BARN under a small ball of wool with crossed needles (not a ball with a tail). Never sticker art |
| 10 | Character sheet | G1 (six) | See "Blank props". Lettering |
| 11 | Party roster | G1 | On the fridge, seen through the kitchen door. Seven rows. Lettering and stickers |
| 12 | Game screen | G1, G2, 13 (in the camper van's back window) | Folded three-panel cardboard screen, dragon and castle doodles. Sticker: die, on the outside |
| 13 | Map | G2 | Paper map on the table, alight under the candle |
| 14 | Bin rota | 3 | On the fridge, torn off below the fourth row. Lettering and stickers |
| 15 | Calendar page | 3 (week 3), 7 (week 4, seen through the doorways, read in the kitchen), 12 (week 7, seen through the door, read in the kitchen) | A wall planner about 1.2 x 0.8 m, four drawing pins; three sets of decals (see "The calendar") |
| 16 | House agreements poster | 3 (kitchen), 14 (basement) | Under A1. Lettering: all nine rules, the same in both |
| 17 | Phone | 6 (raised), 7 (held out, screen lit), 8 (in Margo's cardigan pocket) | Ink brown. In 7 the screen shows the patio view from 6: a screenshot of the engine from the patio vantage |
| 18 | Key on a tag | 8 | One key on a cream tag. Lettering |
| 19 | Hospital staff ID and lanyard | 9 | Clip-on staff ID card: a photo square, ST BRIDE'S HOSPITAL, S. QUINN RN. No sticker on the card or the lanyard. Lettering |
| 20 | Gig poster | 9 | On the basement door: blank title band, abstract graphic, no sticker shapes. Lettering |
| 21 | Tutor book | 9 | On the music stand, cover facing out. Lettering |
| 22 | Notice slip | 10 (in Margo's hand), 12 (face down under her hand) | Printed form with a handwritten line. Lettering in 10; blank back in 12 |
| 23 | Card on the roof | 10 | Small card in Pip's hand. Lettering |
| 24 | Company card | 11 | Business card Ignacio hands over. Lettering |
| 25 | Sketchbook | 1 (sticking out of the tote), 6 and 10 (open at the arch drawing), 13 (open at the staircase drawing, on the truck's dashboard) | Cream cover. Closed; open at an arch on two posts (ink line drawing); open at a staircase with measurement lines (numbers in code) |
| 26 | Photo-booth strip | 13 | Tucked in the estate car's sun visor. A strip of frames; the braid figure and the low-bun figure, kissing |
| 27 | Hospital shift rota | 13 | Hanging from the estate car's mirror, one day ringed. Lettering |
| 28 | Key ring | 13 | Eleven identical house keys, each on a plain tag. Numbers in code |
| 29 | Door key on fob | 13 | One key on a fob. Sticker: mushroom |
| 30 | Brass plate | 14 | Lettering |
| 31 | Deposit envelopes | 14 | Twelve, on the desk. Lettering |
| 32 | Instruction letter | 14 | On the desk. Signature in code |
| 33 | HOLD tray and sheet | 14 | Desk tray with a label, one sheet in it. Lettering |

### Carpentry and the arch

| # | Prop | Moments | States and notes |
|---|---|---|---|
| 34 | Arch | 6 (a plank on trestles), 9 (tall, under a dust sheet), 10 (finished), 11 (dragged clear by hand, scorched), 12 and 13 (scorched) | The size of a bed's headboard on two posts. Carving (M & B, XX YEARS) added as carved-look lettering in code. In 9 only "& B" and "XX" show, from behind the sheet. Scorched state: charred flat tones on one side |
| 35 | Dust sheet | 9 | Draped over the arch; open at the back |
| 36 | Toolbox | 2 (open, at Bart's feet), 13 (in the truck) | Sticker: acorn on the lid |
| 37 | Handsaw | 2 | |
| 38 | Tape measure, sawdust | 6; sawdust also 7 and 10 on Bart's knees | Sawdust as flecks on the plank and the floor |
| 39 | Hook with clothes | 6 | One hook holding rust overalls and a yellow raincoat |
| 40 | Tin of wood stain | 8 | Dropped, brush still in it. Acorn branded on the label |
| 41 | Handmade shelf, and the pile under it | 8 | A wall shelf: back board with a shaped crest, shelf board, two scrolled brackets. On the floor under it a three-legged stool, a chopping board, a bird box. Each has the acorn burnt in as a maker's mark (dark, no border), about 10 cm on the shelf's back board |
| 42 | Ring box | 8 (corner showing in the bib pocket), 10 (open, ring inside) | |
| 43 | Wedding rings | 12 (Remi's, held out at his fingertips), 13 (Bart's, on his hand) | Plain brass bands, drawn larger than life so they read |

### Furniture and the house

| # | Prop | Moments | States and notes |
|---|---|---|---|
| 44 | Wardrobe | 1 (carried; one leg splintered; a grey sock caught in its door; corner in the plaster), 2 (half through the doorway; a gap in its back panel), 13 (lying in the drive, run over) | A box in code with drawn faces: door, splintered leg, back panel with the gap, crushed state |
| 45 | Grey sock | 1 (caught in the wardrobe door), 8 (pushed into the box) | |
| 46 | Sleeping bag | 2 (inside the wardrobe), 13 (in the truck) | Grey |
| 47 | Torch | 2 | Inside the wardrobe |
| 48 | Mattress | 8 | Being dragged; drag-mark decal on the floor |
| 49 | Cardboard box | 8 | Held out by Dev, a yellow raincoat sleeve hanging out, a grey sock being pushed in |
| 50 | Pendant lamp | G1 (leaving the ceiling, wrapped in the gown's hem), G2 (on the table; cord still swinging) | |
| 51 | Candle | G2 | Toppling, lit |
| 52 | Doormat | 1 | Rucked up under Ignacio's foot |
| 53 | Glazed door | 12 | The dining-room door, one pane cracked round Kemi's elbow |
| 54 | Basement door | 9 | Hanging from one hinge, a boot print in the middle. Gig poster on it |
| 55 | Screen door | 6 | Torn by Veto's leap |
| 56 | Basement window | 6 | In a well below the patio: frosted lower pane with a missing corner, clear upper pane. Texture in code |

### Kitchen and food

| # | Prop | Moments | States and notes |
|---|---|---|---|
| 57 | Starter jar | 3 (lid on, empty, scraped to the glass, in mid-air), 4 (open, scraped out, a crusted spatula standing in it, its lid beside it), 12 (lid only, in Dev's hand), 13 (a new jar, belted into the small car) | Same jar shape in 3 and 4. Sticker: mushroom on the lid (3, 4, 12, 13) |
| 58 | Spray bottle and rubber gloves | 3 | Gloves cream |
| 59 | Flour sack | 3 | Blank |
| 60 | Fruit bowl | 3 | Floury paw prints lead to it |
| 61 | Griddle and pancake stack | 4 | Griddle on the counter; stack as tall as Pip's arm |
| 62 | Plate of pancakes | 12 | |
| 63 | Wine glass | 7 | Tipping, wine leaving it |
| 64 | Pizza box | 7 | Open |
| 65 | Mug | 13 | Ignacio's |

### Garden, fire and rescue

| # | Prop | Moments | States and notes |
|---|---|---|---|
| 66 | Spade | 5 | Uprooted seedlings on the blade |
| 67 | Umbrella | 5 | Open |
| 68 | Lolly stick | 5 | Stood up in the soil; a mushroom drawn on it in marker (hand-drawn, not a sticker) |
| 69 | Seedlings with plant markers | 5 | Several markers; sticker: leaf on each |
| 70 | Pergola | 10, 11 (alight) | Flame shapes in flat tones; a smoke trail from the roof ridge |
| 71 | Lighter | 10 | Lit |
| 72 | Shed door | 10a | Held off its frame |
| 73 | Kiln, potter's wheel, shelf of dice | 10a (inside the shed); the wheel also 13 (in the camper van) | Sticker: chilli on the wheel |
| 74 | (Tow rope: removed) | | No rope in 11: the truck is being moved out of the fire engine's way |
| 75 | Flattened fence | 11 | Side fence panels, flattened |
| 76 | Climbing kit | 1 (rope coil; climbing helmet in hand), 11 (harness; rope to the chimney), 13 (climbing helmet in the estate car) | Helmet cream; sticker: flame on it in 13 |
| 77 | Firefighter's ladder | 11 | Short of the roof |
| 78 | Foil blanket | 12 | Round Pip |
| 79 | Clay bead necklace | 12 | Clasp undone, held by its ends |

### Basement

| # | Prop | Moments | States and notes |
|---|---|---|---|
| 80 | Drum kit | 9 | Kick drum, stool, cymbals; music stand. Stickers: lightning on the kick drum head, flame beside it (being peeled) |
| 81 | Bin bag | 9 | Black, the denim vest hanging out (the vest drawn from Ignacio's sheet) |
| 82 | Desk and drill | 14 | |

### Vehicles and move-out

Vehicles are flat cutout cards in side view, with doors as separate
pieces so they can stand open in 13.

| # | Prop | Moments | States and notes |
|---|---|---|---|
| 83 | Truck | 11 (reversed through the side fence to clear the drive for the fire engine: tail in the garden, front wheels on the drive, reversing lights on, driver's door ajar; Jules in the cab looking back), 13 (doors open; the arch roped down in the back; tailgate down) | Door lettering in code. Before: LINDQVIST WOODWORKS. After: LINDQVIST & ABERNATHY WOODWORKS, the last two words in fresh paint (brighter, slightly uneven) |
| 84 | Hatchback | 13 | Boxes, the binder on the dashboard |
| 85 | Small car | 13 | The new jar belted into the back seat; a skull sticker on the seat where the carrier goes |
| 86 | Estate car | 13 | Reversed over the wardrobe into the snapped gatepost. Roller bag, knitting bag, climbing helmet; photo strip in the visor; shift rota on the mirror |
| 87 | Camper van | 13 | Game screen in the back window, potter's wheel |
| 88 | Fire engine, nose only | 11 | In the drive |
| 89 | Moving boxes | 13 | Plain cardboard, one sticker each (see "Sticker placements") |
| 90 | Roller bag | G2, 13 | Plain ink-brown, side panel for a sticker: aeroplane |
| 91 | Knitting bag | 13 | Sticker: yarn |
| 92 | Cat carrier | 13 | Cream or ink, a grille at the front with Veto behind it |
| 93 | Snapped gatepost | 13 | |

Total: 93 entries. Counting each state separately (binder open and closed,
three sketchbook pages, the arch in five states, the wardrobe in three, the
jar in four, the truck door before and after, three calendar pages, two
wedding photographs, the post sheet), about 115 drawings, many of them
small. Decals: cracked tile (3), scorch on the counter (4), floury paw
prints and sock prints (3), burn on the table (G2), wine stain (7), drag
marks (8), boot print (9), gouge in the plaster (1), sawn door frame (2),
drill holes (14).

## Lettering

Text on props is how the game gives out names, so it has to be exact and
legible. Every piece is added in code; the prop is drawn blank. Clocks are
lettering too. Text not in the Facts is not shown: other post, other house
rules and other deposit deductions are blank, turned away or scribbled.

There are no fixtures. An object with lettering appears only in the
moments whose Facts list it. The one exception is the lease, which is part
of the interface, not the scene:

| Object | Where | Exact text |
|---|---|---|
| Lease | Interface (clipboard) | Twelve lines, in this order, each an initial, a surname and a move-in date: M. Okafor 1st, B. Lindqvist 1st, D. Raghunathan 3rd, K. Adeyemi 4th, R. Adeyemi 4th, T. Vale 6th, I. Beltrán 7th, T. Marchetti 8th, S. Quinn 9th, J. Brandt 10th, M. Zhao 11th, J. Abernathy 12th; the lessor's countersignature at the foot |

Lettering by moment, verbatim from the Facts:

| Moment | Object | Exact text |
|---|---|---|
| 1 | Banner, hand-painted | WELCOME JULES |
| 1 | Strip on the pantry door | JULES |
| 1 | Post, tallest pile at the foot of the stairs | NORDWIND AIRWAYS / PAYROLL printed small in the top left corner as the sender; J. BRANDT and the address in the middle |
| G1 | Character sheets, clockwise from Theo | SIR PURL (Remi), BRICK (Kemi), GRAVEDIGGER NAN (Tamsin), BROTHER CRUMB (Dev), POCKET (Jules), MOSS (Mei) |
| G1 | Party roster on the fridge, seven lines, each a name and a sticker, no other words | SIR PURL / BRICK / GRAVEDIGGER NAN / BROTHER CRUMB / POCKET / MOSS / DM |
| 3 | Oven clock | 6:40 |
| 3 | Bin rota on the fridge, four rows, torn below | OKAFOR / RAGHUNATHAN / VALE / ZHAO |
| 3 | Calendar, week 3 | Thursday: GAME PREP; KILN (see "The calendar") |
| 3 | House agreements poster, all nine rules | HOUSE AGREEMENTS / 1. DISHES DONE THE SAME DAY / 2. QUIET AFTER ELEVEN / 3. LABEL YOUR FOOD / 4. NEW CONNECTIONS ARE ANNOUNCED AT HOUSE MEETING / 5. KEEP THE CALENDAR UP TO DATE / 6. NO DRUMS BEFORE NINE / 7. NOBODY DATES THE LANDLORD / 8. BINS BY THE ROTA / 9. THE CAT DOES NOT GET A VOTE |
| 4 | Oven clock | 3:10 |
| 5 | Oven clock, through the window | 8:15 |
| 7 | Calendar, week 4 | Tuesday: OUT; LIFE DRAWING. Thursday: GAME PREP; KILN |
| 8 | Post at the big bedroom's door, one pile | M. OKAFOR / B. LINDQVIST |
| 8 | Post at Mei's feet, at the sunroom door | M. ZHAO |
| 8 | Parcels outside another door, one pile | K. ADEYEMI (potter's-wheel logo) / R. ADEYEMI (ball-of-wool logo) |
| 8 | Key tag in Ignacio's hand | BASEMENT |
| 9 | Wall clock | 7:05 |
| 9 | Hospital staff ID on the lanyard | ST BRIDE'S HOSPITAL / S. QUINN / RN, beside a photo square |
| 8 | Parcel senders | KILN & CLAY SUPPLY CO; THE WOOL BARN |
| 9 | Post on the floor inside the door | I. BELTRÁN |
| 9 | Gig poster on the door | IGNACIO BELTRÁN TRIO |
| 9 | Tutor book on the music stand | BACKBEAT |
| 9 | Carving, seen from behind the dust sheet only | & B / XX |
| 10 | The arch, carved | M & B / XX YEARS |
| 10 | Slip in Margo's right hand | NOTICE TO QUIT, RECEIVED, BACKBEAT PROPERTIES LTD. REASON FOR LEAVING, then in handwriting: HIS TUESDAYS |
| 10 | Card on the roof | LIGHT WHEN SHE SAYS YES |
| 11 | Truck door | LINDQVIST WOODWORKS |
| 11 | Card Ignacio hands the firefighter | BACKBEAT PROPERTIES LTD |
| 12 | Notice slip, face down | None visible |
| 12 | Calendar, week 7 | Tuesday: OUT; LIFE DRAWING. Thursday: GAME PREP; KILN |
| 13 | Truck door | LINDQVIST & ABERNATHY WOODWORKS (& ABERNATHY in fresh paint) |
| 13 | Sketchbook on the truck's dashboard | Measurements on the staircase drawing (values not given) |
| 13 | Hospital shift rota on the estate car's mirror | Today ringed (contents not given) |
| 13 | Key ring in Ignacio's hand | Eleven plain tags, numbered (numbers not given) |
| 14 | Brass plate | BACKBEAT PROPERTIES LTD, REGISTERED OFFICE |
| 14 | Deposit envelopes on the desk, twelve | Each an initial and surname, one per lease line, with a pencilled deduction; I. BELTRÁN's reads LESS FRONT HALL GOUGE |
| 14 | Instruction letter | Signed in the same hand as the lessor's line on the lease |
| 14 | House agreements poster | The same nine rules as in 3 |
| 14 | Desk tray label | HOLD |
| 14 | Sheet in the tray | NOTICE TO QUIT, M. OKAFOR, REASON FOR LEAVING: HIS TUESDAYS, dated week 6, no countersignature |

Carved letters (9, 10, and on the scorched arch in 12 and 13 if they show)
are drawn in code as cut shapes with one darker flat tone inside; check
them at the vantage distance.

## Sticker placements

Decals, following the Facts exactly. Every placement must pass the
in-engine step of the sticker acceptance test.

| Moment | Object | Sticker |
|---|---|---|
| 1 | Cover of the house binder in Margo's hands | Gold star |
| 2 | Lid of the toolbox | Acorn |
| 2 | Jules's bike helmet | Rainbow |
| G1 | Outside of the game screen | Die |
| G1 | Party roster, one per line, in line order | Yarn, chilli, skull, mushroom, rainbow, leaf, die (DM) |
| G2 | Johanne's roller bag | Aeroplane |
| 3 | Lid of the jar below Dev's hands | Mushroom |
| 3 | Bin rota, one per row | Gold star (OKAFOR), mushroom (RAGHUNATHAN), skull (VALE), leaf (ZHAO) |
| 3 | Calendar, week 3 | See "The calendar" |
| 4 | Lid beside the jar | Mushroom |
| 5 | Plant markers among the seedlings | Leaf, on each |
| 5 | Lolly stick | Mushroom, hand-drawn in marker, not a sticker |
| 7 | Calendar, week 4 | See "The calendar" |
| 8 | Back board of the shelf Mei is dropping, and the stool, board and bird box under it (branded, not stuck on) | Acorn |
| 8 | Dropped tin of wood stain (branded on the label) | Acorn |
| 9 | Kick drum | Lightning, and beside it flame (half peeled, in Saoirse's fingers) |
| 10a | Potter's wheel in the shed | Chilli |
| 12 | Jar lid in Dev's hand | Mushroom |
| 12 | Calendar, week 7 | See "The calendar" |
| 13 | Hatchback | Leaf on the boxes; gold star on the binder on the dashboard |
| 13 | Truck | Acorn on the toolbox; rainbow on the bike helmet |
| 13 | Small car | Mushroom on the new jar's lid; skull on the seat |
| 13 | Estate car | Aeroplane on the roller bag; yarn on the knitting bag; flame on the climbing helmet |
| 13 | Camper van | Die on the game screen; chilli on the potter's wheel |
| 13 | Key fob in Dev's hand | Mushroom |

No sticker appears on Ignacio's belongings in 13: nothing of his is in a
vehicle.

## The calendar

A week-to-view planner on the kitchen wall, seen three times. One blank
page; the entries are decals.

- A **pair** is two stickers side by side on one day, with no word.
- A **single entry** is one sticker with a word beside it, on its own line.
  Two single entries on one day sit one above the other, clearly apart, so
  they never read as a pair.
- Nothing is ever crossed out.

| Seen in | Week | Pairs | Single entries |
|---|---|---|---|
| 3 | 3 | Star and acorn. Acorn and leaf. Mushroom and rainbow. Skull and lightning. Chilli and yarn | Thursday: die, GAME PREP; chilli, KILN |
| 7 | 4 | Star and mushroom. Mushroom and skull. Lightning and flame. Flame and aeroplane | Tuesday: acorn, OUT; rainbow, LIFE DRAWING. Thursday: die, GAME PREP; chilli, KILN |
| 12 | 7 | Star and leaf. Star and mushroom. Aeroplane and chilli. Chilli and yarn. Yarn and die | Tuesday: acorn, OUT; rainbow, LIFE DRAWING. Thursday: die, GAME PREP; chilli, KILN |

The design does not say which days the pairs fall on. Default: one pair
per day on Monday, Wednesday, Friday, Saturday and Sunday, in the order
listed (week 4 leaves Sunday empty), so Tuesday and Thursday carry only
their single entries. Day headings are lettering; their form is an open
question.

## Production order

Figure counts are placements; accepted-image counts include front/back
pairs.

| Stage | What | Figures | Accepted images (about) |
|---|---|---|---|
| 0 | Reference sheets for the other eleven tenants, Pip and Veto (experiment 4, after fixing the handoff file as listed below); line-up checks; then the firefighter and the three costume sheets | — | 17 |
| 1 | Sticker test steps 1 and 2 (16 px solid, foreshortened) | — | 0 |
| 2 | First slice, chapters 1 to 3: moments 1, 2, G1, G2, 3, 4, 5, with their props and decals | 40 (34 distinct) | 46 figure images, about 30 prop images |
| 3 | Notebook sketches (thirteen faces), so the slice is playable | — | 13 |
| 4 | Playtest the slice; run the in-engine sticker test on its placements | — | 0 |
| 5 | Chapter 4: moments 6, 7, 8, 9 | 22 | 25 figure images, about 25 prop images |
| 6 | Chapter 5: moments 10, 10a, 11, 12 | 44 (36 distinct drawings) | 39 figure images, about 25 prop images |
| 7 | Chapter 6: moment 13, with the five vehicles | 13 | 15 figure images, about 20 prop images |
| 8 | Epilogue: moment 14 | 1 | 1 figure image, about 8 prop images |

Slice detail: 1 (12), 2 (3), G1 (7), G2 (9, four reused), 3 (3), 4 (2),
5 (4). The slice needs Pip, Veto and all twelve tenants' sheets, but not
the firefighter's or the costume sheets.

## Handoff files that need updating

`handoff/04-cast-sheets.md` was written before draft 6. Before experiment
4 is run:

- Pip: height 70, not 82 (717 px at Margo = 1024, 358 px in the lineups);
  hood up with curls showing, not hood down.
- Ignacio: a short-sleeved T-shirt under the vest (navy by default), not a
  cream sleeveless top with bare arms; drop "sleeves" from his forbidden
  list and change his silhouette feature from "bare arms" to "vest".
- Tamsin: trainers, not boots.
- Jules: a sketchbook sticking out of the tote (or leave the tote plain on
  the sheet and add the sketchbook as a prop).
- Johanne: keep the prompt's ban on badges and wings; the silver cap wings are a
  decal added afterwards. Draw the cap front plain.
- The pairs table there lists Jules and Pip as "close in height"; they are
  now a head apart.

## Open questions

Defaults used above are marked "default" in the tables.

1. Theo in G2: the Facts give no pose, but Remi holds the knitting against
   Theo's shoulders, which he cannot reach if Theo is still on his chair.
   Default: Theo standing on the floor facing Remi.
2. Kemi and Theo in the shed window in 10: own clothes or already swapped?
   The swap rule starts at 10a. Default: dark silhouettes against the lit
   window, so clothes do not show.
3. Jules in 8: a yellow raincoat sleeve hangs out of Dev's box. Is Jules
   wearing a raincoat? Default: no raincoat, helmet on.
4. Johanne in 12: "her own neck is bare", but her uniform includes a striped
   neck scarf. Default: no neck scarf in 12. Was she wearing the necklace
   in any earlier moment? Default: no.
5. Margo in 13: Mei wears Margo's cardigan. Default: Margo without a
   cardigan.
6. Ignacio's T-shirt: colour not given. Default: navy, so his colour
   survives in 9.
7. Saoirse's clothes in 8, 10 and 12 ("scrubs, or climbing gear"); and
   does she still wear the harness in 12? Default: climbing gear in all
   three, harness off in 12.
8. Veto in 5 is in the Facts but not in the "Present" line. Drawn.
9. Veto in 13 is "in a carrier": who holds it, or where does it stand?
   Default: on the drive by the small car, held by nobody.
10. Pip in 13 has no position or pose. Default: neutral, standing on the
    drive away from any vehicle.
11. Remi's knitting in 10a and 11 is not mentioned. Default: not shown in
    10a; in 11 as in 10.
12. Is the arch scorched in 11 (dragged clear of the burning pergola)?
    Default: not yet. Do the carved letters show on the scorched arch in 12
    and 13?
13. Does the arch drawing in the sketchbook (6, 10) show the carved words?
    Default: no, the arch shape only.
14. Rings: Bart's ring is stated only in 13 and Remi's only in 12. Are
    they drawn in earlier moments? Default: no.
15. The rainbow sticker on Jules's helmet is stated only in 2 and 13; the
    gold star on the binder in 1 and 13. Default: their stickered faces
    are turned away elsewhere.
16. Calendar: which days the pairs fall on, and the form of the day
    headings (MON, MONDAY, with dates or without) are not given.
17. Lettering not given: the staircase measurements (13), the shift rota's
    contents (13), the numbers on the eleven key tags (13), the other
    eleven deposit deductions (14), the instruction letter's text (14),
    the form of the date "week 6" on the HOLD sheet (14), the other post
    in 1 and the month of the move-in dates on the lease.
18. Wedding photographs: drawn in wedding clothes in their signature
    colours, or neutral? Default: signature colours, features first.
19. The firefighter's helmet: Pip is not given it in draft 6; dropped.
