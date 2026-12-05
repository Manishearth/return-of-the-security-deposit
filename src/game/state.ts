import { HOWS, OTHER_CAUSES, built, type Closing, type Game, type Id, type Item, type Moment, type Relationship, type Scene } from "./types";

/**
 * A line the player has drawn on Schedule C between two lease lines (person
 * ids, in lease order). Any of the 66 pairs may be drawn; nothing marks a
 * wrong one.
 */
export interface Line {
  a: Id;
  b: Id;
  kind: Id | null;
  /** Ended (true) or continuing at move-out (false). */
  ended: boolean | null;
  /** Which of the two ended it: `a` or `b`. */
  by: Id | null;
  /** Index into HOWS. */
  how: number | null;
}

/**
 * A party entered in a blank that takes one (a damage cause, a closing
 * answer): a name off the form (a lease line, or one of OTHER_CAUSES), or a
 * sketch, "this person, whoever they are". A sketch carries no name: the file
 * shows a lease name beside it only while the player has that sketch affixed
 * to a lease line, and follows it if it moves.
 */
export type Party = { kind: "named"; id: Id } | { kind: "sketch"; face: Id };

export const named = (id: Id): Party => ({ kind: "named", id });
export const sketched = (face: Id): Party => ({ kind: "sketch", face });
export const sameParty = (a: Party | null | undefined, b: Party | null | undefined): boolean =>
  !!a && !!b && (a.kind === "named" ? b.kind === "named" && a.id === b.id : b.kind === "sketch" && a.face === b.face);

/** Who a party really is: a person id, PET, GUEST, WEAR or another non-tenant id. Ground truth; never shown. */
export const partyTruth = (game: Game, p: Party | null | undefined): Id | null =>
  !p ? null : p.kind === "named" ? p.id : game.faces.find((f) => f.id === p.face)?.person ?? null;

/**
 * The lease line a party stands for as the file reads now: a named tenant, or
 * the line its sketch is affixed to (null while it is on none). This is only
 * what the player has written, never the truth.
 */
export function partyLine(game: Game, state: State, p: Party | null | undefined): Id | null {
  if (!p) return null;
  if (p.kind === "sketch") return leaseOf(game, state, p.face);
  return game.people.some((x) => x.id === p.id) ? p.id : null;
}

/**
 * The inspector's form. Confirmed keys are "lease:<person>", "damage:<item>",
 * "line:<a>|<b>", "sheet:C" (Schedule C stamped as exactly right),
 * "forward:<person>" and "closing:<question>". Confirmed entries are locked.
 */
export interface State {
  /** Face ids the player has collected a sketch of, in the order first seen. */
  seen: Id[];
  /** The sketch in hand, if any. */
  hand: Id | null;
  /** The moment being viewed, or null in the present-day house. */
  current: Id | null;
  /** Person id -> face id. */
  lease: Record<Id, Id | null>;
  /** Item id -> cause: a name (person id, PET, GUEST or WEAR) or a sketch. */
  damage: Record<Id, Party | null>;
  /** Schedule C, in the order drawn. */
  lines: Line[];
  /** Person id -> household letter. Letters are arbitrary labels. */
  household: Record<Id, string | null>;
  /** Question id -> one party per blank. */
  closing: Record<Id, (Party | null)[]>;
  /** Moments the player has opened. */
  viewed: Set<Id>;
  /** Damage the player has walked up to or touched in the house (its moment may still be shut). */
  found: Set<Id>;
  /** The file has been turned past the instruction letter. */
  flipped: boolean;
  confirmed: Set<string>;
  /**
   * Person id -> one of STICKERS: the player's own pencilled guess at whose
   * sticker is whose. A memory aid only: never checked, confirmed or counted,
   * and nothing else reads it. The same sticker may be on several lines.
   */
  notes: Record<Id, string | null>;
  /**
   * Admin mode (`?admin`) only: the epilogue and Schedule E are open without Schedule A (or B) confirmed. Never
   * saved, and never set by a restored file.
   */
  waived?: boolean;
}

