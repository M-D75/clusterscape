import {useEffect, useMemo} from 'react';
import {BackSide, BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, MeshStandardMaterial} from 'three';
import {paintedGeometry} from './SceneryGeometry';

type Point = [number, number, number];
type Piece = [BufferGeometry, string];
type District = {corners: Point[]};
const circle = Math.PI * 2;
function smooth(a:number,b:number,x:number) {
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
}
function surface(x:number,z:number) {
  return Math.sin(x*.31+Math.sin(z*.27))*.42+Math.sin(z*.42-x*.16)*.33+Math.cos(x*.69+z*.51)*.25;
}

// Radial strips follow the actual campus silhouette. Every computational district
// and every direct route to the origin lies inside its support line.
export function makeLandscape(districts:District[], detailed=false) {
  const corners=districts.flatMap(d=>d.corners);
  function shore(angle:number) {
    const x=Math.cos(angle),z=Math.sin(angle);
    return Math.max(6,...corners.map(p=>p[0]*x+p[2]*z))+3+.65*Math.sin(3*angle)+.4*Math.cos(5*angle);
  }
  function point(angle:number,offset:number,y:number):Point {
    const r=shore(angle)+offset;
    return [r*Math.cos(angle),y,r*Math.sin(angle)];
  }
  const pos:number[]=[],col:number[]=[],indices:number[]=[];
  const basalt=new Color('#233441'),mineral=new Color('#515069'),asphalt=new Color('#22323b'),gravel=new Color('#35424b');
  const shoreStone=new Color('#37414f'),haze=new Color('#302f44'),colour=new Color();
  const segments=detailed?160:96;
  const shoreRadii=Array.from({length:segments},(_,i)=>shore(i/segments*circle));
  const rings=[
    ...Array.from({length:20},(_,i)=>({fraction:(i+1)/20,offset:0})),
    ...[.7,1.3,1.55,2,2.7,3.8,4.7,5.1,5.6,6.1,7,9,12,16,20,25,32,45,65,95,160,320,720].map(offset=>({fraction:1,offset}))
  ];
  pos.push(0,-.09,0); col.push(asphalt.r,asphalt.g,asphalt.b);
  for(const [j,ring] of rings.entries()) {
    for(let i=0;i<segments;i++){
      const a=i/segments*circle,edge=shoreRadii[i],r=edge*ring.fraction+ring.offset,x=r*Math.cos(a),z=r*Math.sin(a);
      const n=surface(x,z),d=ring.offset;
      // The service apron is flat. Beyond it a cut canal separates the island
      // from low shale banks and more distant ridgelines.
      const ridge=(2.6+1.5*Math.sin(5*a+.6)+1.2*Math.cos(9*a))*
        Math.exp(-((d-22)**2)/69) + (4+2.6*Math.sin(7*a)+1.4*Math.cos(13*a))*Math.exp(-((d-65)**2)/420);
      const y=d===0?-.09:-.09-1.08*smooth(1.3,2.7,d)*(1-smooth(4.2,5.7,d))
        +smooth(6,15,d)*(ridge+.68*n+.24)+.07*n*smooth(0,1.2,d);
      pos.push(x,y,z);
      if(d<1.55)colour.copy(asphalt).lerp(gravel,.4+n*.26);
      else colour.copy(basalt).lerp(d<6?shoreStone:mineral,Math.min(1,Math.max(0,.27+n*.22+Math.max(0,y)*.085)));
      colour.lerp(haze,smooth(32,170,d)*.88);
      col.push(colour.r,colour.g,colour.b);
      const here=1+j*segments+i,next=1+j*segments+(i+1)%segments;
      if(j===0)indices.push(0,next,here);
      else indices.push(here-segments,next,here,here-segments,next-segments,next);
    }
  }
  const ground=new BufferGeometry();
  ground.setAttribute('position',new Float32BufferAttribute(pos,3));
  ground.setAttribute('color',new Float32BufferAttribute(col,3));ground.setIndex(indices);ground.computeVertexNormals();

  // Independent water ribbon in the depression; it never sits beneath a node.
  const waterPos:number[]=[],waterIndex:number[]=[];
  for(let i=0;i<segments;i++){
    const a=i/segments*circle;
    for(const d of [1.3,5.9])waterPos.push(...point(a,d,-.43));
    const k=2*i,n=(k+2)%(segments*2);
    waterIndex.push(k,n+1,k+1,k,n,n+1);
  }
  const water=new BufferGeometry();
  water.setAttribute('position',new Float32BufferAttribute(waterPos,3));water.setIndex(waterIndex);water.computeVertexNormals();

  const buildings:Piece[]=[],lights:Piece[]=[];
  function box(parts:Piece[],p:Point,w:number,h:number,d:number,yaw:number,tint:string){
    parts.push([new BoxGeometry(w,h,d).rotateY(yaw).translate(...p),tint]);
  }
  // Three separated neighbourhoods, leaving open stretches of river and skyline.
  for(const [district,centre] of [-2.27,-.55,2.48].entries()){
    for(let j=0;j<7;j++){
      const a=centre+(j-3)*.10, offset=8.5+(j%3)*1.8;
      const [x,,z]=point(a,offset,0),yaw=Math.PI/2-a;
      const h=1.5+((j*7+district*3)%9)*.58;
      const w=1.12+(j%3)*.40,d=1.07+(j%2)*.48;
      const location=(dx:number,y:number,dz:number):Point=>[x+dx*Math.cos(yaw)+dz*Math.sin(yaw),y,z-dx*Math.sin(yaw)+dz*Math.cos(yaw)];
      const wall=['#33424f','#424456','#394953'][j%3];
      box(buildings,location(0,.24,0),w+.46,1.55,d+.48,yaw,'#34414a');
      box(buildings,location(0,h/2+.63,0),w,h,d,yaw,wall);
      box(buildings,location(-w*.1,h+.87,0),w*.73,.52,d*.76,yaw,wall);
      const tint=j%3===0?'#b668a2':'#6596a7';
      for(let floor=1;floor<h/.46;floor++){
        box(lights,location(-w*.07,.7+floor*.42,-d*.5-.009),w*(floor%3===0?.73:.45),.039,.014,yaw,tint);
      }
      if(j%3===0){
        box(lights,location(w*.5+.009,h*.58+.6,-d*.27),.018,h*.73,.06,yaw,tint);
        buildings.push([new CylinderGeometry(.025,.046,.78,6).translate(...location(0,h+1.5,0)),'#667180']);
      }
    }
  }
  // Low crossings and quay lamps; none of these decorative objects intercept clicks.
  const bridges=[-2.02,Math.atan2(.5,.48),2.36];
  for(const a of bridges){
    const yaw=Math.PI/2-a;
    box(buildings,point(a,3.44,.15),1.16,.22,6.1,yaw,'#525665');
    for(const side of [-1,1]){
      const [x,,z]=point(a,3.44,.32);
      box(buildings,[x+side*.56*Math.sin(a),.34,z-side*.56*Math.cos(a)],.065,.19,6.1,yaw,'#5e6570');
    }
    for(const d of [.7,5.95])box(lights,point(a,d,.275),.66,.018,.052,yaw,'#b99b83');
  }
  // The main promenade connects the bridge deck to the control plaza.
  const approach=bridges[1], yaw=Math.PI/2-approach, quay=shore(approach);
  const along=(distance:number,side:number,y:number):Point=>[
    distance*Math.cos(approach)+side*Math.sin(approach),y,
    distance*Math.sin(approach)-side*Math.cos(approach)];
  if(quay>3){
    box(buildings,along((quay+3)/2,0,.005),1.2,.15,quay-3,yaw,'#59616b');
    for(const side of [-.61,.61]){
      box(lights,along((quay+3)/2,side,.085),.036,.022,quay-3,yaw,'#cc9e83');
      for(let r=quay+6;r>3;r-=1.85){
        box(buildings,along(r,side,.46),.10,.59,.12,yaw,'#404a57');
        box(lights,along(r,side,.77),.12,.06,.14,yaw,'#ffe0ae');
      }
    }
  }
  // Layer the retaining walls along the terrace perimeter below the node decks.
  for(const {corners} of districts){
    for(let i=0;i<4;i++){
      const a=corners[i],b=corners[i+1],height=a[1];
      if(height<=0)continue;
      const length=Math.hypot(a[0]-b[0],a[2]-b[2]),rotation=Math.atan2(b[0]-a[0],b[2]-a[2]);
      for(const [fraction,width,tint] of [[.23,.72,'#544b56'],[.56,.42,'#62606a'],[.87,.20,'#686270']] as const){
        box(buildings,[(a[0]+b[0])/2,height*fraction,(a[2]+b[2])/2],width,.17,length+width,rotation,tint);
      }
    }
  }
  // Root ornamental beds on the inner quay. Leave each bridge landing clear.
  // Bake foliage into one static mesh, independent of snapshots and job activity.
  const plants:Piece[]=[];
  const palette=['#834e87','#ae5b91','#755b99','#945274','#526c67'];
  const beds=detailed?96:54;
  for(let i=0;i<beds;i++){
    const a=i/beds*circle+.014*Math.sin(i*17),radius=shore(a);
    if(bridges.some(b=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))*radius<1.6))continue;
    const [x,,z]=point(a,.27,-.09);
    for(let j=0;j<4;j++){
      const angle=i*2.39+j*1.52,size=.24+.11*(1+Math.sin(i*3+j));
      plants.push([new IcosahedronGeometry(1,0).scale(size*1.15,size*.77,size)
        .rotateY(angle).translate(x+Math.cos(angle)*.34,-.03+size*.45,z+Math.sin(angle)*.34),palette[(i+j)%palette.length]]);
    }
    if(i%6===0){
      const h=1.5+(i%5)*.15;
      plants.push([new CylinderGeometry(.057,.12,h,6).translate(x,h/2-.09,z),'#514652']);
      for(let j=0;j<5;j++){
        const angle=i+j*2.4,spread=j===0?0:.46;
        plants.push([new IcosahedronGeometry(1,detailed?1:0).scale(.61,.47,.59).rotateY(angle)
          .translate(x+spread*Math.cos(angle),h+(j===0?.34:-.09),z+spread*Math.sin(angle)),palette[(i+j)%4]]);
      }
    }
  }
  return {ground,water,plants:paintedGeometry(plants),buildings:paintedGeometry(buildings),lights:paintedGeometry(lights)};
}

