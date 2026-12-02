export type Ingredient = 'bun' | 'patty' | 'cheese' | 'lettuce';

export interface IngredientInfo {
  label: string;
  emoji: string;
  color: number;
}

export const INGREDIENTS: Record<Ingredient, IngredientInfo> = {
  bun: { label: 'Pão', emoji: '🍞', color: 0xd99a4c },
  patty: { label: 'Carne', emoji: '🥩', color: 0xb94b42 },
  cheese: { label: 'Queijo', emoji: '🧀', color: 0xf4c84f },
  lettuce: { label: 'Alface', emoji: '🥬', color: 0x68a95a },
};

export interface Recipe {
  id: string;
  name: string;
  /** Bottom-to-top order. Order matters when delivering. */
  stack: Ingredient[];
  price: number;
  /** First game phase in which customers may ask for it. */
  minPhase: number;
}

export const RECIPES: Recipe[] = [
  {
    id: 'plain',
    name: 'Hambúrguer simples',
    stack: ['bun', 'patty', 'bun'],
    price: 60,
    minPhase: 1,
  },
  {
    id: 'cheese',
    name: 'Cheeseburger',
    stack: ['bun', 'patty', 'cheese', 'bun'],
    price: 90,
    minPhase: 2,
  },
  {
    id: 'salad',
    name: 'Burger salada',
    stack: ['bun', 'patty', 'lettuce', 'bun'],
    price: 95,
    minPhase: 3,
  },
  {
    id: 'veggie',
    name: 'Sanduíche vegetal',
    stack: ['bun', 'cheese', 'lettuce', 'bun'],
    price: 80,
    minPhase: 3,
  },
  {
    id: 'deluxe',
    name: 'Burger completo',
    stack: ['bun', 'patty', 'cheese', 'lettuce', 'bun'],
    price: 130,
    minPhase: 4,
  },
  {
    id: 'deluxe-flip',
    name: 'Completo invertido',
    stack: ['bun', 'patty', 'lettuce', 'cheese', 'bun'],
    price: 130,
    minPhase: 4,
  },
  {
    id: 'double',
    name: 'Duplo da casa',
    stack: ['bun', 'patty', 'cheese', 'patty', 'lettuce', 'bun'],
    price: 180,
    minPhase: 5,
  },
];

export function recipesForPhase(phase: number): Recipe[] {
  return RECIPES.filter((recipe) => recipe.minPhase <= phase);
}

export function stacksMatch(a: readonly Ingredient[], b: readonly Ingredient[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index]);
}

export function recipeEmojis(recipe: Recipe): string {
  return recipe.stack.map((kind) => INGREDIENTS[kind].emoji).join('');
}
