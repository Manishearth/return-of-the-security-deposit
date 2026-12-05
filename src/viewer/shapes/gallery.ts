import * as THREE from "three";
import { SHAPES } from "./index";
import { triangles, withDetail, type Part } from "./model";
import { NATURAL } from "./natural";

// Dev only: every shape on a sheet, each drawn alone in two views (front, and three-quarter from the front right
// and above) in flat two-tone light with an ink pass much like the card look's (lines where depth folds, where
// the surface turns and where two colours meet). Opened as /shapes.html on the dev server; never built.
//
//   /shapes.html                  the shapes in NATURAL (the house's and the everyday ones)
//   ?all                          every registered shape (those without a natural size in a 0.5 m box)
//   ?only=bed,mug                 just these (name@0.4x1.3x0.12 for another box)
//   ?q=low                        low quality
//   ?px=260                       picture size
//   ?view=front|34|top|side|back  one view instead of front and three-quarter
//   ?fixed                        one scale for all (natural sizes side by side) instead of each framed

const Q = new URLSearchParams(location.search);
const detail = Q.get("q") === "low" ? 0.5 : 1;
const PX = Number(Q.get("px") ?? 240);
const only = Q.get("only")?.split(",").map((s) => s.trim()).filter(Boolean);
const names = only ?? (Q.has("all") ? Object.keys(SHAPES).sort() : Object.keys(NATURAL));
const VIEWS: Record<string, THREE.Vector3> = {
  front: new THREE.Vector3(0, 0.12, 1),
  "34": new THREE.Vector3(0.75, 0.55, 1),
  top: new THREE.Vector3(0, 1, 0.02),
  side: new THREE.Vector3(1, 0.12, 0),
  back: new THREE.Vector3(0, 0.25, -1),
};
const views = Q.get("view") ? [Q.get("view")!] : ["front", "34"];

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(PX * 2, PX * 2);
const W = PX * 2;
const mk = () => new THREE.WebGLRenderTarget(W, W, { depthBuffer: true });
const colourT = mk();
const normalT = mk();
const idT = mk();
idT.depthTexture = new THREE.DepthTexture(W, W);

const ink = new THREE.ShaderMaterial({
  uniforms: { tC: { value: colourT.texture }, tN: { value: normalT.texture }, tI: { value: idT.texture }, tD: { value: idT.depthTexture }, px: { value: new THREE.Vector2(1 / W, 1 / W) } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
  fragmentShader: /* glsl */ `
    uniform sampler2D tC, tN, tI, tD; uniform vec2 px; varying vec2 vUv;
    float edge(vec2 uv) {
      vec3 n = texture2D(tN, uv).rgb; vec3 id = texture2D(tI, uv).rgb; float d = texture2D(tD, uv).r;
      float e = 0.0;
      for (int i = 0; i < 4; i++) {
        vec2 o = i == 0 ? vec2(px.x, 0.0) : i == 1 ? vec2(-px.x, 0.0) : i == 2 ? vec2(0.0, px.y) : vec2(0.0, -px.y);
        vec3 n2 = texture2D(tN, uv + o).rgb; vec3 id2 = texture2D(tI, uv + o).rgb; float d2 = texture2D(tD, uv + o).r;
        if (distance(id, id2) > 0.01) e = 1.0;
        if (abs(d - d2) > 0.0025) e = 1.0;
        if (distance(n, n2) > 0.32) e = max(e, 0.8);
      }
      return e;
    }
    void main() {
      vec4 c = texture2D(tC, vUv);
      float e = max(edge(vUv), 0.6 * edge(vUv + px * 0.5));
      // The targets hold linear light: out to sRGB here, as the renderer would on the screen.
      gl_FragColor = vec4(pow(mix(c.rgb, vec3(0.025, 0.02, 0.016), e), vec3(1.0 / 2.2)), 1.0);
    }`,
  depthTest: false,
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ink);
const quadScene = new THREE.Scene();
quadScene.add(quad);
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const tones = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 255, 255, 255, 255]), 2, 1);
tones.needsUpdate = true;
const normalMat = new THREE.MeshNormalMaterial();
const BG = new THREE.Color("#ece6da");

