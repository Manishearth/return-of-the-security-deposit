import { drawSticker } from "../art/stickers";

// The inspector's margin notes: a tenant's sticker as the player has guessed
// it, redrawn as a quick pencil copy (graphite outline, loose hatching, a
// little grain) so it never reads as the sticker itself, as ink, or as a
// stamp. Only ever what the player pencilled; nothing here knows the truth.

const SIZE = 64;
const GRAPHITE = [87, 82, 75]; // --pencil
const cache = new Map<string, string>();

/** A small deterministic grain, 0..1, so each copy is roughened the same way every time. */
const grain = (x: number, y: number, seed: number): number => {
  const h = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
  return h - Math.floor(h);
};

/** A pencil copy of sticker `name` as an image URL ("" if it cannot be drawn). */
export function pencilSticker(name: string): string {
  const hit = cache.get(name);
  if (hit !== undefined) return hit;
  let url = "";
  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (g && drawSticker(g, name, SIZE / 2, SIZE / 2, SIZE * 0.8)) {
    const img = g.getImageData(0, 0, SIZE, SIZE);
    const d = img.data;
    // The sticker's body: its dark (or gold) fill, not the cream border or the cream lines drawn on it.
    const body = new Uint8Array(SIZE * SIZE);
    for (let i = 0; i < SIZE * SIZE; i++) body[i] = d[i * 4 + 3] > 110 && d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2] < 560 ? 1 : 0;
    const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= SIZE || y >= SIZE ? 0 : body[y * SIZE + x]);
    const seed = name.length * 7 + name.charCodeAt(0);
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const i = y * SIZE + x;
        let a = 0;
        if (body[i]) {
          let edge = false;
          for (let dy = -2; dy <= 2 && !edge; dy++) for (let dx = -2; dx <= 2 && !edge; dx++) if (Math.abs(dx) + Math.abs(dy) <= 2 && !at(x + dx, y + dy)) edge = true;
          // An outline gone over firmly, the inside hatched loosely on the slant.
          a = edge ? 235 : (x + y) % 5 < 2 ? 165 : 70;
          a *= 0.75 + 0.25 * grain(x, y, seed);
        }
        d[i * 4] = GRAPHITE[0];
        d[i * 4 + 1] = GRAPHITE[1];
        d[i * 4 + 2] = GRAPHITE[2];
        d[i * 4 + 3] = Math.round(a);
      }
    }
    g.putImageData(img, 0, 0);
    url = c.toDataURL();
  }
  cache.set(name, url);
  return url;
}

/** A pencilled note's slight tilt, by lease line, so the copies look set down by hand. */
export const noteTilt = (line: number): number => ((line * 37) % 13) - 6;

/** The blank beside a lease name where a note may be pencilled: a loose dashed loop. */
export const NOTE_BLANK = `<svg class="pn-blank" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.6 3.3 C17.6 3 21 6.8 20.7 12.3 C20.4 17.5 16.8 20.9 11.7 20.7 C6.5 20.5 3.1 16.9 3.4 11.7 C3.7 6.9 7 3.5 11.4 3.6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="2.8 2.2" stroke-linecap="round"/></svg>`;
