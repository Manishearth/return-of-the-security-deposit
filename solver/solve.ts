// Search over all candidate solutions, keeping those consistent with the clues.
//
// A candidate is: name -> face (bijection), face -> bird (counts from
// BIRD_COUNT), damage item -> face or cat, and a partition of the faces into
// households. Every clue kind touches only one of three blocks (identity,
// damage, households), so the blocks are solved separately and the total
// count is the product.
//
// Answer keys: "name:<lease name>", "damage:<item>", "household:<face>",
// plus the intermediate "bird:<face>".

import { FACES, CAT, NAMES, BIRD_COUNT, DAMAGE, type Clue } from './clues.ts';

export type Domains = Map<string, Set<string>>;
export type Result = { count: number; countCapped: boolean; domains: Domains };

const BIRDS = Object.keys(BIRD_COUNT);
const COUNT_CAP = 1_000_000;

// ---------- identity block: N:<name> -> face, B:<face> -> bird ----------

type Get = (v: string) => string | undefined;

function calendars(clues: Clue[]): Map<string, [string, string][]> {
  const m = new Map<string, [string, string][]>();
  for (const c of clues) if (c.kind === 'calendar') m.set(c.id, c.pairs);
  return m;
}

function nameBird(get: Get, name: string): string | undefined {
  const f = get('N:' + name);
  return f === undefined ? undefined : get('B:' + f);
}

// False only if the (possibly partial) assignment already breaks the clue.
function idHolds(c: Clue, get: Get, cals: Map<string, [string, string][]>): boolean {
  switch (c.kind) {
    case 'faceBird': { const b = get('B:' + c.face); return b === undefined || b === c.bird; }
    case 'nameFace': { const f = get('N:' + c.name); return f === undefined || f === c.face; }
    case 'nameBird': { const b = nameBird(get, c.name); return b === undefined || b === c.bird; }
    case 'sameBird': {
      const a = nameBird(get, c.names[0]), b = nameBird(get, c.names[1]);
      return a === undefined || b === undefined || a === b;
    }
    case 'couple': {
      const cal = cals.get(c.calendar);
      const a = get('B:' + c.faces[0]), b = get('B:' + c.faces[1]);
      if (!cal || a === undefined || b === undefined) return true;
      return cal.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
    }
    default: return true;
  }
}

function idConsistent(assign: Map<string, string>, clues: Clue[], cals: Map<string, [string, string][]>): boolean {
  const usedFaces = new Set<string>();
  const birdUse: Record<string, number> = {};
  for (const [k, v] of assign) {
    if (k[0] === 'N') { if (usedFaces.has(v)) return false; usedFaces.add(v); }
    else if ((birdUse[v] = (birdUse[v] ?? 0) + 1) > BIRD_COUNT[v]) return false;
  }
  const get: Get = v => assign.get(v);
  return clues.every(c => idHolds(c, get, cals));
}

// Forward checking: drop values that clash with the current assignment.
function propagate(assign: Map<string, string>, dom: Map<string, string[]>, clues: Clue[],
  cals: Map<string, [string, string][]>): Map<string, string[]> | null {
  const out = new Map<string, string[]>();
  for (const [v, vals] of dom) {
    if (assign.has(v)) { out.set(v, [assign.get(v)!]); continue; }
    const keep = vals.filter(x => {
      assign.set(v, x);
      const ok = idConsistent(assign, clues, cals);
      assign.delete(v);
      return ok;
    });
    if (keep.length === 0) return null;
    out.set(v, keep);
  }
  // Every face needs some name; every bird needs enough faces.
  for (const f of FACES) {
    if (![...assign.values()].includes(f) &&
      !NAMES.some(n => !assign.has('N:' + n) && out.get('N:' + n)!.includes(f))) return null;
  }
  for (const b of BIRDS) {
    const have = FACES.filter(f => assign.get('B:' + f) === b).length;
    const can = FACES.filter(f => !assign.has('B:' + f) && out.get('B:' + f)!.includes(b)).length;
    if (have + can < BIRD_COUNT[b]) return null;
  }
  return out;
}

// Calls onSol for each solution; stops when it returns true.
function idSearch(clues: Clue[], dom: Map<string, string[]>, onSol: (a: Map<string, string>) => boolean): void {
  const cals = calendars(clues);
  const assign = new Map<string, string>();
  const rec = (d: Map<string, string[]>): boolean => {
    let best: string | undefined;
    for (const [v, vals] of d) {
      if (!assign.has(v) && (best === undefined || vals.length < d.get(best)!.length)) best = v;
    }
    if (best === undefined) return onSol(assign);
    for (const x of d.get(best)!) {
      assign.set(best, x);
      const nd = propagate(assign, d, clues, cals);
      if (nd && rec(nd)) return true;
      assign.delete(best);
    }
    return false;
  };
  const start = propagate(assign, dom, clues, cals);
  if (start) rec(start);
}

