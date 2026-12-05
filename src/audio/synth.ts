// Wordless sound for the dark beat: a few synthesis
// primitives on Web Audio. No samples, no network. Every primitive schedules
// itself at an absolute context time `t` on a Mix. There are no human voices:
// bodies make sounds, mouths do not. The nearest thing is `tape`, speech on a
// tape running past the heads at speed, which is never words.

export type Rng = () => number;

/** A small seeded generator, so a scene sounds the same every time. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where primitives play: a dry bus, a reverb send, and the scene's random source. */
export interface Mix {
  ctx: BaseAudioContext;
  dry: AudioNode;
  wet: AudioNode;
  r: Rng;
}

/** Level, stereo position (-1 left to 1 right), reverb send, and (`muffle`, Hz) a low-pass for a sound through a wall or far off. */
export interface Place {
  gain?: number;
  pan?: number;
  wet?: number;
  muffle?: number;
}

const between = (r: Rng, a: number, b: number): number => a + (b - a) * r();
const logBetween = (r: Rng, a: number, b: number): number => a * Math.pow(b / a, r());

// ---------------------------------------------------------------------------
// Plumbing

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let b = noises.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 4), ctx.sampleRate);
    const d = b.getChannelData(0);
    const r = seeded(7);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
    noises.set(ctx, b);
  }
  return b;
}

/** An input for one sound: panned onto the dry bus, with a reverb send. */
function bus(m: Mix, p: Place, wet: number): GainNode {
  const g = m.ctx.createGain();
  const pan = m.ctx.createStereoPanner();
  pan.pan.value = Math.max(-1, Math.min(1, p.pan ?? 0));
  if (p.muffle) {
    const lp = m.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = p.muffle;
    lp.Q.value = 0.5;
    g.connect(lp).connect(pan);
  } else g.connect(pan);
  pan.connect(m.dry);
  const w = p.wet ?? wet;
  if (w > 0) {
    const s = m.ctx.createGain();
    s.gain.value = w;
    pan.connect(s);
    s.connect(m.wet);
  }
  return g;
}

/** White noise from a random point of the shared buffer, from `t` for `dur` seconds. */
function noiseAt(m: Mix, t: number, dur: number): AudioBufferSourceNode {
  const s = m.ctx.createBufferSource();
  const b = noiseBuffer(m.ctx);
  s.buffer = b;
  const len = Math.min(dur + 0.02, b.duration - 0.05);
  s.start(t, m.r() * (b.duration - len - 0.01), len);
  return s;
}

/** Linear attack to `peak`, then an exponential fall over `decay` to silence. */
function perc(p: AudioParam, t: number, attack: number, peak: number, decay: number): void {
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + attack);
  p.exponentialRampToValueAtTime(Math.max(peak * 1e-3, 1e-6), t + attack + decay);
  p.linearRampToValueAtTime(0, t + attack + decay + 0.005);
}

interface Burst {
  dur: number;
  type: BiquadFilterType;
  f: number;
  f2?: number;
  q?: number;
  gain: number;
  attack?: number;
}

/** Filtered noise with a percussive envelope. */
function burst(m: Mix, t: number, o: Burst, out: AudioNode): void {
  const a = o.attack ?? 0.002;
  const s = noiseAt(m, t, a + o.dur + 0.01);
  const f = m.ctx.createBiquadFilter();
  f.type = o.type;
  f.frequency.setValueAtTime(o.f, t);
  if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + a + o.dur);
  f.Q.value = o.q ?? 1;
  const g = m.ctx.createGain();
  perc(g.gain, t, a, o.gain, o.dur);
  s.connect(f).connect(g).connect(out);
}

/** A decaying sine partial. */
function partial(m: Mix, t: number, f: number, gain: number, decay: number, out: AudioNode): void {
  const o = m.ctx.createOscillator();
  o.frequency.value = f;
  const g = m.ctx.createGain();
  perc(g.gain, t, 0.0015, gain, decay);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + decay + 0.02);
}

// ---------------------------------------------------------------------------
// Impacts

/** A body landing: a short sine drop for the weight, a dull knock of noise on top. */
export function thud(m: Mix, t: number, o: Place & { f?: number; decay?: number; knock?: number } = {}): void {
  const out = bus(m, o, 0.15);
  const gain = o.gain ?? 0.5;
  const f = o.f ?? 70;
  const decay = o.decay ?? 0.2;
  const osc = m.ctx.createOscillator();
  osc.frequency.setValueAtTime(f * 2.6, t);
  osc.frequency.exponentialRampToValueAtTime(f, t + 0.045);
  const g = m.ctx.createGain();
  perc(g.gain, t, 0.003, gain, decay);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + decay + 0.03);
  burst(m, t, { dur: 0.05, type: "lowpass", f: 1100, f2: 300, q: 0.7, gain: gain * (o.knock ?? 0.6) }, out);
}

/** Crumbling: many tiny noise grains, front-loaded, each in its own band. Plaster, grit. */
export function crunch(m: Mix, t: number, dur: number, o: Place & { grains?: number; lo?: number; hi?: number } = {}): void {
  const out = bus(m, o, 0.2);
  const gain = o.gain ?? 0.5;
  const n = o.grains ?? Math.round(dur * 160);
  for (let i = 0; i < n; i++) {
    const x = Math.pow(m.r(), 1.8);
    burst(
      m,
      t + x * dur,
      {
        dur: between(m.r, 0.003, 0.018),
        type: "bandpass",
        f: logBetween(m.r, o.lo ?? 500, o.hi ?? 4000),
        q: between(m.r, 1.2, 4),
        gain: 2.5 * gain * between(m.r, 0.3, 1) * (1 - 0.75 * x),
        attack: 0.0008,
      },
      out,
    );
  }
}

/** Small bits falling and bouncing on a floor, thinning out. */
export function patter(m: Mix, t: number, dur: number, o: Place & { bits?: number } = {}): void {
  const out = bus(m, o, 0.2);
  const gain = o.gain ?? 0.25;
  const n = o.bits ?? 14;
  for (let i = 0; i < n; i++) {
    let at = t + Math.pow(m.r(), 1.4) * dur;
    let g = 2.5 * gain * between(m.r, 0.35, 1);
    const f = logBetween(m.r, 1400, 4500);
    // A bit and its bounces, each softer and sooner.
    for (let b = 0, gap = between(m.r, 0.05, 0.11); b < 3 && at < t + dur; b++, gap *= 0.6, g *= 0.45) {
      burst(m, at, { dur: 0.006, type: "bandpass", f, q: 3, gain: g, attack: 0.0005 }, out);
      at += gap;
    }
  }
}

/**
 * Glass breaking: a sharp crack, a burst of inharmonic high partials with
 * scattered onsets and decays, a wash of bright noise, and shards that land
 * after. `crack` is a pane that cracks rather than a jar that smashes.
 */
export function glass(m: Mix, t: number, o: Place & { crack?: boolean; low?: number } = {}): void {
  const out = bus(m, o, 0.22);
  const gain = o.gain ?? 0.5;
  const crack = o.crack ?? false;
  const low = o.low ?? (crack ? 1100 : 1800);
  // The hit.
  burst(m, t, { dur: crack ? 0.012 : 0.03, type: "highpass", f: 2200, q: 0.7, gain: gain * 0.8, attack: 0.0005 }, out);
  thud(m, t, { f: crack ? 160 : 120, decay: 0.07, knock: 0.5, gain: gain * 0.45, pan: o.pan, wet: 0.1 });
  // The ring of the breaking glass.
  const n = crack ? 18 : 44;
  for (let i = 0; i < n; i++) {
    const onset = crack ? m.r() * 0.02 : Math.pow(m.r(), 2) * 0.16;
    const f = low + Math.pow(m.r(), 1.3) * (crack ? 6000 : 9000);
    const decay = crack ? between(m.r, 0.08, 0.6) : 0.03 + Math.pow(m.r(), 2) * 0.45;
    partial(m, t + onset, f, gain * between(m.r, 0.03, 0.09), decay, out);
  }
  burst(m, t, { dur: crack ? 0.07 : 0.28, type: "bandpass", f: 5500, f2: 4000, q: 0.6, gain: gain * 0.5, attack: 0.001 }, out);
  // Shards landing.
  const shards = crack ? 3 : 14;
  for (let i = 0; i < shards; i++) {
    const at = t + 0.07 + Math.pow(m.r(), 1.3) * (crack ? 0.25 : 0.75);
    const g = gain * between(m.r, 0.1, 0.35) * (crack ? 0.5 : 1);
    burst(m, at, { dur: 0.005, type: "highpass", f: 3000, q: 0.7, gain: g, attack: 0.0004 }, out);
    for (let k = 0; k < 3; k++) partial(m, at, between(m.r, 3200, 9500), g * 0.25, between(m.r, 0.03, 0.12), out);
  }
}

