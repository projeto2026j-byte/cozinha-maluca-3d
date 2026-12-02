import * as THREE from 'three';
import type { ProcessorKind } from '../logic/cooking';
import type { Target } from '../logic/interaction';
import { INGREDIENTS, type Ingredient } from '../logic/recipes';
import { createItem } from '../logic/cooking';
import { itemMesh } from './itemMeshes';
import { material } from './materials';

export interface Aabb {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface Interactable {
  target: Target;
  /** Point the aim ray is measured against. */
  position: THREE.Vector3;
}

export interface SeatSpec {
  id: number;
  table: number;
  /** Where the customer sits, facing -Z towards the table. */
  position: THREE.Vector3;
  /** Walking route from the entrance to the chair. */
  path: THREE.Vector3[];
}

export interface ProcessorSpec {
  kind: ProcessorKind;
  position: THREE.Vector3;
}

const COUNTER_TOP = 1.36;
const CRATE_XS = [-8, -6, -4, -2];
const CRATE_ORDER: Ingredient[] = ['bun', 'patty', 'cheese', 'lettuce'];

export class GameWorld {
  readonly scene = new THREE.Scene();
  readonly colliders: Aabb[] = [];
  /** Meshes the camera must not clip through. */
  readonly occluders: THREE.Object3D[] = [];
  readonly interactables: Interactable[] = [];
  readonly processors: ProcessorSpec[] = [];
  readonly seats: SeatSpec[] = [];
  readonly assemblyPosition = new THREE.Vector3(5, COUNTER_TOP, -7.7);
  readonly trashPosition = new THREE.Vector3(-10.6, 0, -5.5);
  readonly entrance = new THREE.Vector3(6.6, 0, 13.5);
  readonly spawn = new THREE.Vector3(0, 0, 3);

  constructor() {
    this.scene.background = new THREE.Color(0x9cc8d7);
    this.scene.fog = new THREE.Fog(0x9cc8d7, 18, 42);
    this.addLights();
    this.build();
  }

  private addLights(): void {
    this.scene.add(new THREE.HemisphereLight(0xe5f6ff, 0x80664b, 2.05));
    const sun = new THREE.DirectionalLight(0xffedce, 3.0);
    sun.position.set(-7, 13, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19 });
    sun.shadow.bias = -0.00025;
    this.scene.add(sun);
  }

