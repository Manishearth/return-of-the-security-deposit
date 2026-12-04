// Search over every answer sheet consistent with clues.ts + rules.ts (draft 5).
//
// Identity layer (searched): every reference ("lease:M. Zhao", "sticker:leaf",
// "face:shortest", "character:MOSS") names a face. `same` constraints merge
// references into classes (union-find). Lease, sticker, character and nick tokens
// are one face each; the lease is twelve of the thirteen faces; sticker owners are
// tenants. The search assigns lease classes first, then sticker classes, then
// checks the rest only for existence.
//
// Answer layer (derived per identity): given who is who, sections B to E follow
// directly, with any freedom left counted exactly:
//   B  causes: the lease line (or pet / guest) of each act's face.
//   C  Schedule C: rows = evidenced tenant pairs (13 blank rows; the rest of the
//      13 are free choices among unevidenced pairs); per row kind, outcome, ender
//      and method from the constraints, otherwise every option the form allows.
//   D  households from vehicles (see rules vehicle-leaves / no-belongings-stays).
//   E  lessor, admitter, and the two tenants with a row with the lessor.
// Answers are keyed:
//   A:<line>  B:<moment>  C<n>:exists|kind|outcome|ender|method (n = design row
//   1..13, i.e. that pair of lease lines)  Cpre:kind|outcome|ender|method
//   C:other  D:<line>  E:lessor|admitter|breach

import {
  FACES, LEASE, STICKERS, MOMENTS, KINDS, NO_SUCH, METHODS, VEHICLES, OBS, SOFT, INTENDED,
  type Con, type Soft,
} from './clues.ts';
import { RULES, literal } from './rules.ts';

export type Config = { moments: Set<string>; off: Set<string>; softOff: Set<string>; noSoft?: boolean };
export const fullConfig = (): Config => ({ moments: new Set(MOMENTS), off: new Set(), softOff: new Set() });

export function activeSoft(cfg: Config): Soft[] {
  if (cfg.noSoft) return [];
  return SOFT.filter(s => !cfg.softOff.has(s.id) && s.ms.every(m => m === 'cast' || cfg.moments.has(m)) &&
    (s.needs ?? []).every(r => !cfg.off.has(r)));
}

const NF = FACES.length;
const FI = new Map<string, number>(FACES.map((f, i) => [f, i]));
const ALLF = (1 << NF) - 1;
const NL = LEASE.length;
const INJ = ['lease', 'sticker', 'character', 'nick'];
const bit = (i: number) => 1 << i;
function popcnt(x: number) { let c = 0; while (x) { x &= x - 1; c++; } return c; }
function ctz(x: number) { return 31 - Math.clz32(x & -x); }
const BUDGET = Symbol('budget');

type Cls = { tokens: string[]; dom: number; spaces: string[]; lease: number; sticker: boolean; phase: number };
type P2 = [number, number];
export type Restr = { line: number; face: number; eq: boolean };

export type Model = {
  unsat: string | null;
  cls: Cls[];
  leaseCls: number[];
  stickerCls: number[];
  notTenant: number[];
  initials: { who: number; to: number; initials: string[] }[];
  parcels: { lease: number; holders: number[] }[];
  causes: (number | 'cat' | null)[];
  rels: P2[]; married: P2[]; declared: P2[]; ended: P2[]; continuing: P2[];
  endings: { who: number; to: number | null; method: string }[];
  noSuch: boolean;
  lessor: number[]; admitter: number[];
  owns: Map<string, number[]>; ownsAct: Map<string, string[]>;
  activities: { who: number; activity: string }[];
  inVehicle: { vehicle: string; obj: string }[];
  flags: Set<string>;
  calendar: { month: string; pairs: P2[] }[];
  photos: P2[];
};

function refsOf(c: Con): string[] {
  switch (c.c) {
    case 'same': case 'rel': case 'married': case 'declared': case 'ended': case 'continuing': case 'photo':
      return [c.a, c.b];
    case 'notTenant': case 'lessor': case 'admitter': case 'activity': case 'owns': return [c.who];
    case 'cause': return c.who === 'cat' ? [] : [c.who];
    case 'initials': return [c.who, c.to];
    case 'parcelFor': return ['lease:' + c.lease];
    case 'ending': return c.to ? [c.who, c.to] : [c.who];
    case 'given': return [c.who, c.to];
    case 'calendar': return [...c.pairs.flat(), ...c.crossed.flat()].map(s => 'sticker:' + s);
    default: return [];
  }
}

function checkRef(r: string) {
  const i = r.indexOf(':');
  const s = r.slice(0, i), t = r.slice(i + 1);
  if (s === 'face') { if (!FI.has(t)) throw new Error('unknown face ' + r); return; }
  if (s === 'lease') { if (!LEASE.includes(t)) throw new Error('unknown lease line ' + r); return; }
  if (s === 'sticker') { if (!STICKERS.includes(t)) throw new Error('unknown sticker ' + r); return; }
  if (s === 'character' || s === 'nick') return;
  throw new Error('bad reference ' + r);
}

