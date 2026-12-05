import * as THREE from "three";
import { drawnHead, drawnSides, headCrop, loadCast } from "../art/cast";
import { CAST_PPM } from "../art/castData";
import { PAPER_SHEETS } from "../art/paperSheets";
import { drawSticker } from "../art/stickers";
import { grow, growPoint } from "../game/enlarge";
import { painted } from "../game/reach";
import {
  EYE_HEIGHT,
  ceilingRects,
  floorRects,
  type Face,
  type Figure,
  type Id,
  type Opening,
  type Prop,
  type Room,
  type Scene,
  type Vantage,
  type Vec3,
} from "../game/types";
import { CardBuilder, Kit } from "./card";
import { decalMesh, markReady, marksOn, stickerMaterial, stickerMesh, stickerOf, whenMarkReady, type StickerSpot } from "./decals";
import { buildFigure, replacedByFigure } from "./figures";
import { motes } from "./motes";
import { lookFor, readSwitches, type Look, type Quality } from "./looks";
import { CardPass } from "./post";
import { Shaper } from "./shapes";
import type { Part } from "./shapes/model";
import { paintedDetail } from "./surfaces";
import { shellOf } from "./shell";
import { DOOR_HEIGHT, HEAD, WALL_THICKNESS, Walkways, type Spot } from "./walk";

const TAP_SLOP = { mouse: 6, touch: 12 }; // px of movement before a press counts as a drag
/** The sun's target: the middle of the site, as built (src/game/enlarge.ts). */
const SUN_AT = growPoint([4, 0, 2]);
const LANDSCAPE_FOV = 62; // vertical degrees
// The file takes a column of the window, so the scene is often near square: at a fixed vertical angle that is under
// 70 degrees across, and every room feels like a corridor. Hold the width of the view instead, and let the height follow.
const MIN_HORIZONTAL_FOV = 88;
const MAX_FOV = 90; // vertical; beyond this floors stretch
const DEG = Math.PI / 180;
const OUTSIDE = { day: "#bcd9ee", night: "#141b30", none: "#efe6d6", grey: "#c3c6c8" };

const CROUCH_EYE = 0.8;
const WALK_SPEED = 2.6; // m/s: a brisk walk; real walking pace (1.4) feels sluggish on a screen
const SPRINT_SPEED = 4.4; // with Shift held
const CROUCH_SPEED = 1.2;
/** Climbing a ladder goes at this fraction of the walking speed, along the ladder: hand over hand, about a rung a beat. */
const CLIMB_SPEED = 0.45;
const TURN_SPEED = 130 * DEG; // per second, arrow keys
const PITCH_SPEED = 60 * DEG;
const PITCH_LIMIT = 1.2;
const MOUSE_LOOK = 0.0045; // radians per pixel of a right drag
const STEER_LOOK = 0.0036; // radians per pixel of mouse travel while walking by keys
const STEER_TURN = 170 * DEG; // per second, with the mouse at the side of the scene while walking
const MAX_DT = 0.1; // a long frame (or a tab coming back) moves no further than this
const ARRIVED = 0.05;
// Draw order among opaque things: the house (0), then the figures over it.
const FIGURE_ORDER = 6;

/** Damage is within reach at this distance from the eye, in plan, and this far above or below it. */
const REACH = 2.6;
const REACH_UP = 1.9;
const REACH_DOWN = 2.1;
/** A tap on damage further than this from the eye walks towards it instead. */
const TOUCH = 3.2;
/** Damage within reach and this close to the middle of the view is what Enter touches. */
const AIM = 50 * DEG;
const RATTLE_SECONDS = 0.45;
/** Unseen damage that can be opened glows when the eye is within this many metres of it (a few paces)... */
const GLOW_RADIUS = 4;
/** ...fading in over this last stretch of the approach, so it does not pop. */
const GLOW_FADE = 0.75;
/** The glow's width in metres, from the size of the damage, but never less (a drill hole must show on a phone) nor more. */
const GLOW_MIN = 0.3;
const GLOW_MAX = 1.2;
/**
 * The glow is dust: this many motes drifting down in front of the damage, as if it were still settling, each catching
 * the light a little. They hang still with reduced motion.
 */
const DUST_MOTES = 20;
/** A mote's width in metres, smallest and largest. */
const DUST_SIZE = [0.015, 0.04];
/** How fast a mote sinks, metres a second, slowest and fastest. */
const DUST_FALL = [0.025, 0.07];
/** Motes hang this far in front of the damage, towards the eye (nearest and furthest), so its wall does not cut them. */
const DUST_LIFT = [0.04, 0.22];
const DUST_COLOR = "#ffe9b8";
/** A faint warmth behind the motes, so they read on a pale wall: its opacity at most. */
const DUST_HAZE = 0.16;
/** A tag carries its number only if its face is at least this wide and tall, in metres (its string does not). */
const TAG_FACE = 0.03;
/**
 * Lettering is held up to read only this close, metres from the eye to the spot tapped (in the world as built; props
 * keep their real size). The game's own data has no per-prop reading distance; the solver's facts read at the counter,
 * the table's edge or in front of a poster (all well inside this), and "seen, not read" from a doorway or the ground
 * (all beyond it).
 */
const READ = 2.5;
/** ...and only a face turned no further than this from the eye: edge-on lettering stays unread. */
const EDGE_ON = 70 * DEG;
/** The mask of what is out of sight on a face held up: pixels along its longer side. */
const MASK = 256;
/** Sight lines along the longer side of a face held up, to cut-out people (which hit only where they are drawn). */
const CARD_SAMPLES = 24;

/** Physical keys (KeyboardEvent.code) the viewer holds down. */
const HELD = new Set([
  "KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown",
]);

const reducedMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Where to put the player when a scene loads. */
export interface Place {
  x: number;
  z: number;
  foot: number;
  /** Look this way... */
  yaw?: number;
  pitch?: number;
  /** ...or at this point. */
  look?: Vec3;
  /** Crouched or standing. */
  eye?: number;
  /** Exactly here (a return to a spot the player stood on), or the nearest clear spot (arriving in a moment). */
  exact?: boolean;
}

/** Where the player is. */
export interface Pose {
  x: number;
  z: number;
  foot: number;
  yaw: number;
  pitch: number;
  eye: number;
}

interface Built {
  group: THREE.Group;
  ways: Walkways;
  /** Meshes that are part of each damage item, and the tag of each (the label and its string). */
  damage: Map<Id, THREE.Mesh[]>;
  tags: Map<Id, THREE.Mesh[]>;
  lights: THREE.Light[];
  /** Built in the card look (its materials, layers and dressing). */
  card: boolean;
  /** Sticker quads (they take no taps; a tap that lands on one holds it up to read). */
  stickers: THREE.Mesh[];
}

/** A face held up to read: as it is drawn in the scene, larger, with what is out of sight from here cut away. */
export interface Held {
  canvas: HTMLCanvasElement;
}

/** What a lettered prop's mesh carries (userData.letter): which of its box faces are lettered, and their painting. */
interface Lettered {
  faces: number[];
  /** The face's painting at `perMetre` canvas pixels a metre, drawn as the scene's is. */
  paint: (perMetre: number) => HTMLCanvasElement;
}

/** A face a tap could hold up: its top-left corner and its right and down edges in the world, and its painting. */
interface Readable {
  mesh: THREE.Mesh;
  corner: THREE.Vector3;
  right: THREE.Vector3;
  down: THREE.Vector3;
  paint: (perMetre: number) => HTMLCanvasElement;
}

const QUALITIES: Quality[] = ["low", "med", "high"];

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_PLANE = new THREE.PlaneGeometry(1, 1);

/**
 * Grey-box 3D view of one scene: a frozen moment, or the empty house. The
 * player walks (WASD or arrows, or tap the floor), drags to look, crouches
 * (C, Ctrl or the on-screen button), taps a figure to report it, and
 * touches damage (tap it, or Enter when it is within reach and in view).
 * Figures are flat cards at fixed facings. Words exist only as lettering on
 * props. Knows nothing about the notebook or the order of moments.
 */
export class SceneViewer {
  /** A tap landed on a figure, or (null) on anything else. */
  onTap: (figure: Figure | null) => void = () => {};
  /** The player touched a damage item. */
  onDamage: (item: Id) => void = () => {};
  /** A tap held a lettered face up to read (the viewer is still until `putDown`). */
  onInspect: (held: Held) => void = () => {};
  /** What was held up is put down (a scene change, or `putDown`). */
  onPutDown: () => void = () => {};
  /** A damage item came within reach and into sight (repeats are fine). */
  onNear: (item: Id) => void = () => {};
  /** The damage Enter would touch changed. */
  onTarget: (item: Id | null) => void = () => {};

  private renderer = new THREE.WebGLRenderer({ antialias: true });
  private camera = new THREE.PerspectiveCamera(LANDSCAPE_FOV, 1, 0.05, grow(120));
  private world = new THREE.Scene();
  private content = new THREE.Group();
  private hemi = new THREE.HemisphereLight("#fff7ea", "#b8ab99", 2.4);
  private sun = new THREE.DirectionalLight("#ffffff", 1.1);
  private target = new THREE.Mesh(
    new THREE.RingGeometry(0.12, 0.17, 32),
    new THREE.MeshBasicMaterial({ color: "#c2552d", transparent: true, opacity: 0.7, depthTest: false }),
  );
  private raycaster = new THREE.Raycaster();
  private scene: Scene | null = null;
  private built: Built | null = null;
  private cache = new Map<Scene, Built>();
  private keep = new Set<Scene>();
  private materials = new Map<string, THREE.MeshLambertMaterial>();
  private ways: Walkways | null = null;
  /** Where the player stands: plan position and the height of the floor under them. */
  private at: Spot = { x: 0, z: 0, foot: 0 };
  /** Floor height the camera is easing towards `at.foot` from (stairs, stepping off a landing). */
  private shownFoot = 0;
  private eye = EYE_HEIGHT;
  private eyeGoal = EYE_HEIGHT;
  private yaw = 0;
  private pitch = 0;
  /** Tap-to-walk destination, in plan. */
  private walkTo: { x: number; z: number; ladder?: number; s?: number } | null = null;
  private keys = new Set<string>();
  /** Ctrl toggles crouch only when released without another key, so shortcuts like Ctrl+R do not crouch. */
  private ctrlAlone = false;
  private press: { id: number; x: number; y: number; dragged: boolean; look: boolean; slop: number } | null = null;
  private clock = new THREE.Clock();
  private crouchButton: HTMLButtonElement;
  /** Damage within reach and in sight, refreshed a few times a second; the one Enter touches. */
  private inReach = new Set<Id>();
  private aimed: Id | null = null;
  private lastReach = 0;
  private rattles = new Map<Id, number>();
  private hover = { x: 0, y: 0, due: false };
  /** Damage that never responds: no glint, no pointer, no touch. */
  inert = new Set<Id>();
  /** Damage the inspector has tagged, with the number on each tag. A scene's other tags are not there. */
  private tagged = new Map<Id, string>();
  /** Damage that glows when the player is near: it can be opened and has not been seen. */
  private glowing = new Set<Id>();
  /** The glows of the scene shown, one per glowing item in it. */
  private halos = new THREE.Group();

  /** Which damage carries its tag (and the number on it), and which glows; applied now and to every scene loaded. */
  mark(tagged: Map<Id, string>, glowing: Set<Id>): void {
    this.tagged = new Map(tagged);
    this.glowing = new Set(glowing);
    this.applyMarks();
  }
  /** Input is ignored (a scene change is under way); freezing lets go of a captured pointer. */
  get frozen(): boolean {
    return this.isFrozen || this.holding;
  }
  set frozen(v: boolean) {
    this.isFrozen = v;
    if (v) this.putDown();
  }
  private isFrozen = false;
  /** Something is held up to read: no walking, turning or tapping until it is put down. */
  private holding = false;

  /** Put down what is held up to read, if anything. */
  putDown(): void {
    if (!this.holding) return;
    this.holding = false;
    this.onPutDown();
  }
  /** The mouse is over the scene. */
  private over = false;
  /** Shift is down: walking by keys becomes a run. */
  private shift = false;
  /** Mouse travel not yet turned into looking: it is eased in over a few frames. */
  private steer = { x: 0, y: 0 };
  /** Where the mouse was last seen, anywhere on the page. */
  private mouseX = 0;
  /** The mouse has moved over the scene since walking by keys began (so a mouse merely left at one side turns nothing). */
  private engaged = false;
  /** Frame time, smoothed, in milliseconds (for checking performance). */
  frameMs = 0;
  /** Time between shown frames, smoothed, in milliseconds (what the quality level is chosen from). */
  intervalMs = 0;
  /** The look's switches, from the URL: `?look=plain|card`, `?line=0`, `?rim=0`, `?shape=0`, `?q=low|med|high`. */
  readonly switches = readSwitches();
  /** Quality level of the card look (chosen from measured frame time unless `?q=` forces it). */
  quality: Quality;
  private kit: Kit | null = null;
  private pass: CardPass | null = null;
  private look: Look | null = null;
  private slow = 0;
  private settle = 0;

