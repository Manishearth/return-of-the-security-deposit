import type { Area, Scene } from "../game/types";

/**
 * The house's roofed rooms as boxes, for a moment remembered from outside: the ink pass draws the outside of the
 * house (cladding, trim, roof, porch, out to the eaves and up over the ridge) in full however far it is from the
 * reach, and still thins what is inside. Empty for a moment that is all indoors, and for the present day.
 */
export function shellOf(scene: Scene): Area[] {
  const walk = scene.reach?.walk ?? [];
  const rooms = scene.rooms.filter((r) => !r.sky);
  const box = (r: (typeof rooms)[number]): Area => {
    const y = r.y ?? 0;
    return { min: [r.min[0], y, r.min[1]], max: [r.max[0], y + r.height, r.max[1]] };
  };
  const boxes = rooms.map(box);
  // Outdoors: some of the walk lies outside every roofed room.
  const inside = (x: number, y: number, z: number): boolean =>
    boxes.some((b) => x >= b.min[0] && x <= b.max[0] && y >= b.min[1] - 0.05 && y <= b.max[1] && z >= b.min[2] && z <= b.max[2]);
  const outdoors = walk.some((a) => !inside((a.min[0] + a.max[0]) / 2, a.min[1] + 0.1, (a.min[2] + a.max[2]) / 2));
  return outdoors ? boxes : [];
}
