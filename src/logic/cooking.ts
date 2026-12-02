import type { Ingredient } from './recipes';

export type ItemState = 'raw' | 'ready' | 'burnt';
export type ProcessorKind = 'grill' | 'board';

export interface Item {
  kind: Ingredient;
  state: ItemState;
}

interface ProcessRule {
  processor: ProcessorKind;
  /** Seconds until the item is ready. */
  time: number;
  /** Seconds a ready item can stay before it burns. Undefined = never burns. */
  burnAfter?: number;
}

export const PROCESS_RULES: Partial<Record<Ingredient, ProcessRule>> = {
  patty: { processor: 'grill', time: 4, burnAfter: 5 },
  cheese: { processor: 'board', time: 2 },
  lettuce: { processor: 'board', time: 2.5 },
};

/** Items that need no processing (the bun) start out ready. */
export function createItem(kind: Ingredient): Item {
  return { kind, state: PROCESS_RULES[kind] ? 'raw' : 'ready' };
}

export class Processor {
  item: Item | null = null;
  /** Seconds the current item has been on the station. */
  elapsed = 0;

  constructor(readonly kind: ProcessorKind) {}

  accepts(item: Item): boolean {
    return item.state === 'raw' && PROCESS_RULES[item.kind]?.processor === this.kind;
  }

  put(item: Item): boolean {
    if (this.item || !this.accepts(item)) return false;
    this.item = item;
    this.elapsed = 0;
    return true;
  }

  take(): Item | null {
    const item = this.item;
    this.item = null;
    this.elapsed = 0;
    return item;
  }

  tick(dt: number): void {
    const item = this.item;
    if (!item || item.state === 'burnt') return;
    const rule = PROCESS_RULES[item.kind];
    if (!rule) return;
    this.elapsed += dt;
    if (item.state === 'raw' && this.elapsed >= rule.time) item.state = 'ready';
    if (item.state === 'ready' && rule.burnAfter !== undefined) {
      if (this.elapsed >= rule.time + rule.burnAfter) item.state = 'burnt';
    }
  }

  /** 0..1 progress towards "ready"; stays 1 while ready or burnt. */
  get progress(): number {
    const item = this.item;
    if (!item) return 0;
    const rule = PROCESS_RULES[item.kind];
    if (!rule || item.state !== 'raw') return 1;
    return Math.min(1, this.elapsed / rule.time);
  }

  /** 0..1 progress towards burning; 0 until the item is ready. */
  get burnProgress(): number {
    const item = this.item;
    if (!item || item.state === 'raw') return 0;
    const rule = PROCESS_RULES[item.kind];
    if (!rule?.burnAfter) return 0;
    return Math.min(1, (this.elapsed - rule.time) / rule.burnAfter);
  }
}

export const MAX_PLATE_SIZE = 7;

export type PlateResult = 'ok' | 'not-ready' | 'full';

export class Plate {
  stack: Ingredient[] = [];

  add(item: Item): PlateResult {
    if (item.state !== 'ready') return 'not-ready';
    if (this.stack.length >= MAX_PLATE_SIZE) return 'full';
    this.stack.push(item.kind);
    return 'ok';
  }

  clear(): void {
    this.stack = [];
  }

  get isEmpty(): boolean {
    return this.stack.length === 0;
  }
}

/** What the chef carries: one loose item, or a whole plate. */
export type Held = { type: 'item'; item: Item } | { type: 'plate'; stack: Ingredient[] } | null;
