import * as THREE from 'three';
import { Plate, Processor, type Held, type Item } from '../logic/cooking';
import type { Ingredient } from '../logic/recipes';
import { itemMesh, plateMesh } from './itemMeshes';
import type { Particles } from './Particles';
import type { ProcessorSpec } from './World';

const BAR_WIDTH = 0.9;

/** Small camera-facing progress bar. */
class ProgressBar {
  readonly group = new THREE.Group();
  private readonly fill: THREE.Mesh;
  private readonly fillMaterial = new THREE.MeshBasicMaterial({
    color: 0xf5b942,
    depthTest: false,
  });

  constructor() {
    const back = new THREE.Mesh(
      new THREE.PlaneGeometry(BAR_WIDTH + 0.08, 0.16),
      new THREE.MeshBasicMaterial({ color: 0x141c26, depthTest: false }),
    );
    this.fill = new THREE.Mesh(new THREE.PlaneGeometry(BAR_WIDTH, 0.1), this.fillMaterial);
    this.fill.position.z = 0.001;
    back.renderOrder = 10;
    this.fill.renderOrder = 11;
    this.group.add(back, this.fill);
    this.group.visible = false;
  }

  set(ratio: number, color: number): void {
    const clamped = Math.max(0.001, Math.min(1, ratio));
    this.fill.scale.x = clamped;
    this.fill.position.x = -(BAR_WIDTH * (1 - clamped)) / 2;
    this.fillMaterial.color.setHex(color);
  }
}

class ProcessorView {
  private readonly bar = new ProgressBar();
  private readonly holder = new THREE.Group();
  private shownKey = '';
  private smokeTimer = 0;

  constructor(
    scene: THREE.Scene,
    readonly spec: ProcessorSpec,
    readonly processor: Processor,
  ) {
    this.holder.position.copy(spec.position);
    this.holder.position.y -= 0.32;
    this.bar.group.position.copy(spec.position);
    this.bar.group.position.y += 0.8;
    scene.add(this.holder, this.bar.group);
  }

  update(dt: number, camera: THREE.Camera, particles: Particles): void {
    const item = this.processor.item;
    const key = item ? `${item.kind}:${item.state}` : '';
    if (key !== this.shownKey) {
      this.shownKey = key;
      this.holder.clear();
      if (item) this.holder.add(itemMesh(item));
    }

    this.bar.group.visible = item !== null && item.state !== 'burnt';
    if (item && item.state !== 'burnt') {
      const burning = item.state === 'ready' && this.processor.burnProgress > 0;
      this.bar.set(
        burning ? 1 - this.processor.burnProgress : this.processor.progress,
        item.state === 'raw' ? 0xf5b942 : this.processor.burnProgress > 0.6 ? 0xe5533d : 0x6fcf6f,
      );
      this.bar.group.quaternion.copy(camera.quaternion);
    }

    if (this.spec.kind === 'grill' && item && item.kind === 'patty') {
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = item.state === 'burnt' ? 0.12 : item.state === 'ready' ? 0.35 : 0.5;
        particles.emit(this.spec.position, item.state === 'burnt' ? 0x333333 : 0xdddddd);
      }
    }
  }
}

/** Dynamic visuals for processors (grills, boards) and the assembly plate. */
export class StationViews {
  private readonly processorViews: ProcessorView[];
  private readonly plateHolder = new THREE.Group();
  private plateKey = '';

  constructor(
    scene: THREE.Scene,
    specs: ProcessorSpec[],
    readonly processors: Processor[],
    assemblyPosition: THREE.Vector3,
    private readonly plate: Plate,
  ) {
    this.processorViews = specs.map((spec, i) => new ProcessorView(scene, spec, processors[i]));
    this.plateHolder.position.copy(assemblyPosition);
    scene.add(this.plateHolder);
  }

  update(dt: number, camera: THREE.Camera, particles: Particles): void {
    for (const view of this.processorViews) {
      view.processor.tick(dt);
      view.update(dt, camera, particles);
    }
    const key = this.plate.stack.join(',');
    if (key !== this.plateKey || this.plateHolder.children.length === 0) {
      this.plateKey = key;
      this.plateHolder.clear();
      this.plateHolder.add(plateMesh(this.plate.stack));
    }
  }
}

/** Visual for what the chef carries; attach to the player group. */
export class HeldView {
  readonly group = new THREE.Group();
  private key = '';

  constructor() {
    this.group.position.set(0, 1.25, -0.62);
  }

  update(held: Held): void {
    const key = !held
      ? ''
      : held.type === 'plate'
        ? `plate:${held.stack.join(',')}`
        : `${held.item.kind}:${held.item.state}`;
    if (key === this.key) return;
    this.key = key;
    this.group.clear();
    if (!held) return;
    const mesh =
      held.type === 'plate' ? plateMesh(held.stack as Ingredient[]) : itemMesh(held.item as Item);
    mesh.scale.setScalar(0.85);
    this.group.add(mesh);
  }
}
