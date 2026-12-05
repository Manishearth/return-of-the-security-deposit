// The scored moments. Each is a list of events in seconds from the start; the
// freeze, which is where the moment is revealed, is at `freeze`. A score tells
// what happened, in order, and never who did it: no voices, nothing that marks
// one person out. The present-day house has none.

import {
  chain,
  clank,
  cloth,
  creak,
  crunch,
  dig,
  drill,
  drum,
  engine,
  fire,
  flint,
  glass,
  haul,
  liquid,
  night,
  palm,
  patter,
  rain,
  rattle,
  rip,
  roll,
  saw,
  scrape,
  shutter,
  sizzle,
  skitter,
  snap,
  splinter,
  spray,
  step,
  stumble,
  tape,
  thud,
  tink,
  toss,
  transport,
  twang,
  tyres,
  type Chain,
  type Mix,
  type Talker,
} from "./synth";

export interface Cue {
  at: number;
  what: string;
  play: (m: Mix, t: number) => void;
}

export interface Score {
  id: string;
  freeze: number;
  seed: number;
  cues: Cue[];
}

/** The two sides of a row, as fast-forwarded tape: a lower, steadier voice and a higher, quicker one. */
export const TALKERS: Readonly<Record<"low" | "high", Talker>> = {
  low: { f0: 380, formant: 3.2, rate: 15, seed: 1 },
  high: { f0: 650, formant: 3.7, rate: 19, seed: 2 },
};

/** m1, the hall: two carrying, steady shuffling steps, a foot catches, a corner into plaster. */
const m1: Score = {
  id: "m1",
  freeze: 3.4,
  seed: 1,
  cues: [
    ...[0.05, 0.5, 0.95, 1.4].map((at) => ({ at, what: "front step", play: (m: Mix, t: number) => step(m, t, { weight: 1.4, scuff: 0.6, gain: 0.26, pan: -0.25 }) })),
    ...[0.27, 0.72, 1.17].map((at) => ({ at, what: "rear step", play: (m: Mix, t: number) => step(m, t, { weight: 1.5, scuff: 0.7, gain: 0.26, pan: 0.25 }) })),
    { at: 0.3, what: "wardrobe creaks", play: (m, t) => creak(m, t, 0.45, { f: 35, f2: 55, gain: 0.2 }) },
    { at: 0.2, what: "cloth", play: (m, t) => cloth(m, t, 1.2, { gain: 0.05 }) },
    { at: 1.2, what: "wardrobe creaks", play: (m, t) => creak(m, t, 0.4, { f: 40, f2: 50, gain: 0.18 }) },
    { at: 1.62, what: "rear foot catches, stumble", play: (m, t) => stumble(m, t, { gain: 0.38, pan: 0.25 }) },
    { at: 1.88, what: "wardrobe lurches", play: (m, t) => creak(m, t, 0.3, { f: 60, f2: 140, gain: 0.22 }) },
    { at: 2.3, what: "corner into plaster", play: (m, t) => { thud(m, t, { f: 95, decay: 0.12, knock: 1.2, gain: 0.55, pan: 0.35 }); crunch(m, t, 0.32, { gain: 0.5, lo: 400, hi: 3000, pan: 0.35 }); } },
    { at: 2.45, what: "bits patter down", play: (m, t) => patter(m, t, 0.95, { bits: 16, gain: 0.22, pan: 0.4 }) },
  ],
};

/** m2, the pantry door: the wardrobe jams in the doorway, a toolbox opens, a saw goes into the frame. */
const m2: Score = {
  id: "m2",
  freeze: 3.2,
  seed: 2,
  cues: [
    { at: 0.05, what: "wardrobe jams in the frame", play: (m, t) => { thud(m, t, { f: 85, decay: 0.12, knock: 1.1, gain: 0.45, pan: -0.2 }); creak(m, t + 0.02, 0.3, { f: 45, f2: 70, gain: 0.2, pan: -0.2 }); } },
    { at: 0.42, what: "shoved again, stuck", play: (m, t) => { thud(m, t, { f: 80, decay: 0.1, knock: 1, gain: 0.35, pan: -0.2 }); creak(m, t + 0.02, 0.35, { f: 60, f2: 40, gain: 0.18, pan: -0.2 }); } },
    { at: 1.0, what: "toolbox catches", play: (m, t) => { snap(m, t, { f: 1800, gain: 0.3, pan: 0.25 }); snap(m, t + 0.07, { f: 2000, gain: 0.25, pan: 0.3 }); } },
    { at: 1.15, what: "toolbox lid, tools shift", play: (m, t) => { creak(m, t, 0.15, { f: 70, f2: 50, body: 1.6, gain: 0.08, pan: 0.25 }); rattle(m, t + 0.12, 0.18, { f: 1300, rate: 30, gain: 0.18, pan: 0.25 }); } },
    { at: 1.55, what: "saw: short starting strokes", play: (m, t) => saw(m, t, 3, { period: 0.13, gain: 0.28, pan: 0.05 }) },
    { at: 2.0, what: "saw: full strokes into the frame", play: (m, t) => saw(m, t, 4, { period: 0.33, gain: 0.38, pan: 0.05 }) },
  ],
};

