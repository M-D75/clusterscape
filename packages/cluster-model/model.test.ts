import {jobJourney,mapWaitingGroups} from '../world/job-journey';
import {agentFoot,approachPath,frontage} from '../world/forecourt';
import type{Snapshot}from'../contracts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from '../../fixtures/scenarios';
import { validate } from '../contracts';
import { aggregate } from './index';
test('Les deux chronologies respectent les capacités et relations', () => { for (const key of ['atlas', 'aurora'])
    for (let i = 0; i < 90; i++)
        validate(scenario(key, i)); });
test('Nœuds partagés comptés une seule fois', () => { const s = validate(scenario('atlas', 0)); assert.equal(aggregate(s).nodes, 12); assert.equal(aggregate(s).cpus, 448); assert.equal(aggregate(s, 'short').nodes, 8); assert.equal(s.state.jobs.filter(j => j.status === 'running').length, 8); assert.equal(s.state.jobs.filter(j => j.status === 'queued').length, 7); assert.equal(s.topology.users.length, 12); });
test('Mesures inconnues distinctes de zéro et libération', () => { assert.equal(aggregate(scenario('atlas', 10)).unknown, 1); assert.equal(scenario('atlas', 6).state.jobs[0].allocations.length, 0); assert.equal(scenario('atlas', 14).state.nodes[1].status, 'maintenance'); });
test('Protocole rejette versions et surallocation', () => { assert.throws(() => validate({ ...scenario('atlas', 0), version: 1 })); const s = scenario('atlas', 0); s.state.jobs[0].allocations[0].cpus = 999; assert.throws(() => validate(s)); });
test('Messages anciens, doublons et autre cluster ignorés', () => { const gate = new SnapshotGate('atlas'); gate.accept(scenario('atlas', 4)); assert.equal(gate.accept(scenario('atlas', 3)), null); assert.equal(gate.accept(scenario('atlas', 4)), null); assert.equal(gate.accept(scenario('aurora', 5)), null); assert.equal(gate.accept(scenario('atlas', 5))?.sequence, 5); });
import { SnapshotGate } from '../connectors';
test('Reconnexion conserve ordre, redémarrage accepte nouvelle époque et bloque époque retirée', () => { const gate = new SnapshotGate('atlas'); assert.equal(gate.accept(scenario('atlas', 50, 'boot-a'))?.sequence, 50); assert.equal(gate.accept(scenario('atlas', 50, 'boot-a')), null); assert.equal(gate.accept(scenario('atlas', 0, 'boot-b'))?.sequence, 0); assert.equal(gate.accept(scenario('atlas', 99, 'boot-a')), null); assert.equal(gate.accept(scenario('aurora', 1, 'boot-b')), null); assert.equal(gate.accept(scenario('atlas', 1, 'boot-b'))?.sequence, 1); });
test('Réservations futures distinctes, overlap et références contrôlés', () => { const s = scenario('atlas', 0); const start = new Date(Date.parse(s.observedAt) + 60000).toISOString(), end = new Date(Date.parse(start) + 60000).toISOString(); s.state.reservations = [{ id: 'r1', jobId: 't13', status:'planned', startsAt: start, endsAt: end, allocations: [{ nodeId: 'n0', cpus: 8, memory: 32, gpus: 0 }] }]; assert.equal(validate(s).state.reservations.length, 1); assert.equal(aggregate(s).allocated, 72); s.state.reservations.push(...Array.from({length:4},(_,i)=>({...s.state.reservations[0],id:`extra-${i}`}))); assert.throws(() => validate(s)); });
test('Allocation multi-nœuds, identité et utilisateur invalides rejetés', () => { const s = scenario('atlas', 0); s.state.jobs[0].allocations.push({ ...s.state.jobs[0].allocations[0] }); assert.throws(() => validate(s)); const t = scenario('atlas', 0); t.state.jobs[0].user = 'introuvable'; assert.throws(() => validate(t)); const u = scenario('atlas', 0); u.state.nodes[0].partitions.push(u.state.nodes[0].partitions[0]); assert.throws(() => validate(u)); });
import { freshness } from '../connectors';
test('Fraîcheur basée sur observation et message invalide sans effet sur ordre', () => { const s = scenario('atlas', 4, 'a'); const now = Date.parse(s.observedAt); assert.equal(freshness(s, now + 6000).stale, false); assert.equal(freshness(s, now + 6001).stale, true); const gate = new SnapshotGate('atlas'); gate.accept(s); assert.throws(() => gate.accept({ ...scenario('atlas', 5, 'b'), units: { memory: 'MB' } })); assert.equal(gate.accept(scenario('atlas', 5, 'a'))?.sequence, 5); });
test('Frontières semi-ouvertes et libération sans double comptage',()=>{for(const key of ['atlas','aurora']){const index=key==='atlas'?8:3;const before=validate(scenario(key,7)),start=validate(scenario(key,8)),end=validate(scenario(key,12));assert.equal(before.state.reservations[0].status,'planned');assert.equal(before.state.jobs[index].status,'queued');assert.equal(start.state.reservations[0].status,'active');assert.equal(start.state.jobs[index].status,'running');assert.equal(aggregate(start).allocated,aggregate(before).allocated+8);assert.equal(end.state.reservations[0].status,'finished');assert.equal(end.state.jobs[index].allocations.length,0);const bad=scenario(key,8);bad.state.reservations[0].status='planned';assert.throws(()=>validate(bad));}});
test('Attente sans réservation, maintenance puis démarrage et fin',()=>{for(const key of ['atlas','aurora']){const i=key==='atlas'?9:4;const wait=validate(scenario(key,19));assert.equal(wait.state.jobs[i].status,'queued');assert.match(wait.state.jobs[i].waitingReason!,/maintenance/);assert.equal(wait.state.jobs[i].allocations.length,0);assert.equal(validate(scenario(key,20)).state.jobs[i].status,'running');assert.equal(validate(scenario(key,28)).state.jobs[i].status,'finished');}});
test('Créneau actif ne prouve pas démarrage, et bloque la surallocation',()=>{const s=scenario('atlas',8);const j=s.state.jobs[8];j.status='queued';j.waitingReason='Contrainte externe';j.allocations=[];validate(s);const a=aggregate(s).allocated;assert.equal(a,64);s.state.jobs[0].status='running';s.state.jobs[0].request.cpus=32;s.state.jobs[0].allocations=[{nodeId:'n0',cpus:32,memory:32,gpus:0}];s.state.jobs[0].waitingReason=null;assert.throws(()=>validate(s));});
import{canStart}from'./index';
test('Démarrage interdit en maintenance, sur capacité ou partition incompatible',()=>{const s=scenario('atlas',19);const proposal=[{nodeId:'n1',cpus:8,memory:32,gpus:0}];assert.equal(canStart(s,'t10',proposal),false);const ready=scenario('atlas',20);assert.equal(canStart(ready,'t10',proposal),true);assert.equal(canStart(ready,'t10',[{...proposal[0],nodeId:'n10'}]),false);ready.state.nodes[1].cpus=4;assert.equal(canStart(ready,'t10',proposal),false);});
test('Une tâche ne peut détenir deux créneaux simultanés',()=>{const s=scenario('atlas',0);s.state.reservations.push({...s.state.reservations[0],id:'autre'});assert.throws(()=>validate(s),/même tâche/);});
import{nodeReading,semanticLevel,layout}from'../world';
test('Lecture du monde : ordonnanceur, allocation et mesure restent séparés',()=>{const s=scenario('atlas',14);assert.equal(nodeReading(s,'n1').state,'maintenance');assert.equal(nodeReading(s,'n0').state,'free');assert.equal(s.state.nodes[0].usage,null);assert.equal(nodeReading(s,'n2').state,'occupied');assert.equal(nodeReading(s,'n2').cpus,8);});
test('Seuils de zoom avec hystérésis et positions stables',()=>{assert.deepEqual(layout(scenario('atlas',0)),layout(scenario('atlas',14)));assert.equal(semanticLevel(0,23),0);assert.equal(semanticLevel(1,23),1);assert.equal(semanticLevel(1,15),1);assert.equal(semanticLevel(2,15),2);assert.equal(semanticLevel(1,13),2);assert.equal(semanticLevel(2,18),1);assert.equal(semanticLevel(1,26),0);});
import{chooseLabels}from'../world';
test('Étiquettes : budget écran, collisions et sélection prioritaire',()=>{const points=Array.from({length:6},(_,i)=>({id:`n${i}`,x:120+i*180,y:330,priority:0}));assert.equal(chooseLabels(points,null,0,1200,900).length,0);assert.equal(chooseLabels(points,null,1,1200,900).length,3);assert.equal(chooseLabels(points,null,2,1200,900).length,6);const near=[{id:'a',x:200,y:330,priority:0},{id:'b',x:205,y:335,priority:1}];assert.deepEqual(chooseLabels(near,'a',2,800,900),['a']);assert.equal(chooseLabels(points,null,2,400,900).length<=2,true);assert.deepEqual(chooseLabels([{id:'a',x:200,y:5,priority:0}],null,2,800,900),[]);assert.deepEqual(chooseLabels([{id:'a',x:200,y:895,priority:0}],null,2,800,900),[]);});
import{toggleNode,emptySelection,SceneGesture,escapeClears}from'../../apps/web/src/selection';
test('Sélection indépendante : second clic ferme le nœud sans arrêter le suivi',()=>{assert.deepEqual(toggleNode({nodeId:'n0',jobId:'t9'},'n0'),{nodeId:null,jobId:'t9'});assert.deepEqual(toggleNode({nodeId:'n0',jobId:'t9'},'n1'),{nodeId:'n1',jobId:'t9'});assert.deepEqual(toggleNode(emptySelection,'n0'),{nodeId:'n0',jobId:null});});
test('Vide : clic simple seulement, pas orbite, pan, aller-retour ou multitouch',()=>{const g=new SceneGesture();g.begin(10,10,1,0);assert.equal(g.end(12,11,1),true);g.begin(10,10,1,0);g.move(30,10,1);assert.equal(g.end(10,10,1),false);g.begin(10,10,1,2);assert.equal(g.end(10,10,1),false);g.begin(10,10,1,0);g.begin(11,11,2,0);assert.equal(g.end(10,10,1),false);assert.equal(g.end(10,10,1),false);g.begin(10,10,1,0);g.cancel();assert.equal(g.end(10,10,1),false);});
test('Échap respecte saisie et composition',()=>{assert.equal(escapeClears('Escape',false,false),true);assert.equal(escapeClears('Escape',true,false),false);assert.equal(escapeClears('Escape',false,true),false);assert.equal(escapeClears('Enter',false,false),false);});
import{framingDistance,scopeReservations}from'../world';
test('Cadrage adapté : écran étroit plus éloigné, géométrie plus grande cadrée',()=>{assert.ok(framingDistance(8,.7)>framingDistance(8,1.8));assert.ok(framingDistance(12,1.5)>framingDistance(6,1.5));assert.ok(Number.isFinite(framingDistance(0,0)));});
test('Frise et panneau : mêmes réservations par partition de soumission',()=>{for(const key of ['atlas','aurora']){const s=scenario(key,8);assert.equal(scopeReservations(s,'all').length,1);for(const p of s.topology.partitions){assert.deepEqual(scopeReservations(s,p.id).map(r=>r.jobId),s.state.reservations.filter(r=>s.state.jobs.find(j=>j.id===r.jobId)?.partition===p.id).map(r=>r.jobId));}assert.equal(aggregate(s).nodes,key==='atlas'?12:4);}});
import{searchJobs,jobLinks,followJob}from'./jobs';
test('Recherche job exacte prioritaire, utilisateur, inconnu et vide',()=>{const s=scenario('atlas',0);assert.equal(searchJobs(s,' T1 ')[0].id,'t1');assert.equal(searchJobs(s,'inconnu').length,0);assert.equal(searchJobs(s,' ').length,0);assert.ok(searchJobs(s,'chercheur-1').every(j=>j.user.includes('chercheur-1')));});
test('Suivi attente, exécution et fin conserve identité, sans nœuds inventés',()=>{for(const key of ['atlas','aurora']){const id=key==='atlas'?'t9':'t4';let f=followJob(null,scenario(key,7),id,1)!;assert.equal(f.mode,'live');assert.deepEqual(jobLinks(f.snapshot,id).allocated,[]);assert.deepEqual(jobLinks(f.snapshot,id).reserved,['n0']);f=followJob(f,scenario(key,8),id,1)!;assert.deepEqual(jobLinks(f.snapshot,id).allocated,['n0']);f=followJob(f,scenario(key,12),id,1)!;assert.equal(f.snapshot.state.jobs.find(j=>j.id===id)?.status,'finished');assert.deepEqual(jobLinks(f.snapshot,id),{allocated:[],reserved:[]});f=followJob(f,scenario(key,30),id,1)!;assert.equal(f.mode,'replaced');assert.equal(f.snapshot.sequence,12);assert.equal(followJob(f,scenario(key,30),id,2)?.mode,'live');}});
test('Suivi multi-nœuds, échec, absence, redémarrage et arrêt',()=>{const s=scenario('atlas',0);assert.deepEqual(jobLinks(s,'t3').allocated,['n2','n3']);assert.deepEqual(jobLinks(s,'t10'),{allocated:[],reserved:[]});let f=followJob(null,s,'t18',1)!;assert.equal(f.snapshot.state.jobs.find(j=>j.id==='t18')?.status,'failed');const missing=structuredClone(s);missing.state.jobs=missing.state.jobs.filter(j=>j.id!=='t18');f=followJob(f,missing,'t18',1)!;assert.equal(f.mode,'missing');assert.equal(f.snapshot.state.jobs.some(j=>j.id==='t18'),true);assert.equal(followJob(f,s,'t18',1)?.mode,'live');assert.equal(followJob(f,scenario('atlas',0,'autre-epoch'),'t18',1)?.mode,'replaced');assert.equal(followJob(f,s,null,1),null);assert.equal(followJob(f,scenario('aurora',0),'t6',2)?.cluster,'aurora');});
test('Soumission stable au sein du cycle, compatible v2 et dates futures rejetées',()=>{assert.equal(scenario('atlas',7).state.jobs[8].submittedAt,scenario('atlas',12).state.jobs[8].submittedAt);assert.notEqual(scenario('atlas',29).state.jobs[8].submittedAt,scenario('atlas',30).state.jobs[8].submittedAt);const s=scenario('atlas',0);s.state.jobs[0].submittedAt='2099-01-01T00:00:00.000Z';assert.throws(()=>validate(s));delete s.state.jobs[0].submittedAt;validate(s);});
import{worldPlan,representativePartition,projectedFramingDistance}from'../world';
test('Profil fourni : 30 noms exacts et sept appartenances',()=>{const s=validate(scenario('slurm30',0));assert.equal(s.state.nodes.length,30);assert.equal(aggregate(s).nodes,30);assert.equal(aggregate(s).cpus,876);assert.equal(s.topology.partitions.length,7);assert.deepEqual(s.topology.partitions.map(p=>p.id),['long','short','normal','supermem','global','highmem','gpu']);assert.equal(s.state.nodes.some(n=>n.id==='node6'||n.id==='node19'||n.id==='node00'),false);for(const [id,ids]of [['long',[10,12,13,22,23]],['short',[18,3,14,15,16]],['normal',[11,4,8,9,17,20,24,0,1,5,7,21,27]],['supermem',[2,25]],['global',[31]],['highmem',[30,28,29]],['gpu',[26]]] as const){assert.deepEqual(s.state.nodes.filter(n=>n.partitions.includes(id)).map(n=>n.id).sort(),ids.map(i=>`node${i}`).sort());}assert.equal(representativePartition(s)?.id,'normal');const gpu=s.state.nodes.find(n=>n.id==='node26')!;assert.equal(gpu.cpus,24);assert.equal(gpu.memory,192045/1024);assert.equal(gpu.gpus,7);assert.equal(s.state.nodes.filter(n=>n.gpus>0).length,1);assert.equal(s.state.nodes.find(n=>n.id==='node31')?.memory,513930/1024);assert.equal(s.topology.partitions.find(p=>p.id==='global')?.limitHours,null);});
test('États source séparés de simulation et non éligibilité invalid/down/non réponse',()=>{const s=validate(scenario('slurm30',0));for(const n of s.state.nodes){const allocated=s.state.jobs.flatMap(j=>j.allocations).filter(a=>a.nodeId===n.id).reduce((v,a)=>v+a.cpus,0);if(n.referenceState?.scheduler==='idle')assert.equal(allocated,0);if(n.referenceState?.scheduler==='alloc')assert.equal(allocated,n.cpus);if(n.referenceState?.scheduler==='mix')assert.ok(allocated>0&&allocated<n.cpus);}assert.equal(s.state.nodes.find(n=>n.id==='node10')?.status,'invalid');assert.equal(s.state.nodes.find(n=>n.id==='node11')?.status,'down');assert.equal(s.state.nodes.find(n=>n.id==='node11')?.responding,false);const bad=structuredClone(s);bad.state.jobs[0].allocations[0].nodeId='node11';assert.throws(()=>validate(bad));assert.equal(nodeReading(s,'node10').state,'invalid');assert.equal(nodeReading(s,'node11').state,'down');for(let i=0;i<90;i++)validate(scenario('slurm30',i));assert.deepEqual(jobLinks(s,'t3').allocated,['node4','node8']);assert.equal(scenario('slurm30',20).state.jobs.find(j=>j.id==='t10')?.status,'running');});
test('Placement générique stable et sans duplication des appartenances multiples',()=>{for(const key of ['atlas','aurora','slurm30']){const s=scenario(key,0),p=worldPlan(s);assert.equal(p.positions.length,s.state.nodes.length);assert.equal(new Set(p.positions.map(n=>n.id)).size,s.state.nodes.length);assert.equal(new Set(p.positions.map(n=>n.position.join(','))).size,s.state.nodes.length);assert.deepEqual(p,worldPlan(scenario(key,14)));}const s=scenario('slurm30',0);s.state.nodes.find(n=>n.id==='node0')!.partitions.push('short');validate(s);assert.equal(worldPlan(s).positions.length,30);assert.equal(aggregate(s).nodes,30);});
test('Cadrage projeté conserve les coins dans les marges',()=>{for(const aspect of [.7,1.8]){const points=[{x:16,y:8,z:4},{x:-16,y:-8,z:-4}];const d=projectedFramingDistance(points,aspect);const tan=Math.tan(42*Math.PI/360);for(const p of points){assert.ok(Math.abs(p.x)/((d-p.z)*tan*aspect)<=.881);assert.ok(Math.abs(p.y)/((d-p.z)*tan)<=.881);}}});
test('Centre logique hors ressources et références de calcul',()=>{const s=validate(scenario('slurm30',0)),p=worldPlan(s);assert.ok(p.hub);assert.equal(p.positions.length,30);assert.equal(aggregate(s).nodes,30);assert.equal(s.state.nodes.some(n=>n.id===p.hub?.id),false);const bad=structuredClone(s);bad.state.jobs[0].allocations[0].nodeId=p.hub!.id;assert.throws(()=>validate(bad));const collision=structuredClone(s);collision.topology.communication!.id=collision.state.nodes[0].id;assert.throws(()=>validate(collision));assert.deepEqual(p.hub,worldPlan(scenario('slurm30',14)).hub);assert.equal(worldPlan(scenario('atlas',0)).hub,null);});
import{capacityModules,resourceReading,measuredRatio,cpuMotion}from'../world/resources';
test('Grammaire ressources : paliers bornés et unités séparées',()=>{assert.equal(capacityModules(0,'gpu'),0);assert.equal(capacityModules(7,'gpu'),4);assert.equal(capacityModules(12,'cpu'),1);assert.equal(capacityModules(32,'cpu'),2);assert.equal(capacityModules(112,'cpu'),4);assert.equal(capacityModules(64,'memory'),1);assert.equal(capacityModules(256,'memory'),3);assert.equal(capacityModules(1024,'memory'),4);assert.equal(measuredRatio(null,64),null);assert.equal(measuredRatio(0,64),0);assert.equal(measuredRatio(32,64),.5);});
test('Allocation et mesures restent distinctes, pas de mesure GPU inventée',()=>{const s=validate(scenario('slurm30',0));const r=resourceReading(s,'node26');assert.equal(r.gpu.capacity,7);assert.equal(r.gpu.allocated,7);assert.equal(r.gpu.usage,null);const normal=resourceReading(s,'node0');assert.equal(normal.cpu.allocated,normal.cpu.capacity);assert.notEqual(normal.cpu.usage,100);assert.notEqual(normal.memory.used,normal.memory.allocated);assert.equal(resourceReading(scenario('slurm30',10),'node0').memory.used,null);const bad=scenario('slurm30',0);bad.state.nodes[0].memoryUsed=bad.state.nodes[0].memory+1;assert.throws(()=>validate(bad));});
test('Mouvement seulement si mesure connue, disponible, fraîche et autorisée',()=>{assert.equal(cpuMotion(null,false,false,false),0);assert.equal(cpuMotion(0,false,false,false),0);assert.equal(cpuMotion(70,false,false,false),.7);assert.equal(cpuMotion(70,true,false,false),0);assert.equal(cpuMotion(70,false,true,false),0);assert.equal(cpuMotion(70,false,false,true),0);});
test('Contrat v3 rejette v2 et nœuds non répondants non éligibles',()=>{assert.throws(()=>validate({...scenario('atlas',0),version:2}));const s=scenario('atlas',0);s.state.nodes[0].responding=false;assert.throws(()=>validate(s));assert.equal(canStart(s,'t1',[{nodeId:'n0',cpus:8,memory:32,gpus:0}]),false);});

