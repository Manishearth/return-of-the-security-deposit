// Placeholder sticker art (docs/art-brief.md, "Calendar stickers"): twelve
// ink-brown die-cut shapes with a cream border, told apart by outline alone,
// plus the gold winged badge. Paths are in a 100 x 100 box.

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
  wings: "M50 30 Q34 22 4 24 Q16 34 24 38 Q12 40 6 44 Q26 52 40 50 Q44 64 50 70 Q56 64 60 50 Q74 52 94 44 Q88 40 76 38 Q84 34 96 24 Q66 22 50 30 Z",
};

/** Interior lines that help but never carry the identity alone. */
const DETAIL: Record<string, string> = {
  die: "M50 22 L78 70 H22 Z",
  rainbow: "M12 82 A38 38 0 0 1 88 82 M19 82 A31 31 0 0 1 81 82",
  skull: "M36 40 a7 7 0 1 0 0.1 0 M64 40 a7 7 0 1 0 0.1 0",
  leaf: "M50 14 V78",
};

export const isSticker = (name: string): boolean => name in SHAPES;

/** Draw sticker `name` centred on (x, y), `size` across. Returns false if there is no such sticker. */
export function drawSticker(g: CanvasRenderingContext2D, name: string, x: number, y: number, size: number): boolean {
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
  g.fillStyle = name === "star" || name === "wings" ? GOLD : INK;
  g.fill(path, "nonzero");
  if (DETAIL[name]) {
    g.lineWidth = 4;
    g.stroke(new Path2D(DETAIL[name]));
  }
  g.restore();
  return true;
}