/** g1, game night: dice on the table, a chair creaks under someone standing, a swish of cloth, the lamp's fitting gives. */
const g1: Score = {
  id: "g1",
  freeze: 3.0,
  seed: 21,
  cues: [
    { at: 0.1, what: "dice rolled on the table", play: (m, t) => { patter(m, t, 0.45, { bits: 3, gain: 0.28, pan: 0.15 }); thud(m, t, { f: 300, decay: 0.03, knock: 0.6, gain: 0.08, pan: 0.15 }); } },
    { at: 0.75, what: "a chair creaks, someone stands on it", play: (m, t) => { creak(m, t, 0.35, { f: 55, f2: 90, body: 1.3, gain: 0.26, pan: -0.1 }); thud(m, t + 0.2, { f: 110, decay: 0.06, knock: 0.9, gain: 0.25, pan: -0.1 }); } },
    { at: 1.15, what: "a long gown swishes", play: (m, t) => cloth(m, t, 0.55, { gain: 0.16, pan: -0.05 }) },
    { at: 1.7, what: "the lamp swings, the fitting creaks", play: (m, t) => creak(m, t, 0.6, { f: 28, f2: 45, body: 1.8, gain: 0.22, pan: 0, wet: 0.3 }) },
    { at: 2.35, what: "plaster cracks", play: (m, t) => { crunch(m, t, 0.12, { lo: 800, hi: 4000, gain: 0.3, grains: 14 }); snap(m, t, { f: 3000, gain: 0.2 }); } },
    { at: 2.55, what: "the fitting strains", play: (m, t) => creak(m, t, 0.4, { f: 50, f2: 160, body: 1.8, gain: 0.26, wet: 0.3 }) },
    { at: 2.92, what: "the rose tears out of the ceiling (the freeze)", play: (m, t) => { splinter(m, t, { size: 0.6, gain: 0.4 }); crunch(m, t, 0.2, { lo: 600, hi: 3500, gain: 0.45 }); } },
  ],
};

/** g2, a moment later: a roller bag comes along the hall, the lamp comes down onto the table, a candle goes over, paper catches. */
const g2: Score = {
  id: "g2",
  freeze: 2.7,
  seed: 22,
  cues: [
    { at: 0.0, what: "a roller bag along the hall", play: (m, t) => roll(m, t, 1.5, { gain: 0.16, pan: 0.6, muffle: 2500 }) },
    { at: 0.25, what: "the fitting tears out, the flex twangs", play: (m, t) => { splinter(m, t, { size: 0.6, gain: 0.35 }); crunch(m, t, 0.2, { lo: 600, hi: 3500, gain: 0.35 }); twang(m, t + 0.04, { f: 85, decay: 0.45, drop: 0.12, gain: 0.25 }); } },
    { at: 0.7, what: "the lamp lands on the table", play: (m, t) => { thud(m, t, { f: 120, decay: 0.15, knock: 1.3, gain: 0.55 }); rattle(m, t, 0.2, { f: 1100, rate: 40, gain: 0.15 }); patter(m, t + 0.02, 0.5, { bits: 6, gain: 0.25 }); } },
    { at: 0.85, what: "plaster patters down on the table", play: (m, t) => patter(m, t, 0.8, { bits: 12, gain: 0.18, pan: -0.1 }) },
    { at: 1.35, what: "a candle knocked, wobbling", play: (m, t) => { thud(m, t, { f: 260, decay: 0.04, knock: 0.8, gain: 0.18, pan: 0.2 }); thud(m, t + 0.14, { f: 280, decay: 0.03, knock: 0.7, gain: 0.1, pan: 0.2 }); } },
    { at: 1.75, what: "paper catches", play: (m, t) => fire(m, t, 1.4, { size: 0.15, size2: 0.4, ignite: true, gain: 0.22, pan: 0.2 }) },
  ],
};

