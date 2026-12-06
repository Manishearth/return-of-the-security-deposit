// Search over every answer sheet consistent with clues.ts + rules.ts (draft 6).
//
// Identity layer (searched): every reference ("lease:M. Zhao", "sticker:leaf",
// "face:shortest", "character:MOSS") names a face. `same` constraints merge
// references into classes (union-find). Lease, sticker and character tokens are
// one face each; the lease is twelve of the thirteen faces; sticker owners are
// tenants. The search assigns lease classes first, then sticker classes, then
// checks the rest only for existence.
//
// Answer layer (derived per identity): given who is who, sections B to E follow
// directly, with any freedom left counted exactly:
//   B  causes: the lease line (or pet / guest) of each act's face.
//   C  Schedule C, a free web: evidenced pairs are lines; every other tenant pair
//      may or may not be a line (unless the closed-world soft reading is on).
//      Per line: kind, outcome, ender and method from the constraints, otherwise
//      every option the form allows. Untargeted ending acts branch over the
//      actor's possible lines.
//   D  households from vehicles (rules vehicle-leaves / no-belongings-stays).
//   E  lessor, admitter, and the two tenants with a line to the lessor.
// Answers are keyed:
//   A:<line>  B:<moment>  C<n>:exists|kind|outcome|ender|method (n = design line
//   1..13, i.e. that pair of lease lines)  Cno<n>:exists (look-alike non-
//   relationships)  C:other  D:<line>  E:lessor|admitter|breach

import {
  FACES, LEASE, STICKERS, MOMENTS, KINDS, METHODS, VEHICLES, OBS, SOFT, INTENDED,
  type Con, type Soft,
} from './clues.ts';
import { RULES, literal, type Ctx } from './rules.ts';

// dropObs: single observations to leave out, as "<moment>.<id>" (e.g. "1.pantry-strip").
export type Config = { moments: Set<string>; off: Set<string>; softOff: Set<string>; noSoft?: boolean; variants?: Set<string>; dropObs?: Set<string> };
export const fullConfig = (): Config => ({ moments: new Set(MOMENTS), off: new Set(), softOff: new Set() });

export function activeSoft(cfg: Config): Soft[] {
  if (cfg.noSoft) return [];
  return SOFT.filter(s => !cfg.softOff.has(s.id) && s.ms.every(m => m === 'cast' || cfg.moments.has(m)) &&
    (s.needs ?? []).every(r => !cfg.off.has(r)) && (s.obs ?? []).every(o => !cfg.dropObs?.has(o)));
}

const NF = FACES.length;
const FI = new Map<string, number>(FACES.map((f, i) => [f, i]));
const ALLF = (1 << NF) - 1;
const NL = LEASE.length;
const INJ = ['lease', 'sticker', 'character'];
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
  initials: { who: number; whoLetter: string; to: number; toLetter: string }[];
  parcels: { lease: number; holders: number[] }[];
  causes: (number | 'cat' | null)[];
  rels: P2[]; married: P2[]; declared: P2[]; notDecl: P2[]; kisses: P2[]; continuing: P2[]; noLine: P2[];
  endings: { id: string; who: number; to: number | null; method: string }[];
  aims: Map<string, number>;
  aimsOther: Map<string, number[]>;
  lessor: number[]; admitter: number[]; shutter: number[]; hideOwner: number[]; notEnding: Set<string>;
  owns: Map<string, number[]>;
  inVehicle: { vehicle: string; obj: string }[];
  flags: Set<string>;
  calendar: P2[];
  photos: P2[];
};

function refsOf(c: Con): string[] {
  switch (c.c) {
    case 'same': case 'rel': case 'married': case 'declared': case 'notDeclared': case 'kiss': case 'continuing':
    case 'noLine': case 'photo':
      return [c.a, c.b];
    case 'notTenant': case 'lessor': case 'admitter': case 'activity': case 'owns': case 'livesIn': case 'shutter': case 'hideOwner': return [c.who];
    case 'cause': return c.who === 'cat' ? [] : [c.who];
    case 'initials': return [c.who, c.to];
    case 'parcelFor': return ['lease:' + c.lease];
    case 'ending': return c.to ? [c.who, c.to] : [c.who];
    case 'aim': return [c.to];
    case 'aimOther': return c.among;
    case 'roomOf': return [c.who];
    case 'calendar': return c.pairs.flat().map(s => 'sticker:' + s);
    default: return [];
  }
}

