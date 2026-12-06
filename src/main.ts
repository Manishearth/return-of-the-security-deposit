import "./style.css";
import { loadCast } from "./art/cast";
import { deposit, plan } from "./game/deposit";
import { growAt, growPoint } from "./game/enlarge";
import { SAID } from "./game/said";
import { access, chapterOf, enter, find, heldUnderCover, houseScene, itemNo, items, newState, nextItem, progress, restore, serialize } from "./game/state";
import { built, EYE_HEIGHT, type Id, type Moment, type Scene, type Vec3 } from "./game/types";
import { POSES } from "./viewer/skeleton";
import { Beat } from "./ui/beat";
import { Finale } from "./ui/finale";
import { Inspect } from "./ui/inspect";
import { Intro } from "./ui/intro";
import { Notebook } from "./ui/notebook";
import { Watch } from "./ui/watch";
import { SceneViewer, type Place, type Pose } from "./viewer/SceneViewer";

/** The file on this device. Its format version is inside it (`v`, see serialize and restore), not in the key. */
const SAVE = "deposit.file";
/** Keys earlier builds saved under, newest first: read once, rewritten under SAVE in the current format, then removed. */
const OLD_SAVES = ["deposit.file.v7", "deposit.file.v6"];
/** Where the player stands in the house, so a reload puts them back there. */
const WHERE = "deposit.where.v1";
/** Set once the replies of Schedule F have been shown: the ending plays once, and after that the post is in the file. */
const POST = "deposit.post.v1";

const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = `<main id="scene" aria-label="Scene"></main><aside id="notebook" aria-label="Inspection file"></aside>`;

const game = deposit;
const house = game.house;

const load = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    // Storage can be unavailable (private modes); the file then lasts for the session only.
    return null;
  }
};
const store = (key: string, value: string | null): void => {
  if (key === SAVE && new URLSearchParams(location.search).has("admin")) return;
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // See above.
  }
};

const query = new URLSearchParams(location.search);
/**
 * `?admin`: every moment is open from the start, as if each had been reached and seen, and the epilogue and Schedule E
 * are open without Schedule A or B confirmed (State.waived). The file on this device is read but never written, so a
 * real save is left as it was.
 */
const ADMIN = query.has("admin");
// `?still`: while developing, the page stays as it is when the source changes (reload by hand to pick changes up).
if (query.has("still") && import.meta.hot) {
  const hold = (): Promise<void> => new Promise(() => {});
  import.meta.hot.on("vite:beforeFullReload", hold);
  import.meta.hot.on("vite:beforeUpdate", hold);
}

const saved = restore(game, load(SAVE));
const oldKey = saved ? undefined : OLD_SAVES.find((k) => load(k) !== null);
const old = oldKey ? restore(game, load(oldKey)) : null;
const state = saved ?? old ?? newState(game);
// An older file that reads cleanly is carried over; one that does not is left where it was, untouched.
if (old && !ADMIN) {
  store(SAVE, serialize(old));
  if (load(SAVE) !== null) for (const k of OLD_SAVES) store(k, null);
}
if (ADMIN) {
  state.waived = true;
  for (const item of items(game)) {
    if (!built(item)) continue;
    state.viewed.add(item.id);
    state.found.add(item.id);
  }
}

const sceneHost = app.querySelector<HTMLElement>("#scene")!;
const viewer = new SceneViewer(sceneHost);
const beat = new Beat(sceneHost);
// Wordless sound in the dark beat of three moments (src/audio). `?sound=0` turns it off, and then nothing of it loads.
if (query.get("sound") !== "0") import("./audio/play").then((a) => a.attach(beat)).catch(() => {});
// The Tenanto Mori comes out when the next damage to inspect is near, and is used on touching it.
const watch = new Watch(sceneHost, query.get("sound") !== "0");
window.setInterval(() => watch.near(state.current === null && !beat.running ? viewer.markDistance() : null), 120);
const notebook = new Notebook(app.querySelector<HTMLElement>("#notebook")!, game, state);

const momentOf = (id: Id): Moment | undefined => items(game).find((i): i is Moment => i.id === id && built(i));

/** Where to stand on going back to the house. */
let back: Pose | null = null;

function savedPose(): Pose | null {
  try {
    const p = JSON.parse(load(WHERE) ?? "null") as Pose | null;
    if (p && [p.x, p.z, p.foot, p.yaw, p.pitch, p.eye].every((v) => typeof v === "number" && Number.isFinite(v))) return p;
  } catch {
    // Unreadable: start on the pavement.
  }
  return null;
}

