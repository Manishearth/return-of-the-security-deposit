import * as THREE from "three";
import type { Vec3 } from "../../game/types";
import { alongDir, barePart, block, extra, extrude, lathe, part, place, rescale, ring, rod, roundBox, seg, torus, type Part, type Shape, type ShapeInput } from "./model";

/** A colour lighter or darker by `k`. */
const tone = (c: string, k: number): string => "#" + new THREE.Color(c).multiplyScalar(k).getHexString();

// Each design is built in a local unit frame, then fitted to the requested box.
// The fit also seats rotated books/legs exactly on the floor, without clipping.
function rmFinish(s: ShapeInput, parts: Part[]): Part[] {
  const bounds = new THREE.Box3();
  for (const p of parts) { p.geometry.computeBoundingBox(); bounds.union(p.geometry.boundingBox!); }
  const centre = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  for (const p of parts) p.geometry.translate(-centre.x, -centre.y, -centre.z).scale(s.size[0] / size.x, s.size[1] / size.y, s.size[2] / size.z);
  return parts;
}
const rmBox = (size: Vec3, at: Vec3): THREE.BufferGeometry => place(block(size), { at });
const rmColour = (s: ShapeInput, i: number): string => i % 4 === 0 ? s.color : extra(s, (i % 4) - 1, ["#352f28", "#8a4d43", "#7b969d"][(i % 4) - 1]);

/**
 * A bedside lamp: a turned base (a foot, a round belly, a neck) and a tall six-sided drum shade, a little narrower at
 * the top, standing straight on it. The shade is taller than it is wide and nearly as wide as the belly, so it never
 * reads as a cap on a stalk (a mushroom). colors[0]: the neck.
 */
export const deskLamp: Shape = (s) => {
  const n = seg(s, 10, 6);
  const base = lathe([[0, -.5], [.24, -.5], [.25, -.46], [.17, -.43], [.27, -.30], [.25, -.18], [.13, -.12], [0, -.12]], n);
  const neck = rod([0, -.13, 0], [0, -.03, 0], .06, .05, n);
  const shade = lathe([[.31, -.04], [.32, -.04], [.25, .5], [.24, .5], [.30, -.02]], 6);
  return rmFinish(s, [part(s.color, base, shade), part(extra(s, 0, "#b8b8b0"), neck)]);
};

function rmBook(size: Vec3): { covers: THREE.BufferGeometry[]; pages: THREE.BufferGeometry } {
  const [w, h, d] = size;
  // Two-sided cover sheets keep eight books below the small-object budget;
  // a solid coloured spine faces the viewer, with cream pages visible above.
  const covers: THREE.BufferGeometry[] = [rmBox([w, h, d * .08], [0, 0, d * .46])];
  for (const x of [-w / 2, w / 2]) for (const side of [-1, 1]) covers.push(new THREE.PlaneGeometry(d, h).rotateY(side * Math.PI / 2).translate(x, 0, 0));
  return { covers, pages: rmBox([w * .84, h * .94, d * .90], [0, 0, -d * .04]) };
}
export const bookRow: Shape = (s) => {
  const out: Part[] = []; const pages: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const h = .72 + .24 * s.rand(); const w = .08 + .025 * s.rand();
    const b = rmBook([w, h, .62]);
    const angle = i === 6 ? -9 : i === 7 ? -6 : 0;
    for (const g of [...b.covers, b.pages]) place(g, { turn: [0, 0, angle], at: [-.42 + i * .12, -.5 + h / 2, 0] });
    out.push(part(rmColour(s, i), ...b.covers)); pages.push(b.pages);
  }
  out.push(part(extra(s, 3, "#efe6d0"), ...pages));
  return rmFinish(s, out);
};
export const bookPile: Shape = (s) => {
  const out: Part[] = []; const pages: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const b = rmBook([.18, .83, .73]);
    for (const g of [...b.covers, b.pages]) place(g, { turn: [0, (i - 1.5) * 5, 90], at: [(s.rand() - .5) * .08, -.36 + i * .23, (s.rand() - .5) * .08] });
    out.push(part(rmColour(s, i), ...b.covers)); pages.push(b.pages);
  }
  out.push(part(extra(s, 3, "#efe6d0"), ...pages));
  return rmFinish(s, out);
};

