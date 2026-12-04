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
uniform float uDiag;
varying vec2 vUv;

/**
 * The second difference of depth across a pixel, kept where this pixel is on
 * the near side: a convex fold or the front of a silhouette (both neighbours
 * farther on average), or a concave fold (both neighbours nearer). The far
 * side of a silhouette, with one neighbour much nearer and the other farther,
 * is left to the near side's line.
 */
float fold(float a, float b, float d, float w, float th) {
  float s = a + b - 2.0 * d;
  if (s >= 0.0) return s;
  // Concave: both neighbours nearer. Far side of a step: one of them farther,
  // and the other much nearer (a jump in depth, not a fold's change of slope).
  float far = max(a, b) - d;
  float jump = smoothstep(8.0 * th, 16.0 * th, -s / w);
  return -s * (1.0 - jump * smoothstep(-0.02, 0.02, far / -s));
}

float seam(vec2 uv, float id, float d) {
  float n = texture2D(tColor, uv).a;
  if (n < 1.5 / 255.0 || abs(n - id) < 0.6 / 255.0) return 0.0;
  float nd = texture2D(tDepth, uv).r;
  float tie = abs(nd - d) < 2e-6 ? step(n, id) : step(d, nd);
  return tie;
}

void main() {
  vec4 c = texture2D(tColor, vUv);
  float d = texture2D(tDepth, vUv).r;
  vec3 col = c.rgb;
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, uSat) * uTint + uLift;

  // Id 1/255 is lettering and sticker faces: never inked.
  if (uLine > 0.5 && d < 1.0 && c.a > 1.5 / 255.0) {
    vec2 o = uTexel * uStep;
    // Depth is affine in 1/z, so it is linear across any plane: its second
    // difference is zero on flat surfaces and spikes at folds and silhouettes.
    // A line is drawn on one side only (the nearer side of a silhouette), so
    // it is uStep device pixels wide, whatever the screen's pixel ratio.
    float w = max(uFar / (uFar - uNear) - d, 1e-7);
    float th = uEdge * uTexel.y * uStep;
    float e = 0.0;
    e = max(e, fold(texture2D(tDepth, vUv + vec2(o.x, 0.0)).r, texture2D(tDepth, vUv - vec2(o.x, 0.0)).r, d, w, th));
    e = max(e, fold(texture2D(tDepth, vUv + vec2(0.0, o.y)).r, texture2D(tDepth, vUv - vec2(0.0, o.y)).r, d, w, th));
    if (uDiag > 0.5) {
      // The diagonals (high quality only) catch a few more corners: four more reads a pixel.
      e = max(e, 0.7 * fold(texture2D(tDepth, vUv + o).r, texture2D(tDepth, vUv - o).r, d, w, th));
      e = max(e, 0.7 * fold(texture2D(tDepth, vUv + vec2(o.x, -o.y)).r, texture2D(tDepth, vUv - vec2(o.x, -o.y)).r, d, w, th));
    }
    float rel = e / w;
    // A fold whose corner falls between two pixels splits its spike between them: the
    // threshold is low enough that either half still draws, so the line has no gaps.
    float edge = smoothstep(th * 0.45, th * 1.1, rel);
    // Where one painted surface meets another (trim on a wall, a lining at a
    // doorway): marked on the nearer side, or on the higher id where they are level.
    float id = c.a;
    float k = 0.0;
    k = max(k, seam(vUv + vec2(o.x, 0.0), id, d));
    k = max(k, seam(vUv - vec2(o.x, 0.0), id, d));
    k = max(k, seam(vUv + vec2(0.0, o.y), id, d));
    k = max(k, seam(vUv - vec2(0.0, o.y), id, d));
    edge = max(edge, k * 0.8);
    // Lighter in the distance, so far detail does not turn to hatching.
    float z = uNear * uFar / (uFar - d * (uFar - uNear));
    edge *= mix(1.0, 0.45, smoothstep(16.0, 50.0, z));
    col = mix(col, uInk, edge * 0.9);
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
    uDiag: { value: 1 },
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
    // No pass, no target: a 1x1 keeps the memory of a full-screen half-float colour and depth free.
    this.target.setSize(this.direct ? 1 : w, this.direct ? 1 : h);
    this.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.uniforms.uDpr.value = dpr;
    // Lines are uStep device pixels wide: 1 at 1x, 2 at 1.5x, 3 at 2x, 4 at 3x (1 to 1.5 CSS pixels).
    this.uniforms.uStep.value = Math.max(1, Math.round(dpr * 1.3));
  }

  /**
   * Skip the pass: everything is drawn straight to the screen, the surfaces grade themselves (Kit's gradeOn) and
   * nothing is inked. For the low quality level, and when the ink is switched off.
   */
  direct = false;

  render(renderer: THREE.WebGLRenderer, world: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    if (this.direct) {
      camera.layers.set(0);
      camera.layers.enable(1);
      renderer.render(world, camera);
      camera.layers.set(0);
      return;
    }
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