const asPlace = (p: Pose): Place => ({ x: p.x, z: p.z, foot: p.foot, yaw: p.yaw, pitch: p.pitch, eye: p.eye, exact: true });

/**
 * The inspector's tags on the damage seen, each with its number on the schedule, and a glow on the damage not yet seen
 * that can be opened now. (The house's built scene is kept between visits, so this is set afresh rather than built in.)
 */
function markHouse(): void {
  const tagged = new Map<Id, string>();
  const glowing = new Set<Id>();
  for (const item of items(game)) {
    if (state.viewed.has(item.id)) tagged.set(item.id, itemNo(game, item.id));
    else if (access(game, state, item.id) === "open") glowing.add(item.id);
  }
  viewer.mark(tagged, glowing);
}

/** The house stage on show (or last shown), to tell when the gating has moved on under the player's feet. */
let shownHouse: Scene | null = null;

/** The house as the gating stands now: a different Scene object per stage, so stuck doors come and go. */
function showHouse(at: Pose | null): void {
  markHouse();
  shownHouse = houseScene(game, state);
  viewer.load(shownHouse, game.faces, at ? asPlace(at) : undefined, true);
  beat.inside(false);
}

/**
 * The gating can move on with no moment in between (Schedule A confirmed opens the basement): if the player is in the
 * house and its stage has changed, show the new one where they stand.
 */
function restage(): void {
  if (state.current !== null || beat.running || houseScene(game, state) === shownHouse) return;
  showHouse(viewer.pose());
}

/** Say, as the form would, why a piece of damage does not open yet. The slip never names the item. */
function refuse(id: Id): void {
  const n = chapterOf(game, id);
  if (n < 0) return;
  const date = game.chapters[n].date;
  if (heldUnderCover(game, state, id)) {
    beat.refuse({ no: "—", wording: "Under separate cover", date }, "Sealed", "Not to be opened until Schedule A is confirmed.");
    return;
  }
  const next = nextItem(game, state);
  beat.refuse({ no: "—", wording: "Inspect earlier damage first", date }, "Pending",
    `Tags go on in schedule order.${next ? ` No. ${itemNo(game, next.id)} is next.` : ""}`);
}

/** Where a moment entered from the file puts the player: the damage spot's stand, turned to its look (or focus). */
function fromFile(id: Id): Place | undefined {
  const spot = house.spots.find((s) => s.item === id);
  return spot ? { x: spot.stand[0], z: spot.stand[2], foot: spot.stand[1], look: spot.look ?? spot.focus } : undefined;
}

/** Go into an item's moment (from the house, or from the file). */
function go(id: Id, via: "touch" | "file"): void {
  if (beat.running) {
    // A second click on the same button while the slip is coming: straight in.
    if (via === "file" && id === state.current) beat.key();
    return;
  }
  if (id === state.current) return;
  const moment = momentOf(id);
  if (!moment || access(game, state, id) !== "open") {
    if (via === "touch") {
      viewer.rattle(id);
      refuse(id);
    }
    find(state, id);
    notebook.refresh();
    return;
  }
  if (via === "file" && !state.viewed.has(id)) return;
  const spot = house.spots.find((s) => s.item === id);
  const inHouse = state.current === null;
  if (inHouse) {
    back = viewer.pose();
    store(WHERE, JSON.stringify(back));
  }
  // From the house the player arrives where they stood; from the file, where the damage is seen from.
  const here = viewer.pose();
  const from = via === "touch" && inHouse ? here : null;
  const look = spot?.look ?? spot?.focus;
  const place: Place | undefined = from
    ? { x: from.x, z: from.z, foot: from.foot, eye: from.eye, look, yaw: from.yaw }
    : fromFile(id);
  const chapter = game.chapters[chapterOf(game, id)];
  const seen = state.viewed.has(id);
  enter(state, id);
  watch.use();
  notebook.close();
  notebook.refresh();
  viewer.frozen = true;
  void beat
    .enter(id, { no: itemNo(game, id), wording: moment.item, date: chapter.date }, () => {
      viewer.load(moment, game.faces, place);
      beat.inside(true);
    }, seen, SAID[id] ?? [])
    .then(() => {
      viewer.frozen = false;
      if (document.activeElement === document.body || !document.activeElement) beat.focusLeave();
    });
}

/** Back to the house, where the player stood. */
function leave(): void {
  if (state.current === null || beat.running) return;
  state.current = null;
  viewer.frozen = true;
  void beat
    .exit(() => showHouse(back))
    .then(() => {
      viewer.frozen = false;
      notebook.flipTo("A");
      notebook.refresh();
    });
}

