import type {Snapshot} from '../../../packages/contracts';
import {installedResources,resourceReading,type ComputeNode,type CapacityRange} from '../../../packages/world/resources';

export function ResourceInspection({snapshot,node,kind,ranges,onChange}:{
  snapshot:Snapshot;node:ComputeNode;kind:string|null;ranges:Map<string,CapacityRange>;onChange:(kind:string|null)=>void;
}) {
  const items=installedResources(node);
  const item=items.find(r=>r.key===kind);
  const readings=resourceReading(snapshot,node.id);
  const reading=item?.key==='cpu'?readings.cpu:item?.key==='memory'?readings.memory:item?.key==='gpu'?readings.gpu:null;
  const range=item&&ranges.get(item.key);
  return <section className="resource-inspector">
    <label>Équipement de {node.name} <select value={item?.key??''} onChange={e=>onChange(e.target.value||null)}>
      <option value="">Bâtiment entier</option>{items.map(r=><option key={r.key} value={r.key}>{r.name} ({r.unit})</option>)}
    </select></label>
    {node.cpus>0&&(!kind||kind==='cpu')&&<p><strong>{readings.cpu.allocated} / {node.cpus} CPU alloués</strong> aux jobs
      {' · '}{(100*readings.cpu.allocated/node.cpus).toLocaleString('fr-FR',{maximumFractionDigits:1})} %
      {' · '}{node.cpus-readings.cpu.allocated} non alloués.
      {(node.status!=='ready'||node.responding===false)&&' Nœud indisponible pour de nouvelles allocations.'}
      {readings.cpu.reserved&&' Réservation associée.'}</p>}
    {item&&range&&<article><strong>{item.name} · {item.value.toLocaleString('fr-FR')} {item.unit}</strong>
      {kind==='cpu'&&<small>Couronne fixe · 2 CPU par dent ivoire, 8 par groupe de quatre.
        {node.cpus>128?' Le signe + indique une capacité supérieure à 128 CPU.':node.cpus%2===1?' La demi-dent finale représente 1 CPU.':''}</small>}
      {kind==='gpu'&&<p><strong>{readings.gpu.allocated} / {node.gpus} GPU alloués</strong> · {(100*readings.gpu.allocated/node.gpus).toLocaleString('fr-FR',{maximumFractionDigits:1})} %
        {readings.gpu.reserved?' · Réservation associée':''}{node.gpus>8?' · Cartes regroupées en 8 rangées':''}</p>}
      {reading&&kind!=='cpu'&&kind!=='gpu'&&<p>Allocation : {reading.allocated.toLocaleString('fr-FR')} {item.unit}{reading.reserved?' · Réservation associée':''}</p>}
      {kind==='storage'&&node.localStorage?<p>{node.localStorage.usedGiB===null?'Occupation inconnue':
        `${node.localStorage.usedGiB.toLocaleString('fr-FR')} Gio occupés sur ${node.localStorage.capacityGiB.toLocaleString('fr-FR')} Gio · ${(100*node.localStorage.usedGiB/node.localStorage.capacityGiB).toLocaleString('fr-FR',{maximumFractionDigits:1})} % · ${(node.localStorage.capacityGiB-node.localStorage.usedGiB).toLocaleString('fr-FR')} Gio libres`}</p>:<p>Utilisation : {kind==='cpu'&&readings.cpu.usage!==null?readings.cpu.usage+' %':kind==='memory'&&readings.memory.used!==null?readings.memory.used.toLocaleString('fr-FR')+' Gio':'mesure indisponible'}</p>}
      <small>Capacités installées sur ce cluster : {range.min.toLocaleString('fr-FR')} à {range.max.toLocaleString('fr-FR')} {item.unit} par nœud équipé.</small>
    </article>}
  </section>;
}
