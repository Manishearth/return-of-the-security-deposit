import * as THREE from "three";
import { grow } from "../game/enlarge";
import type { Quality } from "./looks";

/**
 * Surface texture slots for the "card" look. Each slot is a square, seamless
 * tile. A hand-painted tile at `public/surfaces/<slot>.webp` replaces the
 * generator below for that slot (see `PAINTED`).
 *
 * Palette: low-chroma tints, so the cast's twelve signature colours stay the
 * most saturated things on screen; the lawn is duller, yellower and darker
 * than leaf green #3E9A4A. Motifs are geometric only (stripes, trellis,
 * checks, dots): never a star, acorn, mushroom, chilli, ball of yarn, skull,
 * lightning bolt, die, flame, aeroplane, leaf, rainbow or wings.
 *
 * slot              tile (m)  where
 * wall-hall          1.2   front hall, stairwell, upstairs hall: stripe above the dado (below it, plain sage paint)
 * wall-dining        1.2   dining room: small diamond trellis
 * wall-kitchen       1.2   kitchen, floor to 1.4 m: square tiles (above, plain pale paint)
 * wall-kitchen-paint 1.2   kitchen above the tiles: plain pale paint
 * wall-living        1.2   living room: fine pinstripe
 * wall-bedroom       1.2   the four bedrooms: pale blue-grey wash
 * wall-pantry        1.2   pantry room: bare pinkish plaster
 * wall-sunroom       1.2   sunroom: white-painted boards, vertical
 * wall-basement      1.2   basement: charcoal egg-box foam
 * wall-cellar        1.2   cellarway and back stair shaft: whitewashed brick
 * wall-shed          1.2   inside the shed: rough vertical planks
 * wall-brick         1.2   outside, ground storey; garden walls, gateposts, front wall
 * wall-render        1.2   outside, upper storey: cream pebble-dash
 * ceiling-plaster    1.0   every ceiling
 * floor-boards       1.0   hall, stairwell, landings, pantry, bedrooms, sunroom (boards run east-west)
 * floor-parquet      1.0   dining room: herringbone
 * floor-lino         1.2   kitchen: checker of 0.3 m squares, aligned to the cracked tile (0.6 m: it covers four)
 * floor-carpet       1.0   living room: faded plain carpet
 * floor-concrete     1.0   basement, cellarway, window well, steps down to it
 * floor-shed         1.0   shed floor: planks
 * ground-lawn        4.0   lawns and garden: mown stripes 1 m wide, mottled
 * ground-paving      1.0   patio, porch, front path: 0.5 m slabs
 * ground-gravel      2.0   the drive
 * ground-slabs       1.0   the pavement: 0.5 m slabs
 * ground-asphalt     2.0   the road
 * ground-soil        1.0   flowerbed, herb bed, planter
 * roof-tiles         1.0   roofs: slate courses, running along the eaves
 * fence-planks       1.0   board fences and the side gate: vertical planks
 * door-paint         1.0   door leaves: a light neutral brushed paint, tinted by each door's own colour
 * door-panels        (face) added in round two: one whole face of a door leaf, four panels, light neutral, tinted
 */
export type Slot =
  | "wall-hall" | "wall-dining" | "wall-kitchen" | "wall-kitchen-paint" | "wall-living" | "wall-bedroom" | "wall-pantry" | "wall-sunroom"
  | "wall-basement" | "wall-cellar" | "wall-shed" | "wall-brick" | "wall-render" | "ceiling-plaster"
  | "floor-boards" | "floor-parquet" | "floor-lino" | "floor-carpet" | "floor-concrete" | "floor-shed"
  | "ground-lawn" | "ground-paving" | "ground-gravel" | "ground-slabs" | "ground-asphalt" | "ground-soil"
  | "roof-tiles" | "fence-planks" | "door-paint" | "door-panels"
  // Round three (handoff/out/10/b): a wall for every room, and floors that are not all boards.
  | "wall-landing" | "wall-bedroom-big" | "wall-bedroom-cook" | "wall-bedroom-pair" | "wall-bedroom-band"
  | "wall-bedroom-new-down" | "wall-bedroom-new-up" | "wall-bathroom-down" | "wall-bathroom-up"
  | "floor-bathroom-down" | "floor-bathroom-up" | "floor-hall" | "floor-carpet-stairs" | "floor-rug-bedroom" | "floor-cork"
  // The painted timber house outside (light neutrals, tinted by the paint colour): lapped weatherboards, slate courses.
  | "wall-boards" | "roof-slate";

