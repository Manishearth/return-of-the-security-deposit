import { sketch } from "../art/cutout";
import { OTHER_CAUSES, type Face, type Figure, type Game, type Moment, type Person } from "../game/types";
import { canView, check, freeLetters, moments, see, total, type State } from "../game/state";

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const ordinal = (n: number): string =>
  n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");

const opt = (value: string, label: string, chosen: string | null): string =>
  `<option value="${esc(value)}"${value === chosen ? " selected" : ""}>${esc(label)}</option>`;

/** A face is only ever shown as its uncaptioned sketch. The text is for screen readers. */
const swatch = (face: Face): string =>
  `<span class="swatch" aria-hidden="true"><img src="${sketch(face)}" alt=""></span><span class="sr">${esc(face.id)} face</span>`;

/**
 * The inspector's form: lease (name -> face), damage checklist by chapter
 * (item -> cause), forwarding (tenant -> household) and two closing questions
 * that stay unreadable. A pinned strip holds the last tapped face. Plain DOM
 * so it lays out as a side panel on wide screens and a pull-up sheet on tall
 * ones (see style.css).
 */
export class Notebook {
  /** The player asked to see a moment. */
  onView: (moment: Moment) => void = () => {};

  private selected: Face | null = null;
  private tapped = false;
  private message = "";
  private open = false;

