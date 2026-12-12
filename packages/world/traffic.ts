import type {Snapshot} from '../contracts';
import {isAdmission, sessionEvents} from '../cluster-model/session';
/** Only witnessed admissions count; initial snapshots and producer resets are baselines. */
export function observedAdmissions(previous:Snapshot|null,current:Snapshot){
 return previous ? sessionEvents(previous,current).filter(isAdmission).map(change=>change.after) : [];
}
/** Absolute, bounded scale shared by every waiting station; the badge stays exact. */
export function waitingSegments(jobs:number){return jobs<=0?0:Math.min(12,Math.ceil(Math.log2(jobs+1)*2));}

/** Shared absolute scale: running jobs only, independent of queue and allocation count. */
export function runningRoadWidth(jobs:number){return 3+Math.min(15,Math.sqrt(Math.max(0,jobs))*2.5);}
