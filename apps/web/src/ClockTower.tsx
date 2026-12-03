import type {BeaconOffset} from '../../../packages/world/overlays';
import {useEffect,useMemo} from 'react';
import {Html} from '@react-three/drei';
import {BoxGeometry,BufferGeometry,CanvasTexture,CylinderGeometry,SRGBColorSpace,TorusGeometry} from 'three';
import type {Snapshot} from '../../../packages/contracts';
import {beaconReading} from '../../../packages/world/beacon';
import {paintedGeometry} from './SceneryGeometry';

function beaconBody(height:number) {
  const pieces:[BufferGeometry,string][]=[
    [new CylinderGeometry(.48,.63,.24,8).translate(0,.12,0),'#59636b'],
    [new CylinderGeometry(.48,.51,.055,8).translate(0,.263,0),'#c4a378'],
    [new BoxGeometry(.34,height-.30,.32).translate(0,(height+.30)/2,0),'#324751']
  ];
  for(const side of [-1,1]){
    pieces.push([new BoxGeometry(.16,height*.72,.31).rotateZ(-side*.16).translate(side*.28,.29+height*.34,0),'#485962'],
      [new BoxGeometry(.25,.36,.4).rotateZ(-side*.39).translate(side*.34,height-.24,0),'#cec0a3']);
  }
  pieces.push([new CylinderGeometry(.59,.59,.36,8).rotateX(Math.PI/2).translate(0,height+.24,0),'#485b64']);
  for(const side of [-1,1]) pieces.push([new TorusGeometry(.50,.034,6,40).translate(0,height+.24,side*.195),'#c3a377']);
  return paintedGeometry(pieces);
}
function dialTexture(label:string,tint:string){
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d')!;
  ctx.fillStyle='#19232a';ctx.fillRect(0,0,256,256);
  ctx.strokeStyle=tint;ctx.lineWidth=4;
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    ctx.beginPath();ctx.moveTo(128+Math.cos(a)*109,128+Math.sin(a)*109);
    ctx.lineTo(128+Math.cos(a)*119,128+Math.sin(a)*119);ctx.stroke();
  }
  ctx.fillStyle=tint;ctx.font='bold 80px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(label,128,128,202);
  const texture=new CanvasTexture(c);texture.colorSpace=SRGBColorSpace;
  return texture;
}
export function ClockTower({showDays,partition,position,dim,overview,offset,width,selected,onSelect,info}:{showDays:boolean;offset?:BeaconOffset;width:number;selected:boolean;onSelect:()=>void;info:string;partition:Snapshot['topology']['partitions'][number];position:[number,number,number];dim:boolean;overview:boolean}) {
  const r=beaconReading(partition.limitHours,partition.limitUnlimited);
  const body=useMemo(()=>beaconBody(r.height),[r.height]);
  const textures=useMemo(()=>{
    const hours=dialTexture(r.label,r.tint);
    const days=r.daysLabel===r.label?hours:dialTexture(r.daysLabel,r.tint);
    return {hours,days};
  },[r.label,r.daysLabel,r.tint]);
  useEffect(()=>()=>body.dispose(),[body]);
  useEffect(()=>()=>{textures.hours.dispose();if(textures.days!==textures.hours)textures.days.dispose();},[textures]);
  const description=r.daysLabel===r.label?r.description:r.description+' ('+r.daysLabel+')';
  return <group position={position} rotation={[0,.42,0]}>
    <mesh geometry={body}><meshStandardMaterial vertexColors color={dim?'#74818a':'white'} roughness={.73}/></mesh>
    {[-1,1].map(side=><mesh key={side} position={[0,r.height+.24,side*.206]} rotation={[0,side===1?0:Math.PI,0]}>
      <circleGeometry args={[.49,40]}/><meshBasicMaterial map={showDays?textures.days:textures.hours} color={dim?'#82878c':'white'}/>
    </mesh>)}
    {Array.from({length:r.bands},(_,i)=><mesh key={i} position={[0,.42+i*.28,0]}>
      <cylinderGeometry args={[.263,.263,.083,8]}/><meshBasicMaterial color={dim?'#786e62':r.tint}/>
    </mesh>)}
    {partition.limitUnlimited&&<mesh position={[0,r.height+.24,0]}><torusGeometry args={[.62,.038,6,40]}/><meshBasicMaterial color={dim?'#506e69':r.tint}/></mesh>}
    {offset&&<Html position={[0,r.height+.24,0]} zIndexRange={[3,0]} style={{pointerEvents:'none'}}>
      <div className="beacon-anchor" style={{opacity:dim?.55:1}}>
        {Math.abs(offset.y)>20&&<svg aria-hidden="true"><line x1={0} y1={0} x2={offset.x-Math.sign(offset.x)*width/2} y2={offset.y}/></svg>}
        <button className="beacon-label" style={{width,left:offset.x-width/2,top:offset.y-12}} aria-pressed={selected}
          aria-label={partition.name+' · durée maximale par job · '+description+' · '+info}
          title={partition.name+' · '+description+' · '+info}
          onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();onSelect();}}>
          <span>{partition.name}</span>{overview&&<b> · {showDays?r.daysLabel:r.label}</b>}
        </button>
      </div>
    </Html>}
  </group>;
}
