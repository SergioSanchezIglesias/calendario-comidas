import {
  INGREDIENT_NAME_MAX_LENGTH,
  ingredientNameKey,
  isSameIngredientName,
  normalizeIngredientName,
  validateIngredientName,
} from './ingredient-name';

describe('ingredient name rules', () => {
  it('trims the name and collapses inner whitespace, keeping it as typed', () => {
    expect(normalizeIngredientName('  Aceite   de \t oliva ')).toBe('Aceite de oliva');
    expect(normalizeIngredientName(' AZÚCAR ')).toBe('AZÚCAR');
  });

  it('requires a name', () => {
    expect(validateIngredientName('')).toBe('required');
    expect(validateIngredientName('   ')).toBe('required');
    expect(validateIngredientName('Sal')).toBeNull();
  });

  it('allows at most 60 characters after trimming', () => {
    const longest = 'a'.repeat(INGREDIENT_NAME_MAX_LENGTH);

    expect(INGREDIENT_NAME_MAX_LENGTH).toBe(60);
    expect(validateIngredientName(longest)).toBeNull();
    expect(validateIngredientName(`  ${longest}  `)).toBeNull();
    expect(validateIngredientName(`${longest}a`)).toBe('too-long');
  });

  it('builds a comparison key that ignores case, accents and extra whitespace', () => {
    expect(ingredientNameKey('Azúcar')).toBe('azucar');
    expect(ingredientNameKey('azucar')).toBe('azucar');
    expect(ingredientNameKey(' AZÚCAR ')).toBe('azucar');
    expect(ingredientNameKey('Aceite   de  Oliva')).toBe('aceite de oliva');
  });

  it('treats "Azúcar", "azucar" and " AZÚCAR " as the same name', () => {
    expect(isSameIngredientName('Azúcar', 'azucar')).toBe(true);
    expect(isSameIngredientName('Azúcar', ' AZÚCAR ')).toBe(true);
    expect(isSameIngredientName('Azúcar', 'Sal')).toBe(false);
  });
});
