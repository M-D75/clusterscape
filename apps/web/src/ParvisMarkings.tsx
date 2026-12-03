import {useEffect,useMemo} from 'react';
import {CanvasTexture,SRGBColorSpace} from 'three';

type Parvis={id:string;position:[number,number,number]};

function surfaceTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=512;
  canvas.height=256;
  const brush=canvas.getContext('2d')!;
  // The upper edge meets the shelter. Leave clear asphalt between markings.
  brush.fillStyle='#414b51';
  brush.fillRect(22,22,467,13);
  brush.fillStyle='#222e36';
  for(let x=26;x<486;x+=9)brush.fillRect(x,25,4,7);
  brush.fillStyle='#bcbaa6';
  for(let y=53;y<226;y+=35)brush.fillRect(194,y,120,15);
  brush.fillStyle='#424a50';
  brush.strokeStyle='#717575';
  brush.lineWidth=2;
  brush.beginPath();
  brush.roundRect(44,81,91,66,8);
  brush.fill();
  brush.stroke();
  brush.fillStyle='#242e34';
  for(const x of [52,127])for(const y of [89,139]){
    brush.beginPath();brush.arc(x,y,2,0,Math.PI*2);brush.fill();
  }
  brush.strokeStyle='#9b8057';
  brush.lineWidth=4;
  brush.beginPath();brush.moveTo(42,130);brush.lineTo(42,151);brush.lineTo(65,151);brush.stroke();
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  return texture;
}

export function ParvisMarkings({zones}:{zones:Parvis[]}){
  const texture=useMemo(surfaceTexture,[]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return <>{zones.map(({id,position:[x,y,z]})=>{
    const yaw=Math.atan2(x,z);
    return <mesh key={id} raycast={()=>{}} rotation={[-Math.PI/2,yaw,0,'YXZ']}
      position={[x+1.40*Math.sin(yaw),y+.09,z+1.40*Math.cos(yaw)]}>
      <planeGeometry args={[2.38,1.14]}/>
      <meshStandardMaterial map={texture} transparent depthWrite={false} roughness={.96} polygonOffset polygonOffsetFactor={-1}/>
    </mesh>;
  })}</>;
}