export const canvasStack: Shape = (s) => {
  const canvas: THREE.BufferGeometry[] = []; const wood: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const w = .62 + i * .065; const h = .68 + i * .08;
    const frame = [rmBox([w, .035, .05], [0, -h / 2, .02]), rmBox([w, .035, .05], [0, h / 2, .02]), rmBox([.035, h, .05], [-w / 2, 0, .02]), rmBox([.035, h, .05], [w / 2, 0, .02]), rmBox([w, .025, .04], [0, 0, .02])];
    const panel = rmBox([w, h, .02], [0, 0, -.025]);
    for (const g of [...frame, panel]) place(g, { turn: [-8, 0, (i - 2) * 2], at: [(i - 2) * .04, -.5 + h / 2, .3 - i * .14] });
    canvas.push(panel); wood.push(...frame);
  }
  return rmFinish(s, [part(s.color, ...canvas), part(extra(s, 0, "#99703f"), ...wood)]);
};
export const easel: Shape = (s) => {
  const n = seg(s, 12, 6);
  const wood = [rod([-.4, -.5, .32], [-.08, .48, .04], .025, .025, n), rod([.4, -.5, .32], [.08, .48, .04], .025, .025, n), rod([0, -.5, -.42], [0, .40, .025], .025, .025, n), rmBox([.88, .045, .12], [0, -.10, .08]), rmBox([.12, .035, .12], [0, .45, .08])];
  return rmFinish(s, [part(s.color, ...wood), part(extra(s, 0, "#efe6d0"), rmBox([.76, .50, .035], [0, .17, .08]))]);
};
/**
 * Artist's brushes in a jar: a squat stoneware jar (`color`) with a dark rim (colors[2]) and six brushes fanned out of
 * it, their long handles in two paints (colors[0], colors[3]), silver ferrules and flat dark bristle tips (colors[1]).
 * Drawn for a box 0.26 x 0.42 x 0.18 m.
 */
export const brushCrock: Shape = (s) => {
  const N: Vec3 = [0.26, 0.42, 0.18];
  const b = -N[1] / 2;
  const n = seg(s, 12, 8);
  const R = 0.07;
  const jarH = 0.13;
  const jar = lathe([[0, 0], [R * 0.92, 0], [R, 0.03], [R, jarH - 0.02], [R * 0.85, jarH - 0.01], [R * 0.85, jarH * 0.5]], n).translate(0, b, 0);
  const rim = lathe([[R * 0.86, jarH - 0.015], [R * 0.88, jarH], [R * 0.74, jarH]], n).translate(0, b, 0);
  const handles: THREE.BufferGeometry[][] = [[], []];
  const ferrules: THREE.BufferGeometry[] = [];
  const tips: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = ((i - 2.5) / 2.5) * 0.3 + (s.rand() - 0.5) * 0.05; // lean, radians
    const zf = (i % 2 ? 1 : -1) * 0.02 + (i - 2.5) * 0.004;
    const len = 0.21 + ((i * 37) % 5) * 0.012;
    const foot = new THREE.Vector3(Math.sin(a) * 0.02, b + 0.04, zf);
    const dir = new THREE.Vector3(Math.sin(a), Math.cos(a), zf * 0.8).normalize();
    const at = (d: number): Vec3 => foot.clone().addScaledVector(dir, d).toArray() as Vec3;
    handles[i % 2].push(rod(at(0), at(len), 0.0045, 0.006, seg(s, 6, 4), true));
    ferrules.push(rod(at(len), at(len + 0.03), 0.0065, 0.0065, seg(s, 6, 4), true));
    // A flat brush's tip: a little wedge, broad across, thin front to back.
    const tip = extrude([[-0.011, 0], [0.011, 0], [0.008, 0.035], [-0.008, 0.035]], 0.007, 0, 1);
    alongDir(tip, dir);
    const p = at(len + 0.03);
    tips.push(tip.translate(p[0], p[1], p[2]));
  }
  return rescale([
    part(s.color, jar),
    part(extra(s, 2, "#4f6470"), rim),
    part(extra(s, 0, "#b8462e"), ...handles[0]),
    part(extra(s, 3, "#2f3b48"), ...handles[1]),
    part("#c9ccd1", ...ferrules),
    part(extra(s, 1, "#3a2c22"), ...tips),
  ], N, s.size);
};

