import * as THREE from "three";
import { ORIGIN, TILE, type Slot } from "./surfaces";

// Geometry batching shared by the card look's builders: everything that is
// not a figure, damage or lettering is merged into one mesh per material.

export interface Batch {
  mat: THREE.Material;
  pick: boolean;
  floor: boolean;
  walk: boolean;
  cast: boolean;
  layer: number;
  p: number[];
  n: number[];
  t: number[];
  i: number[];
}

export type UV = (p: THREE.Vector3, n: THREE.Vector3) => [number, number];
export const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** Coordinates to a 0.1 mm grid, so pieces built from different rooms meet without cracks. */
const snap = (v: number): number => Math.round(v * 1e4) / 1e4;

/** World-space texture coordinates for a slot: plan for floors, along-and-up for walls. */
export function worldUV(slot: Slot | undefined, yBase = 0): UV {
  const tile = slot ? TILE[slot] : 1;
  const [ox, oz] = (slot && ORIGIN[slot]) || [0, 0];
  return (p, n) => {
    const ax = Math.abs(n.x);
    const ay = Math.abs(n.y);
    const az = Math.abs(n.z);
    if (ay >= ax && ay >= az) return [(p.x - ox) / tile, -(p.z - oz) / tile];
    if (ax >= az) return [p.z / tile, (p.y - yBase) / tile];
    return [p.x / tile, (p.y - yBase) / tile];
  };
}

export type BatchOpts = { pick?: boolean; floor?: boolean; walk?: boolean; cast?: boolean; layer?: number };

export class Batches {
  private map = new Map<string, Batch>();

  get(mat: THREE.Material, o: BatchOpts = {}): Batch {
    const key = `${mat.uuid}|${o.pick ? 1 : 0}${o.floor ? 1 : 0}${o.walk ? 1 : 0}${o.cast ? 1 : 0}${o.layer ?? 0}`;
    let b = this.map.get(key);
    if (!b) {
      b = { mat, pick: !!o.pick, floor: !!o.floor, walk: !!o.walk, cast: !!o.cast, layer: o.layer ?? 0, p: [], n: [], t: [], i: [] };
      this.map.set(key, b);
    }
    return b;
  }

  /** A quad o, o+U, o+U+V, o+V, facing `want`. */
  quad(b: Batch, o: THREE.Vector3, U: THREE.Vector3, Vv: THREE.Vector3, want: THREE.Vector3, uv: UV): void {
    const n = want.clone().normalize();
    const base = b.p.length / 3;
    const corners = [o, o.clone().add(U), o.clone().add(U).add(Vv), o.clone().add(Vv)];
    for (const c of corners) {
      b.p.push(snap(c.x), snap(c.y), snap(c.z));
      b.n.push(n.x, n.y, n.z);
      b.t.push(...uv(c, n));
    }
    const flip = U.clone().cross(Vv).dot(n) < 0;
    if (flip) b.i.push(base, base + 2, base + 1, base, base + 3, base + 2);
    else b.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /** Any four corners in order (not necessarily a parallelogram), facing `want`. */
  quad4(b: Batch, a: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, e: THREE.Vector3, want: THREE.Vector3, uv: UV): void {
    this.tri(b, a, c, d, want, uv);
    this.tri(b, a, d, e, want, uv);
  }

  /** A triangle facing `want`. */
  tri(b: Batch, a: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, want: THREE.Vector3, uv: UV): void {
    const n = want.clone().normalize();
    const base = b.p.length / 3;
    for (const v of [a, c, d]) {
      b.p.push(snap(v.x), snap(v.y), snap(v.z));
      b.n.push(n.x, n.y, n.z);
      b.t.push(...uv(v, n));
    }
    const flip = c.clone().sub(a).cross(d.clone().sub(a)).dot(n) < 0;
    if (flip) b.i.push(base, base + 2, base + 1);
    else b.i.push(base, base + 1, base + 2);
  }

  /** An axis-aligned box from corner to corner, all six faces. */
  box(b: Batch, lo: THREE.Vector3, hi: THREE.Vector3, uv: UV, skip: string = ""): void {
    const d = hi.clone().sub(lo);
    if (d.x <= 1e-4 || d.y <= 1e-4 || d.z <= 1e-4) return;
    const X = V(d.x, 0, 0);
    const Y = V(0, d.y, 0);
    const Z = V(0, 0, d.z);
    if (!skip.includes("-x")) this.quad(b, lo, Z, Y, V(-1, 0, 0), uv);
    if (!skip.includes("+x")) this.quad(b, V(hi.x, lo.y, lo.z), Z, Y, V(1, 0, 0), uv);
    if (!skip.includes("-y")) this.quad(b, lo, X, Z, V(0, -1, 0), uv);
    if (!skip.includes("+y")) this.quad(b, V(lo.x, hi.y, lo.z), X, Z, V(0, 1, 0), uv);
    if (!skip.includes("-z")) this.quad(b, lo, X, Y, V(0, 0, -1), uv);
    if (!skip.includes("+z")) this.quad(b, V(lo.x, lo.y, hi.z), X, Y, V(0, 0, 1), uv);
  }

  /** Any indexed or non-indexed geometry, transformed; texture coordinates kept, or remade in world space. */
  geometry(b: Batch, g: THREE.BufferGeometry, matrix: THREE.Matrix4, uv?: UV): void {
    const pos = g.getAttribute("position");
    const nor = g.getAttribute("normal");
    const tex = g.getAttribute("uv");
    const nm = new THREE.Matrix3().getNormalMatrix(matrix);
    const base = b.p.length / 3;
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) {
      p.fromBufferAttribute(pos, k).applyMatrix4(matrix);
      if (nor) n.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize();
      else n.set(0, 0, 1).applyMatrix3(nm).normalize();
      b.p.push(p.x, p.y, p.z);
      b.n.push(n.x, n.y, n.z);
      if (uv) b.t.push(...uv(p, n));
      else if (tex) b.t.push(tex.getX(k), tex.getY(k));
      else b.t.push(0, 0);
    }
    const index = g.getIndex();
    if (index) for (let k = 0; k < index.count; k++) b.i.push(base + index.getX(k));
    else for (let k = 0; k < pos.count; k++) b.i.push(base + k);
  }

  meshes(): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const b of this.map.values()) {
      if (!b.i.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(b.p, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(b.t, 2));
      g.setIndex(b.i);
      g.computeBoundingSphere();
      g.computeBoundingBox();
      const mesh = new THREE.Mesh(g, b.mat);
      mesh.matrixAutoUpdate = false;
      if (b.floor) mesh.userData.floor = true;
      if (b.walk) mesh.userData.walk = true;
      if (!b.pick) mesh.raycast = () => {};
      mesh.castShadow = b.cast;
      // A ceiling faces away from the sun: a shadow map on it is only acne.
      mesh.receiveShadow = !b.mat.userData.noShadow;
      mesh.layers.set(b.layer);
      out.push(mesh);
    }
    return out;
  }
}

export function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
