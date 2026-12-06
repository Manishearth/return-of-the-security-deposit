import * as THREE from "three";
import { type Cue, type Face, type Figure } from "../../game/types";
import type { Pose } from "../poses/model";
import { DEG, handScale, heft, SIDES, v3, type Build } from "../skeleton";
import { browColorFor, browCurveUv, FACE_AZ_SPAN, FACE_EL_BOT, FACE_EL_TOP, flat, INK, kept, painted, riggedTile, SAWDUST, shade, sketchSkin, tileUv, traitsFor, type FaceMarks, type FaceTraits, type Paint, facePaint, fill } from "./atlas";
import { BONE, type RigState } from "./rig";

/** Up to 4 bone influences for Linear Blend Skinning. */
export type Skin = readonly [number, number, number?, number?, number?, number?, number?, number?];

export function skin1(b: number): Skin {
  return [b, 1];
}
export function skin2(b0: number, w0: number, b1: number, w1: number): Skin {
  const s = w0 + w1 || 1;
  return [b0, w0 / s, b1, w1 / s];
}
export function skin3(b0: number, w0: number, b1: number, w1: number, b2: number, w2: number): Skin {
  const s = w0 + w1 + w2 || 1;
  return [b0, w0 / s, b1, w1 / s, b2, w2 / s];
}

export interface LoftRing {
  pts: THREE.Vector3[];
  skin: Skin | Skin[];
  ao?: number | number[];
  v: number;
}

const _c = new THREE.Color();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _e1 = new THREE.Vector3();
const _e2 = new THREE.Vector3();
const _fn = new THREE.Vector3();
const _nMat = new THREE.Matrix3();

/**
 * Skinned BufferGeometry accumulator authored in figure-local rest space.
 * Produces smooth averaged normals, baked per-vertex AO, ink outline masks,
 * and normalized 4-bone skin weights ready for `THREE.SkinnedMesh`.
 */
export class RiggedMesher {
  private pos: number[] = [];
  private norm: number[] = [];
  private uv: number[] = [];
  private col: number[] = [];
  private ao: number[] = [];
  private rim: number[] = [];
  private skinIdx: number[] = [];
  private skinWt: number[] = [];
  private idx: number[] = [];

  wet: THREE.Color | null = null;
  frame = new THREE.Matrix4();

  private resolveColor(p: Paint): THREE.Color {
    _c.set(p.c);
    if (this.wet && !p.keep) _c.multiply(this.wet);
    return _c;
  }

  private pushVertex(
    p: THREE.Vector3,
    n: THREE.Vector3,
    u: number,
    v: number,
    ti: number,
    col: THREE.Color,
    aoVal: number,
    rimVal: number,
    skin: Skin,
  ): number {
    const id = this.pos.length / 3;
    const tp = _v.copy(p).applyMatrix4(this.frame);
    this.pos.push(tp.x, tp.y, tp.z);
    _nMat.getNormalMatrix(this.frame);
    const tn = _n.copy(n).applyMatrix3(_nMat).normalize();
    this.norm.push(tn.x, tn.y, tn.z);
    const [uu, vv] = tileUv(ti, u, v);
    this.uv.push(uu, vv);
    this.col.push(col.r, col.g, col.b);
    this.ao.push(aoVal);
    this.rim.push(rimVal);

    const b0 = skin[0] ?? 0, w0 = skin[1] ?? 1;
    const b1 = skin[2] ?? 0, w1 = skin[3] ?? 0;
    const b2 = skin[4] ?? 0, w2 = skin[5] ?? 0;
    const b3 = skin[6] ?? 0, w3 = skin[7] ?? 0;
    const sum = w0 + w1 + w2 + w3 || 1;
    this.skinIdx.push(b0, b1, b2, b3);
    this.skinWt.push(w0 / sum, w1 / sum, w2 / sum, w3 / sum);
    return id;
  }

  /**
   * Add a smooth lofted grid of rings with proper closed-seam normal averaging.
   * `closed = true`: wraps last column back to first seamlessly (arms, legs, torso, cuffs).
   * `closed = false`: open cloth panel (open cardigans, dressing gowns, aprons).
   */
  loft(rings: LoftRing[], paint: Paint, opts: { closed?: boolean; rim?: number; capStart?: boolean; capEnd?: boolean; uRange?: [number, number] } = {}): void {
    const nR = rings.length;
    if (nR < 2) return;
    const nC = rings[0].pts.length;
    if (nC < 2) return;
    const closed = opts.closed ?? true;
    const rimVal = opts.rim ?? 1;
    const [u0, u1] = opts.uRange ?? [0, 1];
    const ti = riggedTile(paint.t, paint.draw);
    const col = this.resolveColor(paint).clone();

    // Compute smooth per-vertex normals across the grid
    const normals: THREE.Vector3[][] = rings.map((r) => r.pts.map(() => new THREE.Vector3()));
    const colCount = closed ? nC : nC - 1;
    for (let r = 0; r < nR - 1; r++) {
      const A = rings[r].pts;
      const B = rings[r + 1].pts;
      for (let c = 0; c < colCount; c++) {
        const c1 = (c + 1) % nC;
        const p00 = A[c], p10 = A[c1], p01 = B[c], p11 = B[c1];
        _e1.subVectors(p10, p00);
        _e2.subVectors(p01, p00);
        _fn.crossVectors(_e1, _e2);
        if (_fn.lengthSq() > 1e-12) {
          normals[r][c].add(_fn);
          normals[r][c1].add(_fn);
          normals[r + 1][c].add(_fn);
        }
        _e1.subVectors(p11, p10);
        _e2.subVectors(p01, p10);
        _fn.crossVectors(_e1, _e2);
        if (_fn.lengthSq() > 1e-12) {
          normals[r][c1].add(_fn);
          normals[r + 1][c1].add(_fn);
          normals[r + 1][c].add(_fn);
        }
      }
    }
    for (let r = 0; r < nR; r++) {
      for (let c = 0; c < nC; c++) {
        if (normals[r][c].lengthSq() < 1e-12) normals[r][c].set(0, 1, 0);
        else normals[r][c].normalize();
      }
    }

    // Emit vertices (duplicate seam column when closed so UV u goes cleanly from u0 -> u1!)
    const stride = closed ? nC + 1 : nC;
    const base = this.pos.length / 3;
    for (let r = 0; r < nR; r++) {
      const ring = rings[r];
      for (let c = 0; c < stride; c++) {
        const ci = c % nC;
        const u = u0 + (u1 - u0) * (c / (stride - 1));
        const sk = Array.isArray(ring.skin[0]) ? (ring.skin as Skin[])[ci] : (ring.skin as Skin);
        const aoV = Array.isArray(ring.ao) ? ring.ao[ci] : (ring.ao ?? 1);
        this.pushVertex(ring.pts[ci], normals[r][ci], u, ring.v, ti, col, aoV, rimVal, sk);
      }
    }
    for (let r = 0; r < nR - 1; r++) {
      for (let c = 0; c < stride - 1; c++) {
        const a = base + r * stride + c;
        const b = base + r * stride + c + 1;
        const d = base + (r + 1) * stride + c;
        const e = base + (r + 1) * stride + c + 1;
        this.idx.push(a, b, d, b, e, d);
      }
    }

    // Optional flat/domed end caps
    if (opts.capStart && closed) this.capRing(rings[0], false, ti, col, rimVal);
    if (opts.capEnd && closed) this.capRing(rings[nR - 1], true, ti, col, rimVal);
  }

  private capRing(ring: LoftRing, flip: boolean, ti: number, col: THREE.Color, rimVal: number): void {
    const nC = ring.pts.length;
    const center = new THREE.Vector3();
    for (const p of ring.pts) center.add(p);
    center.divideScalar(nC);
    const n = new THREE.Vector3();
    for (let c = 0; c < nC; c++) {
      _e1.subVectors(ring.pts[c], center);
      _e2.subVectors(ring.pts[(c + 1) % nC], center);
      n.add(_fn.crossVectors(_e1, _e2));
    }
    if (n.lengthSq() < 1e-12) n.set(0, 1, 0);
    else n.normalize();
    if (flip) n.negate();
    const sk0 = Array.isArray(ring.skin[0]) ? (ring.skin as Skin[])[0] : (ring.skin as Skin);
    const ao0 = Array.isArray(ring.ao) ? ring.ao[0] : (ring.ao ?? 1);
    const cid = this.pushVertex(center, n, 0.5, ring.v, ti, col, ao0 * 0.9, rimVal, sk0);
    const ringIds: number[] = [];
    for (let c = 0; c < nC; c++) {
      const sk = Array.isArray(ring.skin[0]) ? (ring.skin as Skin[])[c] : (ring.skin as Skin);
      const aoV = Array.isArray(ring.ao) ? ring.ao[c] : (ring.ao ?? 1);
      ringIds.push(this.pushVertex(ring.pts[c], n, 0.5, ring.v, ti, col, aoV, rimVal, sk));
    }
    for (let c = 0; c < nC; c++) {
      const a = ringIds[c], b = ringIds[(c + 1) % nC];
      if (flip) this.idx.push(cid, b, a);
      else this.idx.push(cid, a, b);
    }
  }

  /**
   * Add a Three.js BufferGeometry (transformed by `matrix`) bound to a single `Skin` weight.
   * Useful for sculpted props, shoes, spectacles, hair volumes, buttons, etc.
   */
  addGeo(
    geo: THREE.BufferGeometry,
    matrix: THREE.Matrix4,
    paint: Paint,
    skin: Skin,
    opts: { ao?: number | ((p: THREE.Vector3) => number); rim?: number; warp?: (p: THREE.Vector3) => void } = {},
  ): void {
    let normAttr = geo.attributes.normal;
    const uvAttr = geo.attributes.uv;
    const ti = riggedTile(paint.t, paint.draw);
    const col = this.resolveColor(paint).clone();
    const rimVal = opts.rim ?? 1;

    // If warping, clone and recompute normals cleanly
    let src = geo;
    if (opts.warp) {
      src = geo.clone();
      const sp = src.attributes.position;
      for (let i = 0; i < sp.count; i++) {
        _v.fromBufferAttribute(sp, i);
        opts.warp(_v);
        sp.setXYZ(i, _v.x, _v.y, _v.z);
      }
      src.computeVertexNormals();
      normAttr = src.attributes.normal;
    } else if (!normAttr) {
      src = geo.clone();
      src.computeVertexNormals();
      normAttr = src.attributes.normal;
    }

    const sp = src.attributes.position;
    const sn = src.attributes.normal;
    const su = src.attributes.uv ?? uvAttr;
    const nMat = new THREE.Matrix3().getNormalMatrix(matrix);
    const base = this.pos.length / 3;

    for (let i = 0; i < sp.count; i++) {
      const pLocal = new THREE.Vector3().fromBufferAttribute(sp, i);
      const aoV = typeof opts.ao === "function" ? opts.ao(pLocal) : (opts.ao ?? 1);
      const pWorld = pLocal.clone().applyMatrix4(matrix);
      const nWorld = new THREE.Vector3().fromBufferAttribute(sn, i).applyMatrix3(nMat).normalize();
      const u = su ? su.getX(i) : 0.5;
      const v = su ? 1 - su.getY(i) : 0.5;
      this.pushVertex(pWorld, nWorld, u, v, ti, col, aoV, rimVal, skin);
    }

    const gIdx = src.index;
    if (gIdx) {
      for (let i = 0; i < gIdx.count; i++) this.idx.push(base + gIdx.getX(i));
    } else {
      for (let i = 0; i < sp.count; i++) this.idx.push(base + i);
    }
    if (src !== geo) src.dispose();
  }

