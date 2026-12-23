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
export const turbineHousing=paintedGeometry([
  [new CylinderGeometry(.99,1,.20,48).translate(0,.10,0),steel],
  [new CylinderGeometry(.96,.98,.08,48).translate(0,.23,0),'#315978'],
  [new CylinderGeometry(.80,.81,.07,64).translate(0,.30,0),dark],
  [new TorusGeometry(.795,.018,6,64).rotateX(-Math.PI/2).translate(0,.339,0),ivory],
  ...Array.from({length:8},(_,i):Piece=>[
    new BoxGeometry(.09,.10,.12).translate(0,.245,.97).rotateY(i*Math.PI/4),steel])
]);
export const turbineBlades=paintedGeometry(Array.from({length:28},(_,i)=>[
  new BoxGeometry(.054,.045,.15).rotateY(.38).translate(0,.27,.885).rotateY(i*Math.PI/14),'#76bbe9'
]));
export const cassette=paintedGeometry([
  box(0,.30,0,.27,.52,.36,'#945d3f'),box(0,.06,0,.30,.10,.40,steel),
  ...Array.from({length:7},(_,i)=>box(-.128+i*.043,.35,0,.023,.56,.37,'#efaa67'))
]);
