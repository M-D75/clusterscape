import type {ReactNode} from 'react';

export function SourceHeader({source, onSwitch, children}: {
  source: 'simulation' | 'slurm';
  onSwitch: () => void;
  children: ReactNode;
}) {
  return <header className="source-header">
    <div className="brand">
      <span className="logo" aria-hidden="true"><i/><i/><i/></span>
      <div>ClusterScape<small>Observatoire de calcul</small></div>
    </div>
    <nav aria-label="Source des données" className="source-nav">
      {(['simulation', 'slurm'] as const).map(id => {
        const name = id === 'simulation' ? 'Simulation 3D' : 'Observatoire Slurm';
        return source === id
          ? <span key={id} tabIndex={-1} aria-current="page">{name}</span>
          : <button key={id} onClick={onSwitch}>{name}</button>;
      })}
    </nav>
    {children}
  </header>;
}
