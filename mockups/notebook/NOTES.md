# Notebook mockup: the inspector's file

Open `index.html` (or serve the folder). No build, no network, no frameworks. "Mockup controls" (top left of the scene) simulate face taps, fill a section correctly, unseal moments and reset.

## Rationale

The notebook is the inspector's clipboard. Paper sits on a masonite board, with manila divider tabs A to E. Each schedule is a typed form (Courier) with a reference line and dry small print. Every joke is in the small print, so field labels stay plain. Answers are handwritten: grey pencil while open, blue-black pen once confirmed, plus a red rubber stamp (VERIFIED, ASSESSED, FILED, FORWARDED, SO DECLARED). Nothing ever marks an answer wrong. Each tab shows a meter (red is stamped, hatched is pencilled), so you can see at a glance where you are and what is done. Faces are always uncaptioned sketches. For screen readers they are described by sketch number and look, never by name.

The stickers were left out on purpose. Putting them in the notebook would tie sticker to face for free.

## Interaction model

- **Pinned strip.** The last tapped face is clipped on as the sketch "in hand", with recent sketches beside it. While you hold a sketch, every blank likeness box reads "Affix sketch in hand", and one tap places it.
- **A. Lease.** Twelve typed lines, each with a likeness box. Tap the box to affix the sketch in hand, or to open a picker of your sketches. A sketch already pencilled elsewhere is tagged "line 7" and moves if you pick it. Right lines are stamped three at a time; the player does not choose the batch.
- **B. Damage.** A sticky row of incident buttons for jumping. Each item has a "See it" button (Viewing / Later / Sealed) and a "Caused by" line. The cause picker is a grid of the twelve lease lines with their likenesses, plus Pet, Guest and Wear. The current moment is flagged "Viewing". A chapter is stamped when all its causes are right.
- **C. Schedule C.** A web the player draws. The twelve lease names sit in a ring, ordered 1,7,2,8… so that couples who moved in together are not drawn as stub lines; each node shows the face once one is affixed on the lease. Nothing is pre-printed and the sheet does not say how many lines there are. Drag between two names (or tap both) and a slip opens: pick the kind (married, partners, undeclared), then "Continuing" or "Ended by X", then the method from the fixed list (Schedule C-2, eleven methods, four of them never correct). Line styles: double for married, solid for partners, dotted for undeclared; an ended line has a red snip with a numbered tag on the ender's side. Any of the 66 pairs can be drawn, including wrong ones. Right lines are filed three at a time; when only one real line is left it files on its own. The sheet is stamped only when it is exact, so the last act is to strike out the lines that should not be there, and a wrong line is never marked wrong. The register below lists every line as a button, and the nodes are focusable buttons with Enter/Space, so keyboard users get the same flow.
- **D. Forwarding.** Pick a tenant chip, then tap "Put X in B" on an envelope. A fresh envelope is always offered, so the number of households is not given away. A household is stamped when its whole membership is right.
- **E. Closing.** Redacted bars until A and B are complete, with progress shown in the small print. The three answers are checked together.

## Where the mockup code still differs from the design (draft 6)

- Schedule C still carries the draft-5 pre-printed entry: `data.js` has a Lindqvist and Abernathy row with `pre: true`, a "No such relationship" kind (`noneKind`), and a row "P" in the sample save; `app.js` draws it with an "alleged" label, numbers it "P." in the register and captions its slip "Alleged in a tenant's notice to quit". All of it should go.
- The register reads "(n of 13 rows used, plus 1 pre-printed)" and `connect()` refuses a fourteenth line ("All thirteen rows are used"). Both give the count away; drop the counter and the cap.
- `check()` files each right Schedule C line on its own. It should file right lines in threes, let the last real line file alone, and stamp the sheet only when no extra line remains.
- `check()` verifies every right lease line once at least three are right. The design says "any three"; decide whether four right lines verify four or three.
- `data.js` lists ten methods: "took their sticker back" is missing, and the Quinn and Beltrán truth row ends with "kicked a door in", which the design now makes a decoy.
- `data.js` item 13 is still "Wardrobe abandoned, front lawn", caused by Abernathy. The design has "Gatepost snapped, driveway", caused by J. Brandt.

## With real art

Use real head crops from the reference sheets instead of the placeholders. Add a paper texture and a cut-paper edge to the dividers, a hand-drawn stamp and pencil strokes, and bundle a licensed typewriter and handwriting font.

## Game code changes

1. Replace `src/ui/notebook.ts` with a tabbed panel renderer and add `hand` and `recent` to its UI state.
2. `State` needs Schedule C as a list of drawn lines `{a, b, kind, status, how}`, with no pre-printed line and no cap on how many are drawn.
3. `check()` should return what got confirmed, so the UI can stamp and announce it. For Schedule C it needs the batching above and an exact-sheet test for the stamp.
4. Add `canView` reasons (sealed, or which item comes first) for the button labels.
5. Add a `Notebook.view(moment)` hook so the scene and the notebook stay in sync, and fold the sheet on phones.
6. Lease line, cause, closing and household data can stay as they are. The UI only needs face sketches and lease text.
7. Swap `style.css` for this palette and its layout breakpoints.
