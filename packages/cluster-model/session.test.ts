import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scenario} from '../../fixtures/scenarios';
import {observedAdmissions} from '../world/traffic';
import {followJob} from './jobs';
import {recordedEvents, sessionEvents} from './session';

const frame = (sequence: number) => scenario('slurm30', sequence, 'test');
const all = {kind: 'changes', partition: 'all'} as const;
const starts = {kind: 'starts', partition: 'short'} as const;

test('Journal : aucune transition, admission ou impulsion à travers un trou', () => {
  const frames = [18, 19, 21, 22].map(frame);
  const gap = {kind: 'gap', missing: 1};
  assert.deepEqual(sessionEvents(frames[1], frames[2]), [gap]);
  assert.deepEqual(observedAdmissions(frames[1], frames[2]), []);
  assert.deepEqual(recordedEvents(frames, 3, starts), [{change: gap, afterIndex: 2}]);
  assert.deepEqual(recordedEvents(frames, 1, all), []);
  assert.deepEqual(sessionEvents(frames[3], frames[1]), []);
  assert.deepEqual(sessionEvents(frames[1], frame(27)), [{kind: 'gap', missing: 7}]);
});

test('Journal : curseur inclus, heures simulées et admissions limitées à la partition', () => {
  const frames = [19, 20, 21].map(frame);
  assert.deepEqual(recordedEvents(frames, 0, all), []);
  const rows = recordedEvents(frames, 1, all);
  assert.deepEqual(rows.map(r => r.change.kind), ['job', 'node']);
  assert.deepEqual(recordedEvents(frames, 2, starts), [rows[0]]);
  assert.deepEqual(recordedEvents(frames, 2, {...all, partition: 'normal'}), []);
  const {change, afterIndex} = rows[0];
  assert.ok(change.kind === 'job');
  assert.equal(change.before.waitingReason, 'Nœud cible en maintenance');
  assert.equal(change.after.allocations[0].nodeId, 'node3');
  assert.equal(frames[afterIndex].clock.now, '2026-10-13T12:00:40.000Z');
  const node = rows[1].change;
  assert.ok(node.kind === 'node');
  assert.equal(node.before.status, 'maintenance');
  assert.equal(node.after.status, 'ready');
  assert.deepEqual(node.jobsBefore, []);
  assert.deepEqual(node.jobsAfter.map(job => job.id), ['t10']);
});

test('Journal : une soumission précise, y compris les changements de motif sans démarrage', () => {
  const frames = Array.from({length: 51}, (_, i) => frame(i));
  const follow = followJob(null, frames[20], 't10', 1)!;
  const rows = recordedEvents(frames, 50, {kind: 'job', follow});
  assert.deepEqual(rows.map(r => r.afterIndex), [28, 20, 14]);
  assert.equal(recordedEvents(frames, 50, starts).length, 2);
  const reason = rows[2].change;
  assert.ok(reason.kind === 'job');
  assert.equal(reason.before.status, reason.after.status);
  assert.notEqual(reason.before.waitingReason, reason.after.waitingReason);
  const other = followJob(null, frames[50], 't10', 2)!;
  assert.deepEqual(recordedEvents(frames, 50, {kind: 'job', follow: other}).map(r => r.afterIndex), [50, 44]);
  assert.deepEqual(recordedEvents(frames, 50, {kind: 'job', follow: {...other, epoch: 'other'}}), []);
});

test('Journal : nœud partagé visible pour ses partitions, job rattaché à la sienne', () => {
  const frames = [19, 20].map(i => scenario('atlas', i));
  const rows = (partition: string) => recordedEvents(frames, 1, {...all, partition}).map(r => r.change.kind);
  assert.deepEqual(rows('short'), ['job', 'node']);
  assert.deepEqual(rows('normal'), ['node']);
  assert.deepEqual(rows('long'), ['node']);
  assert.deepEqual(rows('gpu'), []);
  assert.deepEqual(rows('all'), ['job', 'node']);
});

test('Journal : pas de réassociation sans soumission, entre profils ou entre époques', () => {
  const before = frame(19), after = frame(20);
  for (const f of [before, after]) delete f.state.jobs.find(j => j.id === 't10')!.submittedAt;
  assert.deepEqual(observedAdmissions(before, after), []);
  assert.deepEqual(sessionEvents(before, scenario('atlas', 21, 'test')), []);
  assert.deepEqual(sessionEvents(before, scenario('slurm30', 21, 'restart')), []);
  assert.deepEqual(recordedEvents([before, after, scenario('slurm30', 22, 'restart')], 2, all), []);
});
