import {PartitionResourceCard} from './PartitionBeacon';
import {partitionResources,type PartitionTotals,type MapMetric} from '../../../packages/world/partition-resources';
import {SourceHeader} from './SourceHeader';
import {DisplayOptions, MapToolbar, ScopeLegend, SimulationActions, SimulationStatus, Telemetry} from './MapControls';
import {QueueTrends} from './QueueTrends';
import {SlurmPilot} from './SlurmPilot';
import {jobJourney,mapWaitingGroups} from '../../../packages/world/job-journey';
import {JobJourney,MapWaitingSummary} from './JobJourney';
import {capacityRanges} from '../../../packages/world/resources';
import {ResourceInspection} from './ResourceInspection';
import {dronesVisible,type DroneMode} from '../../../packages/world/drones';
import {PartitionActivity,PartitionCapacity,usePartitionActivity} from './PartitionActivity';
import {Discovery} from './Discovery';
import {EventJournal, type JournalMode} from './EventJournal';
import {simulatedControl} from '../../../packages/world/control';
import {SessionReplay,useSessionReplay} from './SessionReplay';
import {UserJobs} from './UserJobs';
import{WaitingPanel}from'./WaitingPanel';
import React, { useEffect, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas } from '@react-three/fiber';
import type { Snapshot } from '../../../packages/contracts';
import { freshness } from '../../../packages/connectors';
import { aggregate } from '../../../packages/cluster-model';
import './style.css';
import './observatory.css';
import './menus.css';
import {World} from './WorldView';
import{JobExplorer}from'./JobExplorer';
import{followJob,type JobFollow}from'../../../packages/cluster-model/jobs';
import{scopeReservations,representativePartition}from'../../../packages/world';
import{emptySelection,toggleNode,SceneGesture,escapeClears,leaveFocus,partitionFocus}from'./selection';
import{StateLegend}from'./NodeStates';
const fmt=(n:number)=>n.toLocaleString('fr-FR',{maximumFractionDigits:2});

