import { Plate, Processor, createItem, type Held } from './cooking';
import { INGREDIENTS, recipeEmojis, type Ingredient } from './recipes';
import type { Restaurant } from './restaurant';

export type Target =
  | { type: 'crate'; ingredient: Ingredient }
  | { type: 'processor'; index: number }
  | { type: 'assembly' }
  | { type: 'trash' }
  | { type: 'seat'; seatId: number };

export type Sfx = 'pickup' | 'place' | 'bell' | 'error' | 'order' | 'trash' | 'chop' | 'sizzle';

export interface Outcome {
  message: string;
  sfx: Sfx;
  tone: 'good' | 'bad' | 'info';
}

/** Everything a chef interaction can read or change. */
export interface Kitchen {
  held: Held;
  processors: Processor[];
  plate: Plate;
  restaurant: Restaurant;
}

export interface Action {
  /** Prompt text shown to the player. */
  label: string;
  /** False when the action would be refused; `label` then explains why. */
  enabled: boolean;
  run(): Outcome;
}

const bad = (message: string): Outcome => ({ message, sfx: 'error', tone: 'bad' });

function blocked(reason: string): Action {
  return { label: reason, enabled: false, run: () => bad(reason) };
}

function heldName(held: Held): string {
  if (!held) return '';
  return held.type === 'plate' ? 'prato' : INGREDIENTS[held.item.kind].label.toLowerCase();
}

function planCrate(kitchen: Kitchen, ingredient: Ingredient): Action {
  if (kitchen.held) return blocked('Mãos ocupadas (Q descarta)');
  const info = INGREDIENTS[ingredient];
  return {
    label: `Pegar ${info.label}`,
    enabled: true,
    run() {
      kitchen.held = { type: 'item', item: createItem(ingredient) };
      return { message: `${info.emoji} ${info.label} na mão`, sfx: 'pickup', tone: 'info' };
    },
  };
}

function planProcessor(kitchen: Kitchen, index: number): Action {
  const station = kitchen.processors[index];
  const stationName = station.kind === 'grill' ? 'chapa' : 'tábua';
  const held = kitchen.held;

  if (held?.type === 'plate') return blocked('Mãos ocupadas');

  if (held) {
    if (station.item) return blocked(`A ${stationName} está ocupada`);
    if (!station.accepts(held.item)) {
      if (held.item.state !== 'raw') return blocked('Isso já está preparado');
      if (held.item.kind === 'bun') return blocked('Pão não precisa de preparo');
      return blocked(held.item.kind === 'patty' ? 'Carne vai na chapa' : 'Isso vai na tábua');
    }
    return {
      label: `Pôr ${heldName(held)} na ${stationName}`,
      enabled: true,
      run() {
        station.put(held.item);
        kitchen.held = null;
        return {
          message: station.kind === 'grill' ? 'Grelhando...' : 'Cortando...',
          sfx: station.kind === 'grill' ? 'sizzle' : 'chop',
          tone: 'info',
        };
      },
    };
  }

  const item = station.item;
  if (!item) return blocked(`A ${stationName} está vazia`);
  const state = item.state === 'raw' ? ' (ainda cru)' : item.state === 'burnt' ? ' (queimado)' : '';
  return {
    label: `Retirar ${INGREDIENTS[item.kind].label.toLowerCase()}${state}`,
    enabled: true,
    run() {
      kitchen.held = { type: 'item', item: station.take()! };
      return {
        message: item.state === 'burnt' ? 'Queimou! Descarte com Q' : 'Pronto!',
        sfx: item.state === 'burnt' ? 'error' : 'pickup',
        tone: item.state === 'burnt' ? 'bad' : 'info',
      };
    },
  };
}