  /**
   * Sculpted 3D tapered ribbon/lock (for hair locks, braid plaits, collars, straps, scarf tails).
   * Cross-section is a sleek lenticular diamond (4-6 points) so strands read as sculpted volume, never tubes or balls!
   */
  ribbonLock(
    pts: THREE.Vector3[],
    widths: number[],
    thick: number[],
    outHint: THREE.Vector3,
    paint: Paint,
    skin: Skin | Skin[],
    opts: { aoRoot?: number; aoTip?: number; rim?: number } = {},
  ): void {
    const n = pts.length;
    if (n < 2) return;
    const ao0 = opts.aoRoot ?? 0.84;
    const ao1 = opts.aoTip ?? 1.0;
    const rings: LoftRing[] = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const tan = (i === 0 ? pts[1].clone().sub(pts[0]) : i === n - 1 ? pts[n - 1].clone().sub(pts[n - 2]) : pts[i + 1].clone().sub(pts[i - 1])).normalize();
      const out = outHint.clone().sub(tan.clone().multiplyScalar(outHint.dot(tan)));
      if (out.lengthSq() < 1e-6) out.set(0, 0, 1);
      out.normalize();
      const side = tan.clone().cross(out).normalize();
      const w = widths[i];
      const th = thick[i];
      // 6-point beveled lenticular cross-section (smooth ridge outside, flatter inside)
      const sec = [
        pts[i].clone().addScaledVector(out, th),
        pts[i].clone().addScaledVector(side, w * 0.72).addScaledVector(out, th * 0.45),
        pts[i].clone().addScaledVector(side, w),
        pts[i].clone().addScaledVector(out, -th * 0.55),
        pts[i].clone().addScaledVector(side, -w),
        pts[i].clone().addScaledVector(side, -w * 0.72).addScaledVector(out, th * 0.45),
      ];
      const sk = Array.isArray(skin[0]) ? (skin as Skin[])[i] : (skin as Skin);
      rings.push({ pts: sec, skin: sk, ao: ao0 + (ao1 - ao0) * t, v: t });
    }
    this.loft(rings, paint, { closed: true, capStart: true, capEnd: true, rim: opts.rim ?? 1 });
  }

  /** Add a simple oriented box (for buckles, badges, decals, toggles). */
  box(center: THREE.Vector3, size: THREE.Vector3, paint: Paint, skin: Skin, rot?: THREE.Matrix4, opts: { ao?: number; rim?: number } = {}): void {
    const g = new THREE.BoxGeometry(size.x, size.y, size.z);
    const mat = new THREE.Matrix4().makeTranslation(center.x, center.y, center.z);
    if (rot) mat.multiply(rot);
    this.addGeo(g, mat, paint, skin, opts);
    g.dispose();
  }

  /** Add a tapered smooth cylinder segment (for straps, needles, headphones band, rope, pencil). */
  tube(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, paint: Paint, skin: Skin, opts: { segs?: number; depth?: number; ao?: number; rim?: number } = {}): void {
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-5) return;
    const segs = opts.segs ?? 10;
    const g = new THREE.CylinderGeometry(r1, r0, len, segs, 1);
    if (opts.depth && opts.depth !== 1) g.scale(1, 1, opts.depth);
    const mid = a.clone().lerp(b, 0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir.normalize());
    const mat = new THREE.Matrix4().compose(mid, q, v3(1, 1, 1));
    this.addGeo(g, mat, paint, skin, { ao: opts.ao ?? 0.96, rim: opts.rim ?? 1 });
    g.dispose();
  }

  /** Add a flat textured decal quad (e.g. helmet rainbow sticker, pillbox wings, knitted die motif). */
  decal(center: THREE.Vector3, normal: THREE.Vector3, upHint: THREE.Vector3, size: number, paint: Paint, skin: Skin): void {
    const n = normal.clone().normalize();
    const x = upHint.clone().cross(n);
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
    x.normalize();
    const y = n.clone().cross(x).normalize();
    const mat = new THREE.Matrix4().makeBasis(x, y, n).setPosition(center);
    const g = new THREE.PlaneGeometry(size, size);
    this.addGeo(g, mat, paint, skin, { ao: 1, rim: 0 });
    g.dispose();
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.norm, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("aAo", new THREE.Float32BufferAttribute(this.ao, 1));
    g.setAttribute("aRim", new THREE.Float32BufferAttribute(this.rim, 1));
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(this.skinIdx, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(this.skinWt, 4));
    g.setIndex(this.idx);
    return g;
  }
}

// ============================================================================
// Anatomical Sculpting Builders (authored in rest pose, bound to 18-bone rig)
// ============================================================================

/** Smooth-step helper. */
const ss = (e0: number, e1: number, x: number): number => THREE.MathUtils.smoothstep(x, e0, e1);

/**
 * Evaluate sculpted head surface position for spherical angles `(az, el)` in radians
 * where `az = 0` is front (+Z), `az = +PI/2` is figure left (+X), `el = +PI/2` is crown (+Y).
 * Includes real craniofacial planes: occiput, temple taper, brow ridge, subtle orbital recess,
 * integrated nose bridge & tip, cheekbones, tapered jawline, chin & lip shelf.
 */
export function evalHeadPoint(
  az: number,
  el: number,
  rx: number,
  ry: number,
  rz: number,
  jawOrTraits: number | FaceTraits,
  child: boolean,
): { p: THREE.Vector3; ao: number } {
  const tr: FaceTraits = typeof jawOrTraits === "number"
    ? { ...traitsFor(), jawSquare: jawOrTraits }
    : jawOrTraits;
  const ca = Math.cos(az), sa = Math.sin(az);
  const ce = Math.cos(el), se = Math.sin(el);
  const jawSquare = tr.jawSquare;
  const cheekFull = tr.cheekFull;

  // Base unit sphere coordinates
  let x = sa * ce;
  let y = se;
  let z = ca * ce;
  let ao = 1.0;

  // 1. Cranium & occiput: fuller sculpted skull behind ears + planar side/temple bevels (breaks balloon/egg!)
  if (z < 0 && y > -0.15) {
    const backW = Math.max(0, -z) * Math.exp(-(((y - 0.16) / 0.54) ** 2));
    z -= backW * 0.085;
    x *= 1 + backW * 0.04;
  }
  if (y > -0.05 && y < 0.70) {
    const sidePlane = Math.exp(-(((y - 0.26) / 0.28) ** 2)) * Math.exp(-(((Math.abs(az) - 1.12) / 0.36) ** 2));
    x *= 1 - sidePlane * (child ? 0.035 : 0.078);
  }

  // 2. Sculpted jawline, jaw corners & tapered chin plane
  if (y < 0.04) {
    const k = Math.max(0, -y);
    const taper = child ? 0.14 : (0.34 - jawSquare * 0.15);
    x *= 1 - taper * Math.pow(k, 1.75);
    const jawCorner = Math.exp(-(((y + 0.44) / 0.20) ** 2)) * Math.exp(-(((Math.abs(az) - 1.06) / 0.30) ** 2));
    x *= 1 + jawCorner * (0.03 + jawSquare * 0.085);
    if (z > 0) {
      const chinFwd = Math.exp(-(((y + 0.72) / 0.20) ** 2)) * Math.exp(-((az / (0.42 + jawSquare * 0.14)) ** 2));
      z += chinFwd * (child ? 0.035 : 0.105);
    } else {
      z *= 1 - 0.26 * k * k;
    }
    if (y < -0.60) {
      ao = Math.min(ao, 1 - ss(-0.60, -0.92, y) * 0.36);
    }
  }

  // 3. Sculpted facial planes (brow shelf, carved orbital sockets, cheekbones, beveled 3D nose, lip cushion)
  if (z > 0.22) {
    const frontFace = ss(0.22, 0.70, z);
    const eyeAz = tr.eyeSpacing * (FACE_AZ_SPAN * DEG);
    const eyeEl = (FACE_EL_TOP - (child ? 0.495 : 0.465) * (FACE_EL_TOP - FACE_EL_BOT)) * DEG;

    // A. Sculpted brow ridge shelf overhanging the eye sockets
    const browEl = eyeEl + 0.19;
    const brow = Math.exp(-(((el - browEl) / 0.095) ** 2)) * Math.exp(-((az / 0.64) ** 2));
    z += brow * (child ? 0.022 : 0.058) * frontFace;

    // B. Carved orbital eye sockets (eyes sit nested inside real 3D shade, never pasted on a smooth egg!)
    const eyeSocket = Math.exp(-(((el - eyeEl) / 0.105) ** 2)) *
      (Math.exp(-(((az - eyeAz) / 0.165) ** 2)) + Math.exp(-(((az + eyeAz) / 0.165) ** 2)));
    z -= eyeSocket * (child ? 0.020 : 0.052) * frontFace;
    ao = Math.min(ao, 1 - eyeSocket * 0.16);

    // C. Sculpted zygomatic cheekbones + subtle cheek hollow on leaner faces
    const cheek = Math.exp(-(((el + 0.10) / 0.14) ** 2)) *
      (Math.exp(-(((az - 0.56) / 0.22) ** 2)) + Math.exp(-(((az + 0.56) / 0.22) ** 2)));
    z += cheek * (0.032 + cheekFull * 0.050) * frontFace;
    x *= 1 + cheek * (0.020 + cheekFull * 0.048);
    if (!child && cheekFull < 0.48) {
      const hollow = Math.exp(-(((el + 0.34) / 0.14) ** 2)) *
        (Math.exp(-(((az - 0.62) / 0.20) ** 2)) + Math.exp(-(((az + 0.62) / 0.20) ** 2)));
      const hAmt = (0.48 - cheekFull) * 0.095;
      x *= 1 - hollow * hAmt;
      z -= hollow * hAmt * 0.45 * frontFace;
      ao = Math.min(ao, 1 - hollow * (0.48 - cheekFull) * 0.24);
    }

    // D. Subtle nasal root pad in base head mesh (dedicated sculpted 3D faceted nose sits cleanly on top!)
    const tipEl = tr.noseStyle === "angular" ? -0.225 : tr.noseStyle === "button" ? -0.175 : -0.198;
    const underNose = Math.exp(-((az / 0.16) ** 2)) * Math.exp(-(((el - (tipEl - 0.055)) / 0.048) ** 2));
    ao = Math.min(ao, 1 - underNose * 0.24);

    // E. Subtle sculpted upper/lower lip plane & mentolabial indent
    const mouthEl = (FACE_EL_TOP - (child ? 0.731 : 0.713) * (FACE_EL_TOP - FACE_EL_BOT)) * DEG;
    const upperLip = Math.exp(-((az / 0.24) ** 2)) * Math.exp(-(((el - (mouthEl + 0.048)) / 0.050) ** 2));
    const lowerLip = Math.exp(-((az / 0.20) ** 2)) * Math.exp(-(((el - (mouthEl - 0.042)) / 0.048) ** 2));
    const mentolabial = Math.exp(-((az / 0.22) ** 2)) * Math.exp(-(((el - (mouthEl - 0.135)) / 0.052) ** 2));
    const lipBoost = tr.lipStyle === "full" ? 1.25 : 0.95;
    z += (upperLip * 0.048 + lowerLip * 0.042 - mentolabial * 0.032) * lipBoost * (child ? 0.65 : 1.0);
    ao = Math.min(ao, 1 - mentolabial * 0.16);
  }

  return {
    p: v3(x * rx, y * ry, z * rz),
    ao,
  };
}

