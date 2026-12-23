import {BuildingDetail} from './CampusDetails';
import {cpuFaceRadius,cpuCapacityRim,serviceSpine,turbineHousing,turbineBlades,gpuRack,storagePlatter,detailedStoragePlatter,storageFoot} from './ComputeArchitecture';
import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Line} from '@react-three/drei';
import {CanvasTexture,SRGBColorSpace,Group,BoxGeometry,CylinderGeometry,Sphere,Vector3,type Mesh} from 'three';
import {advanceResourceFill,resourceFill} from './resource-fill';
import type {Snapshot} from '../../../packages/contracts';
import {installedResources,visualCapacity,resourceReading,measuredRatio,cpuMotion,type CapacityRange} from '../../../packages/world/resources';
const box=new BoxGeometry(1,1,1), cylinder=new CylinderGeometry(1,1,1,16);
// Geometry origin at the lower face: scaling Y raises only the fill surface.
const storageVolume=new CylinderGeometry(.34,.34,.145,32).translate(0,.0725,0);
function setStorageFill(mesh:Mesh,ratio:number|null,level:number,count:number){
 const height=Math.max(0,Math.min(1,(ratio??0)*count-level));
 mesh.visible=height>0;
 mesh.scale.y=height;
}
const discBounds=new Sphere(new Vector3(),cpuFaceRadius);
const rimPoints=Array.from({length:65},(_,i):[number,number,number]=>{
 const angle=i*Math.PI/32;
 return [1.14*Math.cos(angle),.07,1.14*Math.sin(angle)];
});
// Shared hatch and question mark for an installed resource with missing telemetry.
let unknownTexture:CanvasTexture|undefined;
function unknownPlaque(){
 if(unknownTexture)return unknownTexture;
 const canvas=document.createElement('canvas');
 canvas.width=256;canvas.height=80;
 const ctx=canvas.getContext('2d')!;
 ctx.fillStyle='#19232c';ctx.fillRect(0,0,256,80);
 ctx.strokeStyle='#677883';ctx.lineWidth=7;
 for(let x=-80;x<256;x+=24){
   ctx.beginPath();ctx.moveTo(x,80);ctx.lineTo(x+65,0);ctx.stroke();
 }
 ctx.fillStyle='#19232c';ctx.fillRect(97,3,62,74);
 ctx.fillStyle='#fff3d8';ctx.textAlign='center';ctx.font='bold 70px sans-serif';ctx.fillText('?',128,65);
 unknownTexture=new CanvasTexture(canvas);
 unknownTexture.colorSpace=SRGBColorSpace;
 return unknownTexture;
}
function Frame({center,width,depth,allocated,reserved,opacity}:{center:[number,number,number];width:number;depth:number;allocated:boolean;reserved:boolean;opacity:number}){if(!allocated&&!reserved)return null;const[x,y,z]=center;return <Line points={[[x-width/2,y,z-depth/2],[x+width/2,y,z-depth/2],[x+width/2,y,z+depth/2],[x-width/2,y,z+depth/2],[x-width/2,y,z-depth/2]]} color={allocated?'#a4f1ca':'#a7bfff'} dashed={!allocated&&reserved} lineWidth={2} transparent opacity={opacity}/>;}
function setMemoryFill(mesh:Mesh,value:number|null){
 mesh.visible=value!==null&&value>0;
 const share=value??0;
 mesh.position.set(0,.02+.52*share,0);
 mesh.scale.set(.18,1.04*share,.18);
}
function setCpuFill(mesh:Mesh,value:number|null){
 mesh.visible=value!==null&&value>0;
 const share=value??0;
 // A sector's area is proportional to its angle, including very small allocations.
 mesh.geometry.boundingSphere=discBounds;
 const positions=mesh.geometry.getAttribute('position');
 const segments=positions.count-2;
 for(let i=0;i<=segments;i++){
   const angle=Math.PI/2+2*Math.PI*share*i/segments;
   positions.setXY(i+1,cpuFaceRadius*Math.cos(angle),cpuFaceRadius*Math.sin(angle));
 }
 positions.needsUpdate=true;
}
export function ResourceComplex({s,id,detail,detailed,dim,selected,stale,reducedMotion,onSelect,onResource,ranges,highlight,selectedResource}:{
 s:Snapshot;id:string;detail:number;detailed:boolean;dim:boolean;selected:boolean;stale:boolean;reducedMotion:boolean;
 onSelect:()=>void;onResource:(kind:string)=>void;ranges:Map<string,CapacityRange>;highlight:string;selectedResource:string|null
}){
 const n=s.state.nodes.find(n=>n.id===id)!;
 const r=resourceReading(s,id);
 const rotor=useRef<Group>(null);
 const steam=useRef<Group>(null);
 const motion=cpuMotion(r.cpu.usage,n.status!=='ready'||n.responding===false,stale,reducedMotion);
 const opacity=dim?.16:1;
 const cpuShare=measuredRatio(r.cpu.allocated,r.cpu.capacity);
 const fill=measuredRatio(r.memory.used,r.memory.capacity);
 const storageRatio=measuredRatio(n.localStorage?.usedGiB,n.localStorage?.capacityGiB??0);
 const platters=Math.min(4,Math.ceil((n.localStorage?.capacityGiB??0)/1024));
 const storageVisual=useRef(resourceFill(storageRatio));
 const storageLevels=useRef<(Mesh|null)[]>([]);
 const cpuVisual=useRef(resourceFill(cpuShare));
 const memoryVisual=useRef(resourceFill(fill));
 const cpuCap=useRef<Mesh|null>(null);
 const memoryColumns=useRef<(Mesh|null)[]>([]);
 const phase=useRef(0);
 useFrame((_,delta)=>{
   const immediate=reducedMotion||stale;
   // A stalled frame must not skip the whole visible transition.
   const fillDelta=Math.min(.10,delta);
   if(advanceResourceFill(cpuVisual.current,cpuShare,fillDelta,immediate)&&cpuCap.current) {
     setCpuFill(cpuCap.current,cpuVisual.current.value);
   }
   if(advanceResourceFill(memoryVisual.current,fill,fillDelta,immediate)) {
     for(const mesh of memoryColumns.current) if(mesh)setMemoryFill(mesh,memoryVisual.current.value);
   }
   if(advanceResourceFill(storageVisual.current,storageRatio,fillDelta,immediate)){
     storageLevels.current.forEach((mesh,i)=>{if(mesh)setStorageFill(mesh,storageVisual.current.value,i,platters);});
   }
   if(motion<=0||detail<=0)return;
   phase.current+=Math.min(.05,delta)*motion;
   if(rotor.current)rotor.current.rotation.y=phase.current*3;
   if(steam.current)steam.current.children.forEach((p,i)=>{p.position.y=.84+((phase.current*.32+i/3)%1)*.48;});
 });
 if(n.kind==='access')return <group onClick={e=>{e.stopPropagation();onSelect();}}>{detail>.2&&!dim&&<BuildingDetail kind="access"/>}<mesh geometry={box} position={[0,.28,0]} scale={[1.6,.55,1.2]}><meshStandardMaterial color="#9baeb8" transparent opacity={opacity}/></mesh><mesh geometry={cylinder} position={[0,.66,0]} scale={[.2,.3,.2]}><meshStandardMaterial color="#c1d3dc" transparent opacity={opacity}/></mesh></group>;
 return <group onClick={e=>{e.stopPropagation();onSelect();}}>
 <mesh geometry={box} position={[0,.04,0]} scale={[2.52,.08,2.3]}><meshStandardMaterial color={selected?'#42606e':'#233b48'} transparent opacity={opacity}/></mesh>
 <mesh geometry={serviceSpine}><meshStandardMaterial vertexColors color={highlight?'#8b999e':'white'} transparent={dim} opacity={opacity}/></mesh>
 {selected&&<Line points={[[-1.38,.07,-1.28],[1.38,.07,-1.28],[1.38,.07,1.28],[-1.38,.07,1.28],[-1.38,.07,-1.28]]} color="white" lineWidth={2}/>}
 {installedResources(n).map((resource,_,installed)=>{
   const kind=resource.key,range=ranges.get(kind)!;
   const {count,height}=visualCapacity(resource.value,range);
   const active=kind===highlight || selected&&kind===selectedResource;
   const alpha=opacity*(highlight&&!active?.28:1);
   const coating=<meshStandardMaterial vertexColors transparent={alpha<1} opacity={alpha} emissive={active?'#274655':'black'}/>;
   const cpu=kind==='cpu',memory=kind==='memory',gpu=kind==='gpu',storage=kind==='storage';
   const reading=cpu?r.cpu:memory?r.memory:gpu?r.gpu:null;
   const extra=installed.filter(v=>!['cpu','memory','gpu','storage'].includes(v.key));
   const radius=.62+.22*(height-.68)/.95;
   const x=storage?-.91:cpu?(n.gpus>0?-.31:0):gpu?.91:memory?0:(n.localStorage?.capacityGiB? .80:0)+((extra.indexOf(resource)+.5)/extra.length-.5)*.85;
   const z=storage?.94:memory?-.84:cpu||gpu?.14:1.04;
   const width=storage?.72:memory?count*.49:cpu?2*radius:gpu?.67:.80/extra.length;
   const depth=storage?.72:memory?.53:cpu?2*radius:gpu?1.38:.18;
   const floor=storage?.10:cpu||gpu||memory?.1:.25;
   return <group key={kind} name={JSON.stringify([s.cluster.id,id,kind])} userData={{nodeId:id,resource:kind}}
     position={[x,floor,z]} onClick={e=>{e.stopPropagation();onResource(kind);}}>
     {storage&&<mesh geometry={storageFoot}>{coating}</mesh>}
     {!cpu&&!storage&&<mesh geometry={box} position={[0,.025,0]} scale={[width,.05,depth]}><meshStandardMaterial color={active?'#7bd3c9':'#40555e'} transparent opacity={alpha}/></mesh>}
     {storage&&n.localStorage&&Array.from({length:platters},(_,i)=>{
       return <group key={i} name="ssd-platter" position={[0,.045+i*.24,0]}>
         <mesh name={detailed?'ssd-cover-detailed':'ssd-cover'} geometry={detailed?detailedStoragePlatter:storagePlatter}>{coating}</mesh>
         {storageRatio===null?<mesh name="ssd-unknown" position={[0,.274,.14]} rotation={[-Math.PI/2,0,0]}>
           <planeGeometry args={[.44,.19]}/><meshBasicMaterial map={unknownPlaque()} transparent={alpha<1} opacity={alpha}/>
         </mesh>:<mesh name="ssd-used" geometry={storageVolume} position={[0,.09,0]} ref={mesh=>{
           storageLevels.current[i]=mesh;
           if(mesh)setStorageFill(mesh,reducedMotion||stale?storageRatio:storageVisual.current.value,i,platters);
         }}>
           <meshBasicMaterial color="#63dfcf" transparent={alpha<1} opacity={alpha}/>
         </mesh>}
       </group>;
     })}
     {!cpu&&!gpu&&!storage&&Array.from({length:count},(_,i)=>{
       if(memory)return <group key={i} position={[(i-(count-1)/2)*.49,.06,0]} scale={[1,height,1]}>
         <mesh geometry={cylinder} position={[0,.55,0]} scale={[.21,1.08,.21]}><meshStandardMaterial color="#b79ae9" wireframe={fill===null} transparent opacity={.34*alpha} depthWrite={false}/></mesh>
         {fill!==null&&<mesh geometry={cylinder} name="ram-used-fill" ref={mesh=>{
           memoryColumns.current[i]=mesh;
           if(mesh)setMemoryFill(mesh,reducedMotion||stale?fill:memoryVisual.current.value);
         }}><meshStandardMaterial color="#a775e8" transparent opacity={alpha}/></mesh>}
         {[.045,1.09].map(y=><mesh key={y} geometry={cylinder} position={[0,y,0]} scale={[.23,.08,.23]}><meshStandardMaterial color="#ac9cc4" transparent opacity={alpha}/></mesh>)}
       </group>;

       return <mesh key={i} position={[width*((i+.5)/count-.5),.05+.16*height,0]} scale={[width*.82/count,.32*height,.26]} geometry={box}><meshStandardMaterial color="#9fbca3" transparent opacity={alpha}/></mesh>;
     })}
     {gpu&&<group name="gpu-rack" scale={[1,height,1]}>
       <mesh geometry={gpuRack(n.gpus)}>{coating}</mesh>
       <mesh name="gpu-usage-unknown" position={[0,.385,.56]} rotation={[-Math.PI/2+.24,0,0]}>
         <planeGeometry args={[.58,.18]}/>
         <meshBasicMaterial map={unknownPlaque()} transparent={alpha<1} opacity={alpha}/>
       </mesh>
     </group>}
     {cpu&&<group name="cpu-allocation-disc" scale={[radius,.78+.26*height,radius]}>
       {(active||r.cpu.allocated>0||r.cpu.reserved)&&<Line points={rimPoints}
         color={active?'#e2fffa':r.cpu.allocated>0?'#a4f1ca':'#a7bfff'}
         dashed={!active&&r.cpu.allocated===0&&r.cpu.reserved} lineWidth={2} transparent opacity={alpha}/>}
       <mesh geometry={turbineHousing}>{coating}</mesh>
       <mesh name="cpu-capacity-rim" geometry={cpuCapacityRim(n.cpus)}>{coating}</mesh>
       <group name="cpu-rotor" ref={rotor}><mesh geometry={turbineBlades}>{coating}</mesh></group>
       <mesh name="cpu-allocation-fill" position={[0,.339,0]} rotation={[-Math.PI/2,0,0]} ref={mesh=>{
         cpuCap.current=mesh;
         if(mesh)setCpuFill(mesh,reducedMotion||stale?cpuShare:cpuVisual.current.value);
       }}>
         <circleGeometry args={[cpuFaceRadius,64]}/>
         <meshBasicMaterial color="#a4f1ca" transparent={alpha<1} opacity={alpha}/>
       </mesh>
     </group>}
     {cpu&&r.cpu.usage===null&&<mesh geometry={box} position={[0,.22,radius]} rotation={[0,0,-.6]} scale={[.24,.04,.02]}><meshBasicMaterial color="#f1cd87" transparent opacity={alpha}/></mesh>}
     {cpu&&motion>0&&detail>.6&&!dim&&<group ref={steam}>{[0,1,2].map(i=><mesh key={i} position={[.025*i,.85+i*.15,0]}><sphereGeometry args={[.046+i*.012,6,4]}/><meshBasicMaterial color="#c8d5dc" transparent opacity={alpha*.18} depthWrite={false}/></mesh>)}</group>}
     {!cpu&&reading&&<Frame center={[0,.06,0]} width={width} depth={depth} allocated={reading.allocated>0} reserved={reading.reserved} opacity={alpha}/>}
     {!cpu&&active&&<Line points={[[-width/2,.075,-depth/2],[width/2,.075,-depth/2],[width/2,.075,depth/2],[-width/2,.075,depth/2],[-width/2,.075,-depth/2]]} color="#e2fffa" lineWidth={2}/>}
   </group>;
 })}
 {n.status==='invalid'&&<Line points={[[0,1.5,.6],[-.35,.85,.6],[.35,.85,.6],[0,1.5,.6]]} color="#f4cf87" lineWidth={3}/>}{(n.status==='down'||n.responding===false)&&<Line points={[[-.45,1.2,.7],[.45,1.2,.7]]} color="#d4dce5" lineWidth={4}/>}
 {n.status==='maintenance'&&<><Line points={[[-1.1,.18,-1],[1.1,.18,1]]} color="#ffc3a8" lineWidth={3}/><Line points={[[-1.1,.18,1],[1.1,.18,-1]]} color="#ffc3a8" lineWidth={3}/></>}
 </group>;
}
