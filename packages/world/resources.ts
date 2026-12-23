import type{Snapshot}from'../contracts';
export type ComputeNode=Snapshot['state']['nodes'][number];
/** Paliers propres à chaque ressource : ils ne sont pas comparables en performance. */
export function capacityModules(value:number,kind:'cpu'|'memory'|'gpu'){if(value<=0)return 0;if(kind==='cpu')return Math.min(4,Math.ceil(value/16));if(kind==='gpu')return Math.min(4,Math.ceil(value));return Math.max(1,Math.min(4,Math.ceil(Math.log2(Math.max(64,value)/64))+1));}
export function resourceReading(s:Snapshot,id:string){const n=s.state.nodes.find(n=>n.id===id)!;const allocations=s.state.jobs.flatMap(j=>j.allocations).filter(a=>a.nodeId===id);const reserved=s.state.reservations.filter(r=>r.status!=='finished').flatMap(r=>r.allocations).filter(a=>a.nodeId===id);return{cpu:{capacity:n.cpus,modules:capacityModules(n.cpus,'cpu'),allocated:allocations.reduce((v,a)=>v+a.cpus,0),usage:n.usage,reserved:reserved.some(a=>a.cpus>0)},memory:{capacity:n.memory,modules:capacityModules(n.memory,'memory'),allocated:allocations.reduce((v,a)=>v+a.memory,0),used:n.memoryUsed??null,reserved:reserved.some(a=>a.memory>0)},gpu:{capacity:n.gpus,modules:capacityModules(n.gpus,'gpu'),allocated:allocations.reduce((v,a)=>v+a.gpus,0),usage:null,reserved:reserved.some(a=>a.gpus>0)}};}
export function measuredRatio(value:number|null|undefined,capacity:number):number|null{return value==null||capacity<=0?null:Math.max(0,Math.min(1,value/capacity));}
export function cpuMotion(usage:number|null,maintenance:boolean,stale:boolean,reducedMotion:boolean){return usage===null||maintenance||stale||reducedMotion?0:Math.max(0,Math.min(1,usage/100));}

export interface CapacityRange { name:string; unit:string; min:number; max:number; reference:number }
export function installedResources(n:ComputeNode) {
  return [
    {key:'cpu',name:'CPU',unit:'CPU',value:n.cpus,reference:16},
    {key:'memory',name:'RAM',unit:'Gio',value:n.memory,reference:64},
    {key:'gpu',name:'GPU',unit:'GPU',value:n.gpus,reference:1},
    {key:'storage',name:'SSD local',unit:'Tio',value:(n.localStorage?.capacityGiB??0)/1024,reference:1},
    ...(n.extraResources??[]).map(r=>({key:JSON.stringify([r.type,r.unit]),name:r.type,unit:r.unit,value:r.capacity,reference:r.capacity}))
  ].filter(r=>r.value>0);
}

// Scope the comparison to complete inventories, independent of partition, load and camera.
export function capacityRanges(snapshots:Snapshot[]) {
  const ranges=new Map<string,CapacityRange>();
  for(const s of snapshots) for(const n of s.state.nodes){
    if(n.kind==='access') continue;
    for(const r of installedResources(n)){
      const old=ranges.get(r.key);
      ranges.set(r.key,{name:r.name,unit:r.unit,min:Math.min(old?.min??Infinity,r.value),
        max:Math.max(old?.max??0,r.value),reference:Math.min(old?.reference??Infinity,r.reference,r.value)});
    }
  }
  return ranges;
}
export function visualCapacity(value:number,range:CapacityRange) {
  if(value<=0)return {count:0, height:0};
  const base=Math.log2(range.reference);
  const ratio=Math.min(1,Math.max(0,(Math.log2(value)-base)/Math.max(3,Math.log2(range.max)-base)));
  return {count:1+Math.floor(ratio*3+1e-9),height:.68+ratio*.95};
}