/** A light glass touch: a fingernail on a jar. */
export function tink(m: Mix, t: number, o: Place = {}): void {
  const out = bus(m, o, 0.25);
  const gain = o.gain ?? 0.15;
  burst(m, t, { dur: 0.004, type: "highpass", f: 2500, gain, attack: 0.0004 }, out);
  for (let k = 0; k < 4; k++) partial(m, t, between(m.r, 2400, 6500), gain * 0.3, between(m.r, 0.04, 0.12), out);
}

// ---------------------------------------------------------------------------
// Friction

/**
 * Something dragged or scraped: noise through a band-pass whose centre moves
 * from `f` to `f2`, its level jittering like stick and slip.
 */
export function scrape(m: Mix, t: number, dur: number, o: Place & { f?: number; f2?: number; q?: number; grit?: number } = {}): void {
  const out = bus(m, o, 0.2);
  const gain = o.gain ?? 0.4;
  const grit = o.grit ?? 0.6;
  const s = noiseAt(m, t, dur);
  const bp = m.ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = o.q ?? 2.5;
  bp.frequency.setValueAtTime(o.f ?? 900, t);
  bp.frequency.exponentialRampToValueAtTime(o.f2 ?? 500, t + dur);
  const g = m.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  for (let x = 0.012; x < dur; x += between(m.r, 0.012, 0.035)) {
    const shape = Math.min(1, x / 0.025, (dur - x) / 0.06);
    g.gain.linearRampToValueAtTime(gain * shape * (1 - grit + grit * m.r()), t + x);
  }
  g.gain.linearRampToValueAtTime(0, t + dur);
  s.connect(bp).connect(g).connect(out);
}

/** Cloth moving: soft bright noise in quick small swishes. */
export function cloth(m: Mix, t: number, dur: number, o: Place = {}): void {
  const out = bus(m, o, 0.15);
  const gain = o.gain ?? 0.12;
  const s = noiseAt(m, t, dur);
  const bp = m.ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 0.8;
  bp.frequency.setValueAtTime(2200, t);
  const g = m.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  for (let x = 0.02; x < dur; x += between(m.r, 0.02, 0.06)) {
    const shape = Math.min(1, x / 0.05, (dur - x) / 0.08);
    g.gain.linearRampToValueAtTime(gain * shape * between(m.r, 0.15, 1), t + x);
    bp.frequency.linearRampToValueAtTime(logBetween(m.r, 1400, 4000), t + x);
  }
  g.gain.linearRampToValueAtTime(0, t + dur);
  s.connect(bp).connect(g).connect(out);
}

/** A spray bottle: the trigger's click, a hiss, a sputter at the end. */
export function spray(m: Mix, t: number, o: Place = {}): void {
  const out = bus(m, o, 0.15);
  const gain = o.gain ?? 0.35;
  burst(m, t, { dur: 0.006, type: "bandpass", f: 1900, q: 2, gain: gain * 1.6, attack: 0.0005 }, out);
  burst(m, t + 0.012, { dur: 0.17, type: "bandpass", f: 7500, f2: 6200, q: 0.9, gain, attack: 0.012 }, out);
  for (let i = 0; i < 3; i++) {
    burst(m, t + 0.18 + i * between(m.r, 0.015, 0.03), { dur: 0.012, type: "bandpass", f: 6000, q: 1, gain: gain * 0.4, attack: 0.002 }, out);
  }
}

/**
 * Wood under strain: a stick-slip train of clicks at a wandering rate, rung
 * through a few resonant body modes. `f` and `f2` are the click rate at the
 * start and end, which is heard as the creak's pitch.
 */
export function creak(m: Mix, t: number, dur: number, o: Place & { f?: number; f2?: number; body?: number } = {}): void {
  const ctx = m.ctx;
  const out = bus(m, o, 0.2);
  const gain = o.gain ?? 0.3;
  const sr = ctx.sampleRate;
  const n = Math.ceil(dur * sr);
  const buf = ctx.createBuffer(1, n, sr);
  const d = buf.getChannelData(0);
  const f0 = o.f ?? 45;
  const f1 = o.f2 ?? 80;
  for (let x = 0; x < dur; ) {
    const u = x / dur;
    const rate = f0 * Math.pow(f1 / f0, u) * between(m.r, 0.8, 1.2);
    const env = Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.6;
    const i = Math.floor(x * sr);
    const a = env * between(m.r, 0.3, 1);
    // Each slip a soft click, about a millisecond long.
    for (let k = 0; k < 64 && i + k < n; k++) d[i + k] += a * Math.exp(-k / 10);
    x += 1 / rate;
  }
  const s = ctx.createBufferSource();
  s.buffer = buf;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 2600;
  lp.connect(out);
  const body = o.body ?? 1;
  for (const [f, q, g] of [
    [380, 14, 1],
    [1050, 10, 0.7],
    [2300, 8, 0.35],
  ] as const) {
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = f * body;
    bp.Q.value = q;
    const gg = ctx.createGain();
    gg.gain.value = g * gain * 8;
    s.connect(bp).connect(gg).connect(lp);
  }
  s.start(t);
}

// ---------------------------------------------------------------------------
// Feet

/** One footstep: heel then toe, a little scuff. `weight` above 1 is someone carrying. */
export function step(m: Mix, t: number, o: Place & { weight?: number; scuff?: number } = {}): void {
  const gain = o.gain ?? 0.3;
  const w = o.weight ?? 1;
  thud(m, t, { f: between(m.r, 60, 80) / Math.sqrt(w), decay: 0.07 + 0.03 * w, knock: 0.9, gain: gain * w, pan: o.pan, wet: o.wet, muffle: o.muffle });
  const out = bus(m, o, 0.15);
  burst(m, t + between(m.r, 0.06, 0.09), { dur: 0.03, type: "lowpass", f: 1400, q: 0.8, gain: gain * 0.4, attack: 0.002 }, out);
  const sc = o.scuff ?? 0.3;
  if (sc > 0) scrape(m, t + 0.02, between(m.r, 0.09, 0.15), { f: 1500, f2: 700, q: 1.5, grit: 0.7, gain: gain * sc, pan: o.pan, wet: o.wet, muffle: o.muffle });
}

/** A foot caught: a snag and drag, cloth, a hard lurching step, a quick catch step. */
export function stumble(m: Mix, t: number, o: Place = {}): void {
  const gain = o.gain ?? 0.35;
  scrape(m, t, 0.2, { f: 1100, f2: 450, q: 1.2, grit: 0.85, gain: gain * 0.8, pan: o.pan });
  cloth(m, t + 0.05, 0.25, { gain: gain * 0.35, pan: o.pan });
  step(m, t + 0.21, { weight: 1.7, scuff: 0.5, gain, pan: o.pan });
  step(m, t + 0.33, { weight: 1.2, scuff: 0.2, gain: gain * 0.8, pan: o.pan });
}

