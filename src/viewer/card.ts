import * as THREE from "three";
import { S } from "../game/house";
import { ceilingRects, floorRects, rectsMinus, type Opening, type Prop, type Rect, type Room, type Scene, type Vec3 } from "../game/types";
import { gardenFor, type Look, type Quality } from "./looks";
import { Batches, V, seeded, worldUV, type Batch, type UV } from "./build";
import { OUTSIDE, dressFacade } from "./facade";
import { backdrop, dressGrounds, paintedBackdrop } from "./grounds";
import { Roof, isRoofCourse } from "./roof";
import { STRIPS, TINTED, backdropTexture, paintedSize, paperGrain, strip, surface, type Slot, type Strip } from "./surfaces";
import { DOOR_HEIGHT, WALL_THICKNESS } from "./walk";

// The "card" look: the house as a card model painted in flat gouache. Built
// procedurally from the room data; nothing here changes collision, and
// nothing added near an opening stands proud of the wall (trim there is
// painted flat on the wall), so every doorway and window is exactly as wide
// and as see-through as in the plain look. Decoration never takes taps.

const HALF = WALL_THICKNESS / 2;
/** The day look's near backdrop tone: what the painted backdrop is painted for (see Kit.setBackdrop). */
const BACKDROP_DAY = "#a9b3a2";
const TRIM = "#ede7da";
const WALL = "#f0eadd";
/** Trim that stands proud of the wall stops this far short of an opening; the last bit is painted flat. */
const CLEAR = 0.12;
/** Architrave and window frame width, painted flat round openings. */
const FRAME = 0.07;

// ---------------------------------------------------------------- per-room paint

/**
 * One height band of a room's wall paint, from the band below it up to `to` (metres above the floor): a tiled
 * surface, a flat colour, or a strip (a dado, a tile border, a picture rail) laid along the wall at that height.
 * `rail`: a moulding stands proud along its top (a dado rail).
 */
type Band = { to: number; slot?: Slot; color?: string; strip?: Strip; rail?: boolean };

/**
 * Each room's decoration, from the colour plan of handoff/out/10 (a/plan.json, room-materials.json): its wall paint
 * in bands, its floor, its woodwork (skirting where it has no skirting strip, rails, architraves) and the colour its
 * doors are painted. The plan names rooms by use; the game's ids are mapped here (the hall group is the hall,
 * stairwell and the addition's ground-floor lobby; the landing group the upstairs hall and lobby; bedroom-cook is
 * the long front room, bedroom-pair the Adeyemis', bedroom-band Tamsin's).
 */
type Decor = { bands: Band[]; floor: Slot; wood: string; door: string; skirting?: Strip };

const HALL: Decor = {
  bands: [{ to: 0.85, strip: "band-dado-hall", rail: true }, { to: 99, slot: "wall-hall" }],
  floor: "floor-hall", wood: "#4c566a", door: "#667587", skirting: "band-skirting-a",
};
const LANDING: Decor = {
  bands: [{ to: 2.2, slot: "wall-landing" }, { to: 2.3, strip: "band-picture-rail" }, { to: 99, slot: "wall-landing" }],
  floor: "floor-boards", wood: "#7b7785", door: "#a19ba8", skirting: "band-skirting-b",
};
const CELLAR: Decor = { bands: [{ to: 99, slot: "wall-cellar" }], floor: "floor-concrete", wood: "#879080", door: "#aab2a0" };
const DECOR: Record<string, Decor> = {
  hall: HALL,
  stairwell: HALL,
  eastLobby: HALL,
  upHall: LANDING,
  upLobby: LANDING,
  kitchen: {
    bands: [{ to: 1.4, slot: "wall-kitchen" }, { to: 1.55, strip: "band-tile-border-kitchen" }, { to: 99, slot: "wall-kitchen-paint" }],
    floor: "floor-lino", wood: "#777c68", door: "#a5ac98", skirting: "band-skirting-c",
  },
  dining: {
    bands: [{ to: 0.95, strip: "band-dado-dining", rail: true }, { to: 99, slot: "wall-dining" }],
    floor: "floor-parquet", wood: "#675463", door: "#806773", skirting: "band-skirting-b",
  },
  living: { bands: [{ to: 99, slot: "wall-living" }], floor: "floor-carpet", wood: "#697970", door: "#8a746d", skirting: "band-skirting-c" },
  pantry: { bands: [{ to: 99, slot: "wall-pantry" }], floor: "floor-cork", wood: "#807c69", door: "#aca89a", skirting: "band-skirting-c" },
  sunroom: { bands: [{ to: 99, slot: "wall-sunroom" }], floor: "floor-cork", wood: "#7c9383", door: "#a6b9a5", skirting: "band-skirting-c" },
  // Boards in the big bedroom as on the landing: the drag marks run from one onto the other.
  bigBedroom: { bands: [{ to: 99, slot: "wall-bedroom-big" }], floor: "floor-boards", wood: "#737b67", door: "#949c87", skirting: "band-skirting-c" },
  devRoom: { bands: [{ to: 99, slot: "wall-bedroom-cook" }], floor: "floor-boards", wood: "#8a8173", door: "#a59b8b", skirting: "band-skirting-c" },
  adeyemiRoom: {
    bands: [{ to: 2.2, slot: "wall-bedroom-pair" }, { to: 2.3, strip: "band-picture-rail" }, { to: 99, slot: "wall-bedroom-pair" }],
    floor: "floor-rug-bedroom", wood: "#86768a", door: "#a597a9",
  },
  tamsinRoom: { bands: [{ to: 99, slot: "wall-bedroom-band" }], floor: "floor-parquet", wood: "#6d8184", door: "#8ca0a1", skirting: "band-skirting-b" },
  eastBath: {
    bands: [{ to: 1.2, slot: "wall-bathroom-down" }, { to: 99, color: "#e5e8d8" }],
    floor: "floor-bathroom-down", wood: "#7c8466", door: "#a6ae8c",
  },
  upBath: {
    bands: [{ to: 1.2, slot: "wall-bathroom-up" }, { to: 1.33, strip: "band-tile-border-bath" }, { to: 99, color: "#d8d2df" }],
    floor: "floor-bathroom-up", wood: "#7c8395", door: "#a7b0c3",
  },
  // Not in the plan: the cellar's limewash over a patched tile dado, the upstairs bathroom's floor.
  cellarShower: {
    bands: [{ to: 1.2, slot: "wall-bathroom-down" }, { to: 99, slot: "wall-cellar" }],
    floor: "floor-bathroom-up", wood: "#879080", door: "#aab2a0",
  },
  eastBedroom: { bands: [{ to: 99, slot: "wall-bedroom-new-down" }], floor: "floor-boards", wood: "#8b8978", door: "#b0ad99", skirting: "band-skirting-c" },
  upBedroom: { bands: [{ to: 99, slot: "wall-bedroom-new-up" }], floor: "floor-rug-bedroom", wood: "#798a7c", door: "#9daf9f", skirting: "band-skirting-c" },
  basement: { bands: [{ to: 99, slot: "wall-basement" }], floor: "floor-concrete", wood: "#655e70", door: "#8c8298" },
  cellarway: CELLAR,
  backStair: CELLAR,
  shed: { bands: [{ to: 99, slot: "wall-shed" }], floor: "floor-shed", wood: TRIM, door: "#6f5a3e" },
};
const WALL_BANDS: Record<string, Band[]> = Object.fromEntries(Object.entries(DECOR).map(([id, d]) => [id, d.bands]));

