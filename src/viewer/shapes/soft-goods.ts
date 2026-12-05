import * as THREE from "three";
import { block, extra, extrude, lathe, loft, part, place, rod, roundRect, seg, torus, type Part, type Shape, type ShapeInput } from "./model";

/** Fit the composed unit design once; proportions within it remain coherent. */
function sfFit(parts: Part[], s: ShapeInput): Part[] {
  const box = new THREE.Box3();
  for (const p of parts) { p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox!); }
  const centre = box.getCenter(new THREE.Vector3());
  const extent = box.getSize(new THREE.Vector3());
  for (const p of parts) p.geometry.translate(-centre.x, -centre.y, -centre.z).scale(s.size[0] / extent.x, s.size[1] / extent.y, s.size[2] / extent.z);
  return parts;
}

/** Three squarish rings make a plump cushion, with thin pinched edge corners. */
function sfPad(s: ShapeInput, w: number, h: number, d: number): THREE.BufferGeometry {
  const n = seg(s, 12, 6);
  return loft([
    roundRect(w * .43, d * .43, -h / 2, n, 3),
    roundRect(w / 2, d / 2, 0, n, 5),
    roundRect(w * .43, d * .43, h / 2, n, 3),
  ], { start: true, end: true });
}

const sfPalette = (s: ShapeInput): string[] => [s.color, extra(s, 0, "#efe6d0"), extra(s, 1, "#7a8450"), extra(s, 2, "#d0a38f"), extra(s, 3, "#293147")];

export const cushionTower: Shape = (s) => {
  const colors = sfPalette(s);
  const parts: Part[] = [];
  for (let i = 0; i < 7; i++) {
    const x = .05 * Math.sin(i * .8) + (s.rand() - .5) * .025;
    parts.push(part(colors[i % colors.length], place(sfPad(s, .85 - i * .025, .14, .83), { at: [x, -.42 + i * .14, 0], turn: [0, (i % 2 ? 1 : -1) * 7, i === 0 ? 0 : (i % 2 ? 3 : -3)] })));
  }
  return sfFit(parts, s);
};

export const cushion: Shape = (s) => {
  const n = seg(s, 12, 6);
  const piping = loft([roundRect(.498, .498, -.035, n, 5), roundRect(.498, .498, .035, n, 5)]);
  return sfFit([part(s.color, sfPad(s, 1, 1, 1)), part(extra(s, 0, "#efe6d0"), piping)], s);
};

export const foldedBlanket: Shape = (s) => {
  const cloth: THREE.BufferGeometry[] = [];
  const edges: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    cloth.push(place(sfPad(s, .96, .26, .91), { at: [(i % 2) * .025, -.33 + i * .32, 0] }));
    edges.push(place(block([.78, .055, .035]), { at: [0, -.30 + i * .32, .452] }));
  }
  return sfFit([part(s.color, ...cloth), part(extra(s, 0, "#efe6d0"), ...edges)], s);
};

export const laundryBasket: Shape = (s) => {
  const basket: THREE.BufferGeometry[] = [place(block([.9, .07, .8]), { at: [0, -.46, 0] })];
  // Slotted walls are actual gaps, not dark painted lines.
  for (const y of [-.25, .08]) {
    for (const z of [-.40, .40]) basket.push(place(block([.96, .07, .06]), { at: [0, y, z] }));
    for (const x of [-.45, .45]) basket.push(place(block([.06, .07, .8]), { at: [x, y, 0] }));
  }
  for (const z of [-.40, .40]) for (const x of [-.42, -.21, 0, .21, .42]) basket.push(place(block([.045, .53, .055]), { at: [x, -.17, z] }));
  for (const x of [-.45, .45]) for (const z of [-.30, 0, .30]) basket.push(place(block([.05, .53, .045]), { at: [x, -.17, z] }));
  const clothA = [place(sfPad(s, .72, .20, .63), { at: [-.03, .15, 0] }), place(sfPad(s, .59, .18, .56), { at: [.05, .35, -.02], turn: [0, 5, 0] })];
  const clothB = [place(sfPad(s, .67, .18, .60), { at: [.025, .25, .02], turn: [0, -4, 0] })];
  return sfFit([part(s.color, ...basket), part(extra(s, 0, "#4a4f5a"), ...clothA), part(extra(s, 1, "#929c73"), ...clothB)], s);
};

function sfApron(s: ShapeInput): THREE.BufferGeometry {
  return extrude([[-.28, -.5], [.28, -.5], [.22, .05], [.12, .18], [.12, .39], [-.12, .39], [-.12, .18], [-.22, .05]], .18, 0, seg(s, 12));
}

