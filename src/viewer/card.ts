import * as THREE from "three";
import { S } from "../game/house";
import { ceilingRects, floorRects, rectsMinus, type Opening, type Prop, type Rect, type Room, type Scene, type Vec3 } from "../game/types";
import type { Look, Quality } from "./looks";
import { ORIGIN, TILE, TINTED, paperGrain, surface, type Slot } from "./surfaces";
import { DOOR_HEIGHT, WALL_THICKNESS } from "./walk";

// The "card" look: the house as a card model painted in flat gouache. Built
// procedurally from the room data; nothing here changes collision, and
// nothing added near an opening stands proud of the wall (trim there is
// painted flat on the wall), so every doorway and window is exactly as wide
// and as see-through as in the plain look. Decoration never takes taps.

const HALF = WALL_THICKNESS / 2;
const TRIM = "#ede7da";
const WALL = "#f0eadd";
/** Trim that stands proud of the wall stops this far short of an opening; the last bit is painted flat. */
const CLEAR = 0.12;
/** Architrave and window frame width, painted flat round openings. */
const FRAME = 0.07;

// ---------------------------------------------------------------- per-room paint

type Band = { to: number; slot?: Slot; color?: string };
const HALL: Band[] = [{ to: 0.9, color: "#b6bea2" }, { to: 99, slot: "wall-hall" }];
const WALL_BANDS: Record<string, Band[]> = {
  hall: HALL,
  stairwell: HALL,
  upHall: HALL,
  kitchen: [{ to: 1.4, slot: "wall-kitchen" }, { to: 99, color: "#ebe4d1" }],
  dining: [{ to: 99, slot: "wall-dining" }],
  living: [{ to: 99, slot: "wall-living" }],
  pantry: [{ to: 99, slot: "wall-pantry" }],
  sunroom: [{ to: 99, slot: "wall-sunroom" }],
  bigBedroom: [{ to: 99, slot: "wall-bedroom" }],
  devRoom: [{ to: 99, slot: "wall-bedroom" }],
  adeyemiRoom: [{ to: 99, slot: "wall-bedroom" }],
  tamsinRoom: [{ to: 99, slot: "wall-bedroom" }],
  basement: [{ to: 99, slot: "wall-basement" }],
  cellarway: [{ to: 99, slot: "wall-cellar" }],
  backStair: [{ to: 99, slot: "wall-cellar" }],
  shed: [{ to: 99, slot: "wall-shed" }],
};

const FLOORS: Record<string, Slot> = {
  hall: "floor-boards", stairwell: "floor-boards", upHall: "floor-boards", pantry: "floor-boards",
  dining: "floor-parquet", kitchen: "floor-lino", living: "floor-carpet", sunroom: "floor-boards",
  bigBedroom: "floor-boards", devRoom: "floor-boards", adeyemiRoom: "floor-boards", tamsinRoom: "floor-boards",
  basement: "floor-concrete", cellarway: "floor-concrete", backStair: "floor-concrete", well: "floor-concrete",
  trench: "floor-concrete", shed: "floor-shed", porch: "ground-paving", patio: "ground-paving",
  pavement: "ground-slabs", drive: "ground-gravel",
  frontLawn: "ground-lawn", lawnWest: "ground-lawn", lawnEast: "ground-lawn", nook: "ground-lawn",
  sideWest: "ground-lawn", garden: "ground-lawn",
};

/** Props of these colours are painted with a surface (world-mapped), when they are plain fixtures. */
const PROP_SLOTS: Record<string, Slot> = {
  "#9a6a52": "wall-brick", "#7a6248": "fence-planks", "#8c7354": "fence-planks", "#a49c8e": "ground-paving",
  "#4a4846": "ground-asphalt", "#5a4030": "ground-soil", "#c9b08a": "door-paint", "#5f4a3a": "door-paint",
  "#6f5a3e": "door-paint", "#9d978c": "floor-concrete",
};

/** Rooms without skirting, rails or cornice. */
const NO_TRIM = new Set(["shed", "basement", "cellarway", "backStair"]);
/** Windows that keep exactly what the data gives them (the basement's frosted and broken panes). */
const NO_GLASS = new Set(["basement"]);
/** The height range of an opening beside the end of a wall piece. */
type Span = [bottom: number, top: number] | null;
type Piece = { from: number; to: number; lo: number; hi: number; openLo: Span; openHi: Span };

const isOutdoorRoom = (r: Room): boolean => !!r.sky && (r.walls ?? "nsew") === "";
const isWindow = (o: Opening): boolean => (o.bottom ?? 0) > 0.05 && (o.top ?? DOOR_HEIGHT) - (o.bottom ?? 0) < 2.05;

// ---------------------------------------------------------------- materials

const PARS_V = /* glsl */ `
varying vec3 vCardPos;
varying vec3 vCardN;`;
const MAIN_V = /* glsl */ `
vCardPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vCardN = normalize(mat3(modelMatrix) * objectNormal);`;
const PARS_F = /* glsl */ `
varying vec3 vCardPos;
varying vec3 vCardN;
uniform float uCardStep;
uniform float uCardSoft;
uniform float uCardLit;
uniform float uCardSun;
uniform vec3 uCardAmb;
uniform float uCardId;
uniform sampler2D uCardGrain;
uniform float uCardGrainAmt;`;
const GRAIN_F = /* glsl */ `
{
  vec3 an = abs(vCardN);
  vec2 gp = an.y > max(an.x, an.z) ? vCardPos.xz : (an.x > an.z ? vCardPos.zy : vCardPos.xy);
  float gr = texture2D(uCardGrain, gp * 2.0).r;
  diffuseColor.rgb *= 1.0 + (gr - 0.5) * uCardGrainAmt;
}`;
/** Direct light to two flat tones: lit, or not at all (the ambient is the darker tone). */
const TONE_F = /* glsl */ `
{
  float lumA = max(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  vec3 dl = reflectedLight.directDiffuse;
  float l = dot(dl, vec3(0.2126, 0.7152, 0.0722)) * PI / lumA;
  float q = smoothstep(uCardStep - uCardSoft, uCardStep + uCardSoft, l);
  reflectedLight.directDiffuse = dl / max(l, 1e-4) * q * uCardLit;
  reflectedLight.indirectDiffuse *= uCardAmb;
}`;

type MatOpts = { color?: string; slot?: Slot; outdoor?: boolean; offset?: 0 | 1 | 2; side?: THREE.Side; tint?: string; bright?: number };

/** Materials and the shared lighting uniforms of the card look. */
export class Kit {
  readonly u = {
    step: { value: 0.25 },
    soft: { value: 0.04 },
    lit: { value: 1.1 },
    indoorSun: { value: 0 },
    one: { value: 1 },
    indoorAmb: { value: new THREE.Vector3(1, 1, 1) },
    outdoorAmb: { value: new THREE.Vector3(1, 1, 1) },
    grain: { value: paperGrain() },
    grainAmt: { value: 0.09 },
    figTint: { value: new THREE.Vector3(1, 1, 1) },
    rimPx: { value: 1.4 },
    rimColor: { value: new THREE.Color("#fbf6ec") },
    shade: { value: 1 },
    pool: { value: new THREE.Color("#ffe2b0") },
  };
  private mats = new Map<string, THREE.Material>();
  private ids = 0;