export type Section = "A" | "B" | "C" | "D" | "E";

/** What one call to `check` locked in. */
export interface Confirmation {
  section: Section;
  /** Confirmed keys added (see State). */
  keys: string[];
  /** Lease lines, a chapter index, line keys, household members or question ids. */
  count: number;
  /** For B: the chapter index. For C: true when the whole sheet was stamped. */
  chapter?: number;
  sheet?: boolean;
}

/** Lease lines confirm in batches of this many right answers. */
export const LEASE_BATCH = 4;
/** Schedule C lines confirm in batches of this many right lines. */
export const LINE_BATCH = 3;

export const LETTERS = "ABCDEFGHIJKL".split("");
/** The tenants' personal stickers (src/art/stickers.ts), by their plain names, as a margin note may use them. */
export const STICKERS = ["star", "acorn", "mushroom", "chilli", "yarn", "skull", "lightning", "die", "flame", "aeroplane", "leaf", "rainbow"];
export const SHEET_C = "sheet:C";

export const items = (game: Game): Item[] => game.chapters.flatMap((c) => c.items);
export const moments = (game: Game): Moment[] => items(game).filter(built);

export function newState(game: Game): State {
  const map = <T>(ids: Id[], v: () => T): Record<Id, T> => Object.fromEntries(ids.map((id) => [id, v()]));
  const people = game.people.map((p) => p.id);
  return {
    seen: [],
    hand: null,
    current: null,
    lease: map(people, () => null),
    damage: map(items(game).map((i) => i.id), () => null),
    lines: [],
    household: map(people, () => null),
    closing: map(game.closing.map((c) => c.id), (): (Party | null)[] => []),
    viewed: new Set(),
    found: new Set(),
    flipped: false,
    confirmed: new Set(),
    notes: map(people, () => null),
  };
}

export function see(state: State, face: Id): void {
  if (!state.seen.includes(face)) state.seen.push(face);
}

// ---- Section A ----

/** The lease line a face is affixed to, if any. */
export const leaseOf = (game: Game, state: State, face: Id | null): Id | null =>
  (face && game.people.find((p) => state.lease[p.id] === face)?.id) || null;

/**
 * Affix a face to a lease line (or clear it with null). A face sits on one
 * line at a time, so it leaves any other unconfirmed line. Confirmed lines
 * do not move.
 */
export function affix(game: Game, state: State, person: Id, face: Id | null): void {
  if (state.confirmed.has(`lease:${person}`)) return;
  if (face) {
    for (const p of game.people) {
      if (state.lease[p.id] === face) {
        if (state.confirmed.has(`lease:${p.id}`)) return;
        state.lease[p.id] = null;
      }
    }
  }
  state.lease[person] = face;
}

// ---- Section B ----

/** Every lease line on Schedule A is confirmed. */
export const leaseConfirmed = (game: Game, state: State): boolean =>
  game.people.every((p) => state.confirmed.has(`lease:${p.id}`));

/**
 * The next item to view: the first in the file's order (chapters in order,
 * items in order) whose moment has not been viewed. The inspector's numbered
 * tags go on in this order. An item with no moment built yet cannot be viewed,
 * so it is passed over and holds nothing up. Null once every moment is viewed.
 */
export const nextItem = (game: Game, state: State): Item | null =>
  items(game).find((i) => built(i) && !state.viewed.has(i.id)) ?? null;

/** The epilogue is under separate cover until Schedule A is confirmed (or admin mode waives it). */
const underCover = (game: Game, state: State, index: number): boolean =>
  !!game.chapters[index]?.epilogue && !state.waived && !leaseConfirmed(game, state);

/**
 * A chapter is open once anything in it can be opened: an item in it has been
 * viewed, or the next item is in it (and, for the epilogue, Schedule A is
 * confirmed). So chapters open one at a time, in order.
 */
