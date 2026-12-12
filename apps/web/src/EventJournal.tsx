import {useMemo, useState} from 'react';
import {jobStatus, type Job, type JobFollow} from '../../../packages/cluster-model/jobs';
import {recordedEvents, type JournalScope, type SessionChange} from '../../../packages/cluster-model/session';
import type {Snapshot} from '../../../packages/contracts';
import type {ReplaySession} from './SessionReplay';

const nodeStatus = {ready: 'Prêt', maintenance: 'Maintenance', invalid: 'Invalide', down: 'Hors service'};
const clock = new Intl.DateTimeFormat('fr-FR', {timeZone: 'UTC', timeStyle: 'medium'});
const at = (iso: string) => clock.format(Date.parse(iso));
const quantity = (n: number, label: string) => `${n} ${label}${n > 1 ? 's' : ''}`;
const pageSize = 20;
export type JournalMode = JournalScope['kind'] | 'cluster';

type Props = {
  session: Pick<ReplaySession, 'frames' | 'cursor' | 'seek' | 'compare'>;
  partition: string;
  tracked: JobFollow | null;
  mode: JournalMode;
  onMode: (mode: JournalMode) => void;
  onReturn: () => void;
  onInspectJob: (job: Job) => void;
  onInspectNode: (id: string) => void;
};

export function EventJournal(props: Props) {
  const {session: {frames, cursor}, partition, tracked, mode, onMode} = props;
  const [open, setOpen] = useState(false);
  const through = cursor ?? frames.length - 1;
  const frame = frames[through];
  const follow = tracked?.mode === 'live' ? tracked : null;
  const selected = (mode === 'job' && !follow) || (mode === 'cluster' && partition === 'all') ? 'changes' : mode;
  const mapScope = partition === 'all' ? 'cluster entier' : partition === '__access' ? 'accès / hors partition'
    : 'partition ' + (frame?.topology.partitions.find(p => p.id === partition)?.name ?? partition);
  const title = selected === 'job' ? 'job ' + follow?.id : selected === 'cluster' ? 'cluster entier' : mapScope;

  return <details id="session-journal" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary id="journal-heading">Événements observés · {title}</summary>
    {open && <>
      <div className="journal-settings">
        <label htmlFor="journal-mode">Afficher</label>
        <select id="journal-mode" value={selected} onChange={e => onMode(e.target.value as JournalMode)}>
          <option value="changes">Changements · {mapScope}</option>
          <option value="starts">Démarrages à comparer · {mapScope}</option>
          {partition !== 'all' && <option value="cluster">Tous les changements · cluster entier</option>}
          {follow && <option value="job">Job suivi · {follow.id}</option>}
        </select>
      </div>
      {selected === 'job' && follow && <small>Uniquement {follow.id} · soumission {follow.submittedAt
        ? at(follow.submittedAt) + ' UTC simulées' : 'inconnue'} · indépendant du périmètre de la carte.</small>}
      {frame && <small>{at(frames[0].clock.now)} – {at(frame.clock.now)} UTC simulées · {quantity(through + 1, 'relevé')}
        {cursor !== null && ' jusqu’au curseur'} · plus récents en premier.</small>}
      <JournalRows {...props} key={selected + ':' + title} mode={selected} through={through}/>
      {selected === 'job' && follow && <button onClick={props.onReturn}>Retour à la fiche {follow.id}</button>}
    </>}
  </details>;
}

