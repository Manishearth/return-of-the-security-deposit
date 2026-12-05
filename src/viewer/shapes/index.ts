import * as THREE from "three";
import type { Prop } from "../../game/types";
import { seeded } from "../build";
import { CAR_LOADS } from "./car-loads";
import { CORE } from "./core";
import { EARLY } from "./early";
import { HALL_CLUTTER } from "./hall-clutter";
import { HOME } from "./home";
import { KITCHENWARE } from "./kitchenware";
import { LATE } from "./late";
import { withDetail, type Part, type Shape } from "./model";
import { OUTDOOR } from "./outdoor";
import { ROOM_THINGS } from "./room-things";
import { SOFT_GOODS } from "./soft-goods";
import { SMOKE } from "./smoke";
import { FITTINGS } from "./fittings";
import { POST } from "./post";
import { TABLE } from "./table";
import { WET } from "./wet";
import { findStrands, plainLink, strandPieces } from "./strand";

// Every shape by name (Prop.shape), and how a scene's props are drawn once
// shapes are on: as a shape, as a strand, left out (covered), or as a box.
//
// To add a shape: write it in the file for its chapter (early.ts: chapters 1-4,
// late.ts: chapters 5-6, home.ts: the house's own fixtures; core.ts only for
// shapes that suit anything; hall-clutter.ts, kitchenware.ts, soft-goods.ts,
// room-things.ts, outdoor.ts: everyday dressing, listed with their sizes in
// CATALOGUE.md), with the helpers in model.ts, and set
// `shape: "<name>"` on the prop in the game data.

export const SHAPES: Record<string, Shape> = { ...CORE, ...EARLY, ...LATE, ...HOME, ...HALL_CLUTTER, ...KITCHENWARE, ...SOFT_GOODS, ...ROOM_THINGS, ...OUTDOOR, ...SMOKE, ...FITTINGS, ...POST, ...TABLE, ...WET, ...CAR_LOADS };

/** A shape by name, if there is one. */
export const shapeNamed = (name: string): Shape | undefined => (Object.hasOwn(SHAPES, name) ? SHAPES[name] : undefined);

/** Props a shape is never drawn for: tags (they glint), touch areas, painted marks and their stand-ins, body parts. */
const shapeable = (p: Prop): boolean => !(p.tag || p.hit || p.decal || p.standIn || p.body);

/** How one prop is drawn when shapes are on. */
export type Role =
  /** As its box, as ever. */
  | { kind: "box" }
  /** Not drawn (part of another prop's shape, or a strand's link drawn by the strand's first link). */
  | { kind: "none" }
  /** As these parts, in the box's frame. */
  | { kind: "shape"; parts: Part[] }
  /** The first link of a strand: the whole strand, as pieces in world coordinates, each painted as its link. */
  | { kind: "strand"; pieces: { link: Prop; geometry: THREE.BufferGeometry; bare?: true }[] };

/** Plans the shapes of one scene's props. */
export class Shaper {
  private heads = new Map<Prop, Prop[]>();
  private links = new Set<Prop>();

  private detail: number;
  constructor(props: Prop[], detail: number) {
    this.detail = detail;
    for (const run of findStrands(props)) {
      this.heads.set(run[0], run);
      for (const p of run) this.links.add(p);
    }
  }

  role(prop: Prop): Role {
    const run = this.heads.get(prop);
    if (run) return { kind: "strand", pieces: strandPieces(run, this.detail) };
    if (this.links.has(prop)) return { kind: "none" };
    if (prop.covered) {
      if (plainLink(prop)) return { kind: "none" };
      console.warn(`prop "${prop.id}" is covered but must be drawn (lettering, damage, a tag or a body): drawn as a box`);
      return { kind: "box" };
    }
    if (!prop.shape || !shapeable(prop)) return { kind: "box" };
    const shape = shapeNamed(prop.shape);
    if (!shape) return { kind: "box" };
    try {
      const parts = withDetail(this.detail, () => shape({
        size: prop.size,
        color: prop.color ?? "#a89a87",
        colors: prop.shapeColors ?? [],
        rand: seeded(hash(prop.id)),
        detail: this.detail,
      }));
      return parts.length ? { kind: "shape", parts } : { kind: "box" };
    } catch (e) {
      console.warn(`shape "${prop.shape}" failed for "${prop.id}": drawn as a box`, e);
      return { kind: "box" };
    }
  }
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
