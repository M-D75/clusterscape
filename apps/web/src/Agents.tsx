import {agentFoot,admissionTravelSeconds,approachWalkSeconds,type NodeFront} from '../../../packages/world/forecourt';
import{useRef,useState}from'react';import{useFrame,useThree}from'@react-three/fiber';import{Html}from'@react-three/drei';import{Vector3,type Group}from'three';import type{Snapshot}from'../../../packages/contracts';import{placeAgentBadges,type ScreenRect}from'../../../packages/world';import{AgentTransitions,visibleAgents,userBadge,type AgentInstance}from'../../../packages/cluster-model/agents';
const arrivalDuration=admissionTravelSeconds+approachWalkSeconds;
function walkProgress(progress:number){
 return Math.max(0,(progress*arrivalDuration-admissionTravelSeconds)/approachWalkSeconds);
}
type Placement={x:number;y:number;w:number;h:number;rich:boolean};
function Agent({a,front,motions,stale,reduced,onFollow,isPlainClick,placement,followed,index,total,onHover}:{placement?:Placement;followed:boolean;index:number;total:number;onHover:(key:string|null)=>void;a:AgentInstance;front:NodeFront;motions:AgentTransitions;stale:boolean;reduced:boolean;onFollow:(id:string)=>void;isPlainClick:()=>boolean}){
 const ref=useRef<Group>(null),left=useRef<Group>(null),right=useRef<Group>(null),badge=userBadge(a.user);
 useFrame(()=>{
   const t=walkProgress(motions.value(a.occurrence));
   ref.current?.position.set(...agentFoot(front,a.slot,t));
   const stride=Math.sin(4*Math.PI*t)*.48;
   if(left.current&&right.current){left.current.rotation.x=stride;right.current.rotation.x=-stride;}
 });
 return <group ref={ref} position={agentFoot(front,a.slot,1)} rotation={[0,front.yaw-Math.PI/2,0]} onClick={e=>{e.stopPropagation();if(isPlainClick())onFollow(a.jobId);}}>
 {[left,right].map((leg,i)=><group key={i} ref={leg} position={[(i-.5)*.11,.24,0]}><mesh position={[0,-.10,.009]}><boxGeometry args={[.075,.20,.095]}/><meshStandardMaterial color="#354951"/></mesh></group>)}
 <mesh position={[0,.36,0]}><cylinderGeometry args={[.113,.088,.26,7]}/><meshStandardMaterial color="#517779"/></mesh>
 <mesh position={[0,.54,0]}><sphereGeometry args={[.104,8,7]}/><meshStandardMaterial color="#cab89e"/></mesh>
 <mesh position={[0,.60,0]}><cylinderGeometry args={[.077,.107,.079,8]}/><meshStandardMaterial color="#667f84"/></mesh>
 <mesh position={[0,.37,-.088]}><boxGeometry args={[.14,.18,.07]}/><meshStandardMaterial color="#485763"/></mesh>
 <mesh position={[0,.38,.108]} rotation={[0,0,badge.rotation]}><circleGeometry args={[.064,badge.sides]}/><meshBasicMaterial color={badge.color}/></mesh>
 {followed&&<mesh position={[0,.04,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.2,.25,24]}/><meshBasicMaterial color="#fff1d0"/></mesh>}
 {placement&&<Html position={[0,.94,0]} center zIndexRange={[5,0]}><div className="agent-anchor" style={{width:placement.w,height:placement.h}}>{Math.hypot(placement.x,placement.y)>12&&<svg className="agent-leader" aria-hidden="true"><line x1="0" y1="0" x2={placement.x} y2={placement.y}/></svg>}<button className={'agent-label agent-target'+(followed?' agent-followed':'')+(placement.rich?' agent-expanded':'')} style={{width:placement.w,height:placement.h,transform:`translate(${placement.x}px,${placement.y}px)`}} onFocus={()=>onHover(a.key)} onBlur={()=>onHover(null)} onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();onFollow(a.jobId);}} aria-pressed={followed} aria-label={`Agent ${a.jobId} · utilisateur ${a.user} · nœud ${a.nodeId}${followed?' · job suivi courant':''}`} title={`${a.jobId} · ${a.user} · ${a.nodeId} · activité symbolique${stale?' · données périmées, effets figés':''}${reduced?' · mouvement réduit':''}`}>
 {followed&&<span className="follow-symbol" aria-hidden="true">◎</span>}<span className="agent-identity" style={{color:badge.color}} aria-hidden="true">{badge.shape}</span>{placement.rich&&<span>{a.jobId}{followed&&total>1?` · ${index}/${total}`:''}</span>}</button></div></Html>}
 </group>;
}
export function Agents({fronts,s,partition,positions,focused,related,stale,reduced,width,onFollow,onNode,isPlainClick,reserved}:{fronts:Map<string,NodeFront>;reserved:ScreenRect[];s:Snapshot;partition:string;positions:{id:string;position:[number,number,number]}[];focused:string|null;related:boolean;stale:boolean;reduced:boolean;width:number;onFollow:(id:string)=>void;onNode:(id:string)=>void;isPlainClick:()=>boolean}){
 const{camera,size}=useThree();const motions=useRef(new AgentTransitions(arrivalDuration)).current;motions.observe(s);const[hovered,setHovered]=useState<string|null>(null);const[placements,setPlacements]=useState<Record<string,Placement>>({});const plan=visibleAgents(s,partition,width<700?10:18,2,focused,related);
 useFrame((_,delta)=>{motions.advance(delta,stale,reduced);const project=(x:number,y:number,z:number)=>{const v=new Vector3(x,y,z).project(camera);return{x:Math.round((v.x+1)*size.width/2),y:Math.round((1-v.y)*size.height/2),inside:v.z>=-1&&v.z<=1};};
  const candidates=plan.instances.flatMap(a=>{const p=positions.find(p=>p.id===a.nodeId)!.position,foot=agentFoot(fronts.get(a.nodeId)!,a.slot,walkProgress(motions.value(a.occurrence))),v=project(foot[0],foot[1]+.94,foot[2]);const pixels=.76*size.height/(2*Math.max(1,camera.position.distanceTo(new Vector3(...p)))*Math.tan(42*Math.PI/360)),followed=a.jobId===focused,rich=followed||a.key===hovered||(pixels>=22&&plan.instances.length<=6);return v.inside?[{id:a.key,x:v.x,y:v.y,w:rich?followed?132:68:24,h:rich?28:24,rich,priority:followed?100:a.key===hovered?90:10}]:[];});
  const overflow=plan.hidden.flatMap(h=>{const p=positions.find(p=>p.id===h.nodeId)!.position,v=project(p[0]+.65,p[1]+.4,p[2]+1.65);return v.inside?[{id:'overflow:'+h.nodeId,x:v.x,y:v.y,w:58,h:24,rich:false,priority:0}]:[];});const next=placeAgentBadges([...candidates,...overflow],reserved,size.width,size.height);setPlacements(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);
 });
 return <>{plan.instances.map(a=>{const pos=positions.find(p=>p.id===a.nodeId),job=s.state.jobs.find(j=>j.id===a.jobId)!;return pos?<Agent key={a.key} a={a} placement={placements[a.key]} followed={a.jobId===focused} index={job.allocations.findIndex(n=>n.nodeId===a.nodeId)+1} total={job.allocations.length} onHover={setHovered} front={fronts.get(a.nodeId)!} motions={motions} stale={stale} reduced={reduced} onFollow={onFollow} isPlainClick={isPlainClick}/>:null;})}{plan.hidden.map(h=>{const pos=positions.find(p=>p.id===h.nodeId),p=placements['overflow:'+h.nodeId];return pos&&p?<Html key={h.nodeId} position={[pos.position[0]+.65,pos.position[1]+.4,pos.position[2]+1.65]} center zIndexRange={[4,0]}><button className="agent-overflow" style={{width:58,height:24,transform:`translate(${p.x}px,${p.y}px)`}} onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();onNode(h.nodeId);}} aria-label={`${h.jobs} autres jobs regroupés sur ${h.nodeId} · inspecter`}>+{h.jobs} jobs</button></Html>:null;})}</>;
}
