import * as THREE from "three";
import { cardSize, drawCutout } from "../art/cutout";
import {
  EYE_HEIGHT,
  type Face,
  type Figure,
  type Moment,
  type Opening,
  type Prop,
  type Room,
  type Vantage,
  type Vec3,
} from "../game/types";

const DOOR_HEIGHT = 2.1;
const WALL_THICKNESS = 0.08;
const CARD = 0.025; // cutout thickness, metres
const TAP_SLOP = 6; // px of movement before a press counts as a drag
const MOVE_SECONDS = 0.45;
const LANDSCAPE_FOV = 62; // vertical degrees
const MIN_HORIZONTAL_FOV = 58; // keeps tall screens from feeling like a slot
const MAX_FOV = 95;
const DEG = Math.PI / 180;
const KEY_TURN = 8 * DEG;

/**
 * Grey-box 3D view of one frozen moment. The player stands on fixed vantage
 * points, drags (or uses arrow keys) to look, taps a floor marker (or presses
 * its number) to move, and taps a figure to report it. Figures are flat cards
 * at fixed facings. Words exist only as lettering on props. Knows nothing
 * about the notebook.
 */
export class SceneViewer {
  /** A tap landed on a figure, or (null) on anything else. */
  onTap: (figure: Figure | null) => void = () => {};

  private renderer = new THREE.WebGLRenderer({ antialias: true });
  private camera = new THREE.PerspectiveCamera(LANDSCAPE_FOV, 1, 0.05, 100);
  private world = new THREE.Scene();
  private content = new THREE.Group();
  private markers = new THREE.Group();
  private raycaster = new THREE.Raycaster();
  private moment: Moment | null = null;
  private here: Vantage | null = null;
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
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "Scene. Arrow keys look around; number keys move to the marked spots.");
    host.appendChild(canvas);

    canvas.addEventListener("pointerdown", this.onDown);
    canvas.addEventListener("pointermove", this.onMove);
    canvas.addEventListener("pointerup", this.onUp);
    canvas.addEventListener("pointercancel", () => (this.press = null));
    canvas.addEventListener("keydown", this.onKey);
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  load(moment: Moment, faces: Face[]): void {
    this.moment = moment;
    this.content.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat() as THREE.MeshBasicMaterial[]) {
        m.map?.dispose();
        m.dispose();
      }
    });
    this.content.clear();
    for (const room of moment.rooms) this.content.add(buildRoom(room));
    for (const prop of moment.props) this.content.add(buildProp(prop));
    for (const figure of moment.figures) {
      const face = faces.find((f) => f.id === figure.face);
      if (!face) throw new Error(`Unknown face "${figure.face}"`);
      this.content.add(buildFigure(figure, face));
    }
    const start = this.vantage(moment.start);
    this.camera.position.set(...start.position);
    ({ yaw: this.yaw, pitch: this.pitch } = aim(this.camera.position, start.lookAt));
    this.move = null;
    this.here = start;
    this.showMarkers(start);
  }

  private vantage(id: string): Vantage {
    const v = this.moment?.vantages.find((v) => v.id === id);
    if (!v) throw new Error(`Unknown vantage "${id}"`);
    return v;
  }

  private showMarkers(from: Vantage): void {
    this.markers.clear();
    for (const id of from.links) {
      const to = this.vantage(id);
      // Solid where in view, plus a faint ghost through walls so a spot in the next room can still be reached.
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(0.28, 32),
        new THREE.MeshBasicMaterial({ color: "#c2552d", transparent: true, opacity: 0.85 }),
      );
      const ghost = new THREE.Mesh(
        disc.geometry,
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

  private goTo(id: string): void {
    const to = this.vantage(id);
    // Turn to the authored view on arrival, so nobody lands facing a wall.
    const end = new THREE.Vector3(...to.position);
    const look = aim(end, to.lookAt);
    const turn = Math.atan2(Math.sin(look.yaw - this.yaw), Math.cos(look.yaw - this.yaw));
    this.move = { from: this.camera.position.clone(), to: end, t: 0, yaw: [this.yaw, this.yaw + turn], pitch: [this.pitch, look.pitch] };
    this.here = to;
    this.showMarkers(to);
  }

  private onKey = (e: KeyboardEvent): void => {
    const turns: Record<string, [number, number]> = {
      ArrowLeft: [KEY_TURN, 0], ArrowRight: [-KEY_TURN, 0], ArrowUp: [0, KEY_TURN], ArrowDown: [0, -KEY_TURN],
    };
    const link = /^[1-9]$/.test(e.key) ? this.here?.links[Number(e.key) - 1] : undefined;
    if (turns[e.key]) {
      this.yaw += turns[e.key][0];
      this.pitch = THREE.MathUtils.clamp(this.pitch + turns[e.key][1], -1.2, 1.2);
    } else if (link) {
      this.goTo(link);
    } else return;
    e.preventDefault();
  };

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
    const marker = this.raycaster.intersectObject(this.markers, true)[0];
    if (marker) return this.goTo(marker.object.userData.vantage as string);
    // Walls are in the hit list on purpose: what you cannot see, you cannot tap.
    const hit = this.raycaster.intersectObject(this.content, true)[0];
    this.onTap((hit?.object.userData.figure as Figure | undefined) ?? null);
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
    this.renderer.render(this.world, this.camera);
  }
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

function buildRoom(room: Room): THREE.Group {
  const group = new THREE.Group();
  group.position.y = room.y ?? 0;
  const [x0, z0] = room.min;
  const [x1, z1] = room.max;
  const plane = (color: string, y: number, up: boolean): void => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshLambertMaterial({ color }));
    mesh.rotation.x = up ? -Math.PI / 2 : Math.PI / 2;
    mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    group.add(mesh);
  };
  plane(room.floor ?? "#c9b79c", 0, true);
  if (!room.sky) plane("#efe8dc", room.height, false);

  const wallMat = new THREE.MeshLambertMaterial({ color: "#f6f0e4" });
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
      group.add(
        box(
          alongX ? [mid, (y0 + y1) / 2, fixed] : [fixed, (y0 + y1) / 2, mid],
          alongX ? [to - from, y1 - y0, WALL_THICKNESS] : [WALL_THICKNESS, y1 - y0, to - from],
          wallMat,
        ),
      );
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

