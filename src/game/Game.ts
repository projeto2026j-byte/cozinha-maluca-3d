import * as THREE from 'three';
import { SoundSystem } from '../audio/Sound';
import { CustomerView } from '../characters/Customer';
import { Plate, Processor } from '../logic/cooking';
import { hintFor, planAction, type Action, type Kitchen } from '../logic/interaction';
import { Restaurant, starsFor, type RestaurantEvent } from '../logic/restaurant';
import { Hud } from '../ui/Hud';
import { CameraRig } from '../view/CameraRig';
import { createRenderer, type GameRenderer } from '../view/createRenderer';
import { Particles } from '../view/Particles';
import { StationViews } from '../view/StationViews';
import { GameWorld, type Interactable } from '../view/World';
import { Input } from './Input';
import { Player } from './Player';

type GameState = 'menu' | 'playing' | 'paused' | 'ended';

const REACH = 3.2;
const AIM_RADIUS = 1.25;
const SHIFT_LENGTH = 180;
const MAX_LIVES = 3;
const BEST_KEY = 'cozinha-maluca:best';
const MAX_PIXEL_RATIO = 2;
const MIN_PIXEL_RATIO = 0.75;

interface Aimed {
  interactable: Interactable;
  action: Action;
}

export class Game {
  private readonly world = new GameWorld();
  private readonly cameraRig = new CameraRig();
  private readonly hud = new Hud();
  private readonly sound = new SoundSystem();
  private readonly views = new Map<number, CustomerView>();
  private readonly marker = this.makeMarker();
  private renderer!: GameRenderer;
  private input!: Input;
  private player!: Player;
  private particles!: Particles;
  private stations!: StationViews;
  private kitchen!: Kitchen;
  private state: GameState = 'menu';
  private aimed: Aimed | null = null;
  private last = 0;
  private hintTimer = 0;
  private stepTimer = 0;
  private pixelRatio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
  private frames = 0;
  private frameTime = 0;
  private goodWindows = 0;
  private snapCamera = true;
  private best = 0;

  constructor(private readonly root: HTMLElement) {}

  async init(): Promise<void> {
    const canvas = document.createElement('canvas');
    canvas.id = 'gameCanvas';
    this.root.prepend(canvas);
    this.renderer = await createRenderer(canvas);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.player = new Player(this.world.scene, this.world.spawn);
    this.particles = new Particles(this.world.scene);
    this.world.scene.add(this.marker);
    this.best = this.loadBest();

    const processors = this.world.processors.map((spec) => new Processor(spec.kind));
    this.kitchen = {
      held: null,
      processors,
      plate: new Plate(),
      restaurant: this.makeRestaurant(),
    };
    this.stations = new StationViews(
      this.world.scene,
      this.world.processors,
      processors,
      this.world.assemblyPosition,
      this.kitchen.plate,
    );

    this.input = new Input(this.renderer.domElement, {
      onInteract: () => this.interact(),
      onDiscard: () => this.discard(),
      onToggleMute: () =>
        this.hud.say(this.sound.toggleMute() ? '🔇 Som desligado' : '🔊 Som ligado'),
      onLockChange: (locked) => this.onLockChange(locked),
      onLockError: () => this.onLockError(),
    });
    this.bindButtons();
    if (matchMedia('(pointer: coarse)').matches) {
      document.getElementById('startNote')!.textContent =
        'Este jogo precisa de teclado e mouse: abra em um computador.';
    }

    window.addEventListener('resize', this.resize);
    this.last = performance.now();
    requestAnimationFrame(this.loop);
  }

  private makeRestaurant(): Restaurant {
    return new Restaurant({
      seatCount: this.world.seats.length,
      duration: SHIFT_LENGTH,
      lives: MAX_LIVES,
      onEvent: (event) => this.onRestaurantEvent(event),
    });
  }

  private bindButtons(): void {
    document.getElementById('startButton')!.addEventListener('click', () => {
      this.hud.show('startScreen', false);
      this.state = 'paused';
      this.sound.unlock();
      this.input.requestLock();
    });
    document.getElementById('resumeButton')!.addEventListener('click', () => {
      this.sound.unlock();
      this.input.requestLock();
    });
    document.getElementById('restartButton')!.addEventListener('click', () => {
      this.hud.show('endScreen', false);
      this.resetRun();
      this.sound.unlock();
      this.input.requestLock();
    });
  }

  private resetRun(): void {
    this.kitchen.restaurant = this.makeRestaurant();
    this.kitchen.held = null;
    this.kitchen.plate.clear();
    this.kitchen.processors.forEach((processor) => processor.take());
    this.views.forEach((view) => view.dispose());
    this.views.clear();
    this.hud.clearTickets();
    this.player.reset(this.world.spawn);
    this.snapCamera = true;
    this.state = 'paused';
  }

