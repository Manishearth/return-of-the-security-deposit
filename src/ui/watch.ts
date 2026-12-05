// The Tenanto Mori: the inspector's pocket watch, which shows a piece of damage as it happened. It comes up into a
// corner of the view when the next item to inspect is near, and ticks faster the closer it is; touching the damage
// uses it (it swells and the view goes dark). It stays in the pocket for damage that is out of turn. A drawn overlay,
// not a thing in the scene, so it reads the same at any size.

/** It is out of the pocket within this many metres of the next damage. */
const NEAR = 4;
/** Milliseconds between ticks, far and at arm's length. */
const TICK = [1100, 190];
/** Arm's length: as close as makes no difference. */
const CLOSE = 1.2;

const reduced = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

const SVG = `<svg viewBox="0 0 120 150" aria-hidden="true">
  <path class="tm-chain" d="M60 12 C 40 -6, 12 2, 4 -8" fill="none"/>
  <rect class="tm-brass" x="53" y="14" width="14" height="13" rx="3"/>
  <circle class="tm-bow" cx="60" cy="12" r="8" fill="none"/>
  <circle class="tm-brass" cx="60" cy="88" r="54"/>
  <circle class="tm-rim" cx="60" cy="88" r="47" fill="none"/>
  <circle class="tm-face" cx="60" cy="88" r="44"/>
  <g class="tm-marks">${Array.from({ length: 12 }, (_, i) => `<line x1="60" y1="${i % 3 ? 49 : 47}" x2="60" y2="54" transform="rotate(${i * 30} 60 88)"/>`).join("")}</g>
  <path id="tm-arc" d="M34 88 A 26 26 0 0 1 86 88" fill="none"/>
  <text class="tm-name"><textPath href="#tm-arc" startOffset="50%" text-anchor="middle">TENANTO MORI</textPath></text>
  <text class="tm-maker" x="60" y="112" text-anchor="middle">BACKBEAT</text>
  <line class="tm-hour" x1="60" y1="88" x2="60" y2="64"/>
  <line class="tm-minute" x1="60" y1="88" x2="78" y2="100"/>
  <line class="tm-second" x1="60" y1="96" x2="60" y2="50"/>
  <circle class="tm-pin" cx="60" cy="88" r="2.6"/>
</svg>`;

export class Watch {
  private el: HTMLElement;
  private second: SVGLineElement;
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
    this.el.innerHTML = SVG;
    this.el.hidden = true;
    host.appendChild(this.el);
    this.second = this.el.querySelector<SVGLineElement>(".tm-second")!;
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
    this.second.setAttribute("transform", `rotate(${this.turn} 60 88)`);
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
