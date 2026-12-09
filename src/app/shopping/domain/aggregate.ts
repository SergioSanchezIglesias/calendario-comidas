import { PlannedMeal } from '../../calendar/domain/planned-meal';
import { Dish } from '../../dishes/domain/dish';
import { Ingredient, UnitType } from '../../ingredients/domain/ingredient';
import { toThousandths } from './units';

/** A dish a shopping line comes from, and on how many planned days. */
export interface ShoppingSource {
  readonly dishName: string;
  readonly count: number;
}

/** What the planned meals of a range need of one ingredient. */
export interface ShoppingLine {
  readonly ingredientId: string;
  readonly name: string;
  readonly unitType: UnitType;
  /** Total in integer thousandths of the base unit of `unitType` (see `units.ts`). */
  readonly thousandths: number;
  /** Sorted by dish name. */
  readonly sources: readonly ShoppingSource[];
}

const byName = (a: string, b: string): number => a.localeCompare(b, 'es', { sensitivity: 'base' });

/**
 * One line per ingredient with the summed quantity, sorted by ingredient name. Every planned
 * meal adds all the lines of its dish, so a dish planned on 3 days counts 3 times. Meals whose
 * dish no longer exists, and lines whose ingredient no longer exists, are ignored.
 */
export function aggregateShoppingList(
  meals: readonly PlannedMeal[],
  dishes: readonly Dish[],
  ingredients: readonly Ingredient[],
): ShoppingLine[] {
  const daysByDish = new Map<string, number>();
  for (const meal of meals) daysByDish.set(meal.dishId, (daysByDish.get(meal.dishId) ?? 0) + 1);

  const ingredientsById = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient]));
  const totals = new Map<string, { thousandths: number; sources: ShoppingSource[] }>();

  for (const dish of dishes) {
    const count = daysByDish.get(dish.id);
    if (!count) continue;
    for (const line of dish.ingredients) {
      if (!ingredientsById.has(line.ingredientId)) continue;
      const total = totals.get(line.ingredientId) ?? { thousandths: 0, sources: [] };
      total.thousandths += toThousandths(line.quantity, line.unit) * count;
      total.sources.push({ dishName: dish.name, count });
      totals.set(line.ingredientId, total);
    }
  }

  return Array.from(totals, ([ingredientId, { thousandths, sources }]) => {
    const { name, unitType } = ingredientsById.get(ingredientId)!;
    return {
      ingredientId,
      name,
      unitType,
      thousandths,
      sources: sources.sort((a, b) => byName(a.dishName, b.dishName)),
    };
  }).sort((a, b) => byName(a.name, b.name));
}

/** Where a line comes from, as text: "Ensalada mediterránea · Tortilla de patatas ×2". */
export function formatSources(sources: readonly ShoppingSource[]): string {
  return sources
    .map(({ dishName, count }) => (count > 1 ? `${dishName} ×${count}` : dishName))
    .join(' · ');
}
