import { UNIT_TYPES } from '../../ingredients/domain/ingredient';
import { Unit, defaultUnit, unitBelongsTo, unitsFor } from './dish';
import { validateDishLines } from './dish-lines';
import {
  DISH_NAME_MAX_LENGTH,
  dishNameKey,
  isSameDishName,
  normalizeDishName,
  validateDishName,
} from './dish-name';

describe('units by unit type', () => {
  it('offers g and kg for mass, ml and l for volume, and ud for units', () => {
    expect(unitsFor('mass')).toEqual(['g', 'kg']);
    expect(unitsFor('volume')).toEqual(['ml', 'l']);
    expect(unitsFor('unit')).toEqual(['ud']);
  });

  it('defaults to g, ml and ud', () => {
    expect(defaultUnit('mass')).toBe('g');
    expect(defaultUnit('volume')).toBe('ml');
    expect(defaultUnit('unit')).toBe('ud');
  });

  it('accepts a unit only for its own unit type', () => {
    const owner: Record<Unit, string> = { g: 'mass', kg: 'mass', ml: 'volume', l: 'volume', ud: 'unit' };
    for (const [unit, ownType] of Object.entries(owner) as [Unit, string][]) {
      for (const unitType of UNIT_TYPES) {
        expect(unitBelongsTo(unit, unitType), `${unit} in ${unitType}`).toBe(unitType === ownType);
      }
    }
  });
});

describe('dish lines rules', () => {
  const unitTypeOf = (id: string) => ({ rice: 'mass', milk: 'volume', egg: 'unit' } as const)[id];

  it('accepts one valid line per ingredient', () => {
    expect(
      validateDishLines(
        [
          { ingredientId: 'rice', quantity: 0.2, unit: 'kg' },
          { ingredientId: 'milk', quantity: 250, unit: 'ml' },
          { ingredientId: 'egg', quantity: 1.5, unit: 'ud' },
        ],
        unitTypeOf,
      ),
    ).toBeNull();
  });

  it('needs at least one line', () => {
    expect(validateDishLines([], unitTypeOf)).toBe('empty');
  });

  it('rejects a repeated ingredient', () => {
    expect(
      validateDishLines(
        [
          { ingredientId: 'rice', quantity: 1, unit: 'g' },
          { ingredientId: 'rice', quantity: 2, unit: 'kg' },
        ],
        unitTypeOf,
      ),
    ).toBe('duplicate-ingredient');
  });

  it('rejects a unit outside the unit type of the ingredient', () => {
    expect(validateDishLines([{ ingredientId: 'rice', quantity: 1, unit: 'ml' }], unitTypeOf)).toBe(
      'unit-mismatch',
    );
    expect(validateDishLines([{ ingredientId: 'egg', quantity: 1, unit: 'kg' }], unitTypeOf)).toBe(
      'unit-mismatch',
    );
  });

  it('rejects an unknown ingredient and an invalid quantity', () => {
    expect(validateDishLines([{ ingredientId: 'ghost', quantity: 1, unit: 'g' }], unitTypeOf)).toBe(
      'unknown-ingredient',
    );
    expect(validateDishLines([{ ingredientId: 'rice', quantity: 0, unit: 'g' }], unitTypeOf)).toBe(
      'invalid-quantity',
    );
  });
});

describe('dish name rules', () => {
  it('uses the shared normalization and comparison key', () => {
    expect(normalizeDishName('  Arroz   con leche ')).toBe('Arroz con leche');
    expect(dishNameKey(' ARROZ  con Léche ')).toBe('arroz con leche');
    expect(isSameDishName('Paella', ' PAÉLLA ')).toBe(true);
    expect(isSameDishName('Paella', 'Fideuá')).toBe(false);
  });

  it('requires a name of at most 80 characters after trimming', () => {
    const longest = 'a'.repeat(DISH_NAME_MAX_LENGTH);

    expect(DISH_NAME_MAX_LENGTH).toBe(80);
    expect(validateDishName('  ')).toBe('required');
    expect(validateDishName(`  ${longest} `)).toBeNull();
    expect(validateDishName(`${longest}a`)).toBe('too-long');
  });
});
