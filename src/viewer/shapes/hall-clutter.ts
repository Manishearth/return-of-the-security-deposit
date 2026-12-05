import * as THREE from "three";
import type { Vec3 } from "../../game/types";
import { ball, block, extra, extrude, lathe, part, place, rescale, ring, rod, seg, torus, type Part, type Shape, type ShapeInput } from "./model";

/** Coordinates are fractions of the supplied box; scaling also scales thickness. */
function baScale(parts: Part[], s: ShapeInput, lean = 0): Part[] {
  const shear = new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, lean, 1, lean / 2, 0, 0, 0, 1);
  for (const p of parts) {
    p.geometry.applyMatrix4(shear).scale(...s.size);
  }
  return parts;
}

export const bicycle: Shape = (s) => {
  const n = seg(s, 12);
  const tyreRadius = 0.196;
  const wheelAspect = 1.7 / 1.05;
  const wheelY = -0.5 + tyreRadius * wheelAspect;
  const rear: Vec3 = [-0.299, wheelY, 0];
  const front: Vec3 = [0.299, wheelY, 0];
  const crank: Vec3 = [-0.03, -0.18, 0];
  const seat: Vec3 = [-0.14, 0.23, 0];
  const head: Vec3 = [0.20, 0.28, 0];
  const line = (a: Vec3, b: Vec3, radius = 0.010) => rod(a, b, radius, radius, n, true);
  const frame = [line(rear, seat), line(rear, crank), line(crank, seat), line(seat, head), line(head, crank)];
  // Twin fork blades leave the front wheel hole open.
  for (const z of [-0.040, 0.040]) frame.push(line([head[0], head[1], z], [front[0], front[1], z], 0.008));
  const tyres = [-0.299, 0.299].map(x => torus(0.185, 0.011, seg(s, 16), seg(s, 6, 4)).scale(1, wheelAspect, 2.4).translate(x, wheelY, 0));
  const metal = [
    line(seat, [-0.16, 0.32, 0], 0.008),
    line(head, [0.18, 0.43, 0], 0.008),
    line([0.18, 0.43, -0.36], [0.18, 0.43, 0.36], 0.007),
    rod([rear[0], rear[1], -0.06], [rear[0], rear[1], 0.06], 0.012, 0.012, n),
    rod([front[0], front[1], -0.06], [front[0], front[1], 0.06], 0.012, 0.012, n),
    line([crank[0], crank[1], -0.16], [crank[0], crank[1], 0.16], 0.008),
    line([crank[0], crank[1], 0.16], [0.04, -0.23, 0.16], 0.008),
  ];
  const leather = [place(block([0.145, 0.035, 0.19]), { at: [-0.17, 0.335, 0] })];
  for (const sign of [-1, 1]) leather.push(rod([0.18, 0.43, sign * 0.25], [0.18, 0.43, sign * 0.38], 0.013, 0.013, n));
  const pedals = [place(block([0.065, 0.018, 0.12]), { at: [0.04, -0.23, 0.16] })];
  return baScale([
    part(s.color, ...frame), part(extra(s, 0, "#2a2a2a"), ...tyres, ...pedals),
    part(extra(s, 1, "#4a3a2e"), ...leather), part(extra(s, 2, "#b8b8b0"), ...metal),
  ], s, 0.065);
};

