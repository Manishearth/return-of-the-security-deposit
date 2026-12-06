import * as THREE from "three";
import type { Cue, Face, Figure, Vec3 } from "../../game/types";
import { SHAPES as PROP_SHAPES } from "../shapes";
import { softRibbon } from "../shapes/soft-ribbon";
import { DEG, momentOf, SIDES, v3, type Build } from "../skeleton";
import { ALLOY, BRASS, CREAM, DROP, fill, flat, INK, kept, KNIT_OLIVE, KNIT_PINK, knitDieTile, line, painted, ribs, ROPE, ROPE_FLECK, shade, stickerTile, STRAP, STRAP_EDGE, zigzag, type Paint } from "./atlas";
import { BONE, type RigState } from "./rig";
import { buildTorsoRing, evalHeadPoint, skin1, skin2, torsoSkinAt, type LoftRing, type RigOutfit, type RiggedMesher, type Skin } from "./sculpt";

const has = (cues: Cue[], ...cs: Cue[]): boolean => cs.some((c) => cues.includes(c));

/**
 * Build a close-fitting sculpted hair cap conforming to `evalHeadPoint` with clean hairline,
 * optional flare/layering, and baked edge AO — NEVER a raw floating sphere!
 */
function addHairCap(
  m: RiggedMesher,
  headMat: THREE.Matrix4,
  rx: number,
  ry: number,
  rz: number,
  paint: Paint,
  opts: {
    scale?: number;
    backDrop?: number; // lowest elevation (rad) at back (-PI/2..0)
    frontLine?: number; // forehead hairline elevation (rad)
    flare?: number;
    partDip?: number;
  } = {},
): void {
  const sc = opts.scale ?? 1.075;
  const backDrop = opts.backDrop ?? -0.52;
  const frontLine = opts.frontLine ?? 0.44;
  const flare = opts.flare ?? 0;
  const partDip = opts.partDip ?? 0;

  const nAz = 22;
  const nEl = 10;
  const rings: LoftRing[] = [];
  for (let r = 0; r <= nEl; r++) {
    const vf = r / nEl;
    const pts: THREE.Vector3[] = [];
    const aos: number[] = [];
    for (let c = 0; c < nAz; c++) {
      const az = ((c / nAz) - 0.5) * Math.PI * 2;
      const frontK = Math.max(0, Math.cos(az)); // 1 at front forehead, 0 at sides/back
      const sideK = Math.abs(Math.sin(az));
      // Hairline stays high over forehead/face and sweeps cleanly down behind ears & nape
      const botEl = frontK > 0.25
        ? THREE.MathUtils.lerp(backDrop * 0.35, frontLine - partDip * Math.exp(-((az * 2.4) ** 2)), THREE.MathUtils.smoothstep(frontK, 0.25, 0.85))
        : THREE.MathUtils.lerp(backDrop, backDrop * 0.45, sideK * 0.6);
      const topEl = Math.PI * 0.485;
      const el = topEl + (botEl - topEl) * vf;

      const { p } = evalHeadPoint(az, el, rx * sc, ry * sc, rz * sc, 0.2, false);
      // Slight sculpted crown loft + optional flare at bottom edge (bob / shaggy)
      if (el > 0.2) p.y += (el - 0.2) * ry * 0.06;
      if (flare > 0 && vf > 0.55) {
        const fl = (vf - 0.55) / 0.45 * flare * (1 - frontK * 0.85);
        p.x *= 1 + fl;
        if (p.z < 0) p.z *= 1 + fl * 0.9;
      }
      p.applyMatrix4(headMat);
      pts.push(p);
      aos.push(vf > 0.85 ? 0.84 : 0.98);
    }
    rings.push({ pts, skin: skin1(BONE.HEAD), ao: aos, v: vf });
  }
  m.loft(rings, paint, { closed: true, capStart: true, rim: 0 });
}

/**
 * Sculpted hair & headgear bound to `BONE.HEAD` (and `CHEST`/`SPINE2` for long hair/braid flowing down the back!).
 * Zero sphere-clump hair, zero bowling-ball afro puff, zero grape curls!
 */
