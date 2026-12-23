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
// One shared draw call for a rack, including its cards and fixed retaining clips.
const gpuRacks=new Map<number,BufferGeometry>();
export function gpuRack(capacity:number){
  const slots=Math.min(capacity,8);
  const cached=gpuRacks.get(slots);
  if(cached)return cached;
  const pieces:Piece[]=[
    box(0,.08,0,.68,.12,1.30,dark),
    ...[-1,1].map(side=>box(side*.32,.23,0,.048,.29,1.30,steel)),
    box(0,.23,-.62,.65,.29,.05,steel),
    box(0,.23,.55,.65,.30,.21,steel)
  ];
  const pitch=1.04/slots;
  for(let i=0;i<slots;i++){
    const z=-.60+(i+.5)*pitch;
    pieces.push(box(0,.24,z,.54,.24,pitch*.82,'#a76543'),
      box(-.27,.28,z,.055,.12,pitch*.39,ivory),box(.27,.28,z,.055,.12,pitch*.39,ivory));
    for(let fin=0;fin<10;fin++)pieces.push(box((fin-4.5)*.046,.37,z,.025,.065,pitch*.78,'#f3a268'));
  }
  const geometry=paintedGeometry(pieces);
  gpuRacks.set(slots,geometry);
  return geometry;
}

// A silver lip frames each level; the occupied band rises between the lips.
function platterTier(top:number,bottom:number,height:number,y:number,color:string):Piece {
  return [new CylinderGeometry(top,bottom,height,32).translate(0,y,0),color];
}
function platterParts():Piece[] {
  return [
    platterTier(.352,.31,.033,.059,'#b7cbd3'),
    platterTier(.35,.352,.014,.082,'#e1e9e9'),
    platterTier(.328,.328,.14,.16,'#95aab7'),
    platterTier(.335,.348,.016,.24,'#c7d7da'),
    platterTier(.298,.335,.015,.255,'#d9e3df'),
    platterTier(.054,.065,.27,.156,'#819ca8')
  ];
}
export const storagePlatter=paintedGeometry(platterParts());
export const detailedStoragePlatter=paintedGeometry([
  ...platterParts(),
  // Two fine concentric tracks, a keyed hub, and three fasteners on the cover.
  ...[.145,.257].map((r):Piece=>[
    new TorusGeometry(r,.004,5,40).rotateX(-Math.PI/2).translate(0,.264,0),'#798f9a']),
  platterTier(.093,.108,.024,.274,'#c69c70'),
  platterTier(.059,.073,.018,.295,'#e0c49d'),
  ...[0,1,2].map((i):Piece=>[
    new CylinderGeometry(.014,.019,.012,6).translate(0,.269,.213).rotateY(2*Math.PI*i/3),'#647b87'])
]);
export const storageFoot=paintedGeometry([
  platterTier(.36,.385,.042,.024,'#8fa6b0'),
  platterTier(.31,.36,.025,.057,'#c6d6d7')
]);
