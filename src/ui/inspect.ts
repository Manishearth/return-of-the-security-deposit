// A face from the scene held up to read: the very painting the scene shows on
// it, flat, upright and large over a dark scrim, fitted to the scene with a
// margin. Tap or click anywhere, or Escape (Enter, Space), puts it down. No
// words of its own. Which faces may be held up, and what of them is out of
// sight, is the viewer's business (SceneViewer.readableAt).

/** The scene's held-up face, over the scene (not the notebook) and under the entry beat. */
export class Inspect {
  /** It was put down (by the player, or by `hide`). */
  onHide: () => void = () => {};

  private el = document.createElement("div");
  private sheet: HTMLCanvasElement | null = null;
  /** A press that began on the scrim while it was up (so the tap that held the face up does not put it down). */
  private pressed: number | null = null;
  /** Where focus was before, to give it back. */
  private before: HTMLElement | null = null;

  constructor(private host: HTMLElement) {
    const el = this.el;
    el.className = "inspect";
    el.hidden = true;
    el.tabIndex = -1;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Held up close");
    host.appendChild(el);
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.pressed = e.pointerId;
    });
    el.addEventListener("pointerup", (e) => {
      if (this.pressed !== e.pointerId) return;
      this.pressed = null;
      this.hide();
    });
    el.addEventListener("pointercancel", () => (this.pressed = null));
    el.addEventListener("contextmenu", (e) => e.preventDefault());
    el.addEventListener("wheel", (e) => e.preventDefault(), { passive: false });
    // Before anything else hears the key (leaving a moment on Escape, walking): it only puts the face down.
    window.addEventListener("keydown", this.onKey, true);
    new ResizeObserver(() => this.fit()).observe(host);
  }

  get showing(): boolean {
    return !this.el.hidden;
  }

  show(canvas: HTMLCanvasElement): void {
    this.sheet?.remove();
    this.sheet = canvas;
    canvas.className = "inspect-sheet";
    canvas.setAttribute("aria-hidden", "true");
    this.el.appendChild(canvas);
    this.pressed = null;
    if (!this.showing) {
      const active = document.activeElement;
      this.before = active instanceof HTMLElement ? active : null;
    }
    this.el.hidden = false;
    this.fit();
    this.el.focus({ preventScroll: true });
  }

  hide(): void {
    if (!this.showing) return;
    this.el.hidden = true;
    this.sheet?.remove();
    this.sheet = null;
    this.pressed = null;
    if (this.el.contains(document.activeElement) || document.activeElement === document.body) this.before?.focus({ preventScroll: true });
    this.before = null;
    this.onHide();
  }

  /** The sheet as large as fits the scene, a margin all round. */
  private fit(): void {
    const c = this.sheet;
    if (!c || !this.showing) return;
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    const margin = Math.max(16, Math.min(w, h) * 0.06);
    const k = Math.min((w - 2 * margin) / c.width, (h - 2 * margin) / c.height);
    c.style.width = `${Math.max(1, c.width * k)}px`;
    c.style.height = `${Math.max(1, c.height * k)}px`;
  }

  private onKey = (e: KeyboardEvent): void => {
    if (!this.showing) return;
    if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) this.hide();
    }
  };
}
