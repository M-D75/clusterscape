import type {Snapshot} from '../contracts';
import type {Job, JobFollow} from './jobs';

export const RECORDING_LIMIT = 240;

function sameStream(a: Snapshot, b: Snapshot) {
  return a.cluster.id === b.cluster.id && a.stream.epoch === b.stream.epoch;
}

export function missingFrames(previous: Snapshot, next: Snapshot) {
  return sameStream(previous, next) ? Math.max(0, next.sequence - previous.sequence - 1) : 0;
}

/** A bounded recording of one producer epoch; never mix unrelated sessions. */
export function appendFrame(frames: Snapshot[], next: Snapshot, limit = RECORDING_LIMIT): Snapshot[] {
  const last = frames.at(-1);
  if (last && !sameStream(last, next)) return [next];
  if (last && next.sequence <= last.sequence) return frames;
  return [...frames, next].slice(-limit);
}

type Node = Snapshot['state']['nodes'][number];
export type JobChange = {kind: 'job'; before: Job; after: Job};
export type NodeChange = {kind: 'node'; before: Node; after: Node; jobsBefore: Job[]; jobsAfter: Job[]};
export type SessionChange = JobChange | NodeChange | {kind: 'gap'; missing: number};

export function isAdmission(change: SessionChange): change is JobChange {
  return change.kind === 'job' && change.before.status === 'queued' && change.after.status === 'running';
}

function allocatedJobs(frame: Snapshot, nodeId: string) {
  return frame.state.jobs.filter(job => job.allocations.some(a => a.nodeId === nodeId));
}

/** Only adjacent observations can describe a change. Initial sightings are baselines. */
export function sessionEvents(previous: Snapshot, next: Snapshot): SessionChange[] {
  if (!sameStream(previous, next) || next.sequence <= previous.sequence) return [];
  const missing = missingFrames(previous, next);
  if (missing > 0) return [{kind: 'gap', missing}];

  const changes: SessionChange[] = [];
  const jobs = new Map(previous.state.jobs.map(job => [job.id, job]));
  for (const after of next.state.jobs) {
    const before = jobs.get(after.id);
    if (!before || !after.submittedAt || before.submittedAt !== after.submittedAt) continue;
    if (before.status !== after.status || before.waitingReason !== after.waitingReason) {
      changes.push({kind: 'job', before, after});
    }
  }
  const nodes = new Map(previous.state.nodes.map(node => [node.id, node]));
  for (const after of next.state.nodes) {
    const before = nodes.get(after.id);
    if (!before || before.status === after.status) continue;
    changes.push({kind: 'node', before, after,
      jobsBefore: allocatedJobs(previous, after.id), jobsAfter: allocatedJobs(next, after.id)});
  }
  return changes;
}

export type JournalScope =
  | {kind: 'changes' | 'starts'; partition: string}
  | {kind: 'job'; follow: JobFollow};

function matches(change: SessionChange, scope: JournalScope, frame: Snapshot) {
  if (scope.kind === 'job') {
    const {follow} = scope;
    if (follow.cluster !== frame.cluster.id || follow.epoch !== frame.stream.epoch || !follow.submittedAt) return false;
    if (change.kind === 'gap') return Date.parse(frame.clock.now) > Date.parse(follow.submittedAt);
    return change.kind === 'job' && change.after.id === follow.id && change.after.submittedAt === follow.submittedAt;
  }
  if (change.kind === 'gap') return true;
  if (scope.kind === 'starts' && !isAdmission(change)) return false;
  const {partition} = scope;
  if (partition === 'all') return true;
  if (change.kind === 'job') return change.after.partition === partition;
  return [change.before, change.after].some(node => partition === '__access'
    ? node.partitions.length === 0 : node.partitions.includes(partition));
}

/** Index into the same bounded collection used by the slider. Never reveal later frames. */
export function recordedEvents(frames: readonly Snapshot[], through: number, scope: JournalScope) {
  const rows: {change: SessionChange; afterIndex: number}[] = [];
  for (let i = through; i > 0; i--) {
    if (!sameStream(frames[i - 1], frames[i])) break;
    for (const change of sessionEvents(frames[i - 1], frames[i])) {
      if (matches(change, scope, frames[i])) rows.push({change, afterIndex: i});
    }
  }
  return rows;
}