/** A cat bolting across a tiled floor: claw clicks in four-foot strides, moving across. */
export function skitter(m: Mix, t: number, dur: number, o: Place & { to?: number } = {}): void {
  const gain = o.gain ?? 0.25;
  const from = o.pan ?? -0.5;
  const to = o.to ?? 0.5;
  thud(m, t, { f: 140, decay: 0.05, knock: 1, gain: gain * 0.4, pan: from, muffle: o.muffle });
  for (let x = 0.05; x < dur; x += between(m.r, 0.07, 0.1)) {
    const pan = from + (to - from) * (x / dur);
    const out = bus(m, { pan, muffle: o.muffle }, 0.15);
    const fade = 1 - 0.5 * (x / dur);
    burst(m, t + x, { dur: 0.02, type: "lowpass", f: 500, q: 0.7, gain: gain * 0.25 * fade, attack: 0.002 }, out);
    for (let k = 0; k < 4; k++) {
      burst(m, t + x + k * between(m.r, 0.008, 0.014), { dur: 0.004, type: "bandpass", f: logBetween(m.r, 3200, 7000), q: 4, gain: 1.8 * gain * between(m.r, 0.5, 1) * fade, attack: 0.0004 }, out);
    }
  }
  scrape(m, t + dur * 0.4, 0.08, { f: 3500, f2: 2200, q: 2, grit: 0.8, gain: gain * 0.4, pan: (from + to) / 2 });
}

// ---------------------------------------------------------------------------
// Sample-built sounds: helpers

/** A mono buffer `dur` seconds long, filled by `fill`, started at `t`. Connect it where it goes. */
function sampled(m: Mix, t: number, dur: number, fill: (d: Float32Array, sr: number) => void): AudioBufferSourceNode {
  const sr = m.ctx.sampleRate;
  const buf = m.ctx.createBuffer(1, Math.max(2, Math.ceil(dur * sr)), sr);
  fill(buf.getChannelData(0), sr);
  const s = m.ctx.createBufferSource();
  s.buffer = buf;
  s.start(t);
  return s;
}

function filt(ctx: BaseAudioContext, type: BiquadFilterType, f: number, q = 0.7): BiquadFilterNode {
  const b = ctx.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  return b;
}

function amp(ctx: BaseAudioContext, g: number): GainNode {
  const n = ctx.createGain();
  n.gain.value = g;
  return n;
}

/** `n` points of smoothed noise, scaled to peak at 1: a level that wanders. */
function drift(r: Rng, n: number, smooth: number): Float32Array {
  const c = new Float32Array(n);
  let v = 0;
  let mx = 1e-6;
  for (let i = 0; i < n; i++) {
    v += smooth * (r() * 2 - 1 - v);
    c[i] = v;
    mx = Math.max(mx, Math.abs(v));
  }
  for (let i = 0; i < n; i++) c[i] /= mx;
  return c;
}

/** Adds a click of decaying noise at sample `i`, time constant `len` samples. */
function tick(d: Float32Array, r: Rng, i: number, a: number, len: number): void {
  if (i < 0) return;
  const n = Math.min(d.length - i, Math.ceil(len * 5));
  for (let k = 0; k < n; k++) d[i + k] += a * (r() * 2 - 1) * Math.exp(-k / len);
}

/** Adds a decaying sine at sample `i`: `f` Hz, time constant `tau` s, its pitch rising by `chirp` per time constant. */
function ping(d: Float32Array, sr: number, i: number, a: number, f: number, tau: number, chirp = 0): void {
  if (i < 0) return;
  const n = Math.min(d.length - i, Math.ceil(tau * 5 * sr));
  let ph = 0;
  for (let k = 0; k < n; k++) {
    const age = k / sr;
    ph += (2 * Math.PI * f * (1 + (chirp * age) / tau)) / sr;
    d[i + k] += a * Math.exp(-age / tau) * Math.sin(ph);
  }
}

/** A value from `[time, value]` keys at time `x`, linearly between them. */
function follow(keys: readonly (readonly [number, number])[], x: number): number {
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (x < keys[i][0]) {
      const [a, va] = keys[i - 1];
      const [b, vb] = keys[i];
      return va + ((vb - va) * (x - a)) / (b - a);
    }
  }
  return keys[keys.length - 1][1];
}

/** Where a compound sound puts its parts. */
const where = (o: Place): Place => ({ pan: o.pan, wet: o.wet, muffle: o.muffle });

// ---------------------------------------------------------------------------
// Small hard things

/** A small hard click: a box lid, a latch, a catch. `f` is how bright. */
export function snap(m: Mix, t: number, o: Place & { f?: number } = {}): void {
  const out = bus(m, o, 0.15);
  const gain = o.gain ?? 0.25;
  const f = o.f ?? 2200;
  burst(m, t, { dur: 0.004, type: "bandpass", f, q: 2, gain: gain * 1.5, attack: 0.0003 }, out);
  thud(m, t, { ...where(o), f: f / 7, decay: 0.025, knock: 0.6, gain: gain * 0.4 });
}

/** Something metal hitting a floor: a knock, an inharmonic ring, a bounce or two. `damp` above 1 is a full tin. */
export function clank(m: Mix, t: number, o: Place & { f?: number; damp?: number; bounces?: number } = {}): void {
  const out = bus(m, o, 0.2);
  const f = o.f ?? 700;
  const damp = o.damp ?? 1;
  let g = o.gain ?? 0.35;
  let at = t;
  let gap = 0.11;
  for (let b = 0; b <= (o.bounces ?? 2); b++, at += gap, gap *= 0.6, g *= 0.4) {
    thud(m, at, { ...where(o), f: 180, decay: 0.04, knock: 1, gain: g * 0.5 });
    burst(m, at, { dur: 0.004, type: "highpass", f: 2500, gain: g * 0.6, attack: 0.0003 }, out);
    for (const r of [1, 1.58, 2.24, 2.92, 3.71]) partial(m, at, f * r * between(m.r, 0.98, 1.02), g * 0.12 * between(m.r, 0.5, 1), between(m.r, 0.08, 0.35) / damp, out);
  }
}

/** Loose metal shaken: a latch, hinges, a mesh. Little pings at about `rate` a second, dying away. */
export function rattle(m: Mix, t: number, dur: number, o: Place & { f?: number; rate?: number } = {}): void {
  const out = bus(m, o, 0.2);
  const gain = o.gain ?? 0.25;
  const f = o.f ?? 1800;
  const rate = o.rate ?? 28;
  for (let x = 0; x < dur; x += between(m.r, 0.5, 1.5) / rate) {
    const g = gain * between(m.r, 0.4, 1) * (1 - (0.6 * x) / dur);
    burst(m, t + x, { dur: 0.003, type: "highpass", f: 2000, gain: g, attack: 0.0003 }, out);
    for (const r of [1, 2.32, 3.91]) partial(m, t + x, f * r * between(m.r, 0.97, 1.03), g * 0.2, between(m.r, 0.02, 0.06), out);
  }
}

/** A palm on a surface; on a window pane the glass booms a little. */
export function palm(m: Mix, t: number, o: Place & { pane?: boolean } = {}): void {
  const out = bus(m, o, 0.15);
  const gain = o.gain ?? 0.25;
  burst(m, t, { dur: 0.018, type: "bandpass", f: 1100, q: 0.8, gain, attack: 0.0008 }, out);
  thud(m, t, { ...where(o), f: 160, decay: 0.05, knock: 0.6, gain: gain * 0.5 });
  if (o.pane) for (const f of [310, 520, 780]) partial(m, t, f * between(m.r, 0.97, 1.03), gain * 0.12, between(m.r, 0.08, 0.15), out);
}

/** A phone camera's shutter: two clicks and a breath of air between. */
export function shutter(m: Mix, t: number, o: Place = {}): void {
  const out = bus(m, o, 0.1);
  const gain = o.gain ?? 0.2;
  burst(m, t, { dur: 0.005, type: "bandpass", f: 2600, q: 1.5, gain: gain * 1.4, attack: 0.0003 }, out);
  burst(m, t + 0.008, { dur: 0.05, type: "bandpass", f: 4500, q: 0.8, gain: gain * 0.25, attack: 0.01 }, out);
  burst(m, t + 0.075, { dur: 0.007, type: "bandpass", f: 1900, q: 1.5, gain: gain * 1.2, attack: 0.0003 }, out);
}

