import {unknownPlaque} from './UnknownPlaque';
import {Html} from '@react-three/drei';
import {CylinderGeometry} from 'three';
import {cpuCapacityRim,gpuRack,storagePlatter,turbineBlades,turbineHousing,cpuFaceRadius} from './ComputeArchitecture';
import {resourceTitles,resourceText,share,coverage,type ResourceMetric,type ResourceTotal,type PartitionTotals} from '../../../packages/world/partition-resources';
import type {BeaconOffset} from '../../../packages/world/overlays';

const base=new CylinderGeometry(.76,.90,.30,8);
const pedestal=new CylinderGeometry(.62,.67,.10,8);
const tank=new CylinderGeometry(.46,.46,1,24);
const tint={cpu:'#acf1ce',gpu:'#f5bd81',memory:'#bf9be8',storage:'#70dcd2'};
export function PartitionBeacon({metric,total,max,name,position,offset,width,selected,onOpen,isClick}:{
  metric:ResourceMetric;total:ResourceTotal;max:number;name:string;position:[number,number,number];
  offset?:BeaconOffset;width:number;selected:boolean;onOpen:()=>void;isClick:()=>boolean;
}){
  const ratio=share(total),value=resourceText(metric,total),note=coverage(total);
  const size=.67+.48*Math.sqrt(total.capacity/(max||1));
  const levels=Math.min(4,Math.ceil(total.capacity));
  const coating=<meshStandardMaterial vertexColors/>;
  const pct=ratio===null?(total.capacity||total.missingInventory?'?':'—'):Math.round(100*ratio)+' %';
  return <group name={'partition-beacon-'+metric} position={position} onClick={e=>{e.stopPropagation();if(isClick())onOpen();}}>
    <mesh name="resource-platform" position={[0,-position[1]/2,0]}>
      <cylinderGeometry args={[1.58,1.86,position[1],8]}/><meshStandardMaterial color="#516677" flatShading/>
    </mesh>
    <group scale={1.5}><mesh geometry={base} position={[0,.15,0]}><meshStandardMaterial color={selected?'#bfac80':'#637683'}/></mesh>
    <mesh geometry={pedestal} position={[0,.35,0]}><meshStandardMaterial color="#b4b1a3"/></mesh>
    {total.capacity>0&&<group position={[0,.41,0]} scale={size}>
      {metric==='cpu'&&<group rotation={[.65,0,0]}>
        <mesh geometry={turbineHousing}>{coating}</mesh><mesh geometry={cpuCapacityRim(total.capacity)}>{coating}</mesh><mesh geometry={turbineBlades}>{coating}</mesh>
        {!!ratio&&<mesh position={[0,.34,0]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[cpuFaceRadius,48,Math.PI/2,2*Math.PI*ratio]}/><meshBasicMaterial color={tint.cpu}/></mesh>}
      </group>}
      {metric==='gpu'&&<group scale={1.35}><mesh geometry={gpuRack(total.capacity)}>{coating}</mesh>
        {!!ratio&&<mesh position={[(ratio-1)*.29,.40,.55]} scale={[.58*ratio,.025,.17]}><boxGeometry/><meshBasicMaterial color={tint.gpu}/></mesh>}
      </group>}
      {metric==='memory'&&<group><mesh geometry={tank} position={[0,.56,0]}><meshStandardMaterial wireframe color={tint.memory}/></mesh>
        {!!ratio&&<mesh geometry={tank} position={[0,.06+ratio/2,0]} scale={[.91,ratio,.91]}><meshStandardMaterial color={tint.memory}/></mesh>}
      </group>}
      {metric==='storage'&&Array.from({length:levels},(_,i)=>{
        const fill=Math.max(0,Math.min(1,(ratio??0)*levels-i));
        return <group key={i} position={[0,i*.24,0]} scale={[1.65,1,1.65]}>
          <mesh geometry={storagePlatter}>{coating}</mesh>
          {fill>0&&<mesh position={[0,.09+.073*fill,0]}><cylinderGeometry args={[.34,.34,.146*fill,24]}/><meshBasicMaterial color={tint.storage}/></mesh>}
        </group>;
      })}
    </group>}
    {ratio===null&&(total.capacity>0||total.missingInventory>0)&&<mesh position={[0,.52,.73]} rotation={[-.5,0,0]}>
      <planeGeometry args={[.70,.30]}/><meshBasicMaterial map={unknownPlaque()}/>
    </mesh>}
    </group>
    {offset&&<Html position={[0,2.25,0]} zIndexRange={[3,0]} style={{pointerEvents:'none'}}>
      <div className="beacon-anchor">
      {<svg aria-hidden="true"><line x1={0} y1={0} x2={offset.x-Math.sign(offset.x)*width/2} y2={offset.y}/></svg>}
      <button className="beacon-label resource-beacon-label" style={{width,left:offset.x-width/2,top:offset.y-12}} aria-pressed={selected}
        aria-label={name+' · '+resourceTitles[metric]+' · '+value+' '+note} title={value+' · '+resourceTitles[metric]+' '+note}
        onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();onOpen();}}>
        {ratio!==null&&<i aria-hidden="true" style={{position:'absolute',bottom:0,left:0,width:(100*ratio)+'%',height:2,background:tint[metric]}}/>}
        {name} · {pct}{ratio!==null&&note?' *':''}
      </button></div></Html>}
  </group>;
}
export function PartitionResourceCard({name,totals,onFrame}:{name:string;totals:PartitionTotals;onFrame:()=>void}){
  return <section className="partition-resource-card" aria-labelledby="resource-card-title">
    <h3 id="resource-card-title" tabIndex={-1}>Partition {name}</h3>
    {(Object.keys(resourceTitles) as ResourceMetric[]).map(metric=>{
      const t=totals[metric],ratio=share(t);
      return <div key={metric}><strong>{resourceTitles[metric]}</strong><span>{resourceText(metric,t)}</span>
        {ratio!==null&&<progress value={ratio} max={1} aria-label={resourceTitles[metric]} style={{accentColor:tint[metric]}}/>}
        {coverage(t)&&<small>{coverage(t)}{t.known>0&&t.known<t.equipped?' · capacité inventoriée : '+t.capacity.toLocaleString('fr-FR')+' '+(metric==='storage'?'Tio':'Gio'):''}</small>}</div>;
    })}
    <button onClick={onFrame}>Cadrer les nœuds</button>
  </section>;
}
