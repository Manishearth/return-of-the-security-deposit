// CLI: node solver/check.ts [--without <ids>] [--only <ids>]
//   ids: moment ids (1,2,G1,...,14) or chapter names (ch1..ch6, epilogue), comma-separated.
//   --without drops those moments' facts; --only keeps only those (plus the lease, which is
//   always there). Both also accept the --flag=value form.
//
// For the selected facts, and again with every soft fact removed, prints:
//   - number of consistent answer sheets (45 answers each)
//   - whether design.md's intended answers are among them (and which facts contradict them)
//   - every answer: forced or not; survivors if not; if forced, which facts are
//     each necessary (removing it un-forces the answer) and which force it alone.
// The default report (no flags) also prints the order-of-deduction trace by chapter.

import { FACTS, LEASE, MOMENTS, CHAPTERS, DAMAGE, CLOSING, CLOSING_KEYS, FACE_LABEL, INTENDED, GAPS, type Fact } from './clues.ts';
import { analyse, exists, isForced, forcedMap, answerKeys, type Restriction } from './solve.ts';

const t0 = Date.now();

// ---- args ----
const without: string[] = [], only: string[] = [];
const argv = process.argv.slice(2);
const usage = 'usage: node solver/check.ts [--without <ids>] [--only <ids>]   (ids: moments or ch1..ch6, epilogue)';
const expand = (s: string) => s.split(',').filter(Boolean).flatMap(x => CHAPTERS.find(([c]) => c === x)?.[1] ?? [x]);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--without') without.push(...expand(argv[++i] ?? ''));
  else if (a.startsWith('--without=')) without.push(...expand(a.slice(10)));
  else if (a === '--only') only.push(...expand(argv[++i] ?? ''));
  else if (a.startsWith('--only=')) only.push(...expand(a.slice(7)));
  else { console.error(`unknown argument ${a}\n${usage}`); process.exit(2); }
}
for (const w of [...without, ...only]) if (!MOMENTS.includes(w)) { console.error(`unknown moment "${w}"; moments: ${MOMENTS.join(' ')}\n${usage}`); process.exit(2); }

const fid = (f: Fact) => `${f.m}.${f.id}`;
{
  const ids = new Set<string>();
  for (const f of FACTS) { if (ids.has(fid(f))) throw new Error('duplicate fact id ' + fid(f)); ids.add(fid(f)); }
}

// ---- intended answers ----
const intended = new Map<string, string>();
for (const l of LEASE) intended.set('lease:' + l, INTENDED.lease[l]);
for (const x of MOMENTS) intended.set('cause:' + x, INTENDED.cause[x]);
const groupStr = (g: string[]) => [...g].sort((a, b) => LEASE.indexOf(a) - LEASE.indexOf(b)).join(' + ');
for (const g of INTENDED.households) for (const l of g) intended.set('household:' + l, groupStr(g));
for (const k of CLOSING_KEYS) intended.set('closing:' + k, INTENDED.closing[k]);
const intendedRestr: Restriction[] = [
  ...[...intended].filter(([k]) => !k.startsWith('household:')).map(([key, value]) => ({ key, op: 'eq' as const, value })),
  { key: 'households:all', op: 'eq', value: INTENDED.households.map(groupStr).sort().join(' | ') },
];

// ---- display ----
const showVal = (k: string, v: string) => k.startsWith('lease:') && FACE_LABEL[v] ? `${v}(${FACE_LABEL[v]})` : v;
const label = (k: string) => {
  const [kind, name] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)];
  if (kind === 'lease') return `lease ${name}`;
  if (kind === 'cause') return `cause ${name} (${DAMAGE[name]})`;
  if (kind === 'household') return `household of ${name}`;
  return `closing: ${CLOSING[name]}`;
};
const short = (k: string, v: string) => `${k.replace(/^(\w+):/, '$1 ')}=${showVal(k, v)}`;

type Result = { forced: Map<string, string>; needs: Map<string, string[]>; alone: Map<string, string[]> };