  constructor(private host: HTMLElement) {
    this.quality = this.switches.quality ?? (matchMedia("(any-pointer: coarse)").matches ? "med" : "high");
    if (this.switches.look === "card") {
      // Painted surface tiles at the size the starting quality can afford (a phone gets the 512 px copies).
      paintedDetail(this.quality);
      this.kit = new Kit();
      this.pass = new CardPass();
      this.pass.uniforms.uLine.value = this.switches.line ? 1 : 0;
      this.raycaster.layers.enable(1);
      this.target.layers.set(1);
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.shadowMap.autoUpdate = false;
      this.sun.shadow.mapSize.set(2048, 2048);
      this.sun.shadow.bias = -0.0004;
      this.sun.shadow.normalBias = 0.03;
      // Round the whole site, as built (src/game/enlarge.ts).
      const c = this.sun.shadow.camera;
      c.left = c.bottom = -grow(24);
      c.right = c.top = grow(24);
      c.near = 1;
      c.far = grow(90);
      this.sun.target.position.set(...SUN_AT);
      this.world.add(this.sun.target);
    }
    this.sun.position.set(3, 6, 2);
    this.target.rotation.x = -Math.PI / 2;
    this.target.renderOrder = 11;
    this.target.visible = false;
    this.world.add(this.hemi, this.sun, this.content, this.target, this.halos);
    this.camera.rotation.order = "YXZ";

    this.renderer.setPixelRatio(this.pixelRatio());
    const canvas = this.renderer.domElement;
    canvas.style.touchAction = "none";
    canvas.style.display = "block";
    canvas.tabIndex = 0;
    canvas.setAttribute(
      "aria-label",
      "Scene. Click to look with the mouse (Escape lets go), or drag to look; W A S D walk and sidestep, the arrow keys walk and turn; C crouches; a click while looking touches what is under the cross; Enter touches damage within reach.",
    );
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    host.appendChild(canvas);
    this.crouchButton = this.makeCrouchButton();
    host.appendChild(this.crouchButton);

    canvas.addEventListener("pointerdown", this.onDown);
    canvas.addEventListener("pointermove", this.onMove);
    canvas.addEventListener("pointerup", this.onUp);
    canvas.addEventListener("pointercancel", (e) => {
      if (this.press?.id === e.pointerId) this.press = null;
    });
    canvas.addEventListener("pointerleave", () => {
      canvas.style.cursor = "";
      this.over = false;
    });
    canvas.addEventListener("pointerenter", (e) => (this.over = e.pointerType === "mouse"));
    canvas.addEventListener("pointermove", (e) => (this.over = e.pointerType === "mouse"), { passive: true });
    // Mouse look without capture: the free mouse steers while walking by keys; a right drag looks while standing.
    document.addEventListener("mousemove", this.onSteer);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    // Keys are heard page-wide (so walking works before the scene is clicked) but never taken from a form control.
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.shift = false;
    });
    document.addEventListener("visibilitychange", () => {
      this.keys.clear();
      this.clock.getDelta(); // drop the time spent hidden
    });
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  /**
   * Show a scene with the player at `place` (or the scene's start). A scene
   * loaded with `keep` stays built while others are shown, so going back to
   * it is instant.
   */
  load(scene: Scene, faces: Face[], place?: Place, keep = false): void {
    this.putDown();
    if (keep) this.keep.add(scene);
    const old = this.scene;
    if (old && old !== scene && !this.keep.has(old)) {
      const b = this.cache.get(old);
      if (b) this.dispose(b);
      this.cache.delete(old);
    }
    this.content.clear();
    let built = this.cache.get(scene);
    if (!built) {
      built = this.build(scene, faces);
      this.cache.set(scene, built);
    }
    this.scene = scene;
    this.built = built;
    this.ways = built.ways;
    this.content.add(built.group);
    this.applyMarks();
    if (this.kit) {
      this.applyLook(lookFor(scene));
    } else {
      this.world.background = new THREE.Color(OUTSIDE[scene.outside ?? "none"]);
      const grey = scene.outside === "grey";
      this.hemi.color.set(grey ? "#eef0f2" : "#fff7ea");
      this.hemi.groundColor.set(grey ? "#a8a59e" : "#b8ab99");
      this.hemi.intensity = grey ? 2.3 : 2.4;
      this.sun.intensity = grey ? 0.45 : 1.1;
    }
    this.rattles.clear();
    this.inReach.clear();
    this.setAimed(null);
    this.walkTo = null;
    this.keys.clear();
    this.press = null;
    this.placePlayer(place);
  }

  /**
   * For snapshots and checks (scripts/shots.mjs): put the eye exactly at `position` (world metres), looking at
   * `lookAt`, with no clear-spot search, no pitch limit and no easing. Works on any floor, the roof or the basement:
   * the eye stays standing height above a foot under it, and nothing moves it until the player walks.
   */
  lookFrom(position: Vec3, lookAt: Vec3): void {
    this.walkTo = null;
    this.keys.clear();
    this.eye = this.eyeGoal = EYE_HEIGHT;
    this.at = { x: position[0], z: position[2], foot: position[1] - EYE_HEIGHT };
    this.shownFoot = this.at.foot;
    ({ yaw: this.yaw, pitch: this.pitch } = aim(new THREE.Vector3(...position), lookAt));
    this.syncCrouchButton();
    this.camera.position.set(...position);
  }

  /** For snapshots (scripts/shots.mjs): draw one frame now and return the scene as a PNG data URL (no page UI). */
  capture(): string {
    this.frame(0);
    return this.renderer.domElement.toDataURL("image/png");
  }

  /** Where the player is now. */
  pose(): Pose {
    return { x: this.at.x, z: this.at.z, foot: this.at.foot, yaw: this.yaw, pitch: this.pitch, eye: this.eyeGoal };
  }

  /** Shake a damage item that will not open yet. */
  rattle(item: Id): void {
    this.rattles.set(item, performance.now());
  }

  /** Touch the damage Enter would touch, if any. */
  touchAimed(): boolean {
    if (!this.aimed || this.frozen) return false;
    this.onDamage(this.aimed);
    return true;
  }

  /**
   * Show the tags of the damage seen, each with its number, and hide the rest (a hidden tag takes no taps either); set a
   * glow on each glowing item of the scene shown, at its focus, as wide as the damage (within GLOW_MIN and GLOW_MAX).
   */
  /** How far the eye is from the nearest glowing damage of the scene shown, in metres (null when nothing glows). */
  markDistance(): number | null {
    let best: number | null = null;
    for (const o of this.halos.children) {
      const d = this.camera.position.distanceTo(o.userData.focus as THREE.Vector3);
      if (best === null || d < best) best = d;
    }
    return best;
  }

  private applyMarks(): void {
    const b = this.built;
    if (!b) return;
    for (const [item, parts] of b.tags) {
      const no = this.tagged.get(item);
      for (const mesh of parts) {
        mesh.visible = no !== undefined;
        mesh.raycast = no !== undefined ? THREE.Mesh.prototype.raycast : () => {};
        if (no !== undefined) (mesh.userData.number as ((no: string) => void) | undefined)?.(no);
      }
    }
    this.halos.traverse((o) => (o as THREE.Sprite).isSprite && (o as THREE.Sprite).material.dispose());
    this.halos.clear();
    for (const d of this.scene?.damage ?? []) {
      if (!this.glowing.has(d.item) || this.inert.has(d.item)) continue;
      const tags = new Set(b.tags.get(d.item) ?? []);
      const box = new THREE.Box3();
      for (const m of b.damage.get(d.item) ?? []) {
        if (tags.has(m) || !m.visible || (m.material as THREE.Material).visible === false) continue;
        box.expandByObject(m);
      }
      const size = box.isEmpty() ? 0 : Math.max(...box.getSize(new THREE.Vector3()).toArray());
      const dust = new THREE.Group();
      dust.userData = { item: d.item, focus: new THREE.Vector3(...d.focus), width: THREE.MathUtils.clamp(size * 0.9, GLOW_MIN, GLOW_MAX) };
      // The haze first, then the motes: each mote has its own place across, height to fall from, depth, pace and twinkle.
      for (let i = 0; i <= DUST_MOTES; i++) {
        const mote = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTexture(), color: DUST_COLOR, transparent: true, depthWrite: false, opacity: 0 }));
        const r = (k: number): number => { const x = Math.sin((i + 1) * 127.1 + k * 311.7 + d.focus[0] * 13.7) * 43758.5453; return x - Math.floor(x); };
        mote.userData = i === 0 ? { haze: true } : { across: r(1) * 2 - 1, phase: r(2), depth: r(3), pace: r(4), size: r(5), twinkle: r(6) };
        mote.raycast = () => {};
        mote.renderOrder = 10;
        // Drawn after the ink pass in the card look, so it takes no outline.
        if (this.kit) mote.layers.set(1);
        dust.add(mote);
      }
      this.halos.add(dust);
    }
  }

  // ---------------------------------------------------------------- building

  private material(color: string): THREE.MeshLambertMaterial {
    if (this.kit) return this.kit.mat({ color });
    let m = this.materials.get(color);
    if (!m) {
      m = new THREE.MeshLambertMaterial({ color });
      this.materials.set(color, m);
    }
    return m;
  }

  private build(scene: Scene, faces: Face[]): Built {
    if (this.kit) return this.buildCard(scene, faces, this.kit);
    const group = new THREE.Group();
    const damage = new Map<Id, THREE.Mesh[]>();
    const tags = new Map<Id, THREE.Mesh[]>();
    const stickers: THREE.Mesh[] = [];
    for (const room of scene.rooms) group.add(this.buildRoom(room));
    for (const given of scene.props) {
      // Painted marks are the card look's; the plain look keeps the boxes that stand in for them.
      if (given.decal || replacedByFigure(given)) continue;
      // A sticker is drawn over what it is stuck to, which is drawn as if it had none.
      const stuck = stickerOf(given);
      for (const s of stuck?.spots ?? []) group.add(sticker(s, stickerMaterial(null, s.name, false), stickers));
      if (stuck?.alone) continue;
      const prop = stuck ? { ...given, mark: undefined } : given;
      const mesh = this.buildProp(prop, faces);
      group.add(mesh);
      if (prop.damage) {
        if (!damage.has(prop.damage)) damage.set(prop.damage, []);
        damage.get(prop.damage)!.push(mesh);
        mesh.userData.base = mesh.position.clone();
        if (prop.tag) tags.set(prop.damage, [...(tags.get(prop.damage) ?? []), mesh]);
      }
    }
    for (const figure of scene.figures) {
      const face = faces.find((f) => f.id === figure.face);
      if (!face) throw new Error(`Unknown face "${figure.face}"`);
      group.add(buildFigure(figure, face));
    }
    const lights: THREE.Light[] = [];
    for (const at of scene.lamps ?? []) {
      const l = new THREE.PointLight("#fff4dc", 1.6, 3.5, 1.2);
      l.position.set(...at);
      group.add(l);
      lights.push(l);
    }
    return { group, ways: new Walkways(scene), damage, tags, lights, card: false, stickers };
  }

  /**
   * The same scene as a painted card model: rooms with their trim, roofs and
   * surroundings, plain fixtures merged per material (fewer draw calls), and
   * figures on the layer the ink pass leaves alone. Taps hit what they always
   * hit: walls, floors (userData.floor), walkable tops (userData.walk),
   * figures and damage; decoration takes no taps.
   */
  private buildCard(scene: Scene, faces: Face[], kit: Kit): Built {
    const look = lookFor(scene);
    const card = new CardBuilder(kit, scene, look, this.quality);
    const group = new THREE.Group();
    const damage = new Map<Id, THREE.Mesh[]>();
    const tags = new Map<Id, THREE.Mesh[]>();
    const stickers: THREE.Mesh[] = [];
    for (const room of scene.rooms) card.room(room);
    const keep = (prop: Prop, mesh: THREE.Mesh): void => {
      group.add(mesh);
      if (prop.damage) {
        if (!damage.has(prop.damage)) damage.set(prop.damage, []);
        damage.get(prop.damage)!.push(mesh);
        mesh.userData.base = mesh.position.clone();
        if (prop.tag) tags.set(prop.damage, [...(tags.get(prop.damage) ?? []), mesh]);
      }
    };
    // Props drawn as shapes, strands, or not at all (covered), where shapes are on.
    const shaper = this.switches.shape ? new Shaper(scene.props, this.quality === "low" ? 0.5 : 1) : null;
    for (const given of scene.props) {
      // A sticker is a decal of its own over what it is stuck to, which is drawn as if it had none.
      const stuck = stickerOf(given);
      if (stuck) {
        const outdoor = !card.indoor(...given.position);
        for (const s of stuck.spots) group.add(sticker(s, stickerMaterial(kit, s.name, outdoor), stickers));
        if (stuck.alone) continue;
      }
      const prop = stuck ? { ...given, mark: undefined } : given;
      if (prop.decal) {
        if (marksOn()) keep(prop, decalMesh(prop, kit, !card.indoor(...prop.position)));
        continue;
      }
      // A painted mark in hand: its stand-in is not built. Otherwise it is drawn until the mark arrives.
      if (prop.standIn && markReady(prop.standIn)) continue;
      if (card.skip(prop)) continue;
      if (replacedByFigure(prop)) continue;
      const mesh = this.buildProp(prop, faces, card);
      card.under(prop);
      const role = shaper?.role(prop) ?? { kind: "box" };
      if (role.kind !== "box") {
        // The box still takes the taps; what is drawn is the shape.
        if (card.plain(prop)) {
          card.untouched(mesh, prop);
          if (role.kind === "shape") card.shaped(prop, role.parts);
          if (role.kind === "strand") for (const p of role.pieces) card.shaped(p.link, [{ geometry: p.geometry, color: p.link.color ?? "#a89a87", bare: p.bare }], true);
          continue;
        }
        if (role.kind === "shape") dressShape(mesh, prop, role.parts, card);
      }
      if (card.absorb(mesh, prop)) continue;
      mesh.receiveShadow = true;
      keep(prop, mesh);
      if (prop.standIn && marksOn()) whenMarkReady(prop.standIn, () => (mesh.visible = false));
    }
    const figureMaterial = kit.figure(this.switches.rim);
    for (const figure of scene.figures) {
      const face = faces.find((f) => f.id === figure.face);
      if (!face) throw new Error(`Unknown face "${figure.face}"`);
      const g = buildFigure(figure, face, figureMaterial);
      g.traverse((o) => o.layers.set(1));
      g.renderOrder = FIGURE_ORDER;
      card.figure(g);
      group.add(g);
    }
    const lights: THREE.Light[] = [];
    for (const at of scene.lamps ?? []) {
      const l = new THREE.PointLight("#fff4dc", 1.6, 3.5, 1.2);
      l.position.set(...at);
      group.add(l);
      lights.push(l);
    }
    const done = card.finish();
    group.add(...done.meshes);
    if (scene.reach) {
      const dust = motes(scene.reach.walk, look.weather === "night" || look.weather === "fire");
      dust.layers.set(1);
      group.add(dust);
    }
    for (const l of done.lights) {
      group.add(l);
      lights.push(l);
    }
    return { group, ways: new Walkways(scene), damage, tags, lights, card: true, stickers };
  }

  /** Light, sky and grade for a scene in the card look. */
  private applyLook(look: Look): void {
    const kit = this.kit!;
    this.look = look;
    this.world.background = null;
    this.hemi.color.set(look.hemi.sky);
    this.hemi.groundColor.set(look.hemi.ground);
    this.hemi.intensity = look.hemi.intensity;
    this.sun.color.set(look.sun.color);
    this.sun.intensity = look.sun.intensity;
    const from = new THREE.Vector3(...look.sun.from).normalize().multiplyScalar(grow(40));
    this.sun.position.set(SUN_AT[0] + from.x, from.y, SUN_AT[2] + from.z);
    kit.u.lit.value = look.lit;
    kit.u.indoorAmb.value.set(...look.indoor);
    kit.u.outdoorAmb.value.set(...look.outdoor);
    kit.u.figTint.value.set(...look.figures);
    kit.setBackdrop(look.backdrop);
    kit.u.shade.value = look.weather === "night" || look.weather === "fire" ? 0.7 : 1;
    const pass = this.pass!;
    pass.uniforms.uSat.value = look.grade.saturation;
    pass.uniforms.uTint.value.set(look.grade.tint);
    pass.uniforms.uLift.value = look.grade.lift;
    const reach = this.scene?.reach;
    // The same boxes the player's feet are kept near (src/game/reach.ts): the fuzz is where the walking stops.
    pass.setReach(reach ? painted(reach) : null, look.weather === "night" || look.weather === "fire", this.scene ? shellOf(this.scene) : []);
    kit.u.gradeSat.value = look.grade.saturation;
    kit.u.gradeTint.value.set(look.grade.tint);
    kit.u.gradeLift.value = look.grade.lift;
    this.applyQuality();
  }

  /** Shadows and resolution for the current quality level. */
  private applyQuality(): void {
    if (!this.kit) return;
    const look = this.look;
    const shadows = this.quality === "high" && !!look && look.sun.intensity > 0.6;
    if (this.renderer.shadowMap.enabled !== shadows) {
      this.renderer.shadowMap.enabled = shadows;
      for (const m of this.kit.all()) m.needsUpdate = true;
      this.built?.group.traverse((o) => {
        if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) m.needsUpdate = true;
      });
    }
    this.sun.castShadow = shadows;
    this.kit.u.indoorSun.value = shadows ? 1 : 0;
    // The low level (and no ink) skips the full-screen pass; the surfaces grade themselves.
    if (this.pass) {
      this.pass.direct = this.quality === "low" || !this.switches.line;
      this.kit.u.gradeOn.value = this.pass.direct ? 1 : 0;
      this.pass.uniforms.uDiag.value = this.quality === "high" ? 1 : 0;
    }
    this.renderer.shadowMap.needsUpdate = shadows;
    this.resize();
  }

  private pixelRatio(): number {
    const cap = this.kit && this.quality === "low" ? 1.5 : 2;
    return Math.min(window.devicePixelRatio, cap);
  }

  /** Drop a quality level when frames come too slowly for a while (never raised again on its own). */
  private watchFrameRate(dt: number): void {
    if (!this.kit || this.switches.quality) return;
    this.intervalMs += (dt * 1000 - this.intervalMs) * 0.05;
    if (this.settle > 0) {
      this.settle--;
      return;
    }
    this.slow = this.intervalMs > 21 ? this.slow + 1 : 0;
    const i = QUALITIES.indexOf(this.quality);
    if (this.slow > 90 && i > 0) {
      this.quality = QUALITIES[i - 1];
      this.slow = 0;
      this.settle = 60;
      this.applyQuality();
    }
  }

  private dispose(b: Built): void {
    b.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o.geometry !== UNIT_BOX && o.geometry !== UNIT_PLANE) o.geometry.dispose();
      const shared = new Set<THREE.Material>([...this.materials.values(), ...(this.kit?.all() ?? [])]);
      for (const m of [o.material].flat() as THREE.MeshLambertMaterial[]) {
        if (shared.has(m)) continue;
        m.map?.dispose();
        m.dispose();
      }
    });
  }

  private buildRoom(room: Room): THREE.Group {
    const group = new THREE.Group();
    group.position.y = room.y ?? 0;
    const [x0, z0] = room.min;
    const [x1, z1] = room.max;
    const plane = (rect: [number, number, number, number], color: string, y: number, up: boolean): void => {
      const [a0, b0, a1, b1] = rect;
      const mesh = new THREE.Mesh(UNIT_PLANE, this.material(color));
      mesh.scale.set(a1 - a0, b1 - b0, 1);
      mesh.rotation.x = up ? -Math.PI / 2 : Math.PI / 2;
      mesh.position.set((a0 + a1) / 2, y, (b0 + b1) / 2);
      mesh.userData.floor = up; // a tap here walks
      group.add(mesh);
    };
    for (const r of floorRects(room)) plane(r, room.floor ?? "#c9b79c", 0, true);
    if (!room.sky) for (const r of ceilingRects(room)) plane(r, "#efe8dc", room.height, false);

    const wallMat = this.material("#f6f0e4");
    const sides: [Opening["wall"], number, number, number][] = [
      ["n", z0, x0, x1],
      ["s", z1, x0, x1],
      ["w", x0, z0, z1],
      ["e", x1, z0, z1],
    ];
    for (const [wall, fixed, a, b] of sides) {
      if (!(room.walls ?? "nsew").includes(wall)) continue;
      const alongX = wall === "n" || wall === "s";
      const piece = (from: number, to: number, y0: number, y1: number): void => {
        if (to - from < 1e-3 || y1 - y0 < 1e-3) return;
        const mid = (from + to) / 2;
        const mesh = new THREE.Mesh(UNIT_BOX, wallMat);
        mesh.position.set(...((alongX ? [mid, (y0 + y1) / 2, fixed] : [fixed, (y0 + y1) / 2, mid]) as Vec3));
        mesh.scale.set(...((alongX ? [to - from, y1 - y0, WALL_THICKNESS] : [WALL_THICKNESS, y1 - y0, to - from]) as Vec3));
        group.add(mesh);
      };
      const gaps = (room.openings ?? []).filter((o) => o.wall === wall).sort((p, q) => p.from - q.from);
      let cursor = a;
      for (const gap of gaps) {
        piece(cursor, gap.from, 0, room.height);
        piece(gap.from, gap.to, 0, gap.bottom ?? 0);
        piece(gap.from, gap.to, gap.top ?? DOOR_HEIGHT, room.height);
        cursor = gap.to;
      }
      piece(cursor, b, 0, room.height);
    }
    return group;
  }

  /** Lettering and marks go on the two largest opposite faces (or one, if `oneSide`), so a sign reads from either side. */
  private buildProp(prop: Prop, faces: Face[], card?: CardBuilder): THREE.Mesh {
    const color = prop.color ?? "#a89a87";
    let material: THREE.Material | THREE.Material[];
    let letter: Lettered | null = null;
    let numbered: ((no: string) => void) | null = null;
    if (prop.hit) {
      material = new THREE.MeshBasicMaterial({ visible: false });
    } else if (prop.tag) {
      // Its own material, so it can glint.
      const m = new THREE.MeshLambertMaterial({ color, emissive: "#fff2c8", emissiveIntensity: 0.18 });
      card?.patchProp(m, prop.position);
      material = m;
      // The label (not its string) carries the item's number on its two broad faces, painted when it is first shown.
      const [sx, sy, sz] = prop.size;
      const thin = sx <= sy && sx <= sz ? 0 : sy <= sz ? 1 : 2;
      const [w, h] = thin === 0 ? [sz, sy] : thin === 1 ? [sx, sz] : [sx, sy];
      if (Math.min(w, h) >= TAG_FACE) {
        const canvas = document.createElement("canvas");
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        const face = new THREE.MeshLambertMaterial({ map: texture, emissive: "#fff2c8", emissiveIntensity: 0.18 });
        card?.patchProp(face, prop.position, true);
        material = [0, 1, 2, 3, 4, 5].map((i) => (i >> 1 === thin ? face : m));
        let painted = "";
        numbered = (no: string): void => {
          if (no === painted) return;
          painted = no;
          tagFace(canvas, color, w, h, no);
          texture.needsUpdate = true;
        };
      }
    } else if (prop.text || prop.mark || prop.wedding || prop.paper) {
      // Painted paper is drawn on its face alone: its edges and back are left out, so nothing but the ragged sheet shows.
      const plain = prop.paper
        ? card?.hidden() ?? new THREE.MeshBasicMaterial({ visible: false })
        : card ? card.propMaterial(color, prop.position) : this.material(color);
      const [sx, sy, sz] = prop.size;
      const thin = sx <= sy && sx <= sz ? 0 : sy <= sz ? 1 : 2;
      const [w, h] = thin === 0 ? [sz, sy] : thin === 1 ? [sx, sz] : [sx, sy];
      // (With paper, texels outside its ragged edge are discarded, not blended: cheap, and it keeps the ink pass's ids.)
      const painted = new THREE.MeshLambertMaterial({ map: lettering(prop, color, w, h, faces), alphaTest: prop.paper ? 0.5 : 0 });
      card?.patchProp(painted, prop.position, true);
      // BoxGeometry face order: +x, -x, +y, -y, +z, -z.
      const lettered = (i: number): boolean => i >> 1 === thin && !(prop.oneSide && i % 2);
      material = [0, 1, 2, 3, 4, 5].map((i) => (lettered(i) ? painted : plain));
      letter = {
        faces: [0, 1, 2, 3, 4, 5].filter(lettered),
        paint: (perMetre) => paintFace(document.createElement("canvas"), prop, color, w, h, faces, perMetre),
      };
    } else {
      material = card ? card.propMaterial(color, prop.position) : this.material(color);
    }
    const mesh = new THREE.Mesh(UNIT_BOX, material);
    mesh.position.set(...prop.position);
    mesh.scale.set(...prop.size);
    mesh.rotation.y = -(prop.turn ?? 0) * DEG;
    // (Euler XYZ: the cant about the box's own z comes first, then the turn.)
    if (prop.cant) mesh.rotation.z = prop.cant * DEG;
    mesh.userData.walk = !!prop.walk; // a tap on its top walks
    if (prop.damage) mesh.userData.damage = prop.damage;
    if (letter) mesh.userData.letter = letter;
    if (numbered) mesh.userData.number = numbered;
    return mesh;
  }

  // ---------------------------------------------------------------- placing the player

  private placePlayer(place?: Place): void {
    const scene = this.scene!;
    if (!place) {
      const start = this.vantage(scene.start);
      ({ yaw: this.yaw, pitch: this.pitch } = aim(new THREE.Vector3(...start.position), start.lookAt));
      this.arrive(start);
      return;
    }
    const eye = place.eye ?? EYE_HEIGHT;
    const spot = place.exact ? { x: place.x, z: place.z, foot: place.foot } : this.clearSpot(place, eye);
    this.at = spot;
    this.shownFoot = spot.foot;
    this.eye = this.eyeGoal = eye;
    if (place.look) {
      ({ yaw: this.yaw, pitch: this.pitch } = aim(new THREE.Vector3(spot.x, spot.foot + eye, spot.z), place.look));
      // Turned towards the damage, but not staring at the floor.
      this.pitch = THREE.MathUtils.clamp(this.pitch, -0.45, 0.45);
    } else {
      this.yaw = place.yaw ?? this.yaw;
      this.pitch = place.pitch ?? 0;
    }
    this.syncCrouchButton();
    this.camera.position.set(spot.x, spot.foot + eye, spot.z);
  }

  /** The nearest spot to `p` on the same floor where the player fits, clear of anyone in the scene. */
  private clearSpot(p: Place, eye: number): Spot {
    const ways = this.ways!;
    const figures = this.scene!.figures;
    const ok = (x: number, z: number): Spot | null => {
      const g = ways.ground(x, z, p.foot);
      if (g === null || Math.abs(g - p.foot) > 0.25) return null;
      const s = { x, z, foot: g };
      if (!ways.within(x, g, z)) return null;
      if (!ways.fits(s, eye + HEAD)) return null;
      if (figures.some((f) => Math.hypot(f.position[0] - x, f.position[2] - z) < 0.5 && Math.abs(f.position[1] - g) < 1.5)) return null;
      return s;
    };
    const here = ok(p.x, p.z);
    if (here) return here;
    for (let r = 0.15; r <= 2.4; r += 0.15) {
      const n = Math.max(8, Math.round((2 * Math.PI * r) / 0.15));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI;
        const s = ok(p.x + r * Math.cos(a), p.z + r * Math.sin(a));
        if (s) return s;
      }
    }
    return { x: p.x, z: p.z, foot: p.foot };
  }

  private vantage(id: string): Vantage {
    const v = this.scene?.vantages.find((v) => v.id === id);
    if (!v) throw new Error(`Unknown vantage "${id}"`);
    return v;
  }

  /** Stand exactly on a vantage, at its eye height (crouched if it is low). */
  private arrive(v: Vantage): void {
    const eye = v.eye ?? EYE_HEIGHT;
    this.at = { x: v.position[0], z: v.position[2], foot: v.position[1] - eye };
    this.shownFoot = this.at.foot;
    this.eye = this.eyeGoal = eye;
    this.walkTo = null;
    this.syncCrouchButton();
    this.camera.position.set(...v.position);
  }

  get crouched(): boolean {
    return this.eyeGoal < (CROUCH_EYE + EYE_HEIGHT) / 2;
  }

  private toggleCrouch(): void {
    if (this.frozen) return;
    if (this.crouched) {
      // Stand up only where there is headroom.
      if (this.ways && !this.ways.fits(this.at, EYE_HEIGHT + HEAD)) return;
      this.eyeGoal = EYE_HEIGHT;
    } else {
      this.eyeGoal = CROUCH_EYE;
    }
    if (reducedMotion()) this.eye = this.eyeGoal;
    this.syncCrouchButton();
  }

  private makeCrouchButton(): HTMLButtonElement {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "crouch-btn";
    b.textContent = "Crouch";
    b.setAttribute("aria-pressed", "false");
    Object.assign(b.style, {
      position: "absolute",
      right: "max(12px, env(safe-area-inset-right))",
      bottom: "max(12px, env(safe-area-inset-bottom))",
      minWidth: "64px",
      minHeight: "48px",
      padding: "0 16px",
      borderRadius: "24px",
      border: "2px solid #1f1b16",
      background: "rgba(251, 246, 236, 0.92)",
      color: "#1f1b16",
      font: "600 0.95rem system-ui, sans-serif",
      boxShadow: "0 1px 4px rgba(0, 0, 0, 0.25)",
      touchAction: "manipulation",
      userSelect: "none",
      webkitUserSelect: "none",
      // Shown once the device can touch: mouse and keyboard players have C.
      display: matchMedia("(any-pointer: coarse)").matches ? "block" : "none",
    } satisfies Partial<CSSStyleDeclaration>);
    b.addEventListener("click", () => this.toggleCrouch());
    return b;
  }

  private syncCrouchButton(): void {
    const down = this.crouched;
    this.crouchButton.setAttribute("aria-pressed", String(down));
    this.crouchButton.textContent = down ? "Stand" : "Crouch";
    this.crouchButton.style.background = down ? "#1f1b16" : "rgba(251, 246, 236, 0.92)";
    this.crouchButton.style.color = down ? "#fbf6ec" : "#1f1b16";
  }

  // ---------------------------------------------------------------- input

  /** Keys reach the scene unless a form control has focus (a plain button keeps only its arrow keys and Enter). */
  private forScene(e: KeyboardEvent): boolean {
    const t = e.target;
    if (t === this.renderer.domElement || t === document.body || t === document.documentElement || t === window) return true;
    if (document.querySelector("dialog[open]")) return false;
    // With the mouse over the scene, a button left focused by the last click (a file tab, a way in) does not keep the
    // arrow keys from walking.
    if (this.over && t instanceof HTMLButtonElement) return true;
    return t instanceof HTMLButtonElement && !e.key.startsWith("Arrow") && e.key !== "Enter" && e.key !== " ";
  }

  private onKey = (e: KeyboardEvent): void => {
    this.shift = e.shiftKey;
    if (e.key === "Control") {
      if (!e.repeat) this.ctrlAlone = true;
      return;
    }
    this.ctrlAlone = false;
    if (this.frozen || !this.forScene(e) || e.altKey || e.metaKey || e.ctrlKey) return;
    if (HELD.has(e.code)) {
      this.keys.add(e.code);
      if (!e.code.startsWith("Page")) this.walkTo = null;
    } else if (e.code === "KeyC") {
      if (!e.repeat) this.toggleCrouch();
    } else if ((e.key === "Enter" || e.code === "KeyE") && !e.repeat) {
      if (!this.touchAimed()) return;
    } else return;
    e.preventDefault();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.shift = e.shiftKey;
    this.keys.delete(e.code);
    if (e.key === "Control" && this.ctrlAlone && this.forScene(e)) this.toggleCrouch();
    this.ctrlAlone = false;
  };

  private onDown = (e: PointerEvent): void => {
    if (e.pointerType === "touch") this.crouchButton.style.display = "block";
    if (this.press || this.frozen) return; // one finger looks; others are ignored
    const look = e.pointerType === "mouse" && e.button === 2;
    this.press = { id: e.pointerId, x: e.clientX, y: e.clientY, dragged: look, look, slop: e.pointerType === "touch" ? TAP_SLOP.touch : TAP_SLOP.mouse };
    this.renderer.domElement.setPointerCapture(e.pointerId);
  };

  /** The free mouse steers while a walking key is down: right turns right, up looks up. */
  private onSteer = (e: MouseEvent): void => {
    this.mouseX = e.clientX;
    if (this.frozen || !this.steering() || e.target !== this.renderer.domElement || this.press) return;
    this.engaged = true;
    this.steer.x += e.movementX;
    this.steer.y += e.movementY;
  };

  /** A walking key is down: the free mouse steers. */
  private steering(): boolean {
    const k = this.keys;
    return k.has("KeyW") || k.has("KeyS") || k.has("KeyA") || k.has("KeyD") || k.has("ArrowUp") || k.has("ArrowDown");
  }

  private onMove = (e: PointerEvent): void => {
    if (e.pointerType === "mouse" && !this.press?.dragged) {
      this.hover = { x: e.clientX, y: e.clientY, due: true };
    }
    if (!this.press || this.press.id !== e.pointerId) return;
    const dx = e.clientX - this.press.x;
    const dy = e.clientY - this.press.y;
    if (!this.press.dragged && Math.hypot(dx, dy) < this.press.slop) return;
    this.press.dragged = true;
    if (this.press.look) {
      // A right drag turns the head the way the mouse goes.
      this.yaw -= dx * MOUSE_LOOK;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * MOUSE_LOOK, -PITCH_LIMIT, PITCH_LIMIT);
      this.press.x = e.clientX;
      this.press.y = e.clientY;
      return;
    }
    // Dragging pulls the world with the finger, like panning a photo.
    const perPixel = THREE.MathUtils.degToRad(this.camera.fov) / this.host.clientHeight;
    this.yaw += dx * perPixel;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * perPixel, -PITCH_LIMIT, PITCH_LIMIT);
    this.press.x = e.clientX;
    this.press.y = e.clientY;
  };

  private cast(clientX: number, clientY: number): THREE.Intersection[] {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    this.raycaster.far = Infinity;
    return this.raycaster.intersectObject(this.content, true);
  }

  private onUp = (e: PointerEvent): void => {
    const press = this.press;
    if (!press || press.id !== e.pointerId) return;
    this.press = null;
    if (press.dragged || this.frozen) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.tapAt(ndc);
  };

  /** A tap at a point of the view (normalised device coordinates): damage, a figure, or the floor. */
  private tapAt(ndc: THREE.Vector2): void {
    this.raycaster.setFromCamera(ndc, this.camera);
    this.raycaster.far = Infinity;
    // Walls are in the hit list on purpose: what you cannot see, you cannot tap.
    const hit = firstHit(this.raycaster.intersectObject(this.content, true));
    const item = hit?.object.userData.damage as Id | undefined;
    if (item && hit && !this.inert.has(item)) {
      if (hit.distance <= TOUCH) {
        this.onDamage(item);
        return;
      }
      // Too far to touch: walk towards it.
      this.walkTo = { x: hit.point.x, z: hit.point.z };
      this.onTap(null);
      return;
    }
    const figure = hit?.object.userData.figure as Figure | undefined;
    const readable = figure ? null : this.readableAt(hit);
    if (readable) {
      this.holdUp(readable);
      return;
    }
    const rung = figure ? null : this.ladderTapped(this.raycaster.ray, hit?.distance ?? Infinity);
    if (rung) {
      // A ladder: climb to the rung tapped (the top, if the tap is on its top).
      this.walkTo = { x: rung.x, z: rung.z, ladder: rung.ladder, s: rung.s };
      this.onTap(null);
      return;
    }
    if (!figure && hit && isFloor(hit)) {
      this.walkTo = { x: hit.point.x, z: hit.point.z };
      this.target.position.set(hit.point.x, hit.point.y + 0.02, hit.point.z);
    }
    this.onTap(figure ?? null);
  }

  /**
   * What a tap along the raycaster's ray would hold up to read (`hit` is the first thing the ray meets), if anything:
   * a sticker it meets first, or the lettered face of what it meets; either within READ of the eye and turned towards
   * it. Only the face actually hit, so lettering on a side the player is not on stays unread.
   */
  private readableAt(hit: THREE.Intersection | undefined): Readable | null {
    const ray = this.raycaster.ray;
    let best: Readable | null = null;
    let nearest = Math.min(READ, (hit?.distance ?? Infinity) + 0.01);
    for (const s of this.built?.stickers ?? []) {
      const hits: THREE.Intersection[] = [];
      THREE.Mesh.prototype.raycast.call(s, this.raycaster, hits);
      const h = hits[0];
      if (!h || h.distance > nearest || !facing(new THREE.Vector3(0, 0, 1).transformDirection(s.matrixWorld), ray.direction)) continue;
      const name = s.userData.sticker as string;
      const size = s.scale.x;
      best = {
        mesh: s,
        ...frame(s, QUAD_FACE),
        paint: (perMetre) => stickerCanvas(name, size * perMetre),
      };
      nearest = h.distance;
    }
    if (best) return best;
    const mesh = hit?.object;
    const letter = mesh?.userData.letter as Lettered | undefined;
    const index = hit?.face?.materialIndex ?? -1;
    if (!hit || !(mesh instanceof THREE.Mesh) || !letter || hit.distance > READ || !letter.faces.includes(index)) return null;
    const normal = hit.face!.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld)).normalize();
    if (!facing(normal, ray.direction)) return null;
    return {
      mesh,
      ...frame(mesh, BOX_FACES[index]),
      paint: letter.paint,
    };
  }

  /** Hold a face up to read: painted at the size it will be shown, with what is out of sight from here cut away. */
  private holdUp(r: Readable): void {
    const w = r.right.length();
    const h = r.down.length();
    const hw = this.host.clientWidth || 1;
    const hh = this.host.clientHeight || 1;
    const margin = Math.max(16, Math.min(hw, hh) * 0.06);
    const shown = Math.max(1, Math.min((hw - 2 * margin) / w, (hh - 2 * margin) / h));
    const perMetre = Math.min(shown * Math.min(window.devicePixelRatio || 1, 3), 4096 / Math.max(w, h));
    const canvas = r.paint(perMetre);
    this.cutAway(canvas, r);
    this.keys.clear();
    this.walkTo = null;
    this.steer.x = this.steer.y = 0;
    this.press = null;
    this.holding = true;
    this.renderer.domElement.style.cursor = "";
    this.onInspect({ canvas });
  }

  /**
   * Cut out of a face's painting (to clear) what of it is out of sight from the eye. Everything taps can hit between
   * the eye and the face (walls, furniture, people) is projected from the eye onto the face and blotted out of a mask:
   * each triangle as a tap ray would meet it (its sides as its material has them), clipped to the space between the
   * face and the eye. Cut-out people, which hit only where they are drawn, are checked by sight lines instead.
   */
  private cutAway(canvas: HTMLCanvasElement, r: Readable): void {
    const w = r.right.length();
    const h = r.down.length();
    const MW = Math.max(8, Math.round((MASK * w) / Math.max(w, h)));
    const MH = Math.max(8, Math.round((MASK * h) / Math.max(w, h)));
    const eye = this.camera.position.clone();
    const n = r.right.clone().cross(r.down).normalize();
    if (n.dot(eye.clone().sub(r.corner)) < 0) n.negate();
    const E = n.dot(eye.clone().sub(r.corner));
    if (E <= 0.03) return;
    const hull = new THREE.Box3()
      .setFromPoints([eye, r.corner, r.corner.clone().add(r.right), r.corner.clone().add(r.down), r.corner.clone().add(r.right).add(r.down)])
      .expandByScalar(0.02);
    const mask = document.createElement("canvas");
    mask.width = MW;
    mask.height = MH;
    const m = mask.getContext("2d")!;
    m.fillStyle = m.strokeStyle = "#000";
    m.lineWidth = 1.5;
    m.lineJoin = "round";
    let blotted = false;
    const ru = r.right.clone().divideScalar(w * w);
    const rv = r.down.clone().divideScalar(h * h);
    const rel = new THREE.Vector3();
    /** Height above the face, towards the eye. */
    const above = (q: THREE.Vector3): number => n.dot(rel.subVectors(q, r.corner));
    const blot = (poly: THREE.Vector3[]): void => {
      // Between the face (a hair above it, so what it lies on is no obstacle) and the eye.
      poly = clip(clip(poly, (q) => above(q) - 0.002), (q) => E - 0.02 - above(q));
      if (poly.length < 3) return;
      m.beginPath();
      for (const q of poly) {
        const k = E / (E - above(q));
        rel.subVectors(q, eye).multiplyScalar(k).add(eye).sub(r.corner);
        m.lineTo(rel.dot(ru) * MW, rel.dot(rv) * MH);
      }
      m.closePath();
      m.fill();
      m.stroke();
      blotted = true;
    };
    const cards: THREE.Object3D[] = [];
    const box = new THREE.Box3();
    const tri = new THREE.Box3();
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const ab = new THREE.Vector3();
    const ac = new THREE.Vector3();
    this.content.updateMatrixWorld();
    this.content.traverse((o) => {
      if (o === r.mesh || !this.raycaster.layers.test(o.layers) || !(o instanceof THREE.Mesh)) return;
      // What takes no taps is no obstacle (as for a tap); cut-out people hit only where they are drawn.
      if (o.raycast !== THREE.Mesh.prototype.raycast) {
        if (o.userData.figure) cards.push(o);
        return;
      }
      const g = o.geometry as THREE.BufferGeometry;
      if (!g.boundingBox) g.computeBoundingBox();
      if (!box.copy(g.boundingBox!).applyMatrix4(o.matrixWorld).intersectsBox(hull)) return;
      const pos = g.attributes.position;
      const index = g.index;
      const count = index ? index.count : pos.count;
      const vertex = (k: number, v: THREE.Vector3): THREE.Vector3 => v.fromBufferAttribute(pos, index ? index.getX(k) : k).applyMatrix4(o.matrixWorld);
      const many = Array.isArray(o.material);
      const ranges = many && g.groups.length ? g.groups : [{ start: 0, count, materialIndex: 0 }];
      for (const range of ranges) {
        const material = (many ? (o.material as THREE.Material[])[range.materialIndex ?? 0] : o.material) as THREE.Material | undefined;
        if (!material) continue;
        const end = Math.min(count, range.start + range.count);
        for (let k = range.start; k + 2 < end; k += 3) {
          vertex(k, a);
          vertex(k + 1, b);
          vertex(k + 2, c);
          if (!tri.setFromPoints([a, b, c]).intersectsBox(hull)) continue;
          if (material.side !== THREE.DoubleSide) {
            const front = ab.subVectors(b, a).cross(ac.subVectors(c, a)).dot(rel.subVectors(eye, a)) > 0;
            if (front !== (material.side === THREE.FrontSide)) continue;
          }
          blot([a.clone(), b.clone(), c.clone()]);
        }
      }
    });
    if (cards.length) {
      const p = new THREE.Vector3();
      const dir = new THREE.Vector3();
      const cols = Math.max(2, Math.round((CARD_SAMPLES * w) / Math.max(w, h)));
      const rows = Math.max(2, Math.round((CARD_SAMPLES * h) / Math.max(w, h)));
      for (let j = 0; j <= rows; j++) {
        for (let i = 0; i <= cols; i++) {
          p.copy(r.corner).addScaledVector(r.right, i / cols).addScaledVector(r.down, j / rows);
          dir.subVectors(p, eye);
          const d = dir.length();
          this.raycaster.set(eye, dir.divideScalar(d));
          this.raycaster.far = d - 0.01;
          if (!this.raycaster.intersectObjects(cards, false).length) continue;
          m.fillRect(((i - 0.5) / cols) * MW, ((j - 0.5) / rows) * MH, MW / cols, MH / rows);
          blotted = true;
        }
      }
    }
    if (!blotted) return;
    const g = canvas.getContext("2d")!;
    g.save();
    g.globalCompositeOperation = "destination-out";
    g.imageSmoothingEnabled = true;
    g.drawImage(mask, 0, 0, canvas.width, canvas.height);
    g.restore();
  }

  /** The ladder a tap along `ray` lands on (within a hand of its rails, and not behind what the tap hit), and where. */
  private ladderTapped(ray: THREE.Ray, hitAt: number): { ladder: number; s: number; x: number; z: number } | null {
    const ways = this.ways;
    if (!ways) return null;
    let best: { ladder: number; s: number; x: number; z: number; d: number } | null = null;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const onRay = new THREE.Vector3();
    const onRung = new THREE.Vector3();
    for (const [i, l] of ways.ladders.entries()) {
      a.set(...l.foot);
      b.set(...l.top);
      const d2 = ray.distanceSqToSegment(a, b, onRay, onRung);
      const d = onRay.distanceTo(ray.origin);
      if (d2 > 0.35 * 0.35 || d > hitAt + 0.3 || d > TOUCH * 4) continue;
      if (best && d >= best.d) continue;
      const s = Math.min(l.reach, onRung.distanceTo(a));
      const base = ways.onLadder(i, 0);
      best = { ladder: i, s, x: base.x, z: base.z, d };
    }
    return best;
  }

  private resize(): void {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    const aspect = w / h;
    const minH = THREE.MathUtils.degToRad(MIN_HORIZONTAL_FOV);
    const needed = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(minH / 2) / aspect));
    this.camera.fov = Math.min(MAX_FOV, Math.max(LANDSCAPE_FOV, needed));
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.pixelRatio());
    this.renderer.setSize(w, h);
    if (this.pass) {
      const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
      this.pass.setSize(size.x, size.y, this.renderer.getPixelRatio());
    }
  }

  // ---------------------------------------------------------------- per frame

  /**
   * Run the loop by hand for `seconds` of game time. For checks only: a
   * hidden page gets no animation frames, so nothing moves there otherwise.
   */
  step(seconds: number, dt = 1 / 30): void {
    for (let t = 0; t < seconds; t += dt) this.frame(dt);
  }

  private frame(fixed?: number): void {
    const dt = fixed ?? Math.min(MAX_DT, this.clock.getDelta());
    if (fixed === undefined && document.hidden) return;
    const t0 = performance.now();
    if (!this.frozen) this.walk(dt);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.target.visible = !!this.walkTo;
    this.updateReach(t0);
    this.animateDamage(t0);
    if (this.hover.due) this.updateCursor();
    if (fixed === undefined) this.watchFrameRate(dt);
    if (this.pass) this.pass.render(this.renderer, this.world, this.camera);
    else this.renderer.render(this.world, this.camera);
    this.frameMs += (performance.now() - t0 - this.frameMs) * 0.05;
  }

  private updateCursor(): void {
    this.hover.due = false;
    const canvas = this.renderer.domElement;
    if (this.frozen) {
      canvas.style.cursor = "";
      return;
    }
    const x = this.hover.x;
    const y = this.hover.y;
    const hit = firstHit(this.cast(x, y));
    const o = hit?.object;
    const live = !!o && !!o.userData.damage && !this.inert.has(o.userData.damage as Id);
    const active = !!o && (live || !!o.userData.figure);
    canvas.style.cursor = active ? "pointer" : this.readableAt(hit) ? "zoom-in" : "";
  }

  /** Which damage is within reach and in sight, and which of it is in the middle of the view. */
  private updateReach(now: number): void {
    const scene = this.scene;
    if (!scene?.damage?.length || now - this.lastReach < 150) return;
    this.lastReach = now;
    const eye = this.camera.position;
    const forward = new THREE.Vector3(0, 0, -1).applyEuler(this.camera.rotation);
    let best: { item: Id; angle: number } | null = null;
    const reach = new Set<Id>();
    for (const d of scene.damage) {
      if (this.inert.has(d.item)) continue;
      const [fx, fy, fz] = d.focus;
      const dy = fy - eye.y;
      if (Math.hypot(fx - eye.x, fz - eye.z) > REACH || dy > REACH_UP || dy < -REACH_DOWN) continue;
      const to = new THREE.Vector3(fx, fy, fz).sub(eye);
      const dist = to.length();
      this.raycaster.set(eye, to.clone().normalize());
      this.raycaster.far = dist + 0.3;
      const first = firstHit(this.raycaster.intersectObject(this.content, true));
      // In sight: the first thing the ray meets is the damage itself (or nothing, for a focus in open air).
      const seen = first ? first.object.userData.damage === d.item : true;
      if (!seen) continue;
      reach.add(d.item);
      if (!this.inReach.has(d.item)) this.onNear(d.item);
      const angle = to.angleTo(forward);
      if (angle <= AIM && (!best || angle < best.angle)) best = { item: d.item, angle };
    }
    this.inReach = reach;
    this.setAimed(best?.item ?? null);
  }

  private setAimed(item: Id | null): void {
    if (item === this.aimed) return;
    this.aimed = item;
    this.onTarget(item);
  }

  /**
   * Tags glint when their damage is within reach (brightest for the one Enter touches); unseen damage that can be
   * opened glows as the player comes near (pulsing, or steady with reduced motion); refused damage rattles.
   */
  private animateDamage(now: number): void {
    const b = this.built;
    if (!b) return;
    const still = reducedMotion();
    const pulse = still ? 0.5 : 0.5 + 0.5 * Math.sin(now / 260);
    for (const [item, parts] of b.tags) {
      const rattling = this.rattles.has(item) && still;
      for (const tag of parts) {
        for (const m of [tag.material].flat() as THREE.MeshLambertMaterial[]) {
          m.emissive.set(rattling ? "#ff9a7a" : "#fff2c8");
          m.emissiveIntensity = item === this.aimed ? 0.45 + 0.4 * pulse : this.inReach.has(item) ? 0.3 + 0.15 * pulse : 0.15;
        }
      }
    }
    const eye = this.camera.position;
    const lerp = THREE.MathUtils.lerp;
    for (const o of this.halos.children) {
      const { focus, width } = o.userData as { focus: THREE.Vector3; width: number };
      const dist = eye.distanceTo(focus);
      const near = THREE.MathUtils.clamp((GLOW_RADIUS - dist) / GLOW_FADE, 0, 1);
      o.visible = near > 0;
      if (!near) continue;
      // Across the view, up, and towards the eye: the motes fall in a shallow curtain between the eye and the damage.
      const toEye = eye.clone().sub(focus).normalize();
      const side = new THREE.Vector3(toEye.z, 0, -toEye.x);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize();
      const tall = Math.max(width * 1.3, 0.55);
      for (const c of o.children) {
        const mote = c as THREE.Sprite;
        const u = mote.userData as { haze?: boolean; across: number; phase: number; depth: number; pace: number; size: number; twinkle: number };
        if (u.haze) {
          mote.position.copy(focus).addScaledVector(toEye, Math.min(DUST_LIFT[0], dist * 0.5));
          mote.scale.setScalar(width * 1.5);
          mote.material.opacity = near * DUST_HAZE;
          continue;
        }
        // Where it is in its fall, 0 at the top to 1 at the bottom, round and round; fixed with reduced motion.
        const t = still ? u.phase : (u.phase + (now / 1000) * lerp(DUST_FALL[0], DUST_FALL[1], u.pace) / tall) % 1;
        const sway = still ? 0 : 0.03 * Math.sin(now / 900 + u.twinkle * 40);
        mote.position.copy(focus)
          .addScaledVector(side, u.across * width * 0.55 + sway)
          .addScaledVector(toEye, Math.min(lerp(DUST_LIFT[0], DUST_LIFT[1], u.depth), dist * 0.5));
        mote.position.y += (0.6 - t) * tall;
        mote.scale.setScalar(lerp(DUST_SIZE[0], DUST_SIZE[1], u.size));
        const glint = still ? 0.8 : 0.65 + 0.35 * Math.sin(now / 420 + u.twinkle * 60);
        // In at the top, out at the bottom.
        mote.material.opacity = near * glint * Math.min(1, t * 5, (1 - t) * 4);
      }
    }
    for (const [item, start] of this.rattles) {
      const t = (now - start) / 1000;
      const meshes = b.damage.get(item) ?? [];
      const done = t >= RATTLE_SECONDS;
      const k = done || reducedMotion() ? 0 : Math.sin(t * 70) * 0.014 * (1 - t / RATTLE_SECONDS);
      for (const m of meshes) {
        const base = m.userData.base as THREE.Vector3;
        m.position.set(base.x + k, base.y, base.z + k * 0.6);
      }
      if (done) this.rattles.delete(item);
    }
  }

  /** Free movement: held keys first, else a tap-to-walk destination. */
  private walk(dt: number): void {
    const k = this.keys;
    const held = (...codes: string[]): number => (codes.some((c) => k.has(c)) ? 1 : 0);
    this.yaw += (held("ArrowLeft") - held("ArrowRight")) * TURN_SPEED * dt;
    this.pitch = THREE.MathUtils.clamp(this.pitch + (held("PageUp") - held("PageDown")) * PITCH_SPEED * dt, -PITCH_LIMIT, PITCH_LIMIT);

    // Mouse travel is eased in rather than applied raw, so a coarse mouse does not judder the view.
    if (this.steer.x || this.steer.y) {
      const f = 1 - Math.exp(-dt * 28);
      const sx = this.steer.x * f;
      const sy = this.steer.y * f;
      this.steer.x = Math.abs(this.steer.x - sx) < 0.05 ? 0 : this.steer.x - sx;
      this.steer.y = Math.abs(this.steer.y - sy) < 0.05 ? 0 : this.steer.y - sy;
      this.yaw -= sx * STEER_LOOK;
      this.pitch = THREE.MathUtils.clamp(this.pitch - sy * STEER_LOOK, -PITCH_LIMIT, PITCH_LIMIT);
      this.hover.due = true;
    }
    if (this.steering() && this.engaged && !this.press) {
      // A free mouse runs out of room, so where it rests matters too: out in either side half of the scene the view
      // keeps turning that way, faster the further out, and goes on turning if the mouse has left the scene on that
      // side. Bringing it back towards the middle stops the turn.
      const rect = this.renderer.domElement.getBoundingClientRect();
      const c = THREE.MathUtils.clamp(((this.mouseX - rect.left) / (rect.width || 1)) * 2 - 1, -1, 1);
      const out = Math.max(0, Math.abs(c) - 0.5) / 0.5;
      if (out > 0) {
        this.yaw -= Math.sign(c) * Math.pow(out, 1.5) * STEER_TURN * dt;
        this.hover.due = true;
      }
    } else if (!this.steering()) {
      this.steer.x = this.steer.y = 0;
      this.engaged = false;
    }

    const ahead = held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown");
    const right = held("KeyD") - held("KeyA");
    const sprint = this.shift;
    const speed = (this.crouched ? CROUCH_SPEED : sprint ? SPRINT_SPEED : WALK_SPEED) * dt;
    const height = this.eyeGoal + HEAD;
    if (this.ways && this.at.climb) {
      // On a ladder: forward goes up and back comes down, whichever way the head is turned; a tap goes to the rung tapped
      // (or down, and on to the floor tapped).
      const to = this.walkTo;
      if (ahead) {
        this.ways.climb(this.at, ahead * speed * CLIMB_SPEED);
      } else if (to) {
        const goal = to.ladder === this.at.climb.ladder ? to.s ?? 0 : -1;
        const ds = goal - this.at.climb.s;
        if (Math.abs(ds) < 0.02) this.walkTo = null;
        else if (this.ways.climb(this.at, Math.sign(ds) * Math.min(Math.abs(ds), speed * CLIMB_SPEED)) < 1e-4) this.walkTo = null;
        if (!this.at.climb && to.ladder !== undefined) this.walkTo = null;
      }
    } else if (this.ways && this.walkTo?.ladder !== undefined) {
      // Tapped a ladder: walk to its foot, then climb.
      const to = this.walkTo;
      const base = this.ways.onLadder(to.ladder!, 0);
      const dx = base.x - this.at.x;
      const dz = base.z - this.at.z;
      const left = Math.hypot(dx, dz);
      if (left <= 0.12 && Math.abs(base.foot - this.at.foot) < 0.3) {
        this.ways.mount(this.at, to.ladder!);
      } else {
        const step = Math.min(speed, left);
        const moved = this.ways.move(this.at, (dx / left) * step, (dz / left) * step, height);
        if (!this.at.climb && moved < step * 0.5) this.walkTo = null;
      }
    } else if (this.ways && (ahead || right)) {
      // Forward is where the camera looks, flattened; yaw 0 looks north (-z).
      const s = Math.sin(this.yaw);
      const c = Math.cos(this.yaw);
      let dx = -s * ahead + c * right;
      let dz = -c * ahead - s * right;
      const n = Math.hypot(dx, dz);
      dx = (dx / n) * speed;
      dz = (dz / n) * speed;
      this.ways.move(this.at, dx, dz, height);
    } else if (this.ways && this.walkTo) {
      const dx = this.walkTo.x - this.at.x;
      const dz = this.walkTo.z - this.at.z;
      const left = Math.hypot(dx, dz);
      if (left <= ARRIVED) {
        this.walkTo = null;
      } else {
        const step = Math.min(speed, left);
        this.ways.move(this.at, (dx / left) * step, (dz / left) * step, height);
        // Straight line only: stop when something is in the way (little progress towards the spot).
        const now = Math.hypot(this.walkTo.x - this.at.x, this.walkTo.z - this.at.z);
        if (left - now < step * 0.5) this.walkTo = null;
      }
    }

    const ease = (rate: number): number => 1 - Math.exp(-rate * dt);
    if (reducedMotion()) {
      this.eye = this.eyeGoal;
      // Stairs still ease; a drop off a ledge does not.
      this.shownFoot = Math.abs(this.at.foot - this.shownFoot) > 0.5 ? this.at.foot : this.shownFoot + (this.at.foot - this.shownFoot) * ease(14);
    } else {
      this.eye += (this.eyeGoal - this.eye) * ease(10);
      this.shownFoot += (this.at.foot - this.shownFoot) * ease(this.at.foot < this.shownFoot - 0.5 ? 6 : 14);
    }
    this.camera.position.set(this.at.x, this.shownFoot + this.eye, this.at.z);
  }
}

