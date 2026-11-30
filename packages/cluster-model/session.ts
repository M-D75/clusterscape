import type {Snapshot} from '../contracts';

/** A bounded recording of one producer epoch; never mix unrelated sessions. */
export function appendFrame(frames:Snapshot[], next:Snapshot, limit=240):Snapshot[] {
 const last=frames.at(-1);
 if(last&&(last.cluster.id!==next.cluster.id||last.stream.epoch!==next.stream.epoch))return [next];
 if(last&&next.sequence<=last.sequence)return frames;
 return [...frames,next].slice(-limit);
}
export function sessionEvents(previous:Snapshot, next:Snapshot):string[] {
 if(previous.cluster.id!==next.cluster.id||previous.stream.epoch!==next.stream.epoch)return [];
 const at=new Date(next.clock.now).toLocaleTimeString('fr-FR',{timeZone:'UTC'});
 const events:string[]=[];
 for(const job of next.state.jobs){
  const old=previous.state.jobs.find(j=>j.id===job.id&&j.submittedAt===job.submittedAt);
  if(!old||old.status===job.status)continue;
  events.push(`${at} · ${job.id} · ${{queued:'en attente',running:'démarre',finished:'terminé',failed:'en échec'}[job.status]}`);
 }
 for(const node of next.state.nodes){
  const old=previous.state.nodes.find(n=>n.id===node.id);
  if(old&&old.status!==node.status)events.push(`${at} · ${node.name} · ${{ready:'prêt',maintenance:'maintenance',invalid:'invalide',down:'hors service'}[node.status]}`);
 }
 return events;
}
