// Layout for the Schedule C ring: twelve lease names round a ring, each a
// round button that shows a likeness once one is affixed, with the name
// printed outside the ring so it never sits on a face. Laid out in real
// pixels for the width it is given, so text and targets never shrink below
// readable and tappable sizes; on narrow sheets the ring becomes a tall oval.

export interface RingNode {
  x: number;
  y: number;
  /** Label anchor point and alignment. */
  lx: number;
  ly: number;
  anchor: "start" | "middle" | "end";
  /** Left edge of the room kept beside the label for a margin note, if one was asked for. */
  mx: number | null;
}

export interface RingLayout {
  w: number;
  h: number;
  /** Node radius. */
  r: number;
  font: number;
  nodes: RingNode[];
  /** Middle of the ring. */
  cx: number;
  cy: number;
}

/**
 * Ring order interleaves the lease (1, 7, 2, 8, ...) so that people who
 * moved in together are not neighbours, whose line would be a stub.
 */
export const RING = [0, 6, 1, 7, 2, 8, 3, 9, 4, 10, 5, 11];

type Box = [x0: number, y0: number, x1: number, y1: number];
const overlap = (p: Box, q: Box): boolean => p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3];

let measurer: CanvasRenderingContext2D | null = null;
function textWidth(text: string, font: number, family: string): number {
  measurer ??= document.createElement("canvas").getContext("2d");
  if (!measurer) return text.length * font * 0.62;
  measurer.font = `700 ${font}px ${family}`;
  return measurer.measureText(text).width;
}

/** The side of a margin note kept beside a label, for a label `font` px high. */
export const noteSize = (font: number): number => Math.round(font * 1.3);
const NOTE_GAP = 3;

/**
 * `labels` are in lease order; node i of the result is lease line i.
 * `family` is the CSS font stack the labels are drawn in. `notes[i]` keeps
 * room for a small margin note beside label i: after it, or before it where
 * the label ends at its node.
 */
