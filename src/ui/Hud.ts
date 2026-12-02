import type { Held } from '../logic/cooking';
import { INGREDIENTS, recipeEmojis } from '../logic/recipes';
import type { CustomerData } from '../logic/restaurant';

function el<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id} element`);
  return found as T;
}

export type ToastTone = 'info' | 'good' | 'bad';

/** All DOM access lives here; elements are looked up once and reused every frame. */
export class Hud {
  private readonly score = el('score');
  private readonly timer = el('timer');
  private readonly combo = el('combo');
  private readonly lives = el('lives');
  private readonly phase = el('phaseLabel');
  private readonly fps = el('fps');
  private readonly fpsBox = el('fpsBox');
  private readonly held = el('held');
  private readonly stamina = el('stamina');
  private readonly tickets = el('tickets');
  private readonly prompt = el('prompt');
  private readonly crosshair = el('crosshair');
  private readonly toast = el('toast');
  private readonly hint = el('hint');
  private readonly cache = new Map<string, string>();
  private readonly cards = new Map<number, HTMLElement>();
  private toastTimer = 0;

  constructor() {
    this.fpsBox.classList.toggle('hidden', !new URLSearchParams(location.search).has('debug'));
  }

  /** Writes only when the value changed, so idle frames do not touch the DOM. */
  private setText(key: string, element: HTMLElement, value: string): void {
    if (this.cache.get(key) === value) return;
    this.cache.set(key, value);
    element.textContent = value;
  }

  update(state: {
    score: number;
    timeLeft: number;
    combo: number;
    multiplier: number;
    lives: number;
    maxLives: number;
    phase: number;
    stamina: number;
    held: Held;
  }): void {
    this.setText('score', this.score, String(state.score));
    const minutes = String(Math.floor(state.timeLeft / 60)).padStart(2, '0');
    const seconds = String(Math.floor(state.timeLeft % 60)).padStart(2, '0');
    this.setText('timer', this.timer, `${minutes}:${seconds}`);
    this.setText('combo', this.combo, `x${state.multiplier}`);
    this.combo.classList.toggle('hot', state.multiplier > 1);
    this.setText(
      'lives',
      this.lives,
      '❤️'.repeat(Math.max(0, state.lives)) +
        '🖤'.repeat(Math.max(0, state.maxLives - state.lives)),
    );
    this.setText('phase', this.phase, `RESTAURANTE • FASE 0${state.phase}`);
    this.setText('held', this.held, this.describeHeld(state.held));
    this.stamina.style.width = `${Math.round(state.stamina * 100)}%`;
  }

  private describeHeld(held: Held): string {
    if (!held) return 'Vazio';
    if (held.type === 'plate') return `🍽️ ${held.stack.map((k) => INGREDIENTS[k].emoji).join('')}`;
    const info = INGREDIENTS[held.item.kind];
    const state =
      held.item.state === 'raw' && held.item.kind !== 'bun'
        ? ' (cru)'
        : held.item.state === 'burnt'
          ? ' (queimado)'
          : '';
    return `${info.emoji} ${info.label}${state}`;
  }

  setFps(value: number): void {
    this.setText('fps', this.fps, String(value));
  }

  setHint(text: string): void {
    this.setText('hint', this.hint, text);
  }

  /** `seatLabel` maps a seat id to a human table name. */
  setTickets(customers: CustomerData[], seatOf: (customer: CustomerData) => string): void {
    const live = new Set<number>();
    for (const customer of customers) {
      if (customer.state === 'arriving' || customer.state === 'leaving') continue;
      live.add(customer.id);
      let card = this.cards.get(customer.id);
      if (!card) {
        card = document.createElement('div');
        card.className = 'ticket';
        card.innerHTML = '<b></b><small></small><span class="bar"><i></i></span>';
        this.tickets.append(card);
        this.cards.set(customer.id, card);
      }
      const ordering = customer.state === 'waiting-order';
      card.classList.toggle('ordering', ordering);
      const [title, subtitle, bar] = [
        card.querySelector('b')!,
        card.querySelector('small')!,
        card.querySelector<HTMLElement>('i')!,
      ];
      title.textContent = ordering
        ? `${seatOf(customer)} • ❗ quer pedir`
        : `${recipeEmojis(customer.recipe)} ${customer.recipe.name}`;
      subtitle.textContent = ordering ? 'Vá até a mesa e anote (E)' : seatOf(customer);
      const ratio = Math.max(0, customer.patience / customer.maxPatience);
      bar.style.width = `${ratio * 100}%`;
      bar.style.background = ratio > 0.5 ? '#4fb36a' : ratio > 0.25 ? '#e9b43c' : '#e5533d';
    }
    for (const [id, card] of this.cards) {
      if (live.has(id)) continue;
      card.remove();
      this.cards.delete(id);
    }
  }

  setPrompt(label: string | null, enabled: boolean): void {
    this.crosshair.classList.toggle('has-target', label !== null && enabled);
    if (label === null) {
      this.prompt.style.opacity = '0';
      return;
    }
    this.prompt.textContent = enabled ? `[E] ${label}` : label;
    this.prompt.classList.toggle('disabled', !enabled);
    this.prompt.style.opacity = '1';
  }

  say(text: string, tone: ToastTone = 'info'): void {
    this.toast.textContent = text;
    this.toast.className = tone === 'info' ? '' : tone;
    this.toast.style.opacity = '1';
    this.toastTimer = 2.1;
  }

  tick(dt: number): void {
    if (this.toastTimer <= 0) return;
    this.toastTimer -= dt;
    if (this.toastTimer <= 0) this.toast.style.opacity = '0';
  }

  clearTickets(): void {
    this.setTickets([], () => '');
  }

  show(id: 'startScreen' | 'pauseScreen' | 'endScreen', visible: boolean): void {
    el(id).classList.toggle('hidden', !visible);
  }

  setPauseText(text: string): void {
    el('pauseText').textContent = text;
  }

  showEnd(summary: {
    title: string;
    stars: number;
    score: number;
    best: number;
    details: string;
  }): void {
    el('endTitle').textContent = summary.title;
    el('endStars').textContent = summary.stars > 0 ? '⭐'.repeat(summary.stars) : '🍳';
    el('finalScore').textContent = `${summary.score} pontos • recorde ${summary.best}`;
    el('finalDetails').textContent = summary.details;
    this.show('endScreen', true);
  }
}