/** World size of one tile, metres. */
export const TILE: Record<Slot, number> = {
  "wall-hall": 1.2, "wall-dining": 1.2, "wall-kitchen": 1.2, "wall-kitchen-paint": 1.2, "wall-living": 1.2, "wall-bedroom": 1.2,
  "wall-pantry": 1.2, "wall-sunroom": 1.2, "wall-basement": 1.2, "wall-cellar": 1.2, "wall-shed": 1.2,
  "wall-brick": 1.2, "wall-render": 1.2, "ceiling-plaster": 1,
  "floor-boards": 1, "floor-parquet": 1, "floor-lino": 1.2, "floor-carpet": 1, "floor-concrete": 1, "floor-shed": 1,
  "ground-lawn": 4, "ground-paving": 1, "ground-gravel": 2, "ground-slabs": 1, "ground-asphalt": 2, "ground-soil": 1,
  "roof-tiles": 1, "fence-planks": 1, "door-paint": 1, "door-panels": 1,
  "wall-landing": 1.2, "wall-bedroom-big": 1.2, "wall-bedroom-cook": 1.2, "wall-bedroom-pair": 1.2, "wall-bedroom-band": 1.2,
  "wall-bedroom-new-down": 1.2, "wall-bedroom-new-up": 1.2, "wall-bathroom-down": 0.6, "wall-bathroom-up": 0.6,
  "floor-bathroom-down": 0.6, "floor-bathroom-up": 0.6, "floor-hall": 1.2, "floor-carpet-stairs": 1, "floor-rug-bedroom": 1,
  "floor-cork": 0.6,
  // Six boards of 0.2 m a tile: a storey (2.8 m) is fourteen, so the band at the upstairs floor sits on a joint.
  "wall-boards": 1.2, "roof-slate": 1,
};

/**
 * Strips for the foot of a wall (handoff/out/10/b): seamless left to right only, laid along a wall at a fixed height
 * band, broken at doorways. `aspect` is the painting's width over its height (one painting covers height x aspect
 * metres of wall); `color` stands in until it has loaded.
 */
export type Strip =
  | "band-dado-hall" | "band-dado-dining" | "band-skirting-a" | "band-skirting-b" | "band-skirting-c" | "band-picture-rail"
  | "band-tile-border-kitchen" | "band-tile-border-bath";
export const STRIPS: Record<Strip, { aspect: number; color: string }> = {
  "band-dado-hall": { aspect: 4, color: "#a9bcc8" },
  "band-dado-dining": { aspect: 4, color: "#6b5262" },
  "band-skirting-a": { aspect: 4, color: "#4c566a" },
  "band-skirting-b": { aspect: 4, color: "#6b5560" },
  "band-skirting-c": { aspect: 4, color: "#74876f" },
  "band-picture-rail": { aspect: 4, color: "#7b7380" },
  "band-tile-border-kitchen": { aspect: 4, color: "#d8d6c6" },
  "band-tile-border-bath": { aspect: 8, color: "#a8a8c4" },
};

const strips = new Map<Strip, THREE.Texture>();
/** A strip's texture: a flat stand-in colour until the painting has loaded (none below detail 512: it stays flat). */
export function strip(name: Strip): THREE.Texture {
  let t = strips.get(name);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = c.height = 4;
  const g = c.getContext("2d")!;
  g.fillStyle = STRIPS[name].color;
  g.fillRect(0, 0, 4, 4);
  const tex = (t = new THREE.CanvasTexture(c));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = detail === 1024 ? 8 : 4;
  if (detail) {
    const img = new Image();
    img.onload = () => {
      tex.source = new THREE.Source(img);
      tex.needsUpdate = true;
    };
    img.src = new URL(`surfaces/${detail === 512 ? "512/" : ""}${name}.webp`, document.baseURI).href;
  }
  strips.set(name, tex);
  return tex;
}

/** Where a slot's tile grid starts in the world (x, z), when it has to line up with something. */
export const ORIGIN: Partial<Record<Slot, [number, number]>> = {
  // The cracked tile in the kitchen (src/game/present.ts) is the square at x -0.14..0.46, z -1.6..-1.0 on the plan; it
  // keeps its size and moves with its middle (src/game/enlarge.ts).
  "floor-lino": [grow(0.16) - 0.3, grow(-1.3) - 0.3],
};

/** Slots whose texture is multiplied by the surface's own colour (it is painted in light neutrals). */
export const TINTED = new Set<Slot>(["door-paint", "door-panels", "wall-boards", "roof-slate"]);

/**
 * Slots with a hand-painted tile in public/surfaces/<slot>.webp (1024 px; a
 * 512 px copy in public/surfaces/512/), and how much of the world one painted
 * tile covers, in metres. Every other slot uses its generator, which also
 * stands in until the painting has loaded. The paintings come from
 * handoff/out/05-house-look/b, converted as they are except: floor-boards and
 * floor-shed turned a quarter so the boards run along u (east-west), and
 * floor-lino rebuilt from its whole squares into an even 2 x 2 checker (the
 * painted one was uneven across its wrap), cream at the corner as here; and
 * wall-bedroom, wall-pantry, wall-living and floor-concrete with most of
 * their large-scale tone taken out (minus a share of a wrapped heavy blur), as
 * their brush clouds repeated visibly across a wall.
 */
