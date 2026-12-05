// A pencil entry being rubbed out: a few short strokes of a rubber on paper. Loaded only when it is first needed, and
// not at all with `?sound=0` (see main.ts). Silent if the audio context cannot run. Nothing here throws.

let ctx: AudioContext | null = null;

/** `quick`: an entry simply rubbed out, at once and in three strokes (no words are written first). */
export function rub(quick = false): void {
  try {
    ctx ??= new AudioContext({ latencyHint: "interactive" });
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    const c = ctx;
    const len = Math.floor(c.sampleRate * 0.2);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    // The rubber comes down about half a second after the words are written, then goes back and forth five times.
    const t0 = c.currentTime + (quick ? 0.02 : 0.5);
    for (let k = 0; k < (quick ? 3 : 5); k++) {
      const t = t0 + k * 0.2;
      const dur = 0.15;
      const src = c.createBufferSource();
      src.buffer = buf;
      const band = c.createBiquadFilter();
      band.type = "bandpass";
      band.Q.value = 1.1;
      // Away strokes are a little higher than the strokes back.
      band.frequency.setValueAtTime(k % 2 ? 1500 : 2100, t);
      band.frequency.exponentialRampToValueAtTime(k % 2 ? 1100 : 1500, t + dur);
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.07, t + 0.03);
      g.gain.linearRampToValueAtTime(0.045, t + dur * 0.7);
      g.gain.linearRampToValueAtTime(0, t + dur);
      src.connect(band).connect(g).connect(c.destination);
      src.start(t);
      src.stop(t + dur + 0.02);
    }
  } catch {
    // No sound, then.
  }
}
