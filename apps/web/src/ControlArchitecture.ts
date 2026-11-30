import {
  BoxGeometry, BufferGeometry, CylinderGeometry, ExtrudeGeometry, LatheGeometry,
  Matrix4, Quaternion, Shape, TorusGeometry, Vector2, Vector3
} from 'three';
import {paintedGeometry} from './SceneryGeometry';

type Piece = [BufferGeometry, string];
type Point = [number, number, number];
const armour = '#d2c5ab', edge = '#e4d6b9', shadow = '#817e72', steel = '#50626a';
const dark = '#26343e', gasket = '#1c262d', brass = '#caa151';
const solid: Piece[] = [], lamps: Piece[] = [], glazing: Piece[] = [];
function block(x:number,y:number,z:number,w:number,h:number,d:number) {
  return new BoxGeometry(w,h,d).translate(x,y,z);
}
function panel(points: number[][], depth:number) {
  const shape = new Shape(points.map(([x,y]) => new Vector2(x,y)));
  return new ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:1});
}
// A clipped horizontal course, centred on x/z. The top faces catch the overhead light.
function deck(x:number,y:number,z:number,w:number,h:number,d:number,cut:number,colour:string) {
  const a=w/2, b=d/2;
  solid.push([panel([[-a+cut,-b],[a-cut,-b],[a,-b+cut],[a,b-cut],[a-cut,b],[-a+cut,b],[-a,b-cut],[-a,-b+cut]],h)
    .rotateX(-Math.PI/2).translate(x,y,z),colour]);
}
function rod(a:Point,b:Point,r:number) {
  const start=new Vector3(...a), end=new Vector3(...b), axis=end.clone().sub(start);
  return new CylinderGeometry(r,r,axis.length(),8)
    .applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),axis.normalize()))
    .translate(...start.lerp(end,.5).toArray());
}
function rail(x:number,z:number,width:number,y:number) {
  for(const fraction of [0,.5,1]) solid.push([block(x+fraction*width,y+.085,z,.022,.17,.022),brass]);
  solid.push([block(x+width/2,y+.17,z,width,.022,.022),brass]);
}

// Broad stepped plinth, recessed server hall and offset communications wing.
deck(0,.02,0,4.84,.13,3.24,.25,shadow);
deck(0,.15,0,4.72,.08,3.12,.22,'#a2a4a0');
deck(-.47,.23,-.06,3.28,.40,2.46,.18,steel);
deck(-.47,.60,-.14,3.12,.89,1.61,.16,dark);
deck(-.47,1.48,-.14,3.27,.09,2.36,.16,gasket);
deck(-.47,1.57,-.14,3.32,.17,2.38,.19,steel);
deck(-.47,1.74,-.14,3.06,.07,2.14,.14,shadow);
deck(1.42,.23,-.14,1.58,.70,2.36,.19,armour);
deck(1.42,.93,-.14,1.62,.08,2.38,.17,steel);
deck(1.42,1.01,-.24,1.38,.21,1.92,.17,armour);

// Window reveals, rack drawers and fixed indicator strips behind the glazing.
for (const side of [-1,1]) {
  const z=side===1?.72:-1.00;
  for(let i=0;i<9;i++) {
    const x=-1.81+i*.34;
    solid.push([block(x,1.08,z,.28,.75,.09),gasket]);
    for(let j=0;j<7;j++){
      solid.push([block(x,.77+j*.096,z+side*.053,.245,.055,.018),'#44565e']);
      lamps.push([block(x-.082,.775+j*.096,z+side*.065,.034,.015,.012),'#85d4e0']);
    }
    solid.push([block(x+.157,1.10,z+side*.13,.029,.84,.04),steel]);
  }
  glazing.push([block(-.45,1.105,z+side*.114,3.05,.78,.012),'#70b4bd']);
}