const PAINTED: Partial<Record<Slot, number>> = {
  "wall-hall": 1.2, "wall-dining": 1.2, "wall-kitchen": 1.2, "wall-kitchen-paint": 1.2, "wall-living": 1.2,
  "wall-bedroom": 1.2, "wall-pantry": 1.2, "wall-sunroom": 1.2, "wall-basement": 1.2, "wall-cellar": 1.2,
  "wall-shed": 1.2, "wall-brick": 1, "wall-render": 1, "ceiling-plaster": 1,
  "floor-boards": 1, "floor-parquet": 1, "floor-carpet": 1, "floor-concrete": 1, "floor-shed": 1,
  "door-paint": 1,
  "wall-landing": 1.2, "wall-bedroom-big": 1.2, "wall-bedroom-cook": 1.2, "wall-bedroom-pair": 1.2, "wall-bedroom-band": 1.2,
  "wall-bedroom-new-down": 1.2, "wall-bedroom-new-up": 1.2, "wall-bathroom-down": 0.6, "wall-bathroom-up": 0.6,
  "floor-bathroom-down": 0.6, "floor-bathroom-up": 0.6, "floor-hall": 1.2, "floor-carpet-stairs": 1, "floor-rug-bedroom": 1,
  "floor-cork": 0.6,
  // Two squares across: 0.3 m squares, lined up with the cracked tile through ORIGIN.
  "floor-lino": 0.6,
  "ground-lawn": 2, "ground-paving": 1, "ground-gravel": 2, "ground-asphalt": 2, "ground-soil": 1,
  // One slab across: 0.5 m slabs, as the generator's.
  "ground-slabs": 0.5,
  "roof-tiles": 1, "fence-planks": 1,
};

/**
 * Painted tiles whose repeat shows across a big wall or floor (washes with a few countable marks): repeated
 * mirrored, which doubles the period and breaks the marks' rhythm, at no cost (the tiles are seamless, so the
 * mirrored edges meet too).
 */
const MIRROR = new Set<Slot>([
  "wall-bedroom", "wall-living", "wall-pantry", "floor-concrete", "ground-paving",
  // Round three's plain washes.
  "wall-hall", "wall-kitchen-paint", "wall-landing", "wall-bedroom-cook", "wall-bedroom-band", "wall-bedroom-new-down",
  "wall-bedroom-new-up", "floor-carpet", "floor-carpet-stairs", "floor-rug-bedroom",
]);

/** Which painted tiles to load: full size, the 512 px copies, or none (generated tiles only). */
let detail: 0 | 512 | 1024 = 1024;
export function paintedDetail(q: Quality | "none"): void {
  detail = q === "none" ? 0 : q === "high" ? 1024 : 512;
}

const SIZE = 256;
/** Slots drawn larger than SIZE (a big tile seen close). */
const SIZES: Partial<Record<Slot, number>> = { "ground-lawn": 512, "wall-boards": 384 };
const cache = new Map<Slot, THREE.Texture>();

/** The texture for a slot: the painted tile if there is one (once it has loaded), else the generated tile. */
export function surface(slot: Slot): THREE.Texture {
  let t = cache.get(slot);
  if (t) return t;
  const canvas = document.createElement("canvas");
  const size = SIZES[slot] ?? SIZE;
  canvas.width = canvas.height = size;
  GENERATORS[slot](canvas.getContext("2d")!, size, rng(hash(slot)));
  t = new THREE.CanvasTexture(canvas);
  const cover = PAINTED[slot];
  if (cover && detail) {
    const img = new Image();
    const tex = t;
    img.onload = () => {
      // A new source, not a new image on the old one: the generated tile's storage is a different size.
      tex.source = new THREE.Source(img);
      tex.repeat.setScalar(TILE[slot] / cover);
      if (MIRROR.has(slot)) tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
      tex.needsUpdate = true;
    };
    img.src = new URL(`surfaces/${detail === 512 ? "512/" : ""}${slot}.webp`, document.baseURI).href;
  }
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  // Floors, and walls seen along a corridor, are mostly at a grazing angle: more anisotropic filtering where it is cheap.
  t.anisotropy = detail === 1024 ? 8 : 4;
  cache.set(slot, t);
  return t;
}

