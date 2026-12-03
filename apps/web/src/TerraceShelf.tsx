import {useEffect,useMemo} from 'react';
import {BufferGeometry,Color,Float32BufferAttribute,MeshStandardMaterial} from 'three';

type Terrace={x:number;z:number;width:number;depth:number;entry:[number,number,number]};

// Keep the rectangular layout for placement, but use an organic shelf for rendering.
export function shelfPerimeter(w:number,d:number,seed:number){
  const halfX=w/2,halfZ=d/2;
  const radius=Math.min(1.7,halfX*.48,halfZ*.48);
  const corners=[[-halfX+radius,-halfZ+radius,Math.PI],
    [-halfX+radius,halfZ-radius,Math.PI/2],
    [halfX-radius,halfZ-radius,0],[halfX-radius,-halfZ+radius,-Math.PI/2]];
  const edge:{x:number;z:number;nx:number;nz:number;wave:number}[]=[];
  function append(x:number,z:number,nx:number,nz:number){
    const texture=.55*Math.sin(x*1.03+z*.74+seed)+.26*Math.sin(x*.48-z*1.44+seed*.7);
    // Keep the front approach nearly planar; the side and rear get the stronger shape.
    const front=Math.max(0,-nz);
    const drift=(.26+texture*.84)*(1-.9*front);
    edge.push({x:x+nx*drift,z:z+nz*drift,nx,nz,
      wave:(.65+.24*Math.sin(x*1.73+z*.87+seed)+.11*Math.cos(z*2.7-x))*(1-.82*front)});
  }
  for(const [i,[cx,cz,a]] of corners.entries()){
    for(let j=0;j<=5;j++){
      const angle=a+Math.PI/2*(1-j/5),nx=Math.cos(angle),nz=Math.sin(angle);
      append(cx+radius*nx,cz+radius*nz,nx,nz);
    }
    const nx=Math.cos(a),nz=Math.sin(a);
    const [nextX,nextZ]=corners[(i+1)%4];
    const count=Math.ceil(Math.hypot(nextX-cx,nextZ-cz)/.65);
    for(let j=1;j<count;j++){
      const t=j/count;
      append(cx+(nextX-cx)*t+radius*nx,cz+(nextZ-cz)*t+radius*nz,nx,nz);
    }
  }
  return edge;
}

export const shelfRings=[[1,.25],[.94,.04],[.80,.04],[.66,.08],[.46,.08],[.29,.83],[0,1.15]] as const;

export function shelfGeometry(w:number,d:number,h:number,seed:number){
  const pos:number[]=[],col:number[]=[],indices:number[]=[];
  const basalt=new Color('#424c57'),lichen=new Color('#626851'),strata=new Color('#747079'),deck=new Color('#586268');
  const deckEdge=new Color('#505b5e'),deckTone=new Color();
  function vertex(x:number,y:number,z:number,c:Color){
    pos.push(x,y,z);col.push(c.r,c.g,c.b);
  }
  vertex(0,h-.015,0,deck);
  const edge=shelfPerimeter(w,d,seed);
  const n=edge.length;
  for(const [ring,[level,spread]] of shelfRings.entries()){
    for(const [i,p] of edge.entries()){
      const distance=spread*p.wave;
      const y=ring===0?h-.015:level===0?-.5:h*level+(level===.29?.08*Math.sin(i+seed):0);
      vertex(p.x+p.nx*distance,y,p.z+p.nz*distance,ring===0?deckTone.copy(deck).lerp(deckEdge,p.wave):ring===2?strata:ring===3?lichen:basalt);
      const a=1+ring*n+i,b=1+ring*n+(i+1)%n;
      if(ring===0)indices.push(0,a,b);
      else indices.push(a-n,a,b,b-n,a-n,b);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new Float32BufferAttribute(col,3));geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

// Continuous, world-aligned mineral grain also shades the ground between terraces.
export function mineralSurface(shader:Parameters<MeshStandardMaterial['onBeforeCompile']>[0]){
  shader.vertexShader='varying vec2 mineralXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nmineralXZ=(modelMatrix*vec4(position,1.)).xz;');
  shader.fragmentShader=`varying vec2 mineralXZ;
    float mineralHash(vec2 p){return fract(sin(dot(mod(p,251.),vec2(27.1,61.7)))*4375.13);}
    float mineralNoise(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(mineralHash(i),mineralHash(i+vec2(1,0)),f.x),
                 mix(mineralHash(i+vec2(0,1)),mineralHash(i+1.),f.x),f.y);
    }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 p=mineralXZ;
    float broad=mineralNoise(p*.47+mineralNoise(p*.19)*1.8);
    float grain=mineralNoise(p*14.)-.5;
    float fade=1.-smoothstep(.025,.16,length(fwidth(p)));
    diffuseColor.rgb*=.79+.41*broad+.23*grain*fade;
    diffuseColor.rgb+=vec3(.017,.010,.005)*smoothstep(.45,.82,broad);
  `);
}

export function TerraceShelf({terrace,selected}:{terrace:Terrace;selected:boolean}){
  const {x,z,width,depth,entry}=terrace;
  const geometry=useMemo(()=>shelfGeometry(width,depth,entry[1],x+z),[width,depth,entry,x,z]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh position={[x,0,z]} rotation={[0,Math.atan2(entry[0],entry[2]),0]} geometry={geometry} raycast={()=>{}}>
    <meshStandardMaterial vertexColors color={selected?'#c3f4dc':'white'} onBeforeCompile={mineralSurface} roughness={.95}/>
  </mesh>;
}
