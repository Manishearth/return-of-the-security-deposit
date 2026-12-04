// CLI: node solver/check.ts [--without <ids>] [--only <ids>] [--no-rule <name[,name]>] [--variant <name[,name]>]
//   ids: moment ids (1,2,G1,...,14) or chapter names (ch1..ch6, epilogue), comma-separated.
//   --without drops those moments' observations and soft readings; --only keeps only those.
//   --without also takes single observations as <moment>.<id> (e.g. 1.pantry-strip) and soft-reading ids.
//   --no-rule switches off named intended-inference rules (see rules.ts; --no-rule list prints them).
//   --variant switches on a stricter/looser literal reading (see VARIANTS in clues.ts; --variant list).
//   All flags also accept --flag=value.
//
// Default report (no flags): solution count; intended solution consistent or not;
// every answer forced or its survivors, with the rules and soft readings it
// depends on; the run with every soft reading removed; a minimal set of soft
// readings; Schedule C parts with no visible evidence; the variants; the
// order-of-deduction trace by chapter; a brute-force estimate; the soft readings;
// gaps in design.md.
// With flags: the same summary for that scope (and with soft readings removed).

import { LEASE, MOMENTS, CHAPTERS, DAMAGE, CLOSING, FACE_LABEL, INTENDED, GAPS, SOFT, OBS, VARIANTS, METHODS } from './clues.ts';
import { RULES, RULE_NAMES } from './rules.ts';
import {
  analyse, forcedOf, answerKeys, activeSoft, exists, INTENDED_VALUES, FI, NF, pairLabel,
  type Config, type Analysis,
} from './solve.ts';

const t0 = Date.now();

// ---- args ----
const without: string[] = [], only: string[] = [], noRule: string[] = [], variants: string[] = [];
const argv = process.argv.slice(2);
const usage = 'usage: node solver/check.ts [--without <ids>] [--only <ids>] [--no-rule <name[,name]>] [--variant <name[,name]>]';
const expand = (s: string) => s.split(',').filter(Boolean).flatMap(x => CHAPTERS.find(([c]) => c === x)?.[1] ?? [x]);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const val = (flag: string) => a === flag ? (argv[++i] ?? '') : a.slice(flag.length + 1);
  if (a === '--without' || a.startsWith('--without=')) without.push(...expand(val('--without')));
  else if (a === '--only' || a.startsWith('--only=')) only.push(...expand(val('--only')));
  else if (a === '--no-rule' || a.startsWith('--no-rule=')) noRule.push(...val('--no-rule').split(',').filter(Boolean));
  else if (a === '--variant' || a.startsWith('--variant=')) variants.push(...val('--variant').split(',').filter(Boolean));
  else { console.error(`unknown argument ${a}\n${usage}`); process.exit(2); }
}
if (noRule.includes('list')) { for (const r of RULES) console.log(`${r.name.padEnd(20)} ${r.text}`); process.exit(0); }
if (variants.includes('list')) { for (const [k, v] of Object.entries(VARIANTS)) console.log(`${k.padEnd(26)} ${v}`); process.exit(0); }
// --without also takes a single observation "<moment>.<id>" (ids in clues.ts OBS) or a soft-reading id.
const dropObs = new Set<string>(), dropSoft = new Set<string>();
for (let i = without.length - 1; i >= 0; i--) {
  const w = without[i];
  if (MOMENTS.includes(w)) continue;
  if (SOFT.some(s => s.id === w)) dropSoft.add(w);
  else if (OBS.some(o => `${o.m}.${o.id}` === w)) dropObs.add(w);
  else continue;
  without.splice(i, 1);
}
for (const w of [...without, ...only]) if (!MOMENTS.includes(w)) { console.error(`unknown moment, observation or soft reading "${w}"; moments: ${MOMENTS.join(' ')}\n${usage}`); process.exit(2); }
for (const r of noRule) if (!RULE_NAMES.includes(r)) { console.error(`unknown rule "${r}"; rules: ${RULE_NAMES.join(' ')}`); process.exit(2); }
for (const v of variants) if (!(v in VARIANTS)) { console.error(`unknown variant "${v}"; variants: ${Object.keys(VARIANTS).join(' ')}`); process.exit(2); }

