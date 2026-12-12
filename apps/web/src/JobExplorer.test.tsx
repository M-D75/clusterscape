import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {scenario} from '../../../fixtures/scenarios';
import {jobDemo} from '../../../fixtures/scenarios/job-demo';
import {occurrence} from '../../../packages/cluster-model/agents';
import {observedAdmissions} from '../../../packages/world/traffic';
import {followJob, type JobFollow} from '../../../packages/cluster-model/jobs';
import {JobExplorer} from './JobExplorer';

const noop = () => {};
test('Démo : même soumission et deux relevés consécutifs du scénario simple, reproductibles sans horloge locale', () => {
  const {job, frames} = jobDemo();
  assert.deepEqual({job, frames}, jobDemo());
  const [before, after] = frames;
  assert.deepEqual(frames.map(f => f.sequence), [19, 20]);
  assert.equal(job.id, 't10');
  assert.equal(job.partition, 'short');
  assert.equal(job.status, 'queued');
  assert.deepEqual(job.allocations, []);
  const [running] = observedAdmissions(before, after);
  assert.equal(occurrence(before, job), occurrence(after, running));
  assert.deepEqual(running.allocations, [{nodeId: 'node3', cpus: 8, memory: 32, gpus: 0}]);
  assert.deepEqual(observedAdmissions(scenario('slurm30', 19), after), []);
});

test('Démo : la fiche ne révèle le nœud qu’après le démarrage et identifie l’étape sans couleur', () => {
  const {job, frames} = jobDemo();
  const [before, after] = frames.map((snapshot, cursor) =>
    renderToStaticMarkup(<JobExplorer s={snapshot} tracked={followJob(null, snapshot, job.id, 1)}
      session={{frames, cursor, demo: true, comparison: {jobId: job.id, afterIndex: 1}, seek: noop}}
      replaying stale={false} onExitDemo={noop} partition={job.partition} showUserRelations={false}
      onFollow={noop} onStop={noop} onUserRelations={noop} onInspectNode={noop}
      onShowPartition={noop} onShowQueue={noop}/>));
  assert.match(before, /1 sur 2 · Aucun nœud alloué/);
  assert.match(before, /Motif simulé : Nœud cible en maintenance/);
  assert.match(before, /12:00:38/);
  assert.doesNotMatch(before, /node3|Observation réelle/);
  assert.match(after, /2 sur 2 · En cours sur <b>node3/);
  assert.match(after, /Inspecter le nœud node3/);
  assert.match(after, /12:00:40/);
  assert.match(after, /Quitter la démo/);
  assert.doesNotMatch(after, /Observation réelle|Place suffisante à cet instant/);
});

function render(s: JobFollow['snapshot'], tracked: JobFollow | null, stale = false, replaying = false) {
  return renderToStaticMarkup(<JobExplorer s={s} tracked={tracked} stale={stale} replaying={replaying}
    partition="all" showUserRelations={false} onFollow={noop} onStop={noop} onUserRelations={noop}
    onInspectNode={noop} onShowPartition={noop} onShowQueue={noop}/>);
}

test('Fiche Jobs : motif avant les détails, place et capacité distinctes, aucun nœud inventé', () => {
  const before = scenario('slurm30', 15);
  const tracked = followJob(null, before, 't10', 1)!;
  const html = render(before, tracked);
  assert.match(html, /Identifiant, nom du job ou utilisateur/);
  assert.match(html, /Motif simulé : Nœud cible en maintenance/);
  assert.ok(html.indexOf('Motif simulé') < html.indexOf('Demande totale'));
  assert.match(html, /Capacité suffisante à vide<\/dt><dd>5 sur 5/);
  assert.match(html, /Place suffisante à cet instant<\/dt><dd>3 sur 5/);
  assert.match(html, /capacités sont représentatives/);
  assert.match(html, /Voir la file de short/);
  assert.doesNotMatch(html, /node3/);
  const after = scenario('slurm30', 20);
  const running = render(after, followJob(tracked, after, 't10', 1));
  assert.doesNotMatch(running, /Motif simulé|Voir la file|Place suffisante/);
  assert.match(running, /Inspecter le nœud node3/);
});

test('Fiche Jobs : relecture, dernière observation et nouvelle occurrence ne mélangent pas les instantanés', () => {
  const s = scenario('slurm30', 0);
  const tracked = followJob(null, s, 't9', 1)!;
  const replay = render(s, tracked, false, true);
  assert.match(replay, /relecture/);
  assert.match(replay, /Créneau réservé pas encore ouvert/);
  assert.match(replay, /0 sur 13/);
  assert.match(replay, /pas confirmation d’exécution/);
  const stale = render(s, tracked, true);
  assert.match(stale, /Données périmées/);
  assert.doesNotMatch(stale, /Voir la file/);
  const next = scenario('slurm30', 38);
  const frozen = render(next, followJob(tracked, next, 't9', 1));
  assert.match(frozen, /Suivi figé/);
  assert.match(frozen, /0 sur 13/);
  assert.doesNotMatch(frozen, /Voir la file|Inspecter le nœud|Voir sa partition/);
  const otherOccurrence = render(next, followJob(tracked, next, 't9', 1), false, true);
  assert.match(otherOccurrence, /Suivi figé/);
  assert.doesNotMatch(otherOccurrence, /Créneau réservé|Allocation observée|Inspecter le nœud/);
});
