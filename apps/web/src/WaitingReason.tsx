import type {Snapshot} from '../../../packages/contracts';
import type {Job} from '../../../packages/cluster-model/jobs';
import {queuedCapacity} from '../../../packages/cluster-model/job-fit';

const guidance = {
  'too-small': 'Même à vide, trop peu de nœuds correspondent. Vérifier la demande par nœud ou la partition.',
  offline: 'Trop peu de nœuds compatibles en service. Vérifier leur état dans la partition.',
  occupied: 'Après allocations et réservations, trop peu de nœuds réunissent toutes les ressources demandées.',
  room: 'La place seule ne garantit pas le démarrage.'
};

export function WaitingReason({job, snapshot}: {job: Job; snapshot: Snapshot}) {
  const capacity = queuedCapacity(snapshot, job.id);
  if (!capacity) return null;
  const {required, total, compatible, ready, room, representative, verdict} = capacity;
  const at = new Date(snapshot.clock.now).toLocaleTimeString('fr-FR', {timeZone: 'UTC'});

  return <section className="waiting-explanation" aria-label="Pourquoi ce job attend ?">
    <strong>Motif simulé : {job.waitingReason ?? 'non fourni'}</strong>
    <p>{required} {required > 1 ? 'nœuds demandés' : 'nœud demandé'} · {at} UTC simulées</p>
    <dl className="job-fit" aria-label="Nœuds de la partition">
      <dt>Capacité suffisante à vide</dt><dd>{compatible} sur {total}</dd>
      <dt>Place suffisante à cet instant</dt><dd>{room} sur {total}</dd>
    </dl>
    <p>{guidance[verdict]}</p>
    <details>
      <summary>Comment lire ces chiffres ?</summary>
      <small>Chaque nœud doit réunir {job.request.cpus} CPU, {job.request.memory} Gio de mémoire et {job.request.gpus} GPU.
      À vide, on ignore la charge et l’état du nœud.</small>
      <small>En service parmi les nœuds compatibles : {ready} sur {compatible}.
      On déduit les allocations de toutes les partitions et les réservations actives des autres jobs, une seule fois.
      Les mesures d’usage et les créneaux futurs ne sont pas déduits.</small>
      {representative && <small>Certaines capacités sont représentatives, pas des configurations réelles vérifiées.</small>}
      <small>Ce calcul ne désigne aucun nœud et ne prédit pas l’heure de démarrage.</small>
    </details>
  </section>;
}
