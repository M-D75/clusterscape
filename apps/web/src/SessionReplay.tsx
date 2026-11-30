import {observedAdmissions} from '../../../packages/world/traffic';
import {useEffect, useState} from 'react';
import type {Snapshot} from '../../../packages/contracts';
import {connect} from '../../../packages/connectors';
import {sessionEvents, appendFrame} from '../../../packages/cluster-model/session';

export function useSessionReplay(profile:string, setStatus:(value:string)=>void) {
 const [live,setLive]=useState<Snapshot|null>(null);
 const [frames,setFrames]=useState<Snapshot[]>([]);
 const [cursor,setCursor]=useState<number|null>(null);
 const [playing,setPlaying]=useState(false);
 useEffect(()=>{setLive(null);setFrames([]);setCursor(null);setPlaying(false);return connect(profile,setLive,setStatus);},[profile,setStatus]);
 useEffect(()=>{if(live&&cursor===null)setFrames(old=>appendFrame(old,live));},[live,cursor]);
 useEffect(()=>{if(!playing)return;const timer=setInterval(()=>setCursor(old=>{if(old===null||old>=frames.length-1){setPlaying(false);return old;}return old+1;}),1000);return()=>clearInterval(timer);},[playing,frames.length]);
 const replaying=cursor!==null;
 const snapshot=replaying?frames[cursor]??null:live;
 const seek=(index:number)=>{setPlaying(false);setCursor(index);};
 const resume=()=>{setPlaying(false);setCursor(null);};
 return {snapshot,live,frames,cursor,playing,replaying,seek,resume,togglePlay:()=>{if(cursor===null)setCursor(0);setPlaying(v=>!v);}};
}
export type ReplaySession=ReturnType<typeof useSessionReplay>;
const time=(s:Snapshot)=>new Date(s.clock.now).toLocaleTimeString('fr-FR',{timeZone:'UTC'});
export function SessionReplay({session,onInspect}:{session:ReplaySession;onInspect:(id:string)=>void}) {
 const {frames,cursor,replaying,playing,snapshot}=session;
 const index=cursor??frames.length-1;
 const [comparison,setComparison]=useState<{before:Snapshot;after:Snapshot;jobId:string}|null>(null);
 const end=frames.length-1;
 const start=Math.max(1,end-39);
 const events=frames.slice(start).flatMap((frame,i)=>{
  const afterIndex=start+i;
  const before=frames[afterIndex-1];
  return sessionEvents(before,frame).map(label=>({label,afterIndex,before,after:frame}));
 }).reverse().slice(0,12);
 const starts=frames.slice(start).flatMap((after,i)=>{
  const afterIndex=start+i;
  const before=frames[afterIndex-1];
  return observedAdmissions(before,after).map(job=>({before,after,afterIndex,job}));
 }).reverse().slice(0,8);
 const compare=(entry:typeof starts[number])=>{
  setComparison({...entry,jobId:entry.job.id});
  session.seek(entry.afterIndex);
  onInspect(entry.job.id);
 };
 const active=comparison&&replaying&&frames.includes(comparison.before)&&frames.includes(comparison.after)?comparison:null;
 const beforeJob=active?.before.state.jobs.find(j=>j.id===active.jobId);
 const afterJob=active?.after.state.jobs.find(j=>j.id===active.jobId);
 return <section className="session-replay" aria-label="Relecture de la simulation"><div className="replay-heading"><strong>{replaying?'Relecture · session simulée':'Session simulée · direct'}</strong><span>{snapshot?`${time(snapshot)} UTC`: 'En attente'}</span></div><div className="replay-controls"><button disabled={frames.length<2} onClick={session.togglePlay}>{playing?'Pause':'Lire'}</button><label htmlFor="session-position">Position enregistrée</label><input id="session-position" type="range" min={0} max={Math.max(0,frames.length-1)} value={Math.max(0,index)} disabled={frames.length<2} onChange={e=>session.seek(Number(e.target.value))}/><button disabled={!replaying} onClick={session.resume}>Retour au direct</button></div><small>{frames.length} états conservés sur 240 maximum · mémoire de cet onglet. La relecture fige l’enregistrement ; le flux direct reste connecté. Un pas de lecture = un état observé.</small><details><summary>Événements observés · cluster entier</summary><ul>{events.map((event,i)=><li key={i}><button onClick={()=>session.seek(event.afterIndex)}>{event.label}</button></li>)}</ul>{!events.length&&<p>Aucune transition dans cette fenêtre enregistrée.</p>}<small>Transitions entre états reçus uniquement ; aucune activité antérieure reconstituée.</small></details><details id="recorded-starts"><summary>Démarrages à comparer</summary>
 {starts.length?<ul>{starts.map(entry=><li key={entry.afterIndex+':'+entry.job.id}><button onClick={()=>compare(entry)}>{time(entry.after)} UTC · {entry.job.id} · {entry.job.partition}</button></li>)}</ul>:<p>Aucun passage de l’attente à l’exécution enregistré. Laissez tourner le direct pour en observer un.</p>}
 {active&&beforeJob&&afterJob&&<div className="replay-comparison" aria-live="polite">
  <strong>{afterJob.id} · {afterJob.partition}</strong>
  <p>Avant, à {time(active.before)} UTC : {beforeJob.waitingReason??'attente observée'}.</p>
  <p>Après, à {time(active.after)} UTC : {afterJob.allocations.map(a=>`${a.nodeId} (${a.cpus} CPU, ${a.memory} Gio)`).join(', ')}.</p>
  <button onClick={()=>session.seek(frames.indexOf(active.before))}>Voir l’état avant</button>{' '}
  <button onClick={()=>session.seek(frames.indexOf(active.after))}>Voir l’état après</button>
 </div>}
 </details></section>;
}