viewer.onTap = (figure) => notebook.select(figure);
// A lettered face tapped up close is held up to read; the viewer stands still until it is put down.
const inspect = new Inspect(sceneHost);
viewer.onInspect = (held) => inspect.show(held.canvas);
viewer.onPutDown = () => inspect.hide();
inspect.onHide = () => viewer.putDown();
viewer.onDamage = (id) => go(id, "touch");
viewer.onNear = (id) => {
  if (state.found.has(id) || state.current !== null) return;
  find(state, id);
  notebook.refresh();
};
notebook.onView = (id) => go(id, "file");
notebook.onReset = () => {
  state.current = null;
  back = null;
  store(WHERE, null);
  showHouse(null);
};
notebook.onChange = (s) => {
  store(SAVE, serialize(s));
  // (What can be opened may have changed with the file, and with it a stuck door.)
  markHouse();
  restage();
  // A voided file starts again from the letter.
  if (begun && !s.flipped) intro.show();
  begun = s.flipped;
  viewer.frozen = intro.showing || beat.running || finale.showing;
  ending();
};

// The opening: the letter in full, before the house.
const intro = new Intro(app, game.title, "Backbeat Properties LLC", game.letter);
let begun = state.flipped;
intro.onBegin = () => {
  viewer.frozen = false;
};
if (!state.flipped) {
  intro.show();
  viewer.frozen = true;
}
beat.onLeave = leave;

// The ending: once every schedule is filed, the file is closed, a week passes and the replies arrive (Schedule F).
// It plays once, for a file finished now or one finished before there was an ending; after that the post can be
// read again from the sheaf of papers under the file's tabs (tab F). `?post` plays it whatever the file's state, for looking at.
const finale = new Finale(app, game);
// The rubber on a refused entry (src/audio/rub). Like the scores, nothing of it loads with `?sound=0`.
if (query.get("sound") !== "0") notebook.onRub = (quick) => void import("./audio/rub").then((a) => a.rub(quick)).catch(() => {});
// The pencil on a new entry and the stamp on a confirmed one (src/audio/desk), on the same terms.
if (query.get("sound") !== "0") {
  notebook.onWrite = () => void import("./audio/desk").then((a) => a.write()).catch(() => {});
  notebook.onStamp = (n) => void import("./audio/desk").then((a) => a.stamp(n)).catch(() => {});
}
notebook.onPost = () => {
  finale.open();
  viewer.frozen = true;
};
finale.onClose = () => {
  viewer.frozen = intro.showing || beat.running;
};
const closed = (): boolean => Object.values(progress(game, state)).every((p) => p.complete);
function ending(): void {
  const done = closed();
  const post = done || query.has("post") ? finale.count : 0;
  if (post !== notebook.post) {
    notebook.post = post;
    notebook.refresh();
  }
  if (!done || load(POST) || finale.showing || intro.showing || beat.running) return;
  // (An admin page never writes the file, and does not use up the ending either.)
  if (!ADMIN) store(POST, "1");
  viewer.frozen = true;
  void finale.play();
}

window.addEventListener("keydown", (e) => {
  if (beat.running) {
    if (beat.key()) e.preventDefault();
    return;
  }
  if (e.key !== "Escape" || state.current === null || document.querySelector("dialog[open]")) return;
  const t = e.target as HTMLElement | null;
  if (t && (t.isContentEditable || ["INPUT", "SELECT", "TEXTAREA"].includes(t.tagName))) return;
  e.preventDefault();
  leave();
});

// Remember where the player stands in the house.
// Inside a moment it is the spot the player will go back to.
const remember = (): void => {
  const at = state.current === null ? viewer.pose() : back;
  if (at) store(WHERE, JSON.stringify(at));
};
setInterval(remember, 2000);
window.addEventListener("pagehide", remember);
document.addEventListener("visibilitychange", remember);

// A new file starts on the pavement; a reload starts where the player last stood in the house.
state.current = null;
showHouse(savedPose());
notebook.refresh();
// The drawn cast loads in the background; the notebook's likenesses switch to it when it arrives.
void loadCast().then(() => notebook.refresh());
if (query.has("post")) {
  viewer.frozen = true;
  void finale.play();
} else ending();

// ---------------------------------------------------------------- hooks for checks and snapshots
// Used from the console and by scripts/shots.mjs (docs/tools.md). None of them touches the file or the state of play.

/** The scene of a moment id, or the present-day house for "house". */
const sceneOf = (id: Id | "house"): (Scene & { id: Id }) | undefined =>
  id === "house" ? { ...houseScene(game, state), id: "house" } : momentOf(id);

