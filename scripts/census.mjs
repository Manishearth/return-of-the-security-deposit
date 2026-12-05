// Triangle census of every moment and the present-day house, at full (detail 1) and low (0.5) quality: what the
// shapes and strands cost (src/viewer/shapes/census.ts; plain boxes, walls and figures are not counted).
// Budget: under 35,000 full and 22,000 low a scene. Run: node scripts/census.mjs [--top] (--top: the costliest shapes)
import { register } from "node:module";
register("./ts-loader.mjs", import.meta.url);
const { deposit } = await import("../src/game/deposit.ts");
const { census } = await import("../src/viewer/shapes/census.ts");
const scenes = [...deposit.chapters.flatMap((c) => c.items), { ...deposit.house.scene, id: "house" }];
const log = console.log;
console.log = () => {};
const out = census(scenes, process.argv.includes("--top") ? 15 : 0);
console.log = log;
let over = 0;
for (const line of out.split("\n")) {
  if (!line.trim()) continue;
  console.log(line);
  const m = /^(\S+)\s+full\s+(\d+)\s+low\s+(\d+)/.exec(line);
  if (m && (+m[2] >= 35000 || +m[3] >= 22000)) (over++, console.log(`  OVER BUDGET: ${m[1]}`));
}
console.log(over ? `${over} over budget` : "all under budget");
process.exitCode = over ? 1 : 0;
