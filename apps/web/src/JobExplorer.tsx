import {useState} from 'react';
import {sameUserJobs, occurrence} from '../../../packages/cluster-model/agents';
import {searchJobs, jobStatus, type Job, type JobFollow} from '../../../packages/cluster-model/jobs';
import type {Snapshot} from '../../../packages/contracts';
import {WaitingReason} from './WaitingReason';
import {UserBadge} from './WaitingPanel';
import type {ReplaySession} from './SessionReplay';

const time = (value: string) => new Date(value).toLocaleTimeString('fr-FR', {timeZone: 'UTC'});
const partitionName = (s: Snapshot, id: string) => s.topology.partitions.find(p => p.id === id)?.name ?? id;
type JobReplay = Pick<ReplaySession, 'frames' | 'cursor' | 'demo' | 'comparison' | 'seek'>;

type Props = {
  s: Snapshot | null;
  tracked: JobFollow | null;
  partition: string;
  stale: boolean;
  replaying: boolean;
  session?: JobReplay;
  onExitDemo?: () => void;
  onOpenHistory?: () => void;
  showUserRelations: boolean;
  onUserRelations: () => void;
  onFollow: (id: string) => void;
  onStop: () => void;
  onShowPartition: (id: string) => void;
  onShowQueue: (id: string) => void;
  onInspectNode: (id: string) => void;
};

export function JobExplorer(props: Props) {
  const {s, tracked, onFollow} = props;
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const results = !s ? [] : showAll && !query.trim()
    ? [...s.state.jobs].sort((a,b) => a.id.localeCompare(b.id,'fr',{numeric:true}))
    : searchJobs(s, query);

  return <section className="job-explorer" aria-label="Recherche et suivi de job">
    <label className="eyebrow" htmlFor="job-search">RECHERCHER UN JOB</label>
    <input id="job-search" type="search" placeholder="Identifiant, nom du job ou utilisateur"
      value={query} onChange={e => setQuery(e.target.value)} autoComplete="off" aria-describedby="job-search-scope"/>
    <small id="job-search-scope">Cluster entier, tous comptes et toutes partitions.
      {s && s.clock.rate > 1 && ' Tous les jobs actifs et jusqu’à 160 terminés récents. Un suivi ouvert conserve sa dernière observation.'}</small>
    {query.trim() ? <button className="job-show-partition" onClick={() => {
      setQuery('');
      document.getElementById('job-search')?.focus();
    }}>Effacer la recherche</button> :
      <button className="job-show-partition" disabled={!s} aria-expanded={showAll} onClick={() => setShowAll(v => !v)}>
        {!s ? 'En attente des données' : showAll ? 'Masquer la liste complète' : `Tous les jobs (${s.state.jobs.length})`}
      </button>}
    {(query.trim() || showAll) && <div className="job-results" aria-label="Résultats jobs">
      <p className="note" role="status">{!s ? 'En attente des données.' : !results.length
        ? 'Aucun job correspondant.' : `${results.length} résultat(s) · liste complète, défilante`}</p>
      {s && results.map(job => <button key={job.id} onClick={() => onFollow(job.id)}
        aria-pressed={tracked?.id === job.id && tracked.mode === 'live'}>
        <strong>{job.id} · {job.name}</strong>
        <small>{jobStatus[job.status]} · {partitionName(s, job.partition)} · {job.user}</small>
        <small>Demande : {job.request.cpus * job.request.nodeCount} CPU / {job.request.memory * job.request.nodeCount} Gio</small>
        <small>Alloué : {job.allocations.reduce((v,a) => v + a.cpus, 0)} CPU / {job.allocations.reduce((v,a) => v + a.memory, 0)} Gio</small>
      </button>)}
    </div>}
    {tracked && <FollowCard {...props} tracked={tracked}/>}
  </section>;
}