/**
 * Test hook: show a moment (or "house") straight away, with no beat and no change to the file, the player placed as
 * entering it from the file would place them (the house: at its start). The view stays still (frozen) until `go` or
 * `leave`. Returns false for an id with no scene.
 */
function show(id: Id | "house"): boolean {
  const scene = id === "house" ? houseScene(game, state) : momentOf(id);
  if (!scene) return false;
  notebook.close();
  if (id === "house") markHouse();
  viewer.load(scene, game.faces, id === "house" ? undefined : fromFile(id), id === "house");
  beat.inside(id !== "house");
  viewer.frozen = true;
  return true;
}

/**
 * Test hook: put the eye at `position` looking at `lookAt`, exactly (see SceneViewer.lookFrom). In plan metres, as
 * authored in src/game, unless `world`: the position grows with the house (growPoint) and the point looked at moves
 * with whatever loose thing of the scene shown it is on (growAt), so a plan point on a figure stays on it.
 */
function lookFrom(position: Vec3, lookAt: Vec3, world = false, id: Id | "house" = state.current ?? "house"): void {
  if (world) viewer.lookFrom(position, lookAt);
  else viewer.lookFrom(growPoint(position), id === "house" ? growPoint(lookAt) : growAt(id, lookAt));
}

const r2 = (v: number): number => Math.round(v * 100) / 100;
const v3 = (p: Vec3 | undefined): string => (p ? p.map(r2).join(", ") : "");

/**
 * What a scene holds, for checking art against the source (default: the moment on show, else the house): its
 * figures (plan and world positions, heading, the keys its pose sets in src/viewer/poses), the props that carry
 * words, marks, decals or damage, its vantages, the damage spot it is entered from, and the overheard lines.
 * Positions are plan metres as authored in src/game, with world (as built, src/game/enlarge.ts) alongside.
 */
function debug(id: Id | "house" = state.current ?? "house") {
  const scene = sceneOf(id);
  if (!scene) throw new Error(`No scene "${id}"`);
  const planScene: Scene | undefined = id === "house" ? plan.house.scene : plan.chapters.flatMap((c) => c.items).find((i): i is Moment => i.id === id && built(i));
  const planFigure = new Map(planScene?.figures.map((f) => [f.id, f]) ?? []);
  const planProp = new Map(planScene?.props.map((p) => [p.id, p]) ?? []);
  const planVantage = new Map(planScene?.vantages.map((v) => [v.id, v]) ?? []);
  const figures = scene.figures.map((f) => ({
    id: f.id,
    face: f.face,
    plan: v3(planFigure.get(f.id)?.position),
    world: v3(f.position),
    facing: f.facing,
    sitting: !!f.sitting,
    pose: Object.keys(POSES[id]?.[f.id] ?? {}).join(" "),
  }));
  const props = scene.props
    .filter((p) => p.text || p.mark || p.decal || p.damage || p.paper || p.cells || p.print)
    .map((p) => ({
      id: p.id,
      plan: v3(planProp.get(p.id)?.position),
      world: v3(p.position),
      size: v3(p.size),
      text: p.text ?? p.cells?.join(" | ") ?? "",
      mark: p.mark ?? p.decal?.name ?? p.paper ?? (p.print ? Object.values(p.print).join(" ") : ""),
      damage: p.damage ?? "",
    }));
  const vantages = scene.vantages.map((v) => ({
    id: v.id,
    plan: v3(planVantage.get(v.id)?.position),
    planLookAt: v3(planVantage.get(v.id)?.lookAt),
    world: v3(v.position),
    lookAt: v3(v.lookAt),
    eye: v.eye ?? EYE_HEIGHT,
    start: v.id === scene.start,
  }));
  const s = house.spots.find((d) => d.item === id);
  const p = plan.house.spots.find((d) => d.item === id);
  const spot = s && { plan: { stand: v3(p?.stand), look: v3(p?.look ?? p?.focus) }, world: { stand: v3(s.stand), look: v3(s.look ?? s.focus) } };
  const out = { id, figures, props, vantages, spot: spot ?? null, said: SAID[id] ?? [] };
  console.log(`Scene ${id}`);
  console.table(figures);
  console.table(props);
  console.table(vantages);
  if (spot) console.table(spot);
  if (out.said.length) console.log(out.said.join("\n"));
  return out;
}

// For checking performance and play by hand, and the snapshot hooks above.
(window as unknown as { deposit: unknown }).deposit = { viewer, state, go, leave, game, show, lookFrom, debug };
