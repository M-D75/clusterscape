import type {Snapshot} from '../../../packages/contracts';

export function Discovery({snapshot,onInspect,onWaiting}:{snapshot:Snapshot;onInspect:(id:string)=>void;onWaiting:(id:string)=>void}) {
 const queued=snapshot.state.jobs.find(job=>job.status==='queued');
 return <details className="discovery">
  <summary>Découvrir le paysage</summary>
  <ol>
   <li>Comparez les jobs en cours et en attente sur les étiquettes des partitions. La largeur indique les jobs en cours.</li>
   <li>{queued?<><button onClick={()=>onWaiting(queued.partition)}>Ouvrir l’attente de {queued.partition}</button>{' '}ou{' '}<button onClick={()=>onInspect(queued.id)}>Examiner le motif de {queued.id}</button>.</>:<>La file est vide dans cet état. Revenez au direct ou avancez dans la relecture pour observer une file.</>}</li>
   <li><button onClick={()=>{
    const history=document.getElementById('recorded-starts') as HTMLDetailsElement|null;
    if(history){history.open=true;history.querySelector('summary')?.focus();}
   }}>Ouvrir les démarrages enregistrés</button>{' '}pour comparer un état avant et après.</li>
  </ol>
 </details>;
}
