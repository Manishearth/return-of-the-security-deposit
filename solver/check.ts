// CLI: node solver/check.ts [--without <ids>] [--only <ids>] [--no-rule <name[,name]>]
//   ids: moment ids (1,2,G1,...,14) or chapter names (ch1..ch6, epilogue), comma-separated.
//   --without drops those moments' observations and soft readings; --only keeps only those.
//   --no-rule switches off named intended-inference rules (see rules.ts; --no-rule list prints them).
//   All flags also accept --flag=value.
//
// Default report (no flags): solution count; intended solution consistent or not;
// every answer forced or its survivors; for each forced answer, the rules and the
// soft readings it depends on (each switched off in turn); the run with every soft
// reading removed; the order-of-deduction trace by chapter; a brute-force estimate;
// the soft readings; gaps in design.md.
// With flags: the same summary for that scope (and with soft readings removed).

import { LEASE, MOMENTS, CHAPTERS, DAMAGE, CLOSING, FACE_LABEL, INTENDED, GAPS, SOFT, OBS } from './clues.ts';
import { RULES, RULE_NAMES } from './rules.ts';
import {
  analyse, forcedOf, answerKeys, activeSoft, exists, lastStats, INTENDED_VALUES, BELL, FI, NF, pairLabel,
  type Config, type Analysis,
} from './solve.ts';

const t0 = Date.now();

// ---- args ----
const without: string[] = [], only: string[] = [], noRule: string[] = [];
const argv = process.argv.slice(2);
const usage = 'usage: node solver/check.ts [--without <ids>] [--only <ids>] [--no-rule <name[,name]>]';
const expand = (s: string) => s.split(',').filter(Boolean).flatMap(x => CHAPTERS.find(([c]) => c === x)?.[1] ?? [x]);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const val = (flag: string) => a === flag ? (argv[++i] ?? '') : a.slice(flag.length + 1);
  if (a === '--without' || a.startsWith('--without=')) without.push(...expand(val('--without')));
  else if (a === '--only' || a.startsWith('--only=')) only.push(...expand(val('--only')));
  else if (a === '--no-rule' || a.startsWith('--no-rule=')) noRule.push(...val('--no-rule').split(',').filter(Boolean));
  else { console.error(`unknown argument ${a}\n${usage}`); process.exit(2); }
}
if (noRule.includes('list')) { for (const r of RULES) console.log(`${r.name.padEnd(20)} ${r.text}`); process.exit(0); }
for (const w of [...without, ...only]) if (!MOMENTS.includes(w)) { console.error(`unknown moment "${w}"; moments: ${MOMENTS.join(' ')}\n${usage}`); process.exit(2); }
for (const r of noRule) if (!RULE_NAMES.includes(r)) { console.error(`unknown rule "${r}"; rules: ${RULE_NAMES.join(' ')}`); process.exit(2); }

let moments = new Set(MOMENTS);
if (only.length) moments = new Set(only);
for (const w of without) moments.delete(w);
const base: Config = { moments, off: new Set(noRule), softOff: new Set() };
const flagged = only.length + without.length + noRule.length > 0;

// ---- display ----
const KEYS = answerKeys();
const rowName = (i: number) => pairLabel(INTENDED.rows[i].pair);
const label = (k: string) => {
  const [kind, name] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)];
  if (kind === 'A') return `A lease ${name}`;
  if (kind === 'B') return `B cause ${name} (${DAMAGE[name]})`;
  if (kind === 'D') return `D household of ${name}`;
  if (kind === 'E') return `E ${CLOSING[name]}`;
  if (kind === 'Cpre') return `C pre-printed (${pairLabel(INTENDED.prePair)}) ${name}`;
  if (kind === 'C') return 'C rows other than the 13 intended pairs';
  return `C row ${kind.slice(1)} (${rowName(+kind.slice(1) - 1)}) ${name}`;
};
const show = (k: string, v: string) => k.startsWith('A:') && FACE_LABEL[v.replace('?', '')] ? `${v}(${FACE_LABEL[v.replace('?', '')]})` : v;
const fmtCount = (a: Analysis) => {
  const c = a.count.toString();
  const s = c.length > 12 ? `${c[0]}.${c.slice(1, 3)}e+${c.length - 1}` : c;
  return `${a.capped ? 'at least ' : a.approx ? 'about ' : ''}${s}`;
};
const domStr = (k: string, d: Set<string> | undefined, max = 8) => {
  const vs = [...(d ?? [])];
  return `(${vs.length}${vs.some(x => x.startsWith('~')) ? '+' : ''}) ` + vs.slice(0, max).map(v => show(k, v)).join(' | ') + (vs.length > max ? ` | ... ${vs.length - max} more` : '');
};
const section = (k: string) => k[0];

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
  return { a, forced };
}

