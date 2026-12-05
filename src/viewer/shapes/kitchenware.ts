import * as THREE from "three";
import type { Vec3 } from "../../game/types";
import { ball, block, dome, extra, extrude, lathe, part, place, rescale, ring, rod, seg, sheet, torus, type Part, type Shape, type ShapeInput } from "./model";

function kiFit(parts: Part[], s: ShapeInput): Part[] {
  for (const p of parts) p.geometry.scale(...s.size);
  return parts;
}

function kiMug(s: ShapeInput, flatHandle = false): Part[] {
  const height = 0.82 + s.rand() * 0.14;
  const r = 0.29 + s.rand() * 0.025;
  const n = seg(s, 12, 6);
  const body = lathe([[r * 0.83, -0.5], [r, height - 0.5], [r * 0.80, height - 0.5]], n).translate(-0.12, 0, 0);
  const inside = lathe([[0, -0.43], [r * 0.80, height - 0.5]], n).translate(-0.12, 0, 0);
  // Reverse the inside cone so it faces into the cup.
  const index = inside.getIndex();
  if (index) for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i); index.setX(i, index.getX(i + 2)); index.setX(i + 2, a);
  }
  inside.computeVertexNormals();
  const handles = flatHandle
    ? [ring(0.115,0.205,n).rotateX(Math.PI/2),ring(0.115,0.205,n).rotateX(-Math.PI/2)]
    : [torus(0.16, 0.045, n, seg(s, 3)).scale(1,1,1.5)];
  for(const g of handles)g.scale(1,1.3,1).translate(0.27,-0.5+height*0.55,0);
  return [part(s.color, body, ...handles), part(extra(s, 0, "#4a3a2e"), inside)];
}

export const mug: Shape = s => kiFit(kiMug(s), s);

export const mugRow: Shape = s => {
  const groups: Part[] = [];
  const palette = [s.color, extra(s, 0, "#e8d9b5"), extra(s, 1, "#49613b"), extra(s, 2, "#ae6845"), extra(s, 3, "#708ba2")];
  for (let i = 0; i < 6; i++) {
    const parts = kiMug({ ...s, color: palette[i % 5], colors: [palette[i % 5]] }, true);
    for (const p of parts) { p.geometry.scale(0.16, 1, 0.96).translate(-0.4 + i * 0.16, 0, 0); groups.push(p); }
  }
  return kiFit(groups, s);
};

export const teapot: Shape = s => {
  const n = seg(s, 12, 6);
  const body = lathe([[0, -0.5], [0.23, -0.5], [0.30, -0.26], [0.26, 0.14], [0.16, 0.23], [0, 0.23]], n);
  const spout = rod([0.22, -0.15, 0], [0.44, 0.21, 0], 0.10, 0.045, n, true);
  const handle = torus(0.155, 0.032, n, seg(s, 3)).scale(1, 1.5, 1).translate(-0.30, -0.03, 0);
  const knob = rod([0, 0.23, 0], [0, 0.36, 0], 0.06, 0.045, n);
  return kiFit([part(s.color, body, spout, handle), part(extra(s, 0, "#4a3a2e"), knob)], s);
};

export const bottles: Shape = s => {
  const glass: THREE.BufferGeometry[] = [], caps: THREE.BufferGeometry[] = [];
  const n = seg(s, 12, 6);
  for (let i = 0; i < 4; i++) {
    const x = -0.36 + i * 0.24;
    const h = [0.94, 0.87, 0.98, 0.90][i];
    // Axis profile: bottom, square shoulder, narrow neck. End caps hidden below.
    glass.push(lathe([[0.095, -0.5], [0.095, h - 0.77], [0.038, h - 0.64]], n).scale(1, 1, 3.2).translate(x, 0, 0));
    caps.push(rod([x, h - 0.64, 0], [x, h - 0.50, 0], 0.042, 0.042, n, true).scale(1, 1, 3.2));
    // Square stopper top: two triangles rather than a12-triangle round cap.
    // The tiny square overhang is intentional, keeping all four below300.
    caps.push(new THREE.PlaneGeometry(0.084,0.084).rotateX(-Math.PI/2).scale(1,1,3.2).translate(x,h-0.50,0));
  }
  return kiFit([part(s.color, ...glass), part(extra(s, 0, "#b89a6a"), ...caps)], s);
};

/**
 * A kitchen utensil crock: a stoneware pot (`color`) with a darker glazed band at its rim (colors[2]), holding a wooden
 * spoon and a spatula (colors[0]) and a ladle and a balloon whisk (colors[1]), fanned out so each head shows. Drawn
 * for a box 0.2 x 0.42 x 0.2 m.
 */
