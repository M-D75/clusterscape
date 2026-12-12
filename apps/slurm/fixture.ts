import {snapshotFromOutput} from './adapter';

export function fixtureSnapshot(sequence:number){
  // Two observations per state; this cycle demonstrates drain with and without a job.
  const draining=sequence%4<2;
  const state=draining?'draining':'drained';
  const nodes=`node01|normal|${state}
node01|short|${state}
node02|normal|drained
node03|gpu|idle`;
  const jobs=[
    ...(draining?['1042|demo|normal|RUNNING|None|node01|alignement']:[]),
    '1043|demo|short|PENDING|Resources||assemblage',
    '1044_[1-8]|demo|gpu|PENDING|Priority||annotation',
    '1045|demo|normal|PENDING|QOSMaxJobsPerUserLimit||indexation',
    '1046|demo|short|PENDING|PartitionConfig||vérification',
  ].join('\n');
  return snapshotFromOutput({source:'slurm-fixture',observedAt:new Date().toISOString(),sequence,nodes,jobs});
}
