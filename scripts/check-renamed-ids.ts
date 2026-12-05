// CLI: node --experimental-strip-types scripts/check-renamed-ids.ts
//
// A save made before four tenants' ids were renamed from nicknames to first names (state.ts, RENAMED_IDS) must
// load with the new ids and lose nothing. Builds such a save from the game's own answers, with every old id in
// every place a person id can appear in a save (lease keys, damage causes as plain names and as named parties,
// Schedule C ends and `by`, household keys, margin-note keys, closing answers, and the lease:, line: and forward:
// confirmed keys), restores it and checks the result. Touches no real save. Exits non-zero on any failure.

import { register } from "node:module";

// The game's modules import each other without extensions (Vite style); let Node find the .ts files.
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

const { deposit: game } = await import("../src/game/deposit.ts");
const S = await import("../src/game/state.ts");

let failures = 0;
const ok = (cond: boolean, what: string): void => {
  console.log(`${cond ? "ok  " : "FAIL"} ${what}`);
  if (!cond) failures++;
};

// nickname-ids:begin
const OLD: Record<string, string> = { mei: "wen", theo: "fitz", johanne: "hanne", ignacio: "nacho" };
// nickname-ids:end
const NEW = Object.keys(OLD);
const old = (id: string): string => OLD[id] ?? id;
const oldIds = new Set(Object.values(OLD));

const people = game.people.map((p) => p.id);
ok(NEW.every((id) => people.includes(id)), "the four new ids are lease lines");
ok(people.every((id) => !oldIds.has(id)), "no old id is a lease line");
ok(Object.entries(S.RENAMED_IDS).every(([o, n]) => OLD[n] === o) && Object.keys(S.RENAMED_IDS).length === NEW.length, "state.ts renames exactly these four");

// The old-format save: the game's own right answers, written with the old ids.
const faceOf = (id: string): string => game.faces.find((f) => f.person === id && !f.cat)!.id;
const lease: Record<string, string> = Object.fromEntries(people.map((id) => [old(id), faceOf(id)]));
const items = S.items(game);
const mine = items.filter((i) => NEW.includes(i.cause as string));
// Half the causes as plain names (as before version 8), half as named parties.
const damage: Record<string, unknown> = Object.fromEntries(
  mine.map((i, n) => [i.id, n % 2 ? old(i.cause as string) : { kind: "named", id: old(i.cause as string) }]),
);
const truth = game.scheduleC.truth.filter((t) => t.pair.some((id) => NEW.includes(id)));
const lines = truth.map((t) => {
  const [a, b] = S.pairOf(game, t.pair[0], t.pair[1]);
  return { a: old(a), b: old(b), kind: t.kind, ended: t.endedBy !== undefined, by: t.endedBy ? old(t.endedBy) : null, how: t.how ?? null };
});
const household: Record<string, string> = {};
game.households.forEach((h, n) => h.forEach((id) => (household[old(id)] = S.LETTERS[n])));
const notes: Record<string, string> = Object.fromEntries(NEW.map((id, n) => [old(id), S.STICKERS[n]]));
const closing: Record<string, unknown[]> = Object.fromEntries(
  game.closing.filter((q) => !q.likeness).map((q) => [q.id, q.answer.map((id) => old(id))]),
);
const confirmed = [
  ...people.map((id) => `lease:${old(id)}`),
  ...lines.map((l) => `line:${l.a}|${l.b}`),
  ...people.map((id) => `forward:${old(id)}`),
];
// The current save version, so that no other migration (of anything but ids) applies to this save.
const V = (JSON.parse(S.serialize(S.newState(game))) as { v: number }).v;
const save = JSON.stringify({
  v: V,
  seen: [...new Set(people.map(faceOf))],
  hand: faceOf(NEW[0]),
  current: null,
  lease, damage, lines, household, closing, notes,
  viewed: [], found: [], flipped: true,
  confirmed,
});
ok(NEW.every((id) => save.includes(`"${old(id)}"`)) && NEW.every((id) => !save.includes(`"${id}"`)), "the old save uses the old ids, not the new");
ok(mine.length > 0 && lines.length > 0 && lines.some((l) => l.by && oldIds.has(l.by)), "the old save has old ids as causes, line ends and line endings");

const s = S.restore(game, save);
ok(!!s, "the old save loads");
if (s) {
  const out = S.serialize(s);
  ok(![...oldIds].some((o) => new RegExp(`(^|[^a-z])${o}([^a-z]|$)`).test(out)), "no old id survives anywhere in the loaded file");
  ok(people.every((id) => s.lease[id] === faceOf(id)), "every lease line has its face, under the new ids");
  ok(people.every((id) => s.confirmed.has(`lease:${id}`)), "every lease confirmation is kept");
  ok(mine.every((i) => S.sameParty(s.damage[i.id], S.named(i.cause as string))), "every cause that named an old id names the new one");
  ok(s.lines.length === lines.length && s.lines.every((l) => S.lineRight(game, l)), "every Schedule C line is kept and still right (ends, ending and who ended it)");
  ok(s.lines.every((l) => s.confirmed.has(S.lineKey(l))), "every Schedule C line confirmation is kept");
  ok(s.lines.every((l) => { const [a, b] = S.pairOf(game, l.a, l.b); return a === l.a && b === l.b; }), "every line's ends are in lease order");
  ok(people.every((id) => s.household[id] === household[old(id)]), "every household letter is kept under the new id");
  ok(people.every((id) => s.confirmed.has(`forward:${id}`)), "every household confirmation is kept");
  ok(NEW.every((id, n) => s.notes[id] === S.STICKERS[n]), "every margin note is kept under the new id");
  ok(game.closing.filter((q) => !q.likeness).every((q) => q.answer.every((id, k) => S.sameParty(s.closing[q.id][k], S.named(id)))), "every closing answer is kept, as the new id");
  ok(s.hand === faceOf(NEW[0]) && s.seen.length === new Set(people.map(faceOf)).size, "sketches collected and in hand are kept");
  // Loading it again changes nothing.
  const norm = (j: string): string => { const o = JSON.parse(j); o.confirmed.sort(); return JSON.stringify(o); };
  ok(norm(S.serialize(S.restore(game, out)!)) === norm(out), "the migrated file reloads unchanged");
}
// The migration itself: keys and values, pair keys, and nothing else.
const m = S.renameOldIds({ [old("mei")]: [old("theo"), `line:margo|${old("mei")}`, `forward:${old("johanne")}`, "went", "Owen"], keep: { x: old("ignacio") + "s" } });
ok(JSON.stringify(m) === JSON.stringify({ mei: ["theo", "line:margo|mei", "forward:johanne", "went", "Owen"], keep: { x: old("ignacio") + "s" } }), "renameOldIds rewrites whole ids only");

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
