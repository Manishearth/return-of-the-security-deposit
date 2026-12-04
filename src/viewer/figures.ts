import * as THREE from "three";
import { figureCards } from "../art/cutout";
import type { Face, Figure } from "../game/types";

const CARD = 0.025; // cutout thickness, metres
const DEG = Math.PI / 180;

/** Makes the material for one side of a figure card from its drawn canvas. */
export type CardMaterial = (canvas: HTMLCanvasElement) => THREE.Material;

/** The material the grey-box look has always used: the drawing as is, cut out at its alpha. */
export const plainCard: CardMaterial = (canvas) => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5 });
};

/**
 * Two thin standing cards crossed at the figure's fixed facing: one face-on
 * (front on the side it faces, mirrored back on the other) and one side-on
 * (a profile pointing the way it faces), so a figure reads from any
 * direction. This is the one place figure cards are made: swapping the
 * procedural cutouts for drawn sheets happens here.
 */
export function buildFigure(figure: Figure, face: Face, mat: CardMaterial = plainCard): THREE.Group {
  const c = figureCards(face, figure);
  const none = new THREE.MeshBasicMaterial({ visible: false });
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z. The front is +z; seen from +x, +z is on the viewer's left.
  const across = new THREE.Mesh(new THREE.BoxGeometry(c.across, c.h, CARD), [none, none, none, none, mat(c.front), mat(c.back)]);
  const along = new THREE.Mesh(new THREE.BoxGeometry(CARD, c.h, c.along), [mat(c.left), mat(c.right), none, none, none, none]);
  across.userData.figure = along.userData.figure = figure;
  const group = new THREE.Group();
  group.add(across, along);
  group.position.set(figure.position[0], figure.position[1] + c.h / 2, figure.position[2]);
  // Facing is clockwise from north (-z); rotation.y turns +z anticlockwise seen from above.
  group.rotation.y = (180 - figure.facing) * DEG;
  group.userData.footprint = { across: c.across, along: c.along, feet: figure.position[1] };
  return group;
}
