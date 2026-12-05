import * as THREE from "three";
import {v3,seg,barePart,part,type ShapeInput,type Part} from "./model";
type V=[number,number,number];
type G=THREE.BufferGeometry;
/** A continuous, rounded cloth volume. Parallel-transported frames avoid flips
 * as a hanging strip turns onto the floor. Sag is downward in model space.
 * The long skin is bare; end caps retain ink. Normals are continuous at every
 * sampled station, so longitudinal subdivisions never become drawn slats.
 * Public for reuse by other shapes; it does not fit/rescale or mutate input. */
export function softRibbon(s: ShapeInput, points: V[], width: number, thickness: number,
  color = s.color, options: { sag?: number; steps?: number; side?: V; taper?: number } = {}): Part[] {
  const curve=new THREE.CatmullRomCurve3(points.map(p=>v3(...p)),false,'centripetal');
  const steps=seg(s,options.steps??14,6), sides=seg(s,12,8);
  const pos:number[]=[], normals:number[]=[], indices:number[]=[];
  const centres:THREE.Vector3[]=[], tangents:THREE.Vector3[]=[];
  for(let j=0;j<=steps;j++){const t=j/steps,p=curve.getPoint(t);p.y-=(options.sag??0)*4*t*(1-t);centres.push(p);}
  for(let j=0;j<=steps;j++)tangents.push(centres[Math.min(steps,j+1)].clone().sub(centres[Math.max(0,j-1)]).normalize());
  let side=v3(...(options.side??[1,0,0]));side.addScaledVector(tangents[0],-side.dot(tangents[0])).normalize();
  if(side.lengthSq()<.5)side=v3(0,0,1).cross(tangents[0]).normalize();
  for(let j=0;j<=steps;j++){
    const t=j/steps,tangent=tangents[j];
    if(j)side.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(tangents[j-1],tangent));
    side.addScaledVector(tangent,-side.dot(tangent)).normalize();
    const up=tangent.clone().cross(side).normalize();
    const w=width/2*(1-(options.taper??0)*t),h=thickness/2;
    for(let i=0;i<=sides;i++){
      const a=i/sides*Math.PI*2,c=Math.cos(a),sn=Math.sin(a);
      // Superellipse n=3: broad soft faces and rounded corners, not a slab.
      const x=Math.sign(c)*Math.pow(Math.abs(c),2/3)*w,y=Math.sign(sn)*Math.pow(Math.abs(sn),2/3)*h;
      const p=centres[j].clone().addScaledVector(side,x).addScaledVector(up,y);
      const n=side.clone().multiplyScalar(Math.sign(x)*Math.pow(Math.abs(x/w),2)/w).addScaledVector(up,Math.sign(y)*Math.pow(Math.abs(y/h),2)/h).normalize();
      pos.push(...p.toArray());normals.push(...n.toArray());
    }
  }
  for(let j=0;j<steps;j++)for(let i=0;i<sides;i++){const a=j*(sides+1)+i,b=a+1,c=b+sides+1,e=a+sides+1;indices.push(a,b,c,a,c,e);}
  const skin=new THREE.BufferGeometry();skin.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));skin.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));skin.setIndex(indices);
  const ends: G[]=[];
  for(const j of [0,steps]){
    const p=[...centres[j].toArray(),...pos.slice(j*(sides+1)*3,(j+1)*(sides+1)*3)],idx:number[]=[];
    for(let i=0;i<sides;i++)idx.push(...(j===0?[0,i+2,i+1]:[0,i+1,i+2]));
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();ends.push(g);
  }
  return [barePart(color,skin),part(color,...ends)];
}
