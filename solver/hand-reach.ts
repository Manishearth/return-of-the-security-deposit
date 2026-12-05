// Run: node --experimental-strip-types solver/hand-reach.ts
// Independent length and endpoint invariants, including pole degeneracies and unreachable targets.
import { register } from 'node:module';
import assert from 'node:assert/strict';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n) {try{return await n(s,c)}catch(e){if (/^\\.{1,2}\\//.test(s)&&! /\\.[cm]?[jt]s$/.test(s)) return n(s+'.ts',c);throw e}}`));
const {solveHand,v3,BUILDS,poseOf,joints,handShape,toLocal}=await import('../src/viewer/skeleton.ts');
const {deposit}=await import('../src/game/deposit.ts');
const {built}=await import('../src/game/types.ts');
let count=0;
for(const upper of [.22,.34])for(const fore of [.2,.3])for(const offset of [.04,.06])for(const direction of [v3(1,0,0),v3(0,0,1),v3(0,-1,0),v3(1,2,3).normalize()])for(const distance of [0,.001,.02,.1,.3,.5,.8])for(const pole of [direction,v3(),v3(0,-1,0)]){
 const start=v3(.1,.8,-.2),target=start.clone().addScaledVector(direction,distance);
 const r=solveHand(start,target,upper,fore,offset,pole);
 assert.ok(Math.abs(start.distanceTo(r.elbow)-upper)<1e-9,'upper arm length');
 assert.ok(Math.abs(r.elbow.distanceTo(r.wrist)-fore)<1e-9,'forearm length');
 assert.ok(Math.abs(r.wrist.distanceTo(r.contact)-offset)<1e-9,'hand offset');
 const expected=Math.max(0,distance-upper-fore-offset,Math.abs(upper-fore-offset)-distance);
 assert.ok(Math.abs(r.shortfall-expected)<.0011,'reported unreachable distance');
 if(distance>Math.abs(upper-fore-offset)+.002 && distance<upper+fore+offset-.002)assert.ok(r.shortfall<1e-9,'reachable endpoint');
 count++;
}
const unreachable=[];
for(const chapter of deposit.chapters)for(const m of chapter.items)if(built(m))for(const f of m.figures){
 const face=deposit.faces.find(face=>face.id===f.face);if(!face||face.cat)continue;
 const b=BUILDS[face.id],p=poseOf(f),J=joints(face.height-b.top,b,p,f);
 for(let i=0;i<2;i++)if(p.reach[i]&&p.kind!=='lie'){
  const miss=handShape(J,b,p,i).palm.c.distanceTo(toLocal(f,p.reach[i]));
  assert.ok(Math.abs(miss-J.reachMiss[i])<1e-9,'rendered hand and reported miss agree after enlargement');
  if(miss>.01)unreachable.push({moment:m.id,figure:f.id,side:i?'right':'left',shortfallMetres:+miss.toFixed(6)});
 }
}
console.log(`${count} solve invariants passed; rendered hand centres agree with reports.`);
console.log(JSON.stringify(unreachable,null,2));