export const utensilCrock: Shape = (s) => {
  const N: Vec3 = [0.2, 0.42, 0.2];
  const b = -N[1] / 2;
  const n = seg(s, 12, 8);
  const potH = 0.17;
  const R = 0.08;
  const pot = lathe([[0, 0], [R * 0.9, 0], [R, potH * 0.25], [R, potH - 0.025], [R * 0.86, potH - 0.025], [R * 0.86, potH * 0.4]], n).translate(0, b, 0);
  const band = lathe([[R + 0.002, potH - 0.03], [R + 0.004, potH], [R * 0.84, potH]], n).translate(0, b, 0);
  const top = b + potH;
  // A stick from inside the pot out to its head: base `a`, tip `t`.
  const stick = (a: Vec3, t: Vec3, r: number): THREE.BufferGeometry => rod(a, t, r, r, seg(s, 6, 4), true);
  const wood: THREE.BufferGeometry[] = [];
  const metal: THREE.BufferGeometry[] = [];
  // Wooden spoon, leaning left: a round-ended oval bowl.
  wood.push(stick([-0.01, top - 0.08, 0.01], [-0.055, b + 0.36, 0.02], 0.007));
  wood.push(ball([0.024, 0.036, 0.009], seg(s, 10, 6)).rotateZ(0.25).translate(-0.062, b + 0.385, 0.022));
  // Spatula, leaning right: a square-ended blade.
  wood.push(stick([0.01, top - 0.08, 0.0], [0.05, b + 0.33, -0.005], 0.007));
  wood.push(block([0.05, 0.065, 0.008]).rotateZ(-0.16).translate(0.058, b + 0.365, -0.005));
  // Ladle, upright at the back: a deep round bowl hung off a long handle, its hook end down in the pot.
  metal.push(stick([0.0, top - 0.06, -0.03], [-0.005, b + 0.33, -0.035], 0.005));
  metal.push(stick([-0.005, b + 0.33, -0.035], [-0.03, b + 0.345, -0.035], 0.005));
  metal.push(dome(0.032, seg(s, 10, 6)).rotateX(Math.PI).translate(-0.045, b + 0.36, -0.035));
  // Balloon whisk, at the front: crossed wire loops on a short handle.
  metal.push(stick([0.02, top - 0.06, 0.03], [0.03, b + 0.25, 0.04], 0.008));
  for (let i = 0; i < 3; i++) {
    metal.push(torus(0.026, 0.0018, seg(s, 10, 6), 3).scale(1, 1.9, 1).rotateY((i * Math.PI) / 3).rotateZ(-0.08).translate(0.034, b + 0.3, 0.042));
  }
  return rescale([
    part(s.color, pot),
    part(extra(s, 2, "#5d7a86"), band),
    part(extra(s, 0, "#b08a5a"), ...wood),
    part(extra(s, 1, "#b8b8b0"), ...metal),
  ], N, s.size);
};

export const bowlStack: Shape = s => {
  const n = seg(s, 12, 6);
  return kiFit([0, 1, 2].map(i => {
    const r = 0.43 - i * 0.075, y = -0.5 + i * 0.24;
    const g = lathe([[r * 0.52, y], [r, y + 0.40], [r - 0.035, y + 0.40], [0, y + 0.06]], n);
    return part(i === 0 ? s.color : extra(s, i - 1, i === 1 ? "#efe6d0" : "#695f82"), g);
  }), s);
};

export const choppingBoards: Shape = s => {
  const back = extrude([[-0.46,-0.5], [0.04,-0.5], [0.07,-0.42], [0.07,0.18], [0.01,0.26], [-0.01,0.26], [-0.01,0.43], [-0.08,0.48], [-0.15,0.43], [-0.15,0.26], [-0.40,0.26], [-0.46,0.18]], 0.12, 0, seg(s, 12));
  // Handle is an open annulus, joined to a shorter board with shoulders.
  const front = extrude([[-0.05,-0.5], [0.45,-0.5], [0.45,0.04], [0.37,0.13], [0.30,0.13], [0.30,0.22], [0.20,0.22], [0.20,0.13], [0.03,0.13], [-0.05,0.04]], 0.14, 0, seg(s, 12));
  const loop = ring(0.042, 0.083, seg(s, 12)).rotateX(Math.PI / 2).translate(0.25, 0.25, 0.08);
  back.translate(0, 0, -0.20); front.translate(0, 0, 0.16); loop.translate(0, 0, 0.15);
  // Lean by shearing z with height: no floor lifting or box escape.
  const tilt = new THREE.Matrix4().set(1,0,0,0, 0,1,0,0, 0,-0.18,1,-0.09, 0,0,0,1);
  for(const g of [back,front,loop]) g.applyMatrix4(tilt);
  return kiFit([part(s.color,back),part(extra(s,0,"#9a7648"),front,loop)],s);
};

