import { sketch } from "../art/cutout";
import { HOWS, KINDS, NO_SUCH, OTHER_CAUSES, built, type Face, type Figure, type Game, type Item, type Moment, type Person } from "../game/types";
import {
  blankRow, canView, chapterOpen, check, closingReadable, freeLetters, items, progress, see, type State,
} from "../game/state";

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const opt = (value: string, label: string, chosen: string | null): string =>
  `<option value="${esc(value)}"${value === chosen ? " selected" : ""}>${esc(label)}</option>`;

/** A face is only ever shown as its uncaptioned sketch. The text is for screen readers. */
const swatch = (face: Face): string =>
  `<span class="swatch" aria-hidden="true"><img src="${sketch(face)}" alt=""></span><span class="sr">${esc(face.id)} face</span>`;
const mini = (face: Face | undefined): string =>
  face ? `<img class="mini" src="${sketch(face)}" alt="${esc(face.id)} face">` : `<span class="mini none" aria-label="no face">?</span>`;

/** A toggle button in a Schedule C row editor. */
const toggle = (id: string, data: string, on: boolean, inner: string, label?: string): string =>
  `<button type="button" class="opt" id="${esc(id)}" ${data} aria-pressed="${on}"${label ? ` aria-label="${esc(label)}"` : ""}>${inner}</button>`;

const SECTIONS = ["A. Lease", "B. Damage", "C. Schedule C", "D. Forwarding", "E. Closing"];

/**
 * The inspector's form, sections A to E (docs/design.md, "The form"), under
 * a jump bar. A pinned strip holds the last tapped face. Plain DOM so it lays
 * out as a side panel on wide screens and a pull-up sheet on tall ones (see
 * style.css). Knows the game data and state; the viewer is reached only
 * through `onView`.
 */
export class Notebook {
  /** The player asked to see a moment. */
  onView: (moment: Moment) => void = () => {};

  private selected: Face | null = null;
  private tapped = false;
  private message = "";
  private open = false;
  /** The Schedule C row being edited. */
  private editing: number | null = null;

  constructor(
    private host: HTMLElement,
    private game: Game,
    private state: State,
    private current: Moment,
  ) {
    state.viewed.add(current.id);
    host.addEventListener("change", (e) => this.onChange(e));
    host.addEventListener("click", (e) => this.onClick(e));
    this.render();
  }

  /** A tap in the viewer. Tapping a figure adds its face to the notebook. */
  select(figure: Figure | null): void {
    this.tapped = true;
    const face = this.face(figure?.face ?? null);
    if (face) {
      see(this.state, face.id);
      this.selected = face;
    }
    this.render();
  }