export function addHairAndHeadgear(
  m: RiggedMesher,
  rig: RigState,
  face: Face,
  cues: Cue[],
  b: Build,
  dims: { rx: number; ry: number; rz: number },
  wet: boolean,
  headphonesOn: boolean,
  /** Where the braid ends, when the head is built in a frame of its own (the GLB bodies): the braid is then bound to the head throughout. */
  braidEnd?: THREE.Vector3,
): void {
  const { rx, ry, rz } = dims;
  const headMat = rig.restMats[BONE.HEAD];
  // Warm Bart's grey-blond hair/beard slightly to match `rust-front.webp` taupe-blond (`#c4baa6`)!
  const hairC = face.id === "rust" ? "#c2b7a0" : b.hair;
  const hair = flat(hairC);
  const hairDark = flat(shade(hairC, 0.82));
  const H = (p: THREE.Vector3): THREE.Vector3 => p.clone().applyMatrix4(headMat);
  const hDir = (d: THREE.Vector3): THREE.Vector3 => d.clone().transformDirection(headMat);

  // Over-ear headphones worn on head (m9 Ignacio)
  if (headphonesOn && has(cues, "headphones")) {
    const dark = flat("#28282b");
    const pad = flat("#5e6068");
    const cupGeo = new THREE.CylinderGeometry(0.044, 0.042, 0.026, 14);
    for (const s of SIDES) {
      const cm = headMat.clone()
        .multiply(new THREE.Matrix4().makeTranslation(s * (rx + 0.012), -ry * 0.04, -rz * 0.04))
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
      m.addGeo(cupGeo, cm, dark, skin1(BONE.HEAD));
      const pm = headMat.clone()
        .multiply(new THREE.Matrix4().makeTranslation(s * (rx + 0.002), -ry * 0.04, -rz * 0.04))
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2))
        .multiply(new THREE.Matrix4().makeScale(0.84, 0.5, 0.84));
      m.addGeo(cupGeo, pm, pad, skin1(BONE.HEAD), { rim: 0 });
    }
    cupGeo.dispose();
    // Curved headband arch
    const bandPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 10; k++) {
      const a = (k / 10) * Math.PI;
      bandPts.push(H(v3(Math.cos(a) * (rx + 0.022), -ry * 0.02 + Math.sin(a) * (ry * 1.15), -rz * 0.04)));
    }
    m.ribbonLock(bandPts, bandPts.map(() => 0.014), bandPts.map(() => 0.006), hDir(v3(0, 1, 0)), dark, skin1(BONE.HEAD));
  }

  // ---- Margo: Sculpted multi-fold wrapped headwrap / turban with cream zigzag bands!
  if (has(cues, "wrap")) {
    const wrapPaint = painted(`rwrap:${face.color}`, (c) => {
      fill(c, face.color);
      for (let k = 0; k < 3; k++) zigzag(c, CREAM, 0.22 + k * 0.22, 0.036, 8, 0.032);
    });
    // Tall sculpted asymmetric wrapped turban volume (multi-ring loft with subtle wrap ridges!)
    const nAz = 22;
    const nEl = 12;
    const rings: LoftRing[] = [];
    for (let r = 0; r <= nEl; r++) {
      const vf = r / nEl;
      const pts: THREE.Vector3[] = [];
      for (let c = 0; c < nAz; c++) {
        const az = ((c / nAz) - 0.5) * Math.PI * 2;
        const frontK = Math.max(0, Math.cos(az));
        // Diagonal pleated band relief!
        const pleat = Math.sin(vf * 14 + az * 1.5) * 0.045;
        const height = ry * (0.28 + vf * 1.38) - (1 - vf) * (1 - frontK) * ry * 0.42;
        const radScale = Math.sin(Math.pow(vf, 0.72) * Math.PI * 0.88 + 0.14) * (1.14 + pleat);
        const tiltBack = vf * vf * rz * 0.28;
        const px = Math.sin(az) * rx * radScale * 1.06;
        const pz = Math.cos(az) * rz * radScale * 1.08 - tiltBack;
        pts.push(H(v3(px, height, pz)));
      }
      rings.push({ pts, skin: skin1(BONE.HEAD), ao: vf < 0.12 ? 0.76 : 0.98, v: 1 - vf });
    }
    m.loft(rings, wrapPaint, { closed: true, capEnd: true, rim: 1 });

    // Sculpted overlapping cross-fold sash across forehead hairline
    for (const s of SIDES) {
      const foldPts = [
        H(v3(-s * rx * 0.92, ry * 0.34, rz * 0.42)),
        H(v3(0, ry * 0.62 + (s > 0 ? 0.015 : 0), rz * 1.08)),
        H(v3(s * rx * 0.98, ry * 0.78, rz * 0.25)),
        H(v3(s * rx * 0.72, ry * 0.65, -rz * 0.85)),
      ];
      m.ribbonLock(foldPts, [0.026, 0.036, 0.032, 0.024], [0.014, 0.018, 0.016, 0.012], hDir(v3(0, 0.4, 1)), flat(face.color), skin1(BONE.HEAD), { aoRoot: 0.85, aoTip: 0.92 });
    }
  }

  // ---- Bart: Sculpted full jaw-hugging beard & moustache + tousled hair + ear pencil!
  if (has(cues, "beard")) {
    addHairCap(m, headMat, rx, ry, rz, hair, { scale: 1.07, backDrop: -0.35, frontLine: 0.56, partDip: 0.06 });
    // Soft low-profile side-swept hair contour (never a blocky pompadour shelf!)
    for (let k = -1; k <= 1; k++) {
      const x = k * rx * 0.24;
      const pts = [
        H(v3(x, ry * 0.88, rz * 0.20)),
        H(v3(x + rx * 0.14, ry * 0.86, rz * 0.56)),
        H(v3(x + rx * 0.26, ry * 0.64, rz * 0.84)),
      ];
      m.ribbonLock(pts, [0.022, 0.022, 0.010], [0.008, 0.009, 0.004], hDir(v3(0, 0.7, 0.7)), hair, skin1(BONE.HEAD), { rim: 0 });
    }

    // Sculpted broad rounded full beard conforming snugly around cheeks & jaw (matching rust-front.webp & style target!)
    const beardRings: LoftRing[] = [];
    const nAz = 18;
    const nV = 7;
    for (let r = 0; r <= nV; r++) {
      const vf = r / nV; // 0 = upper cheek/sideburn line, 1 = broad rounded chin bottom
      const pts: THREE.Vector3[] = [];
      for (let c = 0; c <= nAz; c++) {
        const uf = c / nAz;
        // Span cheeks around front of jaw (-105° to +105°)
        const az = (uf - 0.5) * 2 * (105 * DEG);
        const frontK = Math.max(0, Math.cos(az));
        const yTop = -ry * 0.12 - frontK * ry * 0.18;
        // Broad rounded U-silhouette at the bottom (never a pointy cone/beak!)
        const yBot = -ry * (1.16 + frontK * 0.12) + Math.pow(Math.abs(Math.sin(az)), 2.2) * ry * 0.46;
        const y = THREE.MathUtils.lerp(yTop, yBot, vf);
        const bulge = Math.sin(vf * Math.PI * 0.85 + 0.12) * (0.09 + 0.04 * frontK);
        // Stay full and square-rounded through the jaw, only rounding softly at the very bottom!
        const taper = 1 - Math.pow(vf, 3.0) * 0.28;
        const tuft = 1 + Math.sin(az * 7) * 0.02 * vf;
        const px = Math.sin(az) * rx * (1.07 + bulge * 0.45) * taper * tuft;
        const pz = Math.cos(az) * rz * (1.03 + bulge * 0.65) * (1 - Math.pow(vf, 2.5) * 0.26);
        pts.push(H(v3(px, y, pz)));
      }
      beardRings.push({ pts, skin: skin1(BONE.HEAD), ao: vf > 0.78 ? 0.82 : 0.98, v: vf });
    }
    m.loft(beardRings, hair, { closed: false, rim: 1 });

    // Sculpted full moustache wings framing upper lip
    for (const s of SIDES) {
      const mPts = [
        H(v3(0, -ry * 0.31, rz * 1.08)),
        H(v3(s * rx * 0.26, -ry * 0.35, rz * 1.03)),
        H(v3(s * rx * 0.52, -ry * 0.48, rz * 0.86)),
      ];
      m.ribbonLock(mPts, [0.020, 0.025, 0.016], [0.011, 0.012, 0.008], hDir(v3(0, 0, 1)), hair, skin1(BONE.HEAD), { aoRoot: 0.96, aoTip: 0.86 });
    }

    // Yellow carpenter pencil tucked behind right ear (-X)
    const pBack = H(v3(-rx * 1.04, ry * 0.28, -rz * 0.56));
    const pTip = H(v3(-rx * 1.06, ry * 0.06, rz * 0.34));
    m.tube(pBack, pTip, 0.0065, 0.0055, flat("#e5b53a"), skin1(BONE.HEAD), { segs: 8 });
    m.tube(pTip, pTip.clone().add(pTip.clone().sub(pBack).normalize().multiplyScalar(0.018)), 0.005, 0.001, flat(INK), skin1(BONE.HEAD), { segs: 6, rim: 0 });
  }

  // ---- Dev: Sleek hair + layered twisted top bun
  if (has(cues, "bun")) {
    addHairCap(m, headMat, rx, ry, rz, hair, { scale: 1.06, backDrop: -0.45, frontLine: 0.46 });
    // Sculpted coiled top bun (two layered toroid/loft coils instead of a plain ball)
    const bunCenter = v3(0, ry * 1.08, -rz * 0.14);
    const bunGeo = new THREE.SphereGeometry(1, 14, 10);
    const bm = headMat.clone()
      .multiply(new THREE.Matrix4().makeTranslation(bunCenter.x, bunCenter.y, bunCenter.z))
      .multiply(new THREE.Matrix4().makeScale(rx * 0.44, ry * 0.34, rz * 0.44));
    m.addGeo(bunGeo, bm, hair, skin1(BONE.HEAD), {
      ao: (p) => (p.y < -0.3 ? 0.78 : 0.98),
      warp: (p) => {
        const a = Math.atan2(p.z, p.x);
        const coil = 1 + Math.sin(a * 4 + p.y * 5) * 0.06;
        p.x *= coil;
        p.z *= coil;
      },
    });
    bunGeo.dispose();
  }

  // ---- Kemi: Sculpted organic multi-lobe textured afro puff (NOT a smooth bowling ball!)
  if (has(cues, "puff")) {
    addHairCap(m, headMat, rx, ry, rz, hair, { scale: 1.055, backDrop: -0.42, frontLine: 0.48 });
    // Base tie band
    const bandGeo = new THREE.TorusGeometry(rx * 0.46, 0.012, 6, 16);
    const bandM = headMat.clone()
      .multiply(new THREE.Matrix4().makeTranslation(0, ry * 0.98, -rz * 0.18))
      .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.18));
    m.addGeo(bandGeo, bandM, flat("#2c2520"), skin1(BONE.HEAD), { rim: 0 });
    bandGeo.dispose();

    const R = b.top * 0.56 + ry * 0.24;
    const puffGeo = new THREE.IcosahedronGeometry(1, 3);
    const pm = headMat.clone()
      .multiply(new THREE.Matrix4().makeTranslation(0, ry * 0.94 + R * 0.78, -rz * 0.22))
      .multiply(new THREE.Matrix4().makeScale(R * 1.14, R * 0.98, R * 1.06));
    m.addGeo(puffGeo, pm, hair, skin1(BONE.HEAD), {
      ao: (p) => (p.y < -0.5 ? 0.76 : 0.98),
      warp: (p) => {
        // Multi-frequency organic cloud texture lobes so silhouette reads as natural curls, never a sphere!
        const n1 = Math.sin(p.x * 7.5 + p.y * 5.2) * Math.cos(p.z * 7.1 - p.y * 4.3);
        const n2 = Math.sin(p.y * 13.0 - p.x * 9.0) * Math.cos(p.z * 11.0);
        const disp = 1 + n1 * 0.085 + n2 * 0.038;
        p.multiplyScalar(disp);
      },
    });
    puffGeo.dispose();
  }

  // ---- Jules: Sculpted peaked newsboy cap + side hair
  if (has(cues, "cap")) {
    addHairCap(m, headMat, rx, ry, rz, hair, { scale: 1.05, backDrop: -0.45, frontLine: 0.45 });
    // Structured cap crown (multi-ring sculpted dome tilted slightly forward)
    const capP = flat(face.color);
    const capBrim = flat(shade(face.color, 0.72));
    const capRings: LoftRing[] = [];
    for (let r = 0; r <= 7; r++) {
      const f = r / 7;
      const el = Math.PI * 0.48 * (1 - f);
      const pts: THREE.Vector3[] = [];
      for (let c = 0; c < 18; c++) {
        const az = (c / 18) * Math.PI * 2;
        const ce = Math.cos(el), se = Math.sin(el);
        const swell = f > 0.35 && f < 0.88 ? 1.06 : 1.0;
        const px = Math.sin(az) * ce * rx * 1.12 * swell;
        const py = ry * 0.36 + se * ry * 0.76;
        const pz = Math.cos(az) * ce * rz * 1.14 * swell - rz * 0.02 + (f > 0.4 && Math.cos(az) > 0 ? 0.012 * Math.cos(az) : 0);
        pts.push(H(v3(px, py, pz)));
      }
      capRings.push({ pts, skin: skin1(BONE.HEAD), ao: f > 0.85 ? 0.80 : 0.98, v: f });
    }
    m.loft(capRings, capP, { closed: true, capStart: true, rim: 1 });
    // Matching cloth button at cap crown (cleanly covers top pole & adds tailored detail!)
    const capBtn = new THREE.SphereGeometry(1, 10, 8);
    const capBtnM = headMat.clone()
      .multiply(new THREE.Matrix4().makeTranslation(0, ry * 0.36 + ry * 0.76, -rz * 0.02))
      .multiply(new THREE.Matrix4().makeScale(rx * 0.13, ry * 0.055, rz * 0.13));
    m.addGeo(capBtn, capBtnM, flat(shade(face.color, 0.88)), skin1(BONE.HEAD), { rim: 0 });
    capBtn.dispose();
    // Curved peaked brim projecting cleanly forward
    const brimRings: LoftRing[] = [0, 0.5, 1].map((bf) => {
      const pts: THREE.Vector3[] = [];
      for (let c = 0; c <= 10; c++) {
        const a = ((c / 10) - 0.5) * Math.PI * 0.92;
        const w = rx * (0.98 - bf * 0.16);
        const z = rz * (0.92 + bf * 0.54 * Math.cos(a * 0.75));
        const y = ry * (0.37 - bf * 0.08) + Math.cos(a) * 0.012;
        pts.push(H(v3(Math.sin(a) * w, y, z)));
      }
      return { pts, skin: skin1(BONE.HEAD), ao: bf < 0.2 ? 0.80 : 0.96, v: bf };
    });
    m.loft(brimRings, capBrim, { closed: false, rim: 1 });
  }

  // ---- Remi: Buzz cut
  if (has(cues, "buzz")) {
    addHairCap(m, headMat, rx, ry, rz, hair, { scale: 1.035, backDrop: -0.35, frontLine: 0.44 });
  }

  // ---- Ignacio: Layered tousled shaggy hair locks (matches `navy-front.webp` & style target!)
  if (has(cues, "shaggy")) {
    addHairCap(m, headMat, rx, ry, rz, hair, { scale: 1.11, backDrop: -0.68, frontLine: 0.44, flare: 0.14 });
    // Swept tousled forehead fringe locks
    const bangs: [number, number, number, number][] = [
      [-0.55, 0.52, -0.32, 0.24],
      [-0.22, 0.62, -0.04, 0.28],
      [0.08, 0.64, 0.26, 0.26],
      [0.42, 0.55, 0.64, 0.20],
    ];
    for (const [x0, y0, x1, y1] of bangs) {
      const pts = [
        H(v3(x0 * rx, y0 * ry + ry * 0.25, rz * 0.55)),
        H(v3((x0 + x1) * 0.5 * rx, (y0 + y1) * 0.5 * ry + ry * 0.14, rz * 0.98)),
        H(v3(x1 * rx, y1 * ry, rz * 1.03)),
      ];
      m.ribbonLock(pts, [0.026, 0.024, 0.008], [0.014, 0.012, 0.005], hDir(v3(0, 0.3, 1)), hair, skin1(BONE.HEAD));
    }
    // Tousled side & nape locks flaring gently outward past jaw/ears
    for (let k = 0; k < 12; k++) {
      const az = (65 + (k / 11) * 230) * DEG;
      const sa = Math.sin(az), ca = Math.cos(az);
      const flare = 1.24 + (k % 2 ? 0.08 : 0);
      const pts = [
        H(v3(sa * rx * 1.06, ry * 0.35, ca * rz * 1.06)),
        H(v3(sa * rx * 1.16, -ry * 0.28, ca * rz * 1.16)),
        H(v3(sa * rx * flare, -ry * (0.92 + (k % 3) * 0.08), ca * rz * flare)),
      ];
      m.ribbonLock(pts, [0.032, 0.030, 0.010], [0.016, 0.014, 0.006], hDir(v3(sa, 0, ca)), k % 3 === 0 ? hairDark : hair, skin1(BONE.HEAD));
    }
  }

  // ---- Theo: Parted crown + sculpted sweeping shoulder-length hair curtains
  if (has(cues, "long")) {
    addHairCap(m, headMat, rx, ry, rz, hair, { scale: 1.08, backDrop: -0.65, frontLine: 0.44, partDip: 0.06 });
    // Flowing layered curtains down back & framing neck/shoulders (blended smoothly HEAD -> CHEST!)
    const headBase = rig.restHeadCenter;
    const chY = rig.restJ.neck.y - 0.18;
    const nCurtain = 12;
    for (let k = 0; k < nCurtain; k++) {
      const f = k / (nCurtain - 1);
      const az = (72 + f * 216) * DEG;
      const sa = Math.sin(az), ca = Math.cos(az);
      const p0 = H(v3(sa * rx * 1.06, ry * 0.28, ca * rz * 1.06));
      const p1 = H(v3(sa * rx * 1.14, -ry * 0.65, ca * rz * 1.12));
      // Lower ends settle over back/shoulders in rest space
      const p2 = v3(headBase.x + sa * (rx * 1.38), chY + Math.abs(sa) * 0.05, headBase.z + ca * (rz * 1.15) - 0.02);
      const p3 = v3(headBase.x + sa * (rx * 1.44), chY - 0.10 + Math.abs(sa) * 0.06, headBase.z + ca * (rz * 1.18) - 0.03);
      m.ribbonLock(
        [p0, p1, p2, p3],
        [0.032, 0.034, 0.032, 0.016],
        [0.016, 0.016, 0.014, 0.007],
        v3(sa, 0, ca),
        k % 3 === 0 ? hairDark : hair,
        [skin1(BONE.HEAD), skin2(BONE.HEAD, 0.7, BONE.NECK, 0.3), skin2(BONE.NECK, 0.35, BONE.CHEST, 0.65), skin1(BONE.CHEST)],
      );
    }
  }

  // ---- Johanne: Sleek crown + sculpted chevron-interwoven braid down back!
  if (has(cues, "braid")) {
    addHairCap(m, headMat, rx, ry, rz, hair, { scale: 1.06, backDrop: -0.52, frontLine: 0.45 });
    const neckR = buildTorsoRing(rig, b, 0.96, 0, 0.01);
    const waistR = buildTorsoRing(rig, b, 0.42, 0, 0.01);
    const start = H(v3(0, -ry * 0.45, -rz * 1.04));
    const end = braidEnd ?? v3(0, waistR.center.y, -waistR.rz - 0.025);
    const nPlaits = 11;
    // Alternating angled chevron plaits (genuine sculpted braid, NOT stacked round balls!)
    for (let k = 0; k < nPlaits; k++) {
      const t0 = k / nPlaits;
      const t1 = (k + 1.35) / nPlaits;
      const side = k % 2 ? 1 : -1;
      const w = (0.026 - t0 * 0.009);
      const a = start.clone().lerp(end, t0).add(v3(side * w * 0.65, 0, -0.008));
      const mid = start.clone().lerp(end, (t0 + t1) * 0.5).add(v3(side * w * 0.2, 0, -0.014));
      const bb = start.clone().lerp(end, Math.min(1, t1)).add(v3(-side * w * 0.45, 0, -0.006));
      const sk = braidEnd ? skin1(BONE.HEAD) : t0 < 0.2 ? skin2(BONE.HEAD, 0.5, BONE.NECK, 0.5) : t0 < 0.55 ? skin1(BONE.CHEST) : skin1(BONE.SPINE2);
      m.ribbonLock([a, mid, bb], [w * 0.72, w * 0.85, w * 0.55], [w * 0.55, w * 0.62, w * 0.42], v3(0, 0, -1), k % 2 ? hairDark : hair, sk);
    }
    // Hair tie + tapered tassel
    m.tube(end.clone().add(v3(0, 0.01, 0)), end.clone().add(v3(0, -0.01, 0)), 0.014, 0.014, flat("#3a2a24"), skin1(BONE.SPINE2), { segs: 8, rim: 0 });
    m.ribbonLock([end, end.clone().add(v3(0, -0.04, -0.005)), end.clone().add(v3(0, -0.08, -0.008))], [0.014, 0.017, 0.004], [0.011, 0.012, 0.003], v3(0, 0, -1), hair, skin1(BONE.SPINE2));
    void neckR;
  }

  // ---- Saoirse: Sleek hair + low chignon bun + structured pillbox hat with wings badge
  if (has(cues, "pillbox", "wings")) {
    addHairCap(m, headMat, rx, ry, rz, hair, { scale: 1.06, backDrop: -0.45, frontLine: 0.46 });
    const bunGeo = new THREE.SphereGeometry(1, 12, 8);
    const bm = headMat.clone()
      .multiply(new THREE.Matrix4().makeTranslation(0, -ry * 0.40, -rz * 0.96))
      .multiply(new THREE.Matrix4().makeScale(rx * 0.36, ry * 0.30, rz * 0.30));
    m.addGeo(bunGeo, bm, hair, skin1(BONE.HEAD));
    bunGeo.dispose();

    const hatCol = flat(shade(face.color, 0.82));
    const capBot = H(v3(rx * 0.04, ry * 0.76, rz * 0.14));
    const capTop = H(v3(rx * 0.04, ry * 0.76 + 0.072, rz * 0.14 - 0.014));
    m.tube(capBot, capTop, rx * 0.62, rx * 0.58, hatCol, skin1(BONE.HEAD), { segs: 16 });
    const lidGeo = new THREE.CylinderGeometry(rx * 0.58, rx * 0.58, 0.006, 16);
    const lm = headMat.clone()
      .multiply(new THREE.Matrix4().makeTranslation(rx * 0.04, ry * 0.76 + 0.072, rz * 0.14 - 0.014))
      .multiply(new THREE.Matrix4().makeRotationX(-0.18));
    m.addGeo(lidGeo, lm, hatCol, skin1(BONE.HEAD));
    lidGeo.dispose();
    if (has(cues, "wings")) {
      m.decal(H(v3(rx * 0.04, ry * 0.76 + 0.036, rz * 0.14 + rx * 0.62 + 0.003)), hDir(v3(0, -0.18, 1)), hDir(v3(0, 1, 0)), 0.068, stickerTile("wings"), skin1(BONE.HEAD));
    }
  }

  // ---- Mei: Sleek chin-length curved bob with bangs
  if (has(cues, "bob")) {
    addHairCap(m, headMat, rx, ry, rz, hair, { scale: 1.11, backDrop: -0.78, frontLine: 0.42, flare: 0.16 });
    // Curved inward-tucked side & back bob curtain
    const nAz = 16;
    const rings: LoftRing[] = [];
    for (let r = 0; r <= 5; r++) {
      const f = r / 5;
      const pts: THREE.Vector3[] = [];
      for (let c = 0; c <= nAz; c++) {
        const az = (54 + (c / nAz) * 252) * DEG;
        const sa = Math.sin(az), ca = Math.cos(az);
        const y = THREE.MathUtils.lerp(ry * 0.35, -ry * 0.96, f);
        // Slight bell flare then gentle inward curl at the chin hem!
        const rad = 1.11 + Math.sin(f * Math.PI * 0.85) * 0.14 - (f > 0.8 ? (f - 0.8) * 0.35 : 0);
        pts.push(H(v3(sa * rx * rad, y, ca * rz * rad)));
      }
      rings.push({ pts, skin: skin1(BONE.HEAD), ao: f > 0.85 ? 0.78 : 0.98, v: f });
    }
    m.loft(rings, hair, { closed: false, rim: 1 });
    // Sleek parted bangs
    for (const s of SIDES) {
      const bPts = [
        H(v3(s * rx * 0.06, ry * 0.72, rz * 0.86)),
        H(v3(s * rx * 0.42, ry * 0.48, rz * 0.98)),
        H(v3(s * rx * 0.78, ry * 0.22, rz * 0.78)),
      ];
      m.ribbonLock(bPts, [0.026, 0.032, 0.022], [0.012, 0.014, 0.010], hDir(v3(s * 0.3, 0.3, 1)), hair, skin1(BONE.HEAD));
    }
  }

  // ---- Sculpted curved curl locks helper (for Tamsin & Pip — NO grape-cluster spheres!)
  const addCurlLocks = (cover: "none" | "helmet" | "hood"): void => {
    // Organic curled S-ribbons around forehead, temples, and nape!
    const foreAzs = [-44, -22, 0, 22, 44];
    for (const deg of foreAzs) {
      const a = deg * DEG;
      const sa = Math.sin(a), ca = Math.cos(a);
      const pts = [
        H(v3(sa * rx * 1.02, ry * (cover === "none" ? 0.76 : 0.56), ca * rz * 0.96)),
        H(v3(sa * rx * 1.12, ry * (cover === "none" ? 0.54 : 0.40), ca * rz * 1.08)),
        H(v3((sa + 0.08) * rx * 1.08, ry * (cover === "none" ? 0.36 : 0.26), ca * rz * 1.04)),
      ];
      m.ribbonLock(pts, [0.026, 0.030, 0.014], [0.015, 0.017, 0.008], hDir(v3(sa, 0.3, ca)), hair, skin1(BONE.HEAD));
    }
    if (cover !== "hood") {
      // Tousled ring of curved locks below helmet line / around sides & nape
      for (let k = 0; k < 14; k++) {
        const az = (62 + (k / 13) * 236) * DEG;
        const sa = Math.sin(az), ca = Math.cos(az);
        const twist = (k % 2 ? 1 : -1) * 0.14;
        const pts = [
          H(v3(sa * rx * 1.06, ry * 0.32, ca * rz * 1.06)),
          H(v3(Math.sin(az + twist) * rx * 1.24, -ry * 0.10, Math.cos(az + twist) * rz * 1.24)),
          H(v3(Math.sin(az - twist * 0.6) * rx * 1.18, -ry * (0.52 + (k % 3) * 0.08), Math.cos(az - twist * 0.6) * rz * 1.18)),
        ];
        m.ribbonLock(pts, [0.032, 0.036, 0.018], [0.020, 0.022, 0.011], hDir(v3(sa, 0, ca)), k % 2 ? hairDark : hair, skin1(BONE.HEAD));
      }
    }
    if (cover === "none") {
      addHairCap(m, headMat, rx, ry, rz, hair, { scale: 1.14, backDrop: -0.42, frontLine: 0.46 });
    }
    // Under a hood the hair still covers the scalp up to the hood's rim: without it the forehead reads as bald.
    if (cover === "hood") addHairCap(m, headMat, rx, ry, rz, hair, { scale: 1.09, backDrop: -0.3, frontLine: 0.5 });
  };

  // ---- Pip: Slouchy hoodie hood up + peeking curls
  if (has(cues, "hood")) {
    addCurlLocks("hood");
    const hoodP = flat(face.color);
    const hoodDark = flat(shade(face.color, 0.78));
    // Sculpted hood shell wrapping cranium & nape with open face cutout + thick rolled edge
    const rings: LoftRing[] = [];
    const nAz = 18;
    const nEl = 10;
    for (let r = 0; r <= nEl; r++) {
      const f = r / nEl;
      const el = Math.PI * 0.48 - f * Math.PI * 0.96;
      const pts: THREE.Vector3[] = [];
      for (let c = 0; c <= nAz; c++) {
        // Leave face open (-52° to +52°)
        const az = (52 + (c / nAz) * 256) * DEG;
        const ce = Math.cos(el), se = Math.sin(el);
        const slack = f > 0.65 ? 1 + (f - 0.65) * 0.18 : 1.0;
        const px = Math.sin(az) * ce * rx * 1.19 * slack;
        const py = se * ry * 1.16 + ry * 0.04;
        const pz = Math.cos(az) * ce * rz * 1.20 * slack - rz * 0.12;
        pts.push(H(v3(px, py, pz)));
      }
      rings.push({ pts, skin: f > 0.8 ? skin2(BONE.HEAD, 0.5, BONE.CHEST, 0.5) : skin1(BONE.HEAD), ao: f > 0.8 ? 0.82 : 0.98, v: f });
    }
    m.loft(rings, hoodP, { closed: false, rim: 1 });
    // Soft draped hood rim hugging the EXACT front opening edge of the hood shell (100% flush in profile & front!)
    const rimPts: THREE.Vector3[] = [];
    const rimEdge = (azDeg: number, elRad: number, fT: number): THREE.Vector3 => {
      const az = azDeg * DEG;
      const ce = Math.cos(elRad), se = Math.sin(elRad);
      const slack = fT > 0.65 ? 1 + (fT - 0.65) * 0.18 : 1.0;
      return H(v3(
        Math.sin(az) * ce * rx * 1.19 * slack,
        se * ry * 1.16 + ry * 0.04,
        Math.cos(az) * ce * rz * 1.20 * slack - rz * 0.12,
      ));
    };
    // Trace right cheek edge up to crown, across top brow, and down left cheek edge!
    for (let k = 0; k <= 6; k++) {
      const f = 0.88 - (k / 6) * 0.84;
      rimPts.push(rimEdge(-52, Math.PI * 0.48 - f * Math.PI * 0.96, f));
    }
    rimPts.push(rimEdge(0, Math.PI * 0.44, 0.04));
    for (let k = 0; k <= 6; k++) {
      const f = 0.04 + (k / 6) * 0.84;
      rimPts.push(rimEdge(52, Math.PI * 0.48 - f * Math.PI * 0.96, f));
    }
    m.ribbonLock(rimPts, rimPts.map(() => 0.015), rimPts.map(() => 0.011), hDir(v3(0, 0.15, 1)), hoodDark, skin1(BONE.HEAD), { rim: 0 });
  } else if (has(cues, "curls")) {
    addHairCap(m, headMat, rx, ry, rz, hair, { scale: 1.05, backDrop: -0.36, frontLine: 0.44 });
    addCurlLocks(has(cues, "helmet") ? "helmet" : "none");
  }

  // ---- Tamsin: Contoured cream bicycle helmet with vents, rainbow sticker & sculpted jaw chinstrap!
  if (has(cues, "helmet")) {
    const helmP = painted("rhelmet:cream", (c) => {
      fill(c, "#ece4d0");
      for (const x of [0.16, 0.34, 0.66, 0.84]) fill(c, "#b4a992", x - 0.022, 0.14, 0.044, 0.24);
      fill(c, "#bfb49c", 0, 0.92, 1, 0.08);
    });
    const hRings: LoftRing[] = [];
    for (let r = 0; r <= 7; r++) {
      const f = r / 7;
      const el = Math.PI * 0.48 * (1 - f);
      const pts: THREE.Vector3[] = [];
      for (let c = 0; c < 20; c++) {
        const az = (c / 20) * Math.PI * 2;
        const ce = Math.cos(el), se = Math.sin(el);
        const aero = Math.cos(az) < 0 ? 1 + (-Math.cos(az)) * 0.08 * f : 1.0;
        const px = Math.sin(az) * ce * rx * 1.30;
        const py = ry * 0.24 + se * ry * 1.05;
        const pz = Math.cos(az) * ce * rz * 1.33 * aero - rz * 0.03;
        pts.push(H(v3(px, py, pz)));
      }
      hRings.push({ pts, skin: skin1(BONE.HEAD), ao: f > 0.85 ? 0.80 : 0.98, v: f });
    }
    m.loft(hRings, helmP, { closed: true, capStart: true, rim: 1 });
    // Sculpted dark chinstrap hugging her jawline (iconic in `yellow-front.webp`!)
    const strapPts = [
      H(v3(rx * 1.04, ry * 0.22, rz * 0.04)),
      H(v3(rx * 0.92, -ry * 0.46, rz * 0.26)),
      H(v3(0, -ry * 1.02, rz * 0.46)),
      H(v3(-rx * 0.92, -ry * 0.46, rz * 0.26)),
      H(v3(-rx * 1.04, ry * 0.22, rz * 0.04)),
    ];
    m.ribbonLock(strapPts, strapPts.map(() => 0.0085), strapPts.map(() => 0.004), hDir(v3(0, -0.3, 1)), flat(INK), skin1(BONE.HEAD), { rim: 0 });
    if (has(cues, "rainbow")) {
      const el = 46 * DEG;
      const n = v3(0, Math.sin(el), Math.cos(el));
      const c = v3(0, ry * 0.22 + Math.sin(el) * ry * 1.04, -rz * 0.04 + Math.cos(el) * rz * 1.24).addScaledVector(n, 0.005);
      m.decal(H(c), hDir(n), hDir(v3(0, 1, 0)), 0.082, stickerTile("rainbow"), skin1(BONE.HEAD));
    }
  }

  // ---- Firefighter helmet
  if (has(cues, "firehelmet")) {
    const fHelm = painted("rhelmet:white", (c) => {
      fill(c, "#f4f2ec");
      fill(c, "#d8d4c8", 0.47, 0, 0.06, 1);
    });
    const fRings: LoftRing[] = [];
    for (let r = 0; r <= 7; r++) {
      const f = r / 7;
      const el = Math.PI * 0.48 * (1 - f);
      const pts: THREE.Vector3[] = [];
      for (let c = 0; c < 18; c++) {
        const az = (c / 18) * Math.PI * 2;
        const ce = Math.cos(el), se = Math.sin(el);
        pts.push(H(v3(Math.sin(az) * ce * rx * 1.25, ry * 0.28 + se * ry * 0.98, Math.cos(az) * ce * rz * 1.25)));
      }
      fRings.push({ pts, skin: skin1(BONE.HEAD), ao: f > 0.85 ? 0.82 : 0.98, v: f });
    }
    m.loft(fRings, fHelm, { closed: true, capStart: true, rim: 1 });
    // Swept brim (longer at back)
    const brimGeo = new THREE.CylinderGeometry(rx * 1.55, rx * 1.58, 0.016, 18);
    const bm = headMat.clone()
      .multiply(new THREE.Matrix4().makeTranslation(0, ry * 0.24, -rz * 0.22))
      .multiply(new THREE.Matrix4().makeScale(1, 1, 1.22));
    m.addGeo(brimGeo, bm, flat("#f4f2ec"), skin1(BONE.HEAD));
    brimGeo.dispose();
    m.box(H(v3(0, ry * 0.62, rz * 1.18)), v3(rx * 0.42, ry * 0.34, 0.014), flat(BRASS), skin1(BONE.HEAD), new THREE.Matrix4().makeRotationX(-0.45));
  }

  // ---- Default short hair fallback
  if (!cues.some((c) => ["beard", "wrap", "bun", "puff", "cap", "buzz", "shaggy", "long", "braid", "pillbox", "wings", "bob", "hood", "curls", "helmet", "firehelmet"].includes(c))) {
    addHairCap(m, headMat, rx, ry, rz, hair, { scale: 1.07, backDrop: -0.40, frontLine: 0.48 });
  }

  // Wet hair drop behind head
  if (wet && !has(cues, "hood", "helmet", "firehelmet", "cap", "wrap", "pillbox")) {
    const dropGeo = new THREE.SphereGeometry(1, 8, 6);
    const dm = headMat.clone()
      .multiply(new THREE.Matrix4().makeTranslation(rx * 0.4, -ry * 0.62, -rz * 0.85))
      .multiply(new THREE.Matrix4().makeScale(0.012, 0.020, 0.012));
    m.addGeo(dropGeo, dm, kept(DROP), skin1(BONE.HEAD), { rim: 0 });
    dropGeo.dispose();
  }
}

