// Wordless sound for the dark beat (a trial, behind `?sound=1`): a few synthesis
// primitives on Web Audio. No samples, no network. Every primitive schedules
// itself at an absolute context time `t` on a Mix. Voices are a glottal pulse
// with jitter through a cascade of moving formant resonators, gliding between
// vowel shapes with no consonants, so nothing in them is a syllable of a language.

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

/** Level, stereo position (-1 left to 1 right) and reverb send of one sound. */
export interface Place {
  gain?: number;
  pan?: number;
  wet?: number;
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
  g.connect(pan);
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
  thud(m, t, { f: between(m.r, 60, 80) / Math.sqrt(w), decay: 0.07 + 0.03 * w, knock: 0.9, gain: gain * w, pan: o.pan, wet: o.wet });
  const out = bus(m, o, 0.15);
  burst(m, t + between(m.r, 0.06, 0.09), { dur: 0.03, type: "lowpass", f: 1400, q: 0.8, gain: gain * 0.4, attack: 0.002 }, out);
  const sc = o.scuff ?? 0.3;
  if (sc > 0) scrape(m, t + 0.02, between(m.r, 0.09, 0.15), { f: 1500, f2: 700, q: 1.5, grit: 0.7, gain: gain * sc, pan: o.pan, wet: o.wet });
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
  thud(m, t, { f: 140, decay: 0.05, knock: 1, gain: gain * 0.4, pan: from });
  for (let x = 0.05; x < dur; x += between(m.r, 0.07, 0.1)) {
    const pan = from + (to - from) * (x / dur);
    const out = bus(m, { pan }, 0.15);
    const fade = 1 - 0.5 * (x / dur);
    burst(m, t + x, { dur: 0.02, type: "lowpass", f: 500, q: 0.7, gain: gain * 0.25 * fade, attack: 0.002 }, out);
    for (let k = 0; k < 4; k++) {
      burst(m, t + x + k * between(m.r, 0.008, 0.014), { dur: 0.004, type: "bandpass", f: logBetween(m.r, 3200, 7000), q: 4, gain: 1.8 * gain * between(m.r, 0.5, 1) * fade, attack: 0.0004 }, out);
    }
  }
  scrape(m, t + dur * 0.4, 0.08, { f: 3500, f2: 2200, q: 2, grit: 0.8, gain: gain * 0.4, pan: (from + to) / 2 });
}

// ---------------------------------------------------------------------------
// Voices

/** One person's voice: pitch, vocal-tract size, breathiness, roughness, place. */
export interface Speaker {
  f0: number;
  /** Semitones of pitch the voice climbs as it gets heated. */
  span: number;
  /** Vowel-shapes per second. */
  rate: number;
  /** Formant scale: 1 a large tract, 1.15 to 1.2 a smaller one. */
  tract: number;
  breath: number;
  jitter: number;
  pan: number;
  seed: number;
}

/** Vowel-like resonance shapes (F1, F2, F3), mid-range, no extremes. */
const SHAPES: readonly (readonly [number, number, number])[] = [
  [730, 1090, 2440],
  [530, 1840, 2480],
  [570, 840, 2410],
  [660, 1720, 2410],
  [620, 1220, 2500],
  [450, 1050, 2250],
  [600, 1500, 2550],
  [420, 1950, 2560],
];

/** A keyframe of the voice: time, pitch, loudness, breath, open quotient, formants. */
interface Key {
  t: number;
  f0: number;
  amp: number;
  br: number;
  oq: number;
  v: readonly [number, number, number];
}

/** The glottal flow over one period (Rosenberg shape), open for `oq` of it. */
function glottis(p: number, oq: number): number {
  const rise = oq * 0.7;
  if (p < rise) return 0.5 * (1 - Math.cos((Math.PI * p) / rise));
  if (p < oq) return Math.cos(((Math.PI / 2) * (p - rise)) / (oq - rise));
  return 0;
}

const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;