/** Build the sculpted anatomical head, sculpted 3D brows, ears, expressive face texture patch, and optional 3D spectacles. */
export function addSculptedHead(
  m: RiggedMesher,
  rig: RigState,
  face: Face,
  cues: Cue[],
  b: Build,
  expression?: FaceMarks,
): { rx: number; ry: number; rz: number } {
  const J = rig.restJ;
  const hs = rig.headScale;
  const tr = traitsFor(face.id);
  const rx = J.rx * hs * (b.child ? 1.0 : 0.94) * tr.headW;
  const ry = J.ry * hs * (b.child ? 1.0 : 1.02) * tr.headH;
  const rz = J.rz * hs * (b.child ? 1.0 : 0.96) * (0.5 + 0.5 * tr.headW);
  const child = !!b.child;

  const headMat = rig.restMats[BONE.HEAD];
  const skin = kept(sketchSkin(b.skin));
  const use3dBrows = typeof location === "undefined" || new URLSearchParams(location.search).get("brows") !== "2d";

  // 1. Main sculpted skull + jaw + integrated beveled 3D nose mesh (32x22 for crisp facial planes!)
  const nAz = 32;
  const nEl = 22;
  const rings: LoftRing[] = [];
  for (let r = 0; r <= nEl; r++) {
    const vf = r / nEl;
    const el = (0.5 - vf) * Math.PI * 0.96;
    const pts: THREE.Vector3[] = [];
    const aos: number[] = [];
    const skins: Skin[] = [];
    for (let c = 0; c < nAz; c++) {
      const az = ((c / nAz) - 0.5) * Math.PI * 2;
      const { p, ao } = evalHeadPoint(az, el, rx, ry, rz, tr, child);
      p.applyMatrix4(headMat);
      pts.push(p);
      aos.push(ao);
      const neckBlend = el < -0.95 ? ss(-0.95, -1.45, el) * 0.22 : 0;
      skins.push(neckBlend > 0.01 ? skin2(BONE.HEAD, 1 - neckBlend, BONE.NECK, neckBlend) : skin1(BONE.HEAD));
    }
    rings.push({ pts, skin: skins, ao: aos, v: vf });
  }
  m.loft(rings, skin, { closed: true, capStart: true, capEnd: true, rim: 1 });

  // 2. Front face expressive paint patch conforming directly to the sculpted brow/eye sockets/nose/lips (28x24!)
  const has = (...cs: Cue[]): boolean => cs.some((c) => cues.includes(c));
  const marks: FaceMarks = {
    glasses: has("glasses"),
    freckles: face.id === "red",
    beard: has("beard") ? b.hair : undefined,
    mouth: has("laugh") ? "laugh" : has("agape") ? "agape" : undefined,
    ...expression,
    child,
  };
  const expr = marks.face ?? marks.mouth ?? "neutral";
  const fPaint = facePaint(b.skin, b.hair, marks, face.id, use3dBrows);
  const fAzN = 28;
  const fElN = 24;
  const faceRings: LoftRing[] = [];
  const azHalf = (FACE_AZ_SPAN * 0.5) * DEG;
  const elTop = FACE_EL_TOP * DEG;
  const elBot = FACE_EL_BOT * DEG;
  for (let r = 0; r <= fElN; r++) {
    const vf = r / fElN;
    const el = elTop + (elBot - elTop) * vf;
    const pts: THREE.Vector3[] = [];
    const aos: number[] = [];
    for (let c = 0; c <= fAzN; c++) {
      const uf = c / fAzN;
      const az = (uf - 0.5) * 2 * azHalf;
      const { p, ao } = evalHeadPoint(az, el, rx, ry, rz, tr, child);
      const out = p.clone().normalize();
      p.addScaledVector(out, 0.0026);
      p.applyMatrix4(headMat);
      pts.push(p);
      aos.push(ao);
    }
    faceRings.push({ pts, skin: skin1(BONE.HEAD), ao: aos, v: vf });
  }
  m.loft(faceRings, fPaint, { closed: false, rim: 0 });

  // 2b. Sculpted 3D beveled eyebrows conforming to the brow ridge & dynamically posed by `expr`!
  if (use3dBrows) {
    const browP = flat(browColorFor(b.hair));
    for (const s of [-1, 1] as const) {
      const bc = browCurveUv(tr, expr, s, child);
      const pts: THREE.Vector3[] = [];
      const ws: number[] = [];
      const ths: number[] = [];
      const segs = 6;
      for (let k = 0; k <= segs; k++) {
        const t = k / segs;
        const omt = 1 - t;
        const u = omt * omt * bc.p0[0] + 2 * omt * t * bc.p1[0] + t * t * bc.p2[0];
        const v = omt * omt * bc.p0[1] + 2 * omt * t * bc.p1[1] + t * t * bc.p2[1];
        const az = (u - 0.5) * 2 * azHalf;
        const el = elTop + (elBot - elTop) * v;
        const { p } = evalHeadPoint(az, el, rx, ry, rz, tr, child);
        const out = p.clone().normalize();
        p.addScaledVector(out, 0.0052);
        p.applyMatrix4(headMat);
        pts.push(p);
        const taper = t < 0.2 ? 0.74 + t * 1.3 : 1.0 - (t - 0.2) * 0.62;
        const baseW = rx * bc.w * 2.0;
        ws.push(baseW * taper);
        ths.push(Math.max(0.0020, baseW * 0.44 * taper));
      }
      const headRot = new THREE.Matrix3().setFromMatrix4(headMat);
      const outHint = v3(s * 0.15, 0.22, 1).normalize().applyMatrix3(headRot).normalize();
      m.ribbonLock(pts, ws, ths, outHint, browP, skin1(BONE.HEAD), {
        aoRoot: 0.96,
        aoTip: 0.90,
        rim: 0,
      });
    }
  }

  // 2c. Dedicated sculpted 3D beveled geometric nose (crisp bridge, angled side slopes, distinct tip,
  //     flat shaded underside & sculpted nostril wings tailored per `tr.noseStyle` — ZERO sphere noses!)
  {
    const nK = (child ? 0.66 : 1.0) * tr.noseSize;
    const eyeEl = (FACE_EL_TOP - (child ? 0.495 : 0.465) * (FACE_EL_TOP - FACE_EL_BOT)) * DEG;
    const rootEl = eyeEl + (tr.noseStyle === "angular" ? 0.10 : 0.07);
    const tipEl = tr.noseStyle === "angular" ? -0.235 : tr.noseStyle === "button" ? -0.165 : -0.200;
    const baseEl = tipEl - 0.085;

    const pRoot = evalHeadPoint(0, rootEl, rx, ry, rz, tr, child).p;
    const pMid = evalHeadPoint(0, (rootEl + tipEl) * 0.52, rx, ry, rz, tr, child).p;
    const pTipBase = evalHeadPoint(0, tipEl, rx, ry, rz, tr, child).p;
    const pUnder = evalHeadPoint(0, baseEl, rx, ry, rz, tr, child).p;

    const proj = (tr.noseStyle === "angular" ? 0.24 : tr.noseStyle === "broad" ? 0.22 : tr.noseStyle === "button" ? 0.165 : 0.20) * rz * nK;
    const topW = (tr.noseStyle === "broad" ? 0.085 : tr.noseStyle === "angular" ? 0.058 : 0.068) * rx * Math.sqrt(nK);
    const tipW = (tr.noseStyle === "broad" ? 0.145 : tr.noseStyle === "angular" ? 0.082 : tr.noseStyle === "button" ? 0.098 : 0.102) * rx * Math.sqrt(nK);
    const baseW = tipW * (tr.noseStyle === "broad" ? 1.48 : 1.32);
    const tipLift = tr.noseStyle === "button" ? 0.005 * nK : tr.noseStyle === "angular" ? -0.004 * nK : 0;

    // 12 key vertices in head-local space forming a crisp beveled stylized nose prism (with crisp facet normals!)
    const R_L = v3(-topW, pRoot.y, pRoot.z - 0.002);
    const R_R = v3(topW, pRoot.y, pRoot.z - 0.002);
    const M_L = v3(-topW * 1.05, pMid.y, pMid.z + proj * 0.44);
    const M_R = v3(topW * 1.05, pMid.y, pMid.z + proj * 0.44);
    const T_L = v3(-tipW * 0.62, pTipBase.y + tipLift, pTipBase.z + proj);
    const T_R = v3(tipW * 0.62, pTipBase.y + tipLift, pTipBase.z + proj);
    const B_L = v3(-baseW * 0.85, pTipBase.y - 0.004, pTipBase.z + proj * 0.18);
    const B_R = v3(baseW * 0.85, pTipBase.y - 0.004, pTipBase.z + proj * 0.18);
    const U_L = v3(-tipW * 0.72, pUnder.y, pUnder.z + 0.002);
    const U_R = v3(tipW * 0.72, pUnder.y, pUnder.z + 0.002);
    const S_L = v3(-baseW * 0.62, pMid.y, pMid.z - 0.002);
    const S_R = v3(baseW * 0.62, pMid.y, pMid.z - 0.002);

    // Build crisp faceted BufferGeometry with per-face flat normals so gouache light & shade sculpts the nose cleanly!
    const fPos: number[] = [];
    const fNorm: number[] = [];
    const fUv: number[] = [];
    const addTri = (a: THREE.Vector3, bb: THREE.Vector3, c: THREE.Vector3) => {
      const n = new THREE.Vector3().subVectors(bb, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
      for (const pt of [a, bb, c]) {
        fPos.push(pt.x, pt.y, pt.z);
        fNorm.push(n.x, n.y, n.z);
        fUv.push(0.5, 0.5);
      }
    };
    const addQuad = (a: THREE.Vector3, bb: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
      addTri(a, bb, c);
      addTri(a, c, d);
    };

    // Bridge top bevel (lit!)
    addQuad(R_L, M_L, M_R, R_R);
    addQuad(M_L, T_L, T_R, M_R);
    // Left side slope (catches warm light!)
    addTri(R_L, S_L, M_L);
    addQuad(S_L, B_L, T_L, M_L);
    // Right side slope (catches cool gouache shade -> crisp readable 3D bridge from straight-on!)
    addTri(R_R, M_R, S_R);
    addQuad(M_R, T_R, B_R, S_R);
    // Angled nostril wing bevels & flat shaded underside plane!
    addQuad(T_L, U_L, U_R, T_R);
    addTri(B_L, U_L, T_L);
    addTri(T_R, U_R, B_R);

    const noseGeo = new THREE.BufferGeometry();
    noseGeo.setAttribute("position", new THREE.Float32BufferAttribute(fPos, 3));
    noseGeo.setAttribute("normal", new THREE.Float32BufferAttribute(fNorm, 3));
    noseGeo.setAttribute("uv", new THREE.Float32BufferAttribute(fUv, 2));
    // Subtle warm nose-tip tint (very slightly warmer/rosier on Bart/Pip/Saoirse, natural skin on everyone else)
    const noseTint = tr.noseBlush ? flat(sketchSkin(b.skin)) : skin;
    m.addGeo(noseGeo, headMat, noseTint, skin1(BONE.HEAD), {
      rim: 0,
      ao: (pt) => (pt.y < pTipBase.y - 0.002 ? 0.68 : pt.x > tipW * 0.55 ? 0.88 : 1.0),
    });
    noseGeo.dispose();
  }

  // 3. Sculpted angled anatomical ears (flattened C-rim shells, NOT balls!)
  const earGeo = new THREE.SphereGeometry(1, 10, 8);
  for (const s of SIDES) {
    const earMat = headMat.clone()
      .multiply(new THREE.Matrix4().makeTranslation(s * rx * 0.96, -ry * 0.08, -rz * 0.06))
      .multiply(new THREE.Matrix4().makeRotationY(s * -0.32))
      .multiply(new THREE.Matrix4().makeRotationZ(s * -0.12))
      .multiply(new THREE.Matrix4().makeScale(rx * 0.11, ry * 0.22, rz * 0.15));
    m.addGeo(earGeo, earMat, skin, skin1(BONE.HEAD), {
      ao: (p) => (p.x * s < 0 ? 0.80 : 0.96),
      warp: (p) => {
        // Taper earlobe narrower at bottom, slightly cup the front concha
        if (p.y < 0) p.z *= 1 - 0.35 * (-p.y);
        if (p.z > 0.15 && Math.abs(p.y) < 0.45) p.x -= s * 0.25;
      },
    });
  }
  earGeo.dispose();

  // 4. Delicate 3D dark-wire spectacles (for Dev, or anyone with `glasses` cue!)
  if (has("glasses")) {
    const frameP = flat("#362b22");
    const eyeX = rx * 0.34;
    const eyeY = ry * 0.06;
    const eyeZ = rz * 1.03;
    const ringR = rx * 0.24;
    const torus = new THREE.TorusGeometry(ringR, 0.0042, 6, 18);
    for (const s of SIDES) {
      const lm = headMat.clone()
        .multiply(new THREE.Matrix4().makeTranslation(s * eyeX, eyeY, eyeZ))
        .multiply(new THREE.Matrix4().makeRotationY(s * 0.14));
      m.addGeo(torus, lm, frameP, skin1(BONE.HEAD), { ao: 1, rim: 0 });
      // Temple arm back to ear
      const p0 = v3(s * (eyeX + ringR * 0.95), eyeY + 0.004, eyeZ - 0.005).applyMatrix4(headMat);
      const p1 = v3(s * rx * 0.97, eyeY + 0.006, -rz * 0.04).applyMatrix4(headMat);
      m.tube(p0, p1, 0.0032, 0.0032, frameP, skin1(BONE.HEAD), { segs: 6, rim: 0 });
    }
    torus.dispose();
    // Nose bridge
    const b0 = v3(-eyeX + ringR * 0.92, eyeY + 0.005, eyeZ + 0.004).applyMatrix4(headMat);
    const b1 = v3(eyeX - ringR * 0.92, eyeY + 0.005, eyeZ + 0.004).applyMatrix4(headMat);
    m.tube(b0, b1, 0.0035, 0.0035, frameP, skin1(BONE.HEAD), { segs: 6, rim: 0 });
  }

  return { rx, ry, rz };
}

/** Smooth torso cross-section width profile (anatomical: hips -> tapered waist -> ribcage -> broad shoulders -> trapezius). */
function torsoProfile(t: number, rb: number, rt: number, neckR: number, belly: number, hf: number): { rx: number; rz: number; fwd: number } {
  const slimKeys: [number, number][] = [
    [0.0, rb * 0.52], [0.06, rb * 0.92], [0.16, rb * 1.02], [0.30, rb * 0.90 + belly * 0.45],
    [0.44, Math.min(rb, rt) * 0.84 + belly * 0.65], [0.62, rt * 0.92 + belly * 0.35],
    [0.78, rt * 1.03], [0.89, rt * 0.98], [0.955, rt * 0.66], [1.0, neckR * 1.18],
  ];
  const heavyKeys: [number, number][] = [
    [0.0, rb * 0.54], [0.06, rb * 0.92], [0.18, rb * 1.0], [0.32, rb + belly * 0.52],
    [0.44, rb + belly * 0.56], [0.58, rt * 0.97 + belly * 0.25], [0.74, rt * 1.01],
    [0.87, rt * 1.02], [0.935, rt * 0.82], [0.97, rt * 0.54], [1.0, neckR * 1.22],
  ];
  const interp = (keys: [number, number][]): number => {
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const [t0, a] = keys[i - 1], [t1, b] = keys[i];
        const f = (t - t0) / (t1 - t0);
        return a + (b - a) * (f * f * (3 - 2 * f));
      }
    }
    return neckR;
  };
  const sW = interp(slimKeys);
  const hW = interp(heavyKeys);
  const rx = sW + (hW - sW) * hf;
  const bellyWave = belly * Math.exp(-(((t - 0.39) / 0.17) ** 2));
  const baseDepth = t > 0.62 ? 0.64 : 0.62;
  const rz = rx * (baseDepth + (hf > 0 ? 0.06 * hf : 0)) + bellyWave * (0.85 - 0.3 * hf);
  const fwd = bellyWave * (0.55 - 0.12 * hf);
  return { rx, rz, fwd };
}

