// Dev only: the audition page (sound.html). A button per primitive and per
// scored moment, and `audition.measure(name)` / `audition.measureAll()` in the
// console, which render offline and report levels, offset, brightness and timing.

import { perform, SCORES, TALKERS, type Score } from "./scenes";
import * as S from "./synth";

interface Piece {
  len: number;
  play: (m: S.Mix, t: number) => void;
}

const PIECES: Record<string, Piece> = {
  thud: { len: 0.3, play: (m, t) => S.thud(m, t) },
  step: { len: 0.25, play: (m, t) => S.step(m, t) },
  "shuffling steps": { len: 1.6, play: (m, t) => [0, 0.45, 0.9, 1.35].forEach((x, i) => S.step(m, t + x, { weight: 1.4, scuff: 0.7, pan: i % 2 ? 0.25 : -0.25 })) },
  stumble: { len: 0.5, play: (m, t) => S.stumble(m, t) },
  scrape: { len: 0.6, play: (m, t) => S.scrape(m, t, 0.6, { f: 1400, f2: 600 }) },
  "heavy drag": { len: 1.2, play: (m, t) => S.scrape(m, t, 1.2, { f: 300, f2: 180, q: 1.5, grit: 0.8, gain: 0.6 }) },
  crunch: { len: 0.35, play: (m, t) => S.crunch(m, t, 0.32, { lo: 400, hi: 3000 }) },
  patter: { len: 1, play: (m, t) => S.patter(m, t, 1) },
  "glass smash": { len: 1, play: (m, t) => S.glass(m, t) },
  "pane crack": { len: 0.6, play: (m, t) => S.glass(m, t, { crack: true }) },
  tink: { len: 0.15, play: (m, t) => S.tink(m, t) },
  cloth: { len: 0.6, play: (m, t) => S.cloth(m, t, 0.6) },
  creak: { len: 0.7, play: (m, t) => S.creak(m, t, 0.7) },
  spray: { len: 0.3, play: (m, t) => S.spray(m, t) },
  "cat skitter": { len: 0.6, play: (m, t) => S.skitter(m, t, 0.5) },
  snap: { len: 0.1, play: (m, t) => S.snap(m, t) },
  clank: { len: 0.6, play: (m, t) => S.clank(m, t) },
  "clank (full tin)": { len: 0.4, play: (m, t) => S.clank(m, t, { f: 520, damp: 3, bounces: 1 }) },
  rattle: { len: 0.4, play: (m, t) => S.rattle(m, t, 0.35) },
  palm: { len: 0.2, play: (m, t) => S.palm(m, t) },
  "palms on a pane": { len: 0.3, play: (m, t) => { S.palm(m, t, { pane: true }); S.palm(m, t + 0.06, { pane: true }); } },
  shutter: { len: 0.15, play: (m, t) => S.shutter(m, t) },
  kick: { len: 0.35, play: (m, t) => S.drum(m, t, "kick") },
  snare: { len: 0.25, play: (m, t) => S.drum(m, t, "snare") },
  hat: { len: 0.1, play: (m, t) => S.drum(m, t, "hat") },
  tom: { len: 0.35, play: (m, t) => S.drum(m, t, "tom") },
  "beat through a door": { len: 1.1, play: (m, t) => [0, 0.25, 0.5, 0.75].forEach((x, i) => { S.drum(m, t + x, i % 2 ? "snare" : "kick", { muffle: 450 }); S.drum(m, t + x + 0.125, "hat", { gain: 0.25, muffle: 450 }); }) },
  "splinter (screw)": { len: 0.3, play: (m, t) => S.splinter(m, t, { size: 0.5 }) },
  "splinter (door)": { len: 0.45, play: (m, t) => S.splinter(m, t) },
  "splinter (board)": { len: 0.6, play: (m, t) => S.splinter(m, t, { size: 1.5 }) },
  "twang (flex)": { len: 0.5, play: (m, t) => S.twang(m, t, { f: 85, decay: 0.45, drop: 0.12 }) },
  "twang (rope)": { len: 0.4, play: (m, t) => S.twang(m, t, { f: 70, decay: 0.35, drop: 0.03 }) },
  "mesh rip": { len: 0.5, play: (m, t) => S.rip(m, t, 0.4) },
  saw: { len: 1.4, play: (m, t) => S.saw(m, t, 4) },
  "drill (into brick)": { len: 1.5, play: (m, t) => S.drill(m, t, 1.5, { bite: [0.3, 1.2], stop: true }) },
  "drill (free run)": { len: 0.6, play: (m, t) => S.drill(m, t, 0.6, { stop: true }) },
  dig: { len: 0.8, play: (m, t) => S.dig(m, t, { roots: 1 }) },
  toss: { len: 0.5, play: (m, t) => S.toss(m, t) },
  "lighter (lights)": { len: 0.7, play: (m, t) => S.flint(m, t, { flame: 0.6 }) },
  "lighter (fails)": { len: 0.15, play: (m, t) => S.flint(m, t, { lights: false }) },
  "fire (catches)": { len: 1.6, play: (m, t) => S.fire(m, t, 1.6, { size: 0.4, size2: 0.8, ignite: true }) },
  "fire (ablaze)": { len: 1.6, play: (m, t) => S.fire(m, t, 1.6, { size: 1 }) },
  "paper catching": { len: 1.2, play: (m, t) => S.fire(m, t, 1.2, { size: 0.15, size2: 0.4, ignite: true, gain: 0.22 }) },
  "liquid (pour)": { len: 1, play: (m, t) => S.liquid(m, t, 1) },
  "liquid (glug)": { len: 0.6, play: (m, t) => S.liquid(m, t, 0.6, { rate: 20, lo: 300, hi: 900, glug: 0.14, stream: 0.2 }) },
  drips: { len: 1.5, play: (m, t) => S.liquid(m, t, 1.5, { rate: 4, lo: 900, hi: 2200, stream: 0 }) },
  sizzle: { len: 1.5, play: (m, t) => S.sizzle(m, t, 1.5, { flares: [0.5] }) },
  rain: { len: 1.5, play: (m, t) => S.rain(m, t, 1.5, { fabric: 14, gain: 0.1 }) },
  "night air": { len: 1.5, play: (m, t) => S.night(m, t, 1.5, { gain: 0.06 }) },
  "haul (mattress)": { len: 1.6, play: (m, t) => S.haul(m, t, 1.6) },
  "roll (bag wheels)": { len: 1, play: (m, t) => S.roll(m, t, 1) },
  "engine (idle)": { len: 1.2, play: (m, t) => S.engine(m, t, 1.2) },
  "engine (rev)": { len: 1.6, play: (m, t) => S.engine(m, t, 1.6, { rpm: [[0, 800], [0.4, 850], [0.9, 2600], [1.6, 2400]], size: 1.2 }) },
  "engine (diesel idle)": { len: 1.2, play: (m, t) => S.engine(m, t, 1.2, { rpm: [[0, 650]], cyl: 6, size: 1.6 }) },
  "tyres (gravel)": { len: 1.2, play: (m, t) => S.tyres(m, t, 1.2) },
  "tyres (wet grass)": { len: 1.2, play: (m, t) => S.tyres(m, t, 1.2, { surface: "grass" }) },
  "tape (low side)": { len: 1, play: (m, t) => S.tape(m, t, 1, TALKERS.low, { heat: 0.4, heat2: 0.7 }) },
  "tape (high side)": { len: 1, play: (m, t) => S.tape(m, t, 1, TALKERS.high, { heat: 0.4, heat2: 0.7 }) },
  "tape transport": { len: 1, play: (m, t) => S.transport(m, t, 1, { gain: 0.08 }) },
  "tape row": {
    len: 2.6,
    play: (m, t) => {
      S.transport(m, t, 2.6, { gain: 0.04 });
      S.tape(m, t + 0.1, 0.8, TALKERS.low, { heat: 0.4, heat2: 0.6 });
      S.tape(m, t + 0.95, 0.8, TALKERS.high, { heat: 0.6, heat2: 0.8 });
      S.tape(m, t + 1.8, 0.75, TALKERS.low, { heat: 0.8, heat2: 1, cut: true });
    },
  },
};