export const keyboardStand: Shape = (s) => {
  const n = seg(s, 12, 6);
  const frame: THREE.BufferGeometry[] = [];
  for (const z of [-.22, .08]) {
    frame.push(rod([-.30, -.5, z], [.28, .29, z], .018, .018, n), rod([.30, -.5, z], [-.28, .29, z], .018, .018, n));
  }
  for (const x of [-.15, .15]) for (const z of [.24, .44]) frame.push(rod([x, -.5, z], [x, -.08, z], .018, .018, n));
  const whites: THREE.BufferGeometry[] = []; const blacks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 20; i++) whites.push(rmBox([.041, .02, .24], [-.43 + i * .045, .405, -.025]));
  for (let i = 0; i < 19; i++) if(i % 7 !== 2 && i % 7 !== 6) blacks.push(rmBox([.023, .035, .13], [-.4075 + i * .045, .428, -.075]));
  return rmFinish(s, [part(s.color, rmBox([1, .12, .39], [0, .34, -.06]), rmBox([.38, .075, .27], [0, -.065, .34])), part(extra(s, 0, "#efe6d0"), ...whites), part(extra(s, 1, "#2a2a2a"), ...blacks), part(extra(s, 2, "#2a2a2a"), ...frame)]);
};
export const speaker: Shape = (s) => {
  const n = seg(s, 12, 6);
  // Traverse the recess from its outer lip inward so the visible cone faces
  // +z after rotation. Keep its deepest point in front of the cabinet face.
  const cones = [.25, .11].map((r, i) => lathe([[r, .04], [r, .015], [r * .60, -.025], [0, -.025]], n).rotateX(Math.PI / 2).translate(0, i ? .27 : -.15, .50));
  return rmFinish(s, [part(s.color, block([.90, 1, .90])), part(extra(s, 0, "#2a2a2a"), ...cones)]);
};
export const amp: Shape = (s) => {
  const n = seg(s, 12, 6);
  const knobs = Array.from({ length: 5 }, (_, i) => rod([-.33 + i * .165, .32, .43], [-.33 + i * .165, .32, .47], .035, .035, n));
  const handle = [rmBox([.40, .055, .085], [0, .48, 0]), rmBox([.055, .095, .085], [-.17, .42, 0]), rmBox([.055, .095, .085], [.17, .42, 0])];
  return rmFinish(s, [part(s.color, rmBox([1, .90, .86], [0, -.05, 0]), ...handle), part(extra(s, 0, "#8a8478"), rmBox([.86, .63, .03], [0, -.13, .445])), part(extra(s, 1, "#efe6d0"), ...knobs)]);
};
export const cableCoil: Shape = (s) => {
  const n = seg(s, 12, 6); const ts = seg(s, 3, 3);
  const coils = [.22, .32, .42].map((r, i) => torus(r, .025, n, ts).rotateX(Math.PI / 2).translate(0, -.025 + i * .018, 0));
  coils.push(rod([.40, -.025, .03], [.49, -.025, .30], .025, .025, n));
  return rmFinish(s, [part(s.color, ...coils)]);
};
export const recordCrate: Shape = (s) => {
  const wood: THREE.BufferGeometry[] = [rmBox([1, .06, 1], [0, -.47, 0])];
  for(const y of [-.31, -.02]) for(const z of [-.46,.46]) wood.push(rmBox([1,.12,.08],[0,y,z]));
  for(const x of [-.46,.46]) for(const z of [-.46,.46]) wood.push(rmBox([.08,.68,.08],[x,-.13,z]));
  const sleeves: Part[]=[];
  for(let i=0;i<6;i++) sleeves.push(part(extra(s,i%3,["#efe6d0","#405460","#ae6f57"][i%3]),rmBox([.80,.85,.035],[0,-.025+(i%2)*.06,-.35+i*.14])));
  return rmFinish(s,[part(s.color,...wood),...sleeves]);
};
/**
 * A home projector on a table: a low rounded body (`color`) on short front feet that tip it up a touch, a big round
 * lens barrel standing out of the front at one side (colors[0], dark) with its glass (colors[1]) and a pale glint,
 * a grille of slots on the other side of the front and two buttons on top. Drawn for a box 0.35 x 0.18 x 0.25 m.
 */