function idInitialDomains(): Map<string, string[]> {
  const d = new Map<string, string[]>();
  for (const n of NAMES) d.set('N:' + n, [...FACES]);
  for (const f of FACES) d.set('B:' + f, [...BIRDS]);
  return d;
}

const idKeyToAnswer = (k: string) => (k[0] === 'N' ? 'name:' : 'bird:') + k.slice(2);

function solveIdentity(clues: Clue[], wantCount: boolean, out: Domains): { count: number; capped: boolean } {
  const base = idInitialDomains();
  for (const k of base.keys()) out.set(idKeyToAnswer(k), new Set());
  const record = (a: Map<string, string>) => { for (const [k, v] of a) out.get(idKeyToAnswer(k))!.add(v); };
  let count = 0, capped = false;
  if (wantCount) {
    idSearch(clues, base, a => { record(a); if (++count >= COUNT_CAP) { capped = true; return true; } return false; });
    if (!capped) return { count, capped };
  }
  // Domains by repeated "is there a solution with a value not seen yet?" queries.
  for (const k of base.keys()) {
    const seen = out.get(idKeyToAnswer(k))!;
    for (;;) {
      const d = idInitialDomains();
      d.set(k, d.get(k)!.filter(x => !seen.has(x)));
      let found = false;
      idSearch(clues, d, a => { record(a); found = true; return true; });
      if (!found) break;
    }
  }
  return { count, capped };
}

// ---------- damage block ----------

function solveDamage(clues: Clue[], out: Domains): number {
  let count = 1;
  for (const item of Object.keys(DAMAGE)) {
    const vals = [...FACES, CAT].filter(v => clues.every(c => {
      if (c.kind === 'caused' && c.item === item) return v === c.by;
      if (c.kind === 'causedByOwner' && c.item === item) {
        const owners = clues.filter(o => o.kind === 'owns' && o.object === c.object).map(o => (o as { face: string }).face);
        return owners.length === 0 || owners.includes(v);
      }
      return true;
    }));
    out.set('damage:' + item, new Set(vals));
    count *= vals.length;
  }
  return count;
}

// ---------- household block ----------

// All set partitions of FACES, as a group label per face.
function partitions(): number[][] {
  const res: number[][] = [];
  const rec = (i: number, cur: number[], max: number) => {
    if (i === FACES.length) { res.push([...cur]); return; }
    for (let g = 0; g <= max + 1; g++) { cur[i] = g; rec(i + 1, cur, Math.max(max, g)); }
  };
  rec(0, [], -1);
  return res;
}
const ALL_PARTITIONS = partitions();

export function householdKey(labels: number[], i: number): string {
  const mates = FACES.filter((_, j) => j !== i && labels[j] === labels[i]);
  return mates.length ? 'with ' + mates.join('+') : 'alone';
}

function householdHolds(c: Clue, labels: number[]): boolean {
  if (c.kind !== 'household') return true;
  const idx = c.faces.map(f => FACES.indexOf(f));
  const g = labels[idx[0]];
  return idx.every(i => labels[i] === g) && labels.filter(l => l === g).length === idx.length;
}

function solveHouseholds(clues: Clue[], out: Domains): number {
  FACES.forEach(f => out.set('household:' + f, new Set()));
  let count = 0;
  for (const p of ALL_PARTITIONS) {
    if (!clues.every(c => householdHolds(c, p))) continue;
    count++;
    FACES.forEach((f, i) => out.get('household:' + f)!.add(householdKey(p, i)));
  }
  return count;
}

// ---------- entry points ----------

export function analyse(clues: Clue[], wantCount = false): Result {
  const domains: Domains = new Map();
  const id = solveIdentity(clues, wantCount, domains);
  const dmg = solveDamage(clues, domains);
  const hh = solveHouseholds(clues, domains);
  return { count: id.count * dmg * hh, countCapped: id.capped, domains };
}

// Which clues a full solution breaks (empty = consistent).
export function violated(clues: Clue[], s: {
  nameFace: Record<string, string>; faceBird: Record<string, string>;
  damage: Record<string, string>; households: string[][];
}): string[] {
  const cals = calendars(clues);
  const get: Get = v => (v[0] === 'N' ? s.nameFace : s.faceBird)[v.slice(2)];
  const labels = FACES.map(f => s.households.findIndex(h => h.includes(f)));
  const dmg: Domains = new Map();
  solveDamage(clues, dmg);
  return clues.filter(c => {
    if (!idHolds(c, get, cals) || !householdHolds(c, labels)) return true;
    if ((c.kind === 'caused' || c.kind === 'causedByOwner') && !dmg.get('damage:' + c.item)!.has(s.damage[c.item])) return true;
    return false;
  }).map(c => c.id);
}