import {createWorldPlanner,zonesOverlap} from '../world';
import {fanLayout} from '../world/scene-config';
function geometryFixture(partitions:number,nodes:number){const s=structuredClone(scenario('slurm30',0));s.cluster.id='geometry';s.topology.partitions=Array.from({length:partitions},(_,i)=>({...s.topology.partitions[0],id:`p${i}`,name:`Partition ${i}`}));s.state.nodes=Array.from({length:nodes},(_,i)=>({...s.state.nodes[0],id:`n${i}`,name:`n${i}`,partitions:[`p${i%partitions}`]}));return s;}
test('Éventail : zones séparées, complexes contenus et centre devant, petits et grands profils',()=>{
 for(const s of [scenario('slurm30',0),scenario('atlas',0),scenario('aurora',0),geometryFixture(1,1),geometryFixture(11,83)]){
  const p=createWorldPlanner()(s);assert.equal(p.positions.length,s.state.nodes.length);
  for(let i=0;i<p.groups.length;i++){const g=p.groups[i];for(const other of p.groups.slice(i+1))assert.equal(zonesOverlap(g,other),false,`${g.id}/${other.id}`);
   const radial=[Math.sin(fanLayout.backAngle+g.angle),Math.cos(fanLayout.backAngle+g.angle)],tangent=[radial[1],-radial[0]];
   assert.ok(Math.abs(g.angle)<=fanLayout.openingDegrees*Math.PI/360);
   for(const node of p.positions.filter(n=>g.nodeIds.includes(n.id))){const x=node.position[0]-g.x,z=node.position[2]-g.z;assert.ok(Math.abs(x*tangent[0]+z*tangent[1])+1.75<=g.width/2+.001);assert.ok(Math.abs(x*radial[0]+z*radial[1])+1.75<=g.depth/2+.001);assert.ok(node.position[0]*Math.sin(fanLayout.backAngle)+node.position[2]*Math.cos(fanLayout.backAngle)>0);}
  }
  for(let i=0;i<p.positions.length;i++)for(const other of p.positions.slice(i+1)){const n=p.positions[i];assert.ok(Math.abs(n.position[0]-other.position[0])>=2.52||Math.abs(n.position[2]-other.position[2])>=2.3);}
  if(p.hub)assert.deepEqual(p.hub.position,[0,0,0]);
 }
 const p=createWorldPlanner()(scenario('slurm30',0)),normal=p.groups.find(g=>g.id==='normal')!;assert.equal(normal.width*normal.depth,Math.max(...p.groups.map(g=>g.width*g.depth)));
});
test('Éventail : ticks et ordre de données sans déplacement, construction déterministe',()=>{
 const s=scenario('slurm30',0),planner=createWorldPlanner(),a=planner(s);assert.equal(planner(scenario('slurm30',14)),a);
 const reordered=structuredClone(s);reordered.state.nodes.reverse();reordered.topology.partitions.reverse();for(const n of reordered.state.nodes)n.partitions.reverse();assert.deepEqual(createWorldPlanner()(reordered),createWorldPlanner()(s));
 assert.deepEqual(a,createWorldPlanner()(s));
});
test('Éventail : ajout/retrait local préserve les autres ancres et emplacements',()=>{
 const planner=createWorldPlanner(),s=geometryFixture(4,12),before=planner(s),grown=structuredClone(s);
 for(let i=12;i<31;i++)grown.state.nodes.push({...grown.state.nodes[0],id:`n${i}`,name:`n${i}`,partitions:['p0']});
 const after=planner(grown);for(const g of before.groups.filter(g=>g.id!=='p0'))assert.deepEqual(after.groups.find(n=>n.id===g.id),g);
 for(const n of before.positions.filter(n=>!before.groups.find(g=>g.id==='p0')!.nodeIds.includes(n.id)))assert.deepEqual(after.positions.find(p=>p.id===n.id),n);
 const removed=structuredClone(grown);removed.state.nodes=removed.state.nodes.filter(n=>n.id!=='n4');const smaller=planner(removed);for(const n of after.positions.filter(n=>n.id!=='n4'))assert.deepEqual(smaller.positions.find(p=>p.id===n.id),n);
 const added=structuredClone(removed);added.topology.partitions.push({...added.topology.partitions[0],id:'new',name:'New'});added.state.nodes.push({...added.state.nodes[0],id:'new-node',name:'new-node',partitions:['new']});const extra=planner(added);for(const n of smaller.positions)assert.deepEqual(extra.positions.find(p=>p.id===n.id),n);for(let i=0;i<extra.groups.length;i++)for(const g of extra.groups.slice(i+1))assert.equal(zonesOverlap(extra.groups[i],g),false);
 const shared=structuredClone(added);shared.state.nodes[0].partitions.push('new');assert.deepEqual(planner(shared).positions,extra.positions);
});
test('Éventail : cadrage projeté couvre les zones et le centre aux deux formats',()=>{
 const p=createWorldPlanner()(scenario('slurm30',0)),points=[...p.groups.flatMap(g=>g.corners),p.hub!.position];const lo=[Math.min(...points.map(p=>p[0])),0,Math.min(...points.map(p=>p[2]))],hi=[Math.max(...points.map(p=>p[0])),3.3,Math.max(...points.map(p=>p[2]))],target=lo.map((v,i)=>(v+hi[i])/2);
 const d=[.48,.72,.5],len=Math.hypot(...d),direction=d.map(v=>v/len),right=[direction[2],0,-direction[0]],rlen=Math.hypot(...right);for(let i=0;i<3;i++)right[i]/=rlen;const up=[direction[1]*right[2],direction[2]*right[0]-direction[0]*right[2],-direction[1]*right[0]];
 const corners=points.flatMap(p=>[0,3.3].map(y=>{const v=[p[0]-target[0],y-target[1],p[2]-target[2]],dot=(axis:number[])=>v.reduce((sum,n,i)=>sum+n*axis[i],0);return{x:dot(right),y:dot(up),z:dot(direction)};}));
 for(const aspect of [1440/700,600/420]){const distance=projectedFramingDistance(corners,aspect),tan=Math.tan(42*Math.PI/360);for(const c of corners){assert.ok(Math.abs(c.x)/(distance-c.z)<tan*aspect*.89);assert.ok(Math.abs(c.y)/(distance-c.z)<tan*.89);}}
});

