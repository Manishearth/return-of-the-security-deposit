import { deposit } from "../../game/deposit";
import type { Cue, Face, Figure } from "../../game/types";
import { heft, legScale, momentOf, type Build } from "../skeleton";
import { BRASS, CLAY, CREAM, dots, fill, flat, FLOUR, flour, gingham, INK, kept, line, oval, pale, painted, ribs, shade, sketchSkin, stripes, weave, zigzag, type Paint } from "./atlas";
import type { RigOutfit } from "./sculpt";

const has = (cues: Cue[], ...cs: Cue[]): boolean => cs.some((c) => cues.includes(c));

const cardiganKnit = (cg: string): Paint =>
  painted(`rcardigan-open:${cg}`, (c) => {
    ribs(c, cg, CREAM, 22);
    fill(c, CREAM, 0, 0, 0.038, 1);
    fill(c, CREAM, 0.962, 0, 0.038, 1);
    fill(c, shade(cg, 0.78), 0, 0.94, 1, 0.06);
  });

/**
 * Resolve every character's garment set and cue-driven costume swaps into `RigOutfit`
 * with high-res gouache fabric tiles, cuff shapes, collars, and footwear types.
 */
export function resolveOutfit(face: Face, figure: Figure, cues: Cue[], b: Build): RigOutfit {
  const g = figure.color ?? face.color;
  const a = figure.accent ?? face.accent ?? CREAM;
  const skin = kept(sketchSkin(b.skin));
  const ink = flat(INK);
  const tee = pale(g);
  const fid = face.id;

  const base: RigOutfit = {
    torso: flat(g),
    sleeve: flat(g),
    sleeves: "long",
    arm: skin,
    forearm: has(cues, "clay") ? flat(CLAY) : skin,
    thigh: ink,
    shin: ink,
    foot: ink,
  };

  if (momentOf(figure)?.id === "m6" && has(cues, "tee") && (fid === "rust" || fid === "yellow")) {
    const cloth = fid === "rust" ? "#285478" : "#23675d";
    return {
      ...base,
      short: true,
      sleeves: "short",
      collar: "#b5d5df",
      torso: painted(`rbasement-tee:${cloth}`, (c) => {
        fill(c, cloth);
        weave(c, shade(cloth, 0.8), "#d0e4ec", 0.06);
        fill(c, "#b5d5df", 0, 0.015, 1, 0.055);
      }),
      sleeve: painted(`rbasement-sleeve:${cloth}`, (c) => {
        fill(c, cloth);
        fill(c, "#b5d5df", 0, 0.86, 1, 0.07);
      }),
    };
  }

  if (has(cues, "wrap") && has(cues, "ribs")) {
    return {
      ...base,
      short: true,
      torso: painted("rtop:cream", (c) => {
        fill(c, CREAM);
      }),
      collar: CREAM,
      sleeve: painted(`rribs:${g}`, (c) => ribs(c, g, CREAM, 10)),
      open: { paint: cardiganKnit(g), hem: 0.56, gap: [0.27, 0.42], ease: 0.018, flare: 0.045 },
      foot: flat("#26221e"),
    };
  }

  if (has(cues, "ribs")) {
    const cg = deposit.faces.find((f) => f.id === "teal")?.color ?? "#1B6B72";
    const own = resolveOutfit(face, figure, cues.filter((c) => c !== "ribs"), b);
    return {
      ...own,
      sleeve: painted(`rribs:${cg}`, (c) => ribs(c, cg, CREAM, 10)),
      cuff: undefined,
      sleeves: "over",
      wide: 1.15,
      baggy: (own.baggy ?? 0) + 0.012,
      coat: own.coat && own.coat.hem < 0.3 ? own.coat : undefined,
      open: { paint: cardiganKnit(cg), hem: 1.0, gap: [0.3, 0.5], ease: 0.028, flare: 0.055 },
    };
  }

  if (has(cues, "tee") && fid === "teal") {
    return {
      ...base,
      torso: flat(tee),
      short: true,
      sleeve: flat(tee),
      sleeves: "elbow",
      collar: tee,
    };
  }

  if (has(cues, "bib")) {
    const hf = heft(b);
    // Match `rust-front.webp`: high solid rust bib rising right up to the chest, broad straps, warm cream rolled sleeves!
    const bibTop = 0.20 - 0.02 * hf;
    const waist = 0.50 + 0.04 * hf;
    return {
      ...base,
      torso: painted(`roveralls:${g}:${hf.toFixed(2)}`, (c) => {
        fill(c, CREAM);
        // High rust overalls bib & broad straps
        fill(c, g, 0.24, bibTop, 0.52, 1 - bibTop);
        fill(c, g, 0, waist, 1, 1 - waist);
        for (const x of [0.31, 0.69, 0.14, 0.86]) fill(c, g, x - 0.032, 0, 0.064, waist + 0.02);
      }),
      sleeve: flat(CREAM),
      rolledCuff: flat("#ece2ca"),
      sleeves: "elbow",
      thigh: flat(g),
      shin: flat(g),
      legs: legScale(cues),
      boot: true,
      foot: flat("#221d19"),
    };
  }

  if (has(cues, "apron")) {
    return {
      ...base,
      torso: painted("rtee:cream", (c) => {
        fill(c, CREAM);
        weave(c, "#dfd3b8", "#faf6ec", 0.05);
      }),
      collar: CREAM,
      sleeve: flat(CREAM),
      sleeves: "short",
      short: true,
      apron: {
        paint: painted(`rapron:${g}`, (c) => {
          gingham(c, g, "#7a4f06", 7);
          flour(c, [[0.38, 0.55, 0.055], [0.62, 0.78, 0.048], [0.5, 0.26, 0.036], [0.3, 0.86, 0.032]]);
          fill(c, shade(g, 0.72), 0, 0, 1, 0.025);
        }),
        hem: 0.52,
        strap: shade(g, 0.74),
      },
      foot: flat("#2a241f"),
    };
  }

  if (has(cues, "stripes")) {
    const s = (c: CanvasRenderingContext2D, n: number): void => stripes(c, g, a, n);
    return {
      ...base,
      torso: painted(`rsmock:${g}:${a}`, (c) => s(c, 7)),
      sleeve: painted(`rsmock-sleeve:${g}:${a}`, (c) => s(c, 3)),
      rolledCuff: flat(a),
      sleeves: "elbow",
      baggy: 0.022,
      collar: g,
      coat: { paint: painted(`rsmock-skirt:${g}:${a}`, (c) => stripes(c, g, a, 3, 1)), hem: 0.30, flare: 0.045 },
    };
  }

  if (has(cues, "dots")) {
    const spot = face.accent ?? "#B5577B";
    return {
      ...base,
      torso: painted(`rdots:${g}`, (c) => {
        dots(c, g, spot);
        // Cream V-neck tee peeking under buttoned cardigan
        c.fillStyle = CREAM;
        c.beginPath();
        c.moveTo(0.41, 0);
        c.lineTo(0.5, 0.24);
        c.lineTo(0.59, 0);
        c.fill();
        line(c, shade(spot, 0.9), 0.010, [[0.41, 0], [0.5, 0.24], [0.59, 0]]);
        line(c, shade(spot, 0.9), 0.010, [[0.5, 0.24], [0.5, 1]]);
        for (let k = 0; k < 4; k++) {
          c.fillStyle = shade(spot, 0.75);
          c.beginPath();
          c.arc(0.5, 0.31 + k * 0.17, 0.016, 0, Math.PI * 2);
          c.fill();
        }
      }),
      collar: CREAM,
      sleeve: painted(`rdots-sleeve:${g}`, (c) => dots(c, g, spot, 6)),
      foot: flat("#24201c"),
    };
  }

  if (has(cues, "print")) {
    const tattoo: Paint = {
      ...painted(`rtattoo:${b.skin}`, (c) => {
        fill(c, b.skin);
        c.fillStyle = "#2b2a2c";
        for (const [x, y, w, h] of [[0.1, 0.1, 0.2, 0.12], [0.45, 0.05, 0.12, 0.25], [0.7, 0.3, 0.2, 0.1], [0.2, 0.45, 0.15, 0.2], [0.55, 0.55, 0.25, 0.08], [0.05, 0.75, 0.3, 0.1], [0.6, 0.78, 0.1, 0.2]]) c.fillRect(x, y, w, h);
        for (const [x, y] of [[0.85, 0.1], [0.35, 0.3], [0.8, 0.6], [0.4, 0.85]]) oval(c, "#2b2a2c", x, y, 0.055, 0.055);
      }),
      keep: true,
    };
    return {
      ...base,
      torso: painted(`rtee-print:${g}`, (c) => {
        fill(c, g);
        weave(c, shade(g, 0.8), "#b89cc8", 0.05);
        oval(c, CREAM, 0.5, 0.36, 0.11, 0.11);
        for (let k = 0; k < 3; k++) {
          const y = 0.33 + k * 0.045;
          const pts: [number, number][] = [];
          for (let i = 0; i <= 8; i++) pts.push([0.4 + i * 0.025, y + (i % 2 ? 0.012 : -0.012)]);
          line(c, g, 0.016, pts);
        }
      }),
      collar: g,
      sleeves: "short",
      arm: tattoo,
      short: true,
      forearm: tattoo,
      boot: true,
    };
  }

  if (has(cues, "vest")) {
    return {
      ...base,
      torso: painted(`rvest:${g}`, (c) => {
        fill(c, g);
        weave(c, shade(g, 0.75), "#607090", 0.07);
        // Dark tee center strip
        fill(c, "#141a2b", 0.44, 0, 0.12, 1);
        const st = (pts: [number, number][]): void => line(c, CREAM, 0.007, pts, [0.022, 0.012]);
        for (const x of [0.43, 0.415, 0.57, 0.585]) st([[x, 0.04], [x, 0.97]]);
        // Chest flap pockets
        for (const x of [0.30, 0.61]) {
          st([[x, 0.24], [x + 0.09, 0.24], [x + 0.09, 0.40], [x, 0.40], [x, 0.24]]);
          line(c, CREAM, 0.007, [[x, 0.29], [x + 0.045, 0.32], [x + 0.09, 0.29]]);
        }
        st([[0, 0.93], [1, 0.93]]);
        for (const x of [0.22, 0.78]) st([[x, 0], [x, 0.22]]);
      }),
      sleeve: flat("#141a2b"),
      collar: "#141a2b",
      sleeves: "short",
      short: true,
      boot: true,
      foot: flat("#4e3828"),
    };
  }

  if (has(cues, "cloak")) {
    return {
      ...base,
      torso: painted("rtee:cream2", (c) => {
        fill(c, CREAM);
        weave(c, "#dfd3b8", "#faf6ec", 0.05);
      }),
      collar: CREAM,
      short: true,
      sleeve: painted(`rrobe-sl:${g}`, (c) => {
        fill(c, g);
        weave(c, shade(g, 0.8), "#9ca068", 0.05);
      }),
      sleeves: "long",
      wide: 1.50,
      cuff: painted(`rcuff:${g}`, (c) => {
        fill(c, g);
        fill(c, CREAM, 0, 0.74, 1, 0.26);
      }),
      open: {
        paint: painted(`rgown:${g}:${has(cues, "handprint") ? "h" : ""}`, (c) => {
          fill(c, g);
          weave(c, shade(g, 0.82), "#989e64", 0.05);
          fill(c, CREAM, 0, 0, 0.058, 1);
          fill(c, CREAM, 0.942, 0, 0.058, 1);
          fill(c, CREAM, 0, 0.91, 1, 0.09);
          c.globalAlpha = 0.16;
          for (const x of [0.22, 0.36, 0.64, 0.78]) fill(c, INK, x, 0.35, 0.018, 0.56);
          c.globalAlpha = 1;
          if (has(cues, "handprint")) {
            const SLIP = "#d9c3ad";
            c.save();
            c.translate(0.52, 0.36);
            c.scale(1.12, 1.25);
            oval(c, SLIP, 0, 0, 0.042, 0.045);
            for (const [dx, dy, t] of [[-0.05, -0.02, -0.5], [-0.025, -0.07, -0.15], [0.005, -0.08, 0], [0.03, -0.07, 0.15], [0.055, -0.005, 0.7]]) {
              c.save();
              c.translate(dx, dy);
              c.rotate(t);
              c.fillStyle = SLIP;
              c.beginPath();
              c.roundRect(-0.011, -0.027, 0.022, 0.054, 0.011);
              c.fill();
              c.restore();
            }
            c.restore();
          }
        }),
        hem: 1.0,
        gap: [0.16, 0.62],
        ease: 0.022,
        flare: 0.10,
      },
      foot: flat("#6d5440"),
    };
  }

  if (has(cues, "scrubs")) {
    const piped = painted(`rscrubs:${g}`, (c) => {
      fill(c, g);
      weave(c, shade(g, 0.85), "#e8c8c0", 0.05);
      c.fillStyle = pale(g);
      c.beginPath();
      c.moveTo(0.42, 0);
      c.lineTo(0.5, 0.21);
      c.lineTo(0.58, 0);
      c.fill();
      c.strokeStyle = pale(g);
      c.lineWidth = 0.012;
      c.strokeRect(0.56, 0.26, 0.1, 0.1);
      fill(c, CREAM, 0, 0.96, 1, 0.02);
    });
    return { ...base, short: true, torso: piped, sleeves: "short", sleeve: flat(g), thigh: flat(g), shin: flat(g) };
  }

  if (has(cues, "piping")) {
    const cuffed = painted(`rpiped-cuff:${g}`, (c) => {
      fill(c, g);
      fill(c, CREAM, 0, 0.88, 1, 0.038);
    });
    return {
      ...base,
      torso: painted(`rpiped:${g}`, (c) => {
        fill(c, g);
        weave(c, shade(g, 0.82), "#e8b8b0", 0.05);
        fill(c, CREAM, 0, 0.03, 1, 0.028);
        fill(c, CREAM, 0, 0.92, 1, 0.028);
      }),
      collar: CREAM,
      cuff: cuffed,
      thigh: flat(g),
      short: true,
      shin: cuffed,
      foot: flat("#3b3530"),
    };
  }

  if (has(cues, "wings", "pillbox", "neckscarf")) {
    return {
      ...base,
      torso: painted(`runiform:${g}`, (c) => {
        fill(c, g);
        weave(c, shade(g, 0.85), "#d4e6f5", 0.05);
        line(c, "#6f9cc4", 0.010, [[0.43, 0], [0.5, 0.25], [0.57, 0]]);
        for (let k = 0; k < 4; k++) oval(c, BRASS, 0.5, 0.30 + k * 0.15, 0.020, 0.020);
        fill(c, "#7fb0d8", 0, 0.86, 1, 0.022);
      }),
      coat: { paint: flat(g), hem: 0.55, flare: 0.02 },
      thigh: skin,
      shin: skin,
      foot: flat("#22252b"),
    };
  }

  if (has(cues, "zigzag")) {
    return {
      ...base,
      torso: painted(`rjumper:${g}`, (c) => {
        fill(c, g);
        weave(c, shade(g, 0.78), "#88c298", 0.08);
        fill(c, CREAM, 0, 0.24, 1, 0.16);
        zigzag(c, g, 0.24, 0.05, 6, 0.06);
        zigzag(c, g, 0.40, 0.05, 6, 0.06);
        fill(c, shade(g, 0.84), 0, 0.90, 1, 0.10);
      }),
      collar: g,
      sleeves: "over",
      baggy: 0.036,
      coat: {
        paint: painted(`rjumper-hem:${g}`, (c) => {
          fill(c, g);
          for (let k = 0; k < 24; k++) fill(c, shade(g, 0.84), k / 24, 0, 0.018, 1);
        }),
        hem: 0.12,
        flare: 0.015,
      },
      shin: painted(`rsocks:${INK}`, (c) => {
        fill(c, INK);
        fill(c, CREAM, 0, 0.60, 1, 0.40);
      }),
      foot: flat(CREAM),
      sock: true,
    };
  }

  if (has(cues, "toggles")) {
    return {
      ...base,
      torso: painted(`rraincoat:${g}`, (c) => {
        fill(c, g);
        weave(c, shade(g, 0.85), "#fff298", 0.05);
        line(c, shade(g, 0.78), 0.010, [[0.5, 0.08], [0.5, 1]]);
        for (let k = 0; k < 4; k++) {
          fill(c, INK, 0.445, 0.22 + k * 0.2, 0.11, 0.038);
        }
      }),
      collar: g,
      coat: {
        paint: painted(`rraincoat-skirt:${g}`, (c) => {
          fill(c, g);
          weave(c, shade(g, 0.85), "#fff298", 0.05);
          line(c, shade(g, 0.78), 0.010, [[0.5, 0], [0.5, 1]]);
          fill(c, INK, 0.445, 0.25, 0.11, 0.075);
        }),
        hem: 0.32,
        flare: 0.055,
      },
      foot: flat("#26221d"),
    };
  }

  if (has(cues, "hood")) {
    const floured = has(cues, "flour");
    return {
      ...base,
      torso: painted(`rhoodie:${g}`, (c) => {
        fill(c, g);
        weave(c, shade(g, 0.84), "#c8c6c2", 0.06);
        line(c, "#6a6864", 0.012, [[0.35, 0.95], [0.40, 0.60], [0.60, 0.60], [0.65, 0.95]]);
        line(c, "#dcd8d0", 0.009, [[0.47, 0], [0.47, 0.25]]);
        line(c, "#dcd8d0", 0.009, [[0.53, 0], [0.53, 0.25]]);
      }),
      cuff: floured
        ? {
          ...painted(`rfloury:${g}`, (c) => {
            fill(c, FLOUR);
            c.fillStyle = g;
            for (let k = 0; k < 9; k++) {
              c.beginPath();
              c.moveTo(k / 9, 0);
              c.lineTo(k / 9 + 0.06, 0.12 + (k % 3) * 0.05);
              c.lineTo(k / 9 + 0.11, 0);
              c.fill();
            }
          }),
          keep: true,
        }
        : undefined,
      hand: floured ? kept(FLOUR) : undefined,
      foot: floured ? kept(FLOUR) : flat("#8e8c88"),
      sock: true,
    };
  }

  if (has(cues, "bands")) {
    const banded = painted(`rbands:${g}`, (c) => {
      fill(c, g);
      fill(c, "#e8e2cc", 0, 0.55, 1, 0.07);
      fill(c, "#e8e2cc", 0, 0.75, 1, 0.07);
    });
    return {
      ...base,
      torso: banded,
      sleeve: banded,
      thigh: flat(g),
      shin: banded,
      coat: { paint: flat(g), hem: 0.26, flare: 0.045 },
      hand: flat("#2a2724"),
      legs: legScale(cues),
      boot: true,
    };
  }

  if (has(cues, "tee")) return { ...base, torso: flat(tee), sleeve: flat(tee), sleeves: "short", short: true, collar: tee };
  return base;
}
