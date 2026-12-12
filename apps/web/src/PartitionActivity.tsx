import {useMemo} from 'react';
import type {Snapshot} from '../../../packages/contracts';

import {aggregate} from '../../../packages/cluster-model';
import {waitingSummary} from '../../../packages/cluster-model/agents';
import {StateCounts} from './NodeStates';
import {partitionActivity} from '../../../packages/cluster-model/partition-activity';

export function usePartitionActivity(s: Snapshot | null) {
  return useMemo(() => s ? partitionActivity(s) : [], [s]);
}

export function PartitionActivity({rows, selected, onSelect, onWaiting}: {
  rows: ReturnType<typeof usePartitionActivity>;
  selected: string;
  onSelect: (id: string) => void;
  onWaiting: (id: string) => void;
}) {
  const peak = Math.max(1, ...rows.map(row => row.running + row.queued));
  return <section className="activity-board">
    <h3>Activité par partition</h3>
    <table>
      <thead><tr><th>Partition</th><th>Comptes¹</th><th>En cours</th><th>Attente</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.id}>
        <th><button aria-pressed={selected === row.id} onClick={() => onSelect(row.id)}>{row.name}</button>
          <span className="activity-track" aria-hidden="true"><i style={{width: row.running / peak * 100 + '%'}}/><i style={{width: row.queued / peak * 100 + '%'}}/></span>
        </th>
        <td>{row.users.size}</td><td>{row.running}</td>
        <td><button aria-label={`Examiner les ${row.queued} jobs en attente de ${row.name}`} onClick={() => onWaiting(row.id)}>{row.queued}</button></td>
      </tr>)}</tbody>
    </table>
    <small>¹ Comptes distincts avec au moins un job en cours. Un compte peut travailler dans plusieurs partitions.</small>
    <small>Les barres comparent les jobs en cours et en attente. Pour les CPU alloués, ouvrir « Capacités par partition ».</small>
  </section>;
}

export function PartitionCapacity({snapshot, selected, onSelect, onWaiting}: {
  snapshot: Snapshot; selected: string;
  onSelect: (id: string) => void; onWaiting: (id: string) => void;
}) {
  const partitions = snapshot.topology.partitions;
  return <details className="panel-more partition-capacity">
    <summary>Capacités par partition</summary>
    <label htmlFor="partition">Périmètre partagé avec la carte</label>
    <select id="partition" value={selected} onChange={e => onSelect(e.target.value)}>
      <option value="all">Toutes les partitions</option>
      {selected === '__access' && <option value="__access">Accès / hors partition</option>}
      {partitions.map(p => <option key={p.id} value={p.id}>
        {p.name} · {p.limitUnlimited ? 'illimité' : p.limitHours === null ? 'durée inconnue' : p.limitHours + ' h'}
        {p.isDefault ? ' · défaut' : ''}
      </option>)}
    </select>
    {selected === '__access' ? <p>Les serveurs d’accès sont hors capacité de calcul.</p> :
      <p>Chaque barre montre la part des CPU alloués sur les nœuds de la partition, tous jobs confondus.
        Un nœud partagé peut figurer dans plusieurs barres. Les capacités ne s’additionnent pas.</p>}
    {partitions.filter(p => selected === 'all' || p.id === selected).map(p => {
      const row = aggregate(snapshot, p.id);
      const waiting = waitingSummary(snapshot, p.id);
      return <section className="capacity-row" key={p.id} aria-label={p.name}>
        <div><strong>{p.name}</strong><span>{row.nodes} nœud{row.nodes > 1 ? 's' : ''} · {row.running} job{row.running > 1 ? 's' : ''} en cours</span></div>
        <div className="capacity-bar" aria-hidden="true">
          <i style={{width: (row.cpus ? row.allocated / row.cpus * 100 : 0) + '%'}}/>
        </div>
        <span>{row.allocated} / {row.cpus} CPU alloués</span>
        <StateCounts s={snapshot} partition={p.id}/>
        <button className="waiting-open" onClick={() => onWaiting(p.id)}
          aria-label={`Ouvrir l’attente de ${p.name} · ${waiting.jobs} jobs · ${waiting.users} comptes`}>
          Attente · {waiting.jobs} job{waiting.jobs > 1 ? 's' : ''} · {waiting.users} compte{waiting.users > 1 ? 's' : ''}
        </button>
      </section>;
    })}
  </details>;
}
