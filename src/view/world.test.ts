import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

describe('world walkability', () => {
  it('lets the chef walk between crates, stations, assembly and tables', async () => {
    // World labels draw on a canvas; a no-op 2D context is enough outside the browser.
    const context = new Proxy({}, { get: () => () => {}, set: () => true });
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({ getContext: () => context, width: 0, height: 0 }),
    };
    const { GameWorld } = await import('./World');
    const { Player } = await import('../game/Player');
    const world = new GameWorld();
    const player = new Player(world.scene, world.spawn);

    // Waypoints a real round trip uses: dining aisle, assembly, corridor mouth, every crate, bin.
    const route: [number, number][] = [
      [6.6, 0],
      [6.6, -5],
      [5, -6.4],
      [0.1, -5],
      [-0.3, -3],
      [-2, -4.1],
      [-4, -4.1],
      [-6, -4.1],
      [-8, -4.1],
      [-5, -3],
      [-3, -1.9],
      [-9.8, -3],
      [-9.8, -4.1],
      [-0.3, -3],
      [5, -6.4],
    ];
    for (const [x, z] of route) {
      let stalled = 0;
      let last = player.group.position.clone();
      for (
        let i = 0;
        i < 900 && Math.hypot(x - player.group.position.x, z - player.group.position.z) > 0.4;
        i++
      ) {
        const p = player.group.position;
        player.yaw = Math.atan2(-(x - p.x), -(z - p.z));
        player.update(1 / 60, new Set(['KeyW']), 0, 0, world.colliders, null);
        stalled = p.distanceTo(last) < 0.001 ? stalled + 1 : 0;
        last = p.clone();
        expect(
          stalled,
          `stuck near ${p.x.toFixed(2)},${p.z.toFixed(2)} heading to ${x},${z}`,
        ).toBeLessThan(20);
      }
      expect(player.group.position.distanceTo(new THREE.Vector3(x, 0, z))).toBeLessThan(0.7);
    }
  });
});
