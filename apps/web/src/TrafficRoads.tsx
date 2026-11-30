import {roadPath,AdmissionRoad} from './AdmissionRoad';
import {useEffect,useMemo,useRef,useState} from 'react';
import {useFrame} from '@react-three/fiber';
import {Line} from '@react-three/drei';
import {Mesh} from 'three';
import type {Snapshot} from '../../../packages/contracts';
import {observedAdmissions,waitingSegments,runningRoadWidth} from '../../../packages/world/traffic';
type Point=[number,number,number];
type Zone={id:string;position:Point};
type Pulse={id:string;partition:string;nodes:string[]};
function Admission({points,paused,onDone}:{points:Point[];paused:boolean;onDone:()=>void}){
 const mesh=useRef<Mesh>(null),age=useRef(0);
 const distances=useMemo(()=>{
   let distance=0;
   return points.map((point,i)=>{
     if(i)distance+=Math.hypot(point[0]-points[i-1][0],point[2]-points[i-1][2]);
     return distance;
   });
 },[points]);
 useFrame((_,delta)=>{if(paused)return;age.current+=Math.min(delta,.1);const t=Math.min(1,age.current/5);const d=t*distances[distances.length-1];
 const end=Math.max(1,distances.findIndex(length=>length>=d)),i=end-1,u=(d-distances[i])/(distances[end]-distances[i]||1);
 mesh.current?.position.set(...points[i].map((v,k)=>v+(points[i+1][k]-v)*u) as Point);if(t===1)onDone();});
 return <mesh ref={mesh} position={points[0]}><sphereGeometry args={[.12,6,4]}/><meshBasicMaterial color="#dcfff3"/></mesh>;
}
export function TrafficRoads({s,zones,origin,positions,level,focused,paused,onWaiting,dimPartition}:{dimPartition:(id:string)=>boolean;s:Snapshot;zones:Zone[];origin:Point;positions:{id:string;position:Point}[];level:number;focused:string|null;paused:boolean;onWaiting:(id:string)=>void}){
 const previous=useRef<Snapshot|null>(null);const [pulses,setPulses]=useState<Pulse[]>([]);
 useEffect(()=>{const old=previous.current;previous.current=s;
 if(!old||old.cluster.id!==s.cluster.id||old.stream.epoch!==s.stream.epoch||s.sequence<=old.sequence){setPulses([]);return;}
 if(paused){setPulses([]);return;}
 const admissions=observedAdmissions(old,s).map(j=>({id:`${s.sequence}:${j.id}`,partition:j.partition,nodes:j.allocations.map(a=>a.nodeId)}));
 if(admissions.length)setPulses(p=>[...p,...admissions].slice(-24));
 },[s,paused]);
 const ground=(p:Point):Point=>[p[0],p[1]+.075,p[2]];
 const geometryKey=JSON.stringify([origin,zones.map(z=>z.position)]);
 const paths=useMemo(()=>zones.map(zone=>roadPath(origin,zone.position)),[geometryKey]);
 return <group>{zones.map((zone,index)=>{
 const route=paths[index],end=ground(zone.position),approach=route[route.length-2];
 const jobs=s.state.jobs.filter(j=>j.partition===zone.id&&j.status==='queued').length;
 const running=s.state.jobs.filter(j=>j.partition===zone.id&&j.status==='running').length;
 const baseWidth=runningRoadWidth(running);
 const dim=dimPartition(zone.id);
 const width=.65+(baseWidth-3)*.10;
 const count=waitingSegments(jobs),angle=Math.atan2(end[0]-approach[0],end[2]-approach[2]);
 const active=pulses.filter(p=>p.partition===zone.id);
 const followed=s.state.jobs.find(j=>j.id===focused&&j.partition===zone.id&&j.status==='running');
 const branches=level===2?new Set([...active.flatMap(p=>p.nodes),...(followed?.allocations.map(a=>a.nodeId)??[])]):new Set(followed?.allocations.map(a=>a.nodeId)??[]);
 return <group key={zone.id}>
 <AdmissionRoad path={route} width={width} dim={dim}/>
 {Array.from(branches).map(id=>{const node=positions.find(p=>p.id===id);return node?<Line key={id} points={[end,ground(node.position)]} color={followed?'#fff1d0':'#648f91'} lineWidth={2} dashed/>:null;})}
 <group position={end} rotation={[0,angle,0]} onClick={e=>{e.stopPropagation();onWaiting(zone.id);}}>
 <mesh position={[width/2+.24,.025,-1.9]}><boxGeometry args={[.58,.04,3.8]}/><meshBasicMaterial color={dim?'#29261f':'#493e29'}/></mesh>
 {Array.from({length:count},(_,i)=><mesh key={i} position={[width/2+.24,.065,-.3-i*.29]}><boxGeometry args={[.46,.07,.2]}/><meshBasicMaterial color={dim?'#59482f':i>8?'#ffd18a':'#c99a52'}/></mesh>)}
 </group>
 {active.map(p=>{const target=level===2?positions.find(n=>n.id===p.nodes[0]):undefined;const points=target?[...route,ground(target.position)]:route;return <Admission key={p.id} points={points.map(v=>[v[0],v[1]+.18,v[2]])} paused={paused} onDone={()=>setPulses(old=>old.filter(x=>x.id!==p.id))}/>;})}
 </group>;
 })}</group>;
}