/**
 * The first real hit. Lights are skipped, and where damage lies flush on a
 * floor (so its underside is level with the ceiling below), the building
 * wins the tie: damage is never touched or seen through a ceiling.
 */
function firstHit(hits: THREE.Intersection[]): THREE.Intersection | undefined {
  const real = hits.filter((h) => !(h.object instanceof THREE.Light));
  const first = real[0];
  // Only a hit on the underside counts as a tie (props turn only about the vertical, so local y is world y).
  if (!first?.object.userData.damage || !first.face || first.face.normal.y > -0.5) return first;
  return real.find((h) => h.distance <= first.distance + 0.01 && !h.object.userData.damage) ?? first;
}

/** The part of a polygon where `side` is not negative (Sutherland-Hodgman). */
function clip(poly: THREE.Vector3[], side: (q: THREE.Vector3) => number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const sp = side(p);
    const sq = side(q);
    if (sp >= 0) out.push(p);
    if (sp >= 0 !== sq >= 0) out.push(p.clone().lerp(q, sp / (sp - sq)));
  }
  return out;
}

/** A face turned towards an eye looking along `dir`: no more than EDGE_ON from square on. */
function facing(normal: THREE.Vector3, dir: THREE.Vector3): boolean {
  return -normal.dot(dir) >= Math.cos(EDGE_ON);
}

