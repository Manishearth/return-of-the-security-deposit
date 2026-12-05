// The sounds of the file being filled in: a pencil writing an entry, and the office's stamp coming down on a confirmed
// one. Loaded only when first needed, and not at all with `?sound=0` (see main.ts). Silent if the audio context cannot
// run. Nothing here throws. (The rubber is src/audio/rub.)

let ctx: AudioContext | null = null;
let hiss: AudioBuffer | null = null;

function audio(): AudioContext {
  ctx ??= new AudioContext({ latencyHint: "interactive" });
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
}

function noise(c: AudioContext): AudioBuffer {
  if (hiss && hiss.sampleRate === c.sampleRate) return hiss;
  const len = Math.floor(c.sampleRate * 0.5);
  hiss = c.createBuffer(1, len, c.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return hiss;
}

const rnd = (lo: number, hi: number): number => lo + Math.random() * (hi - lo);

/** A pencil writing a word or two: a handful of short strokes, never the same twice. */
export function write(): void {
  try {
    const c = audio();
    const buf = noise(c);
    let t = c.currentTime + 0.01;
    const strokes = 3 + Math.floor(Math.random() * 4);
    for (let k = 0; k < strokes; k++) {
      // Mostly quick strokes, now and then a long one (a crossbar, an underline).
      const dur = Math.random() < 0.25 ? rnd(0.1, 0.16) : rnd(0.035, 0.08);
      const src = c.createBufferSource();
      src.buffer = buf;
      const band = c.createBiquadFilter();
      band.type = "bandpass";
      band.Q.value = rnd(0.7, 1.4);
      const f = rnd(2600, 4200);
      band.frequency.setValueAtTime(f, t);
      band.frequency.exponentialRampToValueAtTime(f * rnd(0.75, 1.25), t + dur);
      const g = c.createGain();
      const peak = rnd(0.035, 0.06);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.012);
      g.gain.linearRampToValueAtTime(peak * 0.6, t + dur * 0.75);
      g.gain.linearRampToValueAtTime(0, t + dur);
      src.connect(band).connect(g).connect(c.destination);
      src.start(t, rnd(0, 0.3));
      src.stop(t + dur + 0.02);
      t += dur + rnd(0.015, 0.06);
    }
  } catch {
    // No sound, then.
  }
}

/** The stamp coming down, once for each section confirmed (three at most): a thump on the desk and the slap of the pad. */
export function stamp(n = 1): void {
  try {
    const c = audio();
    const buf = noise(c);
    for (let k = 0; k < Math.min(3, Math.max(1, n)); k++) {
      // The stamp's own animation lands about a fifth of a second in (style.css, thunk).
      const t = c.currentTime + 0.16 + k * 0.17;
      const body = c.createOscillator();
      body.type = "sine";
      body.frequency.setValueAtTime(rnd(135, 160), t);
      body.frequency.exponentialRampToValueAtTime(52, t + 0.11);
      const bg = c.createGain();
      bg.gain.setValueAtTime(0, t);
      bg.gain.linearRampToValueAtTime(0.32, t + 0.006);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      body.connect(bg).connect(c.destination);
      body.start(t);
      body.stop(t + 0.22);

      const slap = c.createBufferSource();
      slap.buffer = buf;
      const low = c.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.setValueAtTime(2400, t);
      low.frequency.exponentialRampToValueAtTime(500, t + 0.07);
      const sg = c.createGain();
      sg.gain.setValueAtTime(0, t);
      sg.gain.linearRampToValueAtTime(0.16, t + 0.004);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      slap.connect(low).connect(sg).connect(c.destination);
      slap.start(t, rnd(0, 0.3));
      slap.stop(t + 0.1);
    }
  } catch {
    // No sound, then.
  }
}
