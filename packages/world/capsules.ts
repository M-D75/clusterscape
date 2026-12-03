/** Shared absolute scale: one capsule = one queued job up to eight, never normalized per partition. */
const clusters=[[-.43,-.44],[.28,.27],[-.08,-.41],[.38,-.16],[-.42,.09],[.30,-.46],[-.14,.36],[-.37,.47]];
export function capsuleLayout(jobs:number){
 const total=Math.max(0,Math.floor(Number.isFinite(jobs)?jobs:0)),singles=Math.min(8,total),bundled=total-singles;
 return{total,singles,bundled,positions:clusters.slice(0,singles).map(([x,z])=>[x,.185,z] as [number,number,number])};
}
