import type { Game, Scene } from "../game/types";
import { check, confirmed, faceColor, faces, total, type State } from "../game/state";
import type { Target } from "../viewer/SceneViewer";

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * The player's notebook: a pinned strip for whatever was last looked at, and
 * a body with the faces and fates. Plain DOM so it lays out as a side panel
 * on wide screens and a pull-up sheet on tall ones (see style.css).
 */
export class Notebook {
  private selected: Target | null = null;
  private message = "";
  private open = false;

  constructor(
    private host: HTMLElement,
    private game: Game,
    private scene: Scene,
    private state: State,
  ) {
    host.addEventListener("change", (e) => this.onChange(e));
    host.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).closest("[data-toggle]")) {
        this.open = !this.open;
        this.render();
      }
    });
    this.render();
  }

  select(target: Target | null): void {
    this.selected = target;
    this.render();
  }

  private onChange(e: Event): void {
    const el = e.target as HTMLSelectElement;
    const value = el.value || null;
    const { face, verb, object } = el.dataset;
    if (face !== undefined) this.state.identity[face] = value;
    if (verb !== undefined) this.state.fate[verb] = { verb: value, object: null };
    if (object !== undefined) this.state.fate[object].object = value;
    const n = check(this.game, this.state);
    this.message = n > 0 ? `${n} of your answers are correct and now locked in.` : "";
    this.render();
  }

  private personOptions(chosen: string | null, exclude?: string): string {
    const opts = this.game.people
      .filter((p) => p.id !== exclude)
      .map((p) => `<option value="${esc(p.id)}"${p.id === chosen ? " selected" : ""}>${esc(p.name)}</option>`);
    return `<option value="">Unknown</option>${opts.join("")}`;
  }

  private name(id: string | null): string {
    return this.game.people.find((p) => p.id === id)?.name ?? "Unknown";
  }

  private faceControl(face: string): string {
    if (this.state.confirmedIdentity.has(face)) {
      return `<span class="locked">${esc(this.name(this.state.identity[face]))}</span>`;
    }
    return `<select data-face="${esc(face)}" aria-label="Who is the person in the ${esc(face)}?">${this.personOptions(this.state.identity[face])}</select>`;
  }

  private strip(): string {
    const t = this.selected;
    if (!t) return `<p class="hint">Drag to look around. Tap a person or an object to inspect it, or an orange spot to move.</p>`;
    if (t.kind === "prop") {
      return `<h2>${esc(t.prop.label)}</h2><p>${esc(t.prop.inspect ?? "Nothing unusual.")}</p>`;
    }
    const face = t.figure.appearance;
    return `<h2><span class="swatch" style="background:${faceColor(face)}"></span>Person in the ${esc(face)}</h2>
      <p>${esc(t.figure.pose)}</p>
      <label class="row">This is ${this.faceControl(face)}</label>`;
  }

  private fateRow(personId: string): string {
    const person = this.game.people.find((p) => p.id === personId)!;
    const guess = this.state.fate[personId];
    let control: string;
    if (this.state.confirmedFate.has(personId)) {
      const verb = this.game.fateVerbs.find((v) => v.id === guess.verb)!;
      const text = verb.template.replace("{subject}", person.name).replace("{object}", this.name(guess.object));
      control = `<span class="locked">${esc(text)}</span>`;
    } else {
      const verbs = this.game.fateVerbs
        .map((v) => {
          const label = v.template.replace("{subject}", "").replace("{object}", "").trim();
          return `<option value="${esc(v.id)}"${v.id === guess.verb ? " selected" : ""}>${esc(label)}</option>`;
        })
        .join("");
      const takesObject = this.game.fateVerbs.find((v) => v.id === guess.verb)?.takesObject;
      control = `<select data-verb="${esc(personId)}" aria-label="What happened to ${esc(person.name)}?"><option value="">did what?</option>${verbs}</select>${
        takesObject
          ? `<select data-object="${esc(personId)}" aria-label="With whom?">${this.personOptions(guess.object, personId)}</select>`
          : ""
      }`;
    }
    return `<li><strong>${esc(person.name)}</strong> <span class="blurb">${esc(person.blurb)}</span><div class="row">${control}</div></li>`;
  }

  private render(): void {
    const faceRows = [...faces(this.game).keys()]
      .map(
        (face) =>
          `<li><span class="swatch" style="background:${faceColor(face)}"></span>${esc(face)}<div class="row">${this.faceControl(face)}</div></li>`,
      )
      .join("");
    const fateRows = this.game.fates.map((f) => this.fateRow(f.person)).join("");
    this.host.className = `notebook${this.open ? " open" : ""}`;
    this.host.innerHTML = `
      <div class="strip">
        <div class="strip-text">${this.strip()}</div>
        <button type="button" data-toggle aria-expanded="${this.open}">${this.open ? "Close" : "Notebook"}</button>
      </div>
      <div class="body">
        <header>
          <h1>${esc(this.scene.title)}</h1>
          <p class="blurb">${esc(this.scene.when)}. ${esc(this.scene.trigger)}.</p>
          <p class="progress">${confirmed(this.state)} of ${total(this.game)} confirmed</p>
          <p class="message" role="status">${esc(this.message)}</p>
        </header>
        <h3>Who is who</h3>
        <ul>${faceRows}</ul>
        <h3>What became of them</h3>
        <ul>${fateRows}</ul>
      </div>`;
  }
}
