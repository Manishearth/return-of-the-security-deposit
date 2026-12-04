import * as THREE from "three";
import { drawCutout, figureCards } from "../art/cutout";
import { drawSticker } from "../art/stickers";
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
import { DOOR_HEIGHT, HEAD, WALL_THICKNESS, Walkways, type Spot } from "./walk";

const CARD = 0.025; // cutout thickness, metres
const TAP_SLOP = { mouse: 6, touch: 12 }; // px of movement before a press counts as a drag
const MOVE_SECONDS = 0.45;
const LANDSCAPE_FOV = 62; // vertical degrees
const MIN_HORIZONTAL_FOV = 58; // keeps tall screens from feeling like a slot
const MAX_FOV = 95;
const DEG = Math.PI / 180;
const OUTSIDE = { day: "#bcd9ee", night: "#141b30", none: "#efe6d6", grey: "#c3c6c8" };

const CROUCH_EYE = 0.8;
const WALK_SPEED = 1.4; // m/s
const CROUCH_SPEED = 0.7;
const TURN_SPEED = 100 * DEG; // per second, arrow keys
const PITCH_SPEED = 60 * DEG;
const PITCH_LIMIT = 1.2;
const MAX_DT = 0.1; // a long frame (or a tab coming back) moves no further than this
const ARRIVED = 0.05;
const MARKER_HIDE = 0.45; // a vantage marker this close to the player is hidden

/** Damage is within reach at this distance from the eye, in plan, and this far above or below it. */
const REACH = 2.6;
const REACH_UP = 1.9;
const REACH_DOWN = 2.1;
/** A tap on damage further than this from the eye walks towards it instead. */
const TOUCH = 3.2;
/** Damage within reach and this close to the middle of the view is what Enter touches. */
const AIM = 50 * DEG;
const RATTLE_SECONDS = 0.45;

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
  /** Meshes that are part of each damage item, and the tag of each. */
  damage: Map<Id, THREE.Mesh[]>;
  tags: Map<Id, THREE.Mesh>;
  lights: THREE.Light[];
}

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_PLANE = new THREE.PlaneGeometry(1, 1);

/**
 * Grey-box 3D view of one scene: a frozen moment, or the empty house. The
 * player walks (WASD or arrows, or tap the floor), drags to look, crouches
 * (C, Ctrl or the on-screen button), can jump to the authored vantage points
 * (tap an orange spot or press its number), taps a figure to report it, and
 * touches damage (tap it, or Enter when it is within reach and in view).
 * Figures are flat cards at fixed facings. Words exist only as lettering on
 * props. Knows nothing about the notebook or the order of moments.
 */
export class SceneViewer {
  /** A tap landed on a figure, or (null) on anything else. */
  onTap: (figure: Figure | null) => void = () => {};
  /** The player touched a damage item. */
  onDamage: (item: Id) => void = () => {};
  /** A damage item came within reach and into sight (repeats are fine). */
  onNear: (item: Id) => void = () => {};
  /** The damage Enter would touch changed. */
  onTarget: (item: Id | null) => void = () => {};

  private renderer = new THREE.WebGLRenderer({ antialias: true });
  private camera = new THREE.PerspectiveCamera(LANDSCAPE_FOV, 1, 0.05, 120);
  private world = new THREE.Scene();
  private content = new THREE.Group();
  private markers = new THREE.Group();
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
  private move: {
    from: THREE.Vector3;
    to: THREE.Vector3;
    t: number;
    yaw: [number, number];
    pitch: [number, number];
    arrive: Vantage;
  } | null = null;
  /** Tap-to-walk destination, in plan. */
  private walkTo: { x: number; z: number } | null = null;
  private keys = new Set<string>();
  /** Ctrl toggles crouch only when released without another key, so shortcuts like Ctrl+R do not crouch. */
  private ctrlAlone = false;
  private press: { id: number; x: number; y: number; dragged: boolean; slop: number } | null = null;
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
  /** Input is ignored (a scene change is under way). */
  frozen = false;
  /** Frame time, smoothed, in milliseconds (for checking performance). */
  frameMs = 0;

