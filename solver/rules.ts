// The design's "Intended inferences" (draft 6), one named rule per sentence,
// switchable with --no-rule. A rule reads literal observations and emits
// constraints. Where a bullet has several sentences, each is its own rule; the
// "Clay ...; knitting ..." sentence is one rule.
//
// `literal` is not a rule: it turns observations that need no inference into
// constraints (see the header of clues.ts).

import { SURNAME, LEASE, LEASE_DATE, CH1_DATE, type Obs, type Con } from './clues.ts';

export type Ctx = { on: (rule: string) => boolean; variant: (v: string) => boolean };
type Rule = { name: string; group: 'identity' | 'C' | 'closing'; text: string; apply: (obs: Obs[], ctx: Ctx) => Con[] };
const of = <K extends Obs['k']>(obs: Obs[], k: K) => obs.filter(o => o.k === k) as Extract<Obs, { k: K }>[];
const pairs = (a: string, b: string) => ({ a, b });

const LOGO: Record<string, string> = { "potter's wheel": 'pottery', 'ball of wool': 'knitting' };
const HOLDING = new Set(['holds', 'wears', 'plays', 'pulls', 'packing']);

export const RULES: Rule[] = [
  // ---- identity ----
  { name: 'banner', group: 'identity', text: 'The banner names the person everyone is turned towards, and that person moved in on the day of chapter 1.',
    apply: obs => {
      if (!of(obs, 'banner').length) return [];
      const lines = LEASE.filter(l => LEASE_DATE[l] === CH1_DATE);
      return lines.length === 1 ? of(obs, 'turnedTo').filter(t => t.m === of(obs, 'banner')[0].m)
        .map(t => ({ c: 'same', a: 'lease:' + lines[0], b: t.who }) as Con) : [];
    } },
  { name: 'held-sticker', group: 'identity', text: "A sticker on something a person holds as their own, wears, plays or is packing is that person's sticker.",
    apply: (obs, ctx) => {
      const held = of(obs, 'holds').filter(h => HOLDING.has(h.how)).map(h => ({ who: h.who, obj: h.obj }));
      // Without the next rule, holding something out is still holding it.
      if (!ctx.on('held-out-sticker')) held.push(...of(obs, 'heldOut').map(h => ({ who: h.who, obj: h.obj })));
      return held.flatMap(h => of(obs, 'mark').filter(mk => mk.obj === h.obj)
        .map(mk => ({ c: 'same', a: 'sticker:' + mk.sticker, b: h.who }) as Con));
    } },
  { name: 'held-out-sticker', group: 'identity', text: 'A sticker on something being held out to someone else marks who made or owns it, not who is holding it.',
    apply: () => [] }, // blocks held-sticker on held-out objects; the maker/owner link is used only by method classification
  { name: 'sheet-owner', group: 'identity', text: "A character sheet in front of a seated player is that player's.",
    apply: obs => of(obs, 'sheet').map(s => ({ c: 'same', a: 'character:' + s.character, b: s.who })) },
  { name: 'dm-screen', group: 'identity', text: 'The person behind the game screen is the one the roster calls DM.',
    apply: obs => of(obs, 'roster').some(r => r.character === 'DM')
      ? of(obs, 'screen').map(s => ({ c: 'same', a: 'character:DM', b: s.who })) : [] },
  { name: 'post-at-door', group: 'identity', text: 'Post lying at a room\'s door is addressed to someone who lives in that room.',
    apply: obs => of(obs, 'postAt').map(p => ({ c: 'livesIn', who: 'lease:' + p.lease, room: p.room })) },
  { name: 'kit-room', group: 'identity', text: 'The person whose kit fills a room lives in it.',
    apply: obs => of(obs, 'kitIn').map(p => ({ c: 'livesIn', who: p.who, room: p.room })) },
  { name: 'winged-badge', group: 'identity', text: 'A badge printed on an envelope and worn on a cap belongs to one person.',
    apply: obs => of(obs, 'envelopeBadge').flatMap(e => of(obs, 'capBadge').filter(c => c.badge === e.badge)
      .map(c => ({ c: 'same', a: 'lease:' + e.lease, b: c.who }) as Con)) },
  { name: 'parcel-logo', group: 'identity', text: "A parcel's logo says what is in it.",
    apply: obs => of(obs, 'parcel').filter(p => LOGO[p.logo]).map(p => ({ c: 'parcelFor', lease: p.lease, activity: LOGO[p.logo] })) },
  { name: 'clay-knitting', group: 'identity', text: 'Clay on the arms means the potter; knitting in the hands means the knitter.',
    apply: obs => [
      ...of(obs, 'clayArms').map(c => ({ c: 'activity', who: c.who, activity: 'pottery' }) as Con),
      ...of(obs, 'knits').map(c => ({ c: 'activity', who: c.who, activity: 'knitting' }) as Con),
    ] },
  { name: 'arch-maker', group: 'identity', text: 'The person who made the arch is the B of its two initials, and is kneeling to the other.',
    apply: obs => of(obs, 'kneels').flatMap(k => of(obs, 'carved').filter(c => c.obj === k.obj && c.initials.includes('B'))
      .map(c => ({ c: 'initials', who: k.who, whoLetter: 'B', to: k.to, toLetter: c.initials.find(x => x !== 'B')! }) as Con)) },
  { name: 'thirteen', group: 'identity', text: 'Thirteen faces and twelve lease lines: the one who hides in a wardrobe and appears on no rota, roster or calendar is not a tenant.',
    apply: obs => of(obs, 'hides').filter(h => h.place === 'wardrobe').map(h => ({ c: 'notTenant', who: h.who })) },

  // ---- Schedule C ----
  { name: 'calendar-couple', group: 'C', text: 'Two stickers side by side on a calendar day are a declared couple.',
    apply: obs => of(obs, 'calendar').flatMap(p => p.pairs.flatMap(([x, y]) => {
      const a = 'sticker:' + x, b = 'sticker:' + y;
      return [{ c: 'rel', a, b }, { c: 'declared', a, b }] as Con[];
    })) },
  { name: 'single-entries', group: 'C', text: 'Two single entries on one day are not a pair.',
    apply: (obs, ctx) => of(obs, 'calendar').flatMap(p => {
      const out: Con[] = [];
      const days = [...new Set(p.singles.map(s => s[0]))];
      for (const d of days) {
        const ss = p.singles.filter(s => s[0] === d);
        for (let i = 0; i < ss.length; i++) for (let j = i + 1; j < ss.length; j++) {
          const pr = pairs('sticker:' + ss[i][1], 'sticker:' + ss[j][1]);
          out.push({ c: 'notDeclared', ...pr });
          if (ctx.variant('single-entries-no-line')) out.push({ c: 'noLine', ...pr });
        }
      }
      return out;
    }) },
  { name: 'photo-married', group: 'C', text: 'A framed wedding photograph means married.',
    apply: obs => of(obs, 'photo').flatMap(p => [{ c: 'rel', a: p.a, b: p.b }, { c: 'married', a: p.a, b: p.b }] as Con[]) },
  { name: 'no-photo-partners', group: 'C', text: 'A declared couple with no wedding photograph anywhere in the house are partners.',
    apply: () => [{ c: 'flag', name: 'noPhotoPartners' }] },
  { name: 'kiss-undeclared', group: 'C', text: 'Two people kissing who are never side by side on the calendar are undeclared.',
    apply: obs => of(obs, 'kiss').map(k => ({ c: 'kiss', a: k.a, b: k.b })) },
  { name: 'ending-act', group: 'C', text: 'An ending is one frozen act from the "how" list, done by one person and aimed at another.',
    apply: obs => [{ c: 'flag', name: 'endingAct' } as Con,
      ...of(obs, 'act').map(a => ({ c: 'ending', id: a.id, who: a.who, to: a.aim === 'direct' ? a.to : null, method: a.method }) as Con)] },
  { name: 'ender-is-actor', group: 'C', text: 'The one doing it ended it.',
    apply: () => [{ c: 'flag', name: 'enderIsActor' }] },
  { name: 'held-out-handed', group: 'C', text: 'Something held out towards a person is being handed to them.',
    apply: obs => of(obs, 'act').filter(a => a.aim === 'held-out' && a.to).map(a => ({ c: 'aim', id: a.id, to: a.to! })) },
  { name: 'continuing', group: 'C', text: "A couple still touching, or exchanging a key, or keeping each other's photograph, at move-out is continuing.",
    apply: obs => of(obs, 'together').map(t => ({ c: 'continuing', a: t.a, b: t.b })) },
  { name: 'not-relationship', group: 'C', text: 'Standing close, sharing a vehicle, or being handed something that was made for someone else is not a relationship.',
    apply: (obs, ctx) => {
      // Positive evidence never comes from closeness in this encoding; the rule's bite is the
      // handed clause: a made thing handed to someone other than the one it was measured on.
      const out: Con[] = of(obs, 'handed').filter(h => of(obs, 'measure').some(m => m.who === h.who && m.obj === h.obj && m.on !== h.to))
        .map(h => ({ c: 'noLine', a: h.who, b: h.to }));
      if (ctx.variant('strong-not-relationship')) out.push(...of(obs, 'close').map(c => ({ c: 'noLine', a: c.a, b: c.b }) as Con));
      return out;
    } },

  // ---- households and closing ----
  { name: 'vehicle-leaves', group: 'closing', text: 'Stickered belongings in a vehicle mean that person is leaving in it.',
    apply: obs => of(obs, 'inVehicle').length ? [{ c: 'flag', name: 'vehLeaves' }] : [] },
  { name: 'no-belongings-stays', group: 'closing', text: 'The person with nothing in any vehicle is not leaving.',
    apply: obs => of(obs, 'inVehicle').length ? [{ c: 'flag', name: 'staysWithout' }] : [] },
  { name: 'admitter', group: 'closing', text: 'Whoever brought the hiding place into the house, and holds it shut, admitted the person inside it.',
    apply: obs => {
      const hid = of(obs, 'hides').map(h => h.place);
      return of(obs, 'holdsShut').filter(s => hid.includes(s.obj) && of(obs, 'carries').some(c => c.who === s.who && c.obj === s.obj))
        .map(s => ({ c: 'admitter', who: s.who }));
    } },
  { name: 'company', group: 'closing', text: 'The company on the instruction letter, the card, the plate and the tutor book is one company, and the person with all four runs it.',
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
      case 'mark': out.push({ c: 'owns', obj: o.obj, who: 'sticker:' + o.sticker }); break;
      case 'calendar': out.push({ c: 'calendar', week: o.week, pairs: o.pairs }); break;
      case 'photo': out.push({ c: 'photo', a: o.a, b: o.b }); break;
      case 'inVehicle': out.push({ c: 'inVehicle', vehicle: o.vehicle, obj: o.obj }); break;
      case 'aimHint': out.push({ c: 'aim', id: o.act, to: o.to }); break;
      default: break;
    }
  }
  return out;
}
