// Search over every answer sheet consistent with the facts in clues.ts.
//
// Model: every reference ("lease:W. Zhao", "role:DM", "face:bob", "cause:7"...)
// names a person. `same` facts merge references into classes (union-find), so
// chains such as FITZ -> DM -> face behind the screen collapse into one variable
// whose value is a person. Constraints: one person per token in the lease, nick,
// initial, sticker and character spaces; rooms and vehicles are per-person
// attributes; `notTenant` keeps a person off the lease.
//
// Answers: lease line -> person (12), damage cause per moment (17), household
// per tenant (12), two closing questions. Search order: lease lines first, then
// classes that feed answers (causes, closing, vehicles), then everything else
// only checked for existence (one completion is enough), so auxiliary tokens
// never multiply the count. Households are not searched at all: from the
// vehicle facts we get fixed blocks plus "free" tenants, and the number of
// partitions is counted (or enumerated when small). A cause or closing answer
// that no fact mentions is a free factor (15 or 12 values).

import { LEASE, RESIDENTS, MOMENTS, type Fact } from './clues.ts';

export const PERSONS = [...RESIDENTS, 'cat', 'firefighter', 'wear'];
const NR = RESIDENTS.length;
const NP = PERSONS.length;
const PI = new Map<string, number>(PERSONS.map((p, i) => [p, i]));
const bit = (i: number) => 1 << i;
const RES = (1 << NR) - 1;
const ALL = (1 << NP) - 1;
const CAT = PI.get('cat')!, FIRE = PI.get('firefighter')!, WEAR = PI.get('wear')!;
const NL = LEASE.length;
export const CAUSE_VALUES = [...LEASE, 'guest', 'pet', 'wear'];

const SPACE: Record<string, { mask: number; inj: boolean }> = {
  face: { mask: ALL, inj: false },
  lease: { mask: RES, inj: true },
  nick: { mask: RES, inj: true },
  initial: { mask: RES, inj: true },
  sticker: { mask: RES, inj: true },
  character: { mask: RES, inj: true },
  role: { mask: RES, inj: false },
  cause: { mask: ALL, inj: false },
};
const INJ = Object.keys(SPACE).filter(s => SPACE[s].inj);
const CLOSING_KEYS = ['lessor', 'admitter'];

export type Restriction = { key: string; op: 'eq' | 'ne'; value: string };

// ---------------- model ----------------

type Cls = {
  refs: string[]; dom: number; inj: string[]; leaseIdx: number;
  notTenant: boolean; mustTenant: boolean;
  rooms: string[]; roomOnlyIn: number[]; vehicles: string[];
  eq: number[]; ne: number[];
  phase: number; free: boolean; relevant: boolean;
};

type Model = {
  cls: Cls[]; active: number[];
  leaseCls: number[]; causeCls: number[]; closingCls: number[];
  roomFacts: { c: number; room: string }[];
  roomOnly: { room: string; cs: number[] }[]; roomOnlyByRoom: Map<string, number>;
  veh: { c: number; v: string }[]; hasVeh: boolean;
  notTenant: number[]; mustTenant: number[];
  freeCauses: number; freeClosing: number;
  unsat: string | null;
};

function popcnt(x: number) { let c = 0; while (x) { x &= x - 1; c++; } return c; }
function ctz(x: number) { return 31 - Math.clz32(x & -x); }

function refSpace(r: string): [string, string] {
  const i = r.indexOf(':');
  const s = r.slice(0, i), t = r.slice(i + 1);
  if (!(s in SPACE)) throw new Error(`unknown space in reference "${r}"`);
  if (s === 'face' && !PI.has(t)) throw new Error(`unknown face "${t}"`);
  if (s === 'lease' && !LEASE.includes(t)) throw new Error(`unknown lease line "${t}"`);
  return [s, t];
}

function refsOf(f: Fact): string[] {
  switch (f.kind) {
    case 'same': return [f.a, f.b];
    case 'cause': return ['cause:' + f.m, f.who];
    case 'room': case 'notTenant': case 'vehicle': return [f.who];
    case 'roomOnly': return f.who;
  }
}