export function build(cfg: Config, restr: Restr[] = []): Model {
  const obs = OBS.filter(o => cfg.moments.has(o.m));
  const cons: Con[] = [
    ...literal(obs),
    ...RULES.filter(r => !cfg.off.has(r.name)).flatMap(r => r.apply(obs)),
    ...activeSoft(cfg).flatMap(s => s.c),
  ];
  const parent = new Map<string, string>();
  const add = (r: string) => { if (!parent.has(r)) { checkRef(r); parent.set(r, r); } };
  const find = (r: string): string => { let p = parent.get(r)!; while (p !== parent.get(p)) p = parent.get(p)!; parent.set(r, p); return p; };
  const union = (a: string, b: string) => { add(a); add(b); const x = find(a), y = find(b); if (x !== y) parent.set(x, y); };
  FACES.forEach(f => add('face:' + f)); LEASE.forEach(l => add('lease:' + l)); STICKERS.forEach(s => add('sticker:' + s));
  for (const c of cons) { refsOf(c).forEach(add); if (c.c === 'same') union(c.a, c.b); }
  // A parcel's activity, when exactly one class does it, ties the line to that class.
  const parcels = cons.filter(c => c.c === 'parcelFor') as Extract<Con, { c: 'parcelFor' }>[];
  const acts = cons.filter(c => c.c === 'activity') as Extract<Con, { c: 'activity' }>[];
  for (let changed = true; changed;) {
    changed = false;
    for (const p of parcels) {
      const hs = new Set(acts.filter(a => a.activity === p.activity).map(a => find(a.who)));
      if (hs.size === 1) { const h = [...hs][0]; if (find('lease:' + p.lease) !== h) { union('lease:' + p.lease, h); changed = true; } }
    }
  }

  const rootIdx = new Map<string, number>();
  const cls: Cls[] = [];
  for (const r of parent.keys()) {
    const root = find(r);
    let i = rootIdx.get(root);
    if (i === undefined) { i = cls.length; rootIdx.set(root, i); cls.push({ tokens: [], dom: ALLF, spaces: [], lease: -1, sticker: false, phase: 3 }); }
    cls[i].tokens.push(r);
  }
  const C = (r: string) => rootIdx.get(find(r))!;
  let unsat: string | null = null;
  const fail = (s: string) => { if (!unsat) unsat = s; };
  for (const c of cls) {
    const seen = new Map<string, string>();
    for (const r of c.tokens) {
      const s = r.slice(0, r.indexOf(':')), t = r.slice(r.indexOf(':') + 1);
      if (s === 'face') c.dom &= bit(FI.get(t)!);
      if (INJ.includes(s)) {
        if (seen.has(s) && seen.get(s) !== t) fail(`${s} tokens ${seen.get(s)} and ${t} made the same person`);
        seen.set(s, t); if (!c.spaces.includes(s)) c.spaces.push(s);
      }
      if (s === 'lease') c.lease = LEASE.indexOf(t);
      if (s === 'sticker') c.sticker = true;
    }
    if (!c.dom) fail(`no face fits ${c.tokens.join(' = ')}`);
  }
  const m: Model = {
    unsat: null, cls, leaseCls: LEASE.map(l => C('lease:' + l)), stickerCls: [], notTenant: [], initials: [], parcels: [],
    causes: MOMENTS.map(() => null), rels: [], married: [], declared: [], ended: [], continuing: [], endings: [],
    noSuch: false, lessor: [], admitter: [], owns: new Map(), ownsAct: new Map(), activities: [], inVehicle: [],
    flags: new Set(), calendar: [], photos: [],
  };
  const pr = (a: string, b: string): P2 => [C(a), C(b)];
  for (const c of cons) {
    switch (c.c) {
      case 'notTenant': { const i = C(c.who); if (!m.notTenant.includes(i)) m.notTenant.push(i); if (cls[i].lease >= 0) fail('a lease line is not a tenant'); break; }
      case 'cause': {
        const mi = MOMENTS.indexOf(c.m); const v = c.who === 'cat' ? 'cat' as const : C(c.who);
        if (m.causes[mi] !== null && m.causes[mi] !== v) fail('two causes for ' + c.m);
        m.causes[mi] = v; break;
      }
      case 'initials': m.initials.push({ who: C(c.who), to: C(c.to), initials: c.initials }); break;
      case 'parcelFor': m.parcels.push({ lease: C('lease:' + c.lease), holders: acts.filter(a => a.activity === c.activity).map(a => C(a.who)) }); break;
      case 'activity': m.activities.push({ who: C(c.who), activity: c.activity }); break;
      case 'rel': m.rels.push(pr(c.a, c.b)); break;
      case 'married': m.married.push(pr(c.a, c.b)); break;
      case 'declared': m.declared.push(pr(c.a, c.b)); break;
      case 'ended': m.ended.push(pr(c.a, c.b)); break;
      case 'continuing': m.continuing.push(pr(c.a, c.b)); break;
      case 'ending': m.endings.push({ who: C(c.who), to: c.to ? C(c.to) : null, method: c.method }); break;
      case 'noSuch': m.noSuch = true; break;
      case 'lessor': m.lessor.push(C(c.who)); break;
      case 'admitter': m.admitter.push(C(c.who)); break;
      case 'owns': { const l = m.owns.get(c.obj) ?? []; l.push(C(c.who)); m.owns.set(c.obj, l); break; }
      case 'ownsByActivity': { const l = m.ownsAct.get(c.obj) ?? []; l.push(c.activity); m.ownsAct.set(c.obj, l); break; }
      case 'inVehicle': m.inVehicle.push({ vehicle: c.vehicle, obj: c.obj }); break;
      case 'flag': m.flags.add(c.name); break;
      case 'calendar': m.calendar.push({ month: c.month, pairs: c.pairs.map(([x, y]) => pr('sticker:' + x, 'sticker:' + y)) }); break;
      case 'photo': m.photos.push(pr(c.a, c.b)); break;
      default: break;
    }
  }
  // Singleton non-tenants are kept off the lease up front.
  let ntMask = 0;
  for (const t of m.notTenant) if (popcnt(cls[t].dom) === 1) ntMask |= cls[t].dom;
  for (const lc of m.leaseCls) cls[lc].dom &= ~ntMask;
  for (const r of restr) {
    const c = cls[m.leaseCls[r.line]];
    c.dom = r.eq ? c.dom & bit(r.face) : c.dom & ~bit(r.face);
  }
  cls.forEach((c, i) => {
    if (!c.dom) fail(`no face fits ${c.tokens.join(' = ')}`);
    if (c.sticker && c.lease < 0) m.stickerCls.push(i);
    c.phase = popcnt(c.dom) === 1 ? 0 : c.lease >= 0 ? 1 : c.sticker ? 2 : 3;
  });
  m.unsat = unsat;
  return m;
}

