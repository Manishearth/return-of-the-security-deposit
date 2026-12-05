# Shape catalogue: everyday dressing

Shapes for dressing scenes, by registry name (`shape: "<name>"` on a prop). Each was drawn for the box
given here (width x, height y, depth z, metres; the front faces +z, wall-hung things have their back at -z).
Any box works: the drawing stretches to fill it. Keep close to these proportions or it will look squashed.

Colours: `color` is the prop's colour; `colors[i]` are `shapeColors`, each with the default shown. The
"natural colour" is what the gallery uses and a good starting point.

Triangles are at the natural box, full / low quality (`?q=low`). They hardly change with box size except
where noted. Budget per moment for all shapes: 35k full, 22k low, and the house's fixtures already take about
4.8k / 3.4k of that, so a moment's dressing should stay well under 10k.

To look at any of them: `/shapes.html` on the dev server (all of these), `?only=name,name@WxHxD` (`@` for
another box), `?q=low`, `?view=front|34|top|side|back`, `?fixed` (one scale, natural sizes side by side),
`?all` (every registered shape).

## Hall, porch, utility (hall-clutter.ts)

| name | box (w x h x d) | natural colour | colours | room | tris full / low |
|---|---|---|---|---|---|
| bicycle | 1.70 x 1.05 x 0.50 | #567b69 frame | [0] tyres, pedals #2a2a2a; [1] saddle, grips #4a3a2e; [2] metal #b8b8b0 | hall, shed, garden | 888 / 392 |
| boot-rack | 1.00 x 0.75 x 0.36 | #cfb184 pale timber | [0]-[3] the four pairs: #2f4a35 green, #7a2f2a red (tall wellies, lower shelf), #3a2a22 dark brown, #a8742c tan (ankle boots, upper); [4] soles #22201e | hall, porch, back door | 984 / 744 |
| plate-rack | 1.30 x 1.10 x 0.30 | #bd943f timber | [0] plate rims and two hanging mugs #efe6d0; [1]-[3] plate centres #9cae9b #c68d7b #9b8caa | kitchen, on a wall | 1032 / 660 |
| pot-plant | 0.30 x 0.45 x 0.30 | #55713d foliage | [0] pot #b5673e; [1] soil #4a3a2e | any room, sill, patio. Box taller than twice its width: four upright straps instead of round lobes | 732 / 222 |
| drying-rack | 1.30 x 1.50 x 0.65 | #ded4b6 frame | [0]-[2] cloths and socks #8f9ac0 #efe6d0 #7a8450 | utility, bathroom, bedroom | 840 / 520 |

## Kitchen (kitchenware.ts)

| name | box (w x h x d) | natural colour | colours | room | tris full / low |
|---|---|---|---|---|---|
| mug | 0.12 x 0.10 x 0.09 | #c5a16b | [0] inside / drink #4a3a2e | kitchen, any table | 144 / 72 |
| mug-row | 0.75 x 0.11 x 0.10 | #c5a16b first mug | [0]-[3] the other mugs #e8d9b5 #49613b #ae6845 #708ba2 | kitchen shelf | 720 / 360 |
| teapot | 0.24 x 0.16 x 0.15 | #d7c39a | [0] lid knob #4a3a2e | kitchen, dining | 264 / 132 |
| bottles | 0.32 x 0.30 x 0.10 | #35472e glass | [0] stoppers #b89a6a | kitchen, pantry | 296 / 152 |
| utensil-crock | 0.20 x 0.42 x 0.20 | #eee2c3 pot | [0] wooden spoon and spatula #b08a5a; [1] ladle and whisk #b8b8b0; [2] rim band #5d7a86 | kitchen worktop | 580 / 332 |
| bowl-stack | 0.30 x 0.18 x 0.30 | #354b62 bottom bowl | [0] middle #efe6d0; [1] top #695f82 | kitchen | 216 / 108 |
| chopping-boards | 0.45 x 0.40 x 0.10 | #dfbf88 back board | [0] front board #9a7648 | worktop, against the wall | 104 / 92 |
| towel-on-rail | 0.50 x 0.45 x 0.08 | #efe6d0 towel | [0] hem stripes #7a8aa8; [1] rail and stand-offs #c9ccd1 | oven door, cupboard, bathroom; back (-z) against the surface | 184 / 136 |
| wash-bowl | 0.38 x 0.16 x 0.32 | #536e8d | [0] cloth over the rim #efe6d0 | sink, utility | 156 / 88 |
| detergents | 0.36 x 0.34 x 0.12 | #3f5149 first bottle | [0] #607386; [1] #c2ad6f; [2] caps #efe6d0 | kitchen, utility, under the sink | 252 / 126 |

## Soft things (soft-goods.ts)