export function build(facts: Fact[], restr: Restriction[] = []): Model {
  const parent = new Map<string, string>();
  const add = (r: string) => { if (!parent.has(r)) { refSpace(r); parent.set(r, r); } };
  const find = (r: string): string => { let p = parent.get(r)!; while (p !== parent.get(p)) p = parent.get(p)!; parent.set(r, p); return p; };
  const union = (a: string, b: string) => { add(a); add(b); const x = find(a), y = find(b); if (x !== y) parent.set(x, y); };
  for (const l of LEASE) add('lease:' + l);
  for (const m of MOMENTS) add('cause:' + m);
  for (const k of CLOSING_KEYS) add('role:' + k);
  for (const f of facts) {
    refsOf(f).forEach(add);
    if (f.kind === 'same') union(f.a, f.b);
    if (f.kind === 'cause') union('cause:' + f.m, f.who);
  }
  const rootIdx = new Map<string, number>();
  const cls: Cls[] = [];
  for (const r of parent.keys()) {
    const root = find(r);
    let i = rootIdx.get(root);
    if (i === undefined) {
      i = cls.length; rootIdx.set(root, i);
      cls.push({ refs: [], dom: ALL, inj: [], leaseIdx: -1, notTenant: false, mustTenant: false, rooms: [],
        roomOnlyIn: [], vehicles: [], eq: [], ne: [], phase: 3, free: false, relevant: false });
    }
    cls[i].refs.push(r);
  }
  const C = (r: string) => rootIdx.get(find(r))!;
  const m: Model = {
    cls, active: [], leaseCls: LEASE.map(l => C('lease:' + l)), causeCls: MOMENTS.map(x => C('cause:' + x)),
    closingCls: CLOSING_KEYS.map(k => C('role:' + k)), roomFacts: [], roomOnly: [], roomOnlyByRoom: new Map(),
    veh: [], hasVeh: false, notTenant: [], mustTenant: [], freeCauses: 0, freeClosing: 0, unsat: null,
  };
  const fail = (why: string) => { if (!m.unsat) m.unsat = why; };

  for (const c of cls) {
    const seen = new Map<string, string>();
    for (const r of c.refs) {
      const [s, t] = refSpace(r);
      c.dom &= SPACE[s].mask;
      if (s === 'face') c.dom &= bit(PI.get(t)!);
      if (SPACE[s].inj) {
        if (seen.has(s) && seen.get(s) !== t) fail(`${s} tokens ${seen.get(s)} and ${t} are made the same person`);
        seen.set(s, t);
        if (!c.inj.includes(s)) c.inj.push(s);
      }
      if (s === 'lease') c.leaseIdx = LEASE.indexOf(t);
    }
    if (!c.dom) fail(`no person fits ${c.refs.join(' = ')}`);
  }
  for (const i of m.closingCls) { cls[i].mustTenant = true; cls[i].relevant = true; }
  for (const i of m.causeCls) cls[i].relevant = true;

  for (const f of facts) {
    if (f.kind === 'notTenant') { cls[C(f.who)].notTenant = true; }
    if (f.kind === 'room') {
      const c = cls[C(f.who)];
      if (c.rooms.length && !c.rooms.includes(f.room)) fail(`${f.who} given two rooms`);
      if (!c.rooms.includes(f.room)) c.rooms.push(f.room);
      m.roomFacts.push({ c: C(f.who), room: f.room });
    }
    if (f.kind === 'roomOnly') {
      if (m.roomOnlyByRoom.has(f.room)) fail(`two roomOnly facts for ${f.room}`);
      const k = m.roomOnly.length;
      const cs = f.who.map(C);
      m.roomOnly.push({ room: f.room, cs }); m.roomOnlyByRoom.set(f.room, k);
      for (const x of new Set(cs)) cls[x].roomOnlyIn.push(k);
    }
    if (f.kind === 'vehicle') {
      const c = cls[C(f.who)];
      if (c.vehicles.length && !c.vehicles.includes(f.vehicle)) fail(`${f.who} in two vehicles`);
      if (!c.vehicles.includes(f.vehicle)) c.vehicles.push(f.vehicle);
      c.relevant = true;
      m.veh.push({ c: C(f.who), v: f.vehicle }); m.hasVeh = true;
    }
  }

  // Free = an answer class no fact touches.
  const touched = (i: number) => cls[i].refs.length > 1 || cls[i].notTenant || cls[i].rooms.length > 0 ||
    cls[i].vehicles.length > 0 || cls[i].roomOnlyIn.length > 0;
  for (const i of m.causeCls) if (!touched(i)) { cls[i].free = true; m.freeCauses++; }
  for (const i of m.closingCls) if (!touched(i)) { cls[i].free = true; m.freeClosing++; }

  // Restrictions (queries). Free classes are checked here directly.
  const freeAllowed = new Map<number, Set<string>>();
  for (const r of restr) {
    const [kind, name] = splitKey(r.key);
    if (kind === 'lease') {
      const c = cls[m.leaseCls[LEASE.indexOf(name)]];
      const b = bit(PI.get(r.value)!);
      c.dom = r.op === 'eq' ? c.dom & b : c.dom & ~b;
      if (!c.dom) fail('restriction empties a lease line');
      continue;
    }
    if (kind !== 'cause' && kind !== 'closing') continue; // households: leaf predicate only
    const ci = kind === 'cause' ? m.causeCls[MOMENTS.indexOf(name)] : m.closingCls[CLOSING_KEYS.indexOf(name)];
    const c = cls[ci];
    if (c.free) {
      if (!freeAllowed.has(ci)) freeAllowed.set(ci, new Set(kind === 'cause' ? CAUSE_VALUES : LEASE));
      const s = freeAllowed.get(ci)!;
      if (r.op === 'eq') { const keep = s.has(r.value); s.clear(); if (keep) s.add(r.value); } else s.delete(r.value);
      if (!s.size) fail('restriction on an unconstrained answer has no value left');
      continue;
    }
    c.relevant = true;
    if (r.value === 'pet' || r.value === 'wear') {
      const b = bit(r.value === 'pet' ? CAT : WEAR);
      c.dom = r.op === 'eq' ? c.dom & b : c.dom & ~b;
    } else if (r.value === 'guest') {
      if (r.op === 'eq') { c.dom &= RES | bit(FIRE); c.notTenant = true; }
      else { c.dom &= ~bit(FIRE); c.mustTenant = true; }
    } else {
      const li = m.leaseCls[LEASE.indexOf(r.value)];
      if (li === undefined) { fail('bad value'); continue; }
      if (r.op === 'eq') { if (li !== ci) { c.eq.push(li); cls[li].eq.push(ci); } }
      else { if (li === ci) fail('ne on same class'); c.ne.push(li); cls[li].ne.push(ci); }
    }
    if (!c.dom) fail('restriction empties an answer');
  }

  cls.forEach((c, i) => {
    if (c.notTenant) { m.notTenant.push(i); if (c.leaseIdx >= 0) fail(`${c.refs.join('=')} is on the lease and not on it`); }
    if (c.mustTenant) m.mustTenant.push(i);
    if (c.free) return;
    m.active.push(i);
    c.phase = popcnt(c.dom) === 1 ? 0 : c.leaseIdx >= 0 ? 1 : (c.relevant || c.mustTenant || c.eq.length || c.ne.length) ? 2 : 3;
  });
  return m;
}