// ---------------------------------------------------------------------------
// Live playing

let live: AudioContext | null = null;
function ctx(): AudioContext {
  live ??= new AudioContext();
  void live.resume();
  return live;
}

function playPiece(name: string): void {
  const c = ctx();
  const ch = S.chain(c, c.destination, 5);
  PIECES[name].play(ch.mix, c.currentTime + 0.05);
}

function playScore(s: Score): void {
  const c = ctx();
  perform(c, c.destination, s, c.currentTime + 0.05);
}

// ---------------------------------------------------------------------------
// Measuring

const PRE = 0.3;
const POST = 0.7;
const SR = 48000;

async function render(name: string): Promise<{ buf: AudioBuffer; start: number; end: number; score?: Score }> {
  const score = SCORES[name];
  const len = score ? score.freeze : PIECES[name].len;
  const off = new OfflineAudioContext(2, Math.ceil((PRE + len + POST) * SR), SR);
  if (score) perform(off, off.destination, score, PRE);
  else PIECES[name].play(S.chain(off, off.destination, 5).mix, PRE);
  return { buf: await off.startRendering(), start: PRE, end: PRE + len, score };
}

const db = (x: number): number => Math.round((20 * Math.log10(Math.max(x, 1e-12))) * 10) / 10;

function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(a * k);
        const s = Math.sin(a * k);
        const xr = re[i + k + len / 2] * c - im[i + k + len / 2] * s;
        const xi = re[i + k + len / 2] * s + im[i + k + len / 2] * c;
        re[i + k + len / 2] = re[i + k] - xr;
        im[i + k + len / 2] = im[i + k] - xi;
        re[i + k] += xr;
        im[i + k] += xi;
      }
    }
  }
}