export const apronRail: Shape = (s) => {
  const rail = rod([-.49, .48, -.25], [.49, .48, -.25], .018, .018, seg(s, 12));
  const colors = [extra(s, 0, "#efe6d0"), extra(s, 1, "#aeb98b"), extra(s, 2, "#c99079")];
  const parts: Part[] = [part(s.color, rail)];
  for (let i = 0; i < 5; i++) {
    const x = -.40 + i * .16;
    const body = sfApron(s).scale(.25, .89, 1).translate(x, -.02, .05);
    const loop = torus(.035, .008, seg(s, 12), seg(s, 3)).scale(.65, 1.7, 1).translate(x, .38, .05);
    const hook = rod([x, .43, .05], [x, .48, -.25], .008, .008, seg(s, 12), true);
    parts.push(part(colors[i % 3], body, loop));
    parts[0].geometry = part(s.color, parts[0].geometry, hook).geometry;
  }
  const bag = place(sfPad(s, .15, .28, .20), { at: [.43, -.22, .025] });
  const strap = torus(.075, .012, seg(s, 12), seg(s, 3)).scale(.6, 3.2, .8).translate(.43, .13, .025);
  parts.push(part(colors[0], bag, strap));
  return sfFit(parts, s);
};

export const coatHook: Shape = (s) => {
  const body = extrude([[-.26, -.5], [.26, -.5], [.29, .03], [.40, -.20], [.49, -.16], [.43, .18], [.30, .32], [.10, .38], [.07, .29], [-.07, .29], [-.10, .38], [-.30, .32], [-.43, .18], [-.49, -.16], [-.40, -.20], [-.29, .03]], .30, 0, seg(s, 12));
  const lining = place(block([.055, .79, .035]), { at: [0, -.06, .166] });
  const hook = torus(.045, .012, seg(s, 12), seg(s, 3), 250).translate(0, .45, 0);
  return sfFit([part(s.color, body), part(extra(s, 0, "#4a4f5a"), lining, hook)], s);
};

export const shoulderBag: Shape = (s) => {
  const body = place(sfPad(s, .90, .49, .78), { at: [0, -.24, 0], turn: [0, 0, -4] });
  const strap = torus(.235, .026, seg(s, 12), seg(s, 3)).scale(1.35, 1.4, .65).translate(0, .17, -.08);
  return sfFit([part(s.color, body), part(extra(s, 0, "#4a3a2e"), strap)], s);
};

export const shoePair: Shape = (s) => {
  const boots = s.size[1] > .20;
  const upper: THREE.BufferGeometry[] = [];
  const soles: THREE.BufferGeometry[] = [];
  const n = seg(s, 12, 6);
  for (let i = 0; i < 2; i++) {
    const turn: [number, number, number] = [0, i === 0 ? -4 : 4, 0];
    const x = i === 0 ? -.24 : .24;
    const ankleY = boots ? .70 : .26;
    const ankle = roundRect(.125, .18, ankleY, n, 3).map(p => p.add(new THREE.Vector3(0, 0, -.22)));
    const inside = roundRect(.092, .135, ankleY - .11, n, 3).map(p => p.add(new THREE.Vector3(0, 0, -.22)));
    // Rounded toe narrows into an ankle opening; the recessed interior is
    // actual geometry, so the pair does not read as two extruded wedges.
    const body = loft([roundRect(.17, .43, -.39, n, 3), roundRect(.175, .41, -.12, n, 3), ankle, inside], { start: true, end: true });
    upper.push(place(body, { turn, at: [x, 0, (s.rand() - .5) * .025] }));
    const sole = loft([roundRect(.185, .45, -.50, n, 3), roundRect(.185, .45, -.40, n, 3)], { start: true, end: true });
    soles.push(place(sole, { turn, at: [x, 0, 0] }));
  }
  return sfFit([part(s.color, ...upper), part(extra(s, 0, "#efe6d0"), ...soles)], s);
};

export const fabricRolls: Shape = (s) => {
  const colors = [s.color, extra(s, 0, "#efe6d0")];
  const parts: Part[] = [];
  for (let i = 0; i < 2; i++) {
    const r = i === 0 ? .22 : .19;
    const roll = lathe([[r * .15, -.45], [r, -.45], [r, .45], [r * .15, .45], [r * .15, -.45]], seg(s, 12));
    roll.rotateZ(Math.PI / 2).translate(0, i === 0 ? -.03 : -.06, i === 0 ? -.23 : .23);
    parts.push(part(colors[i], roll));
  }
  return sfFit(parts, s);
};

export const towelStack: Shape = (s) => {
  const colors = [s.color, extra(s, 0, "#efe6d0"), extra(s, 1, "#929c73")];
  return sfFit(colors.map((color, i) => part(color, place(sfPad(s, .92 - i * .035, .25, .86), { at: [(i - 1) * .025, -.32 + i * .31, 0] }))), s);
};

export const SOFT_GOODS: Record<string, Shape> = {
  "cushion-tower": cushionTower,
  "scatter-cushion": cushion,
  "folded-blanket": foldedBlanket,
  "laundry-basket": laundryBasket,
  "apron-rail": apronRail,
  "coat-hook": coatHook,
  "shoulder-bag": shoulderBag,
  "shoe-pair": shoePair,
  "fabric-rolls": fabricRolls,
  "towel-stack": towelStack,
};
