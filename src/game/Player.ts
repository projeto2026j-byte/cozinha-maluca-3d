import * as THREE from 'three';
import type { Held } from '../logic/cooking';
import { HeldView } from '../view/StationViews';
import { material } from '../view/materials';
import type { Aabb } from '../view/World';

const RADIUS = 0.42;
const WALK_SPEED = 4.1;
const SPRINT_SPEED = 6.2;
const STAMINA_DRAIN = 0.35;
const STAMINA_REGEN = 0.25;
const STAMINA_RESUME = 0.25;
const BOUNDS = { x: 14.9, minZ: -11.8, maxZ: 11.8 };
const SENSITIVITY = { yaw: 0.0022, pitch: 0.0015 };

export interface PlayerStatus {
  moving: boolean;
  sprinting: boolean;
}

export class Player {
  readonly group = new THREE.Group();
  yaw = 0;
  pitch = -0.12;
  /** 0..1 sprint energy. */
  stamina = 1;
  private exhausted = false;
  private readonly heldView = new HeldView();
  private readonly legs: THREE.Mesh[] = [];
  private readonly arms: THREE.Mesh[] = [];
  private walkCycle = 0;

  constructor(scene: THREE.Scene, spawn: THREE.Vector3) {
    this.build();
    this.group.add(this.heldView.group);
    this.reset(spawn);
    scene.add(this.group);
  }

  reset(spawn: THREE.Vector3): void {
    this.group.position.copy(spawn);
    this.yaw = 0;
    this.pitch = -0.12;
    this.stamina = 1;
    this.exhausted = false;
    this.group.rotation.y = 0;
  }

  private build(): void {
    const part = (geometry: THREE.BufferGeometry, color: number, x: number, y: number, z = 0) => {
      const mesh = new THREE.Mesh(geometry, material(color));
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      this.group.add(mesh);
      return mesh;
    };
    part(new THREE.CapsuleGeometry(0.34, 0.58, 4, 8), 0xf2f0e7, 0, 1.15);
    part(new THREE.BoxGeometry(0.53, 0.62, 0.12), 0x3c8b85, 0, 1.08, -0.27);
    part(new THREE.SphereGeometry(0.31, 16, 12), 0xf0bd91, 0, 1.85);
    part(new THREE.CylinderGeometry(0.25, 0.28, 0.32, 12), 0xffffff, 0, 2.17);
    part(new THREE.SphereGeometry(0.25, 12, 8), 0xffffff, 0, 2.34);
    for (const x of [-0.11, 0.11])
      part(new THREE.SphereGeometry(0.035, 8, 8), 0x28323a, x, 1.88, -0.28);
    for (const side of [-1, 1]) {
      this.legs.push(
        part(new THREE.CapsuleGeometry(0.105, 0.48, 3, 6), 0x33465c, side * 0.18, 0.43),
      );
      const arm = part(new THREE.CapsuleGeometry(0.09, 0.42, 3, 6), 0xf0bd91, side * 0.42, 1.28);
      arm.rotation.z = side * 0.2;
      this.arms.push(arm);
    }
  }

  update(
    dt: number,
    keys: ReadonlySet<string>,
    mouseX: number,
    mouseY: number,
    colliders: readonly Aabb[],
    held: Held,
  ): PlayerStatus {
    this.yaw -= mouseX * SENSITIVITY.yaw;
    this.pitch = THREE.MathUtils.clamp(this.pitch - mouseY * SENSITIVITY.pitch, -0.42, 0.28);

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const dir = new THREE.Vector3();
    if (keys.has('KeyW') || keys.has('ArrowUp')) dir.add(forward);
    if (keys.has('KeyS') || keys.has('ArrowDown')) dir.sub(forward);
    if (keys.has('KeyD') || keys.has('ArrowRight')) dir.add(right);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) dir.sub(right);
    const moving = dir.lengthSq() > 0;
    if (moving) dir.normalize();

    const wantsSprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (this.exhausted && this.stamina > STAMINA_RESUME) this.exhausted = false;
    const sprinting = moving && wantsSprint && !this.exhausted;
    if (sprinting) {
      this.stamina = Math.max(0, this.stamina - STAMINA_DRAIN * dt);
      if (this.stamina === 0) this.exhausted = true;
    } else {
      this.stamina = Math.min(1, this.stamina + STAMINA_REGEN * dt);
    }

    const speed = sprinting ? SPRINT_SPEED : WALK_SPEED;
    const position = this.group.position;
    position.x += dir.x * speed * dt;
    position.z += dir.z * speed * dt;
    position.x = THREE.MathUtils.clamp(position.x, -BOUNDS.x, BOUNDS.x);
    position.z = THREE.MathUtils.clamp(position.z, BOUNDS.minZ, BOUNDS.maxZ);
    this.resolveCollisions(colliders);

    this.animate(dt, moving, speed);
    this.heldView.update(held);
    return { moving, sprinting };
  }

  /** Circle-vs-box push-out; sliding along walls falls out of it naturally. */
  private resolveCollisions(colliders: readonly Aabb[]): void {
    const position = this.group.position;
    for (const box of colliders) {
      const nearestX = THREE.MathUtils.clamp(position.x, box.minX, box.maxX);
      const nearestZ = THREE.MathUtils.clamp(position.z, box.minZ, box.maxZ);
      const dx = position.x - nearestX;
      const dz = position.z - nearestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq >= RADIUS * RADIUS) continue;

      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        position.x += (dx / dist) * (RADIUS - dist);
        position.z += (dz / dist) * (RADIUS - dist);
      } else {
        // Centre is inside the box: leave through the closest face.
        const exits = [
          { d: position.x - box.minX, x: box.minX - RADIUS, z: position.z },
          { d: box.maxX - position.x, x: box.maxX + RADIUS, z: position.z },
          { d: position.z - box.minZ, x: position.x, z: box.minZ - RADIUS },
          { d: box.maxZ - position.z, x: position.x, z: box.maxZ + RADIUS },
        ].sort((a, b) => a.d - b.d)[0];
        position.x = exits.x;
        position.z = exits.z;
      }
    }
  }

  private animate(dt: number, moving: boolean, speed: number): void {
    // Body turns smoothly towards the camera heading, along the shortest arc.
    const diff = Math.atan2(
      Math.sin(this.yaw - this.group.rotation.y),
      Math.cos(this.yaw - this.group.rotation.y),
    );
    this.group.rotation.y += diff * (1 - Math.exp(-14 * dt));

    if (moving) {
      this.walkCycle += dt * speed * 2.8;
      const swing = Math.sin(this.walkCycle);
      this.legs[0].rotation.x = swing * 0.65;
      this.legs[1].rotation.x = -swing * 0.65;
      this.arms[0].rotation.x = -swing * 0.45;
      this.arms[1].rotation.x = swing * 0.45;
    } else {
      for (const limb of [...this.legs, ...this.arms]) {
        limb.rotation.x = THREE.MathUtils.damp(limb.rotation.x, 0, 8, dt);
      }
    }
  }
}
