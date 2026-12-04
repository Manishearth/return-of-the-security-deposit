import { NO_SUCH, built, type Game, type Id, type Item, type Moment } from "./types";

/** A Schedule C row as the player has filled it in. */
export interface Row {
  /** Face ids. Unused on the pre-printed row, whose pair is printed. */
  faces: [Id | null, Id | null];
  kind: Id | null;
  ended: boolean | null;
  /** Which of the two ended it: 0 or 1. */
  by: 0 | 1 | null;
  /** Index into HOWS. */
  how: number | null;
}

/**
 * The inspector's form. Answer keys are "lease:<person>", "damage:<item>",
 * "row:<index>", "forward:<person>" and "closing:<question>"; `confirmed`
 * holds the keys that are locked in.
 */
export interface State {
  /** Face ids the player has tapped, in the order first seen. */
  seen: Id[];
  /** Person id -> face id. */
  lease: Record<Id, Id | null>;
  /** Item id -> cause (person id, PET, GUEST or WEAR). */
  damage: Record<Id, Id | null>;
  /** Schedule C. Row 0 is the pre-printed one. */
  rows: Row[];
  /** Person id -> household letter. Letters are arbitrary labels. */
  household: Record<Id, string | null>;
  /** Question id -> one person id per blank. */
  closing: Record<Id, (Id | null)[]>;
  /** Moments the player has opened. */
  viewed: Set<Id>;
  confirmed: Set<string>;
}

/** Lease lines confirm in batches of this many right answers (the last batch may be smaller). */
export const BATCH = 3;
/** Chapters before this index are open from the start. */
const OPEN_CHAPTERS = 4;

export const LETTERS = "ABCDEFGHIJKL".split("");

export const items = (game: Game): Item[] => game.chapters.flatMap((c) => c.items);
export const moments = (game: Game): Moment[] => items(game).filter(built);
export const blankRow = (): Row => ({ faces: [null, null], kind: null, ended: null, by: null, how: null });

export function newState(game: Game): State {
  const map = <T>(ids: Id[], v: () => T): Record<Id, T> => Object.fromEntries(ids.map((id) => [id, v()]));
  const people = game.people.map((p) => p.id);
  return {
    seen: [],
    lease: map(people, () => null),
    damage: map(items(game).map((i) => i.id), () => null),
    rows: Array.from({ length: game.scheduleC.rows }, blankRow),
    household: map(people, () => null),
    closing: map(game.closing.map((c) => c.id), () => []),
    viewed: new Set(),
    confirmed: new Set(),
  };
}

export function see(state: State, face: Id): void {
  if (!state.seen.includes(face)) state.seen.push(face);
}

/** Chapters 1 to 4 are open; each later one opens once every item before it has been viewed. */
export function chapterOpen(game: Game, state: State, index: number): boolean {
  return index < OPEN_CHAPTERS || game.chapters.slice(0, index).every((c) => c.items.every((i) => state.viewed.has(i.id)));
}

/** A built item in an open chapter, once the item above it has been viewed. */
export function canView(game: Game, state: State, id: Id): boolean {
  const ci = game.chapters.findIndex((c) => c.items.some((i) => i.id === id));
  if (ci < 0) return false;
  const list = game.chapters[ci].items;
  const i = list.findIndex((m) => m.id === id);
  return built(list[i]) && chapterOpen(game, state, ci) && (i === 0 || state.viewed.has(list[i - 1].id));
}

/** Section E can be read once sections A and B are fully confirmed. */
export function closingReadable(game: Game, state: State): boolean {
  return game.people.every((p) => state.confirmed.has(`lease:${p.id}`)) &&
    items(game).every((i) => state.confirmed.has(`damage:${i.id}`));
}

/** Confirmed and total answers per form section, A to E. */
export function progress(game: Game, state: State): [done: number, of: number][] {
  const prefixes = ["lease", "damage", "row", "forward", "closing"];
  const totals = [game.people.length, items(game).length, game.scheduleC.rows, game.people.length, game.closing.length];
  return prefixes.map((p, i) => [[...state.confirmed].filter((k) => k.startsWith(`${p}:`)).length, totals[i]]);
}

