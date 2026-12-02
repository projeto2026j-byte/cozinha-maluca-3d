import { recipesForPhase, stacksMatch, type Ingredient, type Recipe } from './recipes';

export type CustomerState = 'arriving' | 'waiting-order' | 'waiting-food' | 'leaving';

export interface CustomerData {
  id: number;
  state: CustomerState;
  recipe: Recipe;
  patience: number;
  maxPatience: number;
  mood: 'neutral' | 'happy' | 'angry';
}

export interface Seat {
  id: number;
  customer: CustomerData | null;
}

export type RestaurantEvent =
  | { type: 'customer-arrived'; seatId: number }
  | { type: 'order-taken'; seatId: number }
  | { type: 'delivered'; seatId: number; points: number; tip: number; multiplier: number }
  | { type: 'wrong-order'; seatId: number }
  | { type: 'customer-lost'; seatId: number }
  | { type: 'phase-up'; phase: number }
  | { type: 'game-over'; reason: 'time' | 'lives' };

export interface RestaurantConfig {
  seatCount: number;
  duration?: number;
  lives?: number;
  rng?: () => number;
  onEvent?: (event: RestaurantEvent) => void;
}

export type DeliverResult = 'ok' | 'wrong' | 'invalid';

export const STAR_THRESHOLDS = [500, 900, 1400] as const;
export const ORDER_WAIT = 35;
export const DELIVERIES_PER_PHASE = 3;
const WRONG_ORDER_PENALTY = 20;
const LOST_CUSTOMER_PENALTY = 25;

export function starsFor(score: number): number {
  return STAR_THRESHOLDS.filter((threshold) => score >= threshold).length;
}

export class Restaurant {
  readonly seats: Seat[];
  score = 0;
  combo = 0;
  delivered = 0;
  lost = 0;
  lives: number;
  timeLeft: number;
  over = false;

  private spawnTimer = 1;
  private nextId = 1;
  private readonly rng: () => number;
  private readonly emit: (event: RestaurantEvent) => void;

  constructor(config: RestaurantConfig) {
    this.seats = Array.from({ length: config.seatCount }, (_, id) => ({ id, customer: null }));
    this.timeLeft = config.duration ?? 180;
    this.lives = config.lives ?? 3;
    this.rng = config.rng ?? Math.random;
    this.emit = config.onEvent ?? (() => {});
  }

  get phase(): number {
    return Math.min(5, 1 + Math.floor(this.delivered / DELIVERIES_PER_PHASE));
  }

  get maxCustomers(): number {
    return Math.min(this.seats.length, this.phase + 1);
  }

  get spawnInterval(): number {
    return Math.max(6, 16 - this.phase * 2);
  }

  get multiplier(): number {
    return 1 + Math.min(2, Math.floor(this.combo / 3) * 0.5);
  }

  get customers(): CustomerData[] {
    return this.seats.flatMap((seat) => (seat.customer ? [seat.customer] : []));
  }

  private foodPatience(recipe: Recipe): number {
    return 70 - this.phase * 5 + recipe.stack.length * 6;
  }

  tick(dt: number): void {
    if (this.over) return;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.customers.length < this.maxCustomers) this.spawn();
    if (this.spawnTimer <= 0) this.spawnTimer = 1;

    for (const seat of this.seats) {
      const customer = seat.customer;
      if (!customer) continue;
      if (customer.state !== 'waiting-order' && customer.state !== 'waiting-food') continue;
      customer.patience -= dt;
      if (customer.patience <= 0) this.loseCustomer(seat.id);
    }
    if (!this.over && this.timeLeft <= 0) this.finish('time');
  }

  private spawn(): void {
    const free = this.seats.filter((seat) => seat.customer === null);
    if (free.length === 0) return;
    const seat = free[Math.floor(this.rng() * free.length)];
    const options = recipesForPhase(this.phase);
    const recipe = options[Math.floor(this.rng() * options.length)];
    seat.customer = {
      id: this.nextId++,
      state: 'arriving',
      recipe,
      patience: ORDER_WAIT,
      maxPatience: ORDER_WAIT,
      mood: 'neutral',
    };
    this.spawnTimer = this.spawnInterval;
    this.emit({ type: 'customer-arrived', seatId: seat.id });
  }

  /** The view reports that the customer reached the chair. */
  seated(seatId: number): void {
    const customer = this.seats[seatId]?.customer;
    if (customer?.state === 'arriving') customer.state = 'waiting-order';
  }

  takeOrder(seatId: number): boolean {
    const customer = this.seats[seatId]?.customer;
    if (customer?.state !== 'waiting-order') return false;
    customer.state = 'waiting-food';
    customer.maxPatience = this.foodPatience(customer.recipe);
    customer.patience = customer.maxPatience;
    this.emit({ type: 'order-taken', seatId });
    return true;
  }

  deliver(seatId: number, stack: readonly Ingredient[]): DeliverResult {
    const customer = this.seats[seatId]?.customer;
    if (customer?.state !== 'waiting-food') return 'invalid';

    if (!stacksMatch(stack, customer.recipe.stack)) {
      this.combo = 0;
      this.score = Math.max(0, this.score - WRONG_ORDER_PENALTY);
      customer.patience -= customer.maxPatience * 0.15;
      this.emit({ type: 'wrong-order', seatId });
      if (customer.patience <= 0) this.loseCustomer(seatId);
      return 'wrong';
    }

    const tip = Math.round(
      customer.recipe.price * 0.5 * (customer.patience / customer.maxPatience),
    );
    const multiplier = this.multiplier;
    const points = Math.round((customer.recipe.price + tip) * multiplier);
    const phaseBefore = this.phase;
    this.score += points;
    this.combo++;
    this.delivered++;
    customer.state = 'leaving';
    customer.mood = 'happy';
    this.emit({ type: 'delivered', seatId, points, tip, multiplier });
    if (this.phase > phaseBefore) this.emit({ type: 'phase-up', phase: this.phase });
    return 'ok';
  }

  /** The view reports that a leaving customer left the building. */
  release(seatId: number): void {
    const seat = this.seats[seatId];
    if (seat?.customer?.state === 'leaving') seat.customer = null;
  }

  private loseCustomer(seatId: number): void {
    const customer = this.seats[seatId].customer;
    if (!customer) return;
    customer.state = 'leaving';
    customer.mood = 'angry';
    customer.patience = 0;
    this.lost++;
    this.lives--;
    this.combo = 0;
    this.score = Math.max(0, this.score - LOST_CUSTOMER_PENALTY);
    this.emit({ type: 'customer-lost', seatId });
    if (this.lives <= 0) this.finish('lives');
  }

  private finish(reason: 'time' | 'lives'): void {
    if (this.over) return;
    this.over = true;
    this.emit({ type: 'game-over', reason });
  }
}