// Each section runs from the street around the eaves and onto the roof.
function sidePlate(x:number,face:number,side:number,width:number,profile:number[][],colour:string) {
  solid.push([panel(profile,width).rotateY(-side*Math.PI/2).translate(x+side*width/2,0,face),colour]);
}
for(const side of [-1,1]){
  const face=side===1?1.03:-1.31;
  for(const x of [-1.96,-.56,.95]){
    const plate=(profile:number[][],w:number,col:string)=>sidePlate(x,face,side,w,profile,col);
    const overDoor=x===-.56 && side===1;
    const foot=overDoor?.94:.26;
    plate([[-.91,1.68],[-.89,1.96],[-.35,1.97],[.035,1.60],[.23,1.02],[.26,foot],[-.11,foot],[-.18,1.48]],.29,gasket);
    if(!overDoor) plate([[.04,.26],[.40,.26],[.39,.55],[.30,.66],[.07,.60]],.40,shadow);
    plate([[.06,Math.max(foot,.64)],[.35,Math.max(foot,.64)],[.32,1.04],[.13,1.58],[-.12,1.52]],.33,armour);
    plate([[-.13,1.54],[.12,1.61],[-.28,2.01],[-.58,2.05],[-.60,1.80]],.38,edge);
    plate([[-.61,1.79],[-.61,2.05],[-.91,2.03],[-.97,1.84]],.34,armour);
    // Inset access strip and captive bolts on the front face of each leg.
    if(overDoor) continue;
    solid.push([block(x,.88,face+side*.327,.14,.21,.025),shadow]);
    for(const dx of [-.115,.115]) solid.push([rod([x+dx,.72,face+side*.34],[x+dx,.72,face+side*.365],.018),steel]);
  }
  for(const x of [-1.27,.18]){
    const z=face-side*.04;
    solid.push([block(x,.705,z,1.10,.08,.34),shadow],
      [block(x,1.49,z,1.11,.11,.40),gasket],
      [block(x,1.56,z+side*.12,1.13,.075,.21),armour]);
    for(const dx of [-.39,.39]) lamps.push([block(x+dx,1.483,z+side*.201,.18,.018,.012),'#f2c481']);
    for(const dx of [-.50,.5]) solid.push([block(x+dx,1.08,z,.065,.70,.35),steel]);
  }
}
for(const side of [-1,1]) {
  const x=side<0?-2.12:2.23;
  for(let i=0;i<6;i++){
    solid.push([block(x,.54,-.84+i*.28,.08,.38,.18),steel],
      [block(x+side*.046,.55,-.84+i*.28,.025,.24,.11),dark]);
  }
}
// Inset auxiliary bays, weather lips and sloping shoulder plates along the roof.
for(const x of [-1.70,-1.16,.40,.83,1.40,1.86]){
  const z=x>1?1.05:1.18;
  solid.push([block(x,.44,z,.35,.29,.056),gasket]);
  for(let j=0;j<4;j++) solid.push([block(x,.342+j*.061,z+.034,.27,.024,.018),steel]);
  lamps.push([block(x-.08,.52,z+.048,.083,.018,.011),'#80bfce']);
}
// Projecting entrance canopy, full-width treads and brass gallery railings.
deck(-.48,.24,1.05,1.13,.54,.60,.10,armour);
solid.push([block(-.48,.49,1.36,.67,.45,.035),gasket],
  [block(-.48,.49,1.383,.48,.41,.02),steel],
  [block(-.48,.49,1.396,.014,.39,.012),dark]);
deck(-.48,.77,1.13,1.46,.15,.76,.14,armour);
lamps.push([block(-.48,.775,1.505,.62,.028,.013),'#f5cb80']);
for(let i=0;i<4;i++)
  solid.push([block(-.48,.15+i*.033,1.62-i*.09,1.02,.07+i*.066,.12),'#a8aaa2']);
rail(-2.1,1.36,.92,.24); rail(.30,1.36,.71,.24); rail(1.24,.93,.74,1.02);