import {countNodeStates,currentNodeState,nodeStates} from './node-states';
import {leaveFocus,partitionFocus} from '../../apps/web/src/selection';
test('Compteurs courants exclusifs : allocation, ordonnanceur et non réponse sans double comptage',()=>{
 for(const key of ['slurm30','atlas','aurora'])for(let tick=0;tick<30;tick++){
  const s=scenario(key,tick);for(const partition of ['all',...s.topology.partitions.map(p=>p.id)]){const a=countNodeStates(s,partition),ids=new Set(s.state.nodes.filter(n=>n.kind!=='access'&&(partition==='all'||n.partitions.includes(partition))).map(n=>n.id));assert.equal(a.total,ids.size);assert.equal(nodeStates.reduce((v,k)=>v+a.counts[k],0),a.total);}
 }
 const s=scenario('slurm30',0),a=countNodeStates(s);assert.equal(a.total,30);assert.deepEqual(a.counts,{free:11,partial:10,allocated:7,maintenance:0,invalid:1,down:1,unknown:0});
 assert.equal(currentNodeState(s,'node11'),'down');s.state.nodes.find(n=>n.id==='node11')!.responding=false;assert.equal(countNodeStates(s).counts.down,1);
 const n=s.state.nodes.find(n=>n.id==='node12')!;n.responding=false;assert.equal(countNodeStates(s).counts.down,2);assert.equal(countNodeStates(s).counts.free,10);
});
test('Mesure inconnue et source statique ne deviennent pas état inconnu ou saturation',()=>{
 const s=scenario('slurm30',0);const n=s.state.nodes.find(n=>n.id==='node0')!;n.usage=0;n.memoryUsed=null;assert.equal(currentNodeState(s,n.id),'allocated');n.usage=null;assert.equal(currentNodeState(s,n.id),'allocated');
 const idle=s.state.nodes.find(n=>n.id==='node12')!;idle.usage=null;assert.equal(currentNodeState(s,idle.id),'free');
 assert.equal(s.state.nodes.find(n=>n.id==='node3')!.referenceState!.scheduler,'idle');assert.equal(currentNodeState(scenario('slurm30',15),'node3'),'maintenance');assert.equal(currentNodeState(s,'absent'),'unknown');
});
test('Compteurs partagés : une fois par partition, global unique hors centre et accès',()=>{
 const s=scenario('atlas',0),all=countNodeStates(s);assert.equal(all.total,12);const n=s.state.nodes.find(n=>n.partitions.length>1)!;for(const id of n.partitions)assert.equal(countNodeStates(s,id).total,s.state.nodes.filter(n=>n.kind!=='access'&&n.partitions.includes(id)).length);assert.ok(s.topology.partitions.reduce((v,p)=>v+countNodeStates(s,p.id).total,0)>all.total);
});
test('Sortie du focus : filtre et nœud effacés, suivi préservé ; second clic partition réversible',()=>{
 const current={partition:'normal',nodeId:'node4',jobId:'t3'},exit=leaveFocus(current);assert.deepEqual(exit,{partition:'all',nodeId:null,jobId:'t3'});assert.deepEqual(partitionFocus(current,'normal'),exit);assert.deepEqual(partitionFocus(current,'gpu'),{partition:'gpu',nodeId:null,jobId:'t3'});assert.deepEqual(leaveFocus(exit),exit);assert.deepEqual(partitionFocus({...exit,jobId:null},'normal'),{partition:'normal',nodeId:null,jobId:null});
});
import {placeGroupLabels} from '../world';
test('Étiquettes partitions enrichies : séparation et limites écran aux deux formats',()=>{
 for(const [width,height] of [[1060,340],[568,380]]){const candidates=Array.from({length:7},(_,i)=>({id:`p${i}`,x:width/2+i*12-36,y:height/2+i*8-24})),offsets=placeGroupLabels(candidates,width,height),placed=candidates.map(c=>({x:c.x+offsets[c.id].x,y:c.y+offsets[c.id].y}));for(let i=0;i<placed.length;i++){const p=placed[i];assert.ok(p.x>=62&&p.x<=width-62);assert.ok(p.y>=28&&p.y<=height-28);for(const q of placed.slice(i+1))assert.ok(Math.abs(p.x-q.x)>=115||Math.abs(p.y-q.y)>=45);}}
});

