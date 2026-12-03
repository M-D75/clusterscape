export const admissionTravelSeconds=3;
export const approachWalkSeconds=1.15;
type Point=[number,number,number];
export type NodeFront={position:Point;yaw:number};

// All offsets are relative to the district's inward-facing building frontage.
export function frontage(front:NodeFront,across:number,outward:number,lift=0):Point{
 const [x,y,z]=front.position,c=Math.cos(front.yaw),s=Math.sin(front.yaw);
 return [x+c*across+s*outward,y+lift,z-s*across+c*outward];
}

export function approachPath(start:Point,front:NodeFront):Point[]{
 const c=Math.cos(front.yaw),s=Math.sin(front.yaw);
 const dx=start[0]-front.position[0],dz=start[2]-front.position[2];
 const along=dx*s+dz*c,side=dx*c-dz*s<0?-1:1;
 // Cross the entrance apron, then follow the aisle between columns.
 return [[start[0],start[1]+.065,start[2]],
   frontage(front,side*1.9,along,start[1]-front.position[1]+.065),
   frontage(front,side*1.9,-1.62,.065),frontage(front,side*.73,-1.62,.065)];
}

export function agentFoot(front:NodeFront,slot:number,progress:number):Point{
 const t=Math.max(0,Math.min(1,progress));
 return frontage(front,(slot-.5)*.49+(1-t)*.65,-1.35-(1-t)*.22,.085);
}
