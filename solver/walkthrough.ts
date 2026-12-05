// CLI: node solver/walkthrough.ts
//
// Plays the inspector's file through every chapter with the right answers and
// checks the gating: the order moments open in (state.ts `access`: one at a
// time in the file's order, the epilogue only once Schedule A is confirmed,
// everything in admin mode), the present-day house at each stage (stuck doors
// and fencing present or gone, checked by walking into them with the viewer's
// own collision), that the file completes, that a cause or closing answer
// given as an unnamed sketch is checked by who is in the sketch (not by any
// lease line), that Schedule E's occupant box takes only the occupant's own
// sketch, and that saves (this version's, one viewed out of order, an older
// v7 one, and ones from before the occupant box) load.
// Exits non-zero on any failure.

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
const T = await import("../src/game/types.ts");
const { Walkways } = await import("../src/viewer/walk.ts");
const { BASEMENT } = await import("../src/game/house.ts");
const { K, grow, growPoint } = await import("../src/game/enlarge.ts");

type Vec = [number, number, number];

let failures = 0;
function ok(cond: boolean, msg: string): void {
  if (cond) console.log(`ok    ${msg}`);
  else {
    failures++;
    console.log(`FAIL  ${msg}`);
  }
}

const state = S.newState(game);
const acc = (id: string): string => S.access(game, state, id);
const unbuilt = S.items(game).filter((i) => !T.built(i)).map((i) => i.id);
if (unbuilt.length) console.log(`note  items with no moment yet: ${unbuilt.join(", ")}`);

// ---- walking in the present-day house ----

const BODY = 1.7;
/** Walk from `from` by (dx, dz) and return where the player ends up. */
function walk(from: Vec, dx: number, dz: number): Vec {
  const ways = new Walkways(S.houseScene(game, state));
  const at = { x: from[0], z: from[2], foot: from[1] };
  ways.move(at, dx, dz, BODY);
  return [at.x, at.foot, at.z];
}

interface Door {
  name: string;
  from: Vec;
  dx: number;
  dz: number;
  /** Got through: true when the walk ended past this line. */
  through: (p: Vec) => boolean;
  /** Which gate holds it shut. */
  gate: "always" | "garden" | "basement";
}

const DOORS: Door[] = [
  // Before chapter 5: the patio, the well and the flowerbed are open from the start.
  { name: "back door to the patio", from: [4.9, 0, -2.0], dx: 0, dz: -3.0, through: (p) => p[2] < -4.5, gate: "always" },
  { name: "walk round the west side to the flowerbed", from: [-3.3, 0, 8.0], dx: 0, dz: -13.0, through: (p) => p[2] < -4.5, gate: "always" },
  { name: "pavement up the drive to the lawn item", from: [10.8, 0, 17.3], dx: 0, dz: -2.5, through: (p) => p[2] < 15.5, gate: "always" },
  // (Here "through" is "held": the low front wall stops the player, so the lawn item is reached by the drive or the path.)
  { name: "the front wall holds", from: [7.9, 0, 17.3], dx: 0, dz: -2.0, through: (p) => p[2] > 16.0, gate: "always" },
  // Chapter 5: the garden proper.
  { name: "patio into the garden", from: [4.5, 0, -5.5], dx: 0, dz: -3.0, through: (p) => p[2] < -7.5, gate: "garden" },
  { name: "flowerbed into the garden", from: [-1.0, 0, -5.6], dx: 0, dz: -3.0, through: (p) => p[2] < -7.5, gate: "garden" },
  { name: "west side into the garden", from: [-3.3, 0, -5.0], dx: 0, dz: -3.0, through: (p) => p[2] < -7.5, gate: "garden" },
  { name: "up the drive to the side fence", from: [11.0, 0, -4.0], dx: 0, dz: -4.0, through: (p) => p[2] < -7.5, gate: "garden" },
  { name: "French windows", from: [-1.6, 0, 4.1], dx: -1.6, dz: 0, through: (p) => p[0] < -2.5, gate: "garden" },
  { name: "living room glazed door to the patio", from: [7.9, 0, -2.4], dx: 0, dz: -1.4, through: (p) => p[2] < -3.3, gate: "garden" },
  // The epilogue: the padded door.
  { name: "padded basement door", from: [3.65, BASEMENT, 0.65], dx: -1.6, dz: 0, through: (p) => p[0] < 2.6, gate: "basement" },
];