/** Faint paper grain, tiling, for every painted surface (0.5 m per tile). */
let grainTex: THREE.Texture | null = null;
export function paperGrain(): THREE.Texture {
  if (grainTex) return grainTex;
  const n = 128;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d")!;
  const r = rng(7);
  const img = g.createImageData(n, n);
  // Two octaves of value noise plus fibre speckle, centred on mid grey.
  const lo = Array.from({ length: 16 * 16 }, () => r());
  const at = (x: number, y: number): number => lo[((y + 16) % 16) * 16 + ((x + 16) % 16)];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const fx = (x / n) * 16;
      const fy = (y / n) * 16;
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      const tx = smooth(fx - ix);
      const ty = smooth(fy - iy);
      const v = lerp(lerp(at(ix, iy), at(ix + 1, iy), tx), lerp(at(ix, iy + 1), at(ix + 1, iy + 1), tx), ty);
      const k = 128 + (v - 0.5) * 40 + (r() - 0.5) * 34;
      const i = (y * n + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = k;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  grainTex = new THREE.CanvasTexture(c);
  grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping;
  return grainTex;
}

// ---------------------------------------------------------------- generators

type Gen = (g: CanvasRenderingContext2D, n: number, r: () => number) => void;

const GENERATORS: Record<Slot, Gen> = {
  "wall-hall": (g, n, r) => {
    wash(g, n, r, "#e8e3d0", 0.05);
    // Six broad sage stripes, each with a thin companion line.
    const p = n / 6;
    for (let i = 0; i < 6; i++) {
      stripe(g, n, r, i * p + p * 0.08, p * 0.38, "#bcc6a8", 0.9);
      stripe(g, n, r, i * p + p * 0.62, p * 0.05, "#c9d0b6", 0.9);
    }
    speckle(g, n, r, 0.04);
  },
  "wall-dining": (g, n, r) => {
    wash(g, n, r, "#dcc6b4", 0.05);
    const k = 4;
    const s = n / k;
    g.strokeStyle = "#c6aa98";
    g.lineWidth = n * 0.012;
    for (let i = -k; i <= 2 * k; i++) {
      wobblyLine(g, r, i * s, 0, i * s + n, n);
      wobblyLine(g, r, i * s, 0, i * s - n, n);
    }
    g.fillStyle = "#ead9c8";
    for (let i = 0; i <= k; i++) for (let j = 0; j <= k; j++) dot(g, n, i * s, j * s, n * 0.018);
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) dot(g, n, (i + 0.5) * s, (j + 0.5) * s, n * 0.018);
    speckle(g, n, r, 0.04);
  },
  "wall-kitchen": (g, n, r) => {
    tiles(g, n, r, 8, 8, ["#ece6d2", "#e7e0cb", "#efe9d8"], "#cdc4ae", 0.05);
    speckle(g, n, r, 0.03);
  },
  "wall-kitchen-paint": (g, n, r) => {
    wash(g, n, r, "#ebe4d1", 0.04);
    speckle(g, n, r, 0.03);
  },
  "wall-living": (g, n, r) => {
    // A calm regency stripe: four broad pale bands, each edged by a hairline.
    wash(g, n, r, "#e2dac6", 0.05);
    for (let i = 0; i < 4; i++) {
      stripe(g, n, r, (i * n) / 4, n * 0.09, "#d3c8ad", 0.9);
      stripe(g, n, r, (i * n) / 4 - n * 0.025, n * 0.006, "#c4b796", 0.7);
      stripe(g, n, r, (i * n) / 4 + n * 0.11, n * 0.006, "#c4b796", 0.7);
    }
    speckle(g, n, r, 0.04);
  },
  "wall-bedroom": (g, n, r) => {
    wash(g, n, r, "#cdd4d4", 0.07);
    speckle(g, n, r, 0.035);
  },
  "wall-pantry": (g, n, r) => {
    wash(g, n, r, "#e0c5b6", 0.1);
    speckle(g, n, r, 0.05);
  },
  "wall-sunroom": (g, n, r) => {
    boards(g, n, r, 8, "vertical", ["#eeeadf", "#ebe6da", "#f0ece3"], "#cfc8b8", 0);
    speckle(g, n, r, 0.03);
  },
  "wall-basement": (g, n, r) => {
    g.fillStyle = "#3a3939";
    g.fillRect(0, 0, n, n);
    const k = 8;
    const s = n / k;
    for (let i = 0; i < k; i++) {
      for (let j = 0; j < k; j++) {
        const odd = (i + j) % 2;
        const x = (i + 0.5) * s;
        const y = (j + 0.5) * s;
        const grad = g.createRadialGradient(x - s * 0.1, y - s * 0.1, 0, x, y, s * 0.55);
        grad.addColorStop(0, odd ? "#4d4c4b" : "#2c2b2b");
        grad.addColorStop(1, "#3a3939");
        g.fillStyle = grad;
        g.fillRect(i * s, j * s, s, s);
      }
    }
    speckle(g, n, r, 0.05);
  },
  "wall-cellar": (g, n, r) => {
    bricks(g, n, r, 16, 5, ["#e7e3d9", "#e1ddd2", "#ebe8df"], "#cfcac0");
    speckle(g, n, r, 0.04);
  },
  "wall-shed": (g, n, r) => {
    boards(g, n, r, 7, "vertical", ["#8a7152", "#826a4c", "#917858"], "#4a3a2a", 0.5);
    speckle(g, n, r, 0.06);
  },
  "wall-brick": (g, n, r) => {
    bricks(g, n, r, 16, 5, ["#9a6b54", "#946450", "#a0735a", "#8e604c", "#a67a60"], "#c7bba8");
    speckle(g, n, r, 0.05);
  },
  "wall-render": (g, n, r) => {
    wash(g, n, r, "#e3d8bf", 0.05);
    g.globalAlpha = 0.5;
    for (let i = 0; i < n * 7; i++) {
      g.fillStyle = r() < 0.5 ? "#d2c5a8" : "#efe7d4";
      const s = 1 + r() * 1.8;
      g.fillRect(r() * n, r() * n, s, s);
    }
    g.globalAlpha = 1;
  },
  "ceiling-plaster": (g, n, r) => {
    wash(g, n, r, "#f3eee4", 0.012);
    speckle(g, n, r, 0.015);
  },
  "floor-boards": (g, n, r) => {
    boards(g, n, r, 6, "horizontal", ["#b8966c", "#b28f65", "#bd9b72", "#ad8a61"], "#7a5e40", 1);
    speckle(g, n, r, 0.05);
  },
  "floor-parquet": (g, n, r) => {
    herringbone(g, n, r, ["#b08a5c", "#a8825a", "#b99462", "#a07a50"], "#7d5e3e");
    speckle(g, n, r, 0.05);
  },
  "floor-lino": (g, n, r) => {
    // 0.3 m squares (four to the 1.2 m tile), cream at the tile's corner square.
    const k = 4;
    const h = n / k;
    for (let i = 0; i < k; i++) {
      for (let j = 0; j < k; j++) {
        g.fillStyle = shade((i + j) % 2 ? "#b9806a" : "#e5dbc4", (r() - 0.5) * 0.03);
        g.fillRect(i * h, j * h, h, h);
      }
    }
    // Faint seams.
    g.strokeStyle = "rgba(90,70,55,0.22)";
    g.lineWidth = 1.2;
    for (let v = 0; v < n; v += h) {
      g.beginPath();
      g.moveTo(v + 0.5, 0);
      g.lineTo(v + 0.5, n);
      g.moveTo(0, v + 0.5);
      g.lineTo(n, v + 0.5);
      g.stroke();
    }
    blotch(g, n, r, 0.05);
    speckle(g, n, r, 0.04);
  },
  "floor-carpet": (g, n, r) => {
    wash(g, n, r, "#b4a888", 0.08);
    g.globalAlpha = 0.35;
    for (let i = 0; i < n * 10; i++) {
      g.fillStyle = r() < 0.5 ? "#a79a79" : "#c1b697";
      g.fillRect(r() * n, r() * n, 1.5, 1.5);
    }
    g.globalAlpha = 1;
  },
  "floor-concrete": (g, n, r) => {
    wash(g, n, r, "#8f8a82", 0.1);
    speckle(g, n, r, 0.07);
  },
  "floor-shed": (g, n, r) => {
    boards(g, n, r, 5, "horizontal", ["#8a7458", "#806a50", "#937c60"], "#4e3f2e", 0.5);
    speckle(g, n, r, 0.06);
  },
  "ground-lawn": (g, n, r) => {
    // Four mown stripes 1 m wide across the 4 m tile, lighter and darker in turn, their edges a little ragged;
    // then mottling (worn and lush patches) and blade speckle.
    const w = n / 4;
    g.fillStyle = "#6a8445";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? "#647e40" : "#6f894a";
      g.beginPath();
      const steps = 24;
      for (let k = 0; k <= steps; k++) g.lineTo((k / steps) * n, i * w + (k % steps ? (r() - 0.5) * 2.5 : 0));
      for (let k = steps; k >= 0; k--) g.lineTo((k / steps) * n, (i + 1) * w + (k % steps ? (r() - 0.5) * 2.5 : 0));
      g.closePath();
      g.fill();
    }
    blotch(g, n, r, 0.07);
    for (let i = 0; i < 40; i++) {
      const x = r() * n;
      const y = r() * n;
      const rad = n * (0.02 + r() * 0.05);
      const worn = r() < 0.45;
      wrapped(n, (dx, dy) => {
        const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rad);
        grad.addColorStop(0, worn ? "rgba(150,150,80,0.22)" : "rgba(60,90,40,0.2)");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = grad;
        g.fillRect(x + dx - rad, y + dy - rad, rad * 2, rad * 2);
      });
    }
    g.globalAlpha = 0.4;
    for (let i = 0; i < n * 30; i++) {
      g.fillStyle = r() < 0.5 ? "#566e35" : "#7d9455";
      g.fillRect(r() * n, r() * n, 1, 1.5 + r() * 2);
    }
    g.globalAlpha = 1;
  },
  "ground-paving": (g, n, r) => {
    tiles(g, n, r, 2, 2, ["#a49c8e", "#9f978a", "#a9a294"], "#857d70", 0.06);
    speckle(g, n, r, 0.06);
  },
  "ground-gravel": (g, n, r) => {
    wash(g, n, r, "#86807a", 0.06);
    for (let i = 0; i < n * 14; i++) {
      g.fillStyle = ["#9a948c", "#726c66", "#a8a198", "#7e776f"][Math.floor(r() * 4)];
      const s = 1 + r() * 2.2;
      g.fillRect(r() * n, r() * n, s, s);
    }
  },
  "ground-slabs": (g, n, r) => {
    tiles(g, n, r, 2, 2, ["#aaa69e", "#a5a199", "#b0aca4"], "#8c887f", 0.05);
    speckle(g, n, r, 0.05);
  },
  "ground-asphalt": (g, n, r) => {
    wash(g, n, r, "#4a4846", 0.05);
    for (let i = 0; i < n * 10; i++) {
      g.fillStyle = r() < 0.5 ? "#3e3c3a" : "#5a5855";
      g.fillRect(r() * n, r() * n, 1.5, 1.5);
    }
  },
  "ground-soil": (g, n, r) => {
    wash(g, n, r, "#5a4030", 0.1);
    for (let i = 0; i < n * 4; i++) {
      g.fillStyle = r() < 0.5 ? "#4a3426" : "#6a4e3a";
      const s = 1.5 + r() * 3;
      g.fillRect(r() * n, r() * n, s, s * 0.8);
    }
  },
  "roof-tiles": (g, n, r) => {
    // Slate courses along u (the eaves), lapped: each course shows its lower edge as a dark line.
    const rows = 5;
    const cols = 4;
    const h = n / rows;
    const w = n / cols;
    for (let j = 0; j < rows; j++) {
      const off = j % 2 ? w / 2 : 0;
      for (let i = -1; i <= cols; i++) {
        g.fillStyle = pick(r, ["#5f6064", "#5a5b60", "#64656a", "#585a5e"]);
        g.fillRect(i * w + off + 1, j * h, w - 2, h);
      }
      g.fillStyle = "#3e3f43";
      g.fillRect(0, j * h + h - 3, n, 3);
    }
    speckle(g, n, r, 0.05);
  },
  "wall-boards": (g, n, r) => {
    // Lapped weatherboards, light neutral (the paint colour tints them): each board a little lighter at its top, a
    // soft shade under its lower edge where it laps the board below, and one dark line at the lap. Mipmapped, so the
    // joints soften with distance instead of shimmering.
    const rows = 6;
    const h = n / rows;
    for (let j = 0; j < rows; j++) {
      const y = j * h;
      const grad = g.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, "#f7f7f5");
      grad.addColorStop(0.7, "#eeeeec");
      grad.addColorStop(1, "#dcdcd9");
      g.fillStyle = grad;
      g.fillRect(0, y, n, h);
      g.fillStyle = "#b9b9b6";
      g.fillRect(0, y + h - 3, n, 3);
      g.fillStyle = "#fbfbfa";
      g.fillRect(0, (y + h) % n, n, 1);
    }
    speckle(g, n, r, 0.025);
  },
  "roof-slate": (g, n, r) => {
    // Slate courses along u (the eaves), lapped and staggered: light neutral, tinted by the roof's colour.
    const rows = 5;
    const cols = 4;
    const h = n / rows;
    const w = n / cols;
    for (let j = 0; j < rows; j++) {
      const off = j % 2 ? w / 2 : 0;
      for (let i = -1; i <= cols; i++) {
        g.fillStyle = pick(r, ["#efefef", "#e6e6e6", "#f4f4f4", "#e9e9e9"]);
        g.fillRect(i * w + off + 1, j * h, w - 2, h);
      }
      g.fillStyle = "#b4b4b4";
      g.fillRect(0, j * h + h - 4, n, 4);
    }
    speckle(g, n, r, 0.04);
  },
  "fence-planks": (g, n, r) => {
    boards(g, n, r, 7, "vertical", ["#7a6248", "#735c43", "#81694e"], "#4a3a2a", 0.4);
    speckle(g, n, r, 0.05);
  },
  "door-panels": (g, n, r) => {
    // One whole face of a leaf, stretched over it: stiles, rails, a muntin, and four fielded panels, the upper pair
    // tall. Light neutral, so the door's own colour tints it. Drawn squashed: the face is about twice as tall as wide.
    wash(g, n, r, "#f0f0f0", 0.03);
    const W = n;
    const H = n;
    const stile = W * 0.15;
    const muntin = W * 0.1;
    const rails: [number, number][] = [[0, 0.075], [0.53, 0.6], [0.88, 1]];
    const panels: [number, number][] = [[0.075, 0.53], [0.6, 0.88]];
    const pw = (W - 2 * stile - muntin) / 2;
    for (const [t0, t1] of panels) {
      for (const x of [stile, stile + pw + muntin]) {
        const [y0, y1] = [t0 * H, t1 * H];
        // The moulding: shadow on the top and left, light on the bottom and right; the field a shade darker.
        g.fillStyle = "#c9c9c9";
        g.fillRect(x, y0, pw, y1 - y0);
        g.fillStyle = "#fafafa";
        g.fillRect(x + 3, y0 + 3, pw - 3, y1 - y0 - 3);
        g.fillStyle = "#dadada";
        g.fillRect(x + 7, y0 + 6, pw - 14, y1 - y0 - 12);
        g.fillStyle = "#e6e6e6";
        g.fillRect(x + 10, y0 + 9, pw - 20, y1 - y0 - 18);
      }
    }
    for (const [t0, t1] of rails) {
      g.fillStyle = "rgba(0,0,0,0.05)";
      g.fillRect(0, t0 * H, W, 1.5);
      g.fillRect(0, t1 * H - 1.5, W, 1.5);
    }
    // The edge of the leaf.
    g.strokeStyle = "rgba(0,0,0,0.18)";
    g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, n - 3, n - 3);
    speckle(g, n, r, 0.02);
  },
  "door-paint": (g, n, r) => {
    // Light neutral: tinted by the door's colour.
    wash(g, n, r, "#f2f2f2", 0.04);
    g.globalAlpha = 0.18;
    for (let i = 0; i < 40; i++) {
      g.fillStyle = r() < 0.5 ? "#ffffff" : "#d8d8d8";
      g.fillRect(0, r() * n, n, 1 + r() * 2);
    }
    g.globalAlpha = 1;
  },
  // Stand-ins for the round-three paintings: their plain colour, until the painting has loaded.
  "wall-landing": plain("#efe9df"),
  "wall-bedroom-big": plain("#cfd3bf"),
  "wall-bedroom-cook": plain("#d6c5b8"),
  "wall-bedroom-pair": plain("#cdbfd0"),
  "wall-bedroom-band": plain("#cddbcb"),
  "wall-bedroom-new-down": plain("#e2d4bc"),
  "wall-bedroom-new-up": plain("#b8c8b6"),
  "wall-bathroom-down": plain("#d4dac2"),
  "wall-bathroom-up": plain("#b6aecb"),
  "floor-bathroom-down": plain("#d4d9c2"),
  "floor-bathroom-up": plain("#b9b2cb"),
  "floor-hall": plain("#c5cfc9"),
  "floor-carpet-stairs": plain("#c4bad0"),
  "floor-rug-bedroom": plain("#d3cac0"),
  "floor-cork": plain("#d2c2b1"),
};

