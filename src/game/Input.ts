export interface InputHandlers {
  onInteract(): void;
  onDiscard(): void;
  onToggleMute(): void;
  /** Pointer lock gained or lost. */
  onLockChange(locked: boolean): void;
  onLockError(): void;
}

/** Keyboard state, mouse deltas and pointer-lock lifecycle. */
export class Input {
  readonly keys = new Set<string>();
  private dx = 0;
  private dy = 0;
  locked = false;

  constructor(
    private readonly element: HTMLElement,
    handlers: InputHandlers,
  ) {
    window.addEventListener('keydown', (event) => {
      if (event.code === 'Tab' || event.code.startsWith('Arrow') || event.code === 'Space') {
        event.preventDefault();
      }
      this.keys.add(event.code);
      if (event.repeat) return;
      if (event.code === 'KeyE') handlers.onInteract();
      if (event.code === 'KeyQ') handlers.onDiscard();
      if (event.code === 'KeyM') handlers.onToggleMute();
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    // Keys released while the window/pointer was elsewhere would otherwise stay "stuck".
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('mousemove', (event) => {
      if (!this.locked) return;
      this.dx += event.movementX;
      this.dy += event.movementY;
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.element;
      if (!this.locked) this.keys.clear();
      handlers.onLockChange(this.locked);
    });
    document.addEventListener('pointerlockerror', () => handlers.onLockError());
  }

  /** Mouse movement since the last call. */
  consumeMouse(): { x: number; y: number } {
    const result = { x: this.dx, y: this.dy };
    this.dx = 0;
    this.dy = 0;
    return result;
  }

  /**
   * Chrome refuses to re-lock for about a second after Esc; retry once instead of
   * leaving the player stuck on the pause screen.
   */
  requestLock(): void {
    const request = this.element.requestPointerLock() as unknown as Promise<void> | undefined;
    request?.catch(() => {
      setTimeout(() => {
        if (!this.locked) this.element.requestPointerLock();
      }, 1100);
    });
  }

  exitLock(): void {
    if (document.pointerLockElement) document.exitPointerLock();
  }
}
