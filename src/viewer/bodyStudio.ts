import * as THREE from 'three';
import { deposit } from '../game/deposit';
import type { Figure } from '../game/types';
import { buildMannequin } from './mannequin';
import { buildRiggedFigure } from './rigged';
import { plainCard } from './figures';
import { BUILDS, joints, poseOf } from './skeleton';
import { BODY_STUDIES, bodyStudy, type BodyStudy } from './poses/studies';
import type { HandShape, Pose } from './poses/model';

const element = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const selectFigure = element<HTMLSelectElement>('figure'), selectStudy = element<HTMLSelectElement>('study');
const controls = ['turn', 'lower', 'upper', 'neck', 'shrug'].map(id => element<HTMLInputElement>(id));
const [turn, lower, upper, neck, shrug] = controls;
const left = element<HTMLSelectElement>('left'), right = element<HTMLSelectElement>('right');
for (const face of deposit.faces.filter(f => !f.cat)) selectFigure.add(new Option(face.id, face.id));
for (const name of BODY_STUDIES) selectStudy.add(new Option(name, name));
for (const shape of ['relaxed','open','point','fist','grip','pinch','cup','edge','glass','alarm']) for (const select of [left,right]) select.add(new Option(shape,shape));
selectFigure.value = 'rust';
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);renderer.shadowMap.enabled = true;renderer.shadowMap.type = THREE.PCFSoftShadowMap;
element('viewport').append(renderer.domElement);
const scene = new THREE.Scene();scene.background = new THREE.Color('#f5f2eb');
scene.add(new THREE.HemisphereLight('#fff8e8','#716353',2));
const light = new THREE.DirectionalLight('#fff5df',3);light.position.set(3,6,4);light.castShadow=true;light.shadow.mapSize.set(1024,1024);scene.add(light);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(8,8),new THREE.MeshStandardMaterial({color:'#e5e0d6',roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-.001;floor.receiveShadow=true;scene.add(floor);
const camera = new THREE.OrthographicCamera(-1.2,1.2,1.2,-1.2,.01,30);
let group: THREE.Group | undefined, supports: THREE.Group | undefined;
let pose: Pose;
let figure: Figure;
let width = 720, height = 600;
function render() {
  camera.left=-1.2*width/height;camera.right=1.2*width/height;camera.updateProjectionMatrix();
  const angle=Number(turn.value)*Math.PI/180;camera.position.set(Math.sin(angle)*3,1.5,Math.cos(angle)*3);camera.lookAt(0,.95,0);renderer.render(scene,camera);
}
function dispose(group?: THREE.Group, ownMaterials = false) {
  if (!group) return;scene.remove(group);group.traverse(object=>{if(object instanceof THREE.Mesh){object.geometry.dispose();if (ownMaterials) for (const material of Array.isArray(object.material) ? object.material : [object.material]) material.dispose();}});
}
function rebuild() {
  dispose(group);dispose(supports, true);
  const face=deposit.faces.find(f=>f.id===selectFigure.value)!;
  figure={id:face.id,face:face.id,position:[0,0,0],facing:180};
  const legacy = new URLSearchParams(location.search).get('fig')?.split(',').some(s => s === 'mii' || s === 'old');
  group=(legacy ? buildMannequin : buildRiggedFigure)(figure,face,plainCard,pose);group.traverse(o=>{if(o instanceof THREE.Mesh)o.castShadow=true});scene.add(group);
  supports=new THREE.Group();scene.add(supports);
  const box=(at: THREE.Vector3,size: THREE.Vector3,color:string)=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size.toArray()),new THREE.MeshStandardMaterial({color,roughness:1}));mesh.position.copy(at);mesh.castShadow=true;mesh.receiveShadow=true;supports!.add(mesh)};
  if(pose.seat!==undefined){box(new THREE.Vector3(0,pose.seat-.025,.02),new THREE.Vector3(.65,.05,.55),'#8a7560');for(const x of [-.26,.26])for(const z of [-.2,.24])box(new THREE.Vector3(x,pose.seat/2,z),new THREE.Vector3(.035,pose.seat,.035),'#8a7560')}
  if(selectStudy.value==='step'){const at=pose.feet![0]!.at;box(new THREE.Vector3(at[0],at[1]/2,at[2]),new THREE.Vector3(.5,at[1],.48),'#a99b84')}
  const b=BUILDS[face.id],J=joints(face.height-b.top,b,pose,figure);
  if(selectStudy.value==='strain'&&pose.reach[0]&&pose.reach[1]){const a=new THREE.Vector3(...pose.reach[0]),b=new THREE.Vector3(...pose.reach[1]);box(a.clone().lerp(b,.5),new THREE.Vector3(a.distanceTo(b)+.12,.055,.055),'#5e7480')}
  let triangles=0;group.traverse(o=>{if(o instanceof THREE.Mesh&&o.userData.triangles)triangles=o.userData.triangles;});
  element('status').textContent=`${triangles} triangles\nHand miss: ${J.reachMiss.map(v=>v===null?'—':(v*100).toFixed(1)+' cm').join(' / ')}\nFoot miss: ${J.footMiss.map(v=>v===null?'—':(v*100).toFixed(1)+' cm').join(' / ')}\nPelvis drop: ${(J.pelvisDrop*100).toFixed(1)} cm`;
  render();return {triangles,handMiss:J.reachMiss,footMiss:J.footMiss,pelvisDrop:J.pelvisDrop};
}
function reset() {
  const face=deposit.faces.find(f=>f.id===selectFigure.value)!;
  figure={id:face.id,face:face.id,position:[0,0,0],facing:180};pose=bodyStudy(selectStudy.value as BodyStudy,figure,face);
  lower.value=String(pose.spine?.[0].bend??0);upper.value=String(pose.spine?.[1].bend??0);neck.value=String(pose.neck?.bend??0);shrug.value=String(pose.shoulders?.[0]??0);
  left.value=pose.handShape?.[0]??'relaxed';right.value=pose.handShape?.[1]??'relaxed';return rebuild();
}
function edit() {
  pose.spine=[{...pose.spine?.[0],bend:Number(lower.value)},{...pose.spine?.[1],bend:Number(upper.value)}];
  pose.neck={...pose.neck,bend:Number(neck.value)};pose.shoulders=[Number(shrug.value),Number(shrug.value)];pose.handShape=[left.value as HandShape,right.value as HandShape];rebuild();
}
selectFigure.onchange=selectStudy.onchange=element('reset').onclick=reset;
turn.oninput=render;for(const input of [lower,upper,neck,shrug,left,right])input.oninput=edit;
function resize(){width=element('viewport').clientWidth;height=Math.max(500,Math.min(800,window.innerHeight-100));renderer.setSize(width,height);render()}
window.addEventListener('resize',resize);reset();resize();
// Small inspection API also used by the reproducible headless contact sheets.
Object.assign(window,{bodyStudio:{
  show(color:string,study:BodyStudy,angle=25){selectFigure.value=color;selectStudy.value=study;turn.value=String(angle);return reset()},
  snapshot(w=320,h=380){const saved=[width,height];width=w;height=h;renderer.setSize(w,h);render();const png=renderer.domElement.toDataURL('image/png');[width,height]=saved;renderer.setSize(width,height);render();return png},
  // Default pose makes triangle comparisons with the game independent of the studies.
  defaultPose(){pose=poseOf(figure);return rebuild()},
}});