/** A two-sided cloth strip folded over a rail, with a dipped hem and shallow folds. */
function baTowel(x: number, y: number, z: number, width: number, length: number, s: ShapeInput): THREE.BufferGeometry {
  const nx = seg(s, 6, 3);
  const pos: number[] = [];
  const idx: number[] = [];
  // Two hanging faces joined by the curved fold; rear hem is shorter.
  const rows: [number, number][] = [[-length, 0.025], [-0.035, 0.023], [0, 0.010], [0, -0.010], [-0.035, -0.023], [-length * 0.78, -0.025]];
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i <= nx; i++) {
      const u = i / nx;
      const sag = 0.022 * Math.sin(Math.PI * u);
      pos.push(x + width * (u - 0.5), y + rows[j][0] - sag, z + rows[j][1] + 0.009 * Math.sin(u * Math.PI * 4));
    }
  }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i; const b = a + 1; const c = b + nx + 1; const d = a + nx + 1;
    idx.push(a, b, c, a, c, d);
  }
  // Separate back vertices retain useful normals with ordinary front-side materials.
  const frontCount = pos.length / 3;
  const frontIndices = [...idx]; pos.push(...pos);
  for (let i = 0; i < frontIndices.length; i += 3) idx.push(frontIndices[i + 2] + frontCount, frontIndices[i + 1] + frontCount, frontIndices[i] + frontCount);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export const dryingRack: Shape = (s) => {
  // Thin rails: six sides is round enough.
  const n = seg(s, 6, 4);
  const r = 0.008;
  const frame: THREE.BufferGeometry[] = [];
  // True A-shaped end frames, spread along depth, rather than solid side panels.
  for (const x of [-0.465, 0.465]) {
    for (const sign of [-1, 1]) {
      frame.push(rod([x, -0.492, sign * 0.46], [x, 0.47, 0], r, r, n));
      frame.push(place(block([0.025, 0.012, 0.04]), { at: [x, -0.494, sign * 0.46] }));
    }
    frame.push(rod([x, -0.08, -0.25], [x, -0.08, 0.25], r, r, n));
  }
  for (const [y, z] of [[0.47, 0], [0.17, 0.145], [-0.10, 0.275], [0.17, -0.145]]) frame.push(rod([-0.465, y, z], [0.465, y, z], r, r, n));
  const colors = [extra(s, 0, "#8f9ac0"), extra(s, 1, "#efe6d0"), extra(s, 2, "#7a8450")];
  const parts: Part[] = [part(s.color, ...frame)];
  for (const [i, x, y, z, len] of [[0, -0.235, 0.47, 0, 0.30], [1, 0.20, 0.47, 0, 0.26], [2, -0.235, 0.17, 0.145, 0.25], [3, 0.20, 0.17, 0.145, 0.29]]) {
    parts.push(part(colors[i % colors.length], baTowel(x, y, z, 0.35, len, s)));
  }
  // Broad L-shaped socks, not tiny repeated decoration; three distinct hems.
  for (let i = 0; i < 3; i++) {
    const x = -0.26 + i * 0.25;
    const sock = extrude([[0, 0], [0.07, 0], [0.07, -0.13], [0.13, -0.16], [0.13, -0.20], [0.08, -0.215], [-0.005, -0.17]], 0.012, 0, seg(s, 6));
    parts.push(part(colors[(i + 1) % 3], sock.translate(x, -0.105, 0.29)));
  }
  return baScale(parts, s);
};

/**
 * One boot, side on, its toe along +x and its heel at x = 0, standing on y = 0, `w` wide across z (centred): an
 * exaggerated round toe cap, the instep, a shaft `h` high and a pull loop standing up off the back of the shaft.
 */
function boot(s: ShapeInput, h: number, w: number): { upper: THREE.BufferGeometry[]; sole: THREE.BufferGeometry } {
  const L = 0.27;
  const tr = 0.068; // the toe cap's radius: big, so the toe reads from across a room
  const out: [number, number][] = [[0, 0.02], [L - tr, 0.02]];
  const steps = seg(s, 6, 3);
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI / 2 + (i / steps) * Math.PI * 0.62;
    out.push([L - tr + Math.cos(a) * tr, 0.02 + tr + Math.sin(a) * tr]);
  }
  out.push([0.13, 0.115], [0.105, h], [-0.005, h], [-0.012, 0.07]);
  const upper = extrude(out, w, 0, 1);
  // The pull loop: a ring stood on the back of the shaft's top, the hole showing.
  const loop = torus(0.022, 0.006, seg(s, 8, 5), 3, 200).rotateZ(-Math.PI * 0.055).translate(0.02, h, 0);
  const sole = block([L + 0.01, 0.022, w + 0.008]).translate(L / 2, 0.011, 0);
  return { upper: [upper, loop], sole };
}

/**
 * A boot rack in the hall: a pale slatted timber rack of two shelves (`color`), four pairs of boots on it, each pair
 * its own colour (colors[0..3]: tall wellies below, ankle boots above), all on dark soles (colors[4]). The boots stand
 * turned a third of the way toward the room, so their toes and pull loops show from the front. Drawn for a box
 * 1 x 0.75 x 0.36 m; any box stretches it.
 */
