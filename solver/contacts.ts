// CLI: node --experimental-strip-types solver/contacts.ts [moment ...] [--near]
//
// Checks that hands, elbows and what they hold form a contact chain in every moment, on the scenes as the viewer
// builds them: the enlarged game (src/game/enlarge.ts), each figure posed and its arms solved by the mannequin's own
// skeleton (src/viewer/skeleton.ts: shoulder, limb lengths, the reach solve, the hand and the shoe it draws).
//
// 1. Reach. Every hand target a figure is given (the pose table's `reach`, else the scene's hand, Prop.body), and
//    every elbow the scene places: where the hand (its middle) or the elbow ends up, and the shortfall when the
//    target is further than the arm reaches or closer than it folds. FAIL over 1 cm.
// 2. Declared contacts (Prop.heldBy): the hand, elbow or head named, surface to surface with the prop (or, on a
//    body prop, with the body part it stands for, where the figure draws it). FAIL over 3 cm.
// 3. Undeclared: each hand's nearest prop (body props are never drawn by a mannequin, so they are not surfaces);
//    "near" when it is between 3 and 25 cm off: probably meant to touch. A list for people, not a failure.
// 4. Feet: for every standing (or crouching, kneeling) figure, the gap from the bottom of each shoe to the floor,
//    stair or prop top under it. FAIL over 1 cm either way (floating, or sunk in).
// 5. Self-intersections: elbow centres and forearm midpoints inside a conservative torso proxy.
//    FAIL deeper than 1.5 cm.
// 6. Head, chest, pelvis and limb capsules of every figure, including the cat,
//    against every other figure and solid prop. FAIL deeper than 2 cm.
//    Named held objects and explicitly listed seat/lean supports are intentional
//    contacts. Shaped props are refined against their rendered triangles.
//    This is a body-volume proxy audit, not garment/hair mesh certification.
//
// Surfaces: a hand is the mitten the mannequin draws, as a capsule along the forearm's line through its length
// with its half-thickness for radius; an elbow a ball of the forearm's radius; a head a ball of its smaller radius;
// a prop its box (turned), which is the truth for what is drawn in it. With moment ids, only those; with --near, also
// every hand's three nearest props. Prints a line per hand and per contact, then the lists, then "all passed" or
// "N failed". Exits non-zero on any failure.

import { register } from "node:module";

const HOOK = `
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (e) {
    if (/^\\.{1,2}\\//.test(specifier) && !/\\.[cm]?[jt]s$/.test(specifier)) return next(specifier + ".ts", context);
    throw e;
  }
}`;
register("data:text/javascript," + encodeURIComponent(HOOK));

const { deposit: game } = await import("../src/game/deposit.ts");
const T = await import("../src/game/types.ts");
const S = await import("../src/viewer/skeleton.ts");
const THREE = await import("three");
const { Shaper } = await import("../src/viewer/shapes/index.ts");

type Vec = [number, number, number];
type Moment = import("../src/game/types.ts").Moment;
type Figure = import("../src/game/types.ts").Figure;
type Face = import("../src/game/types.ts").Face;
type Prop = import("../src/game/types.ts").Prop;
type V3 = import("three").Vector3;

const args = process.argv.slice(2);
const NEAR = args.includes("--near");
const ONLY = args.filter((a) => !a.startsWith("--"));

/** A declared contact holds within this, hand (or elbow, head) surface to object surface. */
const TOUCH = 0.03;
/** An undeclared hand this far from its nearest prop (and further than TOUCH) is probably meant to touch it. */
const MEANT = 0.25;
/** A hand or elbow target out of reach by more than this fails. */
const REACH_TOL = 0.01;
/** Feet off the floor (or into it) by more than this fail. */
const FEET_TOL = 0.01;

let failures = 0;
const fail = (msg: string): void => {
  failures++;
  console.log(`FAIL  ${msg}`);
};
const ok = (msg: string): void => console.log(`ok    ${msg}`);
const note = (msg: string): void => console.log(`note  ${msg}`);
const cm = (v: number): string => `${(v * 100).toFixed(1)} cm`;
const f2 = (v: number): string => v.toFixed(2);
const at = (p: Vec): string => `(${f2(p[0])}, ${f2(p[1])}, ${f2(p[2])})`;

// ---------------------------------------------------------------- geometry

const vec = (p: V3): Vec => [p.x, p.y, p.z];
const V = (p: Vec): V3 => new THREE.Vector3(...p);

