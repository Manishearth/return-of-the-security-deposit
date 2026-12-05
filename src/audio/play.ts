// `?sound=1`: plays a moment's score in its dark beat, so that the freeze lands as
// the moment is revealed. Loaded only with that switch (see main.ts). The audio
// context is made and resumed on the player's first press or key; if it cannot
// run, the beat stays silent. Nothing here throws.

import type { Beat } from "../ui/beat";
import { perform, SCORES } from "./scenes";

export function attach(beat: Beat): void {
  let ctx: AudioContext | null = null;
  let live: GainNode | null = null;

  const wake = (): void => {
    try {
      ctx ??= new AudioContext({ latencyHint: "interactive" });
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
    } catch {
      ctx = null;
    }
  };
  window.addEventListener("pointerdown", wake, true);
  window.addEventListener("keydown", wake, true);

  const hush = (): void => {
    if (!live || !ctx) return;
    try {
      const g = live.gain;
      const now = ctx.currentTime;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0, now + 0.06);
    } catch {
      // Already gone.
    }
    live = null;
  };

  beat.sound = (item, black) => {
    const score = SCORES[item];
    if (!score || !ctx || ctx.state !== "running") return 0;
    try {
      hush();
      // Start late enough that the freeze is not before the beat's own black is over.
      const lead = 0.05 + Math.max(0, black - score.freeze);
      const scene = perform(ctx, ctx.destination, score, ctx.currentTime + lead).scene;
      live = scene;
      const latency = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
      // Let go of the nodes once it is over.
      setTimeout(() => scene.disconnect(), (lead + score.freeze + 2) * 1000);
      return lead + score.freeze + latency;
    } catch {
      return 0;
    }
  };
  beat.hush = hush;
}