function plain(color: string): Gen {
  return (g, n, r) => {
    wash(g, n, r, color, 0.04);
    speckle(g, n, r, 0.03);
  };
}

// ---------------------------------------------------------------- painting helpers

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function rng(seed: number): () => number {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t: number): number => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const pick = <T>(r: () => number, list: T[]): T => list[Math.floor(r() * list.length)];

/** Shift a hex colour's lightness by `k` (-1..1). */
function shade(hex: string, k: number): string {
  const c = new THREE.Color(hex);
  const t = k < 0 ? 0 : 1;
  const a = Math.abs(k);
  c.r = lerp(c.r, t, a);
  c.g = lerp(c.g, t, a);
  c.b = lerp(c.b, t, a);
  return `#${c.getHexString()}`;
}

/** Draw `f` at every wrap offset so marks cross the tile edge seamlessly. */
function wrapped(n: number, f: (dx: number, dy: number) => void): void {
  for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) f(dx, dy);
}

/** Flat colour with a few soft, wrapped blotches of lighter and darker paint. */
function wash(g: CanvasRenderingContext2D, n: number, r: () => number, base: string, amount: number): void {
  g.fillStyle = base;
  g.fillRect(0, 0, n, n);
  blotch(g, n, r, amount);
}

function blotch(g: CanvasRenderingContext2D, n: number, r: () => number, amount: number): void {
  for (let i = 0; i < 14; i++) {
    const x = r() * n;
    const y = r() * n;
    const rad = n * (0.12 + r() * 0.25);
    const light = r() < 0.5;
    const a = amount * (0.4 + r() * 0.6);
    wrapped(n, (dx, dy) => {
      const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rad);
      grad.addColorStop(0, light ? `rgba(255,255,255,${a})` : `rgba(40,30,20,${a})`);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grad;
      g.fillRect(x + dx - rad, y + dy - rad, rad * 2, rad * 2);
    });
  }
}