/** Spine bone blend weights for a height fraction `t` along the torso (0 = crotch, 1 = neck). */
export function torsoSkinAt(t: number): Skin {
  if (t <= 0.22) return skin1(BONE.PELVIS);
  if (t <= 0.44) {
    const f = ss(0.22, 0.44, t);
    return skin2(BONE.PELVIS, 1 - f, BONE.SPINE1, f);
  }
  if (t <= 0.72) {
    const f = ss(0.44, 0.72, t);
    return skin2(BONE.SPINE1, 1 - f, BONE.SPINE2, f);
  }
  if (t <= 0.92) {
    const f = ss(0.72, 0.92, t);
    return skin2(BONE.SPINE2, 1 - f, BONE.CHEST, f);
  }
  const f = ss(0.92, 1.0, t) * 0.45;
  return skin2(BONE.CHEST, 1 - f, BONE.NECK, f);
}

/**
 * Compute an anatomical torso ring in rest space at height fraction `t` (0 = crotch, 1 = neck).
 * Shapes cross-sections beyond pure ellipses: fuller chest/clavicles, subtle lumbar curve & glutes in back,
 * natural squared-oval shoulders — eliminates the "sausage/pill" torso look!
 */
export function buildTorsoRing(
  rig: RigState,
  b: Build,
  t: number,
  baggy: number,
  extraGrow = 0,
  nCols = 32,
): { pts: THREE.Vector3[]; center: THREE.Vector3; rx: number; rz: number } {
  const J = rig.restJ;
  const u = J.u;
  const hf = heft(b);
  const thighR = J.thighR * (1 + 0.14 * hf);
  const rb = b.hw + thighR * (0.52 - 0.28 * hf) + baggy;
  const rt = b.sw * (0.94 + 0.08 * hf) + baggy;
  const neckR = 0.155 * u * Math.max(0.95, b.bulk * 0.88) * (1 + 0.22 * hf);
  const belly = b.belly + baggy * 0.45;

  const crotch = J.pelvis.clone().addScaledVector(J.up, -0.38 * u);
  const torsoLen = J.neck.distanceTo(crotch);
  const prof = torsoProfile(t, rb, rt, neckR, belly, hf);
  const rx = prof.rx + extraGrow;
  const rz = (prof.rz * (b.depth / 0.62)) + extraGrow;
  const center = crotch.clone().addScaledVector(J.up, t * torsoLen).addScaledVector(J.front, prof.fwd);

  const pts: THREE.Vector3[] = [];
  for (let c = 0; c < nCols; c++) {
    // Angle 0 at back (-Z) so u=0.5 is front (+Z)! Matches existing garment tile UV conventions!
    const a = (c / nCols) * Math.PI * 2;
    const sx = -Math.sin(a); // +X at a = 3PI/2, -X at a = PI/2 -> matches front at a = PI (u = 0.5)
    const cz = -Math.cos(a); // -Z at a = 0 (back seam), +Z at a = PI (front midline)

    // Keep heavy builds smoothly rounded (never octagonal/boxy!), gentle tailoring on slimmer builds
    const sq = hf > 0.2 ? 0.99 : (t > 0.55 && t < 0.94 ? 0.93 : 0.98);
    const x0 = Math.sign(sx) * Math.pow(Math.abs(sx), sq) * rx;
    let z0 = Math.sign(cz) * Math.pow(Math.abs(cz), sq) * rz;

    // Anatomical lumbar hollow & subtle glute curve in back (cz < 0)
    if (cz < 0) {
      const backK = -cz;
      const lumbar = Math.exp(-(((t - 0.42) / 0.15) ** 2)) * 0.014 * (1 - hf * 0.6);
      const glute = Math.exp(-(((t - 0.14) / 0.11) ** 2)) * 0.018;
      z0 += (lumbar - glute) * backK;
    } else {
      // Subtle pectoral/chest lift at upper front
      const chestLift = Math.exp(-(((t - 0.74) / 0.14) ** 2)) * 0.010 * cz;
      z0 += chestLift;
    }
    pts.push(v3(center.x + x0, center.y, center.z + z0));
  }
  return { pts, center, rx, rz };
}

export interface RigOutfit {
  torso: Paint;
  short?: boolean;
  sleeve: Paint;
  sleeves: "short" | "elbow" | "long" | "over";
  cuff?: Paint;
  rolledCuff?: Paint;
  wide?: number;
  baggy?: number;
  arm: Paint;
  forearm: Paint;
  hand?: Paint;
  thigh: Paint;
  shin: Paint;
  foot: Paint;
  boot?: boolean;
  sock?: boolean;
  legs?: number;
  coat?: { paint: Paint; hem: number; flare: number };
  open?: { paint: Paint; hem: number; gap: [number, number]; ease: number; flare: number };
  apron?: { paint: Paint; hem: number; strap: string };
  collar?: string;
}

/** Build continuous anatomical torso + neck + trapezius slope + collar trim. */
export function addTorsoAndNeck(m: RiggedMesher, rig: RigState, b: Build, o: RigOutfit): void {
  const J = rig.restJ;
  const u = J.u;
  const hf = heft(b);
  const baggy = o.baggy ?? 0;
  const skin = kept(sketchSkin(b.skin));
  const neckR = 0.152 * u * Math.max(0.95, b.bulk * 0.88) * (1 + 0.22 * hf);

  const TS = [0.0, 0.04, 0.10, 0.18, 0.27, 0.34, 0.44, 0.54, 0.64, 0.73, 0.80, 0.86, 0.90, 0.935, 0.965, 0.985, 1.0];
  const makeRings = (ts: number[], growFn?: (t: number) => number, aoFn?: (t: number) => number): LoftRing[] =>
    ts.map((t) => {
      const r = buildTorsoRing(rig, b, t, baggy, growFn ? growFn(t) : 0);
      const v = 1 - t;
      // Blend outer shoulder cap slightly into upperArm so raising arms lifts shoulders smoothly!
      const baseSk = torsoSkinAt(t);
      const skins: Skin[] = r.pts.map((pt) => {
        if (t > 0.74 && t < 0.94 && Math.abs(pt.x) > r.rx * 0.72) {
          const armW = ss(r.rx * 0.72, r.rx * 1.0, Math.abs(pt.x)) * 0.22;
          const armBone = pt.x > 0 ? BONE.UPPER_ARM_L : BONE.UPPER_ARM_R;
          return skin2(baseSk[0], 1 - armW, armBone, armW);
        }
        return baseSk;
      });
      const aoBase = aoFn ? aoFn(t) : (t < 0.08 ? 0.78 : t > 0.94 ? 0.88 : 1.0);
      // Slight armpit crevice AO at outer sides near t ~ 0.76
      const aos = r.pts.map((pt) => {
        let a = aoBase;
        if (t > 0.68 && t < 0.84 && Math.abs(pt.x) > r.rx * 0.82) a *= 0.86;
        return a;
      });
      return { pts: r.pts, skin: skins, ao: aos, v };
    });

  if (o.short) {
    const cut = 0.34;
    const upperTs = TS.filter((t) => t >= cut).slice().reverse();
    // Crisp shirt hem step overhanging trousers with subtle crevice AO underneath
    const upperRings = makeRings(
      upperTs,
      (t) => (Math.abs(t - cut) < 0.01 ? 0.011 : t < 0.48 ? 0.005 : 0),
      (t) => (Math.abs(t - cut) < 0.01 ? 0.92 : t > 0.95 ? 0.88 : 1.0),
    );
    // Tuck-in under-hem ring for real fabric thickness
    const hemUnder = buildTorsoRing(rig, b, cut, baggy, -0.008);
    upperRings.push({ pts: hemUnder.pts, skin: torsoSkinAt(cut), ao: 0.70, v: 1 - cut });
    m.loft(upperRings, o.torso, { closed: true, capStart: true, rim: 1 });

    // Lower pelvis / trouser waist (with darkened crevice AO right under the shirt hem!)
    const lowerTs = TS.filter((t) => t <= cut + 0.04).slice().reverse();
    const lowerRings = makeRings(
      lowerTs,
      () => 0,
      (t) => (t >= cut - 0.02 ? 0.76 : t < 0.08 ? 0.76 : 0.96),
    );
    m.loft(lowerRings, o.thigh, { closed: true, capEnd: true, rim: 1 });
  } else {
    const allRings = makeRings(TS.slice().reverse());
    m.loft(allRings, o.torso, { closed: true, capStart: true, capEnd: true, rim: 1 });
  }

  // Sculpted continuous neck with warm under-chin AO (matches every `public/cast/*.webp` chin shadow!)
  const neckBase = J.neck.clone().addScaledVector(J.chestUp, -0.10 * u);
  const neckTop = rig.restHeadCenter.clone().addScaledVector(J.neckUp, -J.ry * rig.headScale * 0.45);
  const neckRings: LoftRing[] = [];
  const nN = 6;
  for (let i = 0; i <= nN; i++) {
    const f = i / nN;
    const c = neckBase.clone().lerp(neckTop, f);
    // Flare smoothly at base into trapezius, slight anatomical column taper up to jaw
    const r = neckR * (1.28 * Math.pow(1 - f, 2.2) + 0.92 + 0.06 * f);
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      pts.push(v3(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r * 0.96));
    }
    const sk = f < 0.35 ? skin2(BONE.CHEST, 1 - f / 0.35, BONE.NECK, f / 0.35) : f > 0.78 ? skin2(BONE.NECK, 0.7, BONE.HEAD, 0.3) : skin1(BONE.NECK);
    // Distinct warm cast shadow under the chin at top of neck!
    const aoV = f > 0.55 ? 1 - ss(0.55, 1.0, f) * 0.34 : 0.90 + 0.10 * f;
    neckRings.push({ pts, skin: sk, ao: aoV, v: 1 - f });
  }
  m.loft(neckRings, skin, { closed: true, rim: 1 });

  // Subtle 3D collar / neckline trim ring around base of neck
  if (o.collar) {
    const c0 = J.neck.clone().addScaledVector(J.chestUp, -0.05 * u);
    const c1 = J.neck.clone().addScaledVector(J.chestUp, 0.06 * u);
    const cRings: LoftRing[] = [0, 0.5, 1].map((f) => {
      const c = c0.clone().lerp(c1, f);
      const r = neckR * (1.24 - 0.12 * f);
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        pts.push(v3(c.x + Math.cos(a) * r, c.y - (Math.sin(a) > 0 ? 0.012 * Math.sin(a) : 0), c.z + Math.sin(a) * r * 1.02));
      }
      return { pts, skin: skin2(BONE.CHEST, 0.7, BONE.NECK, 0.3), ao: f === 0 ? 0.82 : 0.98, v: 1 - f };
    });
    m.loft(cRings, flat(o.collar), { closed: true, rim: 1 });
  }
}