/** The two people a row names, as persons (not faces). */
export function rowPeople(game: Game, state: State, i: number): (Id | undefined)[] {
  if (i === 0) return game.scheduleC.alleged.pair;
  return state.rows[i].faces.map((f) => game.faces.find((x) => x.id === f)?.person);
}

/** The truth row a filled row matches in every part: an index, -1 for the pre-printed row, or null. */
function rowMatch(game: Game, state: State, i: number): number | null {
  const r = state.rows[i];
  if (i === 0) return r.kind === NO_SUCH[0] ? -1 : null;
  const [a, b] = rowPeople(game, state, i);
  if (!a || !b || a === b) return null;
  const t = game.scheduleC.truth.findIndex((t) => t.pair.includes(a) && t.pair.includes(b));
  const truth = game.scheduleC.truth[t];
  if (!truth) return null;
  const ended = truth.endedBy !== undefined;
  const ok = r.kind === truth.kind && r.ended === ended &&
    (!ended || (r.by !== null && [a, b][r.by] === truth.endedBy && r.how === truth.how));
  return ok ? t : null;
}

/**
 * Lock in whatever is right, unit by unit (docs/design.md, "Confirmation"):
 * lease lines in threes, a chapter's causes together, a Schedule C row when
 * every part is right, a household when its whole membership is right, and
 * the closing answers together. Returns a phrase per newly confirmed unit.
 */
export function check(game: Game, state: State): string[] {
  const done: string[] = [];
  const has = (k: string): boolean => state.confirmed.has(k);
  const lock = (keys: string[], what: string): void => {
    keys.forEach((k) => state.confirmed.add(k));
    done.push(what);
  };

  const open = game.people.filter((p) => !has(`lease:${p.id}`));
  const right = open.filter((p) => game.faces.find((f) => f.id === state.lease[p.id])?.person === p.id);
  if (right.length > 0 && right.length >= Math.min(BATCH, open.length)) {
    lock(right.map((p) => `lease:${p.id}`), `${right.length} lease line${right.length > 1 ? "s" : ""}`);
  }

  game.chapters.forEach((c, n) => {
    const keys = c.items.map((i) => `damage:${i.id}`);
    if (!has(keys[0]) && c.items.every((i) => built(i) && state.damage[i.id] === i.cause)) {
      lock(keys, c.epilogue ? "the epilogue" : `chapter ${n + 1}`);
    }
  });

  const matched = new Set(state.rows.map((_, i) => (has(`row:${i}`) ? rowMatch(game, state, i) : null)));
  state.rows.forEach((_, i) => {
    const t = has(`row:${i}`) ? null : rowMatch(game, state, i);
    if (t === null || matched.has(t)) return;
    matched.add(t);
    lock([`row:${i}`], `Schedule C row ${i + 1}`);
  });

  for (const members of game.households) {
    const letter = state.household[members[0]];
    const mine = game.people.filter((p) => letter && state.household[p.id] === letter).map((p) => p.id);
    if (!has(`forward:${members[0]}`) && mine.length === members.length && members.every((id) => mine.includes(id))) {
      lock(members.map((id) => `forward:${id}`), "a household");
    }
  }

  const same = (a: (Id | null)[], b: Id[]): boolean => a.length === b.length && b.every((id) => a.includes(id));
  if (closingReadable(game, state) && !has(`closing:${game.closing[0].id}`) &&
    game.closing.every((c) => same(state.closing[c.id], c.answer))) {
    lock(game.closing.map((c) => `closing:${c.id}`), "the closing answers");
  }
  return done;
}

/** Letters a still-open forwarding answer may use: not ones already locked to a household. */
export function freeLetters(game: Game, state: State): string[] {
  const taken = new Set(
    game.people.filter((p) => state.confirmed.has(`forward:${p.id}`)).map((p) => state.household[p.id]),
  );
  return LETTERS.filter((l) => !taken.has(l));
}
