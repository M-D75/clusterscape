import {BoxGeometry,BufferGeometry,CylinderGeometry} from 'three';
import {paintedGeometry} from './SceneryGeometry';
import {capsuleLayout} from '../../../packages/world/capsules';

type Piece=[BufferGeometry,string];
function box(parts:Piece[],x:number,y:number,z:number,w:number,h:number,d:number,tint:string){
 parts.push([new BoxGeometry(w,h,d).translate(x,y,z),tint]);
}

const frame:Piece[]=[];
box(frame,0,.045,0,1.56,.09,1.66,'#52616a');
for(const x of [-.72,.72]){
 for(const z of [-.73,.73]){
   box(frame,x,.45,z,.055,.82,.055,'#798a95');
   box(frame,x,.10,z,.12,.12,.12,'#384751');
 }
 box(frame,x,.86,0,.055,.065,1.62,'#aeb4af');
}
for(const z of [-.79,0,.79])box(frame,0,.86,z,1.51,.05,.038,'#8396a0');
const shelter=paintedGeometry(frame);
const roof=new BoxGeometry(1.54,.034,1.62);
const pod:Piece[]=[];
box(pod,0,0,0,.29,.12,.21,'#856344');
box(pod,0,.087,0,.24,.085,.19,'#c79d62');
box(pod,0,.092,.098,.17,.059,.012,'#475660');
for(const x of [-.096,.096])for(const z of [-.098,.098]){
 pod.push([new CylinderGeometry(.044,.044,.035,8).rotateX(Math.PI/2).translate(x,-.047,z),'#27353e']);
}
box(pod,0,.036,.109,.23,.023,.012,'#ffe0a2');
const capsule=paintedGeometry(pod);
const signParts:Piece[]=[];
for(const x of [-.54,.54])box(signParts,x,.58,-1,.082,1.14,.085,'#c29c64');
box(signParts,0,1.14,-1,1.42,.34,.12,'#805e37');
box(signParts,0,1.31,-1,1.49,.045,.16,'#ffe0a2');
const raisedSign=paintedGeometry(signParts);
const cargo=new BoxGeometry(.46,.19,.28);
export function WaitingCapsules({jobs,selected=false}:{jobs:number;selected?:boolean}){
 const {positions,bundled}=capsuleLayout(jobs);
 return <group>
  <mesh geometry={shelter}><meshStandardMaterial vertexColors roughness={.71}/></mesh>
  <mesh geometry={roof} position={[0,.888,0]}><meshStandardMaterial color="#9cd4d8" transparent opacity={.22} depthWrite={false} roughness={.36}/></mesh>
  <mesh position={[0,.10,-.82]}><boxGeometry args={[1.42,.032,.018]}/><meshBasicMaterial color={selected?'#fff0c2':'#bc9468'}/></mesh>
  {jobs>0&&<mesh name="raised-queue-sign" geometry={raisedSign}><meshStandardMaterial vertexColors/></mesh>}
  {positions.map((position,i)=><mesh key={i} position={position} rotation={[0,.2*Math.sin(i*2),0]} geometry={capsule}><meshStandardMaterial vertexColors/></mesh>)}
  {bundled>0&&<group position={[.39,.19,.59]}><mesh geometry={cargo}><meshStandardMaterial color="#ac7944"/></mesh><mesh position={[0,.103,0]}><boxGeometry args={[.36,.018,.05]}/><meshBasicMaterial color="#ffc77b"/></mesh></group>}
 </group>;
}