function checkDoors(stage: string): void {
  // The garden is never shut off in the house: the order of inspection is what keeps it.
  const garden = true;
  const basement = S.chapterIdOpen(game, state, "ep");
  for (const d of DOORS) {
    // The walks are written in plan metres; the house is built K times bigger on plan (src/game/enlarge.ts).
    const [x, y, z] = walk(growPoint(d.from), grow(d.dx), grow(d.dz));
    const end: Vec = [x / K, y, z / K];
    const shouldPass = d.gate === "always" || (d.gate === "garden" ? garden : basement);
    const where = `ended at (${end[0].toFixed(2)}, ${end[2].toFixed(2)})`;
    ok(d.through(end) === shouldPass, `${stage}: ${d.name} ${shouldPass ? "open" : "shut"} (${where})`);
  }
}

/** The stuck doors in the scene agree with `access` for the items behind them. */
function checkAgreement(stage: string): void {
  const scene = S.houseScene(game, state);
  const has = (id: string): boolean => scene.props.some((p) => p.id === id);
  const garden = S.chapterIdOpen(game, state, "c5");
  const basement = S.chapterIdOpen(game, state, "ep");
  ok(!has("site-fence-0-mid"), `${stage}: no fencing across the garden`);
  ok(has("padded-door") === !basement && has("padded-door-open") === basement, `${stage}: padded door ${basement ? "open" : "shut"}`);
  ok((acc("m10") === "open") === garden, `${stage}: m10 is ${acc("m10")}, garden ${garden ? "open" : "shut"}`);
  ok((acc("m14") === "open") === basement, `${stage}: m14 is ${acc("m14")}, basement ${basement ? "open" : "shut"}`);
  ok(scene === S.houseScene(game, state), `${stage}: the same Scene object for the same stage`);
}

/** Exactly one item not yet viewed can be opened (and so glows in the house): `id`, or none. */
function onlyNext(id: string | null, stage: string): void {
  const open = S.items(game).filter((i) => !state.viewed.has(i.id) && acc(i.id) === "open").map((i) => i.id);
  ok(open.length === (id ? 1 : 0) && (!id || open[0] === id), `${stage}: only ${id ?? "nothing"} can be opened (${open.join(", ") || "none"})`);
}

/** View a moment the way the house does: only if it is open. */
function view(id: string): void {
  const a = acc(id);
  ok(a === "open", `${id} is open when its turn comes (${a})`);
  if (a === "open") {
    S.enter(state, id);
    state.current = null;
  }
}

/** Every item with a moment, in the file's order: the order the tags go on. */
const order = S.items(game).filter(T.built).map((i) => i.id);
const lease = game.people.map((p) => `lease:${p.id}`);
const chapterIdOf = (id: string): string => game.chapters[S.chapterOf(game, id)].id;
const lastBuilt = (c: number): string => game.chapters[c].items.filter(T.built).at(-1)!.id;

// ---- the start: item 1 only ----

const scenes = new Set<unknown>();
scenes.add(S.houseScene(game, state));
ok(acc(order[0]) === "open", `${order[0]} (item 1) open from the start`);
for (const id of order.slice(1)) ok(acc(id) === (id === "m14" ? "sealed" : "later"), `${id} not open at the start (${acc(id)})`);
ok(game.chapters.every((_, n) => S.chapterOpen(game, state, n) === (n === 0)), "only chapter 1 is open at the start");
onlyNext(order[0], "start");
checkAgreement("start");
checkDoors("start");

// ---- every item before the epilogue, one at a time in the file's order ----