/** Fine paper speckle. */
function speckle(g: CanvasRenderingContext2D, n: number, r: () => number, amount: number): void {
  const img = g.getImageData(0, 0, n, n);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const k = 1 + (r() - 0.5) * amount * 2;
    d[i] = Math.min(255, d[i] * k);
    d[i + 1] = Math.min(255, d[i + 1] * k);
    d[i + 2] = Math.min(255, d[i + 2] * k);
  }
  g.putImageData(img, 0, 0);
}

/** A vertical painted stripe with slightly irregular edges. */
function stripe(g: CanvasRenderingContext2D, n: number, r: () => number, x: number, w: number, color: string, alpha: number): void {
  g.fillStyle = color;
  g.globalAlpha = alpha;
  const steps = 16;
  const jit = (): number => (r() - 0.5) * Math.max(0.6, w * 0.06);
  const left = Array.from({ length: steps + 1 }, () => jit());
  const right = Array.from({ length: steps + 1 }, () => jit());
  left[steps] = left[0];
  right[steps] = right[0];
  for (const dx of [-n, 0, n]) {
    g.beginPath();
    for (let i = 0; i <= steps; i++) g.lineTo(x + dx + left[i], (i / steps) * n);
    for (let i = steps; i >= 0; i--) g.lineTo(x + dx + w + right[i], (i / steps) * n);
    g.closePath();
    g.fill();
  }
  g.globalAlpha = 1;
}