// ---------------- search ----------------

export function search(m: Model, onLeaf: (A: Int32Array) => boolean, budget: number, rng?: () => number): 'complete' | 'stopped' | 'budget' {
  if (m.unsat) return 'complete';
  const cls = m.cls, n = cls.length;
  const A = new Int32Array(n).fill(-1);
  const dom = Int32Array.from(cls.map(c => c.dom));
  const used: Record<string, Int32Array> = {};
  for (const s of INJ) used[s] = new Int32Array(NF).fill(-1);
  const isLease = cls.map(c => c.lease >= 0);
  let leaseDone = 0, nodes = 0;
  const vars = cls.map((_, i) => i);

  const consistent = (ci: number, f: number) => {
    for (const s of cls[ci].spaces) { const u = used[s][f]; if (u >= 0 && u !== ci) return false; }
    return true;
  };
  const fc = () => {
    for (const ci of vars) {
      if (A[ci] >= 0) continue;
      let d = dom[ci], nd = 0;
      while (d) { const f = ctz(d); d &= d - 1; if (consistent(ci, f)) nd |= bit(f); }
      if (!nd) return false;
      dom[ci] = nd;
    }
    return true;
  };
  const tenantMask = () => { let t = 0; for (const lc of m.leaseCls) t |= bit(A[lc]); return t; };
  const lineOfFace = () => { const l = new Int32Array(NF).fill(-1); m.leaseCls.forEach((lc, i) => { l[A[lc]] = i; }); return l; };
  const initialsOK = () => {
    const lo = lineOfFace();
    for (const ini of m.initials) {
      const a = A[ini.who], b = A[ini.to];
      if (a < 0 || b < 0) continue;
      if (lo[a] < 0 || lo[b] < 0) return false;
      const got = [LEASE[lo[a]][0], LEASE[lo[b]][0]].sort().join();
      if (got !== [...ini.initials].sort().join()) return false;
    }
    return true;
  };
  const leaseHook = () => {
    const tm = tenantMask();
    for (const t of m.notTenant) {
      if (A[t] >= 0) { if (tm & bit(A[t])) return false; }
      else { dom[t] &= ~tm; if (!dom[t]) return false; }
    }
    for (const ci of m.stickerCls) {
      if (A[ci] >= 0) { if (!(tm & bit(A[ci]))) return false; }
      else { dom[ci] &= tm; if (!dom[ci]) return false; }
    }
    return initialsOK() && fc();
  };
  const leafCheck = () => {
    if (!initialsOK()) return false;
    const lo = lineOfFace();
    for (const p of m.parcels) {
      if (!p.holders.length) continue;
      const f = A[p.lease];
      if (!p.holders.some(h => A[h] === f)) return false;
    }
    for (const t of m.notTenant) if (A[t] >= 0 && lo[A[t]] >= 0) return false;
    return true;
  };

  const dfs = (hooked: boolean, maxPhase: number, done: () => boolean): boolean => {
    if (++nodes > budget) throw BUDGET;
    if (!hooked && leaseDone === NL) {
      const saved = dom.slice();
      const r = leaseHook() && dfs(true, maxPhase, done);
      dom.set(saved);
      return r;
    }
    let best = -1, bp = 9, bc = 99;
    for (const ci of vars) {
      if (A[ci] >= 0 || cls[ci].phase > maxPhase) continue;
      const p = cls[ci].phase, c = popcnt(dom[ci]);
      if (p < bp || (p === bp && c < bc)) { best = ci; bp = p; bc = c; }
    }
    if (best < 0) return done();
    const saved = dom.slice();
    const vals: number[] = [];
    for (let d = dom[best]; d; d &= d - 1) vals.push(ctz(d));
    if (rng) for (let i = vals.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [vals[i], vals[j]] = [vals[j], vals[i]]; }
    for (const f of vals) {
      if (!consistent(best, f)) continue;
      A[best] = f; for (const s of cls[best].spaces) used[s][f] = best; if (isLease[best]) leaseDone++;
      dom[best] = bit(f);
      const stop = fc() && dfs(hooked, maxPhase, done);
      A[best] = -1; for (const s of cls[best].spaces) used[s][f] = -1; if (isLease[best]) leaseDone--;
      dom.set(saved);
      if (stop) return true;
    }
    return false;
  };
  const leaf = () => leafCheck() && dfs(true, 3, () => true) && onLeaf(A);
  try {
    if (!fc()) return 'complete';
    return dfs(false, 2, leaf) ? 'stopped' : 'complete';
  } catch (e) { if (e === BUDGET) return 'budget'; throw e; }
}