import{waitingSummary,waitingUsers,userBadge,visibleAgents,sameUserJobs,sameUserNodes,occurrence,AgentTransitions}from'./agents';
test('Attente : jobs uniques, utilisateurs distincts, recherche limitée à la partition sans cible inventée',()=>{const s=scenario('slurm30',0);const queued=s.state.jobs.filter(j=>j.status==='queued');const partition=queued[0].partition;queued.find(j=>j.partition===partition&&j.id!==queued[0].id)!.user=queued[0].user;assert.equal(waitingSummary(s,partition).users,1);const jobs=queued.filter(j=>j.partition===partition);assert.equal(waitingSummary(s,partition).jobs,jobs.length);assert.equal(waitingSummary(s,partition).users,new Set(jobs.map(j=>j.user)).size);assert.equal(waitingUsers(s,partition).flatMap(g=>g.jobs).length,jobs.length);assert.ok(waitingUsers(s,partition,queued[0].id).flatMap(g=>g.jobs).every(j=>j.partition===partition&&j.id.includes(queued[0].id)));assert.ok(queued.every(j=>j.allocations.length===0));assert.deepEqual(waitingSummary(s,'absent'),{jobs:0,users:0});});
test('Badge stable et relations utilisateur distinctes des allocations du job multi-nœuds',()=>{const s=scenario('slurm30',0),j=s.state.jobs.find(j=>j.id==='t3')!;assert.deepEqual(userBadge(j.user),userBadge(j.user));const others=sameUserJobs(s,j.id);assert.ok(others.length>0);assert.ok(others.every(o=>o.id!==j.id&&o.user===j.user));assert.deepEqual(new Set(sameUserNodes(s,j.id)),new Set(others.filter(j=>j.status==='running').flatMap(j=>j.allocations.map(a=>a.nodeId))));const p=visibleAgents(s,j.partition,100,100,j.id);assert.equal(p.instances.filter(a=>a.jobId===j.id).length,2);assert.equal(new Set(p.instances.filter(a=>a.jobId===j.id).map(a=>a.occurrence)).size,1);assert.ok(p.totalJobs<p.totalInstances);});
test('Agents : cap global et par nœud, priorité au suivi et groupes de débordement exhaustifs',()=>{const s=scenario('slurm30',0),template=s.state.jobs[0];s.state.reservations=[];s.state.jobs=Array.from({length:20},(_,i)=>({...template,id:`dense${i}`,request:{cpus:1,memory:1,gpus:0,nodeCount:1},allocations:[{nodeId:'node0',cpus:1,memory:1,gpus:0}]}));validate(s);const p=visibleAgents(s,'normal',10,2,'dense19');assert.equal(p.totalJobs,20);assert.equal(p.instances.length,2);assert.equal(p.instances[0].jobId,'dense19');assert.equal(p.hidden[0].jobs,18);assert.equal(visibleAgents(s,'gpu').instances.length,0);assert.equal(visibleAgents(s,'gpu',10,2,'dense19').instances.length,1);assert.equal(visibleAgents(s,'all',0).instances.length,0);assert.equal(s.state.jobs.length,20);});
test('Transitions agents : chargement direct, départ observé bref, gel, mouvement réduit et fin immédiate',()=>{const start=scenario('slurm30',8),job=start.state.jobs.find(j=>j.id==='t9')!,key=occurrence(start,job),initial=new AgentTransitions();initial.observe(start);assert.equal(initial.value(key),1);const t=new AgentTransitions();t.observe(scenario('slurm30',7));t.observe(start);assert.equal(t.value(key),0);t.advance(.35,false,false);assert.equal(t.value(key),.5);t.advance(.2,true,false);assert.equal(t.value(key),.5);t.advance(0,true,true);assert.equal(t.value(key),1);const ended=scenario('slurm30',9);ended.state.jobs.find(j=>j.id==='t9')!.status='finished';ended.state.jobs.find(j=>j.id==='t9')!.allocations=[];ended.state.reservations=[];validate(ended);t.observe(ended);assert.equal(t.activeKeys().includes(key),false);assert.equal(visibleAgents(ended,'all').instances.some(a=>a.jobId==='t9'),false);});
test('Transitions agents : événements manqués, occurrence recyclée et redémarrage ne rejouent rien',()=>{const t=new AgentTransitions();t.observe(scenario('slurm30',7));const skipped=scenario('slurm30',9);t.observe(skipped);const j=skipped.state.jobs.find(j=>j.id==='t9')!;assert.equal(t.value(occurrence(skipped,j)),1);const recycled=structuredClone(skipped);recycled.sequence++;recycled.state.jobs.find(j=>j.id==='t9')!.submittedAt=recycled.clock.now;t.observe(recycled);const key=occurrence(recycled,recycled.state.jobs.find(j=>j.id==='t9')!);assert.notEqual(key,occurrence(skipped,j));assert.equal(t.value(key),1);assert.equal(t.activeKeys().includes(occurrence(skipped,j)),false);const restarted=structuredClone(recycled);restarted.stream.epoch='new-epoch';restarted.sequence=0;t.observe(restarted);assert.equal(t.value(occurrence(restarted,restarted.state.jobs.find(j=>j.id==='t9')!)),1);});
test('Badges partitions et attente : séparation aux deux formats avec deux compteurs',()=>{for(const[width,height]of [[1060,300],[568,380]]){const c=Array.from({length:7},(_,i)=>({id:`p${i}`,x:width/2+i*12-36,y:height/2+i*8-24})),o=placeGroupLabels(c,width,height,128,68),p=c.map(c=>({x:c.x+o[c.id].x,y:c.y+o[c.id].y}));for(let i=0;i<p.length;i++){assert.ok(p[i].x>=71&&p[i].x<=width-71);assert.ok(p[i].y>=41&&p[i].y<=height-41);for(const q of p.slice(i+1))assert.ok(Math.abs(p[i].x-q.x)>=133||Math.abs(p[i].y-q.y)>=73);}}});

