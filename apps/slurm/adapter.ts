import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {slurmSnapshotSchema,type SlurmSnapshot} from '../../packages/slurm-feed';

type NodeRow=SlurmSnapshot['nodes'][number];
type JobRow=SlurmSnapshot['jobs'][number];
const order=(a:string,b:string)=>a.localeCompare(b,'en',{numeric:true});
const rows=(str:string)=>str.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
const field=(s:string)=>s.trim();
function known(value:string){return value&&!['(null)','(none)','none','n/a','-'].includes(value.toLowerCase())?value:null;}

export function parseNodes(raw:string):NodeRow[]{
  const nodes=new Map<string,NodeRow>();
  const conflicted=new Set<string>();
  for(const row of rows(raw)){
    const parts=row.split('|').map(field);
    if(parts.length!==3||!parts[0]||!parts[1]||!parts[2])throw Error('Sortie sinfo inattendue');
    const [id,part,state]=parts;
    // --Node emits one node and partition per row; do not infer host ranges.
    if(/[\[\],\s]/.test(id))throw Error('Nom de nœud sinfo non individuel');
    const partition=part.replace(/\*$/,'');
    if(!partition)throw Error('Partition sinfo vide');
    const node=nodes.get(id);
    if(!node){nodes.set(id,{id,state,partitions:[partition]});continue;}
    if(node.state!==state)conflicted.add(id);
    if(!node.partitions.includes(partition))node.partitions.push(partition);
  }
  return [...nodes.values()].sort((a,b)=>order(a.id,b.id)).map(node=>({
    ...node,state:conflicted.has(node.id)?'UNKNOWN (incohérence sinfo)':node.state,
    partitions:[...node.partitions].sort(order),
  }));
}

export function parseJobs(raw:string):JobRow[]{
  const jobs=new Map<string,JobRow>();
  for(const row of rows(raw)){
    const parts=row.split('|');
    if(parts.length<7)throw Error('Sortie squeue inattendue');
    const [id,user,partition,state,reason,hosts]=parts.slice(0,6).map(field);
    // Name is last: preserving literal pipes in a user-specified name is safe.
    const name=parts.slice(6).join('|').trim();
    if(!id||!user||!partition||!state||!name)throw Error('Champ obligatoire squeue vide');
    if(jobs.has(id))throw Error('Identifiant de job squeue non unique');
    jobs.set(id,{id,user,partition,state,name,
      reason:state==='PENDING'?known(reason):null,nodes:known(hosts)});
  }
  return [...jobs.values()].sort((a,b)=>order(a.id,b.id));
}

export function snapshotFromOutput(input:{nodes:string;jobs:string;source:SlurmSnapshot['source'];observedAt:string;sequence:number}):SlurmSnapshot{
  const {source,observedAt,sequence}=input;
  return slurmSnapshotSchema.parse({version:1,source,observedAt,sequence,nodes:parseNodes(input.nodes),jobs:parseJobs(input.jobs)});
}

const exec=promisify(execFile);
const options={encoding:'utf8' as const,timeout:4000,maxBuffer:2*1024*1024,env:{...process.env,LC_ALL:'C'}};
export async function collectSlurm(sequence:number):Promise<SlurmSnapshot>{
  // No shell and no externally supplied args. Read local controller data only.
  const observedAt=new Date().toISOString();
  const result=await Promise.allSettled([
    exec('sinfo',['--local','--Node','--noheader','--format=%N|%R|%T'],options),
    exec('squeue',['--local','--me','--noheader','--format=%i|%u|%P|%T|%r|%N|%j'],options),
  ]);
  if(result[0].status!=='fulfilled'||result[1].status!=='fulfilled')throw Error('Collecte Slurm indisponible : sinfo ou squeue a échoué');
  return snapshotFromOutput({source:'slurm',observedAt,sequence,nodes:result[0].value.stdout,jobs:result[1].value.stdout});
}