function splitKey(k: string): [string, string] {
  const i = k.indexOf(':');
  if (i < 0) throw new Error(`answer key "${k}" needs a "kind:name" form`);
  return [k.slice(0, i), k.slice(i + 1)];
}

// ---------------- search ----------------

const BUDGET = Symbol('budget');

type Sol = { lease: number[]; line: Int32Array; cause: (string | null)[]; closing: (string | null)[]; hh: Structure };

function run(m: Model, onLeaf: (s: Sol) => boolean, budget: number): void {
  const cls = m.cls;
  const A = new Int32Array(cls.length).fill(-1);
  const dom = new Int32Array(cls.length);
  cls.forEach((c, i) => { dom[i] = c.dom; });
  const used: Record<string, Int32Array> = {};
  for (const s of INJ) used[s] = new Int32Array(NP).fill(-1);
  const usedLease = used.lease;
  let nodes = 0;

  const consistent = (ci: number, f: number): boolean => {
    const c = cls[ci];
    for (const s of c.inj) { const u = used[s][f]; if (u >= 0 && u !== ci) return false; }
    if (c.leaseIdx >= 0) for (const t of m.notTenant) if (t !== ci && A[t] === f) return false;
    if (c.notTenant && f < NR && usedLease[f] >= 0 && usedLease[f] !== ci) return false;
    for (const r of c.rooms) {
      for (const rf of m.roomFacts) if (rf.c !== ci && A[rf.c] === f && rf.room !== r) return false;
      const k = m.roomOnlyByRoom.get(r);
      if (k !== undefined) {
        let all = true, hit = false;
        for (const x of m.roomOnly[k].cs) { const a = x === ci ? f : A[x]; if (a < 0) all = false; else if (a === f) hit = true; }
        if (all && !hit) return false;
      }
    }
    for (const k of c.roomOnlyIn) {
      const ro = m.roomOnly[k];
      let all = true, faces = 0;
      for (const x of ro.cs) { const a = x === ci ? f : A[x]; if (a < 0) { all = false; break; } faces |= bit(a); }
      if (all) for (const rf of m.roomFacts) {
        if (rf.room !== ro.room) continue;
        const a = rf.c === ci ? f : A[rf.c];
        if (a >= 0 && !(faces & bit(a))) return false;
      }
    }
    for (const v of c.vehicles) for (const vf of m.veh) if (vf.c !== ci && A[vf.c] === f && vf.v !== v) return false;
    for (const x of c.eq) if (A[x] >= 0 && A[x] !== f) return false;
    for (const x of c.ne) if (A[x] === f) return false;
    return true;
  };

  const fc = (): boolean => {
    for (const ci of m.active) {
      if (A[ci] >= 0) continue;
      let d = dom[ci], nd = 0;
      while (d) { const f = ctz(d); d &= d - 1; if (consistent(ci, f)) nd |= bit(f); }
      if (!nd) return false;
      dom[ci] = nd;
    }
    for (const t of m.mustTenant) {
      const f = A[t];
      if (f < 0 || f >= NR || usedLease[f] >= 0) continue;
      if (!m.leaseCls.some(lc => A[lc] < 0 && (dom[lc] & bit(f)))) return false;
    }
    return true;
  };

  const dfs = (maxPhase: number, done: () => boolean): boolean => {
    if (++nodes > budget) throw BUDGET;
    let best = -1, bp = 9, bc = 99;
    for (const ci of m.active) {
      if (A[ci] >= 0 || cls[ci].phase > maxPhase) continue;
      const p = cls[ci].phase, n = popcnt(dom[ci]);
      if (p < bp || (p === bp && n < bc)) { best = ci; bp = p; bc = n; }
    }
    if (best < 0) return done();
    const saved = dom.slice();
    let d = dom[best];
    while (d) {
      const f = ctz(d); d &= d - 1;
      if (!consistent(best, f)) continue;
      A[best] = f;
      for (const s of cls[best].inj) used[s][f] = best;
      const stop = fc() && dfs(maxPhase, done);
      A[best] = -1;
      for (const s of cls[best].inj) used[s][f] = -1;
      dom.set(saved);
      if (stop) return true;
    }
    return false;
  };

  const leaf = (): boolean => {
    for (const t of m.mustTenant) { const f = A[t]; if (f >= 0 && f < NR && usedLease[f] < 0) return false; }
    if (!dfs(3, () => true)) return false; // some completion of the auxiliary tokens exists
    return onLeaf(extract(m, A));
  };

  if (m.unsat) return;
  if (!fc()) return;
  dfs(2, leaf);
}

