import type { Game, Id } from "./types";

/**
 * The inspector's form. Answer keys are "lease:<person>", "damage:<scene>"
 * and "forward:<person>"; `confirmed` holds the keys that are locked in.
 */
export interface State {
  /** Face ids the player has tapped, in the order first seen. */
  seen: Id[];
  /** Person id -> face id. */
  lease: Record<Id, Id | null>;
  /** Scene id -> person id or CAT. */
  damage: Record<Id, Id | null>;
  /** Person id -> household letter. Letters are arbitrary labels. */
  household: Record<Id, string | null>;
  confirmed: Set<string>;
}

/** How many correct, unconfirmed answers it takes to lock a batch in. */
export const BATCH = 3;

export const LETTERS = "ABCDEFGH".split("");

export function newState(game: Game): State {
  const lease: State["lease"] = {};
  const household: State["household"] = {};
  for (const p of game.people) {
    lease[p.id] = null;
    household[p.id] = null;
  }
  const damage: State["damage"] = {};
  for (const s of game.scenes) damage[s.id] = null;
  return { seen: [], lease, damage, household, confirmed: new Set() };
}

export function see(state: State, face: Id): void {
  if (!state.seen.includes(face)) state.seen.push(face);
}

export function total(game: Game): number {
  return game.people.length * 2 + game.scenes.length;
}

/** Every answer key with whether it is currently right. */
function answers(game: Game, state: State): [string, boolean][] {
  const out: [string, boolean][] = [];
  for (const p of game.people) {
    const face = game.faces.find((f) => f.id === state.lease[p.id]);
    out.push([`lease:${p.id}`, face?.person === p.id]);
  }
  for (const s of game.scenes) out.push([`damage:${s.id}`, state.damage[s.id] === s.cause]);
  for (const p of game.people) {
    const letter = state.household[p.id];
    const truth = game.households.find((h) => h.includes(p.id)) ?? [];
    const mine = game.people.filter((q) => letter && state.household[q.id] === letter).map((q) => q.id);
    out.push([`forward:${p.id}`, mine.length === truth.length && truth.every((id) => mine.includes(id))]);
  }
  return out;
}

/**
 * Lock in correct answers, but only once at least BATCH unconfirmed ones are
 * right at the same time (or fewer, if that is all that is left), so a single
 * answer cannot be brute-forced. Returns how many were newly confirmed.
 */
export function check(game: Game, state: State): number {
  const right = answers(game, state)
    .filter(([key, ok]) => ok && !state.confirmed.has(key))
    .map(([key]) => key);
  const remaining = total(game) - state.confirmed.size;
  if (right.length === 0 || right.length < Math.min(BATCH, remaining)) return 0;
  for (const key of right) state.confirmed.add(key);
  return right.length;
}

/** Letters a still-open forwarding answer may use: not ones already locked to a household. */
export function freeLetters(game: Game, state: State): string[] {
  const taken = new Set(
    game.people.filter((p) => state.confirmed.has(`forward:${p.id}`)).map((p) => state.household[p.id]),
  );
  return LETTERS.filter((l) => !taken.has(l));
}