// ---------------- combinatorics ----------------

const BELL: bigint[] = [1n];
const S2: bigint[][] = [[1n]];
for (let n = 1; n <= 16; n++) {
  S2.push([]);
  for (let k = 0; k <= n; k++) S2[n][k] = (k === 0 ? 0n : (S2[n - 1][k - 1] ?? 0n)) + BigInt(k) * (S2[n - 1][k] ?? 0n);
  BELL.push(S2[n].reduce((a, b) => a + b, 0n));
}
function binom(n: number, k: number): bigint { if (k < 0 || k > n) return 0n; let r = 1n; for (let i = 0; i < k; i++) r = r * BigInt(n - i) / BigInt(i + 1); return r; }
function esp(vals: bigint[], k: number): bigint[] {
  const e: bigint[] = [1n]; for (let j = 1; j <= k; j++) e.push(0n);
  for (const v of vals) for (let j = k; j >= 1; j--) e[j] += e[j - 1] * v;
  return e;
}
// Divide the generating polynomial prod(1 + v x) by (1 + v x) for each v in `vals`.
function espRemove(e: bigint[], vals: bigint[]): bigint[] {
  let cur = e;
  for (const v of vals) {
    const nx: bigint[] = [cur[0]];
    for (let j = 1; j < cur.length; j++) nx.push(cur[j] - v * nx[j - 1]);
    cur = nx;
  }
  return cur;
}

// Section statistics of the most recent derived leaf (first valid branch), for the brute-force estimate.
export type Stats = { rowsN: bigint[]; kNeed: number; poolF: bigint[]; preN: bigint; breachN: number; lessorN: number; admitN: number };
export let lastStats: Stats | null = null;
export { BELL };

// ---------------- answer layer ----------------

export const lineStr = (ls: number[]) => [...ls].sort((a, b) => a - b).map(i => LEASE[i]).join(' + ');
export const pairLabel = (p: [string, string]) => `${p[0]} + ${p[1]}`;
const DASH = '—', NOROW = '(no row)';
const DOMCAP = 60;

export type LeafOut = { count: bigint; dom: Map<string, Set<string>>; leaseKey: string; intended: boolean };

export const answerKeys = (): string[] => [
  ...LEASE.map(l => 'A:' + l),
  ...MOMENTS.map(x => 'B:' + x),
  ...INTENDED.rows.flatMap((_, i) => ['exists', 'kind', 'outcome', 'ender', 'method'].map(p => `C${i + 1}:${p}`)),
  ...['kind', 'outcome', 'ender', 'method'].map(p => 'Cpre:' + p), 'C:other',
  ...LEASE.map(l => 'D:' + l),
  'E:lessor', 'E:admitter', 'E:breach',
];

// Intended value per key.
export const INTENDED_VALUES: Map<string, string> = (() => {
  const v = new Map<string, string>();
  for (const l of LEASE) v.set('A:' + l, INTENDED.lease[l]);
  for (const x of MOMENTS) v.set('B:' + x, INTENDED.cause[x]);
  INTENDED.rows.forEach((r, i) => {
    v.set(`C${i + 1}:exists`, 'yes'); v.set(`C${i + 1}:kind`, r.kind); v.set(`C${i + 1}:outcome`, r.outcome);
    v.set(`C${i + 1}:ender`, r.ender ?? DASH); v.set(`C${i + 1}:method`, r.method ?? DASH);
  });
  v.set('Cpre:kind', NO_SUCH); v.set('Cpre:outcome', DASH); v.set('Cpre:ender', DASH); v.set('Cpre:method', DASH);
  v.set('C:other', '(none)');
  const hh = INTENDED.households.map(g => g.map(l => LEASE.indexOf(l)));
  for (const g of hh) for (const l of g) v.set('D:' + LEASE[l], lineStr(g));
  v.set('E:lessor', INTENDED.closing.lessor); v.set('E:admitter', INTENDED.closing.admitter); v.set('E:breach', INTENDED.closing.breach);
  v.set('E:pair', INTENDED.closing.lessor + '|' + INTENDED.closing.breach);
  return v;
})();
const INTENDED_PARTITION = INTENDED.households.map(g => lineStr(g.map(l => LEASE.indexOf(l)))).sort().join(' | ');

type RD = { kinds: string[]; outs: string[]; enders: number[]; methods: string[]; n: bigint };