function extract(m: Model, A: Int32Array): Sol {
  const lease = m.leaseCls.map(c => A[c]);
  const line = new Int32Array(NP).fill(-1);
  lease.forEach((f, i) => { line[f] = i; });
  const personValue = (f: number) => f === CAT ? 'pet' : f === WEAR ? 'wear' : f === FIRE ? 'guest' : line[f] >= 0 ? LEASE[line[f]] : 'guest';
  const cause = m.causeCls.map(c => m.cls[c].free ? null : personValue(A[c]));
  const closing = m.closingCls.map(c => m.cls[c].free ? null : (line[A[c]] >= 0 ? LEASE[line[A[c]]] : '(not a tenant)'));
  let hh: Structure;
  if (!m.hasVeh) hh = { groups: [], free: LEASE.map((_, i) => i) };
  else {
    const g = new Map<string, Set<number>>();
    for (const vf of m.veh) {
      const li = line[A[vf.c]];
      if (li < 0) continue;
      if (!g.has(vf.v)) g.set(vf.v, new Set());
      g.get(vf.v)!.add(li);
    }
    const groups = [...g.values()].map(s => [...s].sort((a, b) => a - b));
    const placed = new Set(groups.flat());
    hh = { groups, free: LEASE.map((_, i) => i).filter(i => !placed.has(i)) };
  }
  return { lease, line, cause, closing, hh };
}