for (const [k, id] of order.entries()) {
  if (id === "m14") break;
  const after = order[k + 1];
  ok(S.nextItem(game, state)?.id === id, `${id} is next`);
  onlyNext(id, `before ${id}`);
  // The item after it waits for it, across a chapter boundary too.
  if (after && after !== "m14") {
    const cross = chapterIdOf(after) !== chapterIdOf(id);
    ok(acc(after) === "later", `${after} waits for ${id}${cross ? " (across a chapter boundary)" : ""}`);
    if (cross) ok(!S.chapterIdOpen(game, state, chapterIdOf(after)), `${chapterIdOf(after)} still shut before ${id} is viewed`);
  }
  view(id);
  if (after && after !== "m14") ok(acc(after) === "open" && S.chapterIdOpen(game, state, chapterIdOf(after)), `${after} (and ${chapterIdOf(after)}) open once ${id} is viewed`);
  if (id === lastBuilt(3)) {
    scenes.add(S.houseScene(game, state));
    checkAgreement("after 1 to 4");
    checkDoors("after 1 to 4");
  }
  if (id === lastBuilt(4)) checkDoors("after 5");
}

// ---- the epilogue: shut with every other item viewed, until Schedule A is confirmed ----

ok(order.every((id) => id === "m14" || state.viewed.has(id)), "every item but the epilogue's viewed");
ok(acc("m14") === "sealed" && S.heldUnderCover(game, state, "m14"), `m14 under separate cover without Schedule A (${acc("m14")})`);
onlyNext(null, "before Schedule A");
checkAgreement("after 6, Schedule A not confirmed");
checkDoors("after 6, Schedule A not confirmed");
// Eleven lease lines of twelve are not enough.
lease.slice(0, -1).forEach((k) => state.confirmed.add(k));
ok(acc("m14") === "sealed", "m14 still sealed with eleven lease lines confirmed");
lease.forEach((k) => state.confirmed.delete(k));
// The real way: the right likenesses on the lease, checked.
for (const p of game.people) S.affix(game, state, p.id, game.faces.find((f) => f.person === p.id)!.id);
S.check(game, state);
ok(S.leaseConfirmed(game, state), "Schedule A confirmed");
ok(S.chapterIdOpen(game, state, "ep") && acc("m14") === "open", "the epilogue opens once Schedule A is confirmed");
onlyNext("m14", "after Schedule A");
scenes.add(S.houseScene(game, state));
checkAgreement("after 6 and Schedule A");
checkDoors("after 6 and Schedule A");
view("m14");
ok(scenes.size === 2, `two present-day stages (basement shut, basement open), two Scene objects (${scenes.size})`);
onlyNext(null, "all viewed");

// Schedule A confirmed early does not let the epilogue jump the queue.
{
  const st = S.newState(game);
  for (const p of game.people) S.affix(game, st, p.id, game.faces.find((f) => f.person === p.id)!.id);
  S.check(game, st);
  ok(S.leaseConfirmed(game, st) && S.access(game, st, "m14") === "later" && !S.heldUnderCover(game, st, "m14"), "with Schedule A confirmed at the start, m14 still waits its turn");
}

// Admin mode: the waiver opens the epilogue and Schedule E without Schedule A or B, and is never saved.
{
  const st = S.newState(game);
  st.waived = true;
  ok(S.access(game, st, "m14") === "later" && !S.heldUnderCover(game, st, "m14"), "admin: the epilogue is not under cover");
  for (const id of order) st.viewed.add(id);
  ok(S.access(game, st, "m14") === "open" && S.chapterIdOpen(game, st, "ep"), "admin: the epilogue open without Schedule A");
  ok(S.closingReadable(game, st) && S.progress(game, st).E.sealed === false, "admin: Schedule E readable without A or B");
  const likeness = (id: string) => S.sketched(game.faces.find((f) => f.person === id && !f.cat)!.id);
  for (const f of game.faces) if (!f.cat) S.see(st, f.id);
  for (const q of game.closing) st.closing[q.id] = q.answer.map(q.likeness ? likeness : S.named);
  S.check(game, st);
  ok(game.closing.every((q) => st.confirmed.has(`closing:${q.id}`)) && !st.confirmed.has(lease[0]), "admin: Schedule E declared with nothing on A");
  ok(!("waived" in JSON.parse(S.serialize(st))), "admin: the waiver is not in the save");
  const back = S.restore(game, S.serialize(st))!;
  ok(!back.waived && !S.closingReadable(game, back), "admin: a file restored from it has no waiver");
}

