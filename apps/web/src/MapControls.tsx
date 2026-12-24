import {resourceTitles,type MapMetric} from '../../../packages/world/partition-resources';
import {useEffect, useId, useState} from 'react';
import type {Snapshot} from '../../../packages/contracts';
import type {aggregate} from '../../../packages/cluster-model';
import type {CapacityRange} from '../../../packages/world/resources';
import type {DroneMode} from '../../../packages/world/drones';
import type {ReplaySession} from './SessionReplay';

const symbols = {
  search: <><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></>,
  settings: <><path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/></>,
  pause: <path strokeWidth="4" d="M8 5v14m8-14v14"/>,
  resume: <path d="m6 4 12 8-12 8Z" fill="currentColor"/>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.5"/></>,
};

function Icon({name}: {name: keyof typeof symbols}) {
  return <svg className="menu-icon" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
    aria-hidden="true" focusable="false">{symbols[name]}</svg>;
}

export function SimulationStatus({session, status, stale}: {
  session: ReplaySession; status: string; stale: boolean;
}) {
  const {snapshot, demo, cursor, replaying, playing} = session;
  const mode = demo ? 'Démo t10 · ' + ((cursor ?? 0) + 1) + '/2'
    : replaying ? (playing ? 'Relecture en cours' : 'Relecture en pause')
    : stale ? 'Données périmées' : status;
  const warning = !replaying && (!snapshot || stale || status !== 'En direct');
  return <div className={'connection' + (warning ? ' warning' : replaying ? ' replaying' : '')}>
    <strong role="status"><i aria-hidden="true"/>{mode}</strong>
    <small>{!snapshot ? 'Attente du simulateur' : replaying
      ? new Date(snapshot.clock.now).toLocaleTimeString('fr-FR', {timeZone: 'UTC'}) + ' UTC simulées'
      : 'Relevé ' + snapshot.sequence + ' · ' + new Date(snapshot.observedAt).toLocaleTimeString('fr-FR')}</small>
  </div>;
}

export function SimulationActions({profile, onProfile, session, onJobs, onDemo, onResume}: {
  profile: string; onProfile: (value: string) => void; session: ReplaySession;
  onJobs: () => void; onDemo: () => void; onResume: () => void;
}) {
  const {demo, replaying, frames, snapshot} = session;
  return <div className="map-heading">
    <div className="profile-picker">
      <h1 className="sr-only">{snapshot?.cluster.name ?? 'Simulation du cluster'}</h1>
      <label className="eyebrow" htmlFor="simulation-profile">Configuration</label>
      <select id="simulation-profile" value={demo ? 'slurm30' : profile}
        disabled={demo} onChange={e => onProfile(e.target.value)}>
        <option value="lively">Profil fourni · activité vivante</option>
        <option value="slurm30">Profil fourni · scénario simple</option>
        <option value="atlas">Atlas · 12 nœuds</option>
        <option value="aurora">Aurore · 4 nœuds</option>
      </select>
    </div>
    <div className="map-playback">
      <button id="open-jobs" onClick={onJobs} aria-controls="details-panel"><Icon name="search"/>Mes jobs</button>
      <button id="job-demo" onClick={onDemo}>{demo ? 'Fiche t10' : <>Démo t10<span> · avant / après</span></>}</button>
      <button id="freeze" disabled={!frames.length}
        onClick={() => replaying ? onResume() : session.seek(frames.length - 1)}>
        {!demo && <Icon name={replaying ? 'resume' : 'pause'}/>}
        {demo ? 'Quitter la démo' : replaying ? 'Retour au direct' : 'Figer l’état'}
      </button>
    </div>
  </div>;
}

const definitions = {
  accounts: 'Chaque compte avec un job en cours dans le périmètre est compté une seule fois.',
  cpu: 'Sur les nœuds du périmètre, toutes partitions confondues. Le total indique la capacité.',
};

export function ScopeLegend() {
  return <div><b>Périmètre des indicateurs</b> La carte et ses chiffres suivent la partition choisie.
    {' '}Comptes en calcul · {definitions.accounts} CPU alloués · {definitions.cpu}
    {' '}Le choix du compte ne filtre ni ces chiffres ni le journal.
    {' '}La recherche couvre toujours le cluster entier.</div>;
}

// The same definitions remain available in « Lire le paysage ».
type Measure = keyof typeof definitions;

export function Telemetry({summary, accounts}: {
  summary: ReturnType<typeof aggregate> | null; accounts: number;
}) {
  const id = useId();
  const [hint, setHint] = useState<{measure: Measure; pinned: boolean} | null>(null);
  useEffect(() => {
    if (!hint) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.isComposing) return;
      event.preventDefault();
      setHint(null);
    }
    function outside(event: PointerEvent) {
      if (!(event.target instanceof Element && event.target.closest('.measure-help'))) setHint(null);
    }
    window.addEventListener('keydown', dismiss, true);
    window.addEventListener('pointerdown', outside);
    return () => {
      window.removeEventListener('keydown', dismiss, true);
      window.removeEventListener('pointerdown', outside);
    };
  }, [hint]);

  function measureHelp(measure: Measure, name: string) {
    const open = hint?.measure === measure;
    const show = () => setHint({measure, pinned: false});
    return <span className="measure-help"
      onPointerEnter={e => { if (!open && e.pointerType === 'mouse') show(); }}
      onPointerLeave={e => {
        if (open && !hint.pinned && !e.currentTarget.matches(':focus-within')) setHint(null);
      }}
      onBlur={() => { if (open) setHint(null); }}>
      <button type="button" aria-label={'Périmètre · ' + name} aria-describedby={id + measure}
        onFocus={show} onClick={() => setHint(open && hint.pinned ? null : {measure, pinned: true})}>
        <Icon name="info"/>
      </button>
      <span role="tooltip" id={id + measure} hidden={!open}>{definitions[measure]}</span>
    </span>;
  }
  return <section className="telemetry" aria-label="Indicateurs du périmètre">
    <div><span>Jobs en cours</span><b>{summary?.running ?? '—'}</b></div>
    <div><span>En attente</span><b>{summary?.queued ?? '—'}</b></div>
    <div><span>Comptes en calcul{measureHelp('accounts', 'comptes en calcul')}</span>
      <b>{summary ? accounts : '—'}</b></div>
    <div><span>CPU alloués{measureHelp('cpu', 'CPU alloués')}</span>
      <b>{summary?.allocated ?? '—'} <small>/ {summary?.cpus ?? '—'}</small></b></div>
  </section>;
}

