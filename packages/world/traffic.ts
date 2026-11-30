import type {Snapshot} from '../contracts';
/** Only witnessed admissions count; initial snapshots and producer resets are baselines. */
export function observedAdmissions(previous:Snapshot|null,current:Snapshot){
 if(!previous||previous.cluster.id!==current.cluster.id||previous.stream.epoch!==current.stream.epoch||current.sequence<=previous.sequence)return [];
 return current.state.jobs.filter(job=>job.status==='running'&&previous.state.jobs.some(old=>old.id===job.id&&old.submittedAt===job.submittedAt&&old.status==='queued'));
}
/** Absolute, bounded scale shared by every waiting station; the badge stays exact. */
export function waitingSegments(jobs:number){return jobs<=0?0:Math.min(12,Math.ceil(Math.log2(jobs+1)*2));}

/** Shared absolute scale: running jobs only, independent of queue and allocation count. */
export function runningRoadWidth(jobs:number){return 3+Math.min(15,Math.sqrt(Math.max(0,jobs))*2.5);}