import{placeAgentBadges,rectsOverlap,type ScreenRect}from'../world/overlays';
import{capsuleLayout}from'../world/capsules';
test('Repères agents : carte sélectionnée réservée, suivi prioritaire, aucune collision ni sortie écran',()=>{
 for(const [width,height]of [[1060,300],[568,380]]){
  const reserved:ScreenRect[]=[{x:width/2,y:height/2,w:194,h:138},{x:130,y:75,w:128,h:68}];const candidates=Array.from({length:18},(_,i)=>({id:`agent${i}`,x:width/2+(i%3)*12,y:height/2+65+Math.floor(i/3)*8,w:i<2?92:24,h:i<2?28:24,rich:i<2,priority:i<2?100:10}));
  const result=placeAgentBadges(candidates,reserved,width,height),rects=candidates.flatMap(c=>result[c.id]?[{x:c.x+result[c.id].x,y:c.y+result[c.id].y,w:result[c.id].w,h:result[c.id].h}]:[]);
  assert.ok(Object.keys(result).some(id=>id==='agent0'||id==='agent1'));
  for(let i=0;i<rects.length;i++){const r=rects[i];assert.ok(r.x-r.w/2>=8&&r.x+r.w/2<=width-8&&r.y-r.h/2>=8&&r.y+r.h/2<=height-8);for(const other of [...reserved,...rects.slice(i+1)])assert.equal(rectsOverlap(r,other),false);}
  const reversed=placeAgentBadges([...candidates].reverse(),reserved,width,height);assert.deepEqual(result,reversed);
 }
});
test('Repères agents : scène dense masque proprement et conserve une cible de 24 pixels',()=>{
 const candidates=Array.from({length:50},(_,i)=>({id:`j${i}`,x:100,y:100,w:24,h:24,rich:false,priority:i===49?100:10}));const result=placeAgentBadges(candidates,[],200,200);assert.ok(result.j49);assert.ok(Object.keys(result).length<50);assert.ok(Object.values(result).every(p=>p.w>=24&&p.h>=24));assert.deepEqual(placeAgentBadges(candidates,[{x:100,y:100,w:200,h:200}],200,200),{});
});
test('Badges de partition respectent la réservation de la fiche nœud',()=>{const reserved=[{x:284,y:190,w:194,h:138}],c=[{id:'normal',x:284,y:190},{id:'short',x:300,y:200}];const result=placeGroupLabels(c,568,380,128,68,reserved);for(const p of c)if(result[p.id])assert.equal(rectsOverlap({x:p.x+result[p.id].x,y:p.y+result[p.id].y,w:128,h:68},reserved[0]),false);});
test('Capsules : échelle absolue, zéro, empilement borné et lot exact au-delà du plafond',()=>{
 for(const n of [0,1,4,5,8,9,50,500,100000]){const p=capsuleLayout(n);assert.equal(p.total,n);assert.equal(p.singles+p.bundled,n);assert.equal(p.positions.length,Math.min(n,8));assert.ok(p.positions.every(([x,y,z])=>Math.abs(x)<.57&&y===.185&&Math.abs(z)<.58));}
 assert.deepEqual(capsuleLayout(0).positions,[]);assert.equal(new Set(capsuleLayout(8).positions.map(p=>p.join(","))).size,8);assert.equal(capsuleLayout(500).bundled,492);assert.deepEqual(capsuleLayout(5),capsuleLayout(5));assert.deepEqual(capsuleLayout(50).positions,capsuleLayout(500).positions);
});

