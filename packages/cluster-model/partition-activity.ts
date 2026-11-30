import type {Snapshot} from '../contracts';

export function partitionActivity(s: Snapshot) {
  const rows = s.topology.partitions.map(p => ({
    id: p.id, name: p.name, running: 0, queued: 0, users: new Set<string>()
  }));
  const byId = new Map(rows.map(row => [row.id, row]));
  for (const job of s.state.jobs) {
    const row = byId.get(job.partition);
    if (!row) continue;
    if (job.status === 'queued') row.queued++;
    if (job.status === 'running') {
      row.running++;
      row.users.add(job.user);
    }
  }
  return rows;
}
