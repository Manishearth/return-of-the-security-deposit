import * as THREE from "three";

// The card look's frame: the house and props (layer 0) are drawn into a
// target with depth; one full-screen pass grades the colour and inks the
// edges (where depth folds or jumps, and where one painted surface meets
// another), and writes the depth back; then figures, glass, rain and the
// markers (layer 1) are drawn over it, depth-tested, never inked.

const FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uTexel;
uniform float uStep;
uniform float uNear;
uniform float uFar;
uniform float uLine;
uniform float uEdge;
uniform float uDpr;
uniform vec3 uInk;
uniform float uSat;
uniform vec3 uTint;
uniform float uLift;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  vec4 c = texture2D(tColor, vUv);
  float d = texture2D(tDepth, vUv).r;
  vec3 col = c.rgb;
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, uSat) * uTint + uLift;

  if (uLine > 0.5 && d < 1.0) {
    vec2 o = uTexel * uStep;
    // Depth is affine in 1/z, so it is linear across any plane: its second
    // difference is zero on flat surfaces and spikes at folds and silhouettes.
    float w = uFar / (uFar - uNear) - d;
    float e = 0.0;
    float a; float b;
    a = texture2D(tDepth, vUv + vec2(o.x, 0.0)).r; b = texture2D(tDepth, vUv - vec2(o.x, 0.0)).r; e = max(e, abs(a + b - 2.0 * d));
    a = texture2D(tDepth, vUv + vec2(0.0, o.y)).r; b = texture2D(tDepth, vUv - vec2(0.0, o.y)).r; e = max(e, abs(a + b - 2.0 * d));
    a = texture2D(tDepth, vUv + o).r; b = texture2D(tDepth, vUv - o).r; e = max(e, abs(a + b - 2.0 * d) * 0.7);
    a = texture2D(tDepth, vUv + vec2(o.x, -o.y)).r; b = texture2D(tDepth, vUv - vec2(o.x, -o.y)).r; e = max(e, abs(a + b - 2.0 * d) * 0.7);
    float rel = e / max(w, 1e-7);
    float wob = vnoise(gl_FragCoord.xy / (18.0 * uDpr));
    float th = uEdge * uTexel.y * uStep * (0.8 + 0.5 * wob);
    float edge = smoothstep(th, th * 2.2, rel);
    // Where one painted surface meets another (trim on a wall, a lining at a doorway).
    float id = c.a;
    float k = 0.0;
    float n;
    n = texture2D(tColor, vUv + vec2(o.x, 0.0)).a; k = max(k, step(0.6 / 255.0, abs(n - id)) * step(0.5 / 255.0, n));
    n = texture2D(tColor, vUv - vec2(o.x, 0.0)).a; k = max(k, step(0.6 / 255.0, abs(n - id)) * step(0.5 / 255.0, n));
    n = texture2D(tColor, vUv + vec2(0.0, o.y)).a; k = max(k, step(0.6 / 255.0, abs(n - id)) * step(0.5 / 255.0, n));
    n = texture2D(tColor, vUv - vec2(0.0, o.y)).a; k = max(k, step(0.6 / 255.0, abs(n - id)) * step(0.5 / 255.0, n));
    edge = max(edge, k * 0.8);
    // Calm with distance, and a little uneven, like a pen.
    float z = uNear * uFar / (uFar - d * (uFar - uNear));
    edge *= mix(1.0, 0.3, smoothstep(14.0, 40.0, z));
    edge *= 0.78 + 0.22 * vnoise(gl_FragCoord.xy / (7.0 * uDpr) + 31.0);
    col = mix(col, uInk, edge * 0.92);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragDepth = d;
}`;

export class CardPass {
  readonly target: THREE.WebGLRenderTarget;
  private quad: THREE.Mesh;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  readonly uniforms = {
    tColor: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.Texture | null },
    uTexel: { value: new THREE.Vector2(1, 1) },
    uStep: { value: 1 },
    uNear: { value: 0.05 },
    uFar: { value: 120 },
    uLine: { value: 1 },
    uEdge: { value: 1.2 },
    uDpr: { value: 1 },
    uInk: { value: new THREE.Color("#1f1b16") },
    uSat: { value: 1 },
    uTint: { value: new THREE.Color(1, 1, 1) },
    uLift: { value: 0 },
  };

  constructor() {
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      depthTexture: new THREE.DepthTexture(1, 1, THREE.FloatType),
      depthBuffer: true,
    });
    this.target.texture.minFilter = this.target.texture.magFilter = THREE.NearestFilter;
    this.target.texture.generateMipmaps = false;
    this.uniforms.tColor.value = this.target.texture;
    this.uniforms.tDepth.value = this.target.depthTexture;
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: "varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: FRAG,
      depthTest: true,
      depthWrite: true,
      depthFunc: THREE.AlwaysDepth,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  /** Device pixels. */
  setSize(w: number, h: number, dpr: number): void {
    this.target.setSize(w, h);
    this.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.uniforms.uDpr.value = dpr;
    this.uniforms.uStep.value = Math.max(1, Math.round(dpr * 0.6));
  }

  render(renderer: THREE.WebGLRenderer, world: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    this.uniforms.uNear.value = camera.near;
    this.uniforms.uFar.value = camera.far;
    const auto = renderer.autoClear;
    renderer.autoClear = true;
    renderer.setClearColor(0x000000, 0);
    camera.layers.set(0);
    renderer.setRenderTarget(this.target);
    renderer.render(world, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.cam);
    renderer.autoClear = false;
    camera.layers.set(1);
    renderer.render(world, camera);
    camera.layers.set(0);
    renderer.autoClear = auto;
  }

  dispose(): void {
    this.target.dispose();
  }
}