// ---------------- households ----------------

export type Structure = { groups: number[][]; free: number[] };

export const groupStr = (lines: number[]) => [...lines].sort((a, b) => a - b).map(i => LEASE[i]).join(' + ');
const parseGroup = (s: string) => s.split(' + ').map(x => LEASE.indexOf(x));

const BELL: bigint[] = [1n];
{
  // Bell triangle
  let row = [1n];
  for (let n = 1; n <= 14; n++) {
    const nr = [row[row.length - 1]];
    for (const x of row) nr.push(nr[nr.length - 1] + x);
    BELL.push(nr[0]); row = nr;
  }
}
function binom(n: number, k: number): bigint { let r = 1n; for (let i = 0; i < k; i++) r = r * BigInt(n - i) / BigInt(i + 1); return r; }

export function countPartitions(st: Structure): bigint {
  const u = st.free.length, V = BigInt(st.groups.length);
  let s = 0n;
  for (let k = 0; k <= u; k++) s += binom(u, k) * V ** BigInt(u - k) * BELL[k];
  return s;
}

function enumPartitions(st: Structure, cb: (blocks: number[][]) => void): void {
  const blocks = st.groups.map(g => [...g]);
  const rec = (i: number) => {
    if (i === st.free.length) { cb(blocks); return; }
    const x = st.free[i];
    for (const b of blocks) { b.push(x); rec(i + 1); b.pop(); }
    blocks.push([x]); rec(i + 1); blocks.pop();
  };
  rec(0);
}
const partitionStr = (blocks: number[][]) => blocks.map(groupStr).sort().join(' | ');

function canBe(st: Structure, L: number, S: number[]): boolean {
  if (!S.includes(L)) return false;
  const free = new Set(st.free);
  const g = st.groups.find(x => x.includes(L));
  if (g) return g.every(x => S.includes(x)) && S.every(x => g.includes(x) || free.has(x));
  const rest = S.filter(x => x !== L);
  if (rest.every(x => free.has(x))) return true;
  return st.groups.some(G => G.every(x => rest.includes(x)) && rest.every(x => G.includes(x) || free.has(x)));
}

export function examples(st: Structure, L: number, k: number): string[] {
  const out: string[] = [];
  const g = st.groups.find(x => x.includes(L));
  const others = st.free.filter(x => x !== L);
  const base = g ? [g] : [[L], ...st.groups.map(G => [...G, L])];
  for (const b of base) {
    out.push(groupStr(b));
    for (const x of others) { if (out.length >= k) break; out.push(groupStr([...b, x])); }
    if (out.length >= k) break;
  }
  return out.slice(0, k);
}