let moments = new Set(MOMENTS);
if (only.length) moments = new Set(only);
for (const w of without) moments.delete(w);
const base: Config = { moments, off: new Set(noRule), softOff: dropSoft, variants: new Set(variants), dropObs };
const flagged = only.length + without.length + noRule.length + variants.length + dropObs.size + dropSoft.size > 0;

// ---- display ----
const KEYS = answerKeys();
const rowName = (i: number) => pairLabel(INTENDED.rows[i].pair);
const label = (k: string) => {
  const [kind, name] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)];
  if (kind === 'A') return `A lease ${name}`;
  if (kind === 'B') return `B cause ${name} (${DAMAGE[name]})`;
  if (kind === 'D') return `D household of ${name}`;
  if (kind === 'E') return `E ${CLOSING[name]}`;
  if (kind === 'C') return 'C lines other than the 13 intended';
  if (kind.startsWith('Cno')) return `C look-alike ${pairLabel(INTENDED.nonRel[+kind.slice(3) - 1])} line`;
  return `C line ${kind.slice(1)} (${rowName(+kind.slice(1) - 1)}) ${name}`;
};
const show = (k: string, v: string) => k.startsWith('A:') && FACE_LABEL[v.replace('?', '')] ? `${v}(${FACE_LABEL[v.replace('?', '')]})` : v;
const fmtBig = (n: bigint) => { const c = n.toString(); return c.length > 12 ? `${c[0]}.${c.slice(1, 3)}e+${c.length - 1}` : c; };
const fmtCount = (a: Analysis) => `${a.capped ? 'at least ' : a.approx ? 'about ' : ''}${fmtBig(a.count)}`;
const domStr = (k: string, d: Set<string> | undefined, max = 8) => {
  const vs = [...(d ?? [])];
  return `(${vs.length}${vs.some(x => x.startsWith('~')) ? '+' : ''}) ` + vs.slice(0, max).map(v => show(k, v)).join(' | ') + (vs.length > max ? ` | ... ${vs.length - max} more` : '');
};
const section = (k: string) => k[0];
const perSec = (f: Map<string, string>) => ['A', 'B', 'C', 'D', 'E'].map(s => `${s} ${[...f.keys()].filter(k => section(k) === s).length}`).join(', ');

function summary(title: string, cfg: Config, opts = {}): { a: Analysis; forced: Map<string, string> } {
  const a = analyse(cfg, { samples: 12, sampleLeaves: 150, ...opts });
  const forced = forcedOf(a);
  console.log(`\n=== ${title} ===`);
  if (a.unsat) { console.log(`Constraints contradict each other: ${a.unsat}`); return { a, forced }; }
  console.log(`Consistent solutions: ${fmtCount(a)}${a.capped ? '  [enumeration capped; "?" = forced in every sampled solution, not proven]' : ''}`);
  console.log(`Intended solution among them: ${a.count === 0n && !a.capped ? 'NO (no solution at all)' : a.intended ? 'yes' : 'NO'}`);
  if (!a.intended && a.leaves) {
    const miss = KEYS.filter(k => { const d = a.domains.get(k); const v = INTENDED_VALUES.get(k)!; return d && !d.has(v) && ![...d].some(x => x.startsWith('~')); });
    if (miss.length) console.log(`  intended value excluded for: ${miss.map(k => `${k}=${show(k, INTENDED_VALUES.get(k)!)} (got ${[...a.domains.get(k)!].slice(0, 3).join(' | ')})`).join('; ')}`);
  }
  console.log(`Answers forced: ${forced.size} of ${KEYS.length} [${perSec(forced)}]`);
  return { a, forced };
}

function printAnswers(a: Analysis, forced: Map<string, string>, deps?: Map<string, { rules: string[]; softs: string[] }>) {
  for (const k of KEYS) {
    const v = forced.get(k), iv = INTENDED_VALUES.get(k)!;
    if (v === undefined) {
      const d = a.domains.get(k);
      const miss = d && !d.has(iv) && ![...d].some(x => x.startsWith('~')) ? `   [intended ${show(k, iv)} NOT among them]` : '';
      console.log(`  ${label(k)}: NOT FORCED ${domStr(k, d)}${miss}`);
    } else {
      const dep = deps?.get(k);
      const d = dep ? `   rules: ${dep.rules.join(', ') || '(none)'}; soft: ${dep.softs.join(', ') || '(none)'}` : '';
      console.log(`  ${label(k)}: ${show(k, v)}${v.replace('?', '') === iv ? '' : `   [NOT the intended ${show(k, iv)}]`}${d}`);
    }
  }
}
const lostFrom = (ref: Map<string, string>, f: Map<string, string>) => [...ref].filter(([k, v]) => f.get(k) !== v);