function planAssembly(kitchen: Kitchen): Action {
  const { held, plate } = kitchen;

  if (held?.type === 'item') {
    const item = held.item;
    if (item.state === 'raw') return blocked('Ainda cru: precisa de preparo');
    if (item.state === 'burnt') return blocked('Queimado: descarte com Q');
    return {
      label: `Montar ${heldName(held)} no prato`,
      enabled: true,
      run() {
        const result = plate.add(item);
        if (result === 'full') return bad('O prato está cheio');
        kitchen.held = null;
        return { message: 'Adicionado ao prato', sfx: 'place', tone: 'info' };
      },
    };
  }

  if (held?.type === 'plate') {
    if (!plate.isEmpty) return blocked('Já há um prato em montagem');
    return {
      label: 'Apoiar prato',
      enabled: true,
      run() {
        plate.stack = [...held.stack];
        kitchen.held = null;
        return { message: 'Prato apoiado', sfx: 'place', tone: 'info' };
      },
    };
  }

  if (plate.isEmpty) return blocked('Prato vazio: monte os ingredientes');
  return {
    label: 'Pegar prato montado',
    enabled: true,
    run() {
      kitchen.held = { type: 'plate', stack: [...plate.stack] };
      plate.clear();
      return { message: 'Leve o prato ao cliente', sfx: 'pickup', tone: 'info' };
    },
  };
}

function planTrash(kitchen: Kitchen): Action {
  if (!kitchen.held) return blocked('Nada para descartar');
  return {
    label: `Descartar ${heldName(kitchen.held)}`,
    enabled: true,
    run() {
      kitchen.held = null;
      return { message: 'Descartado', sfx: 'trash', tone: 'info' };
    },
  };
}

function planSeat(kitchen: Kitchen, seatId: number): Action | null {
  const { restaurant, held } = kitchen;
  const customer = restaurant.seats[seatId]?.customer;
  if (!customer) return null;

  if (customer.state === 'waiting-order') {
    return {
      label: 'Anotar pedido',
      enabled: true,
      run() {
        restaurant.takeOrder(seatId);
        return {
          message: `${customer.recipe.name} ${recipeEmojis(customer.recipe)}`,
          sfx: 'order',
          tone: 'good',
        };
      },
    };
  }

  if (customer.state === 'waiting-food') {
    if (held?.type !== 'plate') {
      return blocked(held ? 'Monte um prato primeiro' : `Aguarda: ${customer.recipe.name}`);
    }
    return {
      label: 'Entregar prato',
      enabled: true,
      run() {
        const before = restaurant.score;
        const result = restaurant.deliver(seatId, held.stack);
        kitchen.held = null;
        if (result === 'ok') {
          return {
            message: `Entregue! +${restaurant.score - before} pontos`,
            sfx: 'bell',
            tone: 'good',
          };
        }
        return bad('Pedido errado! Cliente irritado');
      },
    };
  }

  return null;
}

/** Decides what pressing E on `target` would do, without doing it. Null = not interactive. */
export function planAction(kitchen: Kitchen, target: Target): Action | null {
  switch (target.type) {
    case 'crate':
      return planCrate(kitchen, target.ingredient);
    case 'processor':
      return planProcessor(kitchen, target.index);
    case 'assembly':
      return planAssembly(kitchen);
    case 'trash':
      return planTrash(kitchen);
    case 'seat':
      return planSeat(kitchen, target.seatId);
  }
}

/** Context-aware tip for the bottom bar. */
export function hintFor(kitchen: Kitchen): string {
  const { held, processors, plate, restaurant } = kitchen;

  if (held?.type === 'plate') return 'Leve o prato até o cliente que pediu e pressione E.';
  if (held) {
    const { kind, state } = held.item;
    if (state === 'burnt') return 'Queimou! Descarte com Q ou na lixeira.';
    if (state === 'raw') {
      if (kind === 'patty') return 'Leve a carne para a chapa (bancada do meio).';
      if (kind !== 'bun') return 'Leve para a tábua de corte (bancada do meio).';
    }
    return 'Monte no prato, na bancada de entrega. A ordem do pedido importa!';
  }

  if (processors.some((p) => p.item?.state === 'ready' || p.item?.state === 'burnt')) {
    return 'Retire os itens prontos antes que queimem!';
  }
  if (!plate.isEmpty) return 'Pegue o prato montado, ou continue montando.';

  const customers = restaurant.customers;
  if (customers.some((c) => c.state === 'waiting-order')) {
    return 'Cliente esperando: vá até a mesa e pressione E para anotar o pedido.';
  }
  if (customers.some((c) => c.state === 'waiting-food')) {
    return 'Siga a comanda: pegue ingredientes nas caixas e prepare.';
  }
  return 'Aguardando clientes chegarem...';
}
