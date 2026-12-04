# Art brief for image generation (draft 1)

Notes to hand to an image model. Read docs/design.md first for who is who.
No spoilers are needed to draw the character sheets; scene poses are spoilers.

## What the game needs

The house is simple 3D built in code. Everything drawn is a flat cutout
placed in it, like a paper theatre. So the assets are:

1. Character cutouts: one PNG per person per pose, front and back.
2. Bird marks: seven icons, used on doors, mugs, stickers and labels.
3. Readable props: calendar pages, labels, parcels, the banner, the poster.
4. Notebook sketches: one head-and-shoulders drawing per person.

Furniture, walls and floors are not drawn; they are flat-coloured boxes.

## Style, to paste at the top of every prompt

> Cut-paper gouache illustration. Flat shapes with slightly uneven hand-cut
> edges, visible paper grain, no outlines, no gradients, no shading beyond
> one darker flat tone per colour. Limited palette: warm cream paper
> (#FBF6EC), ink brown (#1F1B16), and one signature colour per character.
> Faces are minimal: two dots and a simple mouth, expression carried by
> posture. Adult proportions, about seven heads tall. Full figure, feet
> included, standing on nothing. Plain transparent background, no ground
> shadow, no text, no border. Orthographic view, eye level, no perspective
> distortion.

Deliberately not: pixel art, 1-bit dithering, monochrome, photorealism,
anime, 3D render.

## Technical requirements

- Transparent PNG, figure tightly cropped, about 1024 px tall.
- Same scale for everyone: generate each person on a sheet with a height
  bar, then crop. Relative heights are in the table below.
- Front and back of the same pose must match in outline when mirrored,
  since the game swaps them depending on where the player stands.
- Every character must be recognisable as a black silhouette alone. Check
  this before accepting a sheet.
- The signature colour is on the largest garment in every pose, including
  pyjamas and work clothes. It is how players track a person across scenes.

## Characters

Generate a reference sheet first (neutral standing, front, back and
three-quarter), approve it, then attach it to every later pose prompt for
that character.

| Name | Pronouns | Height | Signature colour | Fixed features | Never without |
|---|---|---|---|---|---|
| Margo | she | Tallest | Teal #1F7A7A | Dark brown skin, patterned headwrap, long open cardigan to the knee, reading glasses on a neck chain, fifties | The chain glasses |
| Bart | he | Tall, widest | Rust #B5532A | Pale, full grey-blond beard, bib overalls, rolled sleeves, fifties | Pencil behind right ear |
| Dev | he | Medium | Mustard #D2A12C | Brown skin, hair in a top bun, round wire glasses, apron over a tee, thirties | Flour on the apron |
| Tamsin | she | Medium-short | Violet #6E4BA3 | Pale, bleached buzzcut, full tattoo sleeves in flat ink-brown, loose band tee, thirties | The sleeves, even in pyjamas |
| Nacho | he | Medium-tall, lanky | Navy #2B3F6B | Tan skin, shaggy black hair, sleeveless denim vest, headphones round neck, late twenties | Drumsticks in back pocket |
| Saoirse | she | Medium, athletic | Red #C23B3B | Freckled, one long red braid to the waist, scrubs or climbing trousers, thirties | The braid |
| Wen | she | Shortest | Green #4E8B4A | East Asian, chin-length bob, jumper three sizes too big, sleeves over hands, twenties | A plant, when hands are free |
| Jules | they | Medium-short | Yellow #E5C33A | Light brown skin, curly hair under a bike helmet, raincoat to mid-thigh, tote bag, twenties | Helmet on or clipped to the bag |
| Veto | cat | Knee-high | Ink brown | Lean black cat, one torn ear, permanently unimpressed | The torn ear |

### Reference sheet prompt template

> [STYLE BLOCK]
> Character reference sheet for one person, three full-length views side by
> side: front, back, three-quarter. Neutral standing pose, arms relaxed.
> [FIXED FEATURES]. Largest garment in [COLOUR NAME, HEX]. Always has
> [NEVER WITHOUT]. A thin height bar on the left edge.

### Pose prompt template

> [STYLE BLOCK]
> Same character as the attached reference sheet, same clothes and colours.
> Pose: [POSE]. Two versions of the identical pose: seen from the front and
> seen from directly behind. Frozen mid-action, like a single film frame.

Write poses as body positions, not as story: "leaning back, right arm fully
extended after throwing, weight on the front foot", not "furious at her
husband". The model draws posture better than motive, and it keeps the
prompts free of spoilers.

## Bird marks

Seven icons, one sheet, so they match: heron, magpie, owl, nightjar,
kestrel, wren, cuckoo. (Heron is shared by two people.)

> [STYLE BLOCK, minus the figure sentences]
> A set of seven bird icons in a row, each a single flat ink-brown paper
> shape on cream, side view facing right, simplified to the fewest shapes
> that still read as the species: [LIST]. Same size, evenly spaced. Each
> must be distinguishable at 32 pixels.

Test them at mug size before accepting. Nightjar and cuckoo are the pair
most likely to be confused; exaggerate the nightjar's wide flat head and the
cuckoo's long tail.

## Readable props

Text on props is how the game gives out names, so it has to be legible and
exact. Image models are unreliable at lettering. Recommended: generate these
without text and add the lettering in an editor, or draw them in code.

- Kitchen calendar: one page per scene it appears in (scenes 2, 3, 5, 8),
  with bird-sticker pairs on dates. Best generated in code from the
  relationship data so it cannot drift from the puzzle.
- Mail slots, door plaques, mugs, napkin rings: bird mark only.
- WELCOME JULES banner, hand-painted.
- Gig poster: IGNACIO BELTRÁN TRIO.
- Hospital badge: S. QUINN RN.
- Parcel label: D. RAGHUNATHAN.
- Vet card: VETO, C/O T. VALE.
- Thesis cover: ZHAO, W.
- Truck door: LINDQVIST JOINERY.

## Order of work

1. Style test: one character (Margo) as a reference sheet. Adjust the style
   block until it is right, then freeze it.
2. All eight reference sheets and the cat. Silhouette check as a group.
3. Bird marks.
4. Poses for the first playable slice (scenes 1, 3 and 7; 23 figures).
5. The rest, once the puzzle has been playtested with placeholders.