const INK = "#1f1b16";
const FONT = "system-ui, sans-serif";

/** Lettering and marks go on the two largest opposite faces, so a sign reads from either side. */
function buildProp(prop: Prop): THREE.Mesh {
  const color = prop.color ?? "#a89a87";
  const plain = new THREE.MeshLambertMaterial({ color });
  let material: THREE.Material | THREE.Material[] = plain;
  if (prop.text || prop.mark) {
    const [sx, sy, sz] = prop.size;
    const thin = sx <= sy && sx <= sz ? 0 : sy <= sz ? 1 : 2;
    const [w, h] = thin === 0 ? [sz, sy] : thin === 1 ? [sx, sz] : [sx, sy];
    const painted = new THREE.MeshLambertMaterial({ map: lettering(prop, color, w, h) });
    // BoxGeometry face order: +x, -x, +y, -y, +z, -z.
    material = [0, 1, 2, 3, 4, 5].map((i) => (i >> 1 === thin ? painted : plain));
  }
  const mesh = box(prop.position, prop.size, material);
  mesh.rotation.y = -(prop.turn ?? 0) * DEG;
  return mesh;
}

/** Texture for a w x h metre face: an optional mark (its word in small caps in a circle), then the text. */
function lettering(prop: Prop, background: string, w: number, h: number): THREE.CanvasTexture {
  const scale = Math.min(1200, 1024 / Math.max(w, h));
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
    g.lineWidth = d * 0.05;
    g.beginPath();
    g.arc(cx, cy, d / 2 - g.lineWidth, 0, Math.PI * 2);
    g.stroke();
    smallCaps(g, prop.mark, cx, cy, d * 0.75);
    if (prop.text) {
      area = wide
        ? { x: cx + d / 2, y: 0, w: W - cx - d / 2, h: H }
        : { x: 0, y: cy + d / 2, w: W, h: H - cy - d / 2 };
    }
  }
  if (prop.text) {
    const lines = prop.text.split("\n");
    g.font = `700 100px ${FONT}`;
    const widest = Math.max(...lines.map((l) => g.measureText(l).width));
    const size = Math.min((area.h * 0.7) / lines.length, (100 * area.w * 0.88) / widest);
    g.font = `700 ${size}px ${FONT}`;
    lines.forEach((line, i) =>
      g.fillText(line, area.x + area.w / 2, area.y + area.h / 2 + (i - (lines.length - 1) / 2) * size * 1.15),
    );
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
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
 * A thin standing card at the figure's fixed facing: the front drawn on the
 * side it faces, the mirrored back on the other, a darker edge between. The
 * cat is drawn side-on, so its card runs along its facing.
 */
function buildFigure(figure: Figure, face: Face): THREE.Mesh {
  const [W, H] = cardSize(face, figure);
  const side = (s: "front" | "back"): THREE.Material => {
    const texture = new THREE.CanvasTexture(drawCutout(face, s, figure));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.5 });
  };
  const edge = new THREE.MeshBasicMaterial({ color: new THREE.Color(face.color).multiplyScalar(0.6) });
  const none = new THREE.MeshBasicMaterial({ visible: false });
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z. The front is +z.
  const mesh = box([figure.position[0], figure.position[1] + H / 2, figure.position[2]], [W, H, CARD],
    [edge, edge, none, none, side("front"), side("back")]);
  // Facing is clockwise from north (-z); rotation.y turns +z anticlockwise seen from above.
  mesh.rotation.y = (face.cat ? 90 - figure.facing : 180 - figure.facing) * DEG;
  mesh.userData.figure = figure;
  return mesh;
}
