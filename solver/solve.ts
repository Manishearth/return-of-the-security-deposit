// Search over every answer sheet consistent with the facts in clues.ts (draft 4).
//
// Model: every reference ("lease:M. Zhao", "sticker:leaf", "face:shortest",
// "cause:7"...) names a person. `same` facts merge references into classes
// (union-find), so chains such as leaf -> MOSS -> shortest collapse into one
// variable whose value is a person. Constraints: one person per token in the
// lease, sticker, character and nick spaces; `notTenant` keeps a person off the
// lease; vehicles are per-person attributes.
//
// Answers (45): lease line -> face (12), damage cause per moment (17),
// household per tenant (12), four closing questions. Search order: lease lines
// first, then classes that feed answers (causes, closing roles, vehicle
// stickers, shed), then everything else only checked for existence, so
// auxiliary tokens never multiply the count. Households are not searched: the
// vehicle facts give fixed blocks, "stayers" (no boxes anywhere) and "free"
// tenants, and partitions are counted (or enumerated when small). An answer no
// fact touches is a free factor.

import { LEASE, RESIDENTS, MOMENTS, CLOSING_KEYS, type Fact } from './clues.ts';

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
export const NOT_TENANT = '(not a tenant)';
const NO_VEHICLE = '(no vehicle)';
const ROLE_CLOSING = ['lessor', 'admitter'];
const VERDICTS = ['Yes', 'No'];
const PAIRS = BigInt((NL * (NL - 1)) / 2);

const SPACE: Record<string, { mask: number; inj: boolean }> = {
  face: { mask: ALL, inj: false },
  lease: { mask: RES, inj: true },
  sticker: { mask: RES, inj: true },
  character: { mask: RES, inj: true },
  nick: { mask: RES, inj: true },
  role: { mask: RES, inj: false },
  cause: { mask: ALL, inj: false },
};
const INJ = Object.keys(SPACE).filter(s => SPACE[s].inj);

export type Restriction = { key: string; op: 'eq' | 'ne'; value: string };

// ---------------- model ----------------

type Cls = {
  refs: string[]; dom: number; inj: string[]; leaseIdx: number;
  notTenant: boolean; mustTenant: boolean; vehicles: string[];
  eq: number[]; ne: number[];
  phase: number; free: boolean; relevant: boolean;
};

type Model = {
  cls: Cls[]; active: number[];
  leaseCls: number[]; causeCls: number[]; roleCls: number[];
  shedCls: number[]; verdict: string | null;
  veh: { c: number; v: string }[]; hasVeh: boolean;
  notTenant: number[]; mustTenant: number[];
  freeCauses: number; freeRoles: number;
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
  if (s === 'cause' && !MOMENTS.includes(t)) throw new Error(`unknown moment "${t}"`);
  return [s, t];
}

function refsOf(f: Fact): string[] {
  switch (f.kind) {
    case 'same': return [f.a, f.b];
    case 'cause': return ['cause:' + f.m, f.who];
    case 'notTenant': case 'vehicle': case 'noBox': case 'shed': return [f.who];
    case 'verdict': return [];
  }
}

const splitKey = (k: string): [string, string] => {
  const i = k.indexOf(':');
  if (i < 0) throw new Error(`answer key "${k}" needs a "kind:name" form`);
  return [k.slice(0, i), k.slice(i + 1)];
};

