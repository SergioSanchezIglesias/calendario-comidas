export const INGREDIENT_NAME_MAX_LENGTH = 60;

export type IngredientNameProblem = 'required' | 'too-long';

/** The name as it is stored: trimmed, with inner whitespace collapsed to one space. */
export function normalizeIngredientName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/** Comparison key for uniqueness: normalized, lower-cased and without accents. */
export function ingredientNameKey(raw: string): string {
  return normalizeIngredientName(raw)
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
}

export function isSameIngredientName(a: string, b: string): boolean {
  return ingredientNameKey(a) === ingredientNameKey(b);
}

/** Returns what is wrong with the name, or `null` when it is valid. */
export function validateIngredientName(raw: string): IngredientNameProblem | null {
  const name = normalizeIngredientName(raw);
  if (name.length === 0) return 'required';
  if (name.length > INGREDIENT_NAME_MAX_LENGTH) return 'too-long';
  return null;
}
