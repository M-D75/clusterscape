import type {Snapshot} from '../../../packages/contracts';
import {jobJourney,mapWaitingGroups} from '../../../packages/world/job-journey';

export function JobJourney({journey,snapshot,stale,onFrame}:{journey:NonNullable<ReturnType<typeof jobJourney>>;snapshot:Snapshot;stale:boolean;onFrame:()=>void}) {
 const partition=snapshot.topology.partitions.find(p=>p.id===journey.partition)?.name??journey.partition;
 const nodes=journey.nodeIds.map(id=>snapshot.state.nodes.find(n=>n.id===id)?.name??id);
 return <section className="map-job-journey" aria-label="Parcours du job suivi">
   <div role="status"><strong>{journey.id} · {journey.status==='queued'?'En attente':'En cours'}{stale?' · dernière observation':''}</strong>
   <span>{journey.status==='queued'
     ? <>Parvis {partition} · {journey.reason??'motif non fourni'} · aucun nœud alloué</>
     : <>Parvis {partition} → {nodes.length?nodes.join(', '):'aucun nœud observé'}</>}</span></div>
   <button onClick={onFrame}>Cadrer le parcours</button>
 </section>;
}

export function MapWaitingSummary({groups,onOpen}:{groups:ReturnType<typeof mapWaitingGroups>;onOpen:(id:string)=>void}) {
 const jobs=groups.reduce((sum,g)=>sum+g.count,0);
 return <details className="map-waiting-summary">
   <summary>Attente · {jobs} job{jobs===1?'':'s'} · {groups.length} partition{groups.length===1?'':'s'}</summary>
   {groups.length?<ul>{groups.map(g=><li key={g.id}><button onClick={()=>onOpen(g.id)}>
     {g.name} · {g.count} job{g.count===1?'':'s'}</button></li>)}</ul>:<p>Aucun job en attente dans ce périmètre.</p>}
 </details>;
}