/**
 * Continuous multi-ring skinned arms (NO ball joints, NO drinking-straw kinks!):
 * Smooth shoulder deltoid -> bicep -> 5-ring smooth-blended elbow -> forearm -> tapered wrist,
 * plus real stepped sleeve cuffs, rolled cuffs (Bart/Kemi), and sculpted articulated hands!
 */
export function addSkinnedArms(m: RiggedMesher, rig: RigState, b: Build, o: RigOutfit, pose: Pose, cues: Cue[]): void {
  const J = rig.restJ;
  const u = J.u;
  const baggy = o.baggy ?? 0;
  const skin = kept(sketchSkin(b.skin));
  const has = (...cs: Cue[]): boolean => cs.some((c) => cues.includes(c));
  const handPaint = o.hand ?? (has("clay") ? flat("#8f7f76") : skin);

  // Match `public/cast/*.webp` smooth sloped sleeves (zero protruding shoulder pads on heavy builds like Bart!)
  const hf = heft(b);
  const sleeveBulk = Math.min(b.bulk, 1.15);
  const baseUpperR = 0.166 * u * Math.pow(sleeveBulk, 1.03) + baggy * 0.52;
  const baseForeR = 0.138 * u * Math.pow(Math.min(b.bulk, 1.32), 1.02) + baggy * 0.45;
  const bareUpperR = 0.155 * u * Math.pow(Math.min(b.bulk, 1.32), 1.02);
  const bareForeR = 0.132 * u * Math.pow(Math.min(b.bulk, 1.34), 1.02);

  SIDES.forEach((s, i) => {
    const bU = i === 0 ? BONE.UPPER_ARM_L : BONE.UPPER_ARM_R;
    const bF = i === 0 ? BONE.FOREARM_L : BONE.FOREARM_R;
    const bH = i === 0 ? BONE.HAND_L : BONE.HAND_R;

    const sh = J.shoulder[i];
    const el = J.elbow[i];
    const wr = J.wrist[i];
    const uMat = rig.restMats[bU];
    const fMat = rig.restMats[bF];
    const uX = new THREE.Vector3().setFromMatrixColumn(uMat, 0).normalize();
    const uY = new THREE.Vector3().setFromMatrixColumn(uMat, 1).normalize();
    const uZ = new THREE.Vector3().setFromMatrixColumn(uMat, 2).normalize();
    const fX = new THREE.Vector3().setFromMatrixColumn(fMat, 0).normalize();
    const fY = new THREE.Vector3().setFromMatrixColumn(fMat, 1).normalize();
    const fZ = new THREE.Vector3().setFromMatrixColumn(fMat, 2).normalize();
    const uLen = sh.distanceTo(el);
    const fLen = el.distanceTo(wr);

    /** Sample point, frame, and smooth dual-bone skin weight at fraction `t` along full arm (0 = shoulder cap, 0.5 = elbow, 1 = wrist, >1 = over-hand). */
    const armPoint = (t: number): { c: THREE.Vector3; x: THREE.Vector3; z: THREE.Vector3; sk: Skin } => {
      let c: THREE.Vector3;
      let x: THREE.Vector3;
      let z: THREE.Vector3;
      if (t <= 0.5) {
        const f = t / 0.5;
        c = sh.clone().addScaledVector(uY, f * uLen);
        x = uX; z = uZ;
      } else {
        const f = (t - 0.5) / 0.5;
        c = el.clone().addScaledVector(fY, f * fLen);
        x = fX; z = fZ;
      }
      // Smooth 3-zone blend weights: tight shoulder cap -> upper arm -> volume-preserving elbow hinge -> forearm -> wrist!
      let sk: Skin;
      if (t < 0.09) {
        const wChest = (1 - ss(-0.03, 0.09, t)) * 0.28;
        sk = skin2(BONE.CHEST, wChest, bU, 1 - wChest);
      } else if (t > 0.45 && t < 0.55) {
        const wFore = ss(0.45, 0.55, t);
        sk = skin2(bU, 1 - wFore, bF, wFore);
      } else if (t >= 0.94 && o.sleeves !== "over") {
        const wHand = ss(0.94, 1.02, t) * 0.20;
        sk = skin2(bF, 1 - wHand, bH, wHand);
      } else {
        sk = t <= 0.5 ? skin1(bU) : skin1(bF);
      }
      return { c, x, z, sk };
    };

    const ringAt = (t: number, rx: number, rz: number, v: number, aoVal: number, inwardShift = 0): LoftRing => {
      const ap = armPoint(t);
      // Slight anatomical elbow volume pad at t ~ 0.50 compensates LBS bend-compression cleanly.
      const elbowPad = 1 + Math.exp(-(((t - 0.50) / 0.055) ** 2)) * 0.16;
      // Smoothly seat heavy-build sleeve roots flush inside the sloped torso shoulder (matches `rust-front.webp`!)
      const drop = t < 0.12 ? hf * 0.036 * (1 - Math.max(0, t) / 0.12) : 0;
      const inPull = hf * (t < 0.10 ? 0.030 * (1 - Math.max(0, t) / 0.10) : 0);
      const c = ap.c.clone().addScaledVector(J.side, -s * (inwardShift + inPull)).add(v3(0, -drop, 0));
      const pts: THREE.Vector3[] = [];
      const nC = 14;
      for (let k = 0; k < nC; k++) {
        const a = (k / nC) * Math.PI * 2;
        pts.push(c.clone().addScaledVector(ap.x, Math.cos(a) * rx * elbowPad).addScaledVector(ap.z, Math.sin(a) * rz * elbowPad));
      }
      return { pts, skin: ap.sk, ao: aoVal, v };
    };

    const wide = o.wide ?? 1;

    if (o.sleeves === "short" || o.sleeves === "elbow") {
      const split = o.sleeves === "short" ? 0.25 : 0.44;
      const slR = baseUpperR * (o.sleeves === "elbow" ? 1.08 : 1.06);
      // 1. Layered sleeve shell from shoulder cap down to sleeve cuff (never fold normals backward!)
      const slTs = [-0.06, -0.01, 0.05, split * 0.65, split * 0.92, split];
      const slRings = slTs.map((t, idx) => {
        const f = idx / (slTs.length - 1);
        const cap = t < -0.02 ? 0.58 : t < 0.02 ? 0.94 : 1.0;
        const flare = idx === slTs.length - 1 ? 1.05 : 1.0;
        const r = slR * cap * flare;
        return ringAt(t, r, r * 0.96, f, t < 0.02 ? 0.88 : idx === slTs.length - 1 ? 0.96 : 1.0, t < 0.02 ? slR * 0.32 : 0);
      });
      m.loft(slRings, o.sleeve, { closed: true, capStart: true, capEnd: true, rim: 1 });

      // Optional 3D rolled sleeve cuff fold (Bart's rolled cream work shirt, Kemi's folded Breton sleeves!)
      if (o.rolledCuff || o.sleeves === "elbow") {
        const cuffP = o.rolledCuff ?? o.sleeve;
        const rOut = slR * 1.13;
        const cuffRings = [
          ringAt(split - 0.062, slR * 1.02, slR * 0.99, 0.0, 0.84),
          ringAt(split - 0.042, rOut, rOut * 0.97, 0.35, 1.0),
          ringAt(split - 0.010, rOut * 1.01, rOut * 0.98, 0.72, 0.96),
          ringAt(split + 0.004, slR * 0.98, slR * 0.95, 1.0, 0.78),
        ];
        m.loft(cuffRings, cuffP, { closed: true, rim: 1 });
      }

      // 2. Continuous bare arm emerging cleanly from inside sleeve -> smooth elbow -> anatomical forearm -> wrist!
      const armTs = [split - 0.05, split + 0.02, 0.43, 0.465, 0.50, 0.535, 0.60, 0.74, 0.88, 1.0];
      const filteredTs = armTs.filter((t, idx) => idx === 0 || t > split - 0.02);
      const bareRings = filteredTs.map((t, idx) => {
        const f = idx / (filteredTs.length - 1);
        // Anatomical muscle profile: bicep -> slight elbow taper -> forearm swell -> tapered wrist!
        let r: number;
        if (t <= 0.5) {
          r = THREE.MathUtils.lerp(bareUpperR, bareForeR * 1.04, ss(0.2, 0.5, t));
        } else {
          const ft = (t - 0.5) / 0.5;
          const foreSwell = Math.exp(-(((ft - 0.24) / 0.28) ** 2)) * 0.14;
          r = bareForeR * (1.04 + foreSwell - 0.28 * ft);
        }
        const aoV = t < split + 0.02 ? 0.70 : 0.98;
        return ringAt(t, r, r * 0.95, f, aoV);
      });
      // Use `o.forearm` when clay/tattoos cover the forearm
      const barePaint = o.arm.t === o.forearm.t && o.arm.c === o.forearm.c ? o.arm : o.forearm;
      m.loft(bareRings, barePaint, { closed: true, capEnd: true, rim: 1 });
    } else {
      // Continuous full-length or over-hand sleeve!
      const endT = o.sleeves === "over" ? 1.15 : 0.98;
      const splitCuff = o.cuff ? 0.56 : null;

      if (splitCuff !== null) {
        // Upper sleeve down to mid-forearm
        const uTs = [-0.03, 0.015, 0.10, 0.28, 0.45, 0.50, 0.54, splitCuff];
        const uRings = uTs.map((t, idx) => {
          const f = idx / (uTs.length - 1);
          const cap = t < 0 ? 0.64 : t < 0.03 ? 0.94 : 1.0;
          const r = THREE.MathUtils.lerp(baseUpperR, baseForeR * 1.08, ss(0.05, 0.55, t)) * cap;
          return ringAt(t, r, r * 0.96, f, t < 0.03 ? 0.88 : 1.0, t < 0.03 ? baseUpperR * 0.16 : 0);
        });
        m.loft(uRings, o.sleeve, { closed: true, capStart: true, rim: 1 });

        // Lower sleeve + cuff (e.g. Theo's wide cream-bordered robe cuffs, Pip's floury cuffs)
        const lTs = [splitCuff, 0.66, 0.78, 0.90, endT];
        const lRings = lTs.map((t, idx) => {
          const f = idx / (lTs.length - 1);
          const r = THREE.MathUtils.lerp(baseForeR * 1.08, baseForeR * 0.90 * wide, f);
          return ringAt(t, r, r * 0.96, f, idx === lTs.length - 1 ? 0.94 : 1.0);
        });
        m.loft(lRings, o.cuff!, { closed: true, capEnd: true, rim: 1 });
      } else {
        const allTs = [-0.03, 0.015, 0.10, 0.28, 0.45, 0.50, 0.55, 0.68, 0.82, 0.92, endT];
        const rings = allTs.map((t, idx) => {
          const f = idx / (allTs.length - 1);
          const cap = t < 0 ? 0.64 : t < 0.03 ? 0.94 : 1.0;
          const endW = o.sleeves === "over" ? baseForeR * 1.24 : baseForeR * 0.90 * wide;
          const r = (t <= 0.5
            ? THREE.MathUtils.lerp(baseUpperR, baseForeR * 1.08, ss(0.06, 0.5, t))
            : THREE.MathUtils.lerp(baseForeR * 1.08, endW, (t - 0.5) / (endT - 0.5))) * cap;
          return ringAt(t, r, r * 0.96, f, t < 0.03 ? 0.88 : 1.0, t < 0.03 ? baseUpperR * 0.16 : 0);
        });
        m.loft(rings, o.sleeve, { closed: true, capStart: true, capEnd: true, rim: 1 });
      }
    }

    // 3. Sculpted articulated hand bound to HAND_L/R (palm + thumb + tapered finger group matching `pose.handShape`!)
    if (o.sleeves !== "over") {
      const glove = pose.hands?.color[i];
      const hp = glove ? flat(glove) : handPaint;
      addSculptedHand(m, rig, b, pose, i, hp);
    }
  });
}

