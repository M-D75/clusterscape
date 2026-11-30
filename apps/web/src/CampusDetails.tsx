import {BoxGeometry, BufferGeometry} from 'three';
import {paintedGeometry} from './SceneryGeometry';

type Piece = [BufferGeometry, string];
function box(w:number,h:number,d:number,x:number,y:number,z:number,colour:string): Piece {
  return [new BoxGeometry(w,h,d).translate(x,y,z), colour];
}
const steel = '#627885', graphite = '#314651', concrete = '#84919a';
const intake = paintedGeometry([
  box(.085,.29,.62,-1.19,.28,.38,graphite),
  ...Array.from({length:5},(_,i)=>box(.11,.022,.59,-1.20,.16+i*.056,.38,steel)),
  box(1.07,.048,1.03,-.66,.46,.38,steel),
  box(.12,.085,.74,-.15,.15,-.05,graphite),
  box(.52,.085,.12,-.35,.15,-.42,graphite)
]);
const entrance = paintedGeometry([
  box(1.67,.08,1.28,0,.59,0,steel), box(.65,.06,.36,0,.43,.73,graphite),
  box(.32,.37,.04,0,.205,.61,graphite),
  ...[-1,1].map(side=>box(.36,.15,.035,side*.51,.35,.61,'#536d78')),
  box(.66,.05,.2,0,.05,.73,concrete)
]);
export function BuildingDetail({kind}: {kind:'compute'|'access'}) {
  return <mesh geometry={{compute:intake,access:entrance}[kind]} raycast={()=>{}}>
    <meshStandardMaterial vertexColors roughness={.87}/>
  </mesh>;
}