test('Scénario vivant : trois cycles valides, topologie inchangée et mesures liées aux allocations',()=>{
 const source=scenario('slurm30',0),users=new Set<string>(),cpu=new Set<number>(),memory=new Set<number>(),gpu=new Set<number>(),previous=new Map<string,Snapshot['state']['jobs'][number]>();let maximum=0,maxQueue=0,maxActive=0,saturated=false,ramPressure=false,multi=false;
 for(let step=0;step<360;step++){const s=validate(scenario('lively',step,'lively-invariants'));assert.equal(s.topology.users.length,100);assert.deepEqual(s.topology.partitions,source.topology.partitions);assert.deepEqual(s.state.nodes.map(n=>[n.id,n.cpus,n.memory,n.gpus,n.partitions,n.referenceState]),source.state.nodes.map(n=>[n.id,n.cpus,n.memory,n.gpus,n.partitions,n.referenceState]));assert.equal(s.clock.rate,10);assert.equal(s.clock.cycleSteps,120);assert.equal(s.clock.cycleStep,step%120);maximum=Math.max(maximum,s.state.jobs.length);
  const active=s.state.jobs.filter(j=>j.status==='running'||j.status==='queued');active.forEach(j=>users.add(j.user));maxActive=Math.max(maxActive,new Set(active.map(j=>j.user)).size);maxQueue=Math.max(maxQueue,active.filter(j=>j.status==='queued').length);
  for(const j of s.state.jobs){cpu.add(j.request.cpus);memory.add(j.request.memory);gpu.add(j.request.gpus);multi||=j.allocations.length>1;assert.equal(j.status==='queued',j.waitingReason!==null);const old=previous.get(j.id);if(old){assert.equal(j.submittedAt,old.submittedAt);assert.deepEqual(j.request,old.request);if(old.status==='finished'||old.status==='failed')assert.equal(j.status,old.status);}previous.set(j.id,structuredClone(j));}
  for(const n of s.state.nodes){const a=s.state.jobs.flatMap(j=>j.allocations).filter(a=>a.nodeId===n.id),allocated=a.reduce((v,a)=>v+a.cpus,0),mem=a.reduce((v,a)=>v+a.memory,0);if(n.usage!==null)assert.ok(n.usage<=allocated/n.cpus*100+.51);if(n.memoryUsed!==null&&n.memoryUsed!==undefined)assert.ok(n.memoryUsed<=mem+.11);saturated||=n.usage===100;ramPressure||=(n.memoryUsed??0)/n.memory>.95;if(n.status==='down'||n.status==='invalid'){assert.equal(a.length,0);assert.equal(n.usage,null);assert.equal(n.memoryUsed,null);}}
  assert.ok(s.state.jobs.filter(j=>j.status==='finished'||j.status==='failed').length<=160);
 }
 assert.equal(users.size,80);assert.ok(maxActive<100&&maxActive>30);assert.ok(maxQueue>=20);assert.ok(maximum<300);assert.ok(cpu.size>=6&&memory.size>=10&&gpu.has(7)&&gpu.has(1));assert.ok(saturated&&ramPressure&&multi);
});
test('Scénario vivant : vagues et partitions hétérogènes, calme et utilisateurs multi-partitions',()=>{
 const samples=Array.from({length:120},(_,i)=>scenario('lively',i,'lively-temporal')),running=(s:Snapshot,p:string)=>s.state.jobs.filter(j=>j.status==='running'&&j.partition===p).length,queued=(s:Snapshot,p:string)=>s.state.jobs.filter(j=>j.status==='queued'&&j.partition===p).length;
 for(const p of ['normal','short']){assert.ok(Math.max(...samples.map(s=>queued(s,p)))>8);assert.equal(Math.min(...samples.map(s=>queued(s,p))),0);assert.ok(running(samples[100],p)<=2);}
 assert.ok(samples.filter(s=>running(s,'global')>0).length<12);assert.ok(samples.filter(s=>running(s,'long')>0).length>70);assert.ok(samples.some(s=>queued(s,'supermem')>0));
 assert.ok(samples.some(s=>{const j=s.state.jobs.filter(j=>j.user==='chercheur-001'&&(j.status==='running'||j.status==='queued'));return new Set(j.map(j=>j.partition)).size>=3;}));assert.ok(samples.some(s=>running(s,'normal')>=15&&running(s,'short')===0));
});
test('Scénario vivant : déterminisme, occurrences stables, redémarrage et fenêtre terminale',()=>{
 const clean=(s:Snapshot)=>({...s,observedAt:'constant',stream:{epoch:'constant'}});const a=scenario('lively',20,'repeat-A'),b=scenario('lively',20,'repeat-B');assert.deepEqual(clean(a),clean(b));const first=structuredClone(a),later=scenario('lively',140,'repeat-A');assert.deepEqual(a,first);assert.ok(later.state.jobs.some(j=>j.id.startsWith('v2-')));assert.ok(!later.state.jobs.some(j=>j.id===first.state.jobs[0].id&&j.submittedAt!==first.state.jobs[0].submittedAt));
 const j=first.state.jobs.find(j=>j.status==='running')!,tracked=followJob(null,first,j.id,1)!;assert.equal(followJob(tracked,{...later,stream:{epoch:'restart'}},j.id,1)!.mode,'replaced');const oldFollow=followJob(tracked,{...later,state:{...later.state,jobs:later.state.jobs.filter(x=>x.id!==j.id)}},j.id,1)!;assert.equal(oldFollow.mode,'missing');assert.equal(oldFollow.snapshot.state.jobs.find(x=>x.id===j.id)!.id,j.id);
 const invalid=structuredClone(a);invalid.clock.cycleStep=120;assert.throws(()=>validate(invalid));invalid.clock.cycleStep=0;invalid.clock.rate=0;assert.throws(()=>validate(invalid));
});
test('Scénario vivant : suivi continu conserve la fin après éviction de la fenêtre terminale',()=>{let tracked:ReturnType<typeof followJob>=null;const first=scenario('lively',0,'terminal-follow'),id=first.state.jobs[0].id;for(let step=0;step<360;step++)tracked=followJob(tracked,scenario('lively',step,'terminal-follow'),id,1);assert.equal(tracked!.mode,'missing');assert.ok(['finished','failed'].includes(tracked!.snapshot.state.jobs.find(j=>j.id===id)!.status));assert.equal(tracked!.submittedAt,first.state.jobs[0].submittedAt);});