/** A face of a mesh's geometry by its corners as its painting has them (top left, top right, bottom left), local. */
interface FaceCorners {
  tl: THREE.Vector3;
  tr: THREE.Vector3;
  bl: THREE.Vector3;
}

/** The six faces of the unit box, in its face order (+x, -x, +y, -y, +z, -z), as their textures lie on them. */
const BOX_FACES: FaceCorners[] = UNIT_BOX.groups.map((group) => {
  const index = UNIT_BOX.index!;
  const pos = UNIT_BOX.attributes.position;
  const uv = UNIT_BOX.attributes.uv;
  // Canvas row 0 is v = 1 (flipY).
  const at = (u: number, v: number): THREE.Vector3 => {
    for (let i = group.start; i < group.start + group.count; i++) {
      const k = index.getX(i);
      if (Math.abs(uv.getX(k) - u) < 1e-6 && Math.abs(uv.getY(k) - v) < 1e-6) return new THREE.Vector3().fromBufferAttribute(pos, k);
    }
    throw new Error("box face without a corner");
  };
  return { tl: at(0, 1), tr: at(1, 1), bl: at(0, 0) };
});
/** A sticker's quad (PlaneGeometry), facing +z. */
const QUAD_FACE: FaceCorners = { tl: new THREE.Vector3(-0.5, 0.5, 0), tr: new THREE.Vector3(0.5, 0.5, 0), bl: new THREE.Vector3(-0.5, -0.5, 0) };

