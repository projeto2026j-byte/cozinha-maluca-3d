import * as THREE from 'three';

const cache = new Map<string, THREE.MeshStandardMaterial>();

/** Shared material per color/roughness pair, so scenes do not allocate one per mesh. */
export function material(color: number, roughness = 0.82): THREE.MeshStandardMaterial {
  const key = `${color}:${roughness}`;
  let found = cache.get(key);
  if (!found) {
    found = new THREE.MeshStandardMaterial({ color, roughness });
    cache.set(key, found);
  }
  return found;
}
