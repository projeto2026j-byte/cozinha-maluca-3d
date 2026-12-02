import { describe, expect, it } from 'vitest';
import { Restaurant, starsFor, type RestaurantEvent } from './restaurant';

function setup(extra: Partial<ConstructorParameters<typeof Restaurant>[0]> = {}) {
  const events: RestaurantEvent[] = [];
  const restaurant = new Restaurant({
    seatCount: 4,
    rng: () => 0,
    onEvent: (event) => events.push(event),
    ...extra,
  });
  return { restaurant, events };
}

function seatCustomer(restaurant: Restaurant): number {
  for (let i = 0; i < 30 && !restaurant.seats.some((s) => s.customer?.state === 'arriving'); i++) {
    restaurant.tick(1.1);
  }
  const seat = restaurant.seats.find((s) => s.customer?.state === 'arriving')!;
  restaurant.seated(seat.id);
  return seat.id;
}

describe('Restaurant', () => {
  it('spawns a customer who waits to order after being seated', () => {
    const { restaurant, events } = setup();
    const seatId = seatCustomer(restaurant);
    expect(events[0]).toEqual({ type: 'customer-arrived', seatId });
    expect(restaurant.seats[seatId].customer?.state).toBe('waiting-order');
  });

  it('only takes orders from customers waiting to order', () => {
    const { restaurant } = setup();
    const seatId = seatCustomer(restaurant);
    expect(restaurant.takeOrder(seatId)).toBe(true);
    expect(restaurant.takeOrder(seatId)).toBe(false);
  });

  it('scores a correct delivery and raises combo', () => {
    const { restaurant } = setup();
    const seatId = seatCustomer(restaurant);
    restaurant.takeOrder(seatId);
    const stack = restaurant.seats[seatId].customer!.recipe.stack;
    expect(restaurant.deliver(seatId, stack)).toBe('ok');
    expect(restaurant.score).toBeGreaterThanOrEqual(60);
    expect(restaurant.combo).toBe(1);
    expect(restaurant.delivered).toBe(1);
    restaurant.release(seatId);
    expect(restaurant.seats[seatId].customer).toBeNull();
  });

  it('penalises a wrong order and resets combo', () => {
    const { restaurant } = setup();
    restaurant.combo = 4;
    restaurant.score = 100;
    const seatId = seatCustomer(restaurant);
    restaurant.takeOrder(seatId);
    expect(restaurant.deliver(seatId, ['bun'])).toBe('wrong');
    expect(restaurant.combo).toBe(0);
    expect(restaurant.score).toBe(80);
    expect(restaurant.seats[seatId].customer?.state).toBe('waiting-food');
  });

  it('rejects deliveries to customers that have not ordered', () => {
    const { restaurant } = setup();
    const seatId = seatCustomer(restaurant);
    expect(restaurant.deliver(seatId, ['bun', 'patty', 'bun'])).toBe('invalid');
  });

  it('loses lives when patience runs out and ends the game', () => {
    const { restaurant, events } = setup({ lives: 1 });
    seatCustomer(restaurant);
    restaurant.tick(40);
    expect(restaurant.lives).toBe(0);
    expect(restaurant.over).toBe(true);
    expect(events.some((e) => e.type === 'game-over' && e.reason === 'lives')).toBe(true);
  });

  it('ends the game when time runs out', () => {
    const { restaurant, events } = setup({ duration: 2 });
    restaurant.tick(2.5);
    expect(events.at(-1)).toEqual({ type: 'game-over', reason: 'time' });
  });

  it('advances phases and unlocks capacity', () => {
    const { restaurant, events } = setup();
    expect(restaurant.phase).toBe(1);
    for (let i = 0; i < 3; i++) {
      const seatId = seatCustomer(restaurant);
      restaurant.takeOrder(seatId);
      restaurant.deliver(seatId, restaurant.seats[seatId].customer!.recipe.stack);
      restaurant.release(seatId);
    }
    expect(restaurant.phase).toBe(2);
    expect(events.some((e) => e.type === 'phase-up')).toBe(true);
    expect(restaurant.maxCustomers).toBe(3);
  });

  it('applies a combo multiplier', () => {
    const { restaurant } = setup();
    restaurant.combo = 3;
    expect(restaurant.multiplier).toBe(1.5);
    restaurant.combo = 99;
    expect(restaurant.multiplier).toBe(3);
  });
});

describe('starsFor', () => {
  it('maps score to stars', () => {
    expect([0, 500, 900, 1400, 5000].map(starsFor)).toEqual([0, 1, 2, 3, 3]);
  });
});
