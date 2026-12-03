import {shelfPerimeter,shelfRings} from './TerraceShelf';
import {useEffect, useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import {BufferGeometry, DoubleSide, Float32BufferAttribute} from 'three';

type Terrace = {width:number; depth:number; x:number; z:number; entry:[number,number,number]};

export function ribbonGeometry(width:number, depth:number, height:number, detailed=false,seed=0) {
  const vertices:number[]=[], coords:number[]=[], indices:number[]=[];
  const edge=detailed?shelfPerimeter(width,depth,seed):null;
  const bands=detailed?[shelfRings[1],shelfRings[3]]:[[.56,.216],[.87,.106]];
  for(const [fraction,offset] of bands){
    const x=width/2+offset, z=depth/2+offset;
    const points=edge?edge.map(p=>[p.x+p.nx*(p.wave*offset+.025),p.z+p.nz*(p.wave*offset+.025)]):
      [[-x,-z],[x,-z],[x,z],[-x,z]];
    if(edge)points.reverse(); // Preserve the direction of the original light animation.
    points.push(points[0]);
    const lengths=points.map(([cx,cz],i)=>i?Math.hypot(cx-points[i-1][0],cz-points[i-1][1]):0);
    const perimeter=lengths.reduce((sum,n)=>sum+n,0);
    const repeats=Math.max(1,Math.round(perimeter/7));
    let distance=0;
    const first=vertices.length/3;
    points.forEach(([cx,cz],i)=>{
      distance+=lengths[i];
      for(const side of [-1,1]){
        vertices.push(cx,height*fraction+side*.044,cz);
        coords.push(repeats*distance/perimeter+(fraction>.8?.28:0),side);
      }
      const k=first+i*2;
      if(i)indices.push(k-2,k-1,k,k,k-1,k+1);
    });
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new Float32BufferAttribute(coords,2));
  geo.setIndex(indices);
  return geo;
}

const vertexShader=`
varying vec2 lane;
void main(){
  lane=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader=`
uniform float phase, activity, emphasis;
varying vec2 lane;
void main(){
  float crest=pow(.5+.5*cos(6.2831853*(lane.x-phase)),5.);
  float core=1.-smoothstep(.2,1.,abs(lane.y));
  vec3 colour=mix(vec3(.026,.092,.10),vec3(.11,.76,.61),
    activity*(.12+.88*crest)*(.58+.42*core));
  gl_FragColor=vec4(colour*emphasis,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const ignorePointer=()=>{};

export function TerraceLights({terrace,running,paused,dim,detailed=false}:{terrace:Terrace;running:number;paused:boolean;dim:boolean;detailed?:boolean}){
  const {width,depth,entry,x,z}=terrace;
  const geometry=useMemo(()=>ribbonGeometry(width,depth,entry[1],detailed,x+z),[width,depth,entry[1],detailed,x,z]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  const uniforms=useMemo(()=>({phase:{value:0},activity:{value:0},emphasis:{value:1}}),[]);
  // Keep the same speed scale across clusters; a telemetry update preserves phase.
  const intensity=Math.log1p(running)/(2+Math.log1p(running));
  useFrame((_,dt)=>{
    uniforms.activity.value=running ? .48+.52*intensity : 0;
    uniforms.emphasis.value=dim?.35:1;
    if(running && !paused) uniforms.phase.value=(uniforms.phase.value+Math.min(dt,.1)*(.055+.65*intensity))%1;
  });
  return <mesh position={[x,0,z]} rotation={[0,Math.atan2(entry[0],entry[2]),0]} geometry={geometry} raycast={ignorePointer}>
    <shaderMaterial uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader} side={DoubleSide}/>
  </mesh>;
}