function FollowCard({tracked, stale, replaying, session, onExitDemo, onOpenHistory, partition, showUserRelations, onStop, onShowPartition,
  onShowQueue, onInspectNode, onUserRelations, onFollow}: Props & {tracked: JobFollow}) {
  // All numbers and labels come from the SAME observation, even after eviction or ID reuse.
  const source = tracked.snapshot;
  const job = source.state.jobs.find(j => j.id === tracked.id);
  const live = tracked.mode === 'live';
  const pair = session?.comparison;
  const comparing = live && session && pair && pair.jobId === tracked.id &&
    (session.cursor === pair.afterIndex || session.cursor === pair.afterIndex - 1);
  const reservations = source.state.reservations.filter(r => r.jobId === tracked.id);
  const others = job && live && showUserRelations ? sameUserJobs(source, job.id) : [];
  const total = job?.allocations.reduce((a,x) =>
    ({cpus:a.cpus+x.cpus, memory:a.memory+x.memory, gpus:a.gpus+x.gpus}), {cpus:0, memory:0, gpus:0});

  return <article id="job-follow-card" className="job-follow-card" aria-label="Job suivi" tabIndex={-1}>
    <div className="job-card-heading">
      <strong>{session?.demo ? 'Démo' : 'Suivi de'} {tracked.id}</strong>
      {session?.demo ? <button onClick={onExitDemo}>Quitter la démo</button> :
        <button onClick={() => {onStop(); document.getElementById('job-search')?.focus();}}>Arrêter le suivi</button>}
    </div>
    {replaying && !live ? <p className="job-notice" role="status">Suivi figé. Cette soumission est absente du relevé affiché. Déplacez le curseur ou sélectionnez un autre job.</p>
      : tracked.mode === 'replaced' ? <p className="job-notice" role="status">Suivi figé : nouvelle occurrence ou redémarrage du producteur. Recherchez et sélectionnez à nouveau pour suivre le nouveau job.</p>
      : tracked.mode === 'missing' ? <p className="job-notice" role="status">Job absent de la fenêtre courante. Dernière observation conservée ; {job && (job.status === 'finished' || job.status === 'failed') ? 'état terminal déjà observé.' : 'état actuel inconnu.'}</p>
      : stale ? <p className="job-notice">Données périmées : état non confirmé tant que le flux est interrompu.</p> : null}
    {replaying && !live ? null : job ? <>
      {comparing && <ComparisonSteps session={session} afterIndex={pair.afterIndex} current={source} job={job}/>}
      <h3>{job.id} · {job.name}</h3>
      <p><b>{jobStatus[job.status]}</b>{!live || stale ? ' (dernière observation)' : replaying ? ' (relecture)' : ''} · <UserBadge user={job.user}/></p>
      <p>Partition : {partitionName(source, job.partition)}
        {partition !== 'all' && job.partition !== partition && <span className="job-notice"> · Suivi hors du filtre affiché</span>}</p>
      {job.status === 'queued' && <WaitingReason key={occurrence(source, job)} job={job} snapshot={source}/>}
      {!job.allocations.length
        ? <p className="note">Aucun nœud alloué à cet instant. {job.status === 'finished' || job.status === 'failed' ? 'Les anciens nœuds ne sont pas reconstitués.' : 'Les éventuels nœuds réservés ne sont pas une allocation.'}</p>
        : <div className="job-nodes"><strong>Nœuds alloués {!live || stale ? 'au dernier état' : ''}</strong>
          {job.allocations.map(a => {
            const node = source.state.nodes.find(n => n.id === a.nodeId)!;
            return <p key={a.nodeId}>{live ? <button className="inspect-job-node" onClick={() => onInspectNode(node.id)}
              aria-label={`Inspecter le nœud ${node.name}`}>{node.name}</button> : node.name} · {a.cpus} CPU / {a.memory} Gio / {a.gpus} GPU
              <small>Mesure CPU du nœud : {node.usage === null ? 'inconnue' : `${node.usage}%`} · partagée, non attribuable à ce job seul.</small></p>;
          })}
        </div>}
      {live && <div className="job-actions">
        {onOpenHistory && <button className="job-show-partition" onClick={onOpenHistory}>Historique de {job.id}</button>}
        <button className="job-show-partition" onClick={() => onShowPartition(job.partition)}>Voir sa partition dans le paysage</button>
        {job.status === 'queued' && !stale &&
          <button className="job-show-partition" onClick={() => onShowQueue(job.partition)}>Voir la file de {partitionName(source, job.partition)}</button>}
      </div>}
      <small>Soumission : {job.submittedAt ? `${time(job.submittedAt)} UTC simulées` : 'non fournie'}<br/>
        État à {time(source.clock.now)} UTC simulées
        {!session?.demo && <><br/>Observation réelle : {new Date(source.observedAt).toLocaleTimeString('fr-FR')}</>}</small>
      <dl className="job-resources">
        <dt>Demande totale</dt><dd>{job.request.cpus * job.request.nodeCount} CPU · {job.request.memory * job.request.nodeCount} Gio · {job.request.gpus * job.request.nodeCount} GPU</dd>
        <dt>Répartition demandée</dt><dd>{job.request.nodeCount} nœud(s) × {job.request.cpus} CPU / {job.request.memory} Gio / {job.request.gpus} GPU</dd>
        <dt>Allocation observée</dt><dd>{total?.cpus} CPU · {total?.memory} Gio · {total?.gpus} GPU · {job.allocations.length} nœud(s)</dd>
      </dl>
      <p className="note">Consommation propre au job : non fournie. Demande, allocation et mesure restent distinctes.</p>
      <strong>Réservation(s) associée(s)</strong>
      {reservations.length ? reservations.map(r => <p key={r.id}>
        {r.status === 'planned' ? '◇ Future' : r.status === 'active' ? '◆ Active' : '▬ Terminée'} · {time(r.startsAt)}–{time(r.endsAt)} UTC simulées
        <small>{r.allocations.map(a => source.state.nodes.find(n => n.id === a.nodeId)?.name).join(', ')} · {r.allocations.reduce((v,a) => v + a.cpus, 0)} CPU réservés{r.status === 'planned' ? ' ; créneau de ressources, pas confirmation d’exécution' : ''}</small>
      </p>) : <p className="note">Aucune réservation connue.</p>}
      {live && <section className="same-user">
        <button className="job-show-partition" aria-pressed={showUserRelations} onClick={onUserRelations}>
          {showUserRelations ? 'Masquer' : 'Voir'} les autres jobs de {job.user}</button>
        {showUserRelations && <>
          <small>Autres jobs du même utilisateur, distincts du job suivi. Liste complète ; repères sur les allocations actuelles seulement.</small>
          {others.map(other => <button key={occurrence(source,other)} className="related-job" onClick={() => onFollow(other.id)}>
            <strong>{other.id} · {jobStatus[other.status]}</strong>
            <small>{partitionName(source, other.partition)} · {other.allocations.map(a => source.state.nodes.find(n => n.id === a.nodeId)?.name).join(', ') || 'aucun nœud alloué'}</small>
          </button>)}
          {!others.length && <p>Aucun autre job observé pour cet utilisateur.</p>}
        </>}
      </section>}
    </> : <p>Aucune observation disponible pour ce job.</p>}
  </article>;
}