function JournalRows({session, partition, tracked, mode, through, onInspectJob, onInspectNode}: Props & {through: number}) {
  const [limit, setLimit] = useState(pageSize);
  const {frames} = session;
  const rows = useMemo(() => {
    const scope: JournalScope = mode === 'job' && tracked ? {kind: 'job', follow: tracked} :
      {kind: mode === 'starts' ? 'starts' : 'changes', partition: mode === 'cluster' ? 'all' : partition};
    return recordedEvents(frames, through, scope);
  }, [frames, through, mode, partition, tracked]);
  const gaps = rows.filter(row => row.change.kind === 'gap').length;
  const count = rows.length - gaps;
  return <>
    {count === 0 && <p>{through < 1 ? 'Il faut deux relevés consécutifs pour constater un changement.'
      : mode === 'starts' ? 'Aucun démarrage observé dans ce périmètre.'
      : 'Aucun changement observé dans ce périmètre.'}</p>}
    {rows.length > 0 && <>
      <small>{quantity(count, 'changement')} · {quantity(gaps, 'interruption')} du flux.
        {rows.some(row => row.change.kind === 'node') && ' Les allocations avant et après un changement d’état du nœud ne permettent pas d’en déduire la cause.'}</small>
      <ol className="journal-rows">
        {rows.slice(0, limit).map(({change, afterIndex}) => {
          const after = frames[afterIndex];
          const key = [after.sequence, change.kind, change.kind === 'gap' ? '' : change.after.id].join(':');
          return <li key={key} className={change.kind === 'gap' ? 'journal-gap' : undefined}>
            <JournalEntry change={change} before={frames[afterIndex - 1]} after={after}
              onCompare={job => {
                session.compare({jobId: job.id, afterIndex});
                onInspectJob(job);
              }}
              onNode={id => {session.seek(afterIndex); onInspectNode(id);}}
              onAllocation={(job, side) => {
                session.seek(side === 'before' ? afterIndex - 1 : afterIndex);
                onInspectJob(job);
              }}/>
          </li>;
        })}
      </ol>
      {rows.length > limit && <button onClick={() => setLimit(n => n + pageSize)}>Voir des événements plus anciens ({rows.length - limit})</button>}
    </>}
  </>;
}

function JournalEntry({change, before, after, onCompare, onNode, onAllocation}: {
  change: SessionChange; before: Snapshot; after: Snapshot;
  onCompare: (job: Job) => void; onNode: (id: string) => void;
  onAllocation: (job: Job, side: 'before' | 'after') => void;
}) {
  if (change.kind === 'gap') return <>
    <strong>Interruption · {change.missing === 1 ? '1 relevé manquant' : change.missing + ' relevés manquants'}</strong>
    <div>Entre {at(before.clock.now)} et {at(after.clock.now)} UTC simulées. Aucune transition déduite.</div>
  </>;
  const stamp = <time dateTime={after.clock.now}>{at(after.clock.now)}</time>;
  if (change.kind === 'job') {
    const job = change.after;
    const nodes = job.allocations.map(a => after.state.nodes.find(n => n.id === a.nodeId)?.name ?? a.nodeId);
    return <button className="journal-entry" onClick={() => onCompare(job)}>
      {stamp}
      <span><strong>Job {job.id} · {job.partition}</strong>
        <span>{change.before.status === job.status
          ? `Motif · ${change.before.waitingReason ?? 'non fourni'} → ${job.waitingReason ?? 'non fourni'}`
          : `${jobStatus[change.before.status]} → ${jobStatus[job.status]}`}
          {nodes.length > 0 && ' · ' + nodes.join(', ')}</span></span>
      <b>Comparer</b>
    </button>;
  }
  const node = change.after;
  return <>
    <button className="journal-entry" onClick={() => onNode(node.id)}>
      {stamp}
      <span><strong>Nœud {node.name} · {node.partitions.join(', ') || 'hors partition'}</strong>
        <span>{nodeStatus[change.before.status]} → {nodeStatus[node.status]}</span></span>
      <b>Inspecter</b>
    </button>
    <div className="journal-allocations">
      {(['before', 'after'] as const).map(side => {
        const jobs = side === 'before' ? change.jobsBefore : change.jobsAfter;
        const label = side === 'before' ? 'Avant' : 'Après';
        return <div key={side}>{label} · {!jobs.length ? 'aucune allocation' : jobs.map(job =>
          <button key={job.id} onClick={() => onAllocation(job, side)}
            aria-label={`Voir le job ${job.id} sur ${node.name} ${label.toLowerCase()} le changement`}>{job.id} · {job.partition}</button>)}</div>;
      })}
    </div>
  </>;
}
