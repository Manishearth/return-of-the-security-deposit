import * as THREE from "three";
import type { Figure, Opening, Prop, Room, Scene as GameScene, Vantage, Vec3 } from "../game/types";
import { faceColor } from "../game/state";

/** Something the player looked at. */
export type Target = { kind: "figure"; figure: Figure } | { kind: "prop"; prop: Prop };

const DOOR_HEIGHT = 2.1;
const WALL_THICKNESS = 0.08;
const TAP_SLOP = 6; // px of movement before a press counts as a drag
const MOVE_SECONDS = 0.45;
const LANDSCAPE_FOV = 62; // vertical degrees
const MIN_HORIZONTAL_FOV = 58; // keeps tall screens from feeling like a slot
const MAX_FOV = 95;

/**
 * Grey-box 3D view of one frozen scene. The player stands on fixed vantage
 * points, drags to look, taps a floor marker to move and taps a figure or
 * prop to inspect it. Knows nothing about the notebook.
 */
export class SceneViewer {
  onInspect: (target: Target | null) => void = () => {};

  private renderer = new THREE.WebGLRenderer({ antialias: true });
  private camera = new THREE.PerspectiveCamera(LANDSCAPE_FOV, 1, 0.05, 100);
  private world = new THREE.Scene();
  private content = new THREE.Group();
  private markers = new THREE.Group();
  private billboards: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();
  private scene: GameScene | null = null;
  private yaw = 0;
  private pitch = 0;
  private move: {
    from: THREE.Vector3;
    to: THREE.Vector3;
    t: number;
    yaw: [number, number];
    pitch: [number, number];
  } | null = null;
  private press: { x: number; y: number; dragged: boolean } | null = null;
  private clock = new THREE.Clock();

  constructor(private host: HTMLElement) {
    this.world.background = new THREE.Color("#efe6d6");
    this.world.add(new THREE.HemisphereLight("#fff7ea", "#b8ab99", 2.4));
    const sun = new THREE.DirectionalLight("#ffffff", 1.1);
    sun.position.set(3, 6, 2);
    this.world.add(sun, this.content, this.markers);
    this.camera.rotation.order = "YXZ";

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const canvas = this.renderer.domElement;
    canvas.style.touchAction = "none";
    canvas.style.display = "block";
    host.appendChild(canvas);

    canvas.addEventListener("pointerdown", this.onDown);
    canvas.addEventListener("pointermove", this.onMove);
    canvas.addEventListener("pointerup", this.onUp);
    canvas.addEventListener("pointercancel", () => (this.press = null));
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  load(scene: GameScene): void {
    this.scene = scene;
    this.content.clear();
    this.billboards = [];
    for (const room of scene.rooms) this.content.add(buildRoom(room));
    for (const prop of scene.props) this.content.add(buildProp(prop));
    for (const figure of scene.figures) {
      const mesh = buildFigure(figure);
      this.billboards.push(mesh);
      this.content.add(mesh);
    }
    const start = this.vantage(scene.start);
    this.camera.position.set(...start.position);
    ({ yaw: this.yaw, pitch: this.pitch } = aim(this.camera.position, start.lookAt));
    this.move = null;
    this.showMarkers(start);
  }

  private vantage(id: string): Vantage {
    const v = this.scene?.vantages.find((v) => v.id === id);
    if (!v) throw new Error(`Unknown vantage "${id}"`);
    return v;
  }

  private showMarkers(from: Vantage): void {
    this.markers.clear();
    for (const id of from.links) {
      const to = this.vantage(id);
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(0.32, 32),
        new THREE.MeshBasicMaterial({ color: "#c2552d", transparent: true, opacity: 0.85 }),
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(to.position[0], 0.02, to.position[2]);
      disc.userData.vantage = to.id;
      this.markers.add(disc);
    }
  }

  private onDown = (e: PointerEvent): void => {
    this.press = { x: e.clientX, y: e.clientY, dragged: false };
    this.renderer.domElement.setPointerCapture(e.pointerId);
  };

  private onMove = (e: PointerEvent): void => {
    if (!this.press) return;
    const dx = e.clientX - this.press.x;
    const dy = e.clientY - this.press.y;
    if (!this.press.dragged && Math.hypot(dx, dy) < TAP_SLOP) return;
    this.press.dragged = true;
    // Dragging pulls the world with the finger, like panning a photo.
    const perPixel = THREE.MathUtils.degToRad(this.camera.fov) / this.host.clientHeight;
    this.yaw += dx * perPixel;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * perPixel, -1.2, 1.2);
    this.press.x = e.clientX;
    this.press.y = e.clientY;
  };

