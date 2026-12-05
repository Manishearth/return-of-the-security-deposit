// Cuts the cast reference sheets into per-view cutouts for the game.
//
//   node tools/cast.mjs
//
// Reads handoff/out (read only), writes public/cast/<face>[-<variant>]-<view>.webp
// and src/art/castData.ts (sizes and anchors, so the game knows each card's
// size before its image loads). Re-runnable: run it again whenever the sheets
// are regenerated. Output file names use the opaque face ids from the game
// data, never a person's name (asset URLs are visible in the page).
//
// Each sheet is: a height bar, then front, back, right-facing and left-facing
// views (and on one sheet a separate bag, ignored) on a transparent ground.
// Views are scaled to a common PPM pixels per metre from each face's height in
// src/game/deposit.ts.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "handoff", "out");
const DEST = join(ROOT, "public", "cast");
const DATA = join(ROOT, "src", "art", "castData.ts");
/** Pixels per metre in the output: the tallest figure (1.86 m) comes out about 630 px. */
const PPM = 340;
const VIEWS = ["front", "back", "right", "left"];

// Which sheet is whose. The person keys match `person` in the faces list; the
// output uses the face id found there. `variant` is an opaque suffix.
const SHEETS = [
  { file: "01-reference-sheet/margo-sheet.png", person: "margo" },
  { file: "04-cast-sheets/bart/bart-sheet.png", person: "bart" },
  { file: "04-cast-sheets/dev/dev-sheet.png", person: "dev" },
  // Kemi's sheet has clay to the elbows; the game shows clay only in some moments.
  { file: "04-cast-sheets/kemi/kemi-sheet.png", person: "kemi", fix: "unclay" },
  { file: "04-cast-sheets/kemi/kemi-sheet.png", person: "kemi", variant: "b" },
  { file: "04-cast-sheets/kemi-gown/kemi-gown-sheet.png", person: "kemi", variant: "c" },
  // Remi's knitting is drawn by the game at its length for each moment.
  { file: "04-cast-sheets/remi/remi-sheet.png", person: "remi", fix: "unknit" },
  { file: "04-cast-sheets/tamsin/tamsin-sheet.png", person: "tamsin" },
  { file: "04-cast-sheets/nacho/nacho-sheet.png", person: "ignacio" },
  // Ignacio in a T-shirt, the vest off (moment 9).
  { file: "04-cast-sheets/nacho/nacho-sheet.png", person: "ignacio", variant: "b", fix: "untee" },
  { file: "04-cast-sheets/fitz/fitz-sheet.png", person: "theo" },
  { file: "04-cast-sheets/fitz-smock/fitz-smock-sheet.png", person: "theo", variant: "b" },
  { file: "04-cast-sheets/saoirse/saoirse-sheet.png", person: "saoirse" },
  { file: "04-cast-sheets/saoirse-scrubs/saoirse-scrubs-sheet.png", person: "saoirse", variant: "b" },
  { file: "04-cast-sheets/hanne/hanne-sheet.png", person: "johanne" },
  { file: "04-cast-sheets/wen/wen-sheet.png", person: "mei" },
  { file: "04-cast-sheets/jules/jules-sheet.png", person: "jules" },
  { file: "04-cast-sheets/pip/pip-sheet.png", person: "GUEST" },
  { file: "04-cast-sheets/veto/veto-sheet.png", person: "PET" },
];

/** Face id, height and width by person key, read from the game data. */
function faces() {
  const src = readFileSync(join(ROOT, "src", "game", "deposit.ts"), "utf8");
  const out = new Map();
  const consts = new Map([...src.matchAll(/const (\w+) = "(#[0-9A-Fa-f]{6})"/g)].map((m) => [m[1], m[2]]));
  const re = /\{\s*id:\s*"([\w-]+)",\s*person:\s*(?:"(\w+)"|(\w+)),\s*color:\s*(?:"(#\w+)"|(\w+)),[^}]*?height:\s*([\d.]+),\s*width:\s*([\d.]+)/g;
  for (const m of src.matchAll(re)) {
    out.set(m[2] ?? m[3], { id: m[1], color: m[4] ?? consts.get(m[5]) ?? "#808080", height: +m[6], width: +m[7] });
  }
  return out;
}