/** Where a band starts: the top of the band below it. */
const bandStart = (bands: Band[], band: Band): number => {
  const i = bands.indexOf(band);
  return i > 0 ? bands[i - 1].to : 0;
};
/** How a rail is painted: a flat colour, or a strip's painting on its face. */
type Trim = { color?: string; strip?: Strip };

/**
 * Texture coordinates for a strip laid along a wall from height `base` (world) up `height` metres: one painting
 * covers its height, and its aspect times that along the wall.
 */
function stripUV(name: Strip, alongX: boolean, base: number, height: number): UV {
  const w = height * STRIPS[name].aspect;
  return (p) => [(alongX ? p.x : p.z) / w, (p.y - base) / height];
}

/** Floors outside, and in rooms without a decor entry. */
const FLOORS: Record<string, Slot> = {
  well: "floor-concrete",
  trench: "floor-concrete", porch: "ground-paving", patio: "ground-paving",
  pavement: "ground-slabs", drive: "ground-gravel",
  frontLawn: "ground-lawn", lawnWest: "ground-lawn", lawnEast: "ground-lawn", nook: "ground-lawn",
  sideWest: "ground-lawn", garden: "ground-lawn",
  ...Object.fromEntries(Object.entries(DECOR).map(([id, d]) => [id, d.floor])),
};
/** Rooms whose doors are hung in another room's doorway (the hall's, the landing's): they take the other room's door colour. */
const PASSAGE = new Set(["hall", "stairwell", "eastLobby", "upHall", "upLobby", "cellarway", "backStair"]);
/** Prop colours of door leaves, as the game paints them all; repainted per room here. */
const DOOR_COLOURS = new Set(["#c9b08a"]);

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
/**
 * Windows (room:wall) that get sash bars. Never the ones the puzzle looks through: the kitchen's, the sunroom's,
 * the basement's, the shed's, or any door.
 */
