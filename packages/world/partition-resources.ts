import type {Snapshot} from '../contracts';

export const resourceTitles={cpu:'CPU alloués',gpu:'GPU alloués',memory:'RAM utilisée',storage:'SSD occupé'} as const;
export type ResourceMetric=keyof typeof resourceTitles;
export type MapMetric=ResourceMetric|'duration';
export type ResourceTotal={capacity:number;measuredCapacity:number;used:number;equipped:number;known:number;missingInventory:number};
export type PartitionTotals=Record<ResourceMetric,ResourceTotal>;
const empty=():ResourceTotal=>({capacity:0,measuredCapacity:0,used:0,equipped:0,known:0,missingInventory:0});

function add(t:ResourceTotal,capacity:number,used:number|null|undefined){
  if(capacity<=0)return;
  t.capacity+=capacity;t.equipped++;
  if(used!=null){t.measuredCapacity+=capacity;t.used+=used;t.known++;}
}

export function partitionResources(s:Snapshot){
  const allocations=new Map<string,{cpu:number;gpu:number}>();
  for(const job of s.state.jobs)for(const a of job.allocations){
    const sum=allocations.get(a.nodeId)??{cpu:0,gpu:0};
    sum.cpu+=a.cpus;sum.gpu+=a.gpus;allocations.set(a.nodeId,sum);
  }
  const totals=new Map<string,PartitionTotals>();
  for(const p of s.topology.partitions)totals.set(p.id,{cpu:empty(),gpu:empty(),memory:empty(),storage:empty()});
  for(const n of s.state.nodes){
    if(n.kind==='access')continue;
    const a=allocations.get(n.id);
    for(const id of new Set(n.partitions)){
      const row=totals.get(id);
      if(!row)continue;
      add(row.cpu,n.cpus,a?.cpu??0);add(row.gpu,n.gpus,a?.gpu??0);
      add(row.memory,n.memory,n.memoryUsed);
      if(n.localStorage)add(row.storage,n.localStorage.capacityGiB/1024,n.localStorage.usedGiB===null?null:n.localStorage.usedGiB/1024);
      else row.storage.missingInventory++;
    }
  }
  return totals;
}
export function share(t:ResourceTotal){return t.measuredCapacity>0?t.used/t.measuredCapacity:null;}
const fmt=(n:number)=>n.toLocaleString('fr-FR',{maximumFractionDigits:2});
export function resourceText(metric:ResourceMetric,t:ResourceTotal){
  const unit={cpu:'CPU',gpu:'GPU',memory:'Gio',storage:'Tio'}[metric];
  if(!t.capacity)return t.missingInventory?'Inventaire inconnu':'Aucun équipement';
  if(!t.known)return 'Mesure inconnue · '+fmt(t.capacity)+' '+unit;
  return fmt(t.used)+' / '+fmt(t.measuredCapacity)+' '+unit;
}
export function coverage(t:ResourceTotal){
  const notes=[];
  if(t.known<t.equipped)notes.push(t.known+' / '+t.equipped+' nœuds mesurés');
  if(t.missingInventory)notes.push(t.missingInventory+' sans inventaire SSD');
  return notes.join(' · ');
}