function Planning({s,partition,focus}:{s:Snapshot,partition:string,focus:string|null}){const jobs=s.state.jobs.filter(j=>partition==='all'||j.partition===partition);const reservations=s.state.reservations.filter(r=>jobs.some(j=>j.id===r.jobId));const format=(v:string)=>new Date(v).toLocaleTimeString('fr-FR',{timeZone:'UTC'});return <section aria-label="Attente et réservations"><div className="separator"/><span className="eyebrow">ATTENTE & CRÉNEAUX</span><p className="note">Horloge simulée : {format(s.clock.now)} UTC · {s.clock.rate} seconde(s) simulée(s) / seconde réelle. Aucun démarrage garanti par une date.</p><h2>Réservations de ressources</h2>{reservations.map(r=><article id={`planning-${r.jobId}`} className={'reservation-card '+(focus===r.jobId?'focused-card':'')} key={r.id}><strong>{r.id} · {r.status==='planned'?'À venir':r.status==='active'?'Créneau actif':'Créneau terminé'}</strong><small>{r.jobId} · Tâche {s.state.jobs.find(j=>j.id===r.jobId)?.status==='running'?'en cours':s.state.jobs.find(j=>j.id===r.jobId)?.status==='queued'?'en attente':'terminée'} · {format(r.startsAt)}–{format(r.endsAt)} UTC simulées</small><span>{r.allocations.reduce((v,a)=>v+a.cpus,0)} CPU · {r.allocations.reduce((v,a)=>v+a.memory,0)} Gio · {r.allocations.reduce((v,a)=>v+a.gpus,0)} GPU · {r.allocations.length} nœud(s)</span><small>{r.allocations.map(a=>s.state.nodes.find(n=>n.id===a.nodeId)?.name).join(', ')}<br/>{r.status==='active'?'Ressources protégées ; consulter la tâche pour son exécution.':'Hors allocation et consommation actuelles.'}</small></article>)}{!reservations.length&&<p className="note">Aucun créneau dans cette partition.</p>}<h2>Tâches en attente ({jobs.filter(j=>j.status==='queued').length})</h2><p className="note">Demandes en file, sans allocation. Un motif peut évoluer ; il ne donne pas une heure de démarrage.</p>{jobs.filter(j=>j.status==='queued').map(j=><article id={`pending-${j.id}`} className={'pending-card '+(focus===j.id?'focused-card':'')} key={j.id}><strong>{j.id} · {j.name}</strong><small>{j.user} · {j.partition}</small><span>{j.request.nodeCount} nœud(s) × {j.request.cpus} CPU / {j.request.memory} Gio / {j.request.gpus} GPU demandés</span><small>Motif : {j.waitingReason??'non fourni'}{reservations.some(r=>r.jobId===j.id&&r.status!=='finished')?' · Créneau associé':''}</small></article>)}</section>}
class RenderGuard extends React.Component<{children:React.ReactNode},{failed:boolean}>{state={failed:false};static getDerivedStateFromError(){return{failed:true};}render(){return this.state.failed?<div className="render-error" role="alert"><h2>Le paysage ne peut pas être affiché</h2><p>Une erreur de rendu est survenue. Vérifiez que WebGL est disponible, puis rechargez la page.</p><button onClick={()=>location.reload()}>Recharger</button></div>:this.props.children;}}
function Timeline({s,onFocus,partition}:{s:Snapshot,partition:string,onFocus:(id:string)=>void}){const now=Date.parse(s.clock.now);const window=s.clock.windowSeconds??60;const steps=s.clock.cycleSteps??30;const start=now-(s.clock.cycleStep??s.sequence%steps)*window*1000/steps;const scale=window*10;const pos=(v:string)=>(Date.parse(v)-start)/scale;return <div className="timeline" aria-label="Frise des réservations"><div className="timeline-title">CRÉNEAUX · {partition==='all'?'cluster':s.topology.partitions.find(p=>p.id===partition)?.name} · simulé <span>{new Date(now).toLocaleTimeString('fr-FR',{timeZone:'UTC'})} UTC</span></div><div className="timeline-track"><div className="time-cursor" style={{left:`${(now-start)/scale}%`}}><span>maintenant</span></div>{scopeReservations(s,partition).map(r=><button key={r.id} className={`time-slot ${r.status}`} style={{left:`${pos(r.startsAt)}%`,width:`${pos(r.endsAt)-pos(r.startsAt)}%`}} onClick={()=>onFocus(r.jobId)} aria-label={`${r.jobId} créneau ${r.status==='planned'?'futur':r.status==='active'?'actif':'terminé'}`} title="Sélectionner le créneau et ses détails">{r.jobId}</button>)}</div>{!scopeReservations(s,partition).length&&<span className="timeline-empty">Aucun créneau dans ce périmètre</span>}<div className="timeline-ticks">{[0,.25,.5,.75,1].map(f=><span key={f}>{window>60?`${window*f/60} min`:`${window*f} s`}</span>)}</div></div>}
function Simulator({active,onSlurm}:{active:boolean;onSlurm:()=>void}) { const [user,setUser]=useState(''); const [frameUser,setFrameUser]=useState(false); const [key, setKey] = useState('lively'); const [status, setStatus] = useState('Connexion'); const session=useSessionReplay(key,setStatus,active);const s=session.snapshot;
 const ranges=React.useMemo(()=>capacityRanges(s?[s]:[]),[s]);
 const [metric,setMetric]=useState<MapMetric>('cpu');
 const [inspected,setInspected]=useState<string|null>(null);
 const partitionTotals=React.useMemo(()=>s?partitionResources(s):new Map<string,PartitionTotals>(),[s]);
 const inspectPartition=(id:string)=>{setInspected(id);openPanel('Partitions');revealPanelItem('resource-card-title',true);};
 const [highlight,setHighlight]=useState('');
 const [equipment,setEquipment]=useState<{nodeId:string;kind:string}|null>(null);
 const activity=usePartitionActivity(s);
 const [displayOpen,setDisplayOpen]=useState(false);
 const [panel,setPanel]=useState<'Partitions'|'Jobs'|'Inspection'>('Partitions');
 const [detailed,setDetailed]=useState(false);
 const [landscaping,setLandscaping]=useState(true);
 const [droneMode,setDroneMode]=useState<DroneMode>('auto');
 const openPanel=(next:typeof panel)=>{setDisplayOpen(false);setPanel(next);requestAnimationFrame(()=>{
   const aside=document.getElementById('details-panel');
   if(aside){aside.scrollTop=0;if(window.innerWidth<=850)aside.scrollIntoView({block:'start'});}
 });};
 const revealPanelItem=(id:string,fromTop=false)=>requestAnimationFrame(()=>{
   const item=document.getElementById(id);
   if(!item)return;
   item.focus({preventScroll:true});
   const aside=item.closest('aside');
   // On wide screens scroll only the explorer. Moving the page would hide the map controls.
   if(aside&&window.innerWidth>850){
     const bounds=aside.getBoundingClientRect();
     const inset=parseFloat(getComputedStyle(aside).scrollPaddingTop)||0;
     aside.scrollTop=fromTop?0:aside.scrollTop+item.getBoundingClientRect().top-bounds.top-inset-12;
     if(bounds.top<0||item.getBoundingClientRect().top>window.innerHeight-80)aside.scrollIntoView({block:'start'});
   }else{
     (fromTop&&aside?aside:item).scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
   }
 });
 function closeDisplay() {
   setDisplayOpen(false);
   requestAnimationFrame(()=>{
     const button=document.getElementById('display-toggle');
     button?.focus({preventScroll:true});
     button?.scrollIntoView({block:window.innerWidth<=850?'start':'nearest'});
   });
 }
 function toggleDisplay() {
   if(displayOpen)return closeDisplay();
   setDisplayOpen(true);
   revealPanelItem('display-heading',true);
 }
 function showJobs() {
   openPanel('Jobs');
   revealPanelItem(s?'user-jobs-filter':'job-search',true);
 }
 function frameMap(next:number) {
   setFrameUser(false);
   if(next===0)return choosePartition('all');
   if(s&&partition==='all')setPartition(representativePartition(s)?.id??'all');
   setView(v=>({level:next,revision:v.revision+1}));
 }
 function observeAccount(id:string) {
   setFrameUser(false);
   setUser(id);
 }
 const choosePartition=(id:string,level=id==='all'?0:1)=>{setInspected(id==='all'?null:id);setFrameUser(false);setWaitingPartition(null);setSelection(old=>({...old,nodeId:null}));setPartition(id);setView(v=>({level,revision:v.revision+1}));};
  const [now, setNow] = useState(Date.now()); const [waitingPartition,setWaitingPartition]=useState<string|null>(null);const[showUserRelations,setShowUserRelations]=useState(false);const [selection,setSelection]=useState(emptySelection);const selected=selection.nodeId;const focus=selection.jobId;const[followRevision,setFollowRevision]=useState(0);const[tracked,setTracked]=useState<JobFollow|null>(null);
 const currentTrack=React.useMemo(()=>s?followJob(tracked,s,focus,followRevision):null,
   [tracked,s,focus,followRevision]);
 useEffect(()=>{
   // Seeking across a reused ID must neither rebind the job nor discard its original occurrence.
   setTracked(old=>{
     const next=s?followJob(old,s,focus,followRevision):null;
     return session.replaying&&next?.mode==='replaced'?old:next;
   });
 },[s,focus,followRevision,session.replaying]);
 const liveFocus=currentTrack?.mode==='live'?focus:null;
 const journey=jobJourney(s,liveFocus);
 const gesture=useRef(new SceneGesture());
 const plainClick=useRef(false);
 const [partition,setPartition]=useState('all');
 const [view,setView]=useState<{level:number;revision:number;building?:string;journey?:boolean}>({level:0,revision:0});
 const [level,setLevel]=useState(0);
 const [journalMode,setJournalMode]=useState<JournalMode>('changes');

 useEffect(()=>{
   setWaitingPartition(null);
   setShowUserRelations(false);
   setSelection(emptySelection);
   setInspected(null);setPartition('all');
   setUser('');
   setFrameUser(false);
   setDisplayOpen(false);
   setPanel('Partitions');
   setView(v=>({level:0,revision:v.revision+1}));
   setHighlight('');
   setEquipment(null);
   setJournalMode('changes');
 },[key]);
 useEffect(()=>{
   if(!active)return;
   setNow(Date.now());
   const timer=setInterval(()=>setNow(Date.now()),500);
   return ()=>clearInterval(timer);
 },[active]);
 useEffect(()=>{
   if(!active)return;
   const handler=(e:KeyboardEvent)=>{
     if(e.defaultPrevented||e.isComposing||e.key!=='Escape')return;
     if(displayOpen){
       closeDisplay();
       return;
     }
     const target=e.target instanceof Element?e.target:null;
     const editing=!!target?.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]');
     if(!escapeClears(e.key,editing,e.isComposing))return;
     const drawer=target?.closest<HTMLDetailsElement>('details[open]');
     if(drawer){
       drawer.open=false;
       drawer.querySelector('summary')?.focus();
       return;
     }
     clearSelection();
   };
   window.addEventListener('keydown',handler);
   return ()=>window.removeEventListener('keydown',handler);
 },[partition,selection,displayOpen,active,frameUser]);

 const stale=!session.replaying&&session.live?freshness(session.live,now).stale:false;
 const summary=s?aggregate(s,partition==='all'?undefined:partition):null;
 const node=s?.state.nodes.find(n=>n.id===selected);
 const jobs=node?s!.state.jobs.filter(j=>j.allocations.some(a=>a.nodeId===node.id)):[];

 function clearSelection() {
   setInspected(null);
   if(partition!=='all'||frameUser)setView(v=>({level:0,revision:v.revision+1}));
   setEquipment(null);
   setUser('');
   setFrameUser(false);
   setWaitingPartition(null);
   const next=leaveFocus({partition,...selection});
   setPartition(next.partition);
   setSelection({nodeId:next.nodeId,jobId:next.jobId});
 }
 function stopFollow() {
   setShowUserRelations(false);
   setView(v=>({...v,journey:false}));
   setSelection(old=>({...old,jobId:null}));
 }
 function selectResource(id:string,kind:string) {
   openPanel('Inspection');
   setWaitingPartition(null);
   setEquipment({nodeId:id,kind});
   setSelection(old=>({...old,nodeId:id}));
 }
 function selectNode(id:string) {
   const wasEquipment=equipment?.nodeId===id&&selected===id;
   setEquipment(null);
   openPanel('Inspection');
   setWaitingPartition(null);
   setSelection(old=>wasEquipment?old:toggleNode(old,id));
 }
 function openWaiting(id:string,alwaysShow=false) {
   openPanel('Inspection');
   setWaitingPartition(old=>!alwaysShow&&old===id?null:id);
   setSelection(old=>({...old,nodeId:null}));
   revealPanelItem('waiting-panel');
 }
 function showFollowCard() {
   openPanel('Jobs');
   revealPanelItem('job-follow-card');
 }
 function onJobFocus(id:string) {
   const job=s?.state.jobs.find(j=>j.id===id);
   if(job&&partition!=='all'&&partition!==job.partition){
     setPartition('all');
     setView(v=>({level:0,revision:v.revision+1}));
   }else setView(v=>({...v,journey:false}));
   focusJob(id,false);
 }
 function openJournal(mode:JournalMode) {
   setJournalMode(mode);
   for(const id of ['session-history','session-journal']){
     const details=document.getElementById(id) as HTMLDetailsElement|null;
     if(details)details.open=true;
   }
   revealPanelItem('journal-heading');
 }
 const context={user,frameUser,partition,selection,view,panel,waitingPartition,equipment,journalMode,
   showUserRelations,tracked,followRevision,highlight};
 const saved=useRef<typeof context|null>(null);
 function focusJob(id:string,fromHistory:boolean) {
   setWaitingPartition(null);
   if(fromHistory)setEquipment(null);
   setFrameUser(false);
   setShowUserRelations(false);
   setSelection(old=>({jobId:id,nodeId:fromHistory?null:old.nodeId}));
   setFollowRevision(v=>v+1);
   showFollowCard();
 }
 function inspectNode(id:string) {
   setEquipment(null);
   setWaitingPartition(null);
   setFrameUser(false);
   setSelection(old=>({...old,nodeId:id}));
   openPanel('Inspection');
   revealPanelItem('node-inspection');
 }
 function showDemo() {
   if(!session.demo){
     saved.current=context;
     setJournalMode('changes');
   }
   const job=session.startDemo();
   setUser('');
   setHighlight('');
   setPartition(job.partition);
   setView(v=>({level:1,revision:v.revision+1,journey:true}));
   focusJob(job.id,true);
 }
 function resume() {
   session.resume();
   const prior=saved.current;
   if(!prior)return;
   saved.current=null;
   setUser(prior.user);
   setFrameUser(prior.frameUser);
   setPartition(prior.partition);
   setSelection(prior.selection);
   setView(v=>({...prior.view,revision:v.revision+1}));
   setPanel(prior.panel);
   setJournalMode(prior.journalMode);
   setWaitingPartition(prior.waitingPartition);
   setEquipment(prior.equipment);
   setShowUserRelations(prior.showUserRelations);
   setTracked(prior.tracked);
   setFollowRevision(prior.followRevision);
   setHighlight(prior.highlight);
   requestAnimationFrame(()=>document.getElementById('job-demo')?.focus());
 }

 const scope=partition==='all'?'Cluster entier':partition==='__access'?'Accès / hors partition':
   'Partition · '+(s?.topology.partitions.find(p=>p.id===partition)?.name??partition);
 const accounts=new Set(activity.filter(row=>partition==='all'||row.id===partition).flatMap(row=>[...row.users])).size;
 return <div className="app" hidden={!active}>
   <SourceHeader source="simulation" onSwitch={onSlurm}>
     <SimulationStatus status={status} session={session} stale={stale}/>
   </SourceHeader>
   <main>
   <section className="landscape" aria-label="Paysage simulé">
   <div className="scene-title">
     <SimulationActions profile={key} onProfile={setKey} session={session} onJobs={showJobs} onDemo={showDemo} onResume={resume}/>
     {stale&&<div className="stale-note" role="status">Dernier relevé conservé · effets figés en attendant le prochain relevé.</div>}
     <Telemetry summary={summary} accounts={accounts}/>
     <MapToolbar metric={metric} onMetric={setMetric} snapshot={s} partition={partition} onPartition={choosePartition} level={level}
       onLevel={frameMap} expanded={displayOpen} onDisplay={toggleDisplay}/>
 {journey&&s?<JobJourney snapshot={s} journey={journey} stale={stale} onFrame={()=>{
   setFrameUser(false);
   setView(v=>({level:1,revision:v.revision+1,journey:true}));
   document.querySelector('.canvas-interaction')?.scrollIntoView({block:'nearest'});
 }}/>:s&&level===0&&partition==='all'&&<MapWaitingSummary groups={mapWaitingGroups(s,partition)} onOpen={openWaiting}/>}
 {(user||focus||selected||waitingPartition||ranges.has(highlight))&&<div className="active-context">
   {selected&&<button onClick={()=>{
     setFrameUser(false);
     setView(v=>({level:2,revision:v.revision+1,building:selected}));
     document.querySelector('.canvas-interaction')?.scrollIntoView({block:'nearest'});
   }}>Cadrer {node?.name??'le serveur de contrôle'}</button>}
   {user&&<button aria-label={'Retirer le filtre de compte '+user} onClick={()=>observeAccount('')}>
     Compte · {user} <span aria-hidden="true">×</span></button>}
   {ranges.has(highlight)&&<button aria-label="Retirer la mise en évidence" onClick={()=>setHighlight('')}>
     {ranges.get(highlight)?.name} <span aria-hidden="true">×</span></button>}
   {focus&&!session.demo&&<button aria-label={'Arrêter le suivi de '+focus} onClick={stopFollow}>
     Suivi · {focus} <span aria-hidden="true">×</span></button>}
   {(selected||waitingPartition)&&<button onClick={()=>{
     setEquipment(null);
     setWaitingPartition(null);
     setSelection(old=>({...old,nodeId:null}));
   }}>Effacer la sélection</button>}
 </div>}
 <button className="skip-scene" onClick={()=>{
   openPanel(panel);
   revealPanelItem('explorer-heading',true);
 }}>Aller à l’explorateur</button>
 </div>{!s&&<div className="loading-message" role="status"><h2>{status==='Message invalide rejeté'?'Flux incompatible ou incohérent':'En attente du simulateur'}</h2><p>{status==='Message invalide rejeté'?'Le contrat v3 est requis. Le dernier message a été rejeté.':'Connexion automatique au serveur local. Le paysage apparaîtra dès le premier état valide.'}</p></div>}{active&&s && <RenderGuard><div className="canvas-interaction" onPointerDownCapture={e=>{plainClick.current=false;if(e.target instanceof HTMLCanvasElement)gesture.current.begin(e.clientX,e.clientY,e.pointerId,e.button);}} onPointerMoveCapture={e=>gesture.current.move(e.clientX,e.clientY,e.pointerId)} onPointerUpCapture={e=>{plainClick.current=gesture.current.end(e.clientX,e.clientY,e.pointerId);}} onPointerCancel={()=>{gesture.current.cancel();plainClick.current=false;}}><Canvas dpr={detailed?[1,1.75]:1} onPointerMissed={e=>{if(e.type==='click'&&plainClick.current)clearSelection();}} camera={{ position: [19, 23, 25], fov: 42 }}><World metric={metric} totals={partitionTotals} inspected={inspected} onInspect={inspectPartition} detailed={detailed} onResource={selectResource} ranges={ranges} highlight={ranges.has(highlight)?highlight:''} selectedResource={equipment?.nodeId===selected?equipment.kind:null} landscaping={landscaping} droneMode={droneMode} user={user} frameUser={frameUser} onWaiting={openWaiting} waitingPartition={waitingPartition} showUserRelations={showUserRelations} onAgentFocus={id=>{if(liveFocus===id)stopFollow();else onJobFocus(id);}} s={s} selected={selected} setSelected={selectNode} clearSelection={clearSelection} isPlainClick={()=>plainClick.current} partition={partition} replaying={session.replaying} stale={stale} onLevel={setLevel} onJobFocus={onJobFocus} focusedJobId={liveFocus} onPartition={id=>{setFrameUser(false);setWaitingPartition(null);const next=partitionFocus({partition,...selection},id);setPartition(next.partition);setSelection({nodeId:next.nodeId,jobId:next.jobId});if(next.partition!=='all')setView(v=>({level:1,revision:v.revision+1}));}} view={view}/></Canvas></div></RenderGuard>}<div className="map-caption"><span><i/> {journey?'Trajet schématique du job suivi':dronesVisible(droneMode,level)?(user?'Drones du compte '+user:'1 drone par compte en calcul et par partition'):droneMode==='off'?'Drones masqués':'Drones masqués au zoom nœuds'}</span><span>Glisser pour pivoter · <span className="mouse-zoom">Pointer puis zoomer à la molette</span><span className="touch-zoom">Pincer pour zoomer</span></span></div>
 <details className="map-drawer" id="session-history"><summary>Historique et réservations</summary>
 {s&&<Discovery snapshot={s} onInspect={onJobFocus} onWaiting={openWaiting} onStarts={()=>openJournal('starts')}/>}
 <SessionReplay key={key} session={session} onResume={resume}>
   <EventJournal session={session} partition={partition} tracked={currentTrack} mode={journalMode}
     onMode={setJournalMode} onReturn={showFollowCard} onInspectNode={inspectNode} onInspectJob={job=>{
       if(partition!=='all'&&job.partition!==partition)choosePartition('all');
       focusJob(job.id,true);
     }}/>
 </SessionReplay>
 {s&&<Timeline s={s} onFocus={onJobFocus} partition={partition}/>}</details><details className="map-drawer"><summary>Lire le paysage</summary><div className="legend"><ScopeLegend/><div><b>Bornes de durée</b> De 1 à 5 anneaux ambrés : ≤ 24 h, ≤ 168 h, ≤ 336 h, ≤ 504 h, puis au-delà. Plus la borne est haute, plus la limite est longue. ∞ et couronne menthe : illimité. ? et mât sans anneau : durée inconnue.</div><div><b>Routes d’admission</b> Largeur : jobs en cours par partition (échelle commune bornée) · Impulsion dorée du parvis au nœud lors d’une admission observée. Les capsules ambre sous la verrière représentent les jobs en attente. Le compteur donne leur nombre exact. Les néons accélèrent avec le nombre de jobs en cours sur la terrasse, toutes partitions affichées confondues.</div><div><b>Attente</b> 1 capsule = 1 job jusqu’à 8 ; surplus en lot · compteur exact · regroupement sans ordre FIFO</div><div><b>Agents symboliques</b> Jobs en cours au zoom proche, pas des personnes réelles · forme/couleur : utilisateur · ◎ halo et double trait clair : job suivi courant · 18 max (10 écran étroit), 2/nœud · repères masqués : Tous les jobs</div><StateLegend/><div><b>Installations</b> <span className="resource-key cpu-key">CPU · turbine circulaire · dents fixes : 2 CPU par dent, 8 par groupe complet · secteur clair : part allouée</span> <span className="resource-key memory-key">RAM · silos mauves / arrière</span> <span className="resource-key gpu-key">GPU · rack cuivré à droite · jauge hachurée : utilisation inconnue</span> <span className="resource-key">SSD local · plateaux argentés empilés · turquoise : espace occupé · ? : mesure inconnue</span></div><div><b>Capacité</b> Diamètre du disque CPU, nombre et hauteur des autres équipements selon la capacité, sur une échelle logarithmique propre à chaque ressource du cluster. Cliquer sur un équipement pour lire les valeurs.</div><div><b>Mesures simulées</b> Turbine/vapeur = CPU · Remplissage = RAM · GPU sans mesure : neutre fixe · Métaphores, pas énergie mesurée</div><div><b>État et ressources</b> × Maintenance · ! Invalide · ↓ Down / non répondant · ?/hachures = inconnu · Vert : alloué · ◇ Futur / ◆ Actif / ▬ Terminé · ◎ Clair : job suivi courant</div></div></details></section><aside id="details-panel" aria-label={displayOpen?'Affichage':'Explorateur'}>
 <section id="map-settings" hidden={!displayOpen} aria-labelledby="display-heading">
   <DisplayOptions snapshot={s} ranges={ranges} user={user} onUser={observeAccount}
     highlight={highlight} onHighlight={setHighlight} droneMode={droneMode} onDrones={setDroneMode}
     detailed={detailed} onQuality={setDetailed} landscaping={landscaping} onLandscape={setLandscaping}
     onClose={closeDisplay}/>
 </section>
 <div hidden={displayOpen}>
   <div className="explorer-nav">
     <div className="panel-heading">
       <h2 id="explorer-heading" tabIndex={-1}>Explorateur</h2>
       <button className="back-to-map" onClick={()=>revealPanelItem(s?'map-partition':'job-demo')}>Voir la carte</button>
     </div>
     <nav className="panel-switch" aria-label="Vue de l’explorateur">
       {(['Partitions','Jobs','Inspection'] as const).map(tab=>
         <button key={tab} aria-pressed={panel===tab} onClick={()=>openPanel(tab)}>{tab}</button>)}
     </nav>
     <div className="panel-scope">{session.demo?'Démo t10':session.replaying?'Relecture':stale?'Données périmées':'Simulation'} · {panel==='Jobs'?'Recherche sur tout le cluster':panel==='Inspection'?
       (waitingPartition?'File · '+waitingPartition:'Nœuds · toutes partitions'):scope}</div>
   </div>
 {!s&&<p className="note">En attente du premier relevé simulé.</p>}
 {panel==='Partitions'&&inspected&&partitionTotals.has(inspected)&&<PartitionResourceCard
   name={s?.topology.partitions.find(p=>p.id===inspected)?.name??inspected} totals={partitionTotals.get(inspected)!}
   onFrame={()=>{choosePartition(inspected,2);document.querySelector('.canvas-interaction')?.scrollIntoView({block:'nearest'});}}/>}
 {panel==='Partitions'&&s&&<PartitionActivity rows={activity} selected={partition} onSelect={choosePartition} onWaiting={openWaiting}/>}
 {panel==='Partitions'&&s&&<QueueTrends key={key} frames={session.frames} current={s} scope={partition} replaying={session.replaying} stale={stale}/>}
 <div hidden={panel!=='Inspection'}><div id="waiting-panel" tabIndex={-1}>{s&&waitingPartition&&<WaitingPanel key={key+waitingPartition} s={s} partition={waitingPartition} stale={stale} onClose={()=>{setWaitingPartition(null);revealPanelItem('inspect-node',true);}} onFollow={onJobFocus}/>}</div></div><div hidden={panel!=='Jobs'}><UserJobs key={key} s={s} onFollow={onJobFocus} focused={liveFocus} user={user} onUser={observeAccount} onFrame={()=>{
   setPartition('all');
   setFrameUser(true);
   setView(v=>({level:0,revision:v.revision+1}));
   document.querySelector('.canvas-interaction')?.scrollIntoView({block:'nearest'});
 }}/><div id="job-explorer"><JobExplorer onOpenHistory={()=>openJournal('job')} session={session} onExitDemo={resume} onInspectNode={inspectNode} showUserRelations={showUserRelations} onUserRelations={()=>setShowUserRelations(v=>!v)} key={key} s={s} tracked={currentTrack} partition={partition} stale={stale} replaying={session.replaying} onShowQueue={id=>openWaiting(id,true)} onFollow={onJobFocus} onStop={stopFollow} onShowPartition={id=>{setPartition(id);setView(v=>({level:2,revision:v.revision+1}));document.querySelector('.landscape')?.scrollIntoView({behavior:'smooth',block:'start'});}}/></div></div><div hidden={panel!=='Partitions'||!s}><details className="panel-more"><summary>Ressources du périmètre</summary><div className="metrics"><div><b>{summary?fmt(summary.memory):'—'}</b><span>RAM représentée (Gio)</span></div><div><b>{summary?.gpus??'—'}</b><span>GPU représentés</span></div><div><b>{summary?.nodes ?? '—'}</b><span>Nœuds de calcul</span></div><div><b>{summary?.running ?? '—'}</b><span>Tâches en cours</span></div><div><b>{summary?.allocated ?? '—'}<em> / {summary?.cpus ?? '—'}</em></b><span>CPU alloués / capacité simulée</span></div><div><b>{summary?.usage?.toFixed(0) ?? '—'}<em> %</em></b><span>Consommation CPU moyenne</span></div></div><p className="note">{summary?.unknown ?? 0} mesure(s) inconnue(s) · {summary?.queued ?? 0} tâches en attente. La consommation exclut les mesures inconnues.</p><p className="note">{summary?.planned??0} créneau(x) à venir · {summary?.reservedActive??0} actif(s). Réservations ≠ allocations ≠ consommation.</p>{s?.topology.referenceNotice&&<details className="reference-summary"><summary>Résumé Slurm fourni · distinct de la simulation</summary><p>{s.topology.referenceNotice}</p>{s.topology.partitions.filter(p=>p.reference).map(p=><p key={p.id}><strong>{p.name}{p.isDefault?' (défaut)':''}</strong> · {p.reference!.memberships} appartenances<br/><small>CPU/nœud {p.reference!.cpuMinimum?'≥':''}{p.reference!.cpus} · mémoire/nœud {p.reference!.memoryMinimum?'≥':''}{p.reference!.memoryMiB} Mio · {p.limitUnlimited?'illimité':p.limitHours===null?'durée inconnue':`${p.limitHours/24} jour(s)`}{p.reference!.gpus?` · ${p.reference!.gpus} GPU configurés`:''}</small></p>)}</details>}<div className="separator"/></details>
 {s&&<PartitionCapacity snapshot={s} selected={partition} onSelect={choosePartition} onWaiting={openWaiting}/>}
 <details className="panel-more"><summary>File et réservations</summary>{s&&<Planning s={s} partition={partition} focus={liveFocus}/>}<div className="separator"/></details></div>{panel==='Inspection'&&s&&!waitingPartition&&<div className="node-picker">
   <label htmlFor="inspect-node">Inspecter un nœud</label>
   <select id="inspect-node" value={selected??''} onChange={e=>{
     setEquipment(null);
     setFrameUser(false);
     setSelection({...selection,nodeId:e.target.value||null});
   }}>
     <option value="">Choisir un nœud</option>
     {s.topology.communication&&<option value={s.topology.communication.id}>Serveur de contrôle</option>}
     {s.state.nodes.map(n=><option key={n.id} value={n.id}>{n.name} · {n.kind==='access'?'Accès':
       ({ready:'Prêt',maintenance:'Maintenance',invalid:'Invalide',down:'Hors service'})[n.status]}</option>)}
   </select>
 </div>}
 <div hidden={panel!=='Inspection'||!!waitingPartition||!s} id="node-inspection" tabIndex={-1}>
 <span className="eyebrow">INSPECTION NŒUD · TOUTES SES RELATIONS</span>
 {s&&node&&<div className="node-observation">
   <small>{session.demo?'Démo':session.replaying?'Relecture':'Simulation'} · {new Date(s.clock.now).toLocaleTimeString('fr-FR',{timeZone:'UTC'})} UTC simulées</small>
   <button className="job-show-partition" onClick={()=>openJournal('changes')}>Voir les événements du périmètre</button>
 </div>}{s?.topology.communication&&selected===s.topology.communication.id?<article className="logical-details"><h2>Serveur de contrôle</h2><p>Télémétrie entièrement simulée, sans connexion réelle observée.</p><p>{simulatedControl(s).accounts} comptes connectés · {simulatedControl(s).ssh} sessions SSH<br/>CPU : {simulatedControl(s).cpu} % · RAM : {simulatedControl(s).ram} %</p><p>Un compte peut ouvrir plusieurs sessions SSH. Ces compteurs ne représentent ni les utilisateurs déclarés ni les utilisateurs avec des jobs actifs.</p><small>Hors ressources de calcul : aucune capacité, allocation ou réservation. Largeur des routes : nombre de jobs en cours dans la partition, sur une échelle commune bornée. Impulsions : démarrages observés dans le flux. Ambre : attente.</small></article>:node ? <><h2>{node.name}</h2>{s&&node.kind!=='access'&&<ResourceInspection snapshot={s} node={node} ranges={ranges} kind={equipment?.nodeId===node.id?equipment.kind:null} onChange={kind=>setEquipment(kind?{nodeId:node.id,kind}:null)}/>}<p>{node.kind === 'access' ? 'Serveur d’accès, hors ressources de calcul' : `${node.cpus} CPU · ${fmt(node.memory)} Gio · ${node.gpus} GPU`}</p>{node.referenceState&&<p className="reference-notice">Relevé fourni : {node.referenceState.scheduler}{node.referenceState.responding===false?' · non répondant (*)':''} · état source non temps réel.<br/>Capacités {node.capacityBasis==='source-exact'?'CPU/RAM fournies exactes':'représentatives fictives ≥ minima du groupe'} ; activité entièrement simulée.</p>}<p>Ordonnanceur : {({ready:'Prêt (peut être alloué)',maintenance:'Maintenance simulée',invalid:'Invalide (inval)',down:'Hors service (down)'})[node.status]}<br />Mesure CPU : {node.usage === null ? 'inconnue' : `${node.usage}%`}<br/>Mémoire utilisée mesurée : {node.memoryUsed==null?'inconnue':`${node.memoryUsed} Gio / ${fmt(node.memory)} Gio`}<br/>Mesure GPU : {node.gpus?'inconnue (non fournie)':'sans GPU'}<br />Partitions : {node.partitions.join(', ') || 'aucune'}</p>{s?.state.reservations.filter(r=>r.allocations.some(a=>a.nodeId===node.id)).map(r=><article key={r.id}><strong>◇ {r.id} · {r.status==='planned'?'futur':r.status==='active'?'actif':'terminé'}</strong><small>{r.jobId} · {new Date(r.startsAt).toLocaleTimeString('fr-FR',{timeZone:'UTC'})}–{new Date(r.endsAt).toLocaleTimeString('fr-FR',{timeZone:'UTC'})} UTC simulées</small></article>)}{jobs.map(j => <article key={j.id}><button className="node-job-open" onClick={()=>onJobFocus(j.id)}>{j.id} · {j.name}</button><small>{j.user} · {j.allocations.length} nœud(s)</small><span>{j.allocations.find(a => a.nodeId === node.id)?.cpus} CPU alloués ici</span></article>)}</> : <p className="note">Choisissez un nœud dans la liste ou sur la carte pour voir ses ressources et ses jobs.</p>}</div></div></aside></main><footer><span>{session.demo?'DÉMO t10 · 2 ÉTATS SIMULÉS':`FLUX SIMULÉ · contrat v3 · temps ×${s?.clock.rate??1} · cycle ${(s?.clock.windowSeconds??60)/(s?.clock.rate??1)} s réelles`}</span><span>Allocation ≠ consommation · un nœud, plusieurs partitions</span></footer></div>;
}
function App(){
 const [source,setSource]=useState<'simulation'|'slurm'>('simulation');
 function switchSource() {
   setSource(source==='simulation'?'slurm':'simulation');
   requestAnimationFrame(()=>{
     window.scrollTo(0,0);
     document.querySelector<HTMLElement>('.app:not([hidden]) .source-nav [aria-current]')?.focus({preventScroll:true});
   });
 }
 return <>
   <Simulator active={source==='simulation'} onSlurm={switchSource}/>
   {source==='slurm'&&<SlurmPilot onSimulation={switchSource}/>}
 </>;
}
createRoot(document.getElementById('root')!).render(<RenderGuard><App /></RenderGuard>);