export const bootRack: Shape = (s) => {
  const N: Vec3 = [1, 0.75, 0.36];
  const [X, Y, Z] = N;
  const b = -Y / 2;
  const wood: THREE.BufferGeometry[] = [];
  const shelves = [b + 0.06, b + 0.49];
  for (const y of shelves) {
    // Two slats a shelf, a gap between, and a front rail along the slats' ends.
    for (const z of [-Z / 4, Z / 4]) wood.push(block([X - 0.02, 0.025, Z / 2 - 0.03]).translate(0, y - 0.0125, z));
  }
  for (const x of [-X / 2 + 0.02, X / 2 - 0.02]) {
    for (const z of [-Z / 2 + 0.02, Z / 2 - 0.02]) wood.push(block([0.04, shelves[1] - b, 0.04]).translate(x, (b + shelves[1]) / 2, z));
    wood.push(block([0.03, 0.03, Z - 0.04]).translate(x, b + 0.2, 0));
  }
  const defaults = ["#2f4a35", "#7a2f2a", "#3a2a22", "#a8742c"];
  const pairs: THREE.BufferGeometry[][] = [[], [], [], []];
  const soles: THREE.BufferGeometry[] = [];
  for (let row = 0; row < 2; row++) {
    const tall = row === 0;
    for (let i = 0; i < 4; i++) {
      const pair = row * 2 + (i >> 1);
      const bt = boot(s, tall ? 0.36 : 0.2, 0.085);
      const x = -X / 2 + 0.08 + i * 0.21 + (i & 1 ? 0.0 : 0.02) + (s.rand() - 0.5) * 0.01;
      const z = i & 1 ? -0.1 : -0.05;
      for (const g of [...bt.upper, bt.sole]) g.rotateY(-0.5).translate(x, shelves[row], z);
      pairs[pair].push(...bt.upper);
      soles.push(bt.sole);
    }
  }
  return rescale([
    part(s.color, ...wood),
    ...pairs.map((gs, i) => part(extra(s, i, defaults[i]), ...gs)),
    part(extra(s, 4, "#22201e"), ...soles),
  ], N, s.size);
};

function rrMug(s: ShapeInput, x: number, y: number, z: number, r: number, h: number): THREE.BufferGeometry[] {
  // Open lip, visible interior and closed bottom; one colour throughout.
  const body = lathe([[0, 0], [r, 0], [r, h], [r * 0.76, h], [r * 0.76, h * 0.18], [0, h * 0.18]], seg(s, 12));
  const handle = torus(r * 0.64, r * 0.16, seg(s, 12), seg(s, 3));
  handle.translate(r * 1.17, h * 0.58, 0);
  return [body.translate(x, y, z), handle.translate(x, y, z)];
}

