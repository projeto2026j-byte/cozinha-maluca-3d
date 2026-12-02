import * as THREE from 'three';
import type { CustomerData } from '../logic/restaurant';
import { recipeEmojis } from '../logic/recipes';
import { material } from '../view/materials';

const WALK_SPEED = 2.6;
const BODY_COLORS = [0x668eae, 0xd58c6d, 0x9a80b6, 0x7fae83, 0xc9a24d, 0xb06a8a];

/** Speech bubble: a sprite drawn from a canvas. Instances are pooled, never disposed. */
class Bubble {
  readonly sprite: THREE.Sprite;
  private readonly canvas = document.createElement('canvas');
  private readonly texture: THREE.CanvasTexture;
  private key = '';

  constructor() {
    this.canvas.width = 256;
    this.canvas.height = 128;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.texture, transparent: true, depthTest: false }),
    );
    this.sprite.position.y = 2.55;
    this.sprite.scale.set(1.5, 0.75, 1);
    this.sprite.renderOrder = 20;
    this.sprite.visible = false;
  }

  reset(): void {
    this.key = '';
    this.sprite.visible = false;
  }

  draw(text: string, ratio: number, showBar: boolean): void {
    const key = `${text}|${showBar ? Math.round(ratio * 25) : -1}`;
    if (key === this.key) return;
    this.key = key;

    const ctx = this.canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.roundRect(8, 8, 240, 112, 22);
    ctx.fill();
    ctx.font = '700 56px system-ui, "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#222';
    ctx.fillText(text, 128, showBar ? 52 : 64, 220);
    if (showBar) {
      ctx.fillStyle = '#d6dbe0';
      ctx.fillRect(28, 94, 200, 12);
      ctx.fillStyle = ratio > 0.5 ? '#4fb36a' : ratio > 0.25 ? '#e9b43c' : '#e5533d';
      ctx.fillRect(28, 94, 200 * ratio, 12);
    }
    this.texture.needsUpdate = true;
  }
}

/**
 * Disposing a sprite's material/texture while the WebGPU renderer still tracks it makes every
 * later render() throw, which freezes the picture while the simulation keeps running.
 * Bubbles are therefore reused instead of disposed.
 */
const bubblePool: Bubble[] = [];

type Mode = 'walking-in' | 'seated' | 'walking-out' | 'gone';

/** Visual customer: walks a path to a chair, sits, shows a speech bubble, then walks out. */
export class CustomerView {
  readonly group = new THREE.Group();
  private readonly bubble = bubblePool.pop() ?? new Bubble();
  private mode: Mode = 'walking-in';
  private route: THREE.Vector3[];
  private phase = Math.random() * 6;
  onSeated: () => void = () => {};
  onGone: () => void = () => {};

  constructor(
    private readonly scene: THREE.Scene,
    path: THREE.Vector3[],
    colorIndex: number,
  ) {
    const color = BODY_COLORS[colorIndex % BODY_COLORS.length];
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.31, 0.48, 4, 8), material(color, 0.86));
    body.position.y = 0.82;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 10), material(0xe9b78f, 0.86));
    head.position.y = 1.55;
    head.castShadow = true;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), material(0x47342b, 0.86));
    hair.scale.set(1, 0.45, 1);
    hair.position.set(0, 1.72, -0.02);
    this.group.add(body, head, hair);
    for (const x of [-0.1, 0.1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), material(0x242b32, 0.86));
      eye.position.set(x, 1.57, 0.26);
      this.group.add(eye);
    }

    this.bubble.reset();
    this.group.add(this.bubble.sprite);

    this.route = path.map((p) => p.clone());
    this.group.position.copy(this.route.shift()!);
    scene.add(this.group);
  }

  get seatedNow(): boolean {
    return this.mode === 'seated';
  }

  /** Walk back along the way in (reversed), then disappear. */
  leave(path: THREE.Vector3[]): void {
    if (this.mode === 'walking-out' || this.mode === 'gone') return;
    this.mode = 'walking-out';
    this.route = path
      .slice()
      .reverse()
      .map((p) => p.clone());
    this.group.position.y = 0;
  }

  update(dt: number, data: CustomerData | null): void {
    this.phase += dt;
    if (this.mode === 'walking-in' || this.mode === 'walking-out') this.walk(dt);
    if (this.mode === 'seated') this.group.position.y = -0.22 + Math.sin(this.phase * 2) * 0.012;
    this.drawBubble(data);
  }

  private walk(dt: number): void {
    const next = this.route[0];
    if (!next) {
      this.arrived();
      return;
    }
    const delta = next.clone().sub(this.group.position);
    delta.y = 0;
    const distance = delta.length();
    const step = WALK_SPEED * dt;
    this.group.rotation.y = Math.atan2(delta.x, delta.z);
    this.group.position.y = Math.abs(Math.sin(this.phase * 9)) * 0.05;
    if (distance <= step) {
      this.group.position.x = next.x;
      this.group.position.z = next.z;
      this.route.shift();
      if (this.route.length === 0) this.arrived();
      return;
    }
    delta.divideScalar(distance);
    this.group.position.x += delta.x * step;
    this.group.position.z += delta.z * step;
  }

  private arrived(): void {
    if (this.mode === 'walking-in') {
      this.mode = 'seated';
      this.group.rotation.y = Math.PI;
      this.onSeated();
    } else if (this.mode === 'walking-out') {
      this.mode = 'gone';
      this.onGone();
    }
  }

  private drawBubble(data: CustomerData | null): void {
    const show =
      data !== null &&
      (this.mode === 'seated' || (data.mood === 'angry' && this.mode === 'walking-out'));
    this.bubble.sprite.visible = show;
    if (!data || !show) return;

    const text =
      data.state === 'waiting-order'
        ? '❗'
        : data.state === 'waiting-food'
          ? recipeEmojis(data.recipe)
          : data.mood === 'angry'
            ? '😡'
            : '😋';
    const showBar = data.state === 'waiting-order' || data.state === 'waiting-food';
    this.bubble.draw(text, Math.max(0, data.patience / data.maxPatience), showBar);
  }

  /** Removes the customer from the scene and returns its bubble to the pool. */
  dispose(): void {
    this.group.remove(this.bubble.sprite);
    this.bubble.reset();
    bubblePool.push(this.bubble);
    this.scene.remove(this.group);
  }
}