const ignorePointer=()=>{};
// World-space material detail stays continuous across the radial mesh seams.
type StandardShader=Parameters<MeshStandardMaterial['onBeforeCompile']>[0];
function landscapeCoordinates(shader:StandardShader){
  shader.vertexShader='varying vec2 siteXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nsiteXZ=position.xz;');
  shader.fragmentShader='varying vec2 siteXZ;\n'+shader.fragmentShader;
}
function asphaltSurface(shader:StandardShader){
  landscapeCoordinates(shader);
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float strata=sin(siteXZ.x*.78+sin(siteXZ.y*.44)*2.3+siteXZ.y*.58);
    float aggregate=sin(siteXZ.x*11.7+siteXZ.y*7.3)*sin(siteXZ.y*9.4-siteXZ.x*4.8);
    float detailFade=1.-smoothstep(.035,.18,max(fwidth(siteXZ.x),fwidth(siteXZ.y)));
    diffuseColor.rgb *= .99+.045*strata+.055*aggregate*detailFade;
  `);
}
function canalSurface(shader:StandardShader){
  landscapeCoordinates(shader);
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float streak=sin(siteXZ.y*3.1+siteXZ.x*.68+sin(siteXZ.x*1.6));
    float pool=.5+.5*sin(siteXZ.x*.37-siteXZ.y*.25);
    diffuseColor.rgb += vec3(.025,.013,.043)*pool+vec3(.014,.028,.034)*smoothstep(.45,1.,streak)*pool;
  `);
}
function DistrictLandscape({districts,detailed}:{districts:District[];detailed:boolean}) {
  const model=useMemo(()=>makeLandscape(districts,detailed),[districts,detailed]);
  useEffect(()=>()=>{Object.values(model).forEach(g=>g.dispose());},[model]);
  return <>
    <mesh geometry={model.ground} raycast={ignorePointer}><meshStandardMaterial vertexColors onBeforeCompile={asphaltSurface} roughness={.96}/></mesh>
    <mesh geometry={model.water} raycast={ignorePointer}><meshStandardMaterial onBeforeCompile={canalSurface} color="#225263" metalness={.25} roughness={.24}/></mesh>
    <mesh geometry={model.plants} raycast={ignorePointer}><meshStandardMaterial vertexColors roughness={.96} flatShading/></mesh>
    <mesh geometry={model.buildings} raycast={ignorePointer}><meshStandardMaterial vertexColors roughness={.79}/></mesh>
    <mesh geometry={model.lights} raycast={ignorePointer}><meshBasicMaterial vertexColors/></mesh>
  </>;
}

