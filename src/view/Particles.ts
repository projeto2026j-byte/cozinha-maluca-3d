import * as THREE from 'three';

interface Puff {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  velocity: THREE.Vector3;
}

/** Tiny pooled smoke/spark system built from plain meshes (works on any renderer backend). */
export class Particles {
  private readonly puffs: Puff[] = [];
  private cursor = 0;

  constructor(scene: THREE.Scene, size = 40) {
    const geometry = new THREE.SphereGeometry(0.12, 8, 6);
    for (let i = 0; i < size; i++) {
      const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.visible = false;
      scene.add(mesh);
      this.puffs.push({
        mesh,
        material,
        life: 0,
        maxLife: 1,
        velocity: new THREE.Vector3(),
      });
    }
  }

  emit(position: THREE.Vector3, color: number, lifetime = 1.1): void {
    const puff = this.puffs[this.cursor];
    this.cursor = (this.cursor + 1) % this.puffs.length;
    puff.life = lifetime;
    puff.maxLife = lifetime;
    puff.material.color.setHex(color);
    puff.mesh.position.copy(position);
    puff.mesh.position.x += (Math.random() - 0.5) * 0.3;
    puff.mesh.position.z += (Math.random() - 0.5) * 0.3;
    puff.velocity.set(
      (Math.random() - 0.5) * 0.2,
      0.7 + Math.random() * 0.4,
      (Math.random() - 0.5) * 0.2,
    );
    puff.mesh.visible = true;
  }

  update(dt: number): void {
    for (const puff of this.puffs) {
      if (puff.life <= 0) continue;
      puff.life -= dt;
      if (puff.life <= 0) {
        puff.mesh.visible = false;
        continue;
      }
      const t = puff.life / puff.maxLife;
      puff.mesh.position.addScaledVector(puff.velocity, dt);
      puff.mesh.scale.setScalar(1.8 - t);
      puff.material.opacity = t * 0.55;
    }
  }
}