| name | box (w x h x d) | natural colour | colours | room | tris full / low |
|---|---|---|---|---|---|
| cushion-tower | 0.60 x 1.50 x 0.60 | #53616f | seven cushions cycling `color`, [0] #efe6d0, [1] #7a8450, [2] #d0a38f, [3] #293147 | living room, bedroom corner | 504 / 252 |
| scatter-cushion | 0.45 x 0.16 x 0.45 | #53616f | [0] piping #efe6d0 | sofa, bed, floor | 96 / 48 |
| folded-blanket | 0.60 x 0.14 x 0.45 | #53616f | [0] edge stripes #efe6d0 | bed foot, sofa, chest | 252 / 144 |
| laundry-basket | 0.45 x 0.45 x 0.35 | #efe6d0 basket | [0] clothes #4a4f5a; [1] clothes #929c73 | bedroom, bathroom, landing | 516 / 408 |
| apron-rail | 1.80 x 1.00 x 0.12 | #4a4f5a rail and hooks | [0]-[2] aprons #efe6d0 #aeb98b #c99079 (and the bag) | kitchen, workshop, studio wall | 812 / 476 |
| coat-hook | 0.45 x 1.00 x 0.14 | #b6a18a coat | [0] lining and hook #4a4f5a | hall, back of a door | 144 / 108 |
| shoulder-bag | 0.35 x 0.60 x 0.12 | #bda78e | [0] strap #4a3a2e | hall hook, chair back, floor | 144 / 72 |
| shoe-pair | 0.24 x 0.12 x 0.28 | #4a4f5a uppers | [0] soles #efe6d0 | hall, bedroom. Box over 0.20 m tall: a pair of boots | 288 / 144 |
| fabric-rolls | 0.70 x 0.26 x 0.30 | #53616f | [0] second roll #efe6d0 | sewing room, studio, shelf | 192 / 96 |
| towel-stack | 0.35 x 0.20 x 0.25 | #53616f bottom | [0] #efe6d0; [1] top #929c73 | bathroom shelf, airing cupboard | 216 / 108 |

## Rooms: study, studio, music, living (room-things.ts)

| name | box (w x h x d) | natural colour | colours | room | tris full / low |
|---|---|---|---|---|---|
| desk-lamp | 0.22 x 0.45 x 0.30 | #64734b base and shade | [0] arm #b8b8b0 | study, bedroom desk | 264 / 132 |
| book-row | 0.40 x 0.28 x 0.20 | #d8bb78 every fourth book | [0]-[2] other books #352f28 #8a4d43 #7b969d; [3] pages #efe6d0 | any shelf | 256 / 256 |
| book-pile | 0.28 x 0.16 x 0.22 | #d8bb78 | as book-row | table, floor, bedside | 128 / 128 |
| canvas-stack | 1.00 x 1.60 x 0.35 | #efe6d0 canvases | [0] stretchers #99703f | studio, against a wall | 360 / 360 |
| easel | 0.65 x 1.65 x 0.60 | #815939 wood | [0] canvas #efe6d0 | studio, sunroom | 180 / 108 |
| brush-crock | 0.26 x 0.42 x 0.18 | #eee2c3 jar | [0] handles #b8462e; [1] bristle tips #3a2c22; [2] rim #4f6470; [3] handles #2f3b48 (ferrules always #c9ccd1) | studio, table | 384 / 280 |
| keyboard-stand | 1.30 x 0.90 x 0.90 | #555c65 keyboard and stool tops | [0] white keys #efe6d0; [1] black keys #2a2a2a; [2] stands #2a2a2a | music room, living room | 816 / 624 |
| speaker | 0.25 x 0.40 x 0.25 | #9eaa9a cabinet | [0] cones #2a2a2a | living room, music room | 156 / 84 |
| amp | 0.50 x 0.55 x 0.28 | #3c4545 | [0] grille #8a8478; [1] knobs #efe6d0 | music room, garage | 300 / 180 |
| cable-coil | 0.35 x 0.06 x 0.35 | #343333 | none | floor of a music room, garage | 264 / 132 |
| record-crate | 0.40 x 0.35 x 0.35 | #c9b28b crate | [0]-[2] sleeves #efe6d0 #405460 #ae6f57 | living room floor | 180 / 180 |
| projector | 0.35 x 0.18 x 0.25 | #d1d4c9 body | [0] lens barrel, slots, buttons #2a2a2a; [1] lens glass #3d4f66 | living room table, study | 442 / 300 |
| ironing-board | 1.30 x 1.00 x 0.40 set up; 0.40 x 1.30 x 0.12 folded | #566f94 cover (edge band a darker tone of it) | [0] legs, rest, soleplate #b8b8b0; [1] iron #efe6d0 | utility, bedroom, kitchen. A box taller than wide draws it folded against the wall (-z), no iron | 308 / 228 (folded 188) |
| step-stand | 1.50 x 1.50 x 0.90 | #90a592 | none | plant stand: sunroom, patio | 144 / 144 |

## Outside, shed, basement (outdoor.ts)

