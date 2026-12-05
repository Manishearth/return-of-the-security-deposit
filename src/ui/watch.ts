// The Tenanto Mori: the inspector's pocket watch, which shows a piece of damage as it happened. It comes up into a
// corner of the view when the next item to inspect is near, and ticks faster the closer it is; touching the damage
// uses it (it swells and the view goes dark). It stays in the pocket for damage that is out of turn. A painted overlay,
// not a thing in the scene, so it reads the same at any size.

/** It is out of the pocket within this many metres of the next damage. */
const NEAR = 4;
/** Milliseconds between ticks, far and at arm's length. */
const TICK = [1100, 190];
/** Arm's length: as close as makes no difference. */
const CLOSE = 1.2;

const reduced = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The painted layers (public/watch, all on one canvas), bottom to top; the dial's centre is the pivot (see style.css). */
const LAYERS = ["chain", "case", "hour", "minute", "second", "pin"];
const ART = LAYERS.map((n) => `<img class="tm-${n}" src="${import.meta.env.BASE_URL}watch/${n}.webp" alt="" draggable="false">`).join("");

export class Watch {
  private el: HTMLElement;
  private second: HTMLElement;
  private shown = false;
  private close = 0;
  private turn = 0;
  private timer = 0;
  private audio: AudioContext | null = null;

  /** `sound`: whether it may tick aloud (it still ticks to the eye). */
  constructor(host: HTMLElement, private sound: boolean) {
    this.el = document.createElement("div");
    this.el.className = "tm-watch";
    this.el.setAttribute("role", "img");
    this.el.setAttribute("aria-label", "The Tenanto Mori is ticking: damage to inspect is near");
    this.el.innerHTML = ART;
    this.el.hidden = true;
    host.appendChild(this.el);
    this.second = this.el.querySelector<HTMLElement>(".tm-second")!;
  }

  /** How far the eye is from the next damage to inspect, in metres; null when there is none, or not in the house. */
  near(dist: number | null): void {
    const out = dist !== null && dist < NEAR;
    this.close = out ? Math.min(1, Math.max(0, (NEAR - dist!) / (NEAR - CLOSE))) : 0;
    this.el.style.setProperty("--close", this.close.toFixed(2));
    if (out === this.shown) return;
    this.shown = out;
    this.el.classList.remove("use");
    if (out) {
      this.el.hidden = false;
      // Let it be laid out below the edge before it rises.
      void this.el.offsetWidth;
      this.el.classList.add("out");
      this.tick();
    } else {
      this.el.classList.remove("out");
      clearTimeout(this.timer);
    }
  }

  /** The damage was touched: the watch swells towards the eye as the view goes dark, then is put away. */
  use(): void {
    if (!this.shown) return;
    clearTimeout(this.timer);
    this.shown = false;
    this.el.classList.add("use");
    window.setTimeout(() => this.el.classList.remove("out", "use"), 700);
  }

  private tick(): void {
    if (!this.shown) return;
    this.turn += 6;
    this.second.style.transform = `rotate(${this.turn}deg)`;
    this.click();
    const wait = TICK[0] + (TICK[1] - TICK[0]) * this.close;
    this.timer = window.setTimeout(() => this.tick(), reduced() ? Math.max(wait, 600) : wait);
  }

  /** One tick: a short dry click, a little brighter on every other beat. */
  private click(): void {
    if (!this.sound) return;
    try {
      this.audio ??= new AudioContext();
      const ctx = this.audio;
      if (ctx.state !== "running") return void ctx.resume().catch(() => {});
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.value = (this.turn / 6) % 2 ? 2600 : 3100;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.03 + 0.03 * this.close, t + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.04);
    } catch {
      // No sound on this device: it ticks to the eye only.
    }
  }
}
