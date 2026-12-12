import {useEffect, useState, type ReactNode} from 'react';
import {jobDemo} from '../../../fixtures/scenarios/job-demo';
import type {Snapshot} from '../../../packages/contracts';
import {connect} from '../../../packages/connectors';
import {RECORDING_LIMIT, appendFrame, missingFrames} from '../../../packages/cluster-model/session';

type Comparison = {jobId: string; afterIndex: number};
type Position = {cursor: number | null; comparison: Comparison | null};
const direct: Position = {cursor: null, comparison: null};

export function useSessionReplay(profile: string, setStatus: (value: string) => void, active: boolean) {
  const [live, setLive] = useState<Snapshot | null>(null);
  const [recording, setRecording] = useState<Snapshot[]>([]);
  const [position, setPosition] = useState(direct);
  const [playing, setPlaying] = useState(false);
  const [demo, setDemo] = useState<(ReturnType<typeof jobDemo> & {saved: Position}) | null>(null);
  const frames = demo?.frames ?? recording;
  const {cursor, comparison} = position;
  const replaying = cursor !== null;
  const snapshot = replaying ? frames[cursor] ?? null : live;

  useEffect(() => {
    setLive(null);
    setRecording([]);
    setPosition(direct);
    setPlaying(false);
    setDemo(null);
  }, [profile]);

  // Visiting Slurm suspends the local simulator without replacing the saved session.
  useEffect(() => {
    if (!active) {
      setPlaying(false);
      return;
    }
    return connect(profile, setLive, setStatus);
  }, [active, profile, setStatus]);

  useEffect(() => {
    if (live && !replaying) setRecording(old => appendFrame(old, live));
  }, [live, replaying]);

  useEffect(() => {
    if (!playing || cursor === null) return;
    if (cursor >= frames.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => setPosition(old => ({...old, cursor: cursor + 1})), 1000);
    return () => clearTimeout(timer);
  }, [playing, cursor, frames.length]);

  function seek(index: number) {
    setPlaying(false);
    setPosition(old => ({...old, cursor: index}));
  }

  function compare(entry: Comparison) {
    setPlaying(false);
    setPosition({cursor: entry.afterIndex, comparison: entry});
  }

  function startDemo() {
    if (demo) return demo.job;
    const sample = jobDemo();
    setPlaying(false);
    setDemo({...sample, saved: position});
    setPosition({cursor: 0, comparison: {jobId: sample.job.id, afterIndex: 1}});
    return sample.job;
  }

  function resume() {
    setPlaying(false);
    setPosition(demo?.saved ?? direct);
    setDemo(null);
  }

  function togglePlay() {
    if (!playing && (cursor === null || cursor === frames.length - 1)) seek(0);
    setPlaying(!playing);
  }

  return {snapshot, live, frames, cursor, playing, replaying, seek, resume, togglePlay,
    comparison, compare, startDemo, demo: !!demo};
}

export type ReplaySession = ReturnType<typeof useSessionReplay>;
const time = (s: Snapshot) => new Date(s.clock.now).toLocaleTimeString('fr-FR', {timeZone:'UTC'});

export function SessionReplay({session, children, onResume}: {
  session: ReplaySession;
  children: ReactNode;
  onResume: () => void;
}) {
  const {frames, cursor, replaying, playing, snapshot, demo} = session;
  const index = cursor ?? frames.length - 1;
  const missing = index > 0 ? missingFrames(frames[index - 1], frames[index]) : 0;
  const gap = missing > 0 ? `Interruption depuis ${time(frames[index - 1])} UTC simulées · ${missing === 1 ? '1 relevé manquant' : missing + ' relevés manquants'}` : '';
  return <section className="session-replay" aria-label="Relecture de la simulation">
    <div className="replay-heading">
      <strong>{demo ? 'Démo t10 · scénario simple' : replaying ? 'Relecture · session simulée' : 'Session simulée'}</strong>
      <span>{snapshot ? `${time(snapshot)} UTC simulées` : 'En attente'}</span>
    </div>
    <div className="replay-controls">
      <button disabled={frames.length < 2} onClick={session.togglePlay}>{playing ? 'Pause' : 'Lire'}</button>
      <label htmlFor="session-position">Position enregistrée</label>
      <input id="session-position" type="range" min={0} max={Math.max(0,frames.length - 1)}
        value={Math.max(0,index)} disabled={frames.length < 2} onChange={e => session.seek(Number(e.target.value))}
        aria-valuetext={snapshot && frames.length ? `${index+1} sur ${frames.length} · ${time(snapshot)} UTC simulées ${gap}` : 'Aucun état'}/>
      <button disabled={!replaying} onClick={onResume}>{demo ? 'Quitter la démo' : 'Retour au direct'}</button>
    </div>
    {gap && <p className="journal-gap" role="status">{gap}</p>}
    <small>{demo ? 'Deux états simulés. Votre enregistrement reste séparé et en pause.' :
      `Relevés conservés dans cet onglet · ${frames.length} sur ${RECORDING_LIMIT}. La relecture suspend l’enregistrement.`}</small>
    {children}
  </section>;
}