export function derive(m: Model, A: Int32Array): LeafOut | null {
  const F = (c: number) => A[c];
  const leaseFace = m.leaseCls.map(F);
  const lineOf = new Int32Array(NF).fill(-1);
  leaseFace.forEach((f, i) => { lineOf[f] = i; });
  const T = (f: number) => f >= 0 && lineOf[f] >= 0;
  const pk = (x: number, y: number) => (x < y ? x * 16 + y : y * 16 + x);
  const dom = new Map<string, Set<string>>();
  const add = (k: string, v: string) => { let s = dom.get(k); if (!s) { s = new Set(); dom.set(k, s); } s.add(v); };

  LEASE.forEach((l, i) => add('A:' + l, FACES[leaseFace[i]]));
  MOMENTS.forEach((x, i) => {
    const c = m.causes[i];
    if (c === null) { for (const l of LEASE) add('B:' + x, l); add('B:' + x, 'pet'); add('B:' + x, 'guest'); add('B:' + x, 'fair wear and tear'); return; }
    if (c === 'cat') { add('B:' + x, 'pet'); return; }
    const f = F(c); add('B:' + x, T(f) ? LEASE[lineOf[f]] : 'guest');
  });

  // ---- C ----
  const Ev = new Set<number>();
  const S = () => new Set<number>();
  const marriedS = S(), declaredS = S(), endedS = S(), contS = S();
  const addPairs = (list: P2[], set?: Set<number>) => {
    for (const [a, b] of list) {
      const fa = F(a), fb = F(b);
      if (fa === fb || !T(fa) || !T(fb)) continue;
      const k = pk(fa, fb); Ev.add(k); set?.add(k);
    }
  };
  addPairs(m.rels); addPairs(m.married, marriedS); addPairs(m.declared, declaredS);
  addPairs(m.ended, endedS); addPairs(m.continuing, contS);
  const onCal = S(), nextS = S(), earlierS = S();
  let hasNext = false;
  for (const p of m.calendar) {
    if (p.month === 'next') hasNext = true;
    for (const [a, b] of p.pairs) { const k = pk(F(a), F(b)); onCal.add(k); (p.month === 'next' ? nextS : earlierS).add(k); }
  }
  const photoS = S();
  for (const [a, b] of m.photos) photoS.add(pk(F(a), F(b)));
  const targeted: { k: number; who: number; method: string }[] = [];
  const untargeted: { who: number; method: string }[] = [];
  for (const e of m.endings) {
    const w = F(e.who);
    if (!T(w)) continue;
    if (e.to === null) { untargeted.push({ who: w, method: e.method }); continue; }
    const t = F(e.to);
    if (!T(t) || t === w) continue;
    const k = pk(w, t); Ev.add(k); targeted.push({ k, who: w, method: e.method });
  }
  const iB = LEASE.indexOf(INTENDED.prePair[0]), iJ = LEASE.indexOf(INTENDED.prePair[1]);
  const P = pk(leaseFace[iB], leaseFace[iJ]);
  const preReal = Ev.has(P);
  if (preReal && m.noSuch) return null;
  const rowKeys = [...Ev].filter(k => k !== P);
  if (rowKeys.length > 13) return null;
  const kNeed = 13 - rowKeys.length;
  const fl = m.flags;
  const kindsOf = (k: number) => {
    let ks = new Set(KINDS);
    if (marriedS.has(k)) ks = new Set(['married']);
    else if (fl.has('noOtherPhotos') && !photoS.has(k)) ks.delete('married');
    if (declaredS.has(k)) ks.delete('undeclared');
    if (fl.has('neverOnCalendar') && !onCal.has(k)) ks = ks.has('undeclared') ? new Set(['undeclared']) : new Set();
    return ks;
  };
  const outsOf = (k: number) => {
    const os = new Set(['continuing', 'ended']);
    if (endedS.has(k)) os.delete('continuing');
    if (contS.has(k)) os.delete('ended');
    if (fl.has('absentNextMonth') && hasNext && earlierS.has(k) && !nextS.has(k)) os.delete('continuing');
    return os;
  };
  const rd = (k: number, end: { who: number; method: string } | undefined): RD | null => {
    const ks = kindsOf(k), os = outsOf(k);
    if (end) os.delete('continuing');
    if (!ks.size || !os.size) return null;
    const enders = end ? [end.who] : [k >> 4, k & 15];
    const methods = end ? [end.method] : METHODS;
    const n = BigInt(ks.size) * ((os.has('continuing') ? 1n : 0n) + (os.has('ended') ? BigInt(enders.length * methods.length) : 0n));
    return { kinds: [...ks], outs: [...os], enders, methods, n };
  };
  const baseEnd = new Map<number, { who: number; method: string }>();
  for (const t of targeted) {
    const prev = baseEnd.get(t.k);
    if (prev && (prev.who !== t.who || prev.method !== t.method)) return null;
    baseEnd.set(t.k, { who: t.who, method: t.method });
  }
  // Untargeted acts: each ends one of the actor's evidenced, endable rows.
  const branches: Map<number, { who: number; method: string }>[] = [];
  const candRows = preReal ? [...rowKeys, P] : rowKeys;
  const branch = (i: number, ends: Map<number, { who: number; method: string }>) => {
    if (i === untargeted.length) { branches.push(new Map(ends)); return; }
    const u = untargeted[i];
    for (const k of candRows) {
      if ((k >> 4) !== u.who && (k & 15) !== u.who) continue;
      if (ends.has(k) || !outsOf(k).has('ended')) continue;
      ends.set(k, u); branch(i + 1, ends); ends.delete(k);
    }
  };
  branch(0, baseEnd);

  const tenants: number[] = [];
  for (let f = 0; f < NF; f++) if (T(f)) tenants.push(f);
  const pool: number[] = [];
  const evSet = new Set(rowKeys);
  for (let i = 0; i < tenants.length; i++) for (let j = i + 1; j < tenants.length; j++) {
    const k = pk(tenants[i], tenants[j]);
    if (k !== P && !evSet.has(k)) pool.push(k);
  }
  const poolF = new Map<number, bigint>();
  for (const k of pool) poolF.set(k, rd(k, undefined)?.n ?? 0n);
  const poolSet = new Set(pool);

  // ---- E candidates ----
  const cands = (list: number[]) => {
    if (!list.length) return tenants;
    const fs = new Set(list.map(F));
    return [...fs].filter(T);
  };
  const lessorC = cands(m.lessor), admitC = cands(m.admitter);
  if (!lessorC.length || !admitC.length) return null;

  // ---- D ----
  const D = households(m, A, F, T, lineOf);
  if (!D) return null;

  // ---- per branch counting ----
  const L = (f: number) => LEASE[lineOf[f]];
  const intendedPairs = INTENDED.rows.map(r => pk(leaseFace[LEASE.indexOf(r.pair[0])], leaseFace[LEASE.indexOf(r.pair[1])]));
  const intendedSet = new Set(intendedPairs);
  let total = 0n;
  let anyBranch = false;
  for (const ends of branches) {
    const rows = new Map<number, RD>();
    let ok = true;
    for (const k of rowKeys) { const r = rd(k, ends.get(k)); if (!r) { ok = false; break; } rows.set(k, r); }
    if (!ok) continue;
    let prod = 1n; for (const r of rows.values()) prod *= r.n;
    type PreOpt = { n: bigint; real: boolean; rd: RD | null };
    const preOpts: PreOpt[] = [];
    if (preReal) { const r = rd(P, ends.get(P)); if (!r) continue; preOpts.push({ n: r.n, real: true, rd: r }); }
    else {
      preOpts.push({ n: 1n, real: false, rd: null });
      if (!m.noSuch) { const r = rd(P, undefined); if (r) preOpts.push({ n: r.n, real: true, rd: r }); }
    }
    let bTotal = 0n;
    const lessorOK: string[] = [], breachVals: string[] = [], pairVals: string[] = [];
    const eAll = esp(pool.map(k => poolF.get(k)!), kNeed);
    let breachN = 0;
    for (const Lf of lessorC) {
      let bestBreach = 0;
      const known: number[] = [];
      for (const k of rowKeys) { if ((k >> 4) === Lf) known.push(k & 15); else if ((k & 15) === Lf) known.push(k >> 4); }
      const UL: bigint[] = [];
      for (const k of pool) if ((k >> 4) === Lf || (k & 15) === Lf) UL.push(poolF.get(k)!);
      const eL = esp(UL, Math.min(2, kNeed)), eN = espRemove(eAll, UL);
      let nc = 0n;
      for (const o of preOpts) {
        const touch = o.real && ((P >> 4) === Lf || (P & 15) === Lf);
        for (let j = 0; j <= Math.min(2, kNeed); j++) {
          if (known.length + (touch ? 1 : 0) + j !== 2) continue;
          const ways = eL[j] * eN[kNeed - j];
          if (!ways) continue;
          nc += prod * o.n * ways;
          const ps = [...known.map(f => lineOf[f]), ...(touch ? [lineOf[(P >> 4) === Lf ? P & 15 : P >> 4]] : [])];
          const b = j === 0 ? lineStr(ps) : `~${ps.length ? lineStr(ps) + ' + ' : ''}any ${j} of ${UL.length} unevidenced partners`;
          breachVals.push(b); pairVals.push(L(Lf) + '|' + b);
          bestBreach = Math.max(bestBreach, j === 0 ? 1 : Number(binom(UL.length, j)));
        }
      }
      breachN += bestBreach;
      if (nc > 0n) { lessorOK.push(L(Lf)); bTotal += nc; }
    }
    if (bTotal === 0n) continue;
    if (!anyBranch) {
      let preN = 0n; for (const o of preOpts) preN += o.n;
      lastStats = { rowsN: [...rows.values()].map(r => r.n), kNeed, poolF: pool.map(k => poolF.get(k)!), preN, breachN, lessorN: lessorOK.length, admitN: admitC.length };
    }
    anyBranch = true;
    total += bTotal;
    lessorOK.forEach(v => add('E:lessor', v));
    breachVals.forEach(v => add('E:breach', v));
    pairVals.forEach(v => add('E:pair', v));
    // C domains
    const addRow = (key: string, r: RD) => {
      r.kinds.forEach(v => add(key + ':kind', v));
      r.outs.forEach(v => add(key + ':outcome', v));
      if (r.outs.includes('continuing')) { add(key + ':ender', DASH); add(key + ':method', DASH); }
      if (r.outs.includes('ended')) { r.enders.forEach(f => add(key + ':ender', L(f))); r.methods.forEach(v => add(key + ':method', v)); }
    };
    intendedPairs.forEach((k, i) => {
      const key = `C${i + 1}`;
      if (rows.has(k)) { add(key + ':exists', 'yes'); addRow(key, rows.get(k)!); return; }
      if (kNeed > 0 && poolSet.has(k) && poolF.get(k)! > 0n) {
        add(key + ':exists', 'yes'); add(key + ':exists', 'no'); addRow(key, rd(k, undefined)!);
        if (kNeed < pool.length) for (const p of ['kind', 'outcome', 'ender', 'method']) add(`${key}:${p}`, NOROW);
        return;
      }
      add(key + ':exists', 'no'); for (const p of ['kind', 'outcome', 'ender', 'method']) add(`${key}:${p}`, NOROW);
    });
    for (const o of preOpts) {
      if (!o.real) { add('Cpre:kind', NO_SUCH); for (const p of ['outcome', 'ender', 'method']) add('Cpre:' + p, DASH); }
      else addRow('Cpre', o.rd!);
    }
    const extra = rowKeys.filter(k => !intendedSet.has(k));
    extra.forEach(k => add('C:other', `${L(k >> 4)} + ${L(k & 15)}`));
    if (kNeed > 0) {
      add('C:other', `~any ${kNeed} of ${pool.length} unevidenced pairs`);
      if (!extra.length && pool.filter(k => intendedSet.has(k)).length >= kNeed) add('C:other', '(none)');
    } else if (!extra.length) add('C:other', '(none)');
  }
  if (!anyBranch) return null;

  for (const f of admitC) add('E:admitter', L(f));
  for (const [k, vs] of D.dom) for (const v of vs) add(k, v);
  const count = total * BigInt(admitC.length) * D.count;

  // Intended check (per key, plus the lessor/breach pairing and the partition).
  let intended = true;
  for (const [k, v] of INTENDED_VALUES) {
    if (k.startsWith('D:') || k === 'E:breach' || k === 'E:lessor') continue;
    const d = dom.get(k);
    if (!d || !(d.has(v) || [...d].some(x => x.startsWith('~')))) { intended = false; break; }
  }
  if (intended) intended = D.partitionOK;
  return { count, dom, leaseKey: leaseFace.join(','), intended };
}

