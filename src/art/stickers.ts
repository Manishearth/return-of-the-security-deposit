// Placeholder sticker art (docs/art-brief.md, "Calendar stickers"): twelve
// ink-brown die-cut shapes with a cream border, told apart by outline alone
// (the star in gold). Paths are in a 100 x 100 box.

const INK = "#3a2618";
const CREAM = "#efe3c8";
const GOLD = "#B89B4E";

const star = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 19 : 46;
  const a = (i * Math.PI) / 5;
  return `${i ? "L" : "M"}${(50 + r * Math.sin(a)).toFixed(1)} ${(54 - r * Math.cos(a)).toFixed(1)}`;
}).join(" ") + " Z";

const SHAPES: Record<string, string> = {
  star,
  acorn: "M46 6 H54 V16 Q76 18 80 38 H68 Q68 70 50 94 Q32 70 32 38 H20 Q24 18 46 16 Z",
  mushroom: "M6 56 Q6 12 50 12 Q94 12 94 56 H62 V90 H38 V56 Z",
  chilli: "M66 6 L80 14 L74 26 Q86 58 58 82 Q38 98 12 88 Q42 80 54 58 Q64 40 60 26 L54 18 Z",
  yarn: "M46 12 A34 34 0 1 1 45.9 12 Z M70 66 Q84 86 96 80 V90 Q80 98 64 74 Z",
  skull: "M50 8 C76 8 88 26 88 44 Q88 60 74 66 V90 H26 V66 Q12 60 12 44 C12 26 24 8 50 8 Z",
  lightning: "M60 4 L24 54 H46 L34 96 L78 40 H56 L70 4 Z",
  die: "M50 6 L88 28 V72 L50 94 L12 72 V28 Z",
  flame: "M50 96 Q16 94 18 62 Q20 44 32 30 Q34 46 42 50 Q38 26 52 4 Q58 28 64 40 Q68 30 74 22 Q86 44 84 64 Q82 94 50 96 Z",
  aeroplane: "M46 6 Q50 0 54 6 V38 L94 58 V68 L54 56 V78 L68 88 V96 L50 90 L32 96 V88 L46 78 V56 L6 68 V58 L46 38 Z",
  leaf: "M50 4 Q90 38 54 80 V96 H46 V80 Q10 38 50 4 Z",
  rainbow: "M4 82 A46 46 0 0 1 96 82 H74 A24 24 0 0 0 26 82 Z",
};

/** Interior lines that help but never carry the identity alone. */
const DETAIL: Record<string, string> = {
  die: "M50 22 L78 70 H22 Z",
  rainbow: "M12 82 A38 38 0 0 1 88 82 M19 82 A31 31 0 0 1 81 82",
  skull: "M36 40 a7 7 0 1 0 0.1 0 M64 40 a7 7 0 1 0 0.1 0",
  leaf: "M50 14 V78",
};

export const isSticker = (name: string): boolean => name in SHAPES;

const PENCIL = "#55504a";

/** Two lines of a sender's name printed in the lower half of the 100 x 100 box, in the current fill colour. */
function printed(g: CanvasRenderingContext2D, lines: [string, string]): void {
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "700 20px system-ui, sans-serif";
  const widest = Math.max(...lines.map((l) => g.measureText(l).width));
  const size = Math.min(20, (20 * 96) / widest);
  g.font = `700 ${size}px system-ui, sans-serif`;
  lines.forEach((l, i) => g.fillText(l, 50, 60 + i * size * 1.15));
}

/**
 * Marks that are not stickers: drawings, printed logos, a print. Drawn in the
 * same 100 x 100 box. Only ever painted on props in a scene.
 */