export function chapterOpen(game: Game, state: State, index: number): boolean {
  return (game.chapters[index]?.items ?? []).some((i) => access(game, state, i.id) === "open");
}

/** Whether the chapter with this id is open (false for an id the game does not have). */
export function chapterIdOpen(game: Game, state: State, id: Id): boolean {
  const i = game.chapters.findIndex((c) => c.id === id);
  return i >= 0 && chapterOpen(game, state, i);
}

/**
 * The present-day house as the gating stands. The stuck doors follow the
 * same rule as `access`: a door opens exactly when the chapter behind it does.
 */
export const houseScene = (game: Game, state: State): Scene =>
  game.house.staged?.((id) => chapterIdOpen(game, state, id)) ?? game.house.scene;

/**
 * Whether an item's moment can be opened: "open" (viewed already, or the next
 * item), "later" (an earlier item has not been viewed) or "sealed" (it has no
 * moment, or it is the epilogue's and Schedule A is not confirmed). A moment
 * once viewed stays open, whatever order an older file viewed things in.
 */
export function access(game: Game, state: State, id: Id): "open" | "later" | "sealed" {
  const ci = chapterOf(game, id);
  const item = ci < 0 ? undefined : game.chapters[ci].items.find((i) => i.id === id);
  if (!item || !built(item)) return "sealed";
  if (state.viewed.has(id)) return "open";
  if (underCover(game, state, ci)) return "sealed";
  return nextItem(game, state)?.id === id ? "open" : "later";
}

/** The epilogue item is shut only for want of Schedule A: what a refusal slip should say. */
export const heldUnderCover = (game: Game, state: State, id: Id): boolean =>
  !state.viewed.has(id) && underCover(game, state, chapterOf(game, id));

export const canView = (game: Game, state: State, id: Id): boolean => access(game, state, id) === "open";

/** A moment can be revisited from the file only once it has been reached on foot and seen. */
export const canRevisit = (game: Game, state: State, id: Id): boolean =>
  state.viewed.has(id) && items(game).some((i) => i.id === id && built(i));

/** Record a damage item as found in the house. */
export function find(state: State, id: Id): void {
  state.found.add(id);
}

/** Record a moment as entered (it was open). */
/** Index of the chapter an item is in. */
export function chapterOf(game: Game, id: Id): number {
  return game.chapters.findIndex((c) => c.items.some((i) => i.id === id));
}

export function enter(state: State, id: Id): void {
  state.current = id;
  state.found.add(id);
  state.viewed.add(id);
}

/** A cause can be entered for an item that can be opened (viewed, or the next one) and is not yet assessed. */
export function causeOpen(game: Game, state: State, id: Id): boolean {
  return access(game, state, id) === "open" && !state.confirmed.has(`damage:${id}`);
}

// ---- Section C ----

/** The two ends of a line in lease order, so each pair has one key. */
export function pairOf(game: Game, a: Id, b: Id): [Id, Id] {
  const ix = (id: Id): number => game.people.findIndex((p) => p.id === id);
  return ix(a) <= ix(b) ? [a, b] : [b, a];
}

export const lineKey = (l: { a: Id; b: Id }): string => `line:${l.a}|${l.b}`;

export function findLine(game: Game, state: State, a: Id, b: Id): Line | undefined {
  const [x, y] = pairOf(game, a, b);
  return state.lines.find((l) => l.a === x && l.b === y);
}

/** Draw a line between two lease lines, or return the one already there. Null once the sheet is stamped. */
export function drawLine(game: Game, state: State, a: Id, b: Id): Line | null {
  if (a === b || !game.people.some((p) => p.id === a) || !game.people.some((p) => p.id === b)) return null;
  const old = findLine(game, state, a, b);
  if (old) return old;
  if (state.confirmed.has(SHEET_C)) return null;
  const [x, y] = pairOf(game, a, b);
  const line: Line = { a: x, b: y, kind: null, ended: null, by: null, how: null };
  state.lines.push(line);
  return line;
}