function canDiffer(st: Structure, L: number, S: number[]): boolean {
  return examples(st, L, 2).some(e => e !== groupStr(S));
}

function partitionAllowed(st: Structure, P: number[][]): boolean {
  const blockOf = new Int32Array(NL).fill(-1);
  P.forEach((b, i) => b.forEach(x => { blockOf[x] = i; }));
  if (blockOf.some(x => x < 0)) return false;
  const seen = new Set<number>();
  for (const G of st.groups) {
    const b = blockOf[G[0]];
    if (!G.every(x => blockOf[x] === b) || seen.has(b)) return false;
    seen.add(b);
  }
  return true;
}

// ---------------- queries ----------------

function restrOK(m: Model, s: Sol, restr: Restriction[]): boolean {
  for (const r of restr) {
    const [kind, name] = splitKey(r.key);
    let ok: boolean;
    if (kind === 'lease') ok = PERSONS[s.lease[LEASE.indexOf(name)]] === r.value;
    else if (kind === 'cause') { const v = s.cause[MOMENTS.indexOf(name)]; if (v === null) continue; ok = v === r.value; }
    else if (kind === 'closing') { const v = s.closing[CLOSING_KEYS.indexOf(name)]; if (v === null) continue; ok = v === r.value; }
    else if (kind === 'household') {
      const L = LEASE.indexOf(name), S = parseGroup(r.value);
      if (r.op === 'eq') { if (!canBe(s.hh, L, S)) return false; continue; }
      if (!canDiffer(s.hh, L, S)) return false; continue;
    } else if (kind === 'households') {
      if (!partitionAllowed(s.hh, r.value.split(' | ').map(parseGroup))) return false; continue;
    } else throw new Error('bad key ' + r.key);
    if (ok !== (r.op === 'eq')) return false;
  }
  return true;
}

// true / false, or 'unknown' if the node budget ran out.
// Restriction keys: lease:<line>, cause:<moment>, closing:<lessor|admitter>,
// household:<line> (value = "A + B" group), households:all (value = "A + B | C").
export function exists(facts: Fact[], restr: Restriction[], capture?: (s: Sol) => void, budget = 2_000_000): boolean | 'unknown' {
  const m = build(facts, restr);
  if (m.unsat) return false;
  let found = false;
  try {
    run(m, s => { if (!restrOK(m, s, restr)) return false; capture?.(s); found = true; return true; }, budget);
  } catch (e) { if (e === BUDGET) return 'unknown'; throw e; }
  return found;
}

// ---------------- full analysis ----------------

export type Analysis = {
  count: bigint; capped: boolean; approx: boolean; unsat: string | null;
  domains: Map<string, Set<string>>; // value '~...' = a description standing for many values
};

export const answerKeys = (): string[] => [
  ...LEASE.map(l => 'lease:' + l), ...MOMENTS.map(x => 'cause:' + x),
  ...LEASE.map(l => 'household:' + l), ...CLOSING_KEYS.map(k => 'closing:' + k),
];

const LAMBDA_CAP = 3000;     // lease assignments enumerated before falling back to queries
const ENUM_CAP = 5000;       // household partitions enumerated per lease assignment
const DOMAIN_CAP = 40;