function ComparisonSteps({session, afterIndex, current, job}: {
  session: JobReplay; afterIndex: number; current: Snapshot; job: Job;
}) {
  const before = session.frames[afterIndex - 1];
  const after = session.frames[afterIndex];
  const previous = before.state.jobs.find(j => j.id === job.id);
  const nodes = job.allocations.map(a => current.state.nodes.find(n => n.id === a.nodeId)?.name ?? a.nodeId);
  return <section className="job-steps" aria-label="Comparer les deux états du job">
    <small>{session.demo ? 'Du parvis au nœud' : 'Comparer les états'} · UTC simulées</small>
    <div>
      {[before, after].map((frame, i) => <button key={frame.sequence}
        aria-pressed={frame === current} onClick={() => session.seek(afterIndex - 1 + i)}>
        {frame === current && <b aria-hidden="true">✓ </b>}{i ? 'Après' : 'Avant'}
        <time dateTime={frame.clock.now}>{time(frame.clock.now)}</time>
      </button>)}
    </div>
    <p role="status" aria-atomic="true">{!session.demo
      ? <>{current === before ? 'Avant' : 'Après'} · {jobStatus[job.status]} · {nodes.length ? nodes.join(', ') : 'aucun nœud alloué'}
        {job.status === 'queued' && ' · ' + (job.waitingReason ?? 'motif non fourni')}</>
      : current === before
      ? '1 sur 2 · Aucun nœud alloué. Lisez le motif, puis sélectionnez « Après ».'
      : <>2 sur 2 · {jobStatus[job.status]} sur <b>{nodes.join(', ')}</b>. Avant, le job attendait sans allocation pour le motif « {previous?.waitingReason ?? 'non fourni'} ».</>}</p>
  </section>;
}