/** One drum of a kit. */
export function drum(m: Mix, t: number, kind: "kick" | "snare" | "hat" | "tom", o: Place = {}): void {
  const out = bus(m, o, 0.2);
  const gain = o.gain ?? 0.4;
  if (kind === "kick") {
    thud(m, t, { ...where(o), f: 50, decay: 0.3, knock: 0.3, gain });
    burst(m, t, { dur: 0.004, type: "bandpass", f: 2800, q: 1, gain: gain * 0.4, attack: 0.0003 }, out);
  } else if (kind === "snare") {
    partial(m, t, 185, gain * 0.5, 0.09, out);
    partial(m, t, 330, gain * 0.3, 0.06, out);
    burst(m, t, { dur: 0.17, type: "bandpass", f: 3800, q: 0.6, gain: gain * 0.9, attack: 0.001 }, out);
    burst(m, t, { dur: 0.05, type: "highpass", f: 6000, gain: gain * 0.5, attack: 0.0005 }, out);
  } else if (kind === "hat") {
    burst(m, t, { dur: 0.04, type: "highpass", f: 7500, gain: gain * 0.5, attack: 0.0005 }, out);
    for (let k = 0; k < 4; k++) partial(m, t, between(m.r, 6000, 11000), gain * 0.03, 0.03, out);
  } else {
    thud(m, t, { ...where(o), f: 105, decay: 0.28, knock: 0.35, gain: gain * 0.8 });
  }
}

// ---------------------------------------------------------------------------
// Wood and metal giving way

/**
 * Wood breaking: a sharp crack, the knock of the piece, a short groan of
 * fibres under strain, and a spray of fibre snaps. `size` 0.5 is a screw
 * tearing out, 1 a door panel, 1.5 a fence board or a wardrobe.
 */
export function splinter(m: Mix, t: number, o: Place & { size?: number } = {}): void {
  const out = bus(m, o, 0.2);
  const gain = o.gain ?? 0.45;
  const size = o.size ?? 1;
  burst(m, t, { dur: 0.006, type: "highpass", f: 1400, q: 0.7, gain: gain * 1.3, attack: 0.0003 }, out);
  thud(m, t, { ...where(o), f: 110 / Math.sqrt(size), decay: 0.08 + 0.06 * size, knock: 1.1, gain: gain * 0.6 });
  creak(m, t, 0.1 + 0.08 * size, { ...where(o), f: 220, f2: 70, body: 1.1, gain: gain * 0.35 });
  const n = Math.round(8 + 12 * size);
  const span = 0.06 + 0.25 * size;
  for (let i = 0; i < n; i++) {
    const x = Math.pow(m.r(), 1.6) * span;
    burst(
      m,
      t + 0.003 + x,
      { dur: between(m.r, 0.002, 0.012), type: "bandpass", f: logBetween(m.r, 700, 5000), q: between(m.r, 2, 5), gain: gain * 1.6 * between(m.r, 0.2, 1) * (1 - (0.7 * x) / span), attack: 0.0005 },
      out,
    );
  }
}

/** A taut cord or flex let go or snapped tight: a plucked string (Karplus-Strong) whose pitch sags as it slackens. */
export function twang(m: Mix, t: number, o: Place & { f?: number; decay?: number; drop?: number } = {}): void {
  const ctx = m.ctx;
  const out = bus(m, o, 0.15);
  const gain = o.gain ?? 0.3;
  const f = o.f ?? 110;
  const dec = o.decay ?? 0.5;
  const src = sampled(m, t, dec + 0.05, (d, sr) => {
    const N = Math.max(2, Math.round(sr / f));
    const loss = Math.pow(0.001, 1 / (dec * f));
    let lp = 0;
    for (let k = 0; k < N && k < d.length; k++) {
      lp += 0.5 * (m.r() * 2 - 1 - lp);
      d[k] = lp;
    }
    for (let i = N; i < d.length; i++) d[i] = loss * 0.5 * (d[i - N] + (i - N - 1 >= 0 ? d[i - N - 1] : 0));
  });
  src.playbackRate.setValueAtTime(1, t);
  src.playbackRate.linearRampToValueAtTime(1 - (o.drop ?? 0.08), t + dec);
  src.connect(filt(ctx, "highpass", 60)).connect(filt(ctx, "lowpass", 1800)).connect(amp(ctx, gain * 1.4)).connect(out);
  burst(m, t, { dur: 0.004, type: "bandpass", f: 1500, q: 1, gain: gain * 0.8, attack: 0.0003 }, out);
}

/** Wire mesh tearing: a body hitting it (with `hit`), then strands snapping faster and faster, the mesh buzzing. */
export function rip(m: Mix, t: number, dur: number, o: Place & { strands?: number; hit?: boolean } = {}): void {
  const out = bus(m, o, 0.18);
  const gain = o.gain ?? 0.3;
  const n = o.strands ?? 16;
  if (o.hit ?? true) {
    thud(m, t, { ...where(o), f: 170, decay: 0.06, knock: 0.9, gain: gain * 0.6 });
    rattle(m, t, 0.12, { ...where(o), f: 2600, rate: 60, gain: gain * 0.5 });
  }
  scrape(m, t + 0.03, dur, { ...where(o), f: 2800, f2: 1800, q: 2.5, grit: 0.95, gain: gain * 0.3 });
  for (let i = 0; i < n; i++) {
    const x = t + 0.04 + (dur - 0.04) * Math.pow((i + m.r()) / n, 0.7);
    burst(m, x, { dur: 0.0015, type: "highpass", f: 3000, gain: gain * between(m.r, 0.6, 1.2), attack: 0.0002 }, out);
    for (let k = 0; k < 2; k++) partial(m, x, between(m.r, 2200, 7500), gain * 0.15, between(m.r, 0.015, 0.05), out);
    burst(m, x, { dur: 0.02, type: "bandpass", f: 3200, q: 3, gain: gain * 0.4, attack: 0.001 }, out);
  }
}

// ---------------------------------------------------------------------------
// Tools

/**
 * A hand saw: `strokes` strokes, push and pull, each a train of tooth
 * clicks that speeds up and slows with the blade (heard as a rising and
 * falling rasp) over friction noise, rung through the wood. Push cuts, pull
 * is lighter.
 */
export function saw(m: Mix, t: number, strokes: number, o: Place & { period?: number } = {}): void {
  const ctx = m.ctx;
  const out = bus(m, o, 0.18);
  const gain = o.gain ?? 0.35;
  const period = o.period ?? 0.34;
  const lens: number[] = [];
  let total = 0;
  for (let s = 0; s < strokes; s++) {
    const l = period * between(m.r, 0.88, 1.08);
    lens.push(l);
    total += l;
  }
  const src = sampled(m, t, total + 0.03, (d, sr) => {
    let at = 0;
    lens.forEach((len, s) => {
      const w = s % 2 === 0 ? 1 : 0.4;
      const i0 = Math.floor(at * sr);
      const n = Math.floor(len * sr);
      let lp = 0;
      for (let k = 0; k < n && i0 + k < d.length; k++) {
        lp += 0.3 * (m.r() * 2 - 1 - lp);
        d[i0 + k] += 0.12 * w * Math.sin((Math.PI * k) / n) * lp;
      }
      for (let x = 0.004; x < len; ) {
        const v = Math.sin((Math.PI * x) / len) ** 0.7;
        tick(d, m.r, Math.floor((at + x) * sr), w * v * between(m.r, 0.35, 1), between(m.r, 6, 14));
        x += between(m.r, 0.85, 1.15) / (35 + 300 * v);
      }
      at += len;
    });
  });
  const sum = amp(ctx, gain * 3.5);
  for (const [f, q, g] of [
    [650, 2.5, 1],
    [1600, 2, 0.8],
    [3600, 1.4, 0.35],
  ] as const) {
    src.connect(filt(ctx, "bandpass", f, q)).connect(amp(ctx, g)).connect(sum);
  }
  src.connect(filt(ctx, "highpass", 2500)).connect(amp(ctx, 0.06)).connect(sum);
  sum.connect(out);
}

