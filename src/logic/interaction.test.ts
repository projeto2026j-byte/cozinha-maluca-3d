import { describe, expect, it } from 'vitest';
import { Plate, Processor, createItem } from './cooking';
import { hintFor, planAction, type Kitchen, type Target } from './interaction';
import { Restaurant } from './restaurant';

function kitchen(): Kitchen {
  return {
    held: null,
    processors: [new Processor('grill'), new Processor('board')],
    plate: new Plate(),
    restaurant: new Restaurant({ seatCount: 2, rng: () => 0 }),
  };
}

function run(k: Kitchen, target: Target) {
  const action = planAction(k, target);
  if (!action) throw new Error('no action');
  return action.run();
}

describe('interaction', () => {
  it('picks, grills, assembles and delivers a burger', () => {
    const k = kitchen();
    const r = k.restaurant;
    r.tick(1.1);
    r.seated(0);
    run(k, { type: 'seat', seatId: 0 });
    const stack = r.seats[0].customer!.recipe.stack;
    expect(stack).toEqual(['bun', 'patty', 'bun']);

    for (const kind of stack) {
      run(k, { type: 'crate', ingredient: kind });
      if (kind === 'patty') {
        run(k, { type: 'processor', index: 0 });
        k.processors[0].tick(4.1);
        run(k, { type: 'processor', index: 0 });
      }
      run(k, { type: 'assembly' });
    }
    run(k, { type: 'assembly' });
    expect(k.held?.type).toBe('plate');
    const outcome = run(k, { type: 'seat', seatId: 0 });
    expect(outcome.sfx).toBe('bell');
    expect(r.delivered).toBe(1);
    expect(k.held).toBeNull();
  });

  it('refuses raw food on the plate and wrong stations', () => {
    const k = kitchen();
    run(k, { type: 'crate', ingredient: 'patty' });
    expect(planAction(k, { type: 'assembly' })?.enabled).toBe(false);
    expect(planAction(k, { type: 'processor', index: 1 })?.enabled).toBe(false);
    expect(planAction(k, { type: 'processor', index: 0 })?.enabled).toBe(true);
  });

  it('refuses a second crate pick while hands are full', () => {
    const k = kitchen();
    run(k, { type: 'crate', ingredient: 'bun' });
    expect(planAction(k, { type: 'crate', ingredient: 'patty' })?.enabled).toBe(false);
  });

  it('discards a wrong plate and punishes the player', () => {
    const k = kitchen();
    const r = k.restaurant;
    r.tick(1.1);
    r.seated(0);
    run(k, { type: 'seat', seatId: 0 });
    k.held = { type: 'plate', stack: ['bun'] };
    const outcome = run(k, { type: 'seat', seatId: 0 });
    expect(outcome.tone).toBe('bad');
    expect(k.held).toBeNull();
    expect(r.combo).toBe(0);
  });

  it('is not interactive for empty seats and burnt items cannot be assembled', () => {
    const k = kitchen();
    expect(planAction(k, { type: 'seat', seatId: 1 })).toBeNull();
    k.held = { type: 'item', item: { ...createItem('patty'), state: 'burnt' } };
    expect(planAction(k, { type: 'assembly' })?.enabled).toBe(false);
    expect(planAction(k, { type: 'trash' })?.enabled).toBe(true);
  });

  it('gives contextual hints', () => {
    const k = kitchen();
    expect(hintFor(k)).toContain('Aguardando');
    k.held = { type: 'item', item: createItem('patty') };
    expect(hintFor(k)).toContain('chapa');
  });
});
