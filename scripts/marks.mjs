// Converts the painted damage marks (handoff/out/05-house-look/d/<name>.png) into
// web assets: public/marks/<name>.webp (longest side 1024 at most, and no more than
// PER_METRE pixels a metre) and public/marks/512/<name>.webp (half that, for the
// lower quality levels).
//
//   node scripts/marks.mjs
//
// Cleaning, the same for every mark:
// - Specks of alpha 3/255 or less go fully transparent. The generator left a haze
//   of them round several marks (plaster-ceiling most of all) in saturated
//   yellow, red, cyan and magenta: invisible on their own, but texture filtering
//   draws their colour into the mark's edge.
// - Every pixel under half alpha takes the colour of the solid paint near it
//   (an alpha-squared weighted mean over a 5 x 5 neighbourhood), so a soft or torn
//   edge fades in the mark's own colour, never in a stray one.
// - Fully transparent pixels take the colour of the nearest paint (grown outward),
//   so nothing dark or bright is pulled in at the edge when the texture is mipmapped.
// The canvas is kept as painted (not trimmed): the real sizes in the game data
// (src/game/present.ts) are those of the whole image.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const SRC = "handoff/out/05-house-look/d";
const OUT = "public/marks";
/** Each mark and the real length of its image's longer side, metres (chatgpt-manifest.json, and part D for the first two). */
// Only the marks the game draws (src/game/present.ts). Not drawn, so not converted: sawn-wood (0.12), tear-mesh
// (0.4), scorch-wood (1.2), tyre-lawn (2.4), brick-break (0.35); add them back here with their sizes to use them.
const MARKS = {
  "gouge-hall": 0.9, "drag-boards": 2.0, "plaster-ceiling": 0.3, "burn-table": 0.25, "crack-tile": 0.6,
  "scorch-counter": 0.55, "dug-bed": 0.8, "stain-carpet": 0.7, "hinge-frame": 0.6,
  "split-wood": 0.4, "crack-pane": 0.5, "drill-wall": 0.746,
};
/**
 * Pixels per metre kept at most (a 12 cm mark has no use for 1024 px), and never fewer than MIN_SIDE on the longer
 * side; then 1024 at most, and half that for the 512 set.
 */
const PER_METRE = 1200;
const MIN_SIDE = 256;

function clean(data, W, H) {
  const px = W * H;
  for (let i = 0; i < px; i++) if (data[i * 4 + 3] <= 3) data[i * 4 + 3] = 0;
  // Soft edges in the colour of the paint near them.
  const src = Buffer.from(data);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const a = src[i + 3];
      if (a === 0 || a >= 128) continue;
      let r = 0, g = 0, b = 0, w = 0;
      for (let dy = -2; dy <= 2; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= H) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= W) continue;
          const j = (yy * W + xx) * 4;
          const k = src[j + 3] * src[j + 3];
          r += src[j] * k; g += src[j + 1] * k; b += src[j + 2] * k; w += k;
        }
      }
      data[i] = Math.round(r / w); data[i + 1] = Math.round(g / w); data[i + 2] = Math.round(b / w);
    }
  }
  // Colour under the transparent canvas, grown outward from the paint.
  let known = new Uint8Array(px);
  for (let i = 0; i < px; i++) known[i] = data[i * 4 + 3] > 0 ? 1 : 0;
  for (let pass = 0; pass < 64; pass++) {
    const next = known.slice();
    let grew = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const p = y * W + x;
        if (known[p]) continue;
        let r = 0, g = 0, b = 0, n = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const q = yy * W + xx;
          if (!known[q]) continue;
          r += data[q * 4]; g += data[q * 4 + 1]; b += data[q * 4 + 2]; n++;
        }
        if (!n) continue;
        data[p * 4] = r / n; data[p * 4 + 1] = g / n; data[p * 4 + 2] = b / n;
        next[p] = 1;
        grew++;
      }
    }
    known = next;
    if (!grew) break;
  }
}

fs.mkdirSync(path.join(OUT, "512"), { recursive: true });
let total = 0;
for (const [name, metres] of Object.entries(MARKS)) {
  const { data, info } = await sharp(path.join(SRC, `${name}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  clean(data, info.width, info.height);
  const raw = { raw: { width: info.width, height: info.height, channels: 4 } };
  const full = Math.min(1024, Math.max(MIN_SIDE, Math.round(metres * PER_METRE)));
  for (const [size, dir] of [[full, OUT], [Math.round(full / 2), path.join(OUT, "512")]]) {
    const file = path.join(dir, `${name}.webp`);
    await sharp(data, raw)
      .resize(size, size, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 86, alphaQuality: 90, effort: 6, exact: true })
      .toFile(file);
    total += fs.statSync(file).size;
  }
  console.log(name, `${info.width}x${info.height} -> ${full}`);
}
console.log(`${total} bytes in ${OUT}`);