import {observedAdmissions,waitingSegments} from '../world/traffic';
test('Routes : uniquement les admissions observées, aucune au chargement ou changement de flux',()=>{
 const before=scenario('atlas',0),after=structuredClone(before);after.sequence++;
 const queued=after.state.jobs.find(j=>j.status==='queued')!;queued.status='running';
 assert.deepEqual(observedAdmissions(before,after).map(j=>j.id),[queued.id]);
 assert.deepEqual(observedAdmissions(null,after),[]);
 assert.deepEqual(observedAdmissions(after,after),[]);
 const reset=structuredClone(after);reset.stream.epoch='new';assert.deepEqual(observedAdmissions(before,reset),[]);
 const reused=structuredClone(after);reused.state.jobs.find(j=>j.id===queued.id)!.submittedAt='2026-01-01T00:00:00Z';assert.deepEqual(observedAdmissions(before,reused),[]);
 assert.deepEqual(observedAdmissions(after,{...after,sequence:after.sequence+1}),[]);
});
test('Routes : attente bornée, monotone et zéro vide',()=>{
 assert.equal(waitingSegments(0),0);assert.equal(waitingSegments(1),2);
 for(let n=1;n<1000;n++){assert.ok(waitingSegments(n)<=12);assert.ok(waitingSegments(n)>=waitingSegments(n-1));}
});

import {appendFrame,sessionEvents} from './session';
test('Relecture : fenêtre bornée, doublons ignorés, époque et cluster isolés',()=>{
 let frames:Snapshot[]=[];
 for(let i=0;i<250;i++)frames=appendFrame(frames,scenario('atlas',i,'recording'));
 assert.equal(frames.length,240);assert.equal(frames[0].sequence,10);
 assert.equal(appendFrame(frames,frames.at(-1)!),frames);
 assert.equal(appendFrame(frames,scenario('atlas',2,'recording')),frames);
 assert.equal(appendFrame(frames,scenario('atlas',0,'restart')).length,1);
 assert.equal(appendFrame(frames,scenario('aurora',0,'recording')).length,1);
});
test('Journal : changements observés seulement, pas de démarrage inventé pour un ID réutilisé',()=>{
 const a=scenario('atlas',0,'recording'), b=structuredClone(a);b.sequence++;
 const j=b.state.jobs[0];j.status='finished';j.allocations=[];
 assert.ok(sessionEvents(a,b).some(e=>e.kind==='job'&&e.after.id===j.id&&e.after.status==='finished'));
 j.submittedAt='2026-01-01T00:00:00.000Z';assert.equal(sessionEvents(a,b).length,0);
 b.stream.epoch='restart';assert.equal(sessionEvents(a,b).length,0);
 assert.equal(sessionEvents(a,a).length,0);
});

import {runningRoadWidth} from '../world/traffic';
import {simulatedControl} from '../world/control';
test('Contrôle simulé : relecture déterministe, sessions distinctes et ressources hors agrégats',()=>{
 const s=scenario('lively',0),original=structuredClone(s),reading=simulatedControl(s);
 assert.deepEqual(reading,simulatedControl(structuredClone(s)));
 assert.ok(reading.ssh>reading.accounts);
 assert.ok(reading.cpu>=0&&reading.cpu<=100&&reading.ram>=0&&reading.ram<=100);
 assert.notDeepEqual(reading,simulatedControl(scenario('lively',5)));
 assert.deepEqual(s,original);
});
test('Routes : largeur commune, monotone et bornée selon les jobs en cours',()=>{
 assert.equal(runningRoadWidth(0),3);
 for(let n=1;n<1000;n++){assert.ok(runningRoadWidth(n)>=runningRoadWidth(n-1));assert.ok(runningRoadWidth(n)<=18);}
 assert.ok(runningRoadWidth(4)>runningRoadWidth(1));
});

import {partitionActivity} from './partition-activity';
test('Les comptes en calcul sont distincts dans chaque partition, y compris sur les nœuds partagés', () => {
  const snapshot = scenario('atlas', 0);
  const job = snapshot.state.jobs[0];
  snapshot.state.jobs = [
    job, {...job, id: 'second'}, {...job, id: 'autre', partition: 'normal'},
    {...job, id: 'file', user: 'en-attente', status: 'queued', allocations: []},
    {...job, id: 'fini', user: 'inactif', status: 'finished', allocations: []}
  ];
  const rows = partitionActivity(snapshot);
  const source = rows.find(row => row.id === job.partition)!;
  assert.deepEqual([source.running, source.queued, ...source.users], [2, 1, job.user]);
  assert.equal(rows.find(row => row.id === 'normal')?.users.size, 1);
  assert.equal(new Set(rows.flatMap(row => [...row.users])).size, 1);
  assert.equal(rows.find(row => row.id === 'gpu')?.users.size, 0);
});

import {droneFlights, dronesVisible} from '../world/drones';
test('Les drones suivent tous les comptes en calcul et le périmètre choisi', () => {
  const s = scenario('atlas', 0);
  const job = s.state.jobs[0];
  const positions = worldPlan(s).positions;
  const accounts = Array.from({length:180}, (_,i)=>({...job, id:'job'+i, user:'compte'+i}));
  s.state.jobs = [...accounts, {...accounts[0], id:'autre-job'},
    {...accounts[0], id:'ailleurs', partition:'normal'}, {...accounts[1], user:'en-file', status:'queued', allocations:[]}];
  assert.equal(droneFlights(s,positions,'all','').length,181);
  assert.equal(droneFlights(s,positions,job.partition,'').length,180);
  assert.equal(droneFlights(s,positions,'all','compte0').length,2);
  assert.equal(droneFlights(s,positions,job.partition,'compte0').length,1);
  assert.equal(droneFlights(s,positions,'all','en-file').length,0);
  assert.deepEqual([0,1,2].map(level=>dronesVisible('auto',level)),[true,true,false]);
  assert.equal(dronesVisible('always',2),true);
  assert.equal(dronesVisible('off',0),false);
});

import {capacityRanges,installedResources,visualCapacity} from '../world/resources';
test('Échelles par inventaire, grandes capacités et unités hétérogènes',()=>{
  const s=scenario('atlas',0);
  const n=s.state.nodes[0];
  s.state.jobs=[];s.state.reservations=[];
  s.state.nodes=[64,256,4096].map((cpus,i)=>({...n,id:'large'+i,cpus,memory:cpus*64,gpus:i*8,
    kind:'architecture-fournie',extraResources:[{type:'FPGA',unit:'carte',capacity:i}]}));
  const snapshot=validate(s);
  const ranges=capacityRanges([snapshot]);
  assert.equal(ranges.get('cpu')!.max,4096);
  assert.equal(ranges.get('memory')!.max,262144);
  for(const key of ['cpu','memory']){
    const range=ranges.get(key)!;
    const visuals=snapshot.state.nodes.map(node=>visualCapacity(key==='cpu'?node.cpus:node.memory,range));
    assert.ok(visuals[2].count>visuals[0].count);
    assert.ok(visuals[2].height>visuals[1].height && visuals[1].height>visuals[0].height);
  }
  assert.equal(installedResources(snapshot.state.nodes[0]).length,2);
  assert.equal(ranges.get(JSON.stringify(['FPGA','carte']))?.max,2);
  const other=scenario('aurora',0);
  other.state.nodes[0].extraResources=[{type:'FPGA',unit:'bloc',capacity:40}];
  const union=capacityRanges([snapshot,other]);
  assert.equal(union.get(JSON.stringify(['FPGA','bloc']))?.min,40);
  assert.equal(union.get(JSON.stringify(['FPGA','carte']))?.max,2);
  assert.equal(visualCapacity(0,ranges.get('gpu')!).count,0);
});