/** m3, the kitchen: spray, the cat bolts, the jar falls in silence, the smash at the freeze. */
const m3: Score = {
  id: "m3",
  freeze: 2.9,
  seed: 3,
  cues: [
    { at: 0.1, what: "spray", play: (m, t) => spray(m, t, { gain: 0.3, pan: 0.3 }) },
    { at: 0.48, what: "spray", play: (m, t) => spray(m, t, { gain: 0.3, pan: 0.3 }) },
    { at: 0.66, what: "cat lands and skitters", play: (m, t) => skitter(m, t, 0.5, { gain: 0.35, pan: 0.2, to: -0.6 }) },
    { at: 1.6, what: "cloth (hands fly)", play: (m, t) => cloth(m, t, 0.25, { gain: 0.08, pan: -0.1 }) },
    { at: 2.3, what: "jar leaves the fingers", play: (m, t) => tink(m, t, { gain: 0.08, pan: -0.1 }) },
    { at: 2.9, what: "jar smashes on the tiles (the freeze)", play: (m, t) => glass(m, t, { gain: 0.6, pan: -0.05 }) },
  ],
};

/** m4, the kitchen at night: a griddle frying, a spatula scraping out a jar, batter poured, a pancake turned, a board creaks at the door. */
const m4: Score = {
  id: "m4",
  freeze: 3.4,
  seed: 4,
  cues: [
    { at: 0.0, what: "the griddle frying", play: (m, t) => sizzle(m, t, 3.9, { flares: [1.25, 2.15], gain: 0.16, pan: -0.25 }) },
    { at: 0.35, what: "a spatula scrapes the jar", play: (m, t) => { scrape(m, t, 0.22, { f: 2600, f2: 1900, q: 4, grit: 0.8, gain: 0.18, pan: -0.35 }); tink(m, t + 0.2, { gain: 0.06, pan: -0.35 }); } },
    { at: 0.7, what: "and again", play: (m, t) => { scrape(m, t, 0.25, { f: 2400, f2: 1700, q: 4, grit: 0.8, gain: 0.2, pan: -0.35 }); tink(m, t + 0.23, { gain: 0.07, pan: -0.35 }); } },
    { at: 1.2, what: "batter onto the griddle", play: (m, t) => liquid(m, t, 0.3, { rate: 25, lo: 250, hi: 700, glug: 0.12, stream: 0.15, gain: 0.25, pan: -0.25 }) },
    { at: 2.1, what: "a pancake turned onto the griddle", play: (m, t) => { scrape(m, t - 0.08, 0.08, { f: 1500, f2: 1000, q: 1.5, grit: 0.5, gain: 0.12, pan: -0.25 }); thud(m, t, { f: 170, decay: 0.04, knock: 0.5, gain: 0.18, pan: -0.25 }); } },
    { at: 2.55, what: "the pancake onto the stack", play: (m, t) => thud(m, t, { f: 150, decay: 0.04, knock: 0.35, gain: 0.12, pan: -0.3 }) },
    { at: 2.9, what: "a floorboard at the door", play: (m, t) => creak(m, t, 0.35, { f: 35, f2: 50, body: 0.85, gain: 0.32, pan: 0.6 }) },
  ],
};

/** m5, the flowerbed in the rain: a spade into soil, a spadeful thrown, hands on a window above, the spade levers up with roots. */
const m5: Score = {
  id: "m5",
  freeze: 3.2,
  seed: 5,
  cues: [
    { at: 0.0, what: "rain, and on an umbrella", play: (m, t) => rain(m, t, 3.8, { drops: 280, fabric: 14, gain: 0.05 }) },
    { at: 0.2, what: "spade in", play: (m, t) => dig(m, t, { lift: false, gain: 0.45, pan: 0.1 }) },
    { at: 0.6, what: "soil thrown aside", play: (m, t) => toss(m, t, { gain: 0.4, pan: 0.3 }) },
    { at: 1.25, what: "spade in", play: (m, t) => dig(m, t, { lift: false, gain: 0.45, pan: 0.1 }) },
    { at: 1.65, what: "soil thrown aside", play: (m, t) => toss(m, t, { gain: 0.38, pan: 0.3 }) },
    { at: 2.25, what: "two hands on a window pane, above", play: (m, t) => { palm(m, t, { pane: true, gain: 0.12, pan: -0.4, muffle: 1800, wet: 0.3 }); palm(m, t + 0.06, { pane: true, gain: 0.1, pan: -0.35, muffle: 1800, wet: 0.3 }); } },
    { at: 2.5, what: "the spade goes in and levers up through roots (the freeze)", play: (m, t) => dig(m, t, { roots: 1, gain: 0.48, pan: 0.1 }) },
  ],
};