const A_MIN = 24; // alpha counted as figure

function hsv(r, g, b) {
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const d = mx - mn;
  let h = 0;
  if (d > 0) {
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, mx ? d / mx : 0, mx / 255];
}
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Column runs that hold figure pixels, merging gaps narrower than `gap`. */
function runs(img, gap = 8) {
  const { data, width, height } = img;
  const cols = [];
  for (let x = 0; x < width; x++) {
    let n = 0;
    for (let y = 0; y < height; y++) if (data[(y * width + x) * 4 + 3] > A_MIN) n++;
    cols.push(n);
  }
  const out = [];
  let start = -1;
  let last = -1;
  for (let x = 0; x < width; x++) {
    if (cols[x] > 0) {
      if (start < 0) start = x;
      else if (x - last > gap) {
        out.push([start, last + 1]);
        start = x;
      }
      last = x;
    }
  }
  if (start >= 0) out.push([start, last + 1]);
  return out.map(([a, b]) => {
    let mass = 0;
    for (let x = a; x < b; x++) mass += cols[x];
    return { x0: a, x1: b, mass };
  });
}

/** A sub-image with its own rows and columns trimmed to the figure. */
function crop(img, x0, x1) {
  const { data, width, height } = img;
  let y0 = height;
  let y1 = 0;
  let cx0 = x1;
  let cx1 = x0;
  for (let y = 0; y < height; y++) {
    for (let x = x0; x < x1; x++) {
      if (data[(y * width + x) * 4 + 3] > A_MIN) {
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
        if (x < cx0) cx0 = x;
        if (x > cx1) cx1 = x;
      }
    }
  }
  const w = cx1 - cx0 + 1;
  const h = y1 - y0 + 1;
  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) data.copy(out, y * w * 4, ((y + y0) * width + cx0) * 4, ((y + y0) * width + cx0 + w) * 4);
  return { data: out, width: w, height: h };
}

/** Kemi without clay: the grey-mauve forearms back to her skin, tone for tone. */
function unclay(img) {
  const { data } = img;
  const isClay = (r, g, b) => {
    const [h, s, v] = hsv(r, g, b);
    // Sampled on the sheet: clay about (156, 128, 115), skin about (132, 87, 54), cream stripes far lighter.
    return v > 0.36 && v < 0.78 && s > 0.08 && s < 0.38 && (h < 45 || h > 330);
  };
  const isSkin = (r, g, b) => {
    const [h, s, v] = hsv(r, g, b);
    return h > 12 && h < 40 && s > 0.45 && v > 0.3 && v < 0.62;
  };
  // Sample both colours on this view.
  let clay = [0, 0, 0, 0];
  let skin = [0, 0, 0, 0];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 250) continue;
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    if (isClay(r, g, b)) clay = [clay[0] + r, clay[1] + g, clay[2] + b, clay[3] + 1];
    else if (isSkin(r, g, b)) skin = [skin[0] + r, skin[1] + g, skin[2] + b, skin[3] + 1];
  }
  if (!clay[3] || !skin[3]) return 0;
  const cm = clay.slice(0, 3).map((c) => c / clay[3]);
  const sm = skin.slice(0, 3).map((c) => c / skin[3]);
  const cl = lum(...cm);
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 8) continue;
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    if (!isClay(r, g, b)) continue;
    const k = lum(r, g, b) / cl;
    for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.min(255, Math.round(sm[c] * k)));
    n++;
  }
  return n;
}

/**
 * Remi without the knitting the sheet put in his hand: olive pixels go
 * (trouser colour where they cover his trousers, transparent where they hang
 * clear). Returns where the knitting hung, for the game to draw its own.
 */
