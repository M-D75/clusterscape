import type {Snapshot} from '../../../packages/contracts';
import {countNodeStates,nodeStates,type NodeState} from '../../../packages/cluster-model/node-states';
export const statePresentation:Record<NodeState,{symbol:string;label:string}>={free:{symbol:'○',label:'Libre'},partial:{symbol:'◐',label:'Partiellement alloué'},allocated:{symbol:'■',label:'Alloué'},maintenance:{symbol:'×',label:'Maintenance'},invalid:{symbol:'!',label:'Invalide'},down:{symbol:'↓',label:'Down / non répondant'},unknown:{symbol:'?',label:'État inconnu'}};
export function stateSummary(s:Snapshot,partition:string){const a=countNodeStates(s,partition);return`${a.total} nœuds · `+nodeStates.map(k=>`${a.counts[k]} ${statePresentation[k].label.toLowerCase()}`).join(' · ');}
export function StateCounts({s, partition}: {s: Snapshot; partition: string}) {
  const {counts} = countNodeStates(s, partition);
  return <ul className="partition-states" aria-label="États des nœuds">
    {nodeStates.filter(k => counts[k] > 0).map(k =>
      <li key={k} className={'state-' + k}>
        <span aria-hidden="true">{statePresentation[k].symbol}</span> {statePresentation[k].label} · {counts[k]}
      </li>)}
  </ul>;
}
export function StateLegend(){return <div className="state-legend"><b>États courants</b>{nodeStates.map(k=><span key={k} className={'state-'+k}>{statePresentation[k].symbol} {statePresentation[k].label}</span>)}<small>Alloué = allocation CPU complète, pas une saturation mesurée. Les états absents sont masqués. Les libellés figurent dans Capacités par partition.</small></div>;}