export function build(facts: Fact[], restr: Restriction[] = []): Model {
  const parent = new Map<string, string>();
  const add = (r: string) => { if (!parent.has(r)) { refSpace(r); parent.set(r, r); } };
  const find = (r: string): string => { let p = parent.get(r)!; while (p !== parent.get(p)) p = parent.get(p)!; parent.set(r, p); return p; };
  const union = (a: string, b: string) => { add(a); add(b); const x = find(a), y = find(b); if (x !== y) parent.set(x, y); };
  for (const l of LEASE) add('lease:' + l);
  for (const m of MOMENTS) add('cause:' + m);
  for (const k of ROLE_CLOSING) add('role:' + k);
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
      cls.push({ refs: [], dom: ALL, inj: [], leaseIdx: -1, notTenant: false, mustTenant: false, vehicles: [],
        eq: [], ne: [], phase: 3, free: false, relevant: false });
    }
    cls[i].refs.push(r);
  }
  const C = (r: string) => rootIdx.get(find(r))!;
  const m: Model = {
    cls, active: [], leaseCls: LEASE.map(l => C('lease:' + l)), causeCls: MOMENTS.map(x => C('cause:' + x)),
    roleCls: ROLE_CLOSING.map(k => C('role:' + k)), shedCls: [], verdict: null,
    veh: [], hasVeh: false, notTenant: [], mustTenant: [], freeCauses: 0, freeRoles: 0, unsat: null,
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
  for (const i of m.roleCls) cls[i].relevant = true;
  for (const i of m.causeCls) cls[i].relevant = true;

  for (const f of facts) {
    if (f.kind === 'notTenant') cls[C(f.who)].notTenant = true;
    if (f.kind === 'vehicle' || f.kind === 'noBox') {
      const v = f.kind === 'vehicle' ? f.vehicle : NO_VEHICLE;
      const c = cls[C(f.who)];
      if (c.vehicles.length && !c.vehicles.includes(v)) fail(`${f.who} in two vehicles`);
      if (!c.vehicles.includes(v)) c.vehicles.push(v);
      c.relevant = true;
      m.veh.push({ c: C(f.who), v }); m.hasVeh = true;
    }
    if (f.kind === 'shed') { const i = C(f.who); cls[i].relevant = true; if (!m.shedCls.includes(i)) m.shedCls.push(i); }
    if (f.kind === 'verdict') {
      if (m.verdict !== null && m.verdict !== f.value) fail('two verdicts disagree');
      m.verdict = f.value;
    }
  }

  // Free = an answer class no fact touches.
  const touched = (i: number) => cls[i].refs.length > 1 || cls[i].notTenant || cls[i].vehicles.length > 0 || m.shedCls.includes(i);
  for (const i of m.causeCls) if (!touched(i)) { cls[i].free = true; m.freeCauses++; }
  for (const i of m.roleCls) if (!touched(i)) { cls[i].free = true; m.freeRoles++; }

  // Restrictions (queries). Lease and cause restrictions prune; the rest are leaf checks.
  for (const r of restr) {
    const [kind, name] = splitKey(r.key);
    if (kind === 'lease') {
      const c = cls[m.leaseCls[LEASE.indexOf(name)]];
      const b = bit(PI.get(r.value)!);
      c.dom = r.op === 'eq' ? c.dom & b : c.dom & ~b;
      if (!c.dom) fail('restriction empties a lease line');
      continue;
    }
    if (kind === 'closing' && name === 'notice' && m.verdict !== null) {
      if ((m.verdict === r.value) !== (r.op === 'eq')) fail('restriction contradicts the verdict');
      continue;
    }
    if (kind !== 'cause') continue;
    const ci = m.causeCls[MOMENTS.indexOf(name)];
    const c = cls[ci];
    if (c.free) {
      if (r.op === 'eq' && !CAUSE_VALUES.includes(r.value)) fail('bad cause value');
      continue; // a free cause can take any value; with one restriction it is always satisfiable
    }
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

// ---------------- search ----------------

const BUDGET = Symbol('budget');

export type Sol = { lease: number[]; line: Int32Array; cause: (string | null)[]; closing: Record<string, string | null>; hh: Structure };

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
  const tenantValue = (f: number) => (f >= 0 && line[f] >= 0 ? LEASE[line[f]] : NOT_TENANT);
  const cause = m.causeCls.map(c => m.cls[c].free ? null : personValue(A[c]));
  const closing: Record<string, string | null> = {};
  ROLE_CLOSING.forEach((k, i) => { const c = m.roleCls[i]; closing[k] = m.cls[c].free ? null : tenantValue(A[c]); });
  closing.notice = m.verdict;
  if (!m.shedCls.length) closing.shed = null;
  else {
    const ls = new Set<number>(); let outsider = false;
    for (const c of m.shedCls) { const l = line[A[c]]; if (l >= 0) ls.add(l); else outsider = true; }
    closing.shed = [...[...ls].sort((a, b) => a - b).map(i => LEASE[i]), ...(outsider ? [NOT_TENANT] : [])].join(' + ');
  }
  const vehOf = new Map<number, string>();
  for (const vf of m.veh) if (A[vf.c] >= 0) vehOf.set(A[vf.c], vf.v);
  const g = new Map<string, number[]>();
  const stay: number[] = [], free: number[] = [];
  lease.forEach((f, i) => {
    const v = vehOf.get(f);
    if (v === undefined) free.push(i);
    else if (v === NO_VEHICLE) stay.push(i);
    else { if (!g.has(v)) g.set(v, []); g.get(v)!.push(i); }
  });
  return { lease, line, cause, closing, hh: { groups: [...g.values()], stay, free } };
}

// ---------------- households ----------------
// groups: tenants leaving in one vehicle (fixed blocks, all different).
// stay:   tenants whose sticker is on no box: in no vehicle block.
// free:   tenants with no known vehicle: may join a vehicle block or not.

export type Structure = { groups: number[][]; stay: number[]; free: number[] };

export const groupStr = (lines: number[]) => [...lines].sort((a, b) => a - b).map(i => LEASE[i]).join(' + ');
const parseGroup = (s: string) => s.split(' + ').map(x => LEASE.indexOf(x));

const BELL: bigint[] = [1n];
{
  let row = [1n];
  for (let n = 1; n <= 14; n++) {
    const nr = [row[row.length - 1]];
    for (const x of row) nr.push(nr[nr.length - 1] + x);
    BELL.push(nr[0]); row = nr;
  }
}
function binom(n: number, k: number): bigint { let r = 1n; for (let i = 0; i < k; i++) r = r * BigInt(n - i) / BigInt(i + 1); return r; }

export function countPartitions(st: Structure): bigint {
  const u = st.free.length, g = BigInt(st.groups.length), s = st.stay.length;
  let r = 0n;
  for (let k = 0; k <= u; k++) r += binom(u, k) * g ** BigInt(u - k) * BELL[s + k];
  return r;
}

function enumPartitions(st: Structure, cb: (blocks: number[][]) => void): void {
  const blocks = st.groups.map(g => [...g]);
  const pool: number[] = [...st.stay];
  const partitionPool = () => {
    const pb: number[][] = [];
    const rec = (j: number) => {
      if (j === pool.length) { cb([...blocks, ...pb]); return; }
      for (const b of pb) { b.push(pool[j]); rec(j + 1); b.pop(); }
      pb.push([pool[j]]); rec(j + 1); pb.pop();
    };
    rec(0);
  };
  const placeFree = (i: number) => {
    if (i === st.free.length) { partitionPool(); return; }
    const x = st.free[i];
    for (const b of blocks) { b.push(x); placeFree(i + 1); b.pop(); }
    pool.push(x); placeFree(i + 1); pool.pop();
  };
  placeFree(0);
}
const partitionStr = (blocks: number[][]) => blocks.map(groupStr).sort().join(' | ');

function canBe(st: Structure, L: number, S: number[]): boolean {
  if (!S.includes(L)) return false;
  const free = new Set(st.free), stay = new Set(st.stay);
  const g = st.groups.find(x => x.includes(L));
  if (g) return g.every(x => S.includes(x)) && S.every(x => g.includes(x) || free.has(x));
  if (S.every(x => free.has(x) || stay.has(x))) return true; // a block of its own
  if (free.has(L)) return st.groups.some(G => G.every(x => S.includes(x)) && S.every(x => G.includes(x) || free.has(x)));
  return false;
}

export function examples(st: Structure, L: number, k: number): string[] {
  const out: string[] = [];
  const push = (b: number[]) => { const s = groupStr(b); if (!out.includes(s)) out.push(s); };
  const free = st.free.filter(x => x !== L), stay = st.stay.filter(x => x !== L);
  const g = st.groups.find(x => x.includes(L));
  const bases: [number[], number[]][] = g ? [[g, free]]
    : st.stay.includes(L) ? [[[L], [...free, ...stay]]]
    : [[[L], [...free, ...stay]], ...st.groups.map(G => [[...G, L], free] as [number[], number[]])];
  for (const [b, extra] of bases) {
    push(b);
    for (const x of extra) { if (out.length >= k) break; push([...b, x]); }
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
  const free = new Set(st.free);
  const seen = new Set<number>();
  for (const G of st.groups) {
    const b = blockOf[G[0]];
    if (!G.every(x => blockOf[x] === b) || seen.has(b)) return false;
    if (!P[b].every(x => G.includes(x) || free.has(x))) return false;
    seen.add(b);
  }
  return st.stay.every(x => !seen.has(blockOf[x]));
}

// ---------------- queries ----------------

function restrOK(s: Sol, restr: Restriction[]): boolean {
  for (const r of restr) {
    const [kind, name] = splitKey(r.key);
    let ok: boolean;
    if (kind === 'lease') ok = PERSONS[s.lease[LEASE.indexOf(name)]] === r.value;
    else if (kind === 'cause') { const v = s.cause[MOMENTS.indexOf(name)]; if (v === null) continue; ok = v === r.value; }
    else if (kind === 'closing') { const v = s.closing[name]; if (v === null) continue; ok = v === r.value; }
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
// Restriction keys: lease:<line>, cause:<moment>, closing:<lessor|admitter|notice|shed>,
// household:<line> (value = "A + B" group), households:all (value = "A + B | C").
export function exists(facts: Fact[], restr: Restriction[], capture?: (s: Sol) => void, budget = 2_000_000): boolean | 'unknown' {
  const m = build(facts, restr);
  if (m.unsat) return false;
  let found = false;
  try {
    run(m, s => { if (!restrOK(s, restr)) return false; capture?.(s); found = true; return true; }, budget);
  } catch (e) { if (e === BUDGET) return 'unknown'; throw e; }
  return found;
}

// Is `key` forced to `value` under these facts? ('unknown' if the budget ran out)
export function isForced(facts: Fact[], key: string, value: string): boolean | 'unknown' {
  const r = exists(facts, [{ key, op: 'ne', value }], undefined, 500_000);
  return r === 'unknown' ? r : !r;
}

export const answerKeys = (): string[] => [
  ...LEASE.map(l => 'lease:' + l), ...MOMENTS.map(x => 'cause:' + x),
  ...LEASE.map(l => 'household:' + l), ...CLOSING_KEYS.map(k => 'closing:' + k),
];

function witnessValue(s: Sol, key: string): string | null {
  const [kind, name] = splitKey(key);
  if (kind === 'lease') return PERSONS[s.lease[LEASE.indexOf(name)]];
  if (kind === 'cause') return s.cause[MOMENTS.indexOf(name)];
  if (kind === 'closing') return s.closing[name];
  return examples(s.hh, LEASE.indexOf(name), 1)[0];
}

// Which answers are forced, and to what. null if the facts are inconsistent.
export function forcedMap(facts: Fact[]): Map<string, string> | null {
  const box: { s: Sol | null } = { s: null };
  if (exists(facts, [], s => { box.s = s; }) !== true || !box.s) return null;
  const out = new Map<string, string>();
  for (const key of answerKeys()) {
    const v = witnessValue(box.s, key);
    if (v !== null && isForced(facts, key, v) === true) out.set(key, v);
  }
  return out;
}

// ---------------- full analysis ----------------

export type Analysis = {
  count: bigint; capped: boolean; approx: boolean; unsat: string | null;
  domains: Map<string, Set<string>>; // value '~...' = a description standing for many values
};

const LAMBDA_CAP = 20000;    // lease assignments enumerated before falling back to queries
const ENUM_CAP = 5000;       // household partitions enumerated per lease assignment
const DOMAIN_CAP = 40;

export function analyse(facts: Fact[]): Analysis {
  const m = build(facts);
  const domains = new Map<string, Set<string>>(answerKeys().map(k => [k, new Set<string>()]));
  const res: Analysis = { count: 0n, capped: false, approx: false, unsat: m.unsat, domains };
  if (m.unsat) return res;
  const freeFactor = 15n ** BigInt(m.freeCauses) * 12n ** BigInt(m.freeRoles) *
    (m.verdict === null ? 2n : 1n) * (m.shedCls.length ? 1n : PAIRS);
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
      for (const k of CLOSING_KEYS) { const v = s.closing[k]; if (v !== null) addD('closing:' + k, v); }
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
          addD('household:' + LEASE[L], g ? `~${groupStr(g)} (+ any of the ${st.free.length} unplaced tenants)` : '~unplaced: many households');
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
      const sig = [...s.cause, '|', ...CLOSING_KEYS.map(k => s.closing[k])].join(';');
      if (!bucket.has(sig)) bucket.set(sig, { s, structs: new Map() });
      bucket.get(sig)!.structs.set(JSON.stringify(s.hh), s.hh);
      return false;
    }, 50_000_000);
  } catch (e) { if (e === BUDGET) res.capped = true; else throw e; }
  flush();

  if (res.count > 0n) fillFree(m, domains);
  if (res.capped) queryDomains(facts, m, domains);
  return res;
}

function fillFree(m: Model, domains: Map<string, Set<string>>): void {
  m.causeCls.forEach((c, i) => { if (m.cls[c].free) CAUSE_VALUES.forEach(v => domains.get('cause:' + MOMENTS[i])!.add(v)); });
  m.roleCls.forEach((c, i) => { if (m.cls[c].free) LEASE.forEach(v => domains.get('closing:' + ROLE_CLOSING[i])!.add(v)); });
  if (m.verdict === null) VERDICTS.forEach(v => domains.get('closing:notice')!.add(v));
  if (!m.shedCls.length) domains.get('closing:shed')!.add('~any two tenants');
}

// Exact per-value domains by existence queries (used when enumeration is capped).
function queryDomains(facts: Fact[], m: Model, domains: Map<string, Set<string>>): void {
  const tryVals = (key: string, vals: string[]) => {
    const d = domains.get(key)!; d.clear();
    for (const v of vals) {
      const r = exists(facts, [{ key, op: 'eq', value: v }], undefined, 200_000);
      if (r === true) d.add(v); else if (r === 'unknown') d.add('?' + v);
    }
  };
  for (const l of LEASE) tryVals('lease:' + l, RESIDENTS);
  MOMENTS.forEach((x, i) => { if (!m.cls[m.causeCls[i]].free) tryVals('cause:' + x, CAUSE_VALUES); });
  ROLE_CLOSING.forEach((k, i) => { if (!m.cls[m.roleCls[i]].free) tryVals('closing:' + k, [...LEASE, NOT_TENANT]); });
  const witnessAlt = (key: string, first: string | null) => {
    const d = domains.get(key)!;
    if (first === null) return;
    d.clear(); d.add(first);
    exists(facts, [{ key, op: 'ne', value: first }], s => {
      const [kind, name] = splitKey(key);
      const alt = kind === 'household' ? examples(s.hh, LEASE.indexOf(name), 3).find(e => e !== first) : s.closing[name];
      if (alt && alt !== first) { d.add(alt); d.add('~(and possibly more)'); }
    }, 200_000);
  };
  let w: Sol | null = null;
  exists(facts, [], s => { w = s; });
  if (!w) return;
  const w0: Sol = w;
  if (m.shedCls.length) witnessAlt('closing:shed', w0.closing.shed);
  for (let L = 0; L < NL; L++) witnessAlt('household:' + LEASE[L], examples(w0.hh, L, 1)[0]);
}
