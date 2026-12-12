import {SourceHeader} from './SourceHeader';
import './slurm.css';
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
 const source=data?.source==='slurm-fixture'?'Jeu de test':data?'Données observées':'Flux local';
 const status=stale?'Données non actualisées · dernier relevé conservé':
   connection==='received'?'Flux reçu':connection==='waiting'?'Serveur connecté · en attente de données':
   connection==='invalid'?'Message incompatible rejeté':connection==='offline'?'Flux local indisponible · reconnexion automatique':
   'Connexion au flux local';
 function changeFilter(value:string){
   setFilter(value);
   setNodesLimit(pageSize);
   setJobsLimit(pageSize);
 }
 const query=filter.trim().toLocaleLowerCase('fr');
 const matches=(fields:(string|null)[])=>fields.some(f=>f?.toLocaleLowerCase('fr').includes(query));
 const nodes=data?.nodes.filter(n=>matches([n.id,n.state,slurmDrainLabel(n.state),...n.partitions]))??[];
 const jobs=data?.jobs.filter(j=>matches([j.id,j.name,j.user,j.partition,j.state,j.reason,slurmWaitLabel(j.reason),j.nodes]))??[];
 return <div className="app">
   <SourceHeader source="slurm" onSwitch={onSimulation}>
     <div className={'connection'+(!data||stale?' warning':'')}>
       <strong>Lecture seule</strong>
       <small>{source}</small>
     </div>
   </SourceHeader>
   <main className="slurm-main">
     <section className="slurm-panel" aria-label="Observatoire Slurm en lecture seule">
       <div className="slurm-overview">
         <div>
           <span className="eyebrow">Slurm · lecture seule</span>
           <h1>{source}</h1>
         </div>
         <div className={'slurm-status'+(!data||stale?' warning':'')}>
           <strong role="status">{status}</strong>
           {data&&age!==null&&<small>Relevé du <time dateTime={data.observedAt}>
             {new Date(data.observedAt).toLocaleString('fr-FR')}
           </time> · il y a {Math.floor(age/1000)} s</small>}
         </div>
       </div>
       {!data&&<p>Le pilote attend le service local sur le port 8788. Pour un essai sans cluster, démarrez <code>npm run slurm:fixture</code>.</p>}
       {data&&<>
         <div className="slurm-controls">
           <div>
             <label htmlFor="slurm-filter">Filtrer les jobs et les nœuds</label>
             <div className="slurm-search">
               <input type="search" id="slurm-filter" value={filter} onChange={e=>changeFilter(e.target.value)}
                 placeholder="ID, état, motif…" aria-describedby="slurm-scope"/>
               <button disabled={!filter} onClick={()=>{
                 changeFilter('');
                 document.getElementById('slurm-filter')?.focus();
               }}>Effacer</button>
             </div>
           </div>
           <nav aria-label="Résultats Slurm">
             <button onClick={()=>document.getElementById('slurm-jobs')?.focus()}>Jobs · {jobs.length}</button>
             <button onClick={()=>document.getElementById('slurm-nodes')?.focus()}>Nœuds · {nodes.length}</button>
           </nav>
         </div>
         <p id="slurm-scope">Chaque tableau filtre ses propres lignes. Les codes et les explications sont recherchables.</p>
         <h2 id="slurm-jobs" tabIndex={-1}>Jobs observés <span>{jobs.length} sur {data.jobs.length}</span></h2>
         <p>Le motif signalé ne donne aucune heure de démarrage. La liste de nœuds ne précise pas les ressources allouées.</p>
         {jobs.length>0?<table className="slurm-table" aria-labelledby="slurm-jobs">
           <thead><tr>{['Job','Compte','Partition','État','Motif signalé','Nœuds rapportés'].map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
           <tbody>{jobs.slice(0,jobsLimit).map(j=><tr key={j.id}>
             <th scope="row">{j.id}<small>{j.name}</small></th>
             <td data-label="Compte">{j.user}</td>
             <td data-label="Partition">{j.partition}</td>
             <td data-label="État">{j.state}</td>
             <td data-label="Motif signalé">{j.reason??'Non fourni'}{slurmWaitLabel(j.reason)&&<small>{slurmWaitLabel(j.reason)}</small>}</td>
             <td data-label="Nœuds rapportés">{j.nodes??'Non fournis'}</td>
           </tr>)}</tbody>
         </table>:<p>{data.jobs.length?'Aucun job ne correspond au filtre.':'Aucun job dans ce relevé.'}</p>}
         {jobs.length>jobsLimit&&<button onClick={()=>setJobsLimit(n=>n+pageSize)}>Afficher plus de jobs</button>}
         <h2 id="slurm-nodes" tabIndex={-1}>Nœuds observés <span>{nodes.length} sur {data.nodes.length}</span></h2>
         {nodes.length>0?<table className="slurm-table" aria-labelledby="slurm-nodes">
           <thead><tr><th scope="col">Nœud</th><th scope="col">État</th><th scope="col">Partitions</th></tr></thead>
           <tbody>{nodes.slice(0,nodesLimit).map(n=><tr key={n.id}>
             <th scope="row">{n.id}</th>
             <td data-label="État">{n.state}{slurmDrainLabel(n.state)&&<small>{slurmDrainLabel(n.state)}</small>}</td>
             <td data-label="Partitions">{n.partitions.join(', ')||'Non fournies'}</td>
           </tr>)}</tbody>
         </table>:<p>{data.nodes.length?'Aucun nœud ne correspond au filtre.':'Aucun nœud dans ce relevé.'}</p>}
         {nodes.length>nodesLimit&&<button onClick={()=>setNodesLimit(n=>n+pageSize)}>Afficher plus de nœuds</button>}
         <button className="slurm-back" onClick={()=>document.getElementById('slurm-filter')?.focus()}>Retour au filtre</button>
       </>}
     </section>
   </main>
 </div>;
}