/** Plain door leaves that get painted panels. */
const DOOR_LEAF = /^(front-door|back-door|living-door-[ab]|door)$/;
const BARS = new Set([
  "devRoom:s", "stairwell:e", "living:e", "bigBedroom:w", "adeyemiRoom:e", "tamsinRoom:n",
  "eastBedroom:s", "upBedroom:s", "upBedroom:e", "eastLobby:s", "upLobby:s",
]);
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
uniform float uCardGrainAmt;
uniform float uGradeOn;
uniform float uGradeSat;
uniform vec3 uGradeTint;
uniform float uGradeLift;`;
/** The pass's colour grade, done here instead when there is no pass (see CardPass). */
const GRADE_F = /* glsl */ `
if (uGradeOn > 0.5) {
  float gradeL = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  gl_FragColor.rgb = mix(vec3(gradeL), gl_FragColor.rgb, uGradeSat) * uGradeTint + uGradeLift;
}
`;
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

type MatOpts = {
  color?: string; slot?: Slot; outdoor?: boolean; offset?: 0 | 1 | 2; side?: THREE.Side; tint?: string; bright?: number;
  /** A wall strip's painting (see STRIPS), mapped by stripUV. */
  strip?: Strip;
  /** Light of its own, as a fraction of its colour (a ceiling lit by the room it is over). */
  glow?: number;
  /** Never inked (sash bars, lettering). */
  noInk?: boolean;
  /**
   * A flame: its colour as painted, whatever the light (no shading, no night), and undone against the colour grade so
   * the grade leaves it as painted too. Still inked.
   */
  flame?: boolean;
};

/** A flame's light: none taken from the scene, its own colour given out instead. */
const FLAME_LIGHT_F = /* glsl */ `
reflectedLight.directDiffuse = vec3(0.0);
reflectedLight.indirectDiffuse = vec3(0.0);
totalEmissiveRadiance = diffuseColor.rgb;
`;
/** A flame's colour taken back through the grade (the pass's or the surface's own), so it comes out as painted. */
const FLAME_UNGRADE_F = /* glsl */ `
{
  vec3 fm = (gl_FragColor.rgb - uGradeLift) / max(uGradeTint, vec3(1e-3));
  float fl = dot(fm, vec3(0.2126, 0.7152, 0.0722));
  gl_FragColor.rgb = max(vec3(fl) + (fm - fl) / max(uGradeSat, 0.05), 0.0);
}
`;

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
    /**
     * The colour grade, applied by the surfaces themselves when there is no full-screen pass (low quality, or no
     * ink): on (1) or left to the pass (0); saturation, tint and lift as in the pass.
     */
    gradeOn: { value: 0 },
    gradeSat: { value: 1 },
    gradeTint: { value: new THREE.Color(1, 1, 1) },
    gradeLift: { value: 0 },
    /** The painted backdrop: a multiply on the cutouts, and the haze the far rows are mixed toward (per look). */
    backTint: { value: new THREE.Vector3(1, 1, 1) },
    backHaze: { value: new THREE.Color(1, 1, 1) },
  };

  /**
   * Tint the painted backdrop for a look from its backdrop tones: the cutouts are painted for daylight, so they are
   * multiplied by the look's near tone over the day's (cooler for the present, dark blue at night) and the far rows
   * hazed toward its far tone.
   */
  setBackdrop([near, far]: [string, string]): void {
    const day = new THREE.Color(BACKDROP_DAY);
    const n = new THREE.Color(near);
    this.u.backTint.value.set(Math.min(1.25, n.r / day.r), Math.min(1.25, n.g / day.g), Math.min(1.25, n.b / day.b));
    this.u.backHaze.value.set(far);
  }

  /** A painted backdrop cutout: unlit, tinted by the look, never inked (cut paper, like the cast). */
  backdrop(name: string, far: boolean): THREE.MeshBasicMaterial {
    return this.shared(`backdrop:${name}:${far ? 1 : 0}`, () => {
      const m = new THREE.MeshBasicMaterial({ map: backdropTexture(name), alphaTest: 0.5, side: THREE.DoubleSide });
      const u = this.u;
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, {
          uBackTint: u.backTint, uBackHaze: u.backHaze, uBackFar: { value: far ? 0.4 : 0 },
          uGradeOn: u.gradeOn, uGradeSat: u.gradeSat, uGradeTint: u.gradeTint, uGradeLift: u.gradeLift,
        });
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            "#include <common>\nuniform vec3 uBackTint;\nuniform vec3 uBackHaze;\nuniform float uBackFar;\nuniform float uGradeOn;\nuniform float uGradeSat;\nuniform vec3 uGradeTint;\nuniform float uGradeLift;",
          )
          .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb * uBackTint, uBackHaze, uBackFar);")
          .replace("#include <colorspace_fragment>", `${GRADE_F}#include <colorspace_fragment>`)
          // Id 1/255: the ink pass leaves it alone (opaque when drawn straight to the screen).
          .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n\tgl_FragColor.a = uGradeOn > 0.5 ? 1.0 : 1.0 / 255.0;");
      };
      m.customProgramCacheKey = () => "card-backdrop";
      return m;
    });
  }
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
        color: o.slot ? (tinted ? o.tint ?? "#ffffff" : "#ffffff") : o.strip ? "#ffffff" : o.color ?? "#a89a87",
        map: o.slot ? surface(o.slot) : o.strip ? strip(o.strip) : null,
        side: o.side ?? THREE.FrontSide,
      });
      if (o.bright) m.color.multiplyScalar(o.bright);
      if (o.glow) m.emissive.set(o.color ?? "#f4eee2").multiplyScalar(o.glow);
      if (o.offset) {
        // Units only: a slope factor pulls a surface seen edge-on forward by centimetres, through the wall in
        // front of it (an inside wall's paint showing through the outside wall at a corner as a dashed line).
        m.polygonOffset = true;
        m.polygonOffsetFactor = 0;
        m.polygonOffsetUnits = o.offset === 2 ? -8 : -4;
      }
      this.patch(m, !!o.outdoor, !!o.noInk, !!o.flame);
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
  patch(m: THREE.MeshLambertMaterial, outdoor: boolean, noInk = false, flame = false): void {
    // Ids run from 3/255; 1/255 marks a surface the ink pass leaves alone (lettering, stickers).
    const id = { value: noInk ? 1 / 255 : (((this.ids++ * 37) % 250) + 3) / 255 };
    const u = this.u;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        uCardStep: u.step, uCardSoft: u.soft, uCardLit: u.lit, uCardSun: outdoor ? u.one : u.indoorSun,
        uCardAmb: outdoor ? u.outdoorAmb : u.indoorAmb, uCardId: id, uCardGrain: u.grain, uCardGrainAmt: u.grainAmt,
        uGradeOn: u.gradeOn, uGradeSat: u.gradeSat, uGradeTint: u.gradeTint, uGradeLift: u.gradeLift,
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
        .replace("#include <aomap_fragment>", `#include <aomap_fragment>${TONE_F}${flame ? FLAME_LIGHT_F : ""}`)
        .replace("#include <colorspace_fragment>", `${flame ? FLAME_UNGRADE_F : ""}${GRADE_F}#include <colorspace_fragment>`)
        .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n\tgl_FragColor.a = uGradeOn > 0.5 ? 1.0 : uCardId;");
    };
    m.customProgramCacheKey = () => (flame ? "card-flame" : "card-surface");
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

  /**
   * A band standing on a wall, `w` wide out from a room corner (or any edge) at `o`: dark at the corner, soft at its
   * far edge. `along` is a unit vector from the corner across the wall, `up` the band's height, `n` the wall's face.
   */
  band(o: THREE.Vector3, along: THREE.Vector3, up: THREE.Vector3, n: THREE.Vector3, w: number, strength: number): void {
    const a = along.clone().multiplyScalar(w);
    const c = [o, o.clone().add(up), o.clone().add(up).add(a), o.clone().add(a)];
    const base = this.p.length / 3;
    c.forEach((v, k) => {
      this.p.push(v.x, v.y, v.z);
      this.t.push(0.75, k < 2 ? 0.02 : 0.98);
      this.s.push(strength);
    });
    const front = up.clone().cross(a).dot(n) > 0;
    if (front) this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else this.i.push(base, base + 2, base + 1, base, base + 3, base + 2);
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
      // Painted, not photographic: a flat darker tone over most of the shape, and a soft edge.
      if (x < W / 2) {
        const px = Math.abs((x + 0.5) / (W / 2) * 2 - 1);
        const py = Math.abs((y + 0.5) / H * 2 - 1);
        const r = Math.pow(Math.pow(px, 3) + Math.pow(py, 3), 1 / 3);
        v = 1 - 0.55 * (1 - ss(0.5, 1, r));
      } else {
        const t = 1 - (y + 0.5) / H; // canvas row 0 is v = 1 (flipY)
        v = 1 - 0.5 * (1 - ss(0.4, 1, t));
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
  private roof: Roof;
  private props: Prop[];

  private scene: Scene;

  constructor(private kit: Kit, scene: Scene, private look: Look, private quality: Quality) {
    this.scene = scene;
    this.rooms = scene.rooms;
    this.props = scene.props;
    this.roof = new Roof(scene.props);
  }

  /** Whether somebody is in a room (their feet inside it): its light is on at night. */
  private occupied(r: Room): boolean {
    const y = r.y ?? 0;
    return this.scene.figures.some(({ position: [x, fy, z] }) =>
      x > r.min[0] && x < r.max[0] && z > r.min[1] && z < r.max[1] && fy > y - 0.05 && fy < y + r.height - 0.5);
  }

  /** Props the card look does not draw: the roof's stepped courses (drawn as smooth slopes instead). */
  skip(prop: Prop): boolean {
    // The porch canopy (solid: false, above every head) is drawn by the front porch that replaces it (facade.ts).
    return isRoofCourse(prop) || prop.id === "porch-roof";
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

  /** A flame's material: its colour as painted, unlit and ungraded (see MatOpts.flame). */
  flame(color: string): THREE.MeshLambertMaterial {
    return this.kit.mat({ color, flame: true });
  }

  /** A part never inked (Part.bare). */
  bare(color: string): THREE.MeshLambertMaterial {
    return this.kit.mat({ color, noInk: true });
  }

  /** A translucent un-inked veil drawn on layer 1 after the ink pass (smoke, steam: Part.alpha). */
  veil(color: string, alpha: number): THREE.MeshBasicMaterial {
    return this.kit.shared(`veil:${color}:${alpha}`, () =>
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: alpha, depthWrite: false, side: THREE.DoubleSide }),
    );
  }

  /** Patch a prop's own material (lettering, tags) for the card look. Lettering is never inked over. */
  patchProp(m: THREE.MeshLambertMaterial, at: Vec3, lettering = false): void {
    this.kit.patch(m, !this.indoor(at[0], at[1], at[2]), lettering);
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
      const cm = this.kit.mat({ slot: "ceiling-plaster", bright: 1.25, glow: 0.22 });
      cm.userData.noShadow = true;
      const cb = this.batches.get(cm, { pick: true, cast: true });
      const cuv = worldUV("ceiling-plaster");
      // A few millimetres under the floor above: the undersides of what stands on that floor (a bed, a wardrobe) face
      // down level with the ceiling and would fight it, showing through as dark patches.
      const under = 0.004;
      for (const [a0, b0, a1, b1] of ceilingRects(r)) {
        this.batches.quad(cb, V(a0, y + r.height - under, b0), V(a1 - a0, 0, 0), V(0, 0, b1 - b0), V(0, -1, 0), cuv);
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
          const { mat: m, uv: buv } = this.bandPaint(band, bandStart(bands, band), alongX, y);
          const cuts = [ya, ...levels.filter((h) => h > ya && h < yb), yb];
          for (let i = 0; i < cuts.length - 1; i++) {
            if (shared(cuts[i], cuts[i + 1])) continue;
            this.batches.quad(this.batches.get(m), P(l0, cuts[i], HALF), ALONG(l1 - l0), UP(cuts[i + 1] - cuts[i]), inN, buv);
          }
        }
      }

      // Outside: brick on the ground storey, render above, where the far side is open air.
      this.cladding(r, pc, P, ALONG, UP, outN, alongX, [a, b]);

      // Trim: skirting, rails, cornice, standing proud except near openings. The skirting is the room's skirting
      // strip where it has one (on the face of the board), else its woodwork colour; rails are woodwork; the
      // cornice stays ceiling white.
      if (trimmed) {
        const decor = DECOR[r.id];
        const wood = decor?.wood ?? TRIM;
        const rails: [number, number, number, Trim][] = [];
        rails.push(decor?.skirting ? [0, 0.17, 0.016, { strip: decor.skirting }] : [0, 0.13, 0.014, { color: wood }]);
        if (bands) for (const band of bands) if (band.rail) rails.push([band.to - 0.02, band.to + 0.025, 0.016, { color: wood }]);
        if (r.height >= 2.55 && (!bands || bands.length === 1)) rails.push([2.28, 2.32, 0.016, { color: wood }]);
        // A cornice in two steps: a deep cove under the ceiling and a bead below it.
        if (!r.sky) rails.push([r.height - 0.09, r.height, 0.055, { color: TRIM }], [r.height - 0.115, r.height - 0.09, 0.022, { color: TRIM }]);
        for (const [ra, rb, depth, paint] of rails) {
          if (pc.lo > ra + 1e-3 || pc.hi < rb - 1e-3) continue;
          this.rail({ ...pc, from: l0, to: l1 }, ra, rb, depth, paint, alongX, y, P, ALONG, UP, ACROSS, inN);
        }
      }

      // Contact shade along the wall's foot, inside: a narrow flat darker tone with a soft edge.
      if (inside && pc.lo < 1e-3 && r.id !== "backStair") {
        const s0 = P(pc.from, 0, HALF);
        const s1 = P(pc.to, 0, HALF);
        this.shade.strip(s0.x, s0.z, s1.x, s1.z, inN.x, inN.z, y + 0.001, 0.24, 1);
      }
      // And up each inside corner, on both walls that meet there (the other wall draws its own half).
      if (inside && r.id !== "backStair") {
        const unit = alongX ? V(1, 0, 0) : V(0, 0, 1);
        const h = Math.min(pc.hi, r.height) - pc.lo;
        if (l0 !== pc.from && h > 1e-3) this.shade.band(P(l0, pc.lo, HALF + 0.001), unit, UP(h), inN, Math.min(0.18, l1 - l0), 0.85);
        if (l1 !== pc.to && h > 1e-3) this.shade.band(P(l1, pc.lo, HALF + 0.001), unit.clone().negate(), UP(h), inN, Math.min(0.18, l1 - l0), 0.85);
      }
    }

    for (const gap of gaps) this.opening(r, gap, pieces, P, ALONG, UP, inN, alongX);
  }

  /** A band's material and texture mapping, the band starting `start` above a floor at world height `y`. */
  private bandPaint(band: Band, start: number, alongX: boolean, y: number): { mat: THREE.MeshLambertMaterial; uv: UV } {
    if (band.strip) return { mat: this.kit.mat({ strip: band.strip, offset: 1 }), uv: stripUV(band.strip, alongX, y + start, band.to - start) };
    return { mat: this.kit.mat(band.slot ? { slot: band.slot, offset: 1 } : { color: band.color, offset: 1 }), uv: worldUV(band.slot, y) };
  }

  /** A rail (skirting, dado, picture rail, cornice) along one piece; flat paint within CLEAR of an opening. */
  private rail(
    pc: Piece,
    ra: number, rb: number, depth: number, paint: Trim, alongX: boolean, y: number,
    P: (s: number, h: number, off: number) => THREE.Vector3,
    ALONG: (l: number) => THREE.Vector3, UP: (h: number) => THREE.Vector3, ACROSS: (d: number) => THREE.Vector3, inN: THREE.Vector3,
  ): void {
    const base = paint.strip ? { strip: paint.strip } : { color: paint.color };
    const proud = this.batches.get(this.kit.mat(base));
    const flat = this.batches.get(this.kit.mat({ ...base, offset: 2 }));
    const uv = paint.strip ? stripUV(paint.strip, alongX, y + ra, rb - ra) : worldUV(undefined);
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
      // A cornice's edge on the ceiling: a narrow painted margin, so the line where they meet is crisp.
      if (ra > 1 && rb >= pc.hi - 1e-3) {
        const strip = this.batches.get(this.kit.mat({ color: "#f4f0e7", offset: 2 }));
        const o = P(s0, rb, HALF + depth);
        this.batches.quad(strip, o, ALONG(s1 - s0), ACROSS(0.045), V(0, -1, 0), uv);
      }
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
    // An end that carries on in line with another room's wall overlaps it a hair too (else a crack shows as a
    // dotted ink line).
    const grow = (s: number, dir: number, h: number): number =>
      s === ends[0] || s === ends[1] ? (corner(s, dir, h) ? HALF : 0.002) : s === pc.from || s === pc.to ? 0 : 0.002;
    const house = r.id !== "shed";
    for (let i = 0; i < along.length - 1; i++) {
      for (let j = 0; j < ups.length - 1; j++) {
        const hm = (ups[j] + ups[j + 1]) / 2;
        const [s0, s1, h0, h1] = [along[i] - grow(along[i], -1, hm), along[i + 1] + grow(along[i + 1], 1, hm), ups[j], ups[j + 1]];
        const mid = P((s0 + s1) / 2, (h0 + h1) / 2, -0.15);
        if (this.indoor(mid.x, mid.y, mid.z)) {
          // A lining at an outside corner stops at the inner face of the wall across the corner, not round it:
          // seen edge-on from outside, its polygon offset (which grows with the slope) would pull its edge through
          // the cladding as a dashed line.
          const trim = (s: number, dir: number): number => (grow(s, dir, hm) === HALF ? -(HALF - 0.002) : grow(s, dir, hm));
          const l0 = along[i] - trim(along[i], -1);
          const l1 = along[i + 1] + trim(along[i + 1], 1);
          this.lining(r, mid, l0, l1, h0, h1, P, ALONG, UP, outN);
          continue;
        }
        if (mid.y < -0.05) continue;
        // The house is painted weatherboard, both storeys (OUTSIDE in facade.ts); the shed keeps its planks.
        const slot: Slot = !house ? "fence-planks" : "wall-boards";
        const m = this.kit.mat(house ? { slot, tint: OUTSIDE.boards, outdoor: true, offset: 1 } : { slot, outdoor: true, offset: 1 });
        // 3 mm proud of the wall as well as offset: the polygon offset alone loses to the wall box in places.
        this.batches.quad(this.batches.get(m), P(s0, h0, -HALF - 0.003), ALONG(s1 - s0), UP(h1 - h0), outN, worldUV(slot, 0));
        if (Math.abs(y + h0) < 1e-3) {
          const a = P(s0, 0, -HALF);
          const b = P(s1, 0, -HALF);
          this.shade.strip(a.x, a.z, b.x, b.z, outN.x, outN.z, 0.001, 0.28, 0.6);
        }
        if (!house) continue;
        // Painted bands, flat on the cladding: a plinth of darker brick, and a stone string course between brick and render.
        const band = (ya: number, yb: number, mat: THREE.Material, sa = s0, sb = s1): void => {
          const a = Math.max(ya - y, h0);
          const b = Math.min(yb - y, h1);
          if (b - a < 1e-3 || sb - sa < 1e-3) return;
          this.batches.quad(this.batches.get(mat), P(sa, a, -HALF - 0.005), ALONG(sb - sa), UP(b - a), outN, worldUV(undefined));
        };
        // A dark plinth board, a cream band at the upstairs floor, and cream corner boards up every outside corner
        // (band() clips each to this solid piece of wall, so every opening and reveal stays exactly as authored).
        band(-1, 0.3, this.kit.mat({ color: OUTSIDE.plinth, outdoor: true, offset: 2 }));
        band(S - 0.05, S + 0.11, this.kit.mat({ color: OUTSIDE.trim, outdoor: true, offset: 2 }));
        const board = this.kit.mat({ color: OUTSIDE.trim, outdoor: true, offset: 2 });
        for (const [end, s, dir] of [[i === 0, along[0], 1], [i === along.length - 2, along[along.length - 1], -1]] as const) {
          if (!end || (s !== ends[0] && s !== ends[1]) || !corner(s, -dir, hm)) continue;
          const edge = s - dir * HALF;
          const [qa, qb] = dir > 0 ? [edge, Math.min(edge + 0.16, s1)] : [Math.max(edge - 0.16, s0), edge];
          band(0.3, y + h1, board, qa, qb);
        }
      }
    }
  }

  /**
   * The far face of a wall that looks into another room which has no wall of its own there (the back stair's
   * shaft, beside the basement and the cellarway): painted as that room.
   */
  private lining(
    r: Room, mid: THREE.Vector3, s0: number, s1: number, h0: number, h1: number,
    P: (s: number, h: number, off: number) => THREE.Vector3,
    ALONG: (l: number) => THREE.Vector3, UP: (h: number) => THREE.Vector3, outN: THREE.Vector3,
  ): void {
    const o = this.rooms.find(
      (q) => q !== r && !isOutdoorRoom(q) && mid.x > q.min[0] && mid.x < q.max[0] && mid.z > q.min[1] && mid.z < q.max[1] &&
        mid.y > (q.y ?? 0) && mid.y < (q.y ?? 0) + q.height,
    );
    const bands = o && WALL_BANDS[o.id];
    if (!o || !bands) return;
    // Does the other room have its own wall on this line? Then it paints it.
    const line = P(s0, h0, 0);
    const walls = o.walls ?? "nsew";
    const e = 1e-3;
    const own =
      (Math.abs(outN.z) > 0.5 && ((walls.includes("n") && Math.abs(line.z - o.min[1]) < e) || (walls.includes("s") && Math.abs(line.z - o.max[1]) < e))) ||
      (Math.abs(outN.x) > 0.5 && ((walls.includes("w") && Math.abs(line.x - o.min[0]) < e) || (walls.includes("e") && Math.abs(line.x - o.max[0]) < e)));
    if (own) return;
    const ry = r.y ?? 0;
    const oy = o.y ?? 0;
    let start = 0;
    for (const band of bands) {
      const a = Math.max(h0, start + oy - ry);
      const b = Math.min(h1, band.to + oy - ry);
      start = band.to;
      if (b - a < 1e-3) continue;
      const alongX = Math.abs(outN.z) > 0.5;
      const { mat: m, uv } = this.bandPaint(band, bandStart(bands, band), alongX, oy);
      this.batches.quad(this.batches.get(m), P(s0, a, -HALF - 0.003), ALONG(s1 - s0), UP(b - a), outN, uv);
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
    // Door architraves in the room's woodwork; window frames stay white.
    if (inside && !NO_TRIM.has(r.id)) faces.push({ off: HALF, n: inN, color: win ? "#f3efe6" : DECOR[r.id]?.wood ?? "#e6dfd0", outdoor: false });
    if (exterior && r.id !== "shed") faces.push({ off: -HALF - 0.005, n: inN.clone().negate(), color: "#ece7da", outdoor: true });
    for (const f of faces) {
      const fb = this.batches.get(this.kit.mat({ color: f.color, offset: 2, outdoor: f.outdoor }));
      const s0 = gap.from - (left ? FRAME : 0);
      const s1 = gap.to + (right ? FRAME : 0);
      if (left) this.batches.quad(fb, P(gap.from - FRAME, bottom - (sill ? FRAME : 0), f.off), ALONG(FRAME), UP(top - bottom + (sill ? FRAME : 0)), f.n, uv);
      if (right) this.batches.quad(fb, P(gap.to, bottom - (sill ? FRAME : 0), f.off), ALONG(FRAME), UP(top - bottom + (sill ? FRAME : 0)), f.n, uv);
      if (head) this.batches.quad(fb, P(s0, top, f.off), ALONG(s1 - s0), UP(FRAME), f.n, uv);
      if (sill) this.batches.quad(fb, P(gap.from, bottom - FRAME, f.off), ALONG(gap.to - gap.from), UP(FRAME), f.n, uv);
    }

    // Outside, on the house: a timber sill under a window and a head board over it, painted flat beyond the frame,
    // each with a thin proud edge. The front door has its own surround (facade.ts).
    const frontDoor = r.id === "stairwell" && gap.wall === "s" && !win;
    if (exterior && r.id !== "shed" && !frontDoor) {
      const outN = inN.clone().negate();
      const reach = (w: number): number => (solid(gap.from - w, gap.from) && solid(gap.to, gap.to + w) ? w : left && right ? FRAME : 0);
      const flat = (color: string, slot?: Slot, bright?: number): Batch =>
        this.batches.get(this.kit.mat(slot ? { slot, outdoor: true, offset: 2, bright } : { color, outdoor: true, offset: 2 }));
      // Proud of the cladding (3 mm out), not behind it.
      const off = -HALF - 0.006;
      // A timber sill under a window, standing 3.5 cm proud below the opening (never in it), with its shadow painted
      // under it; and a head board over the frame with a thin drip cap on it.
      const proud = (s0: number, s1: number, h0: number, h1: number, d: number): void => {
        const a = P(s0, h0, -HALF - 0.004);
        const c = P(s1, h1, -HALF - 0.004 - d);
        this.batches.box(this.batches.get(this.kit.mat({ color: OUTSIDE.trim, outdoor: true }), { cast: true }), a.clone().min(c), a.clone().max(c), uv);
      };
      if (sill && bottom - FRAME - 0.07 > 0) {
        const w = reach(FRAME + 0.06);
        this.batches.quad(flat(OUTSIDE.trim), P(gap.from - w, bottom - FRAME - 0.07, off), ALONG(gap.to - gap.from + 2 * w), UP(0.07), outN, uv);
        this.batches.quad(flat(OUTSIDE.shadow), P(gap.from - w, bottom - FRAME - 0.11, off), ALONG(gap.to - gap.from + 2 * w), UP(0.04), outN, uv);
        proud(gap.from - w - 0.02, gap.to + w + 0.02, bottom - FRAME - 0.05, bottom - FRAME, 0.035);
      }
      if (top + FRAME + 0.16 <= r.height - 0.02) {
        const w = reach(FRAME + 0.08);
        const h = 0.14;
        this.batches.quad(flat(OUTSIDE.trim), P(gap.from - w, top + FRAME, off), ALONG(gap.to - gap.from + 2 * w), UP(h), outN, uv);
        if (w > FRAME) proud(gap.from - w - 0.02, gap.to + w + 0.02, top + FRAME + h, top + FRAME + h + 0.03, 0.03);
      }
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
    // At night a room with somebody in it has its light on: a warm wash added over the pane, seen from outside. It
    // hides nothing (added light, no depth), and it fades with whatever is behind it beyond a memory's reach.
    if (inside && this.occupied(r) && (this.look.weather === "night" || this.look.weather === "fire")) {
      this.batches.quad(this.batches.get(glowMaterial(this.kit)), P(gap.from, bottom, -0.01), ALONG(gap.to - gap.from), UP(top - bottom), inN.clone().negate(), uv);
    }
    // Sash bars (a meeting rail across the middle, and uprights in wide windows), only where the view through
    // the window is not part of anything: thin, never inked, and they take no taps.
    if (BARS.has(`${r.id}:${gap.wall}`)) {
      const bar = this.batches.get(this.kit.mat({ color: "#ece7dc", noInk: true }));
      const t = 0.018;
      const d = 0.02;
      const box = (a: THREE.Vector3, c: THREE.Vector3): void => this.batches.box(bar, a.clone().min(c), a.clone().max(c), uv);
      const ym = (bottom + top) / 2;
      box(P(gap.from, ym - t, -d), P(gap.to, ym + t, d));
      const n = Math.max(2, Math.round((gap.to - gap.from) / 0.65));
      for (let i = 1; i < n; i++) {
        const s = gap.from + ((gap.to - gap.from) * i) / n;
        box(P(s - t * 0.8, bottom, -d), P(s + t * 0.8, top, d));
      }
    }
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

  /** Whether a prop is a plain fixture (merged into the batches) rather than its own mesh. */
  plain(prop: Prop): boolean {
    return !(prop.damage || prop.hit || prop.tag || prop.text || prop.mark || prop.wedding || prop.paper);
  }

  /** How a plain fixture of this colour is painted where it stands: its material, and world texture mapping for a surface. */
  fixture(colour: string, at: Vec3, prop?: Prop): { mat: THREE.MeshLambertMaterial; uv?: UV; slot?: Slot } {
    let color = colour.toLowerCase();
    const outdoor = !this.indoor(...at);
    // Repaint intact boundary boards in place, including their modelled relief;
    // an overlay quad would fight the plank geometry. Story damage is untouched.
    if (prop?.color && !prop.damage && /^(fence-e|side-fence-[ns]|side-gate)$/.test(prop.id)) {
      const k = toneOf(color, prop.color.toLowerCase());
      if (k !== null) return { mat: this.kit.mat({ color: "#" + new THREE.Color("#989589").multiplyScalar(k).getHexString(), outdoor: true }) };
    }
    // The front door in the house's one strong colour (OUTSIDE.door), in its own tones; undamaged only.
    if (prop?.id === "front-door" && prop.color && !prop.damage) {
      const k = toneOf(color, prop.color.toLowerCase());
      if (k !== null) return { mat: this.kit.mat({ color: "#" + new THREE.Color(OUTSIDE.door).multiplyScalar(k).getHexString(), outdoor }) };
    }
    // A door leaf takes the door colour of the room it belongs to: its own colour, and the darker tones of it its
    // shape paints the panels in (not the brass, not the steel).
    let door = false;
    const own = prop?.color?.toLowerCase();
    if (prop && own && DOOR_COLOURS.has(own) && /door/.test(prop.id)) {
      const k = toneOf(color, own);
      const room = k === null ? undefined : this.doorColour(at);
      if (room && k !== null) {
        color = `#${new THREE.Color(room).multiplyScalar(k).getHexString()}`;
        door = true;
      }
    }
    const slot = door ? "door-paint" : PROP_SLOTS[color];
    // Furnishings indoors in dustier tints, so the cast carries the colour (by colour, not by piece, so the parts of
    // one thing stay one colour). Outdoors (the cars, the bins) stay as painted.
    const mat = slot ? this.kit.mat({ slot, outdoor, tint: TINTED.has(slot) ? color : undefined }) : this.kit.mat({ color: outdoor ? color : dusty(color), outdoor });
    return { mat, uv: slot ? worldUV(slot) : undefined, slot };
  }

  /**
   * The door colour for a leaf at `at`: of the room it opens into, or for a leaf in the doorway between a passage
   * (the hall, the landing) and a room, of the room. Undefined where no decorated room is near.
   */
  private doorColour(at: Vec3): string | undefined {
    const [x, y, z] = at;
    const m = 0.35;
    const near = this.rooms.filter(
      (r) => DECOR[r.id] && !isOutdoorRoom(r) && x > r.min[0] - m && x < r.max[0] + m && z > r.min[1] - m && z < r.max[1] + m &&
        y > (r.y ?? 0) - 0.05 && y < (r.y ?? 0) + Math.min(r.height, 3),
    );
    const room = near.find((r) => !PASSAGE.has(r.id) && x > r.min[0] && x < r.max[0] && z > r.min[1] && z < r.max[1]) ??
      near.find((r) => !PASSAGE.has(r.id)) ?? near[0];
    return room && DECOR[room.id].door;
  }

  /**
   * A plain fixture drawn as a shape (or a strand, or left to a neighbour's shape): its box goes into a batch that is
   * never drawn but takes taps exactly as the drawn box did (a tap on its top walks, if it is walkable).
   */
  untouched(mesh: THREE.Mesh, prop: Prop): void {
    mesh.updateMatrix();
    this.batches.geometry(this.batches.get(this.hidden(), { pick: true, walk: !!prop.walk }), mesh.geometry, mesh.matrix);
  }

  /** A material that is never drawn (for boxes that only take taps). */
  hidden(): THREE.MeshBasicMaterial {
    return this.kit.shared("hidden", () => new THREE.MeshBasicMaterial({ visible: false }));
  }

  /** Coloured pieces of a plain fixture's shape, in the frame of `prop`'s box (or in the world, with `world`), merged. */
  shaped(prop: Prop, parts: { geometry: THREE.BufferGeometry; color: string; glow?: boolean; bare?: boolean; alpha?: number }[], world = false): void {
    const m = world
      ? new THREE.Matrix4()
      : new THREE.Matrix4().compose(V(...prop.position), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -(prop.turn ?? 0) * (Math.PI / 180))
        .multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), (prop.cant ?? 0) * (Math.PI / 180))), V(1, 1, 1));
    for (const p of parts) {
      if (p.alpha !== undefined) {
        this.batches.geometry(this.batches.get(this.veil(p.color, p.alpha), { layer: 1 }), p.geometry, m);
        p.geometry.dispose();
        continue;
      }
      if (p.glow) {
        this.batches.geometry(this.batches.get(this.flame(p.color)), p.geometry, m);
        p.geometry.dispose();
        continue;
      }
      if (p.bare) {
        this.batches.geometry(this.batches.get(this.bare(p.color)), p.geometry, m);
        p.geometry.dispose();
        continue;
      }
      const f = this.fixture(p.color, prop.position, prop);
      this.batches.geometry(this.batches.get(f.mat), p.geometry, m, f.uv);
      p.geometry.dispose();
    }
  }

  /** Fold a plain fixture into the merged batches. Returns false for anything that must stay its own mesh. */
  absorb(mesh: THREE.Mesh, prop: Prop): boolean {
    if (!this.plain(prop) || Array.isArray(mesh.material)) return false;
    const color = (prop.color ?? "#a89a87").toLowerCase();
    const outdoor = !this.indoor(...prop.position);
    const { mat, slot } = this.fixture(color, prop.position, prop);
    mesh.updateMatrix();
    const b = this.batches.get(mat, { pick: true, walk: !!prop.walk });
    // Something lying on a floor with a room under it leaves its underside out: it is that room's ceiling, and
    // would fight it.
    const y0 = prop.position[1] - prop.size[1] / 2;
    const g = mesh.geometry;
    const [px, , pz] = prop.position;
    const lying = this.floorAt(px, y0, pz) && this.indoor(px, y0 - 0.05, pz) && g.index && g.groups.length === 6;
    if (lying) {
      const under = g.groups[3];
      const idx = Array.from(g.index!.array).filter((_, i) => i < under.start || i >= under.start + under.count);
      const top = g.clone();
      top.setIndex(idx);
      top.clearGroups();
      this.batches.geometry(b, top, mesh.matrix, slot ? worldUV(slot) : undefined);
      top.dispose();
    } else {
      this.batches.geometry(b, g, mesh.matrix, slot ? worldUV(slot) : undefined);
    }
    if (DOOR_LEAF.test(prop.id)) {
      const tint = DOOR_COLOURS.has(color) && /door/.test(prop.id) ? this.doorColour(prop.position) ?? color : color;
      this.panels(mesh, tint, outdoor, prop.id === "front-door");
    }
    return true;
  }

  /** Panels painted on both faces of a door leaf (its box is unchanged). */
  private panels(mesh: THREE.Mesh, color: string, outdoor: boolean, letterbox: boolean): void {
    const [sx, , sz] = [mesh.scale.x, mesh.scale.y, mesh.scale.z];
    const b = this.batches.get(this.kit.mat({ slot: "door-panels", tint: color, outdoor, offset: 2 }));
    const box = this.batches.get(this.kit.mat({ color: "#3c3530", outdoor, offset: 2 }));
    const plane = new THREE.PlaneGeometry(1, 1);
    for (const flip of [0, 1]) {
      const local = new THREE.Matrix4();
      if (sx < sz) local.makeRotationY(flip ? -Math.PI / 2 : Math.PI / 2).setPosition(flip ? -0.5 : 0.5, 0, 0);
      else local.makeRotationY(flip ? Math.PI : 0).setPosition(0, 0, flip ? -0.5 : 0.5);
      const m = mesh.matrix.clone().multiply(local);
      this.batches.geometry(b, plane, m);
      if (letterbox) {
        // A letter plate in the lock rail.
        const slot = new THREE.PlaneGeometry(0.26, 0.022).translate(0, -0.085, 0.05);
        this.batches.geometry(box, slot, m);
        slot.dispose();
      }
    }
    plane.dispose();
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
    this.shade.blob(p.x, p.z, fp.feet + 0.001, Math.max(0.44, fp.across * 1.05), Math.max(0.34, fp.along * 0.9), group.rotation.y, 1);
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
      uniforms: {
        uTop: { value: top }, uHorizon: { value: horizon }, uBelow: { value: below },
        uGradeOn: this.kit.u.gradeOn, uGradeSat: this.kit.u.gradeSat, uGradeTint: this.kit.u.gradeTint, uGradeLift: this.kit.u.gradeLift,
      },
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
        uniform float uGradeOn;
        uniform float uGradeSat;
        uniform vec3 uGradeTint;
        uniform float uGradeLift;
        varying vec3 vDir;
        void main() {
          float h = normalize(vDir).y;
          // Opaque gouache bands, not an airbrushed gradient.
          vec3 c = h > 0.06 ? uTop : (h > -0.04 ? uHorizon : uBelow);
          // Id 0 (no surface) for the ink pass; opaque when drawn straight to the screen.
          gl_FragColor = vec4(c, uGradeOn);
          ${GRADE_F}
          #include <colorspace_fragment>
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
    this.roof.build({ kit: this.kit, batches: this.batches });
    const garden = gardenFor(this.scene);
    const night = this.look.weather === "night" || this.look.weather === "fire";
    const life = { garden, night, figures: this.scene.figures, glow: glowMaterial(this.kit), indoor: (x: number, y: number, z: number) => this.indoor(x, y, z) };
    dressFacade({ kit: this.kit, batches: this.batches, roof: this.roof, props: this.props, ...life });
    dressGrounds({ kit: this.kit, batches: this.batches, props: this.props, ...life });
    if (paintedSize()) paintedBackdrop(this.kit, this.batches);
    else backdrop(this.kit, this.batches, this.look.backdrop);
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

/**
 * Lamplight seen from outside, added over a lit window or a porch lamp's pool: warm light added to whatever is drawn
 * there, writing no depth and leaving the surface id (the ink and the memory's fade) to what is behind it.
 */
function glowMaterial(kit: Kit): THREE.MeshBasicMaterial {
  return kit.shared("window-glow", () => {
    const m = new THREE.MeshBasicMaterial({ color: "#6b4a1e", transparent: true, depthWrite: false, side: THREE.DoubleSide });
    m.blending = THREE.CustomBlending;
    m.blendSrc = THREE.OneFactor;
    m.blendDst = THREE.OneFactor;
    m.blendSrcAlpha = THREE.ZeroFactor;
    m.blendDstAlpha = THREE.OneFactor;
    return m;
  });
}

/** If `hex` is `base` times a scalar (a shape's darker tone of it), that scalar; else null. */
function toneOf(hex: string, base: string): number | null {
  const a = new THREE.Color(hex);
  const b = new THREE.Color(base);
  const ks = [a.r / b.r, a.g / b.g, a.b / b.b];
  const k = (ks[0] + ks[1] + ks[2]) / 3;
  return ks.every((x) => Math.abs(x - k) < 0.04) ? k : null;
}

/**
 * A furnishing colour, a little dustier: an eighth of its chroma taken out toward its own grey (hue and luminance
 * kept). It was a third while furnishings were bare boxes; drawn as real things they need their colour to say what
 * they are, and the authored colours are already muted, so the cast still carries the strongest colour.
 */
function dusty(hex: string): string {
  const c = new THREE.Color(hex);
  const [r, g, b] = [c.r, c.g, c.b].map((v) => THREE.MathUtils.clamp(v, 0, 1));
  const chroma = Math.max(r, g, b) - Math.min(r, g, b);
  if (chroma < 0.04) return hex;
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const k = 0.875;
  c.setRGB(l + (r - l) * k, l + (g - l) * k, l + (b - l) * k);
  return `#${c.getHexString()}`;
}
