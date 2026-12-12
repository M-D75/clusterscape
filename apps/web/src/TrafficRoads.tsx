import type {jobJourney} from '../../../packages/world/job-journey';
import {roadPath,AdmissionRoad} from './AdmissionRoad';
import {useEffect,useMemo,useRef,useState} from 'react';
import {useFrame} from '@react-three/fiber';
import {Line} from '@react-three/drei';
import {BoxGeometry,BufferGeometry,Group} from 'three';
import {paintedGeometry} from './SceneryGeometry';
import {admissionTravelSeconds,approachPath,frontage,type NodeFront} from '../../../packages/world/forecourt';
import type {Snapshot} from '../../../packages/contracts';
import {observedAdmissions,runningRoadWidth} from '../../../packages/world/traffic';
type Point=[number,number,number];
type Zone={id:string;position:Point};
type Pulse={id:string;jobId:string;partition:string;nodes:string[]};
function Admission({points,paused,onDone}:{points:Point[];paused:boolean;onDone:()=>void}){
 const mesh=useRef<Group>(null),age=useRef(0);
 const distances=useMemo(()=>{
   let distance=0;
   return points.map((point,i)=>{
     if(i)distance+=Math.hypot(point[0]-points[i-1][0],point[2]-points[i-1][2]);
     return distance;
   });
 },[points]);
 useFrame((_,delta)=>{if(paused)return;age.current+=Math.min(delta,.1);const t=Math.min(1,age.current/admissionTravelSeconds);const d=t*distances[distances.length-1];
 const end=Math.max(1,distances.findIndex(length=>length>=d)),i=end-1,u=(d-distances[i])/(distances[end]-distances[i]||1);
 if(mesh.current)mesh.current.rotation.y=Math.atan2(points[i+1][0]-points[i][0],points[i+1][2]-points[i][2]);
 mesh.current?.position.set(...points[i].map((v,k)=>v+(points[i+1][k]-v)*u) as Point);if(t===1)onDone();});
 return <group ref={mesh} position={points[0]}>
 <mesh><sphereGeometry args={[.11,10,8]}/><meshBasicMaterial color="#fff4b0"/></mesh>
 <mesh position={[0,0,-.17]} scale={[.055,.046,.23]}><sphereGeometry args={[1,8,6]}/><meshBasicMaterial color="#ffc058"/></mesh>
 </group>;
}
function DistrictLanes({routes,fronts}:{routes:Map<string,Point[]>;fronts:Map<string,NodeFront>}){
 const geometry=useMemo(()=>{
   const parts:[BufferGeometry,string][]=[];
   const seen=new Set<string>();
   for(const [id,path] of routes){
     for(let i=1;i<path.length;i++){
       const a=path[i-1],b=path[i],key=[a,b].map(p=>p.map(v=>v.toFixed(3)).join(',')).sort().join('/');
       if(seen.has(key))continue;
       seen.add(key);
       const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],length=Math.hypot(dx,dy,dz);
       if(length<.001)continue;
       parts.push([new BoxGeometry(.38,.035,length+.02).rotateX(-Math.atan2(dy,Math.hypot(dx,dz))).rotateY(Math.atan2(dx,dz))
         .translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),'#34424a']);
     }
     const front=fronts.get(id)!;
     parts.push([new BoxGeometry(2.15,.095,.46).rotateY(front.yaw).translate(...frontage(front,0,-1.38,.034)),'#657079']);
   }
   return parts.length?paintedGeometry(parts):null;
 },[routes,fronts]);
 useEffect(()=>()=>geometry?.dispose(),[geometry]);
 return geometry&&<mesh geometry={geometry} raycast={()=>{}}><meshStandardMaterial vertexColors roughness={.9}/></mesh>;
}
export function TrafficRoads({s,zones,origin,fronts,focused,paused,dimPartition,journey}:{journey:ReturnType<typeof jobJourney>;dimPartition:(id:string)=>boolean;s:Snapshot;zones:Zone[];origin:Point;fronts:Map<string,NodeFront>;focused:string|null;paused:boolean}){
 const previous=useRef<Snapshot|null>(null);const [pulses,setPulses]=useState<Pulse[]>([]);
 useEffect(()=>{const old=previous.current;previous.current=s;
 if(!old||old.cluster.id!==s.cluster.id||old.stream.epoch!==s.stream.epoch||s.sequence<=old.sequence){setPulses([]);return;}
 if(paused){setPulses([]);return;}
 const admissions=observedAdmissions(old,s).map(j=>({id:`${s.sequence}:${j.id}`,jobId:j.id,partition:j.partition,nodes:j.allocations.map(a=>a.nodeId)}));
 if(admissions.length)setPulses(p=>[...p,...admissions].slice(-24));
 },[s,paused]);
 const geometryKey=JSON.stringify([origin,zones.map(z=>[z.id,z.position])]);
 const paths=useMemo(()=>zones.map(zone=>roadPath(origin,zone.position)),[geometryKey]);
 const membership=JSON.stringify(s.state.nodes.map(n=>[n.id,n.partitions]));
 const lanes=useMemo(()=>{
   const network=new Map<string,Map<string,Point[]>>();
   for(const zone of zones){
     const paths=new Map<string,Point[]>();
     for(const node of s.state.nodes){
       const front=fronts.get(node.id);
       if(front&&node.partitions.includes(zone.id))paths.set(node.id,approachPath(zone.position,front));
     }
     network.set(zone.id,paths);
   }
   return network;
 },[geometryKey,fronts,membership]);
 return <group>{zones.map((zone,index)=>{
 const running=s.state.jobs.filter(j=>j.partition===zone.id&&j.status==='running').length;
 const dim=dimPartition(zone.id),width=.65+(runningRoadWidth(running)-3)*.10;
 const active=pulses.filter(p=>p.partition===zone.id);
 const followed=s.state.jobs.find(j=>j.id===focused&&j.partition===zone.id&&j.status==='running');
 const branches=new Set(journey?(followed?.allocations.map(a=>a.nodeId)??[]):active.flatMap(p=>p.nodes));
 const routes=lanes.get(zone.id)!;
 return <group key={zone.id}>
 <DistrictLanes routes={routes} fronts={fronts}/>
 <AdmissionRoad path={paths[index]} width={width} dim={dim}/>
 {journey?.partition===zone.id&&<mesh position={[zone.position[0],zone.position[1]+.065,zone.position[2]]} rotation={[-Math.PI/2,0,0]} raycast={()=>{}}>
   <ringGeometry args={[2.35,2.52,40]}/><meshBasicMaterial color="#ffd182"/>
 </mesh>}
 {Array.from(branches).map(id=>{
   const path=routes.get(id);
   return path&&<group key={id}><Line points={path.map(([x,y,z])=>[x,y+.025,z])} color={dim?"#525045":"#988267"} lineWidth={1}/>
   {followed?.allocations.some(a=>a.nodeId===id)&&<Line points={path.map(([x,y,z])=>[x,y+.02,z])} color="#ffe39a" lineWidth={3}/>}</group>;
 })}
 {active.map(p=>{const path=routes.get(p.nodes[0]);return path&&<group key={p.id} visible={!journey||journey.id===p.jobId}><Admission points={path.map(([x,y,z])=>[x,y+.14,z])} paused={paused} onDone={()=>setPulses(old=>old.filter(x=>x.id!==p.id))}/></group>;})}
 </group>;
 })}</group>;
}