/**
 * A cordless hammer drill: a motor whine (sawtooth and a gear harmonic)
 * spinning up, its pitch dipping under load; while the bit is in brick
 * (`bite`, seconds from `t`), the hammer's chatter and the grind of grit.
 * `stop` lets go of the trigger at the end.
 */
export function drill(m: Mix, t: number, dur: number, o: Place & { f?: number; bite?: [number, number]; stop?: boolean } = {}): void {
  const ctx = m.ctx;
  const out = bus(m, o, 0.12);
  const gain = o.gain ?? 0.3;
  const f = o.f ?? 300;
  const R = 200;
  const n = Math.max(2, Math.ceil(dur * R) + 1);
  const speed = new Float32Array(n);
  const load = new Float32Array(n);
  let sp = 0;
  let ld = 0;
  let jit = 0;
  for (let i = 0; i < n; i++) {
    const x = i / R;
    const on = !(o.stop && x > dur - 0.3);
    const biting = o.bite && x >= o.bite[0] && x < o.bite[1] ? 1 : 0;
    jit += 0.25 * (m.r() * 2 - 1 - jit);
    ld += ((on ? biting : 0) - ld) * 0.1;
    const target = on ? 1 - ld * (0.18 + 0.08 * jit) : 0;
    sp += (target - sp) * (on ? 0.07 : 0.035);
    speed[i] = sp;
    load[i] = ld;
  }
  const span = (n - 1) / R;
  const fc = speed.map((s) => Math.max(1, f * s));
  const level = speed.map((s, i) => gain * Math.pow(s, 1.5) * (1 + 0.35 * load[i]));
  const motor = ctx.createOscillator();
  motor.type = "sawtooth";
  motor.frequency.setValueCurveAtTime(fc, t, span);
  const gear = ctx.createOscillator();
  gear.frequency.setValueCurveAtTime(fc.map((v) => v * 4.1), t, span);
  const gm = ctx.createGain();
  gm.gain.setValueCurveAtTime(level, t, span);
  motor.connect(filt(ctx, "lowpass", 2600, 1.2)).connect(amp(ctx, 0.22)).connect(gm);
  gear.connect(amp(ctx, 0.35)).connect(gm);
  gm.connect(out);
  motor.start(t);
  gear.start(t);
  motor.stop(t + span + 0.05);
  gear.stop(t + span + 0.05);
  if (!o.bite) return;
  const grind = sampled(m, t, span, (d, sr) => {
    let ph = 0;
    let lp = 0;
    for (let i = 0; i < d.length; i++) {
      const j = Math.min(n - 1, (i / sr) * R);
      const j0 = Math.floor(j);
      const u = j - j0;
      const L = load[j0] * (1 - u) + load[Math.min(n - 1, j0 + 1)] * u;
      if (L < 0.01) continue;
      ph += (f * speed[j0]) / 6.5 / sr;
      if (ph >= 1) {
        ph -= 1;
        tick(d, m.r, i, L * between(m.r, 0.5, 1), between(m.r, 8, 20));
        ping(d, sr, i, L * 0.6, between(m.r, 120, 160), 0.004);
      }
      lp += 0.5 * (m.r() * 2 - 1 - lp);
      d[i] += L * 0.18 * lp * between(m.r, 0.3, 1);
    }
  });
  grind.connect(filt(ctx, "highpass", 700)).connect(amp(ctx, gain * 0.8)).connect(out);
  grind.connect(filt(ctx, "lowpass", 350)).connect(amp(ctx, gain * 0.9)).connect(out);
}

/** A spade into soil: the edge going in, a boot driving it, and (with `lift`) roots tearing as it levers up. */
export function dig(m: Mix, t: number, o: Place & { roots?: number; lift?: boolean } = {}): void {
  const gain = o.gain ?? 0.35;
  const p = where(o);
  scrape(m, t, 0.08, { ...p, f: 2400, f2: 1300, q: 1.4, grit: 0.9, gain: gain * 0.6 });
  crunch(m, t, 0.13, { ...p, lo: 250, hi: 1800, gain: gain * 0.55, grains: 26 });
  thud(m, t, { ...p, f: 85, decay: 0.07, knock: 0.7, gain: gain * 0.45 });
  thud(m, t + 0.2, { ...p, f: 70, decay: 0.06, knock: 0.5, gain: gain * 0.35 });
  crunch(m, t + 0.21, 0.16, { ...p, lo: 200, hi: 1400, gain: gain * 0.4, grains: 20 });
  if (o.lift ?? true) {
    const roots = o.roots ?? 0.5;
    crunch(m, t + 0.45, 0.28, { ...p, lo: 500, hi: 3500, gain: gain * 0.4 * (0.4 + roots), grains: Math.round(14 + 30 * roots) });
    creak(m, t + 0.42, 0.25, { ...p, f: 45, f2: 85, body: 1.4, gain: gain * 0.25 });
  }
}

/** A spadeful of soil thrown aside: it leaves the blade and lands. */
export function toss(m: Mix, t: number, o: Place = {}): void {
  const gain = o.gain ?? 0.3;
  const p = where(o);
  scrape(m, t, 0.1, { ...p, f: 1500, f2: 900, q: 1, grit: 0.7, gain: gain * 0.25 });
  thud(m, t + 0.25, { ...p, f: 75, decay: 0.08, knock: 0.4, gain: gain * 0.5 });
  crunch(m, t + 0.25, 0.22, { ...p, lo: 200, hi: 1500, gain: gain * 0.45, grains: 30 });
}

/** A lighter: the wheel scraped over the flint, sparks, and (with `lights`) the gas flame's soft hiss for `flame` s. */
export function flint(m: Mix, t: number, o: Place & { lights?: boolean; flame?: number } = {}): void {
  const ctx = m.ctx;
  const out = bus(m, o, 0.15);
  const gain = o.gain ?? 0.25;
  scrape(m, t, 0.06, { ...where(o), f: 4200, f2: 2600, q: 1.6, grit: 0.9, gain: gain * 1.2 });
  for (let k = 0; k < 3; k++) burst(m, t + 0.035 + k * between(m.r, 0.006, 0.014), { dur: 0.002, type: "highpass", f: 5000, gain: gain * between(m.r, 0.6, 1.2), attack: 0.0003 }, out);
  if (!(o.lights ?? true)) return;
  const fl = o.flame ?? 0.8;
  const a = t + 0.05;
  const s = noiseAt(m, a, fl);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, a);
  g.gain.linearRampToValueAtTime(gain * 0.5, a + 0.03);
  g.gain.linearRampToValueAtTime(gain * 0.22, a + 0.15);
  g.gain.setValueAtTime(gain * 0.22, a + fl - 0.05);
  g.gain.linearRampToValueAtTime(0, a + fl);
  s.connect(filt(ctx, "bandpass", 1300, 0.7)).connect(g).connect(out);
}

// ---------------------------------------------------------------------------
// Fire and water

/**
 * Fire: a low roar of filtered noise that breathes, and crackle (small
 * bright pops, now and then a bigger wood pop), from `size` to `size2`
 * over `dur`. `ignite` starts it with the whoomph of something catching.
 */