function checkRef(r: string) {
  const i = r.indexOf(':');
  const s = r.slice(0, i), t = r.slice(i + 1);
  if (s === 'face') { if (!FI.has(t)) throw new Error('unknown face ' + r); return; }
  if (s === 'lease') { if (!LEASE.includes(t)) throw new Error('unknown lease line ' + r); return; }
  if (s === 'sticker') { if (!STICKERS.includes(t)) throw new Error('unknown sticker ' + r); return; }
  if (s === 'character') return;
  throw new Error('bad reference ' + r);
}

export function constraints(cfg: Config): Con[] {
  const vs = cfg.variants ?? new Set<string>();
  const obs = OBS.filter(o => cfg.moments.has(o.m) && (!o.variant || vs.has(o.variant)) && !cfg.dropObs?.has(`${o.m}.${o.id}`));
  const ctx: Ctx = { on: r => !cfg.off.has(r), variant: v => vs.has(v) };
  return [
    ...literal(obs),
    ...RULES.filter(r => !cfg.off.has(r.name)).flatMap(r => r.apply(obs, ctx)),
    ...activeSoft(cfg).flatMap(s => s.c),
  ];
}

export function build(cfg: Config, restr: Restr[] = []): Model {
  const cons = constraints(cfg);
  const parent = new Map<string, string>();
  const add = (r: string) => { if (!parent.has(r)) { checkRef(r); parent.set(r, r); } };
  const find = (r: string): string => { let p = parent.get(r)!; while (p !== parent.get(p)) p = parent.get(p)!; parent.set(r, p); return p; };
  const union = (a: string, b: string) => { add(a); add(b); const x = find(a), y = find(b); if (x !== y) parent.set(x, y); };
  FACES.forEach(f => add('face:' + f)); LEASE.forEach(l => add('lease:' + l)); STICKERS.forEach(s => add('sticker:' + s));
  for (const c of cons) { refsOf(c).forEach(add); if (c.c === 'same') union(c.a, c.b); }
  // A room with one occupant: everyone who lives in it is the same person.
  for (const o of cons) {
    if (o.c !== 'oneOccupant') continue;
    const who = cons.filter(c => c.c === 'livesIn' && c.room === o.room).map(c => (c as { who: string }).who);
    for (let i = 1; i < who.length; i++) union(who[0], who[i]);
  }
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
    causes: MOMENTS.map(() => null), rels: [], married: [], declared: [], notDecl: [], kisses: [], continuing: [], noLine: [],
    endings: [], aims: new Map(), aimsOther: new Map(), lessor: [], admitter: [], shutter: [], hideOwner: [], notEnding: new Set(), owns: new Map(), inVehicle: [],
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
      case 'initials': m.initials.push({ who: C(c.who), whoLetter: c.whoLetter, to: C(c.to), toLetter: c.toLetter }); break;
      case 'parcelFor': m.parcels.push({ lease: C('lease:' + c.lease), holders: acts.filter(a => a.activity === c.activity).map(a => C(a.who)) }); break;
      case 'rel': m.rels.push(pr(c.a, c.b)); break;
      case 'married': m.married.push(pr(c.a, c.b)); break;
      case 'declared': m.declared.push(pr(c.a, c.b)); break;
      case 'notDeclared': m.notDecl.push(pr(c.a, c.b)); break;
      case 'kiss': m.kisses.push(pr(c.a, c.b)); break;
      case 'continuing': m.continuing.push(pr(c.a, c.b)); break;
      case 'noLine': m.noLine.push(pr(c.a, c.b)); break;
      case 'ending': m.endings.push({ id: c.id, who: C(c.who), to: c.to ? C(c.to) : null, method: c.method }); break;
      case 'aim': {
        const p = m.aims.get(c.id), v = C(c.to);
        if (p !== undefined && p !== v) fail('two aims for ' + c.id);
        m.aims.set(c.id, v); break;
      }
      case 'aimOther': m.aimsOther.set(c.id, c.among.map(C)); break;
      case 'lessor': m.lessor.push(C(c.who)); break;
      case 'admitter': m.admitter.push(C(c.who)); break;
      case 'shutter': m.shutter.push(C(c.who)); break;
      case 'hideOwner': m.hideOwner.push(C(c.who)); break;
      case 'notEnding': m.notEnding.add(c.id); break;
      case 'owns': { const l = m.owns.get(c.obj) ?? []; l.push(C(c.who)); m.owns.set(c.obj, l); break; }
      case 'inVehicle': m.inVehicle.push({ vehicle: c.vehicle, obj: c.obj }); break;
      case 'flag': m.flags.add(c.name); break;
      case 'calendar': m.calendar.push(...c.pairs.map(([x, y]) => pr('sticker:' + x, 'sticker:' + y))); break;
      case 'photo': m.photos.push(pr(c.a, c.b)); break;
      default: break;
    }
  }
  // Furniture carried into a room on move-in day belongs to the room's owner, when that is known.
  for (const c of cons) {
    if (c.c !== 'furnitureIn') continue;
    for (const r of cons) if (r.c === 'roomOf' && r.room === c.room) m.hideOwner.push(C(r.who));
  }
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
      if (a >= 0 && (lo[a] < 0 || LEASE[lo[a]][0] !== ini.whoLetter)) return false;
      if (b >= 0 && (lo[b] < 0 || LEASE[lo[b]][0] !== ini.toLetter)) return false;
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
// Elementary symmetric polynomials e_0..e_k of vals.
function esp(vals: bigint[], k: number): bigint[] {
  const e: bigint[] = [1n]; for (let j = 1; j <= k; j++) e.push(0n);
  for (const v of vals) for (let j = k; j >= 1; j--) e[j] += e[j - 1] * v;
  return e;
}
export { BELL };

