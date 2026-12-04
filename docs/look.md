# The look (direction)

Status: direction, being prototyped. The renderer prototype is in
`src/viewer/`; before/after screenshots are in `docs/look/`. The art
request that goes with it is `handoff/05-house-look.md`.

## The problem

The cast is now drawn (see `handoff/out/04-cast-sheets/lineup/`) and
looks finished. The house they stand in is untextured boxes under flat
light. The gap between the two is what makes the game look like a
prototype.

## The reference, and what we take from it

Blue Prince is the reference for the level of finish: simple, but not
super simple. What makes it work is not detail. It is:

- an inked edge on everything, so plain shapes read as drawn;
- flat, hand-coloured surfaces with one shadow tone, never a gradient;
- light that pools: bright by the windows, dim in the corners;
- real architecture: skirting, door frames, glazing bars, cornices;
- one restrained palette per room, so each room is recognised at once;
- pattern used as colour (wallpaper, tile, parquet).

We do not copy its drawing style. Ours comes from the cast.

## Ours: a painted card model

The figures are lineless gouache paper cutouts. The house is a card
model painted in the same gouache, and the cutouts stand in it.

| | House and props | Figures |
|---|---|---|
| Colour | Flat, matte, low chroma | Flat, matte, one saturated signature colour each |
| Shading | Two tones: lit and one darker flat tone | None (as drawn) |
| Line | Thin ink-brown contour, slightly uneven | None; a thin paper edge |
| Texture | Paper grain; pattern per room | Paper grain (as drawn) |
| Shadow | Soft contact shadow at floors and under furniture | A soft blob on the floor |

Rules:

1. **The cast owns saturation.** No surface is as saturated as any of
   the twelve signature colours. The lawn is duller, yellower and
   darker than Wen's green.
2. **The line is calm.** One weight on screen, ink brown `#1F1B16`,
   never black, never thick enough to swallow a sticker or lettering.
3. **Two states, never confused.** The present-day house is flat grey
   daylight, cooler and slightly washed out, with no pooled light. A
   moment is warm and has its own time of day and weather.
4. **Pattern is geometric.** Stripes, trellis, checks, dots. Never one
   of the twelve sticker shapes, and never wings.
5. **Nothing new that could be a clue.** No pictures, no extra
   furniture, no lettering. Detail goes into architecture and surface
   only. Every opening stays as wide and as see-through as it is.
6. **Phone first.** Everything heavy sits behind a quality level. The
   plain look stays available.

## Room palettes

| Place | Walls | Floor |
|---|---|---|
| Front hall, stairwell, landings | Faded sage and cream stripe above a dado | Boards |
| Pantry room | Bare pinkish plaster | Boards |
| Dining room | Dusty rose-beige diamond trellis | Herringbone parquet |
| Kitchen | Cream tiles to 1.4 m, pale paint above | Terracotta and cream checker lino |
| Living room | Ochre-grey pinstripe | Faded carpet |
| Bedrooms | Pale blue-grey wash | Boards |
| Sunroom | White-painted boards | Boards |
| Basement | Charcoal egg-box foam | Concrete |
| Cellarway | Whitewashed brick | Concrete |
| Shed | Rough planks | Planks |
| Outside | Brick below, cream render above, tiled roof | Lawn, paving, gravel drive, pavement slabs |

## Order of work

1. Renderer prototype with generated textures (in progress).
2. Drawn cast in the game: the reference-sheet views as standing cards,
   until posed drawings exist.
3. Paint-overs of the prototype's screenshots (handoff 5, part A), to
   agree the target before more code.
4. Painted tiles replace the generated ones, slot by slot (handoff 5,
   part B).
5. Backdrop cards round the garden and street (handoff 5, part C).
6. Posed figure drawings and drawn props, per `docs/art-brief.md`.
