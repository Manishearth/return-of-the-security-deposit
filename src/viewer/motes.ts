import * as THREE from "three";
import type { Area } from "../game/types";

// Dust standing still in the air of a memory: the one sign, as you walk past
// it, that time here has stopped. Scattered through the boxes the player can
// walk in, the same every time, never in the way of a tap.

const PER_M3 = 5;
const MOST = 900;

export function motes(walk: Area[], night: boolean): THREE.Points {
  // A fixed sequence, so a memory's dust is where it was last time.
  let seed = 0x9e3779b9;
  const rnd = (): number => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 0x100000000;
  };
  const at: number[] = [];
  const room = (a: Area): number => (a.max[0] - a.min[0]) * (a.max[2] - a.min[2]) * 2.2;
  const total = walk.reduce((s, a) => s + room(a), 0);
  const scale = Math.min(1, MOST / Math.max(1, total * PER_M3));
  for (const a of walk) {
    const n = Math.round(room(a) * PER_M3 * scale);
    // From the knee to above the head of someone standing on this box's floor.
    const floor = Math.max(a.min[1], a.max[1] - 0.8);
    for (let i = 0; i < n; i++) {
      at.push(
        a.min[0] + rnd() * (a.max[0] - a.min[0]),
        floor + 0.4 + rnd() * 2.0,
        a.min[2] + rnd() * (a.max[2] - a.min[2]),
      );
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  const mat = new THREE.PointsMaterial({
    color: night ? "#ffe9c4" : "#fffaf0",
    size: 0.01,
    sizeAttenuation: true,
    transparent: true,
    opacity: night ? 0.4 : 0.55,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.raycast = () => {};
  return points;
}
