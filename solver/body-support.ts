// CLI: node --experimental-strip-types solver/body-support.ts
import { register } from 'node:module';
import assert from 'node:assert/strict';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n) {try{return await n(s,c)}catch(e){if (/^\\.{1,2}\\//.test(s)&&! /\\.[cm]?[jt]s$/.test(s)) return n(s+'.ts',c);throw e}}`));
const S = await import('../src/viewer/skeleton.ts');
const {deposit} = await import('../src/game/deposit.ts');
const THREE = await import('three');
const shoeVertices = new THREE.SphereGeometry(1,9,7,-Math.PI/2).attributes.position;
const {BODY_STUDIES,bodyStudy} = await import('../src/viewer/poses/studies.ts');
let checks=0;
const near=(a:number,b:number,label:string)=>assert.ok(Math.abs(a-b)<1e-6,`${label}: ${a} != ${b}`);
for(const color of ['rust','olive','grey']) {
 const face=deposit.faces.find(f=>f.id===color)!,b=S.BUILDS[color],H=face.height-b.top;
 const f={id:color,face:color,position:[0,0,0] as [number,number,number],facing:180};
 for(const name of BODY_STUDIES){
  const p=bodyStudy(name,f,face),J=S.joints(H,b,p,f),leg=(H*.49-.07)/2;
  near(J.pelvis.distanceTo(J.waist),J.spineLength*.45,`${color}/${name} lower spine`);
  near(J.waist.distanceTo(J.neck),J.spineLength*.55,`${color}/${name} upper spine`);
  assert.ok(S.spineSection(J,1).c.distanceTo(J.neck)<1e-9,'torso loft meets neck');
  for(let i=0;i<2;i++){
   near(J.hip[i].distanceTo(J.knee[i]),leg,`${color}/${name} thigh`);
   near(J.knee[i].distanceTo(J.ankle[i]),leg,`${color}/${name} shin`);
   assert.ok((J.footMiss[i]??0)<.001,`${color}/${name} unreachable foot ${J.footMiss[i]}`);
   assert.ok((J.reachMiss[i]??0)<.001,`${color}/${name} unreachable hand ${J.reachMiss[i]}`);
   const foot=p.feet?.[i] ?? (p.kneel ? {at:[0,0,0] as [number,number,number],normal:[0,1,0] as [number,number,number]} : null);if(foot){const normal=S.v3(...(foot.normal??[0,1,0])).normalize();
    const gap=J.ankle[i].clone().sub(S.v3(...foot.at)).dot(normal)+S.shoeSupport(J.u,b,J.toe[i],J.instep[i],normal);
    near(gap,0,`${color}/${name} sole on support`);
    const shoe=S.shoeOf(J,b,i);let lowest=Infinity;
    for(let k=0;k<shoeVertices.count;k++){
      const q=new THREE.Vector3().fromBufferAttribute(shoeVertices,k);S.shoeWarp(q);
      const v=shoe.c.clone().addScaledVector(shoe.x,q.x*shoe.r.x).addScaledVector(shoe.up,q.y*shoe.r.y).addScaledVector(shoe.f,q.z*shoe.r.z);
      lowest=Math.min(lowest,v.sub(S.v3(...foot.at)).dot(normal));
    }
    assert.ok(lowest>-.00001&&lowest<.004,`${color}/${name} rendered shoe on support: ${lowest}`);
   }
   if(p.seat!==undefined){const radius=J.thighR*S.legScale(face.cues)*(1+.15*S.heft(b));
    near(J.hip[i].y-radius,p.seat,`${color}/${name} thigh rests on seat`);
    assert.ok(J.knee[i].y>=p.seat+radius*.8-1e-6,`${color}/${name} thigh crosses seat`);
   }
  }
  if(p.kneel){
    const shinR=.18*J.u*b.bulk*S.legScale(face.cues),thighR=J.thighR*S.legScale(face.cues)*(1+.15*S.heft(b));
    for(let i=0;i<2;i++){
      assert.ok(J.knee[i].y>=thighR*.8-1e-6,'clothed knee clears floor');
      assert.ok(J.ankle[i].y>=shinR*(S.legScale(face.cues)>1?1:.72)-1e-6,'clothed shin cuff clears floor');
    }
  }
  checks++;
 }
 // Separate shoulder lift and neck turn leave the feet and lower spine unchanged.
 const neutral = bodyStudy('sit',f,face),baseJ=S.joints(H,b,neutral,f);
 const lifted=S.joints(H,b,{...neutral,shoulders:[.05,-.03],neck:{side:20,twist:35}},f);
 near(lifted.shoulder[0].clone().sub(baseJ.shoulder[0]).dot(baseJ.chestUp),.05,'left shrug');
 near(lifted.shoulder[1].clone().sub(baseJ.shoulder[1]).dot(baseJ.chestUp),-.03,'right shoulder drop');
 assert.ok(lifted.pelvis.distanceTo(baseJ.pelvis)<1e-9);
 assert.ok(lifted.head.elements.some((v,i)=>Math.abs(v-baseJ.head.elements[i])>.01),'neck steers head');
 // A seat beyond shin reach preserves thigh clearance and reports the unsupported feet.
 const high = bodyStudy('sit',f,face);high.seat! += .3;
 const highJ=S.joints(H,b,high,f),radius=highJ.thighR*S.legScale(face.cues)*(1+.15*S.heft(b));
 assert.ok(highJ.footMiss.every(m=>m!==null&&m>.1),'high seat reports hanging feet');
 for(const kn of highJ.knee)assert.ok(kn.y>=high.seat!+radius*.8-1e-6,'high seat thigh clearance');
 // Lateral reaches cannot be repaired by collapsing the pelvis.
 const p=bodyStudy('sit',f,face);p.kind='stand';p.seat=undefined;p.feet![0]!.at=[5,0,0];
 const bad=S.joints(H,b,p,f);assert.ok(bad.footMiss[0]!>3);assert.ok(bad.pelvis.y>H*.35);
 // On a bank, sole vertices stay above the sloped support, including heel lifts.
 for(const slope of [-25,0,25])for(const pitch of [0,25,45]){
  const p=bodyStudy('tiptoe',f,face),n=S.v3(0,1,Math.tan(slope*Math.PI/180)).normalize();
  p.feet!.forEach(foot=>{foot!.normal=n.toArray();foot!.pitch=pitch});const J=S.joints(H,b,p,f);
  for(let i=0;i<2;i++){assert.ok(J.footMiss[i]!<.001);const gap=J.ankle[i].clone().sub(S.v3(...p.feet![i]!.at)).dot(n)+S.shoeSupport(J.u,b,J.toe[i],J.instep[i],n);near(gap,0,'slope support');}
  checks++;
 }
}
console.log(`${checks} body studies and slope cases passed across broad, slight and child builds.`);
