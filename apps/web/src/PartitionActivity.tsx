import {useMemo} from 'react';
import type {Snapshot} from '../../../packages/contracts';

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
    <small>Sur les terrasses, les néons circulent plus vite quand le nombre de jobs en cours augmente. Une terrasse partagée cumule les partitions affichées.</small>
  </section>;
}
