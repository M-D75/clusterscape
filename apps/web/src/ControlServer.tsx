import {controlStructure,controlGlazing,controlLights} from './ControlArchitecture';
import {Html} from '@react-three/drei';
import type {Snapshot} from '../../../packages/contracts';
import {simulatedControl} from '../../../packages/world/control';
export function ControlServer({s,position,selected,compact,onSelect}:{s:Snapshot;position:[number,number,number];selected:boolean;compact:boolean;onSelect:()=>void}){
 const t=simulatedControl(s);
 return <group position={position}>
 <group onClick={e=>{e.stopPropagation();onSelect();}}>
 <mesh geometry={controlStructure}><meshStandardMaterial vertexColors roughness={.68} metalness={.17} emissive={selected?'#132b36':'#000000'}/></mesh>
 <mesh geometry={controlGlazing}><meshPhysicalMaterial vertexColors transparent opacity={.21} roughness={.2} metalness={.12} depthWrite={false}/></mesh>
 <mesh geometry={controlLights}><meshBasicMaterial vertexColors/></mesh>
 </group>
 <Html position={[0,3.2,0]} center zIndexRange={[4,0]}><button className="control-server" style={{transform:'translateY(-90px)'}} aria-pressed={selected} onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();onSelect();}}><strong>▣ Serveur de contrôle</strong><small>Télémétrie simulée</small>{(!compact||selected)&&<><span>{t.accounts} comptes connectés · {t.ssh} sessions SSH</span><span>CPU {t.cpu} % · RAM {t.ram} %</span><span className="control-meters"><i style={{width:`${t.cpu}%`}}/><i style={{width:`${t.ram}%`}}/></span></>}</button></Html>
 </group>;
}