// An older file viewed out of order: what was viewed stays open to revisit; the next item is the first unviewed.
{
  const raw = JSON.parse(S.serialize(S.newState(game)));
  raw.viewed = ["m1", "m3", "m4", "m10", "m14"];
  const t = S.restore(game, JSON.stringify(raw))!;
  ok(!!t && raw.viewed.every((id: string) => t.viewed.has(id) && S.access(game, t, id) === "open" && S.canRevisit(game, t, id)), "an out-of-order save keeps every viewed moment open, the epilogue's too (Schedule A unconfirmed)");
  ok(S.nextItem(game, t)?.id === "m2" && S.access(game, t, "m2") === "open", `and its next item is the first unviewed (${S.nextItem(game, t)?.id})`);
  ok(S.access(game, t, "g1") === "later" && S.access(game, t, "m5") === "later", "and items after that still wait");
  ok(S.chapterIdOpen(game, t, "c5") && S.chapterIdOpen(game, t, "ep"), "and the chapters it had reached stay open (garden and basement)");
}

// ---- the right answers ----

for (const i of S.items(game)) state.damage[i.id] = S.named(i.cause);
for (const t of game.scheduleC.truth) {
  const l = S.drawLine(game, state, t.pair[0], t.pair[1])!;
  l.kind = t.kind;
  l.ended = t.endedBy !== undefined;
  l.by = t.endedBy ?? null;
  l.how = t.how ?? null;
}
game.households.forEach((members, k) => members.forEach((id) => (state.household[id] = S.LETTERS[k])));
S.check(game, state);
// The occupant's box takes a likeness only: a sketch of whoever it is. Everything else by name.
const likeness = (id: string) => {
  const face = game.faces.find((f) => f.person === id && !f.cat)!.id;
  S.see(state, face); // a sketch is entered only once collected
  return S.sketched(face);
};
for (const q of game.closing) state.closing[q.id] = q.answer.map(q.likeness ? likeness : S.named);
S.check(game, state);

const prog = S.progress(game, state);
for (const k of ["A", "B", "C", "D", "E"] as const) {
  ok(prog[k].complete, `section ${k} complete (${prog[k].ink}/${prog[k].total ?? "?"})`);
}
if (!prog.B.complete && unbuilt.length) {
  console.log(`note  section B cannot complete while ${unbuilt.join(", ")} has no moment (B confirms a chapter only when it can all be viewed),`);
  console.log(`note  and section E opens only once A and B are confirmed`);
}

// ---- answering by sketch, before the lease is filled ----

