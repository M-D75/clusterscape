import {useMemo} from 'react';
import type {Snapshot} from '../../../packages/contracts';
import {QUEUE_WINDOW_MINUTES,queueTrends,splitQueueSamples} from '../../../packages/cluster-model/queue-trend';

const fmt=new Intl.NumberFormat('fr-FR');
const clock=new Intl.DateTimeFormat('fr-FR',{timeZone:'UTC',hour:'2-digit',minute:'2-digit',second:'2-digit'});

export function QueueTrends({frames,current,scope,replaying,stale}:{
  frames:Snapshot[];current:Snapshot;scope:string;replaying:boolean;stale:boolean;
}){
  const {start,end,rows,peak}=useMemo(()=>queueTrends(frames,current,scope),[frames,current,scope]);
  if(!rows.length)return null;
  const x=(t:number)=>6+(t-start)/(end-start)*168;
  const y=(n:number)=>29-n/peak*23;
  return <details className="panel-more queue-trends">
    <summary>Tendance de la file</summary>
    <p className="note">{QUEUE_WINDOW_MINUTES} dernières minutes simulées · {replaying?'jusqu’à l’état relu':'jusqu’au dernier relevé'} ({clock.format(end)} UTC).
    Unité : jobs en attente. Échelle commune : 0 à {fmt.format(peak)}.</p>
    {!replaying&&stale&&<p className="note">Flux interrompu : dernier relevé conservé.</p>}
    {rows.map(row=>{
      const segments=splitQueueSamples(row.samples);
      const points=segments.flat();
      const last=points.at(-1);
      const first=points[0];
      const delta=last&&first&&last!==first?last.count-first.count:null;
      const explanation=delta===null?'Historique insuffisant':`${fmt.format(first!.count)} → ${fmt.format(last!.count)} (${delta>0?'+':''}${fmt.format(delta)}) depuis ${clock.format(first!.at)}`;
      return <div className="queue-trend-row" key={row.id}>
        <div><strong>{row.name}</strong><small>{explanation}{segments.length>1?' · données manquantes':''}</small></div>
        <svg viewBox="0 0 180 34" aria-hidden="true" focusable="false">
          <path d="M6 29H174" className="queue-trend-base"/>
          {segments.map(segment=>segment.length===1?<circle key={segment[0].sequence} cx={x(segment[0].at)} cy={y(segment[0].count)} r="2" />:
            <polyline key={segment[0].sequence} points={segment.map(p=>`${x(p.at)},${y(p.count)}`).join(' ')} />)}
        </svg>
        <b aria-label={last?`${last.count} jobs en attente`:'Non observé'}>{last?fmt.format(last.count):'—'}</b>
      </div>;
    })}
    <small>Les ruptures indiquent des relevés manquants. Une baisse ne prouve pas qu’un job a démarré.</small>
  </details>;
}