/** Speak a list of keyframes from `t`: source buffer, then formant resonators that follow the keys. */
function utter(m: Mix, t: number, keys: Key[], sp: Speaker, gain: number): void {
  const ctx = m.ctx;
  const sr = ctx.sampleRate;
  const dur = keys[keys.length - 1].t;
  const n = Math.ceil(dur * sr);
  const buf = ctx.createBuffer(1, n, sr);
  const d = buf.getChannelData(0);
  const r = seeded(sp.seed * 7919 + Math.round(t * 1000));
  let ph = 0;
  let k = 0;
  let jit = 1;
  let sh = 1;
  let prev = 0;
  let wander = 0;
  for (let i = 0; i < n; i++) {
    const tt = i / sr;
    while (k < keys.length - 2 && keys[k + 1].t <= tt) k++;
    const a = keys[k];
    const b = keys[k + 1];
    const u = Math.max(0, Math.min(1, (tt - a.t) / (b.t - a.t)));
    // Slow random drift plus a faint tremor, on top of the keyed pitch.
    wander += (r() * 2 - 1) * 0.002 - wander * 0.0005;
    const f0 = a.f0 * Math.pow(b.f0 / a.f0, u) * jit * (1 + 0.005 * Math.sin(2 * Math.PI * 5.2 * tt) + wander * 0.05);
    const amp = lerp(a.amp, b.amp, u);
    const br = lerp(a.br, b.br, u);
    const oq = lerp(a.oq, b.oq, u);
    ph += f0 / sr;
    if (ph >= 1) {
      ph -= 1;
      jit = 1 + sp.jitter * (r() * 2 - 1);
      sh = 1 + 0.1 * (r() * 2 - 1);
    }
    const g = glottis(ph, oq);
    const dg = ((g - prev) * sr) / f0 / 8;
    prev = g;
    const noise = (r() * 2 - 1) * (0.3 + g);
    d[i] = amp * (dg * sh * (1 - br) + br * 0.9 * noise);
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  // Formant curves at 200 Hz.
  const cn = Math.max(2, Math.ceil(dur * 200));
  const curves = [new Float32Array(cn), new Float32Array(cn), new Float32Array(cn)];
  for (let j = 0, kk = 0; j < cn; j++) {
    const tt = (j / (cn - 1)) * dur;
    while (kk < keys.length - 2 && keys[kk + 1].t <= tt) kk++;
    const a = keys[kk];
    const b = keys[kk + 1];
    const u = Math.max(0, Math.min(1, (tt - a.t) / (b.t - a.t)));
    // Ease between shapes, the way a tongue moves.
    const e = u * u * (3 - 2 * u);
    for (let f = 0; f < 3; f++) curves[f][j] = lerp(a.v[f], b.v[f], e) * sp.tract;
  }
  let node: AudioNode = src;
  const bws = [90, 110, 170];
  for (let f = 0; f < 3; f++) {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = 20 * Math.log10(curves[f][0] / bws[f]);
    lp.frequency.setValueCurveAtTime(curves[f], t, dur);
    node.connect(lp);
    node = lp;
  }
  const f4 = ctx.createBiquadFilter();
  f4.type = "lowpass";
  f4.frequency.value = 3400 * sp.tract;
  f4.Q.value = 6;
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = Math.max(60, sp.f0 * 0.6);
  const out = bus(m, { pan: sp.pan, gain }, 0.18);
  const g = ctx.createGain();
  // The resonators ring up a lot: this brings a voice at gain 0.5 near -20 dB RMS.
  g.gain.value = gain * 0.3;
  node.connect(f4).connect(hp).connect(g).connect(out);
  src.start(t);
}

const pick = (r: Rng, not?: readonly number[]): readonly [number, number, number] => {
  let v = SHAPES[Math.floor(r() * SHAPES.length)];
  if (v === not) v = SHAPES[(SHAPES.indexOf(v) + 1 + Math.floor(r() * (SHAPES.length - 1))) % SHAPES.length];
  return v;
};

/**
 * Gibberish speech: vowel-shapes gliding into each other at the speaker's
 * rate, with stressed peaks, dips and word-gaps, and a breath before. `heat`
 * (0 calm to 1 shouting) goes from `heat` to `heat2` across the phrase: it
 * raises pitch and loudness, quickens the rate and presses the voice. `cut`
 * stops it dead at the end.
 */
export function babble(m: Mix, t: number, dur: number, sp: Speaker, o: { gain?: number; heat?: number; heat2?: number; cut?: boolean } = {}): void {
  const r = seeded(sp.seed * 31 + Math.round(t * 977));
  const h0 = o.heat ?? 0.4;
  const h1 = o.heat2 ?? h0;
  // A breath in, just before.
  breath(m, t - 0.16, 0.14, { ...sp, seed: sp.seed + 1 }, (o.gain ?? 0.5) * 0.25);
  let v = pick(r);
  const keys: Key[] = [{ t: 0, f0: sp.f0, amp: 0, br: 0.5, oq: 0.6, v }];
  let x = 0;
  while (x < dur - 0.1) {
    const h = lerp(h0, h1, x / dur);
    const sd = Math.min(dur - x, between(r, 0.6, 1.4) / (sp.rate * (1 + 0.35 * h)));
    const accent = r() < 0.35 ? between(r, 2, 4) * (1 + 0.5 * h) : between(r, -1.5, 1.5);
    const decl = -2 * (x / dur);
    const pitch = sp.f0 * Math.pow(2, (h * sp.span + accent + decl) / 12);
    const amp = (0.55 + 0.35 * h) * between(r, 0.7, 1) * (accent > 2 ? 1 : 0.8);
    const br = sp.breath * (1 - 0.6 * h);
    const oq = 0.66 - 0.22 * h;
    const nv = pick(r, v);
    // Shouting opens the jaw: first formant up.
    const open = (s: readonly [number, number, number]): [number, number, number] => [s[0] * (1 + 0.25 * h), s[1], s[2]];
    keys.push({ t: x + 0.03, f0: pitch * 1.02, amp, br, oq, v: open(v) });
    keys.push({ t: x + sd * 0.65, f0: pitch * (accent > 2 ? 0.94 : 0.98), amp: amp * 0.9, br, oq, v: open(nv) });
    x += sd;
    const last = x >= dur - 0.1;
    if (!last && r() < 0.22) {
      // A gap between words.
      keys.push({ t: x - 0.02, f0: pitch * 0.92, amp: 0, br, oq, v: open(nv) });
      x += between(r, 0.05, 0.13);
      keys.push({ t: x, f0: pitch * 0.95, amp: 0, br, oq, v: open(nv) });
    } else if (!last) {
      keys.push({ t: x, f0: pitch * 0.96, amp: amp * between(r, 0.2, 0.4), br: br + 0.1, oq, v: open(nv) });
    }
    v = nv;
  }
  const end = keys[keys.length - 1];
  const stop = Math.max(end.t + 0.01, dur);
  keys.push({ ...end, t: stop, amp: o.cut ? end.amp : end.amp * 0.4 });
  keys.push({ ...end, t: stop + (o.cut ? 0.012 : 0.07), amp: 0, f0: end.f0 * (o.cut ? 1 : 0.85) });
  utter(m, t, keys, sp, o.gain ?? 0.5);
}

/** A breath in through the mouth: unvoiced, quiet. */
export function breath(m: Mix, t: number, dur: number, sp: Speaker, gain = 0.1): void {
  const v = SHAPES[4];
  utter(
    m,
    t,
    [
      { t: 0, f0: sp.f0, amp: 0, br: 1, oq: 0.6, v },
      { t: dur * 0.6, f0: sp.f0, amp: 0.5, br: 1, oq: 0.6, v },
      { t: dur, f0: sp.f0, amp: 0, br: 1, oq: 0.6, v },
    ],
    sp,
    gain,
  );
}

/** A startled gasp: a sharp breath in, open mouth, a squeak of voice in it. */
export function gasp(m: Mix, t: number, sp: Speaker, gain = 0.5): void {
  const v: [number, number, number] = [820, 1300, 2600];
  const hi = sp.f0 * 1.9;
  utter(
    m,
    t,
    [
      { t: 0, f0: hi, amp: 0, br: 1, oq: 0.5, v },
      { t: 0.035, f0: hi, amp: 1, br: 0.92, oq: 0.5, v },
      { t: 0.12, f0: hi * 1.12, amp: 0.85, br: 0.8, oq: 0.45, v },
      { t: 0.22, f0: hi * 1.18, amp: 0.55, br: 0.85, oq: 0.45, v: [700, 1400, 2650] },
      { t: 0.3, f0: hi * 1.1, amp: 0, br: 1, oq: 0.5, v: [600, 1450, 2650] },
    ],
    sp,
    gain,
  );
}

/** An effortful grunt: low, pressed, rough. */
export function grunt(m: Mix, t: number, sp: Speaker, gain = 0.5): void {
  const v: [number, number, number] = [520, 1400, 2450];
  const rough = { ...sp, jitter: Math.max(sp.jitter, 0.06) };
  utter(
    m,
    t,
    [
      { t: 0, f0: sp.f0 * 1.15, amp: 0, br: 0.4, oq: 0.4, v },
      { t: 0.02, f0: sp.f0 * 1.2, amp: 1, br: 0.15, oq: 0.38, v },
      { t: 0.11, f0: sp.f0 * 1.0, amp: 0.8, br: 0.2, oq: 0.4, v: [480, 1300, 2400] },
      { t: 0.2, f0: sp.f0 * 0.8, amp: 0.25, br: 0.5, oq: 0.5, v: [450, 1250, 2400] },
      { t: 0.24, f0: sp.f0 * 0.75, amp: 0, br: 0.6, oq: 0.5, v: [450, 1250, 2400] },
    ],
    rough,
    gain,
  );
}

/** A short startled "eh?!": a quick sharp onset, the pitch rising. */
export function eh(m: Mix, t: number, sp: Speaker, gain = 0.5): void {
  utter(
    m,
    t,
    [
      { t: 0, f0: sp.f0 * 1.3, amp: 0, br: 0.2, oq: 0.5, v: [560, 1800, 2500] },
      { t: 0.012, f0: sp.f0 * 1.3, amp: 0.9, br: 0.12, oq: 0.48, v: [560, 1800, 2500] },
      { t: 0.13, f0: sp.f0 * 1.6, amp: 0.85, br: 0.12, oq: 0.46, v: [570, 1780, 2500] },
      { t: 0.24, f0: sp.f0 * 2.1, amp: 0.7, br: 0.18, oq: 0.45, v: [520, 1850, 2550] },
      { t: 0.28, f0: sp.f0 * 2.2, amp: 0, br: 0.4, oq: 0.5, v: [520, 1850, 2550] },
    ],
    sp,
    gain,
  );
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
