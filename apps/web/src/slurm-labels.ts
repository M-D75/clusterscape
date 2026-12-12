const waitReasons=new Map([
  ['resources','Ressources demandées non disponibles pour le moment.'],
  ['priority','Des jobs de priorité supérieure passent avant celui-ci.'],
  ['qosmaxjobsperuserlimit','Limite de jobs simultanés atteinte pour ce compte et cette QoS.'],
  ['partitionconfig','Slurm signale une limite de la partition, sans préciser laquelle.'],
]);

export function slurmWaitLabel(reason:string|null) {
  return reason ? waitReasons.get(reason.toLowerCase())??null : null;
}

export function slurmDrainLabel(state:string) {
  const clean=state.toLowerCase().replace(/[*~#!%$@^?+-]+$/,'');
  if(['drng','draining','mixed+drain','allocated+drain'].includes(clean))return 'En vidange · jobs en cours, aucun nouveau job';
  if(['drain','drained','idle+drain'].includes(clean))return 'Drainé · indisponible pour les jobs';
  return null;
}