// ======================================================================
const { a: full, forced: fullForced } = summary(flagged
  ? `Scope: ${only.length ? 'only ' + only.join(',') : 'all moments'}${without.length ? ' minus ' + without.join(',') : ''}${dropObs.size + dropSoft.size ? ' minus ' + [...dropObs, ...dropSoft].join(',') : ''}${noRule.length ? '; rules off: ' + noRule.join(',') : ''}${variants.length ? '; variants: ' + variants.join(',') : ''}`
  : 'All rules, all facts, all soft readings', base);

if (flagged) {
  printAnswers(full, fullForced);
  summary('Same scope, soft readings removed', { ...base, noSoft: true });
  console.log(`\nDone in ${Date.now() - t0} ms`);
  process.exit(0);
}

// ---- dependency runs ----
const deps = new Map<string, { rules: string[]; softs: string[] }>([...fullForced.keys()].map(k => [k, { rules: [], softs: [] }]));
const ruleRows: string[] = [];
for (const r of RULES) {
  const a = analyse({ ...base, off: new Set([r.name]) }, { samples: 6 });
  const f = forcedOf(a);
  const lost = lostFrom(fullForced, f);
  lost.forEach(([k]) => deps.get(k)!.rules.push(r.name));
  const bySec = ['A', 'B', 'C', 'D', 'E'].map(s => `${s}${lost.filter(([k]) => section(k) === s).length}`).join(' ');
  const hard = forcedOf(analyse({ ...base, noSoft: true, off: new Set([r.name]) }, { samples: 4 }));
  ruleRows.push(`  ${r.name.padEnd(20)} with softs: un-forces ${String(lost.length).padStart(3)} (${bySec}); solutions ${a.unsat ? 'UNSAT: ' + a.unsat : fmtCount(a)}; intended ${a.unsat ? '-' : a.intended ? 'consistent' : 'EXCLUDED'}  | no softs: forced ${hard.size}`);
}
const softRows: string[] = [];
for (const s of activeSoft(base)) {
  const a = analyse({ ...base, softOff: new Set([s.id]) }, { samples: 6 });
  const f = forcedOf(a);
  const lost = lostFrom(fullForced, f);
  lost.forEach(([k]) => deps.get(k)!.softs.push(s.id));
  if (lost.length) softRows.push(`  ${s.id.padEnd(24)} un-forces ${lost.length}: ${lost.map(([k]) => k).join(' ')}`);
}

printAnswers(full, fullForced, deps);

console.log('\nRules: what switching each off un-forces (A lease, B damage, C Schedule C, D households, E closing)');
ruleRows.forEach(r => console.log(r));
console.log('\nSoft readings that are individually necessary for some answer (all others on):');
softRows.forEach(r => console.log(r));
console.log('  (soft readings not listed are redundant given the others)');

// ---- hard run ----
const { a: hard, forced: hardForced } = summary('All rules, soft readings removed (only what Facts state + listed inferences)', { ...base, noSoft: true });
if (hard.leaves) {
  console.log('Not forced (survivors):');
  for (const k of KEYS) if (!hardForced.has(k)) console.log(`  ${label(k)}: ${domStr(k, hard.domains.get(k), 5)}`);
  const wrong = [...hardForced].filter(([k, v]) => v !== INTENDED_VALUES.get(k));
  if (wrong.length) console.log(`Forced to a NON-intended value: ${wrong.map(([k, v]) => `${k}=${v}`).join('; ')}`);
}

// ---- minimal soft set: greedily drop soft readings while the full forced set survives ----
{
  const ids = activeSoft(base).map(s => s.id);
  const off = new Set<string>();
  for (const id of ids) {
    off.add(id);
    const f = forcedOf(analyse({ ...base, softOff: new Set(off) }, { samples: 4 }));
    if (lostFrom(fullForced, f).length) off.delete(id);
  }
  const kept = ids.filter(id => !off.has(id));
  console.log(`\nA minimal set of soft readings that keeps every answer forced (greedy, in list order): ${kept.join(', ') || '(none)'}`);
  for (const id of kept) {
    const f = forcedOf(analyse({ ...base, softOff: new Set([...off, id]) }, { samples: 4 }));
    console.log(`  without ${id.padEnd(24)} loses ${lostFrom(fullForced, f).map(([k]) => k).join(' ')}`);
  }
}

