import type {Snapshot} from '../../../packages/contracts';
import {jobStatus} from '../../../packages/cluster-model/jobs';

export function UserJobs({s, onFollow, focused, user, onUser, onFrame}: {
  s: Snapshot | null; onFollow: (id: string) => void; focused: string | null;
  user: string; onUser: (id: string) => void; onFrame: () => void;
}) {
  const jobs = s?.state.jobs.filter(j => j.user === user) ?? [];
  const users = s ? [...s.topology.users].sort((a,b) => a.localeCompare(b, 'fr')) : [];
  const running = jobs.filter(j => j.status === 'running').length;
  const queued = jobs.filter(j => j.status === 'queued').length;
  return <section className="user-jobs" aria-label="Mes jobs">
    <h3>Mes jobs</h3>
    <label htmlFor="user-jobs-filter">Compte simulé</label>
    <select id="user-jobs-filter" value={user} disabled={!s} onChange={e => onUser(e.target.value)}
      aria-describedby="user-jobs-scope">
      <option value="">Choisir un compte</option>
      {users.map(id => <option key={id} value={id}>{id}</option>)}
    </select>
    <small id="user-jobs-scope">Toutes les partitions. Ce choix met aussi en évidence le compte sur la carte.</small>
    {s && user && <>
      <button onClick={onFrame} disabled={!running && !queued}>Cadrer ses jobs</button>
      <dl className="user-job-counts">
        <div><dt>En cours</dt><dd>{running}</dd></div>
        <div><dt>En attente</dt><dd>{queued}</dd></div>
        <div><dt>Finis ou échoués</dt><dd>{jobs.length - running - queued}</dd></div>
      </dl>
      <div className="user-job-list">
        {jobs.map(j => <button key={j.id} aria-pressed={focused === j.id} onClick={() => onFollow(j.id)}>
          <strong>{j.id} · {j.name}</strong>
          <small>{jobStatus[j.status]} · {s.topology.partitions.find(p => p.id === j.partition)?.name ?? j.partition}</small>
          <small>{j.allocations.length
            ? <>Allocation · {j.allocations.reduce((n,a) => n + a.cpus, 0)} CPU · {j.allocations.reduce((n,a) => n + a.memory, 0)} Gio · {j.allocations.length} nœud(s)</>
            : 'Aucun nœud alloué à cet instant'}</small>
        </button>)}
        {!jobs.length && <p>Aucun job observé pour ce compte.</p>}
      </div>
      <small>Jobs terminés limités aux relevés fournis.</small>
    </>}
  </section>;
}