function summary(title: string, facts: Fact[]): Result | null {
  console.log(`\n=== ${title}: ${facts.length} facts (${facts.filter(f => f.soft).length} soft) ===`);
  const a = analyse(facts);
  if (a.unsat) { console.log(`Facts contradict each other: ${a.unsat}`); return null; }
  const cnt = a.count.toString();
  const shown = cnt.length > 12 ? `${cnt[0]}.${cnt.slice(1, 3)}e+${cnt.length - 1}` : cnt;
  console.log(`Consistent solutions: ${a.capped ? 'at least ' : a.approx ? 'about ' : ''}${shown}` +
    `${a.capped ? '  [enumeration capped; per-answer survivors below come from existence queries]' : ''}`);

  const ok = exists(facts, intendedRestr);
  if (ok === true) console.log('Intended solution among them: yes');
  else {
    const breakers = facts.filter(f => exists([f], intendedRestr) === false).map(fid);
    console.log(`Intended solution among them: ${ok === 'unknown' ? 'UNKNOWN (budget)' : 'NO'}` +
      `${breakers.length ? '; contradicted alone by: ' + breakers.join(', ') : '; no single fact contradicts it (a combination does)'}`);
  }

  const keys = answerKeys();
  const forced = new Map<string, string>();
  for (const k of keys) {
    const d = a.domains.get(k)!;
    const v = [...d][0];
    if (d.size === 1 && !v.startsWith('~') && !v.startsWith('?')) forced.set(k, v);
  }
  const needs = new Map<string, string[]>([...forced.keys()].map(k => [k, []]));
  const alone = new Map<string, string[]>([...forced.keys()].map(k => [k, []]));
  for (const f of facts) {
    const rest = facts.filter(x => x !== f);
    for (const [k, v] of forced) {
      const r1 = isForced(rest, k, v);
      if (r1 !== true) needs.get(k)!.push(fid(f) + (r1 === 'unknown' ? '?' : ''));
      if (isForced([f], k, v) === true) alone.get(k)!.push(fid(f));
    }
  }
  console.log(`Answers: ${forced.size} forced, ${keys.length - forced.size} not forced (of ${keys.length})`);
  for (const k of keys) {
    const d = [...a.domains.get(k)!];
    const iv = intended.get(k)!;
    const v = forced.get(k);
    if (v === undefined) {
      const miss = d.includes(iv) || d.some(x => x.startsWith('~')) ? '' : `   [intended ${showVal(k, iv)} NOT among them]`;
      console.log(`  ${label(k)}: NOT FORCED (${d.length}${d.some(x => x.startsWith('~')) ? '+' : ''}): ${d.map(x => showVal(k, x)).join(' | ')}${miss}`);
    } else {
      console.log(`  ${label(k)}: forced = ${showVal(k, v)}${v === iv ? '' : `   [NOT the intended ${showVal(k, iv)}]`}`);
      const n = needs.get(k)!, al = alone.get(k)!;
      console.log(`      necessary: ${n.length ? n.join(', ') : '(none singly; redundant routes)'}${al.length ? '   | forced alone by: ' + al.join(', ') : ''}`);
    }
  }
  const used = new Set([...needs.values()].flat().map(s => s.replace('?', '')));
  const idle = facts.filter(f => !used.has(fid(f))).map(fid);
  console.log(`Facts not individually necessary for any forced answer (${idle.length}): ${idle.join(', ') || '(none)'}`);
  return { forced, needs, alone };
}

let active = FACTS;
if (only.length) active = active.filter(f => only.includes(f.m));
if (without.length) active = active.filter(f => !without.includes(f.m));
const scope = [only.length ? `only ${only.join(', ')}` : '', without.length ? `minus ${without.join(', ')}` : ''].filter(Boolean).join(', ');
if (scope) console.log(`Scope: ${scope} (plus the lease): ${active.length} of ${FACTS.length} facts`);

const all = summary('All facts' + (scope ? ` (${scope})` : ''), active);
const hard = summary('Soft facts removed', active.filter(f => !f.soft));

// ---- closing questions ----
console.log('\nClosing questions:');
for (const k of CLOSING_KEYS) {
  const key = 'closing:' + k;
  const h = hard?.forced.get(key), s = all?.forced.get(key);
  const softNeeds = (all?.needs.get(key) ?? []).filter(id => active.find(f => fid(f) === id.replace('?', ''))?.soft);
  let verdict: string;
  if (h !== undefined) verdict = `forced by visible (hard) facts = ${h}`;
  else if (s !== undefined) verdict = `forced only with soft facts = ${s}; necessary soft facts: ${softNeeds.join(', ') || '(none singly; redundant soft routes)'}`;
  else verdict = 'not forced even with soft facts';
  console.log(`  ${CLOSING[k]}: ${verdict}`);
}

// ---- order of deduction ----
if (!only.length && !without.length) {
  console.log('\nOrder of deduction (chapters added in order; "hard" = soft facts removed):');
  const ms: string[] = [];
  let prev = new Map<string, string>();
  for (const [ch, ids] of CHAPTERS) {
    ms.push(...ids);
    const fs = FACTS.filter(f => ms.includes(f.m));
    const fm = forcedMap(fs), fh = forcedMap(fs.filter(f => !f.soft));
    if (!fm) { console.log(`  + ${ch}: facts contradict each other`); continue; }
    const leaseN = [...fm.keys()].filter(k => k.startsWith('lease:')).length;
    const leaseH = fh ? [...fh.keys()].filter(k => k.startsWith('lease:')).length : 0;
    const fresh = [...fm].filter(([k]) => !prev.has(k));
    console.log(`  + ${ch} (${ids.join(',')}): ${fm.size}/45 forced, lease ${leaseN}/12  [hard: ${fh?.size ?? 0}/45, lease ${leaseH}/12]`);
    console.log(`      new: ${fresh.length ? fresh.map(([k, v]) => short(k, v) + (fh?.has(k) ? '' : '*')).join(', ') : '(none)'}`);
    prev = fm;
  }
  console.log('      (* = forced only with soft facts)');
}

console.log(`\nSoft facts (${active.filter(f => f.soft).length}): each is a reading the Facts text does not state`);
for (const f of active.filter(x => x.soft)) console.log(`  - ${fid(f)}: ${f.soft}`);
console.log('\nGaps and contradictions in design.md found while encoding:');
for (const s of GAPS) console.log('  - ' + s);
console.log(`\nDone in ${Date.now() - t0} ms`);