  private onUp = (e: PointerEvent): void => {
    const press = this.press;
    this.press = null;
    if (!press || press.dragged) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    // Walls are in the hit list on purpose: what you cannot see, you cannot tap.
    const hit = this.raycaster.intersectObjects([this.content, this.markers], true)[0];
    const data = hit?.object.userData ?? {};
    if (data.vantage) {
      const to = this.vantage(data.vantage);
      // Turn to the authored view on arrival, so nobody lands facing a wall.
      const end = new THREE.Vector3(...to.position);
      const look = aim(end, to.lookAt);
      const turn = Math.atan2(Math.sin(look.yaw - this.yaw), Math.cos(look.yaw - this.yaw));
      this.move = {
        from: this.camera.position.clone(),
        to: end,
        t: 0,
        yaw: [this.yaw, this.yaw + turn],
        pitch: [this.pitch, look.pitch],
      };
      this.showMarkers(to);
    } else {
      this.onInspect((data.target as Target | undefined) ?? null);
    }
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

  private frame(): void {
    const dt = this.clock.getDelta();
    if (this.move) {
      this.move.t = Math.min(1, this.move.t + dt / MOVE_SECONDS);
      const k = this.move.t * this.move.t * (3 - 2 * this.move.t);
      this.camera.position.lerpVectors(this.move.from, this.move.to, k);
      // A drag during the move takes over the view.
      if (!this.press?.dragged) {
        this.yaw = THREE.MathUtils.lerp(this.move.yaw[0], this.move.yaw[1], k);
        this.pitch = THREE.MathUtils.lerp(this.move.pitch[0], this.move.pitch[1], k);
      }
      if (this.move.t >= 1) this.move = null;
    }
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    for (const b of this.billboards) {
      b.rotation.y = Math.atan2(this.camera.position.x - b.position.x, this.camera.position.z - b.position.z);
    }
    this.renderer.render(this.world, this.camera);
  }
}

/** Camera yaw and pitch that look from `from` towards `at`. */
function aim(from: THREE.Vector3, at: Vec3): { yaw: number; pitch: number } {
  const dir = new THREE.Vector3(...at).sub(from);
  return { yaw: Math.atan2(-dir.x, -dir.z), pitch: Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) };
}

function box(center: Vec3, size: Vec3, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...center);
  return mesh;
}

function buildRoom(room: Room): THREE.Group {
  const group = new THREE.Group();
  const [x0, z0] = room.min;
  const [x1, z1] = room.max;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(x1 - x0, z1 - z0),
    new THREE.MeshLambertMaterial({ color: "#c9b79c" }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  group.add(floor);

  const wallMat = new THREE.MeshLambertMaterial({ color: "#f6f0e4" });
  const sides: [Opening["wall"], number, number, number][] = [
    ["n", z0, x0, x1],
    ["s", z1, x0, x1],
    ["w", x0, z0, z1],
    ["e", x1, z0, z1],
  ];
  for (const [wall, fixed, a, b] of sides) {
    const alongX = wall === "n" || wall === "s";
    const piece = (from: number, to: number, y0: number, y1: number): void => {
      if (to - from < 1e-3 || y1 - y0 < 1e-3) return;
      const len = to - from;
      const mid = (from + to) / 2;
      group.add(
        box(
          alongX ? [mid, (y0 + y1) / 2, fixed] : [fixed, (y0 + y1) / 2, mid],
          alongX ? [len, y1 - y0, WALL_THICKNESS] : [WALL_THICKNESS, y1 - y0, len],
          wallMat,
        ),
      );
    };
    const gaps = (room.openings ?? []).filter((o) => o.wall === wall).sort((p, q) => p.from - q.from);
    let cursor = a;
    for (const gap of gaps) {
      piece(cursor, gap.from, 0, room.height);
      piece(gap.from, gap.to, DOOR_HEIGHT, room.height);
      cursor = gap.to;
    }
    piece(cursor, b, 0, room.height);
  }
  return group;
}

function buildProp(prop: Prop): THREE.Mesh {
  const mesh = box(
    prop.position,
    prop.size,
    new THREE.MeshLambertMaterial({ color: prop.inspect ? "#7d8f86" : "#a89a87" }),
  );
  mesh.userData.target = { kind: "prop", prop } satisfies Target;
  return mesh;
}

/** A flat cardboard stand-in: coloured body, head, and the appearance as a caption. */
function buildFigure(figure: Figure): THREE.Mesh {
  const W = 0.75;
  const H = 1.8;
  const canvas = document.createElement("canvas");
  canvas.width = 300;
  canvas.height = 720;
  const g = canvas.getContext("2d")!;
  g.fillStyle = faceColor(figure.appearance);
  g.beginPath();
  g.arc(150, 95, 70, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.roundRect(55, 180, 190, 520, 60);
  g.fill();
  g.fillStyle = "#1f1b16";
  g.font = "600 30px system-ui, sans-serif";
  g.textAlign = "center";
  const words = figure.appearance.split(" ");
  words.forEach((word, i) => g.fillText(word, 150, 400 + (i - (words.length - 1) / 2) * 38));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }),
  );
  mesh.position.set(figure.position[0], figure.position[1] + H / 2, figure.position[2]);
  mesh.userData.target = { kind: "figure", figure } satisfies Target;
  return mesh;
}
