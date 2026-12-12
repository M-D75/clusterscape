import {slurmWaitLabel,slurmDrainLabel} from './slurm-labels';
import {useEffect,useState} from 'react';
import {slurmSnapshotSchema,type SlurmSnapshot} from '../../../packages/slurm-feed';

const endpoint='ws://127.0.0.1:8788';
const staleAfter=35_000;
const pageSize=50;
export function SlurmPilot({onSimulation}:{onSimulation:()=>void}) {
 const [data,setData]=useState<SlurmSnapshot|null>(null);
 const [connection,setConnection]=useState<'connecting'|'waiting'|'received'|'offline'|'invalid'>('connecting');
 const [now,setNow]=useState(Date.now);
 const [filter,setFilter]=useState('');
 const [nodesLimit,setNodesLimit]=useState(pageSize),[jobsLimit,setJobsLimit]=useState(pageSize);
 useEffect(()=>{
   let socket:WebSocket|undefined,retry:ReturnType<typeof setTimeout>|undefined,stopped=false;
   const open=()=>{
     if(stopped)return;
     let sequence=-1;
     const ws=socket=new WebSocket(endpoint);
     ws.onopen=()=>{if(!stopped)setConnection('waiting');};
     ws.onmessage=e=>{
       if(stopped||ws!==socket)return;
       try{
         const next=slurmSnapshotSchema.parse(JSON.parse(e.data));
         if(next.sequence<=sequence)return;
         sequence=next.sequence;setData(next);setNow(Date.now());setConnection('received');
       }catch{setConnection('invalid');}
     };
     ws.onerror=()=>ws.close();
     ws.onclose=()=>{if(!stopped&&ws===socket){setConnection('offline'); retry=setTimeout(open,3_000);}};
   };
   open();const timer=setInterval(()=>setNow(Date.now()),1_000);
   return ()=>{stopped=true;clearTimeout(retry);clearInterval(timer);socket?.close();};
 },[]);
 const age=data?Math.max(0,now-Date.parse(data.observedAt)):null;
 const stale=age!==null&&(age>staleAfter||connection!=='received');
 const title=data?.source==='slurm'?'Slurm · données observées':data?.source==='slurm-fixture'?'Slurm · jeu de test':'Pilote Slurm';
 const status=stale?'Dernière observation · données non actualisées':connection==='received'?'Flux reçu':connection==='waiting'?'Serveur connecté · en attente de données':connection==='invalid'?'Message incompatible rejeté':connection==='offline'?'Flux local indisponible · reconnexion automatique':'Connexion au flux local';
 const query=filter.trim().toLocaleLowerCase('fr');
 const matches=(fields:(string|null)[])=>fields.some(f=>f?.toLocaleLowerCase('fr').includes(query));
 const nodes=data?.nodes.filter(n=>matches([n.id,n.state,slurmDrainLabel(n.state),...n.partitions]))??[];
 const jobs=data?.jobs.filter(j=>matches([j.id,j.name,j.user,j.partition,j.state,j.reason,slurmWaitLabel(j.reason),j.nodes]))??[];
 return <div className="app">
   <header><div className="brand"><span className="logo" aria-hidden="true"><i/><i/><i/></span><div>ClusterScape<small>OBSERVATOIRE DE CALCUL</small></div></div><button className="source-switch" onClick={onSimulation}>Retour à la simulation 3D</button></header>
   <main className="slurm-main"><section className="landscape slurm-panel" aria-label="Pilote Slurm en lecture seule">
     <span className="eyebrow">LECTURE SEULE · FLUX SÉPARÉ DE LA SIMULATION</span>
     <h1>{title}</h1>
     <p role="status">{status}</p>
     {data&&age!==null&&<p>Observation : <time dateTime={data.observedAt}>{new Date(data.observedAt).toLocaleString('fr-FR')}</time> · âge {Math.floor(age/1000)} s</p>}
     {!data&&<p>Le pilote attend le service local sur le port 8788. Pour un essai sans cluster, démarrez <code>npm run slurm:fixture</code>.</p>}
     {data&&<>
       <p>Codes Slurm conservés et recherchables ; les explications n’indiquent pas d’heure de démarrage. Une liste de nœuds affichée ne précise pas les ressources allouées à chaque nœud.</p>
       <label htmlFor="slurm-filter">Filtrer les jobs et les nœuds</label>
       <input type="search" id="slurm-filter" value={filter} onChange={e=>{setFilter(e.target.value);setNodesLimit(pageSize);setJobsLimit(pageSize);}} placeholder="Identifiant, partition ou état"/>
       <h2>Jobs observés · {jobs.length}</h2>
       <div className="slurm-table"><table><caption className="slurm-sr-only">États des jobs</caption><thead><tr>{['Job','Compte','Partition','État','Motif','Nœuds rapportés'].map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
       <tbody>{jobs.slice(0,jobsLimit).map(j=><tr key={j.id}><th scope="row">{j.id}<small>{j.name}</small></th><td>{j.user}</td><td>{j.partition}</td><td>{j.state}</td><td>{j.reason??'Non fourni'}{slurmWaitLabel(j.reason)&&<small>{slurmWaitLabel(j.reason)}</small>}</td><td>{j.nodes??'Non fournis'}</td></tr>)}</tbody></table></div>
       {!jobs.length&&<p>Aucun job affiché.</p>}{jobs.length>jobsLimit&&<button className="source-switch" onClick={()=>setJobsLimit(n=>n+pageSize)}>Afficher plus de jobs</button>}
       <h2>Nœuds observés · {nodes.length}</h2>
       <div className="slurm-table"><table><caption className="slurm-sr-only">États des nœuds</caption><thead><tr><th scope="col">Nœud</th><th scope="col">État</th><th scope="col">Partitions</th></tr></thead>
       <tbody>{nodes.slice(0,nodesLimit).map(n=><tr key={n.id}><th scope="row">{n.id}</th><td>{n.state}{slurmDrainLabel(n.state)&&<small>{slurmDrainLabel(n.state)}</small>}</td><td>{n.partitions.join(', ')||'Non fournies'}</td></tr>)}</tbody></table></div>
       {!nodes.length&&<p>Aucun nœud affiché.</p>}{nodes.length>nodesLimit&&<button className="source-switch" onClick={()=>setNodesLimit(n=>n+pageSize)}>Afficher plus de nœuds</button>}
     </>}
   </section></main>
 </div>;
}