/** A face of `mesh` in the world: its top-left corner, and its right and down edges. */
function frame(mesh: THREE.Mesh, f: FaceCorners): { corner: THREE.Vector3; right: THREE.Vector3; down: THREE.Vector3 } {
  mesh.updateWorldMatrix(true, false);
  const m = mesh.matrixWorld;
  const corner = f.tl.clone().applyMatrix4(m);
  return { corner, right: f.tr.clone().applyMatrix4(m).sub(corner), down: f.bl.clone().applyMatrix4(m).sub(corner) };
}

/** A sticker's mesh (decals.ts), noted as one, so a tap that lands on it can hold it up. */
function sticker(spot: StickerSpot, material: THREE.Material, all: THREE.Mesh[]): THREE.Mesh {
  const mesh = stickerMesh(spot, material);
  mesh.userData.sticker = spot.name;
  all.push(mesh);
  return mesh;
}

/** A sticker alone on a clear square `px` across, as its tile is drawn for the scene. */
function stickerCanvas(name: string, px: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const n = (canvas.width = canvas.height = Math.max(32, Math.round(px)));
  drawSticker(canvas.getContext("2d")!, name, n / 2, n / 2, n * 0.88);
  return canvas;
}

/** A tap that lands on a floor, or on the top of something you can stand on. */
function isFloor(hit: THREE.Intersection): boolean {
  const o = hit.object;
  if (o.userData.floor) return true;
  return !!o.userData.walk && !!hit.face && hit.face.normal.y > 0.5;
}