export function ringLayout(width: number, labels: string[], family: string, notes: boolean[] = []): RingLayout {
  const w = Math.max(280, Math.floor(width));
  const font = w >= 520 ? 14 : 12;
  const r = Math.max(22, Math.min(32, Math.round(w / 17)));
  const tw = labels.map((t) => textWidth(t, font, family) + 2);
  const extra = labels.map((_, i) => (notes[i] ? NOTE_GAP + noteSize(font) : 0));
  const lw = tw.map((t, i) => t + extra[i]);
  const lh = font * 1.2;
  const pad = 6;
  const gap = 5;
  const n = labels.length;
  const angle = (i: number): number => ((-90 + (RING.indexOf(i) * 360) / n) * Math.PI) / 180;

  const place = (rx: number, ry: number, radial: boolean): { nodes: RingNode[]; boxes: Box[] } => {
    const nodes: RingNode[] = [];
    const boxes: Box[] = [];
    for (let i = 0; i < n; i++) {
      const a = angle(i);
      const c = Math.cos(a);
      const s = Math.sin(a);
      const x = w / 2 + rx * c;
      const y = ry * s; // centred on 0 for now; shifted below
      let lx: number;
      let ly: number;
      let anchor: RingNode["anchor"] = "middle";
      let box: Box;
      if (radial) {
        // Beside the node on the left and right of the ring, nudged outward; above or below it at the top and bottom.
        anchor = c > 0.3 ? "start" : c < -0.3 ? "end" : "middle";
        const px = anchor === "start" ? x + r + gap : anchor === "end" ? x - r - gap : x;
        const x0 = anchor === "start" ? px : anchor === "end" ? px - lw[i] : px - lw[i] / 2;
        const top = anchor !== "middle" ? y - lh / 2 + (s * lh) / 2 : s < 0 ? y - r - gap - lh : y + r + gap;
        // A centred label shifts left by half the note's room, so the two together are centred.
        lx = anchor === "middle" ? px - extra[i] / 2 : px;
        ly = top + font * 0.95;
        box = [x0, top, x0 + lw[i], top + lh];
      } else {
        // Above the node in the top half of the ring, below it in the bottom half; kept inside the sheet.
        const half = lw[i] / 2;
        const mid = Math.min(Math.max(x, pad + half), w - pad - half);
        lx = mid - extra[i] / 2;
        const top = s < -0.01 ? y - r - gap - lh : y + r + gap;
        ly = top + font * 0.95;
        box = [mid - half, top, mid + half, top + lh];
      }
      // The note goes on the outer side: before a label that ends at its node, otherwise after it.
      const mx = !extra[i] ? null : anchor === "end" ? box[0] : box[2] - noteSize(font);
      nodes.push({ x, y, lx, ly, anchor, mx });
      boxes.push(box);
    }
    return { nodes, boxes };
  };

  const clear = (nodes: RingNode[], boxes: Box[]): boolean => {
    for (let i = 0; i < n; i++) {
      if (boxes[i][0] < 1 || boxes[i][2] > w - 1) return false;
      for (let j = 0; j < n; j++) {
        const nb: Box = [nodes[j].x - r - 3, nodes[j].y - r - 3, nodes[j].x + r + 3, nodes[j].y + r + 3];
        if (overlap(boxes[i], nb)) return false;
        if (j > i && overlap(boxes[i], boxes[j])) return false;
        // Nodes themselves need room for a finger between them.
        if (j > i && Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y) < 2 * r + 10) return false;
      }
    }
    return true;
  };

  let result: { nodes: RingNode[]; boxes: Box[] } | null = null;
  // Wide: a circle with names outside it, left and right of the side nodes.
  const maxLw = Math.max(...lw);
  const radialR = Math.min(260, w / 2 - r - gap - maxLw - pad);
  if (radialR >= 120) {
    for (let k = radialR; k >= 120 && !result; k -= 10) {
      const t = place(k, k, true);
      if (clear(t.nodes, t.boxes)) result = t;
    }
  }
  // Narrow: names above or below each node; stretch the ring into a tall oval until nothing touches.
  if (!result) {
    const rx = w / 2 - r - pad;
    for (let ry = rx; ry <= rx * 3 && !result; ry += 8) {
      const t = place(rx, ry, false);
      if (clear(t.nodes, t.boxes)) result = t;
    }
    result ??= place(rx, rx * 3, false);
  }

  const top = Math.min(...result.boxes.map((b) => b[1]), ...result.nodes.map((p) => p.y - r)) - pad;
  const bottom = Math.max(...result.boxes.map((b) => b[3]), ...result.nodes.map((p) => p.y + r)) + pad;
  const nodes = result.nodes.map((p) => ({ ...p, y: p.y - top, ly: p.ly - top }));
  return { w, h: Math.ceil(bottom - top), r, font, nodes, cx: w / 2, cy: -top };
}

export interface Pt { x: number; y: number }

/** A point on the quadratic curve p0, c, p1. */
export const quad = (p0: Pt, c: Pt, p1: Pt, t: number): Pt => ({
  x: (1 - t) ** 2 * p0.x + 2 * (1 - t) * t * c.x + t * t * p1.x,
  y: (1 - t) ** 2 * p0.y + 2 * (1 - t) * t * c.y + t * t * p1.y,
});

/**
 * The control point for a line between nodes i and j: straight when the
 * chord is clear, otherwise bowed towards the middle of the ring until it
 * passes every other node with room to spare.
 */
export function bow(L: RingLayout, i: number, j: number): Pt {
  const A = L.nodes[i];
  const B = L.nodes[j];
  const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const dx = L.cx - mid.x;
  const dy = L.cy - mid.y;
  const len = Math.hypot(dx, dy) || 1;
  const room = L.r + 12;
  for (let pull = 0; pull <= 160; pull += 6) {
    // The curve's midpoint sits halfway between the chord's midpoint and the control point.
    const c = { x: mid.x + (dx / len) * pull * 2, y: mid.y + (dy / len) * pull * 2 };
    let ok = true;
    for (let k = 0; k < L.nodes.length && ok; k++) {
      if (k === i || k === j) continue;
      for (let t = 0.05; t < 1; t += 0.05) {
        const p = quad(A, c, B, t);
        if (Math.hypot(p.x - L.nodes[k].x, p.y - L.nodes[k].y) < room) {
          ok = false;
          break;
        }
      }
    }
    if (ok) return c;
  }
  return mid;
}