export const projector: Shape = (s) => {
  const N: Vec3 = [0.35, 0.18, 0.25];
  const [X, Y, Z] = N;
  const n = seg(s, 14, 8);
  const bodyH = 0.1;
  const bodyD = Z - 0.04;
  const body = roundBox([X, bodyH, bodyD], 0.025, seg(s, 2, 1)).translate(0, 0, -0.02);
  const feet = [-1, 1].map((k) => block([0.024, 0.02, 0.024]).translate(k * (X / 2 - 0.05), -bodyH / 2 - 0.01, Z / 2 - 0.08));
  const backFeet = [-1, 1].map((k) => block([0.024, 0.008, 0.024]).translate(k * (X / 2 - 0.05), -bodyH / 2 - 0.004, -Z / 2 + 0.05));
  const lx = X / 2 - 0.085;
  const fz = -0.02 + bodyD / 2;
  const barrel = rod([lx, 0.0, fz - 0.01], [lx, 0.0, Z / 2 - 0.004], 0.042, 0.046, n);
  const ringFront = torus(0.043, 0.006, n, 4).translate(lx, 0, Z / 2 - 0.006);
  const glass = ring(0, 0.034, n).rotateX(Math.PI / 2).translate(lx, 0, Z / 2 - 0.001);
  const glint = ring(0, 0.009, 8).rotateX(Math.PI / 2).translate(lx - 0.014, 0.014, Z / 2);
  const slots = [0, 1, 2, 3].map((i) => block([0.012, 0.05, 0.006]).translate(-X / 2 + 0.05 + i * 0.024, 0, fz + 0.001));
  const buttons = [0, 1].map((i) => rod([-0.03 + i * 0.04, bodyH / 2 - 0.005, 0.0], [-0.03 + i * 0.04, bodyH / 2 + 0.006, 0.0], 0.011, 0.011, 6));
  const parts = [
    part(s.color, body, ...feet, ...backFeet),
    part(extra(s, 0, "#2a2a2a"), barrel, ringFront, ...slots, ...buttons),
    part(extra(s, 1, "#3d4f66"), glass),
    barePart("#e8eef2", glint),
  ];
  // Tipped up a touch at the front, and stood on the box's floor.
  for (const p of parts) p.geometry.rotateX(-0.07).translate(0, -Y / 2 + bodyH / 2 + 0.03, 0);
  return rescale(parts, N, s.size);
};

/** The ironing board's top, in plan: square at +x, a blunt rounded nose at -x, `L` long and `W` wide. */
function boardPlan(L: number, W: number, steps: number): [number, number][] {
  // Anticlockwise: along the -y side from the nose to the square end, back along +y, then round the nose.
  const noseStart = -L / 2 + L * 0.3;
  const nose: [number, number][] = [];
  for (let i = 1; i < steps; i++) {
    const a = (i / steps) * Math.PI;
    // Half an ellipse, flattened at its tip so it stays blunt.
    nose.push([noseStart - Math.sin(a) * L * 0.3, (W / 2) * Math.cos(a) * (0.75 + 0.25 * Math.abs(Math.cos(a)))]);
  }
  return [[noseStart, -W / 2], [L / 2, -W / 2], [L / 2, W / 2], [noseStart, W / 2], ...nose];
}

/**
 * An ironing board. In a box wider than it is tall: set up, its padded top (`color`, a darker edge band below) on X legs
 * of metal tube (colors[0]), the iron (colors[1], its soleplate colors[0]) standing on the rest at the square end. In a
 * box taller than it is wide: folded and stood against the wall (-z), nose up, its padded top to the wall and its folded legs to the room.
 * Drawn for 1.3 x 1.0 x 0.4 m (set up) or 0.4 x 1.3 x 0.12 m (folded).
 */
