import type {Snapshot} from '../../../packages/contracts';
export function WaitingReason({job}:{job:Snapshot['state']['jobs'][number]}) {
 return <div className="waiting-explanation"><strong>Pourquoi ce job attend ?</strong><p>Motif simulé : <b>{job.waitingReason??'non fourni'}</b></p><small>Par nœud : {job.request.cpus} CPU · {job.request.memory} Gio · {job.request.gpus} GPU. Il faut réunir ces ressources sur chacun des {job.request.nodeCount} nœud(s) demandé(s).</small><small>Demande totale : {job.request.cpus*job.request.nodeCount} CPU · {job.request.memory*job.request.nodeCount} Gio · {job.request.gpus*job.request.nodeCount} GPU sur {job.request.nodeCount} nœud(s).</small><small>Sans allocation actuelle. Aucune heure de démarrage garantie ; le motif peut évoluer.</small></div>;
}