// ---------------- answer layer ----------------

export const lineStr = (ls: number[]) => [...ls].sort((a, b) => a - b).map(i => LEASE[i]).join(' + ');
export const pairLabel = (p: [string, string]) => `${p[0]} + ${p[1]}`;
const DASH = '—', NOROW = '(no line)';
const DOMCAP = 60;

export type LeafOut = { count: bigint; dom: Map<string, Set<string>>; leaseKey: string; intended: boolean };

export const answerKeys = (): string[] => [
  ...LEASE.map(l => 'A:' + l),
  ...MOMENTS.map(x => 'B:' + x),
  ...INTENDED.rows.flatMap((_, i) => ['exists', 'kind', 'outcome', 'ender', 'method'].map(p => `C${i + 1}:${p}`)),
  ...INTENDED.nonRel.map((_, i) => `Cno${i + 1}:exists`), 'C:other',
  ...LEASE.map(l => 'D:' + l),
  'E:lessor', 'E:admitter', 'E:breach',
];

export const INTENDED_VALUES: Map<string, string> = (() => {
  const v = new Map<string, string>();
  for (const l of LEASE) v.set('A:' + l, INTENDED.lease[l]);
  for (const x of MOMENTS) v.set('B:' + x, INTENDED.cause[x]);
  INTENDED.rows.forEach((r, i) => {
    v.set(`C${i + 1}:exists`, 'yes'); v.set(`C${i + 1}:kind`, r.kind); v.set(`C${i + 1}:outcome`, r.outcome);
    v.set(`C${i + 1}:ender`, r.ender ?? DASH); v.set(`C${i + 1}:method`, r.method ?? DASH);
  });
  INTENDED.nonRel.forEach((_, i) => v.set(`Cno${i + 1}:exists`, 'no'));
  v.set('C:other', '(none)');
  const hh = INTENDED.households.map(g => g.map(l => LEASE.indexOf(l)));
  for (const g of hh) for (const l of g) v.set('D:' + LEASE[l], lineStr(g));
  v.set('E:lessor', INTENDED.closing.lessor); v.set('E:admitter', INTENDED.closing.admitter); v.set('E:breach', INTENDED.closing.breach);
  return v;
})();
const INTENDED_PARTITION = INTENDED.households.map(g => lineStr(g.map(l => LEASE.indexOf(l)))).sort().join(' | ');

type RD = { kinds: string[]; outs: string[]; enders: number[]; methods: string[]; n: bigint };
type End = { who: number; method: string };

