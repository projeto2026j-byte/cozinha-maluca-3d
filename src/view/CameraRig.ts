import * as THREE from 'three';

const DISTANCE = 5.4;
const LOOK_HEIGHT = 1.45;

/** Third-person orbit camera driven by yaw/pitch, pushed in by walls and counters. */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.1, 100);
  private readonly raycaster = new THREE.Raycaster();
  private readonly target = new THREE.Vector3();
  private readonly desired = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();

  resize(): void {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  update(
    dt: number,
    playerPosition: THREE.Vector3,
    yaw: number,
    pitch: number,
    occluders: THREE.Object3D[],
    snap = false,
  ): void {
    this.target.copy(playerPosition);
    this.target.y += LOOK_HEIGHT;

    const flat = Math.cos(pitch);
    this.desired.set(
      this.target.x + Math.sin(yaw) * flat * DISTANCE,
      THREE.MathUtils.clamp(this.target.y - Math.sin(pitch) * DISTANCE + 0.9, 0.6, 3.6),
      this.target.z + Math.cos(yaw) * flat * DISTANCE,
    );

    // Pull the camera in front of anything that would hide the chef.
    this.direction.subVectors(this.desired, this.target);
    const length = this.direction.length();
    this.direction.divideScalar(length);
    this.raycaster.set(this.target, this.direction);
    this.raycaster.far = length;
    const hit = this.raycaster.intersectObjects(occluders, false)[0];
    if (hit)
      this.desired
        .copy(this.target)
        .addScaledVector(this.direction, Math.max(0.8, hit.distance - 0.35));

    const k = snap ? 1 : 1 - Math.exp(-(hit ? 24 : 9) * dt);
    this.camera.position.lerp(this.desired, k);

    this.look.set(
      this.target.x - Math.sin(yaw) * 2.2,
      this.target.y + 0.2,
      this.target.z - Math.cos(yaw) * 2.2,
    );
    this.camera.lookAt(this.look);
  }
}