/** Camera yaw and pitch that look from `from` towards `at`. */
function aim(from: THREE.Vector3, at: Vec3): { yaw: number; pitch: number } {
  const dir = new THREE.Vector3(...at).sub(from);
  return { yaw: Math.atan2(-dir.x, -dir.z), pitch: Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) };
}

/**
 * A prop that keeps its own mesh (damage, lettering) drawn as a shape: the box stays, undrawn, for taps and the
 * rattle; the shape's pieces and the lettered faces (flat on the box, a hair proud of it) ride on it as children.
 */
function dressShape(mesh: THREE.Mesh, prop: Prop, parts: Part[], card: CardBuilder): void {
  const [sx, sy, sz] = prop.size;
  for (const p of parts) {
    const mat = p.alpha !== undefined ? card.veil(p.color, p.alpha) : p.glow ? card.flame(p.color) : p.bare ? card.bare(p.color) : card.propMaterial(p.color, prop.position);
    const child = new THREE.Mesh(p.geometry, mat);
    child.scale.set(1 / sx, 1 / sy, 1 / sz);
    child.raycast = () => {};
    if (p.alpha !== undefined) {
      child.layers.set(1);
      child.renderOrder = 8;
    } else {
      child.receiveShadow = true;
    }
    mesh.add(child);
  }
  if (Array.isArray(mesh.material)) {
    // The lettered faces, as buildProp chose them (BoxGeometry face order: +x, -x, +y, -y, +z, -z).
    const thin = sx <= sy && sx <= sz ? 0 : sy <= sz ? 1 : 2;
    const faces = prop.oneSide ? [2 * thin] : [2 * thin, 2 * thin + 1];
    const g = UNIT_BOX.clone();
    const index = Array.from(g.index!.array);
    g.setIndex(faces.flatMap((f) => index.slice(g.groups[f].start, g.groups[f].start + g.groups[f].count)));
    g.clearGroups();
    const lettered = new THREE.Mesh(g, mesh.material[2 * thin]);
    lettered.scale.setComponent(thin, 1 + 0.003 / prop.size[thin]);
    lettered.raycast = () => {};
    lettered.receiveShadow = true;
    mesh.add(lettered);
  }
  mesh.material = card.hidden();
}

