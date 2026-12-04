import type { Game, Id } from "./types";

export interface FateGuess {
  verb: Id | null;
  object: Id | null;
}

/** The player's notebook. Faces are keyed by `Figure.appearance`. */
export interface State {
  identity: Record<string, Id | null>;
  fate: Record<Id, FateGuess>;
  confirmedIdentity: Set<string>;
  confirmedFate: Set<Id>;
}

/** How many correct, unconfirmed answers it takes to lock a batch in. */
export const BATCH = 3;

/** Ground truth: which person each distinct appearance belongs to. */
export function faces(game: Game): Map<string, Id> {
  const out = new Map<string, Id>();
  for (const scene of game.scenes) {
    for (const f of scene.figures) out.set(f.appearance, f.person);
  }
  return out;
}

export function newState(game: Game): State {
  const identity: State["identity"] = {};
  for (const face of faces(game).keys()) identity[face] = null;
  const fate: State["fate"] = {};
  for (const p of game.people) fate[p.id] = { verb: null, object: null };
  return { identity, fate, confirmedIdentity: new Set(), confirmedFate: new Set() };
}

export function total(game: Game): number {
  return faces(game).size + game.fates.length;
}

export function confirmed(state: State): number {
  return state.confirmedIdentity.size + state.confirmedFate.size;
}

/**
 * Lock in correct answers, but only once at least BATCH unconfirmed ones are
 * right at the same time (or fewer, if that is all that is left), so a single
 * answer cannot be brute-forced. Returns how many were newly confirmed.
 */
export function check(game: Game, state: State): number {
  const rightFaces: string[] = [];
  for (const [face, person] of faces(game)) {
    if (!state.confirmedIdentity.has(face) && state.identity[face] === person) rightFaces.push(face);
  }
  const rightFates: Id[] = [];
  for (const truth of game.fates) {
    if (state.confirmedFate.has(truth.person)) continue;
    const guess = state.fate[truth.person];
    if (guess && guess.verb === truth.verb && (guess.object ?? null) === (truth.object ?? null)) {
      rightFates.push(truth.person);
    }
  }
  const found = rightFaces.length + rightFates.length;
  const remaining = total(game) - confirmed(state);
  if (found === 0 || found < Math.min(BATCH, remaining)) return 0;
  for (const f of rightFaces) state.confirmedIdentity.add(f);
  for (const p of rightFates) state.confirmedFate.add(p);
  return found;
}

/** Stable placeholder colour for a face until there is art. */
export function faceColor(appearance: string): string {
  let h = 2166136261;
  for (let i = 0; i < appearance.length; i++) h = Math.imul(h ^ appearance.charCodeAt(i), 16777619) >>> 0;
  return `hsl(${h % 360} 45% 55%)`;
}