const DRAWINGS: Record<string, (g: CanvasRenderingContext2D) => void> = {
  // Pencil sketch of the arch: two posts, a curved head, dimension lines. No lettering.
  arch: (g) => {
    g.fillStyle = "#f7f1e1";
    g.fillRect(0, 0, 100, 100);
    g.strokeStyle = PENCIL;
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(26, 90);
    g.lineTo(26, 40);
    g.quadraticCurveTo(50, 12, 74, 40);
    g.lineTo(74, 90);
    g.moveTo(34, 90);
    g.lineTo(34, 44);
    g.quadraticCurveTo(50, 24, 66, 44);
    g.lineTo(66, 90);
    g.moveTo(30, 52);
    g.lineTo(70, 52);
    g.stroke();
    g.lineWidth = 1.2;
    g.beginPath();
    for (const x of [30, 70]) for (let y = 58; y < 88; y += 6) { g.moveTo(x - 2, y); g.lineTo(x + 2, y + 3); }
    g.moveTo(26, 96);
    g.lineTo(74, 96);
    g.moveTo(84, 22);
    g.lineTo(84, 90);
    g.moveTo(26, 93);
    g.lineTo(26, 99);
    g.moveTo(74, 93);
    g.lineTo(74, 99);
    g.stroke();
  },
  // A supplier's printed sender mark, in words first: KILN & CLAY SUPPLY CO, a small potter's wheel above the name.
  wheel: (g) => {
    g.strokeStyle = "#7a3b22";
    g.fillStyle = "#7a3b22";
    g.lineWidth = 3.5;
    g.beginPath();
    g.ellipse(50, 18, 18, 5, 0, 0, Math.PI * 2);
    g.stroke();
    g.fillRect(47, 22, 6, 14);
    g.fillRect(36, 36, 28, 5);
    g.beginPath();
    g.moveTo(44, 16);
    g.quadraticCurveTo(50, 2, 56, 16);
    g.fill();
    printed(g, ["KILN & CLAY", "SUPPLY CO"]);
  },
  // A wool shop's printed sender mark, in words first: THE WOOL BARN, a small ball of wool with needles above it.
  wool: (g) => {
    g.strokeStyle = "#7d3a5a";
    g.fillStyle = "#7d3a5a";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(50, 24, 15, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 2;
    for (const t of [-0.6, 0.6]) {
      g.beginPath();
      g.ellipse(50, 24, 15, 15 * Math.abs(t), t > 0 ? 0.6 : -0.6, 0, Math.PI * 2);
      g.stroke();
    }
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(32, 4);
    g.lineTo(56, 36);
    g.moveTo(68, 4);
    g.lineTo(44, 36);
    g.stroke();
    printed(g, ["THE WOOL", "BARN"]);
  },
  // A uniform cap badge, not a sticker: a pair of silver wings spread either side of a navy roundel, feathers lined
  // in navy, no cream border. Wide and shallow, unlike any sticker.
  wings: (g) => {
    const SILVER = "#c9ced6";
    const NAVY = "#22304a";
    g.lineJoin = "round";
    g.strokeStyle = NAVY;
    g.fillStyle = SILVER;
    for (const k of [-1, 1]) {
      g.save();
      g.translate(50, 50);
      g.scale(k, 1);
      g.beginPath();
      g.moveTo(8, -6);
      g.quadraticCurveTo(28, -20, 49, -16);
      g.lineTo(44, -9);
      g.lineTo(47, -8);
      g.lineTo(41, -1);
      g.lineTo(43, 0);
      g.lineTo(34, 7);
      g.quadraticCurveTo(18, 10, 8, 6);
      g.closePath();
      g.lineWidth = 4;
      g.fill();
      g.stroke();
      g.lineWidth = 2.2;
      g.beginPath();
      for (const [y0, x1, y1] of [[-3, 42, -11], [0, 38, -4], [3, 32, 3]]) {
        g.moveTo(12, y0);
        g.lineTo(x1, y1);
      }
      g.stroke();
      g.restore();
    }
    g.fillStyle = NAVY;
    g.beginPath();
    g.arc(50, 50, 10, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = SILVER;
    g.beginPath();
    g.arc(50, 50, 4.5, 0, Math.PI * 2);
    g.fill();
  },
  // The passport-style photo printed on a staff ID card: head and shoulders on a pale blue ground, a thin frame.
  idphoto: (g) => {
    g.fillStyle = "#cfe0ee";
    g.fillRect(14, 4, 72, 92);
    g.strokeStyle = "#55606a";
    g.lineWidth = 3;
    g.strokeRect(14, 4, 72, 92);
    g.fillStyle = "#6a7480";
    g.beginPath();
    g.arc(50, 40, 17, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(20, 96);
    g.quadraticCurveTo(22, 64, 50, 62);
    g.quadraticCurveTo(78, 64, 80, 96);
    g.fill();
  },
  // A muddy boot print.
  boot: (g) => {
    g.fillStyle = "#3b2f25";
    g.beginPath();
    g.ellipse(50, 30, 20, 26, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(50, 78, 15, 16, 0, 0, Math.PI * 2);
    g.fill();
    // The lug tread, as on the door in the moment: chevrons across the forefoot, square blocks on the heel.
    g.fillStyle = "#8a7a66";
    for (let y = 12; y < 52; y += 9) {
      g.beginPath();
      g.moveTo(33, y + 5);
      g.lineTo(50, y);
      g.lineTo(67, y + 5);
      g.lineTo(67, y + 8);
      g.lineTo(50, y + 3);
      g.lineTo(33, y + 8);
      g.fill();
    }
    for (const [x, y] of [[40, 68], [53, 68], [40, 80], [53, 80]]) g.fillRect(x, y, 8, 8);
  },
  // The phone's screen: a photo taken from the patio at night, looking down at the basement window.
  patio: (g) => {
    g.fillStyle = "#101626";
    g.fillRect(0, 0, 100, 100);
    // The window frame, the lit clear pane above, the frosted pane below.
    g.fillStyle = "#8a847c";
    g.fillRect(4, 8, 92, 86);
    g.fillStyle = "#f3d9a0";
    g.fillRect(9, 13, 82, 46);
    g.fillStyle = "#dfe6e8";
    g.fillRect(9, 63, 82, 26);
    // Rust overalls and a yellow raincoat on the hook.
    // (Seen from the patio, looking south: the hook and the bearded head on the right.)
    g.fillStyle = "#8C3B1B";
    g.fillRect(62, 13, 22, 30);
    g.fillStyle = "#F6D93F";
    g.fillRect(48, 13, 18, 28);
    // Two heads close together under them: one bearded, one curly.
    g.fillStyle = "#d9b38c";
    g.beginPath();
    g.arc(36, 49, 8, 0, Math.PI * 2);
    g.arc(56, 50, 8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#2e221b";
    g.beginPath();
    g.ellipse(58, 57, 7, 4, 0, 0, Math.PI * 2);
    g.fill();
    for (const [x, y] of [[29, 43], [33, 40], [38, 40], [43, 43], [44, 49], [28, 49]]) {
      g.beginPath();
      g.arc(x, y, 4, 0, Math.PI * 2);
      g.fill();
    }
  },
};

/** Draw sticker `name` centred on (x, y), `size` across. Returns false if there is no such sticker. */
export function drawSticker(g: CanvasRenderingContext2D, name: string, x: number, y: number, size: number): boolean {
  if (name.startsWith(BRAND)) return drawBrand(g, name.slice(BRAND.length), x, y, size);
  const art = DRAWINGS[name];
  if (art) {
    g.save();
    g.translate(x - size / 2, y - size / 2);
    g.scale(size / 100, size / 100);
    art(g);
    g.restore();
    return true;
  }
  const d = SHAPES[name];
  if (!d) return false;
  const path = new Path2D(d);
  g.save();
  g.translate(x - size / 2, y - size / 2);
  g.scale(size / 100, size / 100);
  g.lineJoin = "round";
  g.strokeStyle = CREAM;
  g.lineWidth = 16;
  g.stroke(path);
  g.fillStyle = name === "star" ? GOLD : INK;
  g.fill(path, "nonzero");
  if (DETAIL[name]) {
    g.lineWidth = 4;
    g.stroke(new Path2D(DETAIL[name]));
  }
  g.restore();
  return true;
}

/** A sticker name drawn as a maker's brand: "brand:acorn" (see MarkAt.brand). */
export const BRAND = "brand:";

/**
 * A sticker's outline burnt into wood, as a maker's mark: no cream border, the shape filled scorched dark brown with a
 * softer singe round it, its interior lines (and the acorn's cap line) left a little lighter, as pressed in.
 */
function drawBrand(g: CanvasRenderingContext2D, name: string, x: number, y: number, size: number): boolean {
  const d = SHAPES[name];
  if (!d) return false;
  const path = new Path2D(d);
  g.save();
  g.translate(x - size / 2, y - size / 2);
  g.scale(size / 100, size / 100);
  g.lineJoin = "round";
  g.strokeStyle = "rgba(70, 38, 16, 0.55)";
  g.lineWidth = 7;
  g.stroke(path);
  g.fillStyle = "#2b170b";
  g.fill(path, "nonzero");
  g.strokeStyle = "#6b4426";
  g.lineWidth = 4;
  const inner = DETAIL[name] ?? (name === "acorn" ? "M30 38 H70 M50 16 V30" : "");
  if (inner) g.stroke(new Path2D(inner));
  g.restore();
  return true;
}