{
  const st = S.newState(game);
  for (const i of S.items(game)) if (T.built(i)) { st.viewed.add(i.id); st.found.add(i.id); }
  const faceOf = (who: string): string => game.faces.find((f) => f.person === who)!.id;
  const sk = (who: string) => S.sketched(faceOf(who));
  const chapter = (id: string): number => game.chapters.findIndex((c) => c.id === id);
  const assessed = (id: string): boolean => st.confirmed.has(`damage:${game.chapters[chapter(id)].items[0].id}`);
  for (const f of game.faces) if (!f.cat) S.see(st, f.id);

  // Chapter 1 (m1 Ignacio, m2 Bart) by unnamed sketches; nothing on the lease at all.
  st.damage.m1 = sk("ignacio");
  st.damage.m2 = sk("bart");
  let done = S.check(game, st);
  ok(assessed("c1") && done.some((d) => d.section === "B" && d.chapter === 0), "chapter 1 assessed with both causes given as unnamed sketches");
  ok(game.people.every((p) => st.lease[p.id] === null), "and the lease is still empty");

  // Chapter 3 (m3 Dev, m4 a guest, m5 Tamsin): the guest's sketch counts for "guest".
  st.damage.m3 = sk("dev");
  st.damage.m4 = sk(T.GUEST);
  st.damage.m5 = sk("dev");
  S.check(game, st);
  ok(!assessed("c3"), "chapter 3 not assessed with the wrong sketch on one item");
  st.damage.m5 = sk("tamsin");
  // Not on the lease: Pip (the guest, "grey") and the firefighter ("charcoal"). The wrong non-tenant's sketch is wrong.
  st.damage.m4 = S.sketched("charcoal");
  S.check(game, st);
  ok(!assessed("c3"), "chapter 3 not assessed with the firefighter's sketch for the guest's item");
  // The typed "guest or unauthorised occupant" and Pip's sketch are both right for item 4.
  for (const [p, what] of [[S.named(T.GUEST), "the typed guest"], [sk(T.GUEST), "Pip's sketch"]] as const) {
    const t = S.restore(game, S.serialize(st))!;
    t.damage.m4 = p;
    S.check(game, t);
    ok(t.confirmed.has("damage:m3"), `chapter 3 assessed with ${what} for item 4`);
  }
  st.damage.m4 = sk(T.GUEST);
  S.check(game, st);
  ok(assessed("c3"), "chapter 3 assessed by sketches, the guest's sketch standing for the guest");
  // Pip's sketch on a lease line never verifies it: with three right lines and Pip on a fourth, no batch of four.
  {
    const t = S.restore(game, S.serialize(st))!;
    for (const p of ["margo", "bart", "ignacio"]) S.affix(game, t, p, faceOf(p));
    S.affix(game, t, "jules", faceOf(T.GUEST));
    S.check(game, t);
    ok(!game.people.some((p) => t.confirmed.has(`lease:${p.id}`)), "Pip's sketch on a lease line (Jules's) does not verify it");
    ok(S.partyLine(game, t, sk(T.GUEST)) === "jules", "and a cause given as Pip's sketch then reads as the line the player chose");
    ok(t.confirmed.has("damage:m3"), "while item 4 stays assessed: the sketch is still Pip");
  }

  // Chapter 2 mixed: a sketch for G1 (Theo), the pet by name. A sketch on the WRONG lease line still counts.
  S.affix(game, st, "bart", faceOf("theo"));
  ok(S.partyLine(game, st, sk("theo")) === "bart", "a sketch answer follows its sketch onto a lease line");
  st.damage.g1 = sk("theo");
  st.damage.g2 = S.named(T.PET);
  S.check(game, st);
  ok(assessed("c2"), "chapter 2 assessed: the sketch is right though it sits on the wrong lease line");
  ok(!st.confirmed.has("lease:bart"), "and the wrong lease line stays unverified");
  S.affix(game, st, "theo", faceOf("theo"));
  ok(S.partyLine(game, st, sk("theo")) === "theo" && st.lease.bart === null, "moving the sketch on the lease moves the answer's line with it");
  S.affix(game, st, "theo", null);
  ok(S.partyLine(game, st, sk("theo")) === null, "removing it leaves the answer an unnamed sketch");

  // A name stays a name: the wrong name with the right face on its line is still wrong.
  st.damage.m6 = S.named("mei");
  S.affix(game, st, "mei", faceOf("mei"));
  for (const id of ["m7", "m8", "m9"]) st.damage[id] = sk(S.items(game).find((i) => i.id === id)!.cause);
  S.check(game, st);
  ok(!assessed("c4"), "chapter 4 not assessed while item 6 (the pet) is named as a tenant");
  st.damage.m6 = S.named(T.PET);
  S.check(game, st);
  ok(assessed("c4"), "chapter 4 assessed once item 6 is named as the pet");

  // The rest by sketch where a person did it, by name otherwise.
  for (const i of S.items(game)) if (!st.damage[i.id]) st.damage[i.id] = i.cause === T.PET || i.cause === T.WEAR ? S.named(i.cause) : sk(i.cause);
  // A save round trip keeps sketch answers as sketches, and the verification holds.
  const sv = S.restore(game, S.serialize(st));
  ok(!!sv && S.items(game).every((i) => S.sameParty(sv.damage[i.id], st.damage[i.id])), "sketch answers survive a save as sketches");
  ok(!!sv && ["c1", "c2", "c3", "c4"].every((c) => sv.confirmed.has(`damage:${game.chapters[chapter(c)].items[0].id}`)), "and their chapters stay assessed");
  S.check(game, st);
  ok(S.progress(game, st).B.complete, "section B complete with causes given by sketch");

  // Section E opens once the lease is verified too; then answer it by sketch.
  for (const p of game.people) S.affix(game, st, p.id, faceOf(p.id));
  S.check(game, st);
  ok(S.closingReadable(game, st), "Schedule E released");
  for (const q of game.closing) st.closing[q.id] = q.answer.map(sk);
  // Swap the two breach answers' order: still right.
  st.closing.breach.reverse();
  S.check(game, st);
  ok(game.closing.every((q) => st.closing[q.id] && st.confirmed.has(`closing:${q.id}`)), "Schedule E declared with every answer given as a sketch");
  const e2 = S.newState(game);
  Object.assign(e2, { ...st, confirmed: new Set([...st.confirmed].filter((k) => !k.startsWith("closing:"))) });
  e2.closing = { ...st.closing, breach: [sk("tamsin"), S.named("tamsin")] };
  S.check(game, e2);
  ok(!e2.confirmed.has("closing:breach"), "the same person twice (sketch and name) does not answer a question for two");
  const e3 = S.newState(game);
  Object.assign(e3, { ...st, confirmed: new Set([...st.confirmed].filter((k) => !k.startsWith("closing:"))) });
  e3.closing = { ...st.closing, admitted: [sk(T.GUEST)] };
  S.check(game, e3);
  ok(!e3.confirmed.has("closing:admitted"), "Pip's own sketch does not answer who admitted him");
  // The occupant's likeness box: only Pip's sketch is right; a tenant's sketch, another non-tenant's, or a name is not.
  ok(game.closing.some((q) => q.id === "occupant" && q.likeness), "Schedule E has a likeness box for the occupant");
  ok(S.sameParty(st.closing.occupant[0], sk(T.GUEST)) && st.confirmed.has("closing:occupant"), "the occupant declared as Pip's sketch");
  for (const [p, what] of [[sk("jules"), "a tenant's sketch (Jules's)"], [S.sketched("charcoal"), "the firefighter's sketch"], [S.named(T.GUEST), "a name"], [null, "nothing"]] as const) {
    const e = S.newState(game);
    Object.assign(e, { ...st, confirmed: new Set([...st.confirmed].filter((k) => !k.startsWith("closing:"))) });
    e.closing = { ...st.closing, occupant: [p] };
    S.check(game, e);
    ok(!game.closing.some((q) => e.confirmed.has(`closing:${q.id}`)), `Schedule E not declared with ${what} in the occupant's box`);
  }
  // Saves from before the likeness box: one that had declared Schedule E keeps it, the box filled in; one that had not starts it empty.
  {
    const raw = JSON.parse(S.serialize(st));
    delete raw.closing.occupant;
    raw.confirmed = raw.confirmed.filter((k: string) => k !== "closing:occupant");
    raw.seen = raw.seen.filter((f: string) => f !== "grey");
    raw.damage.m4 = "guest";
    raw.damage.m10 = "guest";
    const t = S.restore(game, JSON.stringify(raw));
    ok(!!t && game.closing.every((q) => t.confirmed.has(`closing:${q.id}`)), "an older save with Schedule E declared keeps it declared");
    ok(!!t && S.sameParty(t.closing.occupant[0], sk(T.GUEST)) && t.seen.includes("grey"), "and its occupant's box holds Pip's sketch, which is on file");
    const t2 = t && S.restore(game, S.serialize(t));
    ok(!!t2 && game.closing.every((q) => t2.confirmed.has(`closing:${q.id}`)), "and that survives another save");
    raw.confirmed = raw.confirmed.filter((k: string) => !k.startsWith("closing:"));
    const u = S.restore(game, JSON.stringify(raw));
    ok(!!u && u.closing.occupant.length === 0 && !game.closing.some((q) => u.confirmed.has(`closing:${q.id}`)), "an older save without Schedule E declared starts the occupant's box empty");
    raw.closing.occupant = [{ kind: "named", id: "jules" }];
    const w = S.restore(game, JSON.stringify(raw));
    ok(!!w && w.closing.occupant.every((p) => p === null), "a name in the occupant's box is not kept");
  }
  ok(S.sameParty(st.damage.m10, sk(T.GUEST)) && st.confirmed.has("damage:m10"), "item 10 (the pergola) assessed with Pip's sketch as the cause");
}