/**
 * A tea towel hung over a rail (an oven door's handle, a cupboard's towel bar): the chrome rail on two stand-offs
 * from the surface behind it (colors[1]), the towel (`color`) folded over it, its front fall long and its back fall
 * short, with two woven stripes across the front near the hem (colors[0]). The surface it hangs on is -z. Drawn for a
 * box 0.5 x 0.45 x 0.08 m.
 */
export const towelOnRail: Shape = (s) => {
  const N: Vec3 = [0.5, 0.45, 0.08];
  const [X, Y, Z] = N;
  const ry = Y / 2 - 0.03; // the rail's centre
  const rz = Z / 2 - 0.035;
  const rr = 0.011;
  const rail = rod([-X / 2 + 0.01, ry, rz], [X / 2 - 0.01, ry, rz], rr, rr, seg(s, 8, 6));
  const stands = [-1, 1].map((k) => block([0.018, 0.022, rz + Z / 2]).translate(k * (X / 2 - 0.03), ry, (rz - Z / 2) / 2));
  const W = X * 0.62;
  const t = 0.006;
  const fold = rr + t / 2 + 0.002;
  const x0 = -0.02 + (s.rand() - 0.5) * 0.02;
  // Over the top, the cloth wraps the rail.
  const over = rod([x0 - W / 2, ry, rz], [x0 + W / 2, ry, rz], fold + t / 2, fold + t / 2, seg(s, 10, 6));
  const frontLen = ry + Y / 2 - 0.01;
  const front = sheet(W, frontLen, t, 0.004, seg(s, 6, 3)).translate(x0, ry - frontLen / 2, rz + fold);
  const backLen = frontLen * 0.55;
  const back = sheet(W, backLen, t, 0, 1).translate(x0, ry - backLen / 2, rz - fold);
  const stripes = [0.07, 0.1].map((h, i) =>
    block([W + 0.002, i ? 0.012 : 0.022, 0.003]).translate(x0, -Y / 2 + 0.01 + h, rz + fold + t / 2 + 0.002));
  return rescale([
    part(extra(s, 1, "#c9ccd1"), rail, ...stands),
    part(s.color, over, front, back),
    part(extra(s, 0, "#7a8aa8"), ...stripes),
  ], N, s.size);
};

export const washBowl: Shape = s => {
  const n = seg(s, 12, 6);
  const bowl = lathe([[0,-0.5], [0.31,-0.5], [0.47,0.29], [0.41,0.29], [0.30,-0.35], [0,-0.35]], n);
  const cloth = place(sheet(0.27, 0.66, 0.06, 0.035, seg(s, 4)), {at:[0.28,-0.04,0.35], turn:[-10,0,0]});
  return kiFit([part(s.color,bowl),part(extra(s,0,"#efe6d0"),cloth)],s);
};

export const detergents: Shape = s => {
  const parts: Part[] = [], caps: THREE.BufferGeometry[] = [];
  const n = seg(s, 12, 6);
  for(let i=0;i<3;i++) {
    const x=-0.33+i*0.33, top=[0.25,0.46,0.13][i];
    const body=lathe([[0.13,-0.5],[0.13,top-0.15],[0.065,top-0.04],[0.065,top]],n).scale(1,1,2.7).translate(x,0,0);
    parts.push(part(i===0?s.color:extra(s,i-1,i===1?"#607386":"#c2ad6f"),body));
    caps.push(ring(0,0.072,n).scale(1,1,2.7).translate(x,top,0));
  }
  parts.push(part(extra(s,2,"#efe6d0"),...caps));
  return kiFit(parts,s);
};

export const KITCHENWARE: Record<string, Shape> = {
  "mug": mug,
  "mug-row": mugRow,
  "teapot": teapot,
  "bottles": bottles,
  "utensil-crock": utensilCrock,
  "bowl-stack": bowlStack,
  "chopping-boards": choppingBoards,
  "towel-on-rail": towelOnRail,
  "wash-bowl": washBowl,
  "detergents": detergents,
};
