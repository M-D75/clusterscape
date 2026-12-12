import type {Snapshot} from '../contracts';
import type {Job} from './jobs';

type Resources = Pick<Job['request'], 'cpus' | 'memory' | 'gpus'>;
type Fit = 'too-small' | 'offline' | 'occupied' | 'room';

function fits(capacity: Resources, request: Resources, taken?: Resources) {
  return request.cpus + (taken?.cpus ?? 0) <= capacity.cpus
      && request.memory + (taken?.memory ?? 0) <= capacity.memory
      && request.gpus + (taken?.gpus ?? 0) <= capacity.gpus;
}

/** One physical node, one vote. Other partitions can consume the same node.
 * An active reservation of a running job is already represented by its allocation.
 * Never subtract measurements, planned slots or the evaluated job's own resources.
 */
function nodeFit(s: Snapshot, job: Job) {
  const taken = new Map<string, Resources>();
  const queued = new Set<string>();
  function count(allocations: Job['allocations']) {
    for (const a of allocations) {
      const total = taken.get(a.nodeId) ?? {cpus: 0, memory: 0, gpus: 0};
      total.cpus += a.cpus;
      total.memory += a.memory;
      total.gpus += a.gpus;
      taken.set(a.nodeId, total);
    }
  }
  for (const other of s.state.jobs) {
    if (other.id === job.id) continue;
    if (other.status === 'queued') queued.add(other.id);
    count(other.allocations);
  }
  for (const r of s.state.reservations) {
    if (r.status === 'active' && queued.has(r.jobId)) count(r.allocations);
  }

  const nodes = new Map<string, Fit>();
  let representative = false;
  for (const n of s.state.nodes) {
    if (n.kind === 'access' || !n.partitions.includes(job.partition)) continue;
    if (n.capacityBasis === 'representative') representative = true;
    nodes.set(n.id,
      !fits(n, job.request) ? 'too-small'
      : n.status !== 'ready' || n.responding === false ? 'offline'
      : !fits(n, job.request, taken.get(n.id)) ? 'occupied'
      : 'room');
  }
  return {nodes, representative};
}

/** Describes a simulated snapshot, never a destination, start time or Slurm decision. */
export function queuedCapacity(s: Snapshot, jobId: string) {
  const job = s.state.jobs.find(j => j.id === jobId);
  if (!job || job.status !== 'queued') return null;
  const {nodes, representative} = nodeFit(s, job);
  const counts = {'too-small': 0, offline: 0, occupied: 0, room: 0};
  for (const fit of nodes.values()) counts[fit]++;
  const required = job.request.nodeCount;
  const compatible = nodes.size - counts['too-small'];
  const ready = compatible - counts.offline;
  const room = counts.room;
  const verdict: Fit = compatible < required ? 'too-small'
    : ready < required ? 'offline'
    : room < required ? 'occupied' : 'room';
  return {required, total: nodes.size, compatible, ready, room, representative, verdict};
}

/** Vérifie une proposition de démarrage ; aucune commande ni promesse de planification. */
export function canStart(s: Snapshot, jobId: string, proposed: Job['allocations']): boolean {
  const job = s.state.jobs.find(j => j.id === jobId);
  if (!job || proposed.length !== job.request.nodeCount
    || new Set(proposed.map(a => a.nodeId)).size !== proposed.length) return false;
  const {nodes} = nodeFit(s, job);
  return proposed.every(a => nodes.get(a.nodeId) === 'room'
    && a.cpus === job.request.cpus && a.memory === job.request.memory && a.gpus === job.request.gpus);
}