const INK = "#1f1b16";
const FONT = "system-ui, sans-serif";

/** A mote's painting, shared: a soft round fleck, bright in the middle. */
let motePainting: THREE.CanvasTexture | null = null;
function moteTexture(): THREE.CanvasTexture {
  if (motePainting) return motePainting;
  const canvas = document.createElement("canvas");
  const n = (canvas.width = canvas.height = 64);
  const g = canvas.getContext("2d")!;
  const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.35, "rgba(255,255,255,0.75)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, n, n);
  motePainting = new THREE.CanvasTexture(canvas);
  motePainting.colorSpace = THREE.SRGBColorSpace;
  return motePainting;
}

/** The face of a tag w x h metres: manila, a reinforced punch hole at the top, and the item's number in ink. */
function tagFace(canvas: HTMLCanvasElement, background: string, w: number, h: number, no: string): void {
  const scale = 1600;
  const W = (canvas.width = Math.max(32, Math.round(w * scale)));
  const H = (canvas.height = Math.max(32, Math.round(h * scale)));
  const g = canvas.getContext("2d")!;
  g.fillStyle = background;
  g.fillRect(0, 0, W, H);
  // The hole, at the end the string is on (the top of a hanging tag; the far end of one lying flat).
  const hole = Math.min(W, H) * 0.09;
  g.fillStyle = "#cdb47c";
  g.beginPath();
  g.arc(W / 2, H * 0.14, hole * 1.9, 0, 2 * Math.PI);
  g.fill();
  g.fillStyle = "#6a5a40";
  g.beginPath();
  g.arc(W / 2, H * 0.14, hole, 0, 2 * Math.PI);
  g.fill();
  g.fillStyle = "#241c16";
  g.textAlign = "center";
  g.textBaseline = "middle";
  let size = H * 0.5;
  g.font = `700 ${size}px ${FONT}`;
  const widest = W * 0.82;
  const measured = g.measureText(no).width;
  if (measured > widest) size *= widest / measured;
  g.font = `700 ${size}px ${FONT}`;
  g.fillText(no, W / 2, H * 0.6);
}

/** Texture for a w x h metre face: a photograph, or an optional mark (a sticker) then the text or a grid of it. */
function lettering(prop: Prop, background: string, w: number, h: number, faces: Face[]): THREE.CanvasTexture {
  // Painted paper is drawn finer: its printed lines are small (a character sheet's name box is 7% of its height).
  const scale = prop.paper ? Math.min(2400, 1400 / Math.max(w, h)) : Math.min(1200, (prop.cells ? 2048 : 1024) / Math.max(w, h));
  const canvas = document.createElement("canvas");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  paintFace(canvas, prop, background, w, h, faces, scale, () => (texture.needsUpdate = true));
  return texture;
}

/**
 * Paint a w x h metre face at `scale` canvas pixels a metre (the scene's texture, or the same face held up to read,
 * finer): painted paper and what is printed on it, or lettering in code. Paper not yet loaded is drawn as without it,
 * then repainted when it arrives (and `repainted` called).
 */
function paintFace(canvas: HTMLCanvasElement, prop: Prop, background: string, w: number, h: number, faces: Face[], scale: number, repainted?: () => void): HTMLCanvasElement {
  const W = (canvas.width = Math.max(32, Math.round(w * scale)));
  const H = (canvas.height = Math.max(32, Math.round(h * scale)));
  const g = canvas.getContext("2d")!;
  // Complete wedding paintings replace the old head crops and costume overlays.
  // Draw the whole artwork with contain sizing, including its existing frame.
  if (prop.wedding) {
    const pair = [...prop.wedding].sort().join("/");
    const name = pair === "rust/teal" ? "wedding-margo-bart"
      : pair === "pink/stripes" ? "wedding-kemi-remi" : null;
    if (name) {
      const draw = (img: HTMLImageElement): void => {
        g.clearRect(0, 0, W, H);
        g.fillStyle = "#62432d";
        g.fillRect(0, 0, W, H);
        const k = Math.min(W / img.width, H / img.height);
        const iw = img.width * k, ih = img.height * k;
        g.drawImage(img, (W - iw) / 2, (H - ih) / 2, iw, ih);
      };
      const image = paperImage(name, (img) => { draw(img); repainted?.(); });
      if (image) draw(image);
      else { g.fillStyle = "#62432d"; g.fillRect(0, 0, W, H); }
      return canvas;
    }
  }
  const sheet = prop.paper ? paperImage(prop.paper, (img) => {
    paperFace(g, prop, img, W, H);
    repainted?.();
  }) : null;
  if (sheet) paperFace(g, prop, sheet, W, H);
  else letterFace(g, prop, background, W, H, faces);
  if (prop.wedding || prop.id === "photo-strip") void loadCast().then(() => {
    letterFace(g, prop, background, W, H, faces);
    repainted?.();
  });
  return canvas;
}

/** Painted paper sheets by name (public/paper), each loaded once; the faces waiting for one that is still loading. */
const papers = new Map<string, { img: HTMLImageElement; ready: boolean; waiting: ((img: HTMLImageElement) => void)[] }>();

/** A painted paper sheet if it has loaded; if not, null, and `then` is called with it when it has. */
function paperImage(name: string, then: (img: HTMLImageElement) => void): HTMLImageElement | null {
  let p = papers.get(name);
  if (!p) {
    const img = new Image();
    const made: { img: HTMLImageElement; ready: boolean; waiting: ((img: HTMLImageElement) => void)[] } = (p = { img, ready: false, waiting: [] });
    img.onload = () => {
      made.ready = true;
      for (const f of made.waiting.splice(0)) f(img);
    };
    img.src = new URL(`paper/${name}.webp`, document.baseURI).href;
    papers.set(name, p);
  }
  if (p.ready) return p.img;
  p.waiting.push(then);
  return null;
}

/**
 * A face of painted paper: the painting (or the part of it `paperCrop` names), transparent outside its ragged edge, and
 * `print` set in its areas (src/art/paperSheets.ts). The party list's rows are a name and its sticker each; on the
 * redirected letter the old address is struck through before the new one goes on the label.
 */
function paperFace(g: CanvasRenderingContext2D, prop: Prop, img: HTMLImageElement, W: number, H: number): void {
  const [l, t, r, b] = prop.paperCrop ?? [0, 0, 1, 1];
  g.clearRect(0, 0, W, H);
  g.drawImage(img, l * img.width, t * img.height, (r - l) * img.width, (b - t) * img.height, 0, 0, W, H);
  g.fillStyle = g.strokeStyle = INK;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const areas = (PAPER_SHEETS as Record<string, { areas: Record<string, unknown> }>)[prop.paper!]?.areas ?? {};
  const box = ([x0, y0, x1, y1]: number[]): Area => ({ x: x0 * W, y: y0 * H, w: (x1 - x0) * W, h: (y1 - y0) * H });
  for (const [name, text] of Object.entries(prop.print ?? {})) {
    const at = areas[name];
    if (!at) continue;
    if (name === "rows") {
      const rows = at as number[][][];
      text.split("\n").forEach((line, i) => {
        if (!rows[i]) return;
        const sticker = /\{(\w+)\}/.exec(line)?.[1];
        const label = line.replace(/\{\w+\}/g, "").trim();
        if (label) block(g, [label], box(rows[i][0]));
        if (sticker) {
          const s = box(rows[i][1]);
          drawSticker(g, sticker, s.x + s.w / 2, s.y + s.h / 2, Math.min(s.w, s.h) * 0.8);
        }
      });
      continue;
    }
    if(name==="pencil" || (name==="address" && prop.paper==="refund-window")){
      const a=box(at as number[]);g.save();g.fillStyle=g.strokeStyle="#666258";
      if(text){
        const lines=text.split("\n"),font='"Segoe Print", "Ink Free", "Bradley Hand", "Noteworthy", cursive';
        g.font=`100px ${font}`;const widest=Math.max(...lines.map(l=>g.measureText(l).width));
        const size=Math.min(a.h/(lines.length*1.25),100*a.w/Math.max(1,widest));
        g.font=`${size}px ${font}`;g.textAlign="left";
        lines.forEach((line,i)=>g.fillText(line,a.x,a.y+size*(.7+i*1.15)));
      }else{
        // Illegible pencil strokes only: no hidden damage words exist in the texture or inspection data.
        const seed=[...prop.id].reduce((n,c)=>n+c.charCodeAt(0),0);
        g.lineWidth=Math.max(1,H*.0025);g.lineCap="round";
        for(let row=0;row<2;row++)for(let i=0;i<13;i++){
          const x=a.x+a.w*(.02+i*.065),y=a.y+a.h*(.035+row*.43);
          g.beginPath();g.moveTo(x,y+a.h*.23);g.bezierCurveTo(x+a.w*.012,y-a.h*((i+seed)%3)*.015,x+a.w*.023,y,x+a.w*.035,y+a.h*.2);g.stroke();
        }
      }
      g.restore();continue;
    }
    if(name==="sender"){
      const a=box(at as number[]),lines=text.split("\n");
      const widest=Math.max(...lines.map(l=>lineWidth(g,l,100)));
      const size=Math.min(H*.035,a.h/(lines.length*1.3),100*a.w/Math.max(1,widest));
      g.save();g.textAlign="left";g.font=`600 ${size}px ${FONT}`;
      lines.forEach((line,i)=>drawLine(g,line,a.x,a.y+size*(.7+i*1.25),size,false));g.restore();
    }else block(g, text.split("\n"), box(at as number[]));
    if (name === "address" && prop.print?.redirect !== undefined) {
      // One stroke through the old address, as it was struck out by hand.
      g.lineWidth = H * 0.014;
      g.lineCap = "round";
      g.beginPath();
      const a=box(at as number[]);
      g.moveTo(a.x,a.y+a.h*.5);
      g.lineTo(a.x+a.w,a.y+a.h*.5);
      g.stroke();
    }
  }
}