function unknit(img) {
  const { data, width, height } = img;
  const isOlive = (r, g, b) => {
    const [h, s, v] = hsv(r, g, b);
    return h > 38 && h < 80 && s > 0.3 && v > 0.15 && v < 0.75;
  };
  const isTrouser = (r, g, b) => {
    const [, s, v] = hsv(r, g, b);
    return v < 0.22 && s < 0.6;
  };
  const mask = new Uint8Array(width * height);
  let x0 = width;
  let x1 = 0;
  let y0 = height;
  let y1 = 0;
  // The knitting hangs from his hands, below the waist; nothing above that is knitting (skin shades can read olive).
  for (let y = Math.floor(height * 0.5); y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] > 8 && isOlive(data[i], data[i + 1], data[i + 2])) {
        mask[y * width + x] = 1;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    }
  }
  if (x1 < x0) return null;
  // Keep the largest connected piece: the strip itself (stray specks elsewhere are not knitting).
  {
    const label = new Int32Array(width * height);
    let best = 0;
    let bestN = 0;
    let next = 0;
    for (let p = 0; p < width * height; p++) {
      if (!mask[p] || label[p]) continue;
      next++;
      let n = 0;
      const stack = [p];
      label[p] = next;
      while (stack.length) {
        const q = stack.pop();
        n++;
        const qx = q % width;
        for (const r of [q - 1, q + 1, q - width, q + width]) {
          if (r < 0 || r >= width * height || Math.abs((r % width) - qx) > 1) continue;
          if (mask[r] && !label[r]) {
            label[r] = next;
            stack.push(r);
          }
        }
      }
      if (n > bestN) {
        bestN = n;
        best = next;
      }
    }
    [x0, x1, y0, y1] = [width, 0, height, 0];
    for (let p = 0; p < width * height; p++) {
      mask[p] = label[p] === best ? 1 : 0;
      if (!mask[p]) continue;
      const x = p % width;
      const y = (p - x) / width;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  // Grow the mask two pixels, to take the strip's soft rim with it.
  const grown = new Uint8Array(mask);
  for (let pass = 0; pass < 2; pass++) {
    const src = new Uint8Array(grown);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (src[y * width + x]) continue;
        if (src[y * width + x - 1] || src[y * width + x + 1] || src[(y - 1) * width + x] || src[(y + 1) * width + x]) {
          const i = (y * width + x) * 4;
          // Only grow over pixels that are not clearly something else (skin, pink, needles stay).
          const [, s, v] = hsv(data[i], data[i + 1], data[i + 2]);
          if (data[i + 3] < 250 || (v < 0.55 && s < 0.75 && !isTrouser(data[i], data[i + 1], data[i + 2]))) grown[y * width + x] = 1;
        }
      }
    }
  }
  let tr = [0, 0, 0, 0];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 250 && isTrouser(data[i], data[i + 1], data[i + 2])) tr = [tr[0] + data[i], tr[1] + data[i + 1], tr[2] + data[i + 2], tr[3] + 1];
  }
  const tc = tr.slice(0, 3).map((c) => Math.round(c / Math.max(1, tr[3])));
  // The legs' extent just below the strip: legs run straight down, so a leg edge the strip covered is there.
  let la = width;
  let lb = -1;
  for (let y = y1 + 3; y < Math.min(height, y1 + 3 + Math.round(height * 0.04)); y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] > 200 && isTrouser(data[i], data[i + 1], data[i + 2])) {
        la = Math.min(la, x);
        lb = Math.max(lb, x);
      }
    }
  }
  const SPAN = Math.round(0.06 * PPM);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!grown[y * width + x]) continue;
      const i = (y * width + x) * 4;
      const opaqueAt = (dir) => {
        for (let k = 1; k < SPAN; k++) {
          const xx = x + dir * k;
          if (xx < 0 || xx >= width) return false;
          if (grown[y * width + xx]) continue;
          return data[(y * width + xx) * 4 + 3] > 128;
        }
        return false;
      };
      if ((opaqueAt(-1) && opaqueAt(1)) || (x >= la && x <= lb)) {
        data[i] = tc[0];
        data[i + 1] = tc[1];
        data[i + 2] = tc[2];
        data[i + 3] = 255;
      } else data[i + 3] = 0;
    }
  }
  return { x: (x0 + x1 + 1) / 2, y: y0, w: x1 - x0 + 1 };
}

/**
 * Ignacio without his denim vest, in a T-shirt: the game draws a T-shirt in a
 * pale tint of the face colour (src/art/cutout.ts, `tee`). Navy pixels (vest
 * and the tee under it) and the vest's cream topstitching between them take
 * that tint, keeping their light and dark.
 */
