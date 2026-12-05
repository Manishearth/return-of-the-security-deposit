// The opening: the instruction letter, read in full before the house is
// walked. The same letter stays clipped on top of the file afterwards.

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** The letter as a sheet: letterhead, the reference lines, the body, a signature. Shared with the file's top sheet. */
export function letterHtml(company: string, lines: string[]): string {
  // The first two lines are the reference block; the rest are paragraphs.
  const [re, instruction, ...body] = lines;
  return `<article class="letter" aria-label="Letter from ${esc(company)}">
      <header class="letterhead"><p class="lh-name">${esc(company.toUpperCase())}</p><p class="lh-rule" aria-hidden="true"></p></header>
      <div class="letter-ref"><p class="typed">${esc(re)}</p><p class="typed">${esc(instruction)}</p></div>
      <div class="letter-body">${body.map((l) => `<p class="typed">${esc(l)}</p>`).join("")}</div>
      <footer class="letter-foot">
        <svg class="scribble" viewBox="0 0 160 40" role="img" aria-label="an illegible signature"><path d="M6 26 C 18 8, 30 36, 44 18 S 66 10, 70 28 S 92 30, 100 12 C 106 4, 112 30, 124 22 S 146 16, 156 10" fill="none" stroke="currentColor" stroke-width="2"/></svg>
        <span class="small-print">${esc(company)}</span>
      </footer>
    </article>`;
}

export class Intro {
  private el: HTMLElement;
  private last: Element | null = null;
  /** Called when the letter is put down and the inspection starts. */
  onBegin: () => void = () => {};

  constructor(host: HTMLElement, title: string, company: string, lines: string[]) {
    this.el = document.createElement("div");
    this.el.className = "intro";
    this.el.hidden = true;
    this.el.setAttribute("role", "dialog");
    this.el.setAttribute("aria-modal", "true");
    this.el.setAttribute("aria-labelledby", "intro-title");
    const touch = matchMedia("(pointer: coarse)").matches;
    this.el.innerHTML = `<div class="intro-in">
        <h1 class="intro-title" id="intro-title">${esc(title)}</h1>
        ${letterHtml(company, lines)}
        <button type="button" class="btn intro-begin">Begin the inspection</button>
        <p class="intro-keys">${touch
          ? "Drag to look. Tap the ground to walk. Tap damage to touch it."
          : "W A S D to walk, drag to look. Click damage, or press Enter beside it, to touch it."}</p>
      </div>`;
    host.append(this.el);
    this.el.querySelector("button")!.addEventListener("click", () => this.hide());
    this.el.addEventListener("keydown", (e) => {
      // Keys typed here are not for the house behind.
      e.stopPropagation();
      if (e.key === "Escape") this.hide();
    });
  }

  get showing(): boolean {
    return !this.el.hidden;
  }

  show(): void {
    if (this.showing) return;
    this.last = document.activeElement;
    this.el.hidden = false;
    this.el.scrollTop = 0;
    this.el.querySelector<HTMLElement>("button")!.focus({ preventScroll: true });
  }

  private hide(): void {
    this.el.hidden = true;
    if (this.last instanceof HTMLElement) this.last.focus();
    this.onBegin();
  }
}