/** Sculpted anatomical hand (trapezoidal cupped palm + angled thumb + shaped fingers matching `pose.handShape`). */
function addSculptedHand(m: RiggedMesher, rig: RigState, b: Build, pose: Pose, i: number, paint: Paint): void {
  const bH = i === 0 ? BONE.HAND_L : BONE.HAND_R;
  const bF = i === 0 ? BONE.FOREARM_L : BONE.FOREARM_R;
  const hMat = rig.restMats[bH];
  const u = rig.restJ.u;
  const k = handScale(b) * u;
  const kind = pose.handShape?.[i] ?? "relaxed";
  const skHand = skin1(bH);

  // Palm: 4-ring sculpted trapezoidal loft (narrow wrist -> broad knuckles, slightly cupped)
  const palmLen = (kind === "fist" ? 0.16 : 0.21) * k;
  const palmW = 0.125 * k;
  const palmT = (kind === "fist" ? 0.085 : 0.056) * k;
  const palmRings: LoftRing[] = [0, 0.35, 0.75, 1].map((f) => {
    const y = f * palmLen;
    const w = palmW * (0.72 + 0.32 * f);
    const th = palmT * (0.85 + 0.2 * Math.sin(f * Math.PI));
    const pts: THREE.Vector3[] = [];
    for (let c = 0; c < 10; c++) {
      const a = (c / 10) * Math.PI * 2;
      const px = Math.cos(a) * w;
      const pz = Math.sin(a) * th;
      pts.push(v3(px, y, pz).applyMatrix4(hMat));
    }
    const sk = f < 0.2 ? skin2(bF, 0.35, bH, 0.65) : skHand;
    return { pts, skin: sk, ao: f < 0.2 ? 0.84 : 0.98, v: f };
  });
  m.loft(palmRings, paint, { closed: true, capStart: true, capEnd: true, rim: 1 });

  // Sculpted angled thumb (metacarpal + tip along +X/+Y of hand frame)
  const thumbPts = kind === "fist"
    ? [v3(0.08 * k, 0.06 * k, -0.02 * k), v3(0.11 * k, 0.14 * k, -0.07 * k), v3(0.04 * k, 0.17 * k, -0.10 * k)]
    : kind === "grip" || kind === "cup" || kind === "glass"
      ? [v3(0.085 * k, 0.06 * k, -0.01 * k), v3(0.13 * k, 0.15 * k, -0.05 * k), v3(0.11 * k, 0.23 * k, -0.08 * k)]
      : [v3(0.085 * k, 0.05 * k, 0), v3(0.135 * k, 0.125 * k, -0.015 * k), v3(0.145 * k, 0.205 * k, -0.025 * k)];
  m.ribbonLock(
    thumbPts.map((p) => p.applyMatrix4(hMat)),
    [0.042 * k, 0.036 * k, 0.024 * k],
    [0.036 * k, 0.030 * k, 0.020 * k],
    new THREE.Vector3().setFromMatrixColumn(hMat, 2),
    paint,
    skHand,
    { aoRoot: 0.90, aoTip: 1.0 },
  );

  // Sculpted fingers (tapered paddle / curled grip / index point)
  if (kind === "point") {
    // Extended index finger
    const idxPts = [v3(-0.07 * k, palmLen * 0.92, 0), v3(-0.075 * k, palmLen + 0.11 * k, -0.005 * k), v3(-0.075 * k, palmLen + 0.21 * k, -0.01 * k)];
    m.ribbonLock(idxPts.map((p) => p.applyMatrix4(hMat)), [0.034 * k, 0.028 * k, 0.018 * k], [0.028 * k, 0.024 * k, 0.015 * k], new THREE.Vector3().setFromMatrixColumn(hMat, 2), paint, skHand);
    // Curled remaining fingers
    const curlPts = [v3(0.03 * k, palmLen * 0.92, 0), v3(0.03 * k, palmLen + 0.04 * k, -0.055 * k), v3(0.03 * k, palmLen - 0.02 * k, -0.075 * k)];
    m.ribbonLock(curlPts.map((p) => p.applyMatrix4(hMat)), [0.082 * k, 0.074 * k, 0.062 * k], [0.036 * k, 0.032 * k, 0.024 * k], new THREE.Vector3().setFromMatrixColumn(hMat, 2), paint, skHand, { aoRoot: 0.86, aoTip: 0.82 });
  } else if (kind === "fist") {
    const fistPts = [v3(0, palmLen * 0.92, -0.01 * k), v3(0, palmLen + 0.03 * k, -0.075 * k), v3(0, palmLen - 0.04 * k, -0.095 * k)];
    m.ribbonLock(fistPts.map((p) => p.applyMatrix4(hMat)), [0.115 * k, 0.108 * k, 0.092 * k], [0.042 * k, 0.038 * k, 0.032 * k], new THREE.Vector3().setFromMatrixColumn(hMat, 2), paint, skHand, { aoRoot: 0.88, aoTip: 0.80 });
  } else if (kind === "grip" || kind === "cup" || kind === "glass" || kind === "pinch" || kind === "edge") {
    const curlZ = kind === "glass" ? -0.14 * k : kind === "cup" ? -0.11 * k : -0.085 * k;
    const fPts = [v3(0, palmLen * 0.92, 0), v3(0, palmLen + 0.09 * k, curlZ * 0.55), v3(0, palmLen + 0.12 * k, curlZ)];
    m.ribbonLock(fPts.map((p) => p.applyMatrix4(hMat)), [0.115 * k, 0.102 * k, 0.084 * k], [0.038 * k, 0.032 * k, 0.024 * k], new THREE.Vector3().setFromMatrixColumn(hMat, 2), paint, skHand);
  } else if (kind === "alarm") {
    // Splayed fingers
    for (const fx of [-0.085, -0.028, 0.028, 0.082]) {
      const len = (0.19 - Math.abs(fx) * 0.45) * k;
      const pts = [v3(fx * k, palmLen * 0.9, 0), v3(fx * 1.15 * k, palmLen + len * 0.5, 0), v3(fx * 1.3 * k, palmLen + len, 0)];
      m.ribbonLock(pts.map((p) => p.applyMatrix4(hMat)), [0.026 * k, 0.022 * k, 0.015 * k], [0.024 * k, 0.020 * k, 0.013 * k], new THREE.Vector3().setFromMatrixColumn(hMat, 2), paint, skHand);
    }
  } else {
    // Relaxed / open: gentle natural finger curve
    const curl = kind === "open" ? -0.015 * k : -0.042 * k;
    const fPts = [v3(0, palmLen * 0.92, 0), v3(0, palmLen + 0.095 * k, curl * 0.45), v3(0, palmLen + 0.175 * k, curl)];
    m.ribbonLock(fPts.map((p) => p.applyMatrix4(hMat)), [0.115 * k, 0.098 * k, 0.072 * k], [0.036 * k, 0.030 * k, 0.020 * k], new THREE.Vector3().setFromMatrixColumn(hMat, 2), paint, skHand);
  }
}

/** Sawdust knee paint (for Pip/Bart kneeling cues). */
export function dustPaint(under: Paint, tag: string): Paint {
  return painted(`rdust:${tag}:${under.t}:${under.c}`, (c) => {
    if (under.draw) under.draw(c);
    else fill(c, under.c);
    let seed = 19;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 420; k++) {
      const v = rnd();
      const kneeWeight = Math.exp(-(((v - 0.5) / 0.18) ** 2));
      const off = (rnd() - 0.5) * 0.42;
      if (rnd() > kneeWeight * (1 - Math.abs(off) * 1.2)) continue;
      const r = 0.0025 + rnd() * 0.007;
      c.fillStyle = rnd() < 0.35 ? "#f3e6c2" : SAWDUST;
      c.beginPath();
      c.ellipse(0.5 + off, v, r * 1.3, r, rnd() * Math.PI, 0, Math.PI * 2);
      c.fill();
    }
  });
}

/**
 * Continuous multi-ring skinned legs (NO knee balls, NO stick legs!) + sculpted shoes/boots.
 */