  constructor(private host: HTMLElement) {
    this.sun.position.set(3, 6, 2);
    this.target.rotation.x = -Math.PI / 2;
    this.target.renderOrder = 11;
    this.target.visible = false;
    this.world.add(this.hemi, this.sun, this.content, this.markers, this.target);
    this.camera.rotation.order = "YXZ";

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const canvas = this.renderer.domElement;
    canvas.style.touchAction = "none";
    canvas.style.display = "block";
    canvas.tabIndex = 0;
    canvas.setAttribute(
      "aria-label",
      "Scene. W A S D or the arrow keys walk and turn; C crouches; Enter touches damage within reach; number keys jump to the marked spots.",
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
    canvas.addEventListener("pointerleave", () => (canvas.style.cursor = ""));
    // Keys are heard page-wide (so walking works before the scene is clicked) but never taken from a form control.
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", () => this.keys.clear());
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
    this.world.background = new THREE.Color(OUTSIDE[scene.outside ?? "none"]);
    const grey = scene.outside === "grey";
    this.hemi.color.set(grey ? "#eef0f2" : "#fff7ea");
    this.hemi.groundColor.set(grey ? "#a8a59e" : "#b8ab99");
    this.hemi.intensity = grey ? 2.3 : 2.4;
    this.sun.intensity = grey ? 0.45 : 1.1;
    this.rattles.clear();
    this.inReach.clear();
    this.setAimed(null);
    this.showMarkers();
    this.move = null;
    this.walkTo = null;
    this.keys.clear();
    this.press = null;
    this.placePlayer(place);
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

  // ---------------------------------------------------------------- building

  private material(color: string): THREE.MeshLambertMaterial {
    let m = this.materials.get(color);
    if (!m) {
      m = new THREE.MeshLambertMaterial({ color });
      this.materials.set(color, m);
    }
    return m;
  }

  private build(scene: Scene, faces: Face[]): Built {
    const group = new THREE.Group();
    const damage = new Map<Id, THREE.Mesh[]>();
    const tags = new Map<Id, THREE.Mesh>();
    for (const room of scene.rooms) group.add(this.buildRoom(room));
    for (const prop of scene.props) {
      const mesh = this.buildProp(prop, faces);
      group.add(mesh);
      if (prop.damage) {
        if (!damage.has(prop.damage)) damage.set(prop.damage, []);
        damage.get(prop.damage)!.push(mesh);
        mesh.userData.base = mesh.position.clone();
        if (prop.tag) tags.set(prop.damage, mesh);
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
    return { group, ways: new Walkways(scene), damage, tags, lights };
  }

  private dispose(b: Built): void {
    b.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o.geometry !== UNIT_BOX && o.geometry !== UNIT_PLANE) o.geometry.dispose();
      const shared = new Set<THREE.Material>(this.materials.values());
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
  private buildProp(prop: Prop, faces: Face[]): THREE.Mesh {
    const color = prop.color ?? "#a89a87";
    let material: THREE.Material | THREE.Material[];
    if (prop.hit) {
      material = new THREE.MeshBasicMaterial({ visible: false });
    } else if (prop.tag) {
      // Its own material, so it can glint.
      material = new THREE.MeshLambertMaterial({ color, emissive: "#fff2c8", emissiveIntensity: 0.18 });
    } else if (prop.text || prop.mark || prop.wedding) {
      const plain = this.material(color);
      const [sx, sy, sz] = prop.size;
      const thin = sx <= sy && sx <= sz ? 0 : sy <= sz ? 1 : 2;
      const [w, h] = thin === 0 ? [sz, sy] : thin === 1 ? [sx, sz] : [sx, sy];
      const painted = new THREE.MeshLambertMaterial({ map: lettering(prop, color, w, h, faces) });
      // BoxGeometry face order: +x, -x, +y, -y, +z, -z.
      material = [0, 1, 2, 3, 4, 5].map((i) => (i >> 1 === thin && !(prop.oneSide && i % 2) ? painted : plain));
    } else {
      material = this.material(color);
    }
    const mesh = new THREE.Mesh(UNIT_BOX, material);
    mesh.position.set(...prop.position);
    mesh.scale.set(...prop.size);
    mesh.rotation.y = -(prop.turn ?? 0) * DEG;
    mesh.userData.walk = !!prop.walk; // a tap on its top walks
    if (prop.damage) mesh.userData.damage = prop.damage;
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

  private get shortcuts(): Vantage[] {
    return this.scene && this.scene.markers !== false ? this.scene.vantages : [];
  }

  /** Every vantage of the moment is a shortcut, numbered in authored order. */
  private showMarkers(): void {
    this.markers.traverse((o) => {
      if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose();
    });
    this.markers.clear();
    const geometry = new THREE.CircleGeometry(0.28, 32);
    for (const to of this.shortcuts) {
      // Solid where in view, plus a faint ghost through walls so a spot in the next room can still be reached.
      const disc = new THREE.Mesh(
        geometry,
        new THREE.MeshBasicMaterial({ color: "#c2552d", transparent: true, opacity: 0.85 }),
      );
      const ghost = new THREE.Mesh(
        geometry,
        new THREE.MeshBasicMaterial({ color: "#c2552d", transparent: true, opacity: 0.2, depthTest: false }),
      );
      ghost.renderOrder = 10;
      ghost.userData.vantage = to.id;
      disc.add(ghost);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(to.position[0], to.position[1] - (to.eye ?? EYE_HEIGHT) + 0.02, to.position[2]);
      disc.userData.vantage = to.id;
      this.markers.add(disc);
    }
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

  private goTo(id: string): void {
    const to = this.vantage(id);
    // Turn to the authored view on arrival, so nobody lands facing a wall.
    const end = new THREE.Vector3(...to.position);
    const look = aim(end, to.lookAt);
    this.walkTo = null;
    if (reducedMotion()) {
      this.move = null;
      this.yaw = look.yaw;
      this.pitch = look.pitch;
      this.arrive(to);
      return;
    }
    const turn = Math.atan2(Math.sin(look.yaw - this.yaw), Math.cos(look.yaw - this.yaw));
    this.move = { from: this.camera.position.clone(), to: end, t: 0, yaw: [this.yaw, this.yaw + turn], pitch: [this.pitch, look.pitch], arrive: to };
  }

  get crouched(): boolean {
    return this.eyeGoal < (CROUCH_EYE + EYE_HEIGHT) / 2;
  }

  private toggleCrouch(): void {
    if (this.move || this.frozen) return;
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
    return t instanceof HTMLButtonElement && !e.key.startsWith("Arrow") && e.key !== "Enter" && e.key !== " ";
  }

  private onKey = (e: KeyboardEvent): void => {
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
    } else if (/^[1-9]$/.test(e.key) && this.shortcuts[Number(e.key) - 1]) {
      this.goTo(this.shortcuts[Number(e.key) - 1].id);
    } else return;
    e.preventDefault();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.key === "Control" && this.ctrlAlone && this.forScene(e)) this.toggleCrouch();
    this.ctrlAlone = false;
  };

  private onDown = (e: PointerEvent): void => {
    if (e.pointerType === "touch") this.crouchButton.style.display = "block";
    if (this.press || this.frozen) return; // one finger looks; others are ignored
    this.press = { id: e.pointerId, x: e.clientX, y: e.clientY, dragged: false, slop: e.pointerType === "touch" ? TAP_SLOP.touch : TAP_SLOP.mouse };
    this.renderer.domElement.setPointerCapture(e.pointerId);
  };

  private onMove = (e: PointerEvent): void => {
    if (e.pointerType === "mouse" && !this.press?.dragged) {
      this.hover = { x: e.clientX, y: e.clientY, due: true };
    }
    if (!this.press || this.press.id !== e.pointerId) return;
    const dx = e.clientX - this.press.x;
    const dy = e.clientY - this.press.y;
    if (!this.press.dragged && Math.hypot(dx, dy) < this.press.slop) return;
    this.press.dragged = true;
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
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    this.raycaster.far = Infinity;
    const marker = this.raycaster.intersectObject(this.markers, true).find((h) => h.object.visible && h.object.parent?.visible !== false);
    if (marker) return this.goTo(marker.object.userData.vantage as string);
    // Walls are in the hit list on purpose: what you cannot see, you cannot tap.
    const hit = firstHit(this.raycaster.intersectObject(this.content, true));
    const item = hit?.object.userData.damage as Id | undefined;
    if (item && hit && !this.inert.has(item)) {
      if (hit.distance <= TOUCH) {
        this.onDamage(item);
        return;
      }
      // Too far to touch: walk towards it.
      if (!this.move) this.walkTo = { x: hit.point.x, z: hit.point.z };
      this.onTap(null);
      return;
    }
    const figure = hit?.object.userData.figure as Figure | undefined;
    if (!figure && hit && !this.move && isFloor(hit)) {
      this.walkTo = { x: hit.point.x, z: hit.point.z };
      this.target.position.set(hit.point.x, hit.point.y + 0.02, hit.point.z);
    }
    this.onTap(figure ?? null);
  };

  private resize(): void {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    const aspect = w / h;
    const minH = THREE.MathUtils.degToRad(MIN_HORIZONTAL_FOV);
    const needed = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(minH / 2) / aspect));
    this.camera.fov = Math.min(MAX_FOV, Math.max(LANDSCAPE_FOV, needed));
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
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
    if (!this.frozen) {
      if (this.move) this.tween(dt);
      else this.walk(dt);
    }
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.target.visible = !!this.walkTo && !this.move;
    for (const m of this.markers.children) {
      const p = m.position;
      m.visible = this.move !== null || Math.hypot(p.x - this.at.x, p.z - this.at.z) > MARKER_HIDE || Math.abs(p.y - this.at.foot) > 0.5;
    }
    this.updateReach(t0);
    this.animateDamage(t0);
    if (this.hover.due) this.updateCursor();
    this.renderer.render(this.world, this.camera);
    this.frameMs += (performance.now() - t0 - this.frameMs) * 0.05;
  }

  private updateCursor(): void {
    this.hover.due = false;
    const canvas = this.renderer.domElement;
    if (this.frozen) {
      canvas.style.cursor = "";
      return;
    }
    const hit = firstHit(this.cast(this.hover.x, this.hover.y));
    const o = hit?.object;
    const live = o && o.userData.damage && !this.inert.has(o.userData.damage as Id);
    canvas.style.cursor = o && (live || o.userData.figure) ? "pointer" : "";
  }

  /** Which damage is within reach and in sight, and which of it is in the middle of the view. */
  private updateReach(now: number): void {
    const scene = this.scene;
    if (!scene?.damage?.length || now - this.lastReach < 150 || this.move) return;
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

  /** Tags glint when their damage is within reach (brightest for the one Enter touches); refused damage rattles. */
  private animateDamage(now: number): void {
    const b = this.built;
    if (!b) return;
    const pulse = reducedMotion() ? 0.5 : 0.5 + 0.5 * Math.sin(now / 260);
    for (const [item, tag] of b.tags) {
      const m = tag.material as THREE.MeshLambertMaterial;
      const rattling = this.rattles.has(item) && reducedMotion();
      m.emissive.set(rattling ? "#ff9a7a" : "#fff2c8");
      m.emissiveIntensity = item === this.aimed ? 0.45 + 0.4 * pulse : this.inReach.has(item) ? 0.3 + 0.15 * pulse : 0.15;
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

  /** A jump to a vantage, eased. */
  private tween(dt: number): void {
    const move = this.move!;
    move.t = Math.min(1, move.t + dt / MOVE_SECONDS);
    const k = move.t * move.t * (3 - 2 * move.t);
    this.camera.position.lerpVectors(move.from, move.to, k);
    // A drag during the move takes over the view.
    if (!this.press?.dragged) {
      this.yaw = THREE.MathUtils.lerp(move.yaw[0], move.yaw[1], k);
      this.pitch = THREE.MathUtils.lerp(move.pitch[0], move.pitch[1], k);
    }
    if (move.t >= 1) {
      this.move = null;
      this.arrive(move.arrive);
    }
  }

  /** Free movement: held keys first, else a tap-to-walk destination. */
  private walk(dt: number): void {
    const k = this.keys;
    const held = (...codes: string[]): number => (codes.some((c) => k.has(c)) ? 1 : 0);
    this.yaw += (held("ArrowLeft") - held("ArrowRight")) * TURN_SPEED * dt;
    this.pitch = THREE.MathUtils.clamp(this.pitch + (held("PageUp") - held("PageDown")) * PITCH_SPEED * dt, -PITCH_LIMIT, PITCH_LIMIT);

    const ahead = held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown");
    const right = held("KeyD") - held("KeyA");
    const speed = (this.crouched ? CROUCH_SPEED : WALK_SPEED) * dt;
    const height = this.eyeGoal + HEAD;
    if (this.ways && (ahead || right)) {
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

function box(center: Vec3, size: Vec3, material: THREE.Material | THREE.Material[]): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...center);
  return mesh;
}

const INK = "#1f1b16";
const FONT = "system-ui, sans-serif";

/** Texture for a w x h metre face: a photograph, or an optional mark (a sticker) then the text or a grid of it. */
function lettering(prop: Prop, background: string, w: number, h: number, faces: Face[]): THREE.CanvasTexture {
  const scale = Math.min(1200, (prop.cells ? 2048 : 1024) / Math.max(w, h));
  const canvas = document.createElement("canvas");
  const W = (canvas.width = Math.max(32, Math.round(w * scale)));
  const H = (canvas.height = Math.max(32, Math.round(h * scale)));
  const g = canvas.getContext("2d")!;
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
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

type Area = { x: number; y: number; w: number; h: number };

/** A line split into text runs and stickers ("{acorn}"). Stickers are 1.45 em wide. */
const runs = (line: string): string[] => line.split(/(\{\w+\})/).filter(Boolean);
const isMark = (run: string): boolean => run.startsWith("{");

function lineWidth(g: CanvasRenderingContext2D, line: string, size: number): number {
  g.font = `700 ${size}px ${FONT}`;
  return runs(line).reduce((sum, run) => sum + (isMark(run) ? size * 1.45 : g.measureText(run).width), 0);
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
    if (isMark(run)) {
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

/** A framed wedding photograph: the couple front on, confetti, a bouquet between them. */
function wedding(g: CanvasRenderingContext2D, people: Face[], W: number, H: number): void {
  const frame = Math.min(W, H) * 0.08;
  g.fillStyle = "#e9e4da";
  g.fillRect(frame, frame, W - 2 * frame, H - 2 * frame);
  const k = ((H - 2 * frame) * 0.9) / 1.9;
  const cards = people.map((f) => drawCutout(f, "front"));
  const total = cards.reduce((s, c) => s + (c.width / 240) * k, 0);
  let x = W / 2 - total / 2;
  for (const c of cards) {
    const [w, h] = [(c.width / 240) * k, (c.height / 240) * k];
    g.drawImage(c, x, H - frame - h, w, h);
    x += w;
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = ["#e8a0b0", "#f6f0e4", "#c8d8f0"][i % 3];
    g.fillRect(frame + ((i * 37) % 97) / 97 * (W - 2 * frame), frame + ((i * 53) % 89) / 89 * (H * 0.45), W * 0.012, W * 0.012);
  }
  for (const [dx, dy, c] of [[0, 0, "#f6f0e4"], [-0.03, 0.02, "#e8a0b0"], [0.03, 0.02, "#f6f0e4"], [0, 0.04, "#e8a0b0"]] as const) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(W / 2 + dx * W, H * 0.62 + dy * H, W * 0.03, 0, Math.PI * 2);
    g.fill();
  }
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

/**
 * Two thin standing cards crossed at the figure's fixed facing: one face-on
 * (front on the side it faces, mirrored back on the other) and one side-on
 * (a profile pointing the way it faces), so a figure reads from any
 * direction.
 */
function buildFigure(figure: Figure, face: Face): THREE.Group {
  const c = figureCards(face, figure);
  const mat = (canvas: HTMLCanvasElement): THREE.Material => {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5 });
  };
  const none = new THREE.MeshBasicMaterial({ visible: false });
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z. The front is +z; seen from +x, +z is on the viewer's left.
  const across = box([0, 0, 0], [c.across, c.h, CARD], [none, none, none, none, mat(c.front), mat(c.back)]);
  const along = box([0, 0, 0], [CARD, c.h, c.along], [mat(c.left), mat(c.right), none, none, none, none]);
  across.userData.figure = along.userData.figure = figure;
  const group = new THREE.Group();
  group.add(across, along);
  group.position.set(figure.position[0], figure.position[1] + c.h / 2, figure.position[2]);
  // Facing is clockwise from north (-z); rotation.y turns +z anticlockwise seen from above.
  group.rotation.y = (180 - figure.facing) * DEG;
  return group;
}
