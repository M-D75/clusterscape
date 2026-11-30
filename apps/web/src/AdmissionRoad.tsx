import {useEffect,useMemo} from 'react';
import {BufferGeometry,Float32BufferAttribute} from 'three';
type Point=[number,number,number];

export function roadPath(start:Point,end:Point):Point[] {
  const dx=end[0]-start[0],dz=end[2]-start[2],length=Math.hypot(dx,dz)||1;
  return Array.from({length:25},(_,i)=>{
    const t=i/24,bend=Math.sin(t*Math.PI)**2*Math.min(length*.09,1.35);
    const u=Math.min(1,t/Math.max(.4,1-2.7/length));
    const height=start[1]+(end[1]-start[1])*u*u*(3-2*u);
    return [start[0]+t*dx-bend*dz/length,height+.045,start[2]+t*dz+bend*dx/length];
  });
}
function pavement(path:Point[],width:number){
  const pos:number[]=[],uv:number[]=[],idx:number[]=[];
  let distance=0;
  path.forEach((p,i)=>{
    const prev=path[Math.max(0,i-1)],next=path[Math.min(path.length-1,i+1)];
    const dx=next[0]-prev[0],dz=next[2]-prev[2],len=Math.hypot(dx,dz)||1;
    distance+=Math.hypot(p[0]-prev[0],p[2]-prev[2]);
    for(const side of [-.59,-.5,.5,.59]){
      pos.push(p[0]+side*width*dz/len,Math.abs(side)>.5?-.08:p[1],p[2]-side*width*dx/len);uv.push(side+.5,distance);
    }
    const k=4*i;if(i)for(let j=0;j<3;j++)idx.push(k-4+j,k+j,k-3+j,k-3+j,k+j,k+1+j);
  });
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
const vert=`varying vec2 lane;void main(){lane=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const frag=`
varying vec2 lane;uniform float dim;
void main(){
 if(lane.x<0. || lane.x>1.){gl_FragColor=vec4(.19,.23,.26,1.);return;}
 float edge=min(lane.x,1.-lane.x);
 float aa=max(fwidth(lane.x),.002);
 float kerb=1.-smoothstep(.055-aa,.055+aa,edge);
 float stripe=1.-smoothstep(.012,.012+aa,abs(edge-.085));
 float centre=(1.-smoothstep(.009,.009+aa,abs(lane.x-.5)))*smoothstep(.26,.34,fract(lane.y*.75))*(1.-smoothstep(.77,.85,fract(lane.y*.75)));
 float grit=sin(lane.y*9.+lane.x*13.)*.003;
 vec3 col=mix(vec3(.028,.044,.055)+grit,vec3(.11,.14,.15),kerb);
 col+=vec3(.12,.57,.45)*(stripe+.14*exp(-abs(edge-.085)*24.));
 col+=vec3(.23,.20,.14)*centre;
 gl_FragColor=vec4(col*dim,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function AdmissionRoad({path,width,dim}:{path:Point[];width:number;dim:boolean}){
  const g=useMemo(()=>pavement(path,width),[path,width]);
  useEffect(()=>()=>g.dispose(),[g]);
  const uniforms=useMemo(()=>({dim:{value:dim?.36:1}}),[dim]);
  return <mesh geometry={g} raycast={()=>{}}><shaderMaterial uniforms={uniforms} vertexShader={vert} fragmentShader={frag} polygonOffset polygonOffsetFactor={-1}/></mesh>;
}
