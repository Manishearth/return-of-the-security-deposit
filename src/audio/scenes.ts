// The three scored moments. Each is a list of events in seconds from the start;
// the freeze, which is where the moment is revealed, is at `freeze`. Every other
// moment stays silent.

import { babble, chain, cloth, creak, crunch, eh, gasp, glass, grunt, patter, skitter, spray, step, stumble, thud, tink, type Chain, type Mix, type Speaker } from "./synth";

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

// Voices are identified by role, not by person.
const rear: Speaker = { f0: 98, span: 6, rate: 3.6, tract: 1.0, breath: 0.15, jitter: 0.015, pan: 0.25, seed: 11 };
const front: Speaker = { f0: 120, span: 7, rate: 4.2, tract: 1.05, breath: 0.12, jitter: 0.01, pan: -0.2, seed: 12 };
const holder: Speaker = { f0: 125, span: 6, rate: 4, tract: 1.04, breath: 0.2, jitter: 0.01, pan: 0.1, seed: 31 };
const low: Speaker = { f0: 100, span: 7, rate: 3.4, tract: 1.0, breath: 0.12, jitter: 0.014, pan: -0.32, seed: 41 };
const high: Speaker = { f0: 200, span: 9, rate: 5.4, tract: 1.17, breath: 0.18, jitter: 0.01, pan: 0.32, seed: 42 };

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
    { at: 1.86, what: "grunt (rear)", play: (m, t) => grunt(m, t, rear, 0.45) },
    { at: 1.88, what: "wardrobe lurches", play: (m, t) => creak(m, t, 0.3, { f: 60, f2: 140, gain: 0.22 }) },
    { at: 2.3, what: "corner into plaster", play: (m, t) => { thud(m, t, { f: 95, decay: 0.12, knock: 1.2, gain: 0.55, pan: 0.35 }); crunch(m, t, 0.32, { gain: 0.5, lo: 400, hi: 3000, pan: 0.35 }); } },
    { at: 2.45, what: "bits patter down", play: (m, t) => patter(m, t, 0.95, { bits: 16, gain: 0.22, pan: 0.4 }) },
    { at: 2.95, what: "eh?! (front)", play: (m, t) => eh(m, t, front, 0.45) },
  ],
};

/** m3, the kitchen: spray, the cat bolts, a gasp, the jar falls in silence, the smash at the freeze. */
const m3: Score = {
  id: "m3",
  freeze: 2.9,
  seed: 3,
  cues: [
    { at: 0.1, what: "spray", play: (m, t) => spray(m, t, { gain: 0.3, pan: 0.3 }) },
    { at: 0.48, what: "spray", play: (m, t) => spray(m, t, { gain: 0.3, pan: 0.3 }) },
    { at: 0.66, what: "cat lands and skitters", play: (m, t) => skitter(m, t, 0.5, { gain: 0.35, pan: 0.2, to: -0.6 }) },
    { at: 1.5, what: "gasp", play: (m, t) => gasp(m, t, holder, 0.5) },
    { at: 1.6, what: "cloth (hands fly)", play: (m, t) => cloth(m, t, 0.25, { gain: 0.08, pan: -0.1 }) },
    { at: 2.3, what: "jar leaves the fingers", play: (m, t) => tink(m, t, { gain: 0.08, pan: -0.1 }) },
    { at: 2.9, what: "jar smashes on the tiles (the freeze)", play: (m, t) => glass(m, t, { gain: 0.6, pan: -0.05 }) },
  ],
};

/** m12, the dining room: two voices overlapping and rising, steps back, an elbow through the pane. */
const m12: Score = {
  id: "m12",
  freeze: 3.8,
  seed: 12,
  cues: [
    { at: 0.25, what: "low voice", play: (m, t) => babble(m, t, 0.85, low, { gain: 0.32, heat: 0.35, heat2: 0.5 }) },
    { at: 0.95, what: "high voice", play: (m, t) => babble(m, t, 0.95, high, { gain: 0.27, heat: 0.45, heat2: 0.65 }) },
    { at: 1.75, what: "low voice, louder", play: (m, t) => babble(m, t, 0.85, low, { gain: 0.32, heat: 0.6, heat2: 0.8 }) },
    { at: 2.3, what: "high voice over it", play: (m, t) => babble(m, t, 1.0, high, { gain: 0.28, heat: 0.75, heat2: 0.95 }) },
    { at: 2.95, what: "low voice shouting", play: (m, t) => babble(m, t, 0.82, low, { gain: 0.32, heat: 0.9, heat2: 1, cut: true }) },
    { at: 3.1, what: "step back", play: (m, t) => step(m, t, { gain: 0.2, scuff: 0.4, pan: 0.35 }) },
    { at: 3.38, what: "step back", play: (m, t) => step(m, t, { gain: 0.24, scuff: 0.5, pan: 0.4 }) },
    { at: 3.52, what: "cloth", play: (m, t) => cloth(m, t, 0.2, { gain: 0.07, pan: 0.4 }) },
    { at: 3.8, what: "elbow through the pane (the freeze)", play: (m, t) => { thud(m, t - 0.008, { f: 150, decay: 0.08, knock: 1, gain: 0.3, pan: 0.45 }); glass(m, t, { crack: true, gain: 0.5, pan: 0.45 }); } },
  ],
};

export const SCORES: Readonly<Record<string, Score>> = { m1, m3, m12 };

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