import {beaconReading} from '../world/beacon';
test('Les bornes distinguent limites finies, inconnues et illimitées',()=>{
 const readings=[24,25,168,169,336,337,504,505].map(h=>beaconReading(h));
 assert.deepEqual(readings.map(r=>r.bands),[1,2,2,3,3,4,4,5]);
 assert.ok(readings[7].height>readings[0].height);
 const sample=scenario('atlas',0);
 sample.topology.partitions[0].limitHours=null;
 sample.topology.partitions[0].limitUnlimited=false;
 assert.equal(validate(sample).topology.partitions[0].limitHours,null);
 assert.equal(beaconReading(null).label,'?');
 assert.equal(beaconReading(null,true).label,'∞');
});

import {placeBeaconLabels,beaconLabelHeight} from '../world/overlays';
test('Les noms évitent toutes les bornes, gardent leur côté et donnent priorité à la partition sélectionnée',()=>{
  const tower=(id:string,x:number)=>({id,x,y:40,width:64,bounds:{x,y:45,w:18,h:48}});
  const a=tower('a',90),b=tower('b',155);
  const placed=placeBeaconLabels([a,b],[],280,110,'b',{});
  for(const anchor of [a,b]){
    const offset=placed[anchor.id];
    assert.ok(offset);
    const label={x:anchor.x+offset.x,y:anchor.y+offset.y,w:64,h:beaconLabelHeight};
    for(const obstacle of [a.bounds,b.bounds])assert.equal(rectsOverlap(label,obstacle,3),false);
  }
  const sticky=placeBeaconLabels([a],[],280,110,'a',placed);
  assert.equal(sticky.a.slot,placed.a.slot);
  const crowded=placeBeaconLabels([tower('a',26),tower('b',26)],[],120,56,'b',{});
  assert.ok(crowded.b);assert.equal(crowded.a,undefined);
});

test('La voie relie le parvis au trottoir du nœud dans le repère de la terrasse',()=>{
 for(const yaw of [0,Math.PI/2,-1.7]){
   const front={position:[8,2,-7] as [number,number,number],yaw};
   const start=frontage(front,-3,-9,-.4);
   const path=approachPath(start,front);
   assert.equal(path[0][0],start[0]);
   assert.equal(path[0][2],start[2]);
   const end=path[path.length-1];
   assert.ok(Math.abs(end[1]-2.065)<1e-8);
   assert.ok(Math.hypot(end[0]-8,end[2]+7)>1.5);
   assert.ok(path.flat().every(Number.isFinite));
   assert.notDeepEqual(agentFoot(front,0,0),agentFoot(front,0,1));
 }
});

test('Carte : t10 pointe uniquement vers le parvis avant son allocation réelle',()=>{
 const before=scenario('slurm30',19),after=scenario('slurm30',20);
 const waiting=jobJourney(before,'t10');
 assert.equal(waiting?.status,'queued');
 assert.equal(waiting?.partition,'short');
 assert.equal(waiting.reason,'Nœud cible en maintenance');
 assert.deepEqual(waiting.nodeIds,[]);
 const running=jobJourney(after,'t10');
 assert.equal(running?.status,'running');
 assert.equal(running?.reason,null);
 assert.deepEqual(running?.nodeIds,['node3']);
 assert.equal(jobJourney(scenario('slurm30',29),'t10'),null);
 assert.equal(jobJourney(after,'non-observé'),null);
});
test('Carte : résumé de file sans partition vide ni double comptage',()=>{
 const s=scenario('slurm30',19),groups=mapWaitingGroups(s,'all');
 assert.ok(groups.every(g=>g.count>0));
 assert.equal(groups.reduce((sum,g)=>sum+g.count,0),s.state.jobs.filter(j=>j.status==='queued').length);
 assert.ok(mapWaitingGroups(s,'short').every(g=>g.id==='short'));
 assert.deepEqual(mapWaitingGroups(null,'all'),[]);
});

import {queueTrends,splitQueueSamples} from './queue-trend';
test('Tendance sur dix minutes : même taille actuelle, directions opposées, sans inventer un relevé',()=>{
 const frame=(seq:number,minute:number,short:number,normal:number)=>{
   const s=scenario('atlas',seq,'queue-test');
   s.clock.now=new Date(Date.UTC(2026,0,1,0,minute)).toISOString();
   const job=s.state.jobs.find(j=>j.status==='queued')!;
   s.state.jobs=[...Array.from({length:short},(_,i)=>({...job,id:'short'+i,partition:'short'})),
     ...Array.from({length:normal},(_,i)=>({...job,id:'normal'+i,partition:'normal'}))];
   return s;
 };
 const previous=frame(0,0,99,99);
 const start=frame(1,1,4,36);
 const middle=frame(2,4,10,27);
 const current=frame(4,11,18,18);
 const future=frame(5,12,77,77);
 const unrelated=frame(3,8,90,90);unrelated.stream.epoch='different';
 const data=queueTrends([previous,start,middle,unrelated,current,future],current,'all');
 const short=data.rows.find(r=>r.id==='short')!;
 const normal=data.rows.find(r=>r.id==='normal')!;
 const total=data.rows.find(r=>r.id==='all')!;
 assert.deepEqual(short.samples.map(p=>p.count),[4,10,18]);
 assert.deepEqual(normal.samples.map(p=>p.count),[36,27,18]);
 assert.deepEqual(total.samples.map(p=>p.count),[40,37,36]);
 assert.deepEqual(splitQueueSamples(short.samples).map(points=>points.map(p=>p.sequence)),[[1,2],[4]]);
 assert.deepEqual(queueTrends([start],current,'short').rows.map(r=>r.id),['short']);
});
test('Une partition absente d’un relevé est inconnue, pas vide',()=>{
 const s=scenario('atlas',3,'queue-test');const before=scenario('atlas',2,'queue-test');
 before.topology.partitions=before.topology.partitions.filter(p=>p.id!=='short');
 const row=queueTrends([before],s,'short').rows[0];
 assert.equal(row.samples[0].count,null);
 assert.equal(splitQueueSamples(row.samples)[0][0].sequence,s.sequence);
});

import {partitionResources,share} from '../world/partition-resources';
test('Socles : capacités partagées, mesures pondérées et couverture du stockage',()=>{
  const s=scenario('atlas',0);
  const [a,b,c]=s.state.nodes;
  s.state.nodes=[a,b,c];s.state.jobs=[];
  a.partitions=['normal','short'];b.partitions=['normal'];c.partitions=['normal'];
  a.localStorage={capacityGiB:4096,usedGiB:3072};
  b.localStorage={capacityGiB:2048,usedGiB:null};
  delete c.localStorage;
  a.memory=100;a.memoryUsed=100;b.memory=300;b.memoryUsed=0;c.memoryUsed=null;
  const rows=partitionResources(s);
  const normal=rows.get('normal')!;
  assert.equal(share(normal.memory),.25);
  assert.deepEqual(normal.storage,{capacity:6,measuredCapacity:4,used:3,equipped:2,known:1,missingInventory:1});
  assert.equal(share(normal.storage),.75);
  assert.equal(rows.get('short')!.storage.capacity,4);
  assert.equal(share(rows.get('long')!.storage),null);
});
