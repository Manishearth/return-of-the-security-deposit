import { sketch } from "../art/sketch";
import { letterHtml } from "./intro";
import { CHAPTER_NAME } from "../game/names";
import { HOWS, KINDS, OTHER_CAUSES, WEAR, type Chapter, type Closing, type Face, type Figure, type Game, type Id, type Item, type Person } from "../game/types";
import {
  LETTERS, SHEET_C, STICKERS, access, affix, causeOpen, chapterOpen, check, closingReadable, drawLine, eraseLine,
  findLine, freeLetters, itemNo, items, leaseOf, lineKey, named, newState, partyLine, progress, sameParty, see, sketched,
  type Confirmation, type Line, type Party, type Section, type State, lineTotalShown } from "../game/state";
import { NOTE_BLANK, noteTilt, pencilSticker } from "./margin";
import { bow, noteSize, quad, ringLayout, type Pt, type RingLayout } from "./ring";

/**
 * What the sheet calls each kind of line. The third is a relationship carried on in secret: a word for how it was
 * conducted, so it still fits once the house has found out.
 */
const kindWord = (k: Id): string => (k === "undeclared" ? "in secret" : k);

// The inspector's file (docs/design.md, "The form"; mockups/notebook/): a
// clipboard with manila dividers A to E, a strip of sketches clipped to the
// top, and one typed sheet at a time. Answers are pencilled until confirmed,
// then inked and rubber-stamped. Nothing ever says an answer is wrong, and
// the only words are the form's own. The viewer is reached only through
// `onView`; faces only ever appear as uncaptioned sketches.

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const TYPE_FONT = `"Courier Prime", "Courier New", "Nimbus Mono PS", "Liberation Mono", Courier, monospace`;
const PHONE = "(max-width: 760px), (orientation: portrait) and (max-width: 1024px)";

const TABS: { id: Section; word: string; long: string }[] = [
  { id: "A", word: "Lease", long: "Lease" },
  { id: "B", word: "Damage", long: "Damage" },
  { id: "C", word: "Sched. C", long: "Schedule C" },
  { id: "D", word: "Forward", long: "Forwarding" },
  { id: "E", word: "Closing", long: "Closing" },
];

type Slip =
  | { kind: "face"; person: Id }
  | { kind: "cause"; item: Id }
  | { kind: "line"; a: Id; b: Id }
  | { kind: "closing"; q: Id; n: number }
  | { kind: "note"; person: Id }
  | { kind: "reset" };

/** A party as a slip button's value: "n:<id>" for a name, "s:<face>" for a sketch, "" for blank. */
const partyVal = (p: Party | null): string => (!p ? "" : p.kind === "named" ? `n:${p.id}` : `s:${p.face}`);
const parseParty = (v: string | undefined): Party | null =>
  v?.startsWith("n:") ? named(v.slice(2)) : v?.startsWith("s:") ? sketched(v.slice(2)) : null;


/** A sticker's name as the player reads it: two of the ids are spelt the British way (they are in saved files). */
const stickerWord = (n: string): string => ({ chilli: "chili", aeroplane: "airplane" } as Record<string, string>)[n] ?? n;

const stamp = (word: string, cls: string, fresh: boolean): string =>
  `<span class="stamp ${cls}${fresh ? " fresh" : ""}" aria-hidden="true">${esc(word)}</span>`;
const sample = (kind: string): string =>
  `<svg class="sample k-${kind}" viewBox="0 0 44 12" aria-hidden="true"><g class="strokes">${kind === "married"
    ? `<line x1="2" y1="3" x2="42" y2="3"/><line x1="2" y1="9" x2="42" y2="9"/>`
    : `<line x1="2" y1="6" x2="42" y2="6"/>`}</g></svg>`;
const eye = `<svg viewBox="0 0 20 14" aria-hidden="true"><path d="M1 7 Q10 -2 19 7 Q10 16 1 7Z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="7" r="2.6" fill="currentColor"/></svg>`;

export class Notebook {
  /** The player asked to see a moment again. */
  onView: (item: Id) => void = () => {};
  /** The file was voided and started again. */
  onReset: () => void = () => {};
  /** The form changed and should be saved. */
  onChange: (state: State) => void = () => {};
  /** The post has come (Schedule F): how many replies, or 0 for none yet. Shown as a sheaf of papers under the tabs. */
  post = 0;
  /** The sheaf was picked up. */
  onPost: () => void = () => {};
  /** An entry is being rubbed out (for a sound). */
  onRub: (quick?: boolean) => void = () => {};
  /** Something was written into the file (for a sound). */
  onWrite: () => void = () => {};
  /** The office stamped this many sections at once (for a sound). */
  onStamp: (n: number) => void = () => {};
  /** What is written in the file, and how much of it, as of the last change: to tell writing from rubbing out. */
  private written: [string, number] = ["", 0];
  /** The next change makes no pencil sound (the file was voided, or the rubber is about to speak). */
  private hush = false;

  private tab: Section = "A";
  /** The instruction letter is on top of the file. */
  private letter: boolean;
  private open = false;
  /** Schedule C: the party picked first when drawing a line by taps or keys. */
  private pending: Id | null = null;
  /** Schedule D: the tenant picked up to put in an envelope. */
  private picked: Id | null = null;
  private slip: Slip | null = null;
  private slipReturn: string | null = null;
  private scroll: Partial<Record<Section, number>> = {};
  private status: Partial<Record<"C" | "D", string>> = {};
  /** Keys confirmed just now: only their stamps animate. */
  private fresh = new Set<string>();
  private drag: { from: Id; x: number; y: number; moved: boolean; id: number } | null = null;
  private suppressClick = 0;
  private ring: RingLayout | null = null;
  private phone = window.matchMedia(PHONE);
  private toastTimer = 0;

  private strip: HTMLElement;
  private tabs: HTMLElement;
  private paper: HTMLElement;
  private dialog: HTMLDialogElement;
  private toast: HTMLElement;
  private live: HTMLElement;

  constructor(private host: HTMLElement, private game: Game, private state: State) {
    this.written = this.entries();
    host.classList.add("notebook");
    host.innerHTML = `
      <div class="board">
        <div class="clip" aria-hidden="true"></div>
        <section class="strip" aria-label="Sketches"></section>
        <div class="tabs" role="tablist" aria-label="Sections of the file"></div>
        <div class="paper" id="nb-paper" tabindex="-1"></div>
      </div>
      <dialog class="slip" aria-labelledby="slip-title"></dialog>
      <div class="toast" aria-hidden="true"></div>
      <div class="sr" role="status" aria-live="polite"></div>`;
    this.strip = host.querySelector(".strip")!;
    this.tabs = host.querySelector(".tabs")!;
    this.paper = host.querySelector(".paper")!;
    this.dialog = host.querySelector("dialog")!;
    this.toast = host.querySelector(".toast")!;
    this.live = host.querySelector("[role=status]")!;

    this.letter = !state.flipped;
    // A new file opens on the letter, so it is read first, even on a phone.
    this.open = !state.flipped;

    host.addEventListener("click", (e) => this.onClick(e));
    host.addEventListener("keydown", (e) => this.onKey(e));
    host.addEventListener("pointerdown", (e) => this.onPointerDown(e));
    host.addEventListener("pointermove", (e) => this.onPointerMove(e));
    host.addEventListener("pointerup", (e) => this.onPointerUp(e));
    host.addEventListener("pointercancel", () => this.endDrag());
    this.dialog.addEventListener("close", () => this.afterSlipClosed());
    this.dialog.addEventListener("click", (e) => {
      if (e.target === this.dialog) this.closeSlip();
    });
    this.phone.addEventListener("change", () => this.render());
    let width = 0;
    new ResizeObserver(() => {
      if (this.tab === "C" && Math.abs(this.paper.clientWidth - width) > 1) {
        width = this.paper.clientWidth;
        this.fillRing();
      }
    }).observe(this.paper);

    check(game, state);
    this.render();
  }

  /** The state changed outside the file (a moment entered or left, damage found). */
  refresh(): void {
    this.onChange(this.state);
    this.render();
  }

  /** Turn past the letter to a section, the first time only. */
  flipTo(tab: Section): void {
    if (this.state.flipped) return;
    this.state.flipped = true;
    this.letter = false;
    this.tab = tab;
    this.refresh();
  }

  /** Close the drawer on a phone (entering a moment). */
  close(): void {
    if (!this.open) return;
    this.open = false;
    this.render();
  }

  /** A tap in the viewer. Tapping a person collects their sketch and puts it in hand. */
  select(figure: Figure | null): void {
    const face = this.face(figure?.face ?? null);
    if (!face || face.cat) return;
    const isNew = !this.state.seen.includes(face.id);
    see(this.state, face.id);
    this.state.hand = face.id;
    this.announce(`${isNew ? "New sketch: " : ""}${this.faceAlt(face)}, in hand.`);
    this.changed();
  }

  // ---------------------------------------------------------------- lookups

