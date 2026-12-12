import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseJobs,parseNodes,snapshotFromOutput} from './adapter';
import {fixtureSnapshot} from './fixture';
import {slurmSnapshotSchema} from '../../packages/slurm-feed';

test('sinfo: one node per row, multiple partitions, no duplicate nodes',()=>{
  assert.deepEqual(parseNodes('node10|normal|idle\nnode2|short|mixed\nnode2|normal|mixed\n'),[
    {id:'node2',state:'mixed',partitions:['normal','short']},{id:'node10',state:'idle',partitions:['normal']},
  ]);
  assert.equal(parseNodes('n1|normal|mixed\nn1|short|drained')[0].state,'UNKNOWN (incohérence sinfo)');
});

test('squeue: pending reasons, exact allocation expressions, arrays and literal pipes in names',()=>{
  const [running,waiting]=parseJobs('1042|demo|normal|RUNNING|None|node[01-02]|foo | bar\n1043_[1-8]|demo|gpu|PENDING|Resources|(null)|queued');
  assert.deepEqual(running,{id:'1042',name:'foo | bar',user:'demo',partition:'normal',state:'RUNNING',reason:null,nodes:'node[01-02]'});
  assert.deepEqual(waiting,{id:'1043_[1-8]',name:'queued',user:'demo',partition:'gpu',state:'PENDING',reason:'Resources',nodes:null});
});

test('malformed reads and duplicate job ids are rejected instead of published',()=>{
  assert.throws(()=>parseNodes('node[01-02]|normal|idle'));
  assert.throws(()=>parseJobs('output from another format'));
  const line='12|demo|normal|PENDING|Priority||name';
  assert.throws(()=>parseJobs(line+'\n'+line));
});

test('fixture is explicitly synthetic, no fabricated allocations, metrics or job history',()=>{
  const snapshot=slurmSnapshotSchema.parse(fixtureSnapshot(7));
  assert.equal(snapshot.source,'slurm-fixture');
  assert.equal(snapshot.sequence,7);
  assert.equal(snapshot.nodes.length,3);
  assert.equal(snapshot.jobs.length,4);
  assert.equal(snapshot.nodes[1].state,'drained');
  assert.equal(snapshot.jobs.find(row=>row.state==='PENDING')?.reason,'Resources');
  assert.deepEqual(snapshotFromOutput({nodes:'',jobs:'',source:'slurm',observedAt:'2026-12-03T20:00:00.000Z',sequence:0}).jobs,[]);
});

test('jeu synthétique : un job reste visible pendant la vidange, motifs distincts et sans allocation',()=>{
 const draining=fixtureSnapshot(0),drained=fixtureSnapshot(2);
 assert.equal(draining.nodes[0].state,'draining');
 assert.equal(draining.jobs.find(j=>j.id==='1042')?.nodes,'node01');
 assert.equal(drained.nodes[0].state,'drained');
 assert.equal(drained.jobs.some(j=>j.id==='1042'),false);
 assert.deepEqual(drained.jobs.filter(j=>['1043','1045','1046'].includes(j.id)).map(j=>[j.reason,j.nodes]),
  [['Resources',null],['QOSMaxJobsPerUserLimit',null],['PartitionConfig',null]]);
});

import {slurmWaitLabel,slurmDrainLabel} from '../web/src/slurm-labels';
test('libellés : motifs réels sans inventer quota, durée ou cause inconnue',()=>{
 assert.match(slurmWaitLabel('QOSMaxJobsPerUserLimit')!,/jobs simultanés/);
 assert.match(slurmWaitLabel('PartitionConfig')!,/sans préciser/);
 assert.equal(slurmWaitLabel('FutureReason'),null);
 assert.match(slurmDrainLabel('MIXED+DRAIN*')!,/jobs en cours/);
 assert.match(slurmDrainLabel('IDLE+DRAIN')!,/indisponible/);
 assert.equal(slurmDrainLabel('mixed'),null);
});