// ---- Schedule C on its own evidence: identity and closing readings kept, every Schedule C soft reading removed ----
{
  const cSoft = SOFT.filter(s => s.group === 'C').map(s => s.id);
  for (const [title, offIds] of [
    ['every Schedule C soft reading removed', cSoft],
  ] as [string, string[]][]) {
    const a = analyse({ ...base, softOff: new Set(offIds) }, { samples: 6 });
    const f = forcedOf(a);
    const loose = KEYS.filter(k => k.startsWith('C') && !f.has(k));
    console.log(`\nSchedule C parts not forced (identity readings kept, ${title}; ${fmtCount(a)} solutions):`);
    for (const k of loose) console.log(`  ${label(k)}: ${domStr(k, a.domains.get(k), 4)}`);
  }
}

// ---- variants ----
console.log('\nVariants (each alone, all rules and soft readings on):');
for (const [v, text] of Object.entries(VARIANTS)) {
  const a = analyse({ ...base, variants: new Set([v]) }, { samples: 4 });
  const f = forcedOf(a);
  const lost = lostFrom(fullForced, f);
  console.log(`  ${v}: ${text}`);
  console.log(`    -> with softs: ${a.unsat ? 'CONTRADICTION: ' + a.unsat : a.count === 0n ? 'NO SOLUTION' : `${fmtCount(a)} solutions; intended ${a.intended ? 'consistent' : 'EXCLUDED'}; un-forces ${lost.length}${lost.length ? ': ' + lost.map(([k]) => k).join(' ') : ''}`}`);
  const h = analyse({ ...base, noSoft: true, variants: new Set([v]) }, { samples: 4 });
  const hf = forcedOf(h);
  console.log(`    -> no softs: ${h.unsat ? 'CONTRADICTION: ' + h.unsat : h.count === 0n && !h.capped ? 'NO SOLUTION' : `${fmtCount(h)} solutions; intended ${h.intended ? 'consistent' : 'EXCLUDED'}; forced ${hf.size} (hard run: ${hardForced.size})`}`);
}

// ---- trace ----
console.log('\nOrder of deduction (chapters added in order; "*" = forced only with soft readings; "?" = not proven, capped;');
console.log('the two line-needs-evidence rules are applied only at the last step):');
{
  const ms = new Set<string>();
  let prev = new Map<string, string>();
  for (const [ch, ids] of CHAPTERS) {
    ids.forEach(x => ms.add(x));
    // The closed-world reading only makes sense once every moment has been seen.
    const last = ch === CHAPTERS[CHAPTERS.length - 1][0];
    const cfg: Config = { moments: new Set(ms), off: new Set(last ? [] : ['line-needs-evidence', 'no-evidence-no-line']), softOff: new Set() };
    const o = { leafCap: 3000, samples: 10, sampleLeaves: 80 };
    const fa = analyse(cfg, o), fh = analyse({ ...cfg, noSoft: true }, o);
    const fm = forcedOf(fa), fhm = forcedOf(fh);
    const fresh = [...fm].filter(([k, v]) => prev.get(k) !== v);
    console.log(`  + ${ch} (${ids.join(',')}): ${fm.size}/${KEYS.length} forced [${perSec(fm)}]; without softs ${fhm.size}; solutions ${fmtCount(fa)}`);
    console.log(`      new: ${fresh.length ? fresh.map(([k, v]) => `${k}=${show(k, v)}${fhm.has(k) ? '' : '*'}`).join(', ') : '(none)'}`);
    prev = fm;
  }
}