const skyVertex=`
  varying vec3 skyDirection;
  void main(){
    skyDirection=position;
    vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=clip.xyww;
  }`;
const skyFragment=`
  varying vec3 skyDirection;
  uniform vec3 zenith, horizon, glow;
  void main(){
    vec3 dir=normalize(skyDirection);
    vec3 col=mix(horizon,zenith,smoothstep(-.02,.72,dir.y));
    vec3 sun=normalize(vec3(-.84,.105,-.43));
    float separation=length(dir-sun);
    float band=sin(dir.y*92.+2.4*sin(dir.x*7.+dir.z*4.));
    col+=glow*exp(-separation*3.6)*(.92+.08*band);
    col+=vec3(1.,.61,.31)*(1.-smoothstep(.030,.035,separation));
    col+=vec3(.18,.072,.062)*exp(-abs(dir.y-.085)*11.)*smoothstep(.3,1.,band);
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const skyColours={zenith:{value:new Color('#293351')},horizon:{value:new Color('#ab8290')},glow:{value:new Color('#ffad77')}};
export function CampusLandscape({districts,detailed,enabled,onGround}:{detailed:boolean;districts:District[];enabled:boolean;onGround:()=>void}) {
  return <>
    <color attach="background" args={[enabled?'#343246':'#11212b']}/>
    {enabled&&<mesh frustumCulled={false} renderOrder={-100} raycast={ignorePointer}><sphereGeometry args={[1,24,12]}/>
      <shaderMaterial vertexShader={skyVertex} fragmentShader={skyFragment} uniforms={skyColours} side={BackSide} depthWrite={false}/>
    </mesh>}
    <hemisphereLight args={[enabled?'#e1e4ff':'#e5f1ff','#546773',1.25]}/>
    <directionalLight position={[14,25,8]} color="#fff0db" intensity={1.8}/>
    {enabled&&<directionalLight position={[-14,9,-18]} color="#ffc197" intensity={1.05}/>}
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,enabled?-2:-.09,0]} onClick={e=>{e.stopPropagation();onGround();}}>
      <circleGeometry args={[1800,96]}/><meshStandardMaterial color={enabled?'#302f44':'#233440'} roughness={1}/>
    </mesh>
    {enabled&&<DistrictLandscape detailed={detailed} districts={districts}/>}
  </>;
}