export function derive(m: Model, A: Int32Array): LeafOut | null {
  const F = (c: number) => A[c];
  const leaseFace = m.leaseCls.map(F);
  const lineOf = new Int32Array(NF).fill(-1);
  leaseFace.forEach((f, i) => { lineOf[f] = i; });
  const T = (f: number) => f >= 0 && lineOf[f] >= 0;
  const pk = (x: number, y: number) => (x < y ? x * 16 + y : y * 16 + x);
  const dom = new Map<string, Set<string>>();
  const add = (k: string, v: string) => { let s = dom.get(k); if (!s) { s = new Set(); dom.set(k, s); } s.add(v); };
  const L = (f: number) => LEASE[lineOf[f]];

  LEASE.forEach((l, i) => add('A:' + l, FACES[leaseFace[i]]));
  MOMENTS.forEach((x, i) => {
    const c = m.causes[i];
    if (c === null) { for (const l of LEASE) add('B:' + x, l); add('B:' + x, 'pet'); add('B:' + x, 'guest'); add('B:' + x, 'normal wear and tear'); return; }
    if (c === 'cat') { add('B:' + x, 'pet'); return; }
    const f = F(c); add('B:' + x, T(f) ? LEASE[lineOf[f]] : 'guest');
  });

  // ---- C ----
  const fl = m.flags;
  const S = () => new Set<number>();
  const keysOf = (list: P2[], set: Set<number>) => {
    for (const [a, b] of list) { const fa = F(a), fb = F(b); if (fa !== fb && T(fa) && T(fb)) set.add(pk(fa, fb)); }
    return set;
  };
  const relS = keysOf(m.rels, S()), marriedS = keysOf(m.married, S()), declaredS = keysOf(m.declared, S());
  const notDeclS = keysOf(m.notDecl, S()), contS = keysOf(m.continuing, S()), noLineS = keysOf(m.noLine, S());
  const photoS = keysOf(m.photos, S()), onCal = keysOf(m.calendar, S()), kissS = keysOf(m.kisses, S());
  const undS = S();
  for (const k of kissS) if (!onCal.has(k)) { undS.add(k); relS.add(k); }
  const Ev = new Set<number>([...relS, ...marriedS, ...declaredS]);
  const endingAct = fl.has('endingAct'), enderIsActor = fl.has('enderIsActor'), cw = fl.has('cw');
  const baseEnd = new Map<number, End>();
  const untargeted: End[] = [];
  if (endingAct) {
    for (const e of m.endings) {
      if (m.notEnding.has(e.id)) continue;
      const w = F(e.who);
      if (!T(w)) return null; // an ending is done by a tenant to a tenant
      const aim = m.aims.get(e.id);
      const toC = aim !== undefined ? aim : e.to;
      let t: number | null = toC === null ? null : F(toC);
      const among = m.aimsOther.get(e.id);
      if (among) {
        const fs = [...new Set(among.map(F))];
        if (!fs.includes(w)) return null; // the doer must be one of the room's occupants
        const rest = fs.filter(f => f !== w);
        if (rest.length === 1) { if (t !== null && t !== rest[0]) return null; t = rest[0]; }
      }
      if (t === null) { untargeted.push({ who: w, method: e.method }); continue; }
      if (!T(t) || t === w) return null;
      const k = pk(w, t);
      if (baseEnd.has(k)) return null;
      baseEnd.set(k, { who: w, method: e.method }); Ev.add(k);
    }
  }
  for (const k of Ev) if (noLineS.has(k)) return null;
  const evidOnly = fl.has('evidenceOnly'), everyShown = fl.has('everyShown'), contTouch = fl.has('contTouch');
  const evid = new Set<number>([...onCal, ...kissS]);
  if (evidOnly) for (const k of Ev) if (!evid.has(k)) return null;

  const kindsOf = (k: number) => {
    let ks = new Set(KINDS);
    if (marriedS.has(k)) ks = new Set(['married']);
    if (declaredS.has(k)) ks.delete('undeclared');
    if (notDeclS.has(k)) { ks.delete('married'); ks.delete('partners'); }
    if (fl.has('noPhotoPartners') && !photoS.has(k)) ks.delete('married');
    if (undS.has(k)) { ks.delete('married'); ks.delete('partners'); }
    return ks;
  };
  const NM = BigInt(METHODS.length);
  const rd = (k: number, end: End | undefined): RD | null => {
    const ks = kindsOf(k);
    if (!ks.size) return null;
    if (end) {
      const enders = enderIsActor ? [end.who] : [k >> 4, k & 15];
      return { kinds: [...ks], outs: ['ended'], enders, methods: [end.method], n: BigInt(ks.size * enders.length) };
    }
    let outs = everyShown ? ['continuing'] : ['continuing', 'ended'];
    if (contTouch && !contS.has(k)) outs = outs.filter(o => o !== 'continuing');
    if (!outs.length) return null;
    const n = BigInt(ks.size) * ((outs.includes('continuing') ? 1n : 0n) + (outs.includes('ended') ? 2n * NM : 0n));
    return { kinds: [...ks], outs, enders: [k >> 4, k & 15], methods: METHODS, n };
  };

  const tenants: number[] = [];
  for (let f = 0; f < NF; f++) if (T(f)) tenants.push(f);
  const poolAll: number[] = [];
  for (let i = 0; i < tenants.length; i++) for (let j = i + 1; j < tenants.length; j++) {
    const k = pk(tenants[i], tenants[j]);
    if (!Ev.has(k) && !noLineS.has(k) && (!evidOnly || evid.has(k))) poolAll.push(k);
  }
  const poolF = new Map<number, bigint>();
  for (const k of poolAll) poolF.set(k, cw ? 0n : (rd(k, undefined)?.n ?? 0n));

  // Untargeted acts: each ends one of the actor's lines (an evidenced one, or a new one if the web is open).
  const branches: { ends: Map<number, End>; promoted: Set<number> }[] = [];
  const evList = [...Ev];
  const branch = (i: number, ends: Map<number, End>, promoted: Set<number>) => {
    if (i === untargeted.length) { branches.push({ ends: new Map(ends), promoted: new Set(promoted) }); return; }
    const u = untargeted[i];
    const cands = [...evList, ...(cw ? [] : poolAll)];
    for (const k of cands) {
      if ((k >> 4) !== u.who && (k & 15) !== u.who) continue;
      if (ends.has(k)) continue;
      const isPool = !Ev.has(k);
      if (isPool && !kindsOf(k).size) continue;
      ends.set(k, u); if (isPool) promoted.add(k);
      branch(i + 1, ends, promoted);
      ends.delete(k); promoted.delete(k);
    }
  };
  branch(0, baseEnd, new Set());

  const lessorC = (m.lessor.length ? [...new Set(m.lessor.map(F))].filter(T) : tenants);
  const both = [...new Set(m.shutter.map(F))].filter(f => m.hideOwner.some(h => F(h) === f));
  const admitList = [...m.admitter.map(F), ...both];
  const admitC = (admitList.length ? [...new Set(admitList)].filter(T) : tenants);
  if (!lessorC.length || !admitC.length) return null;

  const D = households(m, A, F, T, lineOf);
  if (!D) return null;

  const intendedPairs = INTENDED.rows.map(r => pk(leaseFace[LEASE.indexOf(r.pair[0])], leaseFace[LEASE.indexOf(r.pair[1])]));
  const nonRelPairs = INTENDED.nonRel.map(r => pk(leaseFace[LEASE.indexOf(r[0])], leaseFace[LEASE.indexOf(r[1])]));
  const intendedSet = new Set(intendedPairs);
  const touches = (k: number, f: number) => (k >> 4) === f || (k & 15) === f;
  let total = 0n, anyBranch = false;
  const addRow = (key: string, r: RD) => {
    r.kinds.forEach(v => add(key + ':kind', v));
    r.outs.forEach(v => add(key + ':outcome', v));
    if (r.outs.includes('continuing')) { add(key + ':ender', DASH); add(key + ':method', DASH); }
    if (r.outs.includes('ended')) { r.enders.forEach(f => add(key + ':ender', L(f))); r.methods.forEach(v => add(key + ':method', v)); }
  };

  for (const br of branches) {
    const rowKeys = [...Ev, ...br.promoted];
    const rows = new Map<number, RD>();
    let ok = true;
    for (const k of rowKeys) { const r = rd(k, br.ends.get(k)); if (!r) { ok = false; break; } rows.set(k, r); }
    if (!ok) continue;
    let prod = 1n; for (const r of rows.values()) prod *= r.n;
    const pool = poolAll.filter(k => !br.promoted.has(k));
    // Per lessor: exactly two lines touch the lessor.
    const presentOK = new Set<number>(), absentOK = new Set<number>();
    let bTotal = 0n;
    const lessorOK: string[] = [];
    for (const Lf of lessorC) {
      const known = rowKeys.filter(k => touches(k, Lf));
      const need = 2 - known.length;
      if (need < 0) continue;
      const UL = pool.filter(k => touches(k, Lf));
      const ULv = UL.map(k => poolF.get(k)!);
      const e = esp(ULv, need);
      if (e[need] === 0n) continue;
      let others = 1n; for (const k of pool) if (!touches(k, Lf)) others *= 1n + poolF.get(k)!;
      const nc = prod * others * e[need];
      bTotal += nc; lessorOK.push(L(Lf));
      const partners = known.map(k => lineOf[(k >> 4) === Lf ? k & 15 : k >> 4]);
      if (need === 0) add('E:breach', lineStr(partners));
      else {
        const nz = ULv.filter(v => v > 0n).length;
        add('E:breach', `~${partners.length ? lineStr(partners) + ' + ' : ''}any ${need} of ${nz} unevidenced partners`);
      }
      for (const k of pool) {
        const f = poolF.get(k)!;
        if (!touches(k, Lf)) { absentOK.add(k); if (f > 0n) presentOK.add(k); continue; }
        const rest = UL.filter(x => x !== k).map(x => poolF.get(x)!);
        const er = esp(rest, need);
        if (er[need] > 0n) absentOK.add(k);
        if (f > 0n && need >= 1 && er[need - 1] > 0n) presentOK.add(k);
      }
    }
    if (bTotal === 0n) continue;
    anyBranch = true;
    total += bTotal;
    lessorOK.forEach(v => add('E:lessor', v));
    intendedPairs.forEach((k, i) => {
      const key = `C${i + 1}`;
      if (rows.has(k)) { add(key + ':exists', 'yes'); addRow(key, rows.get(k)!); return; }
      if (presentOK.has(k)) { add(key + ':exists', 'yes'); addRow(key, rd(k, undefined)!); }
      if (absentOK.has(k) || !presentOK.has(k)) { add(key + ':exists', 'no'); for (const p of ['kind', 'outcome', 'ender', 'method']) add(`${key}:${p}`, NOROW); }
    });
    nonRelPairs.forEach((k, i) => {
      const key = `Cno${i + 1}:exists`;
      if (rows.has(k)) add(key, 'yes');
      else { if (presentOK.has(k)) add(key, 'yes'); if (absentOK.has(k) || !presentOK.has(k)) add(key, 'no'); }
    });
    const extra = rowKeys.filter(k => !intendedSet.has(k));
    extra.forEach(k => add('C:other', `${L(k >> 4)} + ${L(k & 15)}`));
    const extraPool = pool.filter(k => !intendedSet.has(k));
    const nPresent = extraPool.filter(k => presentOK.has(k)).length;
    if (nPresent) add('C:other', `~any of ${nPresent} unevidenced pairs`);
    if (!extra.length && extraPool.every(k => absentOK.has(k))) add('C:other', '(none)');
  }
  if (!anyBranch) return null;

  for (const f of admitC) add('E:admitter', L(f));
  for (const [k, vs] of D.dom) for (const v of vs) add(k, v);
  const count = total * BigInt(admitC.length) * D.count;

  let intended = true;
  for (const [k, v] of INTENDED_VALUES) {
    if (k.startsWith('D:') || k === 'E:breach') continue;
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
  const owners = (obj: string) => [...new Set((m.owns.get(obj) ?? []).map(F))].filter(T);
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
  const leafCap = opts.leafCap ?? 20000, budget = opts.budget ?? 4_000_000;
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
    LEASE.forEach((l, i) => {
      const d = res.domains.get('A:' + l);
      if (!d || d.size !== 1) return;
      const r = exists(cfg, [{ line: i, face: FI.get([...d][0])!, eq: false }]);
      if (r === false) res.proven.add('A:' + l);
    });
  }
  return res;
}

export function exists(cfg: Config, restr: Restr[], budget = 300_000): boolean | 'unknown' {
  const m = build(cfg, restr);
  if (m.unsat) return false;
  const st = search(m, A => { const o = derive(m, A); return !!o && o.count > 0n; }, budget);
  return st === 'stopped' ? true : st === 'complete' ? false : 'unknown';
}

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
      const line = LEASE.indexOf(v);
      if (v === 'pet' || (line >= 0 && a.proven.has('A:' + v))) out.set(k, v); else out.set(k, v + '?');
    } else out.set(k, v + '?');
  }
  return out;
}

export { FI, NF, DASH, NOROW };