function households(m: Model, A: Int32Array, F: (c: number) => number, T: (f: number) => boolean, lineOf: Int32Array):
  { count: bigint; dom: Map<string, Set<string>>; partitionOK: boolean } | null {
  const dom = new Map<string, Set<string>>();
  const add = (k: string, v: string) => { let s = dom.get(k); if (!s) { s = new Set(); dom.set(k, s); } s.add(v); };
  const tenants: number[] = [];
  for (let f = 0; f < NF; f++) if (T(f)) tenants.push(f);
  const vehLeaves = m.flags.has('vehLeaves'), stays = m.flags.has('staysWithout');
  if (!vehLeaves && !stays) {
    tenants.forEach(f => add('D:' + LEASE[lineOf[f]], '~any household'));
    return { count: BELL[tenants.length], dom, partitionOK: true };
  }
  const owners = (obj: string) => {
    const out = new Set<number>();
    for (const c of m.owns.get(obj) ?? []) out.add(F(c));
    for (const act of m.ownsAct.get(obj) ?? []) for (const a of m.activities) if (a.activity === act) out.add(F(a.who));
    return [...out].filter(T);
  };
  const vehOf = new Map<number, string>();
  const hasBel = new Set<number>();
  for (const iv of m.inVehicle) for (const f of owners(iv.obj)) {
    hasBel.add(f);
    if (vehLeaves) { const p = vehOf.get(f); if (p && p !== iv.vehicle) return null; vehOf.set(f, iv.vehicle); }
  }
  const SLOTS = [...VEHICLES, 'stay'];
  const fixed = new Map<string, number[]>(SLOTS.map(s => [s, []]));
  const free: number[] = [];
  for (const f of tenants) {
    if (vehLeaves && vehOf.has(f)) fixed.get(vehOf.get(f)!)!.push(f);
    else if (stays && !hasBel.has(f)) fixed.get('stay')!.push(f);
    else free.push(f);
  }
  const ln = (fs: number[]) => lineStr(fs.map(f => lineOf[f]));
  const partitions = new Set<string>();
  const record = (blocks: number[][]) => {
    const bs = blocks.filter(b => b.length);
    partitions.add(bs.map(ln).sort().join(' | '));
    for (const b of bs) for (const f of b) add('D:' + LEASE[lineOf[f]], ln(b));
  };
  const intendedOK = (blocks: number[][]) => {
    // fixed blocks must each lie inside one intended household and not be merged wrongly
    const ip = INTENDED.households.map(g => new Set(g));
    for (const b of blocks) {
      if (!b.length) continue;
      const names = b.map(f => LEASE[lineOf[f]]);
      const g = ip.find(s => s.has(names[0]));
      if (!g || !names.every(x => g.has(x))) return false;
    }
    return true;
  };
  let count: bigint;
  let partitionOK: boolean;
  if (vehLeaves) {
    if (free.length <= 5) {
      const slots = SLOTS.map(s => [...fixed.get(s)!]);
      const rec = (i: number) => {
        if (i === free.length) { record(slots); return; }
        for (const s of slots) { s.push(free[i]); rec(i + 1); s.pop(); }
      };
      rec(0);
      count = BigInt(partitions.size);
      partitionOK = partitions.has(INTENDED_PARTITION);
    } else {
      const K = SLOTS.filter(s => fixed.get(s)!.length).length, Emp = SLOTS.length - K, u = free.length;
      count = 0n;
      for (let s = 0; s <= u; s++) {
        let inner = 0n; for (let j = 0; j <= Math.min(s, Emp); j++) inner += S2[s][j];
        count += binom(u, s) * BigInt(K) ** BigInt(u - s) * inner;
      }
      for (const s of SLOTS) for (const f of fixed.get(s)!) add('D:' + LEASE[lineOf[f]], `~${ln(fixed.get(s)!)} (+ any of ${u} unplaced)`);
      for (const f of free) add('D:' + LEASE[lineOf[f]], '~unplaced');
      partitionOK = intendedOK(SLOTS.map(s => fixed.get(s)!));
    }
  } else {
    // stays only: tenants without belongings share the house; the rest are unconstrained
    const stay = fixed.get('stay')!;
    const items = free.length;
    if (items <= 6) {
      const blocks: number[][] = stay.length ? [[...stay]] : [];
      const rec = (i: number) => {
        if (i === free.length) { record(blocks); return; }
        for (const b of blocks) { b.push(free[i]); rec(i + 1); b.pop(); }
        blocks.push([free[i]]); rec(i + 1); blocks.pop();
      };
      rec(0);
      count = BigInt(partitions.size);
      partitionOK = partitions.has(INTENDED_PARTITION);
    } else {
      count = BELL[items + (stay.length ? 1 : 0)];
      for (const f of stay) add('D:' + LEASE[lineOf[f]], `~${ln(stay)} (+ any of ${items} others)`);
      for (const f of free) add('D:' + LEASE[lineOf[f]], '~unplaced');
      partitionOK = intendedOK([stay]);
    }
  }
  return { count, dom, partitionOK };
}