/** m6, the patio at night: a phone's shutter, a binder dropped, a scuff on the steps, a cat at a run, into the screen door. */
const m6: Score = {
  id: "m6",
  freeze: 3.0,
  seed: 6,
  cues: [
    { at: 0.0, what: "night air", play: (m, t) => night(m, t, 3.6, { gain: 0.03 }) },
    { at: 0.35, what: "a phone's shutter", play: (m, t) => shutter(m, t, { gain: 0.22, pan: -0.3 }) },
    { at: 0.85, what: "a binder dropped on the paving", play: (m, t) => { thud(m, t, { f: 140, decay: 0.06, knock: 1.4, gain: 0.35, pan: -0.3 }); snap(m, t + 0.005, { f: 1500, gain: 0.15, pan: -0.3 }); } },
    { at: 1.35, what: "someone half-rises on the steps", play: (m, t) => { step(m, t, { gain: 0.2, scuff: 0.8, pan: 0.4 }); cloth(m, t, 0.3, { gain: 0.07, pan: 0.4 }); } },
    { at: 1.75, what: "a cat at a run inside", play: (m, t) => skitter(m, t, 0.7, { gain: 0.3, pan: 0.7, to: 0.35, muffle: 3500 }) },
    { at: 2.6, what: "into the screen, the mesh tears (the freeze)", play: (m, t) => rip(m, t, 0.4, { strands: 14, gain: 0.32, pan: 0.35 }) },
  ],
};

/** m7, the living room the same night: the sofa as someone rises, a glass knocked, wine pouring onto the rug. */
const m7: Score = {
  id: "m7",
  freeze: 2.6,
  seed: 7,
  cues: [
    { at: 0.25, what: "sofa springs as someone half-rises", play: (m, t) => { creak(m, t, 0.4, { f: 30, f2: 48, body: 0.7, gain: 0.2, pan: 0.1 }); cloth(m, t + 0.05, 0.35, { gain: 0.08, pan: 0.1 }); } },
    { at: 0.5, what: "a hand grabs a wrist", play: (m, t) => cloth(m, t, 0.12, { gain: 0.1, pan: -0.1 }) },
    { at: 1.0, what: "the glass knocked", play: (m, t) => tink(m, t, { gain: 0.1, pan: 0.15 }) },
    { at: 1.15, what: "wine pours out", play: (m, t) => liquid(m, t, 1.5, { rate: 45, lo: 600, hi: 2200, stream: 0.4, gain: 0.3, pan: 0.15 }) },
    { at: 1.45, what: "and spatters on the rug", play: (m, t) => crunch(m, t, 1.2, { lo: 300, hi: 1500, gain: 0.12, grains: 70, pan: 0.2 }) },
  ],
};

/** m8, the upstairs hall: a mattress hauled out over the boards, steps on the stair, a tin dropped and spilling. */
const m8: Score = {
  id: "m8",
  freeze: 3.4,
  seed: 8,
  cues: [
    { at: 0.0, what: "a mattress hauled over the boards", play: (m, t) => haul(m, t, 3.9, { pull: 0.75, gain: 0.32, pan: -0.25 }) },
    ...[0.6, 1.05, 1.5].map((at) => ({ at, what: "steps up the stair", play: (m: Mix, t: number) => step(m, t, { gain: 0.22, scuff: 0.2, pan: 0.45 }) })),
    { at: 2.0, what: "a tin dropped on the boards", play: (m, t) => clank(m, t, { f: 520, damp: 3, bounces: 1, gain: 0.35, pan: 0.4 }) },
    { at: 2.12, what: "it spills", play: (m, t) => liquid(m, t, 0.6, { rate: 20, lo: 300, hi: 900, glug: 0.14, stream: 0.2, gain: 0.25, pan: 0.4 }) },
  ],
};