export function fire(m: Mix, t: number, dur: number, o: Place & { size?: number; size2?: number; ignite?: boolean } = {}): void {
  const ctx = m.ctx;
  const out = bus(m, o, 0.12);
  const gain = o.gain ?? 0.3;
  const s0 = o.size ?? 0.5;
  const s1 = o.size2 ?? s0;
  const rise = o.ignite ? 0.4 : 0.12;
  const env = (x: number): number => Math.max(0, Math.min(1, x / rise, (dur - x) / 0.05)) ** 1.5;
  const sizeAt = (x: number): number => s0 + ((s1 - s0) * x) / dur;
  // The roar.
  const R = 50;
  const n = Math.max(2, Math.ceil(dur * R));
  const w = drift(m.r, n, 0.25);
  const lv = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i / R;
    lv[i] = gain * 0.8 * sizeAt(x) * (0.7 + 0.3 * w[i]) * env(x);
  }
  const g = ctx.createGain();
  g.gain.setValueCurveAtTime(lv, t, (n - 1) / R);
  noiseAt(m, t, dur)
    .connect(filt(ctx, "lowpass", 300 + 300 * Math.max(s0, s1), 0.6))
    .connect(filt(ctx, "lowpass", 700, 0.5))
    .connect(g)
    .connect(out);
  // The crackle.
  const cr = sampled(m, t, dur, (d, sr) => {
    for (let x = 0.02; x < dur; ) {
      const i = Math.floor(x * sr);
      const a = Math.pow(m.r(), 2.2) * env(x);
      if (m.r() < 0.07) {
        tick(d, m.r, i, a, 3);
        ping(d, sr, i, a * 0.8, between(m.r, 500, 1300), 0.004);
      } else {
        tick(d, m.r, i, a * 0.7, between(m.r, 1.5, 6));
        ping(d, sr, i, a * 0.35, between(m.r, 1800, 6500), 0.0008);
      }
      x += -Math.log(1 - m.r() * 0.999) / (5 + 60 * sizeAt(x));
    }
  });
  cr.connect(filt(ctx, "highpass", 500)).connect(amp(ctx, gain * 1.8)).connect(out);
  if (o.ignite) {
    const lp = filt(ctx, "lowpass", 150, 0.9);
    lp.frequency.setValueAtTime(150, t);
    lp.frequency.exponentialRampToValueAtTime(1500, t + 0.12);
    lp.frequency.exponentialRampToValueAtTime(350, t + 0.9);
    const wg = ctx.createGain();
    perc(wg.gain, t, 0.09, gain * 2.2 * Math.min(1, 0.3 + s1), 0.85);
    noiseAt(m, t, 1).connect(lp).connect(wg).connect(out);
    thud(m, t, { ...where(o), f: 42, decay: 0.4, knock: 0.15, gain: gain * 0.7 * Math.min(1, s1) });
  }
}

/**
 * Liquid: bubbles, each a sine that rises in pitch as it dies (`rate` a
 * second, between `lo` and `hi` Hz), over a soft stream; `glug` adds a big
 * low bubble every so many seconds.
 */
export function liquid(m: Mix, t: number, dur: number, o: Place & { rate?: number; lo?: number; hi?: number; glug?: number; stream?: number } = {}): void {
  const out = bus(m, o, 0.18);
  const gain = o.gain ?? 0.3;
  const rate = o.rate ?? 60;
  const lo = o.lo ?? 500;
  const hi = o.hi ?? 2500;
  const src = sampled(m, t, dur + 0.1, (d, sr) => {
    const env = (x: number): number => Math.max(0, Math.min(1, x / 0.04, (dur - x) / 0.08));
    const nb = Math.round(rate * dur);
    for (let b = 0; b < nb; b++) {
      const x = m.r() * dur;
      const f = logBetween(m.r, lo, hi);
      ping(d, sr, Math.floor(x * sr), env(x) * between(m.r, 0.2, 1), f, Math.min(0.03, 6 / f), between(m.r, 0.1, 0.5));
    }
    if (o.glug) for (let x = 0.03; x < dur; x += o.glug * between(m.r, 0.8, 1.2)) ping(d, sr, Math.floor(x * sr), env(x) * between(m.r, 1.2, 1.8), between(m.r, 150, 280), 0.035, 0.35);
    const st = o.stream ?? 0.3;
    let lp = 0;
    for (let i = 0; i < d.length; i++) {
      const x = i / sr;
      if (x >= dur) break;
      lp += 0.08 * (m.r() * 2 - 1 - lp);
      d[i] += st * env(x) * lp * between(m.r, 0.5, 1);
    }
  });
  src.connect(amp(m.ctx, gain * 0.6)).connect(out);
}

/** A griddle frying: a hiss of tiny pops, flaring at each time in `flares` (batter poured, something turned). */
export function sizzle(m: Mix, t: number, dur: number, o: Place & { flares?: number[] } = {}): void {
  const ctx = m.ctx;
  const out = bus(m, o, 0.1);
  const gain = o.gain ?? 0.2;
  const flares = o.flares ?? [];
  const src = sampled(m, t, dur, (d, sr) => {
    const heat = (x: number): number => {
      let h = 1;
      for (const f of flares) if (x > f) h += 2.2 * Math.min(1, (x - f) / 0.03) * Math.exp(-(x - f) / 0.5);
      return h * Math.max(0, Math.min(1, x / 0.15, (dur - x) / 0.05));
    };
    let next = 0;
    for (let i = 0; i < d.length; i++) {
      const x = i / sr;
      const h = heat(x);
      if (x >= next) {
        tick(d, m.r, i, Math.pow(m.r(), 3) * Math.min(1.5, h), between(m.r, 1, 4));
        next = x - Math.log(1 - m.r() * 0.999) / (500 * Math.max(h, 0.05));
      }
      if (m.r() < 0.0004 * h) tick(d, m.r, i, 0.8, 8);
      d[i] += 0.06 * h * (m.r() * 2 - 1);
    }
  });
  src.connect(filt(ctx, "highpass", 2500)).connect(filt(ctx, "lowpass", 8000)).connect(amp(ctx, gain)).connect(out);
  src.connect(filt(ctx, "bandpass", 4200, 0.8)).connect(amp(ctx, gain * 0.7)).connect(out);
}

/** Rain: drops on leaves and paving, a faint wash under them, and `fabric` drops a second on a taut umbrella. */
export function rain(m: Mix, t: number, dur: number, o: Place & { drops?: number; fabric?: number } = {}): void {
  const ctx = m.ctx;
  const out = bus(m, o, 0.1);
  const gain = o.gain ?? 0.06;
  const src = sampled(m, t, dur, (d, sr) => {
    const env = (x: number): number => Math.max(0, Math.min(1, x / 0.3, (dur - x) / 0.2));
    const nd = Math.round((o.drops ?? 300) * dur);
    for (let k = 0; k < nd; k++) {
      const x = m.r() * dur;
      tick(d, m.r, Math.floor(x * sr), env(x) * Math.pow(m.r(), 3), between(m.r, 1, 5));
    }
    const nf = Math.round((o.fabric ?? 0) * dur);
    for (let k = 0; k < nf; k++) {
      const x = m.r() * dur;
      const i = Math.floor(x * sr);
      const a = env(x) * between(m.r, 0.2, 0.7);
      tick(d, m.r, i, a * 0.4, 2);
      ping(d, sr, i, a, between(m.r, 700, 1300), 0.005);
    }
    let lp = 0;
    for (let i = 0; i < d.length; i++) {
      lp += 0.2 * (m.r() * 2 - 1 - lp);
      d[i] += 0.05 * env(i / sr) * lp;
    }
  });
  src.connect(filt(ctx, "highpass", 400)).connect(filt(ctx, "lowpass", 9000)).connect(amp(ctx, gain * 4)).connect(out);
}

/** Night air outside: a faint low wash that breathes, and a little air on top. Very quiet. */
export function night(m: Mix, t: number, dur: number, o: Place = {}): void {
  const ctx = m.ctx;
  const out = bus(m, o, 0);
  const gain = o.gain ?? 0.03;
  const R = 20;
  const n = Math.max(2, Math.ceil(dur * R));
  const w = drift(m.r, n, 0.08);
  const lv = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i / R;
    lv[i] = gain * (0.7 + 0.3 * w[i]) * Math.max(0, Math.min(1, x / 0.4, (dur - x) / 0.3));
  }
  const g = ctx.createGain();
  g.gain.setValueCurveAtTime(lv, t, (n - 1) / R);
  const s = noiseAt(m, t, dur);
  s.connect(filt(ctx, "lowpass", 380, 0.5)).connect(filt(ctx, "lowpass", 600, 0.5)).connect(g);
  s.connect(filt(ctx, "bandpass", 2500, 0.4)).connect(amp(ctx, 0.08)).connect(g);
  g.connect(out);
}