  // ----- pointer lock / pause -------------------------------------------------------------

  private onLockChange(locked: boolean): void {
    if (this.state === 'ended' || this.state === 'menu') return;
    if (locked) {
      this.state = 'playing';
      this.hud.show('pauseScreen', false);
      this.sound.startMusic();
      this.last = performance.now();
    } else {
      this.state = 'paused';
      this.hud.setPauseText('Clique para voltar à cozinha.');
      this.hud.show('pauseScreen', true);
      this.sound.stopMusic();
      this.sound.setSizzle(0);
    }
  }

  private onLockError(): void {
    if (this.state === 'ended') return;
    this.hud.setPauseText(
      'Não foi possível capturar o mouse. Clique em continuar para tentar de novo.',
    );
    this.hud.show('pauseScreen', true);
  }

  // ----- restaurant events ----------------------------------------------------------------

  private onRestaurantEvent(event: RestaurantEvent): void {
    switch (event.type) {
      case 'customer-arrived':
        this.sound.play('pickup');
        break;
      case 'customer-lost':
        this.hud.say('😡 Um cliente foi embora irritado! -1 vida', 'bad');
        this.sound.play('error');
        break;
      case 'phase-up':
        this.hud.say(`🔔 Fase ${event.phase}! Mais clientes e receitas novas`, 'good');
        break;
      case 'game-over':
        this.endGame(event.reason);
        break;
      default:
        break;
    }
  }

  private endGame(reason: 'time' | 'lives'): void {
    this.state = 'ended';
    this.input.exitLock();
    this.sound.stopMusic();
    this.sound.setSizzle(0);
    const { restaurant } = this.kitchen;
    if (restaurant.score > this.best) {
      this.best = restaurant.score;
      this.saveBest(this.best);
    }
    const stars = starsFor(restaurant.score);
    this.hud.showEnd({
      title: reason === 'lives' ? 'O restaurante fechou!' : 'Turno encerrado!',
      stars,
      score: restaurant.score,
      best: this.best,
      details: `${restaurant.delivered} pedidos entregues • ${restaurant.lost} clientes perdidos`,
    });
  }

  private loadBest(): number {
    try {
      return Number(localStorage.getItem(BEST_KEY)) || 0;
    } catch {
      return 0;
    }
  }

  private saveBest(value: number): void {
    try {
      localStorage.setItem(BEST_KEY, String(value));
    } catch {
      // Storage can be unavailable (private mode); the record is just not persisted.
    }
  }

  // ----- interaction ----------------------------------------------------------------------

  private interact(): void {
    if (this.state !== 'playing') return;
    if (!this.aimed) {
      this.hud.say('Mire em uma caixa, estação ou cliente próximo');
      return;
    }
    const outcome = this.aimed.action.run();
    this.hud.say(outcome.message, outcome.tone);
    this.sound.play(outcome.sfx);
  }

  private discard(): void {
    if (this.state !== 'playing' || !this.kitchen.held) return;
    this.kitchen.held = null;
    this.hud.say('Descartado');
    this.sound.play('trash');
  }

  /** Picks what the crosshair points at: close to the chef and near the camera's aim ray. */
  private pickTarget(): Aimed | null {
    const camera = this.cameraRig.camera;
    const origin = camera.position;
    const dir = camera.getWorldDirection(new THREE.Vector3());
    const player = this.player.group.position;
    const offset = new THREE.Vector3();
    let best: Aimed | null = null;
    let bestScore = Infinity;

    for (const interactable of this.world.interactables) {
      const reach = Math.hypot(
        player.x - interactable.position.x,
        player.z - interactable.position.z,
      );
      if (reach > REACH) continue;
      offset.subVectors(interactable.position, origin);
      const along = offset.dot(dir);
      if (along < 1) continue;
      offset.addScaledVector(dir, -along);
      offset.y *= 0.5;
      const miss = offset.length();
      if (miss > AIM_RADIUS) continue;
      const score = miss + reach * 0.08;
      if (score >= bestScore) continue;
      const action = planAction(this.kitchen, interactable.target);
      if (!action) continue;
      best = { interactable, action };
      bestScore = score;
    }
    return best;
  }