function wobblyLine(g: CanvasRenderingContext2D, r: () => number, x0: number, y0: number, x1: number, y1: number): void {
  g.beginPath();
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const j = i === 0 || i === steps ? 0 : (r() - 0.5) * 1.2;
    g.lineTo(lerp(x0, x1, t) + j, lerp(y0, y1, t) + j);
  }
  g.stroke();
}

function dot(g: CanvasRenderingContext2D, n: number, x: number, y: number, rad: number): void {
  wrapped(n, (dx, dy) => {
    g.beginPath();
    g.arc(x + dx, y + dy, rad, 0, Math.PI * 2);
    g.fill();
  });
}

/** A grid of tiles or slabs, each a slightly different tone, with grout lines. */
function tiles(g: CanvasRenderingContext2D, n: number, r: () => number, cols: number, rows: number, colors: string[], grout: string, vary: number): void {
  g.fillStyle = grout;
  g.fillRect(0, 0, n, n);
  const w = n / cols;
  const h = n / rows;
  const gap = Math.max(1.5, n * 0.008);
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      g.fillStyle = shade(pick(r, colors), (r() - 0.5) * vary);
      g.fillRect(i * w + gap / 2, j * h + gap / 2, w - gap, h - gap);
    }
  }
}

/** Running-bond brick: `rows` courses, `cols` bricks per course. */
function bricks(g: CanvasRenderingContext2D, n: number, r: () => number, rows: number, cols: number, colors: string[], mortar: string): void {
  g.fillStyle = mortar;
  g.fillRect(0, 0, n, n);
  const w = n / cols;
  const h = n / rows;
  const gap = Math.max(1.5, h * 0.16);
  for (let j = 0; j < rows; j++) {
    const off = j % 2 ? w / 2 : 0;
    for (let i = -1; i < cols; i++) {
      g.fillStyle = shade(pick(r, colors), (r() - 0.5) * 0.06);
      g.fillRect(i * w + off + gap / 2, j * h + gap / 2, w - gap, h - gap);
    }
  }
}