/** A face lettered in code: its colour, a mark, the text or a grid of it. */
function letterFace(g: CanvasRenderingContext2D, prop: Prop, background: string, W: number, H: number, faces: Face[]): void {
  g.fillStyle = background;
  g.fillRect(0, 0, W, H);
  g.fillStyle = g.strokeStyle = INK;
  g.textAlign = "center";
  g.textBaseline = "middle";
  // Text area, shrunk to make room for the mark beside (wide face) or above (tall face) it.
  let area = { x: 0, y: 0, w: W, h: H };
  if (prop.mark) {
    const wide = W >= H;
    const d = (prop.text ? (wide ? Math.min(H, W / 3) : Math.min(W, H / 2)) : Math.min(W, H)) * 0.9;
    const cx = prop.text && wide ? d / 2 + W * 0.03 : W / 2;
    const cy = prop.text && !wide ? d / 2 + H * 0.03 : H / 2;
    if (!drawSticker(g, prop.mark, cx, cy, d * 0.85)) {
      g.lineWidth = d * 0.05;
      g.beginPath();
      g.arc(cx, cy, d / 2 - g.lineWidth, 0, Math.PI * 2);
      g.stroke();
      smallCaps(g, prop.mark, cx, cy, d * 0.75);
    }
    if (prop.text) {
      area = wide
        ? { x: cx + d / 2, y: 0, w: W - cx - d / 2, h: H }
        : { x: 0, y: cy + d / 2, w: W, h: H - cy - d / 2 };
    }
  }
  if (prop.id === "photo-strip") { booth(g, faces, W, H); return; }
  if (prop.wedding) wedding(g, prop.wedding.map((id) => faces.find((f) => f.id === id)!), W, H);
  if (prop.cells) {
    const top = H * 0.1;
    if (prop.text) block(g, prop.text.split("\n"), { x: 0, y: 0, w: W, h: top });
    grid(g, prop.cells, prop.cols ?? 7, { x: W * 0.01, y: top, w: W * 0.98, h: H - top - H * 0.01 });
  } else if (prop.text) block(g, prop.text.split("\n"), area);
  if (prop.torn) {
    g.fillStyle = "#f6f0e4";
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0, i = 0; x <= W + 1; x += W / 24, i++) g.lineTo(x, H - (i % 2 ? H * 0.06 : H * 0.015));
    g.lineTo(W, H);
    g.fill();
  }
}

type Area = { x: number; y: number; w: number; h: number };

/** A line split into text runs and stickers ("{acorn}"). Stickers are 1.45 em wide. */
const runs = (line: string): string[] => line.split(/(\{\w+\})/).filter(Boolean);
const isMark = (run: string): boolean => run.startsWith("{");

/** Drawn between two stickers on the calendar: a date night. A pen mark, not a sticker (nobody's sticker is a heart). */
const HEART = "{heart}";
function heart(g: CanvasRenderingContext2D, cx: number, cy: number, d: number): void {
  const r = d / 2;
  g.save();
  g.fillStyle = "#c8322a";
  g.beginPath();
  g.moveTo(cx, cy + r * 0.95);
  g.bezierCurveTo(cx - r * 1.5, cy - r * 0.1, cx - r * 0.75, cy - r * 1.25, cx, cy - r * 0.45);
  g.bezierCurveTo(cx + r * 0.75, cy - r * 1.25, cx + r * 1.5, cy - r * 0.1, cx, cy + r * 0.95);
  g.fill();
  g.restore();
}

function lineWidth(g: CanvasRenderingContext2D, line: string, size: number): number {
  g.font = `700 ${size}px ${FONT}`;
  return runs(line).reduce((sum, run) => sum + (run === HEART ? size * 0.75 : isMark(run) ? size * 1.45 : g.measureText(run).width), 0);
}

/** One line at font `size`, left-aligned at x (or centred on it), stickers inline. A line of "~" is a smudge. */
function drawLine(g: CanvasRenderingContext2D, line: string, x: number, y: number, size: number, centre: boolean): void {
  if (/^~+$/.test(line)) {
    g.fillStyle = "rgba(31,27,22,0.28)";
    const w = line.length * size * 0.55;
    g.fillRect(centre ? x - w / 2 : x, y - size * 0.3, w, size * 0.6);
    g.fillStyle = INK;
    return;
  }
  let cx = centre ? x - lineWidth(g, line, size) / 2 : x;
  g.save();
  g.textAlign = "left";
  for (const run of runs(line)) {
    if (run === HEART) {
      heart(g, cx + size * 0.375, y, size * 0.55);
      cx += size * 0.75;
    } else if (isMark(run)) {
      drawSticker(g, run.slice(1, -1), cx + size * 0.72, y, size * 1.3);
      cx += size * 1.45;
    } else {
      g.fillText(run, cx, y);
      cx += g.measureText(run).width;
    }
  }
  g.restore();
}

/** Lines centred in an area at the largest size that fits. */
function block(g: CanvasRenderingContext2D, lines: string[], a: Area): void {
  const widest = Math.max(...lines.map((l) => (/^~+$/.test(l) ? l.length * 55 : lineWidth(g, l, 100))));
  const size = Math.min((a.h * 0.7) / lines.length, (100 * a.w * 0.88) / widest);
  g.font = `700 ${size}px ${FONT}`;
  lines.forEach((line, i) => drawLine(g, line, a.x + a.w / 2, a.y + a.h / 2 + (i - (lines.length - 1) / 2) * size * 1.15, size, true));
}

/** A ruled grid, `cols` wide; the first row is short column headings. One font size for every cell. */
function grid(g: CanvasRenderingContext2D, cells: string[], cols: number, a: Area): void {
  const rows = Math.ceil(cells.length / cols) - 1;
  const cw = a.w / cols;
  const head = a.h * 0.06;
  const ch = (a.h - head) / rows;
  const split = cells.map((c) => c.split("\n"));
  const most = Math.max(...split.slice(cols).map((l) => l.length));
  const widest = Math.max(...split.slice(cols).flat().map((l) => lineWidth(g, l, 100)));
  const size = Math.min((ch * 0.85) / (most * 1.2), (100 * cw * 0.9) / widest);
  g.strokeStyle = INK;
  g.lineWidth = Math.max(1, size * 0.05);
  split.forEach((lines, i) => {
    const [col, row] = [i % cols, Math.floor(i / cols)];
    const x = a.x + col * cw;
    if (row === 0) {
      g.font = `700 ${head * 0.6}px ${FONT}`;
      g.fillText(lines[0], x + cw / 2, a.y + head / 2);
      return;
    }
    const y = a.y + head + (row - 1) * ch;
    g.strokeRect(x, y, cw, ch);
    g.font = `700 ${size}px ${FONT}`;
    lines.forEach((line, j) => drawLine(g, line, x + cw * 0.05, y + size * (0.7 + j * 1.2), j ? size : size * 0.8, false));
  });
}

/** A photo-booth strip of the actual drawn pair, leaning in from opposite sides. */
function booth(g: CanvasRenderingContext2D, faces: Face[], W: number, H: number): void {
  g.fillStyle="#f8eee0";g.fillRect(0,0,W,H);
  for(let i=0;i<3;i++) {
    g.save();g.beginPath();g.rect(W*.07,H*(i/3+.025),W*.86,H*.285);g.clip();
    g.fillStyle=["#bcbcaf","#c6b9ae","#aebbb2"][i];g.fillRect(0,H*i/3,W,H/3);
    ["red","sky"].forEach((id,j)=>{
      const face=faces.find(f=>f.id===id);if(!face)return;
      const sides=drawnSides(face,{});if(!sides)return;
      const head=document.createElement("canvas");head.width=180;head.height=200;
      headCrop(j?sides.left.canvas:sides.right.canvas,CAST_PPM,head);
      g.save();g.translate(W*(j?.69:.31),H*(i/3+.16));g.rotate((j?-1:1)*(.10+i*.035));
      g.drawImage(head,-W*.36,-H*.145,W*.72,H*.30);g.restore();
    });g.restore();
  }
}

/** Wedding portraits reuse the notebook's drawn likenesses, dressed for the occasion. */
function wedding(g: CanvasRenderingContext2D, people: Face[], W: number, H: number): void {
  g.save();
  g.scale(W / 600, H / 500);
  g.fillStyle = "#6b4932"; g.fillRect(0, 0, 600, 500);
  g.strokeStyle = "#c5a66d"; g.lineWidth = 5; g.strokeRect(13, 13, 574, 474);
  g.fillStyle = "#f4ead7"; g.fillRect(28, 28, 544, 444);
  g.beginPath(); g.rect(42,42,516,416); g.clip();
  g.fillStyle = "#d4d7c7"; g.fillRect(42,42,516,416);
  // A quiet garden backdrop, leaving the faces and joined shoulders dominant.
  g.strokeStyle = "#b7bca6"; g.lineWidth = 18;
  g.beginPath(); g.arc(300, 285, 218, Math.PI, 2*Math.PI); g.stroke();
  g.fillStyle = "#eee4d0"; g.fillRect(42,350,516,108);
  const poly = (pts: number[][], fill: string) => { g.fillStyle=fill;g.strokeStyle="#51483e";g.lineWidth=2;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();g.stroke(); };
  people.forEach((f,i) => {
    const cx = i ? 399 : 204;
    const top = f.id === "pink" ? 95 : 64;
    const portrait = document.createElement("canvas");portrait.width=280;portrait.height=270;
    const ready = drawnHead(f,portrait);
    // Keep the sheet's hair, face, expression and headwear; tailor over its everyday shoulders.
    if(ready) { g.save();g.beginPath();g.moveTo(cx-130,top);g.lineTo(cx+130,top);g.lineTo(cx+130,top+120);g.lineTo(cx+58,top+158);g.lineTo(cx-58,top+158);g.lineTo(cx-130,top+120);g.closePath();g.clip();g.drawImage(portrait,0,0,280,190,cx-130,top,260,176);g.restore(); }
    const neck = top+153;
    const bridal = f.id === "teal" || f.id === "stripes";
    if(bridal) {
      poly([[cx-53,neck],[cx-90,neck+19],[cx-120,460],[cx+120,460],[cx+88,neck+19],[cx+53,neck],[cx+25,neck+32],[cx-25,neck+32]],"#faf3e4");
      // Colour survives as a sash; hair and skin come directly from the character sketch.
      poly([[cx-101,neck+95],[cx+102,neck+95],[cx+105,neck+112],[cx-105,neck+112]],f.id==="teal"?"#276d6c":"#373432");
      g.fillStyle="#ddd0b7";for(let j=0;j<9;j++){g.beginPath();g.arc(cx-27+j*7,neck+32-Math.abs(j-4)*2,3,0,Math.PI*2);g.fill();}
    } else {
      poly([[cx-50,neck],[cx-95,neck+16],[cx-119,460],[cx+116,460],[cx+94,neck+16],[cx+50,neck]],f.id==="rust"?"#454d48":"#554b57");
      poly([[cx-35,neck],[cx+35,neck],[cx,neck+119]],"#faf4e8");
      poly([[cx-51,neck],[cx-67,neck+47],[cx-28,neck+62],[cx,neck+119]],"#68716a");
      poly([[cx+51,neck],[cx+67,neck+47],[cx+28,neck+62],[cx,neck+119]],"#68716a");
      poly([[cx-22,neck+13],[cx,neck+24],[cx+22,neck+13],[cx+22,neck+38],[cx,neck+27],[cx-22,neck+38]],f.id==="rust"?"#a15d37":"#cf879f");
      g.strokeStyle="#83a17c";g.lineWidth=4;g.beginPath();g.moveTo(cx+59,neck+61);g.lineTo(cx+65,neck+84);g.stroke();
      g.fillStyle="#f5e9ce";g.beginPath();g.arc(cx+58,neck+58,8,0,Math.PI*2);g.fill();
    }
  });
  // Bouquet ties the two shoulder-to-shoulder figures into one occasion.
  g.strokeStyle="#61795a";g.lineWidth=5;
  for(let i=0;i<7;i++){g.beginPath();g.moveTo(300,452);g.lineTo(267+i*11,390+(i%2)*12);g.stroke();}
  for(let i=0;i<9;i++){const x=265+(i%5)*17,y=390+Math.floor(i/5)*20;g.fillStyle=i%2?"#d99b98":"#faf1d9";g.strokeStyle="#ba9b7d";g.lineWidth=1;g.beginPath();g.arc(x,y,13,0,Math.PI*2);g.fill();g.stroke();}
  g.restore();
}

/** Draw `word` in small caps centred on (x, y), fitted to `maxWidth`. */
function smallCaps(g: CanvasRenderingContext2D, word: string, x: number, y: number, maxWidth: number): void {
  const head = word[0].toUpperCase();
  const tail = word.slice(1).toUpperCase();
  const widths = (size: number): [number, number] => {
    g.font = `600 ${size}px ${FONT}`;
    const a = g.measureText(head).width;
    g.font = `600 ${size * 0.78}px ${FONT}`;
    return [a, g.measureText(tail).width];
  };
  const [a0, b0] = widths(100);
  const size = Math.min(100, (100 * maxWidth) / (a0 + b0));
  const [a, b] = widths(size);
  g.save();
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  const left = x - (a + b) / 2;
  const base = y + size * 0.35;
  g.font = `600 ${size}px ${FONT}`;
  g.fillText(head, left, base);
  g.font = `600 ${size * 0.78}px ${FONT}`;
  g.fillText(tail, left + a, base);
  g.restore();
}