export const plateRack: Shape = (s) => {
  const [w, h, d] = s.size;
  const timber: THREE.BufferGeometry[] = [];
  const cream: THREE.BufferGeometry[] = [];
  const centres: THREE.BufferGeometry[][] = [[], [], []];
  const thick = h * 0.035;
  for (const x of [-0.47, 0.47]) timber.push(place(block([w * 0.055, h, d * 0.70]), { at: [x * w, 0, -d * 0.12] }));
  for (const y of [-0.465, 0.015]) {
    timber.push(place(block([w * 0.92, thick, d * 0.88]), { at: [0, y * h, -d * 0.04] }));
    // Low front retaining rail leaves almost all of each plate visible.
    timber.push(place(block([w * 0.92, thick, d * 0.08]), { at: [0, (y + 0.045) * h, d * 0.36] }));
  }
  timber.push(place(block([w * 0.89, h * 0.045, d * 0.08]), { at: [0, h * 0.46, -d * 0.42] }));
  const radius = Math.min(w * 0.128, h * 0.155);
  const rim = Math.min(radius * 0.23, Math.max(0.02, w * 0.017));
  for (let i = 0; i < 5; i++) {
    const upper = i >= 3;
    const x = (upper ? (i - 3.5) * 0.31 : (i - 1) * 0.29) * w;
    const y = (upper ? 0.015 : -0.465) * h + thick / 2 + radius;
    // Closed cream back plus a broad front annulus. Centre is recessed by
    // 0.01*d behind the rim and has a separate recolourable material.
    const back = lathe([[0, -d * 0.025], [radius, -d * 0.025], [radius, 0], [radius - rim, 0], [radius - rim, -d * 0.012]], seg(s, 12, 8));
    back.rotateX(Math.PI / 2).translate(x, y, d * 0.07);
    cream.push(back);
    const centre = ring(0, radius - rim, seg(s, 12, 8)).rotateX(Math.PI / 2).translate(x, y, d * 0.058);
    centres[i % 3].push(centre);
  }
  // Two mugs hang at the right end in front of the shelf, staggered vertically.
  for (let i = 0; i < 2; i++) {
    const x = w * (0.29 + i * 0.12);
    const y = h * (0.34 - i * 0.12);
    const r = Math.min(w * 0.035, d * 0.14);
    cream.push(...rrMug(s, x, y, d * 0.23, r, h * 0.105));
    const hookX = x + r * 1.17;
    timber.push(place(block([w * 0.47 - hookX, h * 0.018, d * 0.06]), {
      at: [(hookX + w * 0.47) / 2, y + h * 0.061, d * 0.23],
    }));
  }
  const defaults = ["#9cae9b", "#c68d7b", "#9b8caa"];
  const out: Part[] = [part(s.color, ...timber), part(extra(s, 0, "#efe6d0"), ...cream)];
  for (let i = 0; i < 3; i++) out.push(part(extra(s, i + 1, defaults[i]), ...centres[i]));
  return out;
};

/** Broad exposed pot lip; blunt lobes become upright straps in a tall box. */
export const potPlant: Shape = (s) => {
  const [w, h, d] = s.size;
  // A pot on a sill or a shelf is small: fewer sides do.
  const n = seg(s, Math.max(w, d) < 0.36 ? 8 : 10, 6);
  // Construct in a unit box, then scale all coordinates together. The pot
  // starts exactly on the floor and keeps its body visible below the foliage.
  const pot = lathe([
    [0, -0.5], [0.245, -0.5], [0.32, -0.20],
    [0.355, -0.20], [0.355, -0.12], [0.285, -0.12],
    [0.285, -0.19],
  ], n);
  const soil = ring(0, 0.285, n).translate(0, -0.185, 0);
  const tall = h > 2 * w;
  const foliage = tall
    ? [-1, 0, 1, 2].map((i) => {
      const x = [-0.22, -0.055, 0.13, 0.23][i + 1];
      const length = [0.49, 0.67, 0.59, 0.43][i + 1];
      const angle = [13, 3, -8, -18][i + 1];
      const radius = 0.065;
      const g = lathe([
        [0, 0], [radius * 0.7, 0.015], [radius, 0.045],
        [radius, length - 0.045], [radius * 0.7, length - 0.015], [0, length],
      ], n);
      // Flatten the section into a thick strap, and splay it outwards.
      g.scale(1.35, 1, 0.4);
      return place(g, { turn: [0, 0, angle], at: [x, -0.18, (i % 2) * 0.13] });
    })
    : [
      place(ball([0.245, 0.23, 0.26], n), { at: [0, 0.27, 0] }),
      place(ball([0.22, 0.245, 0.27], n), { at: [-0.225, 0.075, 0.035] }),
      place(ball([0.235, 0.25, 0.27], n), { at: [0.215, 0.11, 0.08] }),
      place(ball([0.265, 0.25, 0.25], n), { at: [0.01, 0.075, -0.19] }),
    ];
  return [
    part(s.color, ...foliage),
    part(extra(s, 0, "#b5673e"), pot),
    part(extra(s, 1, "#4a3a2e"), soil),
  ].map((p) => {
    p.geometry.scale(w, h, d);
    return p;
  });
};

export const HALL_CLUTTER: Record<string, Shape> = {
  "bicycle": bicycle,
  "boot-rack": bootRack,
  "plate-rack": plateRack,
  "pot-plant": potPlant,
  "drying-rack": dryingRack,
};