/** m9, the basement: drums through a door, a boot kicks it twice, it gives, the drums go on, boots in, a bin bag, a sticker peeled. */
const m9: Score = {
  id: "m9",
  freeze: 3.2,
  seed: 9,
  cues: [
    // A rock beat at 120 bpm: muffled through the door, then open once it is down.
    ...[0, 0.25, 0.5, 0.75, 1.0, 1.25].flatMap((x, i) => [
      { at: x, what: "drums through the door", play: (m: Mix, t: number) => drum(m, t, i % 2 ? "snare" : "kick", { gain: 0.2, muffle: 450 }) },
      { at: x + 0.125, what: "hat through the door", play: (m: Mix, t: number) => drum(m, t, "hat", { gain: 0.18, muffle: 450 }) },
    ]),
    { at: 0.82, what: "a boot hits the door", play: (m, t) => { thud(m, t, { f: 75, decay: 0.15, knock: 1.5, gain: 0.4 }); rattle(m, t, 0.25, { f: 1500, rate: 35, gain: 0.2 }); } },
    { at: 1.38, what: "a boot again: the door splits and bursts in", play: (m, t) => { thud(m, t, { f: 70, decay: 0.18, knock: 1.6, gain: 0.42 }); splinter(m, t + 0.01, { size: 1.2, gain: 0.45 }); clank(m, t + 0.05, { f: 1400, bounces: 0, gain: 0.15 }); } },
    { at: 1.5, what: "the drums, open", play: (m, t) => { drum(m, t, "kick", { gain: 0.22, pan: -0.35 }); drum(m, t, "hat", { gain: 0.2, pan: -0.35 }); } },
    { at: 1.75, what: "", play: (m, t) => { drum(m, t, "snare", { gain: 0.22, pan: -0.35 }); drum(m, t, "hat", { gain: 0.2, pan: -0.35 }); } },
    { at: 2.0, what: "", play: (m, t) => { drum(m, t, "kick", { gain: 0.22, pan: -0.35 }); drum(m, t, "hat", { gain: 0.2, pan: -0.35 }); } },
    { at: 2.25, what: "", play: (m, t) => { drum(m, t, "snare", { gain: 0.22, pan: -0.35 }); drum(m, t, "hat", { gain: 0.2, pan: -0.35 }); } },
    { at: 2.5, what: "last hit before the sticks go up", play: (m, t) => drum(m, t, "tom", { gain: 0.22, pan: -0.35 }) },
    { at: 1.7, what: "the door hangs and swings on one hinge", play: (m, t) => creak(m, t, 1.5, { f: 18, f2: 30, body: 0.9, gain: 0.15, pan: 0.4 }) },
    ...[1.85, 2.2].map((at) => ({ at, what: "boots in", play: (m: Mix, t: number) => step(m, t, { weight: 1.2, scuff: 0.3, gain: 0.25, pan: 0.15 }) })),
    { at: 2.3, what: "a bin bag held out", play: (m, t) => crunch(m, t, 0.45, { lo: 1500, hi: 7000, gain: 0.12, grains: 40, pan: 0.45 }) },
    { at: 2.85, what: "a sticker peeled (the freeze)", play: (m, t) => crunch(m, t, 0.35, { lo: 2500, hi: 8000, gain: 0.1, grains: 60, pan: -0.1 }) },
  ],
};

/** m10, the garden at night: a ring box opens, a lighter on the roof, a fizzing trail down to the pergola, which catches. */
const m10: Score = {
  id: "m10",
  freeze: 3.6,
  seed: 10,
  cues: [
    { at: 0.0, what: "night air", play: (m, t) => night(m, t, 4.2, { gain: 0.03 }) },
    { at: 0.3, what: "down on one knee on the grass", play: (m, t) => { cloth(m, t, 0.3, { gain: 0.08 }); thud(m, t + 0.15, { f: 80, decay: 0.06, knock: 0.3, gain: 0.15, muffle: 1500 }); } },
    { at: 0.8, what: "a ring box snaps open", play: (m, t) => { creak(m, t, 0.08, { f: 120, f2: 200, body: 3, gain: 0.06 }); snap(m, t + 0.08, { f: 2600, gain: 0.22 }); } },
    { at: 1.35, what: "a lighter, up on the roof: fails", play: (m, t) => flint(m, t, { lights: false, gain: 0.18, pan: -0.6, wet: 0.3 }) },
    { at: 1.65, what: "a lighter: lights", play: (m, t) => flint(m, t, { flame: 0.5, gain: 0.2, pan: -0.6, wet: 0.3 }) },
    { at: 2.1, what: "something fizzes down from the roof", play: (m, t) => { spray(m, t, { gain: 0.12, pan: -0.5 }); fire(m, t, 0.85, { size: 0.9, gain: 0.07, pan: -0.2 }); scrape(m, t, 0.85, { f: 5000, f2: 3200, q: 1.2, grit: 0.95, gain: 0.12, pan: 0.1 }); } },
    { at: 2.95, what: "the pergola catches (the freeze shows it alight)", play: (m, t) => fire(m, t, 1.2, { size: 0.4, size2: 0.8, ignite: true, gain: 0.35, pan: 0.3 }) },
  ],
};

