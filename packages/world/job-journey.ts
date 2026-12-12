import type {Snapshot} from '../contracts';

export function jobJourney(snapshot:Snapshot|null,id:string|null) {
  const job=id&&snapshot?snapshot.state.jobs.find(candidate=>candidate.id===id):null;
  if(!job || job.status!=='queued' && job.status!=='running')return null;
  return {id:job.id,partition:job.partition,status:job.status,
    reason:job.status==='queued'?(job.waitingReason??null):null,
    nodeIds:job.status==='running'?[...new Set(job.allocations.map(a=>a.nodeId))]:[]};
}

export function mapWaitingGroups(snapshot:Snapshot|null,scope:string) {
  const counts=new Map<string,number>();
  for(const job of snapshot?.state.jobs??[]){
    if(job.status==='queued'&&(scope==='all'||scope===job.partition))
      counts.set(job.partition,(counts.get(job.partition)??0)+1);
  }
  return (snapshot?.topology.partitions??[]).flatMap(p=>{
    const count=counts.get(p.id)??0;
    return count>0?[{id:p.id,name:p.name,count}]:[];
  });
}
