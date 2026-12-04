// The design's "Intended inferences" (draft 5), one named rule each, switchable
// with --no-rule. A rule reads literal observations and emits constraints. Two
// bullets hold two sentences each; each sentence is its own rule.
//
// `literal` is not a rule: it turns observations that need no inference into
// constraints (see the header of clues.ts).

import { SURNAME, type Obs, type Con } from './clues.ts';

type Rule = { name: string; text: string; apply: (obs: Obs[]) => Con[] };
const of = <K extends Obs['k']>(obs: Obs[], k: K) => obs.filter(o => o.k === k) as Extract<Obs, { k: K }>[];

const LOGO: Record<string, string> = { "potter's wheel": 'pottery', 'ball of wool': 'knitting' };
const HOLDING = new Set(['holds', 'wears', 'plays', 'pulls', 'packing']);

export const RULES: Rule[] = [
  { name: 'dm-screen', text: 'The person behind the game screen is the one the roster calls DM.',
    apply: obs => of(obs, 'roster').some(r => r.character === 'DM')
      ? of(obs, 'screen').map(s => ({ c: 'same', a: 'character:DM', b: s.who })) : [] },
  { name: 'sheet-owner', text: "A character sheet in front of a seated player is that player's.",
    apply: obs => of(obs, 'sheet').map(s => ({ c: 'same', a: 'character:' + s.character, b: s.who })) },
  { name: 'held-sticker', text: "A sticker on something a person holds, wears, plays or is packing is that person's sticker.",
    apply: obs => of(obs, 'holds').filter(h => HOLDING.has(h.how)).flatMap(h =>
      of(obs, 'mark').filter(mk => mk.obj === h.obj).map(mk => ({ c: 'same', a: 'sticker:' + mk.sticker, b: h.who }) as Con)) },
  { name: 'box-given', text: 'A box held out towards someone is being given.',
    apply: obs => of(obs, 'heldOut').filter(h => h.obj === 'box').map(h => ({ c: 'given', who: h.who, obj: h.obj, to: h.to })) },
  { name: 'calendar-couple', text: 'Two stickers side by side on a calendar date are a declared couple.',
    apply: obs => of(obs, 'calendar').flatMap(p => p.pairs.flatMap(([x, y]) => {
      const a = 'sticker:' + x, b = 'sticker:' + y;
      const out: Con[] = [{ c: 'rel', a, b }, { c: 'declared', a, b }];
      if (p.month === 'next') out.push({ c: 'continuing', a, b }); // still a declared couple after move-out
      return out;
    })) },
  { name: 'calendar-crossed', text: 'A crossed-through pair has ended.',
    apply: obs => of(obs, 'calendar').flatMap(p => p.crossed.map(([x, y]) => ({ c: 'ended', a: 'sticker:' + x, b: 'sticker:' + y }) as Con)) },
  { name: 'photo-married', text: 'A framed wedding photograph means married.',
    apply: obs => of(obs, 'photo').flatMap(p => [{ c: 'rel', a: p.a, b: p.b }, { c: 'married', a: p.a, b: p.b }] as Con[]) },
  { name: 'banner', text: 'The banner names the person everyone is turned towards.',
    apply: obs => of(obs, 'banner').flatMap(b => of(obs, 'turnedTo').filter(t => t.m === b.m)
      .map(t => ({ c: 'same', a: 'nick:' + b.name, b: t.who }) as Con)) },
  { name: 'parcel-logo', text: "A parcel's logo says what is in it.",
    apply: obs => of(obs, 'parcel').filter(p => LOGO[p.logo]).map(p => ({ c: 'parcelFor', lease: p.lease, activity: LOGO[p.logo] })) },
  { name: 'thirteen', text: 'Thirteen faces and twelve lease lines: the one who hides in a wardrobe and appears on no rota, roster or calendar is not a tenant.',
    apply: obs => of(obs, 'wearsItem').filter(w => of(obs, 'wardrobeItem').some(i => i.item === w.item))
      .map(w => ({ c: 'notTenant', who: w.who })) },
  { name: 'arch-maker', text: 'The person who made the arch is one of its two initials, and is kneeling to the other.',
    apply: obs => of(obs, 'kneels').flatMap(k => of(obs, 'carved').filter(c => c.obj === k.obj)
      .map(c => ({ c: 'initials', who: k.who, to: k.to, initials: c.initials }) as Con)) },
  { name: 'vehicle-leaves', text: 'Belongings in a vehicle mean that person is leaving in it.',
    apply: obs => of(obs, 'inVehicle').length ? [{ c: 'flag', name: 'vehLeaves' }] : [] },
  { name: 'no-belongings-stays', text: 'A person with no belongings in any vehicle is not leaving.',
    apply: obs => of(obs, 'inVehicle').length ? [{ c: 'flag', name: 'staysWithout' }] : [] },
  { name: 'company', text: 'The company on the instruction letter, the card, the plate and the tutor book is one company, and the person with all four runs it.',
    apply: obs => {
      const need = ['instruction letter', 'card', 'plate', 'tutor book'];
      const cs = of(obs, 'company');
      const who = new Set(cs.map(c => c.who));
      if (who.size !== 1 || !need.every(n => cs.some(c => c.obj === n))) return [];
      return [{ c: 'lessor', who: [...who][0] }];
    } },
];
export const RULE_NAMES = RULES.map(r => r.name);

export function literal(obs: Obs[]): Con[] {
  const out: Con[] = [];
  for (const o of obs) {
    switch (o.k) {
      case 'cause': out.push({ c: 'cause', m: o.m, who: o.who }); break;
      case 'rota': out.push({ c: 'same', a: 'lease:' + SURNAME[o.surname], b: 'sticker:' + o.sticker }); break;
      case 'roster': out.push({ c: 'same', a: 'character:' + o.character, b: 'sticker:' + o.sticker }); break;
      case 'badge': out.push({ c: 'same', a: 'lease:' + o.lease, b: o.who }); break;
      case 'mark': out.push({ c: 'owns', obj: o.obj, who: 'sticker:' + o.sticker }); break;
      case 'does': out.push({ c: 'activity', who: o.who, activity: o.activity }); break;
      case 'calendar': out.push({ c: 'calendar', month: o.month, pairs: o.pairs, crossed: o.crossed }); break;
      case 'photo': out.push({ c: 'photo', a: o.a, b: o.b }); break;
      case 'inVehicle': out.push({ c: 'inVehicle', vehicle: o.vehicle, obj: o.obj }); break;
      default: break;
    }
  }
  return out;
}