/** m10a, the shed corner, seconds later: the fire behind, running steps on grass, the shed door rattled and wrenched off its hinges. */
const m10a: Score = {
  id: "m10a",
  freeze: 3.2,
  seed: 101,
  cues: [
    { at: 0.0, what: "the pergola burning behind", play: (m, t) => fire(m, t, 3.8, { size: 0.6, size2: 0.8, gain: 0.18, pan: 0.6, muffle: 2500 }) },
    ...[0.1, 0.38, 0.66, 0.92].map((at) => ({ at, what: "running steps on grass", play: (m: Mix, t: number) => step(m, t, { gain: 0.2, scuff: 0.5, muffle: 1600, pan: 0.2 - at * 0.3 }) })),
    { at: 1.15, what: "the latch rattled", play: (m, t) => rattle(m, t, 0.3, { f: 1300, rate: 30, gain: 0.25, pan: -0.2 }) },
    { at: 1.5, what: "the door wrenched: wood and hinges strain", play: (m, t) => { creak(m, t, 0.55, { f: 35, f2: 90, body: 0.9, gain: 0.25, pan: -0.2 }); rattle(m, t, 0.5, { f: 900, rate: 18, gain: 0.15, pan: -0.2 }); } },
    { at: 2.08, what: "the top hinge's screws tear out", play: (m, t) => { splinter(m, t, { size: 0.6, gain: 0.4, pan: -0.25 }); clank(m, t + 0.02, { f: 1200, bounces: 0, gain: 0.15, pan: -0.25 }); } },
    { at: 2.25, what: "strain again", play: (m, t) => creak(m, t, 0.4, { f: 50, f2: 120, body: 0.9, gain: 0.22, pan: -0.15 }) },
    { at: 2.68, what: "the bottom hinge tears out", play: (m, t) => { splinter(m, t, { size: 0.7, gain: 0.45, pan: -0.15 }); clank(m, t + 0.03, { f: 1100, bounces: 0, gain: 0.15, pan: -0.15 }); } },
    { at: 2.82, what: "the door lifted clear of its frame", play: (m, t) => scrape(m, t, 0.3, { f: 700, f2: 400, q: 1.2, grit: 0.6, gain: 0.2, pan: -0.1 }) },
  ],
};

