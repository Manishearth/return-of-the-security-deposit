// The dark beat between the house and a moment: the view fades to black, holds
// (long enough for a short per-moment sound, if one is attached), the checklist
// line appears on a paper slip, and the moment is revealed. Silent by default.
// With reduced motion every change is a cut. Also the Leave button, which is
// shown only inside a moment.

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const FADE = 350; // ms
const HOLD = 1000; // ms of black before the slip, at least
const SLIP = 1700; // ms the slip stays up
const REFUSAL = 3200; // ms a refusal slip stays up
const SAID_IN = 500; // ms of black before the first overheard line
const SAID_EACH = 2100; // ms a line has before the next

const reduced = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** The checklist line for the slip. */
export interface Line {
  no: string;
  wording: string;
  date: string;
}

export class Beat {
  /**
   * Starts an item's sound, if it has one, and returns how many seconds from
   * now it ends (0 for none). The black lasts at least `black` seconds and is
   * lengthened to the sound's end, where the moment is revealed. Silent unless
   * a player is attached (src/audio; `?sound=0` leaves it out).
   */
  sound: (item: string, black: number) => number = () => 0;
  /** The moment was revealed early (the slip was skipped): stop any sound. */
  hush: () => void = () => {};
  /** Inside a moment, the player asked to leave. */
  onLeave: () => void = () => {};

  private veil: HTMLElement;
  private slip: HTMLElement;
  private said: HTMLElement;
  private saidTimers: number[] = [];
  private leave: HTMLButtonElement;
  /** What was overheard on the way into this moment, to read again: a button, and the lines in a corner. */
  private heardBtn: HTMLButtonElement;
  private heardBox: HTMLElement;
  private heard: string[] = [];
  private heardOpen = false;
  private busy = false;
  private skip: (() => void) | null = null;
  /** A moment seen before is being entered; and the player has already asked to hurry it. */
  private again = false;
  private eager = false;
  private notice: HTMLElement;
  private noticeTimer = 0;

