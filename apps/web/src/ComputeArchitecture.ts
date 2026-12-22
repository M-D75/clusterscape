import {BoxGeometry, BufferGeometry, CylinderGeometry, ExtrudeGeometry, Shape, TorusGeometry, Vector2} from 'three';
import {paintedGeometry} from './SceneryGeometry';

type Piece=[BufferGeometry,string];
function box(x:number,y:number,z:number,w:number,h:number,d:number,c:string):Piece {
  return [new BoxGeometry(w,h,d).translate(x,y,z),c];
}
function tier(w:number,d:number,y:number,h:number,cut:number,tint:string):Piece {
  const x=w/2,z=d/2;
  const profile=[[-x+cut,-z],[x-cut,-z],[x,-z+cut],[x,z-cut],[x-cut,z],[-x+cut,z],[-x,z-cut],[-x,-z+cut]];
  const g=new ExtrudeGeometry(new Shape(profile.map(([a,b])=>new Vector2(a,b))),{depth:h,bevelEnabled:false});
  return [g.rotateX(-Math.PI/2).translate(0,y,.12),tint];
}
const steel='#445764', ivory='#d4c6a7', dark='#27323c';
export const computeHall=paintedGeometry([
  tier(.91,1.23,.08,.40,.12,ivory),tier(.99,1.26,.48,.10,.14,dark),
  tier(.91,1.13,.58,.13,.12,steel),tier(.77,.96,.71,.06,.10,'#697781'),
  tier(.55,.64,.77,.07,.08,steel),box(0,.27,.746,.32,.33,.04,dark),
  box(0,.43,.775,.27,.028,.03,'#ebbf78'),box(0,.11,.83,.43,.075,.16,'#899193'),
  ...[-1,1].flatMap(side=>[box(side*.37,.29,.66,.11,.41,.14,ivory),
    box(side*.47,.30,.12,.07,.15,.65,steel)]),
  ...Array.from({length:6},(_,i)=>box(-.22+i*.088,.847,.12,.045,.025,.34,dark))
]);
export const turbine=paintedGeometry([
  [new CylinderGeometry(.19,.20,.33,16).rotateX(Math.PI/2),'#4089b8'],
  [new TorusGeometry(.177,.026,6,20).translate(0,0,.17),'#9bb9c8'],
  [new CylinderGeometry(.154,.154,.02,16).rotateX(Math.PI/2).translate(0,0,.17),dark],
  box(0,-.18,0,.33,.12,.32,steel)
]);
export const impeller=paintedGeometry(Array.from({length:7},(_,i)=>[
  new BoxGeometry(.043,.116,.024).rotateZ(-.35).translate(0,.085,0).rotateZ(i*2*Math.PI/7),'#90d5ff'
]));
export const cassette=paintedGeometry([
  box(0,.30,0,.27,.52,.36,'#945d3f'),box(0,.06,0,.30,.10,.40,steel),
  ...Array.from({length:7},(_,i)=>box(-.128+i*.043,.35,0,.023,.56,.37,'#efaa67'))
]);

// A ribbed spine and a raised sleeve share the length of the turbine bank.
export const cpuRailLength=1.28;
export const cpuRail=paintedGeometry([
  box(0,0,0,.25,.07,cpuRailLength,dark),
  ...Array.from({length:8},(_,i)=>box(0,.045,cpuRailLength*((i+.5)/8-.5),.26,.045,.04,'#b0c1cb')),
  ...[-1,1].map(side=>box(0,-.10,side*.56,.13,.20,.09,steel))
]);