  private face(id: Id | null | undefined): Face | undefined {
    return id ? this.game.faces.find((f) => f.id === id) : undefined;
  }
  private person(id: Id | null | undefined): Person | undefined {
    return id ? this.game.people.find((p) => p.id === id) : undefined;
  }
  private lineNo(id: Id): number {
    return this.game.people.findIndex((p) => p.id === id) + 1;
  }
  private has(key: string): boolean {
    return this.state.confirmed.has(key);
  }
  private faceAlt(f: Face | undefined): string {
    return f ? `sketch ${this.state.seen.indexOf(f.id) + 1}, ${f.id}` : "no likeness";
  }
  private photo(f: Face | undefined, cls = ""): string {
    return `<span class="photo ${cls}">${f ? `<img src="${sketch(f)}" alt="" draggable="false">` : ""}</span>`;
  }
  /** The tenant whose lease line carries the sketch in hand. */
  private handTenant(): Id | null {
    return leaseOf(this.game, this.state, this.state.hand);
  }
  /**
   * A filled-in party in words, for screen readers: a name, or a sketch and,
   * only while the player has it affixed to a lease line, that line's name.
   */
  private partyLabel(c: Party | null): string {
    if (!c) return "blank";
    if (c.kind === "named") return this.person(c.id)?.name ?? OTHER_CAUSES.find(([id]) => id === c.id)?.[1] ?? "";
    const on = partyLine(this.game, this.state, c);
    return `${this.faceAlt(this.face(c.face))}${on ? `, affixed to line ${this.lineNo(on)}, ${this.person(on)!.name}` : ", not affixed"}`;
  }
  /**
   * A filled-in party as written in a blank. A name: the likeness on its lease
   * line (if any) and the name. A sketch: the sketch itself, and beside it the
   * lease name only while the player has that sketch affixed to a line.
   */
  private partyText(c: Party | null, locked: boolean): string {
    if (!c) return "";
    if (c.kind === "sketch") {
      const on = partyLine(this.game, this.state, c);
      return `${this.photo(this.face(c.face), `mini as-sketch${locked ? "" : " pencil"}`)}${on ? `<span class="hand-write sk-name">${esc(this.person(on)!.name)}</span>` : ""}`;
    }
    const p = this.person(c.id);
    if (p) return `${this.photo(this.face(this.state.lease[p.id]), "mini")}<span class="hand-write">${esc(p.name)}</span>`;
    return `<span class="hand-write">${esc(this.partyLabel(c))}</span>`;
  }
  /** Whether tapping a blank holding `v` enters the sketch in hand: there is one, and it is not already there. */
  private canEnterHand(v: Party | null): boolean {
    return !!this.face(this.state.hand) && !sameParty(v, sketched(this.state.hand!));
  }
  /**
   * The sticker the player has pencilled beside a lease name, drawn small in
   * pencil after the name. Only ever the player's own guess; never checked.
   */
  private note(id: Id): string {
    const n = this.state.notes[id];
    return n ? `<img class="pnote" src="${pencilSticker(n)}" alt="" draggable="false" style="--tilt:${noteTilt(this.lineNo(id))}deg">` : "";
  }
  /** The same, for a screen reader, to follow a name. */
  private noteSaid(id: Id): string {
    const n = this.state.notes[id];
    return n ? ` (penciled ${stickerWord(n)})` : "";
  }

  // ---------------------------------------------------------------- changes

  /** Everything the player has written, as one string, and the number of entries in it. */
  private entries(): [string, number] {
    const s = this.state;
    const all: unknown[] = [
      ...Object.values(s.lease), ...Object.values(s.damage), ...Object.values(s.household), ...Object.values(s.notes),
      ...Object.values(s.closing).flat(),
      ...s.lines.flatMap((l) => [l.kind, l.ended, l.by, l.how]),
    ];
    return [JSON.stringify([s.lease, s.damage, s.household, s.notes, s.closing, s.lines]), all.filter((x) => x !== null && x !== undefined && x !== "").length];
  }

  private changed(): void {
    const readable = closingReadable(this.game, this.state);
    const done = check(this.game, this.state);
    // A pencil for anything newly written or written over, the rubber for anything rubbed out; the stamp for anything confirmed.
    const now = this.entries();
    const was = this.written;
    this.written = now;
    if (!this.hush && now[0] !== was[0]) now[1] >= was[1] ? this.onWrite() : this.onRub(true);
    this.hush = false;
    if (done.length) this.onStamp(done.length);
    this.fresh = new Set(done.flatMap((d) => d.keys));
    const words = done.map((d) => this.confirmWords(d));
    if (!readable && closingReadable(this.game, this.state)) words.push("Schedule E released");
    if (words.length) this.showToast(words);
    this.onChange(this.state);
    this.render();
    this.refreshSlip();
  }

  private confirmWords(d: Confirmation): string {
    const s = (n: number): string => (n === 1 ? "" : "s");
    switch (d.section) {
      case "A": return `Schedule A: ${d.count} line${s(d.count)} verified`;
      case "B": {
        const c = this.game.chapters[d.chapter!];
        return `Schedule B: ${c.epilogue ? "epilogue" : `chapter ${d.chapter! + 1}`} assessed`;
      }
      case "C": return d.sheet ? "Schedule C: filed in full" : `Schedule C: ${d.count} line${s(d.count)} filed`;
      case "D": return "Schedule D: all mail forwarded";
      case "E": return "Schedule E: so declared";
    }
  }