/** m11, the side fence: the fire ablaze, a fire engine pulling in, a truck revved hard in reverse off the gravel and across wet grass, fence posts cracking and boards splintering, a panel scraping up the tailgate; under it all, the arch dragged over the lawn by hand. */
const m11: Score = {
  id: "m11",
  freeze: 3.6,
  seed: 11,
  cues: [
    { at: 0.0, what: "the pergola ablaze", play: (m, t) => fire(m, t, 4.2, { size: 1, size2: 1, gain: 0.22, pan: -0.3 }) },
    { at: 0.0, what: "the fire engine pulls in and settles to an idle", play: (m, t) => engine(m, t, 4.2, { rpm: [[0, 1500], [0.5, 1100], [1.0, 650]], cyl: 6, size: 1.6, gain: 0.13, pan: 0.6, muffle: 900 }) },
    { at: 0.15, what: "its tyres on the gravel, stopping", play: (m, t) => tyres(m, t, 0.8, { surface: "gravel", speed: [[0, 0.6], [0.8, 0]], gain: 0.16, pan: 0.6 }) },
    { at: 0.0, what: "the arch dragged across the lawn, in heaves", play: (m, t) => { scrape(m, t + 0.2, 0.9, { f: 380, f2: 300, q: 0.9, grit: 0.8, gain: 0.2, pan: -0.35 }); scrape(m, t + 1.6, 1.0, { f: 360, f2: 280, q: 0.9, grit: 0.8, gain: 0.2, pan: -0.35 }); } },
    { at: 0.9, what: "the truck's engine: started, then revved hard in reverse", play: (m, t) => engine(m, t, 3.3, { rpm: [[0, 800], [0.3, 900], [0.7, 3200], [1.3, 2800], [1.9, 3400], [2.7, 3000]], cyl: 4, size: 1.2, gain: 0.14, pan: 0.15 }) },
    { at: 1.4, what: "wheels spinning on the gravel", play: (m, t) => tyres(m, t, 0.8, { surface: "gravel", speed: [[0, 0.4], [0.3, 1], [0.8, 0.9]], gain: 0.22, pan: 0.2 }) },
    { at: 2.15, what: "then tearing wet grass", play: (m, t) => tyres(m, t, 1.5, { surface: "grass", speed: [[0, 0.9], [1.5, 0.8]], gain: 0.22, pan: 0.1 }) },
    { at: 2.45, what: "a fence post cracks", play: (m, t) => { snap(m, t, { f: 180, gain: 0.4, pan: 0.15 }); creak(m, t + 0.03, 0.25, { f: 40, f2: 25, gain: 0.15, pan: 0.15 }); } },
    { at: 2.7, what: "boards splinter as the tail goes through", play: (m, t) => splinter(m, t, { size: 1.4, gain: 0.42, pan: 0.1 }) },
    { at: 2.95, what: "another post", play: (m, t) => { snap(m, t, { f: 150, gain: 0.32, pan: 0.05 }); splinter(m, t + 0.05, { size: 1.0, gain: 0.26, pan: 0.05 }); } },
    { at: 3.15, what: "a panel scrapes up the tailgate", play: (m, t) => scrape(m, t, 0.45, { f: 900, f2: 500, q: 1.4, grit: 0.7, gain: 0.3, pan: 0.05 }) },
  ],
};

/** m12, the dining room: a row, rising, on both sides; two steps back; an elbow through the pane cuts it off. */
const m12: Score = {
  id: "m12",
  freeze: 3.2,
  seed: 12,
  cues: [
    { at: 0.0, what: "the tape running", play: (m, t) => transport(m, t, 3.3, { gain: 0.04 }) },
    { at: 0.1, what: "everyone wet: drips", play: (m, t) => liquid(m, t, 3.2, { rate: 2.5, lo: 900, hi: 2200, stream: 0, gain: 0.25 }) },
    { at: 0.1, what: "one side", play: (m, t) => tape(m, t, 0.7, TALKERS.low, { heat: 0.3, heat2: 0.5, gain: 0.17, pan: -0.25 }) },
    { at: 0.85, what: "the other side", play: (m, t) => tape(m, t, 0.65, TALKERS.high, { heat: 0.4, heat2: 0.6, gain: 0.15, pan: 0.3 }) },
    { at: 1.45, what: "back, louder", play: (m, t) => tape(m, t, 0.55, TALKERS.low, { heat: 0.6, heat2: 0.8, gain: 0.19, pan: -0.25 }) },
    { at: 1.95, what: "over it", play: (m, t) => tape(m, t, 0.6, TALKERS.high, { heat: 0.8, heat2: 1, gain: 0.17, pan: 0.3 }) },
    { at: 2.5, what: "both at once, cut off by the crack", play: (m, t) => { tape(m, t, 0.7, TALKERS.low, { heat: 1, heat2: 1, cut: true, gain: 0.19, pan: -0.25 }); tape(m, t + 0.2, 0.5, TALKERS.high, { heat: 1, heat2: 1, cut: true, gain: 0.16, pan: 0.3 }); } },
    { at: 2.5, what: "step back", play: (m, t) => step(m, t, { gain: 0.2, scuff: 0.4, pan: 0.35 }) },
    { at: 2.78, what: "step back", play: (m, t) => step(m, t, { gain: 0.24, scuff: 0.5, pan: 0.4 }) },
    { at: 2.92, what: "cloth", play: (m, t) => cloth(m, t, 0.2, { gain: 0.07, pan: 0.4 }) },
    { at: 3.2, what: "elbow through the pane (the freeze)", play: (m, t) => { thud(m, t - 0.008, { f: 150, decay: 0.08, knock: 1, gain: 0.3, pan: 0.45 }); glass(m, t, { crack: true, gain: 0.5, pan: 0.45 }); } },
  ],
};

