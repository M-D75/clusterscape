import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scenario} from '../../fixtures/scenarios';
import {validate} from '../contracts';
import {waitingUsers} from './agents';
import {canStart, queuedCapacity} from './job-fit';
import {searchJobs} from './jobs';

test('Recherche par nom sans accent ni ligature, ID exact prioritaire, même filtre en file', () => {
  const s = scenario('atlas', 0);
  assert.equal(searchJobs(s, '  ASSEMBLAGE GENOME ')[0].id, 't2');
  assert.equal(searchJobs(s, 'multi-noeuds')[0].name, 'Transport multi-nœuds');
  const job = s.state.jobs.find(j => j.id === 't10')!;
  assert.ok(waitingUsers(s, job.partition, 'genome').flatMap(g => g.jobs).some(j => j.id === job.id));
  s.state.jobs[0].name = 't10';
  assert.equal(searchJobs(s, 't10')[0].id, 't10');
  assert.equal(searchJobs(s, '  ').length, 0);
});

test('Capacité : chaque nœud doit réunir CPU, mémoire et GPU ; états et quantités restent distincts', () => {
  const s = scenario('atlas', 0);
  const job = s.state.jobs.find(j => j.id === 't10')!;
  job.request = {nodeCount: 1, cpus: 8, memory: 32, gpus: 1};
  s.state.jobs = [job];
  s.state.reservations = [];
  const [a,b] = s.state.nodes;
  s.state.nodes = [a,b];
  Object.assign(a, {cpus: 8, memory: 16, memoryUsed: null, gpus: 1});
  Object.assign(b, {cpus: 4, memory: 64, memoryUsed: null, gpus: 0});
  const fit = () => queuedCapacity(validate(s), job.id)!;
  // Even the combined capacity already exceeds the request.
  assert.equal(fit().compatible, 0);
  b.cpus = 8;
  assert.equal(fit().verdict, 'too-small'); // GPU on a, enough memory on b.
  a.memory = 32;
  a.responding = false;
  assert.deepEqual(fit(), {required:1,total:2,compatible:1,ready:0,room:0,representative:false,verdict:'offline'});
  a.responding = true;
  a.status = 'maintenance';
  assert.equal(fit().verdict, 'offline');
  a.status = 'ready';
  a.usage = 100;
  a.memoryUsed = a.memory;
  assert.equal(fit().verdict, 'room'); // No allocation: measurements do not count.
  job.request.nodeCount = 2;
  assert.equal(fit().verdict, 'too-small');
  b.gpus = 1;
  assert.equal(fit().room, 2);
});

test('Capacité : un nœud partagé, réservations propres, actives, déjà allouées ou futures', () => {
  const s = scenario('atlas', 8);
  const job = s.state.jobs.find(j => j.id === 't10')!;
  const other = s.state.jobs.find(j => j.id === 't9')!;
  const node = s.state.nodes[0];
  const [slot] = s.state.reservations;
  s.state.jobs = [job, other];
  s.state.nodes = [node];
  node.cpus = 16;
  const proposal = [{nodeId: node.id, cpus: 8, memory: 32, gpus: 0}];
  const fit = () => queuedCapacity(validate(s), job.id)!;
  assert.notEqual(job.partition, other.partition);
  assert.equal(fit().total, 1);
  assert.equal(fit().room, 1); // The active reservation and its allocation are the same 8 CPU.
  assert.equal(canStart(s, job.id, proposal), true);
  node.cpus = 8;
  assert.equal(fit().verdict, 'occupied');
  assert.equal(canStart(s, job.id, proposal), false);
  other.status = 'queued';
  other.allocations = [];
  assert.equal(fit().room, 0); // Active reservation held for another job.
  assert.equal(queuedCapacity(s, other.id)!.room, 1); // Not subtracted from itself.
  assert.equal(canStart(s, other.id, proposal), true);
  slot.status = 'planned';
  slot.startsAt = new Date(Date.parse(s.clock.now) + 1000).toISOString();
  assert.equal(fit().room, 1);
  assert.equal(canStart(s, job.id, proposal), true);
});

test('Capacité : aucune prédiction, destination ou extrapolation au-delà de l’attente', () => {
  const s = validate(scenario('slurm30', 15));
  const before = structuredClone(s);
  assert.deepEqual(queuedCapacity(s, 't10'),
    {required:1, total:5, compatible:5, ready:4, room:3, representative:true, verdict:'room'});
  assert.deepEqual(s, before);
  assert.equal(queuedCapacity(s, 'inconnu'), null);
  for (const step of [20, 28]) assert.equal(queuedCapacity(scenario('slurm30', step), 't10'), null);
});

test('Activité vivante : un job encore en attente manque de place sur au moins un nœud requis', () => {
  let checked = 0;
  for (const step of [12, 20, 34, 52, 74, 88, 112]) {
    const s = validate(scenario('lively', step, 'capacity-invariant'));
    for (const job of s.state.jobs.filter(j => j.status === 'queued')) {
      const capacity = queuedCapacity(s, job.id)!;
      assert.ok(capacity.room < capacity.required);
      checked++;
    }
  }
  assert.ok(checked > 0);
});