  constructor(host: HTMLElement) {
    this.veil = document.createElement("div");
    this.veil.className = "beat";
    this.veil.setAttribute("role", "status");
    this.veil.setAttribute("aria-live", "polite");
    this.slip = document.createElement("div");
    this.slip.className = "beat-slip";
    this.veil.appendChild(this.slip);
    this.said = document.createElement("div");
    this.said.className = "beat-said";
    this.veil.appendChild(this.said);
    host.appendChild(this.veil);
    // A tap or key during the slip shows the moment straight away.
    this.veil.addEventListener("pointerdown", () => void this.key());

    this.leave = document.createElement("button");
    this.leave.type = "button";
    this.leave.className = "leave-btn";
    this.leave.setAttribute("aria-label", "Leave this moment");
    this.leave.title = "Leave this moment (Esc)";
    // A door standing open.
    this.leave.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h10v18H5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M15 3l4 2v16l-4-0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="12.5" r="1.1" fill="currentColor"/></svg>`;
    this.leave.hidden = true;
    this.leave.addEventListener("click", () => {
      if (!this.busy) this.onLeave();
    });
    host.appendChild(this.leave);

    this.heardBtn = document.createElement("button");
    this.heardBtn.type = "button";
    this.heardBtn.className = "heard-btn";
    this.heardBtn.setAttribute("aria-label", "What was overheard");
    this.heardBtn.title = "What was overheard";
    this.heardBtn.setAttribute("aria-expanded", "false");
    // A speech balloon.
    this.heardBtn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H11l-4 4v-4H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 9h8M8 12h5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
    this.heardBtn.hidden = true;
    this.heardBtn.addEventListener("click", () => {
      this.heardOpen = !this.heardOpen;
      this.syncHeard();
    });
    host.appendChild(this.heardBtn);
    this.heardBox = document.createElement("div");
    this.heardBox.className = "heard";
    this.heardBox.hidden = true;
    host.appendChild(this.heardBox);

    this.notice = document.createElement("div");
    this.notice.className = "refusal";
    this.notice.setAttribute("role", "status");
    this.notice.setAttribute("aria-live", "polite");
    host.appendChild(this.notice);
  }

  /**
   * Damage that cannot be opened yet: its checklist line on a slip, stamped,
   * with the reason as the form would put it. The scene stays as it is.
   */
  refuse(line: Line, stamp: string, why: string): void {
    this.notice.innerHTML = `<p class="bs-no">No.&nbsp;${esc(line.no)}</p><p class="bs-what">${esc(line.wording)}.</p>` +
      `<p class="bs-why">${esc(why)}</p><span class="refusal-stamp" aria-hidden="true">${esc(stamp)}</span>`;
    // Restart the stamp's thunk when the same slip is shown again.
    this.notice.classList.remove("show");
    void this.notice.offsetWidth;
    this.notice.classList.add("show");
    clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => this.clearNotice(), REFUSAL);
  }

  clearNotice(): void {
    clearTimeout(this.noticeTimer);
    this.notice.classList.remove("show");
  }

  get running(): boolean {
    return this.busy;
  }

  /** Show or hide the Leave button. */
  inside(v: boolean): void {
    this.leave.hidden = !v;
    if (!v) this.heard = [];
    this.syncHeard();
  }

  /** The button shows inside a moment that had lines; the lines stay up from one moment to the next once asked for. */
  private syncHeard(): void {
    const any = !this.leave.hidden && this.heard.length > 0;
    this.heardBtn.hidden = !any;
    this.heardBtn.setAttribute("aria-expanded", String(this.heardOpen));
    this.heardBox.hidden = !any || !this.heardOpen;
    this.heardBox.replaceChildren(...this.heard.map((text) => {
      const p = document.createElement("p");
      p.textContent = text;
      return p;
    }));
  }

  focusLeave(): void {
    this.leave.focus({ preventScroll: true });
  }

  /**
   * Into a moment: black, `swap` behind it, hold, the slip, then reveal. A tap or key during the slip reveals at
   * once; when the moment has been `seen` before, so does one during the black hold (a double click goes straight in).
   * `said` is what is overheard in the black: a line a speaker's turn, each joining the last, cleared before the slip.
   */
  async enter(item: string, line: Line, swap: () => void, seen = false, said: string[] = []): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.again = seen;
    this.eager = false;
    this.clearNotice();
    const cut = reduced();
    await this.dark(cut);
    swap();
    this.heard = said;
    this.syncHeard();
    let skipped = false;
    const pause = (ms: number, skippable: boolean): Promise<void> =>
      new Promise<void>((done) => {
        if (skippable && this.eager) {
          skipped = true;
          return done();
        }
        const t = setTimeout(() => done(), ms);
        this.skip = skippable
          ? () => {
              clearTimeout(t);
              skipped = true;
              this.hush();
              done();
            }
          : null;
      });
    // Asked to hurry before the black was down: no sound, no hold.
    if (seen && this.eager) skipped = true;
    else {
      const talk = said.length ? SAID_IN + said.length * SAID_EACH : 0;
      const hold = Math.max(HOLD, talk, this.sound(item, (Math.max(HOLD, talk) + SLIP) / 1000) * 1000 - SLIP);
      said.forEach((text, i) => {
        this.saidTimers.push(window.setTimeout(() => {
          const p = document.createElement("p");
          p.textContent = text;
          this.said.appendChild(p);
        }, cut ? 0 : SAID_IN + i * SAID_EACH));
      });
      await pause(hold, seen);
    }
    this.saidTimers.forEach((t) => clearTimeout(t));
    this.saidTimers = [];
    this.said.textContent = "";
    if (!skipped) {
      this.slip.innerHTML = `<p class="bs-no">No.&nbsp;${esc(line.no)}</p><p class="bs-what">${esc(line.wording)}.</p><p class="bs-date">${esc(line.date)}</p>`;
      this.slip.classList.add("show");
      await pause(SLIP, true);
    }
    this.skip = null;
    this.again = false;
    this.slip.classList.remove("show");
    await this.light(cut);
    this.slip.textContent = "";
    this.busy = false;
  }

  /** Back to the house: a short dip to black, no slip. */
  async exit(swap: () => void): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const cut = reduced();
    await this.dark(cut, FADE * 0.6);
    swap();
    await this.light(cut, FADE * 0.6);
    this.busy = false;
  }

  /** Keys (and a second click on the file's button) skip the slip. */
  key(): boolean {
    if (this.skip) {
      this.skip();
      return true;
    }
    if (!this.busy || !this.again) return false;
    this.eager = true;
    return true;
  }

  private async dark(cut: boolean, ms = FADE): Promise<void> {
    this.veil.style.transition = cut ? "none" : `opacity ${ms}ms ease`;
    this.veil.classList.add("on");
    if (!cut) await wait(ms);
  }

  private async light(cut: boolean, ms = FADE): Promise<void> {
    this.veil.style.transition = cut ? "none" : `opacity ${ms}ms ease`;
    this.veil.classList.remove("on");
    if (!cut) await wait(ms);
  }
}
