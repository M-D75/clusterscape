import {useMemo, useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {InstancedMesh, Object3D, OctahedronGeometry, TorusGeometry} from 'three';
import type {droneFlights} from '../../../packages/world/drones';
import {paintedGeometry} from './SceneryGeometry';

const hull = paintedGeometry([
  [new OctahedronGeometry(.21).scale(1,.66,1.3), '#d5fff2'],
  ...[-1,1].map(side => [
    new TorusGeometry(.15,.035,4,10).rotateX(-Math.PI/2).translate(side*.24,.045,0), '#85e6cd'
  ] as [TorusGeometry, string])
]);

export function PartitionDrones({flights, paused}: {flights: ReturnType<typeof droneFlights>; paused: boolean}) {
  const fleet = useRef<InstancedMesh>(null);
  const elapsed = useRef(0);
  const transform = useMemo(() => new Object3D(), []);
  useFrame((_, delta) => {
    if (!fleet.current) return;
    if (!paused) elapsed.current += Math.min(delta, .1);
    flights.forEach(({position, seed}, index) => {
      const angle = seed / 2**32 * Math.PI * 2 + elapsed.current * (.26 + (seed % 19) / 100);
      const radius = .72 + ((seed >>> 8) % 90) / 100;
      transform.position.set(position[0] + Math.cos(angle)*radius, position[1]+2.05 + ((seed >>> 16) % 75)/100 + .12*Math.sin(angle*2), position[2] + Math.sin(angle)*radius);
      transform.rotation.y = -angle;
      transform.updateMatrix();
      fleet.current!.setMatrixAt(index, transform.matrix);
    });
    fleet.current.instanceMatrix.needsUpdate = true;
  });
  if (!flights.length) return null;
  return <instancedMesh ref={fleet} args={[hull, undefined, flights.length]} frustumCulled={false} raycast={()=>{}}>
    <meshStandardMaterial vertexColors roughness={.65}/>
  </instancedMesh>;
}