// ---------------- analysis ----------------

export type Analysis = {
  count: bigint; approx: boolean; capped: boolean; unsat: string | null; leaves: number;
  domains: Map<string, Set<string>>; intended: boolean; proven: Set<string>;
};

function mergeInto(domains: Map<string, Set<string>>, d: Map<string, Set<string>>) {
  for (const [k, vs] of d) {
    let s = domains.get(k);
    if (!s) { s = new Set(); domains.set(k, s); }
    for (const v of vs) { if (s.size >= DOMCAP) { s.add('~(more)'); break; } s.add(v); }
  }
}
const sigOf = (o: LeafOut) => [...o.dom].map(([k, v]) => k + '=' + [...v].sort().join('/')).sort().join(';') + '#' + o.count;

function mulberry(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export type Opts = { leafCap?: number; budget?: number; samples?: number; sampleLeaves?: number; prove?: boolean };

export function analyse(cfg: Config, opts: Opts = {}): Analysis {
  const leafCap = opts.leafCap ?? 60000, budget = opts.budget ?? 4_000_000;
  const m = build(cfg);
  const res: Analysis = { count: 0n, approx: false, capped: false, unsat: m.unsat, leaves: 0, domains: new Map(), intended: false, proven: new Set() };
  if (m.unsat) return res;
  let curKey = '', curSigs: Set<string> | null = null, first: LeafOut | null = null, visited = 0;
  const st = search(m, A => {
    if (++visited > leafCap * 4) return true;
    const o = derive(m, A);
    if (!o || o.count === 0n) return false;
    if (o.leaseKey === curKey) {
      if (!curSigs) { curSigs = new Set([sigOf(first!)]); }
      const s = sigOf(o);
      if (curSigs.has(s)) return false;
      curSigs.add(s); res.approx = true;
    } else { curKey = o.leaseKey; curSigs = null; first = o; }
    res.count += o.count; res.leaves++;
    mergeInto(res.domains, o.dom);
    if (o.intended) res.intended = true;
    return res.leaves >= leafCap;
  }, budget);
  if (st !== 'complete') res.capped = true;
  if (res.capped && opts.samples) {
    for (let s = 0; s < opts.samples; s++) {
      let got = 0;
      search(m, A => {
        const o = derive(m, A);
        if (!o || o.count === 0n) return false;
        mergeInto(res.domains, o.dom);
        if (o.intended) res.intended = true;
        return ++got >= (opts.sampleLeaves ?? 200);
      }, 200_000, mulberry(s * 7919 + 17));
    }
  }
  if (res.capped && opts.prove !== false) {
    // Lease answers (and causes resting on them) can be proven forced by a pruned query.
    LEASE.forEach((l, i) => {
      const d = res.domains.get('A:' + l);
      if (!d || d.size !== 1) return;
      const r = exists(cfg, [{ line: i, face: FI.get([...d][0])!, eq: false }]);
      if (r === false) res.proven.add('A:' + l);
    });
  }
  return res;
}

// Is there any consistent sheet with these lease restrictions? ('unknown' if out of budget)
export function exists(cfg: Config, restr: Restr[], budget = 300_000): boolean | 'unknown' {
  const m = build(cfg, restr);
  if (m.unsat) return false;
  const st = search(m, A => { const o = derive(m, A); return !!o && o.count > 0n; }, budget);
  return st === 'stopped' ? true : st === 'complete' ? false : 'unknown';
}

// Forced answers of an analysis: key -> value ('?' suffix = not proven, enumeration capped).
export function forcedOf(a: Analysis): Map<string, string> {
  const out = new Map<string, string>();
  if (a.unsat || (a.count === 0n && !a.domains.size)) return out;
  for (const k of answerKeys()) {
    const d = a.domains.get(k);
    if (!d || d.size !== 1) continue;
    const v = [...d][0];
    if (v.startsWith('~')) continue;
    if (!a.capped || a.proven.has(k)) out.set(k, v);
    else if (k.startsWith('B:')) {
      const x = k.slice(2), line = LEASE.indexOf(v);
      if (v === 'pet' || (line >= 0 && a.proven.has('A:' + v))) out.set(k, v); else out.set(k, v + '?');
    } else out.set(k, v + '?');
  }
  return out;
}

export { FI, NF, DASH, NOROW };
