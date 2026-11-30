import type {Snapshot} from '../contracts';
/** Presentation-only telemetry: never scheduler capacity or observed connections.
 * Snapshot time makes replay deterministic and stale snapshots freeze naturally. */
export function simulatedControl(s:Snapshot){
 const tick=Math.floor(Date.parse(s.clock.now)/5000);
 const accounts=12+Math.abs(tick%19);
 return {accounts,ssh:accounts+4+Math.abs(tick%13),cpu:18+Math.abs(tick%47),ram:28+Math.abs(tick%39)};
}
