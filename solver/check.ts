// CLI: node solver/check.ts [--without <momentId>]...   (also --without=1,G1)
//
// For the full fact set, and again with every soft fact removed, prints:
//   - number of consistent answer sheets (43 answers each)
//   - whether design.md's intended answers are among them (and which facts contradict them)
//   - every answer: forced or not; survivors if not; if forced, which facts are
//     each necessary (removing it un-forces the answer) and which force it alone.

import { FACTS, LEASE, MOMENTS, DAMAGE, CLOSING, FACE_LABEL, INTENDED, MISSING, type Fact } from './clues.ts';
import { analyse, exists, isForced, answerKeys, type Restriction } from './solve.ts';

const t0 = Date.now();

// ---- args ----
const without: string[] = [];
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--without') without.push(...(argv[++i] ?? '').split(','));
  else if (a.startsWith('--without=')) without.push(...a.slice(10).split(','));
  else { console.error(`unknown argument ${a}\nusage: node solver/check.ts [--without <momentId>]`); process.exit(2); }
}
for (const w of without) if (!MOMENTS.includes(w)) { console.error(`unknown moment "${w}"; moments: ${MOMENTS.join(' ')}`); process.exit(2); }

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
for (const k of Object.keys(CLOSING)) intended.set('closing:' + k, INTENDED.closing[k]);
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

function summary(title: string, facts: Fact[]): void {
  console.log(`\n=== ${title}: ${facts.length} facts (${facts.filter(f => f.soft).length} soft) ===`);
  const a = analyse(facts);
  if (a.unsat) { console.log(`Facts contradict each other: ${a.unsat}`); return; }
  const cnt = a.count.toString();
  const shown = cnt.length > 12 ? `${cnt[0]}.${cnt.slice(1, 3)}e+${cnt.length - 1}` : cnt;
  console.log(`Consistent solutions: ${a.capped ? 'at least ' : a.approx ? 'about ' : ''}${shown}` +
    `${a.capped ? '  [enumeration capped; per-answer survivors below come from exact existence queries]' : ''}`);

  const ok = exists(facts, intendedRestr);
  if (ok === true) console.log('Intended solution among them: yes');
  else {
    const breakers = facts.filter(f => exists([f], intendedRestr) === false).map(fid);
    console.log(`Intended solution among them: ${ok === 'unknown' ? 'UNKNOWN (budget)' : 'NO'}` +
      `${breakers.length ? '; contradicted alone by: ' + breakers.join(', ') : '; no single fact contradicts it (a combination does)'}`);
  }

  const keys = answerKeys();
  const forced: [string, string][] = [];
  for (const k of keys) {
    const d = a.domains.get(k)!;
    if (d.size === 1 && ![...d][0].startsWith('~') && ![...d][0].startsWith('?')) forced.push([k, [...d][0]]);
  }
  // remove-one and single-fact runs, only for forced answers
  const needs = new Map<string, string[]>(forced.map(([k]) => [k, []]));
  const alone = new Map<string, string[]>(forced.map(([k]) => [k, []]));
  for (const f of facts) {
    const rest = facts.filter(x => x !== f);
    for (const [k, v] of forced) {
      const r1 = isForced(rest, k, v);
      if (r1 !== true) needs.get(k)!.push(fid(f) + (r1 === 'unknown' ? '?' : ''));
      const r2 = isForced([f], k, v);
      if (r2 === true) alone.get(k)!.push(fid(f));
    }
  }
  const notForced = keys.filter(k => !forced.some(([x]) => x === k));
  console.log(`Answers: ${forced.length} forced, ${notForced.length} not forced (of ${keys.length})`);
  for (const k of keys) {
    const d = [...a.domains.get(k)!];
    const f = forced.find(([x]) => x === k);
    const iv = intended.get(k)!;
    if (!f) {
      const miss = d.includes(iv) || d.some(v => v.startsWith('~')) ? '' : `   [intended ${showVal(k, iv)} NOT among them]`;
      console.log(`  ${label(k)}: NOT FORCED (${d.length}${d.some(v => v.startsWith('~')) ? '+' : ''}): ${d.map(v => showVal(k, v)).join(' | ')}${miss}`);
    } else {
      const v = f[1];
      console.log(`  ${label(k)}: forced = ${showVal(k, v)}${v === iv ? '' : `   [NOT the intended ${showVal(k, iv)}]`}`);
      const n = needs.get(k)!, al = alone.get(k)!;
      console.log(`      necessary: ${n.length ? n.join(', ') : '(none singly; redundant routes)'}${al.length ? '   | forced alone by: ' + al.join(', ') : ''}`);
    }
  }
  const used = new Set([...needs.values()].flat().map(s => s.replace('?', '')));
  const idle = facts.filter(f => !used.has(fid(f))).map(fid);
  console.log(`Facts not individually necessary for any forced answer (${idle.length}): ${idle.join(', ') || '(none)'}`);
}

const active = FACTS.filter(f => !without.includes(f.m));
if (without.length) console.log(`Without moment(s) ${without.join(', ')}: dropped ${FACTS.length - active.length} facts`);
summary('All facts' + (without.length ? ` minus ${without.join(', ')}` : ''), active);
summary('Soft facts removed', active.filter(f => !f.soft));
console.log(`\nMissing clues (needed by the intended routes, not in any Shows bullet, NOT encoded):`);
for (const s of MISSING) console.log('  - ' + s);
console.log(`\nDone in ${Date.now() - t0} ms`);
