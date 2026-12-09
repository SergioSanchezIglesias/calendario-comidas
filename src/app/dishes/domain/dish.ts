import { UnitType } from '../../ingredients/domain/ingredient';

/** Unit of a quantity in a dish. Which ones an ingredient accepts depends on its unit type. */
export type Unit = 'g' | 'kg' | 'ml' | 'l' | 'ud';

const UNITS_BY_TYPE: Record<UnitType, readonly [Unit, ...Unit[]]> = {
  mass: ['g', 'kg'],
  volume: ['ml', 'l'],
  unit: ['ud'],
};

/** Units a line can use for an ingredient of the given unit type. */
export function unitsFor(unitType: UnitType): readonly Unit[] {
  return UNITS_BY_TYPE[unitType];
}

/** Unit preselected when a line is added: `g`, `ml` or `ud`. */
export function defaultUnit(unitType: UnitType): Unit {
  return UNITS_BY_TYPE[unitType][0];
}

export function unitBelongsTo(unit: Unit, unitType: UnitType): boolean {
  return UNITS_BY_TYPE[unitType].includes(unit);
}

/** One line of a dish. References the ingredient by id, so renaming it shows in every dish. */
export interface DishIngredient {
  readonly ingredientId: string;
  /** Greater than 0, at most 3 decimals (see `quantity.ts`). */
  readonly quantity: number;
  /** Belongs to the unit type of the ingredient. */
  readonly unit: Unit;
}

export interface Dish {
  readonly id: string;
  /** Stored as typed, after trimming and collapsing whitespace. */
  readonly name: string;
  /** At least one line, and at most one per ingredient. */
  readonly ingredients: readonly DishIngredient[];
}