/** m13, the drive: a wardrobe slides off a tailgate and lands, a car reverses over gravel, over the wardrobe, into the gatepost. */
const m13: Score = {
  id: "m13",
  freeze: 3.6,
  seed: 13,
  cues: [
    { at: 0.0, what: "a car's engine: idle, then reversing", play: (m, t) => engine(m, t, 4.2, { rpm: [[0, 800], [0.9, 820], [1.3, 1500], [1.9, 1300], [2.3, 1900], [3.6, 1700]], cyl: 4, gain: 0.13, pan: 0.2 }) },
    { at: 0.15, what: "the wardrobe slides off the tailgate", play: (m, t) => scrape(m, t, 0.45, { f: 900, f2: 500, q: 1.5, grit: 0.7, gain: 0.3, pan: -0.35 }) },
    { at: 0.68, what: "and lands in the drive", play: (m, t) => { thud(m, t, { f: 65, decay: 0.2, knock: 1.2, gain: 0.4, pan: -0.2 }); creak(m, t, 0.2, { f: 60, f2: 30, gain: 0.15, pan: -0.2 }); crunch(m, t, 0.25, { lo: 300, hi: 2500, gain: 0.3, pan: -0.2 }); } },
    { at: 1.2, what: "tyres reversing over gravel", play: (m, t) => tyres(m, t, 3.0, { surface: "gravel", speed: [[0, 0.5], [0.4, 0.9], [2.0, 0.8]], gain: 0.25, pan: 0.1 }) },
    { at: 1.95, what: "a wheel over the wardrobe: it splinters", play: (m, t) => { splinter(m, t, { size: 1.5, gain: 0.45, pan: -0.1 }); creak(m, t + 0.05, 0.3, { f: 50, f2: 25, gain: 0.18, pan: -0.1 }); } },
    { at: 2.35, what: "and it gives again", play: (m, t) => splinter(m, t, { size: 1.1, gain: 0.35, pan: 0 }) },
    { at: 3.4, what: "the car into the gatepost: brick cracks (the freeze)", play: (m, t) => { thud(m, t, { f: 55, decay: 0.25, knock: 1.5, gain: 0.35, pan: 0.4 }); crunch(m, t, 0.35, { lo: 300, hi: 2500, gain: 0.55, pan: 0.4 }); snap(m, t + 0.12, { f: 1200, gain: 0.25, pan: 0.45 }); } },
  ],
};

/** m14, the basement: a drill run up, into brick, pulled back, and in again for the last hole. */
const m14: Score = {
  id: "m14",
  freeze: 3.4,
  seed: 14,
  cues: [
    { at: 0.1, what: "the drill run up, off the wall", play: (m, t) => drill(m, t, 0.5, { stop: true, gain: 0.14 }) },
    { at: 0.75, what: "into the brick", play: (m, t) => drill(m, t, 1.3, { bite: [0.15, 1.0], stop: true, gain: 0.16 }) },
    { at: 2.0, what: "brick dust falls", play: (m, t) => patter(m, t, 0.4, { bits: 4, gain: 0.22 }) },
    { at: 2.35, what: "in again (the freeze, mid-hole)", play: (m, t) => drill(m, t, 1.6, { bite: [0.15, 1.6], gain: 0.16 }) },
  ],
};

export const SCORES: Readonly<Record<string, Score>> = { m1, m2, g1, g2, m3, m4, m5, m6, m7, m8, m9, m10, m10a, m11, m12, m13, m14 };

/** Silence after the freeze: the last sound rings this long, then is cut. */
export const RING = 0.12;
export const CUT = 0.3;

/** Play a score into `dest` so that its freeze falls at `t0 + score.freeze`. */
export function perform(ctx: BaseAudioContext, dest: AudioNode, score: Score, t0: number): Chain {
  const c = chain(ctx, dest, score.seed);
  const end = t0 + score.freeze;
  c.scene.gain.setValueAtTime(1, t0);
  c.scene.gain.setValueAtTime(1, end + RING);
  c.scene.gain.exponentialRampToValueAtTime(0.001, end + RING + CUT);
  c.scene.gain.linearRampToValueAtTime(0, end + RING + CUT + 0.01);
  for (const cue of score.cues) cue.play(c.mix, t0 + cue.at);
  return c;
}