export function analyse(facts: Fact[]): Analysis {
  const m = build(facts);
  const domains = new Map<string, Set<string>>(answerKeys().map(k => [k, new Set<string>()]));
  const res: Analysis = { count: 0n, capped: false, approx: false, unsat: m.unsat, domains };
  if (m.unsat) return res;
  const freeFactor = 15n ** BigInt(m.freeCauses) * 12n ** BigInt(m.freeClosing);
  const addD = (k: string, v: string) => {
    const d = domains.get(k)!;
    if (d.size < DOMAIN_CAP) d.add(v); else d.add('~(more)');
  };

  let curKey = '', lambdas = 0;
  let bucket = new Map<string, { s: Sol; structs: Map<string, Structure> }>();
  const flush = () => {
    for (const { s, structs } of bucket.values()) {
      s.lease.forEach((f, i) => addD('lease:' + LEASE[i], PERSONS[f]));
      s.cause.forEach((v, i) => { if (v !== null) addD('cause:' + MOMENTS[i], v); });
      s.closing.forEach((v, i) => { if (v !== null) addD('closing:' + CLOSING_KEYS[i], v); });
      const sts = [...structs.values()];
      const counts = sts.map(countPartitions);
      let c: bigint;
      if (counts.every(x => x <= BigInt(ENUM_CAP))) {
        const seen = new Set<string>();
        for (const st of sts) enumPartitions(st, blocks => {
          const key = partitionStr(blocks);
          if (seen.has(key)) return;
          seen.add(key);
          for (const b of blocks) for (const x of b) addD('household:' + LEASE[x], groupStr(b));
        });
        c = BigInt(seen.size);
      } else {
        c = counts.reduce((a, b) => (a > b ? a : b));
        if (sts.length > 1) res.approx = true;
        for (const st of sts) for (let L = 0; L < NL; L++) {
          const g = st.groups.find(x => x.includes(L));
          addD('household:' + LEASE[L], g ? `~${groupStr(g)} (+ any of the ${st.free.length} unplaced tenants)` : '~unplaced: any household');
        }
      }
      res.count += c * freeFactor;
    }
    bucket = new Map();
  };

  try {
    run(m, s => {
      const key = s.lease.join(',');
      if (key !== curKey) {
        flush(); curKey = key;
        if (++lambdas > LAMBDA_CAP) { res.capped = true; bucket = new Map(); return true; }
      }
      const sig = [...s.cause, '|', ...s.closing].join(';');
      if (!bucket.has(sig)) bucket.set(sig, { s, structs: new Map() });
      bucket.get(sig)!.structs.set(JSON.stringify(s.hh), s.hh);
      return false;
    }, 50_000_000);
  } catch (e) { if (e === BUDGET) res.capped = true; else throw e; }
  flush();

  if (res.count > 0n) {
    m.causeCls.forEach((c, i) => { if (m.cls[c].free) CAUSE_VALUES.forEach(v => domains.get('cause:' + MOMENTS[i])!.add(v)); });
    m.closingCls.forEach((c, i) => { if (m.cls[c].free) LEASE.forEach(v => domains.get('closing:' + CLOSING_KEYS[i])!.add(v)); });
  }
  if (res.capped) queryDomains(facts, domains);
  return res;
}

// Exact per-value domains by existence queries (used when enumeration is capped).
function queryDomains(facts: Fact[], domains: Map<string, Set<string>>): void {
  const tryVals = (key: string, vals: string[]) => {
    const d = domains.get(key)!; d.clear();
    for (const v of vals) {
      const r = exists(facts, [{ key, op: 'eq', value: v }], undefined, 200_000);
      if (r === true) d.add(v); else if (r === 'unknown') d.add('?' + v);
    }
  };
  for (const l of LEASE) tryVals('lease:' + l, RESIDENTS);
  for (const x of MOMENTS) tryVals('cause:' + x, CAUSE_VALUES);
  for (const k of CLOSING_KEYS) tryVals('closing:' + k, LEASE);
  for (let L = 0; L < NL; L++) {
    const key = 'household:' + LEASE[L], d = domains.get(key)!; d.clear();
    let first = '';
    exists(facts, [], s => { first = examples(s.hh, L, 1)[0]; });
    if (!first) continue;
    d.add(first);
    exists(facts, [{ key, op: 'ne', value: first }], s => {
      const alt = examples(s.hh, L, 3).find(e => e !== first);
      if (alt) { d.add(alt); d.add('~(and possibly more)'); }
    }, 200_000);
  }
}

// Is `key` forced to `value` under these facts? ('unknown' if the budget ran out)
export function isForced(facts: Fact[], key: string, value: string): boolean | 'unknown' {
  const r = exists(facts, [{ key, op: 'ne', value }], undefined, 500_000);
  return r === 'unknown' ? r : !r;
}