// ---- saves ----

const back = S.restore(game, S.serialize(state));
ok(!!back && back.confirmed.size === state.confirmed.size && back.viewed.size === state.viewed.size, "this version's save loads unchanged");

// A v7 save from before chapters 5 and 6 were built: chapters 1 to 4 viewed, a few answers in pencil and ink.
const v7 = JSON.stringify({
  v: 7,
  seen: ["teal", "rust", "navy"],
  hand: "navy",
  current: "m9",
  lease: { margo: "teal", bart: "rust", ignacio: "navy" },
  damage: { m1: "ignacio", m2: "bart" },
  lines: [{ a: "margo", b: "bart", kind: "married", ended: true, by: "margo", how: 1 }],
  household: { margo: "A", mei: "A" },
  closing: { lessor: ["ignacio"] },
  viewed: ["m1", "m2", "g1", "g2", "m3", "m4", "m5", "m6", "m7", "m8", "m9"],
  found: ["m1", "m2", "g1", "g2", "m3", "m4", "m5", "m6", "m7", "m8", "m9", "m13"],
  flipped: true,
  confirmed: ["lease:margo", "lease:bart", "lease:ignacio", "damage:m1", "damage:m2"],
});
const old = S.restore(game, v7);
ok(!!old, "a v7 save loads");
if (old) {
  ok(old.viewed.size === 11 && old.found.has("m13") && old.current === null && old.hand === "navy", "a v7 save keeps what was viewed, found and in hand, and starts in the house");
  ok(["lease:margo", "lease:bart", "lease:ignacio", "damage:m1", "damage:m2"].every((k) => old.confirmed.has(k)), "a v7 save keeps its confirmations");
  ok(S.sameParty(old.damage.m1, S.named("ignacio")) && S.sameParty(old.closing.lessor[0], S.named("ignacio")), "a v7 save's plain names load as names");
  ok(S.chapterIdOpen(game, old, "c5") && S.access(game, old, "m10") === "open", "a v7 save that had seen chapters 1 to 4 finds the garden open");
  ok(S.houseScene(game, old) === S.houseScene(game, state) || !S.houseScene(game, old).props.some((p) => p.id === "site-fence-0-mid"), "and its house has no fencing");
}