/** A prop's box: centre, half sizes, turn (radians, clockwise from above as Prop.turn). */
interface Box { c: Vec; h: Vec; t: number; cant: number }
const boxOf = (p: Prop): Box => ({ c: p.position, h: [p.size[0] / 2, p.size[1] / 2, p.size[2] / 2], t: ((p.turn ?? 0) * Math.PI) / 180, cant: (p.cant ?? 0) * Math.PI / 180 });
/** A point's distance from a box's surface (0 inside). The viewer turns a prop by rotation.y = -turn. */
function pointBox(p: Vec, b: Box): number {
  const dx = p[0] - b.c[0];
  const dz = p[2] - b.c[2];
  const c = Math.cos(b.t);
  const s = Math.sin(b.t);
  const x = dx * c + dz * s;
  const lz = -dx * s + dz * c;
  const y = p[1] - b.c[1];
  const lx = x*Math.cos(b.cant)+y*Math.sin(b.cant);
  const ly = -x*Math.sin(b.cant)+y*Math.cos(b.cant);
  const ex = Math.max(0, Math.abs(lx) - b.h[0]);
  const ey = Math.max(0, Math.abs(ly) - b.h[1]);
  const ez = Math.max(0, Math.abs(lz) - b.h[2]);
  return Math.hypot(ex, ey, ez);
}
/** A body part's surface, as points on it (world metres), and a ball round them all for quick rejection. */
interface Blob { pts: Vec[]; c: Vec; r: number }
const dist = (a: Vec, b: Vec): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function blob(pts: Vec[]): Blob {
  const c: Vec = [0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k], 0) / pts.length) as Vec;
  return { pts, c, r: Math.max(...pts.map((p) => dist(p, c))) };
}
/** Points on a ball as the mannequin draws it (the unit ball reshaped, scaled, turned, placed), in its figure's frame. */
const LAT = 14;
const LON = 24;
function onBall(ball: { c: V3; r: V3; rot: import("three").Matrix4; warp?: (p: V3) => void }): V3[] {
  const out: V3[] = [];
  for (let a = 0; a <= LAT; a++) {
    for (let e = 0; e < (a === 0 || a === LAT ? 1 : LON); e++) {
      const ph = (a / LAT) * Math.PI;
      const th = (e / LON) * Math.PI * 2;
      const q = new THREE.Vector3(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
      ball.warp?.(q);
      out.push(q.multiply(ball.r).applyMatrix4(ball.rot).add(ball.c));
    }
  }
  return out;
}
/** A part's distance from a box's surface (0 where it reaches into it). */
function blobBox(s: Blob, b: Box): number {
  if (pointBox(s.c, b) - s.r > 0.5) return pointBox(s.c, b) - s.r;
  let best = Infinity;
  for (const p of s.pts) {
    best = Math.min(best, pointBox(p, b));
    if (best === 0) break;
  }
  return best;
}
/** Two parts' distance apart, surface to surface (about 0 where they meet or overlap). */
function blobBlob(s: Blob, o: Blob): number {
  let best = Infinity;
  for (const p of s.pts) for (const q of o.pts) best = Math.min(best, dist(p, q));
  return best;
}

// ---------------------------------------------------------------- a posed figure

const faces = new Map<string, Face>(game.faces.map((f: Face) => [f.id, f]));
const SIDE = ["left", "right"] as const;

interface Arm {
  side: "left" | "right";
  /** The hand target (world), and where it comes from. */
  target: Vec | null;
  from: string;
  /** The elbow's place where the scene gives one. */
  elbowAt: Vec | null;
  shoulder: Vec;
  elbow: Vec;
  wrist: Vec;
  /** The middle of the drawn hand. */
  centre: Vec;
  hand: Blob;
  elbowBlob: Blob;
}
interface Posed {
  capsules: Capsule[];
  figure: Figure;
  face: Face;
  kind: string;
  arms: Arm[];
  head: Blob;
  /** The lowest point of each shoe (world), or null where the figure does not stand. */
  soles: (Vec | null)[];
  supportMiss: (number | null)[];
  selfIntersections: string[];
  torso: { a: Vec; b: Vec; r: number };
  /** Reach status per arm: [failed?, message]. */
  reach: [boolean, string][];
}

function pose(m: Moment, figure: Figure): Posed | null {
  const face = faces.get(figure.face);
  if (!face || face.cat) return null;
  const p = S.poseOf(figure);
  const b = S.BUILDS[face.id] ?? S.FALLBACK;
  const J = S.joints(face.height - b.top, b, p, figure);
  const u = J.u;
  const k = S.handScale(b);
  const lie = p.kind === "lie";
  // A lying body is drawn turned onto its back (buildMannequin's frame): its joints are not where they would stand.
  const lieFrame = new THREE.Matrix4();
  if (lie) {
    const back = (b.sw * 0.92 + 0.01) * (b.depth + 0.04) + b.belly * 0.3;
    lieFrame.makeTranslation(0, back, 0).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
  }
  const W = (q: V3): Vec => S.toWorld(figure, q.clone().applyMatrix4(lieFrame));
  const table = S.POSES[m.id]?.[figure.id]?.reach;
  const handProp = (i: number, part: string): Prop | undefined =>
    m.props.find((q) => q.body && q.body !== true && q.body.figure === figure.id && q.body.side === SIDE[i] && q.body.part === part);
  // (The elbow as the sleeve draws it: the forearm's radius, a little more on a long sleeve.)
  const foreR = 0.13 * u * b.bulk ** 1.1 * 1.05;
  const unit = new THREE.Matrix4();
  const selfIntersections: string[] = [];
  const inside = (q: V3): number => {
    const rel = q.clone().sub(J.pelvis);
    const along = rel.dot(J.up);
    const length = J.neck.clone().sub(J.pelvis).dot(J.up);
    if (along < 0 || along > length) return -1;
    return Math.min(b.sw * .9 - Math.abs(rel.dot(J.side)), b.sw * b.depth - Math.abs(rel.dot(J.chestFront)));
  };
  for (let i = 0; i < 2; i++) {
    for (const [part, q] of [["elbow", J.elbow[i]], ["forearm midpoint", J.elbow[i].clone().lerp(J.wrist[i], .5)]] as [string, V3][]) {
      const depth = inside(q);
      if (depth > .015) selfIntersections.push(`${figure.id} ${SIDE[i]} ${part} ${cm(depth)} inside torso proxy`);
    }
  }
  const arms: Arm[] = [];
  const reach: [boolean, string][] = [];
  for (let i = 0; i < 2; i++) {
    const sh = J.shoulder[i];
    const el = J.elbow[i];
    const wr = J.wrist[i];
    const shape = S.handShape(J, b, p, i);
    const c = shape.palm.c;
    const target = p.reach[i];
    const elbowAt = p.hands?.elbow[i] ?? null;
    const from = target ? (p.grip?.[i] ? `prop anchor ${p.grip[i]!.prop}` : table?.[i] ? "pose table" : `scene ${handProp(i, "hand")?.id ?? "?"}`) : "";
    arms.push({
      side: SIDE[i], target, from, elbowAt, shoulder: W(sh), elbow: W(el), wrist: W(wr), centre: W(c),
      hand: blob([...onBall(shape.palm), ...onBall(shape.thumb), ...shape.fingers.flatMap(onBall)].map(W)),
      elbowBlob: blob(onBall({ c: el, r: new THREE.Vector3(foreR, foreR, foreR), rot: unit }).map(W)),
    });
    if (!target) {
      reach.push([false, ""]);
      continue;
    }
    const t = S.toLocal(figure, target);
    const miss = dist(W(c), target);
    const upper = S.ARM.upper * u;
    const fore = S.ARM.fore * u;
    let msg: string;
    let bad = false;
    if (lie) {
      msg = `lying: the target is ignored (the arm rests), hand ${cm(miss)} from it`;
      bad = miss > REACH_TOL;
    } else {
      const length = t.distanceTo(sh);
      const extendedFore = fore + S.HAND.centre * u * k;
      const far = length - upper - extendedFore;
      const fold = Math.abs(upper - extendedFore) - length;
      const shortfall = J.reachMiss[i] ?? miss;
      msg = far > 0 ? `out of reach by ${cm(shortfall)}` : fold > 0 ? `too close to fold to by ${cm(shortfall)}` : `in reach (${cm(-far)} to spare)`;
      bad = shortfall > REACH_TOL;
      if (elbowAt) msg += `; elbow hint ${cm(el.distanceTo(S.toLocal(figure, elbowAt)))} from solved elbow`;
    }
    reach.push([bad, `${msg}; target ${at(target)} from ${from}, hand at ${at(W(c))}, ${cm(miss)} off`]);
  }
  // Head: the skull's ball (its radii in the head's own frame).
  const head = blob(onBall({ c: new THREE.Vector3(), r: new THREE.Vector3(J.rx, J.ry, J.rz), rot: unit }).map((q) => W(q.applyMatrix4(J.head))));
  // Shoes: sample the warped ball and keep its lowest point.
  const soles: (Vec | null)[] = [null, null];
  if (p.kind === "stand" || p.kind === "crouch" || (p.kind === "sit" && p.feet)) {
    for (let i = 0; i < 2; i++) {
      if (p.feet?.[i]?.air || (p.kind === "sit" && !p.feet?.[i])) continue;
      const s = S.shoeOf(J, b, i);
      let low: Vec | null = null;
      for (let a = 0; a <= 16; a++) {
        for (let e = 0; e <= 16; e++) {
          const th = (a / 16) * Math.PI * 2;
          const ph = (e / 16) * Math.PI;
          const q = new THREE.Vector3(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
          S.shoeWarp(q);
          const w = s.c.clone().addScaledVector(s.x, q.x * s.r.x).addScaledVector(s.up, q.y * s.r.y).addScaledVector(s.f, q.z * s.r.z);
          const g = W(w);
          if (!low || g[1] < low[1]) low = g;
        }
      }
      soles[i] = low;
    }
  }
  const capsules: Capsule[] = [];
  const cap = (name: string, a: V3, z: V3, r: number) => capsules.push({name, a: W(a), b: W(z), r});
  const hr = Math.min(J.rx, J.ry, J.rz);
  cap('head', S.v3(0, -J.ry + hr, 0).applyMatrix4(J.head), S.v3(0, J.ry - hr, 0).applyMatrix4(J.head), hr);
  const chest = J.waist.clone().lerp(J.neck, .58);
  const cr = b.sw * b.depth * .8;
  cap('chest', chest.clone().addScaledVector(J.side, -b.sw + cr), chest.clone().addScaledVector(J.side, b.sw - cr), cr);
  const pr = b.hw * b.depth;
  cap('pelvis', J.pelvis.clone().addScaledVector(J.side, -b.hw * .45), J.pelvis.clone().addScaledVector(J.side, b.hw * .45), pr);
  for (let i=0;i<2;i++) {
    cap(`${SIDE[i]} upper arm`, J.shoulder[i], J.elbow[i], .16*u*b.bulk**1.15);
    cap(`${SIDE[i]} forearm`, J.elbow[i], J.wrist[i], .13*u*b.bulk**1.1);
    cap(`${SIDE[i]} thigh`, J.hip[i], J.knee[i], J.thighR);
    cap(`${SIDE[i]} shin`, J.knee[i], J.ankle[i], .18*u*b.bulk);
  }
  return { capsules, figure, face, kind: p.kind, arms, head, soles, reach, supportMiss: J.footMiss, selfIntersections, torso: {a: W(J.pelvis), b: W(J.neck), r: b.sw*b.depth} };
}

interface Capsule { name: string; a: Vec; b: Vec; r: number }
/** Cat dimensions and leg paths mirror mannequin.cat, including its leap frame. */
function catCapsules(figure: Figure, face: Face): Capsule[] {
  const p=S.poseOf(figure),k=face.height/.44,L=face.width*(p.leap?.68:.55)*k;
  const frame=p.leap?new THREE.Matrix4().makeTranslation(0,.04*k,0).multiply(new THREE.Matrix4().makeRotationX(-18*Math.PI/180)):new THREE.Matrix4();
  const W=(v:Vec)=>S.toWorld(figure,S.v3(...v).applyMatrix4(frame));
  const caps:Capsule[]=[];
  const cap=(name:string,a:Vec,b:Vec,r:number)=>caps.push({name,a:W(a),b:W(b),r});
  cap('head',[0,.31*k,L/2+.035*k],[0,.31*k,L/2+.035*k],.064*k);
  cap('chest',[0,.21*k,0],[0,.21*k,Math.max(0,L/2-.075*k)],.075*k);
  cap('pelvis',[0,.21*k,Math.min(0,-L/2+.075*k)],[0,.21*k,0],.075*k);
  for(const [i,s]of [1,-1].entries())for(const z of [L*.33,-L*.33]){
    const front=z>0,side=i?'right':'left',name=`${side} ${front?'foreleg':'hindleg'}`;
    const paw=front?p.reach[i]:null;
    if(paw){const sh=S.v3(s*.04*k,.19*k,z+.03*k),to=S.toLocal(figure,paw).sub(sh);to.setLength(Math.min(to.length(),.24*k));const end=sh.clone().add(to),el=sh.clone().lerp(end,.45).add(S.v3(0,-.025*k,0));cap(name,vec(sh),vec(el),.021*k);cap(name+' lower',vec(el),vec(end),.017*k);}
    else if(p.leap){const sh:Vec=[s*.044*k,.19*k,z+(front?.02*k:0)],el:Vec=[s*(front?.052:.05)*k,(front?.11:.13)*k,z+(front?.1:-.1)*k],end:Vec=[s*(front?.056:.052)*k,(front?.04:.11)*k,z+(front?.19:-.21)*k];cap(name,sh,el,.023*k);cap(name+' lower',el,end,.017*k);}
    else cap(name,[s*.042*k,.17*k,z],[s*.04*k,.015,z+.01],.02*k);
  }return caps;
}
const mixPoint = (a: Vec,b: Vec,t: number): Vec => a.map((v,i)=>v+(b[i]-v)*t) as Vec;
/** Exact closest distance of two finite capsule axes, including zero-length axes. */
function segmentDistance(a: Vec,b: Vec,c: Vec,d: Vec): number {
  const A=S.v3(...a),B=S.v3(...b),C=S.v3(...c),D=S.v3(...d);
  const u=B.clone().sub(A),v=D.clone().sub(C),w=A.clone().sub(C);
  const aa=u.dot(u),bb=u.dot(v),cc=v.dot(v),dd=u.dot(w),ee=v.dot(w);
  const clamp=(x:number)=>Math.max(0,Math.min(1,x));
  let s=aa<1e-12?0:cc<1e-12?clamp(-dd/aa):clamp((bb*ee-cc*dd)/(aa*cc-bb*bb||1));
  let t=cc<1e-12?0:(bb*s+ee)/cc;
  if(t<0){t=0;s=aa?clamp(-dd/aa):0;}else if(t>1){t=1;s=aa?clamp((bb-dd)/aa):0;}
  return A.addScaledVector(u,s).distanceTo(C.addScaledVector(v,t));
}
function signedBox(p: Vec,b: Box): number {
  const q=S.v3(p[0]-b.c[0],p[1]-b.c[1],p[2]-b.c[2]);
  q.applyAxisAngle(S.v3(0,1,0),b.t).applyAxisAngle(S.v3(0,0,1),-b.cant);
  const d=q.toArray().map((x,i)=>Math.abs(x)-b.h[i]);
  return Math.hypot(...d.map(x=>Math.max(0,x)))+Math.min(0,Math.max(...d));
}
function capsuleBox(c: Capsule,b: Box): number {
  // Signed distance to a convex box is convex along this finite segment.
  let lo=0,hi=1;
  for(let i=0;i<70;i++){const a=lo+(hi-lo)/3,z=hi-(hi-lo)/3;
    if(signedBox(mixPoint(c.a,c.b,a),b)<signedBox(mixPoint(c.a,c.b,z),b))hi=z;else lo=a;}
  return c.r-Math.min(signedBox(c.a,b),signedBox(c.b,b),signedBox(mixPoint(c.a,c.b,(lo+hi)/2),b));
}

/** Refine shaped props against their actual surfaces, not empty corners of
 * their authored boxes (knitting, rails, open furniture and bent objects). */
function meshTriangles(q: Prop, shaper: InstanceType<typeof Shaper>): import('three').Triangle[] | null {
  const role=shaper.role(q);
  if(role.kind==='none')return [];
  if(role.kind==='box')return null;
  const matrix=new THREE.Matrix4().makeTranslation(...q.position)
    .multiply(new THREE.Matrix4().makeRotationY(-(q.turn??0)*Math.PI/180))
    .multiply(new THREE.Matrix4().makeRotationZ((q.cant??0)*Math.PI/180));
  const gs=role.kind==='shape'?role.parts.map(p=>p.geometry):role.pieces.map(p=>p.geometry);
  const triangles: import('three').Triangle[]=[];
  for(const g of gs){const pos=g.getAttribute('position'),idx=g.index;
    for(let i=0;i<(idx?.count??pos.count);i+=3){const points=[0,1,2].map(j=>{const v=new THREE.Vector3().fromBufferAttribute(pos,idx?idx.getX(i+j):i+j);return role.kind==='shape'?v.applyMatrix4(matrix):v;});triangles.push(new THREE.Triangle(...points as [V3,V3,V3]));}g.dispose();
  }return triangles;
}
function capsuleMesh(c: Capsule, triangles: import('three').Triangle[]): number {
  let nearest=Infinity;const out=new THREE.Vector3(),origin=new THREE.Vector3();
  const a=V(c.a),b=V(c.b),length=a.distanceTo(b),crossings=[0,1];
  const axis=new THREE.Ray(a,b.clone().sub(a).normalize());
  for(const tri of triangles){
    for(const point of [a,b]){tri.closestPointToPoint(point,out);nearest=Math.min(nearest,point.distanceTo(out));}
    for(const [u,v]of [[tri.a,tri.b],[tri.b,tri.c],[tri.c,tri.a]])nearest=Math.min(nearest,segmentDistance(c.a,c.b,vec(u),vec(v)));
    if(length>1e-9&&axis.intersectTriangle(tri.a,tri.b,tri.c,false,out)&&a.distanceTo(out)<=length+1e-9){nearest=0;crossings.push(Math.min(1,a.distanceTo(out)/length));}
  }
  let depth=c.r-nearest;
  // Also catch an axis wholly buried in a closed prop. Surface distance alone
  // would miss a head completely inside a wardrobe. Three skew rays avoid
  // treating an open fabric panel as an enclosing solid; shared-edge hits count once.
  crossings.sort((a,b)=>a-b);
  const probes=[0,.5,1,...crossings.slice(1).map((v,i)=>(v+crossings[i])/2)];
  for(const t of probes){
    origin.set(...mixPoint(c.a,c.b,t));let votes=0,insideDistance=Infinity;
    for(const tri of triangles){tri.closestPointToPoint(origin,out);insideDistance=Math.min(insideDistance,origin.distanceTo(out));}
    for(const direction of [S.v3(1,.173,.291),S.v3(.237,1,.319),S.v3(.193,.271,1)]){
      const ray=new THREE.Ray(origin.clone(),direction.normalize()),hits:number[]=[];
      for(const tri of triangles)if(ray.intersectTriangle(tri.a,tri.b,tri.c,false,out))hits.push(origin.distanceTo(out));
      hits.sort((a,b)=>a-b);const unique=hits.filter((v,i)=>i===0||v-hits[i-1]>1e-6);
      if(unique.length%2===1)votes++;
    }
    if(votes>=2)depth=Math.max(depth,c.r+insideDistance);
  }
  return depth;
}

/** Numerical regression cases for the audit's failure boundary and enclosed solids. */
function auditRegressions(): void {
  const close=(label:string,a:number,b:number)=>{if(Math.abs(a-b)>1e-6)throw Error(`collision regression ${label}: ${a}, expected ${b}`);};
  close('crossed axes',segmentDistance([-1,0,0],[1,0,0],[0,-1,0],[0,1,0]),0);
  close('parallel axes',segmentDistance([0,0,0],[2,0,0],[.5,.4,0],[1.5,.4,0]),.4);
  close('degenerate axes',segmentDistance([0,0,0],[0,0,0],[0,1,0],[0,2,0]),1);
  const box:Box={c:[0,0,0],h:[1,1,1],t:0,cant:0};
  const cap:Capsule={name:'test',a:[1.08,0,0],b:[1.08,0,0],r:.1};
  close('two centimetre boundary',capsuleBox(cap,box),.02);
  const prop:Prop={id:'audit-regression',position:[0,0,0],size:[2,2,2],shape:'packed-board'};
  const triangles=meshTriangles(prop,new Shaper([prop],1))!;
  close('mesh two centimetre boundary',capsuleMesh(cap,triangles),.02);
  close('wholly enclosed head',capsuleMesh({...cap,a:[0,0,0],b:[0,0,0]},triangles),1.1);
  close('axis passes through solid',capsuleMesh({...cap,a:[-2,0,0],b:[2,0,0]},triangles),1.1);
  console.log('collision geometry regression cases: all passed');
}
auditRegressions();

/** Authored support contacts, separate from hand holds. A seated person's
 * own seat/back and the roof they sit on are intentional contact surfaces.
 * These declarations never suppress collisions with another figure. */
function supports(moment: string, figure: string, prop: string): boolean {
  const chairs: Record<string,string>={olive:'theo',pink:'remi',stripes:'kemi',green:'mei',mustard:'dev',violet:'tamsin',yellow:'jules'};
  if((moment==='g1'||moment==='g2') && chairs[figure] && new RegExp(`^chair-${chairs[figure]}-(seat|back)$`).test(prop))return true;
  const declared: Record<string,RegExp>={
    'm1/pink':/^step-(7|8)$/,
    'm7/teal':/^sofa-seat$/, 'm7/green':/^sofa-seat$/, 'm7/mustard':/^sofa-seat$/,
    'm10/grey':/^roof-main-\d+-0$/, 'm10a/grey':/^roof-main-\d+-0$/,
    'm11/grey':/^roof-east-3-0$/,
    'm13/sky':/^estate-floor$/,
  };
  return declared[`${moment}/${figure}`]?.test(prop)??false;
}

// ---------------------------------------------------------------- the ground under a foot

/**
 * The highest floor or prop top under a point: a room's floor, a stair or anything walked on (Prop.walk) the sole may
 * be sunk into by up to SUNK, or the top of anything else it rests on or is just in (a mat, a tailgate, a roof).
 */
const SUNK = 0.5;
function groundUnder(m: Moment, p: Vec): { y: number; what: string } {
  let best = -Infinity;
  let what = "nothing (ground 0)";
  for (const r of m.rooms) {
    const y = r.y ?? 0;
    if (p[0] < r.min[0] || p[0] > r.max[0] || p[2] < r.min[1] || p[2] > r.max[1]) continue;
    if ((r.floorHoles ?? []).some(([x0, z0, x1, z1]) => p[0] > x0 && p[0] < x1 && p[2] > z0 && p[2] < z1)) continue;
    if (y <= p[1] + SUNK && y > best) [best, what] = [y, `floor of ${r.id}`];
  }
  for (const q of m.props) {
    if (q.body || q.hit || q.decal) continue;
    const b = boxOf(q);
    const top = b.c[1] + b.h[1];
    const bottom = b.c[1] - b.h[1];
    if (top <= best || bottom > p[1] + 0.01 || top > p[1] + (q.walk ? SUNK : 0.05)) continue;
    if (pointBox([p[0], b.c[1], p[2]], b) > 1e-9) continue;
    [best, what] = [top, q.id];
  }
  return best === -Infinity ? { y: 0, what } : { y: best, what };
}

// ---------------------------------------------------------------- the moments

interface Row { moment: string; text: string }
const unreachable: Row[] = [];
const badContacts: Row[] = [];
const meant: Row[] = [];
const feet: Row[] = [];
const selfIntersections: Row[] = [];
const bodyIntersections: Row[] = [];
const intersection = (moment: string,text: string): void => {fail(`${moment} INTERSECTION ${text}`);bodyIntersections.push({moment,text});};
let hands = 0;
let contacts = 0;

const moments: Moment[] = game.chapters.flatMap((c: { items: unknown[] }) => c.items.filter((it) => T.built(it as never)) as Moment[]);
const t0 = Date.now();
for (const m of moments) {
  if (ONLY.length && !ONLY.includes(m.id)) continue;
  console.log(`\n== ${m.id}: ${m.item ?? ""}`);
  const posed = new Map<string, Posed>();
  for (const f of m.figures) {
    const p = pose(m, f);
    if (p) posed.set(f.id, p);
  }
  // Surfaces a hand can touch: every prop drawn as itself (a mannequin draws its own hands and sleeves instead of
  // the body props; a touch area is not drawn).
  const surfaces = m.props.filter((q) => !q.body && !q.hit && !q.decal).map((q) => ({ prop: q, box: boxOf(q) }));
  // Declared contacts, by hand: "figure/side/part".
  const declared = new Set<string>();
  for (const q of m.props) for (const g of q.heldBy ?? []) declared.add(`${g.figure}/${g.side ?? ""}/${g.part ?? "hand"}`);

  // 1 and 3: every hand target.
  for (const p of posed.values()) {
    p.arms.forEach((a, i) => {
      if (!a.target) return;
      hands++;
      const [bad, msg] = p.reach[i];
      const name = `${m.id} ${p.figure.id} ${a.side} hand`;
      if (bad) {
        fail(`${name}: ${msg}`);
        unreachable.push({ moment: m.id, text: `${p.figure.id} ${a.side}: ${msg}` });
      } else ok(`${name}: ${msg}`);
      const near = surfaces.map((s) => ({ id: s.prop.id, d: blobBox(a.hand, s.box) })).sort((x, y) => x.d - y.d);
      const top = near[0];
      if (NEAR) note(`${name} nearest: ${near.slice(0, 4).map((n) => `${n.id} ${cm(n.d)}`).join(", ")}`);
      if (!declared.has(`${p.figure.id}/${a.side}/hand`) && top && top.d > TOUCH && top.d <= MEANT) {
        note(`${name}: nearest prop ${top.id} ${cm(top.d)} off (probably meant to touch)`);
        meant.push({ moment: m.id, text: `${p.figure.id} ${a.side} hand (${a.from}): ${top.id} ${cm(top.d)}` });
      }
    });
  }

  // 2: declared contacts.
  for (const q of m.props) {
    for (const g of q.heldBy ?? []) {
      contacts++;
      const part = g.part ?? "hand";
      const who = posed.get(g.figure);
      const name = `${m.id} ${g.figure} ${g.side ? g.side + " " : ""}${part} on ${q.id}`;
      if (!who || (part !== "head" && !g.side)) {
        fail(`${name}: ${!who ? "no such posed figure in this moment" : "a hand or elbow needs its side"}`);
        badContacts.push({ moment: m.id, text: `${name}: not checkable` });
        continue;
      }
      const arm = g.side ? who.arms[g.side === "left" ? 0 : 1] : null;
      const blob = part === "head" ? who.head : part === "elbow" ? arm!.elbowBlob : arm!.hand;
      let d: number;
      let onto: string;
      if (q.body && q.body !== true && q.body.part !== "foot" && posed.has(q.body.figure)) {
        // The body part this prop stands for, where its figure draws it.
        const o = posed.get(q.body.figure)!;
        const oa = o.arms[q.body.side === "left" ? 0 : 1];
        d = blobBlob(blob, q.body.part === "elbow" ? oa.elbowBlob : oa.hand);
        onto = `${q.body.figure}'s ${q.body.side} ${q.body.part} as drawn`;
      } else {
        d = blobBox(blob, boxOf(q));
        onto = "the prop";
      }
      const msg = `${name}: ${cm(Math.max(0, d))} from ${onto}${d < 0 ? ` (${cm(-d)} into it)` : ""}`;
      if (d > TOUCH) {
        fail(msg);
        badContacts.push({ moment: m.id, text: msg.slice(m.id.length + 1) });
      } else ok(msg);
    }
  }

  // Conservative inscribed torso capsules against other people's forearms. Sampling
  // avoids treating an empty corner of a garment box as solid; hands are excluded
  // because several scenes intentionally have hand-to-body contact.
  const mix = (a: Vec, b: Vec, t: number): Vec => a.map((v,i)=>v+(b[i]-v)*t) as Vec;
  for (const a of posed.values()) for (const b of posed.values()) {
    if (a === b) continue;
    for (const arm of a.arms) {
      let gap = Infinity;
      for (let t=0;t<=1;t+=.1) for(let u=.1;u<=.9;u+=.1)
        gap = Math.min(gap, dist(mix(arm.elbow,arm.wrist,t),mix(b.torso.a,b.torso.b,u)));
      if (gap < b.torso.r + .025) {
        const text = `${a.figure.id} ${arm.side} forearm crosses ${b.figure.id}'s torso proxy (${cm(gap)} between axes)`;
        fail(`${m.id} ${text}`); selfIntersections.push({moment:m.id,text});
      }
    }
  }

  // 5: conservative self-intersection probes, including arms without hand targets.
  // 6: whole-body capsule audit. Explicitly held props are intentional contact.
  const bodies: {figure:Figure;capsules:Capsule[]}[]=[...posed.values()];
  for(const figure of m.figures){const face=game.faces.find(f=>f.id===figure.face);if(face?.cat)bodies.push({figure,capsules:catCapsules(figure,face)});}
  const shaper=new Shaper(m.props,1), meshes=new Map<Prop,import('three').Triangle[]|null>();
  for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++) {
    const a=bodies[i],b=bodies[j];
    for(const ac of a.capsules)for(const bc of b.capsules){
      const depth=ac.r+bc.r-segmentDistance(ac.a,ac.b,bc.a,bc.b);
      if(depth>.0200001)intersection(m.id,`${a.figure.id}/${ac.name} against ${b.figure.id}/${bc.name}: ${cm(depth)}`);
    }
  }
  for(const body of bodies)for(const q of m.props){
    // The open book is one held object, split into cover, pages and binding.
    if(m.id==='m6'&&body.figure.id==='yellow'&&q.id.startsWith('sketchbook-'))continue;
    if(q.body||q.hit||q.decal||q.solid===false||q.covered||q.heldBy?.some(g=>g.figure===body.figure.id)||supports(m.id,body.figure.id,q.id))continue;
    for(const cap of body.capsules){let depth=capsuleBox(cap,boxOf(q));if(depth<=.02)continue;
      if(!meshes.has(q))meshes.set(q,meshTriangles(q,shaper));const triangles=meshes.get(q)!;
      if(triangles)depth=capsuleMesh(cap,triangles);
      if(depth>.0200001)intersection(m.id,`${body.figure.id}/${cap.name} against prop ${q.id}: ${cm(depth)}`);
    }
  }
  for (const p of posed.values()) for (const text of p.selfIntersections) {
    fail(`${m.id} ${text}`);
    selfIntersections.push({ moment: m.id, text });
  }

  // 4: feet.
  for (const p of posed.values()) {
    p.supportMiss.forEach((miss, i) => {
      if (miss !== null && miss > FEET_TOL) {
        const text = `${p.figure.id} ${SIDE[i]} foot support unreachable by ${cm(miss)}`;
        fail(`${m.id} ${text}`); feet.push({ moment: m.id, text });
      }
    });
    p.soles.forEach((s, i) => {
      if (!s) return;
      const g = groundUnder(m, s);
      const gap = s[1] - g.y;
      const msg = `${m.id} ${p.figure.id} ${SIDE[i]} foot: ${gap >= 0 ? `${cm(gap)} above` : `${cm(-gap)} into`} ${g.what} (sole ${f2(s[1])}, under it ${f2(g.y)})`;
      if (Math.abs(gap) > FEET_TOL) {
        fail(msg);
        feet.push({ moment: m.id, text: msg.slice(m.id.length + 1) });
      } else if (Math.abs(gap) > 0.002) note(msg);
    });
  }
}

// ---------------------------------------------------------------- the lists

const list = (title: string, rows: Row[]): void => {
  console.log(`\n${title}: ${rows.length}`);
  let last = "";
  for (const r of rows) {
    if (r.moment !== last) console.log(`  ${(last = r.moment)}`);
    console.log(`    ${r.text}`);
  }
};
list("Body intersection probes", selfIntersections);
list("Body/prop capsule intersections (over 2 cm)", bodyIntersections);
list("Unreachable hands", unreachable);
list("Declared contacts that fail", badContacts);
list("Probably meant to touch (3 to 25 cm, undeclared)", meant);
list("Feet off the floor or into it (over 1 cm)", feet);
console.log(`\n${hands} hand targets, ${contacts} declared contacts, in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
if (failures) {
  console.log(`${failures} failed`);
  process.exit(1);
} else console.log("all passed");