  /** Every material the kit owns (shared between scenes; never disposed with one). */
  all(): Iterable<THREE.Material> {
    return this.mats.values();
  }

  /** A painted surface: a flat colour, or a slot's texture; lit in two tones. */
  mat(o: MatOpts): THREE.MeshLambertMaterial {
    const key = JSON.stringify(o);
    let m = this.mats.get(key) as THREE.MeshLambertMaterial | undefined;
    if (!m) {
      const tinted = o.slot && TINTED.has(o.slot);
      m = new THREE.MeshLambertMaterial({
        color: o.slot ? (tinted ? o.tint ?? "#ffffff" : "#ffffff") : o.color ?? "#a89a87",
        map: o.slot ? surface(o.slot) : null,
        side: o.side ?? THREE.FrontSide,
      });
      if (o.bright) m.color.multiplyScalar(o.bright);
      if (o.offset) {
        m.polygonOffset = true;
        m.polygonOffsetFactor = -1;
        m.polygonOffsetUnits = o.offset === 2 ? -8 : -4;
      }
      this.patch(m, !!o.outdoor);
      this.mats.set(key, m);
    }
    return m;
  }

  /** A material made once and shared by every scene. */
  shared<T extends THREE.Material>(key: string, make: () => T): T {
    let m = this.mats.get(key) as T | undefined;
    if (!m) {
      m = make();
      this.mats.set(key, m);
    }
    return m;
  }