// ---- brute force ----
console.log('\nBrute force under the draft-6 confirmation rules. "Submissions" = whole-section submissions until confirmed.');
console.log('Blind = every rule off, no soft readings, literal Facts only. Informed = all rules, no soft readings (survivors of the hard run).');
{
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x80000000; };
  const blindCfg: Config = { moments: new Set(MOMENTS), off: new Set(RULE_NAMES), softOff: new Set(), noSoft: true };
  // A: any three right unconfirmed lines confirm (floor(r/3)*3 of them). Random injective guesses over each line's candidates.
  const simA = (cands: number[][], trials = 3000, cap = 200000) => {
    let tot = 0;
    for (let t = 0; t < trials; t++) {
      const open = new Set(LEASE.map((_, i) => i)); const usedF = new Set<number>(); let rounds = 0;
      while (open.size && rounds < cap) {
        rounds++;
        const taken = new Set(usedF); let right: number[] = [];
        for (const l of [...open].sort(() => rnd() - 0.5)) {
          const opts = cands[l].filter(f => !taken.has(f));
          if (!opts.length) continue;
          const f = opts[Math.floor(rnd() * opts.length)]; taken.add(f);
          if (f === FI.get(INTENDED.lease[LEASE[l]])) right.push(l);
        }
        const n = Math.floor(right.length / 3) * 3 || (open.size < 3 && right.length === open.size ? open.size : 0);
        right = right.sort(() => rnd() - 0.5).slice(0, n);
        for (const l of right) { open.delete(l); usedF.add(FI.get(INTENDED.lease[LEASE[l]])!); }
      }
      tot += rounds;
    }
    return tot / trials;
  };
  const allFaces = Array.from({ length: NF }, (_, i) => i);
  const aBlind = simA(LEASE.map(() => allFaces), 400);
  const hardCands = LEASE.map(l => [...(hard.domains.get('A:' + l) ?? [])].map(v => FI.get(v)!).filter(x => x !== undefined));
  const aInf = simA(hardCands);
  // B: per chapter, product of per-moment options; blind = 12 lines + guest (+ pet for the cat), informed = hard domains.
  let bBlind = 0, bInf = 0;
  for (const [, ids] of CHAPTERS) {
    let nb = 1, ni = 1;
    for (const x of ids) {
      const o = OBS.find(ob => ob.m === x && ob.k === 'cause') as { who: string } | undefined;
      nb *= o?.who === 'cat' ? 1 : 13;
      ni *= hard.domains.get('B:' + x)?.size ?? 15;
    }
    bBlind += (nb + 1) / 2; bInf += (ni + 1) / 2;
  }
  // C: lines confirm in threes; the last real line confirms alone; then erase every other pencil line for the stamp (+1).
  const simC = (opts: number[], trials = 3000, cap = 2_000_000) => {
    let tot = 0;
    for (let t = 0; t < trials; t++) {
      const open = opts.map((_, i) => i); let rounds = 0;
      while (open.length && rounds < cap) {
        rounds++;
        const right = open.filter(i => rnd() * opts[i] < 1);
        let n = Math.floor(right.length / 3) * 3;
        if (open.length === 1 && right.length === 1) n = 1;
        const conf = new Set(right.sort(() => rnd() - 0.5).slice(0, n));
        for (let j = open.length - 1; j >= 0; j--) if (conf.has(open[j])) open.splice(j, 1);
      }
      tot += rounds + 1;
    }
    return tot / trials;
  };
  // Blind, homogeneous p: expected rounds by stage (13 -> 10 -> 7 -> 4 -> 1 -> stamp).
  const perLine = 3 * (1 + 2 * METHODS.length);
  const p = 1 / perLine;
  const binomTail = (m: number, k: number) => { let s = 0; for (let j = k; j <= m; j++) { let c = 1; for (let i = 0; i < j; i++) c = c * (m - i) / (i + 1); s += c * p ** j * (1 - p) ** (m - j); } return s; };
  const cBlindKnownPairs = [13, 10, 7, 4].reduce((s, m) => s + 1 / binomTail(m, 3), 0) + perLine + 1;
  const cBlind = cBlindKnownPairs - perLine + (66 - 12) * perLine / 2; // last line: unknown pair among the 54 left
  const optsOf = (k: string) => {
    const d = (p: string) => [...(hard.domains.get(`${k}:${p}`) ?? [])].filter(v => v !== '(no line)' && !v.startsWith('~'));
    const kinds = Math.max(1, d('kind').length), outs = d('outcome');
    const en = d('ender').filter(v => v !== '—').length, me = d('method').filter(v => v !== '—').length;
    return kinds * ((outs.includes('continuing') ? 1 : 0) + (outs.includes('ended') ? Math.max(1, en) * Math.max(1, me) : 0)) || 1;
  };
  const cInfOpts = INTENDED.rows.map((_, i) => optsOf(`C${i + 1}`));
  const cInf = simC(cInfOpts);
  // D: guess the household of the lowest unconfirmed tenant among the rest (subsets), unless forced.
  const dCost = (domOf: (l: string) => Set<string> | undefined) => {
    let e = 0, rem = LEASE.length;
    const groups = [...INTENDED.households].sort((x, y) => LEASE.indexOf(x[0]) - LEASE.indexOf(y[0]));
    for (const g of groups) {
      const d = domOf(g[0]);
      const n = d && d.size === 1 && ![...d][0].startsWith('~') ? 1 : 2 ** (rem - 1);
      e += (n + 1) / 2; rem -= g.length;
    }
    return e;
  };
  // Blind D, better strategy: everyone alone first (the one who stays confirms), then random
  // pairings (a triple if odd) of the rest, never repeating a block that failed.
  const simD = (trials = 3000) => {
    const truth = new Set(INTENDED.households.map(g => g.map(l => LEASE.indexOf(l)).sort((a, b) => a - b).join(',')));
    const key = (b: number[]) => [...b].sort((a, c) => a - c).join(',');
    let tot = 0;
    for (let t = 0; t < trials; t++) {
      let open = LEASE.map((_, i) => i).filter(l => !truth.has(String(l)));
      const failed = new Set<string>(); let rounds = 1;
      while (open.length) {
        rounds++;
        let blocks: number[][] = [open];
        if (open.length > 3) for (let tries = 0; tries < 500; tries++) {
          const o = [...open].sort(() => rnd() - 0.5); blocks = [];
          let i = 0; if (o.length % 2) { blocks.push(o.slice(0, 3)); i = 3; }
          for (; i < o.length; i += 2) blocks.push(o.slice(i, i + 2));
          if (blocks.every(b => !failed.has(key(b)))) break;
        }
        for (const b of blocks) { if (truth.has(key(b))) open = open.filter(l => !b.includes(l)); else failed.add(key(b)); }
      }
      tot += rounds;
    }
    return tot / trials;
  };
  const dBlind = Math.min(dCost(() => undefined), simD()), dInf = dCost(l => hard.domains.get('D:' + l));
  const eSize = (k: string) => { const d = hard.domains.get(k); return !d || [...d].some(v => v.startsWith('~')) ? 66 : d.size; };
  const eBlind = (12 * 12 * 66 + 1) / 2, eInf = (eSize('E:lessor') * eSize('E:admitter') * eSize('E:breach') + 1) / 2;
  const rows: [string, number, number, string][] = [
    ['A lease (any 3 right confirm)', aBlind, aInf, `informed per-line candidates ${hardCands.map(c => c.length).join('/')}`],
    ['B damage (per chapter)', bBlind, bInf, 'blind: 13 options per tenant act; after A confirms, B is 1 per chapter'],
    ['C Schedule C (threes, last alone, stamp)', cBlindKnownPairs, cInf, `blind: ${perLine} options per line; drawing all 66 lines is free, so pairs are effectively known (one at a time: ${Math.round(cBlind)}); informed options per line ${cInfOpts.join('/')}`],
    ['D households (whole household)', dBlind, dInf, 'blind: everyone alone, then pairings; informed: subset guessing, lowest unconfirmed tenant first'],
    ['E closing (all three)', eBlind, eInf, 'readable only after A and B confirm'],
  ];
  for (const [n, b, i, why] of rows) console.log(`  ${n.padEnd(42)} blind ~${String(Math.round(b)).padStart(7)}   informed ~${String(Math.round(i)).padStart(5)}   ${why}`);
}

console.log(`\nSoft readings (${SOFT.length}): each is a reading neither the Facts text nor a listed inference states`);
for (const s of SOFT) console.log(`  - ${s.id} [${s.group}]: ${s.soft}${s.needs ? ` [needs rule ${s.needs.join(', ')}]` : ''}`);
if (GAPS.length) {
  console.log('\nGaps and contradictions in design.md found while encoding:');
  for (const g of GAPS) console.log('  - ' + g);
}
console.log(`\nDone in ${Date.now() - t0} ms`);