export function MapToolbar({metric,onMetric,snapshot, partition, level, onPartition, onLevel, expanded, onDisplay}: {
  metric:MapMetric;onMetric:(value:MapMetric)=>void; snapshot: Snapshot | null; partition: string; level: number;
  onPartition: (value: string) => void; onLevel: (value: number) => void;
  expanded: boolean; onDisplay: () => void;
}) {
  return <div className="map-toolbar">
    <div className="map-scope">
      <label htmlFor="map-partition">Périmètre</label>
      <select id="map-partition" value={partition} disabled={!snapshot} onChange={e => onPartition(e.target.value)}>
        <option value="all">Cluster entier</option>
        {partition === '__access' && <option value="__access">Accès / hors partition</option>}
        {snapshot?.topology.partitions.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </div>
    <div className="map-scope"><label htmlFor="map-metric">Socles</label>
      <select id="map-metric" value={metric} disabled={!snapshot} onChange={e=>onMetric(e.target.value as MapMetric)}>
        {Object.entries(resourceTitles).map(([id,title])=><option key={id} value={id}>{title}</option>)}
        <option value="duration">Durée maximale</option>
      </select>
    </div>
    <div className="view-controls" role="group" aria-labelledby="camera-label">
      <span id="camera-label">Cadrage</span>
      {['Global', 'Partition', 'Nœuds'].map((name, i) =>
        <button key={name} aria-pressed={level === i} disabled={!snapshot} onClick={() => onLevel(i)}>{name}</button>)}
    </div>
    <button id="display-toggle" onClick={onDisplay} aria-controls="map-settings" aria-expanded={expanded}>
      <Icon name="settings"/>Affichage
    </button>
  </div>;
}

export function DisplayOptions({snapshot, ranges, user, onUser, highlight, onHighlight, droneMode, onDrones,
  landscaping, onLandscape, detailed, onQuality, onClose}: {
  snapshot: Snapshot | null; ranges: Map<string, CapacityRange>;
  user: string; onUser: (value: string) => void; highlight: string; onHighlight: (value: string) => void;
  droneMode: DroneMode; onDrones: (value: DroneMode) => void; landscaping: boolean; onLandscape: (value: boolean) => void;
  detailed: boolean; onQuality: (value: boolean) => void; onClose: () => void;
}) {
  return <>
    <div className="panel-heading">
      <h2 tabIndex={-1} id="display-heading">Affichage</h2>
      <button onClick={onClose}>Fermer</button>
    </div>
    <fieldset>
      <legend>Repères sur la carte</legend>
      <label htmlFor="map-account">Compte observé</label>
      <select id="map-account" value={user} disabled={!snapshot} aria-describedby="account-scope"
        onChange={e => onUser(e.target.value)}>
        <option value="">Tous les comptes</option>
        {snapshot?.topology.users.map(id => <option key={id} value={id}>{id}</option>)}
      </select>
      <small id="account-scope">Compte partagé avec « Mes jobs ». Les indicateurs et le journal gardent tous les comptes.</small>
      <label htmlFor="resource-highlight">Mettre en évidence</label>
      <select id="resource-highlight" value={ranges.has(highlight) ? highlight : ''} disabled={!snapshot}
        onChange={e => onHighlight(e.target.value)}>
        <option value="">Toutes les ressources</option>
        {[...ranges].map(([key, r]) => <option key={key} value={key}>{r.name} ({r.unit})</option>)}
      </select>
    </fieldset>
    <fieldset>
      <legend>Paysage</legend>
      <label htmlFor="drone-mode">Drones</label>
      <select id="drone-mode" value={droneMode} onChange={e => onDrones(e.target.value as DroneMode)}>
        <option value="auto">Selon le zoom</option>
        <option value="always">À tous les niveaux</option>
        <option value="off">Masqués</option>
      </select>
      <label htmlFor="map-quality">Qualité graphique</label>
      <select id="map-quality" value={detailed ? 'detailed' : 'eco'} onChange={e => onQuality(e.target.value === 'detailed')}>
        <option value="eco">Économique</option><option value="detailed">Détaillée</option>
      </select>
      <label className="map-decor"><input type="checkbox" checked={landscaping}
        onChange={e => onLandscape(e.target.checked)}/> Décor paysager</label>
    </fieldset>
    <button className="map-return" onClick={onClose}>Retour à la carte</button>
  </>;
}