| name | box (w x h x d) | natural colour | colours | room | tris full / low |
|---|---|---|---|---|---|
| wheelie-bin | 0.60 x 1.10 x 0.70 | #819889 body | [0] lid (default: `color` darkened); [1] wheels #2a2a2a | drive, side passage | 204 / 156 |
| recycling-crate | 0.65 x 0.55 x 0.45 | #c8d2ba | [0] card #b89a6a; [1] bottles #5f6b5a | drive, back door | 456 / 276 |
| watering-can | 0.45 x 0.30 x 0.18 | #8daaa1 | none | garden, patio, shed | 336 / 168 |
| garden-chair | 0.55 x 0.85 x 0.55 | #c4b18d | none (back is slatted or two-board by seed) | garden, patio | 132 / 108 |
| barbecue | 0.90 x 1.00 x 0.50 | #242c2b barrel | [0] legs and side table #6b5a3a | patio | 216 / 156 |
| compost-bin | 0.75 x 1.00 x 0.75 | #9c805a | none | garden | 348 / 204 |
| bucket | 0.30 x 0.30 x 0.30 | #557d86 | [0] handle #b8b8b0 | garden, shed, utility | 264 / 132 |
| bike-pump | 0.25 x 0.60 x 0.12 | #b08a4e | [0] hose #2a2a2a | hall, shed | 224 / 114 |
| dehumidifier | 0.45 x 0.95 x 0.30 | #454e52 | [0] water tank #cfe0e4; [1] vents #8a8478 | basement, utility, bedroom | 228 / 144 |
| floor-fan | 0.45 x 0.55 x 0.25 | #363d41 cage and stand | [0] blades #8a8478 | bedroom, living room | 384 / 234 |
| empty-pots | 0.60 x 0.30 x 0.35 | #b5673e | none | patio, shed, greenhouse | 576 / 288 |
| broom | 0.35 x 1.30 x 0.25 | #66503b handle | [0] stock #c9a978; [1] bristles #35302b | kitchen corner, porch, shed; leans back to the wall (-z) | 120 / 72 |

## Post (post.ts)

Real sizes. Stamps and franking are plain blocks of colour, never lettering, numbers or a picture. Usually placed by
house.ts `post()`, which lays a lettered address (an envelope's own face, or a pale label prop) on top: `envelope` and
`envelope-franked` keep the box's top flat, so they suit lettered props (the stamp sits a hair above it, top right as the
lettering reads: +x, -z).

| name | box (w x h x d) | natural colour | colours | room | tris full / low |
|---|---|---|---|---|---|
| post-pile | 0.40 x 0.025 x 0.34 | #f4f1ea white envelopes | [0] manila #d9bf8c; [1] magazine #7f93a8; [2] a card's envelope #e6d3c6 | doormat, floor by a door, hall table. As many pieces as the box is tall (about one per 7.5 mm, up to 22), askew and overlapping; the top four stamped or franked, one with a window | 60 / 60 (12 a piece, more with height) |
| envelope | 0.22 x 0.004 x 0.11 | #f4f1ea | [0] stamp #a8473f | on a pile; lettered | 16 / 16 |
| envelope-franked | 0.32 x 0.005 x 0.23 | #f4f1ea | none (red franking) | on a pile; lettered: a large letter, a mailshot | 26 / 26 |
| padded-envelope | 0.27 x 0.022 x 0.19 | #d8b878 | [0] sealed flap band #c9ad78 | on a pile, a label on top | 124 / 28 |
| parcel-small | 0.30 x 0.12 x 0.22 | #c39a66 cardboard | [0] tape #b48a52 | floor by a door, a label on top | 64 / 32 |
| post-roll | 0.30 x 0.065 x 0.065 | #7f93a8 magazine | [0] paper wrapper #efe8d8 | on a pile, lying along x | 72 / 36 |

## The house's own fixtures (home.ts), for reference

In every moment already; listed so their cost is known. Sizes and colours as house.ts sets them.

| name | box | tris full / low | count in the house |
|---|---|---|---|
| bed | 0.90 x 0.95 x 1.95 (double 1.40 wide) | 188 / 92 (double 232 / 104) | 8 |
| wardrobe | 1.00 x 2.00 x 0.60 | 132 / 132 | 2 |
| bath | 1.70 x 0.62 x 0.70 | 176 / 176 | 1 |
| bath-screen | 0.75 x 1.44 x 0.03 | 68 / 68 | 1 |
| shower-riser | 0.15 x 1.20 x 0.12 | 190 / 142 | 1 |
| basin | 0.55 x 0.88 x 0.45 | 130 / 110 | 3 |
| mirror-cabinet | 0.50 x 0.60 x 0.13 | 36 / 36 | 3 |
| toilet | 0.38 x 0.80 x 0.68 | 244 / 184 | 3 |
| towel-rail | 0.50 x 1.00 x 0.10 | 144 / 112 (bars by height) | 3 |
| radiator | 0.60 x 0.60 x 0.10 | 108 / 72 (ribs by width) | 4 |
| shower-cubicle | 0.90 x 2.00 x 0.90 | 244 / 196 | 2 |
