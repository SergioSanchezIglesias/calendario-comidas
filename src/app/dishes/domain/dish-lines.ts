import { UnitType } from '../../ingredients/domain/ingredient';
import { DishIngredient, unitBelongsTo } from './dish';
import { isValidQuantity } from './quantity';

export type DishLinesProblem =
  | 'empty'
  | 'duplicate-ingredient'
  | 'unknown-ingredient'
  | 'invalid-quantity'
  | 'unit-mismatch';

/**
 * Returns the first rule the lines of a dish break, or `null` when they are valid.
 * @param unitTypeOf unit type of a catalog ingredient, or `undefined` when it does not exist.
 */
export function validateDishLines(
  lines: readonly DishIngredient[],
  unitTypeOf: (ingredientId: string) => UnitType | undefined,
): DishLinesProblem | null {
  if (lines.length === 0) return 'empty';

  const seen = new Set<string>();
  for (const line of lines) {
    if (seen.has(line.ingredientId)) return 'duplicate-ingredient';
    seen.add(line.ingredientId);

    const unitType = unitTypeOf(line.ingredientId);
    if (!unitType) return 'unknown-ingredient';
    if (!isValidQuantity(line.quantity)) return 'invalid-quantity';
    if (!unitBelongsTo(line.unit, unitType)) return 'unit-mismatch';
  }
  return null;
}