  constructor(
    private host: HTMLElement,
    private game: Game,
    private state: State,
    private current: Moment,
  ) {
    state.viewed.add(current.id);
    host.addEventListener("change", (e) => this.onChange(e));
    host.addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-toggle], [data-view]");
      if (!el) return;
      const id = el.dataset.view;
      if (id) {
        if (!canView(game, state, id)) return;
        this.current = moments(game).find((m) => m.id === id)!;
        state.viewed.add(id);
        this.onView(this.current);
      } else {
        this.open = !this.open;
      }
      this.render();
    });
    this.render();
  }

  /** A tap in the viewer. Tapping a figure adds its face to the notebook. */
  select(figure: Figure | null): void {
    this.tapped = true;
    const face = this.game.faces.find((f) => f.id === figure?.face);
    if (face) {
      see(this.state, face.id);
      this.selected = face;
    }
    this.render();
  }

  private onChange(e: Event): void {
    const el = e.target as HTMLInputElement | HTMLSelectElement;
    const value = el.value || null;
    const { stripFace, lease, damage, household } = el.dataset;
    const s = this.state;
    if (stripFace !== undefined) {
      for (const p of this.game.people) {
        if (s.lease[p.id] === stripFace && !s.confirmed.has(`lease:${p.id}`)) s.lease[p.id] = null;
      }
      if (value) s.lease[value] = stripFace;
    }
    if (lease !== undefined) s.lease[lease] = value;
    if (damage !== undefined) s.damage[damage] = value;
    if (household !== undefined) s.household[household] = value;
    const n = check(this.game, s);
    this.message = n > 0 ? `${n} answers are correct and now locked in.` : "";
    this.render();
  }

  private locked(key: string): boolean {
    return this.state.confirmed.has(key);
  }

  private face(id: string | null): Face | undefined {
    return this.game.faces.find((f) => f.id === id);
  }

  /** Faces the player has seen that could be on the lease, in the order first tapped. */
  private seenFaces(): Face[] {
    return this.state.seen.map((id) => this.face(id)!).filter((f) => !f.cat);
  }

  private causeName(id: string | null): string {
    return this.game.people.find((p) => p.id === id)?.name ?? OTHER_CAUSES.find(([c]) => c === id)?.[1] ?? "";
  }

  private strip(): string {
    if (!this.tapped) {
      return `<p class="hint">Drag to look around. Tap an orange spot to move. Tap a person to add their face to your notes.</p>`;
    }
    const face = this.selected;
    if (!face) return "";
    if (face.cat) return `<div class="row">${swatch(face)}</div>`;
    const owner = this.game.people.find((p) => this.state.lease[p.id] === face.id);
    let control: string;
    if (owner && this.locked(`lease:${owner.id}`)) {
      control = `<span class="locked">${esc(owner.name)}</span>`;
    } else {
      const names = this.game.people
        .filter((p) => !this.locked(`lease:${p.id}`))
        .map((p) => opt(p.id, p.name, owner?.id ?? null));
      control = `<select id="strip-name" data-strip-face="${esc(face.id)}" aria-label="Name on the lease for this face">${opt("", "?", null)}${names.join("")}</select>`;
    }
    return `<div class="row">${swatch(face)}${control}</div>`;
  }

  private leaseRow(p: Person): string {
    const head = `<span class="ord">${ordinal(p.movedIn)}</span> ${esc(p.name)}`;
    const chosen = this.state.lease[p.id];
    if (this.locked(`lease:${p.id}`)) {
      return `<li><div>${head}</div><div class="row"><span class="locked">${swatch(this.face(chosen)!)}</span></div></li>`;
    }
    const taken = new Set(this.game.people.filter((q) => this.locked(`lease:${q.id}`)).map((q) => this.state.lease[q.id]));
    const radio = (value: string, inner: string): string =>
      `<label class="pick"><input type="radio" name="lease-${esc(p.id)}" id="lease-${esc(p.id)}-${esc(value || "none")}" data-lease="${esc(p.id)}" value="${esc(value)}"${(chosen ?? "") === value ? " checked" : ""}>${inner}</label>`;
    const faces = this.seenFaces().filter((f) => !taken.has(f.id));
    const picks = faces.length
      ? radio("", `<span class="swatch none" aria-hidden="true">?</span><span class="sr">not known</span>`) +
        faces.map((f) => radio(f.id, swatch(f))).join("")
      : `<span class="hint">No faces yet.</span>`;
    return `<li><fieldset><legend>${head}</legend><div class="row">${picks}</div></fieldset></li>`;
  }

  private damageRow(m: Moment): string {
    const key = `damage:${m.id}`;
    const chosen = this.state.damage[m.id];
    const options = [...this.game.people.map((p): [string, string] => [p.id, p.name]), ...OTHER_CAUSES];
    const control = this.locked(key)
      ? `<span class="locked">${esc(this.causeName(chosen))}</span>`
      : `<label>Caused by <select id="damage-${esc(m.id)}" data-damage="${esc(m.id)}">${opt("", "?", null)}${options
          .map(([id, label]) => opt(id, label, chosen))
          .join("")}</select></label>`;
    const here = m.id === this.current.id;
    const open = canView(this.game, this.state, m.id);
    return `<li><div class="row spread"><span>${esc(m.item)}</span><button type="button" class="view" id="view-${esc(m.id)}" data-view="${esc(m.id)}" aria-label="View: ${esc(m.item)}${open ? "" : " (view the item above first)"}"${here ? ` aria-current="true"` : ""}${open ? "" : " disabled"}>view</button></div><div class="row">${control}</div></li>`;
  }

  private forwardRow(p: Person, letters: string[]): string {
    const chosen = this.state.household[p.id];
    const control = this.locked(`forward:${p.id}`)
      ? `<span class="locked">${esc(chosen ?? "")}</span>`
      : `<select id="forward-${esc(p.id)}" data-household="${esc(p.id)}" aria-label="Household for ${esc(p.name)}">${opt("", "?", null)}${letters
          .map((l) => opt(l, l, chosen))
          .join("")}</select>`;
    return `<li class="row spread"><span>${esc(p.name)}</span>${control}</li>`;
  }

  /** A closing question, blocked out: only its rough length shows, and there is nothing to answer with. */
  private closingRow(question: string): string {
    const bars = question.split(" ").map((w) => `<span class="bar" style="width:${w.length * 0.55}em"></span>`).join("");
    return `<li class="redacted"><span class="sr">Unreadable until everything above is confirmed.</span><span class="bars" aria-hidden="true">${bars}</span></li>`;
  }

  private render(): void {
    const focused = document.activeElement?.id;
    const letters = freeLetters(this.game, this.state);
    this.host.className = `notebook${this.open ? " open" : ""}`;
    const chapters = this.game.chapters
      .map((c, i) => `<h3>Chapter ${i + 1}</h3><ul>${c.moments.map((m) => this.damageRow(m)).join("")}</ul>`)
      .join("");
    this.host.innerHTML = `
      <div class="strip">
        <div class="strip-text">${this.strip()}</div>
        <button type="button" id="toggle" data-toggle aria-expanded="${this.open}">${this.open ? "Close" : "Form"}</button>
      </div>
      <div class="body">
        <header>
          <h1>${esc(this.game.title)}</h1>
          <p class="progress">${this.state.confirmed.size} of ${total(this.game)} confirmed</p>
          <p class="message" role="status">${esc(this.message)}</p>
        </header>
        <h2>Lease</h2>
        <ul>${this.game.people.map((p) => this.leaseRow(p)).join("")}</ul>
        <h2>Damage</h2>
        ${chapters}
        <h2>Forwarding</h2>
        <ul>${this.game.people.map((p) => this.forwardRow(p, letters)).join("")}</ul>
        <h2>Declarations</h2>
        <ul>${this.game.closing.map((c) => this.closingRow(c.question)).join("")}</ul>
      </div>`;
    // Re-rendering replaces the DOM; keep keyboard focus where it was.
    if (focused) document.getElementById(focused)?.focus();
  }
}