  private onClick(e: Event): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>("button");
    if (!el) return;
    const d = el.dataset;
    const s = this.state;
    if (d.jump) {
      document.getElementById(d.jump)?.scrollIntoView({ block: "start" });
      return;
    }
    if (d.toggle !== undefined) this.open = !this.open;
    if (d.view && canView(this.game, s, d.view)) {
      this.current = items(this.game).find((m) => m.id === d.view) as Moment;
      s.viewed.add(d.view);
      this.onView(this.current);
    }
    if (d.row !== undefined) this.editing = this.editing === Number(d.row) ? null : Number(d.row);
    const row = this.editing === null ? null : s.rows[this.editing];
    if (row && !this.locked(`row:${this.editing}`)) {
      if (d.cface) {
        const at = row.faces.indexOf(d.cface);
        if (at >= 0) row.faces[at] = null;
        else row.faces[row.faces[0] === null ? 0 : 1] = d.cface;
        row.by = null;
      }
      if (d.ckind) row.kind = d.ckind;
      if (d.cout) row.ended = d.cout === "ended";
      if (d.cby) row.by = d.cby === "1" ? 1 : 0;
      if (d.cclear !== undefined) s.rows[this.editing!] = blankRow();
      if (d.cdone !== undefined) this.editing = null;
    }
    this.confirm();
  }

  private onChange(e: Event): void {
    const el = e.target as HTMLInputElement | HTMLSelectElement;
    const value = el.value || null;
    const { stripFace, lease, damage, household, chow, closing, blank } = el.dataset;
    const s = this.state;
    if (stripFace !== undefined) {
      for (const p of this.game.people) {
        if (s.lease[p.id] === stripFace && !this.locked(`lease:${p.id}`)) s.lease[p.id] = null;
      }
      if (value) s.lease[value] = stripFace;
    }
    if (lease !== undefined) s.lease[lease] = value;
    if (damage !== undefined) s.damage[damage] = value;
    if (household !== undefined) s.household[household] = value;
    if (chow !== undefined) s.rows[Number(chow)].how = value === null ? null : Number(value);
    if (closing !== undefined) s.closing[closing][Number(blank)] = value;
    this.confirm();
  }

  private confirm(): void {
    const done = check(this.game, this.state);
    if (done.length) {
      this.message = `Confirmed: ${done.join(", ")}.`;
      if (this.editing !== null && this.locked(`row:${this.editing}`)) this.editing = null;
    }
    this.render();
  }

  private locked(key: string): boolean {
    return this.state.confirmed.has(key);
  }

  private face(id: string | null): Face | undefined {
    return this.game.faces.find((f) => f.id === id);
  }

  private person(id: string | undefined): Person | undefined {
    return this.game.people.find((p) => p.id === id);
  }

  /** Faces the player has seen that could be people, in the order first tapped. */
  private seenFaces(): Face[] {
    return this.state.seen.map((id) => this.face(id)!).filter((f) => !f.cat);
  }

  private causeName(id: string | null): string {
    return this.person(id ?? undefined)?.name ?? OTHER_CAUSES.find(([c]) => c === id)?.[1] ?? "";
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
    const head = `${esc(p.name)} <span class="ord">moved in ${esc(p.movedIn)}</span>`;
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

  private damageRow(m: Item): string {
    const key = `damage:${m.id}`;
    const chosen = this.state.damage[m.id];
    const options = [...this.game.people.map((p): [string, string] => [p.id, p.name]), ...OTHER_CAUSES];
    const exists = built(m);
    const control = this.locked(key)
      ? `<span class="locked">${esc(this.causeName(chosen))}</span>`
      : `<label>Caused by <select id="damage-${esc(m.id)}" data-damage="${esc(m.id)}"${exists ? "" : " disabled"}>${opt("", "?", null)}${options
          .map(([id, label]) => opt(id, label, chosen))
          .join("")}</select></label>`;
    const here = m.id === this.current.id;
    const open = canView(this.game, this.state, m.id);
    const why = !exists ? "not built in this prototype" : open ? "" : "view the item above first";
    const view = `<button type="button" class="view" id="view-${esc(m.id)}" data-view="${esc(m.id)}" aria-label="View: ${esc(m.item)}${why ? ` (${why})` : ""}"${here ? ` aria-current="true"` : ""}${open ? "" : " disabled"}>${exists ? "view" : "not built"}</button>`;
    return `<li${exists ? "" : ` class="unbuilt"`}><div class="row spread"><span>${esc(m.item)}</span>${view}</div><div class="row">${control}</div></li>`;
  }

  private damage(): string {
    return this.game.chapters.map((c, i) => {
      const name = c.epilogue ? "Epilogue" : `Chapter ${i + 1}`;
      const shut = chapterOpen(this.game, this.state, i) ? "" : ` <span class="ord">opens later</span>`;
      return `<h3>${name}, ${esc(c.date)}${shut}</h3><ul>${c.items.map((m) => this.damageRow(m)).join("")}</ul>`;
    }).join("");
  }

  /** The two people a row names, as faces (blank rows) or printed names (the pre-printed row). */
  private pair(i: number): [string, string] {
    if (i === 0) {
      const [a, b] = this.game.scheduleC.alleged.pair.map((id) => esc(this.person(id)!.name));
      return [a, b];
    }
    const [a, b] = this.state.rows[i].faces.map((f) => (f ? mini(this.face(f)) : ""));
    return [a, b];
  }

  private summary(i: number): string {
    const r = this.state.rows[i];
    const [a, b] = this.pair(i);
    const printed = i === 0 ? `${a} and ${b}: ${esc(this.game.scheduleC.alleged.note)}` : "";
    const kind = [...KINDS, NO_SUCH].find(([k]) => k === r.kind)?.[1];
    const parts = [
      kind,
      r.kind === NO_SUCH[0] || r.ended === null ? "" : r.ended ? "ended" : "continuing",
      r.ended && r.by !== null ? `by ${this.pair(i)[r.by]}` : "",
      r.ended && r.how !== null ? HOWS[r.how] : "",
    ].filter(Boolean).join(", ");
    const who = i === 0 ? "" : r.faces.some(Boolean) ? `${a}${b} ` : "";
    return `${printed ? `<span class="printed">${printed}</span> ` : ""}${who}${parts ? `<span>${parts}</span>` : i === 0 ? "" : `<span class="hint">blank</span>`}`;
  }

  private editor(i: number): string {
    const r = this.state.rows[i];
    const id = (part: string): string => `c-${i}-${part}`;
    const group = (label: string, inner: string): string =>
      `<div role="group" aria-label="${esc(label)}" class="row"><span class="ord">${esc(label)}</span>${inner}</div>`;
    let html = "";
    if (i > 0) {
      const faces = this.seenFaces();
      html += group("Who (pick two)", faces.length
        ? faces.map((f) => toggle(id(`face-${f.id}`), `data-cface="${esc(f.id)}"`, r.faces.includes(f.id), mini(f))).join("")
        : `<span class="hint">Tap people in a moment first.</span>`);
    }
    const kinds = i === 0 ? [...KINDS, NO_SUCH] : KINDS;
    html += group("Kind", kinds.map(([k, label]) => toggle(id(`kind-${k}`), `data-ckind="${k}"`, r.kind === k, esc(label))).join(""));
    if (r.kind && r.kind !== NO_SUCH[0]) {
      html += group("Outcome", toggle(id("cont"), `data-cout="continuing"`, r.ended === false, "continuing at move-out") +
        toggle(id("ended"), `data-cout="ended"`, r.ended === true, "ended"));
    }
    if (r.kind && r.kind !== NO_SUCH[0] && r.ended) {
      const [a, b] = this.pair(i);
      html += group("Ended by", [a, b].map((who, k) => toggle(id(`by-${k}`), `data-cby="${k}"`, r.by === k, who || "?",
        `Ended by the ${k ? "second" : "first"} of the two`)).join(""));
      html += `<div class="row"><label>How <select id="${id("how")}" data-chow="${i}">${opt("", "?", null)}${HOWS.map((h, k) => opt(String(k), h, r.how === null ? null : String(r.how))).join("")}</select></label></div>`;
    }
    html += `<div class="row"><button type="button" id="${id("done")}" data-cdone>Done</button><button type="button" class="opt" id="${id("clear")}" data-cclear>Clear row</button></div>`;
    return `<div class="editor">${html}</div>`;
  }

  private scheduleC(): string {
    return this.state.rows.map((_, i) => {
      const locked = this.locked(`row:${i}`);
      const head = `<span class="ord">${i + 1}.</span> ${this.summary(i)}`;
      if (locked) return `<li><div class="locked-row"><span class="locked"></span>${head}</div></li>`;
      const open = this.editing === i;
      return `<li><button type="button" class="rowhead" id="c-${i}" data-row="${i}" aria-expanded="${open}">${head}</button>${open ? this.editor(i) : ""}</li>`;
    }).join("");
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

  /** Closing questions: blocked out (only their rough length shows) until A and B are confirmed. */
  private closing(): string {
    const readable = closingReadable(this.game, this.state);
    return this.game.closing.map((c) => {
      if (!readable) {
        const bars = c.question.split(" ").map((w) => `<span class="bar" style="width:${w.length * 0.55}em"></span>`).join("");
        return `<li class="redacted"><span class="sr">Unreadable until sections A and B are confirmed.</span><span class="bars" aria-hidden="true">${bars}</span></li>`;
      }
      const chosen = this.state.closing[c.id];
      const blanks = c.answer.map((_, k) => this.locked(`closing:${c.id}`)
        ? `<span class="locked">${esc(this.person(chosen[k] ?? undefined)?.name ?? "")}</span>`
        : `<select id="closing-${c.id}-${k}" data-closing="${c.id}" data-blank="${k}" aria-label="${esc(c.question)}, answer ${k + 1}">${opt("", "?", null)}${this.game.people
            .map((p) => opt(p.id, p.name, chosen[k] ?? null)).join("")}</select>`).join("");
      return `<li><div>${esc(c.question)}</div><div class="row">${blanks}</div></li>`;
    }).join("");
  }

  private render(): void {
    const focused = document.activeElement?.id;
    const scroll = this.host.querySelector(".body")?.scrollTop ?? 0;
    const counts = progress(this.game, this.state);
    const letters = freeLetters(this.game, this.state);
    this.host.className = `notebook${this.open ? " open" : ""}`;
    const jump = SECTIONS.map((name, i) =>
      `<button type="button" class="opt" id="jump-${i}" data-jump="sec-${i}" aria-label="Go to ${name}, ${counts[i][0]} of ${counts[i][1]} confirmed"><b>${name[0]}</b> ${counts[i][0]}/${counts[i][1]}</button>`).join("");
    const section = (i: number, intro: string, inner: string): string =>
      `<section id="sec-${i}" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${SECTIONS[i]}</h2>${intro}${inner}</section>`;
    this.host.innerHTML = `
      <div class="strip">
        <div class="strip-text">${this.strip()}</div>
        <button type="button" id="toggle" data-toggle aria-expanded="${this.open}">${this.open ? "Close" : "Form"}</button>
      </div>
      <div class="body">
        <nav class="jump" aria-label="Form sections">${jump}</nav>
        <header>
          <h1>${esc(this.game.title)}</h1>
          <p class="message" role="status">${esc(this.message)}</p>
        </header>
        ${section(0, `<p class="hint">Which face is each tenant. Lines confirm three at a time.</p>`,
          `<ul>${this.game.people.map((p) => this.leaseRow(p)).join("")}</ul>
          <p class="sign">Countersigned, lessor: <svg viewBox="0 0 120 30" width="120" height="30" aria-label="an illegible signature"><path d="M4 22 C14 2 20 30 30 14 S42 6 46 20 S60 26 64 10 S80 4 82 20 S100 24 116 8" fill="none" stroke="currentColor" stroke-width="2"/></svg></p>`)}
        ${section(1, `<p class="hint">Who caused each item. A chapter confirms when all its causes are right.</p>`, this.damage())}
        ${section(2, `<p class="hint">Relationship disclosure: every relationship between tenants during the lease. A row confirms when every part is right. Prototype: chapters 4 to 6 are not built, so most rows cannot be worked out yet.</p>`,
          `<ol class="rows">${this.scheduleC()}</ol>`)}
        ${section(3, `<p class="hint">Which household each tenant left in. A household confirms when its whole membership is right.</p>`,
          `<ul>${this.game.people.map((p) => this.forwardRow(p, letters)).join("")}</ul>`)}
        ${section(4, "", `<ul>${this.closing()}</ul>`)}
      </div>`;
    const body = this.host.querySelector(".body")!;
    body.scrollTop = scroll;
    // Re-rendering replaces the DOM; keep keyboard focus where it was.
    if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
  }
}
