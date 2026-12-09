import { Unit, unitsFor } from '../../dishes/domain/dish';
import { UnitType } from '../../ingredients/domain/ingredient';

/** How many base units (grams, millilitres, units) one of each unit is. */
const BASE_UNITS: Record<Unit, number> = { g: 1, kg: 1000, ml: 1, l: 1000, ud: 1 };

const THOUSANDTHS = 1000;

/** A quantity with the unit it is shown or bought in. */
export interface Amount {
  readonly quantity: number;
  readonly unit: Unit;
}

/**
 * The quantity in integer thousandths of the base unit of its unit type (mass → grams,
 * volume → millilitres, unit → units). Quantities have at most 3 decimals, so the result is
 * exact and sums of it never drift (0,1 kg + 0,2 kg is exactly 0,3 kg).
 */
export function toThousandths(quantity: number, unit: Unit): number {
  return Math.round(quantity * THOUSANDTHS) * BASE_UNITS[unit];
}

/**
 * The amount a total is shown in: the larger unit of the type from one of it on (≥ 1000 g → kg,
 * ≥ 1000 ml → l), the base unit below; units are always units. The larger unit keeps 3 decimals,
 * as every quantity of the app does, so it is rounded to the gram or the millilitre.
 */
export function displayAmount(thousandths: number, unitType: UnitType): Amount {
  const units = unitsFor(unitType);
  const base = units[0];
  const larger = units[units.length - 1];
  const largerInThousandths = BASE_UNITS[larger] * THOUSANDTHS;

  if (larger !== base && thousandths >= largerInThousandths) {
    return { quantity: Math.round(thousandths / BASE_UNITS[larger]) / THOUSANDTHS, unit: larger };
  }
  return { quantity: thousandths / THOUSANDTHS, unit: base };
}