/** Rub out a line. Confirmed lines stay. */
export function eraseLine(state: State, line: Line): boolean {
  if (state.confirmed.has(lineKey(line))) return false;
  state.lines = state.lines.filter((l) => l !== line);
  return true;
}

const truthOf = (game: Game, l: Line): Relationship | undefined =>
  game.scheduleC.truth.find((t) => t.pair.includes(l.a) && t.pair.includes(l.b) && l.a !== l.b);

/** A drawn line that is right in every part. */
export function lineRight(game: Game, l: Line): boolean {
  const t = truthOf(game, l);
  if (!t) return false;
  const ended = t.endedBy !== undefined;
  return l.kind === t.kind && l.ended === ended && (!ended || (l.by === t.endedBy && l.how === t.how));
}

// ---- Section E ----

/** Sections A and B are fully confirmed. */
const abConfirmed = (game: Game, state: State): boolean =>
  leaseConfirmed(game, state) && items(game).every((i) => state.confirmed.has(`damage:${i.id}`));

/** Section E can be read once sections A and B are fully confirmed (in admin mode, at once). */
export function closingReadable(game: Game, state: State): boolean {
  return !!state.waived || abConfirmed(game, state);
}

/**
 * How many lines Schedule C holds is not printed until late: once sections A, B and D are all confirmed, or nine
 * lines are filed. Before that the count would turn "is this pair together?" into filling a quota.
 */
export function lineTotalShown(game: Game, state: State): boolean {
  const filed = state.lines.filter((l) => state.confirmed.has(lineKey(l))).length;
  return filed >= 9 || (abConfirmed(game, state) && game.people.every((p) => state.confirmed.has(`forward:${p.id}`)));
}

// ---- Confirmation ----

/** How many of `right` to lock: whole batches of `size`, or all of the rest once fewer than `size` are open. */
const batch = (right: number, open: number, size: number): number =>
  open > 0 && open < size && right === open ? right : Math.floor(right / size) * size;

/**
 * Lock in whatever is right (docs/design.md, "Confirmation"):
 * - A: any four unconfirmed right lease lines, together.
 * - B: a chapter's causes, only when every one is right. A cause given as a
 *   sketch is right when the person sketched caused it, whichever lease line
 *   (if any) the sketch is on; one given as a name, when that name did.
 * - C: any three unconfirmed lines right in every part, together; when only
 *   one real line is still unconfirmed, it confirms alone once right. The
 *   whole sheet is stamped only when it is exactly right: every real line
 *   drawn and right, and no other line.
 * - D: every household at once, only when the whole grouping is right (a
 *   household confirming alone would let the section be guessed).
 * - E: every closing answer (the occupant's likeness included), together.
 * Nothing here ever says an answer is wrong.
 */