  private box(
    sx: number,
    sy: number,
    sz: number,
    x: number,
    y: number,
    z: number,
    color: number,
    options: { collide?: boolean; margin?: number; occlude?: boolean } = {},
  ): THREE.Mesh {
    const { collide = true, margin = 0.12, occlude = false } = options;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material(color));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    if (collide) {
      this.colliders.push({
        minX: x - sx / 2 - margin,
        maxX: x + sx / 2 + margin,
        minZ: z - sz / 2 - margin,
        maxZ: z + sz / 2 + margin,
      });
    }
    if (occlude) this.occluders.push(mesh);
    return mesh;
  }

  /** Solid counter: body that collides plus a lighter top slab. */
  private counter(x: number, z: number, width: number, depth: number, topColor: number): void {
    this.box(width, 1.2, depth, x, 0.62, z, 0x9b6044, { occlude: true });
    this.box(width + 0.15, 0.16, depth + 0.12, x, 1.28, z, topColor, { collide: false });
  }

  private build(): void {
    this.buildShell();
    this.buildKitchen();
    this.buildDining();
    this.buildDecor();
  }

  private buildShell(): void {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(32, 26), material(0xe8d9bc));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.04;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const tiles = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.95, 0.025, 1.95),
      material(0xd9c7a8),
      16 * 13,
    );
    const dummy = new THREE.Object3D();
    let count = 0;
    for (let x = -15; x < 16; x += 2) {
      for (let z = -12; z < 13; z += 2) {
        dummy.position.set(x, -0.02, z);
        dummy.updateMatrix();
        tiles.setMatrixAt(count++, dummy.matrix);
      }
    }
    tiles.count = count;
    tiles.receiveShadow = true;
    this.scene.add(tiles);

    const wall = { margin: 0, occlude: true };
    this.box(32, 4, 0.5, 0, 2, -13, 0x79aeb2, wall);
    this.box(0.5, 4, 26, -16, 2, 0, 0x86b9b5, wall);
    this.box(0.5, 4, 26, 16, 2, 0, 0x86b9b5, wall);
    const trim = { collide: false };
    this.box(5, 0.18, 0.25, -8, 1.35, -12.65, 0xf3e8d1, trim);
    this.box(5, 0.12, 0.25, -8, 2.4, -12.65, 0xf7f0df, trim);
    for (let i = 0; i < 3; i++)
      this.box(0.1, 1.25, 0.15, -9.7 + i * 1.7, 2.05, -12.55, 0xf7f0df, trim);
  }

  private buildKitchen(): void {
    // A: ingredient crates. C: grills and cutting boards. Service counter: plate assembly.
    this.counter(-5, -5.5, 8, 1.6, 0xf0d9b5);
    this.counter(-5, -0.5, 8, 1.6, 0xf0d9b5);
    this.counter(5, -7.7, 7, 1.5, 0xf3d8ad);

    CRATE_ORDER.forEach((ingredient, i) => {
      const x = CRATE_XS[i];
      this.box(0.95, 0.34, 0.95, x, COUNTER_TOP + 0.17, -5.5, 0x8a5a3c, { collide: false });
      const food = itemMesh(createItem(ingredient));
      food.position.set(x, COUNTER_TOP + 0.34, -5.5);
      food.scale.setScalar(1.15);
      this.scene.add(food);
      this.interactables.push({
        target: { type: 'crate', ingredient },
        position: new THREE.Vector3(x, 1.8, -5.5),
      });
      this.addLabel(INGREDIENTS[ingredient].emoji, x, 2.55, -5.5);
    });

    const stations: [ProcessorKind, number][] = [
      ['grill', -8],
      ['grill', -6.4],
      ['board', -4],
      ['board', -2.4],
    ];
    stations.forEach(([kind, x], index) => {
      const base =
        kind === 'grill'
          ? this.box(1.2, 0.16, 0.95, x, COUNTER_TOP + 0.08, -0.5, 0x2c3238, { collide: false })
          : this.box(1.2, 0.1, 0.95, x, COUNTER_TOP + 0.05, -0.5, 0xe9cf9f, { collide: false });
      base.name = kind;
      const position = new THREE.Vector3(x, COUNTER_TOP + 0.4, -0.5);
      this.processors.push({ kind, position });
      this.interactables.push({ target: { type: 'processor', index }, position });
      this.addLabel(kind === 'grill' ? '🔥' : '🔪', x, 2.45, -0.5);
    });

    this.interactables.push({
      target: { type: 'assembly' },
      position: new THREE.Vector3(5, 1.7, -7.7),
    });
    this.addLabel('🍽️', 5, 2.55, -7.7);

    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.32, 0.85, 14), material(0x4a5560));
    bin.position.set(this.trashPosition.x, 0.43, this.trashPosition.z);
    bin.castShadow = true;
    this.scene.add(bin);
    this.colliders.push({
      minX: this.trashPosition.x - 0.5,
      maxX: this.trashPosition.x + 0.5,
      minZ: this.trashPosition.z - 0.5,
      maxZ: this.trashPosition.z + 0.5,
    });
    this.interactables.push({
      target: { type: 'trash' },
      position: new THREE.Vector3(this.trashPosition.x, 1, this.trashPosition.z),
    });
    this.addLabel('🗑️', this.trashPosition.x, 1.7, this.trashPosition.z);

    this.box(1.6, 2.7, 1.5, -13, 1.35, -8, 0xdce4e5, { occlude: true });
    this.box(0.08, 0.8, 0.08, -12.35, 1.35, -7.2, 0x7b8d91, { collide: false });
    this.box(1.8, 1.5, 1.5, -13, 0.75, -3, 0x414b55, { occlude: true });
    this.box(1.25, 0.72, 0.06, -13, 0.72, -2.22, 0x202b35, { collide: false });
  }

  private buildDining(): void {
    const chairXs = [0.35, 1.65];
    for (let table = 0; table < 3; table++) {
      const z = -1 + table * 4.1;
      const x = 8.2;
      for (const [dx, dz] of [
        [0, 0],
        [2, 0],
        [0, 1.3],
        [2, 1.3],
      ]) {
        this.box(0.18, 0.9, 0.18, x + dx, 0.45, z + dz, 0x855239, { collide: false });
      }
      this.box(2.35, 0.18, 1.7, x + 1, 1, z + 0.65, 0xf0c77f, { margin: 0.2 });
      chairXs.forEach((dx, side) => {
        this.box(0.8, 0.9, 0.22, x + dx, 0.48, z + 2, 0x5e8f84);
        const chairX = x + dx;
        const sitZ = z + 1.72;
        const rowZ = z + 2.45;
        const id = table * 2 + side;
        this.seats.push({
          id,
          table,
          position: new THREE.Vector3(chairX, 0, sitZ),
          path: [
            this.entrance.clone(),
            new THREE.Vector3(this.entrance.x, 0, rowZ),
            new THREE.Vector3(chairX, 0, rowZ),
            new THREE.Vector3(chairX, 0, sitZ),
          ],
        });
        this.interactables.push({
          target: { type: 'seat', seatId: id },
          position: new THREE.Vector3(chairX, 1.3, sitZ),
        });
      });
    }
  }

  private buildDecor(): void {
    this.box(4, 0.16, 0.7, -12, 2.3, -11, 0x956747, { collide: false });
    [0xd76b53, 0x73a9a0, 0xe5bd63, 0x9b83bd].forEach((color, i) => {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.5, 12), material(color));
      jar.position.set(-13.4 + i * 0.9, 2.65, -11);
      jar.castShadow = true;
      this.scene.add(jar);
    });
    for (const [x, z] of [
      [-7, -2],
      [2, -2],
      [10, -4],
      [-7, -10],
      [7, -10],
    ]) {
      const lamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 0.12, 12),
        material(0xffe2a0),
      );
      lamp.position.set(x, 3.55, z);
      this.scene.add(lamp);
    }
    for (let z = -10; z < 11; z += 6) {
      this.box(31, 0.18, 0.18, 0, 3.85, z, 0x6b8c89, { collide: false });
    }
    this.box(3, 0.9, 0.16, 5, 2.7, -12.55, 0x294c4b, { collide: false });
    this.addLabel('🍔 COZINHA MALUCA', 5, 2.7, -12.4, 3);
  }

  /** Floating emoji/text sign, drawn once to a canvas texture. */
  private addLabel(text: string, x: number, y: number, z: number, width = 0.7): void {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.font = '700 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, 128, 64, 240);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
    sprite.position.set(x, y, z);
    sprite.scale.set(width, width / 2, 1);
    this.scene.add(sprite);
  }
}