function untee(img, hex, [hueLo, hueHi] = [195, 250], below = 0) {
  const { data, width, height } = img;
  const n = parseInt(hex.slice(1), 16);
  const tint = [16, 8, 0].map((s) => ((n >> s) & 255) * 0.45 + 235 * 0.55);
  const isNavy = (r, g, b) => {
    const [h, s, v] = hsv(r, g, b);
    return h > hueLo && h < hueHi && s > 0.2 && v < 0.6 && v > 0.08;
  };
  const navy = new Uint8Array(width * height);
  let sum = 0;
  let cnt = 0;
  // Only below `below` (a fraction of the height): a headwrap of the same colour stays.
  for (let p = Math.floor(height * below) * width; p < width * height; p++) {
    const i = p * 4;
    if (data[i + 3] > 8 && isNavy(data[i], data[i + 1], data[i + 2])) {
      navy[p] = 1;
      sum += lum(data[i], data[i + 1], data[i + 2]);
      cnt++;
    }
  }
  if (!cnt) return 0;
  const mean = sum / cnt;
  const R = Math.round(0.02 * PPM) + 2;
  const near = (x, y, dx, dy) => {
    for (let k = 1; k <= R; k++) {
      const xx = x + dx * k;
      const yy = y + dy * k;
      if (xx < 0 || xx >= width || yy < 0 || yy >= height) return false;
      if (navy[yy * width + xx]) return true;
    }
    return false;
  };
  const isSkin = (r, g, b) => {
    const [h, s, v] = hsv(r, g, b);
    return h > 15 && h < 45 && s > 0.25 && v > 0.55;
  };
  let changed = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const i = p * 4;
      if (data[i + 3] < 8) continue;
      let k;
      // Flat, as a plain T-shirt: one tone, and one darker for the deepest folds.
      if (navy[p]) k = lum(data[i], data[i + 1], data[i + 2]) < mean * 0.55 ? 0.86 : 1;
      else {
        // Seams, topstitching, buttons and pocket flaps: anything but skin with the vest all round it.
        if (isSkin(data[i], data[i + 1], data[i + 2])) continue;
        if (!(near(x, y, -1, 0) && near(x, y, 1, 0) && near(x, y, 0, -1) && near(x, y, 0, 1))) continue;
        k = 1;
      }
      for (let c = 0; c < 3; c++) data[i + c] = Math.round(Math.min(255, tint[c] * k));
      changed++;
    }
  }
  return changed;
}

/** Alpha-weighted mean x of the bottom rows (the feet): where the figure stands. */
function stance(img) {
  const { data, width, height } = img;
  let sx = 0;
  let n = 0;
  for (let y = Math.floor(height * 0.9); y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3];
      sx += a * (x + 0.5);
      n += a;
    }
  }
  return n ? sx / n : width / 2;
}

/**
 * The eye dots on a face-on or profile view: small ink-dark specks enclosed by
 * lighter, opaque pixels, in the top quarter of the figure. Pixel centres.
 */
function eyes(img, top) {
  const { data, width, height } = img;
  const y1 = Math.min(height, top + Math.round(0.32 * PPM));
  const dark = (p) => {
    const i = p * 4;
    return data[i + 3] > 200 && lum(data[i], data[i + 1], data[i + 2]) < 50;
  };
  const seen = new Uint8Array(width * height);
  const out = [];
  const maxArea = (0.03 * PPM) ** 2;
  for (let y = top; y < y1; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      if (seen[p] || !dark(p)) continue;
      const stack = [p];
      seen[p] = 1;
      let n = 0;
      let [bx0, by0, bx1, by1] = [x, y, x, y];
      let sx = 0;
      let sy = 0;
      while (stack.length) {
        const q = stack.pop();
        const qx = q % width;
        const qy = (q - qx) / width;
        n++;
        sx += qx;
        sy += qy;
        bx0 = Math.min(bx0, qx);
        bx1 = Math.max(bx1, qx);
        by0 = Math.min(by0, qy);
        by1 = Math.max(by1, qy);
        if (n > maxArea * 2) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const xx = qx + dx;
          const yy = qy + dy;
          if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue;
          const r = yy * width + xx;
          if (!seen[r] && dark(r)) {
            seen[r] = 1;
            stack.push(r);
          }
        }
      }
      if (n < 3 || n > maxArea || bx1 - bx0 > 0.03 * PPM || by1 - by0 > 0.03 * PPM) continue;
      // Enclosed: a ring two pixels out is all opaque and light.
      let ok = true;
      for (let yy = by0 - 2; yy <= by1 + 2 && ok; yy++) {
        for (let xx = bx0 - 2; xx <= bx1 + 2 && ok; xx++) {
          if (yy > by0 - 2 && yy < by1 + 2 && xx > bx0 - 2 && xx < bx1 + 2) continue;
          if (xx < 0 || yy < 0 || xx >= width || yy >= height) ok = false;
          else {
            const i = (yy * width + xx) * 4;
            if (data[i + 3] < 250 || lum(data[i], data[i + 1], data[i + 2]) < 55) ok = false;
          }
        }
      }
      if (ok) out.push({ x: sx / n, y: sy / n, n });
    }
  }
  return out;
}

