import * as THREE from 'three';

export interface GameRenderer {
  domElement: HTMLCanvasElement;
  setPixelRatio(ratio: number): void;
  setSize(width: number, height: number): void;
  render(scene: THREE.Scene, camera: THREE.Camera): void;
  shadowMap: { enabled: boolean; type: THREE.ShadowMapType };
  toneMapping: THREE.ToneMapping;
  toneMappingExposure: number;
  outputColorSpace: string;
}

/** Tries WebGPU first and falls back to WebGL2 when unavailable or failing. */
export async function createRenderer(canvas: HTMLCanvasElement): Promise<GameRenderer> {
  if ('gpu' in navigator) {
    try {
      const { WebGPURenderer } = await import('three/webgpu');
      const renderer = new WebGPURenderer({
        canvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
      await renderer.init();
      return renderer as unknown as GameRenderer;
    } catch (error) {
      console.warn('WebGPU unavailable, falling back to WebGL2.', error);
    }
  }
  return new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
}
