# Notebook mockup: the inspector's file

Open `index.html` (or serve the folder). No build, no network, no frameworks. "Mockup controls" (top left of the scene) simulate face taps, fill a section correctly, unseal moments and reset.

## Rationale

The notebook is the inspector's clipboard. Paper sits on a masonite board, with manila divider tabs A to E. Each schedule is a typed form (Courier) with a reference line and dry small print. Every joke is in the small print, so field labels stay plain. Answers are handwritten: grey pencil while open, blue-black pen once confirmed, plus a red rubber stamp (VERIFIED, ASSESSED, FILED, FORWARDED, SO DECLARED). Nothing ever marks an answer wrong. Each tab shows a meter (red is stamped, hatched is pencilled), so you can see at a glance where you are and what is done. Faces are always uncaptioned sketches. For screen readers they are described by sketch number and look, never by name.

The stickers were left out on purpose. Putting them in the notebook would tie sticker to face for free.

## Interaction model

- **Pinned strip.** The last tapped face is clipped on as the sketch "in hand", with recent sketches beside it. While you hold a sketch, every blank likeness box reads "Affix sketch in hand", and one tap places it.
- **A. Lease.** Twelve typed lines, each with a likeness box. Tap the box to affix the sketch in hand, or to open a picker of your sketches. A sketch already pencilled elsewhere is tagged "line 7" and moves if you pick it. Lines are stamped in batches of three.
- **B. Damage.** A sticky row of incident buttons for jumping. Each item has a "See it" button (Viewing / Later / Sealed) and a "Caused by" line. The cause picker is a grid of the twelve lease lines with their likenesses, plus Pet, Guest and Wear. The current moment is flagged "Viewing".
- **C. Schedule C.** Lease lines sit in a ring, ordered 1,7,2,8… so that couples who moved in together are not drawn as stub lines. Drag between two people (or tap both) and a slip opens: pick the kind, then "Continuing" or "Ended by X", then the method number. That is four actions. Line styles: double for married, solid for partners, dotted for undeclared. An ended line has a red snip with a numbered tag on the ender's side, a void line gets a red cross, and the pre-printed line is marked "alleged". The register below lists every entry as a button, and the nodes are focusable buttons with Enter/Space, so keyboard users get the same flow.
- **D. Forwarding.** Pick a tenant chip, then tap "Put X in B" on an envelope. A fresh envelope is always offered, so the number of households is not given away.
- **E. Closing.** Redacted bars until A and B are complete, with progress shown in the small print.

## With real art

Use real head crops from the reference sheets instead of the placeholders. Add a paper texture and a cut-paper edge to the dividers, a hand-drawn stamp and pencil strokes, and bundle a licensed typewriter and handwriting font.

## Game code changes

1. Replace `src/ui/notebook.ts` with a tabbed panel renderer and add `hand` and `recent` to its UI state.
2. `State` needs Schedule C rows as `{a, b, kind, status, how}` plus the pre-printed row, and a cap of 13 rows.
3. `check()` should return what got confirmed, so the UI can stamp and announce it.
4. Add `canView` reasons (sealed, or which item comes first) for the button labels.
5. Add a `Notebook.view(moment)` hook so the scene and the notebook stay in sync, and fold the sheet on phones.
6. Lease line, cause, closing and household data can stay as they are. The UI only needs face sketches and lease text.
7. Swap `style.css` for this palette and its layout breakpoints.