/** Clean the alpha edge: no colour under transparent pixels (it would bleed grey into filtered edges). */
function premultiplyEdges(img) {
  const { data, width, height } = img;
  // Pixels that are fully transparent take the colour of their nearest opaque neighbour, so texture filtering
  // and mipmaps never pull in black or grey at the cut edge.
  // Colour comes from solid pixels (alpha over 160), so the soft rim, too, takes the figure's own colour
  // rather than whatever the cut-out left there.
  const filled = new Uint8Array(width * height);
  for (let p = 0; p < width * height; p++) if (data[p * 4 + 3] > 160) filled[p] = 1;
  for (let pass = 0; pass < 4; pass++) {
    const was = new Uint8Array(filled);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        if (was[p]) continue;
        let r = 0;
        let g = 0;
        let b = 0;
        let n = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= width || yy >= height || !was[yy * width + xx]) continue;
          const j = (yy * width + xx) * 4;
          r += data[j];
          g += data[j + 1];
          b += data[j + 2];
          n++;
        }
        if (!n) continue;
        const i = p * 4;
        data[i] = r / n;
        data[i + 1] = g / n;
        data[i + 2] = b / n;
        filled[p] = 1;
      }
    }
  }
}

async function main() {
  const byPerson = faces();
  mkdirSync(DEST, { recursive: true });
  for (const f of readdirSync(DEST)) if (/\.(webp|png)$/.test(f)) unlinkSync(join(DEST, f));
  const data = {};
  let bytes = 0;
  for (const s of SHEETS) {
    const face = byPerson.get(s.person);
    if (!face) throw new Error(`No face for ${s.person}`);
    const { data: buf, info } = await sharp(join(OUT, s.file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const img = { data: buf, width: info.width, height: info.height };
    // The height bar is the first, thin run (it can sit within a few pixels of the front view); erase it.
    const bar = runs(img, 1)[0];
    if (bar.x1 - bar.x0 > info.width * 0.03) throw new Error(`${s.file}: no height bar first`);
    for (let y = 0; y < info.height; y++) for (let x = bar.x0; x < bar.x1; x++) buf[(y * info.width + x) * 4 + 3] = 0;
    // The four views follow; anything after (a bag) is dropped, and so are specks.
    const found = runs(img);
    const views = found.filter((r) => r.mass > bar.mass * 0.05).slice(0, 4);
    if (views.length !== 4) throw new Error(`${s.file}: expected 4 views, found ${JSON.stringify(found)}`);
    const cut = views.map((r) => crop(img, r.x0, r.x1));
    const knit = {};
    if (s.fix === "unclay") {
      const n = cut.map(unclay);
      console.log(`  ${face.id}: recoloured ${n.join(", ")} clay pixels`);
    }
    if (s.fix === "untee") console.log(`  ${face.id}: T-shirt ${cut.map((c) => untee(c, face.color, s.hues, s.below)).join(", ")} pixels`);
    if (s.fix === "unknit") cut.forEach((c, k) => (knit[VIEWS[k]] = unknit(c)));
    const tall = Math.max(...cut.map((c) => c.height));
    const scale = (face.height * PPM) / tall;
    const H = Math.round(tall * scale);
    const key = s.variant ?? "";
    const entry = { h: face.height, views: {} };
    for (let k = 0; k < 4; k++) {
      const c = cut[k];
      const w = Math.max(1, Math.round(c.width * scale));
      const h = Math.round(c.height * scale);
      const ax = stance(c) / c.width;
      let resized = await sharp(c.data, { raw: { width: c.width, height: c.height, channels: 4 } })
        .resize(w, h, { kernel: "lanczos3" })
        .raw()
        .toBuffer();
      // Feet on the bottom edge; all four views the same height.
      const padded = Buffer.alloc(w * H * 4);
      resized.copy(padded, (H - h) * w * 4);
      const out = { data: padded, width: w, height: H };
      premultiplyEdges(out);
      const name = `${face.id}${key ? `-${key}` : ""}-${VIEWS[k]}.webp`;
      await sharp(out.data, { raw: { width: w, height: H, channels: 4 } })
        .webp({ quality: 88, alphaQuality: 100, smartSubsample: true, effort: 6, exact: true })
        .toFile(join(DEST, name));
      bytes += statSync(join(DEST, name)).size;
      const v = { w: +(w / PPM).toFixed(4), ax: +ax.toFixed(4) };
      if (!s.person.match(/PET/) && k !== 1) {
        let top = 0;
        while (top < H && ![...Array(w).keys()].some((x) => out.data[(top * w + x) * 4 + 3] > 128)) top++;
        const found = eyes(out, top);
        let pick = [];
        if (k === 0) {
          // The pair most nearly level, a plausible eye spacing apart.
          let best = Infinity;
          for (const a of found) {
            for (const b of found) {
              const dx = b.x - a.x;
              const dy = Math.abs(b.y - a.y);
              if (dx < 0.03 * PPM || dx > 0.11 * PPM || dy > 0.012 * PPM) continue;
              const score = dy + Math.abs(dx - 0.055 * PPM) * 0.3;
              if (score < best) {
                best = score;
                pick = [a, b];
              }
            }
          }
        } else if (found.length) {
          // A profile's one eye: the speck nearest the nose's edge, in the top of the head.
          found.sort((a, b) => (k === 2 ? b.x - a.x : a.x - b.x));
          pick = [found[0]];
        }
        if (pick.length) v.eyes = pick.map((e) => [+(e.x / w).toFixed(4), +(e.y / H).toFixed(4)]);
        else console.log(`  ${face.id}${key ? `-${key}` : ""} ${VIEWS[k]}: no eyes found (specks ${found.map((e) => `${e.x.toFixed(0)},${e.y.toFixed(0)}`).join(" ")})`);
      }
      const kn = knit[VIEWS[k]];
      if (kn) {
        const ky = (H - h + kn.y * scale) / H;
        v.knit = { x: +(kn.x / c.width).toFixed(4), y: +ky.toFixed(4), w: +((kn.w * scale) / PPM).toFixed(4) };
      }
      entry.views[VIEWS[k]] = v;
    }
    (data[face.id] ??= {})[key] = entry;
    console.log(`${s.file} -> ${face.id}${key ? `-${key}` : ""}: ${cut.map((c) => `${c.width}x${c.height}`).join(" ")}, ${H} px tall`);
  }
  const ts = `// Generated by tools/cast.mjs from the cast sheets: do not edit by hand.
// Per face id and costume variant ("" is everyday clothes): the standing height
// in metres and, per view, the card width in metres, the x of the feet as a
// fraction of the width, (knitting) where the drawn knitting hung, and where
// the eyes are (for expressions drawn on in code).

export interface CastView {
  w: number;
  ax: number;
  knit?: { x: number; y: number; w: number };
  /** Eye dots found on the drawing (two face-on, one in profile), as fractions of width and height. */
  eyes?: [number, number][];
}
export interface CastEntry {
  h: number;
  views: Record<"front" | "back" | "right" | "left", CastView>;
}

/** Pixels per metre of the images in public/cast. */
export const CAST_PPM = ${PPM};

export const CAST: Record<string, Record<string, CastEntry>> = ${JSON.stringify(data, null, 2)};
`;
  writeFileSync(DATA, ts);
  console.log(`total ${(bytes / 1024).toFixed(0)} KB in ${DEST}`);
}

await main();
