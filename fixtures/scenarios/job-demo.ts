import {validate} from '../../packages/contracts';
import {source30} from './source30';

/** Two adjacent observations of the supplied scenario, outside any producer session. */
export function jobDemo() {
  const frames = [19, 20].map(sequence => {
    const snapshot = source30(sequence, 'demo-t10');
    return validate({...snapshot, observedAt: snapshot.clock.now});
  });
  const job = frames[0].state.jobs.find(job => job.id === 't10')!;
  return {job, frames};
}