export const ironingBoard: Shape = (s) => {
  const folded = s.size[1] > s.size[0];
  const n = seg(s, 6, 4);
  const plan = boardPlan(1.3, 0.38, seg(s, 8, 5));
  if (folded) {
    const N: Vec3 = [0.4, 1.3, 0.12];
    // The plan stood up: its length up y, nose at the top, the padded face toward +z.
    const top = extrude(plan, 0.03, 0, 1).rotateZ(-Math.PI / 2).translate(0, 0, N[2] / 2 - 0.02);
    // Both U frames of the legs folded flat on the board's underside: an outer pair of rails and an inner pair.
    const legs = [
      ...[-1, 1].map((k) => rod([k * 0.13, -0.64, -0.015], [k * 0.13, 0.45, -0.015], 0.011, 0.011, n, true)),
      ...[-1, 1].map((k) => rod([k * 0.075, -0.6, -0.03], [k * 0.075, 0.3, -0.03], 0.01, 0.01, n, true)),
    ];
    // The feet bars stand out either side of the board, and the iron's rest juts from its foot: what says ironing
    // board rather than a plank.
    const feet = [rod([-0.2, -0.635, -0.03], [0.2, -0.635, -0.03], 0.013, 0.013, n), rod([-0.2, 0.3, -0.03], [0.2, 0.3, -0.03], 0.012, 0.012, n)];
    const rest = block([0.3, 0.1, 0.012]).translate(0, -0.6, -N[2] / 2 + 0.006);
    const edge = extrude(boardPlan(1.28, 0.36, seg(s, 8, 5)), 0.014, 0, 1).rotateZ(-Math.PI / 2).translate(0, 0, N[2] / 2 - 0.042);
    // Turned round, so its underside and the folded legs face the room: they are what tell it from a plank.
    const parts = [part(s.color, top), part(tone(s.color, 0.7), edge), part(extra(s, 0, "#b8b8b0"), ...legs, ...feet, rest)];
    for (const p of parts) p.geometry.rotateY(Math.PI);
    return rescale(parts, N, s.size);
  }
  const N: Vec3 = [1.3, 1.0, 0.4];
  const [X, Y] = N;
  const topY = Y / 2 - 0.235; // the board's top 0.77 m up, the iron standing above it
  const top = extrude(plan, 0.03, 0, 1).rotateX(Math.PI / 2).translate(0, topY - 0.015, 0);
  // The cover's darker edge band, just below the pad.
  const edge = extrude(boardPlan(1.28, 0.36, seg(s, 8, 5)), 0.014, 0, 1).rotateX(Math.PI / 2).translate(0, topY - 0.037, 0);
  const metal: THREE.BufferGeometry[] = [];
  const foot = -Y / 2 + 0.013;
  const under = topY - 0.045;
  // Two U frames crossing in an X seen from the front; feet bars along z.
  for (const [x0, x1] of [[-0.42, 0.3], [0.38, -0.3]]) {
    for (const z of [-0.13, 0.13]) metal.push(rod([x0, foot, z], [x1, under, z * 0.85], 0.011, 0.011, n, true));
    metal.push(rod([x0, foot, -0.17], [x0, foot, 0.17], 0.013, 0.013, n));
  }
  metal.push(rod([-0.3, under, -0.12], [-0.3, under, 0.12], 0.01, 0.01, n, true), rod([0.3, under, -0.12], [0.3, under, 0.12], 0.01, 0.01, n, true));
  // The iron's rest off the square end, and the iron standing up on its heel there.
  const rest = block([0.1, 0.012, 0.18]).translate(X / 2 - 0.07, topY - 0.012, 0);
  const ironPlan: [number, number][] = [[-0.11, -0.055], [0.06, -0.05], [0.11, 0], [0.06, 0.05], [-0.11, 0.055]];
  const ironBody = extrude(ironPlan, 0.05, 0, 1).rotateX(Math.PI / 2).translate(0, 0.031, 0);
  const sole = extrude(ironPlan, 0.012, 0, 1).rotateX(Math.PI / 2).translate(0, 0.006, 0);
  const handle = torus(0.055, 0.012, seg(s, 8, 6), 4, 180).translate(-0.02, 0.056, 0);
  const iron = [ironBody, handle];
  for (const g of [...iron, sole]) g.rotateZ(Math.PI / 2).translate(X / 2 - 0.07 + 0.0, topY - 0.006 + 0.11, 0);
  return rescale([
    part(s.color, top),
    part(tone(s.color, 0.7), edge),
    part(extra(s, 0, "#b8b8b0"), ...metal, rest, sole),
    part(extra(s, 1, "#efe6d0"), ...iron),
  ], N, s.size);
};

export const stepStand: Shape = (s) => {
  const gs:THREE.BufferGeometry[]=[];
  for(let i=0;i<3;i++) {
    const y=-.5+(i+1)/3; const z=.34-i*.33;
    gs.push(rmBox([1,.055,.33],[0,y-.0275,z]));
    for(const x of [-.46,.46]) gs.push(rmBox([.08,y+.5,.08],[x,(y-.5)/2,z-.10]));
    gs.push(rmBox([.92,.06,.05],[0,-.40,z-.10]));
  }
  return rmFinish(s,[part(s.color,...gs)]);
};

export const ROOM_THINGS: Record<string, Shape> = {
  "desk-lamp": deskLamp,
  "book-row": bookRow,
  "book-pile": bookPile,
  "canvas-stack": canvasStack,
  "easel": easel,
  "brush-crock": brushCrock,
  "keyboard-stand": keyboardStand,
  "speaker": speaker,
  "amp": amp,
  "cable-coil": cableCoil,
  "record-crate": recordCrate,
  "projector": projector,
  "ironing-board": ironingBoard,
  "step-stand": stepStand,
};
