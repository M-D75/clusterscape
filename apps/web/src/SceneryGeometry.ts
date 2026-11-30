import {BufferGeometry, Color, Float32BufferAttribute} from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Bake static pieces into a single draw call, including their material colours.
export function paintedGeometry(parts: [BufferGeometry, string][]) {
  const geometries = parts.map(([part, tint]) => {
    const geometry = part.index ? part.toNonIndexed() : part;
    if (geometry !== part) part.dispose();
    geometry.deleteAttribute('uv');
    const colour = new Color(tint);
    const colours = new Float32Array(geometry.getAttribute('position').count * 3);
    for (let i = 0; i < colours.length; i += 3) colour.toArray(colours, i);
    geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
    return geometry;
  });
  const combined = mergeGeometries(geometries)!;
  geometries.forEach(geometry => geometry.dispose());
  return combined;
}
