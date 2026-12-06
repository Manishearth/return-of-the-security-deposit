// The end of the file: a short "file closed" card, a black "One week later", and then Schedule F, the replies that
// came back. Each reply is shown laid over the statement of deductions it answers, so most of the statement shows.
// The replies stay to be read again afterwards (open()).

import { REPLIES, type Block, type Reply } from "../game/letters";
import { itemNo, items } from "../game/state";
import { GUEST, PET, type Game } from "../game/types";

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const reduced = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const CLOSED = 4200; // ms the "file closed" card stays if it is not dismissed
const LATER = 2200; // ms of "One week later"

export class Finale {
  private el: HTMLElement;
  private last: Element | null = null;
  private n = 0;
  private skip: (() => void) | null = null;
  /** The replies were put away. */
  onClose: () => void = () => {};

  constructor(host: HTMLElement, private game: Game) {
    this.el = document.createElement("div");
    this.el.className = "finale";
    this.el.hidden = true;
    this.el.setAttribute("role", "dialog");
    this.el.setAttribute("aria-modal", "true");
    host.append(this.el);
    this.el.addEventListener("click", (e) => this.click(e));
    this.el.addEventListener("keydown", (e) => {
      // Keys typed here are not for the house behind.
      e.stopPropagation();
      if (this.skip) {
        if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
          e.preventDefault();
          this.skip();
        }
        return;
      }
      if (e.key === "Escape") this.close();
      else if (e.key === "ArrowRight") this.turn(1);
      else if (e.key === "ArrowLeft") this.turn(-1);
    });
  }

  get showing(): boolean {
    return !this.el.hidden;
  }

  /** How many replies there are. */
  get count(): number {
    return REPLIES.length;
  }

  /** The whole ending: the file is closed, a week passes, the post arrives. */
  async play(): Promise<void> {
    if (this.showing) return;
    this.show();
    this.el.dataset.stage = "closed";
    this.el.setAttribute("aria-label", "The file is closed");
    this.el.innerHTML = `<div class="f-card">
        <p class="form-ref">BACKBEAT PROPERTIES LLC &middot; MOVE-OUT FILE</p>
        <h1 class="f-closed-title">12 Halfpenny Lane</h1>
        <p class="stamp f-closed-stamp">File closed</p>
        <p class="typed f-closed-text">Schedules A through E are filed in full. The company thanks the inspector for a thorough inspection.</p>
        <button type="button" class="btn f-continue">Continue</button>
      </div>`;
    this.el.querySelector<HTMLElement>("button")!.focus({ preventScroll: true });
    await this.hold(CLOSED);
    this.el.dataset.stage = "later";
    this.el.setAttribute("aria-label", "One week later");
    this.el.innerHTML = `<p class="f-later typed" role="status">One week later</p>`;
    await this.hold(reduced() ? LATER / 2 : LATER);
    this.letters(0);
  }

  /** Schedule F again, from the file. */
  open(): void {
    if (this.showing) return;
    this.show();
    this.letters(this.n);
  }

  private show(): void {
    this.last = document.activeElement;
    this.el.hidden = false;
    this.el.scrollTop = 0;
  }

  private close(): void {
    if (this.skip) return;
    this.el.hidden = true;
    this.el.innerHTML = "";
    if (this.last instanceof HTMLElement) this.last.focus();
    this.onClose();
  }

  /** Wait `ms`, or until the player presses on. */
  private hold(ms: number): Promise<void> {
    return new Promise((done) => {
      let over = false;
      const end = (): void => {
        if (over) return;
        over = true;
        this.skip = null;
        done();
      };
      this.skip = end;
      void wait(ms).then(end);
    });
  }

  private click(e: Event): void {
    if (this.skip) {
      this.skip();
      return;
    }
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-f]");
    if (!b) {
      // A press on the dark ground beside the papers puts them away (not the end of dragging a selection across them).
      const off = this.el.dataset.stage === "letters" && !(e.target as HTMLElement).closest(".f-slip, .f-letter, .f-check, .f-bar");
      if (off && !String(getSelection() ?? "")) this.close();
      return;
    }
    if (b.dataset.f === "close") this.close();
    else if (b.dataset.f === "prev") this.turn(-1);
    else if (b.dataset.f === "next") this.turn(1);
    else if (b.dataset.f === "go") this.letters(Number(b.dataset.n));
  }

  private turn(by: number): void {
    const to = this.n + by;
    if (to < 0 || to >= REPLIES.length) return;
    this.letters(to);
  }

  private name(id: string): string {
    return this.game.people.find((p) => p.id === id)?.name ?? id;
  }

  /** The office's statement of deductions for a reply's household: what the reply is answering. */
  private statement(r: Reply): string {
    const all = items(this.game);
    const rows = r.items.map((id) => {
      const it = all.find((i) => i.id === id);
      // A tenant's own item is charged to that tenant; the pet's, to whoever keeps it.
      const who = !it ? "" : r.from.includes(it.cause) ? this.name(it.cause) : it.cause === PET && r.keeper ? `${this.name(r.keeper)}, for the pet` : it.cause === GUEST && r.host ? `${this.name(r.host)}, for the unauthorized occupant` : "";
      return `<li><span class="typed f-no">Item ${esc(itemNo(this.game, id))}</span><span class="typed f-what">${esc(it?.item ?? id)}</span><span class="f-less">less ${esc(who)}</span></li>`;
    }).join("");
    // Nobody off the lease is sent a statement: such a reply is shown on its own.
    if (!r.from.length) return "";
    const to = r.from.map((id) => esc(this.name(id).toUpperCase())).join(", ");
    return `<article class="f-slip" aria-label="Statement of deductions">
        <header class="letterhead"><p class="lh-name">BACKBEAT PROPERTIES LLC</p><p class="lh-rule" aria-hidden="true"></p></header>
        <p class="form-ref">RETURN OF DEPOSIT &middot; STATEMENT OF DEDUCTIONS</p>
        <p class="typed f-to"><span class="small-print">To</span> ${to}</p>
        <p class="typed f-re"><span class="small-print">Re</span> 12 Halfpenny Lane, as assessed on Schedule B</p>
        <ol class="f-rows">${rows}</ol><p class="typed f-total">Balance returned herewith.</p>
        <p class="small-print f-right">A party may dispute a deduction in writing to the independent inspector within fourteen days of this statement.</p>
      </article>`;
  }

  private reply(r: Reply): string {
    const block = (b: Block): string =>
      typeof b === "string" ? `<p>${esc(b).replace(/\*([^*]+)\*/g, "<em>$1</em>")}</p>`
        : "sign" in b ? `<p class="f-sign">${esc(b.sign)}</p>`
          : `<p class="f-ps">${esc(b.ps)}</p>`;
    return `<article class="f-letter ${r.paper}" aria-label="Reply: ${esc(r.sheet)}">
        ${r.heading ? `<p class="f-heading typed"><span>${esc(r.heading).replace(/\^([^^]+)\^/g, `<span class="f-added">$1</span>`).replace(/\n/g, "<br>")}</span></p>` : ""}
        <div class="f-text">${r.text.map(block).join("")}</div>
      </article>${this.check(r)}`;
  }

  /** The check enclosed with a reply: the printed words in type, what was filled in by hand, the same scrawl as the lease. */
  private check(r: Reply): string {
    const c = r.check;
    if (!c) return "";
    const said = `A check from ${r.heading ?? "the company"}, dated ${c.date}: pay to the order of ${c.payee}, ${c.figures}. Memo: ${c.memo}. Signed illegibly.`;
    return `<aside class="f-check" role="img" aria-label="${esc(said)}">
        <span class="c-co typed">${esc(r.heading ?? "")}</span>
        <span class="c-date hand-write">${esc(c.date)}</span>
        <span class="c-payee"><span class="c-print">PAY TO THE ORDER OF</span><span class="hand-write">${esc(c.payee)}</span></span>
        <span class="c-fig hand-write">${esc(c.figures)}</span>
        <span class="c-words"><span class="hand-write">${esc(c.words)}</span><span class="c-print">DOLLARS</span></span>
        <span class="c-memo"><span class="c-print">MEMO</span><span class="hand-write">${esc(c.memo)}</span></span>
        <svg class="c-sig" viewBox="0 0 160 40" aria-hidden="true"><path d="M6 26 C 18 8, 30 36, 44 18 S 66 10, 70 28 S 92 30, 100 12 C 106 4, 112 30, 124 22 S 146 16, 156 10" fill="none" stroke="currentColor" stroke-width="2"/></svg>
      </aside>`;
  }

  /** Lay the reply over the blank foot of the statement, so that everything printed on the statement shows. */
  private lay(): void {
    const slip = this.el.querySelector<HTMLElement>(".f-slip");
    const last = slip?.querySelector<HTMLElement>(".f-right");
    const desk = this.el.querySelector<HTMLElement>(".f-desk");
    if (!slip || !last || !desk) return;
    const over = slip.offsetHeight - (last.offsetTop + last.offsetHeight) - 10;
    desk.style.setProperty("--over", `${Math.max(40, Math.round(over))}px`);
  }

  private letters(n: number): void {
    this.n = n;
    const r = REPLIES[n];
    this.el.dataset.stage = "letters";
    this.el.setAttribute("aria-label", "Schedule F, correspondence received");
    const dots = REPLIES.map((_, i) =>
      `<button type="button" class="f-dot${i === n ? " cur" : ""}" data-f="go" data-n="${i}" aria-label="Reply ${i + 1} of ${REPLIES.length}"${i === n ? ` aria-current="true"` : ""}></button>`).join("");
    // The papers lie straight on the darkened screen; the only chrome is a bar floating at the foot of it.
    this.el.innerHTML = `<h1 class="sr">Schedule F: correspondence received. Reply ${n + 1} of ${REPLIES.length}.</h1>
      <div class="f-desk${r.from.length ? "" : " solo"}">${this.statement(r)}${this.reply(r)}</div>
      <nav class="f-bar" aria-label="Replies">
        <button type="button" class="f-btn" data-f="prev" aria-label="Previous reply"${n === 0 ? " disabled" : ""}>&larr;</button>
        <span class="f-dots">${dots}</span>
        <button type="button" class="f-btn" data-f="next" aria-label="Next reply"${n === REPLIES.length - 1 ? " disabled" : ""}>&rarr;</button>
        <button type="button" class="f-btn f-close" data-f="close">Put away</button>
      </nav>`;
    this.el.scrollTop = 0;
    this.lay();
    this.el.querySelector<HTMLElement>(n === REPLIES.length - 1 ? `[data-f="close"]` : `[data-f="next"]`)?.focus({ preventScroll: true });
  }
}
