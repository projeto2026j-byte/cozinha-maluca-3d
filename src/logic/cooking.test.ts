import { describe, expect, it } from 'vitest';
import { Plate, Processor, createItem } from './cooking';

describe('Processor', () => {
  it('cooks a patty on the grill and burns it later', () => {
    const grill = new Processor('grill');
    expect(grill.put(createItem('patty'))).toBe(true);
    grill.tick(3.9);
    expect(grill.item?.state).toBe('raw');
    grill.tick(0.2);
    expect(grill.item?.state).toBe('ready');
    grill.tick(4.8);
    expect(grill.item?.state).toBe('ready');
    grill.tick(0.5);
    expect(grill.item?.state).toBe('burnt');
  });

  it('never burns items without a burn rule', () => {
    const board = new Processor('board');
    board.put(createItem('cheese'));
    board.tick(100);
    expect(board.item?.state).toBe('ready');
  });

  it('rejects items on the wrong station and when occupied', () => {
    const grill = new Processor('grill');
    const board = new Processor('board');
    expect(grill.put(createItem('lettuce'))).toBe(false);
    expect(board.put(createItem('patty'))).toBe(false);
    expect(grill.put(createItem('bun'))).toBe(false);
    expect(grill.put(createItem('patty'))).toBe(true);
    expect(grill.put(createItem('patty'))).toBe(false);
  });

  it('returns the item and resets on take', () => {
    const grill = new Processor('grill');
    grill.put(createItem('patty'));
    grill.tick(1);
    expect(grill.take()?.kind).toBe('patty');
    expect(grill.item).toBeNull();
    expect(grill.elapsed).toBe(0);
  });
});

describe('Plate', () => {
  it('only accepts ready items and keeps order', () => {
    const plate = new Plate();
    expect(plate.add(createItem('patty'))).toBe('not-ready');
    expect(plate.add(createItem('bun'))).toBe('ok');
    expect(plate.add({ kind: 'patty', state: 'ready' })).toBe('ok');
    expect(plate.stack).toEqual(['bun', 'patty']);
  });

  it('refuses items past the size limit', () => {
    const plate = new Plate();
    for (let i = 0; i < 7; i++) plate.add(createItem('bun'));
    expect(plate.add(createItem('bun'))).toBe('full');
  });
});
