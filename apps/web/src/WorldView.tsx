import {PartitionBeacon} from './PartitionBeacon';
import type {MapMetric,PartitionTotals} from '../../../packages/world/partition-resources';
import {jobJourney} from '../../../packages/world/job-journey';
import {TerraceShelf} from './TerraceShelf';
import {beaconReading} from '../../../packages/world/beacon';
import {beaconLabelHeight,placeBeaconLabels,type BeaconOffset} from '../../../packages/world/overlays';
import {droneFlights,dronesVisible,type DroneMode} from '../../../packages/world/drones';
import {PartitionDrones} from './PartitionDrones';
import {usePartitionActivity} from './PartitionActivity';
import {ClockTower} from './ClockTower';
import {TerraceLights} from './TerraceLights';
import {CampusLandscape} from './CampusLandscape';
import {ControlServer} from './ControlServer';
import {ParvisMarkings} from './ParvisMarkings';
import {TrafficRoads} from './TrafficRoads';
import {currentNodeState} from '../../../packages/cluster-model/node-states';
import{WaitingCapsules}from'./WaitingCapsules';
import{Agents}from'./Agents';
import{waitingSummary,sameUserNodes}from'../../../packages/cluster-model/agents';
import{StateCounts,stateSummary}from'./NodeStates';
import{ResourceComplex}from'./ResourceComplex';
import{resourceReading}from'../../../packages/world/resources';
import {useEffect,useMemo,useRef,useState}from'react';import{useFrame,useThree}from'@react-three/fiber';import{Html,Line,OrbitControls}from'@react-three/drei';import type{OrbitControls as Controls}from'three-stdlib';import type{Snapshot}from'../../../packages/contracts';import{Vector3}from'three';import{jobLinks}from'../../../packages/cluster-model/jobs';import{layout,nodeReading,semanticLevel,chooseLabels,framingDistance,scopeReservations,worldPlan,projectedFramingDistance,placeGroupLabels,type ScreenRect}from'../../../packages/world';
// The shelter faces the hub (local -Z). Anchor its sign over the road-side rail.
function signAnchor([x,y,z]:[number,number,number]):[number,number,number]{
 const radius=Math.hypot(x,z)||1;
 return [x-x/radius,y+1.24,z-z/radius];
}
export function World({metric,totals,inspected,onInspect,detailed,ranges,highlight,selectedResource,onResource,landscaping,droneMode,user,frameUser,replaying=false,s,selected,setSelected,partition,onLevel,onJobFocus,view,clearSelection,isPlainClick,focusedJobId,onPartition,stale,onWaiting,waitingPartition,onAgentFocus,showUserRelations}:{metric:MapMetric;totals:Map<string,PartitionTotals>;inspected:string|null;onInspect:(id:string)=>void;detailed:boolean;ranges:Map<string,import('../../../packages/world/resources').CapacityRange>;highlight:string;selectedResource:string|null;onResource:(id:string,kind:string)=>void;landscaping:boolean;droneMode:DroneMode;user:string;frameUser:boolean;replaying?:boolean;onWaiting:(id:string)=>void;waitingPartition:string|null;onAgentFocus:(id:string)=>void;showUserRelations:boolean;s:Snapshot;stale:boolean;onPartition:(id:string)=>void;focusedJobId:string|null;selected:string|null;setSelected:(id:string)=>void;clearSelection:()=>void;isPlainClick:()=>boolean;partition:string;onLevel:(n:number)=>void;onJobFocus:(id:string)=>void;view:{level:number;revision:number;building?:string;journey?:boolean}}){
 const controls=useRef<Controls>(null);const{camera,size,gl}=useThree();const[detail,setDetail]=useState(0);const[reducedMotion,setReducedMotion]=useState(false);const perf=useRef({start:0,frames:0});const groupLayoutAt=useRef(0);useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');const update=()=>setReducedMotion(media.matches);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);const[waitingOffsets,setWaitingOffsets]=useState<Record<string,{x:number;y:number}>>({});const[overlayReservations,setOverlayReservations]=useState<ScreenRect[]>([]);const[groupOffsets,setGroupOffsets]=useState<Record<string,{x:number;y:number}>>({});const [labels,setLabels]=useState<string[]>([]);const[level,setLevel]=useState(0);useEffect(()=>onLevel(level),[level,onLevel]);const baseDistance=useRef(20);const [maxDistance,setMaxDistance]=useState(100);const plan=worldPlan(s);const positions=plan.positions;const groups=plan.groups.filter(g=>partition==='all'||g.nodeIds.some(id=>s.state.nodes.find(n=>n.id===id)?.partitions.includes(partition)));const journey=jobJourney(s,focusedJobId);const focusedPartition=journey?.partition;const links=journey?{allocated:journey.nodeIds,reserved:[]}:focusedJobId?jobLinks(s,focusedJobId):{allocated:[],reserved:[]};const relatedNodes=showUserRelations&&focusedJobId?sameUserNodes(s,focusedJobId):[];const allWaitingZones=useMemo(()=>s.topology.partitions.flatMap(p=>{const g=plan.groups.find(g=>g.id===p.id)??plan.groups.find(g=>g.nodeIds.some(id=>s.state.nodes.find(n=>n.id===id)?.partitions.includes(p.id)));if(!g)return[];const aliases=s.topology.partitions.filter(p=>g.nodeIds.some(id=>s.state.nodes.find(n=>n.id===id)?.partitions.includes(p.id))).sort((a,b)=>a.id.localeCompare(b.id));const offset=(aliases.findIndex(a=>a.id===p.id)-(aliases.length-1)/2)*2;const len=Math.hypot(g.entry[0],g.entry[2]),rx=g.entry[0]/len,rz=g.entry[2]/len;return[{id:p.id,name:p.name,home:g.id,position:[g.entry[0]-rx*1.7+rz*offset,g.entry[1]+.04,g.entry[2]-rz*1.7-rx*offset] as [number,number,number]}];}),[plan]);
 const waitingZones=allWaitingZones.filter(z=>partition==="all"||partition===z.id||focusedPartition===z.id);
 const fronts=useMemo(()=>{
   const yaw=new Map(plan.groups.flatMap(g=>g.nodeIds.map(id=>[id,Math.atan2(g.entry[0],g.entry[2])] as const)));
   return new Map(positions.map(p=>[p.id,{position:p.position,yaw:yaw.get(p.id)??0}]));
 },[plan,positions]);
 const [showDays,setShowDays]=useState(false);
 useEffect(()=>{
   if(metric!=='duration')return;
   const timer=window.setInterval(()=>setShowDays(current=>!current),3000);
   return ()=>window.clearInterval(timer);
 },[metric]);
 const flights=useMemo(()=>droneFlights(s,positions,partition,user),[s,positions,partition,user]);
 const activity=usePartitionActivity(s);
 const terraceActivity=new Map<string,number>();
 for(const zone of waitingZones){
   const running=activity.find(row=>row.id===zone.id)?.running??0;
   terraceActivity.set(zone.home,(terraceActivity.get(zone.home)??0)+running);
 }
 const userJobs=user?s.state.jobs.filter(j=>j.user===user&&(j.status==='running'||j.status==='queued')):[];
 const userPartitions=new Set(userJobs.map(j=>j.partition));
 const userNodes=new Set(userJobs.flatMap(j=>j.allocations.map(a=>a.nodeId)));
 const dimPartition=(id:string)=>focusedPartition?focusedPartition!==id:!!user&&!userPartitions.has(id);
 const [beaconOffsets,setBeaconOffsets]=useState<Record<string,BeaconOffset>>({});
 const priorBeacons=useRef<Record<string,BeaconOffset>>({});
 const maxCapacity=metric==='duration'?0:Math.max(0,...Array.from(totals.values(),t=>t[metric].capacity));
 // Front aprons belong to queues. Resource platforms follow the rear edge of
 // their physical terrace, even when several logical partitions share it.
 const resourceSites=useMemo(()=>{
   const sites=new Map<string,[number,number,number]>();
   for(const g of plan.groups){
     const members=allWaitingZones.filter(z=>z.home===g.id);
     const [x,y,z]=g.entry, length=Math.hypot(x,z);
     const rx=x/length,rz=z/length;
     const columns=Math.max(1,Math.floor(g.width/4));
     members.forEach((zone,i)=>{
       const row=Math.floor(i/columns);
       const inRow=Math.min(columns,members.length-row*columns);
       const across=(i%columns-(inRow-1)/2)*4;
       const back=g.depth+.75+row*4;
       sites.set(zone.id,[x+rx*back+rz*across,y+.85,z+rz*back-rx*across]);
     });
   }
   return sites;
 },[plan,allWaitingZones]);
 const towers=waitingZones.map(zone=>{
  const partition=s.topology.partitions.find(p=>p.id===zone.id)!;
  const [x,,z]=zone.position;
  const radius=Math.hypot(x,z)||1;
  const position:[number,number,number]=metric==='duration'
    ?[x+z/radius*1.15,zone.position[1]-.04,z-x/radius*1.15]
    :resourceSites.get(zone.id)!;
  const reading=beaconReading(partition.limitHours,partition.limitUnlimited);
  const anchorHeight=metric==='duration'?reading.height+.24:2.25;
  const labelWidth=(overview:boolean)=>metric!=='duration'?Math.max(92,partition.name.length*8+60):Math.min(172,Math.max(52,Math.ceil(partition.name.length*7.5+(overview?Math.max(reading.label.length,reading.daysLabel.length)*7+16:0)+18)));
  return {partition,position,reading,labelWidth,anchorHeight};
 });
 useEffect(()=>{
 const orbit=controls.current;
 const building=view.building && (positions.find(p=>p.id===view.building) ?? (plan.hub?.id===view.building?plan.hub:undefined));
 if(building && orbit){
   const isHub=building.id===plan.hub?.id;
   const target=new Vector3(...building.position);
   target.y+=isHub?1.5:.8;
   const direction=camera.position.clone().sub(orbit.target).normalize();
   const distance=(isHub?6.7:4.8)*Math.max(1,size.height/size.width);
   orbit.target.copy(target);
   camera.position.copy(target).addScaledVector(direction,distance);
   orbit.update();
   return;
 }
 const journeyZone=view.journey&&journey?allWaitingZones.find(zone=>zone.id===journey.partition):null;
 const journeyPoints=journeyZone&&journey?[...positions.filter(p=>journey.nodeIds.includes(p.id)),{id:journeyZone.id,position:journeyZone.position}]:null;
 // A queued job has no destination; frame the parvis and its district, never a guessed node.
 if(journeyPoints&&journeyZone&&journey?.status==='queued'){
   const home=plan.groups.find(g=>g.id===journeyZone.home);
   for(const corner of home?.corners??[])journeyPoints.push({id:journeyZone.id,position:corner});
 }
 const pts=journeyPoints??(frameUser&&userJobs.length?[...positions.filter(pos=>userNodes.has(pos.id)),...towers.filter(t=>userPartitions.has(t.partition.id)).map(t=>({id:t.partition.id,position:t.position}))]:positions.filter(pos=>partition==='all'||s.state.nodes.find(n=>n.id===pos.id)?.partitions.includes(partition)));if(!journeyPoints&&(!frameUser||!userJobs.length))for(const g of groups)for(const corner of g.corners)pts.push({id:g.id,position:corner});if(!journeyPoints&&!frameUser&&plan.hub&&(partition==='all'||selected===plan.hub.id))pts.push({id:plan.hub.id,position:plan.hub.position});if(!pts.length)return;const lo=[Math.min(...pts.map(p=>p.position[0]))-1.3,0,Math.min(...pts.map(p=>p.position[2]))-1.3];const hi=[Math.max(...pts.map(p=>p.position[0]))+1.3,Math.max(...pts.map(p=>p.position[1]))+4.6,Math.max(...pts.map(p=>p.position[2]))+1.3];const target=lo.map((v,i)=>(v+hi[i])/2) as [number,number,number];const directionUnit=new Vector3(.48,view.level===0?.43:.64,.5).normalize();const right=new Vector3(directionUnit.z,0,-directionUnit.x).normalize();const up=new Vector3().crossVectors(directionUnit,right);const corners=pts.flatMap(pos=>[-1.4,1.4].flatMap(dx=>[0,4.6].flatMap(y=>[-1.3,1.3].map(dz=>{const v=new Vector3(pos.position[0]+dx-target[0],y+pos.position[1]-target[1],pos.position[2]+dz-target[2]);return{x:v.dot(right),y:v.dot(up),z:v.dot(directionUnit)};}))));const fitted=projectedFramingDistance(corners,size.width/Math.max(1,size.height));baseDistance.current=fitted;const d=fitted*[1.2,1.1,1][view.level];const direction=new Vector3(.48,view.level===0?.43:.64,.5).normalize().multiplyScalar(d);camera.position.set(target[0]+direction.x,target[1]+direction.y,target[2]+direction.z);camera.lookAt(...target);if(controls.current){controls.current.maxDistance=Math.max(60,fitted*4);controls.current.target.set(...target);controls.current.update();}setMaxDistance(Math.max(60,fitted*4));},[view.revision,view.journey?journey?.nodeIds.join(','):null,s.cluster.id,plan.signature,size.width,size.height]);
 useFrame(()=>{
 const distance=controls.current?.getDistance()??34,px=2.5*size.height/(2*Math.max(1,distance)*Math.tan(42*Math.PI/360));const nextDetail=Math.round(Math.max(0,Math.min(1,(px-24)/40))*10)/10;setDetail(old=>old===nextDetail?old:nextDetail);
 const next=semanticLevel(level,(()=>{const r=distance/baseDistance.current;return r<=1.1?13+(r-1)*70:20+(r-1.1)*120;})());if(next!==level)setLevel(next);
 const project=(position:[number,number,number])=>{const v=new Vector3(...position).project(camera);return{x:Math.round((v.x+1)*size.width/2),y:Math.round((1-v.y)*size.height/2),inside:v.z>=-1&&v.z<=1};};
 const candidates=positions.filter(pos=>{const n=s.state.nodes.find(n=>n.id===pos.id)!;return (!user||userNodes.has(pos.id)||pos.id===selected||links.allocated.includes(pos.id)||links.reserved.includes(pos.id))&&(journey?pos.id===selected||links.allocated.includes(pos.id)||relatedNodes.includes(pos.id):partition==='all'||n.partitions.includes(partition)||pos.id===selected||links.reserved.includes(pos.id));}).flatMap(pos=>{const n=s.state.nodes.find(n=>n.id===pos.id)!,v=project([pos.position[0],pos.position[1]+(n.kind==='access'?.65:1.6)+.6,pos.position[2]]);return v.inside?[{id:pos.id,x:v.x,y:v.y,priority:links.allocated.includes(pos.id)||links.reserved.includes(pos.id)?2:n.status!=='ready'?1:0}]:[];});
 const chosen=chooseLabels(candidates,selected,next,size.width,size.height),visible=next===2?chosen.slice(0,3):chosen;setLabels(old=>old.join('|')===visible.join('|')?old:visible);
 const reserved:ScreenRect[]=candidates.filter(c=>visible.includes(c.id)).map(c=>({x:c.x,y:c.y,w:c.id===selected?194:c.priority>=2?116:106,h:c.id===selected?138:c.priority>=2?45:27}));
 if(plan.hub){const v=project([plan.hub.position[0],plan.hub.position[1]+3.2,plan.hub.position[2]]);if(v.inside)reserved.push({x:v.x,y:v.y-90,w:selected===plan.hub.id?280:180,h:selected===plan.hub.id?112:48});}
 const beaconAnchors=towers.flatMap(t=>{
   const [x,y,z]=t.position;
   const dial=project([x,y+t.anchorHeight,z]);
   const edge=metric==='duration'?.68:1.9;
   const corners=[-edge,edge].flatMap(dx=>[-edge,edge].flatMap(dz=>[0,t.anchorHeight+.66].map(dy=>project([x+dx,y+dy,z+dz]))));
   if(!corners.some(c=>c.inside))return [];
   const xs=corners.map(c=>c.x),ys=corners.map(c=>c.y);
   const l=Math.min(...xs),r=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
   if(r<0||l>size.width||bottom<0||top>size.height)return [];
   return [{id:t.partition.id,x:dial.x,y:dial.y,width:t.labelWidth(next===0),bounds:{x:(l+r)/2,y:(top+bottom)/2,w:r-l+6,h:bottom-top+6}}];
 });
 const shelters=waitingZones.flatMap(zone=>{
   const [x,y,z]=zone.position;
   const corners=[-1.1,1.1].flatMap(dx=>[-1.1,1.1].flatMap(dz=>[0,1].map(dy=>project([x+dx,y+dy,z+dz]))));
   if(!corners.some(p=>p.inside))return [];
   const xs=corners.map(p=>p.x),ys=corners.map(p=>p.y);
   const left=Math.min(...xs),top=Math.min(...ys),w=Math.max(...xs)-left,h=Math.max(...ys)-top;
   return [{x:left+w/2,y:top+h/2,w,h}];
 });
 const beaconPlacement=placeBeaconLabels(beaconAnchors,[...reserved,...shelters],size.width,size.height,focusedPartition??partition,priorBeacons.current);
 priorBeacons.current=beaconPlacement;
 setBeaconOffsets(old=>JSON.stringify(old)===JSON.stringify(beaconPlacement)?old:beaconPlacement);
 for(const a of beaconAnchors){
   reserved.push(a.bounds);
   const offset=beaconPlacement[a.id];if(offset)reserved.push({x:a.x+offset.x,y:a.y+offset.y,w:a.width,h:beaconLabelHeight});
 }
 const groupCandidates=groups.filter(g=>g.id==='__access'&&(next===0||partition===g.id)).map(g=>({id:g.id,...project(g.label)})).filter(g=>g.inside);const offsets=placeGroupLabels(groupCandidates,size.width,size.height,128,68,reserved);setGroupOffsets(old=>JSON.stringify(old)===JSON.stringify(offsets)?old:offsets);
 for(const g of groupCandidates)if(offsets[g.id])reserved.push({x:g.x+offsets[g.id].x,y:g.y+offsets[g.id].y,w:128,h:68});
 const compactZones=waitingZones.filter(zone=>journey?zone.id===journey.partition:waitingSummary(s,zone.id).jobs>0).map(zone=>({id:zone.id,...project(signAnchor(zone.position))})).filter(z=>z.inside);
 const signWidth=journey?164:next===0?54:124;
 const waitingPlacement=placeGroupLabels(compactZones,size.width,size.height,signWidth,26,reserved);setWaitingOffsets(old=>JSON.stringify(old)===JSON.stringify(waitingPlacement)?old:waitingPlacement);for(const zone of compactZones)if(waitingPlacement[zone.id])reserved.push({x:zone.x+waitingPlacement[zone.id].x,y:zone.y+waitingPlacement[zone.id].y,w:signWidth,h:26});
 setOverlayReservations(old=>JSON.stringify(old)===JSON.stringify(reserved)?old:reserved);
 const now=performance.now();perf.current.frames++;if(now-perf.current.start>=1500){gl.domElement.dataset.fps=String(Math.round(perf.current.frames*1000/Math.max(1,now-perf.current.start)));gl.domElement.dataset.drawCalls=String(gl.info.render.calls);gl.domElement.dataset.triangles=String(gl.info.render.triangles);gl.domElement.dataset.resourceDetail=String(detail);gl.domElement.dataset.cameraPosition=camera.position.toArray().map(n=>n.toFixed(3)).join(',');gl.domElement.dataset.dimmedNodes=String(positions.filter(p=>partition!=='all'&&!s.state.nodes.find(n=>n.id===p.id)?.partitions.includes(partition)&&!links.allocated.includes(p.id)&&!links.reserved.includes(p.id)&&!relatedNodes.includes(p.id)).length);perf.current={start:now,frames:0};}
 });

 return <><CampusLandscape zones={allWaitingZones} detailed={detailed} districts={plan.groups} enabled={landscaping} onGround={()=>{if(isPlainClick())clearSelection();}}/>
 {plan.hub&&<ControlServer s={s} position={plan.hub.position} selected={selected===plan.hub.id} compact={true} onSelect={()=>setSelected(plan.hub!.id)}/>}

 {/* Out-of-filter nodes are still shown; keep their terrain under them. */}
 {detailed&&landscaping&&plan.groups.filter(g=>!groups.includes(g)).map(g=><TerraceShelf key={g.id} terrace={g} selected={false}/>)}
 {groups.map(g=><group key={g.id}>
 {landscaping&&terraceActivity.has(g.id)&&<TerraceLights terrace={g} detailed={detailed} running={terraceActivity.get(g.id)!} paused={stale||replaying||reducedMotion} dim={(!!journey||!!user)&&!waitingZones.some(zone=>zone.home===g.id&&!dimPartition(zone.id))}/>}
 {detailed&&landscaping?<TerraceShelf terrace={g} selected={partition===g.id}/>:<mesh position={[g.x,g.entry[1]/2-.06,g.z]} rotation={[0,Math.atan2(g.entry[0],g.entry[2]),0]} raycast={()=>{}}>
   <boxGeometry args={[g.width,g.entry[1]+.09,g.depth]}/><meshStandardMaterial color={partition===g.id?'#254446':'#1c343e'} roughness={.9}/>
 </mesh>}{(!detailed||!landscaping)&&<Line points={g.corners.map(p=>[p[0],p[1]+.02,p[2]])} color={partition===g.id?"#9fedcb":"#537886"} lineWidth={partition===g.id?2:1}/>}{g.id==='__access'&&(level===0||partition===g.id)&&groupOffsets[g.id]&&<Html position={g.label} center zIndexRange={[3,0]}><div className={'partition-cluster'+(focusedPartition===g.id?' job-partition':'')+(dimPartition(g.id)?' user-dim':'')} style={{transform:`translate(${groupOffsets[g.id]?.x??0}px,${groupOffsets[g.id]?.y??0}px)`}}><button className="world-group" onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();onPartition(g.id);}} aria-pressed={partition===g.id} aria-label={`Partition ${g.name} · ${g.id==='__access'?g.nodeIds.length:stateSummary(s,g.id)}`} title={g.id==='__access'?'Hors ressources de calcul':stateSummary(s,g.id)}><span>{g.name} · {g.nodeIds.length}</span></button></div></Html>}</group>)}
 {!journey&&dronesVisible(droneMode,level)&&<PartitionDrones flights={flights} paused={stale||replaying||reducedMotion}/>}
 {waitingZones.map(zone=><mesh key={"landing:"+zone.id} position={[zone.position[0],zone.position[1]/2-.06,zone.position[2]]}><cylinderGeometry args={[2.45,2.65,zone.position[1],10]}/><meshStandardMaterial color={focusedPartition===zone.id?"#a47b3d":dimPartition(zone.id)?"#27343d":"#364653"} flatShading/></mesh>)}
 {towers.map(t=>metric!=='duration'?<PartitionBeacon key={t.partition.id} name={t.partition.name} position={t.position} metric={metric} total={totals.get(t.partition.id)![metric]} max={maxCapacity} offset={beaconOffsets[t.partition.id]} width={t.labelWidth(level===0)} selected={inspected===t.partition.id} onOpen={()=>onInspect(t.partition.id)} isClick={isPlainClick}/>:<ClockTower showDays={showDays} offset={beaconOffsets[t.partition.id]} width={t.labelWidth(level===0)} selected={partition===t.partition.id} onSelect={()=>onPartition(t.partition.id)} info={`${activity.find(row=>row.id===t.partition.id)?.running??0} jobs en cours`} overview={level===0} key={t.partition.id} {...t} dim={dimPartition(t.partition.id)}/>)}
 {landscaping&&<ParvisMarkings zones={waitingZones}/>}
 <TrafficRoads fronts={fronts} dimPartition={dimPartition} s={s} zones={waitingZones} journey={journey} origin={plan.hub?.position??[0,0,0]} focused={focusedJobId} paused={stale||reducedMotion||replaying}/>
 {waitingZones.map(zone=>{
   const counts=waitingSummary(s,zone.id);
   const jobs=journey&&focusedPartition!==zone.id?0:counts.jobs;
   const offset=waitingOffsets[zone.id];
   const compact=level===0&&!journey;
   const anchor=signAnchor(zone.position);
   const localAnchor:[number,number,number]=[anchor[0]-zone.position[0],1.24,anchor[2]-zone.position[2]];
   const title=`Zone d’attente ${zone.name} · ${counts.jobs} jobs · ${counts.users} utilisateurs uniques`;
   return <group key={'waiting:'+zone.id} position={zone.position} onClick={e=>{e.stopPropagation();if(isPlainClick())onWaiting(zone.id);}}>
     <group rotation={[0,Math.atan2(zone.position[0],zone.position[2]),0]}>
       <WaitingCapsules jobs={jobs} selected={waitingPartition===zone.id}/>
     </group>
     {offset&&(jobs>0||focusedPartition===zone.id)&&<Html position={localAnchor} center zIndexRange={[3,0]}>
       {compact&&(offset.x!==0||offset.y!==0)&&<span aria-hidden="true" className="queue-sign-leader" style={{width:Math.hypot(offset.x,offset.y),transform:`rotate(${Math.atan2(offset.y,offset.x)}rad)`}}/>}
       <button className={'waiting-badge waiting-count'+(compact?' queue-sign':'')+(focusedPartition===zone.id?' journey-badge':dimPartition(zone.id)?' user-dim':'')}
         style={{transform:`translate(${offset.x}px,${offset.y}px)`}} onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();onWaiting(zone.id);}}
         aria-label={focusedPartition===zone.id?`Parvis ${zone.name} · job ${journey?.id}`:title} title={title}>
         <span>{focusedPartition===zone.id?'◆ Parvis':compact?'⌛':'⌛ Attente'}</span>
         <b>{focusedPartition===zone.id?journey?.id:compact?counts.jobs:<>{userPartitions.has(zone.id)?`◎ ${userJobs.filter(j=>j.partition===zone.id&&j.status==='queued').length} / `:''}{counts.jobs} jobs{counts.jobs>8?' ▤':''}</>}</b>
       </button>
     </Html>}
   </group>;
 })}
 {!journey&&level===2&&detail>0&&<Agents fronts={fronts} reserved={overlayReservations} s={s} partition={partition} positions={positions} focused={focusedJobId} related={showUserRelations} stale={stale} reduced={reducedMotion||replaying} width={size.width} onFollow={onAgentFocus} onNode={setSelected} isPlainClick={isPlainClick}/>}
 {level===2&&showUserRelations&&focusedJobId&&(()=>{const origin=positions.find(p=>links.allocated.includes(p.id));return origin?relatedNodes.filter(id=>!links.allocated.includes(id)).slice(0,6).map(id=>{const p=positions.find(p=>p.id===id)!;return <Line key={'user:'+id} points={[[origin.position[0],origin.position[1]+.3,origin.position[2]],[p.position[0],p.position[1]+.3,p.position[2]]]} color="#648da8" lineWidth={1} dashed/>;}):null;})()}
 {positions.map(({id,position})=>{const n=s.state.nodes.find(n=>n.id===id)!;const reading=nodeReading(s,id);const inFocus=partition==='all'||n.partitions.includes(partition);const linked=links.allocated.includes(id)||links.reserved.includes(id);const dim=(!!journey||!!user&&!userNodes.has(id)||partition!=='all'&&!inFocus)&&!linked&&!relatedNodes.includes(id)&&selected!==id;const h=n.kind==='access'?.65:1.6;const resources=resourceReading(s,id);const w=n.kind==='gpu'?2.3:1.7;const color=n.kind==='access'?'#a0b3c1':reading.state==='maintenance'?'#d78379':reading.state==='occupied'?'#58bfc5':'#8aa4b2';const reserved=journey?[]:scopeReservations(s,partition).filter(r=>r.status!=='finished'&&r.allocations.some(a=>a.nodeId===id));return <group key={id} position={position}>{relatedNodes.includes(id)&&<Line points={[[ -1.4,.06,-1.4],[1.4,.06,-1.4],[1.4,.06,1.4],[-1.4,.06,1.4],[-1.4,.06,-1.4]]} color="#88b6d2" lineWidth={2} dashed/>}{linked&&<Line points={[[-1.3,.08,-1.3],[1.3,.08,-1.3],[1.3,.08,1.3],[-1.3,.08,1.3],[-1.3,.08,-1.3]]} color="#fff1d0" lineWidth={3} dashed={!links.allocated.includes(id)}/>}<ResourceComplex detailed={detailed} ranges={ranges} highlight={highlight} selectedResource={selectedResource} onResource={kind=>{if(isPlainClick())onResource(id,kind);}} s={s} id={id} detail={detail} dim={dim} selected={selected===id} stale={stale} reducedMotion={reducedMotion||replaying} onSelect={()=>{if(isPlainClick())setSelected(id);}}/>
 {reserved.length>0&&!dim&&<Line points={[[-1.28,.14,-1.18],[1.28,.14,-1.18],[1.28,.14,1.18],[-1.28,.14,1.18],[-1.28,.14,-1.18]]} color={reserved[0].status==='active'?'#ffd086':'#9cb7ff'} lineWidth={2} dashed={reserved[0].status==='planned'}/>}
 {labels.includes(id)&&<Html position={[0,h+.6,0]} center zIndexRange={[4,0]}><button className={'node-reading state-'+currentNodeState(s,id)+' '+(selected===id?'selected-reading':linked?'compact-reading tracked-reading':'compact-reading')} onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();setSelected(id);}} aria-pressed={selected===id} aria-label={`${n.name} · ${reading.label}`}><strong>{reading.symbol} {n.name}</strong>{linked&&<small className="current-job-mark">◎ Suivi {focusedJobId} · {links.allocated.includes(id)?'alloué':'réservation'}</small>}{selected===id&&<><span>{reading.label}</span><small>CPU : {reading.cpus}/{n.cpus} alloués · {n.usage===null?'? mesuré':`${n.usage}% mesuré`}</small><small>RAM : {resources.memory.used===null?'?':resources.memory.used}/{n.memory.toLocaleString('fr-FR',{maximumFractionDigits:1})} Gio utilisés</small>{n.gpus>0&&<small>GPU : {resources.gpu.allocated}/{n.gpus} alloués · mesure ?</small>}{stale&&<small>Données périmées · effets figés</small>}{reserved.length>0&&<small>◇ Créneau {reserved[0].status==='active'?'actif':'futur'} · détails au panneau</small>}</>}</button></Html>}</group>;})}
 {s.state.jobs.filter(j=>j.status==='running'&&j.allocations.length>1&&(!journey||j.id===journey.id)&&(partition==='all'||j.allocations.some(a=>s.state.nodes.find(n=>n.id===a.nodeId)?.partitions.includes(partition)))).map(j=><Line key={j.id} points={j.allocations.map(a=>{const p=positions.find(p=>p.id===a.nodeId)!.position;return [p[0],p[1]+2.8,p[2]];})} color={j.id===focusedJobId?'#fff1d0':'#8fb7ab'} lineWidth={j.id===focusedJobId?2:1} dashed={j.id!==focusedJobId}/>)}<OrbitControls ref={controls} makeDefault zoomToCursor screenSpacePanning={false} minDistance={1.6} maxDistance={maxDistance} maxPolarAngle={Math.PI/2.15}/></>;
}