// ---------------------------------------------------------------------------
// Dragging, rolling, driving

/** A mattress or another heavy soft thing hauled over boards in pulls: a low scrape, cloth, a board creaking. */
export function haul(m: Mix, t: number, dur: number, o: Place & { pull?: number; f?: number } = {}): void {
  const gain = o.gain ?? 0.35;
  const pull = o.pull ?? 0.7;
  const f = o.f ?? 450;
  const p = where(o);
  for (let x = 0; x < dur - 0.08; x += pull * between(m.r, 0.9, 1.1)) {
    const len = Math.min(pull * 0.8, dur - x);
    scrape(m, t + x, len, { ...p, f: f * 1.4, f2: f, q: 1.1, grit: 0.45, gain });
    cloth(m, t + x + 0.02, len, { ...p, gain: gain * 0.25 });
    step(m, t + x, { ...p, gain: gain * 0.4, scuff: 0.2 });
    if (m.r() < 0.6) creak(m, t + x + len * 0.3, Math.min(0.3, len * 0.6), { ...p, f: 30, f2: 42, body: 0.8, gain: gain * 0.35 });
  }
}

/** Small wheels over floorboards: a rumble with a flutter, a knock at each joint. */
export function roll(m: Mix, t: number, dur: number, o: Place & { seam?: number } = {}): void {
  const ctx = m.ctx;
  const out = bus(m, o, 0.15);
  const gain = o.gain ?? 0.2;
  const seam = o.seam ?? 0.16;
  const R = 200;
  const n = Math.max(2, Math.ceil(dur * R));
  const w = drift(m.r, n, 0.6);
  const lv = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i / R;
    lv[i] = gain * 0.8 * (0.6 + 0.4 * Math.abs(w[i])) * Math.max(0, Math.min(1, x / 0.08, (dur - x) / 0.08));
  }
  const g = ctx.createGain();
  g.gain.setValueCurveAtTime(lv, t, (n - 1) / R);
  noiseAt(m, t, dur).connect(filt(ctx, "bandpass", 320, 0.9)).connect(g).connect(out);
  for (let x = seam * m.r(); x < dur - 0.05; x += seam * between(m.r, 0.9, 1.1)) {
    thud(m, t + x, { ...where(o), f: 150, decay: 0.03, knock: 1, gain: gain * 0.35 });
    thud(m, t + x + 0.03, { ...where(o), f: 150, decay: 0.03, knock: 1, gain: gain * 0.25 });
  }
}

/**
 * An engine: firing pulses (exhaust thumps with a little mechanical noise)
 * at the firing rate of `cyl` cylinders, following `rpm` keys `[s, rpm]`,
 * each cylinder a little uneven, through a body resonance. `size` above 1
 * is a bigger, lower engine.
 */
export function engine(m: Mix, t: number, dur: number, o: Place & { rpm?: [number, number][]; cyl?: number; size?: number } = {}): void {
  const ctx = m.ctx;
  const out = bus(m, o, 0.08);
  const gain = o.gain ?? 0.3;
  const keys = o.rpm ?? [[0, 800]];
  const cyl = o.cyl ?? 4;
  const size = o.size ?? 1;
  const offs = Array.from({ length: cyl }, () => between(m.r, 0.7, 1.2));
  const src = sampled(m, t, dur, (d, sr) => {
    let p = 0;
    let c = 0;
    let age = 1e9;
    let A = 0;
    let tau = 0.01;
    const fp = 140 / size;
    for (let i = 0; i < d.length; i++) {
      const x = i / sr;
      const rpm = follow(keys, x);
      const ff = ((rpm / 60) * cyl) / 2;
      p += ff / sr;
      if (p >= 1) {
        p = between(m.r, -0.03, 0.03);
        c = (c + 1) % cyl;
        A = offs[c] * Math.pow(rpm / 1000, 0.8) * between(m.r, 0.85, 1.1);
        age = 0;
        tau = 0.35 / ff;
      }
      const e = Math.exp(-age / sr / tau);
      d[i] = A * e * (0.8 * Math.sin((2 * Math.PI * fp * age) / sr) + 0.45 * (m.r() * 2 - 1)) * Math.max(0, Math.min(1, x / 0.12, (dur - x) / 0.08));
      age++;
    }
  });
  src.connect(filt(ctx, "lowpass", 1000 / size, 0.7)).connect(amp(ctx, gain * 0.5)).connect(out);
  src.connect(filt(ctx, "bandpass", 110 / size, 1.5)).connect(amp(ctx, gain * 0.6)).connect(out);
  src.connect(filt(ctx, "bandpass", 1400, 1)).connect(amp(ctx, gain * 0.3)).connect(out);
}

/**
 * Tyres rolling at `speed` (keys `[s, 0..1]`): on gravel a dense crunch of
 * stones and a low rumble; on wet grass a swish with a fast flutter and
 * small wet squelches.
 */
export function tyres(m: Mix, t: number, dur: number, o: Place & { surface?: "gravel" | "grass"; speed?: [number, number][] } = {}): void {
  const ctx = m.ctx;
  const out = bus(m, o, 0.1);
  const gain = o.gain ?? 0.3;
  const keys = o.speed ?? [[0, 1]];
  const grass = o.surface === "grass";
  const src = sampled(m, t, dur, (d, sr) => {
    let lp = 0;
    let fl = 0;
    let next = 0;
    for (let i = 0; i < d.length; i++) {
      const x = i / sr;
      const v = follow(keys, x) * Math.max(0, Math.min(1, x / 0.05, (dur - x) / 0.05));
      if (v <= 0.001) continue;
      lp += (grass ? 0.06 : 0.03) * (m.r() * 2 - 1 - lp);
      if (grass) {
        if (i % 48 === 0) fl += 0.3 * (m.r() * 2 - 1 - fl);
        d[i] += v * lp * (0.6 + 0.8 * Math.abs(fl)) * 0.8;
        if (x >= next) {
          ping(d, sr, i, v * between(m.r, 0.2, 0.6), between(m.r, 300, 1000), 0.007, 0.4);
          next = x - Math.log(1 - m.r() * 0.999) / (30 * v);
        }
      } else {
        d[i] += v * lp * 0.35;
        if (x >= next) {
          tick(d, m.r, i, v * Math.pow(m.r(), 1.6), between(m.r, 1.5, 6));
          next = x - Math.log(1 - m.r() * 0.999) / (900 * v);
        }
      }
    }
  });
  if (grass) src.connect(filt(ctx, "lowpass", 1400, 0.5)).connect(amp(ctx, gain)).connect(out);
  else {
    src.connect(filt(ctx, "bandpass", 1200, 0.5)).connect(amp(ctx, gain * 4)).connect(out);
    src.connect(filt(ctx, "lowpass", 200)).connect(amp(ctx, gain * 2.5)).connect(out);
  }
}

// ---------------------------------------------------------------------------
// Tape

/**
 * One voice on a tape running past the heads at speed: pitch and formants
 * both raised several times over, syllables at several times speech rate.
 * `f0` the raised pitch, `formant` the scale on speech formants (3 to 4),
 * `rate` syllables a second, `seed` its own rhythm.
 */
export interface Talker {
  f0: number;
  formant: number;
  rate: number;
  seed: number;
}

/** Speech-like resonance pairs (F1, F2) at natural speed. */
const VOWELS: readonly (readonly [number, number])[] = [
  [730, 1090],
  [530, 1840],
  [570, 840],
  [660, 1720],
  [450, 1050],
  [400, 1950],
  [600, 1500],
];

/**
 * Speech on a tape being fast-forwarded: a jittery pulse source through two
 * formant band-passes that jump from shape to shape at syllable rate, with
 * wow and flutter, so it squeals and warbles and is never words. `heat`
 * to `heat2` across the run raises the pitch, the pace and the level. `cut`
 * stops it dead at the end. The transport's own sound is `transport`.
 */