export function check(game: Game, state: State): Confirmation[] {
  const done: Confirmation[] = [];
  const has = (k: string): boolean => state.confirmed.has(k);
  const lock = (c: Omit<Confirmation, "count"> & { count?: number }): void => {
    c.keys.forEach((k) => state.confirmed.add(k));
    done.push({ count: c.keys.length, ...c });
  };

  // A
  const open = game.people.filter((p) => !has(`lease:${p.id}`));
  const right = open.filter((p) => game.faces.find((f) => f.id === state.lease[p.id])?.person === p.id);
  const a = batch(right.length, open.length, LEASE_BATCH);
  if (a > 0) lock({ section: "A", keys: right.slice(0, a).map((p) => `lease:${p.id}`) });

  // B
  game.chapters.forEach((c, n) => {
    const keys = c.items.map((i) => `damage:${i.id}`);
    if (!has(keys[0]) && c.items.every((i) => built(i) && partyTruth(game, state.damage[i.id]) === i.cause)) {
      lock({ section: "B", keys, chapter: n });
    }
  });

  // C
  if (!has(SHEET_C)) {
    const truth = game.scheduleC.truth;
    // Only right lines are ever confirmed, so the real lines still open are the truth less those confirmed.
    const realOpen = truth.length - state.lines.filter((l) => has(lineKey(l))).length;
    const rightLines = state.lines.filter((l) => !has(lineKey(l)) && lineRight(game, l));
    const n = batch(rightLines.length, realOpen, LINE_BATCH);
    const exact = state.lines.length === truth.length && state.lines.every((l) => lineRight(game, l));
    if (exact) {
      // Every line still open confirms with the stamp.
      const open = state.lines.map(lineKey).filter((k) => !has(k));
      lock({ section: "C", keys: [...open, SHEET_C], count: open.length, sheet: true });
    } else if (n > 0) {
      lock({ section: "C", keys: rightLines.slice(0, n).map(lineKey) });
    }
  }

  // D
  const grouped = (members: Id[]): boolean => {
    const letter = state.household[members[0]];
    const mine = game.people.filter((p) => letter && state.household[p.id] === letter).map((p) => p.id);
    return mine.length === members.length && members.every((id) => mine.includes(id));
  };
  if (!has(`forward:${game.people[0].id}`) && game.households.every(grouped)) {
    lock({ section: "D", keys: game.people.map((p) => `forward:${p.id}`) });
  }

  // E
  // The blanks of a question, as who they really are, against its answer, in any order. A likeness box takes sketches only.
  const same = (c: Closing): boolean => {
    const x = state.closing[c.id].filter((p): p is Party => !!p);
    if (c.likeness && x.some((p) => p.kind !== "sketch")) return false;
    const got = x.map((p) => partyTruth(game, p) ?? "").sort();
    const want = [...c.answer].sort();
    return got.length === want.length && got.every((id, k) => id === want[k]);
  };
  if (closingReadable(game, state) && !has(`closing:${game.closing[0].id}`) && game.closing.every(same)) {
    lock({ section: "E", keys: game.closing.map((c) => `closing:${c.id}`) });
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

// ---- Progress ----

export interface Progress {
  /** Confirmed answers. */
  ink: number;
  /** Filled in but not confirmed. */
  pencil: number;
  /** Total answers, or null where the form does not say (Schedule C). */
  total: number | null;
  /** All confirmed (for C: the sheet is stamped). */
  complete: boolean;
  /** Section E only: not readable yet. */
  sealed?: boolean;
}

export function progress(game: Game, state: State): Record<Section, Progress> {
  const has = (k: string): boolean => state.confirmed.has(k);
  const all = items(game);
  const count = <T>(xs: T[], f: (x: T) => boolean): number => xs.filter(f).length;
  const people = game.people;
  const p = (ink: number, pencil: number, total: number): Progress => ({ ink, pencil, total, complete: ink === total });
  const cInk = count(state.lines, (l) => has(lineKey(l)));
  const readable = closingReadable(game, state);
  const eInk = count(game.closing, (q) => has(`closing:${q.id}`));
  return {
    A: p(count(people, (x) => has(`lease:${x.id}`)), count(people, (x) => !!state.lease[x.id] && !has(`lease:${x.id}`)), people.length),
    B: p(count(all, (i) => has(`damage:${i.id}`)), count(all, (i) => !!state.damage[i.id] && !has(`damage:${i.id}`)), all.length),
    // No total (and so no proportion) until the sheet prints one: see lineTotalShown.
    C: { ink: cInk, pencil: state.lines.length - cInk, total: lineTotalShown(game, state) ? game.scheduleC.truth.length : null, complete: has(SHEET_C) },
    D: p(count(people, (x) => has(`forward:${x.id}`)), count(people, (x) => !!state.household[x.id] && !has(`forward:${x.id}`)), people.length),
    E: {
      ...p(eInk, eInk ? 0 : count(game.closing, (q) => state.closing[q.id].filter(Boolean).length === q.answer.length), game.closing.length),
      sealed: !readable,
    },
  };
}

// ---- Saving ----

/** Plain JSON for storage. */
export function serialize(state: State): string {
  // Admin's waiver is never part of a file.
  const { waived: _, ...rest } = state;
  return JSON.stringify({ v: 9, ...rest, viewed: [...state.viewed], found: [...state.found], confirmed: [...state.confirmed] });
}

// nickname-ids:begin
/**
 * Four tenants' ids were once nicknames: wen, fitz, hanne and nacho are now mei, theo, johanne and ignacio (their
 * first names). A save can hold a person id as a key (lease, household, notes), as a value (a cause, a
 * closing answer, a line's ends and `by`), and inside "lease:<id>", "forward:<id>" and "line:<a>|<b>" keys. This
 * rewrites every such id anywhere in a parsed save, whatever its version, and changes nothing else (no other id is
 * one of these four, and a key is only split at ":" and "|"). A line's ends stay in lease order: the order of the
 * lease lines did not change, only their ids.
 */
export const RENAMED_IDS: Readonly<Record<string, string>> = { wen: "mei", fitz: "theo", hanne: "johanne", nacho: "ignacio" };
// nickname-ids:end

/** A parsed save with the renamed person ids (RENAMED_IDS) brought up to date. */
export function renameOldIds(x: unknown): unknown {
  const id = (s: string): string =>
    s.replace(/[^:|]+/g, (t) => (Object.prototype.hasOwnProperty.call(RENAMED_IDS, t) ? RENAMED_IDS[t] : t));
  if (typeof x === "string") return id(x);
  if (Array.isArray(x)) return x.map(renameOldIds);
  if (x && typeof x === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
      const key = id(k);
      // A save holding both an old id and its new one keeps the entry already under the new id.
      if (key !== k && Object.prototype.hasOwnProperty.call(x, key)) continue;
      out[key] = renameOldIds(v);
    }
    return out;
  }
  return x;
}

/**
 * A saved state, checked against the game: anything that does not fit is
 * dropped rather than trusted. Null if the save is unreadable.
 */
export function restore(game: Game, json: string | null): State | null {
  if (!json) return null;
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(json) as Record<string, unknown>;
    raw = renameOldIds(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object" || ![6, 7, 8, 9].includes(raw.v as number)) return null;
  const s = newState(game);
  const faceIds = new Set(game.faces.map((f) => f.id));
  const people = new Set(game.people.map((p) => p.id));
  const itemIds = new Set(items(game).map((i) => i.id));
  const causes = new Set([...people, ...OTHER_CAUSES.map(([id]) => id)]);
  const str = (x: unknown): x is string => typeof x === "string";
  const rec = (x: unknown): Record<string, unknown> => (x && typeof x === "object" ? (x as Record<string, unknown>) : {});
  const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

  s.seen = arr(raw.seen).filter((f): f is string => str(f) && faceIds.has(f));
  s.hand = str(raw.hand) && s.seen.includes(raw.hand) ? raw.hand : null;
  s.current = str(raw.current) && itemIds.has(raw.current) ? raw.current : null;
  for (const [k, v] of Object.entries(rec(raw.lease))) if (people.has(k) && str(v) && faceIds.has(v)) s.lease[k] = v;
  // A party: before version 8, a plain name; since, a name or a collected sketch.
  const party = (v: unknown, names: Set<Id>): Party | null => {
    if (str(v)) return names.has(v) ? named(v) : null;
    const r = rec(v);
    if (r.kind === "named" && str(r.id) && names.has(r.id)) return named(r.id);
    if (r.kind === "sketch" && str(r.face) && s.seen.includes(r.face)) return sketched(r.face);
    return null;
  };
  for (const [k, v] of Object.entries(rec(raw.damage))) if (itemIds.has(k)) s.damage[k] = party(v, causes);
  for (const [k, v] of Object.entries(rec(raw.household))) if (people.has(k) && str(v) && LETTERS.includes(v)) s.household[k] = v;
  // Margin notes came in after version 8 was set; a save without them has none.
  for (const [k, v] of Object.entries(rec(raw.notes))) if (people.has(k) && str(v) && STICKERS.includes(v)) s.notes[k] = v;
  // A likeness box takes no name, so nothing typed in one is kept.
  const noNames = new Set<Id>();
  for (const q of game.closing) {
    s.closing[q.id] = arr(rec(raw.closing)[q.id]).slice(0, q.answer.length).map((v) => party(v, q.likeness ? noNames : people));
  }
  // Before version 9 the "how" list had "kicked a door in" at 7: a line with it keeps its outcome and ender but loses
  // its how, and the three after it move up one.
  const howOf = (x: unknown): number | null => {
    if (typeof x !== "number" || !Number.isInteger(x) || x < 0) return null;
    const h = (raw.v as number) < 9 ? (x === 7 ? null : x > 7 ? x - 1 : x) : x;
    return h !== null && h < HOWS.length ? h : null;
  };
  for (const l of arr(raw.lines)) {
    const r = rec(l);
    if (!str(r.a) || !str(r.b) || !people.has(r.a) || !people.has(r.b) || r.a === r.b) continue;
    if (findLine(game, s, r.a, r.b)) continue;
    const [a, b] = pairOf(game, r.a, r.b);
    s.lines.push({
      a, b,
      kind: str(r.kind) ? r.kind : null,
      ended: typeof r.ended === "boolean" ? r.ended : null,
      by: str(r.by) && (r.by === a || r.by === b) ? r.by : null,
      how: howOf(r.how),
    });
  }
  s.viewed = new Set(arr(raw.viewed).filter((v): v is string => str(v) && itemIds.has(v)));
  // Version 6 had no house: everything viewed counts as found, and the letter has been read.
  s.found = new Set([...s.viewed, ...arr(raw.found).filter((v): v is string => str(v) && itemIds.has(v))]);
  s.flipped = raw.v === 6 ? true : raw.flipped === true;
  // A reload always starts in the house.
  s.current = null;
  // Keep only confirmations that are still true, so a stale or edited save cannot lock a wrong answer.
  const claimed = new Set(arr(raw.confirmed).filter(str));
  // The occupant's likeness box came in after version 8 was set. A save that had declared Schedule E without it
  // keeps it declared, the box filled in with the right sketch (and that sketch on file). One that had not, starts
  // the box empty.
  const older = game.closing.filter((q) => !q.likeness);
  for (const q of game.closing) {
    if (!q.likeness || arr(rec(raw.closing)[q.id]).length || !older.every((x) => claimed.has(`closing:${x.id}`))) continue;
    const faces = q.answer.map((id) => game.faces.find((f) => f.person === id && !f.cat));
    if (faces.some((f) => !f)) continue;
    for (const f of faces) see(s, f!.id);
    s.closing[q.id] = faces.map((f) => sketched(f!.id));
    claimed.add(`closing:${q.id}`);
  }
  check(game, s);
  const kept = new Set([...s.confirmed].filter((k) => claimed.has(k)));
  // A batch confirmed in the past may differ from the batch `check` picks now; keep claimed right lines too.
  for (const k of claimed) {
    if (k.startsWith("lease:")) {
      const p = k.slice(6);
      if (people.has(p) && game.faces.find((f) => f.id === s.lease[p])?.person === p) kept.add(k);
    } else if (k.startsWith("line:")) {
      const l = s.lines.find((x) => lineKey(x) === k);
      if (l && lineRight(game, l)) kept.add(k);
    }
  }
  s.confirmed = kept;
  check(game, s);
  return s;
}

/** An item's number on the checklist: its place among all the items, from 1, in the order the file lists them. */
export const itemNo = (game: Game, id: Id): string => {
  const n = items(game).findIndex((i) => i.id === id);
  return n < 0 ? id.toUpperCase() : String(n + 1);
};
