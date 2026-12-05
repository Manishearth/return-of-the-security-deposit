// CLI: node --experimental-strip-types scripts/enlarge-identity.ts [out.json]
//
// The house's enlargement (src/game/enlarge.ts) with K = 1 must be exact
// identity: every moment, the present day at every stage of its gating and
// every other part of the game, dumped as JSON, byte for byte the same as the
// data as authored (less the enlargement's own Prop.enlarge overrides, which
// it strips). With a path, also writes that dump (to compare against a dump
// taken before a change). Exits non-zero on any difference.

import { register } from "node:module";
import { writeFileSync } from "node:fs";

const HOOK = `
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (e) {
    if (/^\\.{1,2}\\//.test(specifier) && !/\\.[cm]?[jt]s$/.test(specifier)) return next(specifier + ".ts", context);
    throw e;
  }
}`;
register("data:text/javascript," + encodeURIComponent(HOOK));

const { plan } = await import("../src/game/deposit.ts");
const { growGame } = await import("../src/game/enlarge.ts");
type Game = import("../src/game/types.ts").Game;

/** The game and the present day at each of its four stages. */
function dump(game: Game, strip: boolean): string {
  const stages = [false, true].flatMap((g) => [false, true].map((b) => game.house.staged!((c) => (c === "c5" ? g : c === "ep" ? b : false))));
  return JSON.stringify({ game, stages }, (k, v) => (strip && k === "enlarge" ? undefined : v), 1);
}

const before = dump(plan, true);
const after = dump(growGame(plan, 1), false);
if (process.argv[2]) writeFileSync(process.argv[2], after);
if (before === after) {
  console.log(`identity: K = 1 reproduces the authored data exactly (${after.length} bytes)`);
  console.log("all passed");
} else {
  const a = before.split("\n");
  const b = after.split("\n");
  const i = a.findIndex((line, n) => line !== b[n]);
  console.log(`FAIL  K = 1 differs from the authored data at line ${i + 1}:`);
  console.log(`  authored: ${a.slice(Math.max(0, i - 3), i + 3).join("\n            ")}`);
  console.log(`  enlarged: ${b.slice(Math.max(0, i - 3), i + 3).join("\n            ")}`);
  process.exit(1);
}
