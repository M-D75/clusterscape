import type {Snapshot} from '../contracts';

const MINUTE=60_000;
export const QUEUE_WINDOW_MINUTES=10;
export type QueueSample={at:number;sequence:number;count:number|null};
export type QueueTrendRow={id:string;name:string;samples:QueueSample[]};

/** Recorded states only. In replay, never use frames after the cursor. */
export function queueTrends(frames:readonly Snapshot[], current:Snapshot, scope:string) {
  const end=Date.parse(current.clock.now);
  const start=end-QUEUE_WINDOW_MINUTES*MINUTE;
  const observed=frames.filter(frame=>frame.cluster.id===current.cluster.id
    &&frame.stream.epoch===current.stream.epoch&&frame.sequence<current.sequence
    &&Date.parse(frame.clock.now)>=start&&Date.parse(frame.clock.now)<end);
  observed.push(current);
  const known=new Set(current.topology.partitions.map(p=>p.id));
  const rows:QueueTrendRow[]=[
    ...(scope==='all'?[{id:'all',name:'Cluster entier',samples:[]}]:[]),
    ...current.topology.partitions.filter(p=>scope==='all'||p.id===scope)
      .map(p=>({id:p.id,name:p.name,samples:[]})),
  ];
  for(const frame of observed){
    const present=new Set(frame.topology.partitions.map(p=>p.id));
    const counts=new Map<string,number>();
    let total=0;
    for(const job of frame.state.jobs){
      if(job.status!=='queued')continue;
      total++;
      if(known.has(job.partition))counts.set(job.partition,(counts.get(job.partition)??0)+1);
    }
    const at=Date.parse(frame.clock.now);
    for(const row of rows)row.samples.push({
      at,sequence:frame.sequence,
      count:row.id==='all'?total:present.has(row.id)?counts.get(row.id)??0:null,
    });
  }
  const peak=Math.max(1,...rows.flatMap(row=>row.samples.map(sample=>sample.count??0)));
  return {start,end,rows,peak};
}

/** Do not draw a line over interrupted or unknown samples. */
export function splitQueueSamples(samples:readonly QueueSample[]) {
  const segments:Array<Array<QueueSample & {count:number}>>=[];
  let previous:QueueSample|undefined;
  for(const sample of samples){
    if(sample.count!==null){
      if(!previous||previous.count===null||sample.sequence!==previous.sequence+1)segments.push([]);
      segments.at(-1)!.push({...sample,count:sample.count});
    }
    previous=sample;
  }
  return segments;
}