/** Power-weighted mean frequency of mono `x` between samples a and b. */
function centroid(x: Float32Array, a: number, b: number): number {
  const N = 2048;
  let num = 0;
  let den = 0;
  for (let s = a; s + N <= b; s += N / 2) {
    const re = new Float64Array(N);
    const im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = x[s + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im);
    for (let k = 1; k < N / 2; k++) {
      const p = re[k] * re[k] + im[k] * im[k];
      num += p * ((k * SR) / N);
      den += p;
    }
  }
  return den > 0 ? Math.round(num / den) : 0;
}

function rms(x: Float32Array, a: number, b: number): number {
  let e = 0;
  a = Math.max(0, Math.floor(a));
  b = Math.min(x.length, Math.floor(b));
  for (let i = a; i < b; i++) e += x[i] * x[i];
  return Math.sqrt(e / Math.max(1, b - a));
}

function peakIn(x: Float32Array, a: number, b: number): number {
  let p = 0;
  for (let i = Math.max(0, Math.floor(a)); i < Math.min(x.length, b); i++) p = Math.max(p, Math.abs(x[i]));
  return p;
}

export async function measure(name: string): Promise<Record<string, unknown>> {
  const { buf, start, end, score } = await render(name);
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);
  const mono = new Float32Array(L.length);
  let nan = 0;
  let sumL = 0;
  let sumR = 0;
  for (let i = 0; i < L.length; i++) {
    if (!Number.isFinite(L[i]) || !Number.isFinite(R[i])) nan++;
    mono[i] = (L[i] + R[i]) / 2;
    sumL += L[i];
    sumR += R[i];
  }
  const s0 = start * SR;
  const s1 = end * SR;
  // Where it is audible: 10 ms windows above -60 dBFS.
  const W = SR / 100;
  let first = -1;
  let last = -1;
  for (let i = 0; i + W <= mono.length; i += W) {
    if (rms(mono, i, i + W) > 1e-3) {
      if (first < 0) first = i;
      last = i + W;
    }
  }
  const out: Record<string, unknown> = {
    name,
    nan,
    peakDb: db(Math.max(peakIn(L, 0, L.length), peakIn(R, 0, R.length))),
    dc: [sumL / L.length, sumR / R.length].map((v) => Number(v.toExponential(2))),
    rmsDb: db(rms(mono, first, last)),
    centroidHz: centroid(mono, Math.max(0, first), last),
    before: db(peakIn(mono, 0, s0 - 1)),
    audibleFrom: first < 0 ? null : Math.round((first / SR - start) * 1000) / 1000,
    audibleTo: last < 0 ? null : Math.round((last / SR - start) * 1000) / 1000,
    lastQuarterSecDb: db(peakIn(mono, mono.length - SR / 4, mono.length)),
  };
  if (score) {
    out.freeze = score.freeze;
    out.audibleAfterFreeze = last < 0 ? null : Math.round((last / SR - s1 / SR) * 1000) / 1000;
    // Each cue: level 120 ms after it against 120 ms before, and its own brightness.
    out.cues = score.cues
      .slice()
      .sort((a, b) => a.at - b.at)
      .map((c) => {
        const a = (start + c.at) * SR;
        const w = 0.12 * SR;
        const after = rms(mono, a, a + w);
        const before = rms(mono, a - w, a);
        // Peak time in the 150 ms after the cue.
        let pk = 0;
        let pt = 0;
        for (let i = Math.floor(a); i < Math.min(mono.length, a + 0.15 * SR); i++) if (Math.abs(mono[i]) > pk) {
          pk = Math.abs(mono[i]);
          pt = i;
        }
        return {
          at: c.at,
          what: c.what,
          rmsDb: db(after),
          riseDb: Math.round((db(after) - db(before)) * 10) / 10,
          peakAtMs: Math.round(((pt - a) / SR) * 1000),
          centroidHz: centroid(mono, Math.floor(a), Math.floor(a + w)),
        };
      });
  }
  return out;
}

export async function measureAll(): Promise<Record<string, unknown>[]> {
  const all: Record<string, unknown>[] = [];
  for (const n of [...Object.keys(PIECES), ...Object.keys(SCORES)]) all.push(await measure(n));
  return all;
}

// ---------------------------------------------------------------------------
// The page

function button(host: HTMLElement, label: string, go: () => void): void {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.addEventListener("click", go);
  host.appendChild(b);
}

const scores = document.querySelector<HTMLElement>("#scores");
const pieces = document.querySelector<HTMLElement>("#pieces");
if (scores && pieces) {
  for (const s of Object.values(SCORES)) button(scores, `${s.id} (${s.freeze} s)`, () => playScore(s));
  for (const n of Object.keys(PIECES)) button(pieces, n, () => playPiece(n));
}

(window as unknown as { audition: unknown }).audition = { measure, measureAll, render };