export function addSkinnedLegsAndShoes(m: RiggedMesher, rig: RigState, b: Build, o: RigOutfit, pose: Pose, cues: Cue[]): void {
  const J = rig.restJ;
  const u = J.u;
  const hf = heft(b);
  const legW = o.legs ?? 1;
  const thighR = J.thighR * legW * (1 + 0.14 * hf) * 1.06;
  const shinR = 0.195 * u * b.bulk * legW;
  const dusty = cues.includes("knees");
  const isBareLeg = o.thigh.keep === true && o.shin.keep === true;

  SIDES.forEach((_s, i) => {
    const bT = i === 0 ? BONE.THIGH_L : BONE.THIGH_R;
    const bS = i === 0 ? BONE.SHIN_L : BONE.SHIN_R;

    const hp = J.hip[i];
    const kn = J.knee[i];
    const an = J.ankle[i];
    const tMat = rig.restMats[bT];
    const sMat = rig.restMats[bS];
    const tX = new THREE.Vector3().setFromMatrixColumn(tMat, 0).normalize();
    const tY = new THREE.Vector3().setFromMatrixColumn(tMat, 1).normalize();
    const tZ = new THREE.Vector3().setFromMatrixColumn(tMat, 2).normalize();
    const sX = new THREE.Vector3().setFromMatrixColumn(sMat, 0).normalize();
    const sY = new THREE.Vector3().setFromMatrixColumn(sMat, 1).normalize();
    const sZ = new THREE.Vector3().setFromMatrixColumn(sMat, 2).normalize();
    const tLen = hp.distanceTo(kn);
    const sLen = kn.distanceTo(an);

    const legPoint = (t: number): { c: THREE.Vector3; x: THREE.Vector3; z: THREE.Vector3; sk: Skin } => {
      let c: THREE.Vector3, x: THREE.Vector3, z: THREE.Vector3;
      if (t <= 0.5) {
        c = hp.clone().addScaledVector(tY, (t / 0.5) * tLen);
        x = tX; z = tZ;
      } else {
        c = kn.clone().addScaledVector(sY, ((t - 0.5) / 0.5) * sLen);
        x = sX; z = sZ;
      }
      let sk: Skin;
      if (t < 0.10) {
        const wp = (1 - ss(-0.03, 0.10, t)) * 0.42;
        sk = skin2(BONE.PELVIS, wp, bT, 1 - wp);
      } else if (t > 0.45 && t < 0.55) {
        const ws = ss(0.45, 0.55, t);
        sk = skin2(bT, 1 - ws, bS, ws);
      } else {
        sk = t <= 0.5 ? skin1(bT) : skin1(bS);
      }
      return { c, x, z, sk };
    };

    const samePaint = o.thigh.t === o.shin.t && o.thigh.c === o.shin.c;
    const legTs = [-0.03, 0.06, 0.20, 0.36, 0.44, 0.50, 0.56, 0.68, 0.82, 0.94, 0.985];
    const buildRings = (ts: number[], v0: number, v1: number): LoftRing[] =>
      ts.map((t) => {
        const lp = legPoint(t);
        let r: number;
        if (t <= 0.5) {
          r = THREE.MathUtils.lerp(thighR * 1.06, thighR * 0.84, ss(0.0, 0.5, t));
        } else {
          const ft = (t - 0.5) / 0.5;
          const calf = isBareLeg ? Math.exp(-(((ft - 0.30) / 0.28) ** 2)) * 0.18 : Math.exp(-(((ft - 0.26) / 0.35) ** 2)) * 0.08;
          const hemRatio = o.legs ? 0.96 : isBareLeg ? 0.58 : 0.78;
          r = shinR * (1.02 + calf) * THREE.MathUtils.lerp(1.0, hemRatio, ft);
        }
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2;
          pts.push(lp.c.clone().addScaledVector(lp.x, Math.cos(a) * r).addScaledVector(lp.z, Math.sin(a) * r * 1.04));
        }
        const aoV = t < 0.06 ? 0.72 : t > 0.94 ? 0.84 : 0.98;
        return { pts, skin: lp.sk, ao: aoV, v: (t - v0) / (v1 - v0 || 1) };
      });

    if (samePaint) {
      const p = dusty ? dustPaint(o.thigh, "leg") : o.thigh;
      const rings = buildRings(legTs, 0, 1);
      m.loft(rings, p, { closed: true, capEnd: true, rim: 1 });
    } else {
      m.loft(buildRings(legTs.filter((t) => t <= 0.50), 0, 0.5), dusty ? dustPaint(o.thigh, "t") : o.thigh, { closed: true, rim: 1 });
      m.loft(buildRings(legTs.filter((t) => t >= 0.50), 0.5, 1), dusty ? dustPaint(o.shin, "s") : o.shin, { closed: true, capEnd: true, rim: 1 });
    }

    // Rolled trouser cuff above boots (Bart & Ignacio style!)
    if (o.boot && !isBareLeg) {
      const lp0 = legPoint(0.89);
      const lp1 = legPoint(0.95);
      const cr = shinR * (o.legs ? 1.08 : 0.88);
      const cuffCol = flat(shade(o.shin.c === "#ffffff" ? "#4a382c" : o.shin.c, 0.84));
      const cRings: LoftRing[] = [
        { pts: Array.from({ length: 14 }, (_, k) => lp0.c.clone().addScaledVector(lp0.x, Math.cos((k / 14) * Math.PI * 2) * cr * 0.95).addScaledVector(lp0.z, Math.sin((k / 14) * Math.PI * 2) * cr * 0.98)), skin: lp0.sk, ao: 0.86, v: 0 },
        { pts: Array.from({ length: 14 }, (_, k) => lp0.c.clone().lerp(lp1.c, 0.45).addScaledVector(lp0.x, Math.cos((k / 14) * Math.PI * 2) * cr * 1.06).addScaledVector(lp0.z, Math.sin((k / 14) * Math.PI * 2) * cr * 1.08)), skin: lp0.sk, ao: 0.98, v: 0.5 },
        { pts: Array.from({ length: 14 }, (_, k) => lp1.c.clone().addScaledVector(lp1.x, Math.cos((k / 14) * Math.PI * 2) * cr * 1.02).addScaledVector(lp1.z, Math.sin((k / 14) * Math.PI * 2) * cr * 1.04)), skin: lp1.sk, ao: 0.80, v: 1 },
      ];
      m.loft(cRings, cuffCol, { closed: true, rim: 1 });
    }

    // Sculpted footwear bound to FOOT_L/R
    const shoeOverride = pose.hands?.feet[i];
    const footPaint = shoeOverride ? flat(shoeOverride) : o.foot;
    addSculptedShoe(m, rig, b, i, footPaint, !!o.boot, !!o.sock);
  });
}

/** Sculpted shoe / boot / sock with distinct sole rim, contoured vamp, heel counter, and optional boot shaft. */
function addSculptedShoe(m: RiggedMesher, rig: RigState, b: Build, i: number, paint: Paint, boot: boolean, sock: boolean): void {
  const bFt = i === 0 ? BONE.FOOT_L : BONE.FOOT_R;
  const bS = i === 0 ? BONE.SHIN_L : BONE.SHIN_R;
  const fMat = rig.restMats[bFt];
  const u = rig.restJ.u;
  const footL = 0.82 * u * Math.min(b.bulk, 1.2);
  const footW = 0.34 * u * Math.min(b.bulk, 1.2);
  const sk = skin1(bFt);

  // Main contoured shoe upper (lofted from heel to toe along local +Z of foot frame)
  const zSteps = [-0.26, -0.10, 0.14, 0.40, 0.62, 0.74];
  const rings: LoftRing[] = zSteps.map((zf, idx) => {
    const z = zf * footL;
    const t = idx / (zSteps.length - 1);
    const w = footW * 0.5 * (t < 0.2 ? 0.78 + 0.6 * t : t < 0.75 ? 0.94 + 0.12 * Math.sin(t * Math.PI) : 1.0 - (t - 0.75) * 2.2);
    const hTop = (boot ? 0.088 : sock ? 0.068 : 0.074) * (t < 0.35 ? 1.05 : t < 0.7 ? 0.82 - (t - 0.35) * 0.65 : 0.45 * (1 - (t - 0.7) * 2.1));
    const hBot = -0.056 + (t > 0.75 ? (t - 0.75) * 0.025 : 0);
    const pts: THREE.Vector3[] = [];
    for (let c = 0; c < 12; c++) {
      const a = (c / 12) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = ca * w;
      const py = sa >= 0 ? hBot + (hTop - hBot) * (0.35 + 0.65 * sa) : hBot + (hTop - hBot) * (0.35 + 0.35 * sa);
      pts.push(v3(px, py, z).applyMatrix4(fMat));
    }
    return { pts, skin: sk, ao: t < 0.2 ? 0.88 : 0.98, v: t };
  });
  m.loft(rings, paint, { closed: true, capStart: true, capEnd: true, rim: 1 });

  // Distinct slightly darker sole rim (unless barefoot/sock)
  if (!sock) {
    const solePaint = flat(shade(paint.c === "#ffffff" ? INK : paint.c, 0.65));
    const sRings: LoftRing[] = [0, 1].map((rf) => {
      const y = rf === 0 ? -0.058 : -0.044;
      const pts: THREE.Vector3[] = [];
      for (let c = 0; c < 14; c++) {
        const a = (c / 14) * Math.PI * 2;
        const cz = Math.cos(a), sx = Math.sin(a);
        const z = (0.24 + cz * 0.50) * footL;
        const w = footW * 0.52 * (cz < 0 ? 0.86 : 1.0);
        pts.push(v3(sx * w, y, z).applyMatrix4(fMat));
      }
      return { pts, skin: sk, ao: rf === 0 ? 0.72 : 0.85, v: rf };
    });
    m.loft(sRings, solePaint, { closed: true, capStart: true, rim: 0 });
  }

  // Boot ankle shaft (Bart, Ignacio, Firefighter)
  if (boot) {
    const shaftR = footW * 0.42;
    const bRings: LoftRing[] = [0, 0.5, 1].map((f) => {
      const y = 0.01 + f * 0.09;
      const pts: THREE.Vector3[] = [];
      for (let c = 0; c < 12; c++) {
        const a = (c / 12) * Math.PI * 2;
        pts.push(v3(Math.cos(a) * shaftR, y, Math.sin(a) * shaftR * 1.08 - 0.01).applyMatrix4(fMat));
      }
      const bsk = f > 0.6 ? skin2(bFt, 0.4, bS, 0.6) : sk;
      return { pts, skin: bsk, ao: f > 0.7 ? 0.82 : 0.96, v: 1 - f };
    });
    m.loft(bRings, paint, { closed: true, rim: 1 });
  }
}

/**
 * Layered skinned outer garments:
 *   - Open coats / cardigans / dressing gowns (`o.open`, foil blanket)
 *   - Closed coat skirts / tunics / uniform skirts (`o.coat`)
 *   - Draped aprons with neck strap & waist tie (`o.apron`)
 *   - 3D raised bib overall straps & buttons, denim vest lapels, duffle coat toggles
 *
 * Below the pelvis, left/right vertices blend cleanly to `THIGH_L` / `THIGH_R` (and `SHIN_L/R`
 * for ankle-length gowns) so long garments drape smoothly over seated laps and walking strides!
 */