  private makeMarker(): THREE.Mesh {
    const marker = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.32, 4),
      new THREE.MeshBasicMaterial({ color: 0xf5b942 }),
    );
    marker.rotation.x = Math.PI;
    marker.visible = false;
    return marker;
  }

  // ----- frame loop -----------------------------------------------------------------------

  private resize = (): void => {
    this.cameraRig.resize();
    this.renderer.setSize(innerWidth, innerHeight);
  };

  private loop = (now: number): void => {
    requestAnimationFrame(this.loop);
    const dt = Math.min((now - this.last) / 1000, 0.04);
    this.last = now;
    if (document.hidden) return;

    if (this.state === 'playing') this.updateSimulation(dt, now);
    this.cameraRig.update(
      dt,
      this.player.group.position,
      this.player.yaw,
      this.player.pitch,
      this.world.occluders,
      this.snapCamera,
    );
    this.snapCamera = false;
    this.particles.update(dt);
    this.hud.tick(dt);
    this.renderer.render(this.world.scene, this.cameraRig.camera);
    this.trackFrameRate(dt);
  };

  private updateSimulation(dt: number, now: number): void {
    const { restaurant, processors } = this.kitchen;
    const mouse = this.input.consumeMouse();
    const status = this.player.update(
      dt,
      this.input.keys,
      mouse.x,
      mouse.y,
      this.world.colliders,
      this.kitchen.held,
    );
    if (status.moving) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.sound.footstep();
        this.stepTimer = status.sprinting ? 0.24 : 0.36;
      }
    }

    restaurant.tick(dt);
    if (this.state !== 'playing') return;
    this.stations.update(dt, this.cameraRig.camera, this.particles);
    this.syncCustomers(dt);
    this.sound.setSizzle(processors.filter((p) => p.kind === 'grill' && p.item).length / 2);

    this.aimed = this.pickTarget();
    this.hud.setPrompt(this.aimed?.action.label ?? null, this.aimed?.action.enabled ?? false);
    this.marker.visible = this.aimed !== null;
    if (this.aimed) {
      const p = this.aimed.interactable.position;
      this.marker.position.set(p.x, p.y + 0.75 + Math.sin(now / 160) * 0.07, p.z);
      this.marker.rotation.y += dt * 3;
    }

    this.hintTimer -= dt;
    if (this.hintTimer <= 0) {
      this.hintTimer = 0.3;
      this.hud.setHint(hintFor(this.kitchen));
    }
    this.hud.setTickets(restaurant.customers, (customer) => {
      const seat = restaurant.seats.findIndex((s) => s.customer?.id === customer.id);
      return `Mesa ${Math.floor(seat / 2) + 1}`;
    });
    this.hud.update({
      score: restaurant.score,
      timeLeft: restaurant.timeLeft,
      combo: restaurant.combo,
      multiplier: restaurant.multiplier,
      lives: restaurant.lives,
      maxLives: MAX_LIVES,
      phase: restaurant.phase,
      stamina: this.player.stamina,
      held: this.kitchen.held,
    });
  }

  /** Keeps one visual customer per occupied seat in step with the restaurant model. */
  private syncCustomers(dt: number): void {
    const { restaurant } = this.kitchen;
    for (const seat of restaurant.seats) {
      const data = seat.customer;
      let view = this.views.get(seat.id);
      const spec = this.world.seats[seat.id];

      if (data && !view && data.state === 'arriving') {
        const created = new CustomerView(this.world.scene, spec.path, data.id);
        created.onSeated = () => restaurant.seated(seat.id);
        created.onGone = () => {
          restaurant.release(seat.id);
          created.dispose();
          this.views.delete(seat.id);
        };
        this.views.set(seat.id, created);
        view = created;
      }
      if (data?.state === 'leaving' && view?.seatedNow) view.leave(spec.path);
      view?.update(dt, data);
    }
  }

  /** Lowers render resolution on slow machines and recovers it when there is headroom. */
  private trackFrameRate(dt: number): void {
    this.frames++;
    this.frameTime += dt;
    if (this.frameTime < 0.5) return;
    const fps = this.frames / this.frameTime;
    this.hud.setFps(Math.round(fps));
    this.frames = 0;
    this.frameTime = 0;
    if (this.state !== 'playing') return;

    if (fps < 40 && this.pixelRatio > MIN_PIXEL_RATIO) {
      this.pixelRatio = Math.max(MIN_PIXEL_RATIO, this.pixelRatio - 0.25);
      this.renderer.setPixelRatio(this.pixelRatio);
      this.goodWindows = 0;
    } else if (fps > 58 && this.pixelRatio < Math.min(devicePixelRatio, MAX_PIXEL_RATIO)) {
      if (++this.goodWindows >= 6) {
        this.pixelRatio = Math.min(
          Math.min(devicePixelRatio, MAX_PIXEL_RATIO),
          this.pixelRatio + 0.25,
        );
        this.renderer.setPixelRatio(this.pixelRatio);
        this.goodWindows = 0;
      }
    } else {
      this.goodWindows = 0;
    }
  }
}