// A raised, stepped plant room occupies the roof valley between the armour ribs.
deck(-.55,1.81,-.21,2.65,.14,1.30,.18,dark);
deck(-.55,1.95,-.21,2.57,.09,1.22,.17,shadow);
for(const x of [-1.29,-.39]){
  deck(x,2.04,-.28,.77,.19,.83,.09,steel);
  deck(x,2.23,-.28,.82,.042,.89,.10,armour);
  solid.push([block(x,2.27,-.28,.64,.055,.68),gasket]);
  for(let i=0;i<7;i++) solid.push([block(x,2.31,-.56+i*.09,.59,.046,.036),steel]);
  for(let i=0;i<5;i++) solid.push([block(x-.21+i*.10,2.135,.143,.048,.12,.029),dark]);
}
deck(.34,2.04,-.29,.54,.14,.66,.09,armour);
for(const [x,h] of [[.22,.45],[.43,.68]]){
  solid.push([rod([x,2.17,-.39],[x,2.17+h,-.39],.018),steel],
    [rod([x,2.17,-.39],[x,2.34,-.39],.047),shadow]);
}
// A double skin on the lower wing steps down to a pair of service hatches.
for(const x of [1.11,1.95]){
  sidePlate(x,.86,1,.22,[[-.48,1.14],[-.31,1.30],[-.05,1.28],[.27,.99],[.38,.51],[.36,.26],[.13,.26],[.07,.85]],armour);
}
solid.push([block(1.54,.55,1.07,.55,.44,.06),gasket]);
for(const x of [1.41,1.67]){
  solid.push([block(x,.55,1.11,.22,.39,.035),steel]);
  for(let i=0;i<4;i++) solid.push([block(x,.46+i*.055,1.135,.16,.019,.015),dark]);
}
for(const side of [-1,1]){
  const x=side===1?2.24:-2.15;
  for(const y of [.35,.74]) solid.push([rod([x,y,-.86],[x,y,.72],.027),shadow]);
}
// Split roof shell above the entrance, with a recessed intake and threshold lights.
for(const x of [-.95,-.01]){
  sidePlate(x,1.23,1,.23,[[-.20,.90],[-.16,1.06],[.01,1.15],[.24,1.11],[.39,.96],[.39,.88]],armour);
}
deck(-.48,.92,1.16,.73,.10,.55,.09,steel);
solid.push([block(-.48,1.018,1.18,.44,.02,.30),dark]);
for(const x of [-.87,-.09]) lamps.push([block(x,.52,1.371,.025,.30,.02),'#efc689']);

// True curved reflector. Both faces, rim, rear ribs and receiver share one tilted frame.
const radius=.96, depth=.32;
const pose=new Matrix4().makeRotationX(.93).premultiply(new Matrix4().makeRotationY(-.47));
pose.setPosition(1.57,2.16,-.20);
const profile=Array.from({length:13},(_,i)=>{const r=radius*i/12;return new Vector2(r,depth*(r/radius)**2);});
const skin=[...profile,...profile.slice().reverse().map(p=>new Vector2(p.x,p.y-.038))];
solid.push([new LatheGeometry(skin.reverse(),64).applyMatrix4(pose),edge]);
function dishPart(g:BufferGeometry,colour:string){solid.push([g.applyMatrix4(pose),colour]);}
dishPart(new TorusGeometry(radius,.034,8,64).rotateX(Math.PI/2).translate(0,depth,0),shadow);
for(let i=0;i<12;i++){
  const a=i*Math.PI/6, c=Math.cos(a),s=Math.sin(a);
  for(let j=0;j<4;j++){
    const r1=j*radius/4,r2=(j+1)*radius/4;
    dishPart(rod([r1*c,depth*(r1/radius)**2-.05,r1*s],[r2*c,depth*(r2/radius)**2-.05,r2*s],.023),steel);
  }
  // Radial panel joints on the working face of the reflector.
  for(let j=0;j<5;j++){
    const r1=.11+j*.164,r2=r1+.164;
    dishPart(rod([r1*c,depth*(r1/radius)**2+.005,r1*s],[r2*c,depth*(r2/radius)**2+.005,r2*s],.006),shadow);
  }
  if(i%4===0) dishPart(rod([radius*.87*c,depth*.77,radius*.87*s],[0,.81,0],.023),steel);
}
dishPart(new CylinderGeometry(.067,.095,.14,12).translate(0,.82,0),brass);
solid.push([new CylinderGeometry(.51,.61,.12,20).translate(1.42,1.28,-.22),dark],
  [new CylinderGeometry(.32,.45,.23,16).translate(1.42,1.45,-.22),steel]);
for(const side of [-1,1]) solid.push([rod([1.42+side*.32,1.46,-.26],[1.57+side*.14,2.15,-.29],.088),armour]);

export const controlStructure=paintedGeometry(solid);
export const controlGlazing=paintedGeometry(glazing);
export const controlLights=paintedGeometry(lamps);