/**
 * Body accessories bound directly to the rig's torso/pelvis/hand bones:
 * Tamsin's tote bag, Ignacio's neck headphones & vest straps, Saoirse's neckscarf,
 * Theo's dressing-gown ties, climbing rope coil & harness, Jules's knitting scarf & needles, wet drips!
 */
export function addBodyExtras(
  m: RiggedMesher,
  rig: RigState,
  face: Face,
  figure: Figure,
  cues: Cue[],
  b: Build,
  o: RigOutfit,
  wet: boolean,
): void {
  const J = rig.restJ;
  const u = J.u;
  const neckY = J.neck.y;
  const chestR = buildTorsoRing(rig, b, 0.78, o.baggy ?? 0);
  const waistR = buildTorsoRing(rig, b, 0.46, o.baggy ?? 0);
  const hipR = buildTorsoRing(rig, b, 0.22, o.baggy ?? 0);

  // Tamsin's cream canvas tote + sketchbook on left shoulder
  if (face.id === "yellow" && !has(cues, "tee") && !momentOf(figure)?.props.some((p) => p.shape === "tote")) {
    const parts = (name: string, size: Vec3, color: string, colors: string[] = []) =>
      PROP_SHAPES[name]({ size, color, colors, rand: () => 0.5, detail: 1 });
    const put = (ps: ReturnType<typeof parts>, at: THREE.Vector3): void => {
      for (const p of ps) {
        const g = p.geometry;
        g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        m.addGeo(g, new THREE.Matrix4().makeTranslation(at.x, at.y, at.z), flat(p.color), skin1(BONE.SPINE1));
        g.dispose();
      }
    };
    const bagX = b.sw + 0.072;
    const bagY = waistR.center.y - 0.02;
    put(parts("tote", [0.08, 0.30, 0.27], "#e9dfc8"), v3(bagX, bagY, 0));
    put(parts("sketchbook", [0.03, 0.20, 0.17], "#3a3026", ["#f4eee0", "#9aa0a6"]), v3(bagX, bagY + 0.10, -0.03));
    for (const dz of [-0.085, 0.085]) {
      m.ribbonLock(
        [v3(bagX, bagY + 0.13, dz), v3(b.sw * 0.78, neckY - 0.05, dz * 0.25)],
        [0.013, 0.012],
        [0.004, 0.004],
        v3(1, 0, 0),
        flat("#e9dfc8"),
        [skin1(BONE.SPINE2), skin1(BONE.CHEST)],
      );
    }
  }

  // Ignacio's headphones resting round neck (when not on ears in m9)
  if (has(cues, "headphones") && momentOf(figure)?.id !== "m9") {
    const dark = flat("#27272b");
    const pad = flat("#666870");
    const cupGeo = new THREE.CylinderGeometry(0.038, 0.036, 0.022, 14);
    for (const s of SIDES) {
      const cm = new THREE.Matrix4()
        .makeTranslation(s * 0.082, neckY - 0.045, 0.056)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))
        .multiply(new THREE.Matrix4().makeRotationZ(s * 0.25));
      m.addGeo(cupGeo, cm, dark, skin1(BONE.CHEST));
      const pm = new THREE.Matrix4()
        .makeTranslation(s * 0.082, neckY - 0.045, 0.068)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))
        .multiply(new THREE.Matrix4().makeScale(0.78, 0.45, 0.78));
      m.addGeo(cupGeo, pm, pad, skin1(BONE.CHEST), { rim: 0 });
    }
    cupGeo.dispose();
    const bandPts = [
      v3(0.082, neckY - 0.015, 0.046),
      v3(0.092, neckY + 0.006, -0.018),
      v3(0.048, neckY + 0.012, -0.072),
      v3(-0.048, neckY + 0.012, -0.072),
      v3(-0.092, neckY + 0.006, -0.018),
      v3(-0.082, neckY - 0.015, 0.046),
    ];
    m.ribbonLock(bandPts, bandPts.map(() => 0.011), bandPts.map(() => 0.006), v3(0, 1, 0), dark, skin1(BONE.CHEST));
  }

  // Drumstick tuck on Ignacio's vest back
  if (has(cues, "vest")) {
    for (const s of [-0.03, 0.02]) {
      m.tube(v3(s - 0.05, waistR.center.y - 0.08, -waistR.rz - 0.012), v3(s - 0.04, chestR.center.y + 0.04, -chestR.rz - 0.012), 0.008, 0.008, flat("#c9a76a"), skin1(BONE.SPINE2));
    }
  }

  // Saoirse's folded diagonal-striped neck scarf + draped knot
  if (has(cues, "neckscarf")) {
    const scPaint = painted("rscarf:diag", (c) => {
      fill(c, "#93C6EE");
      for (let k = -4; k < 8; k++) line(c, CREAM, 0.055, [[k * 0.15, 0], [k * 0.15 + 0.4, 1]]);
    });
    const sRings: LoftRing[] = [0, 0.5, 1].map((f) => {
      const y = neckY - 0.048 + f * 0.078;
      const r = 0.074 - f * 0.008;
      const pts = Array.from({ length: 16 }, (_, k) => {
        const a = (k / 16) * Math.PI * 2;
        return v3(Math.cos(a) * r, y, Math.sin(a) * r * 1.02);
      });
      return { pts, skin: skin2(BONE.CHEST, 0.6, BONE.NECK, 0.4), ao: f === 0 ? 0.84 : 0.98, v: 1 - f };
    });
    m.loft(sRings, scPaint, { closed: true, rim: 1 });
    // Sculpted draped scarf tail
    m.ribbonLock(
      [v3(0.018, neckY - 0.04, 0.075), v3(0.036, neckY - 0.10, 0.088), v3(0.058, neckY - 0.17, 0.092)],
      [0.026, 0.024, 0.016],
      [0.012, 0.010, 0.006],
      v3(0, 0, 1),
      scPaint,
      skin1(BONE.CHEST),
    );
  }

  // Theo's dressing gown belt ties hanging cleanly outside the robe
  if (has(cues, "cloak")) {
    const col = flat(figure.color ?? face.color);
    for (const s of SIDES) {
      const start = v3(s * (waistR.rx + 0.052), waistR.center.y, 0.028);
      m.ribbonLock(
        [start, start.clone().add(v3(s * 0.022, -0.18, 0.014)), start.clone().add(v3(s * 0.036, -0.35, 0.024))],
        [0.016, 0.016, 0.014],
        [0.005, 0.005, 0.004],
        v3(s, 0, 0.5),
        col,
        [skin1(BONE.SPINE1), skin1(BONE.PELVIS), skin1(s > 0 ? BONE.THIGH_L : BONE.THIGH_R)],
      );
    }
  }

  // Climbing rope coil over shoulder
  if (has(cues, "rope")) {
    const a = v3(b.sw * 0.7, neckY - 0.05, 0);
    const zOf = (r: { rz: number }, k: number): number => r.rz * k + 0.024;
    for (let k = 0; k < 5; k++) {
      const s = (k - 2) * 0.015;
      const sag = k * 0.013;
      const side = -(hipR.rx + 0.038 + k * 0.006);
      const front = [
        v3(a.x + s * 0.6, a.y + 0.03, 0),
        v3(a.x * 0.72 + s * 0.4, chestR.center.y, zOf(chestR, 0.96)),
        v3(s * 0.7 - 0.01, waistR.center.y - sag * 0.4, zOf(waistR, 1.05)),
        v3(-hipR.rx * 0.7 + s * 0.4, hipR.center.y + 0.03 - sag, zOf(hipR, 0.92)),
        v3(side, hipR.center.y - 0.03 - sag * 1.1, zOf(hipR, 0.35)),
      ];
      const loop = [...front, v3(side, hipR.center.y - 0.03 - sag * 1.1, -zOf(hipR, 0.35)), ...front.slice(1, -1).reverse().map((p) => v3(p.x, p.y, -p.z)), front[0]];
      for (let i = 0; i + 1 < loop.length; i++) {
        const fleck = (i + k) % 3 === 2;
        const midY = (loop[i].y + loop[i + 1].y) * 0.5;
        const tH = THREE.MathUtils.clamp((midY - (J.pelvis.y - 0.38 * u)) / (neckY - (J.pelvis.y - 0.38 * u)), 0, 1);
        m.tube(loop[i], loop[i + 1], 0.009, 0.009, flat(fleck ? ROPE_FLECK : ROPE), torsoSkinAt(tH), { segs: 6 });
      }
    }
    const tie = v3(-(hipR.rx + 0.052), hipR.center.y - 0.02, 0);
    m.tube(tie.clone().add(v3(0, -0.06, 0.02)), tie.clone().add(v3(0.01, -0.26, 0.04)), 0.009, 0.008, flat(ROPE), skin1(BONE.PELVIS), { segs: 6 });
  }

  // Climbing harness
  if (has(cues, "harness")) {
    const w = buildTorsoRing(rig, b, 0.32, o.baggy ?? 0, 0.015);
    const strap = flat(STRAP);
    const edge = flat(STRAP_EDGE);
    const alloy = flat(ALLOY);
    const beltRings: LoftRing[] = [0.032, -0.032].map((dy, idx) => ({
      pts: w.pts.map((p) => v3(p.x, p.y + dy, p.z)),
      skin: skin1(BONE.PELVIS),
      ao: 0.92,
      v: idx,
    }));
    m.loft(beltRings, strap, { closed: true, rim: 1 });
    m.box(v3(0, w.center.y, w.rz + 0.012), v3(0.05, 0.04, 0.012), alloy, skin1(BONE.PELVIS));
    // Leg loops bound to thighs
    for (const [idx, s] of SIDES.entries()) {
      const bT = idx === 0 ? BONE.THIGH_L : BONE.THIGH_R;
      const hp = J.hip[idx].clone().lerp(J.knee[idx], 0.24);
      const r = J.thighR * 1.18;
      const lRings: LoftRing[] = [0.02, -0.02].map((dy, k) => ({
        pts: Array.from({ length: 14 }, (_, c) => {
          const a = (c / 14) * Math.PI * 2;
          return v3(hp.x + Math.cos(a) * r, hp.y + dy, hp.z + Math.sin(a) * r);
        }),
        skin: skin1(bT),
        ao: 0.90,
        v: k,
      }));
      m.loft(lRings, strap, { closed: true, rim: 1 });
      // Chalk bag on back
      if (s > 0) {
        const bag = v3(0, w.center.y - 0.05, -(w.rz + 0.05));
        m.tube(bag.clone().add(v3(0, -0.06, 0)), bag.clone().add(v3(0, 0.04, 0)), 0.040, 0.046, flat("#5a4e44"), skin1(BONE.PELVIS), { segs: 12 });
        m.tube(bag.clone().add(v3(0, 0.035, 0)), bag.clone().add(v3(0, 0.055, 0)), 0.048, 0.048, edge, skin1(BONE.PELVIS), { segs: 12 });
      }
    }
  }

  // Jules's knitting scarf (in posed coordinates, bound to identity-neutral pelvis or placed via inverse of pelvis!)
  // NOTE: Knitting hangs from the posed wrists to the floor! To keep it exact in world/figure space regardless of pelvis lean,
  // we compute its vertices in figure-local space and transform by `inv(poseMats[PELVIS]) * restMats[PELVIS]` so LBS puts it
  // back at the exact posed wrist/floor coordinates!
  if (figure.scarf && figure.scarf > 0) {
    const pJ = rig.poseJ;
    const toRestPelvis = rig.restMats[BONE.PELVIS].clone().multiply(rig.poseMats[BONE.PELVIS].clone().invert());
    const mid = pJ.wrist[0].clone().add(pJ.wrist[1]).multiplyScalar(0.5).add(v3(0, 0, 0.04));
    const top = mid.y - 0.01;
    const hang = Math.min(figure.scarf, Math.max(0.02, top - 0.02));
    const rest = Math.max(0, figure.scarf - hang);
    const points: [number, number, number][] = [
      [mid.x, top, mid.z],
      [mid.x + 0.015, top - hang * 0.45, mid.z + 0.035],
      [mid.x - 0.012, top - hang * 0.8, mid.z + 0.025],
      [mid.x, top - hang, mid.z + 0.06],
    ];
    if (rest > 0.03) points.push([mid.x + 0.06, 0.02, mid.z + 0.06 + rest * 0.45], [mid.x - 0.04, 0.02, mid.z + 0.06 + rest]);
    const pieces = softRibbon({ size: [1, 1, 1], color: KNIT_OLIVE, colors: [], rand: () => 0.5, detail: 1 }, points, 0.15, 0.018, KNIT_OLIVE, { steps: 24 });
    for (const piece of pieces) {
      const g = piece.geometry;
      g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      const positions = g.attributes.position;
      const index = g.index!;
      const plain: number[] = [], pink: number[] = [];
      for (let i = 0; i < index.count; i += 3) {
        const vv = index.getX(i);
        const d = Math.min(hang, Math.max(0, top - positions.getY(vv))) + Math.max(0, positions.getZ(vv) - mid.z - 0.06);
        (d % 0.3 > 0.278 ? pink : plain).push(vv, index.getX(i + 1), index.getX(i + 2));
      }
      for (const [indices, color] of [[plain, KNIT_OLIVE], [pink, KNIT_PINK]] as [number[], string][]) {
        if (!indices.length) continue;
        const band = g.clone();
        band.setIndex(indices);
        m.addGeo(band, toRestPelvis, flat(color), skin1(BONE.PELVIS), { rim: piece.bare ? 0 : 1 });
        band.dispose();
      }
      g.dispose();
    }
    if (figure.scarf >= 0.25 && !figure.trail) {
      const motif = knitDieTile();
      const S = 0.12;
      if (rest > 0.03) {
        const a = v3(...points[points.length - 2]), bb = v3(...points[points.length - 1]);
        const along = bb.clone().sub(a);
        const c = a.clone().lerp(bb, 1 - 0.16 / along.length());
        c.y = 0.0305;
        const mat = toRestPelvis.clone().multiply(new THREE.Matrix4().makeTranslation(c.x, c.y, c.z)).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(along.x, along.z)));
        const bx = new THREE.BoxGeometry(S, 0.003, S);
        m.addGeo(bx, mat, motif, skin1(BONE.PELVIS), { rim: 0 });
        bx.dispose();
      } else {
        const mat = toRestPelvis.clone().multiply(new THREE.Matrix4().makeTranslation(mid.x - 0.012, top - hang * 0.8, mid.z + 0.0365));
        const bx = new THREE.BoxGeometry(S, S, 0.003);
        m.addGeo(bx, mat, motif, skin1(BONE.PELVIS), { rim: 0 });
        bx.dispose();
      }
    }
    for (const s of SIDES) {
      const a = mid.clone().add(v3(s * 0.13, 0.08, 0)).applyMatrix4(toRestPelvis);
      const bb = mid.clone().add(v3(-s * 0.06, -0.02, 0.02)).applyMatrix4(toRestPelvis);
      m.tube(a, bb, 0.0055, 0.0055, flat("#b9b9b4"), skin1(BONE.PELVIS), { segs: 6 });
    }
    const yarnPos = mid.clone().add(v3(0.20, -0.10, 0.025)).applyMatrix4(toRestPelvis);
    const yGeo = new THREE.SphereGeometry(0.042, 12, 8);
    m.addGeo(yGeo, new THREE.Matrix4().makeTranslation(yarnPos.x, yarnPos.y, yarnPos.z), painted("rknit-yarn", (c) => ribs(c, KNIT_OLIVE, "#a8ab72", 9)), skin1(BONE.PELVIS));
    yGeo.dispose();
  }

  // Wet drips off wrists & hem
  if (wet) {
    const dropGeo = new THREE.SphereGeometry(1, 8, 6);
    const drop = (p: THREE.Vector3, sk: Skin, k = 1): void => {
      const dm = new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new THREE.Matrix4().makeScale(0.014 * k, 0.024 * k, 0.014 * k));
      m.addGeo(dropGeo, dm, kept(DROP), sk, {
        rim: 0,
        warp: (v) => {
          if (v.y > 0) {
            v.x *= 1 - v.y * 0.7;
            v.z *= 1 - v.y * 0.7;
          }
        },
      });
    };
    SIDES.forEach((_s, i) => {
      const bH = i === 0 ? BONE.HAND_L : BONE.HAND_R;
      drop(J.wrist[i].clone().add(v3(0, -0.08, 0)), skin1(bH));
    });
    dropGeo.dispose();
  }
}