  /** Turn a Lambert material into a card surface: two-tone light, paper grain, and an id for the ink pass. */
  patch(m: THREE.MeshLambertMaterial, outdoor: boolean): void {
    const id = { value: (((this.ids++ * 37) % 250) + 3) / 255 };
    const u = this.u;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        uCardStep: u.step, uCardSoft: u.soft, uCardLit: u.lit, uCardSun: outdoor ? u.one : u.indoorSun,
        uCardAmb: outdoor ? u.outdoorAmb : u.indoorAmb, uCardId: id, uCardGrain: u.grain, uCardGrainAmt: u.grainAmt,
      });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>${PARS_V}`)
        .replace("#include <project_vertex>", `#include <project_vertex>${MAIN_V}`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>${PARS_F}`)
        .replace("#include <map_fragment>", `#include <map_fragment>${GRAIN_F}`)
        .replace(
          "#include <lights_fragment_begin>",
          THREE.ShaderChunk.lights_fragment_begin.replace(
            "getDirectionalLightInfo( directionalLight, directLight );",
            "getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= uCardSun;",
          ),
        )
        .replace("#include <aomap_fragment>", `#include <aomap_fragment>${TONE_F}`)
        .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n\tgl_FragColor.a = uCardId;");
    };
    m.customProgramCacheKey = () => "card-surface";
  }

  /** Figure cards: the drawing as is, optionally with a thin paper-white rim inside its edge, and dimmed at night. */
  figure(rim: boolean): (canvas: HTMLCanvasElement) => THREE.Material {
    const u = this.u;
    return (canvas) => {
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      const m = new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5 });
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, { uFigTint: u.figTint, uRimPx: u.rimPx, uRimColor: u.rimColor });
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", "#include <common>\nuniform vec3 uFigTint;\nuniform float uRimPx;\nuniform vec3 uRimColor;")
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>
${rim ? `{
  vec2 du = fwidth(vMapUv) * uRimPx;
  float m = 1.0;
  m = min(m, texture2D(map, vMapUv + vec2(du.x, 0.0)).a);
  m = min(m, texture2D(map, vMapUv - vec2(du.x, 0.0)).a);
  m = min(m, texture2D(map, vMapUv + vec2(0.0, du.y)).a);
  m = min(m, texture2D(map, vMapUv - vec2(0.0, du.y)).a);
  m = min(m, texture2D(map, vMapUv + du * 0.7).a);
  m = min(m, texture2D(map, vMapUv - du * 0.7).a);
  m = min(m, texture2D(map, vMapUv + vec2(du.x, -du.y) * 0.7).a);
  m = min(m, texture2D(map, vMapUv + vec2(-du.x, du.y) * 0.7).a);
  // A card seen nearly edge-on is squeezed across: no rim there, or it becomes a white stripe.
  vec2 ts = vec2(textureSize(map, 0));
  float squeeze = (fwidth(vMapUv.x) * ts.x) / max(fwidth(vMapUv.y) * ts.y, 1e-6);
  float rim = (1.0 - smoothstep(0.35, 0.6, m)) * step(0.5, diffuseColor.a) * (1.0 - smoothstep(2.0, 3.5, squeeze));
  diffuseColor.rgb = mix(diffuseColor.rgb, uRimColor, rim);
}` : ""}
diffuseColor.rgb *= uFigTint;`,
          );
      };
      m.customProgramCacheKey = () => (rim ? "card-figure-rim" : "card-figure");
      return m;
    };
  }
}

// ---------------------------------------------------------------- geometry batches

interface Batch {
  mat: THREE.Material;
  pick: boolean;
  floor: boolean;
  walk: boolean;
  cast: boolean;
  layer: number;
  p: number[];
  n: number[];
  t: number[];
  i: number[];
}

type UV = (p: THREE.Vector3, n: THREE.Vector3) => [number, number];
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** Coordinates to a 0.1 mm grid, so pieces built from different rooms meet without cracks. */
const snap = (v: number): number => Math.round(v * 1e4) / 1e4;

/** World-space texture coordinates for a slot: plan for floors, along-and-up for walls. */
function worldUV(slot: Slot | undefined, yBase = 0): UV {
  const tile = slot ? TILE[slot] : 1;
  const [ox, oz] = (slot && ORIGIN[slot]) || [0, 0];
  return (p, n) => {
    const ax = Math.abs(n.x);
    const ay = Math.abs(n.y);
    const az = Math.abs(n.z);
    if (ay >= ax && ay >= az) return [(p.x - ox) / tile, -(p.z - oz) / tile];
    if (ax >= az) return [p.z / tile, (p.y - yBase) / tile];
    return [p.x / tile, (p.y - yBase) / tile];
  };
}

class Batches {
  private map = new Map<string, Batch>();

  get(mat: THREE.Material, o: { pick?: boolean; floor?: boolean; walk?: boolean; cast?: boolean; layer?: number } = {}): Batch {
    const key = `${mat.uuid}|${o.pick ? 1 : 0}${o.floor ? 1 : 0}${o.walk ? 1 : 0}${o.cast ? 1 : 0}${o.layer ?? 0}`;
    let b = this.map.get(key);
    if (!b) {
      b = { mat, pick: !!o.pick, floor: !!o.floor, walk: !!o.walk, cast: !!o.cast, layer: o.layer ?? 0, p: [], n: [], t: [], i: [] };
      this.map.set(key, b);
    }
    return b;
  }

  /** A quad o, o+U, o+U+V, o+V, facing `want`. */
  quad(b: Batch, o: THREE.Vector3, U: THREE.Vector3, Vv: THREE.Vector3, want: THREE.Vector3, uv: UV): void {
    const n = want.clone().normalize();
    const base = b.p.length / 3;
    const corners = [o, o.clone().add(U), o.clone().add(U).add(Vv), o.clone().add(Vv)];
    for (const c of corners) {
      b.p.push(snap(c.x), snap(c.y), snap(c.z));
      b.n.push(n.x, n.y, n.z);
      b.t.push(...uv(c, n));
    }
    const flip = U.clone().cross(Vv).dot(n) < 0;
    if (flip) b.i.push(base, base + 2, base + 1, base, base + 3, base + 2);
    else b.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /** A triangle facing `want`. */
  tri(b: Batch, a: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, want: THREE.Vector3, uv: UV): void {
    const n = want.clone().normalize();
    const base = b.p.length / 3;
    for (const v of [a, c, d]) {
      b.p.push(snap(v.x), snap(v.y), snap(v.z));
      b.n.push(n.x, n.y, n.z);
      b.t.push(...uv(v, n));
    }
    const flip = c.clone().sub(a).cross(d.clone().sub(a)).dot(n) < 0;
    if (flip) b.i.push(base, base + 2, base + 1);
    else b.i.push(base, base + 1, base + 2);
  }

  /** An axis-aligned box from corner to corner, all six faces. */
  box(b: Batch, lo: THREE.Vector3, hi: THREE.Vector3, uv: UV, skip: string = ""): void {
    const d = hi.clone().sub(lo);
    if (d.x <= 1e-4 || d.y <= 1e-4 || d.z <= 1e-4) return;
    const X = V(d.x, 0, 0);
    const Y = V(0, d.y, 0);
    const Z = V(0, 0, d.z);
    if (!skip.includes("-x")) this.quad(b, lo, Z, Y, V(-1, 0, 0), uv);
    if (!skip.includes("+x")) this.quad(b, V(hi.x, lo.y, lo.z), Z, Y, V(1, 0, 0), uv);
    if (!skip.includes("-y")) this.quad(b, lo, X, Z, V(0, -1, 0), uv);
    if (!skip.includes("+y")) this.quad(b, V(lo.x, hi.y, lo.z), X, Z, V(0, 1, 0), uv);
    if (!skip.includes("-z")) this.quad(b, lo, X, Y, V(0, 0, -1), uv);
    if (!skip.includes("+z")) this.quad(b, V(lo.x, lo.y, hi.z), X, Y, V(0, 0, 1), uv);
  }

  /** Any indexed or non-indexed geometry, transformed; texture coordinates kept, or remade in world space. */
  geometry(b: Batch, g: THREE.BufferGeometry, matrix: THREE.Matrix4, uv?: UV): void {
    const pos = g.getAttribute("position");
    const nor = g.getAttribute("normal");
    const tex = g.getAttribute("uv");
    const nm = new THREE.Matrix3().getNormalMatrix(matrix);
    const base = b.p.length / 3;
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) {
      p.fromBufferAttribute(pos, k).applyMatrix4(matrix);
      if (nor) n.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize();
      else n.set(0, 0, 1).applyMatrix3(nm).normalize();
      b.p.push(p.x, p.y, p.z);
      b.n.push(n.x, n.y, n.z);
      if (uv) b.t.push(...uv(p, n));
      else if (tex) b.t.push(tex.getX(k), tex.getY(k));
      else b.t.push(0, 0);
    }
    const index = g.getIndex();
    if (index) for (let k = 0; k < index.count; k++) b.i.push(base + index.getX(k));
    else for (let k = 0; k < pos.count; k++) b.i.push(base + k);
  }

  meshes(): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const b of this.map.values()) {
      if (!b.i.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(b.p, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(b.t, 2));
      g.setIndex(b.i);
      g.computeBoundingSphere();
      g.computeBoundingBox();
      const mesh = new THREE.Mesh(g, b.mat);
      mesh.matrixAutoUpdate = false;
      if (b.floor) mesh.userData.floor = true;
      if (b.walk) mesh.userData.walk = true;
      if (!b.pick) mesh.raycast = () => {};
      mesh.castShadow = b.cast;
      mesh.receiveShadow = true;
      mesh.layers.set(b.layer);
      out.push(mesh);
    }
    return out;
  }
}

// ---------------------------------------------------------------- soft shade and pooled light

/** Contact shadows: strips along wall bottoms and soft blobs under things, one multiply-blended mesh. */
class Shade {
  private p: number[] = [];
  private t: number[] = [];
  private s: number[] = [];
  private i: number[] = [];

  /** A quad lying on the ground at height y: corners in plan, with atlas uvs. */
  private flat(c: [number, number][], y: number, uv: [number, number][], strength: number): void {
    const base = this.p.length / 3;
    c.forEach(([x, z], k) => {
      this.p.push(x, y, z);
      this.t.push(...uv[k]);
      this.s.push(strength);
    });
    this.i.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }

  /** A strip `w` wide inward from a wall base running a->b; dark at the wall. */
  strip(ax: number, az: number, bx: number, bz: number, nx: number, nz: number, y: number, w: number, strength: number): void {
    this.flat(
      [[ax, az], [bx, bz], [bx + nx * w, bz + nz * w], [ax + nx * w, az + nz * w]],
      y,
      [[0.75, 0.02], [0.75, 0.02], [0.75, 0.98], [0.75, 0.98]],
      strength,
    );
  }

  /** A soft rounded blob centred at (x, z), size w by d, turned by `turn` radians about y. */
  blob(x: number, z: number, y: number, w: number, d: number, turn: number, strength: number): void {
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const pts: [number, number][] = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => [
      x + u * c + v * s,
      z - u * s + v * c,
    ]);
    this.flat(pts, y, [[0.01, 0.01], [0.49, 0.01], [0.49, 0.99], [0.01, 0.99]], strength);
  }

  mesh(kit: Kit): THREE.Mesh | null {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.t, 2));
    g.setAttribute("strength", new THREE.Float32BufferAttribute(this.s, 1));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    const mat = kit.shared("shade", () => {
      const m = new THREE.ShaderMaterial({
        uniforms: { map: { value: shadeAtlas() }, uShade: kit.u.shade },
        vertexShader: /* glsl */ `
          attribute float strength;
          varying vec2 vUv;
          varying float vS;
          void main() {
            vUv = uv;
            vS = strength;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D map;
          uniform float uShade;
          varying vec2 vUv;
          varying float vS;
          void main() {
            float t = texture2D(map, vUv).r;
            gl_FragColor = vec4(vec3(mix(1.0, t, vS * uShade)), 1.0);
          }`,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -6,
      });
      // Multiply the colour; leave the material id in alpha alone.
      m.blending = THREE.CustomBlending;
      m.blendSrc = THREE.ZeroFactor;
      m.blendDst = THREE.SrcColorFactor;
      m.blendSrcAlpha = THREE.ZeroFactor;
      m.blendDstAlpha = THREE.OneFactor;
      return m;
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.raycast = () => {};
    mesh.renderOrder = 1;
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
}

/** Left half: a soft rounded blob; right half: a falloff from v = 0 (dark) to v = 1 (none). Linear values. */
let atlas: THREE.Texture | null = null;
function shadeAtlas(): THREE.Texture {
  if (atlas) return atlas;
  const W = 128;
  const H = 64;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const img = g.createImageData(W, H);
  const ss = (a: number, b: number, x: number): number => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let v: number;
      if (x < W / 2) {
        const px = Math.abs((x + 0.5) / (W / 2) * 2 - 1);
        const py = Math.abs((y + 0.5) / H * 2 - 1);
        const shape = (1 - ss(0.3, 1, px)) * (1 - ss(0.3, 1, py));
        v = 1 - 0.55 * shape;
      } else {
        const t = 1 - (y + 0.5) / H; // canvas row 0 is v = 1 (flipY)
        v = 1 - 0.45 * Math.pow(1 - t, 2.2);
      }
      const k = (y * W + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.round(v * 255);
      img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  atlas = new THREE.CanvasTexture(c);
  atlas.colorSpace = THREE.NoColorSpace;
  return atlas;
}

/** Clip a polygon in plan to a rectangle. */
function clipRect(poly: [number, number][], r: Rect): [number, number][] {
  const [x0, z0, x1, z1] = r;
  const edges: [(p: [number, number]) => number][] = [[(p) => p[0] - x0], [(p) => x1 - p[0]], [(p) => p[1] - z0], [(p) => z1 - p[1]]];
  let out = poly;
  for (const [f] of edges) {
    const next: [number, number][] = [];
    for (let k = 0; k < out.length; k++) {
      const a = out[k];
      const b = out[(k + 1) % out.length];
      const fa = f(a);
      const fb = f(b);
      if (fa >= 0) next.push(a);
      if ((fa >= 0) !== (fb >= 0)) {
        const t = fa / (fa - fb);
        next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    out = next;
    if (!out.length) break;
  }
  return out;
}

// ---------------------------------------------------------------- the builder

export interface CardBuild {
  meshes: THREE.Object3D[];
  lights: THREE.Light[];
}

/** Builds the card-model dressing of one scene. Props and figures are handed in by the viewer. */
export class CardBuilder {
  private batches = new Batches();
  private shade = new Shade();
  private rooms: Room[];
  private pools: number[] = [];

  constructor(private kit: Kit, scene: Scene, private look: Look, private quality: Quality) {
    this.rooms = scene.rooms;
  }

  /** Whether a point is inside the walls of a room (not out in the open). */
  indoor(x: number, y: number, z: number): boolean {
    const e = 1e-3;
    return this.rooms.some(
      (r) =>
        !isOutdoorRoom(r) &&
        x > r.min[0] + e && x < r.max[0] - e && z > r.min[1] + e && z < r.max[1] - e &&
        y > (r.y ?? 0) - e && y < (r.y ?? 0) + r.height + e,
    );
  }

  /** The material a prop is painted with, by where it stands. */
  propMaterial(color: string, at: Vec3): THREE.MeshLambertMaterial {
    return this.kit.mat({ color, outdoor: !this.indoor(at[0], at[1], at[2]) });
  }

  /** Patch a prop's own material (lettering, tags) for the card look. */
  patchProp(m: THREE.MeshLambertMaterial, at: Vec3): void {
    this.kit.patch(m, !this.indoor(at[0], at[1], at[2]));
  }

  // ---- rooms

  room(r: Room): void {
    const y = r.y ?? 0;
    const out = isOutdoorRoom(r);
    const fslot = FLOORS[r.id];
    const fmat = fslot ? this.kit.mat({ slot: fslot, outdoor: out }) : this.kit.mat({ color: r.floor ?? "#c9b79c", outdoor: out });
    const fb = this.batches.get(fmat, { pick: true, floor: true, cast: true });
    const fuv = worldUV(fslot);
    for (const [a0, b0, a1, b1] of floorRects(r)) this.batches.quad(fb, V(a0, y, b0), V(a1 - a0, 0, 0), V(0, 0, b1 - b0), V(0, 1, 0), fuv);
    if (!r.sky) {
      const cb = this.batches.get(this.kit.mat({ slot: "ceiling-plaster", bright: 1.3 }), { pick: true, cast: true });
      const cuv = worldUV("ceiling-plaster");
      for (const [a0, b0, a1, b1] of ceilingRects(r)) {
        this.batches.quad(cb, V(a0, y + r.height, b0), V(a1 - a0, 0, 0), V(0, 0, b1 - b0), V(0, -1, 0), cuv);
      }
    }

    const [x0, z0] = r.min;
    const [x1, z1] = r.max;
    const sides: [Opening["wall"], number, number, number][] = [["n", z0, x0, x1], ["s", z1, x0, x1], ["w", x0, z0, z1], ["e", x1, z0, z1]];
    for (const [wall, fixed, a, b] of sides) {
      if (!(r.walls ?? "nsew").includes(wall)) continue;
      const gaps = (r.openings ?? []).filter((o) => o.wall === wall).sort((p, q) => p.from - q.from);
      this.wall(r, wall, fixed, a, b, gaps);
    }
  }

  private wall(r: Room, wall: Opening["wall"], fixed: number, a: number, b: number, gaps: Opening[]): void {
    const y = r.y ?? 0;
    const alongX = wall === "n" || wall === "s";
    const inward = wall === "n" || wall === "w" ? 1 : -1;
    const inN = alongX ? V(0, 0, inward) : V(inward, 0, 0);
    /** A point: `s` along the wall, height h above the room floor, `off` from the wall's centre line (positive inward). */
    const P = (s: number, h: number, off: number): THREE.Vector3 =>
      alongX ? V(s, y + h, fixed + inward * off) : V(fixed + inward * off, y + h, s);
    const ALONG = (len: number): THREE.Vector3 => (alongX ? V(len, 0, 0) : V(0, 0, len));
    const UP = (h: number): THREE.Vector3 => V(0, h, 0);
    const ACROSS = (d: number): THREE.Vector3 => inN.clone().multiplyScalar(d);
    const outN = inN.clone().negate();
    const inside = !isOutdoorRoom(r);
    const trimmed = inside && !NO_TRIM.has(r.id);

    // The wall's solid pieces, as the viewer always built them, and which of their ends meet an opening.
    const pieces: Piece[] = [];
    let cursor = a;
    let before: Span = null;
    for (const gap of gaps) {
      const span: Span = [gap.bottom ?? 0, gap.top ?? DOOR_HEIGHT];
      pieces.push({ from: cursor, to: gap.from, lo: 0, hi: r.height, openLo: before, openHi: span });
      pieces.push({ from: gap.from, to: gap.to, lo: 0, hi: gap.bottom ?? 0, openLo: null, openHi: null });
      pieces.push({ from: gap.from, to: gap.to, lo: gap.top ?? DOOR_HEIGHT, hi: r.height, openLo: null, openHi: null });
      cursor = gap.to;
      before = span;
    }
    pieces.push({ from: cursor, to: b, lo: 0, hi: r.height, openLo: before, openHi: null });

    const wallMat = this.kit.mat({ color: WALL, outdoor: !inside });
    const wb = this.batches.get(wallMat, { pick: true, cast: true });
    const plain = worldUV(undefined);
    const bands = WALL_BANDS[r.id];

    for (const pc of pieces) {
      if (pc.to - pc.from < 1e-3 || pc.hi - pc.lo < 1e-3) continue;
      // The wall itself: what taps hit, and its reveals.
      const lo = P(pc.from, pc.lo, -HALF);
      const hi = P(pc.to, pc.hi, HALF);
      const mid = P((pc.from + pc.to) / 2, pc.hi, 0);
      // Faces that are never seen (standing on a floor; under a ceiling, or flush with the floor above) are left
      // out: they only fight the floor for the same plane.
      const hidden = (pc.lo < 1e-3 ? "-y" : "") + ((pc.hi >= r.height - 1e-3 && !r.sky) || this.floorAt(mid.x, mid.y, mid.z) ? "+y" : "");
      this.batches.box(wb, V(Math.min(lo.x, hi.x), lo.y, Math.min(lo.z, hi.z)), V(Math.max(lo.x, hi.x), hi.y, Math.max(lo.z, hi.z)), plain, hidden);

      // Inside: paint in bands.
      // Linings and trim stop at the inner face of a wall that meets this one at a corner; running on into its
      // thickness, they show through the cladding outside.
      const has = (w: Opening["wall"]): boolean => (r.walls ?? "nsew").includes(w);
      const l0 = pc.from === a && has(alongX ? "w" : "n") ? a + HALF : pc.from;
      const l1 = pc.to === b && has(alongX ? "e" : "s") ? b - HALF : pc.to;
      if (inside && bands && l1 - l0 > 1e-3) {
        // A tall shaft (the back stair) shares its walls with the rooms it passes: there the room's own paint wins,
        // or the two would fight for the same plane. Split at each storey to tell.
        const levels = [0, S].map((h) => h - y);
        const shared = (h0: number, h1: number): boolean => {
          const q = P((l0 + l1) / 2, (h0 + h1) / 2, HALF + 0.2);
          return this.rooms.some(
            (o) => o !== r && o.height < r.height && !isOutdoorRoom(o) && q.x > o.min[0] && q.x < o.max[0] && q.z > o.min[1] && q.z < o.max[1] &&
              q.y > (o.y ?? 0) && q.y < (o.y ?? 0) + o.height,
          );
        };
        let start = 0;
        for (const band of bands) {
          const ya = Math.max(pc.lo, start);
          const yb = Math.min(pc.hi, band.to);
          start = band.to;
          if (yb - ya < 1e-3) continue;
          const m = this.kit.mat(band.slot ? { slot: band.slot, offset: 1 } : { color: band.color, offset: 1 });
          const cuts = [ya, ...levels.filter((h) => h > ya && h < yb), yb];
          for (let i = 0; i < cuts.length - 1; i++) {
            if (shared(cuts[i], cuts[i + 1])) continue;
            this.batches.quad(this.batches.get(m), P(l0, cuts[i], HALF), ALONG(l1 - l0), UP(cuts[i + 1] - cuts[i]), inN, worldUV(band.slot, y));
          }
        }
      }

      // Outside: brick on the ground storey, render above, where the far side is open air.
      this.cladding(r, pc, P, ALONG, UP, outN, alongX, [a, b]);

      // Trim: skirting, rails, cornice, standing proud except near openings.
      if (trimmed) {
        const rails: [number, number, number][] = [[0, 0.13, 0.014]];
        if (bands) for (const band of bands.slice(0, -1)) rails.push([band.to - 0.02, band.to + 0.025, 0.016]);
        if (r.height >= 2.55 && (!bands || bands.length === 1)) rails.push([2.28, 2.32, 0.016]);
        if (!r.sky) rails.push([r.height - 0.08, r.height, 0.045]);
        for (const [ra, rb, depth] of rails) {
          if (pc.lo > ra + 1e-3 || pc.hi < rb - 1e-3) continue;
          this.rail({ ...pc, from: l0, to: l1 }, ra, rb, depth, P, ALONG, UP, ACROSS, inN);
        }
      }

      // Contact shade along the wall's foot, inside.
      if (inside && pc.lo < 1e-3 && r.id !== "backStair") {
        const s0 = P(pc.from, 0, HALF);
        const s1 = P(pc.to, 0, HALF);
        this.shade.strip(s0.x, s0.z, s1.x, s1.z, inN.x, inN.z, y + 0.001, 0.32, 0.75);
      }
    }

    for (const gap of gaps) this.opening(r, gap, pieces, P, ALONG, UP, inN, alongX);
  }

  /** A rail (skirting, dado, picture rail, cornice) along one piece; flat paint within CLEAR of an opening. */
  private rail(
    pc: Piece,
    ra: number, rb: number, depth: number,
    P: (s: number, h: number, off: number) => THREE.Vector3,
    ALONG: (l: number) => THREE.Vector3, UP: (h: number) => THREE.Vector3, ACROSS: (d: number) => THREE.Vector3, inN: THREE.Vector3,
  ): void {
    const proud = this.batches.get(this.kit.mat({ color: TRIM }));
    const flat = this.batches.get(this.kit.mat({ color: TRIM, offset: 2 }));
    const uv = worldUV(undefined);
    // An end is near an opening only if the rail is level with it (or its architrave).
    const near = (span: Span): boolean => !!span && ra < span[1] + FRAME && rb > span[0];
    const openLo = near(pc.openLo);
    const openHi = near(pc.openHi);
    const s0 = pc.from + (openLo ? CLEAR : 0);
    const s1 = pc.to - (openHi ? CLEAR : 0);
    if (s1 - s0 > 0.02) {
      const lo = P(s0, ra, HALF);
      const hi = P(s1, rb, HALF).add(ACROSS(depth));
      // A skirting's underside sits on the floor and a cornice's top under the ceiling (and the floor above):
      // never seen, and they would fight those planes.
      const hidden = (ra < 1e-3 ? "-y" : "") + (rb >= pc.hi - 1e-3 ? "+y" : "");
      this.batches.box(proud, V(Math.min(lo.x, hi.x), lo.y, Math.min(lo.z, hi.z)), V(Math.max(lo.x, hi.x), hi.y, Math.max(lo.z, hi.z)), uv, hidden);
    }
    // Flat ends, up to the architrave.
    const ends: [number, number][] = [];
    if (openLo) ends.push([pc.from + FRAME, Math.min(pc.to, pc.from + CLEAR)]);
    if (openHi) ends.push([Math.max(pc.from, pc.to - CLEAR), pc.to - FRAME]);
    for (const [e0, e1] of ends) {
      if (e1 - e0 < 1e-3) continue;
      this.batches.quad(flat, P(e0, ra, HALF), ALONG(e1 - e0), UP(rb - ra), inN, uv);
    }
  }

  private cladding(
    r: Room,
    pc: { from: number; to: number; lo: number; hi: number },
    P: (s: number, h: number, off: number) => THREE.Vector3,
    ALONG: (l: number) => THREE.Vector3, UP: (h: number) => THREE.Vector3, outN: THREE.Vector3, alongX: boolean,
    ends: [number, number],
  ): void {
    const y = r.y ?? 0;
    const cuts = new Set<number>([pc.from, pc.to]);
    for (const o of this.rooms) {
      for (const v of alongX ? [o.min[0], o.max[0]] : [o.min[1], o.max[1]]) if (v > pc.from && v < pc.to) cuts.add(v);
    }
    const along = [...cuts].sort((p, q) => p - q);
    const hs = new Set<number>([pc.lo, pc.hi]);
    for (const level of [0, S]) if (level - y > pc.lo && level - y < pc.hi) hs.add(level - y);
    const ups = [...hs].sort((p, q) => p - q);
    // Cells overlap a hair where they meet another cell (their edges need not share vertices, so they would crack),
    // and wrap the wall's corners; they never reach into an opening.
    // An end of the wall is an outside corner only if no room carries on past it.
    const corner = (s: number, dir: number, h: number): boolean => {
      const q = P(s + dir * 0.1, h, HALF + 0.1);
      return !this.indoor(q.x, q.y, q.z);
    };
    const grow = (s: number, dir: number, h: number): number =>
      s === ends[0] || s === ends[1] ? (corner(s, dir, h) ? HALF : 0) : s === pc.from || s === pc.to ? 0 : 0.002;
    for (let i = 0; i < along.length - 1; i++) {
      for (let j = 0; j < ups.length - 1; j++) {
        const hm = (ups[j] + ups[j + 1]) / 2;
        const [s0, s1, h0, h1] = [along[i] - grow(along[i], -1, hm), along[i + 1] + grow(along[i + 1], 1, hm), ups[j], ups[j + 1]];
        const mid = P((s0 + s1) / 2, (h0 + h1) / 2, -0.15);
        if (mid.y < -0.05 || this.indoor(mid.x, mid.y, mid.z)) continue;
        const slot: Slot = r.id === "shed" ? "fence-planks" : mid.y < S - 0.01 ? "wall-brick" : "wall-render";
        const m = this.kit.mat({ slot, outdoor: true, offset: 1 });
        // 3 mm proud of the wall as well as offset: the polygon offset alone loses to the wall box in places.
        this.batches.quad(this.batches.get(m), P(s0, h0, -HALF - 0.003), ALONG(s1 - s0), UP(h1 - h0), outN, worldUV(slot, 0));
        if (Math.abs(y + h0) < 1e-3) {
          const a = P(s0, 0, -HALF);
          const b = P(s1, 0, -HALF);
          this.shade.strip(a.x, a.z, b.x, b.z, outN.x, outN.z, 0.001, 0.28, 0.6);
        }
      }
    }
  }

  /** Painted frames round an opening (both faces, where they are walls), glass in windows to the outside, and pooled sunlight. */
  private opening(
    r: Room, gap: Opening, pieces: { from: number; to: number; lo: number; hi: number }[],
    P: (s: number, h: number, off: number) => THREE.Vector3,
    ALONG: (l: number) => THREE.Vector3, UP: (h: number) => THREE.Vector3, inN: THREE.Vector3, alongX: boolean,
  ): void {
    const bottom = gap.bottom ?? 0;
    const top = gap.top ?? DOOR_HEIGHT;
    const win = isWindow(gap);
    const mid = P((gap.from + gap.to) / 2, (bottom + top) / 2, -0.15);
    const exterior = !this.indoor(mid.x, mid.y, mid.z) && mid.y > -0.05;
    const inside = !isOutdoorRoom(r);
    // Solid wall beside the opening, full height, at least a frame wide?
    const solid = (s0: number, s1: number): boolean =>
      pieces.some((p) => p.lo <= bottom + 1e-3 && p.hi >= Math.min(top + FRAME, r.height) - 1e-3 && p.from <= s0 + 1e-3 && p.to >= s1 - 1e-3);
    const left = solid(gap.from - FRAME, gap.from);
    const right = solid(gap.to, gap.to + FRAME);
    const head = top + FRAME <= r.height + 1e-3;
    const sill = win && bottom >= FRAME;
    const uv = worldUV(undefined);

    const faces: { off: number; n: THREE.Vector3; color: string; outdoor: boolean }[] = [];
    if (inside && !NO_TRIM.has(r.id)) faces.push({ off: HALF, n: inN, color: win ? "#f3efe6" : "#e6dfd0", outdoor: false });
    if (exterior && r.id !== "shed") faces.push({ off: -HALF, n: inN.clone().negate(), color: win ? "#f1ede4" : "#e9e3d6", outdoor: true });
    for (const f of faces) {
      const fb = this.batches.get(this.kit.mat({ color: f.color, offset: 2, outdoor: f.outdoor }));
      const s0 = gap.from - (left ? FRAME : 0);
      const s1 = gap.to + (right ? FRAME : 0);
      if (left) this.batches.quad(fb, P(gap.from - FRAME, bottom - (sill ? FRAME : 0), f.off), ALONG(FRAME), UP(top - bottom + (sill ? FRAME : 0)), f.n, uv);
      if (right) this.batches.quad(fb, P(gap.to, bottom - (sill ? FRAME : 0), f.off), ALONG(FRAME), UP(top - bottom + (sill ? FRAME : 0)), f.n, uv);
      if (head) this.batches.quad(fb, P(s0, top, f.off), ALONG(s1 - s0), UP(FRAME), f.n, uv);
      if (sill) this.batches.quad(fb, P(gap.from, bottom - FRAME, f.off), ALONG(gap.to - gap.from), UP(FRAME), f.n, uv);
    }

    if (!win || !exterior || NO_GLASS.has(r.id)) {
      if (exterior && inside) this.pool(r, gap, P, inN);
      return;
    }
    // Window reveals painted as frames (flat on the cut faces of the wall, which stay where they were).
    const rb = this.batches.get(this.kit.mat({ color: "#f3efe6", offset: 2 }));
    const T = inN.clone().multiplyScalar(WALL_THICKNESS);
    const along = alongX ? V(1, 0, 0) : V(0, 0, 1);
    if (left) this.batches.quad(rb, P(gap.from, bottom, -HALF), T, UP(top - bottom), along, uv);
    if (right) this.batches.quad(rb, P(gap.to, bottom, -HALF), T, UP(top - bottom), along.clone().negate(), uv);
    if (head && top < r.height - 1e-3) this.batches.quad(rb, P(gap.from, top, -HALF), T, ALONG(gap.to - gap.from), V(0, -1, 0), uv);
    if (bottom > 1e-3) this.batches.quad(rb, P(gap.from, bottom, -HALF), T, ALONG(gap.to - gap.from), V(0, 1, 0), uv);
    // Clear glass at the wall's centre line: effectively clear, no bars.
    const glass = this.kit.shared("glass", () => {
      const m = new THREE.MeshBasicMaterial({ color: "#dff0f2", transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide });
      return m;
    });
    this.batches.quad(this.batches.get(glass, { layer: 1 }), P(gap.from, bottom, 0), ALONG(gap.to - gap.from), UP(top - bottom), inN, uv);
    if (inside) this.pool(r, gap, P, inN);
  }

  /** Sunlight through an opening onto the room's floor (when there is no shadow map to do it). */
  private pool(r: Room, gap: Opening, P: (s: number, h: number, off: number) => THREE.Vector3, inN: THREE.Vector3): void {
    if (!this.look.pools || this.quality === "high") return;
    const sun = V(...this.look.sun.from).normalize();
    if (sun.dot(inN) >= -0.05 || sun.y <= 0.05) return; // the sun is on the other side
    const y = r.y ?? 0;
    const bottom = gap.bottom ?? 0;
    const top = gap.top ?? DOOR_HEIGHT;
    const corners = [P(gap.from, bottom, 0), P(gap.to, bottom, 0), P(gap.to, top, 0), P(gap.from, top, 0)];
    const plan: [number, number][] = corners.map((c) => {
      const t = (c.y - y) / sun.y;
      return [c.x - sun.x * t, c.z - sun.z * t];
    });
    // A floor-level corner projects onto itself; keep the patch inside the room.
    for (const rect of floorRects(r)) {
      const poly = clipRect(plan, rect);
      if (poly.length < 3) continue;
      for (let k = 1; k < poly.length - 1; k++) {
        for (const v of [poly[0], poly[k], poly[k + 1]]) this.pools.push(v[0], y + 0.002, v[1]);
      }
    }
  }

  // ---- props and figures

  /** Fold a plain fixture into the merged batches. Returns false for anything that must stay its own mesh. */
  absorb(mesh: THREE.Mesh, prop: Prop): boolean {
    if (prop.damage || prop.hit || prop.tag || prop.text || prop.mark || prop.wedding || Array.isArray(mesh.material)) return false;
    const color = (prop.color ?? "#a89a87").toLowerCase();
    const outdoor = !this.indoor(...prop.position);
    const slot = PROP_SLOTS[color];
    const mat = slot ? this.kit.mat({ slot, outdoor, tint: TINTED.has(slot) ? color : undefined }) : this.kit.mat({ color, outdoor });
    mesh.updateMatrix();
    const b = this.batches.get(mat, { pick: true, walk: !!prop.walk });
    this.batches.geometry(b, mesh.geometry, mesh.matrix, slot ? worldUV(slot) : undefined);
    return true;
  }

  /** A soft shadow under a prop that stands on a floor. */
  under(prop: Prop): void {
    if (prop.hit) return;
    const [sx, sy, sz] = prop.size;
    const [x, py, z] = prop.position;
    const y0 = py - sy / 2;
    if (sy < 0.06 || sx * sz < 0.01 || sx * sz > 6) return;
    if (!this.floorAt(x, y0, z)) return;
    const pad = 0.06 + 0.12 * Math.min(1, sy);
    this.shade.blob(x, z, y0 + 0.001, sx + pad * 2, sz + pad * 2, -(prop.turn ?? 0) * (Math.PI / 180), Math.min(1, 0.55 + sy * 0.5));
  }

  /** A soft shadow under a standing figure. */
  figure(group: THREE.Group): void {
    const fp = group.userData.footprint as { across: number; along: number; feet: number } | undefined;
    if (!fp) return;
    const p = group.position;
    if (!this.floorAt(p.x, fp.feet, p.z)) return;
    this.shade.blob(p.x, p.z, fp.feet + 0.001, Math.max(0.3, fp.across * 0.8), Math.max(0.28, fp.along * 0.6), group.rotation.y, 0.8);
  }

  private floorAt(x: number, y: number, z: number): boolean {
    return this.rooms.some((r) =>
      Math.abs((r.y ?? 0) - y) < 0.03 && floorRects(r).some(([a0, b0, a1, b1]) => x >= a0 && x <= a1 && z >= b0 && z <= b1));
  }

  // ---- the roof, the sky, the neighbours

  /**
   * Flat roofs over ground-floor rooms with nothing above them (the pitched
   * roofs are the game's own, walkable, stepped courses).
   */
  private flatRoofs(): void {
    const upper = this.rooms.filter((r) => (r.y ?? 0) > 0.5 && !isOutdoorRoom(r)).map((r): Rect => [r.min[0], r.min[1], r.max[0], r.max[1]]);
    const lead = this.batches.get(this.kit.mat({ color: "#7d7c78", outdoor: true }), { cast: true });
    for (const r of this.rooms) {
      if ((r.y ?? 0) !== 0 || isOutdoorRoom(r) || r.sky || r.id === "shed" || r.height > S + 0.1) continue;
      for (const [a0, b0, a1, b1] of rectsMinus([r.min[0], r.min[1], r.max[0], r.max[1]], upper)) {
        if ((a1 - a0) * (b1 - b0) < 0.05) continue;
        // A small overhang only where the side is open air.
        const free = (x: number, z: number): number => (this.indoor(x, r.height + 0.3, z) || this.indoor(x, 1, z) ? 0 : 0.1);
        const cz = (b0 + b1) / 2;
        const cx = (a0 + a1) / 2;
        const lo = V(a0 - HALF - free(a0 - 0.2, cz), r.height, b0 - HALF - free(cx, b0 - 0.2));
        const hi = V(a1 + HALF + free(a1 + 0.2, cz), r.height + 0.12, b1 + HALF + free(cx, b1 + 0.2));
        this.batches.box(lead, lo, hi, worldUV(undefined));
      }
    }
  }

  private sky(): THREE.Mesh {
    const [top, horizon, below] = this.look.sky.map((c) => new THREE.Color(c));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTop: { value: top }, uHorizon: { value: horizon }, uBelow: { value: below } },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uBelow;
        varying vec3 vDir;
        void main() {
          float h = normalize(vDir).y;
          vec3 c = h > 0.0 ? mix(uHorizon, uTop, pow(clamp(h * 1.4, 0.0, 1.0), 0.7)) : mix(uHorizon, uBelow, clamp(-h * 6.0, 0.0, 1.0));
          gl_FragColor = vec4(c, 0.0);
        }`,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 12), m);
    mesh.renderOrder = -1000;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.onBeforeRender = (_r, _s, camera) => {
      mesh.position.copy(camera.position);
      mesh.updateMatrixWorld();
    };
    mesh.userData.sky = true;
    return mesh;
  }

  /** Flat cards round the plot: neighbouring roofs, trees and hedges, so the garden does not end in void. */
  private backdrop(): void {
    const rnd = seeded(11);
    const [nearC, farC] = this.look.backdrop;
    const near = this.batches.get(this.kit.mat({ color: nearC, outdoor: true, side: THREE.DoubleSide }));
    const far = this.batches.get(this.kit.mat({ color: farC, outdoor: true, side: THREE.DoubleSide }));
    const uv = worldUV(undefined);
    /** A card standing on the line from (ax, az) to (bx, bz): local x along it, y up. */
    const card = (b: Batch, shape: THREE.Shape, ax: number, az: number, bx: number, bz: number, base = 0): void => {
      const len = Math.hypot(bx - ax, bz - az);
      const dx = (bx - ax) / len;
      const dz = (bz - az) / len;
      const m = new THREE.Matrix4().set(dx, 0, -dz, ax, 0, 1, 0, base, dz, 0, dx, az, 0, 0, 0, 1);
      const g = new THREE.ShapeGeometry(shape, 2);
      this.batches.geometry(b, g, m, uv);
      g.dispose();
    };
    const houses = (len: number): THREE.Shape => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      let x = 0;
      while (x < len) {
        const w = 5.5 + rnd() * 3;
        const eave = 5.2 + rnd() * 1.2;
        const ridge = eave + 2 + rnd() * 1.2;
        const x1 = Math.min(len, x + w);
        s.lineTo(x, eave);
        if (rnd() < 0.5) {
          s.lineTo((x + x1) / 2, ridge);
        } else {
          s.lineTo(x + (x1 - x) * 0.3, ridge);
          // A chimney stack on the ridge.
          const c = x + (x1 - x) * (0.45 + rnd() * 0.2);
          s.lineTo(c, ridge);
          s.lineTo(c, ridge + 0.9);
          s.lineTo(c + 0.6, ridge + 0.9);
          s.lineTo(c + 0.6, ridge);
          s.lineTo(x + (x1 - x) * 0.7, ridge);
        }
        s.lineTo(x1, eave);
        x = x1 + 0.6 + rnd() * 1.5;
        if (x < len) {
          s.lineTo(x1, 2.2);
          s.lineTo(x, 2.2);
        }
      }
      s.lineTo(len, 0);
      s.lineTo(0, 0);
      return s;
    };
    const hedge = (len: number, h: number, bump: number): THREE.Shape => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.lineTo(0, h);
      for (let x = 0; x < len; ) {
        const w = 0.9 + rnd() * 1.4;
        const x1 = Math.min(len, x + w);
        s.quadraticCurveTo((x + x1) / 2, h + bump * (0.6 + rnd()), x1, h + (rnd() - 0.5) * 0.15);
        x = x1;
      }
      s.lineTo(len, 0);
      s.lineTo(0, 0);
      return s;
    };
    const tree = (x: number, h: number, r: number): THREE.Shape => {
      const s = new THREE.Shape();
      s.moveTo(x - 0.15, 0);
      s.lineTo(x - 0.15, h - r);
      s.absarc(x, h, r, -Math.PI / 2 - 0.1, (3 * Math.PI) / 2 + 0.1, false);
      s.lineTo(x + 0.15, h - r);
      s.lineTo(x + 0.15, 0);
      s.lineTo(x - 0.15, 0);
      return s;
    };
    // Far: rows of neighbouring houses on all four sides, facing in.
    card(far, houses(48), -18, -21, 30, -21); // behind the back gardens
    card(far, houses(40), -10, 20, -10, -20); // west neighbours, end on
    card(far, houses(40), 19, -20, 19, 20); // east, beyond the next drive
    card(far, houses(48), 30, 36, -18, 36); // across the road
    // Near: trees and a hedge line just beyond the boundaries.
    card(near, hedge(17.6, 2.3, 0.5), -4.8, -12.5, 12.8, -12.5);
    card(near, hedge(28, 2.1, 0.45), -4.95, 16, -4.95, -12.5);
    card(near, hedge(28, 2.0, 0.4), 12.95, -12.5, 12.95, 15.5);
    for (const [ax, az, bx, bz, n] of [[-16, -16, 28, -16, 6], [-7, 26, -7, -14, 4], [16, -14, 16, 26, 4], [26, 33, -16, 33, 5]] as const) {
      const len = Math.hypot(bx - ax, bz - az);
      for (let i = 0; i < n; i++) card(near, tree(((i + 0.3 + rnd() * 0.4) / n) * len, 4 + rnd() * 2.5, 1.3 + rnd() * 1.1), ax, az, bx, bz);
    }
  }

  /** Frozen rain: short streaks hanging in the open air, outside the house. */
  private rain(): THREE.Object3D | null {
    if (!this.look.rain) return null;
    const rnd = seeded(5);
    const pts: number[] = [];
    const out = this.rooms.filter(isOutdoorRoom);
    const roofed = (x: number, z: number): boolean =>
      this.rooms.some((r) => !isOutdoorRoom(r) && x > r.min[0] - 0.5 && x < r.max[0] + 0.5 && z > r.min[1] - 0.5 && z < r.max[1] + 0.5);
    const area = out.reduce((s, r) => s + (r.max[0] - r.min[0]) * (r.max[1] - r.min[1]), 0);
    for (const r of out) {
      const n = Math.round((3000 * (r.max[0] - r.min[0]) * (r.max[1] - r.min[1])) / area);
      for (let i = 0; i < n; i++) {
        const x = r.min[0] + rnd() * (r.max[0] - r.min[0]);
        const z = r.min[1] + rnd() * (r.max[1] - r.min[1]);
        if (roofed(x, z)) continue;
        const y = (r.y ?? 0) + 0.3 + rnd() * 6;
        pts.push(x, y, z, x + 0.03, y - 0.26, z + 0.02);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: "#e9eef0", transparent: true, opacity: 0.45, depthWrite: false }));
    lines.layers.set(1);
    lines.raycast = () => {};
    return lines;
  }

  private poolMesh(): THREE.Mesh | null {
    if (!this.pools.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pools, 3));
    g.computeBoundingSphere();
    const m = this.kit.shared("pool", () => {
      const mat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 });
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uPool = this.kit.u.pool;
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", "#include <common>\nuniform vec3 uPool;")
          .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n\tgl_FragColor = vec4(uPool, 1.0);");
      };
      // Add the light; leave the material id in alpha alone.
      mat.blending = THREE.CustomBlending;
      mat.blendSrc = THREE.OneFactor;
      mat.blendDst = THREE.OneFactor;
      mat.blendSrcAlpha = THREE.ZeroFactor;
      mat.blendDstAlpha = THREE.OneFactor;
      return mat;
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.raycast = () => {};
    mesh.renderOrder = 2;
    return mesh;
  }

  /** Everything built: merged meshes and the rest. */
  finish(): CardBuild {
    this.flatRoofs();
    this.backdrop();
    const meshes: THREE.Object3D[] = [this.sky(), ...this.batches.meshes()];
    const shade = this.shade.mesh(this.kit);
    if (shade) meshes.push(shade);
    const pools = this.poolMesh();
    if (pools) meshes.push(pools);
    const rain = this.rain();
    if (rain) meshes.push(rain);
    const lights: THREE.Light[] = [];
    if (this.look.fire) {
      const l = new THREE.PointLight(this.look.fire.color, 40, 16, 1.4);
      l.position.set(...this.look.fire.at);
      lights.push(l);
    }
    return { meshes, lights };
  }
}

function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