function printAnswers(a: Analysis, forced: Map<string, string>, deps?: Map<string, { rules: string[]; softs: string[] }>) {
  const nf = KEYS.filter(k => !forced.has(k));
  console.log(`Answers: ${forced.size} forced, ${nf.length} not forced (of ${KEYS.length})`);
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

// ======================================================================
const { a: full, forced: fullForced } = summary(flagged
  ? `Scope: ${only.length ? 'only ' + only.join(',') : 'all moments'}${without.length ? ' minus ' + without.join(',') : ''}${noRule.length ? '; rules off: ' + noRule.join(',') : ''}`
  : 'All rules, all facts, all soft readings', base);

if (flagged) {
  printAnswers(full, fullForced);
  const { a: h, forced: hf } = summary('Same scope, soft readings removed', { ...base, noSoft: true });
  if (h.leaves) console.log(`Answers forced: ${hf.size} of ${KEYS.length}`);
  console.log(`\nDone in ${Date.now() - t0} ms`);
  process.exit(0);
}

// ---- dependency runs ----
const deps = new Map<string, { rules: string[]; softs: string[] }>([...fullForced.keys()].map(k => [k, { rules: [], softs: [] }]));
const ruleRows: string[] = [];
for (const r of RULES) {
  const a = analyse({ ...base, off: new Set([r.name]) }, { samples: 6 });
  const f = forcedOf(a);
  const lost = [...fullForced].filter(([k, v]) => f.get(k) !== v);
  lost.forEach(([k]) => deps.get(k)!.rules.push(r.name));
  const bySec = ['A', 'B', 'C', 'D', 'E'].map(s => `${s}${lost.filter(([k]) => section(k) === s).length}`).join(' ');
  ruleRows.push(`  ${r.name.padEnd(20)} un-forces ${String(lost.length).padStart(3)} (${bySec}); solutions ${fmtCount(a)}; intended ${a.intended ? 'consistent' : 'EXCLUDED'}`);
}
const softRows: string[] = [];
for (const s of activeSoft(base)) {
  const a = analyse({ ...base, softOff: new Set([s.id]) }, { samples: 6 });
  const f = forcedOf(a);
  const lost = [...fullForced].filter(([k, v]) => f.get(k) !== v);
  lost.forEach(([k]) => deps.get(k)!.softs.push(s.id));
  if (lost.length) softRows.push(`  ${s.id.padEnd(22)} un-forces ${lost.length}: ${lost.map(([k]) => k).join(' ')}`);
}

printAnswers(full, fullForced, deps);

console.log('\nRules: what switching each off un-forces (A lease, B damage, C Schedule C, D households, E closing)');
ruleRows.forEach(r => console.log(r));
console.log('\nSoft readings that are individually necessary for some answer:');
softRows.forEach(r => console.log(r));
console.log('  (soft readings not listed are redundant: another route forces the same answers)');

// ---- hard run ----
const { a: hard, forced: hardForced } = summary('All rules, soft readings removed (only what Facts state + listed inferences)', { ...base, noSoft: true });
if (hard.leaves) {
  console.log(`Answers forced: ${hardForced.size} of ${KEYS.length}. Not forced (survivors):`);
  for (const k of KEYS) if (!hardForced.has(k)) console.log(`  ${label(k)}: ${domStr(k, hard.domains.get(k), 5)}`);
  const wrong = [...hardForced].filter(([k, v]) => v !== INTENDED_VALUES.get(k));
  if (wrong.length) console.log(`Forced to a NON-intended value: ${wrong.map(([k, v]) => `${k}=${v}`).join('; ')}`);
}

// ---- Schedule C on its own evidence: identity readings kept, every other soft reading removed ----
{
  const idSoft = new Set(['1.banner-lease', '1.winged-badge', '9.basement-post', '14.deduction', '11.truck', '8.zhao-post', 'cast.clay', '3.kiln']);
  const cfg: Config = { ...base, softOff: new Set(SOFT.filter(s => !idSoft.has(s.id)).map(s => s.id)) };
  const a = analyse(cfg, { samples: 6 });
  const f = forcedOf(a);
  const loose = KEYS.filter(k => k.startsWith('C') && !f.has(k));
  console.log(`\nSchedule C parts with no visible evidence (identity readings kept, all other soft readings removed; ${fmtCount(a)} solutions):`);
  for (const k of loose) console.log(`  ${label(k)}: ${domStr(k, a.domains.get(k), 4)}`);
}

// ---- trace ----
console.log('\nOrder of deduction (chapters added in order; "*" = forced only with soft readings; "?" = not proven, capped):');
{
  const ms = new Set<string>();
  let prev = new Map<string, string>();
  for (const [ch, ids] of CHAPTERS) {
    ids.forEach(x => ms.add(x));
    const cfg: Config = { moments: new Set(ms), off: new Set(), softOff: new Set() };
    const o = { leafCap: 3000, samples: 10, sampleLeaves: 80 };
    const fa = analyse(cfg, o), fh = analyse({ ...cfg, noSoft: true }, o);
    const fm = forcedOf(fa), fhm = forcedOf(fh);
    const per = ['A', 'B', 'C', 'D', 'E'].map(s => `${s} ${[...fm.keys()].filter(k => section(k) === s).length}`).join(', ');
    const fresh = [...fm].filter(([k, v]) => prev.get(k) !== v);
    console.log(`  + ${ch} (${ids.join(',')}): ${fm.size}/${KEYS.length} forced [${per}]; hard ${fhm.size}; solutions ${fmtCount(fa)}`);
    console.log(`      new: ${fresh.length ? fresh.map(([k, v]) => `${k}=${show(k, v)}${fhm.has(k) ? '' : '*'}`).join(', ') : '(none)'}`);
    prev = fm;
  }
}

// ---- brute force ----
console.log('\nBrute force: a player with NO understanding (every rule off, no soft readings, literal Facts only),');
console.log('confirming by the draft\'s rules. Guesses = entries submitted until the section is confirmed.');
{
  const cfg: Config = { moments: new Set(MOMENTS), off: new Set(RULE_NAMES), softOff: new Set(), noSoft: true };
  const a = analyse(cfg, { leafCap: 40, samples: 4, sampleLeaves: 20, prove: false });
  const stats = lastStats!;
  // A: per-line face domains by query; player-chosen batches of three, greedy smallest first.
  const leaseDom = LEASE.map((_, i) => {
    const s = new Set<number>();
    for (let f = 0; f < NF; f++) if (exists(cfg, [{ line: i, face: f, eq: true }], 50_000) !== false) s.add(f);
    return s;
  });
  let used = 0, open = LEASE.map((_, i) => i), aW = 0, aE = 0;
  const combos = (ls: number[]) => {
    let n = 0;
    const rec = (j: number, mask: number) => { if (j === ls.length) { n++; return; } for (const f of leaseDom[ls[j]]) if (!(mask & (1 << f))) rec(j + 1, mask | (1 << f)); };
    rec(0, used); return n;
  };
  while (open.length) {
    let best: number[] = [], bn = Infinity;
    const k = Math.min(3, open.length);
    const pick = (start: number, cur: number[]) => {
      if (cur.length === k) { const n = combos(cur); if (n < bn) { bn = n; best = [...cur]; } return; }
      for (let i = start; i < open.length; i++) { cur.push(open[i]); pick(i + 1, cur); cur.pop(); }
    };
    pick(0, []);
    aW += bn; aE += (bn + 1) / 2;
    for (const l of best) used |= 1 << FI.get(INTENDED.lease[LEASE[l]])!;
    open = open.filter(l => !best.includes(l));
  }
  // B: per chapter, product of per-moment cause domains (the act's face is visible; its line is
  // any line whose candidates include that face, or "guest" if the face can be off the lease).
  let bW = 0, bE = 0;
  const bDom = new Map<string, number>();
  for (const x of MOMENTS) {
    const o = OBS.find(ob => ob.m === x && ob.k === 'cause') as { who: string } | undefined;
    if (!o) { bDom.set(x, 15); continue; }
    if (o.who === 'cat') { bDom.set(x, 1); continue; }
    const f = FI.get(o.who.slice(5))!;
    const lines = leaseDom.filter(s => s.has(f)).length;
    const pinned = leaseDom.some(s => s.size === 1 && s.has(f));
    bDom.set(x, lines + (pinned ? 0 : 1));
  }
  for (const [, ids] of CHAPTERS) {
    let n = 1;
    for (const x of ids) n *= bDom.get(x)!;
    bW += n; bE += (n + 1) / 2;
  }
  // C: known rows cost their option count; unknown rows mean trying every option of every unevidenced pair.
  const cRows = stats.rowsN.map(Number), F = stats.poolF.map(Number), u = F.length, kk = stats.kNeed;
  const avgF = u ? F.reduce((x, y) => x + y, 0) / u : 0;
  const cW = cRows.reduce((x, y) => x + y, 0) + F.reduce((x, y) => x + y, 0) + Number(stats.preN);
  const cE = cRows.reduce((x, y) => x + (y + 1) / 2, 0) + kk * (avgF + 1) / 2 + (u - kk) * avgF * kk / (kk + 1) + (Number(stats.preN) + 1) / 2;
  // D: guess the household of the lowest unconfirmed tenant among the rest (subsets), unless forced.
  let dW = 0, dE = 0, rem = LEASE.length;
  const groups = [...INTENDED.households].sort((x, y) => LEASE.indexOf(x[0]) - LEASE.indexOf(y[0]));
  for (const g of groups) {
    const d = a.domains.get('D:' + g[0]);
    const n = d && d.size === 1 && ![...d][0].startsWith('~') ? 1 : 2 ** (rem - 1);
    dW += n; dE += (n + 1) / 2; rem -= g.length;
  }
  // E: all three together.
  const eN = stats.breachN * stats.admitN;
  const rows: [string, number, number, string][] = [
    ['A lease (3 at a time)', aW, aE, `per-line candidates ${leaseDom.map(s => s.size).join('/')}`],
    ['B damage (per chapter)', bW, bE, `per-moment candidates ${MOMENTS.map(x => bDom.get(x)).join('/')}`],
    ['C Schedule C (per row)', cW, cE, `${cRows.length} rows evidenced, ${kk} of ${u} pairs unknown at ~${Math.round(avgF)} options each; pre-printed ${stats.preN}`],
    ['D households (per household)', dW, dE, 'subset guessing, lowest unconfirmed tenant first'],
    ['E closing (all three)', eN, (eN + 1) / 2, `lessor x breach pairs ${stats.breachN}, admitter ${stats.admitN}; readable only after A and B confirm`],
  ];
  for (const [n, w, e, why] of rows) console.log(`  ${n.padEnd(30)} worst ${String(Math.round(w)).padStart(6)}   expected ${String(Math.round(e)).padStart(6)}   ${why}`);
  const cheapest = rows.reduce((x, y) => (y[1] < x[1] ? y : x));
  console.log(`  Cheapest to brute-force: ${cheapest[0]} (worst ${Math.round(cheapest[1])}).`);
}

console.log(`\nSoft readings (${SOFT.length}): each is a reading neither the Facts text nor a listed inference states`);
for (const s of SOFT) console.log(`  - ${s.id}: ${s.soft}${s.needs ? ` [needs rule ${s.needs.join(', ')}]` : ''}`);
console.log('\nGaps and contradictions in design.md found while encoding:');
for (const g of GAPS) console.log('  - ' + g);
console.log(`\nDone in ${Date.now() - t0} ms`);