export function tape(m: Mix, t: number, dur: number, who: Talker, o: Place & { heat?: number; heat2?: number; cut?: boolean } = {}): void {
  const ctx = m.ctx;
  const out = bus(m, o, 0.12);
  const gain = o.gain ?? 0.3;
  const r = seeded(who.seed * 7919 + Math.round(t * 1000));
  const h0 = o.heat ?? 0.4;
  const h1 = o.heat2 ?? h0;
  // Plan the syllables.
  interface Syl {
    a: number;
    len: number;
    semis: number;
    amp: number;
    v: readonly [number, number];
    cons: boolean;
  }
  const syl: Syl[] = [];
  for (let x = 0; x < dur; ) {
    const h = h0 + ((h1 - h0) * x) / dur;
    const len = Math.min(dur - x, between(r, 0.6, 1.4) / (who.rate * (1 + 0.3 * h)));
    if (len < 0.02) break;
    syl.push({
      a: x,
      len,
      semis: h * 5 + (r() < 0.3 ? between(r, 2, 5) : between(r, -2, 2)) - (2 * x) / dur,
      amp: (0.6 + 0.4 * h) * between(r, 0.6, 1),
      v: VOWELS[Math.floor(r() * VOWELS.length)],
      cons: r() < 0.55,
    });
    x += len;
    if (r() < 0.18) x += between(r, 0.03, 0.09);
  }
  const wowPh = r() * 6.28;
  const src = sampled(m, t, dur + 0.05, (d, sr) => {
    let k = 0;
    let ph = 0;
    let prev = 0;
    let jit = 1;
    let dr = 0;
    for (let i = 0; i < d.length; i++) {
      const x = i / sr;
      while (k < syl.length - 1 && syl[k + 1].a <= x) k++;
      const s = syl[k];
      const u = (x - s.a) / s.len;
      if (u < 0 || u > 1 || x > dur) continue;
      const end = o.cut && k === syl.length - 1 ? 1 : 0;
      const env = Math.pow(Math.sin(Math.PI * Math.min(u, end ? 0.5 : 1)), 0.6);
      dr += 0.0005 * (r() * 2 - 1 - dr);
      const flutter = 1 + 0.012 * Math.sin(2 * Math.PI * 9 * x) + 0.03 * Math.sin(2 * Math.PI * 1.3 * x + wowPh) + 0.05 * dr;
      const f = who.f0 * Math.pow(2, (s.semis - 1.5 * u) / 12) * flutter * jit;
      ph += f / sr;
      if (ph >= 1) {
        ph -= 1;
        jit = 1 + 0.02 * (r() * 2 - 1);
      }
      const g = ph < 0.4 ? Math.sin((Math.PI * ph) / 0.4) ** 2 : 0;
      const dg = (g - prev) * 4;
      prev = g;
      const nz = r() * 2 - 1;
      const cons = s.cons && u < 0.18 ? 0.7 : 0;
      d[i] = s.amp * env * (dg * 0.9 + nz * (0.15 + cons));
    }
  });
  // Formant curves at 400 Hz, gliding from each syllable's shape into the next.
  const R = 400;
  const n = Math.max(2, Math.ceil(dur * R));
  const F1 = new Float32Array(n);
  const F2 = new Float32Array(n);
  for (let j = 0, k = 0; j < n; j++) {
    const x = j / R;
    while (k < syl.length - 1 && syl[k + 1].a <= x) k++;
    const s = syl[k];
    const nx = syl[Math.min(syl.length - 1, k + 1)];
    const u = Math.max(0, Math.min(1, (x - s.a) / s.len));
    const e = u * u * (3 - 2 * u);
    const sc = who.formant * (1 + 0.03 * Math.sin(2 * Math.PI * 1.3 * x + wowPh));
    F1[j] = Math.min(9000, (s.v[0] + (nx.v[0] - s.v[0]) * e) * sc);
    F2[j] = Math.min(15000, (s.v[1] + (nx.v[1] - s.v[1]) * e) * sc);
  }
  const span = (n - 1) / R;
  const sum = amp(ctx, gain * 3.5);
  for (const [F, q, g] of [
    [F1, 5, 1],
    [F2, 6, 0.6],
  ] as const) {
    const bp = filt(ctx, "bandpass", F[0], q);
    bp.frequency.setValueCurveAtTime(F, t, span);
    src.connect(bp).connect(amp(ctx, g)).connect(sum);
  }
  src.connect(filt(ctx, "lowpass", who.f0 * 2)).connect(amp(ctx, 0.15)).connect(sum);
  sum.connect(filt(ctx, "highpass", 300)).connect(out);
}

/** The tape transport under `tape`: hiss, and the whirr of the reels and motor, wavering. */
export function transport(m: Mix, t: number, dur: number, o: Place = {}): void {
  const ctx = m.ctx;
  const out = bus(m, o, 0.05);
  const gain = o.gain ?? 0.05;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(gain, t + 0.15);
  env.gain.setValueAtTime(gain, t + dur - 0.1);
  env.gain.linearRampToValueAtTime(0, t + dur);
  env.connect(out);
  noiseAt(m, t, dur).connect(filt(ctx, "highpass", 4000)).connect(amp(ctx, 0.15)).connect(env);
  const whirr = ctx.createOscillator();
  whirr.type = "sawtooth";
  whirr.frequency.value = 95;
  const wob = ctx.createOscillator();
  wob.frequency.value = 3.1;
  const wd = amp(ctx, 2.5);
  wob.connect(wd).connect(whirr.frequency);
  whirr.connect(filt(ctx, "lowpass", 500)).connect(amp(ctx, 0.35)).connect(env);
  noiseAt(m, t, dur).connect(filt(ctx, "bandpass", 1200, 2)).connect(amp(ctx, 0.25)).connect(env);
  for (const s of [whirr, wob]) {
    s.start(t);
    s.stop(t + dur + 0.02);
  }
}

// ---------------------------------------------------------------------------
// The room and the master

/** A small room's impulse: early reflections, then a tail that darkens as it decays. */
function room(ctx: BaseAudioContext, secs = 0.6): AudioBuffer {
  const sr = ctx.sampleRate;
  const n = Math.floor(secs * sr);
  const b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    const r = seeded(101 + c);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      lp += (0.85 - 0.75 * u) * (r() * 2 - 1 - lp);
      d[i] = lp * Math.pow(1 - u, 3) * Math.min(1, i / (0.004 * sr));
    }
    for (let k = 0; k < 6; k++) {
      const i = Math.floor(between(r, 0.006, 0.03) * sr);
      d[i] += between(r, -0.6, 0.6);
    }
    let e = 0;
    for (let i = 0; i < n; i++) e += d[i] * d[i];
    const s = 1 / Math.sqrt(e);
    for (let i = 0; i < n; i++) d[i] *= s;
  }
  return b;
}

/** The chain one scene plays into. `scene` is its level, used for the cut at the freeze. */
export interface Chain {
  mix: Mix;
  scene: GainNode;
}

/** Dry bus and reverb, the scene's level, a high-pass against rumble and offset, and a limiter, into `dest`. */
export function chain(ctx: BaseAudioContext, dest: AudioNode, seed: number): Chain {
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const conv = ctx.createConvolver();
  conv.normalize = false;
  conv.buffer = room(ctx);
  const wetOut = ctx.createGain();
  wetOut.gain.value = 0.6;
  const scene = ctx.createGain();
  dry.connect(scene);
  wet.connect(conv).connect(wetOut).connect(scene);
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 30;
  hp.Q.value = 0.7;
  const master = ctx.createGain();
  master.gain.value = 0.6;
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -6;
  lim.knee.value = 0;
  lim.ratio.value = 20;
  lim.attack.value = 0.001;
  lim.release.value = 0.1;
  scene.connect(hp).connect(master).connect(lim).connect(dest);
  return { mix: { ctx, dry, wet, r: seeded(seed) }, scene };
}