export function addLayeredGarments(
  m: RiggedMesher,
  rig: RigState,
  face: Face,
  figure: Figure,
  cues: Cue[],
  b: Build,
  o: RigOutfit,
  foil: boolean,
): void {
  const J = rig.restJ;
  const u = J.u;
  const baggy = o.baggy ?? 0;
  const hipY = J.pelvis.y - 0.14 * u;
  const kneeY = (J.knee[0].y + J.knee[1].y) * 0.5;
  const ankleY = (J.ankle[0].y + J.ankle[1].y) * 0.5;

  /** Skin weight for a skirt/coat vertex below the pelvis (splits smoothly left/right across thighs & shins). */
  const lowerSkirtSkin = (pt: THREE.Vector3, y: number): Skin => {
    const legT = THREE.MathUtils.clamp((hipY - y) / Math.max(0.1, hipY - kneeY), 0, 1.8);
    const sideMix = ss(-0.07, 0.07, pt.x); // 0 = right (-X), 1 = left (+X)
    if (legT <= 0.15) {
      const f = legT / 0.15;
      const bLeg = pt.x >= 0 ? BONE.THIGH_L : BONE.THIGH_R;
      return skin2(BONE.PELVIS, 1 - f * 0.65, bLeg, f * 0.65);
    }
    if (legT <= 0.88) {
      const wP = (1 - ss(0.15, 0.55, legT)) * 0.35;
      const wL = (1 - wP) * sideMix;
      const wR = (1 - wP) * (1 - sideMix);
      return skin3(BONE.PELVIS, wP, BONE.THIGH_L, wL, BONE.THIGH_R, wR);
    }
    // Below knee (ankle-length dressing gown): blend thigh -> shin
    const sF = ss(0.85, 1.30, legT);
    const bT = pt.x >= 0 ? BONE.THIGH_L : BONE.THIGH_R;
    const bS = pt.x >= 0 ? BONE.SHIN_L : BONE.SHIN_R;
    return skin2(bT, 1 - sF, bS, sF);
  };

  /** Helper: build a ring at height `y` below the pelvis with gentle organic cloth ripple. */
  const skirtPts = (y: number, rx: number, rz: number, aStart: number, aEnd: number, nCols: number, ripple = 0.008): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    for (let c = 0; c < nCols; c++) {
      const f = nCols > 1 ? c / (nCols - 1) : 0;
      const a = aStart + (aEnd - aStart) * f;
      const fold = 1 + Math.sin(a * 6) * ripple;
      const x = Math.sin(a) * rx * fold;
      const z = Math.cos(a) * rz * fold;
      pts.push(v3(x, y, z));
    }
    return pts;
  };

  // 1. Closed coat skirt / tunic hem / uniform skirt (`o.coat`)
  if (o.coat) {
    const c = o.coat;
    const t0 = buildTorsoRing(rig, b, 0.44, baggy, 0.010);
    const hemY = c.hem <= 0.5
      ? THREE.MathUtils.lerp(hipY, kneeY, Math.min(1, (c.hem + 0.1) / 0.6))
      : THREE.MathUtils.lerp(kneeY, ankleY + 0.04, Math.min(1, (c.hem - 0.5) / 0.5));
    const steps = 6;
    const rings: LoftRing[] = [];
    for (let k = 0; k <= steps; k++) {
      const f = k / steps;
      const y = THREE.MathUtils.lerp(t0.center.y, hemY, f);
      const rx = THREE.MathUtils.lerp(t0.rx * 1.03, b.hw + J.thighR * 1.1 + c.flare + 0.015, f);
      const rz = THREE.MathUtils.lerp(t0.rz * 1.03, rx * (b.depth + 0.14), f);
      const nCols = 22;
      const pts: THREE.Vector3[] = [];
      for (let ci = 0; ci < nCols; ci++) {
        // Seam at back (a = 0 -> -Z), front at u = 0.5 (a = PI -> +Z)
        const a = (ci / nCols) * Math.PI * 2;
        const fold = 1 + Math.sin(a * 5) * 0.012 * f;
        pts.push(v3(-Math.sin(a) * rx * fold, y, -Math.cos(a) * rz * fold));
      }
      const skins = pts.map((pt) => (y >= hipY ? torsoSkinAt(THREE.MathUtils.clamp((y - (J.pelvis.y - 0.38 * u)) / (J.neck.y - (J.pelvis.y - 0.38 * u)), 0, 1)) : lowerSkirtSkin(pt, y)));
      rings.push({ pts, skin: skins, ao: f < 0.1 ? 0.92 : f > 0.92 ? 0.90 : 1.0, v: f });
    }
    m.loft(rings, c.paint, { closed: true, rim: 1 });
  }

  // 2. Open garments (Margo's ribbed cardigan, Theo's piped dressing gown, foil blanket)
  const buildOpen = (g: NonNullable<RigOutfit["open"]>): void => {
    const torsoTs = [0.97, 0.90, 0.78, 0.62, 0.44, 0.24];
    const hemY = g.hem <= 0.5
      ? THREE.MathUtils.lerp(hipY, kneeY, Math.min(1, (g.hem + 0.1) / 0.6))
      : THREE.MathUtils.lerp(kneeY, Math.max(0.05, ankleY + 0.02), Math.min(1.05, (g.hem - 0.5) / 0.5));
    const lowerN = g.hem > 0.6 ? 5 : 3;
    const totalRows = torsoTs.length + lowerN;
    const nCols = 22;
    const rings: LoftRing[] = [];

    for (let r = 0; r < totalRows; r++) {
      const vf = r / (totalRows - 1);
      const gap = g.gap[0] + (g.gap[1] - g.gap[0]) * Math.pow(vf, 0.85);
      // Angle around torso: 0 = front (+Z). Open panel spans from `gap` around the back to `2*PI - gap`!
      const a0 = gap;
      const a1 = Math.PI * 2 - gap;
      let pts: THREE.Vector3[];
      let skins: Skin[];
      if (r < torsoTs.length) {
        const t = torsoTs[r];
        const tr = buildTorsoRing(rig, b, t, baggy, g.ease + (t > 0.92 ? 0.014 : 0.016));
        const rx = t > 0.92 ? Math.max(tr.rx, b.sw * 0.80) : tr.rx;
        // Include extra back clearance so sculpted lumbar/glute curves of inner shirt never poke through when leaning!
        const rz = tr.rz + 0.016;
        pts = skirtPts(tr.center.y, rx, rz, a0, a1, nCols, 0.004);
        const sk = torsoSkinAt(t);
        skins = pts.map(() => sk);
      } else {
        const lf = (r - torsoTs.length + 1) / lowerN;
        const y = THREE.MathUtils.lerp(hipY, hemY, lf);
        const baseR = b.hw + J.thighR * 1.05 + g.ease + 0.012;
        const rx = baseR + g.flare * lf;
        const rz = rx * (b.depth + 0.18);
        pts = skirtPts(y, rx, rz, a0, a1, nCols, 0.015 * lf);
        skins = pts.map((pt) => lowerSkirtSkin(pt, y));
      }
      // Subtle AO darkening along the inside front edges & hem
      const aos = pts.map((_, ci) => (ci === 0 || ci === nCols - 1 ? 0.90 : vf > 0.9 ? 0.92 : 1.0));
      rings.push({ pts, skin: skins, ao: aos, v: vf });
    }
    m.loft(rings, g.paint, { closed: false, rim: 1 });
  };

  if (o.open) buildOpen(o.open);
  if (foil) {
    buildOpen({
      paint: {
        ...painted("rfoil", (c) => {
          fill(c, "#c6cbd0");
          let seed = 7;
          const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
          for (let k = 0; k < 80; k++) {
            const x = rnd(), y = rnd(), s = 0.04 + rnd() * 0.08;
            c.fillStyle = ["#edf0f3", "#98a0a8", "#f7f8f9", "#aeb5bc", "#d8dce0"][k % 5];
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x + s, y + s * 0.4);
            c.lineTo(x + s * 0.3, y + s);
            c.fill();
          }
          fill(c, "#eef0f3", 0, 0, 0.04, 1);
          fill(c, "#eef0f3", 0.96, 0, 0.04, 1);
        }),
        keep: true,
      },
      hem: 0.25,
      gap: [0.35, 0.92],
      ease: 0.04,
      flare: 0.08,
    });
  }

  // 3. Draped apron (Dev's mustard gingham flour apron)
  if (o.apron) {
    const ap = o.apron;
    const apRings: LoftRing[] = [];
    const upperSpec: [number, number][] = [[0.82, 0.56], [0.68, 0.62], [0.50, 0.88], [0.34, 1.02]];
    const nCols = 14;
    const hemY = THREE.MathUtils.lerp(hipY, kneeY, Math.min(1, (ap.hem + 0.1) / 0.6));
    const lowerSteps = 3;
    const total = upperSpec.length + lowerSteps;
    upperSpec.forEach(([t, span], idx) => {
      const tr = buildTorsoRing(rig, b, t, baggy, 0.014);
      const pts = skirtPts(tr.center.y, tr.rx, tr.rz, -span, span, nCols, 0.004);
      const sk = torsoSkinAt(t);
      apRings.push({ pts, skin: pts.map(() => sk), ao: idx === 0 ? 0.94 : 1.0, v: idx / (total - 1) });
    });
    for (let k = 1; k <= lowerSteps; k++) {
      const lf = k / lowerSteps;
      const y = THREE.MathUtils.lerp(hipY, hemY, lf);
      const rx = b.hw + J.thighR * 1.08 + 0.02 + lf * 0.02;
      const rz = rx * (b.depth + 0.16);
      const pts = skirtPts(y, rx, rz, -0.84, 0.84, nCols, 0.012 * lf);
      apRings.push({ pts, skin: pts.map((pt) => lowerSkirtSkin(pt, y)), ao: k === lowerSteps ? 0.92 : 1.0, v: (upperSpec.length - 1 + k) / (total - 1) });
    }
    m.loft(apRings, ap.paint, { closed: false, rim: 1 });

    // Sculpted neck strap & waist tie
    const topR = buildTorsoRing(rig, b, 0.82, baggy, 0.015);
    const neckBack = J.neck.clone().addScaledVector(J.front, -0.065);
    for (const s of SIDES) {
      const corner = v3(s * Math.sin(0.54) * topR.rx, topR.center.y, Math.cos(0.54) * topR.rz);
      const shTop = v3(s * Math.min(b.sw * 0.5, 0.085), J.neck.y - 0.01, 0.01);
      m.ribbonLock([corner, shTop, neckBack.clone().add(v3(s * 0.04, 0, 0))], [0.013, 0.012, 0.010], [0.004, 0.004, 0.004], v3(0, 1, 1), flat(ap.strap), skin1(BONE.CHEST), { rim: 0 });
    }
    const waistR = buildTorsoRing(rig, b, 0.48, baggy, 0.016);
    const tieRings: LoftRing[] = [0.012, -0.012].map((dy, idx) => ({
      pts: waistR.pts.map((p) => v3(p.x, p.y + dy, p.z)),
      skin: torsoSkinAt(0.48),
      ao: 0.92,
      v: idx,
    }));
    m.loft(tieRings, flat(ap.strap), { closed: true, rim: 0 });
  }

  // 4. Tactile 3D garment details: Bart's bib straps + brass buttons, Tamsin's 3D toggles, Ignacio's vest collar
  const gCol = figure.color ?? face.color;
  if (cues.includes("bib")) {
    // Match `rust-front.webp` & `rust-left.webp`: high rust overalls bib, broad straps over cream shoulders, big brass buttons!
    const hf = heft(b);
    const bibTopT = 0.78 + 0.02 * hf;
    const strapP = flat(gCol);
    const topR = buildTorsoRing(rig, b, bibTopT, baggy, 0.016);
    const shR = buildTorsoRing(rig, b, 0.93, baggy, 0.018);
    const backR = buildTorsoRing(rig, b, 0.56, baggy, 0.016);
    for (const s of SIDES) {
      const pFront = v3(s * topR.rx * 0.44, topR.center.y, topR.rz * 0.98);
      const pMid = v3(s * shR.rx * 0.54, THREE.MathUtils.lerp(topR.center.y, shR.center.y, 0.52), topR.rz * 0.72);
      const pSh = v3(s * shR.rx * 0.62, shR.center.y + 0.014, 0.008);
      const pBack = v3(s * backR.rx * 0.36, backR.center.y, -backR.rz * 0.98);
      m.ribbonLock(
        [pFront, pMid, pSh, pBack],
        [0.026, 0.026, 0.024, 0.022],
        [0.006, 0.006, 0.006, 0.005],
        v3(0, 0.7, 0.7),
        strapP,
        [skin1(BONE.SPINE2), skin1(BONE.CHEST), skin1(BONE.CHEST), skin1(BONE.SPINE2)],
        { rim: 0 },
      );
      // Warm antique-brass overalls button matching `rust-front.webp`
      const btnGeo = new THREE.CylinderGeometry(0.020, 0.020, 0.009, 14);
      const btnMat = new THREE.Matrix4().makeTranslation(pFront.x, pFront.y - 0.014, pFront.z + 0.007).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
      m.addGeo(btnGeo, btnMat, flat("#b89a42"), skin1(BONE.SPINE2), { ao: 1, rim: 0 });
      btnGeo.dispose();
    }
  }

  if (cues.includes("toggles")) {
    // Sculpted 3D dark wooden toggle buttons down Tamsin's yellow duffle coat!
    for (const t of [0.76, 0.62, 0.48, 0.34]) {
      const r = buildTorsoRing(rig, b, t, baggy, 0.012);
      const a = v3(-0.032, r.center.y, r.rz + 0.004);
      const bb = v3(0.032, r.center.y, r.rz + 0.004);
      m.tube(a, bb, 0.0085, 0.0085, flat(INK), torsoSkinAt(t), { segs: 8, rim: 0 });
    }
  }

  if (cues.includes("vest")) {
    // Raised denim vest collar & front open placket edges (matches style_target_3d Ignacio!)
    const vestP = flat(gCol);
    for (const s of SIDES) {
      const collarPts = [
        v3(s * 0.055, J.neck.y - 0.01, 0.055),
        v3(s * 0.088, J.neck.y - 0.04, 0.068),
        v3(s * 0.060, J.neck.y - 0.11, 0.095),
      ];
      m.ribbonLock(collarPts, [0.016, 0.022, 0.012], [0.006, 0.006, 0.005], v3(0, 0, 1), vestP, skin1(BONE.CHEST), { rim: 0 });
    }
  }

  // Margo's hanging reading glasses on cord (subtle 3D detail on chest!)
  if (face.id === "teal" && !cues.includes("glasses")) {
    const ch = buildTorsoRing(rig, b, 0.72, baggy, 0.012);
    const frameP = flat(INK);
    const cordP = flat("#b8a378");
    const cy = ch.center.y - 0.01;
    const cz = ch.rz + 0.006;
    const torus = new THREE.TorusGeometry(0.016, 0.0028, 6, 14);
    for (const s of SIDES) {
      m.addGeo(torus, new THREE.Matrix4().makeTranslation(s * 0.022, cy, cz), frameP, skin1(BONE.SPINE2), { ao: 1, rim: 0 });
      const top = v3(s * 0.058, J.neck.y - 0.02, 0.052);
      const mid = v3(s * 0.036, cy + 0.01, cz);
      m.tube(top, mid, 0.0022, 0.0022, cordP, skin1(BONE.CHEST), { segs: 5, rim: 0 });
    }
    torus.dispose();
  }
}
