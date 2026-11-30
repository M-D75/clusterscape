import type {Snapshot} from '../contracts';

export type DroneMode = 'auto' | 'always' | 'off';
type Point = [number, number, number];

export function dronesVisible(mode: DroneMode, level: number) {
  return mode === 'always' || (mode === 'auto' && level < 2);
}

function hash(value: string) {
  let seed = 2166136261;
  for (const character of value) seed = Math.imul(seed ^ character.charCodeAt(0), 16777619);
  return seed >>> 0;
}

export function droneFlights(s: Snapshot, positions: {id: string; position: Point}[], partition: string, user: string) {
  const anchors = new Map(positions.map(node => [node.id, node.position]));
  const flights = new Map<string, {node: string; position: Point; seed: number}>();
  for (const job of s.state.jobs) {
    if (job.status !== 'running' || (partition !== 'all' && job.partition !== partition) || (user && user !== job.user)) continue;
    const key = JSON.stringify([job.partition, job.user]);
    for (const allocation of job.allocations) {
      const position = anchors.get(allocation.nodeId);
      const current = flights.get(key);
      if (position && (!current || allocation.nodeId < current.node)) {
        flights.set(key, {node: allocation.nodeId, position, seed: hash(key)});
      }
    }
  }
  return [...flights.values()];
}
