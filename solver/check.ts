// CLI: node solver/check.ts
// Prints solution count, whether the intended solution survives, and for each
// answer whether it is forced, by which clues (remove-one analysis), and
// whether any single clue forces it on its own.

import { CLUES, DAMAGE, FACES, NAMES, INTENDED } from './clues.ts';
import { analyse, violated, householdKey, type Domains } from './solve.ts';

const t0 = Date.now();

// Face labels annotated with the intended person, for readability.
const who: Record<string, string> = {};
for (const [n, f] of Object.entries(INTENDED.nameFace)) who[f] = n.split(' ')[0];
const show = (v: string) => v.replace(/\b(teal|rust|mustard|violet|navy|red|green|yellow)\b/g, f => `${f}[${who[f]}]`);

const labels = FACES.map(f => INTENDED.households.findIndex(h => h.includes(f)));
const intended: Record<string, string> = {};
for (const n of NAMES) intended['name:' + n] = INTENDED.nameFace[n];
for (const d of Object.keys(DAMAGE)) intended['damage:' + d] = INTENDED.damage[d];
FACES.forEach((f, i) => { intended['household:' + f] = householdKey(labels, i); });
for (const f of FACES) intended['bird:' + f] = INTENDED.faceBird[f];

const answers = Object.keys(intended).filter(k => !k.startsWith('bird:'));
const birds = Object.keys(intended).filter(k => k.startsWith('bird:'));
const label = (k: string) => k.startsWith('damage:') ? 'damage ' + DAMAGE[k.slice(7)]
  : k.startsWith('household:') ? 'household of ' + show(k.slice(10)) : k.replace(':', ' ');

const full = analyse(CLUES, true);
const forced = (d: Domains, k: string) => d.get(k)!.size === 1;

// Remove-one and single-clue runs.
const critical = new Map<string, string[]>();
const alone = new Map<string, string[]>();
for (const k of Object.keys(intended)) { critical.set(k, []); alone.set(k, []); }
for (const c of CLUES) {
  const without = analyse(CLUES.filter(x => x !== c)).domains;
  const only = analyse([c]).domains;
  for (const k of Object.keys(intended)) {
    if (forced(full.domains, k) && !forced(without, k)) critical.get(k)!.push(c.id);
    if (forced(only, k)) alone.get(k)!.push(c.id);
  }
}

console.log(`Clues: ${CLUES.length} (${CLUES.filter(c => c.soft).length} soft readings)`);
console.log(`Consistent solutions: ${full.count}${full.countCapped ? '+ (capped)' : ''}`);
const bad = violated(CLUES, INTENDED);
console.log(`Intended solution consistent with clues: ${bad.length ? 'NO, breaks ' + bad.join(', ') : 'yes'}`);
const inSet = Object.keys(intended).every(k => full.domains.get(k)!.has(intended[k]));
console.log(`Intended values all survive: ${inSet ? 'yes' : 'no'}\n`);

const report = (keys: string[]) => {
  for (const k of keys) {
    const d = full.domains.get(k)!;
    if (d.size === 0) { console.log(`  ${label(k)}: NO SURVIVING VALUE`); continue; }
    if (d.size > 1) {
      console.log(`  ${label(k)}: NOT FORCED, survivors: ${[...d].map(show).join(' | ')}`);
      continue;
    }
    const v = [...d][0];
    const crit = critical.get(k)!, al = alone.get(k)!;
    console.log(`  ${label(k)}: forced = ${show(v)}${v === intended[k] ? '' : ' (NOT the intended ' + show(intended[k]) + ')'}`);
    console.log(`      needs: ${crit.length ? crit.join(', ') : '(no single clue; redundant routes)'}` +
      `${al.length ? '   | forced alone by: ' + al.join(', ') : ''}`);
  }
};
console.log(`Answers (${answers.length}):`);
report(answers);
console.log(`\nIntermediate (face -> bird):`);
report(birds);

const useful = new Set([...critical.values()].flat());
const idle = CLUES.filter(c => !useful.has(c.id)).map(c => c.id);
console.log(`\nClues not individually needed for any forced value: ${idle.join(', ') || '(none)'}`);
console.log(`\nDone in ${Date.now() - t0} ms`);