function scene(parts: Part[], forIds: boolean): THREE.Scene {
  const sc = new THREE.Scene();
  parts.forEach((p, i) => {
    const m = forIds
      ? new THREE.MeshBasicMaterial({ color: p.bare ? 0 : new THREE.Color().setHSL((i * 0.618) % 1, 0.9, 0.3 + 0.4 * ((i * 0.37) % 1)) })
      : p.glow
        ? new THREE.MeshBasicMaterial({ color: p.color })
        : new THREE.MeshToonMaterial({ color: p.color, gradientMap: tones });
    sc.add(new THREE.Mesh(p.geometry, m));
  });
  if (!forIds) {
    sc.add(new THREE.AmbientLight("#ffffff", 1.6));
    const sun = new THREE.DirectionalLight("#ffffff", 1.6);
    sun.position.set(0.6, 1, 0.8);
    sc.add(sun);
  }
  return sc;
}

function shoot(parts: Part[], dir: THREE.Vector3, span: number): string {
  const r = span / 2;
  const cam = new THREE.OrthographicCamera(-r, r, r, -r, 0.01, 100);
  cam.position.copy(dir.clone().normalize().multiplyScalar(20));
  if (Math.abs(dir.y) > 0.9) cam.up.set(0, 0, -1);
  cam.lookAt(0, 0, 0);
  const colour = scene(parts, false);
  const ids = scene(parts, true);
  renderer.setClearColor(BG, 1);
  renderer.setRenderTarget(colourT);
  renderer.render(colour, cam);
  renderer.setClearColor(0x000000, 1);
  ids.overrideMaterial = null;
  renderer.setRenderTarget(idT);
  renderer.render(ids, cam);
  ids.overrideMaterial = normalMat;
  renderer.setRenderTarget(normalT);
  renderer.render(ids, cam);
  renderer.setRenderTarget(null);
  renderer.render(quadScene, quadCam);
  return renderer.domElement.toDataURL();
}

const sizeOf = (name: string): THREE.Vector3 => new THREE.Vector3(...(NATURAL[name]?.size ?? [0.5, 0.5, 0.5]));
const fixedSpan = Math.max(...names.map((n) => sizeOf(n).length())) * 1.08;

const grid = document.getElementById("grid")!;
let total = 0;
for (const entry of names) {
  const [name, boxText] = entry.split("@");
  const shape = SHAPES[name];
  const cell = document.createElement("figure");
  if (!shape) {
    cell.innerHTML = `<figcaption>${name}: not registered</figcaption>`;
    grid.append(cell);
    continue;
  }
  const nat = NATURAL[name];
  const size = boxText ? new THREE.Vector3(...boxText.split("x").map(Number)) : sizeOf(name);
  let parts: Part[];
  try {
    parts = withDetail(detail, () => shape({ size: size.toArray(), color: nat?.color ?? "#a89a87", colors: nat?.colors ?? [], rand: mulberry(7), detail }));
  } catch (e) {
    cell.innerHTML = `<figcaption>${name}: threw ${String(e)}</figcaption>`;
    grid.append(cell);
    continue;
  }
  const tris = triangles(parts);
  total += tris;
  // How far outside its box the shape reaches (mm), the worst axis.
  const bb = new THREE.Box3();
  for (const p of parts) {
    p.geometry.computeBoundingBox();
    bb.union(p.geometry.boundingBox!);
  }
  const over = Math.max(0, ...[0, 1, 2].map((a) => Math.max(bb.max.getComponent(a) - size.getComponent(a) / 2, -size.getComponent(a) / 2 - bb.min.getComponent(a)))) * 1000;
  const span = Q.has("fixed") ? fixedSpan : size.length() * 1.08;
  for (const v of views) {
    const img = new Image(PX, PX);
    img.src = shoot(parts, VIEWS[v] ?? VIEWS.front, span);
    img.title = `${name} ${v}`;
    cell.append(img);
  }
  const cap = document.createElement("figcaption");
  cap.innerHTML = `<b>${name}</b> ${size.toArray().map((v) => v.toFixed(2)).join(" x ")} m · ${tris} tris${over > 3 ? ` · <span class="bad">${over.toFixed(0)} mm out of box</span>` : ""}`;
  cap.dataset.name = name;
  cap.dataset.tris = String(tris);
  cell.append(cap);
  grid.append(cell);
  for (const p of parts) p.geometry.dispose();
}
document.getElementById("sum")!.textContent = `${names.length} shapes, ${total} triangles (${detail < 1 ? "low" : "full"})`;

function mulberry(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