/** Boards with staggered end joints (horizontal) or full-height planks (vertical), and a little grain. */
function boards(g: CanvasRenderingContext2D, n: number, r: () => number, count: number, dir: "horizontal" | "vertical", colors: string[], seam: string, grain: number): void {
  const s = n / count;
  g.save();
  if (dir === "vertical") {
    g.translate(n, 0);
    g.rotate(Math.PI / 2);
  }
  g.fillStyle = seam;
  g.fillRect(0, 0, n, n);
  for (let j = 0; j < count; j++) {
    // One board per row per tile: a tile long, its end joint somewhere along it (none for planks).
    g.fillStyle = pick(r, colors);
    if (dir === "horizontal") {
      const join = r() * n;
      for (const dx of [-n, 0]) g.fillRect(join + dx + 1, j * s + 1, n - 2, s - 2);
    } else {
      g.fillRect(0, j * s + 1, n, s - 2);
    }
    if (grain > 0) {
      g.globalAlpha = 0.18 * grain;
      g.strokeStyle = seam;
      g.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        const y = j * s + s * (0.2 + r() * 0.6);
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(n * 0.3, y + (r() - 0.5) * s * 0.3, n * 0.6, y + (r() - 0.5) * s * 0.3, n, y);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
  }
  g.restore();
}

/** Herringbone parquet: four blocks across the tile. */
function herringbone(g: CanvasRenderingContext2D, n: number, r: () => number, colors: string[], seam: string): void {
  g.fillStyle = seam;
  g.fillRect(0, 0, n, n);
  // Blocks u by 2u. Staircases of (lying, standing) pairs step along (1, 1); the
  // staircases repeat every (2, -2). Both lattices close up over 8u, the tile.
  const u = n / 8;
  const mod = (v: number): number => ((v % n) + n) % n;
  for (let a = 0; a < 8; a++) {
    for (let b = 0; b < 4; b++) {
      const x = mod((a + 2 * b) * u);
      const y = mod((a - 2 * b) * u);
      const lying = pick(r, colors);
      const standing = pick(r, colors);
      wrapped(n, (dx, dy) => {
        g.fillStyle = lying;
        g.fillRect(x + dx + 1, y + dy + 1, 2 * u - 2, u - 2);
        g.fillStyle = standing;
        g.fillRect(x + dx + 1, y + u + dy + 1, u - 2, 2 * u - 2);
      });
    }
  }
}

/** The size painted tiles are loaded at (0: none, generated tiles and the built backdrop only). */
export function paintedSize(): 0 | 512 | 1024 {
  return detail;
}

const cards = new Map<string, THREE.Texture>();
/**
 * A painted backdrop cutout, public/backdrop/<name>.webp (transparent). Empty, so drawing nothing, until it has
 * loaded; halved below the high quality level.
 */
export function backdropTexture(name: string): THREE.Texture {
  let t = cards.get(name);
  if (t) return t;
  const tex = (t = new THREE.Texture());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  // The hedge repeats along its length.
  if (name === "hedge") tex.wrapS = THREE.RepeatWrapping;
  const img = new Image();
  img.onload = () => {
    if (detail === 1024) {
      tex.image = img;
    } else {
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width / 2));
      c.height = Math.max(1, Math.round(img.height / 2));
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      tex.image = c;
    }
    tex.needsUpdate = true;
  };
  img.src = new URL(`backdrop/${name}.webp`, document.baseURI).href;
  cards.set(name, tex);
  return tex;
}