  private showToast(words: string[]): void {
    this.toast.innerHTML = `<span class="typed">Office use only</span> ${words.map(esc).join("; ")}.`;
    this.toast.classList.add("show");
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toast.classList.remove("show"), 3600);
    this.announce(`${words.join("; ")}.`);
  }

  /** Write "fair wear and tear" on an item's line and rub it straight out again: nothing is entered. */
  private rubOut(id: Id): void {
    const line = this.paper.querySelector<HTMLElement>(`[data-key="cause-${CSS.escape(id)}"]`);
    if (!line || line.querySelector(".rub")) return;
    const was = line.innerHTML;
    line.innerHTML = `<span class="rub" aria-hidden="true"><span class="hand-write rub-text">normal wear and tear</span><span class="rub-rubber"></span></span>`;
    this.onWrite();
    this.onRub();
    this.announce("Normal wear and tear: erased.");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => {
      if (line.isConnected && line.querySelector(".rub")) line.innerHTML = was;
    }, still ? 900 : 1750);
  }

  private announce(msg: string): void {
    this.live.textContent = "";
    window.setTimeout(() => (this.live.textContent = msg), 30);
  }

  // ---------------------------------------------------------------- render

  private render(): void {
    const active = document.activeElement as HTMLElement | null;
    const key = active && this.host.contains(active) && !this.dialog.contains(active) ? active.dataset.key : undefined;
    this.host.classList.toggle("open", this.open);
    document.body.classList.toggle("sheet-wide", this.tab === "C");
    this.renderStrip();
    this.renderTabs();
    this.renderPanel();
    if (key) this.host.querySelector<HTMLElement>(`.board [data-key="${key}"]`)?.focus({ preventScroll: true });
  }

  private renderStrip(): void {
    const s = this.state;
    const hf = this.face(s.hand);
    const on = this.handTenant();
    let note = "";
    if (!s.seen.length) note = "Walk with WASD or by tapping the floor. Drag to look. Touch damage to go in. Tap a person to sketch them.";
    else if (hf) note = on ? `Affixed to line ${this.lineNo(on)}, ${esc(this.person(on)!.name.toUpperCase())}.` : "Not affixed.";
    const sketches = s.seen.map((id) => {
      const f = this.face(id)!;
      const held = id === s.hand;
      const at = leaseOf(this.game, s, id);
      return `<button type="button" class="sketch-btn" data-action="hand" data-id="${esc(id)}" data-key="hand-${esc(id)}" aria-pressed="${held}"
        aria-label="${held ? "Holding" : "Pick up"} ${esc(this.faceAlt(f))}${at ? `, affixed to line ${this.lineNo(at)}` : ""}">${this.photo(f, "mini")}${at ? `<span class="sk-line" aria-hidden="true">${this.lineNo(at)}</span>` : ""}</button>`;
    }).join("");
    this.strip.innerHTML = `
      <div class="in-hand">
        ${hf ? `<span class="clipped">${this.photo(hf, "held")}</span>` : `<span class="clipped empty" aria-hidden="true"></span>`}
        <div class="strip-text">
          <p class="type-label">${hf ? "In hand" : "Sketches"}</p>
          <p class="strip-note">${note}</p>
        </div>
      </div>
      <div class="strip-tools">
        ${s.seen.length ? `<div class="sketches" role="group" aria-label="Sketches">${sketches}</div>` : ""}
        ${hf ? `<button type="button" class="btn-quiet put-down" data-action="drop-hand" data-key="drop-hand">Put down</button>` : ""}
        <button type="button" class="btn sheet-toggle" data-action="toggle-sheet" data-key="toggle-sheet" aria-expanded="${this.open}" aria-controls="nb-paper">${this.open ? "Close file" : "Open file"}</button>
      </div>`;
  }

  private renderTabs(): void {
    const pr = progress(this.game, this.state);
    this.tabs.setAttribute("aria-orientation", this.phone.matches ? "horizontal" : "vertical");
    this.tabs.innerHTML = TABS.map((t) => {
      const p = pr[t.id];
      const sel = t.id === this.tab && !this.letter;
      const text = p.sealed ? "sealed" : p.total === null ? `${p.ink} filed` : `${p.ink}/${p.total}`;
      const sr = p.sealed ? "sealed" : p.total === null
        ? `${p.ink} line${p.ink === 1 ? "" : "s"} filed, ${p.pencil} penciled${p.complete ? ", filed in full" : ""}`
        : `${p.ink} of ${p.total} ${t.id === "C" ? "filed" : "confirmed"}, ${p.pencil} penciled`;
      const w = (n: number): number => (p.total ? Math.round((n / p.total) * 100) : 0);
      const meter = p.sealed ? "" : p.total === null
        ? `<span class="meter" aria-hidden="true"><span class="m-ink" style="width:${p.complete ? 100 : 0}%"></span><span class="m-pencil" style="width:${p.complete ? 0 : p.pencil ? 100 : 0}%"></span></span>`
        : `<span class="meter" aria-hidden="true"><span class="m-ink" style="width:${w(p.ink)}%"></span><span class="m-pencil" style="width:${Math.min(w(p.pencil), 100 - w(p.ink))}%"></span></span>`;
      return `<button type="button" role="tab" id="tab-${t.id}" class="tab${sel ? " sel" : ""}${p.sealed ? " sealed" : ""}${p.complete ? " done" : ""}"
        aria-selected="${sel}" aria-controls="nb-panel" tabindex="${sel || (this.letter && t.id === "A") ? 0 : -1}" data-action="tab" data-id="${t.id}" data-key="tab-${t.id}"
        aria-label="${t.id}, ${t.long}: ${sr}">
        <span class="tab-letter" aria-hidden="true">${t.id}</span><span class="tab-word" aria-hidden="true">${t.word}</span>
        <span class="tab-count" aria-hidden="true">${text}</span>${meter}
      </button>`;
    }).join("") + (this.post
      ? `<button type="button" class="tab tab-post" data-action="post" data-key="tab-F" aria-label="F, correspondence received: ${this.post} replies. Opens the letters.">
        <span class="sheaf" aria-hidden="true"><i></i><i></i><i></i></span>
        <span class="tab-letter" aria-hidden="true">F</span><span class="tab-word" aria-hidden="true">Mail</span>
      </button>`
      : "");
  }

  private renderPanel(): void {
    const top = this.paper.scrollTop;
    if (this.letter) {
      this.paper.innerHTML = this.letterSheet();
      return;
    }
    const body = { A: () => this.panelA(), B: () => this.panelB(), C: () => this.panelC(), D: () => this.panelD(), E: () => this.panelE() }[this.tab]();
    this.paper.innerHTML = `<div role="tabpanel" id="nb-panel" class="panel panel-${this.tab}" aria-labelledby="tab-${this.tab}">${body}
      <p class="void-line"><button type="button" class="void-btn" data-action="reset" data-key="reset">Void this file</button></p></div>`;
    if (this.tab === "C") this.fillRing();
    this.paper.scrollTop = top;
  }

  /** The instruction letter clipped on top of the schedules: letterhead, three printed lines, a signature. */
  private letterSheet(): string {
    return letterHtml("Backbeat Properties LLC", this.game.letter);
  }

  private formHead(ref: string, title: string, small: string): string {
    return `<header class="form-head">
      <p class="form-ref">BACKBEAT PROPERTIES LLC &middot; MOVE-OUT FILE &middot; ${esc(ref)}</p>
      <h2 class="form-title" id="panel-title" tabindex="-1">${title}</h2>
      ${small ? `<p class="small-print">${small}</p>` : ""}
    </header>`;
  }

  // ---------------------------------------------------------------- A. Lease

  private panelA(): string {
    const hf = this.face(this.state.hand);
    const rows = this.game.people.map((p, i) => {
      const f = this.face(this.state.lease[p.id]);
      const locked = this.has(`lease:${p.id}`);
      const label = `Likeness for line ${i + 1}, ${p.name}: ${f ? this.faceAlt(f) : "blank"}${locked ? ", verified" : f ? ", penciled" : ""}.${locked ? "" : hf ? " Affix the sketch in hand." : " Choose a sketch."}`;
      const inner = f ? this.photo(f, locked ? "inked" : "pencil") : `<span class="photo-box">${hf ? "Affix sketch in hand" : "Affix likeness"}</span>`;
      return `<li class="lease-line${locked ? " locked" : f ? " pencilled" : ""}">
        <span class="ln" aria-hidden="true">${i + 1}.</span>
        <span class="party"><span class="party-top"><span class="typed party-name">${esc(p.name.toUpperCase())}</span>${this.noteSlot(p, i)}</span><span class="moved">took possession ${esc(p.movedIn)}</span></span>
        <button type="button" class="likeness${hf && !locked ? " ready" : ""}" data-action="lease-slot" data-id="${esc(p.id)}" data-key="lease-${esc(p.id)}" aria-label="${esc(label)}"${locked ? ` aria-disabled="true"` : ""}>${inner}</button>
        ${locked ? stamp("Verified", "s-verified", this.fresh.has(`lease:${p.id}`)) : ""}
      </li>`;
    }).join("");
    return this.formHead("SCHEDULE A", "Parties to the lease",
      "Affix a likeness of each party in the box provided. Likenesses need not be flattering. Entries are verified in batches of four, for reasons of administrative efficiency.") +
      `<ol class="lease" aria-label="Lease lines">${rows}</ol>
      <footer class="lease-foot">
        <span class="small-print">Countersigned for the landlord</span>
        <svg class="scribble" viewBox="0 0 160 40" role="img" aria-label="an illegible signature"><path d="M4 28 C 20 4, 26 40, 40 20 S 60 6, 64 26 S 84 34, 92 14 C 98 4, 104 34, 116 22 S 140 18, 156 12" fill="none" stroke="currentColor" stroke-width="2"/></svg>
        <span class="small-print">Backbeat Properties LLC</span>
      </footer>`;
  }

  /** The pencil blank beside a lease name for a margin note: open on every line, verified or not. */
  private noteSlot(p: Person, i: number): string {
    const n = this.state.notes[p.id];
    return `<button type="button" class="note-btn${n ? " set" : ""}" data-action="note-slot" data-id="${esc(p.id)}" data-key="note-${esc(p.id)}"
      aria-label="Margin note, line ${i + 1}, ${esc(p.name)}: ${n ? `penciled ${stickerWord(n)}` : "none"}. Pencil in a sticker.">${n ? this.note(p.id) : NOTE_BLANK}</button>`;
  }

  // ---------------------------------------------------------------- B. Damage

  private panelB(): string {
    const g = this.game;
    const s = this.state;
    // A chapter is open (something in it viewed, or the next item in it) or not yet reached; the epilogue, until it
    // opens, is the sealed part of the file, under separate cover.
    const stage = (c: Chapter, n: number): "open" | "later" | "cover" =>
      chapterOpen(g, s, n) ? "open" : c.epilogue ? "cover" : "later";
    const jump = g.chapters.map((c, n) => {
      const stamped = this.has(`damage:${c.items[0].id}`);
      const st = stage(c, n);
      const cur = c.items.some((i) => i.id === s.current);
      const called = !c.epilogue && s.viewed.has(c.items[0].id) ? CHAPTER_NAME[c.id] : undefined;
      const name = c.epilogue ? "Epilogue" : `Chapter ${n + 1}${called ? `, ${called}` : ""}`;
      const sr = `${name}${stamped ? ", assessed" : st === "cover" ? ", under separate cover" : st === "later" ? ", to follow" : ""}${cur ? ", now viewing" : ""}`;
      return `<button type="button" class="jump${stamped ? " stamped" : ""}${st === "cover" ? " sealed" : st === "later" ? " unreached" : ""}${cur ? " cur" : ""}" data-action="jump" data-id="${n}" data-key="jump-${n}" aria-label="Go to ${sr}"><span aria-hidden="true">${c.epilogue ? "Ep." : n + 1}</span></button>`;
    }).join("");
    const chapters = g.chapters.map((c, n) => {
      const stamped = this.has(`damage:${c.items[0].id}`);
      const st = stage(c, n);
      const open = st === "open";
      // Named on the form: every item viewed, and the one next item in the whole file (so the inspector knows what to
      // go and find). The rest of an open chapter is a count only; a chapter not yet reached shows only its heading.
      // An assessed chapter is listed in full.
      const shown = c.items.filter((it) => stamped || (open && access(g, s, it.id) === "open"));
      const more = c.items.length - shown.length;
      const list = shown.map((it) => this.itemRow(it, stamped)).join("");
      const called = !c.epilogue && s.viewed.has(c.items[0].id) ? CHAPTER_NAME[c.id] : undefined;
      const name = c.epilogue ? "Epilogue" : `Chapter ${n + 1}${called ? `: ${called}` : ""}`;
      const sealed = !stamped && st === "cover";
      const note = stamped || open ? ""
        : sealed ? `<p class="sealed-note">Item ${esc(c.items.map((i) => itemNo(g, i.id)).join(", "))} is under separate cover. Not to be opened until Schedule A is confirmed.</p>`
        : `<p class="more-note small-print">Explore earlier chapters first.</p>`;
      return `<section class="chapter${stamped ? " stamped" : ""}${sealed ? " sealed" : ""}" id="ch-${n}" aria-labelledby="chh-${n}">
        <h3 class="ch-head" id="chh-${n}" tabindex="-1"><span class="typed">${esc(name.toUpperCase())}</span><span class="date">${esc(c.date)}</span>${stamped ? `<span class="sr">, assessed</span>` : ""}</h3>
        ${stamped ? stamp("Assessed", "s-assessed", this.fresh.has(`damage:${c.items[0].id}`)) : ""}
        ${note}
        ${list ? `<ol class="items">${list}</ol>` : ""}
        ${open && more ? `<p class="more-note small-print">${more} more to follow.</p>` : ""}
      </section>`;
    }).join("");
    return this.formHead("SCHEDULE B", "Condition report",
      "Attribute each item to one party. A chapter is assessed only when every item in it is attributed correctly.") +
      `<nav class="chapter-jump" aria-label="Jump to chapter">${jump}</nav>${chapters}`;
  }

  private itemRow(it: Item, stamped: boolean): string {
    const s = this.state;
    const cur = it.id === s.current;
    const acc = access(this.game, s, it.id);
    const revisit = s.viewed.has(it.id);
    const found = s.found.has(it.id);
    const val = s.damage[it.id];
    const fillable = causeOpen(this.game, s, it.id);
    // The number is entered once the damage has been found in the house.
    const no = found ? itemNo(this.game, it.id) : "—";
    const spoken = found ? no : "unnumbered";
    const word = cur ? "Viewing" : revisit ? "See it" : acc === "sealed" ? "Sealed" : acc === "later" ? "Later" : found ? "Go to it" : "Find it";
    const why = revisit || cur ? "" : acc === "sealed" ? ", sealed" : acc === "later" ? ", to follow" : ", not yet seen";
    const enter = fillable && this.canEnterHand(val);
    const ready = enter ? " ready" : "";
    const blank = !fillable && !val ? `<span class="blank-hint">${stamped ? "" : "sealed"}</span>`
      : val ? this.partyText(val, stamped) : `<span class="blank-hint">${enter ? "enter sketch in hand" : "fill in"}</span>`;
    return `<li class="item${cur ? " current" : ""}${stamped ? " locked inked" : ""}" id="item-${esc(it.id)}">
      ${cur ? `<span class="here-flag" aria-hidden="true">Viewing</span>` : ""}
      <div class="item-top">
        <span class="no typed">No.&nbsp;${esc(no)}</span>
        <span class="what typed">${esc(it.item)}.</span>
        <button type="button" class="see${cur ? " on" : ""}" data-action="view" data-id="${esc(it.id)}" data-key="view-${esc(it.id)}"
          aria-label="${cur ? "Now viewing" : "See the moment"}: item ${esc(spoken)}, ${esc(it.item)}${why}"${revisit && !cur ? "" : ` aria-disabled="true"`}${cur ? ` aria-current="true"` : ""}>${eye}<span>${word}</span></button>
      </div>
      <div class="cause-row">
        <span class="lbl typed">Caused by</span>
        <button type="button" class="blank-line${val ? (stamped ? " inked" : " pencil") : ""}${ready}" data-action="cause-slot" data-id="${esc(it.id)}" data-key="cause-${esc(it.id)}"
          aria-label="Item ${esc(spoken)}, caused by: ${esc(this.partyLabel(val))}${stamped ? ", assessed" : !fillable ? ", sealed" : enter ? ". Enter the sketch in hand." : ""}"${fillable ? "" : ` aria-disabled="true"`}>${blank}</button>
      </div>
    </li>`;
  }

  /** The office's own count of lines and endings: struck out until the total is released (see lineTotalShown). */
  private onFile(s: State): string {
    const truth = this.game.scheduleC.truth;
    const shown = lineTotalShown(this.game, s);
    const word = (n: number): string => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen"][n] ?? String(n);
    const fig = (n: number): string => shown ? esc(word(n)) : `<span class="struck" aria-hidden="true"></span><span class="sr">a number not yet released</span>`;
    const lines = fig(truth.length);
    const ended = fig(truth.filter((r) => !!r.endedBy).length);
    return `<p class="on-file-count typed${shown ? "" : " withheld"}">The office holds ${lines} lines on file for this lease. ${shown ? ended.charAt(0).toUpperCase() + ended.slice(1) : ended} are recorded as ended.</p>`;
  }

  // ---------------------------------------------------------------- C. Schedule C

  private panelC(): string {
    const s = this.state;
    const sheet = this.has(SHEET_C);
    const reg = s.lines.map((l) => {
      const locked = this.has(lineKey(l));
      const [A, B] = [this.person(l.a)!, this.person(l.b)!];
      const rest = this.lineSummary(l);
      const key = `${l.a}|${l.b}`;
      return `<li class="reg-row${locked ? " locked" : ""}">
        <button type="button" class="reg-btn" data-action="line" data-id="${esc(key)}" data-key="reg-${esc(key)}"
          aria-label="Line between ${esc(A.name)}${this.noteSaid(A.id)} and ${esc(B.name)}${this.noteSaid(B.id)}: ${esc(rest)}${locked ? ", filed" : ""}.">
          <span class="reg-text" aria-hidden="true"><span class="typed">${esc(A.name.toUpperCase())}${this.note(A.id)} &mdash; ${esc(B.name.toUpperCase())}${this.note(B.id)}</span> <span class="${locked ? "inked-text" : "hand-write"}">${esc(rest)}</span></span>
        </button>${locked ? stamp("Filed", "s-filed s-small", this.fresh.has(lineKey(l))) : ""}
      </li>`;
    }).join("");
    const status = this.status.C ?? (sheet ? "" : "Draw a line from one party to another, or select each in turn. Select a line to describe it.");
    return this.formHead("SCHEDULE C", "Relationship disclosure",
      "Under house agreement 4, tenants are to keep this schedule current. Enter every relationship between parties at any time during the lease. Lines are filed in batches of three when correct in every part. The schedule is filed in full only when complete and correct.") +
      `${this.onFile(s)}<p class="web-status" aria-live="polite">${esc(status)}</p>
      <div class="ring-wrap">
        <div class="ring" data-ring></div>
        ${sheet ? stamp("Filed in full", "s-sheet", this.fresh.has(SHEET_C)) : ""}
      </div>
      <div class="legend" aria-label="Key to line styles">
        <span>${sample("married")} married</span><span>${sample("partners")} partners</span><span>${sample("undeclared")} in secret</span>
        <span><svg class="sample" viewBox="0 0 44 12" aria-hidden="true"><g class="strokes"><line x1="2" y1="6" x2="16" y2="6"/><line x1="28" y1="6" x2="42" y2="6"/></g><line class="snip" x1="16" y1="1" x2="16" y2="11"/><line class="snip" x1="28" y1="1" x2="28" y2="11"/></svg> ended; the numbered tag (Schedule C-2) is on the side of the party who ended it</span>
        <span><span class="typed" aria-hidden="true">(?)</span> outcome not yet entered: select the line and mark it continuing or ended</span>
      </div>
      <h3 class="sub-head typed">Register of lines <span class="small-print">(${s.lines.length} drawn · ${s.lines.filter((l) => !!l.kind && (l.ended === false || (l.ended === true && !!l.by && l.how !== null))).length} complete · ${s.lines.filter((l) => this.has(lineKey(l))).length}${lineTotalShown(this.game, s) ? ` of ${this.game.scheduleC.truth.length}` : ""} filed)</span></h3>
      ${reg ? `<ol class="register">${reg}</ol>` : `<p class="small-print">No lines entered.</p>`}
      <details class="methods-ref">
        <summary class="typed">Schedule C-2: Recognized methods of ending</summary>
        <ol>${HOWS.map((m) => `<li>${esc(m[0].toUpperCase() + m.slice(1))}.</li>`).join("")}</ol>
      </details>`;
  }

  private lineSummary(l: Line): string {
    const kind = l.kind ? kindWord(l.kind) : "kind not entered";
    const out = l.ended === false ? "continuing" : l.ended
      ? `ended${l.by ? ` by ${this.person(l.by)!.name}` : ""}${l.how !== null ? `${l.by ? ", who" : ":"} ${esc(HOWS[l.how])}` : ""}`
      : "outcome not entered";
    return `${kind} · ${out}`;
  }

  /** Lay the ring out for the sheet's current width and draw it. */
  private fillRing(): void {
    const el = this.paper.querySelector<HTMLElement>("[data-ring]");
    if (!el) return;
    const width = el.clientWidth;
    if (!width) return;
    const g = this.game;
    this.ring = ringLayout(width, g.people.map((p) => p.name), TYPE_FONT, g.people.map((p) => !!this.state.notes[p.id]));
    const L = this.ring;
    const s = this.state;
    const sheet = this.has(SHEET_C);
    // Each line's path as points, so a badge on one line can be put where it is clear of the others.
    const ends = s.lines.map((l) => [this.lineNo(l.a) - 1, this.lineNo(l.b) - 1] as const);
    const paths = ends.map(([i, j]) => Array.from({ length: 81 }, (_, k) => quad(L.nodes[i], bow(L, i, j), L.nodes[j], k / 80)));
    const lines = s.lines.map((l, n) => this.lineSvg(l, L, ends[n][0], ends[n][1], paths.flatMap((pts, m) => (m === n ? [] : pts)))).join("");
    const ns = noteSize(L.font);
    const labels = g.people.map((p, i) => {
      const n = L.nodes[i];
      const mark = s.notes[p.id];
      // The pencilled note sits in the room the layout kept beside the name, centred on the line of text.
      const my = n.ly - L.font * 0.95 + (L.font * 1.2 - ns) / 2;
      const note = mark && n.mx !== null
        ? `<image class="node-note" href="${pencilSticker(mark)}" x="${n.mx.toFixed(1)}" y="${my.toFixed(1)}" width="${ns}" height="${ns}" transform="rotate(${noteTilt(i + 1)} ${(n.mx + ns / 2).toFixed(1)} ${(my + ns / 2).toFixed(1)})"/>`
        : "";
      return `<text class="node-label" x="${n.lx.toFixed(1)}" y="${n.ly.toFixed(1)}" text-anchor="${n.anchor}" style="font-size:${L.font}px">${esc(p.name)}</text>${note}`;
    }).join("");
    const nodes = g.people.map((p, i) => {
      const n = L.nodes[i];
      const f = this.face(s.lease[p.id]);
      const pend = this.pending === p.id;
      const count = s.lines.filter((l) => l.a === p.id || l.b === p.id).length;
      const hint = sheet ? "" : pend ? " Selected. Select again to cancel." : this.pending ? ` Select to draw a line from ${this.person(this.pending)!.name} to here.` : " Select to start a line.";
      return `<button type="button" class="node${pend ? " pending" : ""}${f ? " has-face" : ""}" data-action="node" data-id="${esc(p.id)}" data-key="node-${esc(p.id)}"
        style="left:${(n.x - L.r).toFixed(1)}px;top:${(n.y - L.r).toFixed(1)}px;width:${2 * L.r}px;height:${2 * L.r}px"
        aria-label="${esc(p.name)}${this.noteSaid(p.id)}, line ${i + 1}${f ? `, ${esc(this.faceAlt(f))}` : ""}, ${count} line${count === 1 ? "" : "s"} drawn.${hint}"${pend ? ` aria-pressed="true"` : ""}${sheet ? ` aria-disabled="true"` : ""}>
        ${f ? `<img src="${sketch(f)}" alt="" draggable="false">` : `<span class="node-no" aria-hidden="true">${i + 1}</span>`}
      </button>`;
    }).join("");
    const active = document.activeElement as HTMLElement | null;
    const key = active && el.contains(active) ? active.dataset.key : undefined;
    el.style.height = `${L.h}px`;
    el.innerHTML = `<svg class="web" width="${L.w}" height="${L.h}" viewBox="0 0 ${L.w} ${L.h}" aria-hidden="true">
        <g class="lines">${lines}</g>
        <line class="temp" x1="0" y1="0" x2="0" y2="0" visibility="hidden"/>
        <g class="labels">${labels}</g>
      </svg>${nodes}`;
    if (key) el.querySelector<HTMLElement>(`[data-key="${key}"]`)?.focus({ preventScroll: true });
  }

  private lineSvg(l: Line, L: RingLayout, i: number, j: number, others: Pt[] = []): string {
    const A = L.nodes[i];
    const B = L.nodes[j];
    const c = bow(L, i, j);
    const at = (t: number): Pt => quad(A, c, B, t);
    const slope = (t: number): Pt => {
      const x = 2 * (1 - t) * (c.x - A.x) + 2 * t * (B.x - c.x);
      const y = 2 * (1 - t) * (c.y - A.y) + 2 * t * (B.y - c.y);
      const k = Math.hypot(x, y) || 1;
      return { x: x / k, y: y / k };
    };
    // Trim the curve where it leaves each node, and measure it.
    const samples = 64;
    let t0 = 0;
    let t1 = 1;
    for (let k = 0; k <= samples; k++) {
      const t = k / samples;
      const p = at(t);
      if (Math.hypot(p.x - A.x, p.y - A.y) <= L.r + 3) t0 = t;
      if (t1 === 1 && Math.hypot(p.x - B.x, p.y - B.y) <= L.r + 3) t1 = t;
    }
    let length = 0;
    for (let k = 1; k <= samples; k++) {
      const p = at(t0 + ((t1 - t0) * (k - 1)) / samples);
      const q = at(t0 + ((t1 - t0) * k) / samples);
      length += Math.hypot(q.x - p.x, q.y - p.y);
    }
    const f = (v: number): string => v.toFixed(1);
    const poly = (from: number, to: number, o: number): string => {
      const pts: string[] = [];
      for (let k = 0; k <= 24; k++) {
        const t = from + ((to - from) * k) / 24;
        const p = at(t);
        const d = slope(t);
        pts.push(`${f(p.x - d.y * o)},${f(p.y + d.x * o)}`);
      }
      return `<polyline points="${pts.join(" ")}"/>`;
    };
    const ended = l.ended === true;
    const tm = (t0 + t1) / 2;
    const gap = (8 / Math.max(length, 1)) * (t1 - t0);
    let body = "";
    for (const o of l.kind === "married" ? [-3.2, 3.2] : [0]) {
      body += ended ? poly(t0, tm - gap, o) + poly(tm + gap, t1, o) : poly(t0, t1, o);
    }
    // Where a badge goes: the spot nearest `want` (a fraction of the trimmed line) that is clear of every other line.
    const clear = (want: number, lo: number, hi: number): Pt => {
      let best = at(t0 + (t1 - t0) * want);
      let score = -Infinity;
      for (let k = 0; k <= 24; k++) {
        const u = lo + ((hi - lo) * k) / 24;
        const p = at(t0 + (t1 - t0) * u);
        const room = Math.min(22, ...others.map((o) => Math.hypot(o.x - p.x, o.y - p.y)));
        const sc = room - Math.abs(u - want) * 12;
        if (sc > score) { score = sc; best = p; }
      }
      return best;
    };
    let marks = "";
    if (ended) {
      for (const t of [tm - gap, tm + gap]) {
        const p = at(t);
        const d = slope(t);
        marks += `<line class="snip" x1="${f(p.x + d.y * 8)}" y1="${f(p.y - d.x * 8)}" x2="${f(p.x - d.y * 8)}" y2="${f(p.y + d.x * 8)}"/>`;
      }
      if (l.by) {
        const b = l.by === l.a ? clear(0.24, 0.1, 0.46) : clear(0.76, 0.54, 0.9);
        marks += `<g class="badge"><circle cx="${f(b.x)}" cy="${f(b.y)}" r="9.5"/><text x="${f(b.x)}" y="${f(b.y + 4)}" text-anchor="middle">${l.how === null ? "?" : l.how + 1}</text></g>`;
      }
    }
    // No outcome entered yet: a pencil query on the middle of the line, so it cannot be mistaken for "continuing".
    if (l.ended === null) {
      const m = clear(0.5, 0.3, 0.7);
      marks += `<g class="badge open"><circle cx="${f(m.x)}" cy="${f(m.y)}" r="9.5"/><text x="${f(m.x)}" y="${f(m.y + 4)}" text-anchor="middle">?</text></g>`;
    }
    const locked = this.has(lineKey(l));
    const sel = this.slip?.kind === "line" && this.slip.a === l.a && this.slip.b === l.b ? " selected" : "";
    const s = at(t0);
    const e = at(t1);
    return `<g class="rel k-${l.kind ?? "unknown"}${locked ? " ink" : " pencil"}${sel}">
      <path class="hit" data-line="${esc(`${l.a}|${l.b}`)}" d="M${f(s.x)} ${f(s.y)} Q${f(c.x)} ${f(c.y)} ${f(e.x)} ${f(e.y)}"/>
      <g class="strokes">${body}</g>${marks}</g>`;
  }

  private nodeTap(id: Id): void {
    if (this.has(SHEET_C)) return;
    const name = this.person(id)!.name;
    if (!this.pending) {
      this.pending = id;
      this.status.C = `From ${name}. Select the other party.`;
    } else if (this.pending === id) {
      this.pending = null;
      this.status.C = "Canceled.";
    } else {
      const a = this.pending;
      this.pending = null;
      this.connect(a, id);
      return;
    }
    this.render();
  }

  private connect(a: Id, b: Id): void {
    const existed = findLine(this.game, this.state, a, b);
    const line = drawLine(this.game, this.state, a, b);
    if (!line) return;
    this.status.C = existed
      ? `${this.person(a)!.name} and ${this.person(b)!.name} already have a line.`
      : `Line entered: ${this.person(line.a)!.name} and ${this.person(line.b)!.name}.`;
    this.openSlip({ kind: "line", a: line.a, b: line.b }, `node-${b}`);
    if (!existed) this.changed();
  }

  private nodeAt(x: number, y: number): Id | null {
    const L = this.ring;
    if (!L) return null;
    const i = L.nodes.findIndex((n) => Math.hypot(n.x - x, n.y - y) <= L.r + 8);
    return i < 0 ? null : this.game.people[i].id;
  }

  private onPointerDown(e: PointerEvent): void {
    const node = (e.target as Element).closest<HTMLElement>(".node");
    if (!node || e.button > 0 || this.has(SHEET_C)) return;
    this.drag = { from: node.dataset.id!, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
  }

  private onPointerMove(e: PointerEvent): void {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const ring = this.paper.querySelector<HTMLElement>("[data-ring]");
    if (!ring || !this.ring) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) {
      d.moved = true;
      ring.setPointerCapture(e.pointerId);
    }
    if (!d.moved) return;
    const box = ring.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    const a = this.ring.nodes[this.lineNo(d.from) - 1];
    const t = ring.querySelector("line.temp")!;
    t.setAttribute("x1", String(a.x));
    t.setAttribute("y1", String(a.y));
    t.setAttribute("x2", String(x));
    t.setAttribute("y2", String(y));
    t.setAttribute("visibility", "visible");
    const target = this.nodeAt(x, y);
    ring.querySelectorAll<HTMLElement>(".node").forEach((n) => n.classList.toggle("target", n.dataset.id === target && target !== d.from));
  }

  private onPointerUp(e: PointerEvent): void {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.endDrag();
    if (!d.moved) return; // a tap: the click handler takes it
    this.suppressClick = performance.now() + 500;
    const ring = this.paper.querySelector<HTMLElement>("[data-ring]");
    if (!ring) return;
    const box = ring.getBoundingClientRect();
    const target = this.nodeAt(e.clientX - box.left, e.clientY - box.top);
    if (target && target !== d.from) {
      this.pending = null;
      this.connect(d.from, target);
    } else {
      this.status.C = "No line drawn.";
      this.render();
    }
  }

  private endDrag(): void {
    this.drag = null;
    const ring = this.paper.querySelector<HTMLElement>("[data-ring]");
    ring?.querySelector("line.temp")?.setAttribute("visibility", "hidden");
    ring?.querySelectorAll(".node.target").forEach((n) => n.classList.remove("target"));
  }

  // ---------------------------------------------------------------- D. Forwarding

  private panelD(): string {
    const s = this.state;
    const handOn = this.handTenant();
    const picked = this.picked ?? (handOn && !this.has(`forward:${handOn}`) ? handOn : null);
    const chip = (id: Id): string => {
      const p = this.person(id)!;
      const locked = this.has(`forward:${id}`);
      const on = picked === id;
      return `<button type="button" class="chip${on ? " picked" : ""}${locked ? " inked" : ""}" data-action="tenant" data-id="${esc(id)}" data-key="chip-${esc(id)}"
        aria-pressed="${on}" aria-label="${esc(p.name)}${this.noteSaid(id)}${locked ? ", forwarded" : on ? ", picked up" : ""}"${locked ? ` aria-disabled="true"` : ""}>${this.photo(this.face(s.lease[id]), "mini")}<span class="typed">${esc(p.name)}</span>${this.note(id)}</button>`;
    };
    const tray = this.game.people.filter((p) => !s.household[p.id]).map((p) => chip(p.id)).join("");
    const used = LETTERS.filter((L) => this.game.people.some((p) => s.household[p.id] === L));
    const fresh = freeLetters(this.game, s).find((L) => !used.includes(L));
    const pp = this.person(picked);
    const env = [...used, ...(fresh ? [fresh] : [])].map((L) => {
      const members = this.game.people.filter((p) => s.household[p.id] === L);
      const locked = members.length > 0 && members.every((p) => this.has(`forward:${p.id}`));
      const canDrop = pp && !locked && s.household[pp.id] !== L;
      return `<section class="envelope${locked ? " locked" : ""}${members.length ? "" : " fresh"}" aria-labelledby="env-${L}">
        <h3 class="env-head typed" id="env-${L}">${members.length ? "Household" : "New household"} ${L}</h3>
        <div class="env-body">${members.map((p) => chip(p.id)).join("") || `<span class="small-print">Empty envelope</span>`}</div>
        ${canDrop ? `<button type="button" class="drop" data-action="place" data-id="${L}" data-key="place-${L}">Put ${esc(pp.name)} in ${L}</button>` : ""}
        ${locked ? stamp("Forwarded", "s-forwarded", members.some((p) => this.fresh.has(`forward:${p.id}`))) : ""}
      </section>`;
    }).join("");
    const back = pp && s.household[pp.id] ? `<button type="button" class="drop" data-action="place" data-id="" data-key="place-tray">Back to the tray</button>` : "";
    const status = this.status.D ?? (pp ? `Holding ${pp.name}. Choose an envelope.` : "Select a tenant, then an envelope.");
    return this.formHead("SCHEDULE D", "Forwarding addresses",
      "Group the tenants by the household they left in. Mail is forwarded to the household, not the person. Nothing is forwarded until every household is complete and correct.") +
      `<p class="web-status" aria-live="polite">${esc(status)}</p>
      <section class="tray" aria-labelledby="tray-h"><h3 class="env-head typed" id="tray-h">Not yet forwarded</h3><div class="env-body">${tray || `<span class="small-print">Every tenant is in an envelope.</span>`}</div>${back}</section>
      <div class="envelopes">${env}</div>`;
  }

  // ---------------------------------------------------------------- E. Closing

  private panelE(): string {
    const g = this.game;
    if (!closingReadable(g, this.state)) {
      const pr = progress(g, this.state);
      const bars = (q: string): string => q.split(" ").map((w) => `<span class="bar" style="width:${(w.length * 0.6).toFixed(1)}em"></span>`).join("");
      return this.formHead("SCHEDULE E", "Closing declarations",
        `This page is released when Schedules A and B are complete. A: ${pr.A.ink} of ${pr.A.total} verified. B: ${pr.B.ink} of ${pr.B.total} assessed.`) +
        `<ol class="closing redacted" aria-label="Questions, sealed">${this.closingEntries().map((e) => `<li><span class="bars" aria-hidden="true">${e.map((q) => bars(q.question)).join("")}</span><span class="sr">Sealed.</span></li>`).join("")}</ol>`;
    }
    const locked = this.has(`closing:${g.closing[0].id}`);
    const hand = !locked && this.face(this.state.hand);
    const qs = this.closingEntries().map((entry) => entry.map((q) => {
      const said = this.closingSaid(q);
      if (q.likeness) {
        // A box to affix the occupant's likeness, as on Schedule A: a sketch only, since there is no name to give.
        const v = this.state.closing[q.id][0] ?? null;
        const f = v?.kind === "sketch" ? this.face(v.face) : undefined;
        const enter = !locked && this.canEnterHand(v);
        const inner = f ? this.photo(f, locked ? "inked" : "pencil") : `<span class="photo-box">${hand ? "Affix sketch in hand" : "Affix likeness"}</span>`;
        return `<div class="q-likeness"><p class="typed">${esc(q.question)}:</p>
          <button type="button" class="likeness${enter ? " ready" : ""}" data-action="closing-slot" data-id="${esc(q.id)}" data-n="0" data-key="cl-${esc(q.id)}-0"
            aria-label="${esc(said)}, likeness: ${f ? esc(this.faceAlt(f)) : "blank"}${locked ? ", so declared" : enter ? ". Affix the sketch in hand." : ". Choose a sketch."}"${locked ? ` aria-disabled="true"` : ""}>${inner}</button></div>`;
      }
      const slots = q.answer.map((_, k) => {
        const v = this.state.closing[q.id][k] ?? null;
        const enter = !locked && this.canEnterHand(v);
        return `<button type="button" class="blank-line${v ? (locked ? " inked" : " pencil") : ""}${enter ? " ready" : ""}" data-action="closing-slot" data-id="${esc(q.id)}" data-n="${k}" data-key="cl-${esc(q.id)}-${k}"
          aria-label="${esc(said)}${q.answer.length > 1 ? `, ${k + 1} of ${q.answer.length}` : ""}: ${esc(this.partyLabel(v))}${locked ? ", so declared" : enter ? ". Enter the sketch in hand." : ""}"${locked ? ` aria-disabled="true"` : ""}>${v ? this.partyText(v, locked) : `<span class="blank-hint">${enter ? "enter sketch in hand" : "fill in"}</span>`}</button>`;
      }).join("");
      return q.part
        ? `<div class="q-part"><span class="typed">${esc(q.question)}</span><div class="q-slots">${slots}</div></div>`
        : `<p class="typed">${esc(q.question)}:</p><div class="q-slots">${slots}</div>`;
    }).join("")).map((body) => `<li class="q">${body}</li>`).join("");
    return this.formHead("SCHEDULE E", "Closing declarations", "Answer every part. The page is checked as a whole.") +
      `<ol class="closing">${qs}</ol>${locked ? stamp("So declared", "s-declared", this.fresh.has(`closing:${g.closing[0].id}`)) : ""}`;
  }

  /** The closing questions grouped as the page prints them: a question and any parts that follow it. */
  private closingEntries(): Closing[][] {
    const out: Closing[][] = [];
    for (const q of this.game.closing) {
      if (q.part && out.length) out[out.length - 1].push(q);
      else out.push([q]);
    }
    return out;
  }

  /** A closing question in full, for a screen reader or a slip: a part is read with the question it belongs to. */
  private closingSaid(q: Closing): string {
    const i = this.game.closing.indexOf(q);
    return q.part && i > 0 ? `${this.game.closing[i - 1].question}, ${q.question}` : q.question;
  }

  // ---------------------------------------------------------------- slips

  private openSlip(slip: Slip, returnKey: string | null): void {
    this.slip = slip;
    this.slipReturn = returnKey;
    this.dialog.innerHTML = this.slipHtml();
    if (!this.dialog.open) this.dialog.showModal();
    const first = this.dialog.querySelector<HTMLElement>("[aria-pressed='true']:not(:disabled)") ??
      this.dialog.querySelector<HTMLElement>("button:not(:disabled)");
    first?.focus();
    if (this.tab === "C") this.fillRing();
  }

  private refreshSlip(): void {
    if (!this.slip || !this.dialog.open) return;
    const key = (document.activeElement as HTMLElement | null)?.dataset.key;
    const top = this.dialog.scrollTop;
    this.dialog.innerHTML = this.slipHtml();
    this.dialog.scrollTop = top;
    const el = key ? this.dialog.querySelector<HTMLElement>(`[data-key="${key}"]`) : null;
    (el ?? this.dialog.querySelector<HTMLElement>("button:not(:disabled)"))?.focus({ preventScroll: true });
  }

  private closeSlip(): void {
    if (this.dialog.open) this.dialog.close();
    else this.afterSlipClosed();
  }

  private afterSlipClosed(): void {
    if (!this.slip) return;
    this.slip = null;
    const back = this.slipReturn;
    this.slipReturn = null;
    this.render();
    if (back) this.host.querySelector<HTMLElement>(`.board [data-key="${back}"]`)?.focus({ preventScroll: true });
  }

  private slipHead(title: string, sub: string): string {
    return `<div class="slip-clip" aria-hidden="true"></div><header class="slip-head"><h2 id="slip-title" class="typed">${title}</h2>${sub ? `<p class="small-print">${sub}</p>` : ""}</header>`;
  }
  private slipFoot(extra = ""): string {
    return `<footer class="slip-foot">${extra}<button type="button" class="btn" data-action="close-slip" data-key="close-slip">Done</button></footer>`;
  }

  /** A grid of the twelve lease lines, each with its likeness if affixed. */
  private tenantGrid(action: string, id: string, chosen: Party | null, extra = ""): string {
    const hand = this.state.hand;
    return `<div class="pick-grid tenants">${this.game.people.map((p) => {
      const f = this.face(this.state.lease[p.id]);
      const inHand = !!hand && this.state.lease[p.id] === hand;
      return `<button type="button" class="pick${inHand ? " in-hand" : ""}" data-action="${action}" data-id="${esc(id)}" data-val="${esc(partyVal(named(p.id)))}" ${extra} data-key="pk-${esc(p.id)}" aria-pressed="${sameParty(chosen, named(p.id))}"
        aria-label="${esc(p.name)}${f ? `, ${esc(this.faceAlt(f))}` : ", no likeness"}${inHand ? ", the sketch in hand" : ""}">${this.photo(f, "mini")}<span class="typed">${esc(p.name)}</span>${inHand ? `<span class="tag">in hand</span>` : ""}</button>`;
    }).join("")}</div>`;
  }

  /**
   * The collected sketches on no lease line, to enter as "this person,
   * whoever they are" (and the one already entered here, wherever it is).
   */
  private sketchGrid(action: string, id: string, chosen: Party | null, extra = ""): string {
    const s = this.state;
    const fs = s.seen.map((f) => this.face(f)!).filter((f) =>
      !f.cat && (!leaseOf(this.game, s, f.id) || sameParty(chosen, sketched(f.id))));
    if (!fs.length) return "";
    return `<h3 class="slip-sub typed">A sketch</h3><div class="pick-grid faces">${fs.map((f) => {
      const v = sketched(f.id);
      return `<button type="button" class="pick face-pick" data-action="${action}" data-id="${esc(id)}" data-val="${esc(partyVal(v))}" ${extra} data-key="ps-${esc(f.id)}" aria-pressed="${sameParty(chosen, v)}"
        aria-label="${esc(this.faceAlt(f))}${s.hand === f.id ? ", in hand" : ""}">${this.photo(f)}${s.hand === f.id ? `<span class="tag">in hand</span>` : ""}</button>`;
    }).join("")}</div>`;
  }

  private slipHtml(): string {
    const slip = this.slip;
    if (!slip) return "";
    const g = this.game;
    const s = this.state;
    switch (slip.kind) {
      case "face": {
        const p = this.person(slip.person)!;
        const taken = new Set(g.people.filter((q) => this.has(`lease:${q.id}`)).map((q) => s.lease[q.id]));
        const fs = s.seen.map((id) => this.face(id)!).filter((f) => !f.cat && !taken.has(f.id));
        const grid = fs.map((f) => {
          const on = s.lease[p.id] === f.id;
          const other = g.people.find((q) => q.id !== p.id && s.lease[q.id] === f.id);
          return `<button type="button" class="pick face-pick" data-action="pick-face" data-id="${esc(p.id)}" data-val="${esc(f.id)}" data-key="pf-${esc(f.id)}" aria-pressed="${on}"
            aria-label="${esc(this.faceAlt(f))}${other ? `, penciled on line ${this.lineNo(other.id)}; choosing it moves it here` : ""}${s.hand === f.id ? ", in hand" : ""}">
            ${this.photo(f)}${other ? `<span class="tag">line ${this.lineNo(other.id)}</span>` : s.hand === f.id ? `<span class="tag">in hand</span>` : ""}</button>`;
        }).join("");
        return this.slipHead("Affix a likeness", `Line ${this.lineNo(p.id)}: ${esc(p.name.toUpperCase())}, took possession ${esc(p.movedIn)}.`) +
          (grid ? `<div class="pick-grid faces">${grid}</div>` : `<p class="small-print slip-empty">No sketches on file.</p>`) +
          this.slipFoot(s.lease[p.id] ? `<button type="button" class="btn-quiet" data-action="pick-face" data-id="${esc(p.id)}" data-val="" data-key="pf-none">Leave blank</button>` : "");
      }
      case "cause": {
        const it = items(g).find((i) => i.id === slip.item)!;
        const v = s.damage[it.id];
        return this.slipHead("Caused by", `No. ${esc(itemNo(this.game, it.id))}: ${esc(it.item)}. One party only.`) +
          `<h3 class="slip-sub typed">A tenant</h3>${this.tenantGrid("set-cause", it.id, v)}
          ${this.sketchGrid("set-cause", it.id, v)}
          <h3 class="slip-sub typed">Or</h3><div class="pick-grid others">${OTHER_CAUSES.map(([id, label]) =>
            `<button type="button" class="pick other" data-action="set-cause" data-id="${esc(it.id)}" data-val="${esc(partyVal(named(id)))}" data-key="pk-${id}" aria-pressed="${sameParty(v, named(id))}"><span class="tickbox" aria-hidden="true"></span><span class="typed">${esc(label[0].toUpperCase() + label.slice(1))}</span></button>`).join("")}</div>` +
          this.slipFoot(v ? `<button type="button" class="btn-quiet" data-action="set-cause" data-id="${esc(it.id)}" data-val="" data-key="pk-none">Leave blank</button>` : "");
      }
      case "closing": {
        const q = g.closing.find((x) => x.id === slip.q)!;
        const v = s.closing[q.id][slip.n] ?? null;
        const sketches = this.sketchGrid("set-closing", q.id, v, `data-n="${slip.n}"`);
        // A likeness box: sketches only, as the party has no name on the lease.
        const body = q.likeness
          ? sketches || `<p class="small-print slip-empty">No sketches on file.</p>`
          : this.tenantGrid("set-closing", q.id, v, `data-n="${slip.n}"`) + sketches;
        const said = this.closingSaid(q);
        return this.slipHead(esc(said[0].toUpperCase() + said.slice(1)),
          q.likeness ? "Affix a likeness." : q.answer.length > 1 ? `Name ${slip.n + 1} of ${q.answer.length}.` : "") + body +
          this.slipFoot(s.closing[q.id][slip.n] ? `<button type="button" class="btn-quiet" data-action="set-closing" data-id="${esc(q.id)}" data-n="${slip.n}" data-val="" data-key="pk-none">Leave blank</button>` : "");
      }
      case "line": return this.lineSlip(slip.a, slip.b);
      case "note": {
        const p = this.person(slip.person)!;
        const cur = s.notes[p.id];
        const grid = STICKERS.map((n) => {
          // Pencilled beside another name too: shown quietly, never refused.
          const others = g.people.filter((q) => q.id !== p.id && s.notes[q.id] === n);
          const where = others.length === 1 ? `line ${this.lineNo(others[0].id)}` : others.length ? `${others.length} lines` : "";
          const said = others.map((q) => `line ${this.lineNo(q.id)}, ${q.name}`).join(" and ");
          return `<button type="button" class="pick note-pick${others.length && cur !== n ? " used" : ""}" data-action="set-note" data-id="${esc(p.id)}" data-val="${n}" data-key="pn-${n}" aria-pressed="${cur === n}"
            aria-label="${stickerWord(n)}${said ? `, also penciled on ${esc(said)}` : ""}"><img class="pnote" src="${pencilSticker(n)}" alt="" draggable="false"><span class="pn-name typed" aria-hidden="true">${stickerWord(n)}</span>${where ? `<span class="pn-used hand-write" aria-hidden="true">${where}</span>` : ""}</button>`;
        }).join("");
        return this.slipHead("Margin note", `Line ${this.lineNo(p.id)}: ${esc(p.name.toUpperCase())}. Margin notes in pencil are the inspector's own and form no part of the file.`) +
          `<div class="pick-grid notes">${grid}</div>` +
          this.slipFoot(cur ? `<button type="button" class="btn-quiet" data-action="set-note" data-id="${esc(p.id)}" data-val="" data-key="pn-none">Erase</button>` : "");
      }
      case "reset":
        return this.slipHead("Void this file", "Every entry, sketch and stamp in this file will be struck out, and the file started again. This cannot be undone.") +
          `<footer class="slip-foot"><button type="button" class="btn-quiet danger" data-action="reset-confirm" data-key="reset-confirm">Void file</button><button type="button" class="btn" data-action="close-slip" data-key="close-slip">Keep file</button></footer>`;
    }
  }

  private lineSlip(a: Id, b: Id): string {
    const l = findLine(this.game, this.state, a, b);
    if (!l) return "";
    const A = this.person(l.a)!;
    const B = this.person(l.b)!;
    const fa = this.face(this.state.lease[A.id]);
    const fb = this.face(this.state.lease[B.id]);
    const locked = this.has(lineKey(l));
    const dis = locked ? " disabled" : "";
    const id = `${l.a}|${l.b}`;
    const choice = (action: string, val: string, on: boolean, inner: string, key: string): string =>
      `<button type="button" class="choice" data-action="${action}" data-id="${esc(id)}" data-val="${esc(val)}" data-key="${key}" aria-pressed="${on}"${dis}>${inner}</button>`;
    const kinds = KINDS.map(([k]) => kindWord(k)).map((label, i) => choice("line-kind", KINDS[i][0], l.kind === KINDS[i][0], `${sample(KINDS[i][0])}<span>${esc(label[0].toUpperCase() + label.slice(1))}</span>`, `lk-${KINDS[i][0]}`)).join("");
    const outs = choice("line-out", "continuing", l.ended === false, "<span>Continuing</span>", "lo-c") +
      choice("line-out", "ended", l.ended === true, "<span>Ended</span>", "lo-e");
    const by = [A, B].map((p) => choice("line-by", p.id, l.by === p.id, `${this.photo(this.face(this.state.lease[p.id]), "mini")}<span>By ${esc(p.name)}</span>`, `lb-${p.id}`)).join("");
    const hows = HOWS.map((m, i) => `<li>${choice("line-how", String(i), l.how === i, `<span class="m-no" aria-hidden="true">${i + 1}</span><span>${esc(m[0].toUpperCase() + m.slice(1))}</span>`, `lh-${i}`)}</li>`).join("");
    return this.slipHead("Schedule C: line",
      `${this.photo(fa, "mini")} ${esc(A.name.toUpperCase())}${this.note(A.id)} and ${this.photo(fb, "mini")} ${esc(B.name.toUpperCase())}${this.note(B.id)}`) +
      (locked ? `<p class="on-file">${stamp("Filed", "s-filed", false)}<span>On file. No further alterations.</span></p>` : "") +
      `<fieldset class="field"><legend class="typed">1. Kind</legend><div class="choices">${kinds}</div></fieldset>
      <fieldset class="field"><legend class="typed">2. As of move-out</legend><div class="choices">${outs}</div></fieldset>
      ${l.ended ? `<fieldset class="field"><legend class="typed">3. Ended by</legend><div class="choices">${by}</div></fieldset>
      <fieldset class="field"><legend class="typed">4. How (Schedule C-2)</legend><ol class="choices methods">${hows}</ol></fieldset>` : ""}` +
      this.slipFoot(locked || this.has(SHEET_C) ? "" : `<button type="button" class="btn-quiet danger" data-action="line-erase" data-id="${esc(id)}" data-key="line-erase">Erase line</button>`);
  }

  // ---------------------------------------------------------------- events

  private setTab(id: Section): void {
    this.scroll[this.tab] = this.paper.scrollTop;
    const first = this.scroll[id] === undefined;
    this.tab = id;
    this.pending = null;
    this.picked = null;
    this.status = {};
    this.render();
    this.paper.scrollTop = this.scroll[id] ?? 0;
    if (id === "B" && first) {
      document.getElementById(`item-${this.state.current}`)?.scrollIntoView({ block: "center" });
    }
  }

  private setOpen(v: boolean): void {
    this.open = v;
    this.render();
  }

  private onKey(e: KeyboardEvent): void {
    const t = e.target as HTMLElement;
    if (t.getAttribute("role") === "tab") {
      const order = TABS.map((x) => x.id);
      let i = order.indexOf(this.tab);
      if (["ArrowDown", "ArrowRight"].includes(e.key)) i = (i + 1) % order.length;
      else if (["ArrowUp", "ArrowLeft"].includes(e.key)) i = (i + order.length - 1) % order.length;
      else if (e.key === "Home") i = 0;
      else if (e.key === "End") i = order.length - 1;
      else return;
      e.preventDefault();
      this.setTab(order[i]);
      this.tabs.querySelector<HTMLElement>(`#tab-${order[i]}`)?.focus();
      return;
    }
    // The sticker grid of a margin note: arrow keys move about it as well as Tab.
    const grid = t.closest<HTMLElement>(".pick-grid.notes");
    if (grid && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
      const all = [...grid.querySelectorAll<HTMLElement>("button")];
      const cols = all.filter((b) => b.offsetTop === all[0].offsetTop).length || 1;
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key]!;
      all[all.indexOf(t.closest<HTMLElement>("button")!) + step]?.focus();
      e.preventDefault();
      return;
    }
    if (e.key === "Escape" && this.pending && !this.dialog.open) {
      this.pending = null;
      this.status.C = "Canceled.";
      this.render();
    }
  }

  private onClick(e: MouseEvent): void {
    const target = e.target as Element;
    const hit = target.closest<SVGElement>("[data-line]");
    if (hit) {
      const [a, b] = hit.dataset.line!.split("|");
      this.openSlip({ kind: "line", a, b }, `reg-${a}|${b}`);
      return;
    }
    const el = target.closest<HTMLElement>("[data-action]");
    if (!el || (el as HTMLButtonElement).disabled) return;
    const d = el.dataset;
    const s = this.state;
    const g = this.game;
    const val = d.val || null;
    switch (d.action) {
      case "post":
        return this.onPost();
      case "tab":
        if (this.phone.matches && !this.open) this.open = true;
        this.letter = false;
        this.setTab(d.id as Section);
        return;
      case "toggle-sheet":
        return this.setOpen(!this.open);
      case "hand":
        s.hand = s.hand === d.id ? null : d.id!;
        this.picked = null;
        return this.changed();
      case "drop-hand":
        s.hand = null;
        this.picked = null;
        return this.changed();
      case "lease-slot": {
        const pid = d.id!;
        if (this.has(`lease:${pid}`)) return;
        const hf = this.face(s.hand);
        if (hf) {
          affix(g, s, pid, hf.id);
          s.hand = null;
          this.announce(`Affixed to line ${this.lineNo(pid)}.`);
          return this.changed();
        }
        return this.openSlip({ kind: "face", person: pid }, `lease-${pid}`);
      }
      case "note-slot":
        return this.openSlip({ kind: "note", person: d.id! }, `note-${d.id}`);
      case "set-note": {
        const p = this.person(d.id);
        if (!p || (val && !STICKERS.includes(val))) return;
        s.notes[p.id] = val;
        this.announce(val ? `${stickerWord(val)[0].toUpperCase() + stickerWord(val).slice(1)} penciled beside ${p.name}.` : `Note beside ${p.name} erased.`);
        this.closeSlip();
        return this.changed();
      }
      case "pick-face":
        affix(g, s, d.id!, val);
        if (val && s.hand === val) s.hand = null;
        this.closeSlip();
        return this.changed();
      case "view": {
        const id = d.id!;
        // A second click on the moment now being entered hurries it in.
        if (id === s.current) return this.onView(id);
        if (!s.viewed.has(id) || access(g, s, id) !== "open") return;
        if (this.phone.matches) this.open = false;
        this.render();
        this.onView(id);
        return;
      }
      case "jump": {
        const h = document.getElementById(`chh-${d.id}`);
        const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        h?.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
        h?.focus({ preventScroll: true });
        return;
      }
      case "cause-slot": {
        const id = d.id!;
        if (!causeOpen(g, s, id)) return;
        // The sketch in hand goes in as itself, affixed to a lease line or not. Tapping it again opens the slip.
        if (this.canEnterHand(s.damage[id])) {
          s.damage[id] = sketched(s.hand!);
          this.announce(`${this.faceAlt(this.face(s.hand))} entered, item ${s.found.has(id) ? itemNo(this.game, id) : "unnumbered"}.`);
          return this.changed();
        }
        return this.openSlip({ kind: "cause", item: id }, `cause-${id}`);
      }
      case "set-cause":
        // "Fair wear and tear" may be written, and is never accepted: the office's pencil has a rubber on it.
        if (d.val === `n:${WEAR}` && causeOpen(g, s, d.id!)) {
          const id = d.id!;
          s.damage[id] = null;
          this.closeSlip();
          this.hush = true;
          this.changed();
          window.setTimeout(() => this.rubOut(id), 80);
          return;
        }
        if (causeOpen(g, s, d.id!)) s.damage[d.id!] = parseParty(d.val);
        this.closeSlip();
        return this.changed();
      case "closing-slot": {
        const q = d.id!;
        const n = Number(d.n);
        if (this.has(`closing:${q}`) || !closingReadable(g, s)) return;
        if (this.canEnterHand(s.closing[q][n] ?? null)) {
          s.closing[q][n] = sketched(s.hand!);
          this.announce(`${this.faceAlt(this.face(s.hand))} entered.`);
          return this.changed();
        }
        return this.openSlip({ kind: "closing", q, n }, `cl-${q}-${n}`);
      }
      case "set-closing": {
        const p = parseParty(d.val);
        const q = g.closing.find((x) => x.id === d.id);
        if (q && !(q.likeness && p?.kind === "named") && !this.has(`closing:${q.id}`) && closingReadable(g, s)) s.closing[q.id][Number(d.n)] = p;
        this.closeSlip();
        return this.changed();
      }
      case "node":
        if (performance.now() < this.suppressClick) return;
        return this.nodeTap(d.id!);
      case "line": {
        const [a, b] = d.id!.split("|");
        return this.openSlip({ kind: "line", a, b }, `reg-${d.id}`);
      }
      case "line-kind":
      case "line-out":
      case "line-by":
      case "line-how":
        return this.editLine(d.action, d.id!, d.val!);
      case "line-erase": {
        const [a, b] = d.id!.split("|");
        const l = findLine(g, s, a, b);
        if (l && eraseLine(s, l)) {
          this.status.C = `Line erased: ${this.person(a)!.name} and ${this.person(b)!.name}.`;
          this.slipReturn = null;
        }
        this.closeSlip();
        return this.changed();
      }
      case "close-slip":
        return this.closeSlip();
      case "tenant": {
        const id = d.id!;
        if (this.has(`forward:${id}`)) return;
        const handOn = this.handTenant();
        const current = this.picked ?? (handOn && !this.has(`forward:${handOn}`) ? handOn : null);
        this.picked = current === id ? null : id;
        if (current === id && handOn === id) s.hand = null;
        this.status.D = undefined;
        return this.render();
      }
      case "place": {
        const handOn = this.handTenant();
        const pid = this.picked ?? (handOn && !this.has(`forward:${handOn}`) ? handOn : null);
        if (!pid || this.has(`forward:${pid}`)) return;
        const letter = d.id || null;
        if (letter && !freeLetters(g, s).includes(letter)) return;
        s.household[pid] = letter;
        this.status.D = letter ? `${this.person(pid)!.name} put in household ${letter}.` : `${this.person(pid)!.name} back in the tray.`;
        this.picked = null;
        if (handOn === pid) s.hand = null;
        this.changed();
        this.host.querySelector<HTMLElement>(`[data-key="chip-${pid}"]`)?.focus({ preventScroll: true });
        return;
      }
      case "reset":
        return this.openSlip({ kind: "reset" }, "reset");
      case "reset-confirm": {
        const fresh = newState(g);
        Object.assign(s, fresh);
        this.slipReturn = null;
        this.closeSlip();
        this.tab = "A";
        this.letter = true;
        this.scroll = {};
        this.status = {};
        this.pending = null;
        this.picked = null;
        this.onReset();
        this.hush = true;
        this.announce("File voided.");
        return this.changed();
      }
    }
  }

  private editLine(action: string, id: string, val: string): void {
    const [a, b] = id.split("|");
    const l = findLine(this.game, this.state, a, b);
    if (!l || this.has(lineKey(l))) return;
    const complete = (x: Line): boolean => !!x.kind && (x.ended === false || (x.ended === true && !!x.by && x.how !== null));
    const before = complete(l);
    if (action === "line-kind") l.kind = val;
    if (action === "line-out") {
      l.ended = val === "ended";
      if (!l.ended) {
        l.by = null;
        l.how = null;
      }
    }
    if (action === "line-by") l.by = val;
    if (action === "line-how") l.how = Number(val);
    this.changed();
    // Fill the last blank and the slip is done.
    if (!before && complete(l)) this.closeSlip();
    else if (action === "line-out" && l.ended) this.dialog.querySelector<HTMLElement>(`[data-action="line-by"]`)?.focus();
  }
}