// A v8 save from before "kicked a door in" (then 7 on the "how" list) was taken off it: a line with it keeps its
// outcome and ender and loses its how; the three after it move up one; the rest are as they were.
{
  const v8 = JSON.parse(S.serialize(S.newState(game)));
  v8.v = 8;
  v8.lines = [
    { a: "margo", b: "bart", kind: "married", ended: true, by: "margo", how: 1 },
    { a: "tamsin", b: "ignacio", kind: "partners", ended: true, by: "tamsin", how: 7 },
    { a: "ignacio", b: "saoirse", kind: "partners", ended: true, by: "saoirse", how: 8 },
    { a: "johanne", b: "kemi", kind: "partners", ended: true, by: "johanne", how: 10 },
  ];
  const t = S.restore(game, JSON.stringify(v8));
  const how = (a: string, b: string) => t?.lines.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a));
  ok(!!t && how("margo", "bart")?.how === 1, "a v8 save keeps a how before the one taken off");
  ok(!!t && how("tamsin", "ignacio")?.how === null && how("tamsin", "ignacio")?.ended === true && how("tamsin", "ignacio")?.by === "tamsin", "a v8 save's \"kicked a door in\" becomes no how, its outcome and ender kept");
  ok(!!t && how("ignacio", "saoirse")?.how === 7 && how("johanne", "kemi")?.how === 9, "a v8 save's later hows move up one");
  const again = t && S.restore(game, S.serialize(t));
  ok(!!again && again.lines.find((l) => l.a === "johanne" || l.b === "johanne")?.how === 9, "and a migrated save loads unchanged");
}

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
