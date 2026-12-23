import {BoxGeometry, BufferGeometry, CylinderGeometry, TorusGeometry} from 'three';
import {paintedGeometry} from './SceneryGeometry';

type Piece=[BufferGeometry,string];
function box(x:number,y:number,z:number,w:number,h:number,d:number,c:string):Piece {
  return [new BoxGeometry(w,h,d).translate(x,y,z),c];
}
const steel='#445764', ivory='#d4c6a7', dark='#27323c';
export const serviceSpine=paintedGeometry([
  box(0,.15,1.04,1.25,.13,.16,steel),
  box(0,.23,1.04,1.19,.04,.14,ivory),
  box(0,.16,1.13,.32,.034,.018,'#efc68b')
]);

// Unit-radius horizontal turbine. The housing, rim and clamps share a draw call.
export const cpuFaceRadius=.68;
export const turbineHousing=paintedGeometry([
  [new CylinderGeometry(.99,1,.20,48).translate(0,.10,0),steel],
  [new CylinderGeometry(.96,.98,.08,48).translate(0,.23,0),'#315978'],
  [new CylinderGeometry(cpuFaceRadius+.022,cpuFaceRadius+.032,.07,64).translate(0,.30,0),dark],
  [new TorusGeometry(cpuFaceRadius+.018,.014,6,64).rotateX(-Math.PI/2).translate(0,.339,0),ivory],
  ...Array.from({length:8},(_,i):Piece=>[
    new BoxGeometry(.09,.10,.12).translate(0,.245,.97).rotateY(i*Math.PI/4),steel])
]);
export const turbineBlades=paintedGeometry(Array.from({length:28},(_,i)=>[
  new BoxGeometry(.070,.072,.235).rotateZ(.30).rotateY(.40).translate(0,.283,.845).rotateY(i*Math.PI/14),'#438ede'
]));
// One shared static mesh per distinct marking, independent of telemetry and zoom.
const capacityRims=new Map<number,BufferGeometry>();
export function cpuCapacityRim(cpus:number){
  const key=Math.min(cpus,129);
  const cached=capacityRims.get(key);
  if(cached)return cached;
  const teeth=Math.ceil(Math.min(key,128)/2);
  const groups=Math.ceil(teeth/4);
  const pitch=Math.min(.76,2*Math.PI/groups);
  const pieces:Piece[]=[
    [new TorusGeometry(1.035,.068,8,72).rotateX(-Math.PI/2).translate(0,.225,0),steel]
  ];
  for(let i=0;i<teeth;i++){
    const group=Math.floor(i/4);
    const groupSize=Math.min(4,teeth-group*4);
    const step=pitch*.18;
    const angle=(group-(groups-1)/2)*pitch+(i%4-(groupSize-1)/2)*step;
    const half=key<=128&&key%2===1&&i===teeth-1;
    const tooth=new BoxGeometry(step*.82*(half?.5:1),.093,.15);
    pieces.push([tooth.translate(0,.308,1.035).rotateY(angle),'#fff0cc']);
  }
  if(key>128){
    pieces.push(box(0,.39,1.035,.19,.035,.057,ivory),box(0,.39,1.035,.057,.036,.19,ivory));
  }
  const geometry=paintedGeometry(pieces);
  capacityRims.set(key,geometry);
  return geometry;
}
export const cassette=paintedGeometry([
  box(0,.30,0,.27,.52,.36,'#945d3f'),box(0,.06,0,.30,.10,.40,steel),
  ...Array.from({length:7},(_,i)=>box(-.128+i*.043,.35,0,.023,.56,.37,'#efaa67'))
]);
