import * as THREE from 'three';
import type { Item } from '../logic/cooking';
import { INGREDIENTS, type Ingredient } from '../logic/recipes';
import { material } from './materials';

const geometry = {
  dome: new THREE.SphereGeometry(0.3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  bunBottom: new THREE.CylinderGeometry(0.3, 0.28, 0.1, 16),
  patty: new THREE.CylinderGeometry(0.28, 0.28, 0.1, 16),
  slice: new THREE.BoxGeometry(0.56, 0.035, 0.56),
  block: new THREE.BoxGeometry(0.42, 0.3, 0.42),
  leaf: new THREE.SphereGeometry(0.3, 12, 6),
  head: new THREE.SphereGeometry(0.26, 12, 8),
  plate: new THREE.CylinderGeometry(0.46, 0.4, 0.05, 20),
};

const COLORS = {
  bun: 0xd99a4c,
  bunTop: 0xe8b96b,
  rawPatty: 0xc9706a,
  cookedPatty: 0x7a3f2c,
  burnt: 0x1d1a19,
  cheese: 0xf4c84f,
  lettuce: 0x78b95f,
  plate: 0xf7f2e6,
};

function shadowed<T extends THREE.Mesh>(mesh: T): T {
  mesh.castShadow = true;
  return mesh;
}

export interface Layer {
  mesh: THREE.Object3D;
  /** Height this layer adds to the stack. */
  height: number;
  /** Mesh origin sits at its vertical center (true) or at its base (false). */
  centered: boolean;
}

/** One layer of a built burger. `lid` selects the domed top bun over the flat one. */
export function layerMesh(kind: Ingredient, lid: boolean): Layer {
  switch (kind) {
    case 'bun':
      return lid
        ? {
            mesh: shadowed(new THREE.Mesh(geometry.dome, material(COLORS.bunTop))),
            height: 0.22,
            centered: false,
          }
        : {
            mesh: shadowed(new THREE.Mesh(geometry.bunBottom, material(COLORS.bun))),
            height: 0.1,
            centered: true,
          };
    case 'patty':
      return {
        mesh: shadowed(new THREE.Mesh(geometry.patty, material(COLORS.cookedPatty))),
        height: 0.1,
        centered: true,
      };
    case 'cheese': {
      const mesh = shadowed(new THREE.Mesh(geometry.slice, material(COLORS.cheese)));
      mesh.rotation.y = Math.PI / 4;
      return { mesh, height: 0.04, centered: true };
    }
    case 'lettuce': {
      const mesh = shadowed(new THREE.Mesh(geometry.leaf, material(COLORS.lettuce)));
      mesh.scale.set(1, 0.18, 1);
      return { mesh, height: 0.06, centered: true };
    }
  }
}

/** A plate with its stacked layers. Origin is the plate bottom. */
export function plateMesh(stack: readonly Ingredient[]): THREE.Group {
  const group = new THREE.Group();
  const plate = shadowed(new THREE.Mesh(geometry.plate, material(COLORS.plate, 0.4)));
  plate.position.y = 0.025;
  group.add(plate);
  let y = 0.05;
  const lastBun = stack.lastIndexOf('bun');
  stack.forEach((kind, index) => {
    const lid = kind === 'bun' && index === lastBun && index !== 0;
    const layer = layerMesh(kind, lid);
    layer.mesh.position.y = y + (layer.centered ? layer.height / 2 : 0);
    group.add(layer.mesh);
    y += layer.height;
  });
  return group;
}

/** A single loose item, at the size used on crates, stations and in the hands. */
export function itemMesh(item: Item): THREE.Group {
  const group = new THREE.Group();
  const { kind, state } = item;
  if (kind === 'bun') {
    const mesh = shadowed(new THREE.Mesh(geometry.dome, material(COLORS.bunTop)));
    mesh.scale.set(1, 1.1, 1);
    group.add(mesh);
  } else if (kind === 'patty') {
    const color =
      state === 'raw' ? COLORS.rawPatty : state === 'ready' ? COLORS.cookedPatty : COLORS.burnt;
    const mesh = shadowed(new THREE.Mesh(geometry.patty, material(color)));
    mesh.position.y = 0.05;
    group.add(mesh);
  } else if (kind === 'cheese') {
    if (state === 'raw') {
      const mesh = shadowed(new THREE.Mesh(geometry.block, material(COLORS.cheese)));
      mesh.position.y = 0.15;
      group.add(mesh);
    } else {
      for (let i = 0; i < 3; i++) {
        const mesh = shadowed(new THREE.Mesh(geometry.slice, material(COLORS.cheese)));
        mesh.position.set(0, 0.03 + i * 0.045, 0);
        mesh.rotation.y = i * 0.5;
        group.add(mesh);
      }
    }
  } else {
    if (state === 'raw') {
      const mesh = shadowed(new THREE.Mesh(geometry.head, material(COLORS.lettuce)));
      mesh.position.y = 0.22;
      group.add(mesh);
    } else {
      for (let i = 0; i < 3; i++) {
        const mesh = shadowed(new THREE.Mesh(geometry.leaf, material(COLORS.lettuce)));
        mesh.scale.set(0.8, 0.22, 0.55);
        mesh.position.set((i - 1) * 0.12, 0.05 + i * 0.03, (i % 2) * 0.1);
        mesh.rotation.y = i * 0.9;
        group.add(mesh);
      }
    }
  }
  return group;
}

export function ingredientColor(kind: Ingredient): number {
  return INGREDIENTS[kind].color;
}
